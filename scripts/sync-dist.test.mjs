import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import {
  cp,
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  quoteShell,
  runCommand,
  syncDist,
  targetCheckScript,
  validateConfig,
} from './sync-dist.mjs';

const config = { host: '192.0.2.10', user: 'deploy', remotePath: '/var/www/html/blog' };

async function fixture(context) {
  const root = await mkdtemp(path.join(tmpdir(), 'cloud-nook-sync-test-'));
  context.after(async () => {
    // root 来自本次 mkdtemp，删除范围固定在系统临时目录内。
    assert.equal(path.dirname(root), tmpdir());
    assert.ok(path.basename(root).startsWith('cloud-nook-sync-test-'));
    await rm(root, { recursive: true, force: true });
  });
  await mkdir(path.join(root, 'dist', 'nested'), { recursive: true });
  await writeFile(path.join(root, 'dist', 'index.html'), 'new home');
  await writeFile(path.join(root, 'dist', 'nested', '文章.html'), 'nested page');
  await writeFile(path.join(root, 'dist', '.hidden'), 'hidden file');
  await writeFile(path.join(root, 'sync.config.json'), JSON.stringify(config));
  return root;
}

function decodeScript(args) {
  const command = args.at(-1);
  assert.ok(command.startsWith("sh -c '") && command.endsWith("'"));
  return command.slice(7, -1).replaceAll("'\\''", "'");
}

function fakeRemote(root, { failAt, cleanupFails = false } = {}) {
  const calls = [];
  const remoteTemporary = '/tmp/cloud-nook-sync.ABC123def456';
  const destination = path.join(root, 'remote');
  let archive;
  const run = async (command, args, options = {}) => {
    calls.push({ command, args, options });
    let stage;
    if (command === 'tar') {
      stage = 'archive';
      assert.equal(args[1], 'dist.tar');
      assert.ok(options.cwd);
      archive = path.join(options.cwd, args[1]);
      assert.deepEqual(args.slice(2), [
        '-C',
        path.join(root, 'dist').replaceAll(path.sep, '/'),
        '.',
      ]);
    } else if (command === 'scp') {
      stage = 'upload';
      assert.equal(args.at(-2), 'dist.tar');
      assert.equal(path.join(options.cwd, args.at(-2)), archive);
      assert.equal(args.at(-1), `deploy@192.0.2.10:${remoteTemporary}/dist.tar`);
      assert.ok(args.includes('-P'));
    } else {
      assert.equal(command, 'ssh');
      const script = decodeScript(args);
      if (script.startsWith('rm -rf')) {
        stage = 'cleanup';
        assert.equal(script, `rm -rf -- '${remoteTemporary}'`);
      } else if (script.includes('rsync -rc')) stage = 'mirror';
      else if (script.startsWith('mktemp')) stage = 'temporary';
      else stage = 'preflight';
    }
    if (stage === failAt || (stage === 'cleanup' && cleanupFails))
      throw new Error(`模拟失败：${stage}`);
    if (stage === 'temporary') return `${remoteTemporary}\n`;
    if (stage === 'mirror') {
      const script = decodeScript(args);
      assert.ok(script.includes(targetCheckScript(config.remotePath)));
      assert.ok(script.indexOf('tar --no-same-owner') < script.indexOf('rsync -rc'));
      assert.ok(script.includes('test -s "$stage/content/index.html"'));
      assert.ok(script.includes('--delete-delay'));
      assert.ok(script.includes('"$stage/content/" "$target/"'));
      // 模拟接收端新增、覆盖和删除；仅操作测试夹具中的 remote 目录。
      for (const name of await readdir(destination)) {
        assert.equal(path.dirname(path.join(destination, name)), destination);
        await rm(path.join(destination, name), { recursive: true, force: true });
      }
      await cp(path.join(root, 'dist'), destination, { recursive: true });
    }
    return '';
  };
  return {
    calls,
    run,
    destination,
    get archive() {
      return archive;
    },
  };
}

test('同步配置默认使用端口 22，支持 IPv6 和省略私钥', () => {
  assert.deepEqual(validateConfig(config), { ...config, port: 22, identityFile: undefined });
  assert.equal(validateConfig({ ...config, host: '2001:db8::1', port: 2222 }).port, 2222);
  assert.equal(validateConfig({ ...config, remotePath: '/srv/site///' }).remotePath, '/srv/site');
});

test('拒绝非法配置、未知字段和危险目标目录', () => {
  for (const input of [
    null,
    [],
    'config',
    {},
    { ...config, host: '-oProxyCommand=bad' },
    { ...config, host: 'site; touch bad' },
    { ...config, user: 'deploy;bad' },
    { ...config, port: '22' },
    { ...config, port: null },
    { ...config, port: 0 },
    { ...config, port: 65536 },
    { ...config, password: 'secret' },
    { ...config, identityFile: '' },
    { ...config, identityFile: 'key\nfile' },
    ...[
      '/',
      '/etc',
      '/etc/nginx',
      '/usr/bin/tools',
      '/usr/bin',
      '/var/lib/mysql',
      '/var/www',
      '/srv/../etc',
      'relative',
      '/srv/./site',
      '/srv/site\n',
      'C:\\site',
    ].map((remotePath) => ({ ...config, remotePath })),
  ])
    assert.throws(() => validateConfig(input));
});

test('远程 shell 转义将空格、单引号和命令替换保留为字面量', () => {
  const target = "/srv/站点 a'b;$(touch bad)`whoami`";
  assert.equal(quoteShell(target), "'/srv/站点 a'\\''b;$(touch bad)`whoami`'");
  assert.ok(targetCheckScript(target).includes(`target=${quoteShell(target)}`));
  assert.ok(targetCheckScript(target).includes('realpath -e'));
  assert.ok(targetCheckScript(target).includes('test ! -L'));
});

test('dry-run 校验产物但不调用 SSH、上传或删除命令', async (context) => {
  const root = await fixture(context);
  const logs = [];
  await syncDist({
    root,
    dryRun: true,
    run: () => assert.fail('dry-run 不应执行命令'),
    log: (message) => logs.push(message),
  });
  assert.ok(logs.some((message) => message.includes('3 个文件')));
  assert.ok(logs.some((message) => message.includes('多余文件将被删除')));
  assert.ok(logs.some((message) => message.includes('未连接服务器')));
});

test('缺失或空首页在连接远程之前失败', async (context) => {
  const root = await fixture(context);
  const run = () => assert.fail('无效产物不应连接服务器');
  await writeFile(path.join(root, 'dist', 'index.html'), '');
  await assert.rejects(syncDist({ root, run }), /必须存在且非空/);
  await rm(path.join(root, 'dist', 'index.html'));
  await assert.rejects(syncDist({ root, run }), /ENOENT/);
});

test('拒绝 dist 内部及目录本身的符号链接', async (context) => {
  const root = await fixture(context);
  const link = path.join(root, 'dist', 'link');
  try {
    await symlink(path.join(root, 'dist', 'nested'), link, 'junction');
  } catch (error) {
    if (error.code === 'EPERM') return context.skip('当前系统未授权创建符号链接');
    throw error;
  }
  const run = () => assert.fail('含链接的产物不应连接服务器');
  await assert.rejects(syncDist({ root, run }), /符号链接/);
  await rm(link);
  await rm(path.join(root, 'dist'), { recursive: true });
  await symlink(path.join(root, 'remote'), path.join(root, 'dist'), 'junction');
  await assert.rejects(syncDist({ root, run }), /符号链接/);
});

test('镜像同步新增、覆盖、删除文件，包含隐藏文件且不嵌套 dist', async (context) => {
  const root = await fixture(context);
  const remote = fakeRemote(root);
  await mkdir(remote.destination);
  await writeFile(path.join(remote.destination, 'index.html'), 'old home');
  await writeFile(path.join(remote.destination, 'obsolete.html'), 'obsolete');
  await syncDist({ root, run: remote.run, log: () => {} });
  assert.equal(await readFile(path.join(remote.destination, 'index.html'), 'utf8'), 'new home');
  assert.equal(
    await readFile(path.join(remote.destination, 'nested', '文章.html'), 'utf8'),
    'nested page',
  );
  assert.equal(await readFile(path.join(remote.destination, '.hidden'), 'utf8'), 'hidden file');
  await assert.rejects(lstat(path.join(remote.destination, 'obsolete.html')), /ENOENT/);
  await assert.rejects(lstat(path.join(remote.destination, 'dist')), /ENOENT/);
  await assert.rejects(lstat(path.dirname(remote.archive)), /ENOENT/);
  assert.ok(decodeScript(remote.calls.at(-1).args).startsWith('rm -rf'));
  for (const { command, args } of remote.calls.filter((call) => call.command !== 'tar')) {
    assert.ok(args.includes('BatchMode=yes'), command);
    assert.ok(args.includes('StrictHostKeyChecking=yes'), command);
  }
});

for (const failure of ['preflight', 'archive', 'temporary', 'upload', 'mirror', 'cleanup']) {
  test(`${failure} 失败会返回错误并清理已创建的临时文件`, async (context) => {
    const root = await fixture(context);
    const remote = fakeRemote(root, { failAt: failure });
    await assert.rejects(syncDist({ root, run: remote.run, log: () => {} }));
    const scripts = remote.calls
      .filter((call) => call.command === 'ssh')
      .map((call) => decodeScript(call.args));
    if (failure !== 'mirror' && failure !== 'cleanup') {
      assert.ok(!scripts.some((script) => script.includes('rsync -rc')));
    }
    if (remote.archive) await assert.rejects(lstat(path.dirname(remote.archive)), /ENOENT/);
    if (['upload', 'mirror', 'cleanup'].includes(failure)) {
      assert.ok(scripts.at(-1).startsWith('rm -rf'));
    }
    if (failure === 'preflight')
      assert.deepEqual(
        remote.calls.map((call) => call.command),
        ['ssh'],
      );
  });
}

test('同步失败且清理也失败时保留两个错误', async (context) => {
  const root = await fixture(context);
  const remote = fakeRemote(root, { failAt: 'upload', cleanupFails: true });
  await assert.rejects(syncDist({ root, run: remote.run, log: () => {} }), (error) => {
    assert.ok(error instanceof AggregateError);
    assert.equal(error.errors.length, 2);
    return true;
  });
});

test('SSH 和 SCP 使用配置中的 IPv6、端口及含空格的私钥路径', async (context) => {
  const root = await fixture(context);
  await mkdir(path.join(root, 'keys'));
  const key = path.join(root, 'keys', 'private key');
  await writeFile(key, 'test fixture, not a real private key');
  const settings = {
    ...config,
    host: '2001:db8::1',
    port: 2222,
    identityFile: 'keys/private key',
    remotePath: "/srv/站点 a'b;$(touch bad)",
  };
  await writeFile(path.join(root, 'sync.config.json'), JSON.stringify(settings));
  const calls = [];
  await syncDist({
    root,
    log: () => {},
    run: async (command, args) => {
      calls.push({ command, args });
      return command === 'ssh' && decodeScript(args).startsWith('mktemp')
        ? '/tmp/cloud-nook-sync.ABC123def456\n'
        : '';
    },
  });
  for (const { command, args } of calls.filter((call) => call.command !== 'tar')) {
    assert.equal(args[args.indexOf('-i') + 1], key);
    assert.equal(args[args.indexOf(command === 'ssh' ? '-p' : '-P') + 1], '2222');
    if (command === 'ssh') {
      assert.ok(args.includes(settings.host));
      assert.ok(args.includes('deploy'));
      const script = decodeScript(args);
      if (script.includes('target=')) {
        assert.ok(script.includes(`target=${quoteShell(settings.remotePath)}`));
      }
    } else {
      assert.equal(args.at(-1), 'deploy@[2001:db8::1]:/tmp/cloud-nook-sync.ABC123def456/dist.tar');
    }
  }
});

test('无效临时目录响应不得上传、同步或递归删除', async (context) => {
  const root = await fixture(context);
  const remote = fakeRemote(root);
  const run = async (command, args, options) => {
    if (command === 'ssh' && decodeScript(args).startsWith('mktemp')) return '/\n';
    return remote.run(command, args, options);
  };
  await assert.rejects(syncDist({ root, run, log: () => {} }), /同步或临时文件清理失败/);
  assert.ok(!remote.calls.some((call) => call.command === 'scp'));
  assert.ok(
    !remote.calls.some(
      (call) => call.command === 'ssh' && decodeScript(call.args).includes('rm -rf'),
    ),
  );
});

test('真实打包使用相对归档名和独立工作目录，避免 Windows 盘符被解释为远程主机', async (context) => {
  const root = await fixture(context);
  const remote = fakeRemote(root);
  await mkdir(remote.destination);
  let entries = '';
  await syncDist({
    root,
    log: () => {},
    run: async (command, args, options) => {
      if (command === 'tar') {
        assert.equal(args[1], 'dist.tar');
        assert.ok(!args[1].includes(':'));
        await runCommand(command, args, options);
      }
      if (command === 'scp') {
        assert.equal(args.at(-2), 'dist.tar');
        entries = await runCommand('tar', ['-tf', 'dist.tar'], { ...options, capture: true });
      }
      return remote.run(command, args, options);
    },
  });
  assert.ok(entries.includes('./index.html'));
  assert.ok(entries.includes('./.hidden'));
  assert.ok(entries.includes('./nested/'));
  assert.ok(!entries.includes('dist/'));
});

test('底层命令返回非零状态时拒绝，未知 CLI 参数返回退出码 1', async () => {
  await assert.rejects(runCommand(process.execPath, ['-e', 'process.exit(7)']), /7/);
  const script = fileURLToPath(new URL('./sync-dist.mjs', import.meta.url));
  const result = spawnSync(process.execPath, [script, '--unknown'], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /用法/);
});
