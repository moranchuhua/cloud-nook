import assert from 'node:assert/strict';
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
  for (const route of ['/', '/about/', '/posts/', '/works/', '/404.html']) {
    assert.ok(routeExists(route), `Missing ${route}`);
  }
  assert.ok(!existsSync(path.join(buildDirectory, 'en')));
  for (const page of pages) {
    assert.match(page.html, /<html[^>]*lang="zh-CN"/, page.route);
    assert.doesNotMatch(page.html, /\bhreflang=|\blanguage-switch\b/, page.route);
  }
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
