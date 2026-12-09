import { derivePostKey, fromBase64, type EncryptedPostPayload } from '../utils/post-key';
import type { PageContext } from './lifecycle';
import { createPostUnlockCache } from './post-unlock-cache';

function parsePayload(raw: string): EncryptedPostPayload | undefined {
  try {
    const payload = JSON.parse(raw);
    if (
      typeof payload?.salt === 'string' &&
      typeof payload.iv === 'string' &&
      typeof payload.ciphertext === 'string'
    ) {
      return payload;
    }
  } catch {
    // 缺失或损坏的密文应保持锁定。
  }
}

async function decryptPost({ iv, ciphertext }: EncryptedPostPayload, key: CryptoKey) {
  const data = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(iv) },
    key,
    fromBase64(ciphertext),
  );
  return JSON.parse(new TextDecoder().decode(data)) as { body: string; toc: string };
}

function getArticleAnchor(article: HTMLElement) {
  if (!location.hash) return;
  try {
    const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (target && article.contains(target)) return target;
  } catch {
    // 浏览器允许 URL 包含无效的百分号编码。
  }
}

export function initializePostUnlock({ on, signal }: PageContext, onUnlock: () => void) {
  const form = document.querySelector<HTMLFormElement>('[data-post-unlock]');
  if (!form) return false;

  const input = form.querySelector<HTMLInputElement>('#article-password');
  const fields = form.querySelector('fieldset');
  const status = form.querySelector('[role="status"]');
  const raw = form.querySelector('[data-post-payload]')?.textContent;
  const article = document.querySelector<HTMLElement>('#article-body');
  const layout = article?.closest('.article-layout');
  if (!input || !fields || !status || !raw || !article || !layout) return true;

  if (!window.crypto?.subtle) {
    status.textContent = '请通过 HTTPS 打开此页面以解锁文章。';
    return true;
  }

  const payload = parsePayload(raw);
  if (!payload) {
    status.textContent = '无法读取加密正文，请刷新页面后重试。';
    return true;
  }

  const { scope, salt } = payload;
  const cache =
    scope === 'shared' || scope === 'post' ? createPostUnlockCache(scope, salt) : undefined;
  // Astro 恢复滚动时正文尚未解密，短页面会截断原有滚动距离。
  const previousPosition = history.state?.cloudNookPostPosition;
  const savedScroll =
    previousPosition?.url === location.href && typeof previousPosition.top === 'number'
      ? previousPosition.top
      : undefined;
  const articlePath = location.pathname;
  const savePosition = () => {
    const state = history.state;
    if (!state || articlePath !== location.pathname) return;
    const position = state.cloudNookPostPosition;
    if (position?.url === location.href && position.top === scrollY) return;
    history.replaceState(
      { ...state, cloudNookPostPosition: { url: location.href, top: scrollY } },
      '',
    );
  };

  const reveal = (content: { body: string; toc: string }, manual: boolean) => {
    if (signal.aborted) return;
    article.innerHTML = content.body;
    const navigation = layout.querySelector('.post-toc');
    if (navigation) navigation.outerHTML = content.toc;
    else layout.insertAdjacentHTML('afterbegin', content.toc);
    article.hidden = false;
    form.remove();
    onUnlock();

    const anchor = getArticleAnchor(article);
    if (manual) {
      const focus = anchor ?? article;
      focus.tabIndex = -1;
      focus.focus({ preventScroll: true });
      focus.scrollIntoView({ behavior: 'instant' });
    } else if (savedScroll !== undefined) {
      window.scrollTo({ top: savedScroll, behavior: 'instant' });
    } else {
      anchor?.scrollIntoView({ behavior: 'instant' });
    }

    on(window, 'scrollend', savePosition);
    on(window, 'beforeunload', savePosition);
    on(document, 'astro:before-preparation', savePosition);
  };

  const restore = async () => {
    const key = await cache?.read();
    if (signal.aborted) return;
    if (key) {
      const content = await decryptPost(payload, key).catch(() => undefined);
      if (signal.aborted) return;
      if (content) {
        reveal(content, false);
        return;
      }
      cache?.forget();
    }
    fields.disabled = false;
  };

  on(form, 'submit', async (event) => {
    event.preventDefault();
    if (fields.disabled) return;

    const password = input.value;
    input.value = '';
    fields.disabled = true;
    status.textContent = '正在解锁…';

    let content: Awaited<ReturnType<typeof decryptPost>>;
    try {
      const key = await derivePostKey(password, fromBase64(salt), 'decrypt', Boolean(cache));
      if (signal.aborted) return;
      content = await decryptPost(payload, key);
      if (signal.aborted) return;
      await cache?.save(key, signal);
    } catch {
      if (signal.aborted) return;
      status.textContent = '解锁失败，请检查密码后重试。';
      fields.disabled = false;
      input.focus();
      return;
    }
    reveal(content, true);
  });
  void restore();
  return true;
}
