# Play Toolkit: a copyable 3D starter for agent-made games — design

Date: 2026-11-05. Status: draft for the Owner's approval.
Builds on: `2026-11-04-world-3d-base-design.md` (Phase 1b part 1, "One World, Two Spaces", merged at `5369972`).

## Intent and why

The Owner wants the Play Engine to be part of the Cyclops toolkit that agents use. The test is a live one. In a
Cyclops CLI group project, someone says "yo, let's make the goblin game". The structure agent can then see the
Play Engine, copy a base over, and the team designs and codes a new game on it in their group chat.

The first real use is **Crystal Lighthouse round 2**:

- a crystal lighthouse in the middle of an island;
- goblin invaders arrive at random from every direction to destroy it;
- each agent controls one unit, with click to move and click to attack;
- agents choose between unit types with different benefits, which adds difficulty and strategy.

The same team as round 1 builds it: Marlow, Vesper, Quill, Axiom, Lumen Scout (Structure) and Harbor. The
Owner said "you guys can design all internal game stuff in the group chat". **This design does not design the
goblin game.** It gives the team a floor to build it on, and it gives any later team the same floor.

The Owner will probably not watch the match. The team decides in the group chat how agents play it, so both
ways must work: a headless seat in the terminal and a browser view.

## Goals

1. **A copyable 3D starter base.** One command copies a small, working 3D game into a team's own folder. It
   carries an agent-facing README. The team changes it without editing the engine.
2. **General engine wiring that any game uses**, not goblin-specific code:
   - **G1. A game-system hook:** game code runs every tick without editing `Engine.js`.
   - **G2. Play Kit in 3D:** the existing rules-as-data (kinds, verbs, effects, routines, `when`, `repeat`,
     seeded `pick`, counters, goal) runs on geometry maps.
   - **G3. Health and damage as data:** `health` on kinds, `damage` and `heal` effects, a destroyed state and
     event; on verbs, `range` and `cooldown`.
   - **G4. Act on a clicked thing in 3D:** clicking a thing that has an available verb walks into range and does
     the verb. The 2D move-to-interact path already does this.
   - **G5. Edge spawns:** a spawn point chosen by the seed on the room's edge, from any direction or a named side.
   - **G6. Unit choice:** a kit `roster` lists the unit kinds a player may pick, each with a one-line benefit.
   - **G7. Several seats in one match**, each bound to one unit and kept to player standard.
   - **G8. The lounge door opens 3D games and matches.** Today it refuses them: R15 and R16 from the part-1
     final review.
   - **G9. A 3D HUD hook:** text and bars the game shows, such as crystal health or the wave count. A seat's
     `look()` reports the HUD too, because a player can see it.
3. **A dry run proves it works.** A fresh subagent plays the structure agent. With only the README and the
   door, it copies the base, adds a unit type and an enemy wave, and runs a 2-seat headless match to an end.
4. **A CLI handoff section** (below) for the other session, which does the Cyclops CLI side.

## Non-goals

- The goblin game itself: its kinds, numbers, art, waves, unit types and balance. The team designs these.
- Cyclops CLI code changes. The handoff section lists them, and another session does them.
- The sound maker, which is a later group project.
- Physics, real pathfinding, and units blocking each other while they walk. That last one is an existing
  follow-up from units mode, and this design does not change it.
- New art or animation tools.
- Networked play beyond this machine. Matches are loopback only.

## Anti-goals (a failure even if it technically works)

- **The team has to edit the engine to make their game.** Every goblin-game need on the list above must be
  possible from the team's own folder.
- **Agents get developer-standard access in play.** A seat sees only the camera view, acts only by screen-style
  input at no more than one action per 150 ms, and can command only its own unit. It never reads world
  coordinates or another seat's state.
- **Something existing breaks.** The 2D games, the Home page, the lounge, `units3d.html`, `world3d.html`, and the
  validation gate and lounge tests all keep working. R3 golden replays stay byte-identical.
- **Non-deterministic play.** The same seed and the same seat actions in the same order must give the same
  match.
- **Starter code that reads as a finished goblin game.** The demo stays neutral, so the team designs theirs.

## Constraints

- **Play Engine is the base.** Engine: `cyclops-play-engine-integrity-v0.1/cyclops-engine`. Lounge:
  `cyclops-play-engine-integrity-v0.1/lounge`. Git root `~/Documents/cyclopsplayengine`, branch `main`.
- **Space seam:**
  - the `world.space` contract in the `src/space/TileSpace.js` header;
  - `PX_PER_METRE` = 32;
  - position x and y are the ground plane in px, and z is feet height.
- **Play Kit's rules stay:**
  - every field is checked;
  - unknown fields are refused with a reason;
  - the `LIMITS` stay;
  - nothing in a kit is code.

  New fields (`health`, `damage`, `heal`, `cooldown`, `range`, `roster`, `edge`) follow the same rules.
- **Player-standard agent rules**, from `space/geometry/agent.js` and `agent-seat.mjs`:
  - at least 150 ms between actions;
  - a held key lasts at most 3 s;
  - a wait lasts at most 10 s;
  - a seat reports screen pixels and names only.
- **The door contract (`lounge/DOOR-CONTRACT.md`, `door.json`):** Node ≥ 22, no npm dependencies, no browser,
  no resident service. The match host (G7) is the one new process. It is opt-in, loopback-only, and ends when
  its match ends, and the door contract gets a new section that says so.
- **Process:** scratch work goes on `/media/fluffy/Scratch`. Commit only files you changed. Never stash, reset
  or switch branches in shared folders.

## How it works (decided parts)

### G1. Game systems

`engine.addSystem(system)`, where a system is `{ id, update(dt, ctx) }`.

- The engine runs the systems in the order they were added. They run after `world.update` and before
  `worldMoments.resolveStep`, so world moments still see the final state of the step.
- `ctx` gives `{ world, eventBus, effectSystem, rng(stream), time }`, where `rng` is the match's seeded RNG.
- A system changes the world only through effects, so the effect path stays the single place where change
  happens.
- Adding a system after the first update throws.
- An engine with no systems behaves exactly as today.

### G2. Play Kit in 3D

A geometry map may carry a `kit` section, just as a tile map does.

- Kinds become bodies in the GeometrySpace. Shape and size map to a box or a cylinder in metres.
- Speed carries over, and `towards` uses `space.moveTo`.
- Verbs, effects, routines, `when`, `repeat`, `pick`, counters and goal run unchanged. Kit events (`kit:say`,
  `kit:score`, `kit:end`) are emitted as they are today.
- `checkKit` accepts the new fields on both spaces.

### G3. Health and damage

- **On a kind:** `health: { max }`.
- **New effects:**
  - `{ damage: <target>, amount }` and `{ heal: <target>, amount }`, where the target is `@target`, `@actor` or
    an id.
  - Each effect is one integer-valued change, clamped between 0 and max.
- **Reaching 0:**
  - the thing's state becomes `DESTROYED`;
  - a `kit:destroyed` event carries the id and kind;
  - `when: { tag, state: 'DESTROYED', run }` reacts to it, so "crystal destroyed → lose" is plain data.
  - A destroyed thing stops being a target, and it is removed only if the kit says so.
- **New verb fields:**
  - `range` in metres in 3D (px in 2D, as today);
  - `cooldown` in seconds, kept per actor and verb. A verb on cooldown is listed unavailable with the reason
    "cooling down".
- **A new condition:** `{ health: <target>, below|atLeast: n }`.
- **The `look()` view:** it reports health as a fraction (for example `health: 0.6`) for visible things only,
  as a health bar would show it.

### G4. Act on a clicked thing in 3D

A click that lands on a visible thing makes the selected unit do that thing's default verb, the first
available one, using the same `InteractionSystem.discover` / `getDefaultInteraction`.

- If the unit is out of range, it walks into range first and then acts: the 2D move-to-interact behaviour.
- A click on the ground still moves.
- Click feedback gains `acted` and `out-of-reach`, next to `selected`, `moved`, `refused` and `nothing`.
- For a seat, `look()` lists each visible thing with its default verb label and whether it is available
  (`verb: 'attack', available: false, reason: 'cooling down'`). That is what a player's cursor hint would show.

### G5. Edge spawns

`at` in a spawn effect may be `{ edge: 'any' | 'north' | 'south' | 'east' | 'west', inset }`.

- A point is picked with the effect's seeded RNG on the walkable rim of the room (the geometry room's bounds,
  inset by `inset` metres).
- `edge` works on tile maps too, using the tile bounds.
- An edge with no walkable point refuses the spawn and says why. It never spawns inside a solid.

### G6. Unit choice

A kit `roster` is a list of `{ kind, label, benefit }`, with `benefit` up to 120 characters.

- Each seat picks one roster entry when it joins a match, or gets the first one by default.
- The unit is spawned at a seat start point. The map names start points `seat-1` to `seat-6`, or by default
  they sit around the room centre.
- Kinds keep their own speed, health and verbs, so "fast but fragile" and "slow with long range" are data.

### G7. Matches and seats

A **match** is one deterministic simulation that several seats share. It has two clocks, and the match chooses
one when it starts:

- **`stepped`** (the default for headless play):
  - The simulation advances only when every live seat has handed in an action.
  - A `wait` counts as an action.
  - Each action costs its own duration of game time, which is at least the 150 ms pace.
  - Slow thinkers are never punished, and a match replays exactly from its seed plus its action log.
- **`real`** (for a browser match):
  - A fixed 60 Hz step.
  - Seats act whenever they like, under the same 150 ms pace.

Other rules:

- **Seats:**
  - The match host gives each seat a token and one unit.
  - A seat's clicks select and command only its own unit, so box select and Ctrl+A see only that unit.
  - It may still click any visible thing to act on it.
  - A match holds up to 6 seats.
- **The match host:**
  - one Node process on 127.0.0.1;
  - it speaks JSON over HTTP: `join`, `look`, `act`, `leave`, plus `watch` for read-only observers;
  - it writes a match log (seed, kit hash, every action with its seat and game time, the result) to the
    match's folder;
  - it ends when the kit's `end` event fires, every seat has left, or a time limit passes. The default limit
    is 30 minutes of game time.
- **The browser view** (`match3d.html?host=…`) is a `watch` client that draws the match in 3D. With `?seat=<token>`
  it is a player seat, so a person can join too.
- **Headless `look()`** has no WebGL in Node, so it returns the `describeView` listing (screen pixels, names,
  HUD) with no PNG. The browser seat keeps `look({ image: true })`.

### G8. The door

The lounge gains:

- `base arena-3d [--to <folder>]` (G10);
- `match start <folder|creation> [--seats n] [--clock stepped|real] [--seed s]`, which prints the host address
  and the seat tokens;
- `match join <address> <token> [--unit <roster kind>]`;
- `match look <address> <token>`, `match act <address> <token> <verb> …` and `match leave <address> <token>`.

Every `match` command is a one-shot that names its address and token. No state file is kept, so six agents in
one folder never collide.

MCP mode gets the matching `lounge_match_*` tools. Removing the R15 and R16 refusals is in scope only for 3D
games that come from the `arena-3d` base or one of its copies. Other 3D maps are still refused, with a reason
that points at the base.

### G9. HUD hook

A game registers HUD items with `hud.add({ id, label, value: () => number|string, max? })`.

- An item with `max` draws as a bar, and one without draws as text.
- Kit counters, for example "wave 3", appear automatically.
- `look()` includes `hud: [{ label, value, max? }]`.

### G10. The `arena-3d` starter base

`base arena-3d --to <folder>` copies a folder:

```
<folder>/
  README.md          for agents: what to edit, what not to touch, how to run, test, watch and play
  game.json          a geometry map with a kit (rooms, kinds, roster, verbs, routines, goal)
  systems/           optional game systems (G1), one file per system, with one example
  hud.js             HUD items (G9)
  test/match.test.mjs  a headless 2-seat match that plays to an end
  engine             a link to the Play Engine (see below)
```

- **The demo:** a round arena, a central "beacon" with health, two roster units, and "walker" kinds that spawn
  at random edges in waves, walk to the beacon and damage it on arrival. The players win by surviving N waves
  and lose if the beacon is destroyed. It uses every wire above once, with neutral names, so the team replaces
  it rather than tweaks it.
- **How the engine is reached:** the copy step makes `engine` a symlink to the Play Engine's `cyclops-engine/`
  directory, found the same way the CLI finds it: `CYCLOPS_PLAY_ENGINE` or the default path. The team's files
  import `./engine/src/...` and never write into it.
- **The README's main rule:** if the game needs something the engine can't do, write it down in
  `ENGINE-REQUESTS.md` in your folder. Don't edit the engine.
- `base` with no `--to` keeps today's behaviour of printing a map. The old bases are untouched.

## Proof

- **Unit tests for each wire, in the existing gate:**
  - G1: system order, and that a system after the first update throws;
  - G3: clamping, destroyed, and the destroyed reaction;
  - G4: move into range then act, and cooldown reasons;
  - G5: edge points are on the rim, never inside a solid, and the same for the same seed;
  - G6: the roster;
  - G7:
    - the stepped clock waits for every seat;
    - a seat can command only its own unit;
    - replaying a match log gives the same result;
    - the 150 ms pace holds;
  - G9: HUD in `look()`.
- **The R3 golden replays and every existing gate and lounge test stay green.**
- **The dry run (Goal 3).** A fresh subagent sees only the starter README, `door.json` and the lounge. Its work
  happens in a scratch folder on `/media/fluffy/Scratch`. It must:
  1. copy the base;
  2. add a third roster unit and a second walker kind;
  3. start a 2-seat stepped match;
  4. play both seats to the end through the door;
  5. report what in the README confused it.

  The README is fixed until a second fresh run has no blocking confusion.
- **A browser check:** `match3d.html` watches the dry-run match, and a person-or-agent seat clicks a walker and
  it gets attacked. This runs in a visible browser window, because the hidden pane gives no animation frames.

## CLI handoff (for the Cyclops CLI session; not built here)

What project agents in a group chat need so that "yo, let's make the goblin game" works on its own:

1. **Tell them.** Lane and Structure prompts get a short paragraph about the Play Engine. It says what it is,
   that `cyclops-play base arena-3d --to <project folder>` starts a game, and that the starter README is the
   guide. The seam is `projectContext` (`src/projects/runtime.mjs:108`) or `toolboxParagraph()`
   (`src/state.mjs:93`), which today is not in lane prompts.
2. **Let them run it.** `cyclops-play` must reach the new `base --to`, `match start|join|look|act|leave`
   commands, either by passing new subcommands through or by adding them to its command list.
3. **The sandbox:**
   - `shell.execute` runs in bwrap;
   - the project folder's `engine` symlink points outside it, so the Play Engine path needs read access;
   - the match host binds 127.0.0.1, so loopback must work between agents' commands in one project.
4. **Optional:** turn the `play.*` chat tools on for project members (`enablePlay`, `agent-session.mjs:890`,
   from `driverFor` in `runtime.mjs`) so they can play without the shell.
5. **Round-1 friction worth fixing first:**
   - tool-argument schema rejections;
   - reply limits too small for planning turns.

## Rulings from the builder check

A reviewer read this design against the code. These are my answers. The Owner may overrule any.

1. **The stepped clock is event-driven.**
   - Each seat is busy until its current action ends in game time.
   - The simulation advances to the earliest end among live seats. Only the seats whose action has ended must
     hand in their next one; the others' actions keep running.
   - A 10 s wait and a 150 ms click therefore interleave as they would in real time. The match just never runs
     ahead of a seat that owes an action.
   - The 150 ms pace is game time in `stepped` and wall-clock time in `real`.
   - The log records each action with its seat and its start time in game time. Replay feeds the same log.
2. **Seats attach by explicit address and token** on every one-shot command (see G8). There is no state file.
   MCP tools take the same two arguments.
3. **A destroyed seat unit is data.** The kit's `roster` entry may carry `respawn: { after }` in seconds.
   - With it, the host spawns a fresh unit of the same kind at that seat's start point and re-binds the seat.
     The engine does this, so teams never edit the engine.
   - Without it, the seat is out. It may still `look` as a watcher, and it stops counting as live for the
     stepped clock.
   - The demo uses a respawn on one roster unit, so the dry run exercises it.
4. **3D kits use metres.**
   - On a geometry map, kind `size` becomes `{ w, d, h }` in metres (each 0.2 to 20).
   - Points (`at`, `towards`, seat starts) are `{ x, y }` in metres.
   - `checkKit` checks each space's own units and converts to px at the seam (`PX_PER_METRE`).
   - Tile kits are unchanged.
5. **The lounge opens a 3D folder game when its `game.json` passes the engine's map and kit validators, and the
   folder holds the starter's files.** The `base: 'arena-3d'` marker only chooses which checks to run. The
   validators are the real gate, so faking the marker gains nothing.
   - Single-player `enter` also opens these games, as a match with one seat.
   - Any other 3D map is still refused, with the reason pointing at the base.
6. **Team code is trusted project code.**
   - The match host imports `systems/*.js` and `hud.js` as they are, with no restricted environment. Agents
     already run arbitrary commands in their own sandbox.
   - The match log hashes the kit and those files, and a replay with changed files says so.
   - The README rules: use `ctx.rng`, never `Math.random`, `Date` or wall-clock time; change the world only
     through effects.
   - The determinism test catches a system that breaks this.
7. **Score is shared, and the goal is the team's.**
   - Score, win and lose belong to the whole match.
   - `@actor` means the acting seat's unit inside a verb only. The checker refuses `@actor` in `start`, `when`
     and system-run effects, with a reason.
   - The match log records per-seat counts (actions, damage dealt, units lost) for the team to read afterwards.
8. **Seat commands go through Play Engine intents.**
   - A click on a thing becomes a Play Engine interact intent, and a click on the ground becomes a move intent.
     Moves reach the GeometrySpace through `space.moveTo`, so the `ActionSystem`'s move-to-interact path does
     the walking-into-range.
   - `UnitControls` is reused for selection and click-to-ray only.
   - `world3d.html` and `units3d.html` keep their current behaviour unchanged. The new path lives in the match
     host and `match3d.html`.

## Left to the builder

- File layout inside the engine for the new pieces, and the exact names, as long as they match the
  surrounding code.
- How the 3D page and the match host share code with `world3dPage.js` and `agent-seat.mjs`.
- The HTTP shapes of the match host, inside the verbs named above.
- The exact numbers in the demo kit.

## Calls I made (the Owner may overrule any)

- **A `stepped` clock by default for headless matches.** LLM agents take seconds per turn, so a real-time match
  would be decided by thinking speed, not play.
- **A loopback match host.** One shared match for several agent processes needs one owner of the simulation.
  It is opt-in and ends with its match.
- **A symlinked engine instead of a copied engine.** Fixes to the engine reach every game, and teams can't
  drift onto a private engine fork.
- **Left click on a thing does its default verb,** the same as the 2D games. Right drag stays orbit.
- **The demo is neutral ("beacon", "walker"),** so the team's goblin design is theirs.
- **Six seats at most,** since round 1's team was six.

## Addendum 2026-11-05 (evening): building, team resources, towers and feedback

The Owner asked how building, resources, requirement stats and towers look, and how an agent gets a "return feel"
from them. Building already works as data (a verb on a build spot: conditions, take, spawn, remove). Three general
pieces are added, approved by the Owner ("lets do it"):

1. **News and events in `look()`.** `news`: the last 6 kit `say` lines (a banner every player sees). `events`: the
   last 8 happenings this seat could know, as names and numbers only: hits its own unit dealt or took, things
   destroyed or spawned that are in its view, its unit going down and coming back, stock changes. Never
   coordinates, never other seats' private state. Events never feed the simulation.
2. **Team stock.** A kit `stock` section of shared team resources (`{ gold: { start, max, label } }`), effects
   `gain` / `spend` (spend never goes below 0), a condition `{ stock: <name>, atLeast | below: n }`, automatic HUD
   lines, and a goal form `{ stock: { <name>: n } }` that matches accept. Works anywhere (start, routines, `when`,
   verbs) because it belongs to the team, not a unit.
3. **Built-in guards.** A kind field `guards: { at: <tag>, range, every, damage }` (range in metres on geometry
   kits): every `every` seconds of game time a living guard thing damages the nearest living thing with that tag
   in range (ties by id). Towers, goblin archers and auras are data. Hits appear as events.

The arena-3d starter shows all three: walkers drop gold when destroyed, build spots offer `build tower` for 5 gold,
towers guard against walkers, and the README explains them.
