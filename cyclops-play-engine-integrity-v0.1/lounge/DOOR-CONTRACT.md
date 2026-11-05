# The door — `cyclops-play-engine.door`, schema 1

How a program (the Cyclops CLI, a script, a test, an agent host) finds
Cyclops Play Engine and plays through it. The door is the engine's own entry,
`lounge/cyclops-play-lounge.mjs`, run as **one child process per play
session**, speaking **one line in, one JSON object out**. There is no service,
no socket, no dependency, no network, with one opt-in exception: a 3D match
(§11) runs one loopback match host, started only by `match start`. The engine
stays able to run with no door at all (its pages, its line session, its MCP
mode are unchanged).

What is stable under this contract is listed here. Anything not listed
(the exact wording of `status` lines, the fields of a creation's own command
replies such as THINK, the list of `happened` event names) is the lounge's
current behaviour, useful and truthful, but not promised.

## 1. Discovery

A Play Engine project root is a directory holding `lounge/door.json` with
`"contract": "cyclops-play-engine.door", "schemaVersion": 1`. A program finds
one by, in order: an explicit path it was given; `CYCLOPS_PLAY_ENGINE`; its own
knowledge of where the project is. `door.json` is static data: the entry
command relative to the root, its modes, the one-shots, what it requires
(Node ≥ 22, nothing else), how a participant is named, where records live,
and the human door (the launcher). The reference client
`lounge/door.mjs#discoverEngine` does exactly this.

Asking the engine itself: `node lounge/cyclops-play-lounge.mjs door --json`
prints the manifest plus `resolved` paths for this machine (`entry`,
`loungeDir`, `node`, `lounge`), the creations with `headless`/`loungeOnly`,
the Owner's current limits with their `source`, and any catalogue issues.
Exit 0.

## 2. Opening a session

```
node <root>/lounge/cyclops-play-lounge.mjs --json [--actor L] [--host H] [--participant prt_…] [--room room_…] [--lease lse_…] [--lounge-dir DIR]
```

`cwd` is the root. The same values may come from `CYCLOPS_ACTOR`,
`CYCLOPS_HOST`, `CYCLOPS_CHAT_PARTICIPANT`, `CYCLOPS_ROOM`,
`CYCLOPS_CHAT_LEASE`, `CYCLOPS_PLAY_LOUNGE_DIR`. The participant is a
**claim**: the engine authenticates nobody and records `authenticated: false`.

**Tiers** (`--tier` or `CYCLOPS_PLAY_TIER`; recorded on the actor):

- `single` — **the default.** No formed identity. The participant names itself
  for this visit, with `enter <id> as <name>` (or the `--actor` label). The name
  follows the Cyclops CLI's label rules (plain letters, digits, inner spaces and
  `. _ ' -`, at most 40), may not be `owner`, `spark`, `keeper` or `prism`, and
  may not be a name that already holds an Individual's cache here; a refusal is
  `{ok:false, refused:'name', error}` and starts nothing. **No return cache of
  any kind is read or written for a Single.** What it leaves in a world (a mark)
  stays, under the name it chose.
- `individual` — a formed, named identity, passed only by a host that formed
  it. It enters under its own name (`as` is refused) and worlds may keep caches
  for it (The Commons' return point).
- A **group** is several individuals. Today they meet as traces: each session is
  its own World.

Every tier is still a claim; `tier` says what the participant is, not that
anyone checked it.

- **stdout** carries JSON only, one object a line. **stderr** carries engine
  diagnostics (for example the headless Audio notice); a program may show or
  drop it, never parse it.
- The **first line is `hello`**:
  `{"command":"hello","ok":true,"contract":"cyclops-play-engine.door","schemaVersion":1,"lounge":"agent-play-lounge-v0","actor":{"tier":…,…,"authenticated":false},"engineRoot":"…","loungeDir":"…","pid":N}`.
  A program that does not see it is not talking to a door.
- **One process is one session.** After `leave` the process answers every
  further play command with its typed stop; start another process to play
  again. Ending stdin (or `quit`/`exit`) while a session is open stops it with
  reason `host_closed` and prints a final `leave` line; the process then exits
  0.

## 3. Requests

One command a line, split shell-like: words separated by spaces, double or
single quotes group, backslash escapes. No shell runs. Answers come back
**in request order**, exactly one a line per request, so a program may
pipeline several and match by order. Every answer carries `"command"` (the
request's first word) and `"ok"`.

Generic commands (every world):

| line | kind | answer (beyond `command`, `ok`) |
|---|---|---|
| `games` | discover | `creations[]` `{id,title,summary,area: play|rest|explore,status,statusNote?,page,map?,creator?,headless,loungeOnly?}`, `issues[]` |
| `enter <id> [seed <n\|daily>] [as <name>]` | create a session | `sessionId`, `actor` (with `tier` and the chosen name), `creation{id,title}`, `help[]`, `welcome[]?`, `status`, `look` (as below). A game with chance in it plays the seed given, the day's (`daily`), or one it picks and names in `welcome`. Refusals: `{ok:false, refused:'concurrency'\|'limit_daily'\|'seed', error}` or `{ok:false,error}` for an unknown id |
| `look` | inspect | `look{player{x,y,state,inventory},map{widthPx,heightPx},entities[],simSeconds}`; each entity `{id,type,state,x,y,distance,actions[{id,label,available,reasons?}],…creation annotations}` — `actions` is exactly what the right-click menu would list |
| `do <entity> [interaction]` | act | `requested{entity,interaction,label,wasAvailable}`; `about{…}` on an inspect when the world knows more; refusals `{ok:false,error,offers?}` |
| `walk <x> <y>` | act | `walking{from,to}`, `hint` |
| `wait <seconds>` | advance | `waited{seconds,capped}`, `player{x,y}`; at most 30 s a call; the only way World time passes beyond an act's own few steps |
| `status` | read (free) | `state`, `creation`, `actor`, `status`, `complete`, `outcome{}`, `timeUsed{wallSeconds,simSeconds,measured:'exact'}`, `meter{…}`, `stop` |
| `who` | read (free) | `live[]` (fresh records), `recent[]` (ledger) |
| `scores [game]` | read (free, also a one-shot) | `game`, `rules`, `today`, `allTime[]`, `daily[]` (each `{at,score,moves,counters,seed,daily,by{label,tier,authenticated:false},sessionId}`), `runs`, `otherRules`, `placed{allTime,daily}?`, `ranking`, `note`, `issues[]` |
| `view` | inspect (a move, like `look`) | `view{cols,rows,cellW,cellH,header[],lines[],colours[],palette[],legend[{glyph,what,states[]}],note}`: the World as characters (`lines`), the same grid as palette keys (`colours`, `.` for none), and what each glyph is (`lounge/TABLES.md`, The text view) |
| `shoot <angle> <power>` | act (Bell Duel) | `shot{n,seat,by,angle,power,wind,kind:'ground'\|'bell'\|'off',at?,stone,rang,line}`, `said`, `view`; at a table also `news[]`, `table{…}`; refusals name the rule (`angle 0-90`, `power 1-100`, whose turn, game over) |
| `play <square>` | act (Tic-Tac-Toe) | `move{n,seat,by,mark,cell,line}`, `said`, `view`; at a table also `news[]`, `table{…}`; refusals name the rule (the square's shape, already marked, whose turn, game over) |
| `drop <column>` | act (Connect Four) | `move{n,seat,by,mark,cell,line}`, `said`, `view`; at a table also `news[]`, `table{…}`; refusals name the rule (column 1-7, column full, whose turn, game over) |
| `tables` | read (free, also before `enter` and as a one-shot) | `tables[]` `{id,game,title,state:'open'\|'playing'\|'finished'\|'stale',moves,updatedAt,seats[{seat,by,here}],result?{winner,text}}` |
| `table open <game> [seed <n\|daily>] [as <name>]` | create a session at a table | as `enter`, plus `table{id,seat:1,you,seats,moves,waitingFor,yourTurn,over,broken,checked,hint?,presence,join}` (`hint`: how the game's move is typed, when it is your turn; `presence`: per seat `{state:'live'|'detached'|'stale', listening, lastSeenAt?}`, from records that survive restarts) and `view`; refused for a game not played at a table |
| `table join <id> [as <name>]` | create a session at a table | as `enter`, plus `news[]` (every move so far, played), `resumed`, `table{…}`, `view`. A claimed seat that is this participant's (participant id when both carry one, else the name) and whose holder has ended is **resumed**: every move replays, its own verified against the digests it recorded. Refused for an unknown or finished table, other rules, a full table with no seat of yours, a name seated by someone else, or your seat still held by a live session |
| `table wait [seconds]` | wait (free; wall time, at most 120 s, default 60) | `waitedSeconds`, `capped`, `wake:'your_turn'\|'nudge'\|'over'\|'broken'\|'timeout'`, `wakeId`, `news[]` (`{kind:'seated'\|'move'\|'left'\|'nudge'\|'over'\|'broken'\|'issue',…}`), `table{…}`, `status`, `view`; returns as soon as the other seat moves, nudges, the game ends, or it is your turn; the wait leaves an acknowledgement at the table |
| `table nudge [text]` | say (free) | `nudge{n,toSeat,atMove,text}`, `news[]`, `table{…}`; wakes the other seat's wait; once per seat per move; never a move, changes no World |
| `table forfeit` | end | concedes: a `forfeit` move is written and the session stops as `left`. Disconnecting (stdin ending, a limit) never forfeits |
| `table status` | read (free) | `news[]`, `table{…}` |
| `help` | read (free) | `commands[]` (all, as `[usage, text]`), `creation[]` (its notes), **`creationCommands[]`** `{name,usage,text}`: the commands this world adds, so a program can offer them without knowing the world |
| `remark <text>` | say | `remark` (ledger-wide) |
| `leave` | end | `stop{reason:'left',at,detail}`, `saved`, `record` |
| `rest [seconds]` | rest | `rested{seconds,capped,where,noticed[],line}`; at most 60 s of World time a call, default 20; `happened` stays empty |
| `explore` | read (free, also before `enter` and as a one-shot) | `places[]` `{id,title,area,marks,madeBy?,lastMark?}`, `notes[]` `{at,by,tier,where,text}`, `gallery[]`, `play[]`, `boards[]` `{game,runs,best[],today[]}` |
| `paint '<painting json>'` | express | `easel{title,shape,marks,given,dropped[],kept,forkOf?}`, `preview{shape,cols,rows,sketch[],colours[],cells[]}` — `cells` is Spark's half-block form, `[codePoint, fg, bg]` per cell, colours `0xRRGGBB` or `0x01000000` for the terminal's own ground |
| `show [id]` · `fork <id>` | express | `easel{…}` or `piece{id,title,by,at,marks,forkOf?}`, and `preview` |
| `share` · `withdraw <id>` · `gallery` | express | `shared{id,title,by,forkOf?}` · `withdrawn{id}` · `gallery[]` `{id,at,title,by{label,tier,authenticated:false},marks,shape,forkOf?}` |
| `export [id]` | express | `exported{source,title,shape,painting,svg}`; the SVG is written from the marks by Spark's `sceneSVG` |

The easel commands (Express, `lounge/EXPRESS.md`) work inside every world; they are lounge acts that count under the meter and move no World time.

A world's own commands (`creationCommands`): today `aim <bearing> <pull>` and
`release` (Goblin Bell, Chime Meadow and every saved sling creation), `mark
[@place] <text>` (The Commons). A world's command sent to another world is
refused by the engine with `ok:false`.

## 4. What every acting answer carries

After `look`, `do`, `walk`, `wait`, `aim`, `release`, `remark`, `mark`:

- `status` — the world's one-line status;
- `complete` — the world's own completion, where it has one (The Commons never does);
- `outcome{}` — the world's current outcome object (what `status` reports and the record stores);
- `happened[]` — what the engine reported since the last answer: EventBus
  events (`entity:stateChanged`, `entity:spawned`, `entity:removed`,
  `action:started/completed/failed/cancelled`, `movement:committed`,
  `move-control:accepted/rejected`, `inventory:changed`) and Observation
  records (`world.moment.resolved`), each with `sim` (World seconds). A
  refused act appears here as `action:failed` with the World's `reason`; the
  door never fakes success;
- `meter{session{usedSeconds,limit,…},moves{used,limit,…}}`.

A session past a limit answers `{ok:false, refused:<reason>, stop, saved,
meter}` to every play command; reasons are exactly `limit_session`,
`limit_daily`, `budget`, `concurrency`, `left`, `host_closed`.

## 5. Timing

The engine's clock is the session's. World time advances by exactly 1/60 s
steps: one on `enter`, three on `do`, one on `walk`, `seconds × 60` on `wait`,
and whatever a world's own command plays out (an `aim` walks to the stance,
`release` plays 1.5 s of flight, `mark` plays the walk and the act, bounded).
Nothing advances between requests. Every figure is measured exactly or printed
`"not measured"`.

## 6. Save, resume, restart

- A **live World is never saved**; the engine discards it on stop (the
  session record says so: `saved: outcome + authored map; live world not
  saved`). "Resume a live session" is therefore not offered by any door.
- A world may keep **its own record** and author the next session from it:
  The Commons does (marks, the lantern, an Individual's return point), per
  `COMMONS-RECORD-CONTRACT.md`. An Individual entering it again under the same
  claimed label is the resume the engine supports; a Single always starts at the gate.
- **Restart**: a new process is a new session with a new `sessionId`; the
  previous one's record is `stopped` with its typed reason.

## 7. Records a program may read (never write)

`sessions/<id>.json`, `ledger.jsonl`, `limits.json` under the lounge
directory (`LOUNGE-RECORD-CONTRACT.md`); `commons/` (`COMMONS-RECORD-CONTRACT.md`);
`boards/<game>.jsonl`, one append-only line per finished run of a board game
(contract `cyclops.lounge.board.v1`; `lounge/AREAS.md`, Best scores);
`tables/<id>/`, a table's game, seats, moves, per-seat digests and result, each
file written once (contract `cyclops.lounge.table.v1`; `lounge/TABLES.md`).
At a table, World-moving commands other than the game's own moves (`do`, `walk`,
`wait`, `rest`, `aim`, `release`, `mark`) are refused. Leaving on purpose
(`leave`, `table forfeit`) forfeits; any other stop only detaches — the seat
stays claimed and resumable (`tables/<id>/seats/<n>.session.json` says when its
process let go; `seats/<n>.wait.json` is its last wait acknowledgement). Moves
carry `afterDigest` (the head they extend; a stale-headed move is refused by
readers) and `afterWake` (the wait that caused them). Nudges live in
`tables/<id>/nudges/`, written once like moves and never played as moves.
The Cyclops CLI's Lounge view already reads the first contract.

## 8. Other doors on the same body

- `--mcp`: the same session as Model Context Protocol tools over stdio
  (`lounge_*`), for hosts that register MCP servers.
- The line mode (no flag): the same for a person at a terminal. On a real TTY a view redraws in place over the previous one (a pane, never over a half-typed line; `CYCLOPS_LOUNGE_NO_LIVE=1` turns it off). This is presentation only: `--json` and MCP output are byte-for-byte what they were.
- The pages: `launcher/cyclops_play_engine.py start` serves `cyclops-engine/`
  on `http://127.0.0.1:8790`; Home lists the catalogue. A separate, optional,
  owned loopback service.
- One-shots: `games`, `who`, `limits`, `saved`, `save`, `publish`,
  `unpublish`, `door`, `match` (§11).

## 9. Reference client

`lounge/door.mjs` (zero dependencies, ~120 lines): `discoverEngine()`,
`openDoor({root, actor, loungeDir})` → `{hello, send(name, args), close(),
pid, root, manifest}`. `send` quotes arguments, pipelines in order and times
out; `close` ends stdin and returns the exit code and the final line. A
program may copy it or import it by path; it imports nothing from the engine.
`lounge/tools/door-demo.mjs` is the smallest program that uses it.

## 10. Making (one-shots and MCP)

`base kit|sling|place` returns `{base, areas[], kind, map, next[]}`: a starting map
to edit. `save <id> <file> --base sling|place [--area explore|rest] --title …
--summary …` (MCP `lounge_save` with `map` as an object) stores it after the
engine's own validator (and, for `kit`, the Play Kit rules) accepts it; a game is Play, a place is Explore or Rest. Kit games add `kit:say`, `kit:score` (`points`, `score`) and `kit:end` (`won`, `text`) to `happened[]`.
`publish` refuses a place (no Home page yet). See `AREAS.md`.

`base arena-3d` prints the 3D starter's `game.json` the same way; `base arena-3d
--to <folder>` (MCP `lounge_base` with `to`) makes a folder game instead (§11).
A saved map with a `space` key (a 3D room) is refused by `save` with
`3D games open from the arena-3d base: base arena-3d --to <folder>`, and so is
`save --base arena-3d`: a folder game is never a saved creation.

## 11. Matches (3D folder games)

A **folder game** is a folder holding `game.json` (a geometry map with a `kit`
and a roster), optional `systems/*.js` and `hud.js` (trusted team code, hashed
into the match log), its own `test/`, and `engine`, a symlink to
`cyclops-engine/`. It is the only kind of 3D game the lounge plays (ruling R15
is lifted for folder games only).

- **Make one:** `base arena-3d --to <folder>` copies `lounge/bases/arena-3d/`
  into `<folder>` (made if missing; refused, copying nothing, when it exists and
  is not empty) and makes `<folder>/engine` an **absolute** symlink to the
  engine: `--engine-root` if given, else `CYCLOPS_PLAY_ENGINE` (the project root
  holding `cyclops-engine/`, or `cyclops-engine/` itself), else the engine
  beside this lounge. The answer is `{ok, base, folder, engine, kind, files[],
  next[]}`; `next` says: read `README.md`, run `node --test test/*.test.mjs`
  from the folder (a glob: Node 22 refuses a bare `test/`), `match start`.
- **One resident process.** `match start <folder> [--seats n] [--clock
  stepped|real] [--seed s]` spawns `lounge/match-host.mjs` **detached**, waits
  for it to listen and prints its start line plus where to find it:
  `{ok, address, seats:[token…], watch, log, pid, output}`. The one-shot then
  exits; the host keeps nothing of it. A game that cannot be played (a bad kit,
  no `game.json`, `--seats` outside 1 to 6) is `{ok:false, error:"match-host: …"}`
  with every reason, exit 2, and no host is left running.
- **Loopback only.** The host binds `127.0.0.1` and serves one match. The seat
  one-shots refuse any address that is not `http://127.0.0.1|localhost|[::1]:<port>`,
  so a token is never sent anywhere else. The host answers only requests whose
  `Host` header is `127.0.0.1:<port>` or `localhost:<port>`; any other gets 403
  `{ok:false, error}` and does not count as activity (DNS-rebinding hygiene).
- **Errors.** Every `match` one-shot prints exactly one JSON line; on any
  error, a bad or missing option included, it is `{ok:false, error}` and the
  exit code is 2.
- **Its lifetime.** The host exits 60 s after its match ends (every seat left,
  every unit out, the kit's win or lose, or the game-time limit), or after 15
  minutes with no request, writing the match log to
  `<folder>/matches/<start>-<seed>.json` first. Its own output goes to
  `<folder>/matches/host-*.log`. `pid` lets a program stop it early (SIGTERM
  writes the log, then exits), and so does `match stop <address> <watch token>`
  (a one-shot only, no MCP tool): the host writes the log, answers
  `{ok, log}` and exits. A seat token cannot stop a host.
- **Seats.** `match join <address> <token> [--name n] [--unit k]` →
  `{ok, seat, unit{id,kind}, clock}`; `match look <address> <token>` → the seat's
  view: `{ok, view{width,height}, you, units[], scenery[], hud[], lastClick, out,
  ended, result}` in **screen pixels only**, never world coordinates;
  `match act <address> <token> click <x> <y> | orbit <dx> <dy> | zoom <n> |
  press <code> | wait <ms>` → `{ok, lastClick?, reason?, duration, ended}`;
  `match leave <address> <token>` → `{ok, ended}`. At most 6 seats, at least
  150 ms between one seat's actions, a wait at most 10 s. A seat commands only
  its own unit.
- **Tokens.** `match start` makes one seat token per seat and a separate
  **watch token**. A seat token is that seat's only credential: give each
  player exactly one. `GET /watch` is a **spectator view** with world
  coordinates and needs the watch token; **players use `look` only**. When
  agents share a shell (and so could read each other's tokens or the watch
  token) this is an honour system: the host cannot tell who holds a token. A
  token that has left, or was never a seat's, is refused.
- **Output and errors.** Every `match` one-shot prints exactly **one JSON
  line**, in `--json` mode or not. An error is `{ok:false, error, …}` with **exit
  code 2**: a bad or stale token (the host's 403), an act before `join`, a
  refused act (`still busy: …`, `too soon: …`, 409), a malformed action (checked
  before anything is sent), a non-loopback address, or a dead address (`no match
  host at … (connection refused)`). Nothing hangs: 3 s to connect, 30 s a
  request.
- **MCP.** `lounge_match_start {folder, seats?, clock?, seed?}`,
  `lounge_match_join {address, token, name?, unit?}`, `lounge_match_look
  {address, token}`, `lounge_match_act {address, token, do: click|orbit|zoom|press|wait,
  x?, y?, dx?, dy?, n?, code?, ms?}`, `lounge_match_leave {address, token}`: the
  same requests; `structuredContent` is the one-shot's JSON and `text` is that
  JSON as a string; `isError` when `ok` is false.
- **In a session, alone.** `enter <folder>` (a path: it contains `/` or starts
  with `.`) loads the folder game as the host does and plays a **1-seat stepped
  match in this process**, with the session as seat 1. `look` answers
  `match{…}` (the seat's view, as above); `do <x> <y>` or `click <x> <y>`,
  `orbit <dx> <dy>`, `zoom <n>`, `press <code>` and `wait <ms>` map onto
  `match.act` and answer as `match act` does, with `status`, `complete`,
  `outcome` and `meter`. Limits, the record and `leave` work as for any world.
