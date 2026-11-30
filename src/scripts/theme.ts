import { browserTranslator } from '../i18n/messages';
import type { PageContext } from './lifecycle';

export function initializeTheme({ on }: PageContext) {
  const t = browserTranslator();
  const themeButton = document.querySelector('.theme-toggle');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const scene = document.querySelector('.scene');

  // 视觉主题、浏览器工具栏颜色和无障碍文案必须同步更新。
  const setTheme = (theme: string) => {
    const dark = theme === 'dark';
    document.documentElement.dataset.theme = theme;
    themeColor?.setAttribute('content', dark ? '#151d30' : '#f7faff');
    themeButton?.setAttribute('aria-label', dark ? t('切换到白昼主题') : t('切换到夜间主题'));
    themeButton?.setAttribute('aria-pressed', String(dark));
    scene?.setAttribute(
      'aria-label',
      dark
        ? t('夜间云间小筑：月亮、星光与亮着暖灯的窗边书桌')
        : t('白昼云间小筑：晴空、远山与窗边的书桌和白猫'),
    );
  };
  setTheme(document.documentElement.dataset.theme || 'light');
  if (themeButton)
    on(themeButton, 'click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      setTheme(next);
      try {
        localStorage.setItem('cloud-theme', next);
      } catch {}
    });
  const systemTheme = matchMedia('(prefers-color-scheme: dark)');
  on(systemTheme, 'change', () => {
    let saved;
    try {
      saved = localStorage.getItem('cloud-theme');
    } catch {}
    // 系统主题只影响尚未作出手动选择的访客。
    if (saved !== 'light' && saved !== 'dark') setTheme(systemTheme.matches ? 'dark' : 'light');
  });
}
