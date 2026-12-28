"""Build the optional, offline Windows x64 conformer runtime, using pinned wheels.

Pass a directory containing the four unmodified archives and a fresh destination.
This builder does not install packages or run any binary from an archive.
"""
from pathlib import Path, PurePosixPath
import argparse
import hashlib
import stat
import zipfile

PARTS = {
    "python-3.14.11-embed-amd64.zip": "52b9775fe08eb7344068fb2ea161482cd78fdccbbe921603271cd60aaaec5964",
    "rdkit-2026.9.3-cp314-cp314-win_amd64.whl": "6741ffa134d2b7b43bda3ce56d42bb70dfca4583ba535757c7922da43e597713",
    "numpy-2.5.5-cp314-cp314-win_amd64.whl": "20145b11776d2f7570cd61351b156a51d3a341822282095baa819d87272bc710",
    "pillow-13.0.0-cp314-cp314-win_amd64.whl": "f7cbb7a64e7ec664775195e4f81923bc8a93d9451b963f844e59118f63147a7a",
}


EXPECTED_TREE = "cfaebb4d1901287fcf3ff5726efef802db1cbed943054b05118b544ee37de6d1"


def sha(data):
    return hashlib.sha256(data).hexdigest()


def check_tree(entries):
    lines = ''.join(digest + '  ' + name + '\n' for name, digest in sorted(entries))
    if len(entries) != 2052 or sha(lines.encode('utf8')) != EXPECTED_TREE:
        raise ValueError('Runtime files do not match the desktop application')


def make_archive(target, path, entries):
    # Do not include unrelated filesystem entries, owner names, mtimes or
    # parser-generated caches. The desktop app validates this exact subtree.
    root = 'OpenDraw-3D/'
    if path.resolve().is_relative_to(target.resolve()):
        raise ValueError('The ZIP must be outside the runtime directory')
    path.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(path, 'x') as z:
        for name, digest in sorted(entries):
            data = (target / PurePosixPath(name)).read_bytes()
            if sha(data) != digest:
                raise ValueError('Runtime changed during packaging')
            info = zipfile.ZipInfo(root + name, (2020, 1, 1, 0, 0, 0))
            info.create_system = 0
            info.external_attr = 0x20
            z.writestr(info, data, zipfile.ZIP_DEFLATED, compresslevel=9)
    with zipfile.ZipFile(path) as z:
        if z.namelist() != [root + name for name, _ in sorted(entries)]:
            raise ValueError('Unexpected runtime ZIP layout')
        check_tree([(i.filename[len(root):], sha(z.read(i))) for i in z.infolist()])
    print(f'{path.name} sha256 {sha(path.read_bytes())}')


def build(source, target, archive_path=None):
    if target.exists():
        raise FileExistsError(target)
    for archive, expected in PARTS.items():
        if sha((source / archive).read_bytes()) != expected:
            raise ValueError('Unexpected dependency content in ' + archive)
    target.mkdir(parents=True)
    entries = []
    for archive in PARTS:
        with zipfile.ZipFile(source / archive) as z:
            for info in z.infolist():
                if info.is_dir():
                    continue
                name = info.filename
                rel = PurePosixPath(name)
                if (rel.is_absolute() or '..' in rel.parts or '\\' in name or ':' in name
                        or stat.S_ISLNK(info.external_attr >> 16)):
                    raise ValueError(name)
                # Preserve all licenses, data and binaries. Keep wheels intact
                # apart from unpacking into the isolated interpreter's path.
                f = target / rel
                f.parent.mkdir(parents=True, exist_ok=True)
                data = z.read(info)
                with f.open('xb') as out:
                    out.write(data)
                entries.append((name, sha(data)))
    check_tree(entries)
    print(f'{len(entries)} files, tree sha256 {EXPECTED_TREE}')
    if archive_path:
        make_archive(target, archive_path, entries)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('target', type=Path)
    parser.add_argument('--archive', type=Path, help='Write a new, verified ZIP outside the runtime')
    args = parser.parse_args()
    build(args.source, args.target, args.archive)
