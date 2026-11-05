# Play Toolkit 3D Starter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give agent teams a copyable 3D starter game (`arena-3d`) on the Play Engine. It includes general wiring:

- game systems;
- Play Kit in 3D;
- health and damage;
- acting on a clicked thing;
- edge spawns;
- a unit roster;
- multi-seat matches;
- a HUD;
- a door into all of it.

With it, a Cyclops CLI team can build a game such as Crystal Lighthouse round 2 without editing the engine.

**Architecture:**

- **Play Kit data** stays the rules language. It learns `health`, `damage`/`heal`, `cooldown`, `roster`, edge
  spawns, and metres on geometry maps.
- **A DOM-free `Match`** (`E/src/match/`) is the one owner of a simulation. It holds:
  - one Play Engine `Engine` on a geometry world;
  - the kit runtime;
  - game systems;
  - HUD items;
  - up to 6 seats, each with its own camera and one unit;
  - a stepped or real clock;
  - a replayable action log.
- **Ways in:** the lounge (one-shot `match …` commands plus MCP tools), a loopback HTTP match host, and
  `match3d.html`.

**Tech Stack:** plain ES modules, Node ≥ 22 with `node:test`, no npm dependencies, WebGL in the browser only.

**Spec:** `docs/superpowers/specs/2026-11-05-play-toolkit-3d-starter-design.md`. Read it first, including
"Rulings from the builder check", which binds this plan.

Paths:

- `E` = `cyclops-play-engine-integrity-v0.1/cyclops-engine`
- `L` = `cyclops-play-engine-integrity-v0.1/lounge`

Both are relative to the git root `~/Documents/cyclopsplayengine`.

## Global Constraints

- **Work branch:** work on branch `toolkit-3d` in a worktree, never on `main` directly. Commit only files you
  changed. Never stash, reset, or switch branches in the shared checkout.
- **Space contract:** the `world.space` contract is in the `E/src/space/TileSpace.js` header. `PX_PER_METRE` =
  32. Position x and y are the ground plane in px, and z is feet height.
- **Play Kit rules:** every new kit field is checked in `checkKit`. Unknown or invalid input is refused with a
  reason. `LIMITS` gains `roster: 6` and `health: 10000`. Nothing in a kit is code.
- **Player standard:**
  - at least 150 ms between seat actions (`AGENT_MIN_GAP_MS`): game time in `stepped`, wall-clock time in
    `real`;
  - a held key lasts at most 3 s;
  - a wait lasts at most 10 s;
  - a seat reports screen pixels, names, health fractions, verb labels and HUD only, never world coordinates;
  - a seat commands only its own unit;
  - at most 6 seats.
- **Determinism:** the same seed, kit, team files and action log give a byte-identical match result. Game code
  uses `ctx.rng(stream)`, never `Math.random`, `Date` or `performance.now`, for sim decisions.
- **3D kits use metres:**
  - `size: { w, d, h }`, each between 0.2 and 20;
  - points are `{ x, y }` in metres, where kit `y` is the ground axis that becomes engine px y;
  - conversion happens at the seam through `toPx` and `PX_PER_METRE`.
- **Door:** the door stays Node ≥ 22 with no npm dependencies. The match host is the only resident process. It
  binds 127.0.0.1, is opt-in, and exits when its match ends.
- **Existing behaviour must not change:** `world3d.html`, `units3d.html`, the 2D games, the Home page and the
  lounge keep working as they do today. These must all stay green:
  - R3 golden: `node --test E/validation/space/r3Golden.test.mjs`;
  - `node --test E/validation/space/*.test.mjs`;
  - `node E/validation/geometry/run.mjs`;
  - from `cyclops-play-engine-integrity-v0.1`: `node --test lounge/tests/*.test.mjs`.
- **Test files:** new tests go in `E/validation/toolkit/*.test.mjs`, which run with
  `node --test E/validation/toolkit/*.test.mjs`. Lounge tests go in `L/tests/`.
- **Scratch work** goes on `/media/fluffy/Scratch/` and never on the system SSD.

## Review Focus

1. **A seat clicks a thing behind a wall or off screen.** Nothing happens (`lastClick: 'nothing'`); the click
   never reaches a hidden target. Test in Task 6.
2. **Two seats act on the same game-time tick in either order.** The match result is the same both ways, because
   order within a tick is fixed by seat number. Test in Task 7.
3. **A kit spawns on an edge where the rim is all solid or water.** The spawn is refused with a reason, and the
   routine goes on. Test in Task 3.
4. **A walker damages a beacon that is already destroyed, or two hits land in the same tick.** Health never goes
   below 0, `kit:destroyed` fires exactly once, and the lose reaction runs once. Test in Task 2.
5. **An agent passes a bad or stale token, or a dead host address, to a `match` one-shot.** It gets a clear error
   line and exit code 2, never a hang. Test in Task 9.

---

### Task 1: Game systems on the Engine (G1)

**Files:**
- Modify: `E/src/engine/Engine.js`
- Test: `E/validation/toolkit/gameSystems.test.mjs`

**Interfaces:**
- Produces:
  - `engine.addSystem(system)`, where `system = { id: string, update(dt, ctx) }`. It throws `Error('addSystem
    after the first update')` once `update` has run, and throws on a duplicate id or a missing `update`.
  - `engine.setGameContext(extra)` merges fields into `ctx`. Task 5's Match uses it to pass `rng` and `time`.
  - The `ctx` passed to `update` is `{ world, eventBus, effectSystem, rng, time, ...extra }`.
    - `rng(stream)` defaults to `makeRng(0, stream)` from `playKit.js`.
    - `time` is the simulated seconds since the first update.
  - The order of a step is: action, movement, `world.update`, systems in the order added, then world moments.

- [ ] **Step 1: Write the failing tests:**
  - `systems run in added order after world.update and before world moments`. Record calls through a
    `world.update` spy and a moment spy.
  - `addSystem after first update throws`.
  - `an engine with no systems steps exactly as before`. Run `r3Golden` in-process and compare bytes.
  - `ctx.time advances by dt`.
- [ ] **Step 2:** Run `node --test E/validation/toolkit/gameSystems.test.mjs`. It should fail.
- [ ] **Step 3: Implement it in `Engine.js`.** Add the systems array, the `_started` flag and the ctx, using
  `_time += dt`.
- [ ] **Step 4:** Run that test file and `node --test E/validation/space/r3Golden.test.mjs`. Both should pass.
- [ ] **Step 5:** Commit: `Engine: game systems hook (addSystem) for toolkit games`.

### Task 2: Health, damage, cooldown and range in Play Kit (G3)

**Files:**
- Modify: `E/src/content/playKit.js` (checkKit, makeThing, compileEffects, conditionFailures,
  registerKitVerbs, registerKitEffects)
- Test: `E/validation/toolkit/kitHealth.test.mjs`

**Interfaces:**
- **New kind field:** `health: { max: int 1..10000 }`. `makeThing` gives the entity
  `components.health = { current: max, max }`.
- **New effects:** `{ damage: '@target'|'@actor'|<id>, amount: int 1..10000 }` and the same shape for `heal`.
  They compile to a new EffectSystem effect type `kitHealth` `{ targetId, delta }`, which
  `registerKitEffects` registers.
- **Applying `kitHealth`:**
  - clamp the result between 0 and max;
  - skip a target with no health or one already in `DESTROYED`;
  - at 0, emit `changeEntityState` to `DESTROYED`, then `eventBus.emit('kit:destroyed', { id, kind })`.
- **Constants:** `KIT_EVENTS.destroyed = 'kit:destroyed'` and `DESTROYED = 'DESTROYED'` (an exported constant).
- **New condition:** `{ health: <target>, below: n }` or `{ health: <target>, atLeast: n }`.
- **New verb fields:**
  - `range` is a number: px on tile maps, metres on geometry maps (Task 3 converts).
  - `cooldown` is seconds, between 0.1 and 60. The runtime keeps `lastUsed` per actor and verb, using
    `ctx.time` or the world clock. A verb on cooldown is discovered as unavailable with reason
    `'cooling down'`.
  - A `DESTROYED` target offers no verbs.

- [ ] **Step 1: Write the failing tests** (2D tile map fixtures built in the test):
  - `damage clamps at 0 and destroys once`. Two `damage` effects in one `apply` call against health 5 with
    amount 4: health is 0, the state is `DESTROYED`, and `kit:destroyed` was seen exactly once.
  - `heal never exceeds max`.
  - `when DESTROYED reaction runs a lose`. Set `kit.when: [{ tag: 'beacon', state: 'DESTROYED', run: 'fall' }]`;
    the routine `fall` does `{ lose: 'The beacon fell' }`, and `kit:end` fires once with `won: false`.
  - `cooldown makes a verb unavailable with a reason, then available after the cooldown`.
  - `checkKit refuses health.max 0, a negative damage amount, and cooldown 0`, each with an issue naming the
    field.
- [ ] **Step 2:** Run `node --test E/validation/toolkit/kitHealth.test.mjs`. It should fail.
- [ ] **Step 3: Implement it in `playKit.js`.** Follow the file's existing check-then-compile pattern.
- [ ] **Step 4:** Run the test file and `node --test lounge/tests/*.test.mjs` (from
  `cyclops-play-engine-integrity-v0.1`). Both should pass, and the existing kit games should be unchanged.
- [ ] **Step 5:** Commit: `Play Kit: health, damage, heal, cooldown, destroyed reactions`.

### Task 3: Metres on geometry kits, edge spawns, and space bounds (G5, ruling 4)

**Files:**
- Modify: `E/src/content/playKit.js`, `E/src/space/TileSpace.js` (contract header + `bounds()`),
  `E/src/space/GeometrySpace.js` (`bounds()`)
- Test: `E/validation/toolkit/kitMetres.test.mjs`

**Interfaces:**
- **`checkKit(raw, { ..., space: 'tile' | 'geometry' })`**, defaulting to `'tile'`:
  - On `'geometry'`, a kind's `size` must be `{ w, d, h }` (0.2–20 each), and every point, `range` and `inset`
    is in metres.
  - The normalized kit stores px values (through `toPx`) plus `size3d: { w, d, h }` in metres, so later code
    works in one unit.
- **New `at` form:** `{ edge: 'any'|'north'|'south'|'east'|'west', inset?: number }`, where `inset` defaults to 1
  m on geometry and 1 tile on tile maps.
- **`space.bounds()`** returns `{ minX, minY, maxX, maxY }` in px and becomes a new optional contract method.
  - TileSpace returns the tile extent.
  - GeometrySpace returns its footprint converted to px.
- **`resolveEdgePoint(spec, { world, rng })`** returns `{ x, y }` in px or `null`.
  1. Pick the side with the RNG: `'any'` chooses among the 4.
  2. Then pick a position along the rim, inset inward.
  3. Accept the first point where `world.space.isWalkable` is true, out of up to 16 tries from the same RNG
     stream.
  4. On `null`, the spawn is skipped and `kit:say` is emitted with `"no room to spawn <kind> at the <side>
     edge"`.
- **`"north"`** is the side with the smallest px y.

- [ ] **Step 1: Write the failing tests:**
  - `geometry kit sizes and points are metres, stored as px`. A kind with `size {w:1,d:1,h:3}` has
    `size3d.h === 3`, and the point `{x:2,y:3}` becomes `{x:64,y:96}`.
  - `tile kit with {w,d,h} size is refused`, and the reverse.
  - `edge spawns land on the rim, inset, walkable, same for same seed`. Use 50 spawns on a geometry room, from
    the `units-room-3d` seed or a fixture.
  - `edge with no walkable rim refuses with a say, routine continues`. Use a fixture whose rim is all solid.
- [ ] **Step 2:** Run `node --test E/validation/toolkit/kitMetres.test.mjs`. It should fail.
- [ ] **Step 3: Implement it.** Thread the RNG from `ctx.rng`, as `pick` already does.
- [ ] **Step 4:** Run the test file and the full space suite. Both should pass.
- [ ] **Step 5:** Commit: `Play Kit: metres on geometry maps, edge spawns, space bounds`.

### Task 4: Kit things as 3D bodies, kits on geometry maps, ARRIVED outcomes (G2)

**Files:**
- Modify: `E/src/space/GeometrySpace.js`, `E/src/content/MapSerializer.js` (the geometry branch accepts `kit`),
  `E/src/space/geometry/content/content.js` (a box body factory), `L/session.mjs` and `L/saved.mjs` only if
  needed to keep R15 refusal for non-base 3D maps
- Test: `E/validation/toolkit/kit3d.test.mjs`

**Interfaces:**
- **Bodies for every kit thing.** `GeometrySpace.attach(entity)` now gives a body to every entity that has
  `components.kitShape` (set by `makeThing` from `size3d`), not only to movers.
  - A thing with no `movement` is a static box body of `w × d × h` metres at its point.
  - It is solid when the kind is solid, so movers route round it.
  - It has no mover.
  - A thing with movement keeps today's mover path, and its body size comes from `size3d`.
- **`detach` on remove** works for both kinds of body.
- **`takeOutcomes()`** returns `[{ entityId, outcome: 'ARRIVED'|'BLOCKED' }]` for bodies whose entity has
  `movement.announcesOutcome`.
  - ARRIVED means `reached()` became true.
  - BLOCKED means the mover refused, or the body made no progress for 2 s of game time.
  - Each command reports once. This replaces today's always-`[]`, so kit `onArrive` and `onBlocked` work in 3D.
- **`buildWorldFromMapData`** accepts a geometry map with `kit`. Callers run `checkKit(map.kit, { space:
  'geometry' })` and `registerKitKinds` first, as `L/creations/kit.mjs` does today.

- [ ] **Step 1: Write the failing tests:**
  - `a static kit beacon gets a solid box body of its size3d`.
  - `a walker spawned with towards the beacon arrives and fires onArrive once`. Use a world moment that applies
    `damage` to the beacon.
  - `a mover routes round a solid kit box`. Check there are 0 clip ticks, using the geometry validation clip
    counter.
  - `world3d.html sessions without a kit are unchanged`: `world3dSession.test.mjs` still passes.
- [ ] **Step 2:** Run `node --test E/validation/toolkit/kit3d.test.mjs`. It should fail.
- [ ] **Step 3: Implement it.** Use the Ethereal static-solid shape the room already uses for boxes, so collision
  and sight treat kit boxes like room solids.
- [ ] **Step 4:** Run the test file, `node --test E/validation/space/*.test.mjs` and
  `node E/validation/geometry/run.mjs`. All should pass.
- [ ] **Step 5:** Commit: `GeometrySpace: kit things as bodies, ARRIVED/BLOCKED outcomes, kits on geometry maps`.

### Task 5: The Match core: roster, seats, units, respawn, HUD and systems (G6, G9, ruling 3 and 7)

**Files:**
- Create: `E/src/match/Match.js`, `E/src/match/hud.js`
- Modify: `E/src/content/playKit.js` (adds `roster`, refuses `@actor` outside verbs)
- Test: `E/validation/toolkit/match.test.mjs`

**Interfaces:**
- **`createMatch({ map, seed = 0, clock = 'stepped', systems = [], hud = [], maxSeats = 6 })`** returns a
  `Match`.
  - `map` is parsed geometry MapData with a `kit`.
  - `systems` is a list of G1 system objects.
  - `hud` is a list of `{ id, label, value(ctx), max? }`.
  - It checks the kit (geometry), registers its kinds, builds the world and the `Engine`, and makes the kit
    runtime. The runtime's `actor` is set per verb call. The match also wires the kit events: score, say, end,
    destroyed and `when`.
  - It calls `engine.setGameContext({ rng, time })`, adds the systems, and runs `kit.start`.
- **Kit `roster`:** a list of `[{ kind, label, benefit, respawn?: { after: seconds 1..120 } }]`, up to 6
  entries. Each `kind` must be a kit kind with `speed > 0`. `@actor` in `start`, `when` or routines is refused
  with `'@actor only means something inside a verb'`.
- **`match.join({ name, unit })`** returns `{ seat: 1..6, token, unit: { id, kind } }`.
  - `token` is 16 hex characters from `node:crypto`. It is never part of the sim, so determinism is kept.
  - The unit spawns at map entity `seat-<n>` when one exists. Otherwise it spawns on a 2 m ring around the room
    centre at angle `(n-1)·60°`.
  - `unit` is a roster kind and defaults to the first entry. It refuses with a reason when the match is full or
    the unit is unknown.
- **`match.leave(token)`.**
- **`match.seat(token)`** returns the seat record or `null`.
- **Death and respawn:** when a seat's unit becomes `DESTROYED`:
  - with `respawn`, a new unit of the same kind spawns at that seat's start after `after` seconds, and the seat
    is re-bound to it;
  - otherwise the seat becomes `out: true`.
- **`match.hudValues()`** returns `[{ label, value, max? }]`. It lists the `hud` items, then every kit counter as
  `{ label: <name>, value: runs }`, then score unless the goal is a score goal.
- **`match.result()`** returns `null` or `{ won, text, score, counters, seats: [{ seat, name, unit, actions,
  damageDealt, unitsLost }] }`.
- **`match.stepOnce()`** advances one fixed step of 1/60 s. Task 7 builds the clocks on it.
- **`match.ended`** is a boolean. A match ends when the kit's `end` event fires, every seat has left, or 1800 s
  of game time has passed (`MATCH_TIME_LIMIT_S = 1800`).

- [ ] **Step 1: Write the failing tests** (fixture: a small geometry kit map in `E/validation/toolkit/fixtures/`
  with a beacon, 2 roster units, one with respawn, and a walker wave):
  - `join spawns roster units at seat starts; a 7th join is refused`.
  - `a destroyed unit with respawn comes back after its delay at its seat start; without it the seat is out`.
  - `hudValues lists hud items, counters, score`.
  - `@actor in start is refused`.
  - `game systems get ctx.rng and ctx.time`.
- [ ] **Step 2:** Run `node --test E/validation/toolkit/match.test.mjs`. It should fail.
- [ ] **Step 3: Implement `Match.js` and `hud.js`.** Reuse `L/creations/kit.mjs`'s event wiring by moving the
  shared part into `Match.js` and having `kit.mjs` import it only if that is a clean move. Otherwise copy the few
  lines and leave `kit.mjs` alone.
- [ ] **Step 4:** Run the test file and the lounge tests. Both should pass.
- [ ] **Step 5:** Commit: `Match: roster seats, units, respawn, HUD, systems on one engine`.

### Task 6: Seat views and seat actions through Play Engine intents (G4, ruling 8)

**Files:**
- Create: `E/src/match/seatView.js`
- Modify: `E/src/match/Match.js`, `E/src/space/geometry/agentView.js` (optional `extra(entity)` hook only)
- Test: `E/validation/toolkit/seat.test.mjs`

**Interfaces:**
- **Each seat has its own `Camera`.** It uses `UNITS_CAMERA_OFFSET` and `smoothing: 0`, and it focuses on the
  seat's unit. The rect is `{ left: 0, top: 0, width: 960, height: 600 }`, as in `world3dPage.js`.
- **`match.look(token)`** returns the `describeView` result for that seat, extended with:
  - `you: <unit name>`;
  - each visible thing gets `health` (a fraction rounded to 0.05), `verb` (the default verb label or null),
    `available` and `reason`;
  - `hud: match.hudValues()`;
  - `lastClick`;
  - `out`, `ended` and `result`.

  It never includes world coordinates.
- **`match.act(token, action)`** returns `{ ok, reason?, lastClick?, duration }`. The `action` is one of:
  - `{ do: 'click', x, y }`;
  - `{ do: 'orbit', dx, dy }`;
  - `{ do: 'zoom', steps }`;
  - `{ do: 'press', code }`: only `Escape` (stop) and `KeyH` (stop) are honoured, and others are refused;
  - `{ do: 'wait', ms }`.
- **A click** is cast as a `screenRay` from the seat camera:
  1. `pickActor` on the internal world.
  2. If it hits a visible thing other than the seat's own unit, and that thing has an available default verb,
     set intent `{ type: 'interact', targetId, interactionId }` on the seat's unit. `lastClick` is `acted`, or
     `out-of-reach` when the ActionSystem gives up the approach.
  3. A hit on the seat's own unit gives `selected`.
  4. Otherwise it resolves a ground point (`resolveWorldHit`): `{ type: 'move', target: toPx(point) }`, and
     `lastClick` is `moved`. When there is no point it is `refused`.
  5. A hidden or off-screen thing is never picked: `lastClick` is `nothing`.
- **`duration`** is `max(150, ms)` for `wait`, with `ms` capped at 10000, and 150 for everything else. Task 7
  uses it.
- **`world3d.html` and `units3d.html` don't change.**

- [ ] **Step 1: Write the failing tests:**
  - `look lists only visible things with verb, health fraction, hud; no world coordinates`. Deep-scan the
    object for keys `x`/`y`/`z` outside the pixel pairs.
  - `click a visible walker in range attacks it (health drops)`.
  - `click a walker out of range walks into range then attacks`.
  - `click a walker hidden behind a solid does nothing` (Review Focus 1).
  - `a seat cannot command another seat's unit`. Clicking the other unit gives `lastClick` that is neither
    `selected` nor `moved`, and the other unit's intent is unchanged.
  - `cooldown shows available:false reason "cooling down" in look`.
- [ ] **Step 2:** Run `node --test E/validation/toolkit/seat.test.mjs`. It should fail.
- [ ] **Step 3: Implement it.**
- [ ] **Step 4:** Run the test file, then `node --test E/validation/space/*.test.mjs` and
  `node E/validation/geometry/run.mjs`. All should pass.
- [ ] **Step 5:** Commit: `Match: seat views and actions through Play Engine intents`.

### Task 7: Clocks, action log and replay (G7, ruling 1)

**Files:**
- Create: `E/src/match/clock.js`, `E/src/match/log.js`
- Modify: `E/src/match/Match.js`
- Test: `E/validation/toolkit/clock.test.mjs`

**Interfaces:**
- **`stepped` clock.** Each live seat has `busyUntil` in game seconds.
  - `match.act(token, action)` is accepted only when `busyUntil <= now`. Otherwise it is refused with
    `'still busy: your last action ends in <s> s'`.
  - The action applies at `now`, and `busyUntil = now + duration/1000`.
  - After each `act`, the match calls `advance()`. This steps the sim while every live, not-out seat has
    `busyUntil > now`, up to the earliest `busyUntil`.
  - Seats that are out, or that have left, never block.
  - With zero seats the sim does not advance.
  - Actions made at the same `now` apply in seat-number order (Review Focus 2).
- **`real` clock.** `match.run({ now: () => ms })` steps at 60 Hz from wall-clock time. An `act` is accepted
  when at least 150 ms of wall time has passed since that seat's last action, and applies at the next step.
- **The log** is `{ contract: 'cyclops-play.match-log', schemaVersion: 1, seed, clock, kitHash, filesHash,
  seats: [{ seat, name, unit }], actions: [{ seat, t, action }], result }`.
  - `kitHash` is `rulesOf(kit)`.
  - `filesHash` is a sha256 over the sorted contents of the team's `systems/*.js` and `hud.js`. It is null in
    tests.
- **`match.log()`** returns that object.
- **`replayMatch(log, { map, systems, hud, filesHash })`** returns `{ result, same: boolean, why? }`.
  - It replays the actions at their `t` values.
  - `same` compares the results byte for byte.
  - `why` reads `'team files changed'` when `filesHash` differs.

- [ ] **Step 1: Write the failing tests:**
  - `stepped: sim waits for a seat that owes an action`.
  - `stepped: a 10 s wait and 150 ms clicks interleave; sim never passes a seat's busyUntil`.
  - `same-tick actions in either call order give the same result`.
  - `replay of a full 2-seat match log gives the same result`.
  - `replay with a different filesHash says team files changed`.
  - `real: a second act inside 150 ms wall is refused`.
- [ ] **Step 2:** Run `node --test E/validation/toolkit/clock.test.mjs`. It should fail.
- [ ] **Step 3: Implement it.**
- [ ] **Step 4:** Run the test file. It should pass.
- [ ] **Step 5:** Commit: `Match: stepped and real clocks, action log, replay`.

### Task 8: The loopback match host

**Files:**
- Create: `L/match-host.mjs`
- Test: `L/tests/match-host.test.mjs`

**Interfaces:**
- **`node lounge/match-host.mjs --game <folder> [--seats n] [--clock stepped|real] [--seed s] [--port 0]`**
  starts the host.
  - It prints one JSON line `{ address: 'http://127.0.0.1:<port>', seats: [token...], log: <path> }`, where `n`
    defaults to 2 and pre-creates `n` join tokens.
  - It binds 127.0.0.1 only.
  - It loads the folder game through `loadFolderGame(folder)`, which returns `{ map, systems, hud, filesHash }`
    from `game.json`, `systems/*.js` and `hud.js`, and checks the map with the engine validator and
    `checkKit`.
  - It refuses with exit code 2 and the reason on stderr.
- **The routes** are all POST with a JSON body containing `token`. Each answers JSON.
  - `POST /join` takes `{ token, name, unit? }`. A pre-created token binds a seat.
  - `POST /look`.
  - `POST /act` takes `{ token, action }`.
  - `POST /leave`.
  - `GET /watch` returns the full describe for a watcher camera, plus all bodies' screen positions for drawing.
    It holds no token and cannot act.
  - `GET /log`.
- **Ending:** when the match ends, the host writes the log to `<folder>/matches/<iso>-<seed>.json` and exits 0
  after 60 s, or at once with `--exit-on-end`.
- **Idle:** with no requests for 15 minutes, it writes the log and exits.

- [ ] **Step 1: Write the failing tests.** The host is spawned on port 0 against the Task 5 fixture copied into a
  temp folder under `os.tmpdir()`:
  - `host prints address and tokens, binds 127.0.0.1`.
  - `join/look/act/leave round trip`.
  - `bad token gets 403 JSON error`.
  - `match end writes the log to matches/ and exits`.
  - `a folder with an invalid kit exits 2 with the reason`.
- [ ] **Step 2:** Run `node --test lounge/tests/match-host.test.mjs` from `cyclops-play-engine-integrity-v0.1`.
  It should fail.
- [ ] **Step 3: Implement it** with `node:http` and no dependencies.
- [ ] **Step 4:** Run the test file and all lounge tests. Both should pass.
- [ ] **Step 5:** Commit: `Lounge: loopback match host for multi-seat 3D matches`.

### Task 9: The door: `base arena-3d --to`, `match` one-shots, MCP tools, folder games (G8, ruling 2 and 5)

**Files:**
- Modify: `L/cyclops-play-lounge.mjs`, `L/saved.mjs` (adds `arena-3d` to `BASES`, a folder kind), `L/door.json`,
  `L/DOOR-CONTRACT.md` (a new "Matches" section), `L/session.mjs` (R15 lifted for folder games)
- Test: `L/tests/match-door.test.mjs`

**Interfaces:**
- **`base arena-3d --to <folder>`.**
  - It copies `L/bases/arena-3d/` (Task 10) into `<folder>`. It refuses when `<folder>` exists and is not empty.
  - It then makes the symlink `<folder>/engine` pointing to the absolute `E` path, which it resolves from
    `CYCLOPS_PLAY_ENGINE` or from the lounge's own location.
  - It prints the `next` lines: read README.md, run the test, start a match.
  - `base arena-3d` with no `--to` prints the base's `game.json`, as the other bases do.
- **`match start <folder> [--seats n] [--clock c] [--seed s]`** spawns `match-host.mjs` detached and prints its
  JSON line.
- **The seat one-shots:**
  - `match join <address> <token> [--name n] [--unit k]`;
  - `match look <address> <token>`;
  - `match act <address> <token> click <x> <y> | orbit <dx> <dy> | zoom <n> | press <code> | wait <ms>`;
  - `match leave <address> <token>`.

  Each prints one JSON object. Errors exit 2, with a one-line JSON `{ ok: false, error }`: a bad token, a dead
  address (connection refused within 3 s) or a malformed action (Review Focus 5).
- **MCP tools:** `lounge_match_start`, `lounge_match_join`, `lounge_match_look`, `lounge_match_act` and
  `lounge_match_leave`. Each takes the same fields as named arguments.
- **`enter <folder>`** on a folder game starts a 1-seat stepped match in-process, with the lounge session as its
  seat. `look` and `do`-style lines map onto `match.look` and `match.act click`.
- **Other 3D maps are still refused**, with `'3D games open from the arena-3d base: base arena-3d --to
  <folder>'`.

- [ ] **Step 1: Write the failing tests:**
  - `base arena-3d --to copies the starter and links the engine`.
  - `base arena-3d --to a non-empty folder refuses`.
  - `match start/join/look/act/leave through one-shots`.
  - `match look with a stale token and with a dead address exits 2 with one JSON line, under 5 s`.
  - `MCP lists lounge_match_* and they round-trip`.
  - `a non-base 3D map is still refused with the base hint`.
  - The existing `lounge/tests/geometry-maps.test.mjs` must still pass, or be updated to the new refusal text.
- [ ] **Step 2:** Run `node --test lounge/tests/match-door.test.mjs`. It should fail.
- [ ] **Step 3: Implement it.** Add the new one-shots to `door.json` `oneShots` and write the "Matches" contract
  section. It covers the one resident process, loopback only, its lifetime, and the token rules.
- [ ] **Step 4:** Run all lounge tests. They should pass.
- [ ] **Step 5:** Commit: `Lounge door: arena-3d base copy, match one-shots and MCP tools`.

### Task 10: The `arena-3d` starter folder and its README (G10)

**Files:**
- Create: `L/bases/arena-3d/README.md`, `L/bases/arena-3d/game.json`, `L/bases/arena-3d/systems/waves-log.js`,
  `L/bases/arena-3d/hud.js`, `L/bases/arena-3d/test/match.test.mjs`, `L/bases/arena-3d/ENGINE-REQUESTS.md`
  (empty template)
- Test: `L/tests/arena-base.test.mjs` copies the base to a temp folder and runs its own test there.

**Contents:**
- **`game.json`** is a geometry map with a round-ish arena room of about 30 × 30 m with a low wall rim, and a kit:
  - `beacon`: static, solid, `size {w:2,d:2,h:4}`, `health {max:20}`, at the centre;
  - roster `guard`: speed 3, health 10, verb `strike` (range 1.5 m, cooldown 0.8 s, damage 3),
    `respawn {after:5}`;
  - roster `ranger`: speed 4, health 6, verb `shoot` (range 6 m, cooldown 1.5 s, damage 2), no respawn;
  - `walker`: speed 1.5, health 4. It spawns with `at {edge:'any'}`, `towards: 'beacon'`, and `onArrive` →
    `damage` beacon 2 and remove self.
  - A routine `wave` with `repeat { base:3, perRun:2, max:20 }` and `every 1.5`, run every 20 s through `after`
    and `run`, for 5 waves.
  - `counters: ['wave']`.
  - `when beacon DESTROYED → lose 'The beacon fell'`.
  - After wave 5, `win 'You held the arena'`.
  - The neutral names stay. No goblins, lighthouse or crystal.
- **`systems/waves-log.js`** exports `default { id: 'waves-log', update(dt, ctx) }`. It counts walkers alive and
  shows one rule: it reads only and emits a `kit:say` every 10 s through `ctx.effectSystem`. It is there to show
  the shape, not for gameplay.
- **`hud.js`** exports `default [{ id: 'beacon', label: 'beacon', value: (ctx) => <beacon health>, max: 20 }]`.
- **`test/match.test.mjs`** runs `createMatch` from `./engine/src/match/Match.js` with 2 seats, guard and
  ranger. Its scripted seats click the nearest visible walker or wait 500 ms, and it asserts the match ends with
  a result.
- **`README.md`** is written for agents and is at most about 150 lines. It covers:
  1. what this is;
  2. the rule: never edit `engine/`, and write needs in `ENGINE-REQUESTS.md`;
  3. a file map;
  4. how to change things: kinds, roster, verbs, waves, `when`, HUD, systems, with one short JSON example each;
  5. the limits that `checkKit` enforces, and how to read its refusal reasons;
  6. testing (`node --test test/`);
  7. playing: `cyclops-play match start .`, then `join`, `look` and `act`, with a sample `look` output and the
     stepped clock explained in two sentences;
  8. watching in a browser (`match3d.html`, Task 11);
  9. determinism rules for systems.

- [ ] **Step 1:** Write the failing test `arena base copies and its own match test passes`.
- [ ] **Step 2:** Run `node --test lounge/tests/arena-base.test.mjs`. It should fail.
- [ ] **Step 3:** Write the base files.
- [ ] **Step 4:** Run it again. It should pass, and a walker wave should be visible in the log (`kit:say`
  lines).
- [ ] **Step 5:** Commit: `arena-3d starter base with agent README`.

### Task 11: `match3d.html`, the browser watcher and seat

**Files:**
- Create: `E/match3d.html`, `E/src/match/match3dPage.js`
- Test: `E/validation/toolkit/match3dPage.test.mjs`. This is a DOM-free test of the page's pure parts: URL
  parsing and the mapping of the watch payload to draw calls.

**Interfaces:**
- **`match3d.html?host=<address>`** watches, and `&seat=<token>` makes it a player seat.
- **Drawing:** the page polls `GET /watch` every 100 ms and draws with the existing `WebGLRenderer` and
  `Presentation`. It rebuilds the room from `/watch`'s first reply, which includes the map, and places bodies
  from the payload.
- **As a seat**, mouse clicks become `POST /act` click actions in the seat camera's pixels. The page shows the
  seat camera, and HUD items draw as text and bars.
- **CORS:** the normal static server for `E` serves the page, not the host. The host answers with
  `Access-Control-Allow-Origin` set to the request's origin only when that origin is `http://127.0.0.1:<any
  port>` or `http://localhost:<any port>`.

- [ ] **Step 1:** Write the failing tests `parses host and seat params; refuses non-loopback host` and `watch
  payload maps to one draw entry per body with health bars`.
- [ ] **Step 2:** Run it. It should fail.
- [ ] **Step 3: Implement it.** Add the CORS header in `L/match-host.mjs`, plus its test in
  `L/tests/match-host.test.mjs`.
- [ ] **Step 4:** Run the toolkit and lounge tests. Then add a `launch.json` entry `playengine-toolkit-3d`
  serving the worktree's `E` on port 8793, start a host on the arena base, and open
  `match3d.html?host=…&seat=…` in a **visible** browser window. Click a walker and confirm its health bar drops.
- [ ] **Step 5:** Commit: `match3d.html: watch or play a match in the browser`.

### Task 12: The dry run, README fixes and docs

**Files:**
- Modify: `L/bases/arena-3d/README.md` (from the dry-run findings), `E/ARCHITECTURE.md`, `E/HANDOFF.md`
  (the toolkit section)
- Create: `docs/toolkit-3d-dry-run.md` (findings from both runs)
- Create: a CLI handoff note at
  `/home/fluffy/.config/Claude/side-session-notes/local_e9f03833-1486-4f0d-b509-4383875eee95/toolkit-3d-cli-handoff.md`.
  It is the spec's "CLI handoff" section, updated with the final command names.

- [ ] **Step 1: Dry run 1.** Dispatch a fresh subagent on a mid-tier model that knows nothing else. Give it only:
  "You are the Structure agent of a game team. The Play Engine lounge door is at `<L>`, with `door.json`. Make a
  small 3D arena game in `/media/fluffy/Scratch/toolkit-dry-run-1/` starting from the arena-3d base. Add a third
  roster unit and a second enemy kind, then play a 2-seat stepped match to its end through `match` one-shots,
  one seat per unit. Report the result and everything in the README or door that confused you."
- [ ] **Step 2:** Fix the README and door messages for every blocking confusion. Commit:
  `arena-3d README: fixes from dry run 1`.
- [ ] **Step 3: Dry run 2.** Run a fresh subagent with the same prompt and folder `toolkit-dry-run-2`. The
  expected result is a finished match and no blocking confusion. If it hits one, fix it and repeat once more.
- [ ] **Step 4:** Write `docs/toolkit-3d-dry-run.md`, update ARCHITECTURE and HANDOFF, and write the CLI handoff
  note.
- [ ] **Step 5:** Run the full suite: the toolkit, space, geometry gate, R3 golden and lounge tests. All should be
  green. Commit: `Toolkit 3D: dry-run record, docs, CLI handoff`.
