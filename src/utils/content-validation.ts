interface LocalizedEntry {
  id: string;
  data: { locale: 'zh-cn' | 'en' };
}

/** 中英文通过去掉 en/ 的 ID 关联。先校验整集合，再筛选语言，避免静默丢失内容。 */
export function validateLocalizedEntries(collection: string, entries: LocalizedEntry[]): void {
  const routes = new Set<string>();
  for (const entry of entries) {
    const expectedLocale = entry.id.startsWith('en/') ? 'en' : 'zh-cn';
    if (entry.data.locale !== expectedLocale)
      throw new Error(
        `[${collection}/${entry.id}] 目录与 locale 不一致：应为 ${expectedLocale}，实际为 ${entry.data.locale}。英文内容必须显式填写 locale: en。`,
      );
    const slug = entry.id.replace(/^en\//, '');
    const route = `${entry.data.locale}/${slug}`;
    if (routes.has(route)) throw new Error(`[${collection}] 重复的内容路由：${route}`);
    routes.add(route);
  }
}
