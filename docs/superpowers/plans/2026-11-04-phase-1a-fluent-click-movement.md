# Phase 1a — Fluent Click Movement (EtherealEngine) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Short, sensible clicks in EtherealEngine always move the character, which shuffles round whatever is in the way without ever clipping. Genuinely impossible clicks show a visible "can't go there".

**Architecture:** The work is test-first, driven by a shared proof harness (`validation/click-proofs.js`). The harness plays human-like click sessions through the real click path (`InputSystem._resolveClick`) and measures clip ticks and dead clicks. First a proof room and the Owner's ledge-tip case are pinned red. Then the refusals are diagnosed against the recorded captures. After that, a cylinder solid is added, the click path is fixed until every proof is green, and the proofs join the gate.

**Tech Stack:** Plain ES modules and Node's built-in `node:test`. No npm, no build step, hand-written WebGL.

**Spec:** `/home/fluffy/Documents/cyclopsplayengine/docs/superpowers/specs/2026-11-04-world-3d-base-design.md` (Phase 1a, approved 2026-11-04). Phase 1b, moving the World into the Play Engine, gets its own plan once this plan's proofs pass. It lives in another repository and depends on the movement code this plan produces.

**Repository:** `/home/fluffy/Documents/EtheralEngine` (folder spelled "Etheral"). Work in place on its current branch.

## Global Constraints

- Other sessions share this folder. Commit only the files you changed and never stash, reset or switch branches. Leave the uncommitted `TXT.txt`, `agentnote.md`, `docs/spatial-map-rnd.md`, `lab/spatial-map-probe.mjs` and `lab/spatial-map-out/` untouched, except for the dated re-record log that Task 4 appends to `agentnote.md`.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- The gate is `node validation/run.mjs`. It passes 820/820 today. After every task, either the gate passes in full or each changed check is re-recorded under the rule below.
- The re-record rule (from the spec): checks that are laws stay fixed. These include never an illegal pose, left/right symmetry and exact replay determinism. A recorded outcome that a real fix changes, such as a frozen pose or a verdict count, may be re-recorded. Each re-record gets an entry in `agentnote.md` under `## Re-recorded under "click freely" (2026-11-04)`, with the check name, the old value, the new value and a one-line reason.
- The Owner's "click freely" wins over Ethereal's research rules ("not pathfinding", "no fitted constants") where they conflict. Record each such override in the same `agentnote.md` section.
- "Short, sensible click" means a click within **6 m** of the actor. Long-range pathfinding (mazes, the long way round) is out of scope.
- A **clear target** is a clicked ground point where the actor's body fits: support resolves under it and `world.isPoseFree(player, {x, y: supportY + halfH, z})` is true.
- A **clip tick** is any simulation tick where `world.isPoseFree(player, player.transform.position)` is false.
- A **dead click** is a click on a clear target within 6 m where the actor does not end within **0.15 m** of the target after coming to rest. A **visible refusal** fires only for targets that are not clear.

## Review Focus

1. **Clicks in quick succession:** a person clicks again before the character arrives. The latest click wins, nothing clips, and the character must not freeze between clicks. Pinned by `rapid session` in Task 1.
2. **The click ray hits a solid's top or side:** the camera ray first strikes a low wall's top instead of the floor beside it. The character should go where the person aimed. Pinned by `slanted-ray tip click` in Task 1 (proof clicks use a slanted camera ray, never a vertical one).
3. **Click inside a solid's body margin:** a click lands 0.1–0.3 m from a wall face, where the body cannot fit. The character should go to the nearest spot it fits next to that point, not refuse. Pinned by `near-face click resolves` in Task 4.
4. **Mirror-image layouts:** the same case flipped left/right must behave identically. Pinned by `ledge-tip mirrored` in Task 1.
5. **Clicks on the far side of a long wall** that are clear but beyond the short-range reach. These must not hang the click handler. They either move or refuse visibly within the click-time budget. Pinned by `far-side bounded` in Task 4.

---

### Task 1: Proof room, proof harness, red proofs

**Files:**
- Create: `game/maps/room-click-proofs.json`
- Create: `validation/click-proofs.js`
- Create: `validation/click-proofs.test.mjs`

**Interfaces:**
- Produces, in `validation/click-proofs.js`:
  - `freshRoom(doc) -> { world, player, engine, input }`. This is the same wiring as `fresh()` in `lab/projection-v1-tests.mjs:33`.
  - `CAMERA_OFFSET = { x: 0, y: 10.75, z: 3.6 }`
  - `clickGround(input, x, z, offset = CAMERA_OFFSET)` fires one `_resolveClick` with a ray from `{x,z}+offset` toward `{x, 0, z}`, with rect `960x600`.
  - `isClearTarget(world, player, x, z) -> boolean`
  - `humanJitter(seed, points, jitter = 0.15) -> [{x,z}]` uses mulberry32, as in `lab/make-capture.mjs`.
  - `runSession(ctx, start, clicks, { restBetween = true, ticks = 600, rapidTicks = [20, 45], seed = 1 }) -> { clicks: [{ target, clear, accepted, reason, end, dead }], clipTicks, deadClicks, refusedClear }`. Place the actor with a pose like `setPose` in `lab/projection-v1-tests.mjs:55`. Count clip ticks on every tick.
  - `PROOFS: { [name]: { room, start, clicks, rapid? } }` contains `ledge-tip`, `ledge-tip-mirrored`, `ledge-slant-wedge` and `rapid-tip`. Task 3 adds `pillar-circle`.

- [ ] **Step 1: Author `room-click-proofs.json`.** Use `formatVersion` and the surfaces from `room-proving-ground.json`. Set the footprint to `[[-10,-8],[10,-8],[10,8],[-10,8]]` and `playerSpawn` to `{x:0, y:0.85, z:-6}`. Add these solids:
  - `ledge-angled`: a box at `(-5, 0.5, 0)` with size `{x:6, y:1, z:0.3}` and yaw `0.6109` (35°). This is the Owner's sketch: a long, thin, slanted ledge.
  - `ledge-wedge`: a wedge at `(4, 0.5, -3)` with size `{x:4, y:1, z:3}`, slope `{axis:'x', lowTop:0, highTop:1}` and yaw `0.5236`.

  Check that it loads with `buildWorldFromMapData`.
- [ ] **Step 2: Write `validation/click-proofs.js`** with the interface above. Proof click lists are set in code:
  - **`ledge-tip`:** let T be the tip of `ledge-angled`, its +x end along its yaw. Start at T + 0.55 along the axis + 0.3 on side A. The first click is at T − 0.2 along the axis + 0.6 on side B, mirroring the Owner's sketch. Then 11 `humanJitter(7, …)` clicks alternate sides within 0.4–1.5 m of T.
  - **`ledge-tip-mirrored`:** the same session reflected across the ledge axis.
  - **`ledge-slant-wedge`:** 10 clicks onto the wedge's upper surface and its side edge from approach angles 20°–60° off the slope axis, all within 6 m.
  - **`rapid-tip`:** the `ledge-tip` clicks with `restBetween: false`.
- [ ] **Step 3: Write `validation/click-proofs.test.mjs`.**
  ```js
  for (const name of ['ledge-tip', 'ledge-tip-mirrored', 'ledge-slant-wedge']) test(name, () => {
    const r = runSession(freshRoom(ROOM), PROOFS[name].start, PROOFS[name].clicks);
    assert.equal(r.clipTicks, 0); assert.equal(r.deadClicks, 0); assert.equal(r.refusedClear, 0);
  });
  test('slanted-ray tip click', () => { /* first ledge-tip click alone: accepted, ends within 0.15 m */ });
  test('ledge-tip mirrored', () => { /* per-click end positions of mirrored == reflected originals within 1e-6 */ });
  test('rapid session', () => { const r = runSession(..., PROOFS['rapid-tip'].clicks, { restBetween: false });
    assert.equal(r.clipTicks, 0); assert.equal(r.refusedClear, 0); });
  ```
- [ ] **Step 4: Run** `node --test validation/click-proofs.test.mjs`. Expected: `ledge-tip` FAILS with deadClicks ≥ 1 (the Owner's failure reproduced). Record the actual counts per proof in the commit message. If `ledge-tip` passes, the case is not yet reproduced. Tighten the start toward the tip (the Owner says real cases are tighter) until it fails, and keep the failing geometry.
- [ ] **Step 5: Commit** `test: click-freely proof room and harness (red: ledge-tip reproduces Owner's dead click)`.

### Task 2: Diagnose every refusal (no behaviour change)

**Files:**
- Create: `lab/diagnose-clicks.mjs`
- Create: `docs/click-diagnosis.md`

**Interfaces:**
- Consumes: `PROOFS`, `runSession`, `isClearTarget` (Task 1). Also the capture records in `ethereal-capture-room-proving-ground-54.json` and `-256.json` (version 1, with `header.actorStart` and `clicks[].ray`). Replay them through `_resolveClick` the same way `lab/replay-capture.mjs` does.

- [ ] **Step 1: Write `lab/diagnose-clicks.mjs`.** For every click in every proof and both captures, record:
  - the outcome: `ok`, or `input.lastInvalidClickReason` (`no-ground`, `unreachable` or `collapsed`);
  - whether the target is clear;
  - the hit source;
  - the nearest solid's id and kind;
  - whether `direct.exact` is set;
  - whether `resolveLocalDetour` and `resolveTangentGraphFallback` returned anything.

  Write a summary table and every dead click to `docs/click-diagnosis.md`.
- [ ] **Step 2: Run** `node lab/diagnose-clicks.mjs`. Expected: it writes the doc and the gate is unchanged (`node validation/run.mjs` reports 820 passes).
- [ ] **Step 3: Check the known suspects and state a yes/no verdict for each in the doc, with click counts:**
  - (a) `engine/world.js:357` `_routeCandidateFrames` skips every non-box solid, so wedges get no detour.
  - (b) The `collapsed` refusal at `engine/input.js:1024` fires on clear targets.
  - (c) The `unreachable` refusal at `engine/input.js:921` fires on clear targets.
  - (d) Single-envelope detours fail at a thin wall's tip because the entry and exit tangents don't march exactly.
  - (e) The ray hits a solid's top or side instead of the floor the person aimed at.
- [ ] **Step 4: Commit** `docs: click refusal diagnosis against proofs and captures`.

### Task 3: Cylinder solid and the pillar proof

**Files:**
- Modify: `engine/serializer.js` (kind validation, about lines 89–140; solid output, about line 267)
- Modify: `engine/geometry.js` (support, top, ray-top and segment-distance functions)
- Modify: `engine/world.js` (`isPoseFree:544`, `_routeCandidateFrames:353`, `_envelopeRoute:384`)
- Modify: `engine/rendering/webgl.js` (a mesh next to `wedgeMesh:78`)
- Modify: `game/maps/room-click-proofs.json`, `validation/click-proofs.js`, `validation/click-proofs.test.mjs`, `validation/run.mjs`

**Interfaces:**
- Authored form: `{ id, kind: 'cylinder', transform, size: {x: diameter, y: height, z: diameter}, surfaceId }`. `size.x` must equal `size.z`. `slope` is not allowed on a cylinder.
- Produces:
  - `distanceSquaredSegmentToCylinder(x, z, y0, y1, solid) -> number` in geometry.js.
  - `solidTopAt` and `solidMaxTop` handle `'cylinder'`.
  - `rayHitTop` hits a cylinder's top disc.
  - Route frames carry `shape: 'box' | 'circle'`. A circle frame is `{ shape: 'circle', center, r }`.
- The builder chooses the circle envelope's construction, for example an exact arc or a polygon of 32 or more vertices.

- [ ] **Step 1: Write the failing gate checks in `validation/run.mjs`** in a new section, using `check(...)` style:
  - loader accepts a cylinder;
  - `expectLoadReject` rejects `size.x != size.z` with a message mentioning `cylinder`;
  - `expectLoadReject` rejects `slope` on a cylinder;
  - a pose with its centre at distance r + 0.30 from the axis is blocked and r + 0.40 is free (actor radius 0.35);
  - support on top at `y = top` inside the disc;
  - `rayHitTop` hits the disc;
  - `resolveLocalDetour` returns waypoints around a pillar placed on the direct line.
- [ ] **Step 2: Run the gate.** Expected: the new checks FAIL.
- [ ] **Step 3: Implement the cylinder** across the serializer, geometry, world and webgl (a 24-segment mesh). Support, collision and routing go through the same functions boxes use.
- [ ] **Step 4: Run the gate.** Expected: all pass.
- [ ] **Step 5: Add the pillar** `pillar` to the proof room: a cylinder at `(5, 1.5, 3)` with size `{x:1.2, y:3, z:1.2}`. Add the `pillar-circle` proof: 16 `humanJitter(11, …)` clicks at 1.0–1.6 m from the axis, stepping 45° round the pillar clockwise and then anticlockwise, with every third click on the opposite side (forcing the path round). Add the test with the same three assertions as Task 1, and expect it to FAIL until Task 4.
- [ ] **Step 6: Commit** `feat: cylinder solid (load, support, collision, routing, render) + pillar proof`.

### Task 4: Shuffle round, don't refuse (the fix)

**Files:**
- Modify: `engine/input.js` (`_resolveClick`, refusal exits at about lines 921 and 1024)
- Modify: `engine/world.js` (routing)
- Possibly modify: `engine/destination.js` (`resolveDestination`, which currently runs only under the lab flag)
- Modify: `validation/run.mjs` (re-records only, under the rule), `agentnote.md` (append the re-record and override log)
- Test: `validation/click-proofs.test.mjs`

**Interfaces:**
- Consumes: the diagnosis verdicts (Task 2) and the circle frames (Task 3).
- Produces: none new. The click path's contract becomes "a clear target within 6 m is never refused, and the character arrives at it without a clip tick".

The fix follows the diagnosis. Apply these in order, each one only if the diagnosis says it is a cause, and rerun the proofs after each:
1. Route frames include wedge and cylinder solids, not only boxes.
2. A **near-face click** (target not clear, within 0.5 m of a clear point) resolves to the nearest clear point. This is what `resolveDestination` method C does. Make it the click path's default, so it no longer runs only under the lab flag.
3. When the direct march, the envelope detour and the tangent graph all fail for a clear target within 6 m, add a **bounded short-range search**:
   - nodes are points on the actor-radius + `ROUTE_ENVELOPE_OFFSET` envelopes of solids within 6 m, sampled every `ROUTE_WAYPOINT_STEP`;
   - edges must pass `marchReachable`;
   - A* runs with a hard budget of **400 marches**.

   This overrides the "not a navmesh" rule (Owner's ruling). Log it in `agentnote.md`.
4. The `collapsed` and `unreachable` exits stay only for targets that are not clear, or are beyond reach after step 3. Task 5 makes them visible.

- [ ] **Step 1: Add the remaining failing tests:**
  - `near-face click resolves`: click 0.2 m from `ledge-angled`'s face; expect accepted and an end within 0.5 m of the click with `isClearTarget(end)`.
  - `far-side bounded`: a click 9 m away behind the long wall. `_resolveClick` returns in under 50 ms and either accepts or fires a refusal; it never throws.
- [ ] **Step 2: Run** `node --test validation/click-proofs.test.mjs`. Expected: `ledge-tip`, `pillar-circle` and the two new tests FAIL.
- [ ] **Step 3: Apply the fixes** in the order above, rerunning the proofs after each.
- [ ] **Step 4: Run** `node --test validation/click-proofs.test.mjs`. Expected: all pass.
- [ ] **Step 5: Run** `node validation/run.mjs` and `node --test lab/projection-v1-tests.mjs`. Expected: every check that is a law passes. Any recorded-outcome check that fails is re-recorded under the rule and logged in `agentnote.md`. A failure of a law check means the fix is wrong: go back to Step 3.
- [ ] **Step 6: Commit** `fix: clicks shuffle round obstacles instead of refusing (click freely)`, listing the re-recorded checks in the commit body.

### Task 5: Visible "can't go there"

**Files:**
- Modify: `engine/clickResponse.js` (`ClickPulseList.add`, pulse appearance)
- Modify: `engine/input.js` (refusal exits call `onClickRefused`)
- Modify: `game/main.js` (wire it up, about line 260)
- Modify: `engine/rendering/webgl.js` (draw refused pulses)
- Test: `validation/run.mjs` (new section)

**Interfaces:**
- Produces:
  - `ClickPulseList.add(hit, { refused = false } = {})`. The pulse record gains `refused`.
  - `InputSystem` option `onClickRefused(hit, reason)`, called exactly once per refusal exit that has a hit (not for `no-ground` with no hit).
  - A refused pulse draws in a warning colour, distinct from the accepted pulse, and shrinks instead of expanding.

- [ ] **Step 1: Write the failing checks:**
  - `add(hit, {refused:true}).refused === true`;
  - a refused click calls `onClickRefused` once with its reason;
  - an accepted click never calls it;
  - `onWorldHit` behaviour is unchanged.
- [ ] **Step 2: Run the gate.** Expected: the new checks FAIL.
- [ ] **Step 3: Implement it.** Make `main.js` route `onClickRefused` to `pulses.add(hit, { refused: true })`.
- [ ] **Step 4: Run the gate.** Expected: all pass.
- [ ] **Step 5: Commit** `feat: visible can't-go-there pulse for refused clicks`.

### Task 6: Proofs join the gate; captures clean

**Files:**
- Modify: `validation/run.mjs` (new section "Click freely proofs")
- Modify: `lab/replay-capture.mjs` (if needed, to report clip ticks and dead clicks per capture)
- Modify: `README.md` (one paragraph: the proof room, `?room=room-click-proofs`, and what "click freely" guarantees)

- [ ] **Step 1: Add a gate section** that imports `PROOFS` and `runSession`. Add one `check` per proof for `clipTicks === 0 && deadClicks === 0 && refusedClear === 0`.
- [ ] **Step 2: Replay both captures** with `node lab/replay-capture.mjs ethereal-capture-room-proving-ground-54.json` and the same for `-256.json`. Expected: zero clip ticks and zero refused clear targets in both. Rerun `node lab/diagnose-clicks.mjs` and confirm `docs/click-diagnosis.md` now reports zero dead clicks.
- [ ] **Step 3: Run** `node validation/run.mjs`. Expected: `Fail: 0`.
- [ ] **Step 4: Commit** `test: click-freely proofs join the gate; captures clean`.
- [ ] **Step 5: Owner feel test.** Ask the Owner to open the game with `?room=room-click-proofs` (and `?room=room-proving-ground`), click around the ledge tip and the pillar, and say whether it feels free. Phase 1a is done only on their yes. If they report a failing click, record it with `?capture=movement`, add it to `PROOFS`, and return to Task 4.
