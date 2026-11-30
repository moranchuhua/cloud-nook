import { postCount, type Locale } from '../i18n/messages';
import type { PageContext } from './lifecycle';

export function initializeFilters({ on }: PageContext) {
  const filters = document.querySelectorAll<HTMLButtonElement>('[data-filter]');
  const cards = document.querySelectorAll<HTMLElement>('#work-grid .work-card');
  filters.forEach((button) =>
    on(button, 'click', () => {
      filters.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
      let count = 0;
      cards.forEach((card) => {
        card.hidden =
          button.dataset.filter !== '' && card.dataset.category !== button.dataset.filter;
        if (!card.hidden) count++;
      });
      const countNode = document.getElementById('work-count');
      if (countNode) countNode.textContent = String(count);
      // 只通知布局变化；是否刷新动画由按需加载的动画模块决定。
      document.dispatchEvent(new Event('cloud:layout-change'));
    }),
  );
}

export function initializeSearch({ on }: PageContext) {
  const locale: Locale = document.documentElement.lang === 'en' ? 'en' : 'zh-cn';
  const input = document.querySelector<HTMLInputElement>('#post-search');
  if (!input) return;

  const rows = Array.from(document.querySelectorAll<HTMLElement>('[data-search]'), (element) => ({
    element,
    text: (element.dataset.search ?? '').toLocaleLowerCase(locale),
  }));
  const label = document.getElementById('search-count');
  const empty = document.getElementById('search-empty');

  const search = () => {
    const query = input.value.trim().toLocaleLowerCase(locale);
    let count = 0;
    let changed = false;

    rows.forEach(({ element, text }) => {
      const hidden = !text.includes(query);
      if (element.hidden !== hidden) {
        element.hidden = hidden;
        changed = true;
      }
      if (!hidden) count++;
    });

    if (label) label.textContent = postCount(locale, count, Boolean(query));
    if (empty) empty.hidden = count > 0;
    if (changed) document.dispatchEvent(new Event('cloud:layout-change'));
  };

  on(input, 'input', search);
  search();
}
