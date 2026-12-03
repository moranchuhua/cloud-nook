import type { PageContext } from './lifecycle';

export function initializeTables({ signal, cleanups }: PageContext) {
  for (const table of document.querySelectorAll<HTMLTableElement>('.prose table')) {
    if (table.closest('.table-scroll')) continue;

    const container = document.createElement('div');
    container.className = 'table-container';
    const scroll = document.createElement('div');
    scroll.className = 'table-scroll';
    const hint = document.createElement('div');
    hint.className = 'table-scroll-hint';
    hint.textContent = '左右滑动查看完整表格';
    hint.hidden = true;
    hint.setAttribute('aria-hidden', 'true');

    // 短字段保持完整；显式换行或包含段落等结构的单元格保留作者的排版。
    const compactCells = [...table.querySelectorAll('td')].filter((cell) => {
      const text = cell.textContent?.trim() ?? '';
      return [...text].length <= 24 && !cell.querySelector('br, p, ul, ol, pre, blockquote, table');
    });
    compactCells.forEach((cell) => cell.classList.add('table-cell-compact'));

    table.replaceWith(container);
    container.append(scroll, hint);
    scroll.append(table);

    const updateOverflow = () => {
      if (signal.aborted) return;
      const overflowing = scroll.scrollWidth > scroll.clientWidth + 1;
      hint.hidden = !overflowing;
      if (overflowing) {
        scroll.tabIndex = 0;
        scroll.setAttribute('role', 'region');
        scroll.setAttribute('aria-label', '表格，可左右滚动查看完整内容');
      } else {
        scroll.removeAttribute('tabindex');
        scroll.removeAttribute('role');
        scroll.removeAttribute('aria-label');
      }
    };
    const observer = new ResizeObserver(updateOverflow);
    observer.observe(scroll);
    observer.observe(table);
    updateOverflow();

    cleanups.push(() => {
      observer.disconnect();
      compactCells.forEach((cell) => cell.classList.remove('table-cell-compact'));
      container.replaceWith(table);
    });
  }
}
