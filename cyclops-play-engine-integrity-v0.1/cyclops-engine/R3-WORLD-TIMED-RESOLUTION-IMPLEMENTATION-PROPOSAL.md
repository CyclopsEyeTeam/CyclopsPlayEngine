# R3 — World-Timed Resolution: Implementation Proposal

**Revision 2: final design for the implementation gate.** Date: 2026-10-01.

**Proposal only. Nothing is implemented.** No engine, runtime, content or
validation file was changed. Names are provisional but final for the gate
unless review changes them. Code blocks show *data and API shapes*; they are
not code to paste. Uncommitted.

The execution sequence is in `R3-WORLD-TIMED-RESOLUTION-IMPLEMENTATION-PLAN.md`
(Gates A–D).

Paths are relative to `cyclops-play-engine-integrity-v0.1/cyclops-engine/`.
Inputs:
- `R3-WORLD-TIMED-RESOLUTION-REVIEW-BRIEF.md`;
- `GAME-CREATION-FINDINGS-REVIEW.md`;
- the five game plans;
- Revision 1 of this document;
- the final design-gate rulings.

## Definition and ownership (unchanged)

**R3 — World-Timed Resolution.** A world-owned process can reach a resolution
moment independently of player Intent, but Play Engine lacks a
simulation-clock path for that moment to be announced, evaluate authoritative
current World state, and produce authoritative consequences.

There are three independent routes:
- **scheduled** (Dodge Dojo);
- **movement-reached** (Artillery);
- **recurring closed-loop** (Aquarium Keeper).

| Part | Owns |
|---|---|
| Moment source | **WHEN** |
| World resolution | **WHAT IS TRUE NOW** |
| Existing authoritative effects/state machinery | **WHAT CHANGES** |
| Observation | **THAT IT HAPPENED** |

The common flow:

```text
world-owned moment becomes due/reached → moment announced → current authoritative World inspected
→ authored consequence selected → existing machinery applies it → one R3 resolution occurrence recorded
```

---

## 0. Revision 2 summary (what the final gate changed)

| # | Revision 1 choice | Revision 2 final design | Ruling / reason |
|---|---|---|---|
| 1 | Checks used `a`/`b`. The adapter passed bodies into `inRange`'s `actor`/`target` slots, and that was visible in the design. | Checks use neutral **subject/other**: the subject is always the moment's own subject, and `other` is one named entity. The `actor`/`target` names stay hidden inside a private adapter. | Range ruling |
| 2 | Recurrence floor `≥ 0.25 s` | **Removed.** Replaced by the **same-step invariant** (§C.8), plus the retained usage rule that **R3 must not emulate P1**, pinned by validation. `after` must be finite and `> 0`: a validity rule ("later"), not a frequency floor. | Rearm ruling |
| 3 | Observation after consequences (proposed) | **Accepted as a semantic guarantee**, with the order shown explicitly (§D.0, §D.1). | Observation ordering ruling |
| 4 | Two Observation types (`resolved`, `cancelled`) | **One type: `world.moment.resolved`.** `cancelled` existed only to serve the now-deferred gameplay cancellation. | Observation vocabulary ruling (§C.7) |
| 5 | First-free shell ids; binding by `(id, object)` | Unchanged mechanism, now a **hard invariant**: binding is to the runtime entity instance captured at arming, and per-subject indexes are keyed by the instance, never the id string. | Identity ruling (§C.4) |
| 6 | Flagged bodies did not slide; BLOCKED on the first non-walkable direct step | **Flagged bodies keep existing slide behaviour.** BLOCKED means *the autonomous movement attempt terminated because Movement could not continue*: an existing give-up branch, or a step with zero displacement while a target is set (which ends the attempt for flagged bodies only). Ordinary actors are completely unchanged. | BLOCKED ruling (§C.3) |
| 7 | Arming from code-registered interactions (open question) | **Final for V1.** Arming happens only through effects run by code-registered authoritative interactions, and through R3 outcomes. No Map arming controls and no editor UI. Definitions are authored MapData. | Arming ruling |
| 8 | Reference validation "recommended, separable" | **Required.** Smallest extension of `validateAuthoredMapData`, with R3-only codes (§C.9). | Reference ruling |
| 9 | Inspection API (open question) | **Approved:** read-only `inspectPending()` plus `getDiagnostics()`. No mutation, no UI. | Inspection ruling (§C.10) |
| 10 | `cancelWorldMoments` effect + `world.moment.cancelled` | **Removed: DEFERRED.** Lifecycle termination stays explicit (diagnostics). Re-arming an already-pending subject/trigger is now **rejected**, so re-arm cannot become implicit cancellation. | Cancellation ruling |
| 11 | Outcome effects allowed: `changeEntityState, changeCollision, giveItem, removeItem, removeEntity, emitEvent, arm/cancel` | **Narrowed to what the three games demonstrate: `changeEntityState`, `removeEntity`, `armWorldMoment`.** The other existing effects are DEFERRED (not rejected). `emitEvent` is specifically excluded: EventBus carries the direct-control *player request* channel (`move-control:requested`, `src/move-network/MoveInteractionAdapter.js:11,58`), so an R3 outcome could impersonate a player request. | Smallest truthful vocabulary; Intent protection |
| 12 | "9 new concepts" | **Recounted:** 2 architectural concepts and 11 vocabulary items (§J). | Recount ruling |
| 13 | Stale reference `entities.js:110-125` | Corrected to `:109-125`. Also corrected in `GAME-CREATION-FINDINGS-REVIEW.md` (`:110` → `:109`). | Reference correction |

---

## A. Current architecture (from source)

### A.1 Simulation step

- `GameLoop._frame` runs a fixed-step accumulator and calls `update(step)` up
  to `maxSubSteps`. If the cap is hit, the remainder is dropped
  (`src/engine/GameLoop.js:47-62`).
- Map PLAY uses `step: 1/60` and `update: (dt) => this.engine.update(dt)`
  (`src/map/PlayMode.js:265-267`). Everything else in the loop runs in
  `render` on `performance.now()` (`PlayMode.js:268-302`).
- `Engine.update(dt)` is the whole simulation step (`src/engine/Engine.js:42-47`):
  1. `actionSystem.update(dt)`: Intent → Action → completion Effects (`:43`);
  2. `movementSystem.update(dt, world)` (`:44`);
  3. `world.update(dt)`: World timers (`:45`);
  4. `lastSimTimestamp = performance.now()`: debug only (`:46`).
- `Engine` is also constructed by `src/main.js:35`, `src/scene/main.js:51`,
  `src/zilo/ZiloCyclopsDisplay.js:1887` and four visual-harness validation
  modules.

### A.2 Intent and Action

- `IntentSystem.setIntent` is latest-wins per actor, stamped with a strictly
  monotonic `performance.now()`-based timestamp (`src/intent/IntentSystem.js:26-41`).
- `ActionSystem.update` iterates `actor` entities only (`src/action/ActionSystem.js:43-48`).
  It reacts only to a new Intent timestamp (`:50-57`).
- A direct move calls `moveTo` with `semanticCommit` (`:64-69`). An approach
  calls it without (`:104-109`).
- A MOVING action re-validates on arrival (`:117-136`) and has a stall/8 s
  backstop (`:138-150`).
- Completion applies `getEffects(ctx)` through `effectSystem.apply` and emits
  an optional authored `world:<type>` (`:168-203`).

### A.3 Movement

- `moveTo` sets `movement.target` and optionally a pending semantic commit
  (`src/movement/MovementSystem.js:27-42`).
- `update` iterates every entity with a `movement` component, with no actor
  check (`:55-100`):

| Lines | Branch |
|---|---|
| `:65-68` | Arrival within radius |
| `:72-77` | Final step onto a walkable target |
| `:78-81` | Final-step target not walkable: target cleared |
| `:88-90` | Direct step |
| `:91-94` | Axis slides. **A purely single-axis blocked step "slides" by zero and keeps its target: an indefinite stall.** |
| `:95-98` | Nowhere to slide: target cleared |

- `_publishSemanticCommit` runs only for a pending commit (`:102-127`).
- `reset(world)` clears targets (`:138-144`).
- Only MovementSystem reads or writes `components.movement` (repository grep).
  Content supplies the initial data at creation (`createPlayer`,
  `src/content/entities.js:109-125`).

### A.4 World timers

- `World.scheduleAfter(delaySeconds, callback)` has no handle and no cancel
  (`src/world/World.js:222-224`).
- `_updateTimers` decrements by `dt`, filters, then runs ready callbacks in
  insertion order (`:226-238`).
- A timer pushed during step *k*'s Action phase is first decremented in step
  *k*'s `world.update`. A timer pushed after `world.update` is first
  decremented in step *k+1*.
- Timers are not serialized (`src/content/MapSerializer.js:12-21`).

### A.5 Effects

- The handlers are `giveItem` (`src/effects/EffectSystem.js:27`), `removeItem`,
  `changeEntityState` (`:49`), `changeCollision` (`:57`), `spawnEntity`
  (`:63`), `removeEntity` (`:69`), `scheduleAfter` (`:74`) and `emitEvent`
  (`:78`).
- `register(type, fn)` is public (`:83-85`).
- `apply` warns and skips unknown types (`:88-97`).
- Missing targets are silent no-ops (`:51`, `:59`).

### A.6 Observation

- The Engine holds no ObservationSystem.
- `entity:stateChanged` → PresentationSystem → `world/stateChanged`
  Observation, plus a `presentation.response` twin when content defines one
  (`src/presentation/PresentationSystem.js:149-156`, `:209-213`, `:587-627`).
- Render-side owners (SpatialCommit, Manaic, Move Network) take an injected
  `observationSystem`.
- `ObservationSystem.emit` stamps a wall-clock `timestamp`
  (`src/observation/ObservationSystem.js:70-80`).

### A.7 STOP

- `PlayMode.start` does `serializeWorld(editorWorld)` → `buildWorldFromMapData`
  → a fresh Engine and stack (`PlayMode.js:56-62`).
- `stop()` disposes the session owners and nulls everything, including `world`
  and `engine`. The editor World is never written (`:325-370`).

### A.8 Save/reload

- `serializeWorld` saves authored truth only (`MapSerializer.js:78-160`).
- `manaicDefinition` and `eyePerformanceDefinition` are unconditional keys
  (`:144`, `:147`).
- `moveNetworkDefinition`, `compoundDefinitions` and `motionClips` are
  **conditional spreads** that keep legacy byte shape (`:153-158`).
- `buildWorldFromMapData` warns and skips unknown definitions (`:186-197`).
- Map Save serializes the editor World only.

### A.9 Range and state semantics (verified for the range ruling)

| Where | Semantics |
|---|---|
| `inRange` (`src/interaction/RequirementEvaluator.js:67-73`) | `Math.sqrt(dx*dx+dy*dy) <= range`. Inclusive, centre to centre. Reads only the two `.position`s plus `req.range ?? interaction.range ?? 0`. `evaluateRequirement` is exported (`:25`). |
| `isWithinRange` (`src/interaction/InteractionSystem.js:114-118`) | Same formula. |
| `World.entitiesNear` (`World.js:167-176`) | Same formula. |
| `requiresEntityPositions` (`src/move-network/MoveNetworkSystem.js:53`) | `Math.hypot`: the same meaning, but a pre-existing last-bit near-duplicate. **Not touched by R3.** |
| `targetStateIn` (`RequirementEvaluator.js:62-65`) | `req.states.includes(ctx.target.state)`. |

**Verdict: clean reuse is possible without changing semantics.**
- The handlers read only positions or state.
- An explicit `range` bypasses the interaction fallback.
- `0 ?? x` stays `0`.

### A.10 Reference validation

- `validateAuthoredMapData(mapData, { knownMotionClipIds })`
  (`src/content/AuthoringReferenceValidator.js:8-100`) is read-only and runs
  on raw MapData.
- It returns `{code, path, id}` issues for Scene and Move references.
- It **returns early when no Move Network exists** (`:48-49`). An R3 block must
  therefore sit before that line.
- It is used by `validation/authoring-reference-validator.js` and
  `validation/workshop-repair.js`. The latter asserts zero issues for the
  workshop map.

---

## B. Ownership boundary (final)

R3 adds one resolution phase to the simulation step. It holds runtime records
of world moments that existing authoritative behaviour has armed, each bound to
the runtime instance of its subject. At the end of every simulation step, after
Action, Movement and World timers, it resolves the moments announced in that
step, in arming order. For each moment it:
1. reads at most one single-meaning fact about the subject's current World
   truth, through existing requirement semantics;
2. selects the authored `met` or `unmet` effect list and hands it to the
   existing EffectSystem;
3. then records one `world.moment.resolved` Observation.

Who announces the moment:
- **scheduled moments:** an existing World timer;
- **movement-reached moments** (Gate B): Movement reports ARRIVED/BLOCKED facts
  for opted-in autonomous bodies.

**R3 does NOT own:**
- player Intent and Actions;
- body motion, speed, sliding, paths or destinations;
- the clock;
- the effect vocabulary or its handlers;
- range/state meaning;
- Observation storage;
- any expression system;
- spawning or entity identity allocation;
- entity definitions;
- game rules;
- choice among candidates;
- continuous evolution;
- live-progress persistence;
- gameplay cancellation;
- editor authoring UI.

---

## C. Final data/API shape

### C.1 Authored definitions: MapData `worldMomentDefinitions` (saved; conditional spread)

```text
worldMomentDefinitions: [
  {
    id: 'shell-landed',                                   // unique, non-empty
    check: null                                           // optional; at most ONE, always about the moment's subject:
         | { kind: 'withinDistance', other: <entityId>, distance: <finite ≥ 0> }   // subject within distance of other
         | { kind: 'stateIn', states: [<non-empty string>, …] },                    // subject's state is one of
    met:   [ <outcome effect>, … ],                       // check passed, or check is null
    unmet: [ <outcome effect>, … ],                       // check failed
  }, …
]

<outcome effect> = one of the EXISTING effect descriptors, limited in V1 to:
  { type: 'changeEntityState', targetId: <entityId | '@subject'>, state: <string> }
  { type: 'removeEntity',      targetId: <entityId | '@subject'> }
  { type: 'armWorldMoment',    momentId, subjectId: <entityId | '@subject'>, after }       (§C.2)
```

Outcome-armed moments are **`after` only** in V1. No game demonstrated an
outcome arming a movement moment, so `on` arming comes only from
code-registered interactions (Artillery's release).

- **No conjunctions** and **no entity operand on the subject side**: every
  demonstrated check is "subject vs one other" or "the subject's own state".
- **`'@subject'`** is allowed only in `targetId`/`subjectId` of outcome
  effects. It resolves to the resolving moment's subject id.
- **Runtime normalization** (`WorldMomentDefinition.js`) drops a definition
  **as a whole** if any part is invalid, and warns. Arming it later is then
  rejected visibly (§C.2). The reference validator (§C.9) reports the same
  faults *before* runtime.

### C.2 Arming: one Effect type, registered by R3 through the public `EffectSystem.register`

```text
{ type: 'armWorldMoment', momentId, subjectId, after: <finite > 0 seconds>, cause?: <string> }   // scheduled (Gate A)
{ type: 'armWorldMoment', momentId, subjectId, on: 'ARRIVED' | 'BLOCKED', cause?: <string> }     // movement (Gate B)
```

Who can arm:
- the effects of **code-registered authoritative interactions** (V1);
- R3 outcomes, for recurrence.

There is no Map-authored arming surface and no UI.

Arming is **rejected**: no record is created, a named diagnostic is recorded,
and `console.warn` is called (matching EffectSystem's convention for invalid
effects). The reasons:

| Reason | When |
|---|---|
| `unknown-moment` | The moment id has no definition. |
| `subject-missing` | The subject entity does not exist. |
| `subject-token-outside-resolution` | `'@subject'` was used outside a resolution. |
| `invalid-trigger` | Not exactly one of `after` / `on` was given. |
| `invalid-after` | `after` is not finite and `> 0`. |
| `trigger-unavailable` | `on` is used before Gate B. |
| `movement-subject-not-autonomous` | For `on`: the subject has an `actor` component, or lacks `movement.announcesOutcome === true`. |
| `outcome-movement-trigger` | `on` was used while resolving: outcome arming is `after` only in V1. |
| `already-pending` | The same subject instance already has a PENDING moment with the same trigger. **This blocks implicit cancellation by re-arm.** |
| `budget` | The pending budget is exhausted. |

### C.3 Movement announcement (Gate B only): one body-owned flag and one drain

- A movement component may carry `announcesOutcome: true`. This is initial data
  from the creating content, like `speed`.
- For flagged bodies only, MovementSystem records outcome facts
  `{ entity, entityId, fact }`:
  - **ARRIVED** in the two arrival branches (`:65-68`, `:72-77`);
  - **BLOCKED** in the two existing give-up branches (`:78-81`, `:95-98`);
  - **BLOCKED**, and the target is cleared, in a slide branch (`:91-94`) whose
    step produced **zero displacement**. This ends the stall *for flagged
    bodies only*.

  Sliding with real displacement is unchanged for flagged bodies. A flagged
  attempt therefore ends exactly once, as ARRIVED or BLOCKED.
- `takeOutcomes()` returns and clears the list. `reset()` also clears it.
- **Unflagged bodies, i.e. every existing body including the player, run
  byte-identical paths.** Stall, slide, 8 s backstop and semantic-commit
  behaviour are untouched.
- Movement attaches no meaning: no event, no Observation, no effect.

### C.4 Pending world moment (runtime only)

```text
{ seq, momentId, subjectId, subjectRef /* the entity instance at arming */, trigger: 'time'|'ARRIVED'|'BLOCKED',
  after? , dueSimTime? /* time only */, armedStep, armedBy /* effect.cause | 'moment:<seq>' | 'effect' */,
  state: 'PENDING' | 'RESOLVED' | 'TERMINATED', reason? }
```

**Hard identity invariant.** A pending moment is eligible only while
`world.getEntity(subjectId) === subjectRef`. A removed subject, or **another
instance holding the same id**, terminates it as `orphaned` before any read or
consequence. Per-subject indexes are keyed by the instance object, never the
id string.
- Not a global identity framework: JavaScript object identity of the existing
  entity object is enough.
- First-free numeric ids (the Map editor rule, `src/map/main.js:473-477`) are
  therefore safe to reuse.

**Per-subject rules:**
- at most one PENDING moment per (instance, trigger);
- when one of an instance's moments resolves, its other PENDING moments are
  terminated `superseded` (the ARRIVED/BLOCKED alternatives);
- a moment armed by that resolution's outcome is a new record.

**There is no separate process object in V1.** A world process is identified
by its subject instance. "Owning process disappears" therefore means "the
subject instance disappears" or the session ends (STOP).

### C.5 Scheduled announcement

- `armWorldMoment{after}` calls the existing
  `world.scheduleAfter(after, () => announced.add(seq))`.
- The timer carries no game logic.
- An announcement for a seq that is no longer PENDING produces a
  `stale-announcement` diagnostic.

### C.6 Reads: a private adapter over existing requirement semantics

| R3 check (neutral vocabulary) | Private adapter call | Meaning |
|---|---|---|
| `withinDistance { other, distance }` | `evaluateRequirement({ type: 'inRange', range: distance }, { actor: subjectRef, target: otherEntity })` | Exactly `inRange`: inclusive centre-to-centre. **No new distance code.** |
| `stateIn { states }` | `evaluateRequirement({ type: 'targetStateIn', states }, { target: subjectRef })` | Exactly `targetStateIn`. |

- A missing `other` makes the check **unmet**, with `otherMissing: true`
  recorded on the Observation. That is a defined read result, not a silent
  no-op.
- The adapter imports `RequirementEvaluator.js` by the same URL
  `InteractionSystem.js` uses, so the handler registry is shared.
- `hypot` vs `sqrt` is not fixed here, and no unrelated range code is
  refactored.

### C.7 Consequences and the one Observation (final vocabulary)

The resolution sequence:
1. Mark the record RESOLVED and remove it from the indexes.
2. Terminate sibling PENDING moments of the same instance as `superseded`.
3. Substitute `'@subject'`.
4. Pre-check `targetId`s, so missing ones are recorded rather than silent.
5. Call `effectSystem.apply(list)`. While it runs, the resolver marks itself
   as "resolving", so nested `armWorldMoment` can bind `'@subject'` and record
   `armedBy`.
6. **Then** emit exactly one Observation through the injected
   `observationSystem`:

```text
{ category: 'world', type: 'world.moment.resolved',
  seq, momentId, subjectId, trigger: 'time'|'ARRIVED'|'BLOCKED', outcome: 'met'|'unmet',
  check: null | { kind, other?, distance?, states?, otherMissing? },
  consequences: [{ type, targetId?, momentId? }], missingTargets: [ids],
  simStep, simTime, armedBy }            // ObservationSystem adds its own wall-clock `timestamp`
```

**Final Observation decision: one type.**
- The only authoritative occurrence R3 creates is *a world moment resolved*.
- ARRIVED/BLOCKED/time and met/unmet are finite facets of that one occurrence,
  so they are fields.
- Lifecycle terminations (`orphaned`, `superseded`, `stopped`, `rejected-arm`,
  `stale-announcement`, `unclaimed-movement-outcome`) are not gameplay truth.
  They go to the diagnostic trace.
- `world.moment.cancelled` existed only for the deferred gameplay
  cancellation, so it is removed.
- Nothing genuinely different is collapsed.

**Semantic guarantee.** When `world.moment.resolved` is delivered, the
authoritative World already reflects that resolution's consequences.
Consequence Observations (`world/stateChanged`, presentation twins) are their
own earlier records and are never merged into it.

### C.8 Same-step invariant and the P1 rule

**Same-step invariant.** A world moment armed while resolving moment N (that
is, during the resolution phase) never resolves in that simulation step:
1. the step's due set is fixed before resolution starts;
2. its timer is first decremented in the next step (§A.4);
3. the step's movement outcomes have already been matched.

It becomes eligible on a subsequent step, according to its authored timing.
There is **no** architectural minimum delay. `after > 0` is validity only.

**P1 rule (retained usage rule).** R3 must not be used to emulate Continuous
Numeric Evolution by scheduling a world moment every simulation step. It is
enforced by:
- **construction:** there is no per-step trigger kind; triggers are exactly
  `time | ARRIVED | BLOCKED`;
- **pinned validation:**
  - every proof's R3 content is audited, and no definition re-arms its own
    subject with `after` ≤ one simulation step;
  - Gate D re-runs the P1 non-solution demonstration.

### C.9 Reference validation (smallest extension)

One R3 block is added to `validateAuthoredMapData`, **before** the Move Network
early return (`AuthoringReferenceValidator.js:48`). It reuses the existing
`report` and `checkEntity` helpers. New issue codes:

| Code | When |
|---|---|
| `invalid-world-moment-definitions` | The field is not an array. |
| `duplicate-world-moment-id` | Two definitions share an id. |
| `invalid-world-moment-check` | Unknown kind; non-finite or negative `distance`; empty or non-string `states`. |
| `missing-entity` (existing code) | A `check.other`, or a non-`@subject` `targetId`/`subjectId`, names no entity. |
| `invalid-world-moment-effect` | A type outside the V1 outcome set, missing required fields, a non-finite or `≤ 0` `after`, or any `on` inside an outcome (not permitted in V1). |
| `missing-world-moment` | An outcome `armWorldMoment.momentId` has no definition. |

Arming from code-registered interactions cannot be checked statically. It is
covered by visible runtime rejection (§C.2).

No other validator or schema is touched.

### C.10 Read-only diagnostic inspection

- `inspectPending()` returns frozen copies sorted by seq:
  `{ seq, momentId, trigger, subjectId, subjectBound, state, armedStep, armedBy, after?, dueSimTime? }`.
  `subjectBound` is `world.getEntity(subjectId) === subjectRef`.
- `getDiagnostics(limit = 24)` returns frozen copies of the bounded trace.
- `dispose()` returns `{ stopped: n }`. It is lifecycle, not gameplay.

These exist for validation, debugging and inspection only. There is no
mutation path, no UI and no gameplay API.

### C.11 Composition

| File | Change |
|---|---|
| `Engine.js` | Construct `this.worldMoments = new WorldMomentResolver({ world, effectSystem })`, which registers `armWorldMoment`. Append `this.worldMoments.resolveStep(dt, outcomes)` as the last simulation action before `lastSimTimestamp`. Outcomes are `[]` in Gate A and `this.movementSystem.takeOutcomes()` from Gate B. |
| `World.js` | Add `this.worldMomentDefinitions = null`. |
| `MapSerializer.js` | Conditional-spread save, and normalised load. |
| `PlayMode.js` | `this.engine.worldMoments.observationSystem = this.observation` after `ObservationSystem` is constructed (`:64`); `this.engine?.worldMoments?.dispose()` in `stop()`. |

The other Engine roots get an inert resolver: no definitions, nothing armed,
no Observation collaborator.

---

## D. Simulation lifecycle

### D.0 Step contract and the explicit order

```text
Engine.update(dt):
  1 actionSystem.update(dt)        unchanged  — may apply effects: spawnEntity / armWorldMoment / state changes
  2 movementSystem.update(dt)      unchanged for unflagged bodies; (Gate B) flagged bodies record ARRIVED/BLOCKED
  3 world.update(dt)               unchanged  — existing timers run; R3 timers only add seq to `announced`
  4 worldMoments.resolveStep(dt, outcomes)     NEW, last
      4.0 step += 1; simTime += dt
      4.1 orphan scan of PENDING (ascending seq): world.getEntity(id) !== subjectRef → TERMINATED(orphaned)
      4.2 due := {announced seqs still PENDING} ∪ {outcomes matched by (entity instance, fact)}
            stale announcements / unmatched outcomes → diagnostics; `announced` cleared
      4.3 for seq in ascending order of due:
            skip (diagnostic) if no longer PENDING (superseded earlier this step) or subject no longer bound
            read check → met|unmet → mark RESOLVED → supersede siblings → apply authored effects
            → emit world.moment.resolved
      (moments armed in 4.3 are not in `due` and cannot resolve this step)
  5 lastSimTimestamp               unchanged
```

**Existing behaviour changed by inserting phase 4: none.** It is appended, and
it is inert with no definitions.

What it reads:
- the World after this step's movement **and** after this step's existing
  open-loop timers;
- later moments in the same step read earlier moments' consequences
  (read-after-write, seq order).

### D.1 Dodge Dojo: scheduled (Gate A)

1. The **Bow** content interaction completes:
   - `changeEntityState strike-a WINDING`;
   - `armWorldMoment{momentId:'dojo-strike', subjectId:'strike-a', after:1.2, cause:'bow'}`.

   Seq 1 is PENDING, and `dueSimTime = simTime + 1.2`.
2. The telegraph is expression, through the `stateChanged` response.
3. The player dodges (move Intent → Movement, unchanged).
4. In step *k* the timer announces seq 1. Phase 4 reads
   `withinDistance{other:'player', distance:24}` from `strike-a`, against the
   player's position **after step *k*'s movement**.
5. **met:** `changeEntityState player BRUISED`, `changeEntityState @subject STRUCK`.
   **unmet:** `changeEntityState @subject MISSED`.
6. **Explicit Observation order (PlayMode, met case):**
   1. `{category:'world', type:'stateChanged', entityId:'player', next:'BRUISED'}`, then its `presentation.response` twin if defined;
   2. `{category:'world', type:'stateChanged', entityId:'strike-a', next:'STRUCK'}`, then its twin if defined;
   3. `{category:'world', type:'world.moment.resolved', seq:1, momentId:'dojo-strike', trigger:'time', outcome:'met', …}`.

   At (3), the World already shows BRUISED and STRUCK.
7. The player state is a consequence. **R4 is absent**: later dodges are
   unchanged.

### D.2 Artillery: movement-reached (Gate B)

1. The **Release** content interaction completes (requires sling READY).
   `getEffects(ctx)` computes the landing point from the pull, once. It picks a
   first-free `shell-<n>` id against the runtime World (a proof-content helper
   mirroring `map/main.js:473-477`; not an engine allocator). Effects, in order:
   - `changeEntityState sling FIRING`;
   - `spawnEntity`: a shell with `movement{speed, target, arrivalRadius:2, announcesOutcome:true}`;
   - `armWorldMoment{momentId:'shell-landed', subjectId:<shell>, on:'ARRIVED'}`;
   - `armWorldMoment{momentId:'shell-impact', subjectId:<shell>, on:'BLOCKED'}`.
2. Movement carries the shell. It is not an actor, so it has no Action, no
   Intent and no `movement:committed`. The player acts freely.
3. **ARRIVED** → `shell-landed` reads `withinDistance{other:'target-1', distance:16}`:
   - **met:** `changeEntityState target-1 HIT`, `changeEntityState sling READY`, `removeEntity @subject`;
   - **unmet:** `changeEntityState sling READY`, `removeEntity @subject`;
   - `shell-impact` is superseded.
4. **Gate closed mid-flight** → zero-displacement slide → **BLOCKED**:
   - `shell-impact` (`check: null`) → **met**: `changeEntityState sling READY`, `removeEntity @subject`;
   - `shell-landed` is superseded.
5. Exactly one resolution per shot. The sling returns exactly once. Nothing is
   predicted at release.

### D.3 Aquarium Keeper: recurring closed-loop (Gate C; no new engine code expected)

1. **Switch on** (content interaction): `changeEntityState tank LIT`,
   `armWorldMoment{momentId:'fish-hunger', subjectId:'fish-1', after:6}`.
2. `fish-hunger`: `check: stateIn{states:['FED']}`.
   - **met:** `changeEntityState @subject PECKISH`, `armWorldMoment{momentId:'fish-hunger', subjectId:'@subject', after:6}`.
   - **unmet:** `changeEntityState @subject HUNGRY`, `armWorldMoment{…, after:4}`.
3. Timeline:
   - t = 6: met → PECKISH, next due 12;
   - t = 12: unmet → HUNGRY, next due 16;
   - **feed at 14** (`changeEntityState fish-1 FED`, content interaction);
   - t = 16: met → PECKISH, next due 22.

   Feeding changed what the moment did, and the successor was armed from the
   resulting state.
4. A re-armed moment never resolves in its arming step.
5. Removing the fish orphans the chain explicitly.
6. No swimming, no gradual drift, no sluggishness.

---

## E. Cancellation and lifecycle (final: no gameplay cancellation in V1)

| Case | Behaviour | Record |
|---|---|---|
| STOP | `PlayMode.stop()` → `worldMoments.dispose()`: every PENDING → TERMINATED(`stopped`). No consequences. Then the runtime World and its timers are discarded. | Diagnostic + `{stopped:n}` |
| Subject disappears | Orphan scan (4.1) in the same step → `orphaned`. A later timer → `stale-announcement`. | Diagnostic |
| Same id, different instance | Identity mismatch → `orphaned`. Never inherited. | Diagnostic |
| Owning process disappears | The process *is* the subject instance in V1, so this is the same as subject disappearance, or STOP. | Diagnostic |
| Sibling resolved | `superseded`. | Diagnostic |
| Invalid runtime reference at arming | Rejected (§C.2). | Diagnostic + `console.warn` |
| Invalid definition | Dropped as a whole at load, with a warning. Reference validation reports it before runtime. | Validator issue + warning |
| Consequence target missing | Resolution proceeds; `missingTargets` is recorded on the Observation. | Observation field |
| Unclaimed movement outcome (Gate B) | Discarded. | Diagnostic |
| **Gameplay cancellation** (disarm, intercept, switch off) | **DEFERRED.** No effect type exists. A game can remove the subject, which terminates explicitly as `orphaned`. | — |

---

## F. Save/reload model (unchanged in principle)

| Authored and saved | Runtime only |
|---|---|
| `worldMomentDefinitions`, conditional spread (absent when empty: legacy bytes unchanged) | Pending records, seq, step, simTime, subject bindings, the `announced` set, diagnostics |
| Registered entity definitions of the subjects | R3 timers in `World._timers`, movement targets of spawned bodies, the movement-outcome list |
| Arming causes in **code-registered** content interactions | — |

- AUTHOR → SAVE → RELOAD preserves definitions, not live progress.
- PLAY starts with nothing pending.
- A runtime snapshot (validation only) contains definitions and committed
  bodies. A spawned shell reappears only if its type is registered, and then
  inert: no target, no moment.
- No checkpointing. No editor UI.

---

## G. Validation (summary; exact checks in the plan)

| Gate | Page |
|---|---|
| A | `validation/r3-gate-a-scheduled-resolution.html` |
| B | `validation/r3-gate-b-movement-resolution.html` |
| C | `validation/r3-gate-c-recurring-resolution.html` |
| D | `validation/r3-gate-d-acceptance.html` |

All four are registered in `validation/all.js` and pin:
- the existing baseline (62/64 green; PRE-EXISTING failures:
  `perceptable-showcase-v0`, `ziloplayer-integration`);
- Intent identity;
- deterministic replay;
- no render-clock dependency;
- exactly-once resolution;
- the explicit Observation order;
- the same-step invariant;
- the P1 audit;
- STOP;
- save/reload;
- expression irrelevance;
- inspection read-only;
- reference-validation failures;
- runtime identity reuse;
- unchanged ordinary Movement;
- the R1/R2/R4/P1 non-solution demonstrations.

---

## H. Regression risks

| Area | Risk | Pin |
|---|---|---|
| Movement arrival / semantic commit | Editing arrival branches could alter `movement:committed` for player moves | Flag-guarded paths only. Golden unflagged traces captured before Gate B. `movement-source-v0` |
| Blocked movement / stall / 8 s backstop | Zero-displacement termination leaking to unflagged bodies | Flag guard. Gate B checks that the stall and backstop persist for the player |
| Player-requested Move / Move Network / direct control | Indirect: none read `movement` | Existing gates green |
| World timers | Shared list; stale R3 entries until due | Insertion order is unchanged for existing timers. Stale announcements are diagnosed |
| Effects | Two arms in one list; spawn-before-arm ordering | Arm rejects a missing subject visibly |
| Observation counts | New record type when R3 is active | No existing map has definitions. Counts per type |
| STOP / repeated PLAY | Missing `dispose()` call; leaks across sessions | Per-Engine resolver. Dispose summary asserted. PLAY/STOP × N |
| Saved maps (≈40 byte-identical gates) | A new unconditional key would change every map | **Conditional spread** + legacy-bytes check |
| Reference validator | Moving code around the early return could change Move Network results | The R3 block is inserted *before* `:48`, with no edits to existing blocks. `authoring-reference-validator` and `workshop-repair` stay green |
| Other Engine roots (Zilo / demo / scene / harnesses) | Unexpected work or Observation | Inert without definitions or injection. The Zilo gate stays at baseline |
| Module URLs / cache tags | Two `?v=` variants of `RequirementEvaluator.js` give separate handler registries | Import it untagged, exactly as `InteractionSystem.js` does |

---

## I. Alternatives rejected (Revision 1 entries preserved, Revision 2 additions marked ²)

| Alternative | Why rejected |
|---|---|
| Resolve at scheduling/release time | Not authoritative (Artillery A5; Dodge Dojo D3). |
| The player confirms the world moment | The human resolves the moment, which is the opposite of R3. |
| Scene / render clock | Wall-clock dependent; Scene conducts expression. |
| Spatial Commit | Render-clock position commit; no evaluation. |
| Manaic Impulse | Expression receivers only. |
| Throwaway entities as timer handles | Identity as a handle; state moved off the subject (Aquarium Q4). |
| MovementSystem owning consequences | Breaks "announce truth, not meaning"; invites R1/R2/R4. |
| A world moment every simulation step | P1 by another name. |
| Universal movement facts for all bodies | Larger regression surface than an opt-in flag. |
| EventBus `world:moment` bridged by Presentation | Broadens EventBus and Presentation. |
| A resolver-owned countdown clock | A second time source. |
| Conditional/evaluating Effect types | Scripting. |
| Redefining RequirementEvaluator ctx | Silent actor-meaning change. R3 only *calls* existing handlers. |
| Conjunctions, per-read missing policies, choice among candidates | Not demonstrated; choice risks AI. |
| Destinations for existing world bodies | Outside R3 (the Aquarium ruling). |
| ² A fixed recurrence floor (0.25 s or any number) | Arbitrary. The same-step invariant plus the P1 usage rule replace it. |
| ² `cancelWorldMoments` + `world.moment.cancelled` | Not earned by the three games. DEFERRED. |
| ² Re-arm supersedes a pending moment | Implicit cancellation by another name. Rejected as `already-pending`. |
| ² `emitEvent` / `giveItem` / `removeItem` / `changeCollision` in outcomes | Not demonstrated. `emitEvent` could also impersonate the `move-control:requested` player channel. DEFERRED. |
| ² The `a`/`b` operands, or exposing `actor`/`target` | Two-sided operands are not demonstrated; actor vocabulary is wrong for world subjects. |
| ² A separate process object or a global identity allocator | The subject instance already identifies the process. Object identity solves id reuse. |
| ² The no-slide rule for flagged bodies | Beyond "Movement could not continue". Edges toward collision semantics. |
| ² Map arming controls, an editor panel, an authoring language | Not earned (the arming ruling). |

---

## J. Smallness test (Revision 2)

> Does this proposal add only the missing relationship independently
> demonstrated by Dodge Dojo, Artillery and Aquarium Keeper?

**Architectural concepts introduced: 2.**
1. **World-moment resolution:** a final simulation phase that resolves armed
   moments, bound to runtime subject instances, through existing requirement
   semantics and existing effects. Gates A and C.
2. **Opt-in autonomous movement outcome announcement:** Movement reports
   ARRIVED/BLOCKED facts for flagged bodies only. Gate B.

**Not counted as new architecture** (each reuses an existing pattern):

| Item | Existing pattern it reuses |
|---|---|
| The definition document | The optional-authored-document pattern of `manaicDefinition` / `moveNetworkDefinition` |
| `armWorldMoment` registration | The public `EffectSystem.register` |
| `withinDistance` / `stateIn` | Adapters over the existing `inRange` / `targetStateIn` |
| The Observation record | The existing ObservationSystem, with injected-collaborator emission like SpatialCommit/Manaic/Move Network |
| Diagnostics and inspection | The bounded-trace / `inspect` pattern of SpatialCommit, Manaic and Move Network |
| Reference checks | The existing `validateAuthoredMapData` |

**API/data vocabulary introduced: 11 items.**
1. MapData `worldMomentDefinitions` `{id, check, met, unmet}`.
2. Check `withinDistance {other, distance}`.
3. Check `stateIn {states}`.
4. Effect `armWorldMoment {momentId, subjectId, after|on, cause?}`.
5. Token `'@subject'` (effect id fields only).
6. Observation `world.moment.resolved`, with enums trigger `time|ARRIVED|BLOCKED` and outcome `met|unmet`.
7. Movement component field `announcesOutcome`.
8. `MovementSystem.takeOutcomes()`.
9. Resolver composition API `resolveStep(dt, outcomes)` / `dispose()` / `observationSystem`.
10. Inspection `inspectPending()` / `getDiagnostics()`.
11. Validator codes: four new, plus the existing `missing-entity`.

**Critical answer.**
- Every item is required by at least one *accepted independent* route, and
  none is game-specific.
- The removable extras from Revision 1 are gone: cancellation, its
  Observation, the floor, and four unearned outcome effect types.
- The remaining risks to watch:
  - `'@subject'` is the only substitution, restricted to id fields; it must
    never grow into templating;
  - re-arming is bounded by declared ids, one pending moment per (instance,
    trigger), a resource budget, the same-step invariant and the P1 audit;
  - the zero-displacement BLOCKED rule touches Movement, but only for flagged
    bodies, and it ends an attempt rather than adding contact physics.
- Nothing provides:
  - **R1:** no contribution to player resolution; outcome effects cannot
    write position;
  - **R2:** no retained or evolving motion; flagged bodies stay
    destination-seeking at constant speed;
  - **R4:** no player-resolution parameter is touched;
  - **P1:** no per-step trigger, no numeric writes;
  - **AI** (no choice), **physics**, **scripting**, a **general scheduler** or
    **autonomous navigation**.

**Verdict: passes.** The pending budget is a resource bound in house style
(Manaic and the traces use the same), not a design minimum. Its value is
review item K1.

---

## K. Remaining open questions

1. Pending budget value (provisional 32). Demonstrated needs are about 2–3
   for Dodge Dojo, 2 per live shell, and 1 per fish.
2. Should the P1 audit also exist as a reference-validator *warning*
   (self-re-arm delay ≤ one step)? Proposed: validation-only, because the step
   length belongs to the loop configuration, not to MapData.
3. Observation field set (`check`, `consequences`, `missingTargets`,
   `otherMissing`, `armedBy`, `simStep`, `simTime`): confirm, or trim.
4. Directory name `src/world-moment/`, matching `src/spatial/` and
   `src/move-network/`.
5. Cache-tag policy: bump `?v=` only in runtime-path importers of changed
   modules (listed per gate in the plan). Leave validation pages' existing tags
   alone.
