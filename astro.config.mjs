// @ts-check
import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';

import mdx from '@astrojs/mdx';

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
  integrations: [mdx()],
  vite: {
    define: {
      // 所有预渲染入口使用同一个盐，每次重新构建时重新生成。
      __POSTS_SHARED_SALT__: JSON.stringify(
        btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))),
      ),
    },
  },
  markdown: {
    shikiConfig: {
      themes: { light: 'github-light-high-contrast', dark: 'github-dark' },
      defaultColor: false,
    },
  },
});
