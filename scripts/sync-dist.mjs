import { spawn } from 'node:child_process';
import { constants } from 'node:fs';
import { access, lstat, mkdtemp, readFile, readdir, realpath, rm } from 'node:fs/promises';
import { isIP } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repositoryRoot = fileURLToPath(new URL('../', import.meta.url));
const protectedPaths = new Set([
  '/',
  '/bin',
  '/boot',
  '/dev',
  '/etc',
  '/home',
  '/lib',
  '/lib64',
  '/media',
  '/mnt',
  '/opt',
  '/proc',
  '/root',
  '/run',
  '/sbin',
  '/srv',
  '/sys',
  '/tmp',
  '/usr',
  '/usr/local',
  '/usr/share',
  '/var',
  '/var/lib',
  '/var/log',
  '/var/tmp',
  '/var/www',
]);
const controlCharacters = /[\x00-\x1f\x7f]/;
const protectedTrees = [
  '/bin',
  '/sbin',
  '/boot',
  '/dev',
  '/etc',
  '/proc',
  '/sys',
  '/lib',
  '/lib64',
  '/usr/bin',
  '/usr/sbin',
  '/usr/lib',
  '/usr/local/bin',
  '/usr/local/sbin',
  '/usr/local/lib',
  '/run',
  '/var/lib',
  '/var/log',
];

export function quoteShell(value) {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

/** @param {unknown} input */
export function validateConfig(input) {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new Error('同步配置必须是 JSON 对象。');
  }
  const allowed = ['host', 'port', 'user', 'remotePath', 'identityFile'];
  for (const key of Object.keys(input)) {
    if (!allowed.includes(key)) throw new Error(`未知配置字段：${key}`);
  }
  const { host, user, remotePath, identityFile } = input;
  const port = input.port === undefined ? 22 : input.port;
  const hostname =
    typeof host === 'string' &&
    host.length <= 253 &&
    host.split('.').every((label) => /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/i.test(label));
  if (typeof host !== 'string' || (!isIP(host) && !hostname)) {
    throw new Error('host 必须是 IP 地址或合法主机名。');
  }
  if (typeof user !== 'string' || !/^[a-z_][a-z\d_.-]*\$?$/i.test(user)) {
    throw new Error('user 必须是合法的 Linux 登录用户名。');
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('port 必须是 1～65535 的整数。');
  }
  if (
    typeof remotePath !== 'string' ||
    !remotePath.startsWith('/') ||
    controlCharacters.test(remotePath) ||
    remotePath.includes('\\') ||
    remotePath.split('/').some((segment) => segment === '.' || segment === '..')
  ) {
    throw new Error('remotePath 必须是 Linux 绝对路径，不能包含控制字符、反斜杠或 .、.. 路径段。');
  }
  const target = path.posix.normalize(remotePath).replace(/\/$/, '') || '/';
  if (
    protectedPaths.has(target) ||
    protectedTrees.some((directory) => target === directory || target.startsWith(`${directory}/`))
  ) {
    throw new Error(`拒绝同步到系统目录：${target}`);
  }
  if (
    identityFile !== undefined &&
    (typeof identityFile !== 'string' ||
      !identityFile.trim() ||
      controlCharacters.test(identityFile))
  ) {
    throw new Error('identityFile 必须是有效的本机私钥路径，或省略该字段。');
  }
  return { host, port, user, remotePath: target, identityFile };
}

async function inspectDist(directory) {
  const stat = await lstat(directory);
  if (stat.isSymbolicLink() || !stat.isDirectory())
    throw new Error('dist 必须是实际目录，不能是符号链接。');
  let files = 0;
  let bytes = 0;
  for (const name of await readdir(directory)) {
    const entry = path.join(directory, name);
    const info = await lstat(entry);
    if (info.isSymbolicLink()) throw new Error(`dist 中禁止符号链接：${entry}`);
    if (info.isDirectory()) {
      const nested = await inspectDist(entry);
      files += nested.files;
      bytes += nested.bytes;
    } else if (info.isFile()) {
      files++;
      bytes += info.size;
    } else {
      throw new Error(`dist 中禁止特殊文件：${entry}`);
    }
  }
  return { files, bytes };
}

async function checkLocalTools() {
  for (const tool of ['ssh', 'scp', 'tar']) {
    const names = process.platform === 'win32' ? [`${tool}.exe`] : [tool];
    let found = false;
    for (const directory of (process.env.PATH || '').split(path.delimiter)) {
      if (!directory) continue;
      for (const name of names) {
        try {
          const candidate = path.join(directory.replace(/^"|"$/g, ''), name);
          await access(candidate, constants.X_OK);
          if ((await lstat(candidate)).isFile() || (await lstat(candidate)).isSymbolicLink())
            found = true;
        } catch {
          /* 继续查找 PATH 中的下一个目录。 */
        }
      }
      if (found) break;
    }
    if (!found) throw new Error(`缺少本机命令 ${tool}，请安装并加入 PATH。`);
  }
}

export function runCommand(command, args, { capture = false, cwd } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      shell: false,
      cwd,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', (chunk) => {
      if (capture) {
        output += chunk.toString();
        if (output.length > 65536) child.kill();
      } else process.stdout.write(chunk);
    });
    child.stderr.on('data', (chunk) => process.stderr.write(chunk));
    child.on('error', reject);
    child.on('close', (code, signal) => {
      if (code === 0 && output.length <= 65536) resolve(output);
      else reject(new Error(`${command} 执行失败（${signal || code}）。`));
    });
  });
}

function connectionOptions(config) {
  return [
    '-o',
    'BatchMode=yes',
    '-o',
    'StrictHostKeyChecking=yes',
    '-o',
    'ConnectTimeout=15',
    '-o',
    'ClearAllForwardings=yes',
    '-o',
    'ServerAliveInterval=15',
    '-o',
    'ServerAliveCountMax=3',
    ...(config.identityFile ? ['-i', config.identityFile] : []),
  ];
}

export function targetCheckScript(remotePath) {
  return `set -eu
target=${quoteShell(remotePath)}
test -d "$target" && test ! -L "$target" || { echo '目标必须是已存在的真实目录。' >&2; exit 1; }
test "$(realpath -e -- "$target")" = "$target" || { echo '目标路径包含符号链接。' >&2; exit 1; }
test -r "$target" && test -w "$target" && test -x "$target" || { echo '目标目录权限不足。' >&2; exit 1; }
`;
}

export async function syncDist({
  root = repositoryRoot,
  dryRun = false,
  run = runCommand,
  log = console.log,
} = {}) {
  const config = validateConfig(
    JSON.parse(await readFile(path.join(root, 'sync.config.json'), 'utf8')),
  );
  if (config.identityFile) {
    config.identityFile = path.resolve(root, config.identityFile);
    if (!(await lstat(config.identityFile)).isFile()) throw new Error('私钥路径必须指向普通文件。');
    await access(config.identityFile, constants.R_OK);
  }
  const dist = path.join(root, 'dist');
  const summary = await inspectDist(dist);
  const index = await lstat(path.join(dist, 'index.html'));
  if (!index.isFile() || index.size === 0) throw new Error('dist/index.html 必须存在且非空。');
  await checkLocalTools();
  log(`来源：${dist} 的内容（${summary.files} 个文件，${summary.bytes} 字节）`);
  log(`目标：${config.user}@${config.host}，端口 ${config.port}，目录 ${config.remotePath}/`);
  log('完全镜像：远程目标目录内多余文件将被删除，包括旧版 _astro 资源。');
  if (dryRun) {
    log('本地预览完成，未连接服务器；未检查远程权限或计算待删除文件。');
    return;
  }

  const ssh = (script, options) =>
    run(
      'ssh',
      [
        ...connectionOptions(config),
        '-T',
        '-p',
        String(config.port),
        '-l',
        config.user,
        config.host,
        `sh -c ${quoteShell(script)}`,
      ],
      options,
    );
  log('检查远程环境和目标目录……');
  await ssh(`set -eu
for tool in tar rsync realpath mktemp; do command -v "$tool" >/dev/null || { echo "远程缺少 $tool" >&2; exit 1; }; done
${targetCheckScript(config.remotePath)}`);

  let localTemporary;
  let remoteTemporary;
  const errors = [];
  try {
    localTemporary = await mkdtemp(path.join(tmpdir(), 'cloud-nook-sync-'));
    // GNU tar/scp 会将含冒号的归档路径识别为 host:path，使用临时目录下的相对文件名。
    const archive = 'dist.tar';
    log('打包 dist 内容……');
    await run('tar', ['-cf', archive, '-C', dist.replaceAll(path.sep, '/'), '.'], {
      cwd: localTemporary,
    });
    const output = await ssh('mktemp -d /tmp/cloud-nook-sync.XXXXXXXXXXXX', { capture: true });
    const temporary = output.trim();
    if (!/^\/tmp\/cloud-nook-sync\.[a-zA-Z0-9]{12}$/.test(temporary)) {
      throw new Error('远程临时目录响应无效，停止同步；请检查服务器登录脚本输出。');
    }
    remoteTemporary = temporary;
    log(`上传至远程临时目录：${remoteTemporary}`);
    const scpHost = isIP(config.host) === 6 ? `[${config.host}]` : config.host;
    await run(
      'scp',
      [
        ...connectionOptions(config),
        '-B',
        '-P',
        String(config.port),
        archive,
        `${config.user}@${scpHost}:${remoteTemporary}/dist.tar`,
      ],
      { cwd: localTemporary },
    );
    log('远程解压并执行镜像同步……');
    await ssh(`${targetCheckScript(config.remotePath)}
umask 022
stage=${quoteShell(remoteTemporary)}
mkdir -- "$stage/content"
tar --no-same-owner --no-same-permissions -xf "$stage/dist.tar" -C "$stage/content"
test -s "$stage/content/index.html"
rsync -rc --delete-delay --itemize-changes --stats -- "$stage/content/" "$target/"
`);
  } catch (error) {
    errors.push(error);
  } finally {
    if (remoteTemporary) {
      try {
        // 仅清理 mktemp 返回且已严格校验的本次临时目录。
        await ssh(`rm -rf -- ${quoteShell(remoteTemporary)}`);
      } catch (error) {
        errors.push(error);
      }
    }
    if (localTemporary) {
      try {
        const resolved = await realpath(localTemporary);
        const temporaryRoot = await realpath(tmpdir());
        if (
          resolved !== temporaryRoot &&
          path.dirname(resolved) === temporaryRoot &&
          path.basename(resolved).startsWith('cloud-nook-sync-')
        ) {
          await rm(resolved, { recursive: true, force: true });
        } else throw new Error('本地临时目录校验失败，拒绝清理。');
      } catch (error) {
        errors.push(error);
      }
    }
  }
  if (errors.length) throw new AggregateError(errors, '同步或临时文件清理失败。');
  log('同步完成：远程目录内容已与 dist 镜像一致。');
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== '--dry-run') || args.length > 1) {
    console.error('用法：npm run sync [-- --dry-run]');
    process.exitCode = 1;
  } else {
    syncDist({ dryRun: args.includes('--dry-run') }).catch((error) => {
      console.error(
        error instanceof AggregateError
          ? [error.message, ...error.errors.map(String)].join('\n')
          : String(error),
      );
      process.exitCode = 1;
    });
  }
}
