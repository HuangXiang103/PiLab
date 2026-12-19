import {sshOptions as options} from './runtime.mjs';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { lstatSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

process.chdir(import.meta.dirname);
const [action, name, ...rest] = process.argv.slice(2);
const target = 'pi@127.0.0.1';
const stamp = new Date().toISOString().replace(/[-:.]/g, '') + '-' + randomBytes(5).toString('hex');
const help = `先启动 PiLab，然后在 PiLab 目录运行
  node projects.mjs list       查看 Windows 和树莓派上的项目
  node projects.mjs push NAME  上传 projects/NAME 到 ~/projects/NAME，保留旧版和远端独有文件
  node projects.mjs pull NAME  下载到 projects/NAME，已有同名项目时另存到 projects/.downloads/
项目名以中英文字母或数字开头，最多 64 个字符，也可用 _、-、点。项目中请勿使用符号链接。`;

function run(tool, args, input) {
  const exe = join(process.env.SystemRoot, 'System32', 'OpenSSH', tool + '.exe');
  const result = spawnSync(exe, [...options, ...args], {
    windowsHide: true, input, maxBuffer: 32 * 1024 * 1024,
    stdio: input ? ['pipe', 'pipe', 'inherit'] : 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error(tool + ' 失败，请检查上方提示并确认树莓派已启动。');
  return input ? new TextDecoder('utf-8', { fatal: true }).decode(result.stdout) : '';
}

// The script goes to stdin. Only validated project names and generated IDs enter it.
const remote = script => run('ssh', ['-T', target, 'sh -seu'], `cd "$HOME"
[ ! -L projects ] || { echo '拒绝访问链接目录 ~/projects' >&2; exit 1; }
${script}
`);
const stat = file => lstatSync(file, { throwIfNoEntry: false });
const portable = s => !!s && !/[<>:"/\\|?*\x00-\x1f\x7f]|[. ]$/u.test(s)
  && !/^(con|prn|aux|nul|conin\$|conout\$|com[1-9¹²³]|lpt[1-9¹²³]) *(?:\.|$)/iu.test(s);
const validName = s => typeof s === 'string' && portable(s)
  && /^[\p{L}\p{Nd}][\p{L}\p{Nd}_.-]{0,63}$/u.test(s);

function directory(path, create = false) {
  if (create && !stat(path)) mkdirSync(path);
  const info = stat(path);
  if (!info?.isDirectory() || info.isSymbolicLink()) throw Error('需要普通目录 ' + path);
}

function checkTree(path) {
  directory(path);
  for (const file of readdirSync(path)) {
    const child = join(path, file);
    const info = lstatSync(child);
    if (!portable(file) || info.isSymbolicLink() || !(info.isFile() || info.isDirectory()))
      throw Error('不支持链接、特殊文件或不兼容的文件名 ' + JSON.stringify(child));
    if (info.isDirectory()) checkTree(child);
  }
}

function list() {
  let local = [];
  if (stat('projects')) {
    directory('projects');
    local = readdirSync('projects', { withFileTypes: true })
      .filter(d => d.isDirectory() && !d.isSymbolicLink()).map(d => d.name).filter(validName);
  }
  console.log('Windows　' + (local.sort().join('  ') || '暂无项目'));
  const linux = remote(String.raw`if [ -d projects ]; then
  find projects -mindepth 1 -maxdepth 1 -type d -printf '%f\0'
fi`).split('\0').filter(validName);
  console.log('树莓派　' + (linux.sort().join('  ') || '暂无项目'));
}

function push() {
  directory('projects');
  checkTree('projects/' + name);
  const stage = '.upload-' + stamp;
  const backup = '.backup-' + stamp + '-' + name;
  // Copy the remote tree first so that remote-only files survive. A failed
  // transfer only changes the unique staging directory, never the live project.
  remote(`mkdir -p projects
cd projects
[ ! -L '${name}' ] || { echo '远程项目是链接。' >&2; exit 1; }
mkdir -m 700 '${stage}'
if [ -e '${name}' ]; then
  [ -d '${name}' ]
  bad=$(find '${name}' ! -type d ! -type f -printf x -quit)
  [ -z "$bad" ] || { echo '远程项目包含链接或特殊文件。' >&2; exit 1; }
  cp -a -- '${name}' '${stage}/'
fi`);
  run('scp', ['-r', 'projects/' + name, target + ':projects/' + stage + '/']);
  const saved = remote(`cd projects
[ -d '${stage}/${name}' ] && [ ! -L '${stage}' ] && [ ! -L '${stage}/${name}' ] || exit 1
if [ -e '${name}' ]; then
  mv -T -- '${name}' '${backup}'
  echo saved
fi
if ! mv -T -- '${stage}/${name}' '${name}'; then
  if [ -d '${backup}' ] && [ ! -e '${name}' ]; then mv -T -- '${backup}' '${name}'; fi
  exit 1
fi
rmdir -- '${stage}'`);
  console.log('已上传到 ~/projects/' + name);
  if (saved.trim() === 'saved') console.log('旧版保存在 ~/projects/' + backup);
}

function pull() {
  // Linux permits links, device nodes, case collisions and names Windows cannot store.
  const files = remote(String.raw`[ ! -L 'projects/${name}' ] && [ -d 'projects/${name}' ] || {
  echo '树莓派上找不到该项目的普通目录。' >&2; exit 1;
}
cd 'projects/${name}'
find . -mindepth 1 -printf '%y%P\0'`);
  const seen = new Set();
  for (const entry of files.split('\0').filter(Boolean)) {
    const path = entry.slice(1);
    const key = path.toUpperCase();
    if (!/^[df]/.test(entry) || !path.split('/').every(portable) || seen.has(key))
      throw Error('无法安全下载链接、特殊文件或 Windows 文件名冲突项 ' + JSON.stringify(path));
    seen.add(key);
  }
  let dest = 'projects';
  directory(dest, true);
  if (stat(dest + '/' + name)) {
    directory(dest + '/' + name);
    directory('projects/.downloads', true);
    dest = 'projects/.downloads/' + stamp;
    mkdirSync(dest);
  }
  run('scp', ['-r', target + ':projects/' + name, dest + '/']);
  console.log('已下载到 ' + join(process.cwd(), dest, name));
}

try {
  if (!action || ['help', '--help', '-h'].includes(action)) console.log(help);
  else if (action === 'list' && name === undefined) list();
  else if (rest.length || !validName(name)) throw Error('请检查项目名称和参数。\n' + help);
  else if (action === 'push') push();
  else if (action === 'pull') pull();
  else throw Error(help);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
