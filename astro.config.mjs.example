// @ts-check
import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';

import mdx from '@astrojs/mdx';
import { satteri } from '@astrojs/markdown-satteri';
import { markdownLineBreaks } from './scripts/markdown-line-breaks.mjs';

// 公开站点地址，例如 https://www.example.com。留空时省略规范链接和 sitemap 条目。
const siteUrl = '';
// 部署子路径，例如 /blog。留空时使用域名根目录。
const base = '';

// https://astro.build/config
export default defineConfig({
  site: loadEnv('production', '.', '').SITE_URL || siteUrl || undefined,
  base,
  output: 'static',
  trailingSlash: 'ignore',
  integrations: [
    mdx(),
    {
      name: 'content-base-path',
      hooks: {
        'astro:config:setup': ({ config, updateConfig }) => {
          const prefix = config.base.replace(/\/$/, '');

          /** @param {string} value */
          const withBase = (value) =>
            /^\/(?!\/)/.test(value) && value !== prefix && !value.startsWith(`${prefix}/`)
              ? `${prefix}${value}`
              : value;

          updateConfig({
            markdown: {
              processor: satteri({
                mdastPlugins: [markdownLineBreaks],
                hastPlugins: [
                  (prefix && {
                    name: 'content-base-path',
                    element: {
                      filter: [],
                      visit(node, context) {
                        for (const key of ['href', 'src']) {
                          const value = node.properties?.[key];
                          if (typeof value === 'string' && withBase(value) !== value) {
                            context.setProperty(node, key, withBase(value));
                          }
                        }
                      },
                    },
                    mdxJsxFlowElement: { filter: [], visit: rewriteAttributes },
                    mdxJsxTextElement: { filter: [], visit: rewriteAttributes },
                  }) ||
                    false,
                ],
              }),
            },
          });

          /** @type {import('satteri').HastVisitorFn<import('satteri').MdxJsxFlowElementHast | import('satteri').MdxJsxTextElementHast>} */
          function rewriteAttributes(node, context) {
            for (const attribute of node.attributes) {
              if (
                attribute.type === 'mdxJsxAttribute' &&
                (attribute.name === 'href' || attribute.name === 'src') &&
                typeof attribute.value === 'string' &&
                withBase(attribute.value) !== attribute.value
              ) {
                context.setAttribute(node, attribute.name, withBase(attribute.value));
              }
            }
          }
        },
      },
    },
  ],
  vite: {
    define: {
      // 所有预渲染入口使用同一个盐，每次重新构建时重新生成。
      __POSTS_SHARED_SALT__: JSON.stringify(
        btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))),
      ),
    },
  },
  markdown: {
    syntaxHighlight: { type: 'shiki', excludeLangs: ['mermaid', 'math'] },
    shikiConfig: {
      themes: { light: 'github-light-high-contrast', dark: 'github-dark' },
      defaultColor: false,
    },
  },
});
