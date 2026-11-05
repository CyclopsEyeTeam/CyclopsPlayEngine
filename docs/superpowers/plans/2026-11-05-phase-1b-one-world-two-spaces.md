# Phase 1b part 1: One World, Two Spaces. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move EtheralEngine's proven 3D World (geometry rooms, click-freely movement, units mode, player-standard
agent controls) into the Play Engine behind one spatial seam. Every existing tile game must play unchanged, and a
3D proof room must play by clicking inside the Play Engine.

**Architecture:**
- **Two spaces behind one seam.** `world.space` is the one spatial seam. Tile worlds get a `TileSpace` that wraps
  today's World methods, and their movement path is untouched. Geometry worlds get a `GeometrySpace`, which owns
  an internal Ethereal World and engine. It keeps one Ethereal body per Play Engine mover, moves bodies with the
  click-freely mover, and writes positions back in px.
- **The ported code stays in metres.** It is copied in nearly verbatim, keeps its own frame (metres, x / z ground,
  y up) and its own gate. Conversion happens only at the space boundary, in `spaceScale.js`.

**Tech Stack:** plain ES modules, hand-written WebGL1, Node ≥ 22 built-ins for headless tests, no npm, no build.

**Spec:** `docs/superpowers/specs/2026-11-04-world-3d-base-design.md` (Phase 1b, and the Addendum 2026-11-05).

Paths below are relative to the repository root `/home/fluffy/Documents/cyclopsplayengine`. `E/` means
`cyclops-play-engine-integrity-v0.1/cyclops-engine/`.

## Global Constraints

- **Workspace:** work in a worktree on the scratch SSD: `git worktree add -b world-3d /media/fluffy/Scratch/playengine-world-3d main`.
  Commit only files you changed. Never stash, reset or switch branches in `/home/fluffy/Documents/cyclopsplayengine`.
- **Commit trailer:** every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **No dependencies:** plain ES modules, no npm, no build step, hand-written WebGL.
- **Tile worlds unchanged:** the tile movement path must stay bit-identical. `E/validation/r3-movement-reference.golden.json`
  must still match, and the browser gate `E/validation/all.html` must show the same checks as before the branch.
  The 2026-11-05 baseline is 68 pages and 2996 checks, with one known failure (ziloplayer-integration timeout).
  Record the real baseline in Task 1 before changing anything.
- **Invariants that stand** (see `E/CYCLOPS-HANDOFF.md`, "Do not break"; only "World state stays 2D" is retired):
  - input never waits on expression;
  - one Observation per real occurrence;
  - the World holds no colours, particles, sounds or screen effects;
  - authored definitions are consumed as-is;
  - STOP disposes the whole play stack;
  - world moments never touch Intent, Actions or Movement targets.
- **`?v=` imports:** many imports carry `?v=<tag>` cache-bust queries, and a module imported under two different
  query strings is two different module instances. When you change a module that importers load with `?v=`,
  change the tag in every importer to the same new value (`grep -rn "<Module>.js" E/src E/validation lounge`).
- **One unit conversion:** `PX_PER_METRE = 32` (1 m = 1 tile = 32 px). Play Engine `position.x` / `position.y` are
  the ground plane in px, and `position.z` is the feet height in px. Ethereal metres (x, z ground; y up) never
  appear outside `E/src/space/`.
- **The lounge door contract** (`lounge/door.json`, `lounge/DOOR-CONTRACT.md`) is public. No reply shape changes in
  this plan.
- **Ethereal's laws stay fixed:** never an illegal pose, left/right symmetry, exact replay. The ported gate must pass
  with the same count as EtheralEngine master `b50c7de`: `Done. Pass: 882, Fail: 0`.

## Review Focus

1. Every existing tile map and kit game loads and plays exactly as before. Pinned by the golden file and the browser
   gate (Task 3, Task 7).
2. An entity spawned mid-play in a geometry world (the kit `spawn` effect, the `spawnEntity` effect) gets a body and
   walks. Tested in Task 4.
3. A move to a point inside a solid or outside the room in a geometry world is refused cleanly. The mover stops, the
   ActionSystem's approach fails within its 8 s limit, and nothing hangs. Tested in Task 4.
4. Removing an entity with a live route removes its body, and no update touches it afterwards. Tested in Task 4.
5. Saving and reloading a geometry map keeps the room byte-for-byte (`JSON.stringify` equal). Tested in Task 5.

---

### Task 1: Port EtheralEngine into the Play Engine with its gate green

**Files:**
- Create `E/src/space/geometry/`: a copy of EtheralEngine `engine/*.js` (every module, `rendering/` included).
- Create `E/src/space/geometry/content/`: a copy of EtheralEngine `game/content.js`, `game/interactions.js` and
  `game/migrate.js`.
- Create `E/src/space/geometry/rooms/`: a copy of EtheralEngine `game/maps/*.json`.
- Create `E/src/space/geometry/units-page.js` (from EtheralEngine `game/units.js`) and `E/units3d.html`
  (from EtheralEngine `units.html`).
- Create `E/validation/geometry/`: a copy of EtheralEngine `validation/*` (run.mjs, click-proofs.js, units.js, the
  tests, fixtures). Copy the two root captures `ethereal-capture-room-proving-ground-{54,256}.json` and any other
  file `run.mjs` reads into `E/validation/geometry/captures/`.
- Create `E/src/space/geometry/PROVENANCE.md`: the source repo, commit `b50c7de`, and the copy date.

**Interfaces:**
- Produces the geometry modules at their new paths. Later tasks import, for example,
  `E/src/space/geometry/world.js` (`World`), `input.js` (`InputSystem`, `screenRay`, `resolveWorldHit`,
  `CLICK_MARGIN`), `units.js` (`createUnitMover`, `UnitControls`, `formationSlots`, `standable`), `engine.js`
  (`Engine`), `serializer.js` (`buildWorldFromMapData`), `content/content.js` (`registerGameContent`,
  `createPlayer`, `makeSurfaceRegistry`).

- [ ] **Step 1: Record the baselines before any change.** In the worktree, serve `E/` (`python3 -m http.server 8790`
  from `E/`), open `/validation/all.html`, and write the page and check counts and the failure list to
  `E/docs/world-3d-baseline.md`. Run `cd cyclops-play-engine-integrity-v0.1 && node --test lounge/tests/*.test.mjs`
  and record that too.
- [ ] **Step 2: Copy the files** listed above. Change only import paths (`../game/` becomes `./content/` or
  `../content/`, map and capture paths follow). No other edits.
- [ ] **Step 3: Run the ported gate.** Run `node E/validation/geometry/run.mjs`. Expected: `Done. Pass: 882, Fail: 0`.
  Then run `node --test E/validation/geometry/click-proofs.test.mjs E/validation/geometry/units.test.mjs`.
  Expected: proofs 16/16 and units 17/17.
- [ ] **Step 4: Check the page.** Open `/units3d.html?room=room-units`. It loads with 6 units, and
  `window.game.agent.look().units.length === 6`.
- [ ] **Step 5: Commit** `Port EtheralEngine b50c7de into src/space/geometry with its gate`.

### Task 2: One unit conversion

**Files:**
- Create: `E/src/space/spaceScale.js`
- Test: `E/validation/space/spaceScale.test.mjs`

**Interfaces:**
- Produces:
  - `PX_PER_METRE = 32`.
  - `toMetres({x, y, z = 0}) -> {x: x/32, y: z/32, z: y/32}`: Play Engine px (ground x, ground y, feet height z) to
    the Ethereal frame (x, up y, ground z).
  - `toPx({x, y, z}) -> {x: x*32, y: z*32, z: y*32}`.
  - `pxToM(n)`, `mToPx(n)`.

- [ ] **Step 1: Write the failing test.** Round trip: `toPx(toMetres(p))` deep-equals `p` for
  `p = {x: 96, y: -64, z: 16}`. Also `toMetres({x: 32, y: 64})` deep-equals `{x: 1, y: 0, z: 2}`, and
  `pxToM(48) === 1.5`.
- [ ] **Step 2: Run it to see it fail.** Run `node --test E/validation/space/spaceScale.test.mjs`. Expected: it
  fails, because the module is missing.
- [ ] **Step 3: Implement** `spaceScale.js`. Its header comment states the frames and that this is the only place
  they meet.
- [ ] **Step 4: Run it again.** Expected: it passes.
- [ ] **Step 5: Commit.**

### Task 3: The seam: `world.space` with a TileSpace, tile movement untouched

**Files:**
- Create: `E/src/space/TileSpace.js`
- Modify: `E/src/world/World.js`. In the constructor, set `this.space = new TileSpace(this)`. In `spawnEntity` and
  `removeEntity`, add `this.space.attach?.(entity)` and `this.space.detach?.(entity.id)`.
- Modify: `E/src/movement/MovementSystem.js`.
  - Add a `space` field (default `null`).
  - `moveTo`, `stop`, `isMoving` and `update` delegate to `this.space` when it is set.
  - Otherwise every existing statement runs exactly as today.
- Modify: `E/src/engine/Engine.js`. In the constructor, add `if (world.space?.ownsMovement) this.movementSystem.space = world.space;`.
- Bump `?v=` tags for World.js, MovementSystem.js and Engine.js in every importer (see Global Constraints).
- Test: `E/validation/space/tileSpace.test.mjs`

**Interfaces:**
- Produces the space contract, documented in the TileSpace.js header. GeometrySpace in Task 4 implements the same
  contract:
  - `kind: 'tiles' | 'geometry'`
  - `ownsMovement: boolean`. False for tiles.
  - `isWalkable(x, y, ignoreEntityId = null) -> boolean`, in ground px. For tiles this is `world.isWalkable`.
  - `heightOf(entity) -> number`: feet height in px. For tiles it is always 0.
  - Only when `ownsMovement` is true:
    - `attach(entity)` and `detach(entityId)`;
    - `moveTo(entity, {x, y}, {arrivalRadius}) -> boolean` (accepted);
    - `stop(entity)`;
    - `isMoving(entity) -> boolean`;
    - `update(dt)`;
    - `takeOutcomes() -> []`.

- [ ] **Step 1: Write the failing test.**
  - A tile World built with `buildWorldFromMapData` from `E/src/content/seed/canvas.map.json` has
    `world.space.kind === 'tiles'`, `ownsMovement === false`, and `isWalkable` equals `world.isWalkable` on a 10×10
    px grid of samples.
  - A fresh `Engine(world)` leaves `engine.movementSystem.space === null`.
  - Load the engine modules the way `lounge/headless.mjs` does if browser globals are needed.
- [ ] **Step 2: Run it to see it fail.** Run `node --test E/validation/space/tileSpace.test.mjs`. Expected: it fails.
- [ ] **Step 3: Implement** TileSpace and the delegation above.
- [ ] **Step 4: Run it again, and the lounge tests.** Expected: tileSpace passes. Then run
  `cd cyclops-play-engine-integrity-v0.1 && node --test lounge/tests/*.test.mjs`. Expected: the Task 1 baseline.
- [ ] **Step 5: Run the browser gate.** Open `/validation/all.html`. Expected: exactly the Task 1 baseline, with the
  R3 golden pages passing.
- [ ] **Step 6: Commit.**

### Task 4: GeometrySpace: Play Engine movement in 3D

**Files:**
- Create: `E/src/space/GeometrySpace.js`
- Test: `E/validation/space/geometrySpace.test.mjs`

**Interfaces:**
- Consumes the Task 1 geometry modules, Task 2 `spaceScale`, and the Task 3 contract.
- Produces `class GeometrySpace`:
  - `constructor(room, world)`. `room` is an Ethereal V2 room (as in `rooms/*.json`). Build the internal Ethereal
    world with `buildWorldFromMapData(room, …, createPlayer)`. Drop the internal `player` body: bodies come only from
    `attach`.
  - `kind = 'geometry'`, `ownsMovement = true`.
  - `attach(entity)`:
    - only for entities with `components.movement`;
    - creates an internal body `createPlayer(...)` with `id = entity.id`, placed from `toMetres(entity.position)`;
    - snaps the feet to `resolveSupport`;
    - gives the body its own `createUnitMover`, with `projectMode 'local'`.
  - `detach(id)`: removes the body and its mover.
  - `moveTo(entity, {x, y}, {arrivalRadius = 2})`:
    - sets the mover's `arrivalRadiusOverride = pxToM(arrivalRadius)`;
    - calls `mover._resolveClick` with a straight-down ray from `room.space.height + 1` onto `toMetres({x, y})`;
    - returns `mover.lastResolvedDestination !== null`.
  - `stop(entity)`: clears the route and sets a `cancel` intent.
  - `isMoving(entity)`: true when the body has `movement.target` or a live route.
  - `update(dt)`:
    1. every mover's `update()`;
    2. the internal `engine.update(dt)`;
    3. for each body, write `entity.position = {..., ...toPx(body feet point)}`, the body's position less its half
       height.
  - `isWalkable(x, y)`: support resolves under `toMetres({x, y})`, and a default body pose is free there.
  - `heightOf(entity)`: the attached body's feet height in px, else 0.
  - `takeOutcomes()`: returns `[]`. ARRIVED and BLOCKED for geometry bodies is a later step, and the header says so.
  - `bodies()`: the internal bodies, for the debug view only.
  - Read-only getters `internalWorld`, `internalEngine` and `mover(id)`. The 3D page and the units controls drive these (Task 6).

- [ ] **Step 1: Write the failing tests** (use Play Engine `World`, `Engine`, `IntentSystem` and `ActionSystem`, all
  real):
  - `walk to a point`:
    - player at `toPx` of `(0, 0.85 feet 0, -6)` in `room-click-proofs`;
    - `intentSystem.setIntent(player.id, {type: 'move', position: toPx-ground of (2.5, -2)})`;
    - step 600 × 1/60;
    - it ends within `mToPx(0.15)` px of the goal, with 0 ticks where the internal body pose is not free.
  - `the click-freely proofs through Play Engine intents`: for each of `ledge-tip`, `ledge-tip-mirrored`,
    `ledge-slant-wedge` and `pillar-circle` in `E/validation/geometry/click-proofs.js`, send each click as a Play
    Engine `move` intent in px. Expect 0 clip ticks, and every clear click ending within `mToPx(0.15)` of its target.
  - `walk into range`:
    - a target entity on the far side of the pillar, with an interaction of `range: 48` (1.5 m);
    - an `interact` intent completes, and the actor never clips;
    - this is the ActionSystem's `_beginInteractIntent`, unchanged.
  - `refused move` (Review Focus 3): a move into the `pillar` interior returns false, the actor does not move, and an
    `interact` on a target sealed inside a solid fails within 8 s of sim time.
  - `spawned mid-play walks` (Review Focus 2): an entity with `movement` spawned with `world.spawnEntity` after the
    Engine exists walks to a point.
  - `removed with a live route` (Review Focus 4): remove a walking entity, step 120 ticks, no throw, and
    `space.bodies()` no longer has it.
- [ ] **Step 2: Run them to see them fail.** Run `node --test E/validation/space/geometrySpace.test.mjs`. Expected:
  they fail, because the module is missing.
- [ ] **Step 3: Implement** `GeometrySpace`.
- [ ] **Step 4: Run them again.** Expected: they all pass. Also re-run `node E/validation/geometry/run.mjs`: 882/0.
- [ ] **Step 5: Commit.**

### Task 5: Geometry maps as ordinary MapData

**Files:**
- Modify: `E/src/content/MapSerializer.js`.
  - `buildWorldFromMapData`: when `mapData.space?.kind === 'geometry'`, construct the World sized to the room
    footprint's bounding box in tiles, with `ceil` metres and every tile `stone`. Then set
    `world.space = new GeometrySpace(mapData.space.room, world)`, and only then spawn the entities, so
    `attach` runs.
  - `serializeWorld`: writes `space` back as the same authored object, held by reference (`world.spaceDefinition`).
- Modify: `E/src/content/AuthoringReferenceValidator.js`. Accept the `space` key. An unknown `space.kind` is an
  issue `{code: 'unknown-space-kind', path: 'space.kind'}`.
- Create the seed maps:
  - `E/src/content/seed/proof-room-3d.map.json`: `room-click-proofs` as `space.room`, the player spawn in px, no
    entities.
  - `E/src/content/seed/units-room-3d.map.json`: `room-units`, with the five units as entities of a new content
    kind `unit3d` (movement component, speed in px/s = 3.2 × 32).
- Register `unit3d` in `E/src/content/entities.js`, following the existing `registerEntityDefinition` pattern.
- Bump `?v=` tags for the changed modules.
- Test: `E/validation/space/geometryMap.test.mjs`

- [ ] **Step 1: Write the failing tests.**
  - `proof-room-3d` loads, `world.space.kind === 'geometry'`, and the player has a body.
  - **Round trip (Review Focus 5):** `JSON.stringify(serializeWorld(world).space) === JSON.stringify(mapData.space)`.
    A save, reload and save again produces an identical second save.
  - `canvas.map.json` still loads as tiles.
  - The validator flags `{space: {kind: 'voxels'}}` with `unknown-space-kind`, and passes both seeds.
- [ ] **Step 2: Run them to see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them again, and the lounge tests.** Expected: they pass, and the lounge matches the baseline.
- [ ] **Step 5: Commit.**

### Task 6: A 3D debug view inside the Play Engine, with units and agent controls

**Files:**
- Create: `E/world3d.html` and `E/src/space/world3dPage.js`.
  - The page loads `?map=<seed id>` from `E/src/content/seed/<id>.map.json` through `buildWorldFromMapData` and a
    Play Engine `Engine`.
  - It draws `world.space`'s internal world with the ported `WebGLRenderer` and `Camera` (`UNITS_CAMERA_OFFSET`).
  - Input:
    - **one actor** (no units): a left click is a Play Engine `move` intent to the clicked ground point, in px via
      `toPx`;
    - **several actors:** the ported `UnitControls`, driven over the space's internal world, engine and movers.
  - The agent controls (`window.game.agent`) come from `units-page.js`'s `makeAgent`, extracted to
    `E/src/space/geometry/agent.js` so both pages share it.
- Modify: `E/src/space/geometry/units-page.js`, to import `makeAgent` from `agent.js`.

**Interfaces:**
- Consumes Task 4 `GeometrySpace` (`bodies()`, and its internal `world`, `engine` and `mover(id)` exposed as
  read-only getters for this page) and the Task 5 seeds.

- [ ] **Step 1: Check the single-actor seed.** Open `/world3d.html?map=proof-room-3d`. A ground click moves the
  player round the pillar. The click-freely proofs already cover the movement (Task 4); this step checks the
  wiring.
- [ ] **Step 2: Check the units seed through the agent.** Open `/world3d.html?map=units-room-3d`. In the console:
  `await game.agent.drag(...)` over all units, then `await game.agent.click(...)` beyond the pillar, then
  `look()`. Expected: all six are moving, and `window.game` has only `agent`.
- [ ] **Step 3: Add a Node test**, `E/validation/space/agentSeat.test.mjs`: it runs `lab/agent-seat.mjs`'s scripted
  session against the ported modules (copy the seat to `E/src/space/geometry/agent-seat.mjs`). Expected: 0 clip
  ticks.
- [ ] **Step 4: Commit.**

### Task 7: Compatibility pass and docs

**Files:**
- Modify: `E/CYCLOPS-ARCHITECTURE.md`. Add a section "Spaces: tile and geometry", covering the seam contract, the
  units, `space` in MapData and where the ported code lives.
- Modify: `E/CYCLOPS-HANDOFF.md`. Mark "World state stays 2D" as retired (spec 2026-11-04) and add the new invariant:
  "tile movement path unchanged; geometry bodies move only through GeometrySpace".
- Modify: `E/src/content/creations.json`. Add `proof-room-3d` and `units-room-3d` entries with
  `entry: 'world3d.html'` and `status` matching the existing draft entries.
- Separate repo: in EtheralEngine `README.md`, add a top line "Frozen 2026-11-05: moved into the Cyclops Play Engine
  (`src/space/geometry`); this repository is the archive." Commit it on EtheralEngine master.

- [ ] **Step 0: Check expressions on a 3D World.** Open `/map.html` and run
  `__cyclopsMap.loadMap(<the proof-room-3d map>)`. The top-down renderer draws the stone floor and the player at its
  ground position, with no console errors. PLAY then STOP leaves the editor World untouched. (The spec says existing
  expressions keep running by reading ground position.)
- [ ] **Step 1: Run every gate on the branch head.** Expected:
  - `node E/validation/geometry/run.mjs`: 882/0;
  - `node --test E/validation/space/*.test.mjs E/validation/geometry/*.test.mjs`: all pass;
  - the lounge tests: the baseline;
  - `/validation/all.html`: the baseline.
- [ ] **Step 2: Write the docs** above.
- [ ] **Step 3: Commit.** Then finish with superpowers:finishing-a-development-branch. The Owner decides the merge.

## After this plan

1b part 2 is its own plan, written once this lands. It extends the Play Kit:
- **kinds:** a `body` in metres and an `asset` reference;
- **`when` triggers:** enters-area, timer, interaction-completed, state-changed;
- **effects:** `move`, `win`/`lose` and `set` (variables);
- **unit types** for units mode.

After that come the geometry map maker (growing from the Map editor), unit-to-unit avoidance, and ARRIVED/BLOCKED
outcomes for geometry bodies.
