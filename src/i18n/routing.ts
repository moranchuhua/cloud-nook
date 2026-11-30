import { getRelativeLocaleUrl } from 'astro:i18n';
import { getCollection } from 'astro:content';
import { oldestFirst } from '../utils/content';
import { validateLocalizedEntries } from '../utils/content-validation';
import type { Locale } from './messages';

export const locales = ['zh-cn', 'en'] as const;

export function getLocale(url: URL): Locale {
  return url.pathname === '/en' || url.pathname.startsWith('/en/') ? 'en' : 'zh-cn';
}

export function localePath(locale: Locale, path = '/'): string {
  return getRelativeLocaleUrl(locale, path.replace(/^\/+|\/+$/g, ''));
}

export function contentSlug(entry: { id: string }): string {
  // 同名文件共享译文标识，但各语言仍保留独立 URL。
  return entry.id.replace(/^en\//, '');
}

export function contentPath(locale: Locale, collection: 'posts' | 'works', entry: { id: string }) {
  return localePath(locale, `${collection}/${contentSlug(entry)}`);
}

export async function localizedCollection<C extends 'posts' | 'works'>(
  collection: C,
  locale: Locale,
) {
  const entries = await getCollection(collection);
  validateLocalizedEntries(collection, entries);
  return entries.filter((entry) => entry.data.locale === locale);
}

/** 缺少译文时回到目标语言列表；Layout 会排除这种回退链接的 hreflang。 */
export async function translatedPath(url: URL, locale: Locale): Promise<string> {
  const path = url.pathname.replace(/^\/en(?=\/|$)/, '') || '/';
  if (path === '/404.html' || path === '/404/') {
    return locale === 'en' ? '/en/404/' : '/404.html';
  }
  const match = path.match(/^\/(posts|works)\/(.+?)\/?$/);
  if (match) {
    const collection = match[1] as 'posts' | 'works';
    const slug = decodeURIComponent(match[2]);
    const translated = (await localizedCollection(collection, locale)).some(
      (entry) => contentSlug(entry) === slug,
    );
    if (!translated) return localePath(locale, collection);
  }
  return localePath(locale, path);
}

export async function postPaths(locale: Locale) {
  // 按时间正序关联上一篇/下一篇，列表展示顺序则独立采用倒序。
  const entries = (await localizedCollection('posts', locale)).sort(oldestFirst);
  return entries.map((post, index) => ({
    params: { id: contentSlug(post) },
    props: {
      post,
      prev: entries[index - 1],
      next: entries[index + 1],
    },
  }));
}

export async function workPaths(locale: Locale) {
  return (await localizedCollection('works', locale)).map((work) => ({
    params: { id: contentSlug(work) },
    props: { work },
  }));
}
