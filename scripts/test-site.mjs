import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));

// 使用独立输出目录，验证两种 SEO 模式，保留正常 dist 供开发者预览。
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
    if (result.status !== 0) process.exit(result.status ?? 1);
  }
}
