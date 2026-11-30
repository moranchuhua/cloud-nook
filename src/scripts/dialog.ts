import { browserTranslator } from '../i18n/messages';
import type { PageContext } from './lifecycle';

export function initializeDialog({ on, cleanups }: PageContext) {
  const t = browserTranslator();
  const friend = document.querySelector('.scene-friend');
  const dialog = document.querySelector<HTMLElement>('.cat-dialog');
  let dialogueTimer: ReturnType<typeof setTimeout>;
  if (friend && dialog)
    on(friend, 'click', () => {
      // 连续点击复用一个关闭计时器，避免旧计时器提前关闭新气泡。
      clearTimeout(dialogueTimer);
      dialog.textContent =
        document.documentElement.dataset.theme === 'dark'
          ? t('灯还亮着呢。今晚也给你的灵感留一扇窗。')
          : t('今天的云很软，要一起发会儿呆吗？');
      dialog.hidden = !dialog.hidden;
      if (!dialog.hidden)
        dialogueTimer = setTimeout(() => {
          dialog.hidden = true;
        }, 5500);
    });
  on(document, 'keydown', (event) => {
    if ((event as KeyboardEvent).key === 'Escape' && dialog) dialog.hidden = true;
  });
  cleanups.push(() => clearTimeout(dialogueTimer));
}
