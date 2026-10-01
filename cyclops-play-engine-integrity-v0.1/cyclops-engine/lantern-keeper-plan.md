# Lantern Keeper — plan and HARD STOP report

Date: 2026-10-01. Status: **HARD STOP before any game code.** No engine, content or
validation file was changed. This file is the only artifact in the working tree.

## Recorded finding and decisions (user, 2026-10-01)

**R1 — Contested Resolution (provisional).** Play Engine cannot resolve an
independent world influence against a player's standing request on the
simulation clock while keeping Intent, world Resistance and resulting body
state independently inspectable.

Evidence:
- Lantern Keeper's source investigation is the finding (§2–§3, §8 GAP-1).
- Push Square (§4) is supporting diagnostic evidence for this one finding.
  It is not a second game and not independent evidence for promotion.

Do not implement R1. Specifically:
- no physics system;
- no promotion of ScalarInfluenceTarget into the simulation;
- no change to MovementSystem;
- no formal Intent → Resistance → Resolution → Consequence abstraction.

**Graded state.** Numeric authoritative simulation state, such as flame warmth,
is allowed where the game genuinely needs graded truth. The rules:
- LightSystem intensity may express warmth;
- presentation, audio and particles may never be its source of truth;
- warmth that reaches fully out cannot recover.

This answers §3b. GAP-2 remains: nothing on the simulation clock evolves such
a value yet.

**Corrections to the run's assumptions:**
- collision/blocking exists;
- capability exists;
- Manaic Impulse is expression-side, not a World force;
- Spatial Commit commits position on the render clock; it is not simulation resolution;
- Scene is not a simulation-clock cause mechanism;
- the in-tree engine location supersedes the stale root documentation.

Paths below are relative to `cyclops-play-engine-integrity-v0.1/cyclops-engine/`.

## 0. Baseline (run before anything was touched)

`validation/all.html` driven in headless Chromium (Playwright 1.63, cached
chromium-1243) against `python3 -m http.server 8791` (port 8000 was in use).

| | Result |
|---|---|
| Suites in `validation/all.js` | 64 (prompt expected 37; the list lives in `all.js`, not `all.html`) |
| Aggregate | 62 suites green, **2930 checks counted, 2 failures** |
| `perceptable-showcase-v0.html` | **PRE-EXISTING** 30/31. `[FAIL] the later far response is also legible in the normal world render` (canvas pixel-difference threshold, `hearthPixels.changed > 20`). Fails standalone too. |
| `ziloplayer-integration.html` | **PRE-EXISTING** aggregate runner timeout at 45 s. Standalone: 194 checks recorded, 18 failures (product pointer/Eye/presence timing). |

Cause of both is **UNVERIFIED**. Headless rendering and media are plausible
factors, but I did not run a headed browser. No real audio, real input timing or
human play was exercised.

## 1. What I found (in my own words)

- The live engine is `cyclops-play-engine-integrity-v0.1/cyclops-engine/`. The
  root-level `CYCLOPS-*.md` are stale copies (handoff 577 lines vs 2840 in-tree).
- The prompt's snapshot is old. Since 2026-09-06 the engine gained Move Network,
  Spatial Commit, translation-follow, authoritative planar orientation, direct
  control and ~25 more creations. Last recorded total: 3187/3187 over 62 pages.
  Two pages have been added since (`authoring-reference-validator`, `workshop-repair`).
- **Surprise 1:** v0.1 core *does* have collision and capability.
  `World.isWalkable` blocks on tile kind, out-of-bounds and
  `components.collision.blocksMovement` (`src/world/World.js:196,205-217`).
  `changeCollision` is an Effect (`src/effects/EffectSystem.js:57`).
  `actorHasCapability` is a requirement (`src/interaction/RequirementEvaluator.js:51`).
  The prompt says none of these exist.
- **Surprise 2:** every creation since v0.1 is "click to request one finite
  authored Move". None has a held, continuous control loop. Only Action,
  Movement and World timers run on the sim clock. Everything added since
  (Scene, Motion, Spatial Commit, Manaic, Move Network, Eye) runs on render-clock
  `performance.now()` (`src/map/PlayMode.js:267-291`).
- **Surprise 3:** the newest creation ("The Broken Crossing", `workshop-repair.html`)
  already has a destination lantern. It is a standalone page that runs PlayMode
  over seed-built MapData. That is the current packaging pattern for a playable piece.
- Named systems the prompt could not find: `src/spatial/SpatialCommitSystem.js`,
  `src/move-network/{MoveNetworkSystem,MoveNetworkDefinition,MoveInteractionAdapter}.js`,
  `src/manaic/{ManaicSystem,ManaicDefinition}.js`, `src/influence/ScalarInfluenceTarget.js`.
- **MISSING:** `lantern-keeper.html`. I searched the whole filesystem and it is
  not present. The design used here comes only from the prompt's section 3.
- **MISSING:** a CyclopsView "Fun shelf". `CyclopsView/applications.json` lists
  apps by origin only. No game-loading path exists in source.

## 2. Gameplay Primitive Matrix (inventory only)

| Primitive | Verdict | Evidence |
|---|---|---|
| Position | **YES** | `entity.position` is World truth. The only sim-clock writer is `MovementSystem.update` (`src/movement/MovementSystem.js:65-96`). The render-clock writer is `SpatialCommitSystem` (`src/spatial/SpatialCommitSystem.js:175`). Orientation is also World truth (`src/world/Entity.js:37`). |
| Velocity | **PARTIAL** | A *goal* persists between steps without fresh input: `movement.target` makes the body keep stepping at a constant `speed` (`MovementSystem.js:30,71`). No velocity or momentum is stored anywhere in World. Motion stops the instant the target clears. Particle velocity is presentation-only. |
| Impulse | **NO** (for World) | Manaic Impulses reach only Particle, Light and Surface receivers (`src/manaic/ManaicSystem.js:154-185`). Probe Q3: an Impulse at the body leaves World untouched. No Effect type alters movement (`EffectSystem.js` handler list). |
| Resistance | **PARTIAL** | Intent, movement target and position are three separate stores. The world can make position differ from the request without touching Intent (probe Q1/Q5). The only world resistance is binary walkability (`MovementSystem.js:88-96`). When blocked, Movement clears its own target and gives up (`:96`), which ends the contest. |
| Resolution | **PARTIAL** | Sim clock: `MovementSystem.update` is the one place request meets world, with a single input (target) and binary blocking. A domain-neutral **base + identified contributions → resolved** mechanism already exists in `ScalarInfluenceTarget.resolve` (`src/influence/ScalarInfluenceTarget.js:45-59`). It never writes the base, but only Light intensity and Surface reflectivity use it, on the render clock (`src/presentation/LightSystem.js:245`). |
| Bounds / contact | **PARTIAL** | Tile bounds, terrain and blocking entities stop or slide a body (`World.js:196,205-217`; `MovementSystem.js:88-96`). Contact is silent: a direct move emits no event and no Observation. It is tile-granular and has no bounce or response. |
| Persistent consequence | **PARTIAL** | Discrete state persists and gates later actions: `changeEntityState` + `targetStateIn` (`EffectSystem.js:49`; `RequirementEvaluator.js:62`). So do Move identity and `requiresEntityPositions/Orientations` (`src/move-network/MoveNetworkSystem.js:45-68,162`). A consequence can change *whether* a later action is available. It cannot change *how* a later action resolves, because nothing writes `movement.speed` or any resolution parameter at runtime. |
| Autonomous motion | **PARTIAL** | World timers advance on sim `dt` without input (`World.js:222-243`, used by chop/mine regrowth in `src/content/interactions.js`). They only produce discrete effects. No sim-clock owner moves or evolves anything continuously by itself. Looping ambient Motion is presentation. |
| Authority transfer | **PARTIAL** | Explicit handoff is well proven: Interaction → zero-duration Action → Move → Scene → Motion playhead → Spatial Commit → World, plus translation-follow establish/release (`SpatialCommitSystem.js:43-134`). The "simulation-owned" phase is an authored keyframe clip on the render clock, not a sim-owned trajectory parameterised by the player's input. |
| Deterministic time | **PARTIAL** | The sim is fixed-step (`src/engine/GameLoop.js:57-62`), with timers and Action progress on `dt` and no randomness. Everything built from Scene, Motion, Spatial Commit or Manaic depends on wall-clock time. Probe Q4: the same sim state committed at +250/+500/+900 ms gives deltas −10/−20/−36. Seeded RNG exists only for Particles and Audio (`src/particles/SeededRandom.js`). |

## 3. Section 2 answers

**a. Player authority.** It lives in `IntentSystem` (`src/intent/IntentSystem.js:26-41`):
latest-wins and per actor. Nothing in the world writes to it. `ActionSystem` reads it
only when its timestamp is new (`src/action/ActionSystem.js:50-70`) and turns it into
`movement.target`. The world *can* make the body differ from the request without
rewriting Intent (probe Q1–Q5: the same Intent object survives every world action).
The ownership is a **one-shot request, not a continuously owned action**, for two reasons:
- a click intent is only issued on mousedown, and mousemove is hover only
  (`src/input/InputSystem.js:123-174`);
- on arrival Movement *consumes* the target (`MovementSystem.js:65-68`), so after any
  later displacement nothing re-resolves toward the still-standing Intent
  (probe Q5: Intent says x=300, body stays at 259 indefinitely).

Held keys come closest to continuous ownership: a far target 2000 units away,
re-issued on key change (`InputSystem.js:33,196-213`).

**b. Graded state — QUESTION FOR YOU, not chosen.** Source allows numeric
components as truth: position and orientation are continuous, and
`light.intensity`, `movement.speed` and `resource.amount` are numbers. The
architecture text says "states, tags, and small components", and states are
multi-valued (AVAILABLE/DEPLETED, OPEN/CLOSED). Separately, **no sim-clock owner
changes a numeric component over time**: Effects can only set discrete `state`.
Is a small numeric `warmth` component acceptable as authoritative truth? Or should
flame truth be discrete states (e.g. LIT/LOW/GUTTERING/OUT)? Either way, something
on the sim clock must evolve it, and that does not exist (see GAP-2).

**c. Timed, repeating, telegraphed cause.** Far-Side Maintenance holds finite
progression through current Move identity + finite links. Every step is a human
request or an explicit Scene event, with no clock-driven cause anywhere.
Scene does not subscribe to the EventBus. It fires only when called directly
(`src/scene/SceneSystem.js:266`), and its clock is `performance.now()`.
The only deterministic sim-clock timed cause is nested `scheduleAfter` +
`emitEvent` Effects (`EffectSystem.js:74,78`), started by an Interaction
completion. That can carry a seed-precomputed gust schedule as data. The emitted
event reaches only Manaic, Eye and Presentation listeners, which are all expression.

**d. Clocks.**
- Sim fixed step: Action, Movement, World timers (`src/engine/Engine.js:42-45`).
- Render `performance.now()`: Presentation/Motion, Spatial Commit, Move Network,
  Manaic, Light, Particles, Reflection, Scene budget, Eye.
- AudioContext: voice scheduling.
- Scene trigger: event-driven, with cooldowns on `performance.now()`.

**e. Force/physics/collision.** There is no force, velocity or physics. There
*is* binary tile/entity collision (see §1). A continuous push on a player-owned
body **cannot** be expressed:
- Manaic never reaches World.
- Spatial Commit is a direct position edit from an authored clip, on the render
  clock, with one Observation per commit. A continuous gust would mean an
  Observation per frame.
- "Hold weakens / shield heavier" has no writer.

This is a GAP, not a physics request.

**f. Packaging.** One of two forms:
- a saved `src/content/seed/*.map.json`;
- a seed JS `create*MapData()`, plus a `src/content/*Content.js` that registers
  entity definitions (imported by `src/content/entities.js`), plus
  `validation/<game>.html/.js` listed in `validation/all.js`.

A playable standalone page wraps PlayMode (`workshop-repair.html` +
`src/content/workshopRepairPage.js`). Fun shelf: **MISSING**.

## 4. Push Square probe (disposable, scratchpad only, real unmodified modules)

`push-square-probe.mjs` imports Engine, Presentation, SpatialCommit and Manaic
headlessly. It has one actor, one horizontal request and one deterministic
opposing pressure:

- Q1 Intent unchanged through the whole run; Movement consumes its own target on arrival.
- Q2 A sim-clock `world:gust` event fires on time; resolved position is
  **identical** with or without it.
- Q3 Manaic Impulse at the body: routed, 0 receivers, World untouched.
- Q4 Spatial Commit of a world-authored −40 px shove: Intent unchanged and
  Movement walks back. But the shove is a position edit sized by wall-clock
  time (−10/−20/−36), and each commit emits one Observation.
- Q5 The same shove after arrival: Intent (300) and resolution (259) disagree
  permanently, and nothing resolves them.

The minimal relationship cannot be expressed on the simulation clock. The source
alone answers the question; the probe only demonstrates it.

## 5. Authoritative vs expression (as it would be, if unblocked)

| Authoritative (sim clock, World) | Expression (render clock, never truth) |
|---|---|
| Shield body position (player actor) | Intent ring + strain line (from Intent vs position) |
| Player's requested shield position (Intent) | Flame glow/Light intensity derived from warmth |
| Gust pressure value + schedule (seeded) | Wind streaks, smoke (ParticleSystem) |
| Flame warmth / state per lantern | Wind sound (AudioSystem voice) |
| Flame OUT is terminal | Dawn ambient light over 80 s |

## 6. Where the gust lives

**Nowhere today.** Scene cannot be it: Scene is render-clock, not sim, and
conducts expression only. Manaic cannot be it: expression receivers only.
Spatial Commit cannot be it: a position edit. The schedule could live in
`scheduleAfter`/`emitEvent` Effects, but no sim system can receive the
pressure. A gust's *expression* (one Scene cause → particles/audio/light,
one Observation) would be fine once a sim-side cause exists.

## 7. Tests I would write (not written — blocked)

Write as `validation/lantern-keeper.html/.js` in `all.js`:

- Intent equals the sent value at the end of every step under maximum gust.
- Same seed reproduces the same night on the sim clock.
- A flame that is OUT stays out.
- Author/save/reload/PLAY reproduces non-default lantern positions and wind tuning.
- STOP is byte-identical.
- 1 gust → 1 Observation; 10 gusts → 10.
- Rule Zero acknowledgement holds under load.
- Audio off or failing gives an identical result.
- Particles have no identity.
- Bot balance table vs prototype (2.0 / 2.5 / 2.8).

## 8. GAPS

- **GAP-1 (blocking, smallest form):** Play Engine cannot resolve an independent
  world influence against a player's standing request on the simulation clock.
  `MovementSystem.update` is the only sim-clock writer of a body's position. It
  has exactly one input (a target derived once from Intent) and one form of
  resistance (binary walkability). It consumes the request on arrival. No
  independent cause can contribute to that resolution.
- **GAP-2 (blocking consequence, depends on GAP-1):** no sim-clock owner evolves a
  World value continuously from current world conditions (warmth dim/rekindle
  from cover × wind). Effects can only set discrete state at scheduled times.
- **Not a gap:** Intent integrity. The world already cannot rewrite Intent.

Neither GAP is an invitation to build physics. ScalarInfluenceTarget shows the
engine already knows the base + contributions → resolved shape for scalars on the
render clock. That is evidence for review, not a proposal.

## 9. Prompt vs source disagreements

1. Collision and capability exist in core (§1).
2. Suite count/location: 64 suites listed in `all.js`.
3. Engine path: the engine is not at a root `cyclops-engine/`.
4. Manaic Impulse is not a gameplay force. It routes expression only.
5. Spatial Commit is not a resolution seam. It converts a presentation sample
   into a position edit on the render clock.
6. Scene is not a sim-clock cause source.
7. `lantern-keeper.html` and the Fun shelf are absent.
