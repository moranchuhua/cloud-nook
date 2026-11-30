const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** 按正文顺序配对，每个标题只使用第一个匹配的目录链接。 */
export function matchHeadingLinks<Heading extends { id: string }, Link extends { hash: string }>(
  headings: Iterable<Heading>,
  links: Iterable<Link>,
): { heading: Heading; link: Link }[] {
  const linksById = new Map<string, Link>();
  for (const link of links) {
    if (!link.hash) continue;
    let id: string;
    try {
      id = decodeURIComponent(link.hash.slice(1));
    } catch {
      continue;
    }
    if (id && !linksById.has(id)) linksById.set(id, link);
  }

  const entries: { heading: Heading; link: Link }[] = [];
  for (const heading of headings) {
    const link = linksById.get(heading.id);
    if (!link) continue;
    entries.push({ heading, link });
    linksById.delete(heading.id);
  }
  return entries;
}

/** 长文按正文滚过的距离计算；短文在全文进入视口时完成，无须滚到正文顶部。 */
export function readingProgress(top: number, height: number, viewportHeight: number): number {
  if (height <= 0 || viewportHeight <= 0) return 0;
  if (height <= viewportHeight) return clamp((viewportHeight - top) / height);
  return clamp(-top / (height - viewportHeight));
}

/** 返回阅读线之前的最后一个标题；尚未读到首个标题时不选中目录项。 */
export function activeHeadingIndex(tops: number[], readingLine: number): number {
  let active = -1;
  tops.forEach((top, index) => {
    // 允许子像素舍入误差，避免点击目录后标题刚好落在阅读线下方。
    if (top <= readingLine + 1) active = index;
  });
  return active;
}
