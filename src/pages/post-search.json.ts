import { getContainerRenderer } from '@astrojs/mdx/container-renderer';
import type { APIRoute } from 'astro';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { loadRenderers } from 'astro:container';
import { getCollection, render } from 'astro:content';
import { htmlToHast } from 'satteri';
import { contentPath } from '../utils/content';
import { sitePath } from '../utils/site-path';

const ignoredTags = new Set(['script', 'style', 'template', 'noscript']);
const blockTags = new Set([
  'article',
  'aside',
  'blockquote',
  'br',
  'dd',
  'div',
  'dl',
  'dt',
  'figcaption',
  'figure',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'hr',
  'li',
  'ol',
  'p',
  'pre',
  'section',
  'table',
  'td',
  'th',
  'tr',
  'ul',
]);

function extractText(html: string): string {
  const parts: string[] = [];
  function collect(node: ReturnType<typeof htmlToHast>) {
    if (node.type === 'text') {
      parts.push(node.value);
    } else if (node.type === 'root') {
      node.children.forEach(collect);
    } else if (node.type === 'element') {
      if (ignoredTags.has(node.tagName) || node.properties.hidden) return;
      const block = blockTags.has(node.tagName);
      if (block) parts.push(' ');
      node.children.forEach(collect);
      if (block) parts.push(' ');
    }
  }

  collect(htmlToHast(html, { fragment: true }));
  return parts.join('').replace(/\s+/g, ' ').trim();
}

export const GET: APIRoute = async ({ request }) => {
  const posts = await getCollection('posts', ({ data }) => !data.encrypted);
  const renderers = await loadRenderers([getContainerRenderer()]);
  const container = await AstroContainer.create({ renderers });
  const index: [string, string][] = [];

  for (const post of posts) {
    const { Content } = await render(post);
    const url = new URL(sitePath(contentPath('posts', post)), request.url);
    const html = await container.renderToString(Content, {
      request: new Request(url),
      params: { id: post.id },
    });
    index.push([post.id, extractText(html)]);
  }

  return Response.json(Object.fromEntries(index));
};
