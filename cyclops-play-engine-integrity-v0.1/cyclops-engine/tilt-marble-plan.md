# Tilt Marble — plan and HARD STOP report

Date: 2026-10-01. Status: **HARD STOP before any game code.** I changed no
engine, content or validation file. Lantern Keeper stays stopped. Its plan
remains uncommitted.

Paths are relative to `cyclops-play-engine-integrity-v0.1/cyclops-engine/`.

## Recorded findings (user, 2026-10-01)

**R2 — Retained Motion (confirmed).** Play Engine has no simulation-clock state
for a world-owned body's motion that persists between steps independently of a
destination, can be changed by ongoing simulation influences, and contributes
to subsequent position.

R2 stays separate from **R1 — Contested Resolution**, which is about an
independent world influence taking part in resolution while player Intent is
preserved. Both currently run into MovementSystem. That shared location is
architectural evidence, but it does not make them the same seam.

**P1 — Continuous Numeric Evolution (pattern under observation, not a
proposal).** Authoritative numeric state needs to evolve on successive
simulation steps from other authoritative values. Two creations show it:
- Lantern Keeper: wind and coverage change flame warmth.
- Tilt Marble: tilt changes the marble's retained motion.

Push Square does not count. Nothing is to be modified for R1, R2 or P1.

## Ownership paragraph

The player owns the board tilt and nothing else. The marble is world-owned.
Its motion comes from the slope it sits on and from the motion it already has.
The player never commands the marble's position or destination. The board rim
contests the marble, and so does the marble's own retained motion. The
player's tilt is not contested. What the player should feel: "I control the
slope, not the marble." That includes overshooting because of tilt applied a
moment earlier.

## Minimum requirements, from source

| Requirement | Verdict | Evidence |
|---|---|---|
| Persistent sim-clock motion | **PARTIAL** | `MovementSystem.update` keeps moving a body between steps without fresh input (`src/movement/MovementSystem.js:56-96`). That motion only seeks a destination, and only the player actor gets one, via Intent → `ActionSystem` (`src/action/ActionSystem.js:44,65,108`). Nothing else in the engine calls `moveTo`. |
| Player-owned tilt value | **PARTIAL** | No Intent shape exists for tilt. Only move/interact/cancel exist (`src/intent/IntentSystem.js` header). A tilt *can* be expressed through composition: the standard player actor acts as a puck on a tilt pad, and its offset from the pad centre is the tilt. That offset is numeric, owned by the simulation and player-owned (probe T1). Board `orientation` cannot do this job: it is one planar angle, writable only through render-clock Spatial Commit. The player entity is fixed by `createPlayer` (`src/content/entities.js:109`); a map can author only where the player spawns. |
| World-owned marble state | **EXISTS** (data) | Any entity has a position, and numeric components are allowed (your decision, 2026-10-01). No simulation-clock owner advances such state for a non-actor entity. |
| Acceleration (or equivalent) | **GAP** | Speed is a constant (`MovementSystem.js:71`). No Effect writes a component (`src/effects/EffectSystem.js` handlers). Probe T2 measured 130.0 px/s at steps 1, 10 and 30. |
| Retained movement after input changes | **GAP** | World stores no velocity. A new target replaces the old one immediately (`MovementSystem.js:30`, `ActionSystem.js:56-57`). Arrival snaps the body to the target and stops it (`MovementSystem.js:65-76`). Probe T2: overshoot is impossible, and a mid-flight reversal changes direction within one step (−2.17 px). |
| Board bounds/contact | **PARTIAL** | The rim exists as World truth: wall tiles and out-of-bounds cells (`src/world/World.js:196,205-217`). Movement slides along them (`MovementSystem.js:88-96`). Contact is silent and exists only inside target seeking. Probe T3: the marble presses against the rim forever with its target still set, and 0 events are emitted. There is no contact response for retained motion, because retained motion does not exist. |
| Goal detection | **PARTIAL** | Spatial predicates exist but are evaluated only when someone makes a request: `requiresEntityPositions` (`src/move-network/MoveNetworkSystem.js:45-56`) and `inRange` (`src/interaction/RequirementEvaluator.js`). The world never checks them each step. `movement:committed` fires only for an actor's requested direct move (`MovementSystem.js` publish). Probe T4: reaching the goal emits nothing. |
| Deterministic simulation | **EXISTS** (sim clock) | Fixed step (`src/engine/GameLoop.js:57-62`), timers run on `dt`, and there is no randomness. Any non-sim mover (Motion, Spatial Commit) runs on the wall clock. |

## Existing-language attempts, each rejected by source

- **Marble as the player actor:** the player would then command the marble's
  destination directly. That breaks the design, and it would still have no
  momentum (T2).
- **Motion clip + Spatial Commit:** this is a pre-authored animation, which is
  forbidden. It also runs on the render clock and cannot respond to tilt.
- **Particles:** they already integrate velocity under gravity
  (`src/presentation/ParticleSystem.js:463-466`). But they are identity-free
  expression on the render clock and can never be truth.
- **Timer/Effect chains:** Effects cannot change position. The only way around
  that is replacing the entity, or registering a game-specific Effect type,
  which would be a new runtime. That is a HARD STOP.
- **Move Network:** it describes finite authored availability. It has no
  continuous state.

## Classification (deliberately not "physics")

- **Lack of velocity/momentum: YES, primary.** This is the first thing Movement
  cannot give even when handed targets (T2).
- **Lack of continuous numeric simulation: YES.** No simulation-clock rule lets
  one World value (tilt) change another entity's state each step (T1).
- **Lack of contested resolution: NO.** Nothing is contested: the board takes
  the tilt as-is, and the marble has no requester.
- **Lack of suitable contact/bounds: PARTIAL, secondary.** The rim's geometry
  exists. A contact response for retained motion cannot exist without that
  motion.
- **Something else: goal detection, secondary.** Conditions are checked at
  request time only, never by the world each step. A "player sinks the marble
  on request" variant could compose from existing parts, but only once the
  marble can move.
- **Friction, not blocking:** tilt has to go through a player-puck proxy,
  because there is no tilt Intent shape and the player definition cannot be
  authored.

## Smallest missing primitive

**Retained motion:** the engine has no simulation-clock state for a world-owned
body that persists between steps without a destination, accumulates from an
ongoing influence (tilt), and is integrated into position. Proposed name for
your confirmation: **R2 — Retained Motion**.

I did not implement it. ParticleSystem already has the right shape
(`ParticleSystem.js:463-466`), but in the expression domain. I record that as
evidence only, not as a proposal to promote it.

## Comparison with R1 — Contested Resolution

- **Not the same seam.**
  - R1 needs two independent sources acting on one body, with the player's
    standing request preserved. It does not need retained motion: a body that
    returns at constant speed would satisfy R1's ownership rule.
  - Tilt Marble needs retained motion and has no contest. It would stay blocked
    if a minimal R1 existed, because the marble has no request to resolve
    against. Equally, R1 is not satisfied by velocity alone.
- **Same location, different need.** Both fail at `MovementSystem`, the only
  simulation-clock writer of a body's position. Its single input is a
  destination derived from an actor's Intent. This is a shared *place*, not a
  recurring seam.
- **One genuine recurrence, a pattern worth watching (two creations, not a
  seam).** Tilt Marble's tilt → marble state each step is the same kind of need
  as Lantern Keeper's secondary GAP-2 (cover × wind → warmth each step): a
  simulation-clock rule that changes a world-owned numeric value every step from
  other current World values. Neither is R1. Push Square is not counted as
  evidence.

| Need | Lantern Keeper | Tilt Marble |
|---|---|---|
| R1 Contested Resolution | yes (blocking) | no |
| R2 Retained Motion | not shown (prototype missing) | yes (blocking) |
| Continuous numeric evolution | yes (GAP-2) | yes |
| World-evaluated goal/contact event | not reached | yes (secondary) |

## Corrections to the run's assumptions (preserved)

- Collision and blocking exist: `World.isWalkable` and `collision.blocksMovement`.
- Capability exists: `actorHasCapability`.
- A Manaic Impulse is expression-side (Particle/Light/Surface), not a World force.
- Spatial Commit commits a position on the render clock. It does not resolve anything in the simulation.
- Scene is not a simulation-clock cause mechanism. It is called directly, on `performance.now()`.
- The current engine location (`cyclops-play-engine-integrity-v0.1/cyclops-engine/`) supersedes the stale root documentation.

## Tests I would write (not written: blocked)

These would live in `validation/tilt-marble.html/.js`, registered in `validation/all.js`:

- The tilt equals what the player set on every step.
- The marble keeps moving after the tilt returns to zero.
- Overshoot happens after a reversal.
- The rim stops the marble without position edits from outside the simulation.
- Goal detection gives one Observation per sinking.
- The same input log produces an identical run.
- Save and reload of non-default board and goal layouts.
- STOP leaves the map byte-identical.

## Evidence

Disposable `rolling-probe.mjs` (session scratchpad only) uses the real,
unmodified engine modules. Output:

```text
T1 tilt numeric and player-owned; marble unmoved after 60 steps
T2 130.0/130.0/130.0 px/s; overshoot=false; reversal dx=-2.17 (no retention)
T3 marble held at rim (608,240), target still set, 0 contact events
T4 marble at goal, 0 world-side events
```
