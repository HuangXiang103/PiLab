// Windows ld.exe can misinterpret non-ASCII absolute paths. Keep the SDK's
// Arduino link recipe and redirect only project paths to relative equivalents.
import { spawnSync, execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { posix } from 'node:path';

const slash = value => value.replaceAll('\\', '/');
const root = slash(process.cwd());
const [compiler, ...args] = process.argv.slice(2).map(value => slash(value).replaceAll(root + '/', './'));
if (!/^\.\/\.state\/data\/packages\/esp32\/tools\/esp-(?:x|rv)32\/2601\/bin\/(?:xtensa-esp32(?:s3)?|riscv32-esp)-elf-g\+\+(?:\.exe)?$/i.test(compiler)) {
  throw new Error('Unexpected compiler path: ' + compiler);
}
const exe = compiler.endsWith('.exe') ? compiler : compiler + '.exe';
const ldFlags = args.filter(value => value.startsWith('@') && value.endsWith('/ld_flags'));
const search = execFileSync(exe, [...ldFlags, '-print-search-dirs'], { windowsHide: true, encoding: 'utf8' });
const libraries = slash(search).match(/^libraries: =(.+)$/m)[1].split(';');
const extra = [];
for (const path of libraries) {
  const i = path.indexOf('/.state/data/packages/esp32/tools/');
  if (i < 0) continue;
  const local = posix.normalize(path.slice(i + 1));
  if (local.startsWith('.state/') && existsSync(local)) extra.push('-L' + local);
}
const result = spawnSync(exe, [...extra, ...args], { stdio: 'inherit', windowsHide: true });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
