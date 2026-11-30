import { fromBase64, toBase64 } from '../utils/post-key';

export function createPostUnlockCache(scope: 'shared' | 'post', salt: string) {
  const name = `cloud-nook:post-unlock:v1:${scope === 'shared' ? 'shared' : location.pathname}`;

  function forget() {
    try {
      sessionStorage.removeItem(name);
    } catch {
      // 浏览器可能禁止访问存储。
    }
  }

  return {
    forget,
    async read() {
      try {
        const saved = sessionStorage.getItem(name);
        if (saved === null) return;
        const entry = JSON.parse(saved);
        if (entry?.salt !== salt || typeof entry.key !== 'string') {
          forget();
          return;
        }
        return await crypto.subtle.importKey('raw', fromBase64(entry.key), 'AES-GCM', false, [
          'decrypt',
        ]);
      } catch {
        forget();
      }
    },
    async save(key: CryptoKey, signal: AbortSignal) {
      try {
        const raw = await crypto.subtle.exportKey('raw', key);
        if (!signal.aborted) {
          sessionStorage.setItem(
            name,
            JSON.stringify({ salt, key: toBase64(new Uint8Array(raw)) }),
          );
        }
      } catch {
        // 写入失败时，仍可阅读本次解锁的文章。
      }
    },
  };
}
