import type { PageContext } from './lifecycle';
import { activeHeadingIndex, matchHeadingLinks, readingProgress } from './reading-position';

/** 进度和目录共用一帧位置采样，兼容反向滚动、锚点跳转与图片加载。 */
export function initializeReading({ on, cleanups }: PageContext) {
  const article = document.querySelector<HTMLElement>('#article-body');
  if (!article) return;

  const progress = document.querySelector<HTMLElement>('.reading-progress');
  const links = document.querySelectorAll<HTMLAnchorElement>('.toc a[href^="#"]');
  const entries = matchHeadingLinks(article.querySelectorAll<HTMLElement>('h2[id], h3[id]'), links);
  let activeLink: HTMLAnchorElement | undefined;
  let lastProgress = 0;
  let frame = 0;
  const update = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      // 使用视口坐标，避免 offsetTop 相对于不同定位祖先造成偏差。
      const rect = article.getBoundingClientRect();
      const viewportHeight = innerHeight;
      const percent = readingProgress(rect.top, rect.height, viewportHeight);
      let nextLink: HTMLAnchorElement | undefined;

      if (entries.length) {
        // 锚点落点同时包含根元素的 scroll-padding 和标题的 scroll-margin。
        // 文末标题可能受页面底部限制而无法滚到阅读线，此时使用视口底部。
        const readingLine =
          percent === 1
            ? viewportHeight
            : parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
        const tops = entries.map(
          ({ heading }) =>
            heading.getBoundingClientRect().top -
            (parseFloat(getComputedStyle(heading).scrollMarginTop) || 0),
        );
        nextLink = entries[activeHeadingIndex(tops, readingLine)]?.link;
      }

      if (progress && percent !== lastProgress) {
        progress.style.transform = `scaleX(${percent})`;
        lastProgress = percent;
      }
      if (nextLink !== activeLink) {
        activeLink?.removeAttribute('aria-current');
        nextLink?.setAttribute('aria-current', 'location');
        activeLink = nextLink;
      }
    });
  };
  on(window, 'scroll', update, { passive: true });
  on(window, 'resize', update);
  on(window, 'hashchange', update);
  on(article, 'load', update, { capture: true });
  // 正文和页面尺寸变化都可能移动标题，包括图片加载和移动端目录换行。
  const observer = new ResizeObserver(update);
  observer.observe(article);
  observer.observe(document.body);
  update();
  cleanups.push(() => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    activeLink?.removeAttribute('aria-current');
    progress?.style.removeProperty('transform');
  });
}
