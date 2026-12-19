"""Install a project-local Arduino CLI, ESP32 toolchains and two QEMU builds."""
from concurrent.futures import ThreadPoolExecutor, as_completed
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from urllib.parse import urlparse

from tools import ROOT, CACHE, directory, download

STATE = ROOT / 'esp32' / '.state'
DATA = STATE / 'data'
ITEMS = json.loads((ROOT / 'setup/esp32-win64.lock.json').read_text('utf-8'))


def package_dir(item):
    name, pack, version = (item[k] for k in ('name', 'pack', 'version'))
    if pack == 'cli':
        return STATE / 'arduino-cli.exe'
    if pack == 'qemu':
        return STATE / name
    kind = 'hardware' if name == 'esp32' else 'tools'
    return DATA / 'packages' / pack / kind / name / version


def fetch(item):
    url = item['url']
    filename = Path(urlparse(url).path).name
    urls = [url]
    if url.startswith('https://github.com/espressif/'):
        urls.insert(0, url.replace('https://github.com/', 'https://dl.espressif.com/github_assets/'))
    if item['pack'] == 'cli':
        urls.insert(0, 'https://downloads.arduino.cc/arduino-cli/' + filename)
    print('Checking', filename, flush=True)
    return download(urls, CACHE / 'esp32' / filename, item['sha256'], timeout=2400)


def install(item, archive):
    target = package_dir(item)
    if os.path.lexists(target):
        raise RuntimeError('Already present: ' + target.name)
    directory(target.parent)
    with tempfile.TemporaryDirectory(dir=STATE) as tmp:
        subprocess.run(['tar.exe', '-xf', archive, '-C', tmp], check=True)
        extracted = Path(tmp)
        if item['pack'] == 'cli':
            source = extracted / 'arduino-cli.exe'
            if not source.is_file():
                raise ValueError('Arduino CLI binary missing from the archive')
        elif item['pack'] == 'qemu':
            source = extracted
            arch = item['name']
            if not (source / f'qemu/bin/qemu-system-{arch}.exe').is_file():
                raise ValueError('QEMU binary missing from the archive')
        else:
            # The Arduino package manager strips a single enclosing directory.
            entries = list(extracted.iterdir())
            source = entries[0] if len(entries) == 1 and entries[0].is_dir() else extracted
        if source.is_symlink() or source.is_junction():
            raise ValueError('Linked package root')
        if source == extracted:
            # Rename the payload while leaving the managed temporary folder.
            payload = extracted / 'pilab-content'
            payload.mkdir()
            for entry in list(extracted.iterdir()):
                if entry != payload:
                    entry.rename(payload / entry.name)
            source = payload
        source.rename(target)
    print('Installed', item['name'], item['version'], flush=True)


def indexes():
    # Construct metadata only for the pinned host and selected virtual boards.
    # Keep user-wide Arduino IDE packages, indexes and preferences untouched.
    directory(DATA)
    for pack in ('builtin', 'esp32'):
        tools, platforms = [], []
        vendor = dict(name=pack, maintainer=pack, websiteURL='https://www.arduino.cc/' if pack == 'builtin'
                      else 'https://github.com/espressif/arduino-esp32', tools=tools, platforms=platforms)
        for item in ITEMS:
            if item['pack'] != pack:
                continue
            url = item['url']
            archive = dict(url=url, checksum='SHA-256:' + item['sha256'], size=str(item['size']),
                           archiveFileName=Path(urlparse(url).path).name)
            if item['name'] == 'esp32':
                platforms.append(dict(name='esp32', architecture='esp32', category='ESP32',
                                      version=item['version'], boards=[], **archive))
            else:
                tools.append(dict(name=item['name'], version=item['version'],
                                  systems=[dict(host=item['host'], **archive)]))
        if platforms:
            platforms[0]['toolsDependencies'] = [dict(packager=pack, name=p['name'], version=p['version'])
                                                  for p in tools]
        file = DATA / ('package_esp32_index.json' if pack == 'esp32' else 'package_index.json')
        if not file.exists():
            file.write_text(json.dumps(dict(packages=[vendor])), 'utf-8')
    library = DATA / 'library_index.json'
    if not library.exists():
        library.write_text('{"libraries":[]}', 'ascii')


def main():
    if sys.platform != 'win32' or sys.version_info < (3, 12):
        raise RuntimeError('Requires Windows x64 and Python 3.12+')
    for cmd in ('tar.exe', 'curl.exe', 'node.exe'):
        if not shutil.which(cmd):
            raise RuntimeError('Missing ' + cmd)
    directory(STATE)
    directory(CACHE / 'esp32')
    missing = []
    for item in ITEMS:
        target = package_dir(item)
        directory(target.parent)
        if target.is_symlink() or target.is_junction():
            raise RuntimeError('Refusing a linked package')
        if not target.exists():
            missing.append(item)
    print('ESP32 packages to install:', len(missing), flush=True)
    with ThreadPoolExecutor(max_workers=4) as pool:
        tasks = {pool.submit(fetch, entry): entry for entry in missing}
        for task in as_completed(tasks):
            install(tasks[task], task.result())
    indexes()
    subprocess.run([STATE / 'arduino-cli.exe', 'version'], check=True)
    print('Ready. Run node esp32/esp32.mjs build all')


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, RuntimeError, subprocess.CalledProcessError) as exc:
        print('ESP32 setup stopped:', exc, file=sys.stderr)
        raise SystemExit(1)
