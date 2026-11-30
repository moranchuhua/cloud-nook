import { effects } from '../config/site';
import type { EffectsContext } from './lifecycle';

export function initializeParticles({ on, cleanups, animated, fine }: EffectsContext) {
  if (!animated) return;
  const canvas = document.querySelector<HTMLCanvasElement>('#particles');
  const context = canvas?.getContext('2d');
  if (canvas && context) {
    let width = innerWidth,
      height = innerHeight,
      animationFrame = 0,
      previousTime = 0,
      isHeroVisible = !!document.querySelector('.hero');
    // 小屏或低核心数设备减少粒子，DPR 也设上限，控制 Canvas 像素开销。
    const isLowPower = navigator.hardwareConcurrency <= 4;
    const particleCount = fine.matches && !isLowPower ? effects.particles : effects.mobileParticles;
    const petals = Array.from({ length: particleCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: 1 + Math.random() * 2.2,
      speed: 0.15 + Math.random() * 0.35,
      phase: Math.random() * 6.28,
    }));
    const sparks: { x: number; y: number; life: number; radius: number }[] = [];
    const resize = () => {
      width = innerWidth;
      height = innerHeight;
      const ratio = Math.min(devicePixelRatio || 1, effects.maxPixelRatio);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    resize();
    on(window, 'resize', resize, { passive: true });
    const draw = (time: number) => {
      animationFrame = 0;
      if (document.hidden || (!isHeroVisible && !sparks.length)) {
        context.clearRect(0, 0, width, height);
        return;
      }
      // 按帧间隔校正速度，并限制后台恢复时的单帧位移。
      const delta = Math.min((time - previousTime) / 16.67 || 1, 2);
      previousTime = time;
      context.clearRect(0, 0, width, height);
      const dark = document.documentElement.dataset.theme === 'dark';
      if (isHeroVisible)
        petals.forEach((petal) => {
          petal.y += petal.speed * delta;
          petal.x += Math.sin(petal.phase + time * 0.0003) * 0.25 * delta;
          if (petal.y > height + 8) {
            petal.y = -8;
            petal.x = Math.random() * width;
          }
          context.save();
          context.translate(petal.x, petal.y);
          context.rotate(petal.phase + time * 0.0002);
          context.globalAlpha = dark ? 0.55 : 0.4;
          context.fillStyle = dark ? '#f5d4df' : '#dfa5bd';
          context.beginPath();
          context.ellipse(0, 0, petal.radius, petal.radius * 0.45, 0, 0, Math.PI * 2);
          context.fill();
          context.restore();
        });
      for (let index = sparks.length - 1; index >= 0; index--) {
        const spark = sparks[index];
        spark.life -= 0.025 * delta;
        spark.y -= 0.25 * delta;
        if (spark.life <= 0) {
          sparks.splice(index, 1);
          continue;
        }
        context.save();
        context.globalAlpha = spark.life * 0.6;
        context.fillStyle = dark ? '#f6deae' : '#7fa7c7';
        context.translate(spark.x, spark.y);
        context.beginPath();
        context.moveTo(0, -spark.radius);
        context.lineTo(spark.radius * 0.25, -spark.radius * 0.25);
        context.lineTo(spark.radius, 0);
        context.lineTo(spark.radius * 0.25, spark.radius * 0.25);
        context.lineTo(0, spark.radius);
        context.lineTo(-spark.radius * 0.25, spark.radius * 0.25);
        context.lineTo(-spark.radius, 0);
        context.lineTo(-spark.radius * 0.25, -spark.radius * 0.25);
        context.closePath();
        context.fill();
        context.restore();
      }
      animationFrame = requestAnimationFrame(draw);
    };
    // 离开首页场景且没有尾迹时停止绘制，重新可见或产生尾迹时再唤醒。
    const wake = () => {
      if (!animationFrame && !document.hidden && (isHeroVisible || sparks.length)) {
        previousTime = performance.now();
        animationFrame = requestAnimationFrame(draw);
      }
    };
    let lastSpark = 0;
    if (fine.matches)
      on(
        window,
        'pointermove',
        (event) => {
          const pointer = event as PointerEvent;
          if (performance.now() - lastSpark < 65) return;
          lastSpark = performance.now();
          if (sparks.length < 24)
            sparks.push({
              x: pointer.clientX,
              y: pointer.clientY,
              life: 1,
              radius: 2 + Math.random() * 3,
            });
          wake();
        },
        { passive: true },
      );
    const scene = document.querySelector<HTMLElement>('.scene');
    const sync = () => {
      scene?.classList.toggle('is-sleeping', document.hidden || !isHeroVisible);
      if (document.hidden) {
        cancelAnimationFrame(animationFrame);
        animationFrame = 0;
        context.clearRect(0, 0, width, height);
      } else wake();
    };
    const heroObserver = new IntersectionObserver((entries) => {
      isHeroVisible = entries[0].isIntersecting;
      sync();
    });
    const hero = document.querySelector('.hero');
    if (hero) heroObserver.observe(hero);
    on(document, 'visibilitychange', sync);
    sync();
    cleanups.push(() => {
      cancelAnimationFrame(animationFrame);
      heroObserver.disconnect();
      context.clearRect(0, 0, width, height);
      scene?.classList.remove('is-sleeping');
    });
  }
}
