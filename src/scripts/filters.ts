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

function normalizeSearchText(text: string): string {
  return text.normalize().replace(/\s+/g, ' ').trim().toLocaleLowerCase('zh-CN');
}

async function loadSearchIndex(url: string, signal: AbortSignal): Promise<Map<string, string>> {
  const response = await fetch(url, { signal, cache: 'no-cache' });
  if (!response.ok) throw new Error(`正文索引请求失败（${response.status}）`);

  const data: unknown = await response.json();
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw new Error('正文索引格式无效');
  }
  const entries: [string, unknown][] = Object.entries(data);
  const index = new Map<string, string>();
  for (const [id, text] of entries) {
    if (typeof text !== 'string') throw new Error('正文索引格式无效');
    index.set(id, normalizeSearchText(text));
  }
  return index;
}

export function initializeSearch({ on, signal }: PageContext) {
  const input = document.querySelector<HTMLInputElement>('#post-search');
  if (!input) return;
  const folderSelect = document.querySelector<HTMLSelectElement>('#post-folder');

  const rows = Array.from(document.querySelectorAll<HTMLElement>('[data-search]'), (element) => ({
    element,
    id: element.dataset.searchId,
    text: normalizeSearchText(element.dataset.search ?? ''),
  }));
  const label = document.getElementById('search-count');
  const empty = document.getElementById('search-empty');
  const indexUrl = rows.some(({ id }) => id !== undefined) ? input.dataset.searchIndex : undefined;
  let index: Map<string, string> | undefined;
  let loading = false;
  let failed = false;

  const update = () => {
    const query = normalizeSearchText(input.value);
    const folder = folderSelect?.value ?? '';
    let count = 0;
    let changed = false;

    rows.forEach(({ element, id, text }) => {
      const matches = text.includes(query) || (id !== undefined && index?.get(id)?.includes(query));
      const hidden = !matches || (folder !== '' && element.dataset.folder !== folder);
      if (setHidden(element, hidden)) changed = true;
      if (!hidden) count++;
    });

    const pending = Boolean(query && loading);
    let message = `${query || folder ? '找到' : '共'} ${count} 篇文章`;
    if (pending) message = '正在搜索公开文章正文…';
    else if (query && failed) message += '。正文搜索暂不可用，可修改关键词重试。';
    if (label && label.textContent !== message) label.textContent = message;
    if (empty) setHidden(empty, pending || count > 0);
    if (changed) document.dispatchEvent(new Event('cloud:layout-change'));
  };

  async function fetchIndex(url: string) {
    try {
      index = await loadSearchIndex(url, signal);
    } catch {
      failed = true;
    } finally {
      loading = false;
      if (!signal.aborted) update();
    }
  }

  const search = () => {
    if (indexUrl && input.value.trim() && !index && !loading) {
      loading = true;
      failed = false;
      void fetchIndex(indexUrl);
    }
    update();
  };

  on(input, 'input', search);
  if (folderSelect) on(folderSelect, 'change', search);
  search();
}
