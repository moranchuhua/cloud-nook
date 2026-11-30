import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { EffectsContext } from './lifecycle';

gsap.registerPlugin(ScrollTrigger);

/** GSAP context 记录本轮动画，切页时统一还原样式并释放 ScrollTrigger。 */
export function initializeAnimations({ animated, fine, on }: EffectsContext) {
  const context = gsap.context(() => {
    if (!animated) return;
    if (document.querySelector('.hero-enter'))
      gsap.from('.hero-enter', {
        opacity: 0.25,
        y: 19,
        duration: 1,
        stagger: 0.12,
        ease: 'power2.out',
        clearProps: 'all',
      });
    gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((element) => {
      gsap.from(element, {
        opacity: 1,
        y: 25,
        duration: 0.85,
        delay: Number(element.style.getPropertyValue('--delay').replace('s', '')) || 0,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: element, start: 'top 94%', once: true },
      });
    });
    const art = document.querySelector('.scene-art');
    if (art && fine.matches)
      gsap.to(art, {
        y: 35,
        ease: 'none',
        scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 1 },
      });
  });
  let refreshFrame = 0;
  on(document, 'cloud:layout-change', () => {
    if (refreshFrame) return;
    refreshFrame = requestAnimationFrame(() => {
      refreshFrame = 0;
      ScrollTrigger.refresh();
    });
  });
  return () => {
    cancelAnimationFrame(refreshFrame);
    context.revert();
  };
}
