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

// 展示和归档分组都按北京时间计算，避免受构建机器时区影响。
const postDateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function getPostDateParts(date: Date): { year: string; month: string; day: string } {
  const { year, month, day } = Object.fromEntries(
    postDateFormat.formatToParts(date).map(({ type, value }) => [type, value]),
  );
  return { year, month, day };
}

export function formatPostDate(date: Date): string {
  const { year, month, day } = getPostDateParts(date);
  return `${year} / ${month} / ${day}`;
}

export function contentPath(collection: 'posts' | 'works', entry: { id: string }): string {
  return `/${collection}/${entry.id}/`;
}

export async function contentGroupSlug(
  name: string,
  fallback: 'tag' | 'category',
): Promise<string> {
  const readable = name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-');
  const prefix = [...readable].slice(0, 32).join('').replace(/^-|-$/g, '') || fallback;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(name));
  const hash = Array.from(new Uint8Array(digest, 0, 8), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  return `${prefix}-${hash}`;
}
