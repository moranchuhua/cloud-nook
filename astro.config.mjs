// @ts-check
import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';
import { siteUrl } from './site.config.mjs';

import mdx from '@astrojs/mdx';

// https://astro.build/config
export default defineConfig({
  site: loadEnv('production', '.', '').SITE_URL || siteUrl || undefined,
  output: 'static',
  trailingSlash: 'always',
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
