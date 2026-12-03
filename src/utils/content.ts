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

interface CategoryPost extends PinnableDatedEntry {
  data: PinnableDatedEntry['data'] & { title: string };
}

function postNumber(title: string): number | undefined {
  const prefix = title
    .normalize('NFKC')
    .trim()
    .match(/^(\d+)(?:[.、)\]]|\s)/);
  if (!prefix) return undefined;
  const number = Number(prefix[1]);
  return Number.isSafeInteger(number) ? number : undefined;
}

// 分类中的系列文章按标题标号升序；无标号文章仍按置顶和发布日期排序。
export function categoryPostOrder(a: CategoryPost, b: CategoryPost): number {
  const aNumber = postNumber(a.data.title);
  const bNumber = postNumber(b.data.title);
  if (aNumber !== undefined && bNumber !== undefined) {
    return aNumber - bNumber || pinnedFirst(a, b);
  }
  if (aNumber !== undefined) return -1;
  if (bNumber !== undefined) return 1;
  return pinnedFirst(a, b);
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

export function categorySlug(name: string): string {
  return contentGroupSlug(name, 'category');
}

export function contentGroupSlug(name: string, group: 'tag' | 'category'): string {
  const slug = name
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');
  // Windows 不能创建这些目录名；报错让作者调整名称，避免生成不可部署的路径。
  if (!slug || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(slug)) {
    throw new Error(
      `${group === 'tag' ? '标签' : '分类'}「${name}」无法生成有效路径，请使用其他名称。`,
    );
  }
  return slug;
}
