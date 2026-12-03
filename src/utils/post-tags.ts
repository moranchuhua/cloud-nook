import type { CollectionEntry } from 'astro:content';
import { contentGroupSlug, pinnedFirst } from './content';

type Post = CollectionEntry<'posts'>;

export async function buildPostTagIndex(posts: readonly Post[]) {
  const index = new Map<string, Post[]>();
  for (const post of [...posts].sort(pinnedFirst)) {
    for (const name of new Set(post.data.tags.map((tag) => tag.trim()))) {
      if (!name) continue;
      const entries = index.get(name);
      if (entries) entries.push(post);
      else index.set(name, [post]);
    }
  }

  const entries = [...index.entries()].sort(([a], [b]) => a.localeCompare(b, 'zh-CN'));
  const slugs = new Map<string, string>();
  return entries.map(([name, posts]) => {
    const slug = contentGroupSlug(name, 'tag');
    const existing = slugs.get(slug);
    if (existing && existing !== name) {
      throw new Error(
        `标签「${existing}」与「${name}」的路径冲突：/tags/${slug}/，请调整其中一个标签名称。`,
      );
    }
    slugs.set(slug, name);
    return { name, slug, href: `/tags/${encodeURIComponent(slug)}/`, posts };
  });
}
