import type { PageContext } from './lifecycle';

type Background = 'shown' | 'hidden';
let manualBackground: Background | undefined;
try {
  const saved = localStorage.getItem('cloud-background');
  if (saved === 'shown' || saved === 'hidden') manualBackground = saved;
} catch {}

export function resolveBackground(): Background {
  return manualBackground ?? 'shown';
}

export function initializeBackground({ on }: PageContext) {
  const button = document.querySelector('.background-toggle');

  const setBackground = (background: Background) => {
    const shown = background === 'shown';
    const label = shown ? '关闭背景图片' : '显示背景图片';
    document.documentElement.dataset.background = background;
    button?.setAttribute('aria-label', label);
    button?.setAttribute('title', label);
    button?.setAttribute('aria-pressed', String(shown));
  };

  setBackground(resolveBackground());
  if (button)
    on(button, 'click', () => {
      const next = resolveBackground() === 'shown' ? 'hidden' : 'shown';
      // 存储不可用时仍在内存中保留选择，供站内切页恢复。
      manualBackground = next;
      setBackground(next);
      try {
        localStorage.setItem('cloud-background', next);
      } catch {}
    });
}
