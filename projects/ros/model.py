#!/usr/bin/env python3
"""Inspect a local PiLab robot description, optionally copy it to a fresh project."""
import argparse
import io
import json
import math
from pathlib import Path
import re
import struct
import sys
import tempfile
import xml.etree.ElementTree as ET
from zipfile import ZipFile, BadZipFile

PREFIX = 'pilab_description/'
PACKAGE = 'package://pilab_description/'
META = {'config/home.json', 'urdf/robot.urdf', 'robot_local.urdf', 'README.md',
        'parts.csv', 'package.xml', 'CMakeLists.txt'}
MAX_ZIP = 96 * 1024 * 1024
MAX_TOTAL = 180 * 1024 * 1024


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def xml(data):
    require(b'<!' not in data, 'Unsupported XML declaration')
    return ET.fromstring(data)


def vector(text):
    values = [float(x) for x in text.split()]
    require(len(values) == 3 and all(map(math.isfinite, values)), 'Expected three finite values')
    return values


def inspect(z):
    files = set()
    total = 0
    for item in z.infolist():
        name = item.filename
        if name in (PREFIX, PREFIX + 'config/', PREFIX + 'meshes/', PREFIX + 'urdf/'):
            continue
        require(name.startswith(PREFIX), 'Expected a PiLab description package')
        rel = name[len(PREFIX):]
        require(rel not in files and (rel in META or re.fullmatch(
            r'meshes/[A-Za-z0-9_]{1,130}\.stl', rel)), 'Unexpected or duplicate file')
        require(item.file_size <= (150 if rel.endswith('.stl') else 8) * 1024 * 1024,
                'Member too large')
        total += item.file_size
        require(total <= MAX_TOTAL, 'Decompressed package too large')
        files.add(rel)
    require(META <= files, 'Missing package metadata')
    require(xml(z.read(PREFIX + 'package.xml')).findtext('name') == 'pilab_description',
            'Wrong package name')
    source = z.read(PREFIX + 'urdf/robot.urdf')
    root = xml(source)
    require(source.replace(PACKAGE.encode(), b'') == z.read(PREFIX + 'robot_local.urdf'),
            'Portable description differs from package description')
    links = {l.get('name') for l in root.findall('link')}
    require(root.tag == 'robot' and 'base_link' in links and None not in links and
            len(links) == len(root.findall('link')), 'Invalid or duplicate link')
    edges, joints, active, mimic = {}, set(), set(), set()
    for j in root.findall('joint'):
        name, kind = j.get('name'), j.get('type')
        require(name and name not in joints and kind in ('fixed', 'continuous', 'revolute', 'prismatic'),
                'Invalid joint declaration')
        joints.add(name)
        parent = j.find('parent').attrib['link']
        child = j.find('child').attrib['link']
        require(child in links and parent in links and child not in edges and child != 'base_link',
                'Missing link or multiple parents')
        edges[child] = parent
        for key in ('xyz', 'rpy'):
            vector(j.find('origin').attrib[key])
        if kind == 'fixed':
            continue
        axis = vector(j.find('axis').attrib['xyz'])
        require(math.isclose(math.hypot(*axis), 1., abs_tol=1e-6), 'Invalid joint axis')
        if kind != 'continuous':
            lim = j.find('limit').attrib
            require(float(lim['lower']) <= float(lim['upper']), 'Invalid joint range')
        if j.find('mimic') is None:
            active.add(name)
        else:
            mimic.add(j.find('mimic').attrib['joint'])
    for start in links:
        visited = set()
        node = start
        while node != 'base_link':
            require(node not in visited and node in edges, 'Broken kinematic tree')
            visited.add(node)
            node = edges[node]
    require(mimic <= active, 'Unknown parent of mimic joint')
    home = json.loads(z.read(PREFIX + 'config/home.json'))
    require(set(home) == active and all(math.isfinite(v) for v in home.values()),
            'Home pose and joint list differ')
    meshes = set()
    for mesh in root.iter('mesh'):
        ref = mesh.attrib['filename']
        require(ref.startswith(PACKAGE) and ref[len(PACKAGE):] in files,
                'Missing package mesh')
        meshes.add(ref[len(PACKAGE):])
    require(meshes and meshes | META == files, 'Unexpected mesh list')
    triangles = 0
    for rel in meshes:
        data = z.read(PREFIX + rel)
        count, = struct.unpack_from('<I', data, 80)
        require(count > 0 and len(data) == 84 + 50 * count, 'Invalid binary STL')
        triangles += count
    print(f'PASS {len(links)} links, {len(joints)} joints, {len(active)} independent, '
          f'{len(meshes)} meshes, {triangles} triangles')
    return files


def install(z, files):
    projects = Path.home() / 'projects'
    target = projects / 'pilab_models'
    require(not projects.is_symlink() and not target.is_symlink(), 'Invalid model directory')
    target.mkdir(parents=True, exist_ok=True)
    # Write ordinary files only. Do not extract arbitrary members or run build instructions.
    with tempfile.TemporaryDirectory(dir=target) as temp:
        package = Path(temp) / 'pilab_description'
        package.mkdir()
        for rel in files:
            dest = package / rel
            dest.parent.mkdir(exist_ok=True)
            dest.write_bytes(z.read(PREFIX + rel))
        final = target / ('model_' + Path(temp).name[3:])
        require(not final.exists(), 'Model directory already exists')
        package.rename(final)
    print(f'Saved {final}')
    print('Open robot_local.urdf or use the urdf/ directory in a ROS 2 workspace.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', help='PiLab ZIP file or - for stdin')
    parser.add_argument('--install', action='store_true', help='Save a new independent copy')
    args = parser.parse_args()
    if args.archive == '-':
        data = sys.stdin.buffer.read(MAX_ZIP + 1)
    else:
        with open(args.archive, 'rb') as stream:
            data = stream.read(MAX_ZIP + 1)
    require(0 < len(data) <= MAX_ZIP, 'Expected a nonempty ZIP of at most 96 MiB')
    with ZipFile(io.BytesIO(data)) as z:
        files = inspect(z)
        if args.install:
            install(z, files)


if __name__ == '__main__':
    try:
        main()
    except (ValueError, TypeError, KeyError, AttributeError, struct.error, ET.ParseError,
            BadZipFile, OSError, RuntimeError) as exc:
        raise SystemExit('Cannot load model: ' + str(exc)) from exc
