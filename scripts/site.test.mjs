import assert from 'node:assert/strict';
import { createDecipheriv, pbkdf2Sync } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const buildDirectory = path.resolve(process.env.SITE_TEST_BUILD_DIR || 'dist');
// 期望值由测试构建传入，不能从 HTML 反推，否则标签全部丢失时仍会误通过。
const expectedSite = process.env.SITE_TEST_EXPECT_SITE;

function htmlFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const filename = path.join(directory, entry.name);
    return entry.isDirectory() ? htmlFiles(filename) : filename.endsWith('.html') ? [filename] : [];
  });
}

const pages = htmlFiles(buildDirectory).map((filename) => ({
  route:
    '/' +
    path
      .relative(buildDirectory, filename)
      .replaceAll(path.sep, '/')
      .replace(/index\.html$/, ''),
  html: readFileSync(filename, 'utf8'),
}));

function attributes(tag) {
  return Object.fromEntries(
    [...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map((match) => [match[1], match[2]]),
  );
}

function routeExists(route) {
  const filename = path.join(buildDirectory, decodeURIComponent(route));
  return existsSync(filename.endsWith('.html') ? filename : path.join(filename, 'index.html'));
}

test('子路径部署的页面、资源和 sitemap 使用相同前缀', (context) => {
  const base = process.env.SITE_TEST_EXPECT_BASE;
  if (!base) return context.skip('此构建发布在域名根目录');
  for (const { route, html } of pages) {
    for (const [, url] of html.matchAll(/(?:href|src)="(\/(?!\/)[^"]*)"/g)) {
      const pathname = new URL(url, expectedSite).pathname;
      assert.ok(pathname.startsWith(`${base}/`), `${route} → ${url}`);
      const local = pathname.slice(base.length);
      assert.ok(
        existsSync(path.join(buildDirectory, decodeURIComponent(local))) || routeExists(local),
        `${route} → ${url}`,
      );
    }
    assert.ok(html.includes(`rel="canonical" href="${new URL(base + route, expectedSite)}"`));
  }
  const home = pages.find(({ route }) => route === '/').html;
  assert.ok(home.includes(`href="${base}/favicon.svg"`));
  assert.ok(home.includes(`href="${base}/" class="active" aria-current="page"`));
  assert.ok(home.includes(`href="${base}/_astro/`));
  assert.ok(home.includes(`src="${base}/_astro/`));
  const list = pages.find(({ route }) => route === '/posts/');
  assert.ok(list.html.includes(`data-search-index="${base}/post-search.json"`));
  assert.ok(existsSync(path.join(buildDirectory, 'post-search.json')));
  const sitemap = readFileSync(path.join(buildDirectory, 'sitemap.xml'), 'utf8');
  assert.deepEqual(
    [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => decodeURIComponent(url)).sort(),
    pages
      .filter(({ route }) => route !== '/404.html')
      .map(({ route }) => `${expectedSite}${base}${route}`)
      .sort(),
  );
});

test('作品详情支持嵌套目录并保留一级作品地址', (context) => {
  const id = process.env.SITE_TEST_NESTED_WORK;
  if (!id) return context.skip('需要通过 npm run test:site 生成嵌套作品样例');

  const base = process.env.SITE_TEST_EXPECT_BASE || '';
  const route = `/works/${id}/`;
  const works = pages.find((page) => page.route === '/works/');
  const work = pages.find((page) => page.route === route);
  assert.ok(works, '作品列表');
  assert.ok(work, route);
  assert.ok(routeExists('/works/cloud-diary/'));

  const cardLinks = [...works.html.matchAll(/<a\b[^>]*>/g)]
    .map(([tag]) => attributes(tag))
    .filter((link) => link.class === 'work-card')
    .map((link) => decodeURIComponent(link.href));
  assert.ok(cardLinks.includes(`${base}${route}`), '嵌套作品卡片链接');
  assert.ok(cardLinks.includes(`${base}/works/cloud-diary/`), '一级作品卡片链接');
  assert.match(work.html, /<h1>嵌套作品样例<\/h1>/);
  assert.match(work.html, /<p>嵌套作品正文<\/p>/);
  const cover = [...work.html.matchAll(/<img\b[^>]*>/g)]
    .map(([tag]) => attributes(tag))
    .find((image) => image.class === 'article-cover');
  assert.equal(cover?.src, `${base}/images/cloud-diary.svg`);

  if (expectedSite) {
    const url = new URL(`${base}${route}`, expectedSite).href;
    assert.ok(work.html.includes(`rel="canonical" href="${url}"`));
    const sitemap = readFileSync(path.join(buildDirectory, 'sitemap.xml'), 'utf8');
    assert.ok(sitemap.includes(`<loc>${url}</loc>`));
  }
});

test('Mermaid 图表预渲染为 SVG，语法错误时保留源码', (context) => {
  const id = process.env.SITE_TEST_NESTED_WORK;
  if (!id) return context.skip('需要通过 npm run test:site 生成 Mermaid 样例');

  const work = pages.find(({ route }) => route === `/works/${id}/`);
  assert.ok(work);
  assert.match(work.html, /class="mermaid-diagram"[^>]*><svg\b[\s\S]*?PublicMermaidSiteTest/);
  assert.match(work.html, /<code class="language-mermaid">InvalidMermaidSiteTest\s*<\/code>/);
  assert.ok(
    readdirSync(path.join(buildDirectory, '_astro')).every(
      (name) => !/^mermaid[.-].*\.js$/.test(name),
    ),
    '静态产物包含客户端 Mermaid 渲染器',
  );
});

test('The build contains the Chinese pages and no English routes', () => {
  for (const route of [
    '/',
    '/about/',
    '/posts/',
    '/archive/',
    '/categories/',
    '/tags/',
    '/works/',
    '/404.html',
  ]) {
    assert.ok(routeExists(route), `Missing ${route}`);
  }
  assert.ok(!existsSync(path.join(buildDirectory, 'en')));
  for (const page of pages) {
    assert.match(page.html, /<html[^>]*lang="zh-CN"/, page.route);
    assert.doesNotMatch(page.html, /\bhreflang=|\blanguage-switch\b/, page.route);
  }
});

test('文章列表、详情和归档使用北京时间，归档按发布时间倒序', (context) => {
  const archive = pages.find(({ route }) => route === '/archive/');
  assert.ok(archive);
  const navigation = archive.html.match(/<nav aria-label="主导航">([\s\S]*?)<\/nav>/)?.[1];
  assert.match(
    navigation,
    /<a href="\/posts\/"[^>]*>\s*文章\s*<\/a>\s*<a href="\/archive\/" class="active" aria-current="page">\s*归档\s*<\/a>/,
  );

  const fixture = process.env.SITE_TEST_ENCRYPTED_POST;
  if (!fixture) return context.skip('需要通过 npm run test:site 生成归档样例');

  const archiveFixtures = [];
  for (const [, year, entries] of archive.html.matchAll(
    /<section class="archive-year">\s*<h2>(\d+) 年<\/h2>([\s\S]*?)<\/section>/g,
  )) {
    for (const [, datetime, date, href, title] of entries.matchAll(
      /<time datetime="([^"]+)">([^<]+)<\/time>\s*<a href="([^"]+)">([\s\S]*?)<\/a>/g,
    )) {
      const prefix = `/posts/${fixture}/`;
      if (href.startsWith(prefix)) {
        archiveFixtures.push({
          year,
          datetime,
          date,
          slug: href.slice(prefix.length, -1),
          locked: title.includes('需密码'),
        });
      }
    }
  }
  assert.deepEqual(
    archiveFixtures.map(({ year, date, slug, locked }) => [year, date, slug, locked]),
    [
      ['2000', '01 / 02', 'shared-other', true],
      ['2000', '01 / 01', 'shared', true],
      ['2000', '01 / 01', 'inline', true],
      ['2000', '01 / 01', 'inline-other', true],
      ['1999', '12 / 31', 'earlier', false],
    ],
  );
  assert.equal(archiveFixtures[2].datetime, '1999-12-31T16:30:00.000Z');

  const list = pages.find(({ route }) => route === '/posts/');
  assert.ok(list);
  const rows = new Map(
    [
      ...list.html.matchAll(
        /<a class="post-row" href="([^"]+)"[^>]*>\s*<div class="post-date">\s*<strong>([^<]+)<\/strong>\s*<span>([^<]+)<\/span>/g,
      ),
    ].map(([, href, day, yearMonth]) => [href, `${yearMonth} / ${day}`]),
  );
  for (const [slug, date, datetime] of [
    ['earlier', '1999 / 12 / 31', '1999-12-31T15:30:00.000Z'],
    ['inline', '2000 / 01 / 01', '1999-12-31T16:30:00.000Z'],
    ['shared', '2000 / 01 / 01', '2000-01-01T00:00:00.000Z'],
  ]) {
    const route = `/posts/${fixture}/${slug}/`;
    assert.equal(rows.get(route), date, route);
    const post = pages.find((page) => page.route === route);
    assert.ok(post, route);
    assert.ok(post.html.includes(`<time datetime="${datetime}">${date}</time>`), route);
  }
});

test('标签总览去重，标签页按完整标签匹配并按日期倒序列出文章', (context) => {
  const fixture = process.env.SITE_TEST_ENCRYPTED_POST;
  if (!fixture) return context.skip('需要通过 npm run test:site 生成标签样例');

  const overview = pages.find(({ route }) => route === '/tags/').html;
  function findTagPage(name, count) {
    const links = [
      ...overview.matchAll(
        /<a href="(\/tags\/[^"/]+\/)">\s*<span>(.*?)<\/span>\s*<small>(\d+) 篇文章<\/small>/g,
      ),
    ];
    const matching = links.filter(([, , label]) => label === name);
    assert.equal(matching.length, 1, name);
    const [, href, , actualCount] = matching[0];
    assert.equal(Number(actualCount), count, name);
    const page = pages.find(({ route }) => route === decodeURIComponent(href));
    assert.ok(page, href);
    assert.ok(page.html.includes(`<h1>${name}</h1>`), name);
    assert.ok(page.html.includes(`共 ${count} 篇文章`), name);
    return page;
  }

  const articleLinks = ({ html }) =>
    [...html.matchAll(/<a class="post-row" href="([^"]+)"/g)].map((match) => match[1]);
  const shared = findTagPage('标签 / SiteTest?#', 2);
  const similar = findTagPage('另一标签 - SiteTest', 1);
  assert.equal(shared.route, '/tags/标签-sitetest/');
  assert.equal(similar.route, '/tags/另一标签-sitetest/');
  assert.notEqual(shared.route, similar.route);
  assert.deepEqual(articleLinks(shared), [
    `/posts/${fixture}/shared-other/`,
    `/posts/${fixture}/shared/`,
  ]);
  assert.deepEqual(articleLinks(similar), [`/posts/${fixture}/inline/`]);
  assert.deepEqual(articleLinks(findTagPage('标签 / SiteTest?# 扩展', 1)), [
    `/posts/${fixture}/inline/`,
  ]);
  assert.doesNotMatch(overview, /<a href="\/tags\/[^"/]+\/">\s*<span>\s*<\/span>/);
});

test('多级文章分类保留一级地址，跨目录汇总，且区分同名子分类', (context) => {
  const encrypted = process.env.SITE_TEST_ENCRYPTED_POST;
  const pinned = process.env.SITE_TEST_PINNED_POST;
  if (!encrypted || !pinned) return context.skip('需要通过 npm run test:site 生成分类样例');

  const htmlAt = (href) => {
    const page = pages.find(({ route }) => route === decodeURIComponent(href));
    assert.ok(page, `Missing category or post: ${href}`);
    return page.html;
  };
  const categoryLinks = (html) => [
    ...html.matchAll(
      /<a href="(\/categories\/[^" ]+\/)">\s*<span>(.*?)<\/span>\s*<small>(\d+) 篇文章<\/small>/g,
    ),
  ];
  const categoryFrom = (html, name, count) => {
    const matches = categoryLinks(html).filter(([, , label]) => label === name);
    assert.equal(matches.length, 1, name);
    const [, href, , actualCount] = matches[0];
    assert.equal(Number(actualCount), count, name);
    assert.ok(htmlAt(href).includes(`<h1>${name}</h1>`), name);
    return href;
  };
  const overview = htmlAt('/categories/');
  const rootName = '分类 / SiteTest?#';
  const root = categoryFrom(overview, rootName, 5);
  assert.equal(root, `/categories/${encodeURIComponent('分类-sitetest')}/`);
  const otherRoot = categoryFrom(overview, '另一分类 - SiteTest', 1);
  assert.notEqual(root, otherRoot);
  const astro = categoryFrom(htmlAt(root), 'Astro', 2);
  const web = categoryFrom(htmlAt(root), 'Web', 1);
  const otherAstro = categoryFrom(htmlAt(otherRoot), 'Astro', 1);
  const topic = categoryFrom(htmlAt(astro), '内容 / 集合?#', 2);
  const deep = categoryFrom(htmlAt(topic), '深入', 1);
  assert.equal(astro, `${root}astro/`);
  assert.equal(topic, `${astro}${encodeURIComponent('内容-集合')}/`);
  assert.equal(deep, `${topic}${encodeURIComponent('深入')}/`);
  assert.equal(astro.slice(root.length), otherAstro.slice(otherRoot.length));
  assert.notEqual(astro, otherAstro);
  for (const [parent, children] of [
    [root, [astro, web]],
    [otherRoot, [otherAstro]],
    [astro, [topic]],
    [topic, [deep]],
  ]) {
    for (const href of children) {
      assert.ok(href.startsWith(parent));
      assert.match(href.slice(parent.length), /^[^/]+\/$/);
    }
    assert.deepEqual(
      categoryLinks(htmlAt(parent)).map(([, href]) => href),
      children,
    );
  }
  assert.deepEqual(categoryLinks(htmlAt(deep)), []);

  const tree = overview.match(
    /<nav[^>]+aria-label="文章分类树"[^>]+tabindex="0">([\s\S]*?)<\/nav>/,
  )?.[1];
  assert.ok(tree, 'Category overview contains a keyboard-focusable tree');
  const ancestry = [];
  const nodes = new Map();
  for (const [token, href, , count] of tree.matchAll(
    /<li>|<\/li>|<a href="(\/categories\/[^" ]+\/)">\s*<span>(.*?)<\/span>\s*<small>(\d+) 篇文章<\/small>/g,
  )) {
    if (token === '<li>') ancestry.push(undefined);
    else if (token === '</li>') ancestry.pop();
    else {
      const parent = ancestry.at(-2);
      assert.equal(parent ?? '/categories/', href.replace(/[^/]+\/$/, ''), href);
      assert.ok(!nodes.has(href), `Duplicate tree node: ${href}`);
      nodes.set(href, [parent, Number(count)]);
      ancestry[ancestry.length - 1] = href;
    }
  }
  assert.deepEqual(
    [...nodes].filter(([href]) => href.startsWith(root)),
    [
      [root, [undefined, 5]],
      [astro, [root, 2]],
      [topic, [astro, 2]],
      [deep, [topic, 1]],
      [web, [root, 1]],
    ],
  );
  assert.deepEqual(nodes.get(otherAstro), [otherRoot, 1]);

  const shared = `/posts/${encrypted}/shared/`;
  const inline = `/posts/${encrypted}/inline/`;
  const newer = `/posts/${pinned}/pinned-newer/`;
  const older = `/posts/${pinned}/pinned/`;
  const unpinned = `/posts/${pinned}/unpinned-tag/`;
  for (const [href, expectedPosts] of [
    [root, [newer, older, shared, `/posts/${encrypted}/earlier/`, unpinned]],
    [astro, [newer, older]],
    [topic, [newer, older]],
    [deep, [newer]],
    [otherAstro, [inline]],
  ]) {
    const html = htmlAt(href);
    assert.match(
      html,
      /<a href="\/categories\/" class="active" aria-current="page">\s*分类\s*<\/a>/,
    );
    assert.deepEqual(
      [...html.matchAll(/<a class="post-row" href="([^"]+)"/g)].map((match) => match[1]),
      expectedPosts,
    );
  }
  const categoryHrefs = (html) =>
    [...html.matchAll(/href="(\/categories\/[^" ]*)"/g)].map(([, href]) => href);
  const parentNav = htmlAt(deep).match(/<nav[^>]+aria-label="上级分类">([\s\S]*?)<\/nav>/)?.[1];
  assert.ok(parentNav);
  assert.deepEqual(categoryHrefs(parentNav), ['/categories/', root, astro, topic]);
  for (const [post, expectedPath] of [
    [newer, [root, astro, topic, deep]],
    [shared, [root]],
    [unpinned, [root]],
    [inline, [otherRoot, otherAstro]],
    [`/posts/${encrypted}/shared-other/`, []],
  ]) {
    const breadcrumbs = htmlAt(post).match(/<div class="breadcrumbs">([\s\S]*?)<\/div>/)?.[1];
    assert.ok(breadcrumbs);
    assert.deepEqual(categoryHrefs(breadcrumbs), expectedPath, post);
  }
  assert.doesNotMatch(overview, /<span>未分类<\/span>/);
});

test('置顶文章在首页、文章列表和标签页优先，归档仍按原发布日期', (context) => {
  const fixture = process.env.SITE_TEST_PINNED_POST;
  if (!fixture) return context.skip('需要通过 npm run test:site 生成置顶样例');

  const link = (slug) => `/posts/${fixture}/${slug}/`;
  const rows = (html) =>
    [...html.matchAll(/<a class="post-row"[\s\S]*?<\/a>/g)].map(([anchor]) => ({
      href: anchor.match(/href="([^"]+)"/)?.[1],
      pinned: anchor.includes('data-pinned="true"'),
      badge: anchor.includes('<span class="post-pin">置顶</span>'),
    }));

  const homeRows = rows(pages.find(({ route }) => route === '/').html);
  assert.equal(homeRows.length, 3);
  assert.deepEqual(
    homeRows.slice(0, 2).map(({ href }) => href),
    [link('pinned-newer'), link('pinned')],
  );
  assert.deepEqual(
    homeRows.slice(0, 2).map(({ pinned, badge }) => [pinned, badge]),
    [
      [true, true],
      [true, true],
    ],
  );

  const listRows = rows(pages.find(({ route }) => route === '/posts/').html);
  assert.deepEqual(
    listRows.slice(0, 2).map(({ href }) => href),
    [link('pinned-newer'), link('pinned')],
  );
  const unpinnedIndex = listRows.findIndex(({ href }) => href === link('unpinned-tag'));
  assert.ok(unpinnedIndex > 1);
  assert.deepEqual([listRows[unpinnedIndex].pinned, listRows[unpinnedIndex].badge], [false, false]);

  const overview = pages.find(({ route }) => route === '/tags/').html;
  const tagLink = [
    ...overview.matchAll(/<a href="(\/tags\/[^"/]+\/)">\s*<span>置顶标签<\/span>/g),
  ][0]?.[1];
  assert.ok(tagLink);
  const tagRows = rows(pages.find(({ route }) => route === decodeURIComponent(tagLink)).html);
  assert.deepEqual(
    tagRows.map(({ href }) => href),
    [link('pinned-newer'), link('pinned'), link('unpinned-tag')],
  );

  const archive = pages.find(({ route }) => route === '/archive/').html;
  const year = archive.match(
    /<section class="archive-year">\s*<h2>1998 年<\/h2>([\s\S]*?)<\/section>/,
  )?.[1];
  assert.ok(year);
  const archived = [
    ...year.matchAll(/<time datetime="([^"]+)">([^<]+)<\/time>\s*<a href="([^"]+)">/g),
  ]
    .map(([, datetime, date, href]) => ({ datetime, date, href }))
    .filter(({ href }) => href.startsWith(`/posts/${fixture}/`));
  assert.deepEqual(
    archived.map(({ date, href }) => [date, href]),
    [
      ['06 / 25', link('unpinned-tag')],
      ['06 / 20', link('pinned-newer')],
      ['06 / 15', link('pinned')],
    ],
  );
  assert.deepEqual(
    archived.map(({ datetime }) => datetime),
    ['1998-06-25T00:00:00.000Z', '1998-06-20T00:00:00.000Z', '1998-06-15T00:00:00.000Z'],
  );

  const article = pages.find(({ route }) => route === link('pinned'));
  assert.ok(article);
  assert.match(article.html, /<time datetime="1998-06-15T00:00:00.000Z">1998 \/ 06 \/ 15<\/time>/);
});

test('All local links and assets resolve', () => {
  for (const page of pages) {
    for (const match of page.html.matchAll(/(?:href|src)="(\/(?!\/)[^"]*)"/g)) {
      const route = match[1].split(/[?#]/)[0];
      const filename = path.join(buildDirectory, decodeURIComponent(route));
      assert.ok(existsSync(filename) || routeExists(route), `${page.route} → ${route}`);
    }

    // 同时检查正文目录锚点，防止只有文件存在但标题目标不存在。
    const ids = new Set([...page.html.matchAll(/\bid="([^"]*)"/g)].map((match) => match[1]));
    for (const match of page.html.matchAll(/href="#([^"]+)"/g))
      assert.ok(ids.has(decodeURIComponent(match[1])), `${page.route} → #${match[1]}`);
  }
});

test('Canonical links and sitemap reflect the configured domain', () => {
  const sitemap = readFileSync(path.join(buildDirectory, 'sitemap.xml'), 'utf8');
  const locations = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) =>
    decodeURIComponent(new URL(match[1]).pathname),
  );

  for (const page of pages) {
    const links = [...page.html.matchAll(/<link\b[^>]*>/g)].map((match) => attributes(match[0]));
    const canonical = links.find((link) => link.rel === 'canonical');
    if (expectedSite !== undefined) {
      if (expectedSite) {
        assert.ok(canonical, `Missing canonical: ${page.route}`);
        assert.equal(new URL(canonical.href).origin, new URL(expectedSite).origin);
      } else {
        assert.equal(canonical, undefined, `Unexpected canonical: ${page.route}`);
        assert.equal(locations.length, 0, 'Unconfigured sitemap should not contain URLs');
      }
    }
    if (!canonical) continue;

    assert.equal(decodeURIComponent(new URL(canonical.href).pathname), page.route);
    if (page.route !== '/404.html')
      assert.ok(locations.includes(page.route), `Missing sitemap URL: ${page.route}`);
  }
  if (expectedSite) {
    const expectedRoutes = pages
      .filter((page) => page.route !== '/404.html')
      .map((page) => page.route);
    assert.deepEqual(
      [...locations].sort(),
      expectedRoutes.sort(),
      'Sitemap must cover exactly the generated content pages',
    );
    for (const match of sitemap.matchAll(/<loc>(.*?)<\/loc>/g))
      assert.equal(new URL(match[1]).origin, new URL(expectedSite).origin);
  }
});

test('搜索索引收录公开 Markdown 和 MDX 的渲染正文，排除加密文章', (context) => {
  const fixture = process.env.SITE_TEST_ENCRYPTED_POST;
  const pinned = process.env.SITE_TEST_PINNED_POST;
  if (!fixture || !pinned) return context.skip('需要通过 npm run test:site 生成搜索样例');

  const index = JSON.parse(readFileSync(path.join(buildDirectory, 'post-search.json'), 'utf8'));
  assert.match(index[`${fixture}/earlier`], /公开的 正文锚点 & 示例。/);
  assert.match(index[`${pinned}/unpinned-tag`], /MDX 渲染正文/);
  assert.doesNotMatch(index[`${pinned}/unpinned-tag`], /HiddenSearchFixture/);
  for (const slug of ['shared', 'shared-other', 'inline', 'inline-other']) {
    assert.equal(Object.hasOwn(index, `${fixture}/${slug}`), false);
  }

  const list = pages.find(({ route }) => route === '/posts/');
  assert.ok(list.html.includes('data-search-index="/post-search.json"'));
  assert.ok(list.html.includes(`data-search-id="${fixture}/earlier"`));
  assert.ok(!list.html.includes(`data-search-id="${fixture}/inline"`));
  assert.ok(!list.html.includes('正文锚点'));
});

test('受保护的正文、目录和密码不出现在发布文件中，正确密码可解密', (context) => {
  const fixture = process.env.SITE_TEST_ENCRYPTED_POST;
  if (!fixture) return context.skip('需要通过 npm run test:site 生成加密样例');

  const password = process.env.POSTS_PASSWORD;
  const inlinePassword = process.env.SITE_TEST_INLINE_POST_PASSWORD;
  assert.ok(password);
  assert.ok(inlinePassword);
  for (const entry of readdirSync(buildDirectory, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const filename = path.join(entry.parentPath, entry.name);
    const data = readFileSync(filename);
    for (const secret of [
      'PrivateBodySiteTest',
      'PrivateHeadingSiteTest',
      'PrivateMermaidSiteTest',
      password,
      inlinePassword,
    ]) {
      assert.ok(!data.includes(secret), `明文出现在 ${filename}`);
    }
  }

  const sharedSalts = new Set();
  const inlineSalts = new Set();
  const ivs = new Set();
  for (const [slug, expectedPassword, expectedScope] of [
    ['shared', password, 'shared'],
    ['shared-other', password, 'shared'],
    ['inline', inlinePassword, 'post'],
    ['inline-other', inlinePassword, 'post'],
  ]) {
    const page = pages.find(({ route }) => route === `/posts/${fixture}/${slug}/`);
    assert.ok(page);
    assert.match(page.html, /data-post-unlock/);
    const payload = page.html.match(/<script[^>]*data-post-payload[^>]*>([^<]+)<\/script>/);
    assert.ok(payload);
    const { scope, salt, iv, ciphertext } = JSON.parse(payload[1]);
    assert.equal(scope, expectedScope);
    (scope === 'shared' ? sharedSalts : inlineSalts).add(salt);
    ivs.add(iv);
    const key = pbkdf2Sync(expectedPassword, Buffer.from(salt, 'base64'), 600_000, 32, 'sha256');
    const data = Buffer.from(ciphertext, 'base64');
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'));
    decipher.setAuthTag(data.subarray(-16));
    const decrypted = JSON.parse(
      Buffer.concat([decipher.update(data.subarray(0, -16)), decipher.final()]).toString('utf8'),
    );
    assert.match(decrypted.body, /<small>PrivateBodySiteTest<\/small>/);
    if (slug === 'shared') {
      assert.match(
        decrypted.body,
        /class="mermaid-diagram"[^>]*><svg\b[\s\S]*?PrivateMermaidSiteTest/,
      );
    }
    assert.match(decrypted.toc, /<a href="#privateheadingsitetest">PrivateHeadingSiteTest<\/a>/);
  }
  assert.equal(sharedSalts.size, 1);
  assert.equal(new Set([...sharedSalts, ...inlineSalts]).size, 3);
  assert.equal(ivs.size, 4);
});
