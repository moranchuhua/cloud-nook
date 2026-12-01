import { daylight } from '../config/site';
import type { PageContext } from './lifecycle';

type Theme = 'light' | 'dark';
let manualTheme: Theme | undefined;
try {
  const saved = localStorage.getItem('cloud-theme');
  if (saved === 'light' || saved === 'dark') manualTheme = saved;
} catch {}

export function resolveTheme(): Theme {
  const hour = new Date().getHours();
  return manualTheme ?? (hour >= daylight.startHour && hour < daylight.endHour ? 'light' : 'dark');
}

export function initializeTheme({ on }: PageContext) {
  const themeButton = document.querySelector('.theme-toggle');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const scene = document.querySelector('.scene');

  // 视觉主题、浏览器工具栏颜色和无障碍文案必须同步更新。
  const setTheme = (theme: Theme) => {
    const dark = theme === 'dark';
    document.documentElement.dataset.theme = theme;
    themeColor?.setAttribute('content', dark ? '#151d30' : '#f7faff');
    themeButton?.setAttribute('aria-label', dark ? '切换到白昼主题' : '切换到夜间主题');
    themeButton?.setAttribute('aria-pressed', String(dark));
    scene?.setAttribute(
      'aria-label',
      dark
        ? '夜间云间小筑：月亮、星光与亮着暖灯的窗边书桌'
        : '白昼云间小筑：晴空、远山与窗边的书桌和白猫',
    );
  };
  const current = document.documentElement.dataset.theme;
  setTheme(current === 'dark' || current === 'light' ? current : resolveTheme());
  if (themeButton)
    on(themeButton, 'click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      manualTheme = next;
      setTheme(next);
      try {
        localStorage.setItem('cloud-theme', next);
      } catch {}
    });
}
