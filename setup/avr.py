"""Install the Arduino-distributed AVR GCC and the QEMU AVR machine."""
from __future__ import annotations
import json
import subprocess
import sys
import tempfile
from pathlib import Path

from tools import CACHE, ROOT, STATE, MIRRORS, QEMU, directory, download, qemu

COMPILER = 'avr-gcc-7.3.0-atmel3.6.1-arduino7-i686-w64-mingw32.zip'
CHECKSUM = 'a54f64755fff4cb792a1495e5defdd789902a2a3503982e81b898299cf39800e'


def main():
    if sys.platform != 'win32' or sys.version_info < (3, 12):
        raise RuntimeError('Requires Windows x64 and Python 3.12 or newer')
    qemu()
    binary = QEMU.with_name('qemu-system-avr.exe')
    directory(binary.parent)
    if not binary.exists():
        items = json.loads((ROOT / 'setup/qemu-win64.lock.json').read_text('utf-8'))
        item = next(row for row in items if 'qemu-system-aarch64.exe' in row['files'])
        name = item['package']
        src = download([prefix + name for prefix in MIRRORS], CACHE / name, item['sha256'], 1200)
        with tempfile.TemporaryDirectory(dir=STATE) as tmp:
            path = 'ucrt64/bin/' + binary.name
            subprocess.run(['tar.exe', '-xf', src, '-C', tmp, path], check=True)
            (Path(tmp) / path).rename(binary)
    subprocess.run([binary, '--version'], check=True)
    directory(STATE / 'avr-tools')
    avr = STATE / 'avr-tools/avr'
    if not avr.exists():
        url = 'https://downloads.arduino.cc/tools/' + COMPILER
        src = download([url], CACHE / COMPILER, CHECKSUM, 600)
        with tempfile.TemporaryDirectory(dir=STATE) as tmp:
            subprocess.run(['tar.exe', '-xf', src, '-C', tmp], check=True)
            exe = next(Path(tmp).glob('*/bin/avr-gcc.exe'))
            exe.parent.parent.rename(avr)
    directory(avr / 'bin')
    subprocess.run([avr / 'bin/avr-gcc.exe', '--version'], check=True)
    print('Ready. Run node avr/avr.mjs build all')


if __name__ == '__main__':
    main()
