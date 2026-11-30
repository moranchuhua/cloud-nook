import type { CollectionEntry } from 'astro:content';
import { contentGroupSlug, pinnedFirst } from './content';

type Post = CollectionEntry<'posts'>;

export async function getPostCategory(name: string) {
  const slug = await contentGroupSlug(name, 'category');
  return { name, slug, href: `/categories/${encodeURIComponent(slug)}/` };
}

export async function buildPostCategoryIndex(posts: readonly Post[]) {
  const groups = new Map<string, Post[]>();
  for (const post of posts) {
    const { category } = post.data;
    if (!category) continue;
    const entries = groups.get(category);
    if (entries) entries.push(post);
    else groups.set(category, [post]);
  }

  const entries = [...groups].sort(([a], [b]) => a.localeCompare(b, 'zh-CN'));
  return Promise.all(
    entries.map(async ([name, posts]) => ({
      ...(await getPostCategory(name)),
      posts: posts.sort(pinnedFirst),
    })),
  );
}
