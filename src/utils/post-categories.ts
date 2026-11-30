import type { CollectionEntry } from 'astro:content';
import { contentGroupSlug, pinnedFirst } from './content';

type Post = CollectionEntry<'posts'>;

interface CategoryLink {
  name: string;
  slug: string;
  href: string;
}

export interface CategoryNode extends CategoryLink {
  ancestors: CategoryLink[];
  children: CategoryNode[];
  posts: Post[];
}

function categorySlug(name: string) {
  return contentGroupSlug(name, 'category');
}

export async function getPostCategoryPath(
  names: readonly string[],
  getSlug = categorySlug,
): Promise<CategoryLink[]> {
  const segments = await Promise.all(names.map(getSlug));
  let slug = '';
  let href = '/categories/';
  return names.map((name, index) => {
    const segment = segments[index];
    slug = slug ? `${slug}/${segment}` : segment;
    href += `${encodeURIComponent(segment)}/`;
    return { name, slug, href };
  });
}

export async function buildPostCategoryIndex(posts: readonly Post[]) {
  const nodes = new Map<string, CategoryNode>();
  const roots: CategoryNode[] = [];
  const slugs = new Map<string, Promise<string>>();
  function getSlug(name: string) {
    const existing = slugs.get(name);
    if (existing) return existing;
    const slug = categorySlug(name);
    slugs.set(name, slug);
    return slug;
  }

  const entries = await Promise.all(
    [...posts].sort(pinnedFirst).map(async (post) => ({
      post,
      path: await getPostCategoryPath(post.data.category ?? [], getSlug),
    })),
  );
  for (const { post, path } of entries) {
    let siblings = roots;
    for (const [index, link] of path.entries()) {
      let node = nodes.get(link.slug);
      if (!node) {
        node = { ...link, ancestors: path.slice(0, index), children: [], posts: [] };
        nodes.set(link.slug, node);
        siblings.push(node);
      }
      node.posts.push(post);
      siblings = node.children;
    }
  }

  const byName = (a: CategoryNode, b: CategoryNode) => a.name.localeCompare(b.name, 'zh-CN');
  const categories = [...nodes.values()];
  for (const { children } of categories) children.sort(byName);
  return { roots: roots.sort(byName), categories };
}
