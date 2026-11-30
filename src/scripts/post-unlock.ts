import { derivePostKey } from '../utils/post-key';
import type { PageContext } from './lifecycle';

function fromBase64(value: string) {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}

async function decryptPost(payload: string, password: string) {
  const { salt, iv, ciphertext } = JSON.parse(payload);
  const key = await derivePostKey(password, fromBase64(salt), 'decrypt');
  const data = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(iv) },
    key,
    fromBase64(ciphertext),
  );
  return JSON.parse(new TextDecoder().decode(data)) as { body: string; toc: string };
}

export function initializePostUnlock({ on, signal }: PageContext, onUnlock: () => void) {
  const form = document.querySelector<HTMLFormElement>('[data-post-unlock]');
  if (!form) return false;

  const input = form.querySelector<HTMLInputElement>('#article-password');
  const fields = form.querySelector('fieldset');
  const status = form.querySelector('[role="status"]');
  const payload = form.querySelector('[data-post-payload]')?.textContent;
  const article = document.querySelector<HTMLElement>('#article-body');
  const layout = article?.closest('.article-layout');
  if (!input || !fields || !status || !payload || !article || !layout) return true;

  if (!window.crypto?.subtle) {
    status.textContent = '请通过 HTTPS 打开此页面以解锁文章。';
    return true;
  }

  fields.disabled = false;
  on(form, 'submit', async (event) => {
    event.preventDefault();
    if (fields.disabled) return;

    const password = input.value;
    input.value = '';
    fields.disabled = true;
    status.textContent = '正在解锁…';

    const content = await decryptPost(payload, password).catch(() => undefined);
    if (signal.aborted) return;
    if (!content) {
      status.textContent = '无法解锁，请检查密码后重试。';
      fields.disabled = false;
      input.focus();
      return;
    }

    article.innerHTML = content.body;
    layout.insertAdjacentHTML('beforeend', content.toc);
    article.hidden = false;
    form.remove();
    onUnlock();

    const hash = location.hash.slice(1);
    let target: HTMLElement | null = null;
    if (hash) {
      try {
        target = document.getElementById(decodeURIComponent(hash));
      } catch {
        // 畸形锚点时将焦点移到正文。
      }
    }
    const focus = target && article.contains(target) ? target : article;
    focus.tabIndex = -1;
    focus.focus({ preventScroll: true });
    focus.scrollIntoView({ behavior: 'instant' });
  });
  return true;
}
