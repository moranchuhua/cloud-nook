import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const fixtureDir = mkdtempSync(path.join(root, 'src', 'content', 'posts', 'encryption-test-'));
const fixture = path.join(fixtureDir, 'shared.mdx');
const otherSharedFixture = path.join(fixtureDir, 'shared-other.mdx');
const inlineFixture = path.join(fixtureDir, 'inline.mdx');
const otherInlineFixture = path.join(fixtureDir, 'inline-other.mdx');
const earlierFixture = path.join(fixtureDir, 'earlier.md');
const pinnedDir = mkdtempSync(path.join(root, 'src', 'content', 'posts', 'pinned-test-'));
const pinnedNewerFixture = path.join(pinnedDir, 'pinned-newer.md');
const pinnedFixture = path.join(pinnedDir, 'pinned.md');
const unpinnedTagFixture = path.join(pinnedDir, 'unpinned-tag.md');
const inlinePassword = '00048162872105046925';
const fixtureContent = `---
title: Password-protected article fixture
description: Public description of the fixture
date: 2000-01-01
tags: []
encrypted: true
---

## PrivateHeadingSiteTest

<small>PrivateBodySiteTest</small>

![Fixture preview](/images/sunset-station.svg)

${'A paragraph used to verify the reading position and scroll progress.\n\n'.repeat(28)}
## PrivateAnchorSiteTest

${'More text below the anchor to allow a deep link to reach its heading.\n\n'.repeat(28)}
`;
writeFileSync(
  fixture,
  fixtureContent.replace(
    'tags: []',
    'tags: [" 标签 / SiteTest?# ", "标签 / SiteTest?#", " "]\ncategory: " 分类 / SiteTest?# "',
  ),
);
writeFileSync(
  otherSharedFixture,
  fixtureContent
    .replace('2000-01-01', '2000-01-02')
    .replace('tags: []', 'tags: ["标签 / SiteTest?#"]'),
);
const inlineContent = fixtureContent
  .replace('2000-01-01', "'1999-12-31T16:30:00Z'")
  .replace('encrypted: true\n', `encrypted: true\npassword: '${inlinePassword}'\n`);
writeFileSync(
  inlineFixture,
  inlineContent.replace(
    'tags: []',
    'tags: ["标签 - SiteTest", "标签 / SiteTest?# 扩展"]\ncategory: "分类 - SiteTest"',
  ),
);
writeFileSync(otherInlineFixture, inlineContent);
writeFileSync(
  earlierFixture,
  `---
title: Earlier archive fixture
description: An article from the previous year in Beijing
date: '1999-12-31T15:30:00Z'
tags: []
---

An earlier article.
`,
);
const pinnedContent = (title, date, pinned) => `---
title: ${title}
description: Pinned ordering fixture
date: ${date}
tags: [置顶标签]
category: "分类 / SiteTest?#"
${pinned ? 'pinned: true\n' : ''}---

Pinned ordering fixture body.
`;
writeFileSync(pinnedNewerFixture, pinnedContent('Pinned newer fixture', '1998-06-20', true));
writeFileSync(pinnedFixture, pinnedContent('Pinned older fixture', '1998-06-15', true));
writeFileSync(unpinnedTagFixture, pinnedContent('Unpinned tag fixture', '1998-06-25', false));

// 使用独立输出目录，验证两种 SEO 模式，保留正常 dist 供开发者预览。
try {
  for (const [mode, site] of [
    ['no-site', ''],
    ['with-site', 'https://example.com'],
  ]) {
    const output = path.join(root, '.astro', `site-${mode}`);
    const env = {
      ...process.env,
      ASTRO_TELEMETRY_DISABLED: '1',
      SITE_TEST_EXPECT_SITE: site,
      SITE_TEST_BUILD_DIR: output,
      SITE_TEST_ENCRYPTED_POST: path.basename(fixtureDir).toLowerCase(),
      SITE_TEST_PINNED_POST: path.basename(pinnedDir).toLowerCase(),
      SITE_TEST_INLINE_POST_PASSWORD: inlinePassword,
      POSTS_PASSWORD: 'SiteTest-Passphrase-f4237850b3f9',
    };
    for (const args of [
      [
        'node_modules/astro/bin/astro.mjs',
        'build',
        '--config',
        'scripts/astro-test.config.mjs',
        '--outDir',
        output,
      ],
      ['--test', 'scripts/site.test.mjs'],
    ]) {
      // 直接调用 Node，避免 Windows 的 cmd 转义和 npm 子命令差异。
      const result = spawnSync(process.execPath, args, { cwd: root, env, stdio: 'inherit' });
      if (result.error) throw result.error;
      if (result.status !== 0) {
        process.exitCode = result.status ?? 1;
        break;
      }
    }
    if (process.exitCode) break;
  }
} finally {
  unlinkSync(fixture);
  unlinkSync(otherSharedFixture);
  unlinkSync(inlineFixture);
  unlinkSync(otherInlineFixture);
  unlinkSync(earlierFixture);
  unlinkSync(pinnedNewerFixture);
  unlinkSync(pinnedFixture);
  unlinkSync(unpinnedTagFixture);
  rmdirSync(pinnedDir);
  rmdirSync(fixtureDir);
}
