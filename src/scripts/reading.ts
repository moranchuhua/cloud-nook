import type { PageContext } from './lifecycle';
import { activeHeadingIndex, readingProgress } from './reading-position';

/** 进度和目录共用一帧位置采样，兼容反向滚动、锚点跳转与图片加载。 */
export function initializeReading({ on, cleanups }: PageContext) {
  const article = document.querySelector<HTMLElement>('#article-body');
  if (!article) return;

  const progress = document.querySelector<HTMLElement>('.reading-progress');
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('.toc a'));
  const headings = Array.from(article.querySelectorAll<HTMLElement>('h2,h3'));
  let frame = 0;
  const update = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      // 使用视口坐标，避免 offsetTop 相对于不同定位祖先造成偏差。
      const rect = article.getBoundingClientRect();
      const percent = readingProgress(rect.top, rect.height, innerHeight);
      if (progress) progress.style.width = `${percent * 100}%`;

      // 锚点落点同时包含根元素的 scroll-padding 和标题的 scroll-margin。
      // 长章节中仍保留最近经过的标题，不依赖标题是否刚进入观察区域。
      const readingLine =
        parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const index = activeHeadingIndex(
        headings.map(
          (heading) =>
            heading.getBoundingClientRect().top -
            (parseFloat(getComputedStyle(heading).scrollMarginTop) || 0),
        ),
        // 正文已读完时，末尾标题可能受页面底部限制而无法滚到阅读线。
        percent === 1 ? innerHeight : readingLine,
      );
      const activeId = headings[index]?.id;
      links.forEach((link) => {
        if (activeId && link.hash === `#${encodeURIComponent(activeId)}`)
          link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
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
  });
}
