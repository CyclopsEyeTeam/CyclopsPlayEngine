# Octopus — one living Play Engine, many ways to enter

Date: 2026-10-25. Built by Fable on an isolated HDD copy
(`/media/fluffy/HD/CyclopsScratch/octopus-20261025-fable/`), on top of the
unintegrated Commons copy. **Not installed, promoted, merged or published.**
Stops at the owner acceptance gate.

## 1. The body and the arms

The body is `cyclops-engine/`: World, Interaction, Action, Effects, R3 world
moments, Movement, Presentation, content and maps. It runs on its own in a
browser (the pages) and headless in Node (the lounge). Nothing in it was
changed for this work; nothing in it knows an arm exists.

The arms, each a way in, none of them a dependency of the body:

| Arm | For | Transport | State it keeps | Exists since |
|---|---|---|---|---|
| **Pages** (`home.html`, `play.html`, creation pages) via `launcher/cyclops_play_engine.py` | a person in a browser | HTTP on loopback, an optional owned service | editor checkpoints (localStorage); none for play | before |
| **Line session** `node lounge/cyclops-play-lounge.mjs` | a person at a terminal | stdio text | session record + ledger | before |
| **The door** `--json` | programs: the Cyclops CLI, scripts, tests | stdio JSON lines, one process per session | session record + ledger | **this work names it a contract and gives it discovery, hello, and per-world command discovery** |
| **MCP** `--mcp` | agent hosts that register MCP servers (Fable, Brother, Keeper, …) | stdio JSON-RPC | same | before |
| **Records** (`sessions/`, `ledger.jsonl`, `commons/`) | readers: the CLI's Lounge view, anyone | files, read-only, documented contracts | — | before (lounge), Commons added its own |
| **Saved creations** (`save`/`publish`/`unpublish`) | creators | one-shots over the content tree | `src/content/saved/`, the catalogue | before |

Every arm ends in the same two engine calls: `intentSystem.setIntent` to
act and `InteractionSystem.discover` + World truth to read. No arm calls a
gameplay method. That is what keeps the games games.

## 2. Audit: what already existed, what was genuinely missing

Inspected: R3 and its moments, the headless runner, Goblin Bell and Chime
Meadow, The Commons and its adapter, saved maps and publication, the lounge's
commands, tests and session handling, the Cyclops CLI (`~/Documents/CyclopsCLI`,
supervised V0, Node 22, zero dependencies, no git repository, hash-guarded
integration owned by C2) and the lounge-view branch candidate.

| Desired capability (the brief) | Already there | Missing, now added | Still missing (by design or out of scope) |
|---|---|---|---|
| Discover available games and worlds | `games` one-shot and command; the catalogue | `lounge/door.json` manifest; `door` one-shot; `discoverEngine()` (explicit path / `CYCLOPS_PLAY_ENGINE` / beside the client); `games` lists lounge-only built-ins | — |
| Create or resume a play session | `enter`; one process = one session; records | the `hello` line so a program knows what it opened; restart semantics written down | resume of a live World (the engine discards it; only The Commons' own return point) |
| Inspect the world and available interactions | `look` = `discover` + World truth; `help` | `help.creationCommands` (a world's own commands as data) | — |
| Perform a valid gameplay action | `do`, `walk`, `aim`/`release`, `mark`; the World refuses what it refuses | — | — |
| Advance the world by its timing rules | `wait` (1/60 s steps, ≤ 30 s), acts' own steps | — | — |
| Receive events and updated state | `happened[]`, `status`, `complete`, `meter` on every acting answer | `outcome{}` on every acting answer | push notifications (the protocol is request/answer; nothing happens between requests anyway, because time does not move) |
| Save, exit, resume where supported | `leave`, typed stops, `host_closed` on EOF; saved creations for maps | — | saving live play (not an engine capability) |
| Participant attribution and session boundaries | `--actor/--host/--participant/--room/--lease` and env; `authenticated:false` everywhere; one process per session; concurrency and daily limits | — | authentication (Cyclops CLI's, when it exists; the fields are ready) |
| A standalone adapter and handoff | `--json` mode | `lounge/door.mjs` client, `tools/door-demo.mjs`, `DOOR-CONTRACT.md`, `OCTOPUS-HANDOFF-CLI.md` | the CLI `play` command itself (the CLI is not modified; its owners integrate) |

Not rebuilt: the lounge session, meter, records, MCP server, saved store,
headless runner, every creation adapter.

## 3. The vertical slice (actual results, `evidence/octopus-20261025/`)

One generic program, `lounge/tools/door-demo.mjs`, with no world-specific
code: discover → open → `enter` → `help` → `look` → ask the nearest part for
the first action the World offers (waiting once if only a look is on offer)
→ `wait 3` → `status` → `leave` → process exit.

**The Broken Crossing** (`demo-1-broken-crossing.log`): found the engine
beside the client; hello as `Fluffy` (claimed); entered session
`lounge-20261025002409-…`; nothing beyond `inspect` was available while the
ready motion settled, so `wait 1`; then `repair-timber-1` offered
`move-control:workshop-beam`; `do` → `move-control:accepted`,
`action:completed`; after `wait 3` the status read "Place repair beam ·
complete · available: Seat beam in socket"; outcome `movesAccepted: 2`;
`left`, exit 0.

**The Commons** (`demo-2-commons.log`), the same program unchanged: entered;
`help` named `mark [@place] <text>` as the world's own command; `bench-2`
offered `sit`; `do bench-2 sit` → after `wait 3`: `bench-2 → TAKEN`,
`action:completed`; status "sitting on bench-2"; outcome `sat: true`.

**Chime Meadow** (`demo-3`, `demo-4`), the same program: generically only
`inspect` was on offer (a sling world acts through its own commands), which
the demo did truthfully; then, sending what a person would type, `aim 40 30`
returned THINK (strain 35 %, landing 51 px off chime-1) and `release` let the
World fly the stone: spawn, flight, four `stone-near-*` moments unmet,
landed, removed, sling READY; outcome `stonesUsed: 1`.

**Discovery** (`demo-5-discovery.log`): from `/tmp` with
`CYCLOPS_PLAY_ENGINE` set, the engine was found and listed four creations; with
`--engine /tmp/nowhere` the answer was "no door: argument names /tmp/nowhere,
which has no lounge/door.json".

## 4. Tests and gates

`lounge/tests/door.test.mjs`, 7 checks through the real child process:
discovery (argument, env, beside, refusals, quoting); the `door` one-shot;
the full slice with invalid actions (before `enter`, unknown world, unknown
command, unknown entity, an action the World refuses) answered in order with
pipelined requests; isolation (two participants, two processes, two Worlds,
`who` sees both, the Owner's concurrency limit refuses a third with its typed
reason, closing without `leave` is `host_closed`); timing (0.017 s on enter,
no time for `look`, `wait 2` → 2.017 s exact, the 30 s cap, a bad wait);
restart (new process = new session, the Commons return point and trace
survive, a world without a record starts authored); another world through the
same client (Chime Meadow's `aim`/`release` discovered from `help`, a sling
command refused on The Commons).

Whole lounge suite **25/25** (14 lounge + 4 Commons + 7 door). Browser gates
on this copy: see `evidence/octopus-20261025/browser-gates.log`.

Two existing tests changed by one assertion each: `--json` now opens with the
`hello` line (the door's identification), and the Commons entry test skips it.

## 5. What changed (manifest in `evidence/octopus-20261025/MANIFEST.md`)

Added: `lounge/door.json`, `lounge/door.mjs`, `lounge/tools/door-demo.mjs`,
`lounge/tests/door.test.mjs`, `lounge/DOOR-CONTRACT.md`, `lounge/OCTOPUS.md`,
`lounge/OCTOPUS-HANDOFF-CLI.md`. Changed: `lounge/session.mjs`
(`help.creationCommands`, `outcome` on acting answers), `lounge/cyclops-play-lounge.mjs`
(`hello` line in `--json`, `door` one-shot), two test assertions,
`lounge/README.md`. **Nothing under `cyclops-engine/` changed.** No game's
mechanics changed. The Cyclops CLI was read, not modified.

## 6. Limitations

- The door is request/answer; a program learns what happened when it asks.
  Since World time moves only on request, nothing is missed, but a future
  world with wall-clock life would need a different arm.
- One process per session: a CLI that wants many worlds open keeps many
  children. Cheap (a few hundred ms to open, one Node process each), but a
  pool is the CLI's decision, not the engine's.
- Labels are claims, including through the door. `--participant` carries a
  Chat id the engine does not check.
- The reply shapes of a world's own commands (THINK, `marked`) are the
  world's, not the contract's; a CLI shows them as text until a world's
  authors promise more.
- The `hello` line changes what the first line of `--json` is. Known
  consumers: the two updated tests. The MCP mode is untouched.
- The human door (pages + launcher) and the door share creations and records
  but not sessions: a person's browser play writes no lounge record. That is
  the launcher's and Home's design, unchanged here.
- Tested on this machine only (Linux, Node 22.23.2, Chromium 156 headless).

## 7. Decisions that need the owner

1. **Is `hello` acceptable as the first `--json` line**, or should it be
   opt-in (`--hello`) to keep the old first-line behaviour for any consumer we
   do not know about?
2. **Where the manifest lives and what it is called**: `lounge/door.json`
   under the engine project. An alternative is a `cyclops-play.json` at the
   project root, found by the CLI's project registry.
3. **How the Cyclops CLI should find the engine**: `CYCLOPS_PLAY_ENGINE` in
   the environment, a field in the CLI project manifest, or the registry.
   `discoverEngine()` accepts all three shapes (an explicit path covers the
   last two) but one must be chosen by the CLI's owners.
4. **Participant binding from the CLI**: pass `--participant/--room/--lease`
   from the CLI's own Chat binding (claims the Lounge view can later confirm
   GET-only) or keep the door label-only until identity is authenticated.
5. **Should a Commons `mark` from the CLI also be posted to Chat?** Today it
   reaches the lounge ledger only. Posting to Chat is a different arm and a
   different authority.
6. **Integration order**: the Commons copy is awaiting review; this copy
   builds on it. Integrate both, or the Commons first and the door after.
7. **The CLI side** (`OCTOPUS-HANDOFF-CLI.md`) is for Codex/C2's lane; this
   work does not touch the CLI.
