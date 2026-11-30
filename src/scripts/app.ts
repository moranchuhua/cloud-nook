import { initializeDialog } from './dialog';
import { initializeFilters, initializeSearch } from './filters';
import { initializeParticles } from './particles';
import { initializePointerEffects } from './pointer';
import { initializeReading } from './reading';
import { initializeTheme } from './theme';
import { effects } from '../config/site';
import type { Cleanup, PageContext } from './lifecycle';

// 每次切页或媒体条件变化，都销毁上一轮交互，避免重复监听和残留动画。
let dispose: Cleanup | undefined;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

function initialize() {
  dispose?.();

  const controller = new AbortController();
  const cleanups: Cleanup[] = [];
  const page: PageContext = {
    signal: controller.signal,
    animated: effects.enabled && !reduced.matches,
    fine: matchMedia('(pointer: fine) and (min-width: 761px)'),
    cleanups,
    on(target, event, callback, options = {}) {
      target.addEventListener(event, callback, { ...options, signal: controller.signal });
    },
  };

  document.body.dataset.effects = String(page.animated);
  dispose = () => {
    controller.abort();
    // 后创建的资源先释放，动画先恢复样式，再由鼠标特效清除内联变换。
    [...cleanups].reverse().forEach((cleanup) => cleanup());
  };

  initializeTheme(page);
  initializeDialog(page);
  initializeFilters(page);
  initializeSearch(page);
  initializePointerEffects(page);
  initializeReading(page);
  initializeParticles(page);
  page.on(reduced, 'change', initialize);
  page.on(page.fine, 'change', initialize);

  // 基础交互不依赖 GSAP。没有动画目标或用户减少动画时，不下载动画模块。
  if (page.animated && document.querySelector('.hero-enter, [data-reveal], .scene-art')) {
    void import('./animations')
      .then(({ initializeAnimations }) => {
        // 下载期间可能已切页或改变断点，过期初始化不得触碰新页面。
        if (!page.signal.aborted) cleanups.push(initializeAnimations(page));
      })
      .catch((error: unknown) => console.error('页面动画加载失败：', error));
  }
}

document.addEventListener('astro:page-load', initialize);
document.addEventListener('astro:before-swap', (event) => {
  if (reduced.matches) {
    const { viewTransition } = event;
    // 跳过动效会拒绝 ready，但 Astro 仍会完成页面交换。
    void viewTransition.ready.catch(() => {});
    viewTransition.skipTransition();
  }
  dispose?.();
  dispose = undefined;
  event.newDocument.documentElement.dataset.theme = document.documentElement.dataset.theme;
});
