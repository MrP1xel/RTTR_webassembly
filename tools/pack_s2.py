#!/usr/bin/env python3
"""Attach the files of YOUR OWN Settlers II Gold Edition installation to a packaged web folder.

The page then installs them automatically on first start instead of asking for the folder.
Only do this for private deployments: everyone who can open the page can download these files,
and they are copyrighted (The Settlers II is sold on GOG.com / the Ubisoft Store).

Usage: pack_s2.py <S2 folder or .zip> <dist folder> [--encoding binary|base64]
Only the DATA and GFX folders are kept; names are upper-cased as the game expects.
"""
import argparse
import gzip
import hashlib
import io
import json
import os
import sys
import tarfile
import zipfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from package_web import write_parts  # noqa: E402


def collect(source):
    """Yield (relative path, bytes) of all files below the folder containing DATA/IO/IO.DAT"""
    if zipfile.is_zipfile(source):
        zf = zipfile.ZipFile(source)
        names = [n for n in zf.namelist() if not n.endswith('/')]
        read = zf.read
    else:
        names = []
        for root, _, files in os.walk(source):
            for f in files:
                names.append(os.path.relpath(os.path.join(root, f), source).replace(os.sep, '/'))

        def read(n):
            with open(os.path.join(source, n), 'rb') as fh:
                return fh.read()
    prefix = None
    for n in names:
        if n.upper().endswith('DATA/IO/IO.DAT'):
            prefix = n[:len(n) - len('DATA/IO/IO.DAT')]
            break
    if prefix is None:
        sys.exit('DATA/IO/IO.DAT not found in ' + source)
    for n in sorted(names):
        if n.startswith(prefix):
            rel = n[len(prefix):]
            if rel.split('/')[0].upper() in ('DATA', 'GFX'):
                yield rel.upper(), read(n)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('source')
    ap.add_argument('dist')
    ap.add_argument('--encoding', choices=['binary', 'base64'], default='binary')
    args = ap.parse_args()

    buf = io.BytesIO()
    count = 0
    with tarfile.open(fileobj=buf, mode='w', format=tarfile.USTAR_FORMAT) as tar:
        for rel, data in collect(args.source):
            info = tarfile.TarInfo(rel)
            info.size = len(data)
            tar.addfile(info, io.BytesIO(data))
            count += 1
    raw = gzip.compress(buf.getvalue(), 9, mtime=0)
    parts = write_parts(raw, os.path.join(args.dist, 's2'), args.encoding, 14 * 1024 * 1024)
    manifest = {'id': hashlib.sha256(raw).hexdigest()[:16], 'encoding': args.encoding, 'parts': parts, 'files': count}
    with open(os.path.join(args.dist, 's2', 'manifest.json'), 'w') as f:
        json.dump(manifest, f, indent=1)
    print('Attached %d Settlers II files (%.1f MB) to %s' % (count, len(raw) / 1e6, args.dist))


if __name__ == '__main__':
    main()
