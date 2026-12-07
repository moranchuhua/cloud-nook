import type { PageContext } from './lifecycle';
import { activeHeadingIndex, matchHeadingLinks, readingProgress } from './reading-position';

/** 进度和目录共用一帧位置采样，兼容反向滚动、锚点跳转与图片加载。 */
export function initializeReading({ on, cleanups, signal }: PageContext) {
  const article = document.querySelector<HTMLElement>('#article-body');
  if (!article) return;

  const progress = document.querySelector<HTMLElement>('.reading-progress');
  const toc = document.querySelector<HTMLDetailsElement>('.post-toc details');
  const list = toc?.querySelector<HTMLElement>('.toc-links');
  const entries = matchHeadingLinks(
    article.querySelectorAll<HTMLElement>('h2[id], h3[id]'),
    list?.querySelectorAll<HTMLAnchorElement>('a[href^="#"]') ?? [],
  );
  const mobile = matchMedia('(max-width: 760px)');
  let activeLink: HTMLAnchorElement | undefined;
  let lastProgress = 0;
  let frame = 0;

  const revealActiveLink = () => {
    if (mobile.matches || !list || !activeLink) return;
    const link = activeLink.getBoundingClientRect();
    const viewport = list.getBoundingClientRect();
    if (link.top < viewport.top) list.scrollTop += link.top - viewport.top;
    else if (link.bottom > viewport.bottom) list.scrollTop += link.bottom - viewport.bottom;
  };

  if (toc && list) {
    const syncDisclosure = () => {
      toc.open = !mobile.matches;
      revealActiveLink();
    };
    syncDisclosure();
    on(mobile, 'change', syncDisclosure);
    on(list, 'click', (event) => {
      if (
        !mobile.matches ||
        !(event instanceof MouseEvent) ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      )
        return;
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      const heading = entries.find((entry) => entry.link === link)?.heading;
      if (!heading) return;

      // 保留原生锚点导航，并在折叠后把键盘焦点移到正文。
      toc.open = false;
      if (!heading.hasAttribute('tabindex')) heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    });
  }

  const update = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (signal.aborted) return;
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
        revealActiveLink();
      }
    });
  };
  on(window, 'scroll', update, { passive: true });
  on(window, 'resize', () => {
    update();
    revealActiveLink();
  });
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
