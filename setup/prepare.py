"""Create a new Raspberry Pi OS SD image. Never opens an existing disk for writing."""
from __future__ import annotations

import gzip
import lzma
import os
from pathlib import Path
import struct
import subprocess
import tempfile
from tools import STATE, directory, image

GIB = 1024 ** 3
PARTUUID = '2956d574-02'
SECTOR = 512

# Only the pinned image is accepted. The cloud-init files are overwritten in
# their allocated FAT32 clusters without mounting a disk on the Windows host.
class BootPartition:
    def __init__(self, disk):
        self.disk = disk
        self.start = self.number(454) * SECTOR
        if self.read(510, 2) != b'\x55\xaa' or self.read(self.start + 82, 5) != b'FAT32':
            raise ValueError('Unexpected partition table or boot filesystem')
        if self.number(440) != int(PARTUUID[:8], 16) or self.number(466, 1) != 0x83:
            raise ValueError('Unexpected root device')
        self.root_start = self.number(470)
        if self.root_start != 1064960 or self.number(474) > 20 * GIB // SECTOR or any(self.read(478, 32)):
            raise ValueError('Unexpected partition layout')
        bps = self.number(self.start + 11, 2)
        self.cluster = bps * self.number(self.start + 13, 1)
        self.fat = self.start + self.number(self.start + 14, 2) * bps
        self.first_cluster = self.fat + self.number(self.start + 16, 1) * self.number(self.start + 36) * bps
        self.entries = dict(self._files(self.number(self.start + 44)))

    def read(self, offset, count):
        self.disk.seek(offset)
        data = self.disk.read(count)
        if len(data) != count:
            raise ValueError('Truncated disk image')
        return data

    def number(self, offset, count=4):
        return int.from_bytes(self.read(offset, count), 'little')

    def blocks(self, cluster):
        visited = set()
        while 2 <= cluster < 0x0ffffff8:
            pos = self.first_cluster + (cluster - 2) * self.cluster
            if cluster in visited or pos + self.cluster > self.root_start * SECTOR:
                raise ValueError('Invalid FAT chain')
            visited.add(cluster)
            yield pos
            cluster = self.number(self.fat + cluster * 4) & 0x0fffffff

    def _files(self, cluster):
        lfn = b''
        for offset in self.blocks(cluster):
            for pos in range(offset, offset + self.cluster, 32):
                d = self.read(pos, 32)
                if not d[0]:
                    return
                if d[0] == 229:
                    lfn = b''
                    continue
                if d[11] == 15:
                    lfn = d[1:11] + d[14:26] + d[28:32] + lfn
                    continue
                if lfn:
                    name = lfn.decode('utf-16le').split('\0')[0]
                else:
                    name = (d[:8].strip() + b'.' + d[8:11].strip()).decode('ascii').rstrip('.')
                lfn = b''
                if not d[11] & (8 | 16):
                    first = self.number(pos + 26, 2) + (self.number(pos + 20, 2) << 16)
                    yield name.lower(), (first, self.number(pos + 28), pos)

    def data(self, name):
        cluster, size, _ = self.entries[name]
        return b''.join(self.read(pos, self.cluster) for pos in self.blocks(cluster))[:size]

    def update(self, name, text):
        cluster, size, _ = self.entries[name]
        body = text.encode('utf-8')
        if len(body) > size:
            raise ValueError('Cloud-init data exceeds file allocation')
        payload = body.ljust(size, b' ')
        for offset in self.blocks(cluster):
            self.disk.seek(offset)
            self.disk.write(payload[:self.cluster])
            payload = payload[self.cluster:]
        if payload or self.data(name).rstrip() != body.rstrip():
            raise ValueError(f'Failed to write {name}')

    def provision(self, dest, public):
        kernel = gzip.decompress(self.data('kernel8.img'))
        dtb = self.data('bcm2711-rpi-4-b.dtb')
        if kernel[56:60] != b'ARM\x64' or dtb[:4] != b'\xd0\x0d\xfe\xed':
            raise ValueError('Unexpected kernel or Raspberry Pi 4 device tree')
        (dest / 'Image').write_bytes(kernel)
        (dest / 'bcm2711-rpi-4-b.dtb').write_bytes(dtb)
        self.update('user-data', f"""#cloud-config
hostname: pilab
manage_etc_hosts: true
timezone: Asia/Shanghai
users:
  - name: pi
    groups: users,adm,dialout,audio,netdev,video,plugdev,input,gpio,spi,i2c,render,sudo
    shell: /bin/bash
    lock_passwd: true
    ssh_authorized_keys:
      - {public}
    sudo: ALL=(ALL) NOPASSWD:ALL
enable_ssh: true
ssh_pwauth: false
ssh_genkeytypes: [ed25519]
growpart:
  mode: off
resize_rootfs: true
runcmd:
  - [install, -d, -o, pi, -g, pi, /home/pi/work, /home/pi/projects]
  - [systemctl, enable, --now, ssh]
  - [cp, /etc/ssh/ssh_host_ed25519_key.pub, /boot/firmware/pilab.pub]
  - [sync, -f, /boot/firmware/pilab.pub]
""")
        self.update('network-config', """network:
  version: 2
  renderer: NetworkManager
  ethernets:
    eth0:
      dhcp4: true
      optional: true
""")
        # The SD controller needs a power-of-two capacity, the Linux root
        # partition is exactly 20 GiB. Leave the tail unpartitioned.
        self.disk.seek(474)
        self.disk.write(struct.pack('<I', 20 * GIB // SECTOR))
        # On Windows truncate() can physically allocate all the intervening
        # zeros even on a sparse NTFS file. Write only the final sector.
        self.disk.seek(32 * GIB - 1)
        self.disk.write(b'\0')


def create():
    if (STATE / 'os.img').exists():
        print('Keeping the existing Raspberry Pi disk.')
        return
    directory(STATE)
    names = ['Image', 'bcm2711-rpi-4-b.dtb', 'dev_key', 'dev_key.pub', 'os.img']
    for name in names + ['known_hosts', 'vm.pid']:
        if os.path.lexists(STATE / name):
            raise RuntimeError(f'{name} already exists. Use a clean checkout to create a new VM.')
    archive = image()
    with tempfile.TemporaryDirectory(dir=STATE) as tmp:
        dest = Path(tmp)
        subprocess.run(['ssh-keygen.exe', '-q', '-t', 'ed25519', '-f', 'dev_key', '-C', 'pilab-local', '-N', ''],
                       cwd=dest, check=True)
        path = dest / 'os.img'
        path.touch(exist_ok=False)
        subprocess.run(['fsutil.exe', 'sparse', 'setflag', 'os.img'], cwd=dest, check=True)
        print('Unpacking Pi OS Lite and preparing a sparse 32 GiB SD card...', flush=True)
        with lzma.open(archive) as src, path.open('r+b') as disk:
            blank = bytes(1024 * 1024)
            while block := src.read(len(blank)):
                if block == blank:
                    disk.seek(len(blank), os.SEEK_CUR)
                else:
                    disk.write(block)
            boot = BootPartition(disk)
            boot.provision(dest, (dest / 'dev_key.pub').read_text().strip())
        for name in names:
            # Windows rename refuses to overwrite an existing file.
            (dest / name).rename(STATE / name)
    print('Created a new ARM64 guest with a 20 GiB root partition.')
