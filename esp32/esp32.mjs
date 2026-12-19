import { spawn, spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync, statSync, copyFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(import.meta.url);
const root = dirname(source);
const state = join(root, '.state');
export const profiles = {
  lolin32: { machine: 'esp32', board: 'lolin32', size: 4 },
  s3wroom: { machine: 'esp32s3', board: 'esp32s3:FlashSize=8M,FlashMode=dio,PSRAM=disabled,CDCOnBoot=default', size: 8 },
  s3mini: { machine: 'esp32s3', board: 'esp32s3:FlashSize=4M,FlashMode=dio,PSRAM=disabled,CDCOnBoot=default', size: 4 },
  c3mini: { machine: 'esp32c3', board: 'esp32c3:FlashSize=4M,FlashMode=dio,CDCOnBoot=default', size: 4 }
};

function profileFor(name) {
  if (!Object.hasOwn(profiles, name)) throw new Error('Unknown profile: ' + name);
  return profiles[name];
}

// Same simulated chip revisions as the ESP-IDF QEMU launcher.
// These bytes are only ever stored as a file for QEMU.
function virtualEfuse(machine) {
  if (machine === 'esp32') {
    const bytes = Buffer.alloc(124);
    bytes[13] = 0x80;
    bytes[22] = 0x10;
    return bytes;
  }
  const bytes = Buffer.alloc(1024);
  bytes[38] = 0x0c;
  return bytes;
}

function build(name) {
  const target = profileFor(name);
  const cli = join(state, 'arduino-cli.exe');
  if (!existsSync(cli)) throw new Error('Missing local compiler. Run setup.ps1 first.');
  for (const dir of ['', 'data', 'data/packages', 'data/packages/builtin', 'data/packages/esp32']) {
    if (lstatSync(join(state, dir)).isSymbolicLink()) throw new Error('Use local tool copies instead of directory links.');
  }
  const dir = join(state, name);
  for (const d of ['cache', 'tmp', 'user', name]) mkdirSync(join(state, d), {recursive: true});
  const config = {
    directories: { data: join(state, 'data'), user: join(state, 'user'), downloads: join(state, 'tmp') },
    board_manager: { additional_urls: ['https://espressif.github.io/arduino-esp32/package_esp32_index.json'] },
    build_cache: { path: join(state, 'cache'), ttl: '0s' },
    updater: { enable_notification: false }
  };
  const cfg = join(state, name + '.yaml');
  writeFileSync(cfg, JSON.stringify(config, null, 2));
  const tmp = join(state, 'tmp');
  const platform = join(state, 'data/packages/esp32/hardware/esp32/3.3.12/platform.txt');
  const recipe = readFileSync(platform, 'utf8').match(/^recipe\.c\.combine\.pattern=(.+)$/m)[1];
  const link = 'recipe.c.combine.pattern="' + process.execPath + '" "link.mjs" ' + recipe;
  const size = 'recipe.size.pattern="{compiler.path}{compiler.size.cmd}" -A "./.state/' + name + '/{build.project_name}.elf"';
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^ARDUINO_/i.test(key)));
  console.log('Compiling ' + name + ' for ' + target.machine + ' ...');
  // GCC's implicit C++ search path can exceed the legacy Windows limit in
  // long, non-ASCII checkouts. Use the C3 multilib path from this pinned SDK.
  const c3Includes = './.state/data/packages/esp32/tools/esp-rv32/2601/riscv32-esp-elf/' +
    'include/c++/14.2.0/riscv32-esp-elf/rv32imc_zicsr_zifencei/ilp32/no-rtti';
  const ret = spawnSync(cli, [
    'compile', '--config-file', cfg, '--no-color', '--jobs', '5',
    ...(target.machine === 'esp32c3' ? ['--build-property', 'compiler.cpp.extra_flags=-isystem ' + c3Includes] : []),
    '--build-path', dir, '--build-property', link, '--build-property', size, '--fqbn', 'esp32:esp32:' + target.board, 'pilab'
  ], {cwd: root, stdio: 'inherit', windowsHide: true, env: {...env, TEMP:tmp, TMP:tmp}});
  if (ret.error) throw ret.error;
  if (ret.status !== 0) throw new Error('Arduino CLI compile failed (' + ret.status + ')');
  const merged = join(dir, 'pilab.ino.merged.bin');
  if (statSync(merged).size !== target.size * 1024 * 1024) throw new Error('Invalid merged image size');
  copyFileSync(merged, join(dir, 'flash.bin'));
  writeFileSync(join(dir, 'efuse.bin'), virtualEfuse(target.machine));
  console.log('OK ' + name + ': ' + target.size + ' MiB flash image');
}

export function getRunSpec(name = 'lolin32') {
  const {machine} = profileFor(name);
  const arch = machine === 'esp32c3' ? 'riscv32' : 'xtensa';
  const file = join(state, arch, 'qemu', 'bin', 'qemu-system-' + arch + '.exe');
  const cwd = join(state, name);
  if (!existsSync(file)) throw new Error('Missing ' + basename(file) + '. Run setup.ps1.');
  if (!existsSync(join(cwd, 'flash.bin')) || !existsSync(join(cwd, 'efuse.bin'))) {
    throw new Error('Run node esp32.mjs build ' + name);
  }
  const args = [
    '-L', '../' + arch + '/qemu/share/qemu', '-M', machine,
    '-display', 'none', '-monitor', 'none', '-serial', 'stdio', '-nic', 'none',
    '-drive', 'file=flash.bin,if=mtd,format=raw',
    '-drive', 'file=efuse.bin,if=none,format=raw,id=efuse',
    '-global', 'driver=nvram.' + machine + '.efuse,property=drive,value=efuse',
    '-global', 'driver=timer.' + machine + '.timg,property=wdt_disable,value=true'
  ];
  return { file, args, cwd };
}

function run(name) {
  const {file, args, cwd} = getRunSpec(name);
  const child = spawn(file, args, {cwd, windowsHide: true, stdio: ['pipe', 'inherit', 'inherit']});
  process.stdin.pipe(child.stdin);
  child.stdin.on('error', error => { if (error.code !== 'EPIPE') console.error(error.message); });
  child.on('error', error => { console.error(error.message); process.exitCode = 1; });
  child.on('close', code => { process.stdin.pause(); process.exitCode = code ?? 0; });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill());
}

if (process.argv[1] && resolve(process.argv[1]) === source) {
  const [action = 'run', name = 'lolin32'] = process.argv.slice(2);
  try {
    if (action === 'build') {
      for (const selected of name === 'all' ? Object.keys(profiles) : [name]) build(selected);
    } else if (action === 'run') run(name);
    else throw new Error('Usage: node esp32.mjs build|run lolin32|s3wroom|s3mini|c3mini');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
