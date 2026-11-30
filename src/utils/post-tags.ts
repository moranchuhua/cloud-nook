import type { CollectionEntry } from 'astro:content';
import { newestFirst } from './content';

type Post = CollectionEntry<'posts'>;

async function tagSlug(name: string): Promise<string> {
  const readable = name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-');
  const prefix = [...readable].slice(0, 32).join('').replace(/^-|-$/g, '') || 'tag';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(name));
  const hash = Array.from(new Uint8Array(digest, 0, 8), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  return `${prefix}-${hash}`;
}

export async function buildPostTagIndex(posts: readonly Post[]) {
  const index = new Map<string, Post[]>();
  for (const post of [...posts].sort(newestFirst)) {
    for (const name of new Set(post.data.tags.map((tag) => tag.trim()))) {
      if (!name) continue;
      const entries = index.get(name);
      if (entries) entries.push(post);
      else index.set(name, [post]);
    }
  }

  const entries = [...index.entries()].sort(([a], [b]) => a.localeCompare(b, 'zh-CN'));
  return Promise.all(
    entries.map(async ([name, posts]) => {
      const slug = await tagSlug(name);
      return { name, slug, href: `/tags/${encodeURIComponent(slug)}/`, posts };
    }),
  );
}
