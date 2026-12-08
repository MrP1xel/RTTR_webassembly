#!/usr/bin/env python3
"""Serve Return to the Roots (WebAssembly) with a simple Python web server.

  python3 serve.py                 # installs the latest published version if needed, serves it on port 8080
                                   # and installs new versions automatically while running
  python3 serve.py --no-update     # keep the installed version
  python3 serve.py --dir dist      # serve your own build (./build.sh output)
  python3 serve.py --port 80 --host 0.0.0.0
  python3 serve.py --add-user NAME # create a player account (asks for the password)
  python3 serve.py --admin NAME    # NAME can open the statistics page: http://localhost:8080/admin
  python3 serve.py --mcp           # an agent (Claude...) can control the game through MCP: http://localhost:8080/mcp

Player accounts: players sign in on the page before starting a game. Their settings, saved games and
replays are stored on this server (in ./accounts by default) and found again from any browser.

Only the Python standard library is used (Python 3.8+).
"""
import argparse
import getpass
import hashlib
import hmac
import http.server
import io
import json
import os
import re
import secrets
import shutil
import socket
import subprocess
import sys
import tarfile
import threading
import time
import urllib.parse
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


RELEASE_FILE = 'RELEASE.txt'  # Tag of the release installed in the served folder


def latest_release_tag(repo):
    """Tag of the latest published release, read from the redirect of /releases/latest (no API, no rate limit)"""
    req = urllib.request.Request('https://github.com/%s/releases/latest' % repo, method='HEAD')
    try:
        with urllib.request.urlopen(req, timeout=30) as res:
            final_url = res.geturl()
    except Exception as e:  # noqa: BLE001 - report any network problem plainly
        raise RuntimeError('Cannot check for updates (%s).' % e) from e
    m = re.search(r'/releases/tag/([^/?#]+)$', final_url)
    if not m:
        raise RuntimeError('No published release found on %s.' % repo)
    return urllib.parse.unquote(m.group(1))


def installed_release(site):
    try:
        with open(os.path.join(site, RELEASE_FILE)) as f:
            return f.read().strip()
    except OSError:
        return ''


def download_latest(repo, dest, tag=None):
    tag = tag or latest_release_tag(repo)
    url = 'https://github.com/%s/releases/download/%s/%s' % (repo, urllib.parse.quote(tag), ASSET)
    print('Downloading %s: %s' % (tag, url))
    try:
        with urllib.request.urlopen(url, timeout=120) as res:
            total = int(res.headers.get('Content-Length') or 0)
            data = io.BytesIO()
            while True:
                chunk = res.read(1 << 20)
                if not chunk:
                    break
                data.write(chunk)
                if total and sys.stdout.isatty():
                    print('\r  %d / %d MB' % (data.tell() >> 20, total >> 20), end='', flush=True)
            if total and sys.stdout.isatty():
                print()
    except Exception as e:  # noqa: BLE001 - report any network problem plainly
        raise RuntimeError('Download failed (%s).' % e) from e
    tmp, old = dest + '.tmp', dest + '.old'
    shutil.rmtree(tmp, ignore_errors=True)
    with zipfile.ZipFile(data) as zf:
        zf.extractall(tmp)
    with open(os.path.join(tmp, RELEASE_FILE), 'w') as f:
        f.write(tag + '\n')
    # Keep the Settlers II pack of a previous installation, if any
    if os.path.isdir(os.path.join(dest, 's2')) and not os.path.isdir(os.path.join(tmp, 's2')):
        shutil.copytree(os.path.join(dest, 's2'), os.path.join(tmp, 's2'))
    # Swap the folders (the server keeps running: only a short moment without files)
    shutil.rmtree(old, ignore_errors=True)
    if os.path.isdir(dest):
        os.replace(dest, old)
    os.replace(tmp, dest)
    shutil.rmtree(old, ignore_errors=True)
    version = os.path.join(dest, 'VERSION.txt')
    if os.path.isfile(version):
        print(open(version).read().strip())


def update_site(repo, site, force=False):
    """Install the latest release in site if it differs from the installed one. Returns True if it changed."""
    tag = latest_release_tag(repo)
    if not force and tag == installed_release(site) and os.path.isfile(os.path.join(site, 'index.html')):
        print('Up to date: %s' % tag)
        return False
    download_latest(repo, site, tag)
    return True


def auto_update(repo, site, hours):
    """Background thread: look for a new release regularly and install it while serving"""
    while True:
        time.sleep(hours * 3600)
        try:
            if update_site(repo, site):
                print('%s  Updated to %s (players get it when they reload the page)'
                      % (time.strftime('%Y-%m-%d %H:%M'), installed_release(site)))
        except Exception as e:  # noqa: BLE001 - keep serving whatever happens
            print('%s  %s' % (time.strftime('%Y-%m-%d %H:%M'), e))


# ---------------------------------------------------------------------------------------------------------------------
# Player accounts
#
# accounts/users.json     name -> salted PBKDF2 password hash
# accounts/sessions.json  SHA-256 of the session token -> user, expiry (the token itself is only in the player's cookie)
# accounts/files/<name>/  the player's game folder (~/.s25rttr in the game): CONFIG.INI, SAVE/, REPLAYS/...
# ---------------------------------------------------------------------------------------------------------------------
USERNAME_RE = re.compile(r'^[A-Za-z0-9_-][A-Za-z0-9_.-]{2,31}$')
MIN_PASSWORD = 6
PBKDF2_ITERATIONS = 600000
SESSION_DAYS = 30
COOKIE = 'rttr_session'
MAX_FILE = 64 << 20
BAD_CHARS = set('<>:"|?*\\\x7f') | {chr(c) for c in range(32)}
WINDOWS_RESERVED = {'CON', 'PRN', 'AUX', 'NUL'} | {'COM%d' % i for i in range(1, 10)} | {'LPT%d' % i for i in range(1, 10)}


class ApiError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status
        self.message = message


def hash_password(password, salt=None, iterations=PBKDF2_ITERATIONS):
    salt = salt or secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt, iterations)
    return {'salt': salt.hex(), 'hash': digest.hex(), 'iterations': iterations}


def check_password(password, record):
    digest = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), bytes.fromhex(record['salt']),
                                 record['iterations'])
    return hmac.compare_digest(digest.hex(), record['hash'])


def safe_relpath(path):
    """Validate a path inside a player's folder: returns its parts, or raises ApiError"""
    parts = path.split('/')
    if not path or len(path.encode('utf-8')) > 400 or len(parts) > 8:
        raise ApiError(400, 'Chemin invalide')
    for p in parts:
        if p in ('', '.', '..') or len(p.encode('utf-8')) > 200 or any(c in BAD_CHARS for c in p) \
                or p.endswith((' ', '.')) or p.split('.')[0].upper() in WINDOWS_RESERVED:
            raise ApiError(400, 'Nom de fichier invalide : %s' % p)
    return parts


# Game time of one game frame at normal speed (the in-game clock uses it: SPEED_GF_LENGTHS in RTTR)
GF_SECONDS = 0.05
PLAYING_TIMEOUT = 150  # A player is "playing" while the page reports in at least this often (it does every 30 s)


def read_game_header(path):
    """Header of a RTTR saved game (.sav) or replay (.rpl): map, save time, players, game frames.
    Format: libs/s25main/SavedFile.cpp, Savegame.cpp and Replay.cpp in RTTR (little-endian)."""
    try:
        with open(path, 'rb') as f:
            b = f.read(8192)
        if b.startswith(b'RTTRSV'):
            kind, p = 'save', 6
        elif b.startswith(b'RTTRRP2'):
            kind, p = 'replay', 7
        else:
            return None
        p += 2 + 8  # Format version, program revision
        saved = int.from_bytes(b[p:p + 8], 'little', signed=True)
        p += 8

        def short_string():
            nonlocal p
            n = b[p]
            s = b[p + 1:p + 1 + n].split(b'\0')[0].decode('utf-8', 'replace')
            p += 1 + n
            if p > len(b):
                raise IndexError
            return s

        def u32():
            nonlocal p
            p += 4
            if p > len(b):
                raise IndexError
            return int.from_bytes(b[p - 4:p], 'little')

        map_name = short_string()
        players = [short_string() for _ in range(min(u32(), 16))]
        if kind == 'save':
            gf = u32()
        else:
            p += 3  # Map type, replay data and game command versions
            if b[p:p + 6] == b'RTTRSV':  # Replay of a loaded saved game: its file header comes first
                p += 8
            gf = u32()
        if not 946684800 <= saved <= 4102444800:  # Not a plausible date: use the file's
            saved = int(os.path.getmtime(path))
        return {'kind': kind, 'map': map_name, 'players': players, 'gameSeconds': int(gf * GF_SECONDS),
                'savedAt': saved}
    except (OSError, IndexError):
        return None


GAME_STATS = ('country', 'buildings', 'inhabitants', 'merchandise', 'military', 'gold', 'productivity', 'vanquished')


def clean_game_state(game):
    """State of a running game sent by the page (read from the engine). It comes from the player's browser:
    keep only the expected fields, with the expected types and bounded sizes."""
    if not isinstance(game, dict):
        return None

    def text(v, limit=80):
        return v[:limit] if isinstance(v, str) else ''

    def number(v):
        return v if isinstance(v, int) and not isinstance(v, bool) and 0 <= v < 1 << 32 else 0

    def counts(v):
        out = []
        for item in v if isinstance(v, list) else []:
            # [name, count] or [name, count, key] (newer engines add a language-independent key)
            if isinstance(item, list) and len(item) in (2, 3) and isinstance(item[0], str) and number(item[1]):
                out.append([text(item[0], 60), item[1]])
        return out[:120]

    players = []
    for p in game.get('players') if isinstance(game.get('players'), list) else []:
        if not isinstance(p, dict):
            continue
        stats = p.get('stats') if isinstance(p.get('stats'), dict) else {}
        color = text(p.get('color'), 7)
        players.append({
            'id': number(p.get('id')), 'name': text(p.get('name')), 'ai': p.get('ai') is True,
            'defeated': p.get('defeated') is True, 'nation': text(p.get('nation'), 20), 'team': number(p.get('team')),
            'color': color if re.fullmatch(r'#[0-9a-f]{6}', color) else '#888888',
            'stats': {k: number(stats.get(k)) for k in GAME_STATS},
            'goods': counts(p.get('goods')), 'people': counts(p.get('people')),
            'buildings': counts(p.get('buildings')), 'sites': counts(p.get('sites'))})
        if len(players) >= 16:
            break
    return {'map': text(game.get('map'), 120), 'gf': number(game.get('gf')), 'replay': game.get('replay') is True,
            'localPlayer': number(game.get('localPlayer')), 'players': players}


HISTORY_GAMES = 10     # Games kept per player for the graphs page (the oldest are deleted)
HISTORY_POINTS = 360   # Points per game sent to the graphs page (longer games are thinned out evenly)


def merged_counts(pairs):
    """[[name, n], ...] -> {name: n}, adding up the entries with the same name"""
    out = {}
    for name, n in pairs:
        out[name] = out.get(name, 0) + n
    return out


class GameHistory:
    """Evolution of each player's running game, for the graphs page.

    One file per game: accounts/history/<player>/<start time>.jsonl. The first line describes the game, then one
    line per state received from the game page (every 30 s of real time; nothing while the game is paused)."""

    def __init__(self, root):
        self.root = os.path.join(root, 'history')
        self.lock = threading.Lock()
        self.current = {}  # player -> {'id', 'map', 'replay', 'localPlayer', 'gf'} of the game being recorded

    def _dir(self, key):
        return os.path.join(self.root, key)

    def _files(self, key):
        try:
            return sorted((f for f in os.listdir(self._dir(key)) if re.fullmatch(r'\d+\.jsonl', f)),
                          key=lambda f: int(f[:-6]))
        except FileNotFoundError:
            return []

    @staticmethod
    def _read(path):
        header, samples = None, []
        with open(path, encoding='utf-8') as f:
            for line in f:
                try:
                    item = json.loads(line)
                except ValueError:
                    continue  # Line cut by a crash
                if header is None:
                    header = item
                else:
                    samples.append(item)
        return header, samples

    def _restore(self, key):
        """After a restart of the server: the game recorded last, to continue it"""
        files = self._files(key)
        if not files:
            return None
        header, samples = self._read(os.path.join(self._dir(key), files[-1]))
        if not header:
            return None
        return {'id': files[-1][:-6], 'map': header.get('map'), 'replay': header.get('replay'),
                'localPlayer': header.get('localPlayer'), 'gf': samples[-1]['gf'] if samples else -1}

    def record(self, key, game, now):
        with self.lock:
            cur = self.current.get(key) or self._restore(key)
            same = cur and cur['map'] == game['map'] and cur['replay'] == game['replay'] \
                and cur['localPlayer'] == game['localPlayer'] and game['gf'] >= cur['gf']
            if same and game['gf'] == cur['gf']:
                return  # Paused: nothing new
            os.makedirs(self._dir(key), exist_ok=True)
            if not same:
                gid = str(int(now * 1000))
                cur = {'id': gid, 'map': game['map'], 'replay': game['replay'], 'localPlayer': game['localPlayer'],
                       'gf': -1}
                header = {'map': game['map'], 'replay': game['replay'], 'localPlayer': game['localPlayer'],
                          'startedAt': int(now),
                          'players': [{k: p[k] for k in ('id', 'name', 'ai', 'nation', 'team', 'color')}
                                      for p in game['players']]}
                with open(os.path.join(self._dir(key), gid + '.jsonl'), 'w', encoding='utf-8') as f:
                    f.write(json.dumps(header, ensure_ascii=False, separators=(',', ':')) + '\n')
                for old in self._files(key)[:-HISTORY_GAMES]:
                    try:
                        os.remove(os.path.join(self._dir(key), old))
                    except OSError:
                        pass
            sample = {'t': int(now), 'gf': game['gf'], 'p': [{
                'id': p['id'], 'defeated': p['defeated'], 's': [p['stats'][k] for k in GAME_STATS],
                'g': merged_counts(p['goods']), 'j': merged_counts(p['people']),
                'b': merged_counts(p['buildings']), 'c': merged_counts(p['sites'])} for p in game['players']]}
            with open(os.path.join(self._dir(key), cur['id'] + '.jsonl'), 'a', encoding='utf-8') as f:
                f.write(json.dumps(sample, ensure_ascii=False, separators=(',', ':')) + '\n')
            cur['gf'] = game['gf']
            self.current[key] = cur

    def games(self, key):
        """The recorded games of a player, the most recent first (without the data)"""
        out = []
        for name in reversed(self._files(key)):
            path = os.path.join(self._dir(key), name)
            try:
                header, samples = self._read(path)
            except OSError:
                continue
            if not header:
                continue
            out.append({'id': name[:-6], 'map': header.get('map'), 'replay': header.get('replay'),
                        'startedAt': header.get('startedAt'), 'updatedAt': samples[-1]['t'] if samples else header.get('startedAt'),
                        'players': header.get('players', []), 'points': len(samples),
                        'gf': samples[-1]['gf'] if samples else 0})
        return out

    def load(self, key, gid):
        path = os.path.join(self._dir(key), gid + '.jsonl')
        if not re.fullmatch(r'\d+', gid) or not os.path.isfile(path):
            raise ApiError(404, 'Partie introuvable.')
        header, samples = self._read(path)
        if len(samples) > HISTORY_POINTS:  # Evenly spread points, always with the last one
            step = (len(samples) - 1) / (HISTORY_POINTS - 1)
            samples = [samples[round(i * step)] for i in range(HISTORY_POINTS)]
        return dict(header or {}, id=gid, stats=list(GAME_STATS), samples=samples)


class Accounts:
    def __init__(self, root, signup=True, quota_mb=200, admins=()):
        self.root = os.path.abspath(root)
        self.signup = signup
        self.quota = quota_mb << 20
        self.admins = {a.lower() for a in admins}
        self.lock = threading.Lock()
        self.header_cache = {}  # (path, size, mtime) -> header of a saved game or replay
        self.activity_saved = 0
        self.failures = {}  # client address -> times of the recent failed logins
        os.makedirs(os.path.join(self.root, 'files'), exist_ok=True)
        try:
            os.chmod(self.root, 0o700)
        except OSError:
            pass
        self.users = self._load('users.json')
        self.sessions = self._load('sessions.json')
        now = time.time()
        self.sessions = {k: v for k, v in self.sessions.items() if v['expires'] > now and v['user'] in self.users}
        # Per player: lastLogin, lastSeen, playingSince, lastPing, playSeconds
        self.activity = self._load('activity.json')
        # Per player: last state of the running game sent by the page, and when (kept in memory only)
        self.live_games = {}
        self.history = GameHistory(self.root)

    # -- storage ------------------------------------------------------------------------------------------------------
    def _load(self, name):
        try:
            with open(os.path.join(self.root, name), encoding='utf-8') as f:
                return json.load(f)
        except FileNotFoundError:
            return {}

    def _save(self, name, data):
        path = os.path.join(self.root, name)
        tmp = path + '.tmp'
        with open(tmp, 'w', encoding='utf-8') as f:
            json.dump(data, f, indent=1)
        os.replace(tmp, path)

    def user_dir(self, key):
        return os.path.join(self.root, 'files', key)

    # -- users --------------------------------------------------------------------------------------------------------
    def create_user(self, name, password):
        if not USERNAME_RE.match(name or ''):
            raise ApiError(400, 'Nom de joueur invalide : 3 à 32 caractères parmi lettres, chiffres, « _ », « - » et « . ».')
        if len(password or '') < MIN_PASSWORD:
            raise ApiError(400, 'Le mot de passe doit faire au moins %d caractères.' % MIN_PASSWORD)
        key = name.lower()
        record = dict(hash_password(password), name=name, created=int(time.time()))
        with self.lock:
            if key in self.users:
                raise ApiError(409, 'Ce nom de joueur est déjà pris.')
            self.users[key] = record
            self._save('users.json', self.users)
        os.makedirs(self.user_dir(key), exist_ok=True)
        return key

    def set_password(self, key, password):
        if len(password or '') < MIN_PASSWORD:
            raise ApiError(400, 'Le mot de passe doit faire au moins %d caractères.' % MIN_PASSWORD)
        with self.lock:
            self.users[key].update(hash_password(password))
            self._save('users.json', self.users)

    def drop_sessions(self, key, keep=None):
        with self.lock:
            self.sessions = {k: v for k, v in self.sessions.items() if v['user'] != key or k == keep}
            self._save('sessions.json', self.sessions)

    def verify(self, name, password, client):
        now = time.time()
        with self.lock:
            recent = [t for t in self.failures.get(client, []) if now - t < 600]
            self.failures[client] = recent
            if len(recent) >= 10:
                raise ApiError(429, 'Trop de tentatives. Réessayez dans quelques minutes.')
        key = (name or '').lower()
        record = self.users.get(key)
        # Hash even for unknown players, so that the answer time does not reveal which names exist
        ok = check_password(password or '', record or {'salt': '00', 'hash': '', 'iterations': PBKDF2_ITERATIONS})
        if not (record and ok):
            with self.lock:
                self.failures.setdefault(client, []).append(now)
            raise ApiError(401, 'Nom de joueur ou mot de passe incorrect.')
        if record.get('iterations') != PBKDF2_ITERATIONS:
            self.set_password(key, password)
        return key

    # -- sessions -----------------------------------------------------------------------------------------------------
    @staticmethod
    def _token_id(token):
        return hashlib.sha256(token.encode('ascii', 'replace')).hexdigest()

    def open_session(self, key):
        token = secrets.token_urlsafe(32)
        with self.lock:
            self.sessions[self._token_id(token)] = {'user': key, 'expires': time.time() + SESSION_DAYS * 86400}
            self._save('sessions.json', self.sessions)
        return token

    def session_user(self, token):
        if not token:
            return None, None
        tid = self._token_id(token)
        s = self.sessions.get(tid)
        if not s or s['expires'] < time.time() or s['user'] not in self.users:
            return None, None
        if s['expires'] - time.time() < (SESSION_DAYS - 1) * 86400:  # Slide the expiry, at most once a day
            with self.lock:
                s['expires'] = time.time() + SESSION_DAYS * 86400
                self._save('sessions.json', self.sessions)
        return s['user'], tid

    def close_session(self, tid):
        with self.lock:
            if self.sessions.pop(tid, None):
                self._save('sessions.json', self.sessions)

    # -- activity -----------------------------------------------------------------------------------------------------
    def save_activity(self, force=False):
        """Written at most every 30 s (it changes with every request), and when the server stops"""
        if force or time.time() - self.activity_saved > 30:
            with self.lock:
                self._save('activity.json', self.activity)
                self.activity_saved = time.time()

    def touch(self, key, login=False):
        a = self.activity.setdefault(key, {})
        a['lastSeen'] = int(time.time())
        if login:
            a['lastLogin'] = a['lastSeen']
        self.save_activity(force=login)

    def ping(self, key, playing, game=None):
        """The game page reports in every 30 s while a game runs (with the state of the game), and when it stops"""
        now = time.time()
        game = clean_game_state(game) if playing else None
        if game:
            self.live_games[key] = {'received': int(now), 'state': game}
            try:
                self.history.record(key, game, now)
            except OSError as e:
                print('Cannot record the game history of %s: %s' % (key, e), file=sys.stderr)
        else:
            self.live_games.pop(key, None)
        a = self.activity.setdefault(key, {})
        last = a.get('lastPing', 0)
        if last and now - last < PLAYING_TIMEOUT:
            a['playSeconds'] = int(a.get('playSeconds', 0) + now - last)
        elif playing:
            a['playingSince'] = int(now)
        a['lastPing'] = int(now) if playing else 0
        self.touch(key)
        self.save_activity(force=not playing)

    def game_header(self, path):
        st = os.stat(path)
        cache_key = (path, st.st_size, st.st_mtime_ns)
        if cache_key not in self.header_cache:
            if len(self.header_cache) > 5000:
                self.header_cache.clear()
            self.header_cache[cache_key] = read_game_header(path)
        return self.header_cache[cache_key]

    def stats(self):
        now = time.time()
        players = []
        for key, user in sorted(self.users.items()):
            a = self.activity.get(key, {})
            playing = bool(a.get('lastPing')) and now - a['lastPing'] < PLAYING_TIMEOUT
            live = self.live_games.get(key)
            if live and now - live['received'] >= PLAYING_TIMEOUT:
                live = None
            saves, replays, usage = [], [], 0
            base = self.user_dir(key)
            for root, dirs, files in os.walk(base):
                dirs.sort()
                for f in files:
                    full = os.path.join(root, f)
                    usage += os.path.getsize(full)
                    rel = os.path.relpath(full, base).replace(os.sep, '/')
                    top = rel.split('/')[0].upper()
                    if top in ('SAVE', 'REPLAYS') and f.lower().endswith(('.sav', '.rpl')):
                        info = self.game_header(full) or {'map': None, 'players': [], 'gameSeconds': None,
                                                          'savedAt': int(os.path.getmtime(full))}
                        entry = dict(info, file=rel.split('/', 1)[1], size=os.path.getsize(full))
                        entry.pop('kind', None)
                        (saves if top == 'SAVE' else replays).append(entry)
            saves.sort(key=lambda s: s['savedAt'], reverse=True)
            replays.sort(key=lambda s: s['savedAt'], reverse=True)
            players.append({
                'name': user['name'], 'admin': key in self.admins, 'created': user.get('created'),
                'lastLogin': a.get('lastLogin'), 'lastSeen': a.get('lastSeen'), 'playing': playing,
                'playingSince': a.get('playingSince') if playing else None,
                'playSeconds': a.get('playSeconds', 0), 'usage': usage, 'saves': saves, 'replays': replays,
                'game': dict(live['state'], received=live['received']) if live and playing else None})
        return {'now': int(now), 'signup': self.signup, 'quota': self.quota, 'players': players}

    # -- files --------------------------------------------------------------------------------------------------------
    def usage(self, key):
        total = 0
        for root, _, files in os.walk(self.user_dir(key)):
            total += sum(os.path.getsize(os.path.join(root, f)) for f in files)
        return total

    def write_file(self, key, path, data):
        parts = safe_relpath(path)
        base = self.user_dir(key)
        target = os.path.join(base, *parts)
        with self.lock:
            old = os.path.getsize(target) if os.path.isfile(target) else 0
            if self.usage(key) - old + len(data) > self.quota:
                raise ApiError(413, 'Espace de stockage du compte plein (%d Mo).' % (self.quota >> 20))
            if os.path.isdir(target):
                raise ApiError(409, 'Un dossier porte déjà ce nom.')
            os.makedirs(os.path.dirname(target), exist_ok=True)
            tmp = target + '.uploading'
            with open(tmp, 'wb') as f:
                f.write(data)
            os.replace(tmp, target)

    def delete_file(self, key, path):
        parts = safe_relpath(path)
        base = self.user_dir(key)
        target = os.path.join(base, *parts)
        with self.lock:
            if os.path.isfile(target):
                os.remove(target)
            # Remove the folders left empty
            d = os.path.dirname(target)
            while d != base and os.path.isdir(d) and not os.listdir(d):
                os.rmdir(d)
                d = os.path.dirname(d)

    def archive(self, key):
        """All the player's files as a .tar.gz (GNU format: UTF-8 names, long names supported)"""
        base = self.user_dir(key)
        buf = io.BytesIO()
        count = 0
        with self.lock, tarfile.open(fileobj=buf, mode='w:gz', format=tarfile.GNU_FORMAT, encoding='utf-8') as tar:
            for root, dirs, files in os.walk(base):
                dirs.sort()
                for f in sorted(files):
                    if f.endswith('.uploading'):
                        continue
                    full = os.path.join(root, f)
                    info = tar.gettarinfo(full, arcname=os.path.relpath(full, base).replace(os.sep, '/'))
                    info.uid = info.gid = 0
                    info.uname = info.gname = ''
                    with open(full, 'rb') as fh:
                        tar.addfile(info, fh)
                    count += 1
        return buf.getvalue(), count


# ---- MCP server: an agent (Claude...) controls the running game -----------------------------------------------------
# The agent talks to /mcp (Model Context Protocol, "Streamable HTTP" transport, JSON answers) with a secret token.
# The game runs in the player's browser: its tab, when "Contrôle par un agent" is on in /config, fetches the agent's
# commands from /mcp-bridge/poll, runs them with the engine of the programming console and sends the answers back to
# /mcp-bridge/result. The commands are the console's: queries, and the normal commands of the player (build, roads,
# attack...), so all clients and the replays stay in sync.
MCP_PROTOCOL = '2025-06-18'
MCP_WAIT = 20         # Seconds an agent's command waits for the game tab
TAB_TIMEOUT = 40      # A game tab that has not asked for commands for this long is gone

MCP_HELP = """Return to the Roots (The Settlers II) running in the player's browser. Coordinates are map nodes
"x y". Building names: headquarters barracks guardhouse watchtower fortress lookouttower catapult woodcutter
forester quarry fishery hunter well farm mill bakery sawmill slaughterhouse brewery armory metalworks ironsmelter
mint charburner pigfarm donkeybreeder storehouse shipyard harborbuilding granitemine coalmine ironmine goldmine
skinner tannery leatherworks vineyard winery temple. Goods and jobs are given by their index (GoodType / Job of the
engine). Every answer is JSON: {"ok":true,...} or {"ok":false,"error":"..."}.

Queries
  info                          player, game frame, map size, headquarters, buildings by type
  at X Y                        what is on a node (object, owner, building quality, building...)
  buildings                     our buildings and sites: [[name, x, y, site]]
  stock                         wares and people in the warehouses (by GoodType / Job index)
  soldiers                      free soldiers, recruiting needs, military buildings [x,y,troops,wanted,max,zone]
  find BUILDING X Y [r=10] [n=30]   where that building can be built around a point, nearest first
  frontier BUILDING             places at the edge of the territory, farthest from the HQ first
  suggest list N BUILDING...    the N best places for each building (or "military"), with a score
  count tree|granite|mountain|water|free X Y [r=6]   count around a point
  forests [min=4]               forests of the territory [[x, y, trees]]
  stones                        explored granite piles [[x, y, size, owner]]
  signs [X Y r]                 geologists' signs [[x, y, resource, amount]]
  mountains X Y [r=20]          our mountain nodes where a flag can go (to send geologists)
  survey X Y [r=8]              unknown / free / enemy land around a point
  water X Y [r=4] [max=2000]    size of the water body there (sea or lake)
  flags                         our flags [[x, y, wares, roads, connected, in fields]]
  noworker                      finished buildings without worker
  enemies                       other players seen: land, military buildings, nearest
  targets                       enemy buildings we can attack, with our available attackers
  map                           the whole map, one character per node (see the console's mini map)
  military                      the 8 military settings with their maximum
  distribution                  distribution of wares [[good, building, value 0-10]]
  tools                         tools ordered at the metalworks
  production X Y                (with an argument) see below
  dialog                        is an information window open?
  cursor                        the node under the player's mouse
Actions (normal commands of the player)
  build X Y BUILDING            place a building site
  flag X Y                      place a flag
  road X1 Y1 X2 Y2              road between two flags (or buildings' flags)
  connect X Y [r=12]            road from a flag/building to the nearest flag joined to a warehouse
  link X1 Y1 X2 Y2 [ratio=150]  direct road if the way through the network is ratio% longer
  shortcut X Y [r=8] [gain=4] [ratio=200]   best shortcut road from a flag
  flagroads [X Y]               add flags on roads wherever possible (faster transport)
  destroy X Y                   demolish our building, site, flag or road at that node
  clearmountain X Y R           remove our roads and flags on the mountain around a point
  production X Y 0|1            stop / restart a building
  geologist X Y                 send a geologist from that flag
  scout X Y                     send a scout from that flag
  attack X Y [n=1]              attack an enemy building with n soldiers
  military set INDEX VALUE      0 recruiting, 1 rank sent, 2 defenders, 3 attackers, 4-7 occupation
  distribution set GOOD BUILDING VALUE
  tools order GOOD N            order N more tools (negative: cancel)
  reserve [n]                   keep n nodes along the border free of economy buildings
  look X Y                      centre the player's view on a point
  dialog close                  close an information window (never a question)
  suggest N BUILDING... | suggest off     draw the best places over the game for the player
"""

MCP_TOOLS = [
    {'name': 'rttr_status', 'description': 'Is a game connected (its tab open with agent control allowed)? Returns '
     'the player, map size, headquarters and buildings of the running game.',
     'inputSchema': {'type': 'object', 'properties': {}}},
    {'name': 'rttr_help', 'description': 'Reference of every command of rttr_command (queries and actions).',
     'inputSchema': {'type': 'object', 'properties': {}}},
    {'name': 'rttr_command', 'description': 'Run one command in the running game and return its JSON answer. '
     'Examples: "info", "find farm 20 30", "build 22 31 farm", "connect 22 31", "stock", "targets", '
     '"attack 40 12 5". Call rttr_help for the full list.',
     'inputSchema': {'type': 'object', 'properties': {'command': {'type': 'string', 'description': 'The command line'}},
                     'required': ['command']}},
    {'name': 'rttr_build', 'description': 'Place a building site at x y and join its flag to the road network.',
     'inputSchema': {'type': 'object', 'properties': {
         'x': {'type': 'integer'}, 'y': {'type': 'integer'},
         'building': {'type': 'string', 'description': 'woodcutter, sawmill, farm, barracks... (see rttr_help)'}},
         'required': ['x', 'y', 'building']}},
    {'name': 'rttr_find_places', 'description': 'Where a building can be built around a point, nearest first.',
     'inputSchema': {'type': 'object', 'properties': {
         'building': {'type': 'string'}, 'x': {'type': 'integer'}, 'y': {'type': 'integer'},
         'radius': {'type': 'integer', 'default': 10}}, 'required': ['building', 'x', 'y']}},
    {'name': 'rttr_overview', 'description': 'Economy at a glance: buildings, stock, soldiers and attackable '
     'enemy buildings, in one answer.', 'inputSchema': {'type': 'object', 'properties': {}}},
]


class AgentBridge:
    """Commands of the agent waiting for the game tab, and their answers"""

    def __init__(self, token):
        self.token = token
        self.cond = threading.Condition()
        self.queue = []
        self.results = {}
        self.next_id = 1
        self.last_poll = 0.0

    def connected(self):
        return time.time() - self.last_poll < TAB_TIMEOUT

    def run(self, command):
        command = ' '.join(str(command).split())
        if not command or len(command) > 500:
            raise ApiError(400, 'Commande vide ou trop longue.')
        with self.cond:
            if not self.connected():
                raise ApiError(503, 'No game tab accepts agent control. The player must open the game, start a game '
                                    'and turn on "Contrôle par un agent (MCP)" in /config.')
            cid = self.next_id
            self.next_id += 1
            self.queue.append({'id': cid, 'cmd': command})
            self.cond.notify_all()
            end = time.time() + MCP_WAIT
            while cid not in self.results:
                left = end - time.time()
                if left <= 0:
                    self.queue = [q for q in self.queue if q['id'] != cid]
                    raise ApiError(504, 'The game tab did not answer (game paused in a background tab?).')
                self.cond.wait(left)
            return self.results.pop(cid)

    def poll(self, wait=25):
        with self.cond:
            self.last_poll = time.time()
            end = self.last_poll + wait
            while not self.queue and time.time() < end:
                self.cond.wait(end - time.time())
            items, self.queue = self.queue, []
            self.last_poll = time.time()
            return items

    def answer(self, cid, result):
        with self.cond:
            self.results[cid] = result
            # answers nobody waits for any more are dropped
            if len(self.results) > 200:
                for k in sorted(self.results)[:100]:
                    del self.results[k]
            self.cond.notify_all()


def mcp_token(path, given=None):
    """The agent's secret: --mcp-token, else mcp-token.txt next to serve.py (created once)"""
    if given:
        return given
    try:
        with open(path) as f:
            token = f.read().strip()
        if token:
            return token
    except OSError:
        pass
    token = secrets.token_urlsafe(24)
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, 'w') as f:
        f.write(token + '\n')
    return token


def mcp_call_tool(bridge, name, args):
    """Runs a tool, returns its text (JSON)"""
    run = bridge.run
    if name == 'rttr_help':
        return MCP_HELP
    if name == 'rttr_status':
        if not bridge.connected():
            return json.dumps({'connected': False, 'hint': 'The player must start a game and turn on agent control '
                                                         'in /config.'})
        return json.dumps({'connected': True, 'game': run('info')})
    if name == 'rttr_command':
        return json.dumps(run(args.get('command', '')))
    if name == 'rttr_build':
        x, y, b = int(args['x']), int(args['y']), str(args['building']).split()[0]
        built = run('build %d %d %s' % (x, y, b))
        out = {'build': built}
        if isinstance(built, dict) and built.get('ok'):
            out['connect'] = run('connect %d %d' % (x, y))
        return json.dumps(out)
    if name == 'rttr_find_places':
        return json.dumps(run('find %s %d %d %d' % (str(args['building']).split()[0], int(args['x']), int(args['y']),
                                                    int(args.get('radius', 10)))))
    if name == 'rttr_overview':
        return json.dumps({k: run(k) for k in ('info', 'buildings', 'stock', 'soldiers', 'targets')})
    raise ApiError(404, 'Unknown tool: %s' % name)


def mcp_handle(bridge, msg):
    """One JSON-RPC message; None for a notification"""
    if not isinstance(msg, dict) or msg.get('jsonrpc') != '2.0' or not isinstance(msg.get('method'), str):
        return {'jsonrpc': '2.0', 'id': None, 'error': {'code': -32600, 'message': 'Invalid request'}}
    mid, method, params = msg.get('id'), msg['method'], msg.get('params') or {}
    if 'id' not in msg:
        return None
    ok = lambda result: {'jsonrpc': '2.0', 'id': mid, 'result': result}
    if method == 'initialize':
        return ok({'protocolVersion': params.get('protocolVersion') or MCP_PROTOCOL,
                   'capabilities': {'tools': {'listChanged': False}},
                   'serverInfo': {'name': 'rttr-web', 'title': 'Return to the Roots', 'version': '1.0'},
                   'instructions': 'Controls a game of Return to the Roots (The Settlers II) running in the player\'s '
                                   'browser. Start with rttr_status and rttr_help.'})
    if method == 'ping':
        return ok({})
    if method == 'tools/list':
        return ok({'tools': MCP_TOOLS})
    if method == 'tools/call':
        name, args = params.get('name'), params.get('arguments') or {}
        try:
            return ok({'content': [{'type': 'text', 'text': mcp_call_tool(bridge, name, args)}], 'isError': False})
        except ApiError as e:
            return ok({'content': [{'type': 'text', 'text': e.message}], 'isError': True})
        except (KeyError, ValueError, TypeError) as e:
            return ok({'content': [{'type': 'text', 'text': 'Bad arguments: %s' % e}], 'isError': True})
    return {'jsonrpc': '2.0', 'id': mid, 'error': {'code': -32601, 'message': 'Method not found: %s' % method}}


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

    # -- API ------------------------------------------------------------------------------------------------------------
    def _api_path(self):
        """The path below /api/, or None for a static file. Works when the site is served below a sub-path."""
        path = urllib.parse.urlsplit(self.path).path
        i = path.find('/api/')
        return path[i + 5:] if i >= 0 else None

    def do_GET(self):
        if self._mcp_route('GET'):
            return
        if self._api_path() is not None:
            return self._api('GET')
        if self._console_redirect():
            return
        page = urllib.parse.urlsplit(self.path).path.rstrip('/')
        if page.endswith('/admin'):
            return self._admin_page('admin.html')
        if page.endswith('/graphs'):
            return self._admin_page('graphs.html')
        return super().do_GET()

    def _console_redirect(self):
        """Programming console and settings: /console -> console.html, /config -> config.html of the site (next to
        the game, they talk to its tab)"""
        page = urllib.parse.urlsplit(self.path).path.rstrip('/')
        if not (page.endswith('/console') or page.endswith('/config')):
            return False
        self.send_response(302)
        self.send_header('Location', page + '.html')
        self.send_header('Content-Length', '0')
        http.server.BaseHTTPRequestHandler.end_headers(self)
        return True

    def _admin_page(self, name):
        """Server statistics pages (web/admin.html and web/graphs.html of this repository; the data needs a
        signed-in administrator)"""
        if self.server.accounts is None:
            return self.send_error(404)
        try:
            with open(os.path.join(ROOT, 'web', name), 'rb') as f:
                body = f.read()
        except OSError:
            return self.send_error(404)
        # Look of the game (web/rttr-theme.js), inlined: only inline scripts are allowed here; its images are data URLs
        # taken from the player's own game files by the game page
        try:
            with open(os.path.join(ROOT, 'web', 'rttr-theme.js'), 'rb') as f:
                theme = f.read()
            body = body.replace(b'<script src="rttr-theme.js"></script>', b'<script>' + theme + b'</script>')
        except OSError:
            pass
        self._send(200, body, ctype='text/html; charset=utf-8',
                   headers={'Content-Security-Policy': "default-src 'self'; style-src 'unsafe-inline'; "
                                                       "img-src 'self' data:; "
                                                       "script-src 'unsafe-inline'; frame-ancestors 'none'"})

    def do_HEAD(self):
        if self._api_path() is not None:
            return self.send_error(405)
        if self._console_redirect():
            return
        return super().do_HEAD()

    def do_POST(self):
        if self._mcp_route('POST'):
            return
        self._api('POST')

    def do_PUT(self):
        self._api('PUT')

    def do_DELETE(self):
        if self._mcp_route('DELETE'):
            return
        self._api('DELETE')

    # -- MCP (agent control) ------------------------------------------------------------------------------------------
    def _mcp_route(self, method):
        """/mcp for the agent, /mcp-bridge/... for the game tab. False when the request is something else."""
        page = urllib.parse.urlsplit(self.path).path.rstrip('/')
        bridge = self.server.mcp
        if page.endswith('/mcp-bridge/poll') or page.endswith('/mcp-bridge/result'):
            if bridge is None:
                self._send(404, {'error': 'MCP désactivé (serve.py --mcp).'})
                return True
            # only the game page itself (a custom header needs a CORS preflight, never accepted here)
            if self.headers.get('X-RTTR') != '1':
                self._send(403, {'error': 'Requête refusée.'})
                return True
            try:
                if page.endswith('/poll') and method == 'GET':
                    self._send(200, {'commands': bridge.poll()})
                elif page.endswith('/result') and method == 'POST':
                    data = self._json(4 << 20)
                    bridge.answer(int(data.get('id', 0)), data.get('result'))
                    self._send(200, {'ok': True})
                else:
                    self._send(405, {'error': 'Méthode refusée.'})
            except ApiError as e:
                self._send(e.status, {'error': e.message})
            return True
        if not page.endswith('/mcp'):
            return False
        if bridge is None:
            self._send(404, {'error': 'MCP disabled: start serve.py with --mcp'})
            return True
        # DNS rebinding: a web page of another site may not talk to the agent endpoint
        origin = self.headers.get('Origin')
        if origin and urllib.parse.urlsplit(origin).hostname not in ('localhost', '127.0.0.1', '::1'):
            self._send(403, {'error': 'Origin refused'})
            return True
        auth = self.headers.get('Authorization', '')
        if not hmac.compare_digest(auth.encode(), ('Bearer ' + bridge.token).encode()):
            self._send(401, {'error': 'Missing or wrong token (Authorization: Bearer <mcp-token.txt>)'},
                       headers={'WWW-Authenticate': 'Bearer'})
            return True
        if method != 'POST':
            # no server-initiated messages: no event stream
            self._send(405, {'error': 'POST only'}, headers={'Allow': 'POST'})
            return True
        try:
            msg = json.loads(self._body(1 << 20) or b'null')
        except (ValueError, ApiError):
            self._send(400, {'jsonrpc': '2.0', 'id': None, 'error': {'code': -32700, 'message': 'Parse error'}})
            return True
        if isinstance(msg, list):
            answers = [a for a in (mcp_handle(bridge, m) for m in msg) if a is not None]
            if answers:
                self._send(200, answers)
            else:
                self._send(202)
            return True
        answer = mcp_handle(bridge, msg)
        if answer is None:
            self._send(202)
        else:
            self._send(200, answer, headers={'MCP-Protocol-Version': MCP_PROTOCOL})
        return True

    def _send(self, status, body=b'', ctype='application/json; charset=utf-8', cookie=None, headers=None):
        if isinstance(body, (dict, list)):
            body = json.dumps(body).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        if cookie is not None:
            self.send_header('Set-Cookie', cookie)
        for k, v in (headers or {}).items():
            self.send_header(k, v)
        # end_headers() of this class would add "no-cache" too: call the base one
        self.send_header('X-Content-Type-Options', 'nosniff')
        http.server.BaseHTTPRequestHandler.end_headers(self)
        if self.command != 'HEAD':
            self.wfile.write(body)

    def _cookie(self, token, max_age):
        secure = self.headers.get('X-Forwarded-Proto', '').lower() == 'https'
        return '%s=%s; Path=/; Max-Age=%d; HttpOnly; SameSite=Strict%s' % (
            COOKIE, token, max_age, '; Secure' if secure else '')

    def _token(self):
        for part in self.headers.get('Cookie', '').split(';'):
            k, _, v = part.strip().partition('=')
            if k == COOKIE:
                return v
        return None

    def _body(self, limit):
        length = int(self.headers.get('Content-Length') or 0)
        if length > limit:
            raise ApiError(413, 'Fichier trop gros.')
        return self.rfile.read(length) if length else b''

    def _json(self, limit=64 << 10):
        try:
            data = json.loads(self._body(limit) or b'{}')
        except ValueError:
            raise ApiError(400, 'Requête invalide') from None
        if not isinstance(data, dict):
            raise ApiError(400, 'Requête invalide')
        return data

    def _api(self, method):
        accounts = self.server.accounts
        route = self._api_path()
        try:
            if accounts is None:
                raise ApiError(404, 'Comptes désactivés sur ce serveur.')
            # Requests that change something must come from the page itself: a custom header cannot be sent by
            # another site without a CORS preflight, which this server never accepts.
            if method != 'GET' and self.headers.get('X-RTTR') != '1':
                raise ApiError(403, 'Requête refusée.')
            key, tid = accounts.session_user(self._token())

            if route == 'status' and method == 'GET':
                user = accounts.users[key]['name'] if key else None
                return self._send(200, {'accounts': True, 'signup': accounts.signup, 'user': user,
                                        'admin': key in accounts.admins, 'quotaMb': accounts.quota >> 20})
            if route in ('login', 'register') and method == 'POST':
                data = self._json()
                name, password = str(data.get('name', '')).strip(), str(data.get('password', ''))
                if route == 'register':
                    if not accounts.signup:
                        raise ApiError(403, 'La création de comptes est désactivée sur ce serveur.')
                    new_key = accounts.create_user(name, password)
                else:
                    new_key = accounts.verify(name, password, self.client_address[0])
                if tid:
                    accounts.close_session(tid)
                token = accounts.open_session(new_key)
                accounts.touch(new_key, login=True)
                return self._send(200, {'user': accounts.users[new_key]['name'], 'admin': new_key in accounts.admins},
                                  cookie=self._cookie(token, SESSION_DAYS * 86400))
            if route == 'logout' and method == 'POST':
                if tid:
                    accounts.close_session(tid)
                return self._send(200, {'user': None}, cookie=self._cookie('', 0))

            if not key:
                raise ApiError(401, 'Session expirée : reconnectez-vous.')
            accounts.touch(key)
            if route == 'ping' and method == 'POST':
                data = self._json(512 << 10)  # With the state of the running game
                accounts.ping(key, bool(data.get('playing', True)), data.get('game'))
                return self._send(200, {'ok': True})
            if route.startswith('admin/') and key not in accounts.admins:
                raise ApiError(403, 'Réservé aux administrateurs du serveur.')
            if route == 'admin/stats' and method == 'GET':
                return self._send(200, accounts.stats())
            if route == 'admin/history' and method == 'GET':
                return self._send(200, {'players': [
                    {'key': k, 'name': u['name'], 'playing': time.time() - accounts.live_games.get(k, {}).get('received', 0)
                     < PLAYING_TIMEOUT, 'games': accounts.history.games(k)}
                    for k, u in sorted(accounts.users.items())]})
            if route.startswith('admin/history/') and method == 'GET':
                parts = urllib.parse.unquote(route[len('admin/history/'):]).split('/')
                if len(parts) != 2 or parts[0] not in accounts.users:
                    raise ApiError(404, 'Partie introuvable.')
                return self._send(200, accounts.history.load(parts[0], parts[1]))
            if route == 'password' and method == 'POST':
                data = self._json()
                accounts.verify(accounts.users[key]['name'], str(data.get('old', '')), self.client_address[0])
                accounts.set_password(key, str(data.get('new', '')))
                accounts.drop_sessions(key, keep=tid)
                return self._send(200, {'ok': True})
            if route == 'files' and method == 'GET':
                data, count = accounts.archive(key)
                return self._send(200, data, ctype='application/gzip', headers={'X-File-Count': str(count)})
            if route.startswith('files/') and method in ('PUT', 'DELETE'):
                path = urllib.parse.unquote(route[6:], errors='strict')
                if method == 'PUT':
                    accounts.write_file(key, path, self._body(MAX_FILE))
                else:
                    accounts.delete_file(key, path)
                return self._send(200, {'ok': True})
            raise ApiError(404, 'Inconnu')
        except ApiError as e:
            self._send(e.status, {'error': e.message})
        except UnicodeDecodeError:
            self._send(400, {'error': 'Chemin invalide'})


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
    ap.add_argument('--update', action='store_true',
                    help='Serve the published version (not ./dist) and download it again even if up to date')
    ap.add_argument('--no-update', action='store_true',
                    help='Do not look for new versions (by default: at start and every --check-every hours)')
    ap.add_argument('--check-every', type=float, default=6, metavar='HOURS',
                    help='While running, look for a new version every HOURS hours (default: 6, 0: never)')
    ap.add_argument('--repo', default=DEFAULT_REPO, help='GitHub repository publishing the builds')
    ap.add_argument('--s2', metavar='PATH', help='Attach YOUR Settlers II files (folder or .zip) for a private server')
    ap.add_argument('--quiet', action='store_true', help='Do not log every request')
    ap.add_argument('--mcp', action='store_true',
                    help='MCP server at /mcp: an agent (Claude...) can control the game, once the player allows it '
                         'in /config')
    ap.add_argument('--mcp-token', metavar='TOKEN', help='Secret of the agent (default: mcp-token.txt, created once)')
    acc = ap.add_argument_group('player accounts')
    acc.add_argument('--accounts', metavar='DIR', default=os.path.join(ROOT, 'accounts'),
                     help='Where accounts, settings and saved games are stored (default: ./accounts)')
    acc.add_argument('--no-accounts', action='store_true',
                     help='No accounts: the data of each player stays in their browser only')
    acc.add_argument('--no-signup', action='store_true',
                     help='Players cannot create accounts themselves (create them with --add-user)')
    acc.add_argument('--quota', type=int, default=200, metavar='MB', help='Storage per player (default: 200 MB)')
    acc.add_argument('--admin', metavar='NAME', action='append', default=[],
                     help='Player who can open the statistics page /admin (repeat for several)')
    acc.add_argument('--add-user', metavar='NAME', help='Create a player account, then exit')
    acc.add_argument('--reset-password', metavar='NAME', help='Change the password of a player, then exit')
    args = ap.parse_args()

    if args.add_user or args.reset_password:
        accounts = Accounts(args.accounts)
        name = args.add_user or args.reset_password
        if args.reset_password and name.lower() not in accounts.users:
            sys.exit('No player named %s' % name)
        password = getpass.getpass('Password for %s: ' % name)
        if password != getpass.getpass('Again: '):
            sys.exit('The passwords differ.')
        try:
            if args.add_user:
                accounts.create_user(name, password)
            else:
                accounts.set_password(name.lower(), password)
                accounts.drop_sessions(name.lower())
        except ApiError as e:
            sys.exit(e.message)
        print('Done.')
        return

    if args.dir:
        site = os.path.abspath(args.dir)
    elif os.path.isfile(os.path.join(ROOT, 'dist', 'index.html')) and not args.update:
        site = os.path.join(ROOT, 'dist')
    else:
        site = os.path.join(ROOT, 'site')
    # The published version follows the releases. Your own build (./dist, or --dir) is never replaced unless --update
    own_build = site != os.path.join(ROOT, 'site') and not args.update
    follow_releases = not own_build and not args.no_update
    if own_build and not os.path.isfile(os.path.join(site, 'index.html')):
        sys.exit('%s does not contain index.html' % site)
    if follow_releases or args.update or not os.path.isfile(os.path.join(site, 'index.html')):
        try:
            update_site(args.repo, site, force=args.update)
        except RuntimeError as e:
            if os.path.isfile(os.path.join(site, 'index.html')):
                print('%s Serving the version already installed.' % e)
            else:
                sys.exit('%s\nBuild the game yourself with ./build.sh, then run serve.py again (it serves dist/).' % e)
    elif site == os.path.join(ROOT, 'dist'):
        print('Serving your own build (dist/): it is not updated automatically. '
              'Use --update to serve the published version instead.')

    if args.s2:
        manifest = json.load(open(os.path.join(site, 'data', 'manifest.json')))
        subprocess.check_call([sys.executable, os.path.join(ROOT, 'tools', 'pack_s2.py'), args.s2, site,
                               '--encoding', manifest.get('encoding', 'binary')])
        print('WARNING: everyone who can open this server can download these Settlers II files. Keep it private.')

    server = http.server.ThreadingHTTPServer((args.host, args.port), partial(Handler, directory=site))
    server.quiet = args.quiet
    server.accounts = None if args.no_accounts else Accounts(args.accounts, not args.no_signup, args.quota, args.admin)
    server.mcp = AgentBridge(mcp_token(os.path.join(ROOT, 'mcp-token.txt'), args.mcp_token)) if args.mcp else None
    print('\nServing %s' % site)
    if server.accounts:
        print('Player accounts: %s (%d player(s)%s)' % (server.accounts.root, len(server.accounts.users),
                                                        '' if server.accounts.signup else ', sign-up disabled'))
        if args.admin:
            print('Statistics: http://localhost:%d/admin  (administrators: %s)' % (args.port, ', '.join(args.admin)))
            print('Graphs:     http://localhost:%d/graphs' % args.port)
    print('Open  http://localhost:%d/' % args.port)
    if server.mcp:
        print('MCP (agent control): http://localhost:%d/mcp  token: %s' % (args.port, server.mcp.token))
        print('  Claude Code: claude mcp add --transport http rttr http://localhost:%d/mcp '
              '--header "Authorization: Bearer %s"' % (args.port, server.mcp.token))
        print('  The player allows it in /config ("Contrôle par un agent").')
    if args.host in ('0.0.0.0', '::'):
        for addr in local_addresses():
            print('  or  http://%s:%d/  (from other devices on the network)' % (addr, args.port))
    if follow_releases and args.check_every > 0:
        threading.Thread(target=auto_update, args=(args.repo, site, args.check_every), daemon=True).start()
        print('New versions are installed automatically (checked every %g h; --no-update to disable).'
              % args.check_every)
    print('Stop with Ctrl+C\n')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print('\nStopped.')
    finally:
        if server.accounts:
            server.accounts.save_activity(force=True)


if __name__ == '__main__':
    main()
