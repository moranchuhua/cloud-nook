const clamp = (value: number) => Math.min(1, Math.max(0, value));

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
