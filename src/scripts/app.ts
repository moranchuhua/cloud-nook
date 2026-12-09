import { initializeBackground, resolveBackground } from './background';
import { initializeCursorTrail } from './cursor-trail';
import { initializeDialog } from './dialog';
import { initializeFilters, initializeSearch } from './filters';
import { initializeImagePreview } from './image-preview';
import { initializeMermaid } from './mermaid-diagrams';
import { initializeParticles } from './particles';
import { initializePointerEffects } from './pointer';
import { initializePostUnlock } from './post-unlock';
import { initializeReading } from './reading';
import { initializeTheme, resolveTheme } from './theme';
import { initializeTables } from './tables';
import { effects } from '../config/site';
import { createPageContext, type Cleanup, type EffectsContext } from './lifecycle';

let disposePage: Cleanup | undefined;
let disposeEffects: Cleanup | undefined;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const fine = matchMedia('(pointer: fine) and (min-width: 761px)');

function initializeEffects() {
  disposeEffects?.();
  const context = createPageContext();
  disposeEffects = context.dispose;
  const page: EffectsContext = {
    ...context.page,
    animated: effects.enabled && !reduced.matches,
    fine,
  };

  const body = document.body;
  body.dataset.effects = String(page.animated);
  if (page.animated) {
    const syncVisibility = () => body.toggleAttribute('data-effects-paused', document.hidden);
    syncVisibility();
    page.on(document, 'visibilitychange', syncVisibility);
    page.cleanups.push(() => body.removeAttribute('data-effects-paused'));
  }
  initializePointerEffects(page);
  initializeCursorTrail(page);
  initializeParticles(page);

  // 基础交互不依赖 GSAP。没有动画目标或用户减少动画时，不下载动画模块。
  if (page.animated && document.querySelector('.hero-enter, [data-reveal], .scene-art')) {
    void import('./animations')
      .then(({ initializeAnimations }) => {
        // 下载期间可能已切页或改变断点，过期初始化不得触碰新页面。
        if (!page.signal.aborted) page.cleanups.push(initializeAnimations(page));
      })
      .catch((error: unknown) => console.error('页面动画加载失败：', error));
  }
}

document.addEventListener('astro:page-load', () => {
  disposePage?.();
  const { page, dispose } = createPageContext();
  disposePage = dispose;

  initializeTheme(page);
  initializeBackground(page);
  initializeDialog(page);
  initializeFilters(page);
  initializeSearch(page);
  const initializeArticle = () => {
    initializeMermaid(page);
    initializeTables(page);
    initializeImagePreview(page);
    initializeReading(page);
  };
  if (!initializePostUnlock(page, initializeArticle)) initializeArticle();
  initializeEffects();
  page.on(reduced, 'change', initializeEffects);
  page.on(fine, 'change', initializeEffects);
});
document.addEventListener('astro:before-swap', (event) => {
  if (reduced.matches) {
    const { viewTransition } = event;
    // 跳过动效会拒绝 ready，但 Astro 仍会完成页面交换。
    void viewTransition.ready.catch(() => {});
    viewTransition.skipTransition();
  }
  disposeEffects?.();
  disposeEffects = undefined;
  disposePage?.();
  disposePage = undefined;
  event.newDocument.documentElement.dataset.theme = resolveTheme();
  event.newDocument.documentElement.dataset.background = resolveBackground();
});
