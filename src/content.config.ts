import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';
const common = z.object({
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  date: z.coerce.date(),
  tags: z.array(z.string()),
});
const categoryName = z.string().trim().min(1);
const posts = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/posts' }),
  schema: common
    .extend({
      category: z
        .union([categoryName, z.array(categoryName).min(1)])
        .transform((category) => (typeof category === 'string' ? [category] : category))
        .optional(),
      pinned: z.boolean().default(false),
      encrypted: z.boolean().default(false),
      password: z
        .string()
        .refine((value) => value.trim().length > 0, '密码不能为空')
        .optional(),
    })
    .refine(({ encrypted, password }) => encrypted || password === undefined, {
      path: ['password'],
      message: '设置 password 时必须启用 encrypted: true',
    }),
});
const works = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/works' }),
  schema: ({ image }) =>
    common.extend({
      category: z.string().trim().min(1),
      cover: z.union([
        z
          .string()
          .trim()
          .regex(/^(?:\/|https?:\/\/)/),
        image(),
      ]),
      color: z.string().trim().min(1),
      label: z.string().trim().min(1),
    }),
});
export const collections = { posts, works };
