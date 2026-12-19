import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { getRunSpec, profiles } from './esp32.mjs';

// Test the actual machine and its UART. No host-side replacement for the firmware.
async function test(name) {
  const { file, args, cwd } = getRunSpec(name);
  const qemu = spawn(file, args, { cwd, windowsHide: true, stdio: 'pipe' });
  const close = once(qemu, 'close');
  const serial = createInterface({ input: qemu.stdout, crlfDelay: Infinity });
  const lines = serial[Symbol.asyncIterator]();
  let log = '';
  qemu.stderr.on('data', chunk => { log = (log + chunk).slice(-2048); });
  qemu.stdin.on('error', error => { log += error.message; });
  const timeout = setTimeout(() => qemu.kill(), 18000);
  async function expect(pattern, command) {
    if (command !== undefined) qemu.stdin.write(command + '\n');
    for (;;) {
      const { value, done } = await lines.next();
      if (done) throw new Error(name + ' missing ' + pattern + '\n' + log);
      log = (log + value + '\n').slice(-2048);
      if (pattern.test(value)) return value;
    }
  }
  try {
    const chip = { esp32: 'ESP32-D0WDQ6-V3', esp32s3: 'ESP32-S3', esp32c3: 'ESP32-C3' }[profiles[name].machine];
    await expect(new RegExp('^READY ' + chip + ' UART0$'));
    await expect(/^PILAB raw=1800 mv=1451 led=0$/);
    await expect(/^MOTOR -200 150$/, 'drive -200 150');
    await expect(/^GUARD 480 100 200 100$/, 'guard 480 200 100');
    await expect(/^GUARD 330 65 130 65$/, 'guard 330 200 100');
    await expect(/^GUARD 180 0 0 0$/, 'guard 180 200 100');
    await expect(/^GUARD 40 100 -100 -120$/, 'guard 40 -100 -120');
    await expect(/^ERR /, 'guard 500 500 500');
    await expect(/^ERR /, 'guard 500 0 1 junk');
    await expect(/^ERR /, 'drive 201 0');
    await expect(/^ERR /, '4096');
    await expect(/^IO 1 4095 2500$/, 'io 1 4095');
    await expect(/^IO 2 2048 50$/, 'io 2 2048');
    await expect(/^IO 3 4095 1$/, 'io 3 4095');
    await expect(/^ERR /, 'io 4 4095');
    for (const [value, led] of [[2200, 0], [2400, 0], [2600, 1], [2400, 1], [2200, 0]]) {
      const mv = Math.round(value * 3300 / 4095);
      await expect(new RegExp('^PILAB raw=' + value + ' mv=' + mv + ' led=' + led + '$'), value);
    }
    await expect(/^PILAB raw=1800 mv=1451 led=0$/, 'auto');
    console.log('PASS ' + name + ' · ' + chip + ' · boot, UART, motors, clearance, hysteresis, auto');
  } finally {
    clearTimeout(timeout);
    qemu.kill();
    await close;
  }
}

const names = process.argv.slice(2);
for (const name of names.length ? names : Object.keys(profiles)) await test(name);
