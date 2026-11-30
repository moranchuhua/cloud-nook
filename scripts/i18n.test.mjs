import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const buildDirectory = path.resolve(process.env.I18N_BUILD_DIR || 'dist');
// 期望值由测试构建传入，不能从 HTML 反推，否则标签全部丢失时仍会误通过。
const expectedSite = process.env.I18N_EXPECT_SITE;

function htmlFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const filename = path.join(directory, entry.name);
    return entry.isDirectory() ? htmlFiles(filename) : filename.endsWith('.html') ? [filename] : [];
  });
}

const pages = htmlFiles(buildDirectory).map((filename) => ({
  filename,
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

test('Chinese URLs remain available and English URLs declare their language', () => {
  for (const route of ['/', '/about/', '/posts/', '/works/']) {
    assert.ok(
      pages.some((page) => page.route === route),
      `Missing ${route}`,
    );
    assert.ok(
      pages.some((page) => page.route === '/en' + route),
      `Missing /en${route}`,
    );
  }

  for (const page of pages) {
    const language = page.route.startsWith('/en/') ? 'en' : 'zh-CN';
    assert.match(page.html, new RegExp(`<html[^>]*lang="${language}"`), page.route);
  }
});

test('All local links, assets, and language choices resolve to generated files', () => {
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

    const switches = [...page.html.matchAll(/<a\b[^>]*>/g)]
      .map((match) => attributes(match[0]))
      .filter((link) => link.lang);
    assert.equal(switches.length, 2, `Missing language choices: ${page.route}`);
    for (const link of switches) {
      assert.ok(routeExists(link.href), `${page.route} → ${link.href}`);
      const detail = page.route.match(/^\/(?:en\/)?(posts|works)\/(.+)\/$/);
      if (!detail) continue;
      const prefix = link.lang === 'en' ? '/en' : '';
      const counterpart = `${prefix}/${detail[1]}/${detail[2]}/`;
      const expected = routeExists(counterpart) ? counterpart : `${prefix}/${detail[1]}/`;
      assert.equal(link.href, expected, `Wrong counterpart: ${page.route}`);
    }
  }
});

test('English pages translate visible content, beyond the Chinese language selector', () => {
  for (const page of pages.filter((page) => page.route.startsWith('/en/'))) {
    const text = page.html
      .replace(/<(script|style|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
      .replace(/<[^>]+>/g, '')
      .replaceAll('中文', '');
    assert.doesNotMatch(text, /[\u4e00-\u9fff]/, page.route);
  }
});

test('Configured canonical, alternate links, and sitemap cover real localized pages', () => {
  const sitemap = readFileSync(path.join(buildDirectory, 'sitemap.xml'), 'utf8');
  const locations = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(
    (match) => new URL(match[1]).pathname,
  );

  for (const page of pages) {
    const links = [...page.html.matchAll(/<link\b[^>]*>/g)].map((match) => attributes(match[0]));
    const canonical = links.find((link) => link.rel === 'canonical');
    if (expectedSite !== undefined) {
      if (expectedSite) {
        assert.ok(canonical, `Missing canonical: ${page.route}`);
        assert.equal(new URL(canonical.href).origin, new URL(expectedSite).origin);
        if (!page.route.includes('404')) {
          const alternateLanguages = links
            .filter((link) => link.hreflang)
            .map((link) => link.hreflang);
          const ownLanguage = page.route.startsWith('/en/') ? 'en' : 'zh-CN';
          assert.ok(
            alternateLanguages.includes(ownLanguage),
            `Missing own hreflang: ${page.route}`,
          );
          const counterpart = page.route.startsWith('/en/')
            ? page.route.slice(3)
            : `/en${page.route}`;
          if (routeExists(counterpart))
            assert.ok(
              alternateLanguages.includes(ownLanguage === 'en' ? 'zh-CN' : 'en'),
              `Missing translated hreflang: ${page.route}`,
            );
        }
      } else {
        assert.equal(canonical, undefined, `Unexpected canonical: ${page.route}`);
        assert.equal(links.filter((link) => link.hreflang).length, 0);
        assert.equal(locations.length, 0, 'Unconfigured sitemap should not contain URLs');
      }
    }
    if (!canonical) continue;

    assert.equal(new URL(canonical.href).pathname, page.route);
    for (const link of links.filter((link) => link.hreflang)) {
      if (expectedSite)
        assert.equal(new URL(link.href).origin, new URL(expectedSite).origin, page.route);
      assert.ok(routeExists(new URL(link.href).pathname), `${page.route} → ${link.href}`);
      const equivalentPath = (route) =>
        route.replace(/^\/en\//, '/').replace(/^\/404\.html$/, '/404/');
      assert.equal(equivalentPath(new URL(link.href).pathname), equivalentPath(page.route));
    }
    if (!page.route.includes('404'))
      assert.ok(locations.includes(page.route), `Missing sitemap URL: ${page.route}`);
  }
  if (expectedSite) {
    const expectedRoutes = pages
      .filter((page) => !page.route.includes('404'))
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
