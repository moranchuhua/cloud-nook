import assert from 'node:assert/strict';
import test from 'node:test';
import { markdownToHtml, mdxToHast, hastToHtml } from 'satteri';
import { markdownLineBreaks } from './markdown-line-breaks.mjs';
import { initializeFilters, initializeSearch } from '../src/scripts/filters.ts';
import {
  activeHeadingIndex,
  matchHeadingLinks,
  readingProgress,
} from '../src/scripts/reading-position.ts';
import {
  categoryPostOrder,
  categorySlug,
  contentGroupSlug,
  pinnedFirst,
} from '../src/utils/content.ts';

test('Markdown 普通换行显示为换行，保留行内格式和分段', () => {
  const { html } = markdownToHtml('第一行\n**第二行**\n第三行\n\n下一段', {
    mdastPlugins: [markdownLineBreaks],
  });
  assert.match(html, /第一行<br>\n<strong>第二行<\/strong><br>\n第三行/);
  assert.match(html, /<p>下一段<\/p>/);
});

test('折叠回答中的 Markdown 和 MDX 保留普通换行', () => {
  const source = '<details>\n<summary>问题</summary>\n\n第一行\n第二行\n\n</details>';
  const options = { mdastPlugins: [markdownLineBreaks] };
  assert.match(markdownToHtml(source, options).html, /第一行<br>\n第二行/);
  assert.match(hastToHtml(mdxToHast('第一行\n第二行', options)), /第一行<br>\n第二行/);
});

test('保留普通换行不会修改代码块或重复已有的硬换行', () => {
  const { html } = markdownToHtml('第一行  \n第二行\n\n```text\n代码第一行\n代码第二行\n```', {
    mdastPlugins: [markdownLineBreaks],
  });
  assert.equal([...html.matchAll(/<br>/g)].length, 1);
  assert.match(html, /<code class="language-text">代码第一行\n代码第二行\n<\/code>/);
});

test('分类文章按标题数字标号升序排列，跨越 9 和 10 且不受日期和置顶干扰', () => {
  const posts = [12, 2, 10, 1, 11, 9, 3, 8, 5, 7, 6, 4].map((number) => ({
    data: {
      title: `${number}. 章节`,
      date: new Date(2026, 0, number),
      pinned: number === 12,
    },
  }));
  assert.deepEqual(
    posts.sort(categoryPostOrder).map(({ data }) => data.title),
    Array.from({ length: 12 }, (_, index) => `${index + 1}. 章节`),
  );
});

test('分类标号支持全角和常见分隔符，无标号文章保留置顶及日期倒序', () => {
  const entry = (title, date = '2026-01-01', pinned = false) => ({
    data: { title, date: new Date(date), pinned },
  });
  const posts = [
    entry('普通旧文'),
    entry('2026年度回顾', '2026-12-01'),
    entry('置顶文章', '2020-01-01', true),
    entry('１２．全角标号'),
    entry('3、章节'),
    entry('  01. 第一章'),
    entry('2) 章节'),
    entry('4 章节'),
    entry('普通新文', '2026-02-01'),
  ];
  assert.deepEqual(
    posts.sort(categoryPostOrder).map(({ data }) => data.title),
    [
      '  01. 第一章',
      '2) 章节',
      '3、章节',
      '4 章节',
      '１２．全角标号',
      '置顶文章',
      '2026年度回顾',
      '普通新文',
      '普通旧文',
    ],
  );
});

test('标签使用完整可读路径，不附加哈希，并拒绝无效目录名称', () => {
  assert.equal(contentGroupSlug('Astro', 'tag'), 'astro');
  assert.equal(contentGroupSlug('建站', 'tag'), '建站');
  assert.equal(contentGroupSlug(' 标签 / SiteTest?# ', 'tag'), '标签-sitetest');
  const longName = '很长的标签名称'.repeat(8);
  assert.equal(contentGroupSlug(longName, 'tag'), longName);
  for (const name of ['?#/', 'CON', 'aux', 'LPT1']) {
    assert.throws(() => contentGroupSlug(name, 'tag'), /标签.*无法生成有效路径/);
  }
});

test('分类路径保留中文和完整名称，统一空格、标点与英文大小写', () => {
  assert.equal(categorySlug('学习'), '学习');
  assert.equal(
    categorySlug('Mastering Prometheus and Grafana'),
    'mastering-prometheus-and-grafana',
  );
  assert.equal(categorySlug(' 分类 / SiteTest?# '), '分类-sitetest');
  assert.equal(categorySlug('Ａｓｔｒｏ'), 'astro');
  const longName = '一个很长但应当完整保留的分类名称'.repeat(4);
  assert.equal(categorySlug(longName), longName);
});

test('分类路径拒绝纯符号和 Windows 保留目录名称', () => {
  for (const name of ['?#/', 'CON', 'aux', 'LPT1', 'COM9']) {
    assert.throws(() => categorySlug(name), /无法生成有效路径/);
  }
});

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

test('文章每页显示十篇，搜索跨页匹配并回到首页，末页和空结果正确处理', (t) => {
  const input = Object.assign(new EventTarget(), { value: '' });
  const rows = Array.from({ length: 23 }, (_, index) => ({
    hidden: false,
    dataset: { search: `${index < 12 ? '笔记' : '随笔'} ${index}` },
  }));
  const previous = Object.assign(new EventTarget(), { disabled: false });
  const next = Object.assign(new EventTarget(), { disabled: false });
  const pagination = { hidden: true };
  const status = { textContent: '' };
  const count = { textContent: '' };
  const empty = { hidden: true };
  const page = mockListDocument(
    t,
    {
      '#post-search': [input],
      '[data-search]': rows,
      '#post-page-prev': [previous],
      '#post-page-next': [next],
    },
    {
      'post-list': { dataset: { pageSize: '10' }, scrollIntoView() {} },
      'post-pagination': pagination,
      'post-page-status': status,
      'search-count': count,
      'search-empty': empty,
    },
  );
  const visible = () => rows.flatMap((row, index) => (row.hidden ? [] : [index]));
  const search = (value) => {
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  initializeSearch(page);
  assert.deepEqual(
    visible(),
    Array.from({ length: 10 }, (_, index) => index),
  );
  assert.equal(previous.disabled, true);
  assert.equal(pagination.hidden, false);
  assert.equal(status.textContent, '第 1 / 3 页');
  next.dispatchEvent(new Event('click'));
  assert.deepEqual(
    visible(),
    Array.from({ length: 10 }, (_, index) => index + 10),
  );
  next.dispatchEvent(new Event('click'));
  assert.deepEqual(visible(), [20, 21, 22]);
  assert.equal(next.disabled, true);
  previous.dispatchEvent(new Event('click'));
  assert.equal(status.textContent, '第 2 / 3 页');
  search('随笔');
  assert.equal(status.textContent, '第 1 / 2 页');
  assert.equal(count.textContent, '找到 11 篇文章');
  assert.deepEqual(
    visible(),
    Array.from({ length: 10 }, (_, index) => index + 12),
  );
  next.dispatchEvent(new Event('click'));
  assert.deepEqual(visible(), [22]);
  search('没有结果');
  assert.deepEqual(visible(), []);
  assert.equal(empty.hidden, false);
  assert.equal(pagination.hidden, true);
  search('笔记 0');
  assert.deepEqual(visible(), [0]);
  assert.equal(pagination.hidden, true);
  search('');
  assert.equal(status.textContent, '第 1 / 3 页');
  assert.equal(visible().length, 10);
});

test('分类和标签列表无需搜索框即可分页，不超过十篇时隐藏分页', (t) => {
  for (const count of [0, 10, 23]) {
    const rows = Array.from({ length: count }, () => ({ hidden: false, dataset: {} }));
    const previous = Object.assign(new EventTarget(), { disabled: false });
    const next = Object.assign(new EventTarget(), { disabled: false });
    const pagination = { hidden: true };
    const status = { textContent: '' };
    let scrolls = 0;
    const page = mockListDocument(
      t,
      {
        '[data-search]': rows,
        '#post-page-prev': [previous],
        '#post-page-next': [next],
      },
      {
        'post-list': {
          dataset: { pageSize: '10' },
          scrollIntoView() {
            scrolls++;
          },
        },
        'post-pagination': pagination,
        'post-page-status': status,
      },
    );
    const visible = () => rows.flatMap((row, index) => (row.hidden ? [] : [index]));
    initializeSearch(page);
    assert.equal(visible().length, Math.min(count, 10));
    assert.equal(previous.disabled, true);
    assert.equal(pagination.hidden, count <= 10);
    assert.equal(next.disabled, count <= 10);
    if (count <= 10) continue;

    next.dispatchEvent(new Event('click'));
    assert.deepEqual(
      visible(),
      Array.from({ length: 10 }, (_, index) => index + 10),
    );
    next.dispatchEvent(new Event('click'));
    assert.deepEqual(visible(), [20, 21, 22]);
    assert.equal(next.disabled, true);
    previous.dispatchEvent(new Event('click'));
    assert.equal(status.textContent, '第 2 / 3 页');
    assert.equal(visible().length, 10);
    assert.equal(scrolls, 3);
  }
});

test('首次输入时才加载正文索引，并使用最新关键词搜索', async (t) => {
  const input = Object.assign(new EventTarget(), {
    value: '',
    dataset: { searchIndex: '/blog/post-search.json' },
  });
  const rows = [
    { hidden: false, dataset: { search: '文章甲', searchId: 'a' } },
    { hidden: false, dataset: { search: '文章乙', searchId: 'b' } },
    { hidden: false, dataset: { search: '加密文章' } },
  ];
  const count = { textContent: '' };
  const empty = { hidden: true };
  const page = mockListDocument(
    t,
    { '#post-search': [input], '[data-search]': rows },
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
  assert.equal(request.mock.callCount(), 1);
  assert.equal(request.mock.calls[0].arguments[0], '/blog/post-search.json');
  assert.equal(request.mock.calls[0].arguments[1].signal, page.signal);
  assert.equal(empty.hidden, true);

  resolve(Response.json({ a: '旧关键词', b: 'ASTRO\n正文' }));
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
