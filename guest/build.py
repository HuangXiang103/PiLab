"""Compile one trusted local source snapshot in a private guest directory."""
import base64
import json
import os
from pathlib import Path, PurePosixPath
import stat
import subprocess
import sys
from tempfile import TemporaryDirectory


def restore(root, files):
    for name, data in files.items():
        path = PurePosixPath(name)
        if path.is_absolute() or '..' in path.parts or not path.parts:
            raise ValueError('Invalid source path')
        dest = root / path
        dest.parent.mkdir(parents=True, exist_ok=True)
        with dest.open('xb') as out:
            out.write(base64.b64decode(data, validate=True))
        if dest.suffix == '.sh':
            dest.chmod(0o700)


def outputs(root):
    # Only regular build products leave this directory. Never follow links.
    result = {}
    size = 0
    for base, dirs, names in os.walk(root, followlinks=False):
        dirs[:] = [d for d in dirs if not d.startswith('.') and d not in
                   ('CMakeFiles', '__pycache__', 'Testing')]
        for name in names:
            p = Path(base) / name
            if name.startswith('.') or not stat.S_ISREG(p.lstat().st_mode):
                continue
            if p.suffix not in {'.ko', '.dtbo', '.dtb', '.a', '.so'} and not os.access(p, os.X_OK):
                continue
            with p.open('rb') as fh:
                magic = fh.read(8)
                if not magic.startswith((b'\x7fELF', b'\xd0\x0d\xfe\xed', b'!<arch>\n')):
                    continue
                size += p.stat().st_size
                if size > 64 * 1024 * 1024 or len(result) >= 512:
                    raise ValueError('Build output exceeds the limit of 64 MiB or 512 files')
                fh.seek(0)
                result[p.relative_to(root).as_posix()] = base64.b64encode(fh.read()).decode()
    return result


def main():
    task = json.load(sys.stdin)
    goals = {'build': [], 'test': ['test'], 'check': ['check']}[task['action']]
    with TemporaryDirectory(prefix='pilab-build-') as folder:
        root = Path(folder)
        restore(root, task['files'])
        if task['name'] == 'pilab_alarm' and task['action'] != 'test':
            goals = (goals or ['all']) + ['dtbo']
        print('ARM64 Linux ·', os.uname().release, '· make', *goals, file=sys.stderr, flush=True)
        # Keep diagnostics separate from the return channel. No auto-install.
        code = subprocess.run(['make', '--no-print-directory', '-j2', *goals], cwd=root,
                              stdin=subprocess.DEVNULL, stdout=sys.stderr).returncode
        if code:
            raise SystemExit(code)
        json.dump(dict(kernel=os.uname().release, machine=os.uname().machine,
                       files=outputs(root)), sys.stdout)


if __name__ == '__main__':
    main()
