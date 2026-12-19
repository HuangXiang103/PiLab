"""Pinned optional packages. All downloads stay on the host until verified."""
from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import shutil
import tempfile
import time
import urllib.request
from tools import ROOT, CACHE, directory, download, sha256

DEBIAN = [
    'https://mirrors.tuna.tsinghua.edu.cn/debian/',
    'https://deb.debian.org/debian/',
    'https://snapshot.debian.org/archive/debian/20261218T000000Z/',
]


def debian_manifest(group):
    return json.loads((ROOT / 'setup/debian-arm64.lock.json').read_text('utf-8'))[group]


def debian(group):
    packages = debian_manifest(group)
    dest = directory(CACHE / 'debian')

    def fetch(path):
        if not path.startswith('pool/main/') or '..' in path or not path.endswith('.deb'):
            raise ValueError('Invalid path in Debian manifest')
        return download([u + path for u in DEBIAN], dest / Path(path).name, packages[path])

    print(f'Checking {len(packages)} Debian packages for {group}', flush=True)
    with ThreadPoolExecutor(6) as pool:
        return list(pool.map(fetch, packages))


# Pinned linux/arm64 layers for library/ros:jazzy-ros-core, manifest
# sha256:c71924a43647214cc3ed9ce65e5b7b94345e48de035d320cb9f526319d6bb397.
# These six layers were verified on the guest. Do not substitute another tag
# without testing the filesystem merge and the ROS distribution.
LAYERS = (
    'db78941d81a270f80f15ffc644e865daabc6aad876ce406accb07346f1eebd5d',
    'f70c8a0692279ba10300bba7afee09f28962ed9c90e2ca6857b0ae82552006f0',
    '2b833bbfc9f6a5be001f816a02932848e85a94c97bba7daa2fcc4d75885a30f2',
    '38b47a383408a9237f5ca8b167bdb17d95f95f385df3340358c1db443892df57',
    'a51f89d87a83324dea6fcbe8267491bd02a8259b304fab4e7e08fc750f953e1b',
    '41521f4ef8cb0f609194fe96874c288017aae7c87414e6620a177c82642c516d',
)


def ros_layers():
    dest = directory(CACHE / 'ros')
    names = [dest / f'{n:02}.tgz' for n in range(len(LAYERS))]
    need = [i for i, f in enumerate(names) if not f.is_file() or sha256(f) != LAYERS[i]]
    if need:
        print('Fetching ROS 2 Jazzy ARM64 from Docker Hub', flush=True)
        url = 'https://auth.docker.io/token?service=registry.docker.io&scope=repository:library/ros:pull'
        with urllib.request.urlopen(url, timeout=35) as response:
            token = json.load(response)['token']

        def fetch(i):
            url = 'https://registry-1.docker.io/v2/library/ros/blobs/sha256:' + LAYERS[i]
            req = urllib.request.Request(url)
            req.add_unredirected_header('Authorization', 'Bearer ' + token)
            with tempfile.TemporaryDirectory(dir=dest) as tmp:
                buf = Path(tmp) / 'layer'
                for attempt in range(3):
                    try:
                        with urllib.request.urlopen(req, timeout=180) as src, buf.open('wb') as out:
                            shutil.copyfileobj(src, out, length=256 * 1024)
                        if sha256(buf) != LAYERS[i]:
                            raise ValueError('ROS layer digest mismatch')
                        os.replace(buf, names[i])
                        print(f'Verified ROS layer {i + 1}', flush=True)
                        return
                    except OSError:
                        if attempt == 2:
                            raise
                        time.sleep(2 ** attempt)

        with ThreadPoolExecutor(3) as pool:
            list(pool.map(fetch, need))
    checks = dest / 'SHA256SUMS'
    checks.write_text(''.join(f'{h}  {f.name}\n' for h, f in zip(LAYERS, names)), encoding='ascii', newline='\n')
    return [*names, checks]
