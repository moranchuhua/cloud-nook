import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { contentPath } from '../utils/content';
import { buildPostCategoryIndex } from '../utils/post-categories';
import { buildPostTagIndex } from '../utils/post-tags';
import { sitePath } from '../utils/site-path';
export const GET: APIRoute = async ({ site }) => {
  // 静态端点在构建时执行，只收录真正生成的页面，不收录错误页。
  if (!site)
    return new Response('<!-- Set SITE_URL to a real domain to generate the sitemap. -->', {
      headers: { 'Content-Type': 'application/xml' },
    });
  const [posts, works] = await Promise.all([getCollection('posts'), getCollection('works')]);
  const [{ categories }, tags] = await Promise.all([
    buildPostCategoryIndex(posts),
    buildPostTagIndex(posts),
  ]);
  const routes = [
    '/',
    '/about/',
    '/works/',
    '/posts/',
    '/archive/',
    '/categories/',
    ...categories.map(({ href }) => href),
    '/tags/',
    ...tags.map(({ href }) => href),
    ...posts.map((post) => contentPath('posts', post)),
    ...works.map((work) => contentPath('works', work)),
  ];
  const escape = (s: string) =>
    s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${routes.map((route) => `<url><loc>${escape(new URL(sitePath(route), site).href)}</loc></url>`).join('')}</urlset>`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
};
