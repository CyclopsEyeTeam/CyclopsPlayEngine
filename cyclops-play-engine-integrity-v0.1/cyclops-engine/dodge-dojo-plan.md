# Dodge Dojo — plan and HARD STOP report

Date: 2026-10-01. Status: **HARD STOP before any game code.** I changed no
engine, content or validation file. Lantern Keeper and Tilt Marble remain
stopped. All plans are uncommitted.

Paths are relative to `cyclops-play-engine-integrity-v0.1/cyclops-engine/`.

## Recorded findings (user, 2026-10-01)

**R3 — World-Timed Resolution (confirmed; was DD-1).** The simulation cannot
independently initiate a timed world event that evaluates authoritative current
World state at its resolution moment.

Sharpened after Artillery, and now recurring: a world-owned process can reach a
resolution moment independently of player Intent, but Play Engine lacks a
simulation-clock path for that moment to:
- be announced;
- evaluate authoritative current World state;
- produce authoritative consequences.

Dodge Dojo is the *scheduled-strike* route. See `artillery-plan.md`.

**R4 — State-Shaped Resolution (confirmed; was DD-2).** Persistent
authoritative state cannot modify how a later player-owned action resolves
while preserving that action's Intent.

How the four findings differ:
- **R3** is about the world choosing *when* resolution occurs and reading
  authoritative state at that moment.
- **R4** is about existing authoritative state taking part in *how* a new
  player-owned action resolves.
- Both stay separate from **R1** (Contested Resolution) and **R2** (Retained
  Motion).
- None of the four is to be promoted into an engine change.

**Positive finding, preserved.** Play Engine already supports several forms of
persistent discrete consequence affecting later gameplay:
- walkability;
- availability;
- completion effects;
- selection among pre-authored Move variants.

So the gap is narrower than "persistent consequences don't exist".

**Turn-based Dodge Dojo = EXPRESSIBLE ALTERNATE DESIGN.** Do not build it, and
do not count it as Dodge Dojo succeeding. It removes the world-timed strike
pressure that the intended game exposed. The original Dodge Dojo remains HARD
STOPPED.

## Ownership paragraph

The player owns the dodge: where to step and when. The world owns the strikes
(the dojo's training arm): their telegraph, timing and target lane. A strike
contests a dodge by landing before the dodge resolves out of its lane. A hit
leaves a lasting mark that makes later dodges heavier and noisier, but every
later dodge still goes exactly where the player asked. The player should feel:
"I moved where I meant to, but I'm slower because I got hit earlier."

## Central question

> Can a consequence produced by one resolved action persist as authoritative state
> and alter how a later player-owned action resolves, while the later Intent
> remains exactly what the player requested?

From source, the answer is **yes in binary or finite forms, and no for the
graded form that Dodge Dojo needs.** Separately, **the hit itself cannot be
produced**, because the world cannot originate a resolution.

## Requirements, from source

| Requirement | Verdict | Evidence |
|---|---|---|
| Player-owned dodge (Intent) | **EXISTS** | `move` intent from click or keys (`src/input/InputSystem.js:171,196-213`). It is latest-wins and never written by the world (`src/intent/IntentSystem.js:26-41`). |
| Dodge resolves on the sim clock | **EXISTS** | `MovementSystem.update` (`src/movement/MovementSystem.js:56-96`). |
| World-owned, telegraphed strike schedule | **EXISTS** (finite authored, sim clock) | Nested `scheduleAfter` + `changeEntityState` on a strike marker (READY → WINDING → STRIKING) (`src/effects/EffectSystem.js:49,74`; `src/world/World.js:222-243`). It must be started by an Interaction completion (e.g. "bow") and is deterministic. Presentation's `stateChanged` response can express the telegraph. |
| Strike resolves against the player's resolved position (hit/miss) | **GAP — DD-1** | Scheduled effects are fixed data chosen when scheduled (`EffectSystem.js:74-76`). Probe D3: the player is safe in lane B and is bruised anyway. Evaluation of current truth (`getEffects(ctx)`, requirements, `getAvailability`) runs only inside an Action the player requested. Probe D4: the strike cannot be an Action, because only the player's Intent starts Actions and the dodge supersedes it (`src/action/ActionSystem.js:44-57`). On the Move/Scene path there is no world clock: Scene is called directly (`src/scene/SceneSystem.js:266`), and a network has a single current Move (`src/move-network/MoveNetworkSystem.js:25`), so a world strike cannot run alongside the player's dodge. |
| Hit persists as authoritative state | **EXISTS** | Player `state` via `changeEntityState`, and a numeric count via `giveItem`/Inventory (probe D2: BRUISED, 3). Numeric state is allowed by your decision. No Effect writes an arbitrary numeric component, so Inventory is the only numeric increment. |
| Later dodge resolves heavier/noisier, Intent intact | **PARTIAL — DD-2** | Intent is intact in every case. See the table below for which forms of change exist. |
| Deterministic | **EXISTS** (sim path) | Fixed step, timers on `dt`, no randomness. Note: "noisier" needs deterministic deviation, and the sim side has no seeded source. |
| One Observation per hit | **EXISTS** | A state change produces one `stateChanged` presentation response and Observation (PresentationSystem `_onStateChanged`). |

**How a consequence can change a later action (DD-2 detail)**

| Form | Status | Evidence |
|---|---|---|
| Path walkability | EXISTS | Probe D1: an opened door turns a blocked move into a completed one, with the later Intent identical (`changeCollision`, `src/world/World.js:205-217`). |
| Availability, i.e. *whether* an action can happen | EXISTS | `targetStateIn` (`src/interaction/RequirementEvaluator.js:62`) and content `getAvailability`. |
| Completion effects | EXISTS | Content `getEffects(ctx)` may branch on current truth (e.g. `open` in `src/content/interactions.js`). |
| Finite authored variant selection, render clock | EXISTS | A direct-control role Intent names only role + target. The Move variant is picked from the current, consequence-bearing Move identity (`src/move-network/MoveInteractionAdapter.js:45-52,77-88`). This is proven green in today's baseline by `reciprocal-two-zone-consequence` 60/60. The variants are pre-authored Motion clips. |
| Graded change to the body's own resolution (heavier, noisier) | **GAP** | Movement reads only target, a constant `speed` (`MovementSystem.js:71`) and walkability. Action `duration` is a static definition value (`ActionSystem.js:101`). Probe D2: the bruised and clean dodge traces are identical at every step. |

## Smallest missing relationships

- **DD-1 — world-originated resolution (blocks first).** The world can schedule
  an occurrence on the simulation clock, but that occurrence cannot evaluate
  current authoritative state to decide its consequence. Every evaluating
  resolution belongs to an Action or Move the player requested. Without DD-1
  there is no hit and no miss.
- **DD-2 — consequence-parameterised resolution (the central question).**
  Persistent authoritative state cannot take part in *how* a later player-owned
  body resolves on the simulation clock (speed, responsiveness, precision). It
  can only:
  - change walkability;
  - gate whether an action is available;
  - change an Action's completion effects;
  - select among finite pre-authored render-clock Motions.

Both labels are provisional working names for your review, not R-numbers. I
implemented neither.

**Not offered silently:** a turn-based variant is expressible with existing
parts. The player requests "brace", and the Move links decide hit or miss from
committed positions using `requiresEntityPositions`, with finite heavy-dodge
Move variants afterwards. But that moves strike timing from the world to the
player, which changes who owns the contest. It is a design change and needs
your decision.

## Comparison with R1, R2 and P1 (made after the finding)

- **R1 — Contested Resolution: not the same seam.**
  - Dodge Dojo needs no independent concurrent influence on the dodge, because
    nothing pushes the body.
  - DD-1 reads the player's resolved state; it does not take part in resolving it.
  - One overlap is recorded as an observation only. Both design briefs ask for
    a player-owned body to become "heavier", modulated by authoritative
    non-Intent state: Lantern Keeper by current wind, Dodge Dojo by a
    persistent hit. That sub-relationship touches both R1 and DD-2. The
    Lantern Keeper prototype is MISSING, so its "heavier" detail comes only
    from the brief.
- **R2 — Retained Motion: no.** A dodge is a requested destination, and no
  retained motion is required.
- **P1 — Continuous Numeric Evolution: no.** The consequence does not evolve
  step by step; the brief mentions no healing. DD-1 is *adjacent* to P1: both
  need the world to read current authoritative state on the simulation clock
  and produce a consequence. DD-1 is a discrete evaluation at a world-chosen
  moment, while P1 is evolution on every step. I am keeping them separate.
- **Location again: MovementSystem** (DD-2). This is the third creation to stop
  at the same closed resolver, each needing a different relationship: contest,
  retention, parameterisation. That is architectural evidence, not a seam.

## Tests I would write (not written: blocked)

These would live in `validation/dodge-dojo.html/.js`, registered in `validation/all.js`:

- The later dodge's Intent equals what the player sent, on every step, while bruised.
- A hit happens only when the player resolved inside the struck lane.
- The hit persists across dodges.
- A bruised dodge resolves measurably heavier than a clean one with an identical Intent.
- The same input log replays identically on the sim clock.
- One Observation per hit.
- Save and reload of a non-default strike schedule and lanes.
- STOP leaves the map byte-identical.

## Evidence

Disposable `dojo-probe.mjs` (session scratchpad only) uses the real, unmodified
engine modules. Output:

```text
D1 door closed: stopped (254.17,160); after consequence: reached (319.17,160); Intent unchanged
D2 bruised (state BRUISED, 3 bruises) vs clean dodge x at 10/30/60: 221.67/265.00/319.17 both; identical
D3 player safe in lane B at strike time -> BRUISED anyway (scheduled data is unconditional)
D4 strike-as-Action: action:cancelled(superseded by new intent)
```
