import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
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
const unpinnedTagFixture = path.join(pinnedDir, 'unpinned-tag.mdx');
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
  ) + '\n```mermaid\nflowchart LR\n  A[PrivateMermaidSiteTest] --> B[Secret]\n```\n',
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
    'tags: ["另一标签 - SiteTest", "标签 / SiteTest?# 扩展"]\ncategory: ["另一分类 - SiteTest", Astro]',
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
category: ["分类 / SiteTest?#", Web]
encrypted: false
password: '${inlinePassword}'
---

公开的 **正文锚点** &amp; 示例。

![Fixture preview](/images/sunset-station.svg)
`,
);
const pinnedContent = (title, date, pinned, ...levels) => `---
title: ${title}
description: Pinned ordering fixture
date: ${date}
tags: [置顶标签]
category: ${JSON.stringify(['分类 / SiteTest?#', ...levels])}
${pinned ? 'pinned: true\n' : ''}---

Pinned ordering fixture body.
`;
writeFileSync(
  pinnedNewerFixture,
  pinnedContent('Pinned newer fixture', '1998-06-20', true, ' Astro ', '内容 / 集合?#', '深入'),
);
writeFileSync(
  pinnedFixture,
  pinnedContent('Pinned older fixture', '1998-06-15', true, 'Astro', '内容 / 集合?#'),
);
writeFileSync(
  unpinnedTagFixture,
  `${pinnedContent('Unpinned tag fixture', '1998-06-25', false)}
<p>{['MDX', '渲染正文'].join(' ')}</p>

<span hidden>HiddenSearchFixture</span>
`,
);

const worksDir = mkdtempSync(path.join(root, 'src', 'content', 'works', 'works-test-'));
const nestedWorksDir = path.join(worksDir, '设计');
const nestedWorkFixture = path.join(nestedWorksDir, 'cloud-diary.mdx');
mkdirSync(nestedWorksDir);
writeFileSync(
  nestedWorkFixture,
  `---
title: 嵌套作品样例
description: 验证多级作品详情路由
date: 2000-01-01
tags: []
category: 界面设计
cover: /images/cloud-diary.svg
color: '#d7e8f4'
label: UI
---

<p>{['嵌套作品', '正文'].join('')}</p>

\`\`\`mermaid
flowchart LR
  A[PublicMermaidSiteTest] --> B[Visible]
\`\`\`

\`\`\`mermaid
InvalidMermaidSiteTest
\`\`\`
`,
);

// 使用独立输出目录，验证部署场景，保留正常 dist 供开发者预览。
try {
  for (const [mode, site, base = ''] of [
    ['no-site', ''],
    ['with-site', 'https://example.com'],
    ['with-base', 'https://example.com', '/blog'],
  ]) {
    const output = path.join(root, '.astro', `site-${mode}`);
    const env = {
      ...process.env,
      ASTRO_TELEMETRY_DISABLED: '1',
      SITE_TEST_EXPECT_SITE: site,
      SITE_TEST_EXPECT_BASE: base,
      SITE_TEST_BUILD_DIR: output,
      SITE_TEST_ENCRYPTED_POST: path.basename(fixtureDir).toLowerCase(),
      SITE_TEST_PINNED_POST: path.basename(pinnedDir).toLowerCase(),
      SITE_TEST_NESTED_WORK: `${path.basename(worksDir).toLowerCase()}/设计/cloud-diary`,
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
      [
        '--test',
        ...(base ? ['--test-name-pattern=子路径部署|作品详情支持嵌套目录'] : []),
        'scripts/site.test.mjs',
      ],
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

  if (!process.exitCode) {
    const invalidFixture = path.join(fixtureDir, 'invalid-category.md');
    try {
      for (const category of ['[]', '[前端, "  "]', '[前端, 42]']) {
        writeFileSync(
          invalidFixture,
          `---\ntitle: Invalid category\ndescription: Validation fixture\ndate: 2000-01-01\ntags: []\ncategory: ${category}\n---\n`,
        );
        const result = spawnSync(
          process.execPath,
          ['node_modules/astro/bin/astro.mjs', 'sync', '--config', 'scripts/astro-test.config.mjs'],
          { cwd: root, env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' }, encoding: 'utf8' },
        );
        if (result.error) throw result.error;
        const output = `${result.stdout}\n${result.stderr}`;
        assert.equal(result.status, 1, `Expected category ${category} to be rejected\n${output}`);
        assert.match(output, /InvalidContentEntryDataError[\s\S]*invalid-category[\s\S]*category/);
        console.log(`✔ 文章分类校验拒绝 ${category}`);
      }
      for (const password of ['""', '"   "']) {
        writeFileSync(
          invalidFixture,
          `---\ntitle: Invalid password\ndescription: Validation fixture\ndate: 2000-01-01\ntags: []\nencrypted: true\npassword: ${password}\n---\n`,
        );
        const result = spawnSync(
          process.execPath,
          ['node_modules/astro/bin/astro.mjs', 'sync', '--config', 'scripts/astro-test.config.mjs'],
          { cwd: root, env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' }, encoding: 'utf8' },
        );
        if (result.error) throw result.error;
        assert.equal(result.status, 1, `${result.stdout}\n${result.stderr}`);
        assert.match(`${result.stdout}\n${result.stderr}`, /密码不能为空/);
        console.log('✔ 启用加密时拒绝空密码');
      }
      for (const [kind, frontmatter, message] of [
        ['category', 'tags: []\ncategory: "分类 - SiteTest"', /分类.*路径冲突/],
        ['tag', 'tags: ["标签 - SiteTest"]', /标签.*路径冲突/],
      ]) {
        writeFileSync(
          invalidFixture,
          `---\ntitle: Conflicting group\ndescription: Collision fixture\ndate: 2000-01-01\n${frontmatter}\n---\n`,
        );
        const collision = spawnSync(
          process.execPath,
          [
            'node_modules/astro/bin/astro.mjs',
            'build',
            '--config',
            'scripts/astro-test.config.mjs',
            '--outDir',
            path.join(root, '.astro', `site-${kind}-collision`),
          ],
          {
            cwd: root,
            env: { ...process.env, POSTS_PASSWORD: 'SiteTest-Passphrase-f4237850b3f9' },
            encoding: 'utf8',
          },
        );
        if (collision.error) throw collision.error;
        assert.equal(collision.status, 1, `${collision.stdout}\n${collision.stderr}`);
        assert.match(`${collision.stdout}\n${collision.stderr}`, message);
        console.log(`✔ ${kind} 转换为相同路径时构建报错，避免静默合并`);
      }
    } finally {
      unlinkSync(invalidFixture);
    }
  }
} finally {
  unlinkSync(nestedWorkFixture);
  rmdirSync(nestedWorksDir);
  rmdirSync(worksDir);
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
