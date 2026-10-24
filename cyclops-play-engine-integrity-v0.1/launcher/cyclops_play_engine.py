#!/usr/bin/env python3
"""Cyclops Play Engine launcher: owns Play Engine's local service and asks
CyclopsView to present it.

Play Engine is ordinary browser content (plain ES modules, no build step). This
launcher only serves `cyclops-engine/` on one stable loopback origin and hands
that origin to CyclopsView through its local application contract. It never
changes Play Engine's runtime, and CyclopsView never starts or stops it.

    start          start the owned service, or reuse it if it is already running
    stop           stop the owned service (an unowned process is never signalled)
    status         report running / stopped / foreign
    view           start, then ask CyclopsView to open `cyclops-play-engine` (paused:
                   Play Engine is not integrated into CyclopsView yet)
    browser        start, then open Play Engine Home in the default browser
    desktop-entry  install | uninstall the "Cyclops Play Engine" menu entry
    serve          (internal) run the service in the foreground

The service's `/` redirects, on the same origin, to `home.html`, Play Engine
Home: the player's list of playable creations, with the Workshop (the Cyclops
Map editor) one link away. Every other path is served unchanged.
"""
import argparse
import http.server
import json
import os
import re
import signal
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

APP_ID = 'cyclops-play-engine'
APP_NAME = 'Cyclops Play Engine'
PORT = 8790
ENTRY = '/home.html'
READY_TITLE = 'Cyclops Play Engine'
HERE = Path(__file__).resolve()
ENGINE_ROOT = HERE.parents[1] / 'cyclops-engine'
STATE = Path(os.environ.get('XDG_STATE_HOME') or Path.home() / '.local/state') / 'cyclops-play-engine'
DESKTOP_DIR = Path(os.environ.get('XDG_DATA_HOME') or Path.home() / '.local/share') / 'applications'
DESKTOP_FILE = DESKTOP_DIR / 'cyclops-play-engine.desktop'
DESKTOP_MARKER = '# Written by Cyclops Play Engine: launcher/cyclops_play_engine.py desktop-entry install'


def origin(port):
    return f'http://127.0.0.1:{port}'


# ---- the service ------------------------------------------------------------------------

class PlayEngineHandler(http.server.SimpleHTTPRequestHandler):
    """Static files from cyclops-engine/, plus one same-origin entry redirect."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ENGINE_ROOT), **kwargs)

    def _entry_redirect(self):
        if self.path.split('?', 1)[0] != '/':
            return False
        self.send_response(302)
        self.send_header('Location', ENTRY)
        self.send_header('Content-Length', '0')
        self.end_headers()
        return True

    def do_GET(self):
        if not self._entry_redirect():
            super().do_GET()

    def do_HEAD(self):
        if not self._entry_redirect():
            super().do_HEAD()

    def end_headers(self):
        # Revalidate on every load (a cheap 304 when unchanged), so a hosted page
        # never runs a stale copy of an edited module from a long-lived profile.
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def log_message(self, *_):
        pass


def _terminate(*_):
    raise KeyboardInterrupt


def serve(port):
    server = http.server.ThreadingHTTPServer(('127.0.0.1', port), PlayEngineHandler)
    signal.signal(signal.SIGTERM, _terminate)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


# ---- ownership -------------------------------------------------------------------------

def record_path(port):
    return STATE / f'service-{port}.json'


def process_birth(pid, port):
    """The process start time, if `pid` is this launcher's service for `port`."""
    try:
        cmdline = Path(f'/proc/{pid}/cmdline').read_bytes().split(b'\0')
        stat = Path(f'/proc/{pid}/stat').read_text()
    except OSError:
        return None
    args = [part.decode(errors='replace') for part in cmdline if part]
    if str(HERE) not in args or 'serve' not in args or str(port) not in args:
        return None
    return stat.rsplit(')', 1)[1].split()[19]


def owned_service(port):
    try:
        record = json.loads(record_path(port).read_text())
    except (OSError, ValueError):
        return None
    pid, birth = record.get('pid'), record.get('birth')
    if isinstance(pid, int) and birth and process_birth(pid, port) == birth:
        return pid
    return None


def probe(port, timeout=1.5):
    """'ready' when the entry answers as Play Engine Home, 'foreign' for another page, None when closed."""
    try:
        with urllib.request.urlopen(f'{origin(port)}/', timeout=timeout) as response:
            final = urllib.request.urlparse(response.geturl())
            html = response.read(65536).decode('utf-8', 'replace')
    except (urllib.error.URLError, OSError, ValueError):
        return None
    title = re.search(r'<title\b[^>]*>([^<]*)</title>', html, re.I)
    if f'{final.scheme}://{final.netloc}' == origin(port) and title and READY_TITLE.lower() in title.group(1).lower():
        return 'ready'
    return 'foreign'


def state(port):
    if owned_service(port):
        return 'running'
    return 'foreign' if probe(port) else 'stopped'


def start(port):
    pid = owned_service(port)
    if pid:
        if probe(port) == 'ready':
            print(f'{APP_NAME} is already running at {origin(port)}/ (pid {pid}).')
            return 0
        print(f'{APP_NAME} (pid {pid}) is running but not answering at {origin(port)}/; stop it first.', file=sys.stderr)
        return 1
    if probe(port):
        print(f'{origin(port)} is held by another process; {APP_NAME} will not take it over.', file=sys.stderr)
        return 1
    if not ENGINE_ROOT.is_dir():
        print(f'{APP_NAME} files are missing at {ENGINE_ROOT}.', file=sys.stderr)
        return 1
    STATE.mkdir(parents=True, exist_ok=True)
    with (STATE / f'service-{port}.log').open('ab') as log:
        child = subprocess.Popen([sys.executable, str(HERE), 'serve', '--port', str(port)], cwd=str(ENGINE_ROOT),
                                 stdin=subprocess.DEVNULL, stdout=log, stderr=log, start_new_session=True)
    birth = None
    for _ in range(50):
        birth = birth or process_birth(child.pid, port)
        if child.poll() is not None:
            break
        if birth and probe(port, timeout=0.5) == 'ready':
            record_path(port).write_text(json.dumps({'pid': child.pid, 'birth': birth, 'port': port, 'root': str(ENGINE_ROOT)}))
            print(f'{APP_NAME} is ready at {origin(port)}/ (pid {child.pid}).')
            return 0
        time.sleep(0.1)
    if child.poll() is None:
        child.terminate()
    print(f'{APP_NAME} did not become ready at {origin(port)}/; see {STATE / f"service-{port}.log"}.', file=sys.stderr)
    return 1


def stop(port):
    pid = owned_service(port)
    if not pid:
        record_path(port).unlink(missing_ok=True)
        print(f'{APP_NAME} is not running from this launcher at {origin(port)}.')
        return 0
    birth = process_birth(pid, port)
    os.kill(pid, signal.SIGTERM)
    for _ in range(50):
        if process_birth(pid, port) != birth:
            break
        time.sleep(0.1)
    record_path(port).unlink(missing_ok=True)
    print(f'{APP_NAME} stopped (pid {pid}).')
    return 0


# ---- CyclopsView handoff (its local application contract, schema 1) ---------------------

def view_request(port):
    """The contract launch argv for opening this application, or a reason it cannot be used."""
    root = Path(os.environ.get('CYCLOPSVIEW_HOME') or Path.home() / 'Documents/CyclopsView')
    try:
        host = json.loads((root / 'cyclopsview.json').read_text())
        if host.get('contract') != 'cyclopsview.host' or host.get('schemaVersion') != 1:
            return None, 'unsupported CyclopsView host manifest'
        registry = json.loads((root / host['registry']['path']).read_text())
        if registry.get('contract') != 'cyclopsview.applications' or registry.get('schemaVersion') != 1:
            return None, 'unsupported CyclopsView application registry'
        entry = next((app for app in registry['applications'] if app.get('id') == APP_ID), None)
        if not entry or entry.get('origin') != origin(port):
            return None, f'CyclopsView does not register {APP_ID} at {origin(port)}'
        command = list(host['launch']['command'])
        executable = (root / command[0]).resolve()
        if not executable.is_file() or not os.access(executable, os.X_OK) or root.resolve() not in executable.parents:
            return None, 'CyclopsView launch command is unavailable'
        return {'argv': [str(executable), *command[1:], f"{host['openApp']['argumentPrefix']}{APP_ID}"], 'cwd': str(root)}, None
    except (OSError, ValueError, KeyError, TypeError) as error:
        return None, f'CyclopsView is unavailable ({error.__class__.__name__})'


def view(port):
    if start(port) != 0:
        return 1
    request, reason = view_request(port)
    if not request:
        print(f'{reason}; opening {origin(port)}/ in the default browser instead.', file=sys.stderr)
        return browser(port, started=True)
    with (STATE / 'view-launch.log').open('ab') as log:
        subprocess.Popen(request['argv'], cwd=request['cwd'], stdin=subprocess.DEVNULL, stdout=log, stderr=log, start_new_session=True)
    return 0


def browser(port, started=False):
    if not started and start(port) != 0:
        return 1
    subprocess.Popen(['xdg-open', f'{origin(port)}/'], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                     stderr=subprocess.DEVNULL, start_new_session=True)
    return 0


# ---- application menu entry --------------------------------------------------------------

def desktop_entry(action):
    if action == 'uninstall':
        if DESKTOP_FILE.exists() and DESKTOP_MARKER in DESKTOP_FILE.read_text():
            DESKTOP_FILE.unlink()
            print(f'Removed {DESKTOP_FILE}.')
        else:
            print(f'No launcher-written entry at {DESKTOP_FILE}.')
        return 0
    if DESKTOP_FILE.exists() and DESKTOP_MARKER not in DESKTOP_FILE.read_text():
        print(f'{DESKTOP_FILE} was not written by this launcher; leaving it alone.', file=sys.stderr)
        return 1
    python = '/usr/bin/python3'
    DESKTOP_DIR.mkdir(parents=True, exist_ok=True)
    DESKTOP_FILE.write_text('\n'.join([
        DESKTOP_MARKER,
        '# No Icon line: Cyclops Play Engine has no approved icon yet.',
        '# StartupNotify=false: the window belongs to the browser, so a startup-notification',
        '# sequence for this launcher could never complete.',
        '[Desktop Entry]',
        'Type=Application',
        'Version=1.5',
        f'Name={APP_NAME}',
        'GenericName=Game Engine',
        'Comment=Play Cyclops Play Engine creations in the browser, starting its local service first',
        f'Exec={python} {HERE} browser',
        f'Path={ENGINE_ROOT}',
        'Terminal=false',
        'StartupNotify=false',
        'Categories=Development;',
        'Keywords=Cyclops;Play;Engine;Map;Games;',
        'Actions=stop;',
        '',
        '[Desktop Action stop]',
        f'Name=Stop {APP_NAME} service',
        f'Exec={python} {HERE} stop',
        '',
    ]))
    print(f'Wrote {DESKTOP_FILE}.')
    return 0


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('action', choices=['start', 'stop', 'status', 'view', 'browser', 'desktop-entry', 'serve'])
    parser.add_argument('entry_action', nargs='?', choices=['install', 'uninstall'])
    parser.add_argument('--port', type=int, default=PORT)
    args = parser.parse_args(argv)
    if args.action == 'serve':
        serve(args.port)
        return 0
    if args.action == 'desktop-entry':
        return desktop_entry(args.entry_action or 'install')
    if args.action == 'status':
        current = state(args.port)
        print(f'{APP_NAME}: {current} ({origin(args.port)}/)')
        return 0 if current == 'running' else 3
    return {'start': start, 'stop': stop, 'view': view, 'browser': browser}[args.action](args.port)


if __name__ == '__main__':
    sys.exit(main())
