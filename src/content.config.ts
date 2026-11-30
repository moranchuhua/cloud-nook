import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';
// 中文允许省略 locale；英文必须显式声明，目录一致性由 routing 中的集合校验保证。
const common = z.object({
  locale: z.enum(['zh-cn', 'en']).default('zh-cn'),
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  date: z.coerce.date(),
  tags: z.array(z.string()),
});
const posts = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/posts' }),
  schema: common,
});
const works = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/works' }),
  schema: common.extend({
    category: z.string().trim().min(1),
    cover: z.string().trim().min(1),
    color: z.string().trim().min(1),
    label: z.string().trim().min(1),
  }),
});
export const collections = { posts, works };
