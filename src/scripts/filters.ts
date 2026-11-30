import type { PageContext } from './lifecycle';

function setHidden(element: HTMLElement, hidden: boolean): boolean {
  if (element.hidden === hidden) return false;
  element.hidden = hidden;
  return true;
}

export function initializeFilters({ on }: PageContext) {
  const filters = document.querySelectorAll<HTMLButtonElement>('[data-filter]');
  if (!filters.length) return;
  const cards = document.querySelectorAll<HTMLElement>('#work-grid .work-card-item');
  const countNode = document.getElementById('work-count');

  filters.forEach((button) =>
    on(button, 'click', () => {
      filters.forEach((filter) => {
        const pressed = String(filter === button);
        if (filter.getAttribute('aria-pressed') !== pressed)
          filter.setAttribute('aria-pressed', pressed);
      });
      let count = 0;
      let changed = false;
      const category = button.dataset.filter;
      cards.forEach((card) => {
        const hidden = category !== '' && card.dataset.category !== category;
        if (setHidden(card, hidden)) changed = true;
        if (!hidden) count++;
      });
      if (countNode && countNode.textContent !== String(count))
        countNode.textContent = String(count);
      // 只通知布局变化；是否刷新动画由按需加载的动画模块决定。
      if (changed) document.dispatchEvent(new Event('cloud:layout-change'));
    }),
  );
}

export function initializeSearch({ on }: PageContext) {
  const input = document.querySelector<HTMLInputElement>('#post-search');
  if (!input) return;
  const folderSelect = document.querySelector<HTMLSelectElement>('#post-folder');

  const rows = Array.from(document.querySelectorAll<HTMLElement>('[data-search]'), (element) => ({
    element,
    text: (element.dataset.search ?? '').toLocaleLowerCase('zh-CN'),
  }));
  const label = document.getElementById('search-count');
  const empty = document.getElementById('search-empty');

  const search = () => {
    const query = input.value.trim().toLocaleLowerCase('zh-CN');
    const folder = folderSelect?.value ?? '';
    let count = 0;
    let changed = false;

    rows.forEach(({ element, text }) => {
      const hidden = !text.includes(query) || (folder !== '' && element.dataset.folder !== folder);
      if (setHidden(element, hidden)) changed = true;
      if (!hidden) count++;
    });

    const message = `${query || folder ? '找到' : '共'} ${count} 篇文章`;
    if (label && label.textContent !== message) label.textContent = message;
    if (empty) setHidden(empty, count > 0);
    if (changed) document.dispatchEvent(new Event('cloud:layout-change'));
  };

  on(input, 'input', search);
  if (folderSelect) on(folderSelect, 'change', search);
  search();
}
