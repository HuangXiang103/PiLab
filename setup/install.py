"""Provision a new PiLab checkout on Windows. Requires Python 3.12+."""
from __future__ import annotations

import argparse
import io
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tarfile
import time

from tools import ROOT, STATE, directory, qemu, sha256
from prepare import BootPartition, create
from packages import debian, debian_manifest, ros_layers


def run(*args, **opts):
    opts.setdefault('check', True)
    return subprocess.run(args, cwd=ROOT, **opts)


def node(*args):
    run('node.exe', 'lab.mjs', *args)


def ssh(command, **opts):
    return run('ssh.exe', '-F', '.state/ssh.config', '-o', 'BatchMode=yes', '-T', 'pilab', command, **opts)


def boot(port):
    directory(STATE)
    setting = STATE / 'ssh-port'
    current = int(setting.read_text().strip()) if setting.exists() else 2222
    if port is None:
        port = current
    if not 1024 <= port <= 65535:
        raise ValueError('Use an unprivileged local SSH port (1024 to 65535)')
    if (STATE / 'os.img').exists() and port != current:
        raise ValueError('Use the same SSH port as the existing guest')
    if not (STATE / 'os.img').exists():
        setting.write_text(str(port), encoding='ascii')
        create()
        (STATE / 'provisioning').touch()
    run('node.exe', 'vscode.mjs', 'config')
    node('boot')
    known = STATE / 'known_hosts'
    if not known.exists():
        # Pin only this guest's public SSH key. Cloud-init copies it to the
        # FAT boot partition and flushes it. This also survives a log rotation
        # or a reboot while the setup program is offline.
        if not (STATE / 'provisioning').exists():
            raise RuntimeError('Missing known_hosts on an existing guest. Restore your trusted key first.')
        print(f'Waiting for first boot on 127.0.0.1:{port} ...', flush=True)
        for attempt in range(750):
            try:
                with (STATE / 'os.img').open('rb') as disk:
                    boot = BootPartition(disk)
                    size = boot.entries.get('pilab.pub', (0, 0))[1]
                    data = boot.data('pilab.pub') if 80 <= size <= 512 else b''
            except (OSError, ValueError):
                # FAT entries may be partially written during guest startup.
                data = b''
            match = re.fullmatch(rb'(ssh-ed25519 [A-Za-z0-9+/=]{68})(?: [^\r\n]*)?\r?\n?', data)
            if match:
                key = match[1].decode('ascii')
                with known.open('x', encoding='ascii', newline='\n') as host:
                    host.write(f'[127.0.0.1]:{port} {key}\n')
                break
            if attempt % 15 == 14:
                print('Booting...', (attempt + 1) * 2, 's', flush=True)
            time.sleep(2)
        else:
            raise RuntimeError('First boot did not provide a trusted host key. Inspect .state/boot.log.')
    node('ready')
    ssh('uname -srmo && df -h /')


def archive(files, command):
    # The temporary directory and payload only exist inside the guest. Skip
    # staged build output, symlinks, browser state and local project downloads.
    dest = ssh('mktemp -d /var/tmp/pilab.XXXXXXXX', capture_output=True).stdout.decode().strip()
    if not re.fullmatch('/var/tmp/pilab[.][A-Za-z0-9]{8}', dest):
        raise RuntimeError('Could not create a staging directory in the guest')
    try:
        proc = subprocess.Popen(
            ['ssh.exe', '-F', '.state/ssh.config', '-o', 'BatchMode=yes', '-T', 'pilab', 'tar -xf - -C ' + dest],
            cwd=ROOT, stdin=subprocess.PIPE)
        try:
            with proc.stdin, tarfile.open(mode='w|', fileobj=proc.stdin, bufsize=256 * 1024) as tar:
                for path, src in files.items():
                    if isinstance(src, bytes):
                        entry = tarfile.TarInfo(path)
                        entry.size = len(src)
                        tar.addfile(entry, io.BytesIO(src))
                    else:
                        if src.is_symlink() or not src.is_file():
                            raise ValueError(f'Expected a regular source file: {src.name}')
                        tar.add(src, arcname=path, recursive=False)
        finally:
            code = proc.wait()
        if code:
            raise RuntimeError('SSH upload failed')
        ssh(f'cd {dest} && ' + command)
    finally:
        ssh('rm -rf -- ' + dest)


def examples():
    marker = STATE / 'provisioning'
    if not marker.exists():
        print('Existing guest. Keeping all existing projects and installed drivers.')
        return
    files = {}
    for parent in ('work', 'projects/pilab_alarm', 'projects/telemetry', 'projects/pilab_peripherals',
                   'projects/robot', 'projects/ros'):
        for p in (ROOT / parent).iterdir():
            if p.name == 'Makefile' or p.suffix in {'.c', '.h', '.py', '.sh', '.md', '.dts', '.service'}:
                files[p.relative_to(ROOT).as_posix()] = p
    files['first-build.sh'] = ROOT / 'guest/first-build.sh'
    # If an earlier build stopped, retry without overwriting user edits.
    archive(files, 'mkdir -p ~/work ~/projects && cp -rn work projects "$HOME/" && bash first-build.sh')
    marker.unlink()


def packages_installed(group):
    # Do not downgrade updated packages or restart a running desktop when
    # resuming a partially completed install. Check every dependency together.
    names = {Path(p).name.split('_', 1)[0] for p in debian_manifest(group)}
    if not names or not all(re.fullmatch(r'[a-z0-9][a-z0-9+.-]*', n) for n in names):
        raise ValueError('Invalid package name in Debian manifest')
    cmd = "dpkg-query -W -f='${Package} ${db:Status-Status}\\n' " + ' '.join(sorted(names))
    if group == 'desktop':
        cmd += (' && test -x /usr/local/libexec/pilab-desktop'
                ' && test -f /etc/systemd/system/pilab-desktop.service')
    result = ssh(cmd, capture_output=True, check=False)
    if result.returncode == 255:
        raise RuntimeError('SSH disconnected while checking installed packages')
    installed = {n + ' installed' for n in names}
    return result.returncode == 0 and installed.issubset(result.stdout.decode().splitlines())


def packages(group):
    if packages_installed(group):
        print(f'All {group} packages already installed. Keeping the current versions.')
        return
    files = {p.name: p for p in debian(group)}
    files['SHA256SUMS'] = ''.join(f'{sha256(p)}  {name}\n' for name, p in files.items()).encode('ascii')
    files['install-packages.sh'] = ROOT / 'guest/install-packages.sh'
    if group == 'desktop':
        files['install-desktop.sh'] = ROOT / 'guest/install-desktop.sh'
    archive(files, 'sudo -n bash install-packages.sh')


def ros():
    status = ssh('if test -x /usr/local/bin/pilab-ros; then '
                 'test -x /opt/pilab-jazzy && test -c /opt/pilab-jazzy/dev/null && '
                 'mountpoint -q /opt/pilab-jazzy/projects && systemctl is-active --quiet pilab-ros.service '
                 '&& echo yes || echo repair; else echo no; fi',
                 capture_output=True).stdout.strip()
    if status == b'repair':
        archive({'setup-ros.sh': ROOT / 'guest/setup-ros.sh'}, 'sudo -n bash setup-ros.sh')
    elif status != b'yes':
        files = {f.name: f for f in ros_layers()}
        for name in ('setup-ros.sh', 'install-ros.sh'):
            files[name] = ROOT / 'guest' / name
        archive(files, 'sudo -n bash install-ros.sh')
    ssh('pilab-ros python3 -c "import os, rclpy, geometry_msgs, nav_msgs, sensor_msgs, numpy; '
        'assert os.geteuid() == 1000 and os.access(os.devnull, os.W_OK); print(rclpy.__file__)"')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('step', choices=['qemu', 'disk', 'core', 'dev', 'desktop', 'ros', 'all'])
    parser.add_argument('--ssh-port', type=int, help='Use a different loopback port for a new guest')
    args = parser.parse_args()
    if sys.platform != 'win32' or sys.version_info < (3, 12):
        raise SystemExit('The Windows installer needs Python 3.12 or newer')
    required = ['curl.exe', 'tar.exe']
    if args.step != 'qemu':
        required += ['ssh.exe', 'ssh-keygen.exe', 'node.exe', 'fsutil.exe']
        if not (ROOT / 'node_modules/ws').exists():
            raise SystemExit('Install JavaScript dependencies in PiLab with npm ci first')
    for exe in required:
        if not shutil.which(exe):
            raise SystemExit(f'Missing {exe} in PATH')
    qemu()
    if args.step == 'qemu':
        return
    boot(args.ssh_port)
    if args.step == 'disk':
        return
    examples()
    if args.step in {'dev', 'all'}:
        packages('dev')
    if args.step in {'desktop', 'all'}:
        packages('desktop')
    if args.step in {'ros', 'all'}:
        ros()
    print('Ready. Run npm start to open PiLab.')


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, RuntimeError, subprocess.CalledProcessError) as exc:
        print('Setup stopped:', exc, file=sys.stderr)
        raise SystemExit(1)
