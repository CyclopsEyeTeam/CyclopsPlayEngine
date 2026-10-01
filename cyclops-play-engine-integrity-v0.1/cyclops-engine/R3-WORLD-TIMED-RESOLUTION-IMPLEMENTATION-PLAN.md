# R3 — World-Timed Resolution: Gated Implementation Plan

Date: 2026-10-01. **Plan only. No code has been written.** This plan executes
`R3-WORLD-TIMED-RESOLUTION-IMPLEMENTATION-PROPOSAL.md` (Revision 2), which
holds every design decision. An approved implementation run should need **no
new architectural decision**. Where this plan and the proposal disagree, stop
and report: do not resolve the conflict silently. Uncommitted.

Paths are relative to `cyclops-play-engine-integrity-v0.1/cyclops-engine/`.

---

## 0. Gate discipline (binding on the implementation run)

```text
Gate A → STOP, report evidence, wait for review → Gate B → STOP, review → Gate C → STOP, review → Gate D → STOP
```

- One gate per review. Never implement ahead of an unreviewed gate.
- Do not commit between gates unless explicitly instructed.
- Each gate ends with an **evidence package** (§0.3) and a STOP.
- Any HARD STOP condition stops the run at that gate. Report it; do not design
  around it.
- Do not investigate or repair the PRE-EXISTING failures:
  - `perceptable-showcase-v0`: one pixel-threshold check;
  - `ziloplayer-integration`: aggregate timeout; 18 standalone failures in
    headless Chromium.

### 0.1 Run-start baseline (before Gate A edits)

1. `git status` must show only the documents from this R3 effort and the five
   game plans as untracked. No tracked changes.
2. Serve `cyclops-engine/` over HTTP. Port 8000 may be occupied; any free port
   works.
3. Run `validation/all.html` in Chromium. Record the suite count, the checks
   counted, and the failures.
4. Expected: **64 suites, 62 green, 2930 checks counted, 2 failures**
   (`perceptable-showcase-v0`, `ziloplayer-integration`), as recorded
   2026-10-01.

Any other difference: STOP and report before Gate A.

### 0.2 Harness conventions for the new pages

- Same format as the existing pages: `[PASS]` / `[FAIL]` lines, ending
  `Checks: N` and `Failures: N`.
- Each page is registered in `validation/all.js`.
- **Deterministic stepping.**
  - Headless checks construct `World` / `Engine` directly and call
    `engine.update(1/60)` themselves.
  - PlayMode-backed checks call `play.start()`, then `play.loop.stop()`, then
    step with `play.engine.update(1/60)`.
  - Nothing depends on `requestAnimationFrame` timing.
- **Fixtures are validation-local.**
  - Pages register test entity definitions via `registerEntityDefinition`
    (ids prefixed `r3-test-`) and add test interactions to the instance's
    `interactionSystem`.
  - No `src/content` file is added or changed by any gate.
- **Replay comparisons** drop ObservationSystem's wall-clock `timestamp`
  field. They compare `seq`, `momentId`, `subjectId`, `trigger`, `outcome`,
  `check`, `consequences`, `missingTargets`, `simStep` and `simTime`, plus
  runtime `serializeWorld` snapshots.
- **Non-default authored values** are used throughout: distances, `after`
  values, state names and positions.

### 0.3 Evidence package (every gate)

1. The gate page's result text, `Checks/Failures`.
2. The full `validation/all.html` result compared with §0.1: only the
   PRE-EXISTING failures are allowed, plus the new page(s) green.
3. `git diff --stat`, which must match the gate's file list exactly.
4. Static audits:
   - **game-word grep:**
     `grep -niE "dojo|strike|shell|sling|artiller|aquarium|fish|tank|lantern|marble|dodge"`
     over `src/world-moment/`, `src/engine/Engine.js`,
     `src/movement/MovementSystem.js` and `src/content/MapSerializer.js`
     returns **zero** hits;
   - the gate-specific audits below.
5. A short written statement: what was introduced, what remains unavailable,
   and any deviation.

### 0.4 Cache-tag rule (mechanical edits only)

The codebase pins module URLs with `?v=` tags. Rules for tag edits:
- A tag edit is allowed **only** on the Map PLAY runtime path, where an import
  points at a module this gate changed semantically, cascading upward to the
  importers of edited files.
- Zilo, the demo (`src/main.js`), `src/scene/main.js` and the visual-harness
  validation modules are **not** tag-edited. They never run R3 content.
- Import `RequirementEvaluator.js` **untagged**, exactly as
  `src/interaction/InteractionSystem.js:23` does, so both share one handler
  registry.

---

## GATE A — Scheduled Resolution Foundation

**Purpose:** prove the resolver itself (time trigger only) before Movement is
touched.

**Proof target:** the Dodge Dojo R3 case.

### A.1 Files

| Kind | File | Change |
|---|---|---|
| NEW | `src/world-moment/WorldMomentDefinition.js` | Pure `normalizeWorldMomentDefinitions(raw)`. Drops an invalid definition **as a whole** and warns. V1 outcome set: `changeEntityState`, `removeEntity`, and `armWorldMoment` with `after` only. Checks: `withinDistance{other, distance}` and `stateIn{states}`. |
| NEW | `src/world-moment/WorldMomentResolver.js` | The resolver. Registers `armWorldMoment` through `effectSystem.register`. Provides: the time trigger; the `on` trigger rejected as `trigger-unavailable`; `resolveStep(dt, outcomes)`; `dispose()`; `inspectPending()`; `getDiagnostics()`; an `observationSystem` slot; the private check adapter over `evaluateRequirement` (untagged import). |
| CHANGE | `src/engine/Engine.js` | Import the resolver; construct `this.worldMoments` after the EffectSystem; append `this.worldMoments.resolveStep(dt, [])` as the last simulation action before `lastSimTimestamp`. |
| CHANGE | `src/world/World.js` | `this.worldMomentDefinitions = null;` in the optional-authored-fields block (`:100-110`). Imported untagged everywhere, so no tag edits. |
| CHANGE | `src/content/MapSerializer.js` | Save with a **conditional spread** (`…(defs?.length ? { worldMomentDefinitions } : {})`), mirroring `:156-158`. Load with `world.worldMomentDefinitions = normalizeWorldMomentDefinitions(mapData.worldMomentDefinitions ?? null)`, mirroring `:237`. |
| CHANGE | `src/map/PlayMode.js` | After `this.observation = new ObservationSystem()` (`:64`), set `this.engine.worldMoments.observationSystem = this.observation`. In `stop()`, call `this.engine?.worldMoments?.dispose()` next to `this.moveNetwork?.reset()`. Tag edits: `:21` (Engine) and `:42` (MapSerializer). |
| CHANGE | `src/content/AuthoringReferenceValidator.js` | One R3 block inserted **before** `:48`, using the existing `report` / `checkEntity` helpers. New codes: `invalid-world-moment-definitions`, `duplicate-world-moment-id`, `invalid-world-moment-check`, `invalid-world-moment-effect`, `missing-world-moment`. No edits to existing blocks. |
| TAG ONLY | `src/map/main.js` | `:30` (MapSerializer) and `:36` (PlayMode). |
| NEW | `validation/r3-gate-a-scheduled-resolution.html` + `.js` | The Gate A page. |
| CHANGE | `validation/all.js` | Register the page. |

**Must not change:** `src/movement/MovementSystem.js` (its diff must be empty),
plus Intent, Action, Effect, Interaction, RequirementEvaluator, Scene, Manaic,
Move Network, Spatial Commit, Presentation, Observation, EventBus, Zilo and all
content.

### A.2 Behaviour introduced

- Authored `worldMomentDefinitions` round-trip.
- Scheduled `armWorldMoment{after}` from effects (code-registered
  interactions, and outcomes).
- The final simulation phase: orphan scan → due set → seq-ordered resolution →
  one `check` read → `met`/`unmet` existing effects → one
  `world.moment.resolved`.
- Instance binding, sibling supersession, `already-pending` rejection,
  `@subject`, the same-step invariant, the pending budget (proposal K1).
- Diagnostics, inspection, and dispose on STOP.

### A.3 Fixture: the Dodge Dojo R3 case (validation-local)

**Entities:**
- `sensei-1` (`r3-test-sensei`, READY, tag `r3-test-sensei`);
- `strike-a`, `strike-b` (`r3-test-strike-marker`, IDLE);
- player spawn chosen for the lane tests.

**Definitions** (non-default values):
- `dojo-strike`: `check: withinDistance{other:'player', distance:24}`.
  - met: `player → BRUISED`, `@subject → STRUCK`.
  - unmet: `@subject → MISSED`.
- `dojo-strike-chained`: the same check.
  - met/unmet as above, plus `armWorldMoment{momentId:'dojo-strike', subjectId:'strike-b', after:0.5}`.

**Interaction** `r3-test-bow` (target tag `r3-test-sensei`, requires
`targetStateIn READY`). Effects:
- `sensei-1 → TRAINING`;
- `strike-a → WINDING`;
- `armWorldMoment{momentId:'dojo-strike', subjectId:'strike-a', after:1.2, cause:'bow'}`.

### A.4 Checks (`r3-gate-a-scheduled-resolution`)

| # | Check |
|---|---|
| A01 | With no definitions, the resolver is inert: no diagnostics, no Observations, and an identical `serializeWorld` before and after 300 steps. |
| A02 | Normalization: the valid fixture is kept unchanged. Each invalid variant drops its whole definition and warns: unknown kind, negative or `NaN` distance, empty `states`, disallowed effect (`emitEvent`, `giveItem`, `changeCollision`, `scheduleAfter`, `spawnEntity`), `on` inside an outcome, `after ≤ 0`. |
| A03 | Reference validation: the fixture gives zero issues and is not mutated. Each broken variant yields its expected code. `authoring-reference-validator` and `workshop-repair` stay green. |
| A04 | Arming via `r3-test-bow` creates exactly one PENDING record. Inspection shows `momentId`, `trigger:'time'`, `subjectId:'strike-a'`, `subjectBound:true`, `after:1.2`, `dueSimTime = armTime + 1.2`, `armedBy:'bow'`. |
| A05 | Each arming rejection is visible, with a named diagnostic, no record and a warning: `unknown-moment`, `subject-missing`, `subject-token-outside-resolution`, `invalid-trigger`, `invalid-after` (0, −1, NaN, Infinity), `trigger-unavailable` (`on`), `already-pending`, `budget`. |
| A06 | It is due on simulation time: it resolves in exactly the step where its World timer fires, never before. This is verified against the expected step computed from `after` and `dt`. |
| A07 | **Same-step Movement is visible (Dodge Dojo):** the player starts in the lane and a move Intent completes leaving the lane *in the due step* → unmet. The mirror case → met. |
| A08 | Current World is read: outside → unmet; inside → met. **Boundary equality → met (inclusive)**, and agrees with `RequirementEvaluator` `inRange` across a position grid that includes exact-boundary points (one range meaning). |
| A09 | `other` removed before due → unmet with `check.otherMissing:true`. |
| A10 | Consequences are applied by existing machinery: a spy on `effectSystem.apply` receives the substituted list; the World state changes match; `entity:stateChanged` events match. |
| A11 | **Exactly once:** one `world.moment.resolved` per resolved seq, with 0, 1 and 3 Observation subscribers. A forced duplicate or stale announcement adds only a diagnostic. 10 bows (re-armed after each resolution) → 10 Observations. |
| A12 | **Observation order (PlayMode):** for a met strike, the received sequence is `world/stateChanged(player)` (+ twin), `world/stateChanged(strike-a)` (+ twin), then `world.moment.resolved`. A subscriber reading World *inside* the resolved handler already sees BRUISED and STRUCK. |
| A13 | **Intent untouched:** the player's Intent object identity and JSON (including timestamp) are unchanged across every resolution step. Spies record zero `setIntent` / `clearIntent` / `moveTo` / `stop` calls originating in the resolver. |
| A14 | **Same-step invariant:** `dojo-strike-chained` resolves in step *k* and arms `strike-b` with the smallest valid `after` (`1e-9`). It is PENDING at the end of step *k* and resolves at step *k+1*. Chains of 5 never resolve twice in one step. |
| A15 | **Seq order and read-after-write:** two moments due in the same step resolve in seq order, and the second reads the first's consequence. An existing open-loop `scheduleAfter` state change in step *k* is visible to an R3 read in step *k*. |
| A16 | **Deterministic replay:** two headless runs of one input log give identical resolution sequences and identical runtime `serializeWorld` snapshots at each resolution step. |
| A17 | **No render-clock dependency:** A16 is repeated with `performance.now` stubbed frozen, and stubbed jumping by ±10 s → identical. |
| A18 | **Orphan:** `strike-a` is removed before due → `orphaned` at the end of that step. The later timer → `stale-announcement`. No consequence and no Observation. |
| A19 | **Identity reuse:** `strike-a` armed → removed → a new instance spawned with id `strike-a` before due → the old moment is `orphaned`. The new instance never receives its consequence, and inspection shows `subjectBound:false` for the old record in the step it is detected. |
| A20 | **STOP:** arm 3 moments → `play.stop()` → `dispose()` returns `{stopped:3}`, and no consequence follows. A fresh PLAY has zero pending and `seq` restarts at 1. PLAY/STOP × 5 leaves authored bytes identical. |
| A21 | **Save/reload:** non-default definitions round-trip byte-identically. A runtime snapshot taken while pending has definitions but no pending data, seq or diagnostics. **Legacy fixture without definitions serializes with no `worldMomentDefinitions` key**, and its bytes are equal to the pre-R3 shape. |
| A22 | **Expression irrelevance:** headless vs PlayMode vs PlayMode with `audio.trigger` throwing and particles disabled → identical World outcomes and identical resolution records. |
| A23 | **Inspection is read-only:** returned objects are frozen; attempting to mutate them changes nothing; `getDiagnostics` is bounded to 24. |
| A24 | **P1 audit:** the trigger enum is exactly `{time}` in Gate A. No fixture definition re-arms its own subject with `after ≤ 1/60`. |

### A.5 Acceptance criteria

- Every A01–A24 check passes.
- The full suite matches §0.1, plus the new page green.
- `git diff --stat` equals the A.1 list.
- `git diff src/movement/MovementSystem.js` is empty.
- The game-word grep finds nothing.
- No new EventBus event name exists in `src/world-moment/`.

### A.6 HARD STOP conditions

- The resolver needs any change to Action, Intent, EffectSystem internals,
  RequirementEvaluator, Scene, EventBus or Presentation.
- Reading after movement requires reordering phases 1–3.
- The range check cannot reuse `inRange` without changing its semantics.
- Exactly-once or the same-step invariant cannot be guaranteed.
- A legacy map's saved bytes change.
- Any existing gate regresses beyond the PRE-EXISTING failures.

### A.7 Still unavailable after Gate A

- Movement-reached moments (`on` → `trigger-unavailable`).
- Artillery and Aquarium proofs.
- Gameplay cancellation (DEFERRED).
- Any outcome effect outside `changeEntityState` / `removeEntity` /
  `armWorldMoment{after}`.
- Map-authored arming, editor UI.
- R1, R2, R4, P1.

---

## GATE B — Movement-Reached Resolution

**Purpose:** opted-in autonomous bodies announce ARRIVED/BLOCKED.

**Proof target:** the Artillery R3 case.

**Only after Gate A is accepted.**

### B.0 First step: capture golden traces before editing Movement

With the Gate-A codebase, run a headless capture of unflagged movement. Embed
the results as constants in the Gate B page:
- **G1:** player direct move across open ground (per-step positions; one
  `movement:committed`).
- **G2:** player pressing a perpendicular wall along one axis for 180 steps:
  zero-progress stall, target still set every step.
- **G3:** a diagonal move into a wall slides.
- **G4:** an interaction approach to an unreachable target →
  `action:failed('could not reach target')` at the 8 s backstop step.
- **G5:** a final step onto a blocked tile → target cleared silently.
- **G6:** an unflagged non-actor body given a birth target (stall and slide as
  today).

### B.1 Files

| Kind | File | Change |
|---|---|---|
| CHANGE | `src/movement/MovementSystem.js` | Add the outcome list and `takeOutcomes()`, which `reset()` also clears. Inside **`announcesOutcome === true` guards only**: ARRIVED at `:65-68` / `:72-77`; BLOCKED at `:78-81` / `:95-98`; in the slide branches `:91-94`, zero displacement → clear target + BLOCKED. Each record is `{ entity, entityId, fact }`. No event, no Observation. |
| CHANGE | `src/engine/Engine.js` | `resolveStep(dt, this.movementSystem.takeOutcomes())`. Tag edit `:14` (MovementSystem). |
| CHANGE | `src/world-moment/WorldMomentResolver.js` | Enable `on: ARRIVED/BLOCKED` arming from non-resolution effects. Add the `movement-subject-not-autonomous` and `outcome-movement-trigger` rejections. Match outcomes by (entity instance, fact). Add the `unclaimed-movement-outcome` diagnostic. |
| TAG ONLY | `src/map/PlayMode.js` `:21` (Engine), and cascaded `src/map/main.js` `:36` (PlayMode) | — |
| NEW | `validation/r3-gate-b-movement-resolution.html` + `.js` | The Gate B page. |
| CHANGE | `validation/all.js` | Register the page. |

**Must not change:** `WorldMomentDefinition.js` and the reference validator.
Outcome arming stays `after` only, so neither needs Gate B edits. Also
unchanged: Action, Intent, EffectSystem, RequirementEvaluator, Scene, Manaic,
Move Network, Spatial Commit, Presentation, Observation, Zilo and content.

### B.2 Fixture: the Artillery R3 case (validation-local)

**Entities:**
- `sling-1` (`r3-test-sling`, READY);
- `target-1` (`r3-test-target`, STANDING);
- `gate-1`: an entity with a `collision` component, toggled through
  `changeCollision` by the test acting as another authoritative cause;
- the player as the pouch;
- `r3-test-shell` is a registered type, so runtime snapshots reload it inert.

**Definitions:**
- `shell-landed`: `withinDistance{other:'target-1', distance:16}`.
  - met: `target-1 → HIT`, `sling-1 → READY`, `removeEntity @subject`.
  - unmet: `sling-1 → READY`, `removeEntity @subject`.
- `shell-impact`: `check: null`.
  - met: `sling-1 → READY`, `removeEntity @subject`.

**Interaction** `r3-test-release` (requires `sling-1` READY). The landing
point is computed from the pull at release. The id is first-free
`r3-test-shell-<n>` against the runtime World (a proof helper mirroring
`src/map/main.js:473-477`). Effects:
- `sling-1 → FIRING`;
- `spawnEntity` (movement `{speed:240, target, arrivalRadius:2, announcesOutcome:true}`);
- `arm shell-landed on ARRIVED`;
- `arm shell-impact on BLOCKED`.

### B.3 Checks (`r3-gate-b-movement-resolution`)

| # | Check |
|---|---|
| B01 | **Ordinary movement unchanged:** G1–G6 traces equal the embedded golden constants step for step. `movement:committed` counts equal. The G2 stall persists with its target set. The G4 backstop fires at the same step. |
| B02 | Flagged arrival → exactly one ARRIVED record. A flagged perpendicular gate → exactly one BLOCKED, the target is cleared, and there is no stall. A flagged diagonal into a wall slides as before, then ends once (ARRIVED or BLOCKED). Unflagged bodies produce no records. |
| B03 | **Movement owns no consequence:** a flagged body with nothing armed → `unclaimed-movement-outcome` diagnostic and zero World change. Spies show no EventBus emission and no Observation from MovementSystem for flagged bodies. |
| B04 | `on` arming is rejected for an actor subject and for an unflagged subject (`movement-subject-not-autonomous`). `on` inside an outcome → `outcome-movement-trigger`. |
| B05 | **Artillery hit:** release → FIRING. The shell is spawned with the flag, and two PENDING records (ARRIVED and BLOCKED) are bound to that instance. The shell travels while the player moves freely. ARRIVED → the target is read → HIT, sling READY, shell removed. BLOCKED is `superseded`. One `world.moment.resolved` (trigger `ARRIVED`, outcome `met`). |
| B06 | **World change during flight**, each compared with an otherwise identical run: (a) `target-1` removed → unmet, `otherMissing`; (b) a player-as-target variant walks away → unmet; (c) `gate-1` closed → BLOCKED resolution, no HIT. |
| B07 | **No release-time prediction:** two runs identical through release but differing after it produce different outcomes. |
| B08 | The sling becomes READY exactly once per shot. Release is unavailable while FIRING. |
| B09 | **Alternatives exclusive:** a direct `resolveStep(dt, [ARRIVED(shell), BLOCKED(shell)])` resolves the lower seq only. The other is `superseded`. Only one Observation. |
| B10 | **Identity reuse (the ruled sequence):** shell A created → A arms → A removed → its id becomes free → shell B receives that id → A's moments are `orphaned` and never resolve against B. B's own moments resolve normally. |
| B11 | **Repeated shots:** 20 shots → after each resolution the entity count returns to baseline, pending = 0, ids are reused first-free deterministically, and the only diagnostics are the expected `superseded` ones. |
| B12 | STOP mid-flight → `stopped`, authored bytes identical. PLAY/STOP × 5 → no accumulation (entities, pending, diagnostics reset). |
| B13 | **Direct-target caveat:** after creation, only MovementSystem mutates the shell's `movement` (a per-step snapshot diff plus a spy on writes). ActionSystem never iterates the shell. No `movement:committed` for the shell. `MovementSystem.reset(world)` clears its target. |
| B14 | Same-step order across sources: a time moment and a movement moment due in one step resolve by seq. |
| B15 | Gate A page still green. Deterministic replay of B05–B06. Expression irrelevance repeated for B05. |

### B.4 Acceptance criteria

- B01–B15 pass, and Gate A stays green.
- The full suite matches §0.1, plus 2 new pages.
- `git diff --stat` equals the A.1 ∪ B.1 lists.
- **Every added line in `MovementSystem.js` except `takeOutcomes()` and the
  list reset is inside an `announcesOutcome` guard** (diff review).
- The game-word grep finds nothing.

### B.5 HARD STOP conditions

- Any golden trace (G1–G6) changes.
- Movement needs to know or decide a consequence, or to emit events.
- Ordinary player Move semantics change: commit, stall, slide or backstop.
- BLOCKED needs contact geometry, normals or collision response beyond "could
  not continue".
- ARRIVED and BLOCKED can both resolve.
- Identity reuse can transfer a moment.
- Shells or pending moments leak.

### B.6 Still unavailable after Gate B

- Outcome-armed movement moments.
- Destinations for existing bodies.
- Retained or evolving motion.
- Gameplay cancellation.
- Additional outcome effects.
- Map-authored arming, UI.
- R1, R2, R4, P1.

---

## GATE C — Recurring Closed-Loop Resolution

**Purpose:** prove that a consequence may arm a future world moment without a
generic scheduler or a P1 loop.

**Proof target:** the Aquarium Keeper R3 case.

**Only after Gates A and B are accepted.**

### C.1 Files

| Kind | File |
|---|---|
| NEW | `validation/r3-gate-c-recurring-resolution.html` + `.js` |
| CHANGE | `validation/all.js` |

**Expected `src/` changes: none.** Recurrence already exists from Gate A
(outcome `armWorldMoment{after}`). Any needed `src/` change is a HARD STOP,
and a defect found in Gate A/B code reopens that gate for review.

### C.2 Fixture: the Aquarium R3 case (validation-local)

**Entities:**
- `tank-1` (`r3-test-tank`, DARK);
- `fish-1` (`r3-test-fish`, FED).

**Interactions:**
- `r3-test-switch-on`: `tank-1 → LIT` plus `arm fish-hunger fish-1 after 6`;
- `r3-test-feed` (requires LIT): `fish-1 → FED`;
- `r3-test-net-fish`: `removeEntity fish-1`.

**Definition** `fish-hunger`: `check: stateIn{states:['FED']}`.
- met: `@subject → PECKISH`, `arm fish-hunger @subject after 6`.
- unmet: `@subject → HUNGRY`, `arm fish-hunger @subject after 4`.

### C.3 Checks (`r3-gate-c-recurring-resolution`)

| # | Check |
|---|---|
| C01 | After switch-on, with no further input, the chain proceeds deterministically: PECKISH at 6 s, HUNGRY at 12 s, HUNGRY at 16 s, … These are the expected steps computed from the `after` values. |
| C02 | **Feeding before the moment changes the outcome:** feed at 14 s → the 16 s moment is met → PECKISH. Without feeding it is HUNGRY. This inverts probe Q3. |
| C03 | **The next moment is armed from the resulting state:** a met → `after 6` and unmet → `after 4` difference is visible in inspection `dueSimTime` and in the resolution `simStep`s. `armedBy` is `moment:<seq>`. |
| C04 | **The same-step invariant holds in the chain:** the re-armed moment is PENDING at the end of its arming step and never resolves twice in a step. |
| C05 | **P1 audit:** the trigger enum is exactly `{time, ARRIVED, BLOCKED}`. No fixture definition re-arms its own subject with `after ≤ 1/60`. There is no per-step evaluation path, so no resolver code runs a check when nothing is due (spy on the check adapter). |
| C06 | **Removal terminates the future explicitly:** `r3-test-net-fish` → `orphaned` that step, the later timer → `stale-announcement`, and there are no further resolutions. |
| C07 | **No throwaway timer entities:** the entity id set is constant across a 120 s chain, so R3 creates no entities. |
| C08 | Deterministic replay of a 120 s chain with two feedings. |
| C09 | STOP mid-chain clears it: `{stopped:1}`; a fresh PLAY has nothing pending. |
| C10 | **Exclusions hold:** the fish's position is unchanged throughout, and only string state is written. The keeper's movement traces are unchanged versus a no-R3 run, so there is no R4. |
| C11 | Gates A and B pages still green. |

### C.4 Acceptance, HARD STOP, unavailable

- **Acceptance:**
  - C01–C11 pass;
  - the full suite matches §0.1 plus 3 new pages;
  - `git diff --stat` adds only the C.1 files over A ∪ B.
- **HARD STOP:**
  - any `src/` change is needed;
  - the proof needs fish destinations, numeric evolution or R4 behaviour (if
    so, *reduce the proof*, do not expand the gate);
  - recurrence can resolve within its arming step;
  - a throwaway entity is required.
- **Still unavailable:**
  - swimming;
  - gradual drift;
  - sluggishness;
  - gameplay cancellation (e.g. switch-off cancelling the chain);
  - R1, R2, R4, P1.

---

## GATE D — Integrated R3 Acceptance Battery

**Purpose:** show R3 is one small capability, not three game implementations.

**Only after Gates A, B and C are accepted.**

### D.1 Files

| Kind | File |
|---|---|
| NEW | `validation/r3-gate-d-acceptance.html` + `.js` (imports the three fixtures' builders by copy, since validation pages are self-contained) |
| CHANGE | `validation/all.js` |

**Expected `src/` changes: none.** Documentation updates
(`CYCLOPS-HANDOFF.md`, `CYCLOPS-ARCHITECTURE.md`,
`PLAY-ENGINE-AUTHORING-CAPABILITY-MATRIX.md`) happen **only if explicitly
instructed after D is accepted**.

### D.2 Checks (`r3-gate-d-acceptance`)

| # | Check |
|---|---|
| D01 | All three routes run together in one PLAY session: strikes, shells and the fish chain coexist. Cross-route moments due in one step resolve by seq. |
| D02 | PLAY/STOP × 10 with mixed in-flight moments → authored bytes identical, nothing pending or leaked. |
| D03 | Combined non-default definitions → save/reload byte-identical. No live progress is saved. |
| D04 | **Observation counting and order across routes:** exactly one `world.moment.resolved` per resolved seq, always after that resolution's consequence records. |
| D05 | Expression disabled or failing (audio throwing, particles off, no Presentation) → identical outcomes. |
| D06 | Inspection is read-only and frozen across all three routes. |
| D07 | Every reference-validation failure code is reproduced. Runtime arming rejections are reproduced. |
| D08 | Runtime identity reuse holds for scheduled (strike) and movement (shell) subjects together. |
| D09 | **R1 not solved:** the Push Square scenario (probes Q2 and Q5) is reproduced while R3 resolves `changeEntityState` moments around the moving player. The player's per-step trajectory is identical to a no-R3 run. The V1 outcome set contains no position, movement or contribution write (asserted against the normalizer's allowed set). |
| D10 | **R2 not solved:** a flagged body is destination-seeking at constant speed, with no acceleration and no overshoot (probe T2 reproduced). No API changes a flagged body's destination after creation. |
| D11 | **R4 not solved:** a player made BRUISED by an R3 consequence produces a later dodge trace identical to a clean player (probe D2 reproduced). |
| D12 | **P1 not solved:** no per-step trigger exists. The proof content passes the audit. A continuously varying quantity has no R3 representation, because the allowed outcomes contain no numeric write. |
| D13 | Determinism repeated across all routes with `performance.now` stubbed. |

### D.3 Acceptance criteria

- D01–D13 pass.
- **Full `validation/all.html`: 64 + 4 = 68 suites.** Only the PRE-EXISTING
  failures are allowed. `ziloplayer-integration` must be no worse than its
  baseline (the full-run timeout).
- The final `git diff --stat` equals A.1 ∪ B.1 ∪ C.1 ∪ D.1.
- The game-word grep finds nothing.
- Static check: `src/world-moment/` imports only `RequirementEvaluator.js`
  (untagged) and nothing from Scene, Manaic, Presentation, Move Network,
  Spatial or Zilo.

### D.4 HARD STOP conditions

- Any route needs a game-specific branch.
- Any of D09–D12 shows R1, R2, R4 or P1 capability.
- The suite count or results differ from the baseline beyond the new pages.

---

## E. Smallness audit (as planned)

**Architectural concepts introduced: 2.**
1. World-moment resolution (Gates A and C).
2. Opt-in autonomous movement outcome announcement (Gate B).

**API/data vocabulary introduced: 11.**
1. `worldMomentDefinitions` `{id, check, met, unmet}`.
2. `withinDistance {other, distance}`.
3. `stateIn {states}`.
4. `armWorldMoment {momentId, subjectId, after|on, cause?}`.
5. `'@subject'`.
6. `world.moment.resolved` (enums: trigger `time|ARRIVED|BLOCKED`; outcome `met|unmet`).
7. `movement.announcesOutcome`.
8. `MovementSystem.takeOutcomes()`.
9. `resolveStep` / `dispose` / `observationSystem`.
10. `inspectPending` / `getDiagnostics`.
11. Four new validator codes, plus the existing `missing-entity`.

**Existing systems touched:**

| File | Kind of change |
|---|---|
| `Engine.js` | Construct + one step line |
| `World.js` | One field |
| `MapSerializer.js` | Conditional save + normalised load |
| `PlayMode.js` | Observation injection + dispose; tags |
| `AuthoringReferenceValidator.js` | One block before `:48` |
| `MovementSystem.js` | Gate B only, flag-guarded |
| `src/map/main.js` | Tags only |
| `validation/all.js` | Page registration |

**Existing systems deliberately untouched:**
- IntentSystem, ActionSystem, EffectSystem (public `register` only),
  InteractionSystem, RequirementEvaluator (called, untagged);
- SceneSystem, ManaicSystem, MoveNetworkSystem, MoveInteractionAdapter,
  SpatialCommitSystem;
- PresentationSystem and every expression system, ObservationSystem, EventBus,
  CanvasRenderer, AudioSystem;
- Zilo (all files), `src/main.js`, `src/scene/main.js`, all `src/content`
  files.

**Expected audit answers:**

| Question | Expected answer | Why |
|---|---|---|
| Game-specific branches | **Zero** | Enforced by the game-word grep at every gate |
| R1 functionality | **None** | No contribution to player resolution; the outcome set has no position or movement write (D09) |
| R2 functionality | **None** | No retained or evolving motion; flagged bodies are destination-seeking at constant speed (D10) |
| R4 functionality | **None** | No player-resolution parameter touched (D11) |
| P1 functionality | **None** | No per-step trigger, no numeric writes, audit pinned (A24, C05, D12) |

If any gate's evidence contradicts one of these answers, treat it as a design
failure and HARD STOP.

---

## F. Open items for the reviewer before Gate A

1. Pending budget value (proposal K1; provisional 32).
2. P1 audit location: validation-only (proposed) vs also a validator warning.
3. Observation field set (proposal K3).
4. Directory `src/world-moment/` (proposal K4).
5. Cache-tag rule §0.4: confirm Map-PLAY-path-only edits, with Zilo, demo and
   scene left untouched.
