import { createPointerFrame, type EffectsContext } from './lifecycle';

const starCount = 12;
const lifetime = 360;
const minimumInterval = 24;
const minimumDistance = 10;

export function initializeCursorTrail({ on, cleanups, signal, animated, fine }: EffectsContext) {
  if (!animated || !fine.matches) return;

  const layer = document.createElement('div');
  layer.className = 'cursor-trail';
  layer.setAttribute('aria-hidden', 'true');

  const stars = Array.from({ length: starCount }, () => {
    const element = document.createElement('span');
    element.className = 'cursor-trail-star';
    layer.append(element);
    const star: { element: HTMLElement; animation?: Animation } = { element };
    return star;
  });
  document.body.append(layer);

  let nextStar = 0;
  let lastEmission: { x: number; y: number; time: number } | undefined;
  const pointer = createPointerFrame(({ x, y }) => {
    if (signal.aborted || document.hidden) return;

    const time = performance.now();
    if (
      lastEmission &&
      (time - lastEmission.time < minimumInterval ||
        Math.hypot(x - lastEmission.x, y - lastEmission.y) < minimumDistance)
    ) {
      return;
    }

    const star = stars[nextStar];
    nextStar = (nextStar + 1) % stars.length;
    lastEmission = { x, y, time };
    star.animation?.cancel();
    star.animation = star.element.animate(
      [
        { transform: `translate(${x - 4}px, ${y - 4}px) scale(1)`, opacity: 0.72 },
        { transform: `translate(${x - 4}px, ${y - 13}px) scale(0.35)`, opacity: 0 },
      ],
      { duration: lifetime, easing: 'ease-out' },
    );
  });

  const stop = () => {
    pointer.cancel();
    lastEmission = undefined;
  };

  const clear = () => {
    stop();
    for (const star of stars) {
      star.animation?.cancel();
      star.animation = undefined;
    }
  };

  const stopMouse: EventListener = (event) => {
    if (event instanceof PointerEvent && event.pointerType === 'mouse') stop();
  };

  on(
    window,
    'pointermove',
    (event) => {
      if (event instanceof PointerEvent && event.pointerType === 'mouse') pointer.schedule(event);
    },
    { passive: true },
  );
  on(document.documentElement, 'pointerleave', stopMouse);
  on(window, 'pointercancel', stopMouse);
  on(window, 'blur', clear);
  on(document, 'visibilitychange', () => {
    if (document.hidden) clear();
  });
  cleanups.push(() => {
    clear();
    layer.remove();
  });
}
