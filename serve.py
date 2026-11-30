#!/usr/bin/env python3
"""Serve Return to the Roots (WebAssembly) with a simple Python web server.

  python3 serve.py                 # downloads the latest build if needed, then serves it on port 8080
  python3 serve.py --update        # fetch the newest build first
  python3 serve.py --dir dist      # serve your own build (./build.sh output)
  python3 serve.py --port 80 --host 0.0.0.0

Only the Python standard library is used (Python 3.8+).
"""
import argparse
import http.server
import io
import json
import os
import shutil
import socket
import subprocess
import sys
import urllib.request
import zipfile
from functools import partial

ROOT = os.path.dirname(os.path.abspath(__file__))
DEFAULT_REPO = 'MrP1xel/RTTR_webassembly'
ASSET = 'rttr-web.zip'

TYPES = {
    '.wasm': 'application/wasm',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json',
    '.html': 'text/html; charset=utf-8',
    '.bin': 'application/octet-stream',
    '.txt': 'text/plain; charset=utf-8',
}


def download_latest(repo, dest):
    url = 'https://github.com/%s/releases/latest/download/%s' % (repo, ASSET)
    print('Downloading the latest build: %s' % url)
    try:
        with urllib.request.urlopen(url, timeout=120) as res:
            total = int(res.headers.get('Content-Length') or 0)
            data = io.BytesIO()
            while True:
                chunk = res.read(1 << 20)
                if not chunk:
                    break
                data.write(chunk)
                if total:
                    print('\r  %d / %d MB' % (data.tell() >> 20, total >> 20), end='', flush=True)
            print()
    except Exception as e:  # noqa: BLE001 - report any network problem plainly
        raise RuntimeError('Download failed (%s).' % e) from e
    tmp = dest + '.tmp'
    shutil.rmtree(tmp, ignore_errors=True)
    with zipfile.ZipFile(data) as zf:
        zf.extractall(tmp)
    # Keep the Settlers II pack of a previous installation, if any
    if os.path.isdir(os.path.join(dest, 's2')) and not os.path.isdir(os.path.join(tmp, 's2')):
        shutil.move(os.path.join(dest, 's2'), os.path.join(tmp, 's2'))
    shutil.rmtree(dest, ignore_errors=True)
    os.replace(tmp, dest)
    version = os.path.join(dest, 'VERSION.txt')
    if os.path.isfile(version):
        print(open(version).read().strip())


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, **TYPES}

    def end_headers(self):
        # Always revalidate: the files keep their names between builds
        self.send_header('Cache-Control', 'no-cache')
        self.send_header('X-Content-Type-Options', 'nosniff')
        super().end_headers()

    def list_directory(self, path):  # No directory listings
        self.send_error(404)
        return None

    def log_message(self, fmt, *args):
        if not self.server.quiet:
            super().log_message(fmt, *args)


def local_addresses():
    addrs = set()
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(('192.0.2.1', 9))  # No packet is sent: only selects the outgoing interface
            addrs.add(s.getsockname()[0])
    except OSError:
        pass
    return sorted(addrs)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--dir', help='Folder to serve (default: ./dist if it exists, else ./site with the downloaded build)')
    ap.add_argument('--port', type=int, default=8080)
    ap.add_argument('--host', default='0.0.0.0', help='Address to listen on (127.0.0.1: this computer only)')
    ap.add_argument('--update', action='store_true', help='Download the latest build before serving')
    ap.add_argument('--repo', default=DEFAULT_REPO, help='GitHub repository publishing the builds')
    ap.add_argument('--s2', metavar='PATH', help='Attach YOUR Settlers II files (folder or .zip) for a private server')
    ap.add_argument('--quiet', action='store_true', help='Do not log every request')
    args = ap.parse_args()

    if args.dir:
        site = os.path.abspath(args.dir)
    elif os.path.isfile(os.path.join(ROOT, 'dist', 'index.html')) and not args.update:
        site = os.path.join(ROOT, 'dist')
    else:
        site = os.path.join(ROOT, 'site')
    if args.update or not os.path.isfile(os.path.join(site, 'index.html')):
        if args.dir and not args.update:
            sys.exit('%s does not contain index.html' % site)
        try:
            download_latest(args.repo, site)
        except RuntimeError as e:
            if os.path.isfile(os.path.join(site, 'index.html')):
                print('%s Serving the version already downloaded.' % e)
            else:
                sys.exit('%s\nBuild the game yourself with ./build.sh, then run serve.py again (it serves dist/).' % e)

    if args.s2:
        manifest = json.load(open(os.path.join(site, 'data', 'manifest.json')))
        subprocess.check_call([sys.executable, os.path.join(ROOT, 'tools', 'pack_s2.py'), args.s2, site,
                               '--encoding', manifest.get('encoding', 'binary')])
        print('WARNING: everyone who can open this server can download these Settlers II files. Keep it private.')

    server = http.server.ThreadingHTTPServer((args.host, args.port), partial(Handler, directory=site))
    server.quiet = args.quiet
    print('\nServing %s' % site)
    print('Open  http://localhost:%d/' % args.port)
    if args.host in ('0.0.0.0', '::'):
        for addr in local_addresses():
            print('  or  http://%s:%d/  (from other devices on the network)' % (addr, args.port))
    print('Stop with Ctrl+C\n')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print('\nStopped.')


if __name__ == '__main__':
    main()
