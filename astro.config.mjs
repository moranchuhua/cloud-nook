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
  i18n: {
    defaultLocale: 'zh-cn',
    locales: ['zh-cn', 'en'],
    routing: { prefixDefaultLocale: false },
  },
  integrations: [mdx()],
  markdown: { shikiConfig: { theme: 'github-dark' } },
});
