// frontmatter 的日期按 UTC 展示，避免构建机器时区改变日期或年份。
interface DatedEntry {
  data: { date: Date };
}

export function oldestFirst(a: DatedEntry, b: DatedEntry): number {
  return a.data.date.valueOf() - b.data.date.valueOf();
}

export function newestFirst(a: DatedEntry, b: DatedEntry): number {
  return oldestFirst(b, a);
}

interface PinnableDatedEntry {
  data: { date: Date; pinned?: boolean };
}

// 置顶是长期状态，不改变原发布日期；多篇置顶之间仍按日期倒序。
export function pinnedFirst(a: PinnableDatedEntry, b: PinnableDatedEntry): number {
  return Number(b.data.pinned ?? false) - Number(a.data.pinned ?? false) || newestFirst(a, b);
}

export function formatPostDate(date: Date): string {
  return date.toISOString().slice(0, 10).replaceAll('-', ' / ');
}

export function formatPostMonth(date: Date): string {
  return date.toISOString().slice(0, 7).replace('-', ' / ');
}

export function formatPostDay(date: Date): string {
  return String(date.getUTCDate()).padStart(2, '0');
}

export function contentPath(collection: 'posts' | 'works', entry: { id: string }): string {
  return `/${collection}/${entry.id}/`;
}
