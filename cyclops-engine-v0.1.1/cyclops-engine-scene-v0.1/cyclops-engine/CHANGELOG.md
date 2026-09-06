# Changelog

**Project renamed: Cyclops Engine → Cyclops Play Engine**, effective as of
the Cyclops Particles milestone below. Every entry prior to this one was
written under the "Cyclops Engine" name; nothing about the engine's
identity or architecture changed beyond the name itself.

## Cyclops Scene v0.1 — Living Composition Foundation

Cyclops Play Engine's first composition layer. Not another graphical
effect, not a renderer, not a Map replacement, not a gameplay scripting
language, and not a mega-system absorbing World/Presentation/Motion/
Colour/Depth/Light/Particles/Surface/Reflection — **SCENE CONDUCTS. THE
SYSTEMS PERFORM.** Every call SceneSystem makes is a call the engine
already exposed (`lightSystem.fireLightning`, `particleSystem.triggerBurst`,
`presentationSystem.fireResponse`/`playMotion`,
`reflectionSystem.triggerDisturbance`); Scene never calculates light, never
updates a particle, never animates, never calculates reflection, never
recolours art directly, and never duplicates Presentation's own
immediate-expression role.

### Added — Cyclops Scene

- **`src/scene/SceneDefinition.js` / `SceneRegistry.js`**: the same
  DEFINITION/INSTANCE split Surface/Particles/Motion/Art already
  established. A `SceneDefinition` is plain, normalized, JSON-safe
  authored data (`{id, label, map, environment, bindings, entry}`) —
  `normalizeSceneDefinition()` drops a malformed binding (missing `event`,
  empty `responses`) rather than crashing, the same fail-safe discipline
  `normalizeSurfaceDefinition`/`normalizeEmitterDefinition` already apply.
  `map` is a documentation-only string reference — Scene never embeds or
  duplicates a Map's tile/entity data; the World a Scene enters is always
  handed to it already-built by the real composition root (`src/main.js`,
  `src/scene/main.js`, or `src/map/PlayMode.js`), exactly like
  DepthSystem/LightSystem/ParticleSystem/ReflectionSystem never build
  their own World either.
- **`src/scene/SceneSystem.js`**: the runtime. `enter()`/`exit()`/`reset()`
  lifecycle; bindings indexed by event name at enter time; `triggerEvent
  (eventName, payload)` looks up every binding for that cause and
  dispatches each authored response through the relevant existing
  system's own real API — never scripting, never a `switch (scene.id)`.
  A response is opaque data (`{system, ...fields}`); `_dispatchResponse`
  is the one place a `system` name (`light`/`particles`/`motion`/
  `surface`) is interpreted, and every branch fails safely (skips + logs,
  never throws) on an unknown system, a missing optional collaborator, or
  an unresolvable target/position — proven directly by a suite of
  deliberately malformed Scene definitions. A per-frame event budget (16)
  and a re-entrancy guard bound event-storm/feedback-loop risk
  deterministically; every skip (no-binding, cooldown, budget,
  re-entrant) is recorded into a small bounded debug trace
  (`getRecentEvents`) distinct from semantic Observation. Exactly ONE
  compact `scene.event` Observation is emitted per CAUSE, however many
  responses it dispatched — never one per response, never one per
  downstream frame.
- **Environment (deliberately small, v0.1)**: `{ambientLightEntityId,
  continuousEmitterEntityIds}` — Scene turns already-placed, already-
  authored Light/Emitter entities ON at ENTER using the exact same
  generic `entity.state` ('ON'/'OFF') convention Door/Light/Emitter/
  Surface already have. Never Atmosphere, never Weather, never a new
  environment-simulation mechanism.
- **`BIND THE CAUSE AS HIGH AS NECESSARY`, demonstrated concretely**:
  Living Scene 01's `environment.lightning` binding fires exactly TWO
  direct responses (Light, Motion). It deliberately does **not** bind
  Surface/Reflection — Water's own `reflectionTint` response to the Light
  flash already happens for free through `ReflectionSystem`'s existing
  `lightSystem.sampleAt` seam (the same mechanism the Surface/Reflection
  milestone's own "TEST F: Lightning + Water" already proved). Proven
  live end-to-end: triggering the Scene's lightning event visibly shifts
  Water's tint during the flash and settles it back after, with zero
  Surface-specific Scene code.
- **`scene.html` / `src/scene/main.js`**: a dedicated composition root
  (mirroring `src/main.js`'s structure exactly, per Rule Zero — never
  touching the already-regression-tested shared runtime demo) that plays
  **Living Scene 01**: a small forest clearing (Player, a Rock, four
  Trees behind a Door, a Willow, a small Water Surface, a campfire Light
  + ember Emitter authored OFF until Scene ENTER, an always-on cool
  ambient Light) with one authored `environment.lightning` event. `G`
  triggers it; `R` resets by rebuilding the World fresh from authored
  content and re-entering the same Scene (the WORLD-level half of reset —
  see below); `F3` shows the new Scene debug panel.
- **`src/content/sceneSeed.js`**: Living Scene 01's authored content and
  its `living-scene-01` SceneDefinition — built from nothing but existing
  entity factories (`createPlayer`/`createTree`/`createRock`/`createDoor`/
  `createLight`/`createEmitter`/`createSurface`/`createWillow`). Adds one
  new, narrowly-scoped content definition, `tree-reacts-to-wind` (a Tree
  tagged `reactsToWind`, the target Living Scene 01's Motion binding fans
  its wind-gust `willow-impact` MotionClip out to via `targetTag`) — its
  own registered definition, not a runtime-only tag mutation, specifically
  so the tag survives Cyclops Map's save/reload round trip (see the
  ContentRegistry id↔type fix below).
- **Cyclops Map integration**: `World.sceneId` (plain, optional, default
  `null`) names which registered SceneDefinition a map runs alongside;
  `MapSerializer` threads it through save/reload untouched. `PlayMode`
  constructs a `SceneSystem` on every PLAY (cheap; harmless when no
  `sceneId` is set) and auto-`enter()`s the named Scene; `STOP` `exit()`s
  it — the authored Map/Scene data is never touched by PLAY/STOP, proven
  directly (trigger the Scene's event during Play, then verify the
  authored editor World is byte-for-byte unchanged after Stop). A new
  `KeyG` debug trigger (same spirit as the existing KeyL/KeyK/KeyT) fires
  the current map's Scene event, if any. `window.__cyclopsMap.setSceneId`/
  `getSceneId` are v0.1's entire Scene-authoring surface — deliberately as
  small as Light/Emitter/Surface's own Map-authoring surface (an on/off
  flip) was; no dedicated visual binding-editor panel is built this
  milestone (see "Not built" below).
- **F3 debug panel + Event Response Inspector**: `DebugOverlay` gained a
  Scene section (id/state/environment/active binding count/events this
  frame/last dispatch time, plus the bounded event trace) — optional and
  quiet when no `SceneSystem` is passed in, so Cyclops Map's own editor
  loop (which never constructs one) is unaffected.
  `sceneSystem.inspectBinding(eventName)` reports what an event is bound
  to without firing it.

### Fixed

- **A placed Emitter's `entity.type` never matched any registered
  ContentRegistry id** (`createEmitter` always set the bare literal
  `'emitter'`, but only the specific presets — `emitter-campfire`/
  `emitter-screen-snow`/`emitter-snow-*` — were ever registered) — the
  same class of bug already fixed once for Surface. Every placed Emitter
  has been **silently dropped on every Cyclops Map save/reload** since
  the Particles milestone shipped (`getEntityDefinition('emitter')` was
  always `undefined`). Fixed by threading each preset's own registry id
  through as `params.contentId`, so a rebuilt instance's `type` always
  matches the exact definition that placed it — discovered and fixed
  while building Living Scene 01's round-trip test, and confirmed to
  affect only newly-authored data going forward (nothing in the engine
  ever branched on `entity.type === 'emitter'`).

### Not built (explicitly out of scope this milestone)

Audio (a `Lightning → Thunder` seam is not precluded, but nothing plays
one), Atmosphere (fog/haze/rain/wind/environment colour), Weather (a
system that would generate `environment.lightning` on its own — v0.1's
lightning is always manually triggered, by design), a graphical Scene
binding-editor UI in Cyclops Map (bindings stay authored DATA, the same
discipline Surface/Light/Particle definitions already have), a general
cycle-graph/dependency solver for cause→expression chains (the one
required guard — re-entrancy — is structural, not a graph search),
persistent worlds, multiplayer (Scene assumes neither a single Actor nor
a single observer — nothing here branches on "the human"), Zilo/any
non-human-observer implementation (Scene's `scene.entered`/`scene.event`
Observations are structured data a future observer *could* consume, but
none exists), Cyclops Etheral, Cyclops Entity.

### Test coverage

`test_scene_integration.js` (17 checks) drives the real, running
`scene.html` and `map.html` through Playwright — real Engine/World/
Presentation/Light/Particles/Reflection/SceneSystem, nothing mocked.
Covers: environment activation on ENTER; the master Lightning
integration test (Light + Motion fire directly, Water's reflection
reacts as a downstream expression, exactly one semantic Observation);
cooldown and per-frame event-budget safety; unbound-event and malformed-
binding-data safety (unknown response system, unresolvable target/
position/particle-effect, missing event name, empty responses, unknown
scene id); a re-entrancy/feedback-loop guard; 50-cycle enter/exit leak
safety; `reset()`; Scene's own marginal per-call cost (median dispatch
time, not wall-clock rAF cadence, which this sandbox's own documented
periodic stall can inflate for reasons unrelated to Scene); Cyclops
Map's save/reload round trip (sceneId + the `reactsToWind` tag both
survive); the mandatory PLAY → trigger → STOP → PLAY-again Map
discipline proof; a no-`sceneId` map playing with zero regression; and
the two mandatory composability proofs — disabling one binding via pure
data changes what fires, and a second SceneDefinition ("Author Once")
composes the *same* authored content into a deliberately quiet
alternative. Zero regressions across every prior suite (v0.1.0/v0.1.1/
Map/Depth/Art/Motion/willow/Light/Particles/Surface).

## Cyclops Surface / Reflection v0.1 — Re-expressing Presentation, Never Reconstructing It

Cyclops Play Engine's first reflective-surface system. Not a new light
source, not a second World, not a reason to duplicate Light/Depth/Colour/
Particle ownership — **REFLECTION RE-EXPRESSES ALREADY-RESOLVED
PRESENTATION, IT NEVER RECONSTRUCTS WORLD STATE, AND IT STRUCTURALLY CANNOT
BECOME A NEW REFLECTION SOURCE.** Every Surface reads the exact same
`presentationSystem.getState(entity, nowMs)` every other system already
reads; nothing anywhere treats a drawn reflection as a readable entity, by
construction, not by a recursion-depth guard.

### Added — Cyclops Surface

- **`src/surface/SurfaceDefinition.js` / `SurfaceRegistry.js`**: the same
  DEFINITION/INSTANCE split Art/Motion/Particles/Light already established.
  `normalizeSurfaceDefinition()` clamps/repairs every numeric field
  (reflectivity/roughness to `[0,1]`, non-negative light/environment
  response and distortion, safe Depth range, non-negative integer source/
  particle caps, minimum `bounds`) so a malformed or hand-edited definition
  (`Infinity`/`NaN`/negative fields) can never push an unsafe value into the
  render loop — proven directly by a deliberately broken test definition.
- **`createSurface()`** in `src/content/surfaceSeed.js`: a placed
  SurfaceInstance entity, following the exact `createLight`/`createEmitter`
  pattern — authoritative position (Map places/drags/undoes/redoes it),
  `state: 'ON'|'OFF'`, Depth authored through Cyclops Depth's own existing
  `depthPlacement` response (never a new Surface-only depth field). Its
  `entity.type` is `surface-${definitionId}` (e.g. `surface-water`), not a
  bare `'surface'` literal — matching ContentRegistry's own id↔type
  contract exactly, so Cyclops Map's save/rebuild round trip finds the
  right definition again from nothing but the live entity, never a
  Surface-specific serialization path.
- **Three required test Surfaces, one shared machinery, never
  `if surface === 'water'` anywhere in the runtime**: **Water** (image
  reflection, moderate roughness/wobble, cool tint, gentle continuous
  ripple, Depth-selective — skips far background/near foreground); **Polished
  Metal** (reflective via Light-response ONLY — `imageReflection:false` —
  proving "reflective" never means "duplicates an image"); **Dark Mirror**
  (crisper/near-zero-roughness image reflection, muted dark tint, no
  ripple, reflects every Depth — proving Depth-selectivity is authored
  data, not hard-coded per Surface).

### Added — Cyclops Reflection

- **`src/presentation/ReflectionSystem.js`**: sits on the render clock
  beside Presentation/Depth/Light/Particles. Per Surface per tick: calls
  `LightSystem.sampleAt(point, nowMs)` exactly once (Particles' existing
  seam, unchanged) for Light/environment response; reads
  `ParticleSystem.getRenderParticles(nowMs).world` only — screen-space
  particles are structurally unreachable, never even queried, satisfying
  the mandatory "screen particles are never reflected" invariant by
  construction; reuses Infinite Colour's `composeInfluences`/
  `resolveInfiniteColor`/`scaleColorInfluence` unchanged for tint/highlight
  composition; reuses `DepthSystem`'s existing Y-sort draw order both for
  Depth-selective targeting (`reflectDepthMin/Max`) and for occlusion — a
  Surface is merged into the SAME painter's-algorithm draw list as every
  entity/particle, so something standing in front of a pond simply draws
  over it, no second occlusion system.
- **Deterministic, budgeted source/particle collection**: candidates are
  culled by Depth range, proximity, and group membership, sorted
  nearest-first with entity-id tie-breaking, THEN capped to
  `maxReflectedSources`/`maxReflectedParticles` — never iteration-order or
  frame-to-frame flicker, and provably bounded/stable across hundreds of
  frames even with two Surfaces facing each other (Test P).
- **Ripple / disturbance primitive**: bounded per Surface
  (`MAX_RIPPLES_PER_SURFACE = 8`, oldest dropped), self-aging on the render
  clock, contributing a temporary distortion boost; `triggerDisturbance()`
  emits AT MOST one semantic observation per call, mirroring
  `LightSystem.fireLightning()`'s exact opt-in-`observationSystem` pattern.
  Wired into `PresentationSystem._triggerTimed()` via a new
  `visual.surfaceDisturbance` response field, and into a `KeyT` demo
  keybinding in both the runtime and Cyclops Map's Play mode.
- **Canvas2D-only reflection transform**: a plain flip (`translate/scale(1,-1)/
  translate`) around the Surface's own top edge, clipped to its authored
  `bounds`, with a cheap oscillating horizontal distortion (roughness +
  active-ripple boost) — no offscreen canvas, no `getImageData`/
  `putImageData`, no 3D projection.
- **`CanvasRenderer` refactor, behaviour-preserving**: `_drawEntity`/
  `_drawAssetEntity` split into an outer "shadow + outline" method and a
  reusable `_drawShapeBody`/`_drawAssetBody` inner method (the base picture
  only), so a reflected copy of any entity — shape or Cyclops-Art asset
  alike — reuses the EXACT SAME "how do I paint this entity's material"
  code, dimmed by a scaled copy of its state/opacity, never mutating the
  real shared `PresentationState`. Confirmed behaviour-identical to the
  pre-refactor draw path via a full regression rerun.
- **`PresentationSystem` gained an optional `reflectionSystem` collaborator**
  (same nullable-collaborator discipline as `particleSystem`/`lightSystem`)
  and a `_drawSurfaceItem` Canvas path that owns a Surface's entire
  presentation (base fill, reflection, highlight) exclusively — the
  generic entity draw path filters Surface-bearing entities out, so nothing
  is ever drawn twice.
- **Cyclops Map integration**: a small, generic Inspector section (4
  number fields — reflectivity/roughness/reflection opacity/distortion
  amplitude — plus an image-reflection checkbox) committing immediately
  through a new undo/redo-compatible `SetSurfacePropertyCommand`, writing
  only to the placed instance's own overrides, never the shared
  SurfaceDefinition; Play/Stop builds and discards a fresh ReflectionSystem
  exactly like Depth/Light/Particles already do (zero runtime/ripple state
  ever leaks back into authored data, and a second Play session starts
  with zero stale ripples); the F3 debug overlay gained a reflection
  budget panel (visible Surfaces/active sources/reflected particles/update
  time).
- **Validated end-to-end by two real-browser Playwright suites**:
  `validation/surface-integration.html` covers image reflection + World-
  truth-unchanged + clipping (Test A), visual elevation carried into a
  reflection (Test C), Polished Metal's highlight-only response + Light
  toggle (Tests E/T), lightning's ambient pulse reaching Water with exactly
  one observation (Test F), World-particle reflection + screen-particle
  exclusion (Tests G/I), per-Surface Depth-selectivity (Tests J/O), a
  source's Depth change updating eligibility live (Test U), occlusion via
  the existing Y-sort (Test L), the SAME source appearing in TWO Surfaces
  at once (Test Q), 200-frame recursion/feedback-safety with bounded,
  stable source counts (Test P), a removed/re-presented source updating
  promptly with no stale cache (Tests R/S), bounded ripple lifecycle +
  overflow (Tests M/N), malformed-definition safety, input-responsiveness/
  performance/high-refresh, and a Map-serialization round trip; a second
  suite drives `map.html` directly (Play/Particles/Light/Surface preview
  only runs in Play mode) for real palette placement, live Inspector
  editing with undo/redo, Play/Stop runtime-state discipline, and a real
  Save→reload→localStorage round trip of authored Surface data. Zero
  regressions across every prior suite (v0.1.0/v0.1.1/Map/Depth/Art/
  Motion/willow/Light/Particles).

### Explicitly not built — Cyclops Surface / Reflection

Ray-traced or physically-based reflection/refraction, an offscreen render
target or per-pixel image compositing, a 3D camera or projection of any
kind, recursive multi-bounce reflections, a dedicated Surface-authoring
tool (definitions are still hand-authored data, same as Light/Particles in
v0.1 — Map only edits a PLACED instance's overrides), refraction/caustics,
water physics or buoyancy, an Atmosphere system, AI perception, Zilo.

## Cyclops Particles v0.1 — Layered, Depth-Aware, Light-Aware Transient Expression

Cyclops Play Engine's first particle system. Not a fluid/physics engine,
not GPU compute, not a reason to rebuild Colour/Light/Depth/Motion —
particles are a lightweight, presentation-domain form of transient visual
expression built entirely on top of the existing architecture. **PARTICLES
ARE TRANSIENT EXPRESSION, NOT ENTITIES.**

### Added — Cyclops Particles

- **`src/particles/EmitterDefinition.js` / `EmitterRegistry.js`**: the same
  DEFINITION/INSTANCE split Cyclops Art/Motion already established. Every
  numeric field is normalized (`normalizeEmitterDefinition`) — backwards
  `[min,max]` ranges reordered, `NaN`/`Infinity`/negative inputs replaced
  with safe defaults — so a malformed or hand-edited definition can never
  push a `NaN`/negative/infinite value into the render loop.
- **`src/presentation/ParticleSystem.js`**: sits beside `PresentationSystem`/
  `DepthSystem`/`LightSystem` on the render clock (never the fixed sim
  step). Each emitter runtime owns one pre-allocated, fixed-length particle
  pool with O(1) free-slot reuse — no per-spawn allocation. A per-emitter
  `maxParticles` plus a single global `globalMaxParticles` (default 1000)
  bound growth; once at capacity, new spawns are simply skipped (never
  evicts the oldest, never crashes). `getBudget()` reports active count/
  capacity/active emitters/spawned-expired-this-frame/update time, surfaced
  in the F3 debug overlay.
- **Reuse, not replacement, everywhere it matters**: colour is a real
  Infinite Colour `{base,influence,expression}` definition, resolved fresh
  each frame; `depth` is Cyclops Depth's own real `visualDepth` number
  (never a `ParticleDepth`); `LightSystem.sampleAt(point, nowMs)` is a new
  public query, called exactly once per emitter per tick (never per
  particle, never spawns a Light) so a campfire's hundreds of embers still
  correspond to exactly one real, placed Light entity; an emitter's own
  ambient `MotionClip` (started through the existing `ambientMotion.js`
  bridge) drives spawn rate/spread/colour by reusing PresentationState's
  existing `brightness`/`scale`/`colorInfluence` channels — zero new
  Motion plumbing.
- **`DepthSystem.depthParallaxScreenPosition(camera, worldX, worldY, depth)`**:
  Depth's first real parallax calculation, used only by the new particle
  draw path (existing entity rendering is untouched) — algebraically
  identical to plain `camera.worldToScreen()` at `depth = 0`.
- **World and Screen space in one system**: `EmitterDefinition.space`
  chooses between world particles (merged into `CanvasRenderer`'s existing
  Y-sorted draw order for free occlusion, projected through the new
  parallax function) and screen particles (spawned/drawn in raw viewport
  pixels, immune to camera pan/zoom — proven directly in the validation
  suite).
- **`createEmitter()`** in `src/content/entities.js`: a placeable
  EmitterInstance entity, following the exact `createLight` pattern
  (authoritative position, `state: 'ON'|'OFF'`, authored Depth via the
  existing `depthPlacement` response) — Cyclops Map's existing palette/
  Inspector/undo-redo machinery needed zero new code to support it.
- **`src/content/particleSeed.js`**: hand-authored `EmitterDefinition`s for
  all five mandatory test effects (`campfire-embers`, `tree-leaf-burst`,
  `screen-snow`, `snow-far`/`snow-mid`/`snow-near`, `spell-discharge`) — no
  dedicated Particle authoring tool exists in v0.1 (see README "Cyclops
  Particles" → Authoring).
- **Presentation orchestration**: `PresentationSystem` gained optional
  `particleSystem`/`lightSystem` collaborator references; `_triggerTimed()`
  reads a response's `visual.particles`/`visual.lightFlash` (Tree's
  existing `actionCompleted` response, and the new `spellImpact` engine
  default fired by `KeyK`) and `_emitPresentationTwin()` emits exactly ONE
  semantic observation naming both, never a second observation for the
  light half.
- **Five mandatory test effects**, all real running content, validated
  end-to-end by a Playwright suite driving `validation/particle-integration.html`
  in a real browser: Campfire Embers, Tree Impact, Screen Particles, Depth
  Storm (+ a real pixel-level occlusion check), and Light + Particle Event
  — plus capacity/overflow, randomness/validation, an observation-stress
  test (100 triggers → exactly 100 observations, never one per particle),
  Motion-drives-emitter, input-responsiveness, performance, and a
  240Hz-equivalent smoothness check. Zero regressions across every prior
  suite (v0.1.0/v0.1.1/Map/Depth/Art/Motion/willow/Light).

### Explicitly not built — Cyclops Particles

Fluid simulation, a particle physics/collision engine, GPU compute
particles, 3D particle volumes, a complex trail renderer, recursive
sub-emitter graphs, a professional VFX node editor, weather gameplay, an
Atmosphere system, a Reflection system, AI perception, Zilo. `gravity` is
a cheap constant per-second acceleration only, never auto-connected to
World physics.

## Cyclops Light v0.1 — Layered, Depth-Aware, Reactive 2D Illumination

Cyclops Engine's first illumination system. Not a 3D lighting engine, not
physically-based rendering, not a reason to introduce gameplay Z or to
rebuild/replace any existing system — light is a live, layerable,
depth-aware form of expression built entirely on top of the existing
Presentation/Depth/Infinite Colour/Motion/Map architecture. **LIGHT
CHANGES PERCEPTION. IT DOES NOT CHANGE WHAT EXISTS.**

### Added — Cyclops Light

- **`src/presentation/LightSystem.js`**: sits beside `PresentationSystem`
  exactly where `DepthSystem` already does — reads World read-only every
  rendered frame, writes only into `PresentationSystem`'s new
  light-influence store, never touches `entity.position`/`entity.state`
  on anything but the light itself. For every receiver entity, each
  enabled light contributes its own Infinite Colour influence fragment
  (`composeInfluences(light.colorInfluence)`), scaled by combined 2D
  spatial falloff × Depth falloff × the light's own live intensity
  (`scaleColorInfluence`, now exported from `PresentationState.js` for
  exactly this reuse). Multiple overlapping lights **compose** — summed
  through the exact same `colorInfluenceFragments` loop hover/Motion/
  damage-flash already share — never last-light-wins.
- **A placeable `light` Entity** (`createLight()` in
  `src/content/entities.js`, registered with `ContentRegistry` like
  Tree/Rock/Door/Chest/willow): `{type: 'ambient'|'point',
  colorInfluence, intensity, range, depthReach}`. Authoritative position
  (place/drag/undo/redo/save/load/Play through the exact same generic
  Map machinery every other entity uses — zero Light-specific authoring
  UI needed), on/off via the same `state: 'ON'|'OFF'` convention Door
  already uses, editable through Cyclops Map's existing generic Inspector
  "State" field.
- **Depth-aware layering, reusing Depth's own `depth` property**: a
  light's `depthReach` attenuates its reach by `|receiverDepth -
  lightDepth|`, both read from the exact same live `depth` property
  `PresentationState.computeState()` already resolves. One small, generic
  addition was needed to make this provable: nothing before now ever gave
  an entity a *static* authored `depth` (only the transient `visualJump`
  touched its sibling `elevation`) — a new `depthPlacement` sustained
  response in `PresentationState.js`'s `PRESENTATION_DEFAULTS`, turned on
  once at world-start by the new `src/presentation/depthPlacement.js`
  (the same generic, call-once bridge pattern `ambientMotion.js` already
  established). Not a new depth model — the same combine logic, a second
  way to populate it.
- **2D spatial falloff** for `point` lights: `max(0, 1 - distance/range)
  ** 2` — a cheap, smooth curve chosen for the actual renderer (Canvas
  2D), not a physically-accurate inverse-square falloff. `ambient` lights
  skip it entirely (a uniform mood influence).
- **Motion drives a light's own `brightness` with zero new plumbing**: a
  light's live intensity is just its resolved `brightness` — the same
  generic property `willow-impact` already animates transiently.
  `renderable.ambientMotion: 'torch-flicker'` (the same field willow's
  sway uses) makes any light flicker with no Light-specific animation
  code anywhere.
- **The lightning/flash event** — `LightSystem.fireLightning({
  colorInfluence, base, intensity, durationMs, envelopeShape,
  worldInfluence, cause, observationSystem })`: one call produces a
  front/overlay screen-space flash (`CanvasRenderer` draws a full-
  viewport translucent rect, last, resolved through the real
  `resolveInfiniteColor` — never a second display-colour path) **and** a
  temporary world colour pulse felt through the exact same per-light
  falloff machinery, from one authored definition. Emits **exactly one**
  `presentation.response` observation (`response: 'light-flash'`) per
  trigger, never per-frame narration of its own fade. Wired to **L** in
  both `src/main.js` and Cyclops Map's `PlayMode.js`, the same way
  **Space** already fires `visualJump`.
- **`CanvasRenderer`**: `renderFrame()` accepts an optional `lightSystem`
  and draws its screen-space flash overlay last, after every entity this
  frame.
- **Shadow/occlusion ownership boundary held**: `DepthSystem.computeShadow()`
  is completely untouched — Light never computes, approximates, or
  informs a shadow. Light also does not cast rays or check line-of-sight
  between itself and a receiver (see "Explicitly not implemented" below).

### Added — seed content ("torch-flicker") and a real, pre-existing bug fix

- **`src/content/seed/lightMotion.js`**: `torch-flicker`, a looping,
  ambient `brightness`-only Motion clip — **genuinely authored** by a
  Playwright script driving the real, running `motion.html` UI (a real
  New-clip form fill, a real "Add Track" selection, five real timeline
  keyframe clicks), not hand-typed JSON, the same discipline
  `willowMotion.js` established. `src/content/lightSeed.js` registers it;
  every `light` entity gets it by default.
- **`DepthSystem._isOccluding`/`update()`** (`src/presentation/DepthSystem.js`):
  a real, pre-existing bug this milestone's mandatory "inspect before
  implementing" pass surfaced — occlusion reach used the same
  `renderable.radius ?? Math.max(renderable.width, renderable.height) /
  2` pattern `InputSystem` used before the willow milestone fixed it
  there. For any asset-based renderable (no radius/width/height — every
  Cyclops Art asset entity, including "willow", which already ships with
  `occludes: true`) this was `NaN`, silently making the occlusion check
  always false. **An asset-based occluder has never actually been able to
  occlude anything since Cyclops Depth shipped.** Fixed with a shared
  `visualReach()` helper, falling back to the registered Art asset's own
  pixel footprint, the same fallback `InputSystem`/the collision-overlay
  debug view already use.
- **`validation/light-integration.html`**: a minimal composition root
  (Player, willow, three Depth-differentiated markers, two lights) used
  to validate the full round trip without touching the shared test world.
  Not part of the playable game.

### Validation

`validation/light-integration.html`'s Playwright suite (12 checks, all
passing): content/Motion registration; the **mandatory layered-light
test** (a Point Light with a finite `depthReach` lights a same-Depth
marker and leaves ±60-Depth markers dark) run twice — once showing who it
reaches, once showing that moving the light's own Depth re-differentiates
who it reaches, live; multi-light colour **composition** (an ember light
+ a night light on the same receiver both contribute, neither overwrites
the other); a live `range` edit taking effect on the very next tick; the
genuinely-authored `torch-flicker` clip's brightness change reaching the
actual composed influence (Motion → Light → Colour, zero special-cased
plumbing); the **mandatory lightning test** — one `fireLightning()` call
produces a real, sampled screen-pixel change AND a world colour pulse AND
exactly one semantic observation, then fully fades and clears itself; a
responsiveness check (300 rapid live property edits in well under a
frame budget); a stress test (25 overlapping lights × dozens of
receivers, 60 frames, lit-entity count flat tick over tick — no runaway
accumulation); a real pixel-level check that Light's influence reaches
"willow"'s actually-drawn Cyclops Art pixels, not just numeric
`PresentationState`; confirmation `DepthSystem.computeShadow` is
untouched; and a full Cyclops Map serialize/rebuild round trip for a
placed light. Re-ran the full v0.1.0/v0.1.1/Cyclops Map/Cyclops Depth/
Cyclops Art/Cyclops Motion/willow-integration suites before and after
every change — zero regressions, zero console/page errors, throughout.

### Explicitly not implemented

No true directional light type (a meaningful per-entity directional bias
needs normal-map-style surface data Cyclops Art doesn't produce — Ambient
+ Point only). No line-of-sight occlusion or shadow-casting for light
itself — a wall between a light and a receiver has no effect; this is on
the explicit "do not build" list alongside ray tracing and a masking
system. No Light-specific interaction/toggle capability — a light's
on/off state is authored/editor-time only, not wired into
`InteractionSystem`/`ActionSystem`. No `extractParams` for placed
lights — a saved instance preserves position/state only, the same
documented limitation Tree/Rock/Door/Chest already have. No 3D lighting,
PBR, GPU shader framework, weather system, day/night gameplay, stealth
system, AI vision, full material editor, volumetric fog, or advanced
particle system — none were attempted. No AI, no networking, and no
`if (observer === 'zilo')` anywhere — visual darkness is never machine
blindness, and this is not Zilo.

---

## Cyclops Art, Cyclops Motion & Cyclops Infinite Colour v0.1 — Creative Foundation

Cyclops Engine's first drawing, animation, and generative-colour tools.
Extends the existing engine exactly the way Cyclops Map did: no rebuild,
no separate editor-only format, no export/convert step. Content can now
be *drawn* (Cyclops Art), *animated* (Cyclops Motion), and given a
*generative, composable colour identity* (Cyclops Infinite Colour) —
all real, working tools producing real data the actual runtime renders,
not design documents or mockups. Run Cyclops Art at `art.html` and
Cyclops Motion at `motion.html`, alongside the existing `index.html`/
`map.html`.

### Added — Cyclops Infinite Colour

- **`src/color/InfiniteColor.js`**: a generative BASE → INFLUENCE →
  EXPRESSION colour model, resolved internally through OKLCH (not raw
  RGB math) via `resolveInfiniteColor(colorDef, ...extraInfluence)`.
  BASE is a named hue from a small library (`BASE_COLORS`) or an
  explicit `{l,c,h}`/hex; INFLUENCE (`warmth`/`coolness`/`lightness`/
  `saturation`, a named environment tag from `NAMED_INFLUENCES`, or an
  explicit hue push) composes — multiple simultaneously-active
  influences sum via `composeInfluences()`, never override each other;
  EXPRESSION applies final lightness/saturation multipliers and opacity.
  `relationships.*` (lighter/darker/warmer/cooler/muted/vivid/
  complementary/nearbyHue) and `COLOR_RECIPES`/`withRecipe()`
  (moonlight/firelight/poison/selected/damaged/ghost) are small, reusable
  presets built from the same primitives.
- **The authored colour identity is never mutated**: `resolveInfiniteColor`
  always returns a brand-new resolved value; any extra influence passed
  in (a live Presentation response, a Motion clip's sampled
  `colorInfluence.*`) is composed on top without ever touching
  `colorDef` itself.
- **`PresentationState.computeState()`** gained `state.colorInfluence` —
  every active response's/playing Motion clip's `colorInfluence`
  fragment, scaled by its own envelope strength and summed
  (`scaleColorInfluence()`, `composeInfluences()`), always a real
  all-zero-when-idle object, never `undefined`.
- **`CanvasRenderer`**: a `renderable.color`/`colorByState` entry may now
  be either a plain hex string (100% backward compatible — every existing
  v0.1.0/v0.1.1 entity keeps rendering identically) or a structured
  Infinite Colour definition, resolved fresh every frame with
  `resolveInfiniteColor(colorSource, state.colorInfluence)`.

### Added — Cyclops Art

- **`src/art/AssetModel.js`**: the one shared visual asset data format —
  `{id, name, width, height, layers: [{id,name,visible,pixels}],
  palette: {[key]: InfiniteColorDefinition}, anchor: {x,y}, depth: null |
  {groundAnchor,occludes}}`. Pixels store a palette **key**, never a raw
  hex ("COLOUR IS DATA"). `depth` maps 1:1 onto the real, already-shipped
  `DepthSystem.js` flag rather than inventing a richer model the renderer
  can't act on. Pure functions only (`addLayer`/`setPixel`/
  `setPaletteEntry`/`setAnchor`/`setDepthMeta`/`compositeAsset`/
  `isValidAsset`/`toJSON`/`fromJSON`, ...) — no canvas, no DOM.
- **`AssetRegistry.js`** / **`AssetStorage.js`**: runtime catalog
  (mirrors `ContentRegistry`) and save/load (mirrors `MapStorage.js` —
  `localStorage` + JSON download/upload, save format *is* the asset
  object, no editor-only state ever enters it). `getCompositedPixels(id)`
  caches the resolved pixel buffer, recomputed only on re-registration —
  never per rendered frame (Part P).
- **`art.html` / `src/art/main.js`**: the editor itself. Tools: Pencil,
  Eraser, Fill, Line, Rect, Circle (filled shapes, live drag preview,
  nothing committed to asset data until release), Set Anchor. Layers
  (add/remove/reorder/rename/show-hide), a full Infinite Colour palette
  editor (BASE select, INFLUENCE sliders, named-environment select,
  relationship buttons, EXPRESSION sliders, recipe buttons — all live,
  no Apply button), a Depth "Occludes" checkbox. A whole stroke/shape-
  drag/slider-drag commits as exactly **one** undo step
  (`AssetEditCommand`; `CommandHistory.js` reused verbatim from Cyclops
  Map). F3 debug overlay + `window.__cyclopsArt` debugging hook, same
  spirit as the runtime's own.
- **`src/rendering/AssetRenderer.js`**: `drawAssetAt()` — the one
  function that draws a composited Cyclops Art asset onto any 2D canvas
  context, shared verbatim by `CanvasRenderer` (runtime entities,
  `renderable.assetId`) and Cyclops Motion's own preview panel.

### Added — Cyclops Motion

- **`src/motion/MotionClip.js`**: `{id, duration, loop, previewAssetId,
  tracks: [{property, keyframes: [{id,t,value,ease?}]}]}` — a generic
  PROPERTY PATH per track (matching `PresentationState`'s existing
  vocabulary: `rotation`/`scale`/`offsetX`/`offsetY`/`opacity`/
  `brightness`/`elevation`/`depth`/`colorInfluence.*`), not a hardcoded
  enum. `sampleMotionClip()`/`sampledToVisual()` are pure and DOM-free.
  `ease: 'easeInOut'` is one built-in smoothstep curve, deliberately not
  a bezier/curve-editor system. Pure editing helpers
  (`createClip`/`addTrack`/`addKeyframe`/`moveKeyframe`/
  `setKeyframeValue`/`setKeyframeEase`/...) mirror `AssetModel.js`'s style.
- **`PresentationSystem`**: two motion slots per entity — `ambient`
  (continuous/looping, started once via `playMotion(entityId, clipId,
  {slot:'ambient'})`, replaces on restart, never accumulates) and
  `transient` (one-shot, normally started by a response's own
  `visual.motionClip` field, automatically cleaned up once finished).
  Both slots can be active simultaneously; each contributes an ordinary
  `visual` fragment into `computeState()`'s existing combine logic — no
  separate code path for a Motion-driven frame vs. a plain response.
- **`src/presentation/ambientMotion.js`**: `startAmbientMotion(world,
  presentationSystem)` — a small, generic bridge that starts any
  content-authored `renderable.ambientMotion` clip once at world-start.
  Called by both `src/main.js` and Cyclops Map's `PlayMode.js`. Reads one
  plain component field; mentions no specific entity type.
- **Semantic twins**: a response naming `visual.motionClip` carries that
  clip's id as one `motion` field on its single semantic twin — never a
  per-keyframe stream.
- **`motion.html` / `src/motion/main.js`**: the editor itself. A canvas
  timeline (ruler, one lane per track, diamond keyframes, playhead) —
  click empty space to add a keyframe, click/drag a diamond to
  select/move it (one undo step per whole drag, not per pointermove). An
  inline keyframe inspector (time/value/ease). A preview panel sampling
  the clip and drawing it via `AssetRenderer.drawAssetAt()`, referencing
  a Cyclops Art asset by id rather than copying its pixels. Play/Pause/
  Stop/Loop run on the tool's own render-clock `requestAnimationFrame`
  loop, never gameplay's fixed step. F3 debug overlay +
  `window.__cyclopsMotion`, same spirit as Cyclops Art's.

### Added — seed content ("willow") and one integration fix

- **`src/content/seed/willowAsset.js`** / **`willowMotion.js`**: a
  willow tree Art asset (three Infinite Colour palette entries, a
  filled-circle canopy, a shading patch, a rect trunk, pencil-drawn
  drooping strands) plus `willow-sway` (looping ambient
  rotation+offsetX) and `willow-impact` (one-shot transient
  scale+brightness punch) Motion clips — **genuinely authored** by a
  Playwright script driving the real, running `art.html`/`motion.html`
  UI (real form fills, real palette/slider/tool interactions, real
  pointer drags and timeline clicks), not hand-typed JSON.
  `src/content/willowSeed.js` registers both into the shared runtime
  registries; `createWillow()`/its `ContentRegistry` registration (in
  `src/content/entities.js`) make it placeable from Cyclops Map's
  palette. Deliberately **not** added to `testWorld.js`/`defaultMap.js`'s
  shared default world, to keep every existing regression check's
  hard-coded entity counts/positions undisturbed.
- **`InputSystem._pickReach()`** (`src/input/InputSystem.js`): a real
  bug found while validating willow's runtime integration — click
  hit-testing only knew `renderable.radius` or `.width`/`.height`; an
  asset-based entity with neither (`Math.max(undefined, undefined)` is
  `NaN`) was silently unclickable. Now falls back generically to the
  referenced Cyclops Art asset's own dimensions, the same fallback
  `CanvasRenderer`'s collision-overlay debug view already used.
- **`validation/willow-integration.html`**: a minimal composition root
  (one Player, one willow) used to validate the full round trip
  (rendering, ambient auto-start, transient triggering + two-slot
  coexistence, auto-cleanup, colour-identity immutability) without
  touching the shared test world. Not part of the playable game.

### Validation

Pure-Node suites for every pure module (`InfiniteColor.js`: 26
assertions; `MotionClip.js`+`PresentationState.js`+`PresentationSystem.js`
motion integration: 27; `AssetModel.js`+`AssetRegistry.js`: 29) — all
passing. Playwright suites driving the real, running `art.html` (asset
create/palette/slider-drag/pencil-stroke/layers/anchor/depth/undo-redo/
save-reload, ~18 assertions) and `motion.html` (clip create/track/
keyframe add-edit-drag/scrub/Art-asset preview reference/play-pause-stop/
undo-redo/save-reload, ~20 assertions) — all passing after fixing two
real bugs found this way: an author-origin `display:flex` CSS rule
unconditionally beating the `[hidden]` attribute in both tools' "New"
forms (form stayed visible and intercepted clicks), and a Motion debug
hook's undo command reading its "before" value live instead of capturing
it eagerly (a silent no-op undo). A dedicated 7-part integration suite
(via `validation/willow-integration.html`) confirms the full willow round
trip end-to-end, including the `InputSystem` fix above. Re-ran the full
v0.1.0/v0.1.1/Cyclops Map/Cyclops Depth suites after every runtime change
in this milestone — zero regressions, zero console/page errors, across
every suite, every time.

### Explicitly not implemented

No colour eyedropper/arbitrary-hex entry in Cyclops Art's colour panel,
no perceptual "closest base" search. No onion-skinning, symmetry brush,
external raster import, or multi-project support in Cyclops Art. No
curve editor beyond one built-in `easeInOut` shape, no cross-fade between
clips in the same Motion slot, no more than the two fixed slots per
entity, and no skeletal/bone rigging in Cyclops Motion — it animates
whole-asset Presentation properties, never individual layers or bones.
Colour-influenced asset rendering approximates the influence with a
`ctx.filter` string (hue-rotate/saturate/brightness) rather than
re-resolving every pixel's OKLCH definition per frame — a deliberate
Part-P performance tradeoff (see README "Rendering boundary"), not an
oversight; it is a close, plausible match, not a pixel-identical one.
No Cyclops World/Entity tool yet, and no depth-layer/parallax authoring
surface — unchanged from Cyclops Depth's own "not implemented" list
below.

---

## Cyclops Depth v0.1 — 2D Truth, Dimensional Expression

Cyclops Engine's first presentation-only depth system. Core principle:
**2D truth, dimensional expression** — authoritative gameplay never
gains a Z coordinate; everything below lives in the presentation/
rendering domain, reading World read-only and never mutating it. This is
a small first slice (roughly steps 1-4 of the design document's own
9-step "implementation order"), not the full design — see "Explicitly
not implemented" below for what's deliberately left for later.

### Added

- **`visualElevation` / `visualDepth`** (`src/presentation/PresentationState.js`):
  two new generic, combinable visible properties, resolved by
  `computeState()` from active responses exactly like `scale`/`rotation`
  already are — purely additive across simultaneously active responses,
  never touching `entity.position`.
- **Per-response `envelopeShape`**: responses can now declare `'decay'`
  (existing default — full strength immediately, linear fade to zero) or
  `'arc'` (zero → full strength at the midpoint → zero), the shape needed
  for a rise-and-fall like a jump that a plain decay envelope can't
  produce. Fully backward compatible — every existing response keeps its
  original decay behavior unchanged.
- **`visualJump`** response: a presentation-only rise-and-fall of
  `visualElevation` (0 → 30 → 0 over 500ms, `'arc'` envelope), fired by
  pressing **Space** in both the runtime demo (`src/main.js`) and Cyclops
  Map's Play mode (`src/map/PlayMode.js`). Never touches Intent,
  `ActionSystem`, or position — it can't interrupt or be interrupted by
  gameplay.
- **`occlusionFade`** response: a sustained opacity reduction, turned
  on/off every frame by the new `DepthSystem` (below) rather than by a
  discrete gameplay event.
- **`DepthSystem`** (`src/presentation/DepthSystem.js`) — the new module,
  sitting beside `PresentationSystem` in the presentation domain:
  - `sortEntitiesForDrawOrder(world)`: a plain y-sort painter's algorithm
    over each entity's ground-anchor Y (already-authoritative world
    truth, not a new coordinate) — this alone is what makes standing in
    front of / behind another entity draw correctly.
  - `computeShadow(elevation)`: a pure function deriving a grounded
    shadow's scale/opacity from elevation — shrinks and fades slightly as
    elevation rises, never vanishes entirely.
  - `DepthSystem` class: reactive occlusion. Every render frame, checks
    whether any entity whose content opts in (`renderable.occludes:
    true`) is currently in front of and visually overlapping the one
    focus actor (the Player), and turns its `occlusionFade` response
    on/off accordingly.
- **`PresentationSystem.setReactiveResponse(entityId, name, active,
  {cause})`**: a new public method (additive — the existing
  `setResponseActive` is untouched, still silent, still used as-is by
  Cyclops Map's hover/selection) for a caller that re-decides its on/off
  state every frame from world geometry. Emits the semantic twin exactly
  once, on the transition into "on" — never while merely held, never on
  the transition back off.
- **`CanvasRenderer` changes**: draws entities via
  `sortEntitiesForDrawOrder` instead of raw iteration order; offsets each
  entity's drawn screen position by `-state.elevation` (a purely visual
  world-space offset, exactly like the existing shake offset); draws a
  grounded shadow at the entity's true ground anchor before drawing the
  entity itself. `CanvasRenderer` still has no idea what "occlusion" or
  "a jump" means — it only ever asks `PresentationState` for numbers and
  draws them, same as before.
- **Content**: Tree's `renderable` gained `occludes: true` — the one flag
  needed to make it participate in reactive occlusion, read generically
  by `DepthSystem`, never by a `type === 'tree'` check anywhere in engine
  code.
- **Debug overlay (F3)**: the hovered-entity panel now shows
  `visualElevation`/`visualDepth` as their own fields, separate from
  (never merged into) authoritative `position` — direct, literal proof
  that elevation is presentation, not gameplay.
- **Semantic twins**: a jump's observation carries its own `peakElevation`
  (derived generically from the response definition's declared
  `elevation`, the same way existing `intensity` is derived from
  shake/tint); occlusion's observation fires exactly once per transition,
  never per frame.
- **Validation**: a dedicated small Playwright suite (Player + tree-1
  only, per the design document's own "do not begin by converting the
  whole test world" instruction) confirming: draw order flips correctly
  as the player crosses in front of/behind the Tree (checked by sampling
  actual rendered pixels at the overlap point, not just entity data);
  reactive occlusion turns on/off correctly and emits exactly one
  semantic observation for the whole time it's held, not one per frame;
  a visual jump elevates the sprite (checked by pixel-sampling the ground
  anchor, which shows the grounded shadow instead of the body at the
  jump's peak) while `entity.position` provably never changes; the jump's
  semantic twin carries its peak elevation and is emitted exactly once;
  and a burst of rapid jumps/occlusion-flips completes quickly with
  bounded active-response counts. Re-ran the full v0.1.0/v0.1.1/Cyclops
  Map suites alongside it — zero regressions, zero console/page errors
  across all four suites.

### Explicitly not implemented

Depth layers / internal parallax (a single 2D asset internally
containing multiple depth layers like `trunk-back`/`leaves-front` that
drift slightly differently under camera movement) — needs multi-layer
sprite assets Cyclops doesn't have. Optional depth maps (a grayscale
image describing relative depth within a sprite) — explicitly deferred
by the design document until a renderer/performance case justifies it;
this design avoids preventing it, nothing more. A perspective or
cursor-reactivity vector. Motion integration — there is no **Cyclops
Motion** yet, though `visualElevation`/`visualDepth` are already
generic properties a future Motion system could drive for free. Any
**Cyclops Art**/**Motion**/**Map** authoring surface for depth — no
editor lets you paint a depth map, author depth layers, or mark
occluder/parallax regions; Cyclops Map's Inspector shows
`renderable.occludes` like any other component data (generically, as it
already does for everything), with no dedicated depth-authoring UI.
Reactive occlusion also has a stated simplification: it fades the
*whole* occluding entity, not just a front canopy layer, since there are
no depth layers yet to fade selectively.

---

## Cyclops Map v0.1 — First Creation Tool

Cyclops Engine's first visual editor. Extends the existing engine rather
than rebuilding or wrapping it: Cyclops Map opens, edits, and saves the
actual `World` Cyclops Engine runs, using the same `Camera`,
`CanvasRenderer`, `PresentationSystem`, and `ObservationSystem` classes
runtime gameplay uses. No editor-only world format, no exporter, no
manual conversion step between editing and playing. Run it at
`map.html` alongside the existing `index.html` runtime demo.

### Added

- **`ContentRegistry`** (`src/content/ContentRegistry.js`): a small
  catalog of placeable content definitions
  (`registerEntityDefinition`/`getEntityDefinition`/
  `listEntityDefinitions`), populated as a module-load side effect at
  the bottom of `src/content/entities.js`. Cyclops Map's entity palette
  is driven entirely by this registry — no entity name (Tree/Rock/Door/
  Chest) is hard-coded anywhere under `src/map/`, so a future game with
  hundreds of definitions needs zero Cyclops Map changes, only more
  registration calls in its own content files.
- **`MapSerializer`** (`src/content/MapSerializer.js`): the single
  bidirectional bridge between a live `World` and a plain, versioned
  JSON snapshot (`formatVersion: 1`) — `serializeWorld(world)` and
  `buildWorldFromMapData(mapData)`. Used identically for Save, Load,
  *and* to build Play mode's runtime clone, so there is exactly one code
  path that turns map data into a live world. Serializes only authored
  truth (tile kinds, player spawn, and each entity's definition/id/
  position/initialState/params) — never Actions, hover/selection,
  in-flight presentation responses, or timers.
- **World tile kinds** (`src/world/World.js`): a small named catalog
  (`grass`/`stone`/`water`/`wall`, each declaring `blocks` and `color`)
  replacing the old bare blocked/unblocked grid as the richer single
  source of truth `tileBlocked` is derived from. Fully backward
  compatible — the old `(width, height, blockedGrid)` constructor shape
  still works unchanged.
- **Camera zoom** (`src/rendering/Camera.js`, `CanvasRenderer.js`): a
  `zoom` factor (default `1`, mathematically identical to pre-zoom
  behavior) folded into `worldToScreen`/`screenToWorld`/`follow` and
  every draw call, letting the same `Camera`/`CanvasRenderer` pair serve
  both the runtime (always zoom 1) and the editor viewport (0.35×–3×).
- **Two new `CanvasRenderer` overlays**: `renderGridOverlay` (tile grid
  lines) and `renderCollisionOverlay` (tints every tile/entity bound
  `World` currently considers blocked) — both read the exact data
  runtime movement already trusts; there is no second, editor-only
  collision model.
- **`PresentationSystem` public trigger API**: `setResponseActive`,
  `fireResponse`, `firePositionalResponse`, and `reset()`, opened up so
  any caller — not only internal gameplay-event handlers — can drive the
  same reactive presentation responses. Cyclops Map uses this directly
  for hover/select/place/delete/invalid-placement feedback through its
  own dedicated `PresentationSystem`/`ObservationSystem` pair (Edit mode
  runs no gameplay simulation, so there's no gameplay event bus to
  listen to instead). New response names (`selected`, `placed`,
  `removed`, `invalid`) were added alongside the existing ones.
- **`src/map/main.js`** — the editor's composition root: a second,
  independent wiring of `World`/`Camera`/`CanvasRenderer`/
  `PresentationSystem`/`ObservationSystem`, owning only genuinely
  editor-side state (selected entity, active tool, grid/snap/collision-
  view toggles, dirty flag, undo/redo history, editor camera) and
  running its own lightweight, presentation-only render loop — no
  gameplay simulation runs while editing.
- **`EditorInput`** (`src/map/EditorInput.js`): Edit mode's own pointer/
  keyboard controller, deliberately separate from the runtime
  `InputSystem` so the two modes never fight over input. Handles
  select/drag-to-move, click-to-place, paint/erase strokes, middle-drag
  pan, wheel zoom (anchored under the cursor), and keyboard shortcuts
  (Escape, Delete/Backspace, F-to-focus, Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z or
  Ctrl/Cmd+Y).
- **Undo/redo** (`src/map/CommandHistory.js`, `commands.js`): a small
  generic command-history backing `PlaceEntityCommand`,
  `DeleteEntityCommand`, `MoveEntityCommand`, `SetEntityStateCommand`,
  and `PaintStrokeCommand`. Drags and paint strokes are accumulated in
  memory and committed as exactly one command on pointer release, never
  a per-frame world snapshot.
- **`PlayMode`** (`src/map/PlayMode.js`) — the defining feature.
  Pressing PLAY serializes the currently authored World (the same
  function Save uses) and immediately builds a completely independent
  `Engine`/`Camera`/`InputSystem`/`PresentationSystem`/
  `ObservationSystem`/`GameLoop` from that snapshot — real gameplay, no
  save-to-disk, compile, or page-reload step. Because Play always runs
  against its own fresh World clone, STOP needs no restoration logic:
  the authored editor World was never touched, so it's exactly as it
  was before Play the instant Play mode is discarded.
- **Save/Load** (`src/map/MapStorage.js`): `localStorage` persistence
  (namespaced like a future `games/<game>/maps/<map>` layout, even
  though v0.1 only ever has one map) plus JSON file download/upload —
  no backend required. Supports the full create → save → reload page →
  load → continue-editing cycle.
- **Editor UI** (`src/map/ui/`): `Palette.js` (tool selection, ground
  swatches, content-registry-driven entity palette, grid/snap/collision
  toggles), `Inspector.js` (generic id/type/position/state/tags/
  components view — editable position and state, every other component
  shown but not hand-specialized per entity type), and `Chrome.js`
  (header with title/dirty-indicator/Undo/Redo/Save/Download/Load/
  PLAY-STOP, and a status bar showing tool/cursor coordinates/entity
  count).
- **Semantic observability**: every committed editor action emits
  exactly one structured observation (`editor.entityPlaced/Moved/
  Deleted/Selected`, `editor.tilePainted`, `editor.playStarted/Stopped`)
  through the same `ObservationSystem` class runtime presentation uses —
  a 20-pointer-move drag or a multi-tile paint stroke still emits only
  one `editor.entityMoved`/`editor.tilePainted` observation, on commit.
- **Initial test map**: Cyclops Map loads the existing v0.1.0/v0.1.1
  test world (via `src/map/defaultMap.js`, built once from
  `createTestWorld()` and serialized) as its default map, and falls back
  to any map already saved in `localStorage` on subsequent loads.
- **Validation**: a dedicated Playwright suite (TEST A–H) covering
  placement+undo/redo, drag-move+undo, save/reload/load round-trip
  fidelity (byte-for-byte JSON comparison), a full authored-edit →
  PLAY → real chop-for-a-Log gameplay → STOP → authored-state-restored
  cycle, a moved Door opened and walked through in Play mode with the
  editor's Door remaining authored-closed afterward, pixel-level
  confirmation (`getImageData`) that the collision overlay tints exactly
  the tiles `World` actually considers blocked, a rapid-fire mixed-
  operation stress sequence (select/drag/paint/undo/redo/pan/zoom)
  completing in ~1.7s with bounded entity/response counts, and
  confirmation that placing/moving/deleting an entity each emit exactly
  one semantic observation rather than one per rendered pointer frame —
  alongside the original v0.1.0/v0.1.1 regression suites, which still
  pass unmodified. Zero console/page errors across all suites.

### Explicitly not implemented

Terrain sculpting or brushes beyond one fixed-size paint/erase tool,
procedural generation, multi-map/project management, animation/art/
particle/quest/NPC-AI/scripting editors, multiplayer editing, 3D, and
depth/elevation painting. No **Cyclops Entity**, **Cyclops Art**,
**Cyclops Motion**, **Cyclops World**, or **Cyclops Depth** tool exists —
Cyclops Map previews the ownership boundary a future Cyclops Entity tool
would occupy (it can *show* every component on an entity, including
ones it can't edit) but does not implement that tool or any of the
others. No "Zilo" or other non-human observer exists; `ObservationSystem`
usage here is the same seam-not-feature architecture described in the
v0.1.1 entry below, extended with editor-specific event types.

---

## Cyclops Engine v0.1.1 — Reactive Presentation Foundation

Builds directly on v0.1.0's foundation without reverting, replacing, or
simplifying any of it. Generalizes the same-milestone `FeedbackSystem`
follow-up (see below) into the full "every visible property is live"
architecture, and adds the machine-readable "semantic twin" of every
meaningful visual response. No new gameplay: same test content, same six
interactions, same interaction-first machinery — this milestone is about
*how things react and are observed*, not what you can do to them.

### Added

- **`ObservationSystem`** (`src/observation/ObservationSystem.js`): a
  small, category-based (`world`/`interaction`/`action`/`presentation`/
  `input`, plus a wildcard `'*'`) pub/sub for structured "semantic twin"
  events. Cheap when unsubscribed (one ring-buffer push per event, no
  serialization ever happens on its own), bounded 24-entry recent-events
  buffer for the F3 overlay. Never emitted from a per-frame `update()` —
  only from event handlers, so one meaningful occurrence produces exactly
  one observation, never one per rendered frame.
- **`PresentationState`** (`src/presentation/PresentationState.js`): pure
  combine logic. Resolves content overrides against engine-default
  response definitions (`resolveResponseDefinition`) and combines any
  number of simultaneously active responses into one renderer-ready state
  (`scale`, `rotation`, `opacity`, `brightness`, shake offset, `tint`, a
  list of `outlines`) via a simple linear "envelope" for transient pulses
  — no keyframe/animation-curve library. Outline radii stagger
  automatically by index, so concurrently active rings always nest
  visibly instead of one silently overdrawing another.
- **`PresentationSystem`** (`src/presentation/PresentationSystem.js`):
  the evolution of `FeedbackSystem` — same guarantees (external to
  `Engine`/`World`, ticks on the render clock, bounded per-entity
  response lists), generalized to 10 named response triggers (`hover`,
  `press`, `acknowledge`, `targeted`, `actionActive`, `actionStarted`,
  `actionCompleted`, `actionCancelled`, `actionFailed`, `stateChanged`),
  each with a content-overridable visual *and* semantic meaning. Every
  trigger also emits its semantic twin through `ObservationSystem` from
  the same code path that updates the visual — not a second, independently
  maintained path that could drift out of sync.
- **Press-before-intent**: `InputSystem` now emits `input:pressed` the
  instant a mousedown hits an entity, before it decides whether that
  press produces any intent at all — and `input:hover` the same way for
  hover changes. A `press` reaction appears on whatever you clicked
  regardless of whether the interaction is valid, in range, or ever
  completes, satisfying "immediate visual acknowledgement must not wait
  for gameplay resolution" as literally as possible.
- **Content-authored `presentation.responses`** (`src/content/entities.js`):
  Tree and Rock both react to `actionCompleted` with a shake + tint,
  self-labeled `"impact"`, but with different color/magnitude/duration —
  same engine trigger, visually distinct, per content. Door reacts to
  `stateChanged` with a rotation ("swing"); Chest reacts to the same
  trigger with a scale bounce ("pop") — three different visible
  properties driven by the same generic trigger name, all decided in
  content, none of it in engine code.
- **`CanvasRenderer`** now consumes a single fully-resolved
  `PresentationState` per entity (`presentationSystem.getState(entity,
  nowMs)`) instead of taking a separate `hoveredEntityId` and
  hand-rolling hover as a special case — hover is now just another
  response, resolved the same way as everything else.
- **`Camera.setPresentationOffset(x, y)`**: a forward-compatible hook so
  a future screen-shake-style effect could nudge the camera without
  `World` ever knowing. Not called by anything in this milestone.
- **F3 debug overlay**: new "Presentation update time" stat; a new
  section showing active presentation response count, observations
  emitted this frame, and observation subscriber count; the hovered-
  entity panel now includes its resolved presentation state and active
  response names; and a new rolling "Recent observations" list, rendered
  from `ObservationSystem`'s structured records at display time only.
- **Validation**: a new 14-point Playwright suite (immediate hover/press
  acknowledgement checked synchronously before gameplay resolves;
  chop/deplete/respawn lifecycle with an assertion that exactly one
  semantic `"impact"` observation is recorded per chop, not one per
  frame; presentation cleanup on interruption; the Door's `"swing"`
  semantic twin proving content's own label — not a generic default — is
  what's reported; F3's new panels actually populated; and a response-
  count-stays-bounded check under 40 iterations of hover/press spam)
  confirms the checklist above, alongside the original v0.1.0 21-point
  suite, which still passes unmodified against all of this — zero
  regressions, zero console/page errors in either suite.

### Explicitly not implemented

`ObservationSystem` and the semantic-twin events are architecture built
for a future non-human observer (informally "Zilo" in design
discussion — an AI companion, accessibility tooling, automated test
tooling) to eventually subscribe to. **No such observer exists in this
milestone.** There is no networking, no AI, no accessibility narration,
and no code anywhere that branches on who or what is watching — the goal
was only that the seam exists and costs nothing when unused.

---

## Cyclops Engine v0.1.0 — Foundation

First runnable milestone. Proves interaction-first world design and
extreme responsiveness on a small, hand-built test world. No build
tooling required — plain ES modules served by any static file server.

### Added

- **World** (`src/world/`): tile grid with walkable/blocked terrain,
  entity storage, spatial queries, dynamic collision from entities
  (e.g. a closed Door), and a simulation-owned timer list for delayed
  effects (e.g. resource respawns) — no `setTimeout` chains.
- **Entity model** (`src/world/Entity.js`, `src/content/entities.js`):
  plain composed entities (`id`, `type`, `position`, `state`, `tags`,
  `components`) with no inheritance hierarchy. Player, Tree, Rock, Door,
  Chest, and GroundItem are all built from the same factory.
- **Interaction discovery** (`src/interaction/`): a generic
  `InteractionSystem` that answers "what can this actor do to this
  target right now" from data — target tags plus pluggable, typed
  requirements (`actorHasCapability`, `targetHasTag`, `targetStateIn`,
  `inRange`). No entity-type branching anywhere in engine code.
- **Capabilities**: a plain `Set<string>` component, not a skill/level
  system. Six starter capabilities on the Player (`move`, `inspect`,
  `take`, `chop`, `mine`, `open`).
- **Intent pipeline** (`src/intent/IntentSystem.js`): mouse/keyboard
  input produces Intent; it never calls gameplay code directly. The
  newest intent for an actor always replaces the previous one.
- **Actions** (`src/action/`): `ActionInstance` separates "what an
  interaction could do" from "what's happening right now"
  (`PENDING → MOVING → ACTIVE → COMPLETED`, or `CANCELLED`/`FAILED`).
  Progress is advanced by the fixed-step simulation loop.
- **Move-to-interact**: selecting an out-of-range interaction walks the
  actor into range and then starts automatically — implemented once,
  generically, for every interaction. Includes a stall/timeout guard
  (`ActionSystem.MAX_APPROACH_SECONDS`) so an unreachable target fails
  cleanly instead of leaving the action stuck in `MOVING` forever.
- **Interruption**: starting a new intent while mid-action (moving or
  active) cancels the old action immediately — this falls directly out
  of "the newest intent always wins," with no separate cancel path to
  maintain.
- **Effects** (`src/effects/EffectSystem.js`): `giveItem`, `removeItem`,
  `changeEntityState`, `changeCollision`, `spawnEntity`, `removeEntity`,
  `scheduleAfter`, `emitEvent` — the only boundary through which
  completed interactions touch world/actor state.
- **Events** (`src/events/EventBus.js`): a small pub/sub used for
  meaningful, decoupled observations (`action:started/completed/
  cancelled/failed`, `entity:stateChanged/spawned/removed`,
  `inventory:changed`, `interaction:inspected`, `intent:changed`).
- **Movement** (`src/movement/MovementSystem.js`): simple direct-line
  movement toward a point with minimal axis-sliding. Not pathfinding —
  see README "Known simplifications."
- **Camera** (`src/rendering/Camera.js`): follows the player with zero
  smoothing by default (instant, no added control latency); smoothing is
  supported but off by default.
- **Rendering boundary** (`src/rendering/Renderer.js`,
  `CanvasRenderer.js`): an abstract one-method renderer contract; Canvas
  2D is the only implementation, and the only file touching a 2D
  context. Gameplay code never draws directly.
- **Input** (`src/input/InputSystem.js`): mouse hover/click and
  WASD/arrow-key movement, all routed through Intent. Left click =
  move-or-default-interact; right click = context menu.
- **UI** (`src/ui/`): a context menu generated entirely from interaction
  discovery (no per-entity-type templates), a debug overlay (F3), a
  minimal inventory readout, and a transient toast (used for Inspect
  results and failure feedback).
- **Inventory** (`src/inventory/Inventory.js`): tiny `add/remove/count/
  has` item bag — no slots, no stacking rules, no full RPG UI.
- **Debug overlay / performance instrumentation**: FPS, frame time, sim
  time, render time, and four internal pipeline timestamps (input,
  intent, sim, frame) — explicitly documented as internal-pipeline
  instrumentation, not physical input-to-photon latency. Also shows live
  hovered-entity inspection and the actor's current intent/action/
  progress.
- **Test content** (`src/content/testWorld.js`): one small world — three
  Trees, two Rocks, one Door dividing two rooms, one Chest, one
  Ground Log, and the Player. Nothing more was added to make the demo
  look bigger.

### Added (same-milestone follow-up: presentation/feedback layer)

- **`FeedbackSystem`** (`src/presentation/FeedbackSystem.js`): transient
  visual feedback — hover rings, click/interact acknowledgement pulses,
  a sustained ring while an action is active, completion/failure
  flashes, and a pulse on `entity:stateChanged` — as its own state,
  explicitly separate from `World`. Instantiated in `main.js`, not
  `Engine`; ticks on the render clock (`performance.now()` passed in
  from `GameLoop`'s render callback), not the fixed simulation step.
- `CanvasRenderer` no longer decides what hover/active/completion
  feedback looks like — it asks `FeedbackSystem` what's active and
  draws whatever style comes back. All previously-hardcoded feedback
  colors (`'#ffffff'`, `'#ffd54f'`, `'#66bb6a'`/`'#90a4ae'` for the
  progress bar) moved into `FeedbackSystem`'s default style table.
- Entities can now optionally carry a `feedback` component overriding
  any named style; `src/content/entities.js` demonstrates this with a
  leaf-green completion flash on Tree and a pale-gold one on Rock,
  while every other entity relies on the engine defaults.
- New, genuinely measured debug-overlay field: **Intent→acknowledged**
  — real milliseconds from `IntentSystem.setIntent()` to the first
  rendered frame carrying that intent's acknowledgement feedback.
- Bug caught during verification (by sampling actual rendered pixels
  with `getImageData`, not just eyeballing screenshots): hovering an
  entity you were actively acting on drew two rings at an identical
  radius, so the later one silently overdrew the earlier one. Fixed by
  giving each ring style its own default `padding` so concurrent rings
  nest as visible concentric circles instead of hiding one another.

### Explicitly out of scope for this milestone

Multiplayer, networking, accounts, a server/database, quests, skill
progression, crafting, an economy, advanced combat, procedural world
generation, complex AI, animation, large maps, an asset pipeline, a map
editor, a scripting language, and any visual creation tools (Cyclops Map/
Entity/Art/Motion/World). See README "Known simplifications" for the
smaller, in-milestone simplifications (movement is not pathfinding, one
human actor, fixed canvas size, and so on).
