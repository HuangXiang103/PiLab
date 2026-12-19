"""Render editable starter files from a fixed, bundled source manifest."""
import json
from pathlib import Path


def local_starters():
    root = Path(__file__).with_name('starters')
    manifest = json.loads((root / 'manifest.json').read_text('utf-8'))
    return {key: {file: (root / key / file).read_text('utf-8') for file in files}
            for key, files in manifest.items()}


# The SSH helper receives the same sources inline so no daemon or template
# synchronization is required on a previously installed guest.
if 'STARTERS' not in globals():
    STARTERS = local_starters()


def project_files(kind, name):
    def render(src):
        return src.replace('@NAME@', name).replace('@NODE@', name.replace('_', '-'))

    return {(name + '.c' if kind == 'module' and file == 'driver.c' else file): render(body)
            for file, body in STARTERS[kind].items()}
