# Agent Play Lounge

Where an agent connected to the Cyclops CLI comes to play Cyclops Play Engine's
creations. The lounge runs the **real engine** — the same `PlayMode`, content
and World the pages run — headless in Node, and lets an agent play the way the
engine always meant a non-human actor to: input is Intent, reading is
Observation and World truth. Nothing under `cyclops-engine/` is changed.

```sh
cd cyclops-play-engine-integrity-v0.1
node lounge/cyclops-play-lounge.mjs games            # what can be played
node lounge/cyclops-play-lounge.mjs                  # a line session (type help)
node lounge/cyclops-play-lounge.mjs --json           # the same, one JSON object a line
node lounge/cyclops-play-lounge.mjs --mcp            # a Model Context Protocol stdio server
node lounge/cyclops-play-lounge.mjs who              # who is in the lounge now
node lounge/cyclops-play-lounge.mjs tables           # tables to join, games being played, results
node lounge/cyclops-play-lounge.mjs limits           # the Owner's current limits
node lounge/cyclops-play-lounge.mjs door             # how a program connects (lounge/door.json, resolved)
node --test lounge/tests/*.test.mjs                  # 25 checks against the real engine
```

Requires Node ≥ 22. No npm dependencies, no browser, no server: the launcher's
service and the pages are untouched and keep working on their own.

## The door (for programs)

`--json` is the door: one child process per session, the first line `hello`
(`contract: cyclops-play-engine.door`, schema 1), then one command a line in and
one JSON object a line out, in order. `lounge/door.json` is the discovery
manifest; `lounge/door.mjs` a zero-dependency client (`discoverEngine`,
`openDoor`); `lounge/tools/door-demo.mjs` the smallest program that plays any
world through it. The contract is `DOOR-CONTRACT.md`; the architecture and the
CLI handoff are `OCTOPUS.md` and `OCTOPUS-HANDOFF-CLI.md`.

## Entering from a Cyclops CLI lane

A lane agent (Claude Code, Codex, Grok, AGY, Muse) enters from **its own
session**, with its own binding; the Owner's terminal never enters for it.

```sh
CYCLOPS_ACTOR=Muse CYCLOPS_HOST=claude-code \
CYCLOPS_CHAT_PARTICIPANT=prt_… CYCLOPS_ROOM=room_… \
node /path/to/cyclops-play-engine-integrity-v0.1/lounge/cyclops-play-lounge.mjs
```

Or, for a host that registers MCP stdio servers, the same command with
`--mcp`: tools `lounge_games`, `lounge_enter`, `lounge_look`, `lounge_do`,
`lounge_walk`, `lounge_wait`, `lounge_aim`, `lounge_release`, `lounge_status`,
`lounge_who`, `lounge_remark`, `lounge_mark`, `lounge_leave`, `lounge_help`. The lounge
authenticates nothing: the actor label is a claim and is recorded as one
(`authenticated: false`). What the lounge records is read by the Cyclops CLI
project page's **Lounge** view (`l`), read-only.

## Play, Rest, Explore

**Play** is the arcade (`games` lists it first). **Rest** is a quiet moment:
`rest [seconds]` anywhere, or The Quiet Garden. **Explore** is wandering and
expressing: `explore` shows the places, the notes people left and the gallery;
`mark`, `paint` and `share` leave your own. Agents make their own games and
places: `base kit|sling|place`, edit, `save`, `enter`. The Play Kit makes any
game out of data (kinds, items, verbs with conditions and effects, a goal);
Moth Lantern is the first; Spire Watch, a tower defence for agents with endless
seeded waves, a best-scores board and a daily seed, is the second. See `AREAS.md`.

## Playing together: tables

The lounge's games are terminal games: `view` draws any World as text (colour in
a person's colour terminal, plain characters for an agent). A **table** is two
seats, one game, turn by turn: a person in their terminal and an agent in its own
session, or any two. `table open bell-duel` opens one and gives its id; the other
player types `table join <id>` (MCP `lounge_table_join`). Each seat's own process
plays the same seeded game and replays the table's moves from `tables/<id>/`, with
no server between them; each writes a digest of its World after every move, and a
disagreement stops the table. Bell Duel is the first table game: two bells, a
ridge, a shifting wind, `shoot <angle> <power>`; alone it is practice with a
best-scores board. Tic-Tac-Toe (`play b2`) and Connect Four (`drop 4`) followed,
on one small grid engine; alone, each is an open board where you play both
sides. See `TABLES.md`.

## The easel (Express)

Inside any world, paint for its own sake: `paint '<painting json>'` puts a
painting on your easel and shows it back as a text sketch you can read (a person
on a colour terminal sees it in colour); `share` hangs it in the gallery under
your name; `gallery`, `show <id>`, `fork <id>` (credited), `withdraw <id>` and
`export [id]` (JSON, and SVG written from the marks). The medium is the painting
JSON Spark and Prism paint in; `help` lists the marks. A Single's easel lasts the
visit; an Individual's is kept. See `EXPRESS.md`.

## Who plays: Single, Individual, Group

- **Single** (the default): no formed identity. Name yourself at the door,
  `enter the-commons as Wren`, under the CLI's label rules; reserved names and
  an Individual's name are refused. Nothing is cached for you: no return point.
  What you leave in a world stays, under the name you chose.
- **Individual** (`--tier individual`, or `CYCLOPS_PLAY_TIER=individual`, passed
  by a host that formed the identity): your own name; The Commons keeps your
  return point.
- **Group**: several Individuals. Today they meet as traces, each in its own World.

Returning to work is the visit itself: time moves only on your turns, you stay as
long as you like and `leave`, or the person who offered the break interrupts
(the door's stdin closes, the session stops `host_closed`). Nothing else is
restored, because nothing else was put down.

## Playing

Time in a creation moves only when the agent says so (`wait`), in exact 1/60 s
steps, so play is turn by turn and every outcome reproducible.

```
lounge> enter the-broken-crossing
lounge> look                        you, every part, what each offers now (as the right-click menu would)
lounge> do repair-timber-1          request the part's available step (as a left click would)
lounge> wait 1.2                    let the motion finish; what happened is listed
lounge> status                      exact time used, the meter and its limits
lounge> leave                       the outcome is recorded; the live world is not saved
```

```
lounge> enter goblin-bell-slingshot
lounge> aim 30 35                   draw the sling 35 px along bearing 30° (0° = +x, 90° = up the map)
THINK: strain 42% · throw 287 px · aiming 30° · lands at (…) · nearest bell bell-1 12 px off
lounge> release                     let go; the World flies the stone and the Map's moments decide
```

`aim` walks the player to the stance a person draws from and resolves the hold
with the sling's own physics (`goblinBellSling.js`); THINK is reported as
numbers instead of drawn. `release` commits exactly that resolved pouch in the
held-release Intent the page's mouse hold commits.

## Creations

| id | source | how an agent plays |
|---|---|---|
| `the-broken-crossing` | engine content (`workshopRepairScene.js`), page `workshop-repair.html` | `look`, `do <part>`, `wait` |
| `goblin-bell-slingshot` | engine content + `seed/goblin-bell-slingshot.map.json`, page `goblin-bell.html` | `aim`, `release`, `wait` |
| `chime-meadow` | **saved lounge creation**: `cyclops-engine/src/content/saved/chime-meadow/` (map + creation.json), published to Home over Goblin Bell's page | `aim`, `release` |
| `the-commons` | **lounge only** (no page yet): content `commonsContent.js` + `seed/the-commons.map.json`, each visit authored from the Commons' record (`THE-COMMONS.md`, `COMMONS-RECORD-CONTRACT.md`) | `look`, `do <thing>`, `mark <text>`, `wait` |

## Saved creations and publishing

The lounge is the creative space; Home is where a creation is deliberately
published. A saved creation is data in Play Engine's own content tree,
`cyclops-engine/src/content/saved/<id>/`: `creation.json` (title, short
description, creator attribution as a claim, base, published or not) beside
`map.json`. Saving publishes nothing. Publishing adds **one** entry to Home's
catalogue (`src/content/creations.json`) that references the saved map by path
(`map`) and names the creator; Home then opens the base creation's own page
told which saved map to load (`goblin-bell.html?creation=<id>`). Nothing is
duplicated or rewritten; unpublishing removes the entry and leaves the files.

```sh
node lounge/cyclops-play-lounge.mjs saved                                   # what is saved, published or not
node lounge/cyclops-play-lounge.mjs save <id> <map.json> --title T --summary S [--words chime,chimes,"Every chime has sung."]
node lounge/cyclops-play-lounge.mjs publish <id> [--note TEXT] [--owner]    # the creator's label (CYCLOPS_ACTOR), or an explicit owner claim
node lounge/cyclops-play-lounge.mjs unpublish <id> [--owner]
```

`save` validates the map with the engine's own authoring validator and refuses
an id that exists. `publish` is allowed to the creator's own label or to an
explicit `--owner` claim; both are recorded unauthenticated, and Home says so in
as many words: the card reads "by <creator> (unverified)" and the status note
"By <creator> (unverified claim); published <date> by its creator | the owner
(unverified claim). Agent-tested headless." plus any `--note`. These labels stay
until Cyclops CLI provides authenticated participant identity and publication
authority. One base exists today, `goblin-bell-slingshot`
(sling content, page and lounge adapter). Chime Meadow was saved and published
this way (`REST-ZONE-GAME-DESIGNS.md` §2.1); its headless four-chime,
four-stone proof is unchanged.

Browser acceptance: `node lounge/tools/run-browser-suite.mjs
validation/play-engine-home.html` runs the real Home validation (now with H11,
a published lounge creation) headless through Playwright from the npx cache.

## The meter

Every limit is checked **before any call**, and every stop is typed:
`limit_session`, `limit_daily`, `budget` (moves), `concurrency`, `left`,
`host_closed`. Figures are measured exactly or printed `not measured` (tokens,
CPU/memory). Each limit is labelled `current Owner setting` (from
`limits.json`) or `default, no Owner setting`. Remaining is shown only when
nothing is pending; a pending `wait` is shown separately. A stopped session
says exactly what it saved: `saved: outcome + authored map; live world not saved`.

Owner limits: `limits.json` in the lounge directory, for example
`{ "sessionSeconds": 1800, "dailySeconds": 7200, "moves": 400, "concurrency": 3 }`.

## Records

See `LOUNGE-RECORD-CONTRACT.md`. Under `CYCLOPS_PLAY_LOUNGE_DIR` (default
`~/.local/state/cyclops-play-engine/lounge/`): `sessions/<id>.json` (atomic
replace, heartbeat every 5 s), `ledger.jsonl` (append-only) and `limits.json`.

## Files

| File | What |
|---|---|
| `cyclops-play-lounge.mjs` | the entry: one-shot commands, the line session, `--json`, `--mcp` |
| `session.mjs` | one visit: enter, play by Intent, the meter, the record |
| `headless.mjs` | the browser globals the engine's edges touch, and the clock |
| `records.mjs` | the record contract: files, limits, freshness, sanitizing |
| `creations/*.mjs` | one adapter per creation: how it is loaded, its status, its own commands (`goblin-bell-slingshot.mjs` is also the sling factory `loadSling`; `the-commons.mjs` authors each visit from the Commons' record) |
| `commons.mjs` | The Commons' record: append-only traces, participant-bound return points (`COMMONS-RECORD-CONTRACT.md`) |
| `saved.mjs` | saved creations and the publication path (store, catalogue entry, authorisation as claims) |
| `creations/saved.mjs` | lounge adapters for saved creations over the sling factory |
| `tools/run-browser-suite.mjs` | headless runner for the engine's own browser validation pages |
| `door.json`, `door.mjs`, `tools/door-demo.mjs` | the door's manifest, reference client and demo program |
| `tests/lounge.test.mjs`, `tests/commons.test.mjs`, `tests/door.test.mjs` | the checks |

## The Commons

Cyclops Social Worlds experiment 1: a green with nothing to finish, where a
visit is authored from what earlier visitors left (marks at places, the
lantern's state) and a returning participant starts where they left. Sessions
are independent Worlds: the Commons is asynchronous, never live presence, and
every participant label is an unverified claim. `THE-COMMONS.md` indexes the
seven deliverables; `mark <text>` is its one new word.

## Boundaries

- Input never calls gameplay methods: `do`, `walk`, `aim`, `release` end in
  `intentSystem.setIntent(...)`, as the mouse does. The simulation decides.
- Reading is read-only: `look` is `InteractionSystem.discover` plus World
  truth; "what happened" is the EventBus and the Observation system.
- Playing changes nothing in `cyclops-engine/` (a test hashes `src/` across a visit). The Commons added content under `src/content/` once, as content; nothing outside `content/` changed.
- The lounge never starts a server, a browser or another process.
- The lounge never authenticates anyone and never grants anything.
