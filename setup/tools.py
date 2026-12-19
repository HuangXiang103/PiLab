"""Download pinned Windows tools and Pi OS into this checkout only."""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, as_completed
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
STATE = ROOT / '.state'
CACHE = STATE / 'downloads'
QEMU = STATE / 'ucrt64' / 'bin' / 'qemu-system-aarch64.exe'
MIRRORS = [
    'https://mirrors.tuna.tsinghua.edu.cn/msys2/mingw/ucrt64/',
    'https://mirrors.ustc.edu.cn/msys2/mingw/ucrt64/',
    'https://repo.msys2.org/mingw/ucrt64/',
]
RELEASE = '2026-12-18'
OS_FILE = RELEASE + '-raspios-trixie-arm64-lite.img.xz'
OS_URL = f'https://downloads.raspberrypi.com/raspios_lite_arm64/images/raspios_lite_arm64-{RELEASE}/{OS_FILE}'
OS_SHA256 = 'f825dceb1d0e3429b920a51cd21fb41a20d806e1f4c13290830c320729cc9ccf'


def directory(path: Path):
    """Never unpack a package through a symlink or a directory junction."""
    path.relative_to(ROOT)
    if path != ROOT:
        directory(path.parent)
        if path.is_symlink() or path.is_junction():
            raise RuntimeError(f'Refusing linked directory {path}')
        path.mkdir(exist_ok=True)
    return path


def sha256(path):
    with open(path, 'rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def download(urls, target, expected, timeout=300):
    directory(target.parent)
    if target.is_file() and sha256(target) == expected:
        return target
    with tempfile.TemporaryDirectory(dir=target.parent) as temp:
        buf = Path(temp) / 'incomplete'
        for url in urls:
            cmd = ['curl.exe', '-fLsS', '--proto', '=https', '--proto-redir', '=https',
                   '--connect-timeout', '18', '--max-time', str(timeout), '--retry', '1',
                   '--output', str(buf), url]
            if subprocess.run(cmd).returncode == 0 and sha256(buf) == expected:
                os.replace(buf, target)
                return target
    raise RuntimeError(f'Download or SHA-256 verification failed for {target.name}')


def qemu():
    if QEMU.exists():
        subprocess.run([QEMU, '--version'], check=True)
        return
    data = json.loads((ROOT / 'setup/qemu-win64.lock.json').read_text('utf-8'))

    def fetch(entry):
        name = entry['package']
        if Path(name).name != name:
            raise ValueError(name)
        return download([u + name for u in MIRRORS], CACHE / name, entry['sha256'], 1200)

    size = sum(x['bytes'] for x in data)
    print(f'QEMU ARM and dependencies ({size / 1e6:.0f} MB, cached on retry)', flush=True)
    directory(STATE)
    with ThreadPoolExecutor(5) as pool, tempfile.TemporaryDirectory(dir=STATE) as tmp:
        tasks = {pool.submit(fetch, entry): entry for entry in sorted(data, key=lambda r: -r['bytes'])}
        for i, task in enumerate(as_completed(tasks), start=1):
            src = task.result()
            files = tasks[task]['files']
            if not all(Path(f).name == f and f.lower().endswith(('.dll', '.exe')) for f in files):
                raise ValueError('Unexpected package path')
            subprocess.run(['tar.exe', '-xf', src, '-C', tmp, *['ucrt64/bin/' + f for f in files]], check=True)
            if i % 10 == 0 or i == len(data):
                print('Verified', i, '/', len(data), flush=True)
        qemu_bin = Path(tmp) / 'ucrt64/bin'
        subprocess.run([qemu_bin / QEMU.name, '--version'], check=True)
        directory(QEMU.parent)
        # The executable goes last so a failed installation can simply be retried.
        for file in sorted(qemu_bin.iterdir(), key=lambda f: f.name == QEMU.name):
            if file.is_symlink() or not file.is_file():
                raise RuntimeError(file)
            os.replace(file, QEMU.parent / file.name)


def image():
    print(f'Checking Raspberry Pi OS Lite ARM64 ({RELEASE})', flush=True)
    return download([OS_URL], CACHE / OS_FILE, OS_SHA256, 3600)
