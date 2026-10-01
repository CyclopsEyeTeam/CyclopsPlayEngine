# R3 — World-Timed Resolution: Review Brief

Date: 2026-10-01. **Document only.** This is a proposal for review. It chooses
no implementation and names no new system. No engine, runtime, content or
validation file was changed. Uncommitted.

Paths are relative to `cyclops-play-engine-integrity-v0.1/cyclops-engine/`.
The evidence comes from the five creation plans and
`GAME-CREATION-FINDINGS-REVIEW.md`.

## 0. Definition and evidential status

**R3 — World-Timed Resolution (user-confirmed).** A world-owned process can
reach a resolution moment independently of player Intent, but Play Engine lacks
a simulation-clock path for that moment to:
- be announced;
- evaluate authoritative current World state;
- produce authoritative consequences.

Three independent creation findings support it:
- Dodge Dojo;
- Artillery (top-down);
- Aquarium Keeper.

**Status: earned a proposal for review. Not earned: implementation.**

**The distinction this brief serves:**
- **Open-loop autonomy exists.** Pre-authored world changes continue
  deterministically on the simulation clock once started.
- **Closed-loop autonomy does not.** No world-owned process can reach a moment,
  inspect current truth, resolve from it, and continue from the result.

## 1. The three routes, side by side

| | **1. Scheduled (Dodge Dojo)** | **2. Movement-reached (Artillery)** | **3. Recurring closed-loop (Aquarium Keeper)** |
|---|---|---|---|
| What makes the moment | Elapsed simulation time chosen by the world (strike lands) | A world-owned body arrives, or is blocked (impact) | Elapsed time and/or arrival, repeatedly |
| Does the moment exist today? | **Yes.** World timers fire on time (`src/world/World.js:222-243`). | **No.** Movement knows the arrival instant (`src/movement/MovementSystem.js:65-68`) but announces it only for moves requested through `moveTo` with a semantic commit. Blocking is an indefinite silent stall with the target still set (Tilt Marble T3, Artillery A5). | Partly: the time half exists, the arrival half does not. |
| What is missing at the moment | Reading current truth; the consequence is fixed when scheduled (`src/effects/EffectSystem.js:74-76`) | Announcement, reading current truth, consequence, hand-back | Reading current truth, consequence, *and continuing from the result* |
| What must be read | The player's resolved World position vs the struck lane | What is at the landing or impact point *then* (target moved? gate closed?) | Current conditions ("fed since?", "pellet present?", tank state) |
| What must follow | Hit or miss → persistent consequence | Outcome → consequence → sling available again | Consequence → the process's next moment armed from the resulting state |
| Failing baseline (disposable probe) | D3: the player is safe in lane B and still BRUISED | A3: shell on target, target STANDING, sling FIRING forever. A5: gate closed, silent stall | Q3: fed at ~6 s, HUNGRY at 8 s anyway. Q2: the fish never moves |

These are three different *moment sources and lifetimes* under one pressure.
§2.14 deliberately does not collapse them.

## 2. Requirements any future proposal must satisfy

Each item gives the relevant source facts, then the **requirement**.

### 2.1 What constitutes and announces a world-owned resolution moment

**Facts:**
- Today the only world-originated simulation occurrences are World timer
  callbacks.
- Movement's arrival or blocking is internal, except for a requested direct
  move (`MovementSystem.js` `_publishSemanticCommit`).
- Scene, Manaic and Move Network occurrences are on the render clock or
  requested by a player.

**Requirement.** A resolution moment is a single, discrete, simulation-clock
occurrence that:
- is owned by an identifiable world process, not by the player;
- is armed by an existing cause (for example a player action's completion);
- is announced exactly once when its condition is met: time elapsed, or arrival
  or blocking.

It must carry world provenance:
- which process;
- which moment;
- which arming cause.

### 2.2 How a scheduled moment differs from a movement-reached moment

**Facts:**
- A scheduled moment's *time* is known when it is armed, and the occurrence
  already fires.
- A movement-reached moment's time is *emergent*: it depends on the path, on
  blocking, and on world changes during travel.
- Blocking has no defined end today. A blocked body keeps its target and stalls
  (Tilt Marble T3, Artillery A5).

**Requirement.** A proposal must define movement-reached moments explicitly:
- arrival;
- blocking/impact;
- if needed, the subject vanishing.

It must say how "blocked" becomes one discrete moment instead of a stall,
**without silently changing what Movement owns**. Any change to Movement must
be argued as its own ownership decision (see §2.15).

### 2.3 How a recurring process continues after resolution

**Facts:**
- Continuation-as-data already exists in open-loop form: nested `scheduleAfter`.
- Timers cannot be cancelled (no API, `World.js:222-238`).
- No Effect gives an existing world-owned body a new destination. The only
  route is a target set at birth via spawn (Artillery caveat).

**Requirement.**
- A resolved moment's consequence may arm the *same process's* next moment,
  chosen from the outcome just resolved. That next moment must not be fixed in
  advance.
- A newer resolution must supersede the process's earlier future
  deterministically. Example: feeding changes the next hunger moment.
- Recurrence is a process continuing itself, not a third moment source.

**Open for review (single-game need inside R3).** Giving an *existing*
world-owned body a new destination is needed only by Aquarium's fish, not by
Dodge Dojo or Artillery, and it touches Movement's ownership. Under the run's
own evidence rule it is not earned by R3. The tank and hunger loop does not
need it.

### 2.4 What current authoritative state the moment may read

**Facts.** Earned evaluation precedents are deliberately narrow,
single-meaning receptors:
- `requiresEntityPositions` (`src/move-network/MoveNetworkSystem.js:45-56`);
- `requiresEntityOrientations` (`MoveNetworkSystem.js:57-66`);
- finite conjunctions of these (Service-Result Handoff);
- the RequirementEvaluator types `targetStateIn`, `inRange`, `targetHasTag`
  (`src/interaction/RequirementEvaluator.js`).

The project has repeatedly rejected generalized predicates or conditions.

**Requirement.** A moment reads **current World truth only**:
- no history;
- no presentation or render state (presented offsets are not truth);
- no wall-clock time;
- no arbitrary code.

Reads must be declared data, made of finite conjunctions of single-meaning
receptors, in keeping with the earned precedents. What the evidence needs:

| Read | Needed by |
|---|---|
| An entity exists | all three |
| An entity's state is in a set | Dodge Dojo hit state; Artillery target; Aquarium fed/hungry |
| An entity is within tolerance of an authored point | Dodge Dojo lanes |
| An entity is within distance of *another entity* at the moment | Artillery: the target near the shell's actual landing or impact. The landing point is set at release, not authored. |

**Open for review.**
- Is the entity-to-entity distance read a new receptor kind, or the existing
  `inRange` meaning moved out of player actions? Either way it must stay
  single-meaning.
- Choosing *among candidates* (for example the nearest of N pellets) is a
  decision policy that risks becoming an AI system. Only Aquarium's fish
  pursuit asks for it, so it is not earned.

### 2.5 What authoritative consequences the moment may produce

**Facts.** The existing consequence vocabulary is the Effect set
(`EffectSystem.js` handlers):
- `changeEntityState`;
- `changeCollision`;
- `giveItem` / `removeItem`;
- `removeEntity`;
- `spawnEntity` (caveat: never used by content before the Artillery probe);
- `scheduleAfter`;
- `emitEvent`.

**Requirement.**
- A moment applies **one finite, authored consequence set chosen by its read
  outcome** (for example *hit* vs *miss*), drawn from the existing Effect
  vocabulary plus arming of its own continuation (§2.3).
- It must not write position, orientation, velocity or numeric component values
  outside the existing vocabulary. Those writes belong to R1, R2, R4 and P1
  (§4).
- Any new consequence type is a separate review item, not part of R3 by
  default.

### 2.6 How consequences are distinguished from player Intent

**Facts:**
- Player authority is IntentSystem (latest-wins per actor,
  `src/intent/IntentSystem.js:26-41`), carried into Actions by `ActionSystem`.
- Artillery's "return control" in the design is the sling becoming available
  again (World state READY gating `targetStateIn`). It is not an Intent
  operation.

**Requirement.**
- Every R3 consequence carries world-process provenance and enters World only
  through the consequence vocabulary.
- It never goes through IntentSystem, never creates an Action, and never
  presents itself as a player request.
- Inspection must be able to tell, for any World change, whether it came from a
  player Action or a world moment.

### 2.7 How player Intent is guaranteed untouched

**Facts:**
- Every probe showed the Intent object and timestamp surviving every world
  operation.
- `ActionSystem` already re-validates a MOVING action against current truth on
  arrival (`src/action/ActionSystem.js:124-133`). A world change can therefore
  legitimately make a player's in-progress action fail. That is world truth
  changing, not Intent being rewritten.

**Requirement.** No R3 path may:
- call `setIntent` or `clearIntent`;
- call `movementSystem.stop` or `moveTo` on an actor;
- cancel or replace a player Action.

Acceptance must assert that Intent identity *and* timestamp are unchanged
across every resolved moment, under load, in every route.

### 2.8 How exactly one Observation is produced per resolved moment

**Facts:**
- The Engine holds no ObservationSystem. Observations come from expression-side
  subscribers to EventBus events.
- One `changeEntityState` already yields a `world/stateChanged` Observation,
  plus a `presentation.response` twin when the content defines one
  (`src/presentation/PresentationSystem.js:209-213,587-627`).
- Scene's precedent is one `scene.event` per cause, never one per dispatched
  response (`src/scene/SceneSystem.js`).

**Requirement.**
- Exactly **one** resolution Observation per resolved moment, however many
  consequences it applies.
- Each consequence's existing downstream Observations remain separate records of
  their own occurrences. They are not counted as, and not merged into, the
  resolution record.
- A pending or armed moment emits no per-step Observation.
- Whether a cancelled or orphaned moment (§2.11) is *meaning* (one Observation)
  or *debug* (trace only) must be decided explicitly. The lean: a debug trace,
  unless a game makes the cancellation player-legible.

### 2.9 Simulation-clock only and deterministic

**Facts:**
- `Engine.update(dt)` is the only simulation entry (`src/engine/Engine.js:42-45`).
- It is fixed-step; a long frame drops the remainder (`src/engine/GameLoop.js:57-62`).
- Timers decrement by `dt`.
- Everything added since v0.1 runs on `performance.now()`
  (`src/map/PlayMode.js:265-291`). The probes showed wall-clock dependence on
  that path (Push Square Q4).

**Requirement.**
- Arming, waiting, announcing, reading and consequence all happen inside
  simulation steps, measured in simulation time or steps.
- No `performance.now()`, render-clock, Motion-playhead or Scene-cooldown
  input.
- The same authored map plus the same per-step input log must produce the same
  moments in the same order with the same outcomes.
- Expression may lag. Truth may not.

### 2.10 How simultaneous world moments are ordered

**Facts:**
- The step order is Action → Movement → World timers (`Engine.js:42-45`).
- Timers fire in the order they were scheduled after the decrement filter
  (`World.js:226-238`).
- Entities iterate in insertion order.
- Dodge Dojo depends on a strike reading the player's position *as resolved in
  that same step*.

**Requirement.** A documented, deterministic total order. It must state:
1. where moments resolve relative to Action and Movement within a step;
2. a stable tie-break between moments due in the same step, from authored or
   arming data, never wall time or accidental iteration;
3. whether a consequence of moment A is visible to moment B in the same step
   (read-after-write within a step).

### 2.11 What happens if the subject or process disappears first

**Facts:**
- Effects on a missing target silently return (`EffectSystem.js:51`).
- A timer still fires into nothing.
- A removed body's pending Movement bookkeeping is not specified.

**Requirement.** A moment whose owning process or subject no longer exists
resolves to an **explicit, inspectable outcome** (cancelled/orphaned). It
applies no consequence and is never a silent no-op.

This is distinct from a moment that *reads* a missing entity as part of normal
resolution. Example: Artillery's target removed mid-flight resolves as a miss.

The distinction must be declared per read, not inferred.

### 2.12 AUTHOR / SAVE / RELOAD / PLAY

**Facts:**
- MapData saves authored truth only. Timers, Movement targets, Actions and live
  relationships are deliberately excluded (`src/content/MapSerializer.js:12-21`).
- Authored rule documents travel as optional MapData fields:
  `manaicDefinition`, `moveNetworkDefinition`, `eyePerformanceDefinition`
  (`World.js:100-110`).
- The honest live-save boundary is already established: an in-transit save
  keeps committed positions but no Move, Motion or relationship.
- Nothing authoritative starts by itself at PLAY (Aquarium Q1). Every game had
  a natural arming action: bow, release, switch on.

**Requirement:**
- The *definitions* of world processes are authored data. They must round-trip
  AUTHOR → SAVE → RELOAD → PLAY with **non-default** values.
- *Pending runtime state* (armed moments, time remaining) stays runtime-only,
  consistent with the existing boundary, unless review explicitly decides
  otherwise. No game needs a mid-PLAY save.
- Arming at PLAY start without a player action is **not** required by the
  evidence. It is a separate question.
- Authoring surfaces must follow the existing invariants: CommandHistory,
  registry-sourced choices, missing references shown as missing.

### 2.13 What STOP restores or cancels

**Fact:** `PlayMode.stop()` disposes the whole session and discards the
runtime World. The authored World is never written (`PlayMode.js:325-370`).

**Requirement:**
- STOP cancels every pending moment and process with no consequence applied.
- Authored MapData is byte-identical before and after.
- The next PLAY starts with no stale armed moment, trace or provenance.
- Repeated PLAY/STOP is exact.

### 2.14 One narrow mechanism, or more than one?

What the evidence shows:
- **The resolution half is common to all three routes:** read current truth →
  choose a finite authored consequence → apply it → one Observation.
  Dodge Dojo, Artillery and Aquarium all need the same thing.
- **The moment half has two genuinely different sources:**
  1. elapsed simulation time, where the occurrence already exists;
  2. world-owned movement reaching arrival or blocking, where the occurrence
     does not exist and blocking is undefined.
- **Recurrence is not a third source.** It is either source whose consequence
  arms the next moment of the same process.

**Conclusion for review.** The findings demand at least one shared resolution
step and two moment sources. They do **not** settle whether the two sources are
one mechanism. The movement-reached source sits inside MovementSystem's
ownership, which R1, R2 and R4 also pressure. That boundary must be decided
deliberately, not as a side effect of R3.

### 2.15 Adjacent systems whose ownership must not silently expand

| System | Current ownership | R3 temptation to refuse |
|---|---|---|
| `MovementSystem` | Kinematic travel to one target; binary walkability; knows the arrival instant | Becoming a general resolver or callback host; absorbing R1, R2 or R4 at the same time |
| World timers | Open-loop delayed callbacks on `dt` | Becoming a general scheduler for arbitrary or code callbacks |
| `EffectSystem` | Declarative consequence vocabulary | Conditional or evaluating effects, i.e. a scripting language |
| `RequirementEvaluator` / `InteractionSystem` | Evaluation for *actor-requested* interactions (`ctx = {actor, target}`) | Silently redefining actor-centred meanings for world processes |
| `ActionSystem` / `IntentSystem` | Player authority | Any world write path |
| Move Network | Finite availability for *requested* Moves; one current Move; render-clock phase | Becoming a world clock or a world-originated requester |
| Scene | Render-clock conductor of expression | Becoming a simulation cause source |
| Manaic | Event → Impulse routing to expression receivers | Becoming a World consequence router |
| EventBus | Semantic notification, "not a general message bus" | Becoming the R3 dispatch fabric |
| ObservationSystem | Meaning record | Becoming a trigger source |
| Spatial Commit | Render-clock Motion → World commit | Becoming a resolution step |

### 2.16 The smallest capability that would satisfy the evidence

This is stated as a capability, not a mechanism.

> A world-owned pending moment, declared as authored data and armed by an
> existing cause, which on the simulation clock — when its simulation time
> elapses, or (separately) when its world-owned body arrives or is blocked —
> reads a declared, finite set of single-meaning facts about current World
> truth, applies the matching finite authored consequence from the existing
> Effect vocabulary, may arm its own next moment, and emits exactly one
> resolution Observation.

What it must **not** become:
- **A generic scheduler.** No arbitrary callbacks or code. Moments belong to
  declared world processes.
- **An AI system.** No choosing among candidates, planning, utility or goals.
- **A physics system.** No forces, integration, velocity or position writes.
- **An event bus.** No general subscription or routing fabric.
- **A predicate language.** Only finite conjunctions of single-meaning reads.
- **A per-step evaluator.** That is P1 by another name (§4).
- **A game-specific runtime.** No Dojo, Artillery or Aquarium code in the
  engine; games are authored data.

## 3. Acceptance requirements derived from the failed games

The failing disposable-probe results are the regression baselines a future
proposal must turn around. None of these tests exist yet.

### Dodge Dojo — what R3 would unlock

A telegraphed world strike resolves against where the player actually is at the
strike moment.
- A strike armed by "bow" lands at its simulation time. A player resolved in the
  struck lane is hit; a player resolved elsewhere is not. This inverts D3.
- A dodge that completes in the same step as the strike resolves by the
  documented in-step order (§2.10).
- One resolution Observation per strike: 10 strikes give 10.
- The player's Intent identity and timestamp are unchanged across every strike.
- The same input log gives the same hits.
- A non-default strike schedule and lanes round-trip. STOP is byte-identical
  and cancels pending strikes.
- **Still blocked after R3:** later dodges becoming heavier or noisier (**R4**).
  Dodge Dojo is only *partly* unlocked.

### Artillery (top-down) — what R3 would unlock

A released shell reaches arrival or impact, resolves against the World as it
exists then, produces its consequence and returns the sling to the player.
- Arrival at the landing point is announced once, and the target there is hit.
  This inverts A3.
- A target moved away mid-flight gives a miss.
- A gate closed mid-flight gives an impact at the gate, with no claimed hit.
  This inverts A5's silent stall.
- The sling becomes READY only after resolution. Release is unavailable
  during flight.
- One resolution Observation per shot. The flight is deterministic on replay.
  STOP cancels a shell in flight.
- **Dependency outside R3:** the takeover caveats (`spawnEntity` never used
  before; the movement target set as data) need their own ruling before
  Artillery could be built.

### Aquarium Keeper — what R3 would unlock

A fish or tank process reaches a world-owned moment, reads current conditions,
resolves, and continues from the resulting state rather than blindly following
an earlier fixed schedule.
- Feeding changes the *next* hunger moment. A fish fed at about 6 s is not
  HUNGRY at 8 s, and its next step is timed from being fed. This inverts Q3.
- With no input after switch-on, the tank keeps evolving deterministically, and
  each step is resolved from the then-current state.
- One resolution Observation per meaningful world event, and none per step.
- STOP cancels every armed tank process.
- **Still blocked or open after R3:**
  - fish swimming and pursuing food (a new destination for an *existing*
    world-owned body, §2.3, open);
  - graded water and hunger drift (**P1**);
  - neglect slowing the fish (an **R4**-analogue).

  Aquarium is only *partly* unlocked.

## 4. What R3 would NOT solve, and must not absorb

| Finding | Why R3 does not cover it | Guard |
|---|---|---|
| **R1 — Contested Resolution** (Lantern Keeper) | R3 resolves *world* moments. It does not let an independent influence take part in resolving a player's standing request. | R3 consequences never move or push a player-owned body. |
| **R2 — Retained Motion** (Tilt Marble) | R3 announces discrete moments. It gives no body persistent, evolving motion. | No velocity or position writes. Movement-reached moments read existing travel only. |
| **R4 — State-Shaped Resolution** (Dodge Dojo) | R3 can *produce* persistent state, but not make that state change how a later player action resolves. | R3 must not touch Movement, Action duration or any parameter of player resolution. |
| **P1 — Continuous Numeric Evolution** (Lantern Keeper, Tilt Marble) | R3 moments are discrete and sparse. | **A moment armed every simulation step is P1 by another name and is out of scope.** No numeric component writes beyond the existing vocabulary. |

Consequently, after R3 alone:
- Lantern Keeper and Tilt Marble stay fully blocked (R1/P1 and R2/P1).
- Dodge Dojo and Aquarium are partly unlocked.
- Artillery is the only game R3 could fully unlock, pending the separate
  takeover-caveat ruling.

## 5. Decisions this brief asks the reviewer to make

1. Is the movement-reached moment source (arrival and blocking) within R3's
   scope, given that it sits inside MovementSystem's ownership?
2. Do the two moment sources share one mechanism, or does the evidence argue
   for two?
3. Is an entity-to-entity distance read an acceptable new single-meaning
   receptor, and should `inRange` be reused or kept actor-only?
4. In-step order: where do world moments resolve relative to Action and
   Movement?
5. Are cancelled or orphaned moments meaning (an Observation) or debug (a
   trace)?
6. Does pending runtime state stay unserialized, consistent with the existing
   live-save boundary?
7. A separate ruling is needed on the Artillery takeover caveats (spawn;
   movement target set as data).
8. Do new destinations for existing world-owned bodies (Aquarium fish) remain
   out of R3, as a single-game need?

No implementation should begin until these are decided.
