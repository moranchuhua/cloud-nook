import assert from 'node:assert/strict';
import test from 'node:test';
import { initializeFilters, initializeSearch } from '../src/scripts/filters.ts';
import {
  activeHeadingIndex,
  matchHeadingLinks,
  readingProgress,
} from '../src/scripts/reading-position.ts';
import { pinnedFirst } from '../src/utils/content.ts';

test('置顶文章优先且保留原发布日期，未置顶文章仍按日期倒序', () => {
  const entry = (id, date, pinned) => ({
    id,
    data: { date: new Date(date), ...(pinned === undefined ? {} : { pinned }) },
  });
  const posts = [
    entry('latest', '2026-11-21'),
    entry('pinned-old', '2020-01-01', true),
    entry('pinned-new', '2024-01-01', true),
    entry('older', '2026-01-01', false),
  ];
  const sorted = [...posts].sort(pinnedFirst);
  assert.deepEqual(
    sorted.map(({ id }) => id),
    ['pinned-new', 'pinned-old', 'latest', 'older'],
  );
  assert.equal(sorted[1].data.date.toISOString(), '2020-01-01T00:00:00.000Z');
  assert.equal(sorted[2].data.date.toISOString(), '2026-11-21T00:00:00.000Z');

  const unpinned = [entry('a', '2024-01-01'), entry('b', '2025-01-01', false)];
  assert.deepEqual(
    [...unpinned].sort(pinnedFirst).map(({ id }) => id),
    ['b', 'a'],
  );
});

test('短文全部可见即完成，尚未进入视口时为零', () => {
  assert.equal(readingProgress(400, 200, 900), 1);
  assert.equal(readingProgress(900, 200, 900), 0);
  assert.equal(readingProgress(800, 200, 900), 0.5);
  assert.equal(readingProgress(-100, 200, 900), 1);
});

test('长文在正文顶端开始、底端进入视口时完成，空正文不产生无效值', () => {
  assert.equal(readingProgress(300, 2000, 800), 0);
  assert.equal(readingProgress(-600, 2000, 800), 0.5);
  assert.equal(readingProgress(-1200, 2000, 800), 1);
  assert.equal(readingProgress(-2000, 2000, 800), 1);
  assert.equal(readingProgress(0, 0, 800), 0);
});

test('目录支持向下阅读、长章节、向上回滚和直接跳转', () => {
  assert.equal(activeHeadingIndex([200, 900, 2000], 100), -1);
  assert.equal(activeHeadingIndex([-800, -100, 1000], 100), 1);
  assert.equal(activeHeadingIndex([-1600, -900, 200], 100), 1);
  assert.equal(activeHeadingIndex([-100, 600, 1700], 100), 0);
  assert.equal(activeHeadingIndex([-1700, -1000, 100.5], 100), 2);
  assert.equal(activeHeadingIndex([], 100), -1);
});

test('正文末尾标题无需到达顶部阅读线；锚点容许 CSS 留白与子像素误差', () => {
  const tops = [-1198.8, -980, -418, -267, 129.9];
  const completed = readingProgress(-1198.8, 1419.3, 566) === 1;
  assert.equal(completed, true);
  assert.equal(activeHeadingIndex(tops, completed ? 566 : 100), 4);
  // 标题停在 130.2px，减去自身 30px 的 scroll-margin 后，应命中 100px 阅读线。
  assert.equal(activeHeadingIndex([130.2 - 30, 500], 100), 0);
});

test('目录按正文顺序匹配中文锚点，跳过失效链接和未收录的标题', () => {
  const first = { id: '第一章' };
  const last = { id: '进度-100%' };
  const firstLink = { hash: '#第一章' };
  const lastLink = { hash: `#${encodeURIComponent(last.id)}` };
  assert.deepEqual(
    matchHeadingLinks(
      [first, { id: '正文内临时标题' }, last, { id: last.id }],
      [{ hash: '#missing' }, lastLink, { hash: '#%E4%' }, firstLink, { ...firstLink }],
    ),
    [
      { heading: first, link: firstLink },
      { heading: last, link: lastLink },
    ],
  );
  assert.deepEqual(matchHeadingLinks([first], []), []);
});

function mockListDocument(t, selectors, ids) {
  const document = Object.assign(new EventTarget(), {
    querySelectorAll: (selector) => selectors[selector] ?? [],
    querySelector: (selector) => selectors[selector]?.[0] ?? null,
    getElementById: (id) => ids[id] ?? null,
  });
  globalThis.document = document;
  t.after(() => delete globalThis.document);

  let changes = 0;
  document.addEventListener('cloud:layout-change', () => changes++);
  return {
    signal: new AbortController().signal,
    on: (target, event, callback) => target.addEventListener(event, callback),
    changes: () => changes,
  };
}

test('作品筛选仅在卡片可见状态变化时通知布局更新', (t) => {
  const button = (filter, pressed) => {
    const attributes = new Map([['aria-pressed', String(pressed)]]);
    return Object.assign(new EventTarget(), {
      dataset: { filter },
      getAttribute: (name) => attributes.get(name),
      setAttribute: (name, value) => attributes.set(name, value),
    });
  };
  const all = button('', true);
  const design = button('设计', false);
  const cards = ['设计', '交互'].map((category) => ({ hidden: false, dataset: { category } }));
  const count = { textContent: '2' };
  const page = mockListDocument(
    t,
    { '[data-filter]': [all, design], '#work-grid .work-card-item': cards },
    { 'work-count': count },
  );
  initializeFilters(page);
  all.dispatchEvent(new Event('click'));
  assert.equal(page.changes(), 0);
  design.dispatchEvent(new Event('click'));
  design.dispatchEvent(new Event('click'));
  assert.deepEqual(
    cards.map((card) => card.hidden),
    [false, true],
  );
  assert.equal(count.textContent, '1');
  assert.equal(design.getAttribute('aria-pressed'), 'true');
  assert.equal(all.getAttribute('aria-pressed'), 'false');
  assert.equal(page.changes(), 1);
  all.dispatchEvent(new Event('click'));
  assert.equal(count.textContent, '2');
  assert.equal(page.changes(), 2);
});

test('搜索保留匹配与空状态，结果相同的关键词不会通知布局更新', (t) => {
  const input = Object.assign(new EventTarget(), { value: '' });
  const rows = ['Astro 建站', '收集云朵'].map((search) => ({ hidden: false, dataset: { search } }));
  const count = { textContent: '' };
  const empty = { hidden: true };
  const page = mockListDocument(
    t,
    { '#post-search': [input], '[data-search]': rows },
    { 'search-count': count, 'search-empty': empty },
  );
  initializeSearch(page);
  assert.equal(page.changes(), 0);
  const search = (value) => {
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  search(' ASTRO ');
  search('建站');
  assert.deepEqual(
    rows.map((row) => row.hidden),
    [false, true],
  );
  assert.equal(count.textContent, '找到 1 篇文章');
  assert.equal(page.changes(), 1);
  search('找不到');
  assert.equal(empty.hidden, false);
  assert.equal(count.textContent, '找到 0 篇文章');
  search('');
  assert.equal(empty.hidden, true);
  assert.equal(count.textContent, '共 2 篇文章');
  assert.equal(page.changes(), 3);
});

test('文章目录筛选与关键词搜索同时生效', (t) => {
  const input = Object.assign(new EventTarget(), { value: '构建' });
  const folder = Object.assign(new EventTarget(), { value: '' });
  const rows = [
    { hidden: false, dataset: { search: '构建应用', folder: '/' } },
    { hidden: false, dataset: { search: '构建镜像', folder: '/持续集成' } },
    { hidden: false, dataset: { search: '部署应用', folder: '/持续集成' } },
  ];
  const count = { textContent: '' };
  const page = mockListDocument(
    t,
    { '#post-search': [input], '#post-folder': [folder], '[data-search]': rows },
    { 'search-count': count },
  );

  initializeSearch(page);
  assert.equal(count.textContent, '找到 2 篇文章');
  folder.value = '/持续集成';
  folder.dispatchEvent(new Event('change'));
  assert.deepEqual(
    rows.map((row) => row.hidden),
    [true, false, true],
  );
  assert.equal(count.textContent, '找到 1 篇文章');
});

test('首次输入时才加载正文索引，并用最新关键词和目录筛选', async (t) => {
  const input = Object.assign(new EventTarget(), {
    value: '',
    dataset: { searchIndex: '/blog/post-search.json' },
  });
  const folder = Object.assign(new EventTarget(), { value: '' });
  const rows = [
    { hidden: false, dataset: { search: '文章甲', searchId: 'a', folder: '/' } },
    { hidden: false, dataset: { search: '文章乙', searchId: 'b', folder: '/笔记' } },
    { hidden: false, dataset: { search: '加密文章', folder: '/笔记' } },
  ];
  const count = { textContent: '' };
  const empty = { hidden: true };
  const page = mockListDocument(
    t,
    { '#post-search': [input], '#post-folder': [folder], '[data-search]': rows },
    { 'search-count': count, 'search-empty': empty },
  );
  const { promise, resolve } = Promise.withResolvers();
  const request = t.mock.method(globalThis, 'fetch', () => promise);
  const search = (value) => {
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };

  initializeSearch(page);
  assert.equal(request.mock.callCount(), 0);
  search('旧关键词');
  search(' Astro   正文 ');
  folder.value = '/笔记';
  folder.dispatchEvent(new Event('change'));
  assert.equal(request.mock.callCount(), 1);
  assert.equal(request.mock.calls[0].arguments[0], '/blog/post-search.json');
  assert.equal(request.mock.calls[0].arguments[1].signal, page.signal);
  assert.equal(empty.hidden, true);

  resolve(Response.json({ a: 'Astro 正文', b: 'ASTRO\n正文' }));
  await new Promise(setImmediate);
  assert.deepEqual(
    rows.map(({ hidden }) => hidden),
    [true, false, true],
  );
  assert.equal(count.textContent, '找到 1 篇文章');

  search('加密文章');
  assert.deepEqual(
    rows.map(({ hidden }) => hidden),
    [true, true, false],
  );
  assert.equal(request.mock.callCount(), 1);
});

test('正文索引无效时保留标题匹配，修改关键词后可恢复全文搜索', async (t) => {
  const input = Object.assign(new EventTarget(), {
    value: '文章标题',
    dataset: { searchIndex: '/post-search.json' },
  });
  const row = { hidden: false, dataset: { search: '文章标题', searchId: 'a' } };
  const count = { textContent: '' };
  const page = mockListDocument(
    t,
    { '#post-search': [input], '[data-search]': [row] },
    { 'search-count': count },
  );
  const request = t.mock.method(globalThis, 'fetch', async () => Response.json({ a: '公开正文' }));
  request.mock.mockImplementationOnce(async () => Response.json({ a: 42 }));

  initializeSearch(page);
  await new Promise(setImmediate);
  assert.equal(row.hidden, false);
  assert.match(count.textContent, /找到 1 篇文章。正文搜索暂不可用/);

  input.value = '公开正文';
  input.dispatchEvent(new Event('input'));
  await new Promise(setImmediate);
  assert.equal(row.hidden, false);
  assert.equal(count.textContent, '找到 1 篇文章');
  assert.equal(request.mock.callCount(), 2);
});
