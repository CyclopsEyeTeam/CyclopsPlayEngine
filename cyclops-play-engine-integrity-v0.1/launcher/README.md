# Cyclops Play Engine launcher

`cyclops_play_engine.py` owns Cyclops Play Engine's local service and opens
Play Engine Home. Play Engine itself is unchanged: it remains ordinary browser
content (plain ES modules, no build step) in `../cyclops-engine/`.

## Service

- **Origin:** `http://127.0.0.1:8790`. It binds only to the IPv4 loopback
  address.
- **Files:** it serves `cyclops-engine/` as static files. The launcher lives
  outside that directory, so it is never served.
- **Entry:** `/` redirects, on the same origin, to `/home.html`, Play Engine
  Home. It lists the playable creations in `src/content/creations.json`;
  each opens through `/play.html?creation=<id>`, and "← Play Engine" returns
  Home. The Workshop (`/workshop.html`) is the unchanged Cyclops Map editor
  under the same bar. Every other path is served unchanged, for example
  `/map.html` itself, `/index.html` (the v0.1 runtime demo), the content
  tools, the creation pages and the validation pages.
- **Caching:** every response carries `Cache-Control: no-cache`. A
  long-lived profile (CyclopsView's persistent partition, or a browser)
  revalidates each module, which costs a 304 when it is unchanged, so it never
  runs a stale copy of an edited file.
- **Readiness:** the service is ready when `/` answers on the same origin
  with a page titled `Cyclops Play Engine` (Home).

## Commands

```sh
python3 launcher/cyclops_play_engine.py start     # start, or reuse the owned service
python3 launcher/cyclops_play_engine.py status    # running / stopped / foreign (exit 0 only when running)
python3 launcher/cyclops_play_engine.py stop      # stop the owned service
python3 launcher/cyclops_play_engine.py browser   # start, then open Home in the default browser
python3 launcher/cyclops_play_engine.py view      # paused: start, then open it in CyclopsView
python3 launcher/cyclops_play_engine.py desktop-entry install|uninstall
```

### Ownership

The ownership record is
`${XDG_STATE_HOME:-~/.local/state}/cyclops-play-engine/service-<port>.json`.
It holds the PID and the process start time, and it is trusted only while
`/proc/<pid>` is still this launcher's `serve` process for that port.

- `start` reuses an owned, answering service and never spawns a duplicate.
- It refuses a port held by any other process.
- `stop` never signals a process it does not own; a forged or stale record is
  simply discarded.
- Service output goes to `service-<port>.log` in the same directory.

## CyclopsView (paused)

Play Engine is **not integrated into CyclopsView yet**; the owner paused that
work so the Player Home could come first. The menu entry no longer goes
through View. What exists is kept, unchanged and uncommitted, for the owner's
review:
- In CyclopsView's working tree, two uncommitted lines: the
  `cyclops-play-engine` entry in `applications.json` and its row in
  `tests/apps.test.js`. Its `titleMatch` is still `Cyclops Map`, which no
  longer matches the page `/` lands on (`Cyclops Play Engine`). When the
  integration resumes, that line becomes `"titleMatch": "Cyclops Play
  Engine"`, and View then needs to know nothing below Home.
- The launcher's `view` command, which is described below and no longer
  wired to the menu.

**Known GAP (platform, not Play Engine): "Load JSON" inside View.** In the
dogfood session, the editor seemed to freeze after "Load JSON". This was
reproduced in isolation (real GNOME Shell 46 on X11, the real
`xdg-desktop-portal-gnome`, the real View):
- The click opens the system portal's modal "Open File" chooser, attached to
  View's window. Until that chooser is answered, View's window takes no
  input.
- The portal raises it with a zero timestamp, which Mutter logs as "Buggy
  client". The chooser can therefore open unraised, behind View's maximised
  window, so the page looks frozen.
- Cancelling the chooser restores input at once. Play Engine's own map load
  takes at most 5 ms.

Fixing this belongs to View, Electron or the desktop, not to this task. The
player path (Home → a creation) never opens a file chooser.

`view` follows View's local application contract, schema 1:
1. It finds the View root through `$CYCLOPSVIEW_HOME` (otherwise
   `~/Documents/CyclopsView`).
2. It reads `cyclopsview.json` and the registry it names, and confirms that
   `cyclops-play-engine` is registered at this exact origin.
3. It runs the contract's launch command with `--open-app=cyclops-play-engine`
   only, never with a URL or `--user-data-dir`.

If View is missing, the contract is unsupported, or the registration
disagrees, `view` says so and opens the default browser instead. View never
starts or stops this service.

Inside View the pages run as ordinary sandboxed WEB content: no Node, no
preload, permissions and downloads denied. Play Engine gains no privilege it
lacks in a browser; in View, Cyclops Map's "Download JSON" save is blocked by
that policy, while saving to localStorage and loading a chosen file still work.

## Menu entry

`desktop-entry install` writes
`${XDG_DATA_HOME:-~/.local/share}/applications/cyclops-play-engine.desktop`:
- **Cyclops Play Engine:** runs `browser`, which opens Home.
- **Stop Cyclops Play Engine service:** runs `stop`.

The entry has no `Icon` line, because Play Engine has no approved icon yet. It
sets `StartupNotify=false`, because the window belongs to the browser.
`uninstall` removes only an entry this launcher wrote.

## Which build is being played

The Goblin Bell page shows its development build identity in the side panel,
for example `build relational-resistance-1 · current`. It re-fetches its own
solver from this service (no-store). If the tab is running an older build
than the one served, it says **STALE — reload this page**.

The test `test_start_menu_path_serves_the_working_tree_build` follows exactly
what the menu entry opens: `browser` → `/` → `home.html` → the catalogue →
`play.html?creation=goblin-bell-slingshot` → `goblin-bell.html`. It checks
that every served Goblin Bell file is byte-identical to the working tree,
build identity included.

## Tests

```sh
python3 -m unittest discover -s launcher
```

The tests run the real script on a free port with throwaway state, menu and
View directories. They never touch port 8790, the real menu or View.

## Earlier validation through CyclopsView — 2026-10-02 (superseded)

This record predates Play Engine Home. It applies to the paused integration,
when `/` still opened Cyclops Map; it is kept as history, not as the current
route.

The combined CyclopsView working tree was fingerprinted with a throwaway index
before and after every run: tree `106bd54ec8fb01c8fdfd5c4e4f3f7f4c730586cc`.
It was unchanged across all runs. It is exactly CyclopsView commit `5365683`
(tree `3d8bf852…`; Home Host V1 plus direct application launch, tag
`cyclopsview-direct-app-intent-v1` on `c705f5e`) plus the two-line
`cyclops-play-engine` registry entry and its test row.

Every run used an isolated Xvfb display, a private session bus, throwaway View
profiles, isolated launcher state and a stub `xdg-open`. The real profile,
menu, session and desktop were never touched.

**Results:**
- View `npm run check`: 67/67.
- Launcher tests: 5/5.
- Instrumented tour (Playwright driving Electron; Home is driven through
  View's own rail commands): **28/28**.
  - **Stopped:** Home lists Cyclops Play Engine as its own place, "not
    running", and choosing it opens nothing.
  - **Started:** after the launcher starts it, Home shows "running" on its
    next check (about 18 s). Entering opens Cyclops Map at `/map.html`.
  - **Security:** the page has no `require`, `process`, `module` or
    `window.cyclopsView`.
  - **Inside View:** PLAY/STOP is exact. "Download JSON" is blocked by View's
    policy and writes no file. A same-origin creation page stays in the
    place.
  - **Leave and re-enter:** returns the same live page.
  - **Other applications:** ZiloPlayer and Cyclops Studio still open;
    Creative and CyclopsMap stay honestly "not running".
  - **Loss and recovery:** losing the service leaves the loaded page running
    and lights the rail lamp ("Page could not load: ERR_CONNECTION_REFUSED").
    Home then shows "not running, open in View". A launcher restart followed
    by Refresh recovers.
  - **Direct launch:** `--open-app` shows Play Engine directly, with only its
    place visible and the rail overlay hidden. Launching View itself returns
    to Home at REST.
  - **Restart and reuse:** a restart rests first and then re-enters the saved
    place. An already-running service is reused, with one process.
  - **Stopped direct launch:** `--open-app` with the service stopped lands on
    Home with "Cyclops Play Engine: Local service is stopped or unreachable."
  - **Browser:** nothing was sent to the system browser.
- Plain-launch run (real XTest keys, real `--open-app` handoffs, judged on
  native window pixels): **12/12**.
  - **Home path:** REST, then Home → Cyclops Play Engine paints the Map. Real
    Ctrl+Shift+R refreshes it and Ctrl+Shift+E returns Home.
  - **Direct:** a second-instance `--open-app` paints Play Engine with no
    View chrome, and launching View itself returns Home.
  - **Fresh direct launch:** paints Play Engine immediately.
  - **Restart:** a plain restart rests first, then Home → Play Engine paints.
  - **Stopped:** `--open-app` with the service stopped falls back to Home.

Through this service, Play Engine's own validation is unchanged: R3 Gates A–D,
Goblin Bell 15/15, Movement golden byte-identical, and the complete suite at
baseline (69 suites, 3011 checks; only the PRE-EXISTING Perceptable pixel flake
and Zilo aggregate timeout failed).
