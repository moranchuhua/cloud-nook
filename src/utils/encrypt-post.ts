import { getSecret } from 'astro:env/server';
import { derivePostKey } from './post-key';

function toBase64(bytes: Uint8Array) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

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
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await derivePostKey(password, salt, 'encrypt');
  const data = new TextEncoder().encode(JSON.stringify(content));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data);

  return JSON.stringify({
    salt: toBase64(salt),
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(ciphertext)),
  });
}
