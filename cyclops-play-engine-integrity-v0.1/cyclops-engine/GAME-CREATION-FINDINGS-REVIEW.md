# Game Creation Findings Review

Date: 2026-10-01. Five creation attempts on Cyclops Play Engine, under
Foundation Freeze with source-first and HARD STOP rules. **No engine, content
or validation file was changed.** Every finding comes from source reading plus
a disposable headless probe that imports the real, unmodified modules (session
scratchpad only). All documents are uncommitted.

Per-game detail lives in these files (paths relative to
`cyclops-play-engine-integrity-v0.1/cyclops-engine/`):
- `lantern-keeper-plan.md`
- `tilt-marble-plan.md`
- `dodge-dojo-plan.md`
- `artillery-plan.md`
- `aquarium-keeper-plan.md`

Cross-reference: Aquarium Keeper was subsequently accepted as the third
independent R3 finding. The R3 proposal-for-review is
`R3-WORLD-TIMED-RESOLUTION-REVIEW-BRIEF.md`.

## 0. Baseline and verification status

- `validation/all.html` was run once in headless Chromium before anything was
  touched. It has 64 suites: 62 green, 2930 checks counted, 2 failures. Both
  failures are **PRE-EXISTING** and were not investigated:
  - `perceptable-showcase-v0`: one pixel-threshold check;
  - `ziloplayer-integration`: an aggregate timeout.
- **UNVERIFIED:** no headed browser run, no real audio, no human input timing,
  and no human play. No game was built, so nothing was playtested.

## 1. Outcomes

| Game | Central question | Result | Primary blocker | Secondary |
|---|---|---|---|---|
| Lantern Keeper | Can a player keep owning an action while the world independently contests its result? | HARD STOP | **R1** | P1 (warmth) |
| Tilt Marble | Can the player own the slope while the marble owns its motion? | HARD STOP | **R2** | P1 (tilt → motion); silent rim/goal (R3-shaped, not counted) |
| Dodge Dojo | Can a consequence persist and shape a later action's resolution, with Intent intact? | HARD STOP | **R3** (scheduled route) and **R4** | — |
| Artillery (top-down) | Can authority pass player → simulation → player? | HARD STOP (takeover works) | **R3** (movement-reached route) | — |
| Aquarium Keeper | Can the world evolve meaningfully without input, with interventions consequential? | HARD STOP | Closed-loop autonomy, which matches **R3** by both routes | P1 (graded drift); R4-analogue |

## 2. Capabilities positively demonstrated

1. **Intent integrity.** Nothing in the world can rewrite a player's Intent.
   Every probe confirmed it (`src/intent/IntentSystem.js:26-41`).
2. **Persistent discrete consequence shaping later play.** This already works
   through walkability, availability, completion effects, and selection among
   pre-authored Move variants with a role-level Intent (Dodge Dojo D1;
   `reciprocal-two-zone-consequence` 60/60).
3. **Player → world authority transfer.** A released, world-owned body travels
   on its own toward a target on the simulation clock, deterministically, while
   the player does something else (Artillery A1–A4). Two caveats are preserved
   as findings, not practice:
   - `spawnEntity` had never been used by content;
   - the target is pre-set as component data, bypassing `moveTo`.
4. **Open-loop autonomous world evolution.** After one player-started action, a
   finite authored schedule of authoritative state changes runs with no input
   and replays identically (Aquarium Q1).
5. **Deterministic simulation clock.** Fixed step, timers run on `dt`, no
   randomness (`src/engine/GameLoop.js:57-62`).
6. **Binary contact.** Wall tiles, out-of-bounds cells and blocking entities
   stop or slide a body (`src/world/World.js:196,205-217`), and a door's state
   can change later movement.

## 3. Named findings (none implemented)

| Id | Definition | Evidence | Status |
|---|---|---|---|
| **R1 — Contested Resolution** | Cannot resolve an independent world influence against a player's standing request on the simulation clock while keeping Intent, Resistance and resulting state independently inspectable. | Lantern Keeper (Push Square is supporting only) | Single-game |
| **R2 — Retained Motion** | No simulation-clock state for a world-owned body's motion that persists independently of a destination, can be changed by ongoing influences, and contributes to later position. | Tilt Marble | Single-game |
| **R3 — World-Timed Resolution** | A world-owned process can reach a resolution moment independently of player Intent, but there is no simulation-clock path for that moment to be announced, evaluate current authoritative state, and produce authoritative consequences. | Dodge Dojo (scheduled), Artillery (movement-reached); Aquarium matches both routes (candidate, your acceptance pending) | **Recurring**: 2 accepted, 1 candidate |
| **R4 — State-Shaped Resolution** | Persistent authoritative state cannot modify how a later player-owned action resolves while preserving its Intent. | Dodge Dojo | Single-game; Aquarium shows an analogue for world-owned bodies |
| **P1 — Continuous Numeric Evolution** | Authoritative numeric state needs to evolve on successive steps from other authoritative values. | Lantern Keeper (warmth), Tilt Marble (tilt → motion); Aquarium graded drift (secondary) | Pattern under observation |

The three R3 routes stay distinct and must not collapse into one assumption:

- **Scheduled moment (Dodge Dojo).** The timer fires on time; only the
  evaluation is missing.
- **Movement-reached moment (Artillery).** The moment itself is not announced
  for world-owned bodies. Movement knows the arrival instant
  (`src/movement/MovementSystem.js:65-68`) but publishes it only for requested
  moves. The evaluation is also missing.
- **Recurring, self-continuing moments (Aquarium).** Both of the above, plus
  the consequence must continue the same process: the next tick, the next
  destination.

Smaller single-game findings:
- **No tilt or aim Intent shape.** The player-actor proxy works. The player
  definition cannot be authored (`src/content/entities.js:109`).
- **Silent contact.** A blocked body stalls with its target still set (Tilt
  Marble T3, Artillery A5).
- **No world-side request for an existing body's movement.** Only Intent, or a
  target set at birth, can move a body.
- **Nothing authoritative starts at PLAY.** A player action must start it.

## 4. Recurring vs single-game

- **Recurring (primary blocker in two or more different games):** R3.
- **Pattern (two games, not the primary blocker in all):** P1.
- **Single-game:** R1, R2 and R4. Keep watching.
- **Not counted as evidence:** Push Square, Tilt Marble's rim/goal behaviour,
  and every alternate design.

## 5. Shared architectural locations (no shared abstraction assumed)

1. **The simulation clock has three owners.** Each finding meets at least one
   of them:
   - `ActionSystem`: player-driven;
   - `MovementSystem`: one Intent-derived target, constant speed, binary
     walkability;
   - World timers: fixed, unconditional, uncancellable data.

   `Engine.update` is the only simulation entry point (`src/engine/Engine.js:42-45`).
   Everything added since v0.1 runs on render-clock `performance.now()`: Scene,
   Motion, Spatial Commit, Manaic, Move Network, Eye (`src/map/PlayMode.js:265-291`).
2. **MovementSystem is the closed resolver.** R1, R2, R4 and the Artillery R3
   route each stop here, each needing a different relationship:
   - contest (R1);
   - retention (R2);
   - parameterisation (R4);
   - an announced moment (Artillery R3).

   This is the same location, not the same seam.
3. **Evaluating current truth on the simulation clock only happens inside
   player-originated Actions** (requirements, `getEffects(ctx)`) **and Move
   requests** (`requiresEntityPositions/Orientations`). That is why every R3
   route fails.
4. **The right shapes already exist, in the expression domain:**
   - `ScalarInfluenceTarget`: base plus contributions → resolved (R1 shape);
   - `ParticleSystem` velocity and gravity integration (R2 shape);
   - Move Network spatial predicates: request-time evaluation (R3-adjacent).

   This is evidence of vocabulary, not a promotion route.

## 6. Expressible alternate designs (not built, not counted as success)

- **Turn-based Dodge Dojo:** the player triggers the strike resolution. This
  removes the world-timed pressure.
- **Predicted-outcome Artillery:** the result is decided at release. It is
  wrong when the world changes mid-flight (A5).
- **Player-confirmed-landing Artillery:** the existing Move Network pattern. The
  human resolves the shot, not the world.
- **Finite-tier "heavier" dodges:** pre-authored render-clock Move variants.
- **Aquarium "living backdrop":** an open-loop schedule only.

**Rejected:** Aquarium's disposable clock-token cancellation, which uses entity
identity as a timer handle.

## 7. Deferred designs

- **Side-view / gravity / in-flight-wind Artillery.** It would deliberately
  demand retained or evolving motion.
- **Lantern Keeper prototype comparison:** `lantern-keeper.html` is MISSING.
- **CyclopsView Fun shelf:** MISSING.

## 8. What each game independently demanded

- **Lantern Keeper:**
  - a player's standing request and an independent world influence resolving
    together;
  - graded warmth evolving from cover and wind;
  - warmth that cannot recover from fully out.
- **Tilt Marble:**
  - a world-owned body that keeps and accumulates motion under an ongoing
    player-owned influence;
  - announced contact and goal arrival.
- **Dodge Dojo:**
  - a world-scheduled moment that reads the player's resolved position;
  - persistent state shaping how a later dodge resolves.
- **Artillery:**
  - a takeover, which works;
  - an announced arrival or impact that evaluates the world and returns control.
- **Aquarium Keeper:**
  - world processes that read current state each time they advance, and so
    continue themselves;
  - world bodies receiving successive destinations;
  - interventions that change the future, not only the present.

## 9. Which findings have earned an engine-seam proposal for review

- **R3 only.** It is the primary blocker in two genuinely different creations
  (Dodge Dojo and Artillery), with Aquarium as a third candidate. By the run's
  rule this earns a **proposal for review**, not an implementation.
- **R1, R2 and R4 have not earned one:** each is a single-game finding.
- **P1 has not earned one:** it remains a pattern under observation.

## 10. Smallest candidate next step (not implemented)

Write an **R3 review brief**, a document only. It would hold:
- the three recorded routes, side by side;
- the questions any proposal must answer;
- acceptance criteria taken from the tests the games already specified.

The questions any proposal must answer:
1. What announces a world moment (a scheduled time, a movement arrival or
   contact)?
2. What current authoritative state it may read, and how narrowly. The existing
   precedent is a single-meaning receptor such as `requiresEntityPositions`.
3. Which consequences it may produce: existing Effects only, or more.
4. That Intent remains untouched.
5. One Observation per moment.
6. That it runs only on the simulation clock and replays deterministically.
7. How pending world processes behave across STOP and save. Timers are not
   serialized today.
8. Whether scheduled and movement-reached moments need one mechanism or two.
   This must be decided by evidence, not assumed.

The brief would deliberately *not* choose a mechanism, name a system, or
touch MovementSystem.
