"""A small line-oriented editor service running as pi on the development VM.

The host sends this script and templates.py over an authenticated SSH session.
Only files under the project and work roots are accessible. No daemon, ports,
extra software, or stored credentials are needed in the guest.
"""
import hashlib
import json
import os
from pathlib import Path
import re
import signal
import stat
import subprocess
import sys
import tempfile
import threading
import time

if 'project_files' not in globals():
    from templates import STARTERS, project_files

HOME = Path.home()
LIMIT = 512 * 1024
EXTENSIONS = set('c h cpp cc cxx hpp hxx s inc asm ld py sh bash cmake mk dts dtsi dtso '
                 'service rules conf cfg ini md rst txt yaml yml json toml xml xacro urdf '
                 'sdf world launch srv msg action rviz js ts rs go ino csv udev ko.in'.split())
SPECIAL = {'Makefile', 'makefile', 'GNUmakefile', 'Kbuild', 'Kconfig', 'CMakeLists.txt',
           'Dockerfile', 'README', 'LICENSE', 'meson.build'}
SKIP = {'__pycache__', 'node_modules', 'CMakeFiles'}
FILE_NAME = re.compile(r'[\w][\w.+\- ]{0,95}\Z')
PROJECT_NAME = re.compile(r'[a-z][a-z0-9_]{1,39}\Z')
DIGEST = re.compile(r'\d{13,20}-[a-f0-9]{12}\.bak\Z')
stdout_lock = threading.Lock()


class Problem(Exception):
    pass


def send(**fields):
    with stdout_lock:
        sys.stdout.buffer.write(json.dumps(fields, ensure_ascii=False).encode('utf-8') + b'\n')
        sys.stdout.buffer.flush()


def valid(name):
    return isinstance(name, str) and FILE_NAME.fullmatch(name) and name == name.rstrip('. ')


def source(name):
    return valid(name) and not name.endswith('.mod.c') and (
        name in SPECIAL or Path(name).suffix[1:].lower() in EXTENSIONS)


def locate(key, folder=False):
    if not isinstance(key, str):
        raise Problem('path')
    parts = key.split('/')
    if parts[0] not in ('projects', 'work') or len(parts) > 20 or not all(map(valid, parts)):
        raise Problem('path')
    if not folder and (len(parts) < 2 or not source(parts[-1])):
        raise Problem('type')
    path = HOME
    for name in parts:
        path /= name
        if path.is_symlink():
            raise Problem('path')
    if folder and not path.is_dir():
        raise Problem('folder')
    return path


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read(path):
    if path.is_symlink() or not path.is_file():
        raise Problem('file')
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW), 'rb') as stream:
        if not stat.S_ISREG(os.fstat(stream.fileno()).st_mode):
            raise Problem('file')
        data = stream.read(LIMIT + 1)
    if len(data) > LIMIT:
        raise Problem('size')
    if b'\0' in data:
        raise Problem('encoding')
    data.decode('utf-8')
    return data


def history_dir(path):
    key = digest(str(path.relative_to(HOME)).encode())
    base = HOME / '.pilab-history'
    if base.is_symlink() or (base / key).is_symlink():
        raise Problem('history')
    return base / key


def history(path):
    folder = history_dir(path)
    if not folder.is_dir():
        return []
    return sorted((p.name for p in folder.iterdir() if DIGEST.fullmatch(p.name)
                   and not p.is_symlink() and p.is_file()), reverse=True)[:30]


def put(path, data, replace=None):
    """Publish complete files only. Never silently replace an existing file."""
    with tempfile.NamedTemporaryFile(prefix='.pilab-', dir=path.parent, delete=False) as f:
        tmp = Path(f.name)
        try:
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
            f.close()
            if replace is None:
                os.chmod(tmp, 0o644)
                os.link(tmp, path)
            else:
                info = path.stat()
                if read(path) != replace:
                    raise Problem('conflict')
                os.chmod(tmp, stat.S_IMODE(info.st_mode) & 0o777)
                os.replace(tmp, path)
        finally:
            tmp.unlink(missing_ok=True)


def view(path):
    data = read(path)
    return dict(path=path.relative_to(HOME).as_posix(), body=data.decode('utf-8').replace('\r\n', '\n'),
                rev=digest(data), history=history(path))


def listing(folder):
    files = []
    for path in folder.iterdir():
        name = path.name
        if not valid(name) or name in SKIP or path.is_symlink():
            continue
        is_dir = path.is_dir()
        if not is_dir and not (source(name) and path.is_file()):
            continue
        files.append(dict(name=name, folder=is_dir, size=0 if is_dir else path.stat().st_size))
        if len(files) > 3000:
            raise Problem('many')
    return dict(entries=sorted(files, key=lambda p: (not p['folder'], p['name'].lower())))


def dispatch(msg):
    op, key = msg['op'], msg.get('path')
    if op == 'list':
        return listing(locate(key, True))
    if op == 'project':
        kind = msg.get('template')
        name = msg.get('name', '')
        if (not isinstance(kind, str) or kind not in STARTERS or
                not isinstance(name, str) or not PROJECT_NAME.fullmatch(name)):
            raise Problem('project')
        folder = locate('projects', True) / name
        folder.mkdir(mode=0o755)
        files = project_files(kind, name)
        for file, contents in files.items():
            put(folder / file, contents.encode('utf-8'))
        return view(folder / next(iter(files)))
    if op in ('new', 'mkdir'):
        folder = locate(key, True)
        name = msg.get('name')
        if not valid(name) or name in SKIP:
            raise Problem('name')
        path = folder / name
        if op == 'mkdir':
            path.mkdir()
            return dict(folder=path.relative_to(HOME).as_posix())
        if not source(name):
            raise Problem('type')
        text = msg.get('body', '')
        if not isinstance(text, str) or '\0' in text:
            raise Problem('encoding')
        data = text.encode('utf-8')
        if len(data) > LIMIT:
            raise Problem('size')
        put(path, data)
        return view(path)
    path = locate(key)
    if op == 'read':
        return view(path)
    if op == 'previous':
        name = msg.get('backup')
        if name not in history(path):
            raise Problem('history')
        return dict(body=read(history_dir(path) / name).decode('utf-8').replace('\r\n', '\n'))
    if op == 'save':
        old = read(path)
        if msg.get('rev') != digest(old):
            raise Problem('conflict')
        text = msg.get('body')
        if not isinstance(text, str) or '\0' in text:
            raise Problem('encoding')
        data = text.replace('\r\n', '\n').encode('utf-8')
        if len(data) > LIMIT:
            raise Problem('size')
        if data != old:
            folder = history_dir(path)
            folder.mkdir(parents=True, exist_ok=True, mode=0o700)
            name = f'{time.time_ns()}-{digest(old)[:12]}.bak'
            with (folder / name).open('xb') as f:
                f.write(old)
            put(path, data, old)
        return view(path)
    raise Problem('request')


def command(msg):
    folder = locate(msg['path'], True)
    op = msg.get('target')
    if op not in ('make', 'test', 'check', 'dtbo', 'run'):
        raise Problem('request')
    if not any((folder / file).is_file() and not (folder / file).is_symlink()
               for file in ('GNUmakefile', 'makefile', 'Makefile')):
        raise Problem('makefile')
    return folder, ['make', '-j2'] + ([] if op == 'make' else [op])


class Build:
    def __init__(self, seq, msg):
        folder, args = command(msg)
        self.seq = seq
        self.proc = subprocess.Popen(args, cwd=folder, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                                     stderr=subprocess.STDOUT, start_new_session=True)
        send(id=seq, chunk='$ cd ~/' + msg['path'] + '\n$ ' + ' '.join(args) + '\n')
        self.thread = threading.Thread(target=self.watch, daemon=True)
        self.thread.start()

    def stop(self):
        try:
            os.killpg(self.proc.pid, signal.SIGTERM)
        except ProcessLookupError:
            pass

    def watch(self):
        import codecs
        decoder = codecs.getincrementaldecoder('utf-8')('replace')
        try:
            while data := self.proc.stdout.read1(8192):
                send(id=self.seq, chunk=decoder.decode(data))
            send(id=self.seq, result={'code': self.proc.wait()})
        except (BrokenPipeError, OSError):
            self.stop()


def serve():
    build = None
    try:
        for line in sys.stdin.buffer:
            seq = None
            try:
                msg = json.loads(line)
                seq = msg['id']
                if not isinstance(seq, int):
                    continue
                if build and not build.thread.is_alive():
                    build = None
                if msg['op'] == 'stop':
                    if build:
                        build.stop()
                    send(id=seq, result={})
                elif msg['op'] == 'build':
                    if build:
                        raise Problem('busy')
                    build = Build(seq, msg)
                elif build and msg['op'] in ('save', 'new', 'mkdir', 'project'):
                    raise Problem('busy')
                else:
                    send(id=seq, result=dispatch(msg))
            except Problem as problem:
                send(id=seq, error=str(problem))
            except FileExistsError:
                send(id=seq, error='exists')
            except UnicodeError:
                send(id=seq, error='encoding')
            except (KeyError, TypeError, ValueError):
                send(id=seq, error='request')
            except OSError:
                send(id=seq, error='io')
    finally:
        if build and build.thread.is_alive():
            build.stop()
            build.thread.join(timeout=2)


if __name__ == '__main__':
    serve()
