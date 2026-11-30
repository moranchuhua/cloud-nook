import type { Container, Engine, ISourceOptions } from '@tsparticles/engine';
import { effects } from '../config/site';
import type { EffectsContext } from './lifecycle';

let enginePromise: Promise<Engine> | undefined;

function loadEngine() {
  return (enginePromise ??= Promise.all([
    import('@tsparticles/engine'),
    import('@tsparticles/slim'),
  ])
    .then(async ([{ tsParticles }, { loadSlim }]) => {
      // 4.6 的入口只导出共享实例，它的插件注册可能已被其他脚本关闭。
      const ParticleEngine = tsParticles.constructor as new () => Engine;
      const engine = new ParticleEngine();
      await loadSlim(engine);
      await engine.init();
      return engine;
    })
    .catch((error: unknown) => {
      enginePromise = undefined;
      throw error;
    }));
}

function particleOptions(
  variant: string | undefined,
  dark: boolean,
  compact: boolean,
  interactive: boolean,
) {
  const scene = variant === 'scene';
  const reading = variant === 'reading';
  const budget = compact ? effects.mobileParticles : effects.particles;
  const count = scene ? budget.scene : reading ? Math.ceil(budget.site / 4) : budget.site;
  const colors = dark
    ? scene
      ? ['#aabaff', '#c0a9ed', '#ffe0a3']
      : ['#9eafea', '#d4bfdc', '#f5d7a2']
    : scene
      ? ['#75a8ce', '#d18cae', '#eec1d6']
      : ['#8fb2ce', '#a6c7dc'];

  const base = {
    autoPlay: false,
    fullScreen: false,
    // 固定为 1 倍像素密度，避免高分屏扩大整屏画布。
    detectRetina: false,
    fpsLimit: compact || !scene ? 30 : 45,
    pauseOnBlur: false,
    pauseOnOutsideViewport: false,
    particles: {
      number: { value: count },
      paint: { color: { value: colors }, fill: { enable: true } },
      shape: { type: dark && scene ? ['circle', 'star'] : 'circle' },
      size: { value: scene ? { min: 1.3, max: 3.8 } : { min: 1, max: 2.6 } },
      opacity: {
        value: scene ? { min: 0.18, max: 0.68 } : { min: 0.14, max: 0.36 },
        animation: { enable: dark, speed: 0.3 },
      },
      move: {
        enable: true,
        direction: reading ? 'top' : dark ? 'top-right' : 'bottom-right',
        speed: scene ? { min: 0.25, max: 0.65 } : { min: 0.15, max: 0.35 },
        straight: reading,
        outModes: { default: 'out' },
      },
    },
  } satisfies ISourceOptions;

  return {
    ...base,
    interactivity: {
      // 窗景画布位于内容下方，从页面获取与画布对齐的指针坐标。
      detectsOn: interactive && scene ? 'window' : 'parent',
      events: { onHover: { enable: interactive && scene, mode: 'repulse' } },
      modes: { repulse: { distance: 65, speed: 0.45, maxSpeed: 1.5 } },
    },
  };
}

export function initializeParticles({ on, cleanups, signal, animated, fine }: EffectsContext) {
  if (!animated) return;

  const root = document.documentElement;
  const scene = document.querySelector<HTMLElement>('.scene');
  const layers = Array.from(document.querySelectorAll<HTMLElement>('[data-particles]'), (host) => ({
    host,
    canvas: undefined as HTMLCanvasElement | undefined,
    instance: undefined as Container | undefined,
  }));
  if (!layers.length) return;

  const compact = !fine.matches || navigator.hardwareConcurrency <= 4;
  let sceneVisible = false;
  let generation = 0;

  const syncVisibility = () => {
    const hidden = document.hidden;
    scene?.classList.toggle('is-sleeping', hidden || !sceneVisible);
    for (const { host, instance } of layers) {
      if (!instance) continue;
      const play = !hidden && (host.dataset.particles !== 'scene' || sceneVisible);
      if (play && !instance.animationStatus) instance.play();
      if (!play && instance.animationStatus) instance.pause();
    }
  };

  const clear = () => {
    for (const layer of layers) {
      layer.instance?.destroy();
      layer.canvas?.remove();
      layer.instance = undefined;
      layer.canvas = undefined;
    }
  };

  const render = async () => {
    const current = ++generation;
    const obsolete = () => signal.aborted || current !== generation;
    clear();
    try {
      const engine = await loadEngine();
      if (obsolete()) return;

      const dark = root.dataset.theme === 'dark';
      await Promise.all(
        layers.map(async (layer) => {
          const canvas = document.createElement('canvas');
          layer.canvas = canvas;
          layer.host.append(canvas);
          const options = particleOptions(
            layer.host.dataset.particles,
            dark,
            compact,
            fine.matches,
          );
          const instance = await engine.load({ element: canvas, options });
          if (obsolete()) instance?.destroy();
          else layer.instance = instance;
        }),
      );
      if (!obsolete()) syncVisibility();
    } catch (error) {
      if (obsolete()) return;
      // 让同批尚未完成的实例在返回时自行销毁。
      generation++;
      clear();
      console.error('粒子背景加载失败：', error);
    }
  };

  const themeObserver = new MutationObserver(() => void render());
  themeObserver.observe(root, { attributeFilter: ['data-theme'] });
  const sceneObserver = scene
    ? new IntersectionObserver(([entry]) => {
        sceneVisible = entry.isIntersecting;
        syncVisibility();
      })
    : undefined;
  if (scene) sceneObserver?.observe(scene);
  on(document, 'visibilitychange', syncVisibility);
  cleanups.push(() => {
    themeObserver.disconnect();
    sceneObserver?.disconnect();
    clear();
    scene?.classList.remove('is-sleeping');
  });
  syncVisibility();
  void render();
}
