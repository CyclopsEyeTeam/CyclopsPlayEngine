"""Launcher tests: run the real script on an isolated port with throwaway state,
menu and CyclopsView directories. Nothing touches the real menu, port 8790 or View.

    python3 -m unittest discover -s launcher
"""
import http.server
import json
import os
import socket
import subprocess
import sys
import tempfile
import threading
import unittest
import urllib.request
from pathlib import Path

SCRIPT = Path(__file__).resolve().with_name('cyclops_play_engine.py')


def free_port():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        return sock.getsockname()[1]


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *_):
        return None


class LauncherTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        base = Path(self.temp.name)
        self.env = {**os.environ, 'XDG_STATE_HOME': str(base / 'state'), 'XDG_DATA_HOME': str(base / 'data'),
                    'CYCLOPSVIEW_HOME': str(base / 'view')}
        self.port = free_port()

    def tearDown(self):
        self.run_launcher('stop')
        self.temp.cleanup()

    def run_launcher(self, *args, port=True):
        argv = [sys.executable, str(SCRIPT), *args, *(['--port', str(self.port)] if port else [])]
        return subprocess.run(argv, env=self.env, capture_output=True, text=True, timeout=30)

    def record(self):
        return json.loads((Path(self.env['XDG_STATE_HOME']) / 'cyclops-play-engine' / f'service-{self.port}.json').read_text())

    def test_start_reuse_status_stop(self):
        self.assertEqual(self.run_launcher('status').returncode, 3)
        started = self.run_launcher('start')
        self.assertEqual(started.returncode, 0, started.stderr)
        pid = self.record()['pid']
        again = self.run_launcher('start')
        self.assertIn('already running', again.stdout)
        self.assertEqual(self.record()['pid'], pid)
        self.assertIn('running', self.run_launcher('status').stdout)
        self.assertEqual(self.run_launcher('stop').returncode, 0)
        self.assertFalse(Path(f'/proc/{pid}').exists() and str(SCRIPT) in Path(f'/proc/{pid}/cmdline').read_text(errors='replace'))
        self.assertEqual(self.run_launcher('status').returncode, 3)

    def test_entry_redirects_on_the_same_origin_and_pages_revalidate(self):
        self.assertEqual(self.run_launcher('start').returncode, 0)
        opener = urllib.request.build_opener(NoRedirect)
        with self.assertRaises(urllib.error.HTTPError) as caught:
            opener.open(f'http://127.0.0.1:{self.port}/', timeout=5)
        self.assertEqual(caught.exception.code, 302)
        self.assertEqual(caught.exception.headers['Location'], '/home.html')
        with urllib.request.urlopen(f'http://127.0.0.1:{self.port}/', timeout=5) as response:
            self.assertEqual(response.geturl(), f'http://127.0.0.1:{self.port}/home.html')
            self.assertIn('<title>Cyclops Play Engine</title>', response.read().decode())
            self.assertEqual(response.headers['Cache-Control'], 'no-cache')
        for page in ('play.html', 'workshop.html', 'map.html', 'goblin-bell.html', 'src/content/creations.json'):
            with urllib.request.urlopen(f'http://127.0.0.1:{self.port}/{page}', timeout=5) as response:
                self.assertEqual(response.status, 200, page)

    def test_start_menu_path_serves_the_working_tree_build(self):
        # The menu entry runs `browser`; follow exactly what it opens down to Goblin Bell,
        # and prove the bytes served there are this working tree's, build identity included.
        engine = SCRIPT.parents[1] / 'cyclops-engine'
        bin_dir = Path(self.temp.name) / 'bin'
        bin_dir.mkdir()
        opened = Path(self.temp.name) / 'opened.txt'
        (bin_dir / 'xdg-open').write_text(f'#!/bin/sh\necho "$@" > {opened}\n')
        (bin_dir / 'xdg-open').chmod(0o755)
        self.env['PATH'] = f"{bin_dir}:{self.env['PATH']}"
        self.assertEqual(self.run_launcher('browser').returncode, 0)
        for _ in range(50):
            if opened.exists():
                break
            threading.Event().wait(0.1)
        url = opened.read_text().strip()
        self.assertEqual(url, f'http://127.0.0.1:{self.port}/')
        with urllib.request.urlopen(url, timeout=5) as response:
            self.assertTrue(response.geturl().endswith('/home.html'))
        with urllib.request.urlopen(f'{url}src/content/creations.json', timeout=5) as response:
            catalogue = json.loads(response.read())
        entry = next(c for c in catalogue['creations'] if c['id'] == 'goblin-bell-slingshot')['entry']
        with urllib.request.urlopen(f'{url}play.html?creation=goblin-bell-slingshot', timeout=5) as response:
            self.assertEqual(response.status, 200)
        served = [entry, *(f'src/content/{f.name}' for f in sorted((engine / 'src' / 'content').glob('goblinBell*.js')))]
        for path in served:
            with urllib.request.urlopen(f'{url}{path}', timeout=5) as response:
                self.assertEqual(response.read(), (engine / path).read_bytes(), path)
                self.assertEqual(response.headers['Cache-Control'], 'no-cache', path)
        build = next(line for line in (engine / 'src/content/goblinBellSling.js').read_text().splitlines() if 'GOBLIN_BELL_BUILD =' in line)
        with urllib.request.urlopen(f'{url}src/content/goblinBellSling.js', timeout=5) as response:
            self.assertIn(build, response.read().decode())

    def test_a_foreign_process_on_the_port_is_never_taken_over_or_signalled(self):
        server = http.server.ThreadingHTTPServer(('127.0.0.1', self.port), QuietHandler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            refused = self.run_launcher('start')
            self.assertEqual(refused.returncode, 1)
            self.assertIn('held by another process', refused.stderr)
            self.assertIn('foreign', self.run_launcher('status').stdout)
            state = Path(self.env['XDG_STATE_HOME']) / 'cyclops-play-engine'
            state.mkdir(parents=True, exist_ok=True)
            (state / f'service-{self.port}.json').write_text(json.dumps({'pid': os.getpid(), 'birth': 'forged', 'port': self.port}))
            self.assertEqual(self.run_launcher('stop').returncode, 0)  # forged record: nothing is signalled
            self.assertTrue(thread.is_alive())
        finally:
            server.shutdown()
            server.server_close()

    def test_view_handoff_follows_the_cyclopsview_contract(self):
        view = Path(self.env['CYCLOPSVIEW_HOME'])
        (view / 'bin').mkdir(parents=True)
        marker = Path(self.temp.name) / 'handoff.txt'
        fake = view / 'bin' / 'electron'
        fake.write_text(f'#!/bin/sh\necho "$@" > {marker}\n')
        fake.chmod(0o755)
        (view / 'cyclopsview.json').write_text(json.dumps({'contract': 'cyclopsview.host', 'schemaVersion': 1,
            'launch': {'command': ['bin/electron', '.']}, 'openApp': {'argumentPrefix': '--open-app=', 'handoff': 'single-instance'},
            'registry': {'path': 'applications.json', 'schemaVersion': 1}}))
        (view / 'applications.json').write_text(json.dumps({'contract': 'cyclopsview.applications', 'schemaVersion': 1,
            'applications': [{'id': 'cyclops-play-engine', 'name': 'Cyclops Play Engine', 'origin': f'http://127.0.0.1:{self.port}', 'titleMatch': 'Cyclops Play Engine'}]}))
        result = self.run_launcher('view')
        self.assertEqual(result.returncode, 0, result.stderr)
        for _ in range(50):
            if marker.exists():
                break
            threading.Event().wait(0.1)
        self.assertEqual(marker.read_text().split(), ['.', '--open-app=cyclops-play-engine'])
        # Registered at a different origin: the launcher refuses the View route.
        (view / 'applications.json').write_text(json.dumps({'contract': 'cyclopsview.applications', 'schemaVersion': 1,
            'applications': [{'id': 'cyclops-play-engine', 'name': 'Cyclops Play Engine', 'origin': 'http://127.0.0.1:1', 'titleMatch': 'x'}]}))
        sys.path.insert(0, str(SCRIPT.parent))
        import cyclops_play_engine
        os.environ['CYCLOPSVIEW_HOME'] = str(view)
        try:
            request, reason = cyclops_play_engine.view_request(self.port)
        finally:
            os.environ.pop('CYCLOPSVIEW_HOME')
        self.assertIsNone(request)
        self.assertIn('does not register', reason)

    def test_desktop_entry_is_written_and_removed_only_by_the_launcher(self):
        entry = Path(self.env['XDG_DATA_HOME']) / 'applications' / 'cyclops-play-engine.desktop'
        self.assertEqual(self.run_launcher('desktop-entry', 'install', port=False).returncode, 0)
        text = entry.read_text()
        self.assertIn('Name=Cyclops Play Engine', text)
        self.assertIn(f'Exec=/usr/bin/python3 {SCRIPT} browser', text)
        self.assertNotIn(' view', text)
        self.assertNotIn('Icon=', text)
        self.assertEqual(self.run_launcher('desktop-entry', 'uninstall', port=False).returncode, 0)
        self.assertFalse(entry.exists())
        entry.write_text('[Desktop Entry]\nName=Someone else\n')
        self.assertEqual(self.run_launcher('desktop-entry', 'install', port=False).returncode, 1)
        self.assertEqual(self.run_launcher('desktop-entry', 'uninstall', port=False).returncode, 0)
        self.assertTrue(entry.exists())


if __name__ == '__main__':
    unittest.main()
