import { effects } from '../config/site';
import { createPointerFrame, type EffectsContext } from './lifecycle';

export function initializePointerEffects({ on, cleanups, animated, fine }: EffectsContext) {
  // 触屏、小屏和减少动画模式均保留普通卡片，不绑定鼠标变换。
  if (!animated || !fine.matches) return;

  const cards = Array.from(document.querySelectorAll<HTMLElement>('.work-card'), (card) => {
    const item = card.parentElement;
    const pointer = createPointerFrame((point) => {
      const rect = card.getBoundingClientRect();
      // 将鼠标坐标归一化为 0～1，让不同尺寸卡片共享相同的倾斜强度。
      const x = (point.x - rect.left) / rect.width;
      const y = (point.y - rect.top) / rect.height;

      card.style.transform = `perspective(900px) rotateX(${(0.5 - y) * effects.tilt}deg) rotateY(${(x - 0.5) * effects.tilt}deg)`;
      card.style.setProperty('--mx', `${x * 100}%`);
      card.style.setProperty('--my', `${y * 100}%`);
    });

    const reset = () => {
      pointer.cancel();
      card.style.transform = '';
      card.style.removeProperty('--mx');
      card.style.removeProperty('--my');
    };

    on(card, 'pointermove', pointer.schedule);
    on(card, 'pointerleave', reset);
    on(card, 'pointercancel', reset);
    cleanups.push(reset);
    return { item, reset };
  });
  if (cards.length)
    on(document, 'cloud:layout-change', () => {
      for (const { item, reset } of cards) if (item?.hidden) reset();
    });

  const hero = document.querySelector<HTMLElement>('.hero');
  const landscape = document.querySelector<HTMLElement>('.scene-landscape');
  if (!hero || !landscape) return;

  const caption = document.querySelector<HTMLElement>('.scene-caption');
  const pointer = createPointerFrame((point) => {
    const rect = hero.getBoundingClientRect();
    const x = ((point.x - rect.left) / rect.width - 0.5) * effects.parallax;
    const y = ((point.y - rect.top) / rect.height - 0.5) * effects.parallax;

    landscape.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    if (caption) caption.style.transform = `translate(${-x * 0.5}px, ${-y * 0.5}px)`;
  });

  const reset = () => {
    pointer.cancel();
    landscape.style.transform = '';
    if (caption) caption.style.transform = '';
  };

  on(hero, 'pointermove', pointer.schedule);
  on(hero, 'pointerleave', reset);
  cleanups.push(reset);
}
