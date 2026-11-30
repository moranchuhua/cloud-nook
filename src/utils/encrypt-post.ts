import { getSecret } from 'astro:env/server';
import { derivePostKey, fromBase64, toBase64, type EncryptedPostPayload } from './post-key';

declare const __POSTS_SHARED_SALT__: string;

export async function encryptPost(
  id: string,
  inlinePassword: string | undefined,
  render: () => Promise<Record<'body' | 'toc', string>>,
) {
  const password = inlinePassword ?? getSecret('POSTS_PASSWORD');
  if (!password?.trim()) throw new Error(`加密文章 ${id} 缺少环境变量 POSTS_PASSWORD。`);

  const content = await render();
  if (/<(?:script|astro-island|astro-server-island)\b/i.test(content.body)) {
    throw new Error(`加密文章 ${id} 仅支持可以渲染为静态 HTML 的正文。`);
  }
  const scope = inlinePassword === undefined ? 'shared' : 'post';
  const salt =
    scope === 'shared'
      ? fromBase64(__POSTS_SHARED_SALT__)
      : crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await derivePostKey(password, salt, 'encrypt');
  const data = new TextEncoder().encode(JSON.stringify(content));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data);

  return JSON.stringify({
    scope,
    salt: toBase64(salt),
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(ciphertext)),
  } satisfies EncryptedPostPayload);
}
