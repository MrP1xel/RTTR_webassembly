#!/usr/bin/env python3
"""Assemble a ready-to-host web folder from the Emscripten build output.

The game data file (~100 MB) is gzip-compressed and split into parts so that it fits hosting limits
(e.g. 100 MB per file on GitHub, 15 MB per file for claude.ai artifacts). The page (web/index.html)
reads data/manifest.json, downloads the parts, joins and decompresses them in the browser.

Usage: package_web.py --bin BUILD/bin --out dist [--encoding binary|base64] [--chunk-mb 14]
  binary: parts are raw .bin files (best for normal web servers)
  base64: parts are .txt files (for hosts that only serve text, like claude.ai artifacts)
"""
import argparse
import gzip
import json
import os
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))


def write_parts(raw, out_dir, encoding, chunk_bytes):
    import base64
    os.makedirs(out_dir, exist_ok=True)
    for name in os.listdir(out_dir):
        if name.startswith('part'):
            os.remove(os.path.join(out_dir, name))
    if encoding == 'base64':
        # chunk_bytes limits the size of the written files: base64 makes the data 4/3 larger.
        # Each part must also be a standalone base64 string (multiple of 3 bytes).
        chunk_bytes = chunk_bytes * 3 // 4
        chunk_bytes -= chunk_bytes % 3
    parts = []
    for i in range(0, len(raw), chunk_bytes):
        chunk = raw[i:i + chunk_bytes]
        if encoding == 'base64':
            name = 'part%d.txt' % len(parts)
            with open(os.path.join(out_dir, name), 'w') as f:
                f.write(base64.b64encode(chunk).decode())
        else:
            name = 'part%d.bin' % len(parts)
            with open(os.path.join(out_dir, name), 'wb') as f:
                f.write(chunk)
        parts.append(name)
    return parts


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--bin', required=True, help='Build output folder containing s25client.js/.wasm/.data')
    ap.add_argument('--out', required=True, help='Destination folder')
    ap.add_argument('--encoding', choices=['binary', 'base64'], default='binary')
    ap.add_argument('--chunk-mb', type=float, default=14, help='Maximum size of each data file (default: 14)')
    args = ap.parse_args()

    for f in ('s25client.js', 's25client.wasm', 's25client.data'):
        if not os.path.isfile(os.path.join(args.bin, f)):
            sys.exit('Missing %s in %s' % (f, args.bin))
    os.makedirs(args.out, exist_ok=True)
    # stats.html: dashboard of the running game (second screen); console.html + rttr-script.js: programming console;
    # config.html + rttr-hud.js: settings changed during the game and data shown over the game
    # rttr-theme.js: look of the original game for the pages, from the player's own game files
    for page in ('index.html', 'stats.html', 'console.html', 'rttr-script.js', 'config.html', 'rttr-hud.js',
                 'rttr-theme.js'):
        shutil.copy(os.path.join(HERE, '..', 'web', page), os.path.join(args.out, page))
    # Shown by the launcher ("Nouveautés" button)
    shutil.copy(os.path.join(HERE, '..', 'CHANGELOG.md'), os.path.join(args.out, 'CHANGELOG.md'))
    for f in ('s25client.js', 's25client.wasm'):
        shutil.copy(os.path.join(args.bin, f), os.path.join(args.out, f))

    data = open(os.path.join(args.bin, 's25client.data'), 'rb').read()
    raw = gzip.compress(data, 9, mtime=0)
    parts = write_parts(raw, os.path.join(args.out, 'data'), args.encoding, int(args.chunk_mb * 1024 * 1024))
    download = sum(os.path.getsize(os.path.join(args.out, 'data', p)) for p in parts)
    download += os.path.getsize(os.path.join(args.out, 's25client.wasm'))
    manifest = {'encoding': args.encoding, 'parts': parts, 'size': len(data), 'downloadSize': download}
    with open(os.path.join(args.out, 'data', 'manifest.json'), 'w') as f:
        json.dump(manifest, f, indent=1)
    print('Packaged %s: %d data parts (%s), %.1f MB to download' % (args.out, len(parts), args.encoding, download / 1e6))


if __name__ == '__main__':
    main()
