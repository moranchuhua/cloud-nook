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

test('归档按北京时间分年，按发布时间倒序列出文章', (context) => {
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
});

test('标签总览去重，标签页按完整标签匹配并按日期倒序列出文章', (context) => {
  const fixture = process.env.SITE_TEST_ENCRYPTED_POST;
  if (!fixture) return context.skip('需要通过 npm run test:site 生成标签样例');

  const overview = pages.find(({ route }) => route === '/tags/').html;
  function findTagPage(name, count) {
    const links = [
      ...overview.matchAll(
        /<a href="(\/tags\/[^"/]+\/)">\s*<span>(.*?)<\/span>\s*<small>(\d+) 篇<\/small>/g,
      ),
    ];
    const matching = links.filter(([, , label]) => label === name);
    assert.equal(matching.length, 1, name);
    const [, href, , actualCount] = matching[0];
    assert.equal(Number(actualCount), count, name);
    const page = pages.find(({ route }) => route === decodeURIComponent(href));
    assert.ok(page, href);
    assert.ok(page.html.includes(`<h1>${name}</h1>`), name);
    assert.ok(page.html.includes(`共 ${count} 篇手记`), name);
    return page;
  }

  const articleLinks = ({ html }) =>
    [...html.matchAll(/<a class="post-row" href="([^"]+)"/g)].map((match) => match[1]);
  const shared = findTagPage('标签 / SiteTest?#', 2);
  const similar = findTagPage('标签 - SiteTest', 1);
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

test('文章分类按字段跨目录聚合，分类链接和文章回链一致', (context) => {
  const encrypted = process.env.SITE_TEST_ENCRYPTED_POST;
  const pinned = process.env.SITE_TEST_PINNED_POST;
  if (!encrypted || !pinned) return context.skip('需要通过 npm run test:site 生成分类样例');

  const overview = pages.find(({ route }) => route === '/categories/').html;
  const links = [
    ...overview.matchAll(
      /<a href="(\/categories\/[^"/]+\/)">\s*<span>(.*?)<\/span>\s*<small>(\d+) 篇<\/small>/g,
    ),
  ];
  const shared = `/posts/${encrypted}/shared/`;
  const inline = `/posts/${encrypted}/inline/`;
  const expectedGroups = [
    [
      '分类 / SiteTest?#',
      [
        `/posts/${pinned}/pinned-newer/`,
        `/posts/${pinned}/pinned/`,
        shared,
        `/posts/${pinned}/unpinned-tag/`,
      ],
    ],
    ['分类 - SiteTest', [inline]],
  ];
  const categoryRoutes = new Set();
  for (const [name, expectedPosts] of expectedGroups) {
    const matching = links.filter(([, , label]) => label === name);
    assert.equal(matching.length, 1, name);
    const [, href, , count] = matching[0];
    const route = decodeURIComponent(href);
    categoryRoutes.add(route);
    assert.equal(Number(count), expectedPosts.length, name);
    const { html } = pages.find((page) => page.route === route);
    assert.ok(html.includes(`<h1>${name}</h1>`));
    assert.match(
      html,
      /<a href="\/categories\/" class="active" aria-current="page">\s*分类\s*<\/a>/,
    );
    assert.deepEqual(
      [...html.matchAll(/<a class="post-row" href="([^"]+)"/g)].map((match) => match[1]),
      expectedPosts,
    );
    for (const postRoute of expectedPosts) {
      const post = pages.find((page) => page.route === postRoute);
      assert.ok(post.html.includes(`<a href="${href}">${name}</a>`), postRoute);
    }
  }
  assert.equal(categoryRoutes.size, expectedGroups.length);
  const uncategorized = pages.find(({ route }) => route === `/posts/${encrypted}/shared-other/`);
  assert.doesNotMatch(uncategorized.html, /href="\/categories\/[^"/]+\//);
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
    assert.match(decrypted.toc, /<a href="#privateheadingsitetest">PrivateHeadingSiteTest<\/a>/);
  }
  assert.equal(sharedSalts.size, 1);
  assert.equal(new Set([...sharedSalts, ...inlineSalts]).size, 3);
  assert.equal(ivs.size, 4);
});
