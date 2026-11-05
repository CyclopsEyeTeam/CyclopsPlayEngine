# Cyclops Play Engine — Architecture

This document describes what Cyclops actually IS, as built, after the
**Cyclops Integrity v0.1** consolidation pass. It is written against the
real source in `src/` and the real automated test results in the project's
own validation scripts — never against an idealized or planned design. Where
this document and the source ever disagree, the source and its tests win;
fix this document, not your understanding of the code (see
`CYCLOPS-HANDOFF.md`'s "what to trust" ordering).

## What Cyclops is

Cyclops Play Engine is a small 2D top-down engine built around one
discipline: **authoritative gameplay state is simple, and everything visible
or audible is a separate, non-authoritative EXPRESSION of that state.** The
World never contains a color, a particle, a sound, or a screen effect — it
contains positions, states (`'ON'`/`'OFF'`, `'CLOSED'`/`'OPEN'`,
`'AVAILABLE'`/`'DEPLETED'`, ...), tags, and small components. Everything a
player sees or hears is computed fresh, every frame or every event, from
that authoritative truth, by a set of independent EXPRESSION systems that
never talk to each other directly and never mutate World state.

Cyclops Map is the same engine's own content editor — it authors the exact
`World`/`Entity`/definition classes the runtime uses (never a converted or
approximated format), and its PLAY mode runs the exact same systems the
standalone runtime demo does.

## Rule Zero and the other protected principles

These are restated here, not re-derived — they are the invariants every
system in this document is built to honor, and `CYCLOPS-HANDOFF.md` repeats
them as "do not break" items:

- **Rule Zero** — responsiveness is a feature. Input handling and
  acknowledgment must never wait on any expression system. When a budget
  must be spent, decoration loses first, in this order: input > world/
  gameplay > core presentation > motion/depth > light > important audio
  events > particle quantity > reflection quality > ambient detail.
- **Rule One** — every visible property is live, recomputed from current
  state, never cached as "the way it used to look."
- **Rule Two** — every meaningful expression has structured meaning
  (Observation), not just pixels/sound with no semantic record.
- **Depth** — 2D truth, dimensional expression: World positions are 2D;
  Depth/elevation/shadow are a presentation-time illusion over that truth.
- **Creative** — author once, use directly: an authored Asset/Definition is
  consumed as-is at runtime, never converted into a second internal format.
- **Colour** — identity + influence + expression: a base colour identity is
  never overwritten, only influenced, and influence composes.
- **Light** — light changes perception, it does not change what exists.
- **Particle** — particles are transient expression, never authoritative
  entities with gameplay identity.
- **Surface** — a surface describes how visual material responds; it does
  not duplicate what it reflects.
- **Reflection** — reflection re-expresses presentation, it does not
  duplicate World truth (a reflected Player is the real Player's own
  resolved state, referenced, not rebuilt).
- **Audio** — sound expresses an occurrence, it does not create the
  occurrence (Audio never gates gameplay).
- **Scene** — Scene conducts, the systems perform. Scene binds a cause to
  systems' own existing trigger APIs; it never reimplements what a system
  already does.
- **Integrity** (this milestone) — authored meaning must survive the round
  trip: AUTHOR → SAVE → RELOAD → PLAY must reproduce what was authored,
  never a byte-identical requirement, but never a silently-dropped one
  either.

## Ownership map

**Authoritative Play** (World truth — the only things that are real):
- `src/world/World.js`, `src/world/Entity.js` — entities, tiles, tags,
  components, `sceneId`/`sceneDefinition` (Cyclops Scene/Integrity's own
  small map-level pointers — see below).
- `src/interaction/`, `src/intent/`, `src/action/`, `src/effects/` —
  what an entity can be interacted with for, what the player intends, what
  actually happens, and the resulting World mutation.
- `src/movement/`, `src/input/` — player movement and raw input →
  Intent. Movement also records, for bodies that opt in with
  `movement.announcesOutcome`, the terminal truth of an autonomous movement
  attempt (`ARRIVED`/`BLOCKED`); it decides no consequence.
- `src/world-moment/` — R3 World-Timed Resolution: authored world-moment
  definitions and the runtime `WorldMomentResolver`, the final phase of each
  simulation step. It reads current World truth about a moment's subject and
  applies authored existing effects; pending moments are runtime-only. See
  "World-Timed Resolution (R3) V1" below.

**Expression** (never authoritative, always recomputed):
- `src/presentation/PresentationSystem.js` — the central resolver: combines
  a content-authored response, Motion, Infinite Colour influence, and Depth
  into one `PresentationState` per entity per frame/read.
- `src/art/`, `src/color/` — Cyclops Art's Asset model and Infinite Colour's
  OKLCH-based composition library.
- `src/motion/` — MotionClip authoring/registry/playback.
- `src/eye/` — the optional Mechanical Eye semantic performer. It maps
  authored source bindings into transient performance presence, resolves the
  bounded LOOK/BLINK/PUPIL channels, and delegates expression to existing
  Motion/Presentation. It does not own source meaning, animation data,
  rendering, or authoritative Eye state.
- `src/presentation/DepthSystem.js` — draw order, elevation, shadow.
- `src/presentation/LightSystem.js` — world/screen light influence,
  lightning/flash transient events.
- `src/presentation/ParticleSystem.js` — pooled, transient particle
  emitters/bursts.
- `src/surface/`, `src/presentation/ReflectionSystem.js` — Surface
  definitions and the Reflection runtime that re-expresses existing
  presentation over a reflective Surface, including a bounded planar view
  derived from current Surface/Camera state. This is also the repository's
  current Surface/material runtime owner: it can apply one optional temporary
  per-entity reflectivity contribution without mutating authored/shared state.
- `src/audio/` — AudioAsset/AudioDefinition/AudioEffect content model,
  AudioRegistry, and AudioSystem (Web Audio voices/buses).

**Composition**:
- `src/scene/` — SceneDefinition (authored bindings), SceneRegistry, and
  SceneSystem (the runtime that binds one CAUSE to several systems'
  existing APIs).

**Environmental orchestration**:
- `src/manaic/` — optional authored event→Impulse translation plus spatial
  routing to explicit response capabilities. Delivery is either legacy
  instant or a bounded radial time-of-flight instance. Manaic owns arrival
  timing, not the source event or Particle/Light/Surface response. It retains
  bounded active/recent inspection state; runtime Impulses are never World or
  save data.

**Generic runtime value resolution**:
- `src/influence/ScalarInfluenceTarget.js` owns only identified scalar
  contribution storage and deterministic additive resolution over a caller-
  supplied current base. Domains retain property meaning, validation, clamps,
  timelines, authoring, and cleanup decisions. Influence data is runtime-only.

**Authoring**:
- `src/map/` — Cyclops Map's own composition root (`main.js`), undo/redo
  (`CommandHistory.js`/`commands.js`), input (`EditorInput.js`), PLAY/STOP
  (`PlayMode.js`), and UI (`ui/Palette.js`, `ui/Inspector.js`,
  `ui/ScenePanel.js`, `ui/Chrome.js`).
- `src/content/MapSerializer.js`, `src/map/MapStorage.js` — the
  World ⇄ MapData round trip and its localStorage/file persistence.
- `src/map/ui/ParticlePanel.js` — a deliberately small authored
  ParticleDefinition seam. It edits data and invokes a preview callback; all
  simulation and rendering remain owned by ParticleSystem/CanvasRenderer.
- `src/map/ui/ManaicPanel.js` — authors the small optional impact rule and
  delivery mode/speed, and invokes a labelled preview Impulse. It contains no
  attenuation, wavefront, response, Light, Surface, Particle, or rendering
  mathematics. Its live trace reads Manaic inspection only.
- `src/map/ui/EyePerformancePanel.js` — authors optional semantic bindings,
  performance lifetime, channel, priority, and registered Motion references.
  Preview injects at the semantic boundary and its trace reads
  EyePerformanceSystem inspection; the panel contains no animation or
  conflict-resolution mathematics.
- `src/content/ContentRegistry.js` and every `src/content/*Seed.js` file —
  registered, placeable content definitions.

**Meaning**:
- `src/events/EventBus.js` carries decoupled internal semantic occurrences,
  including a real Action-produced `world:impact` and Movement-produced
  `movement:committed`; they remain valid with no expression/Manaic
  subscriber. Movement alone decides whether a requested semantic move
  actually committed.
- `src/observation/ObservationSystem.js` is the observer-facing structured
  record of meaningful expression. Per-frame response details never become
  duplicate semantic occurrences.

**Output**:
- `src/rendering/CanvasRenderer.js`, `src/rendering/Camera.js` — the one
  place PresentationState/Depth/Light/Particles/Reflection actually become
  pixels.
- `src/audio/AudioSystem.js` (also listed under Expression) — the one place
  a Voice actually reaches the AudioContext destination.

## Primary data flow

```
Input --> InputSystem --> Intent --> ActionSystem --> Effects --> World mutation
                                                             |
                                                             v
World state -----> PresentationSystem.getState(entity) -----> PresentationState
   |                    ^        ^        ^        ^
   |                 Motion   Colour   Depth   content-authored response
   |
   +--> DepthSystem (draw order/shadow) --> CanvasRenderer
   +--> LightSystem (influence) ----------> CanvasRenderer / PresentationState
   +--> ParticleSystem (transient fx) ----> CanvasRenderer
   +--> ReflectionSystem (re-expresses the above over a Surface) --> CanvasRenderer
   +--> AudioSystem (Voices on Web Audio buses) --> speakers

One World mutation / one Scene event
        |
        v
ObservationSystem.emit(one structured record) --> any subscriber (debug UI today; a future Bind observer could be one more)

Scene: content-authored {event, cooldownMs, responses[]} ---triggerEvent(event)---> SceneSystem
        dispatches each response through the TARGET system's own real, pre-existing API:
        Light.fireLightning / Particles.triggerBurst / Presentation.fireResponse|playMotion /
        Reflection.triggerDisturbance / Audio.trigger|startLoop

Action completes Mine --> EventBus `world:impact` (valid with no listener)
                              |
                              v optional authored binding
          ManaicSystem derives one spatial Impulse and owns arrival time
                         /                         \
                        v                           v
          ParticleSystem temporary burst    Light/Surface response APIs
                        \                           /
                         +--> current World presentation --> Reflection normally sees it

Direct semantic move --> MovementSystem changes authoritative position
                              |
                              v only after real successful arrival
                EventBus `movement:committed` (valid with no listener)
                              |
                              v optional authored binding
                the same Manaic/response flow above

Authoritative effect (Interaction, or an earlier moment's outcome)
        |  armWorldMoment {momentId, subjectId, after | on: ARRIVED|BLOCKED}
        v
WorldMomentResolver records one PENDING moment bound to the subject instance
        |                                   |
        v WHEN: World timer (sim dt)        v WHEN: opted-in body's Movement outcome
        +-----------------+-----------------+
                          v final phase of Engine.update
        one read of current World about the subject (inRange / targetStateIn)
                          |
                          v met | unmet
        authored existing effects --> EffectSystem --> World mutation
                          |
                          v after the consequences
        ObservationSystem.emit(one world.moment.resolved)

Semantic event/state --> optional EyePerformanceSystem binding
                              |
                              v
                  present Eye performance instance
                              |
                              v per-channel deterministic resolution
                     LOOK / BLINK / PUPIL winners
                              |
                              v
            existing MotionClip + PresentationSystem --> CanvasRenderer
```

## The clocks that actually exist

Cyclops does not have one universal clock — it has a small number of real,
independent ones, and every system above is explicit about which one drives
it:

1. **Simulation / fixed-step** (`src/engine/GameLoop.js`'s sim tick,
   `Engine.update`) — World mutation: movement, interaction, effects. This
   is the only clock authoritative state moves on. One step runs Action →
   Movement → World timers → R3 world-moment resolution, in that order, so a
   world moment reads exactly what the step's Action, Movement and timers left.
2. **Presentation / render** (`requestAnimationFrame`, driving
   `PresentationSystem.update`, `DepthSystem`, `LightSystem`,
   `ParticleSystem.update`, `ReflectionSystem.update`, `SceneSystem.update`,
   `EyePerformanceSystem.update`, `AudioSystem.update`, and
   `CanvasRenderer.renderFrame`) — every
   EXPRESSION system reads World state fresh on this clock; none of them
   own a second copy of it.
3. **AudioContext's own clock** (`context.currentTime`) — AudioSystem
   schedules voice start/stop/fade times against this clock directly
   (`_playDefinitionVoice`, `_stopVoice`), not against `performance.now()`,
   because Web Audio scheduling must be sample-accurate; `AudioSystem.update`
   on the render clock only re-pans/re-attenuates already-playing world
   voices.
4. **Scene's own event/schedule clock** — `SceneSystem.triggerEvent` is
   event-driven (called by input, a debug key, or another system), not
   polled; `update(nowMs)` only resets the per-frame event budget. A
   binding's `cooldownMs` is measured against `performance.now()` at
   trigger time, not the render clock's frame count, so cooldown behavior
   doesn't depend on framerate.
5. **Observation is event-driven, not clocked at all** — `emit()` is called
   exactly when something meaningful happens; there is no periodic
   "publish current state" tick, which is what keeps it cheap regardless of
   subscriber count (a `Set` of callbacks, a bounded ring buffer, nothing
   more).

Cyclops Map's Edit mode deliberately runs NONE of the gameplay/simulation
clock (spec: "the editor does not need the entire gameplay simulation
running continuously while in Edit mode") — only its own small render loop
for pointer feedback, camera, and the Palette/Inspector/Scene panel's
editor-only reactive presentation.

## Definition / Instance / (Transient) Expression

Every content system in Cyclops follows the same three-tier pattern:

- **Definition** — authored once, registered by id, shared, and never
  mutated by anything at runtime (`SurfaceDefinition`, `EmitterDefinition`,
  `MotionClip`, `AudioDefinition`/`AudioEffect`, `SceneDefinition`,
  entity `ContentRegistry` definitions).
- **Instance** — one placed/created use of a Definition, with its own
  identity, position, and small instance-level overrides
  (a placed Light's `intensity`/`range`, a placed Surface's
  `reflectivity`, a Scene binding's authored responses).
- **(Transient) Expression / Voice** — purely internal runtime bookkeeping
  that exists only while something is actively happening, and is NEVER
  exported as authored data: a particle's live position/velocity, an Audio
  Voice's Web Audio nodes, a Reflection frame's resolved sources, a Scene
  instance's cooldown timestamps and event trace.

Concretely: `entities.js`'s `light` ContentRegistry definition (Definition)
+ a placed Light entity's `components.light` (Instance, with its own
`intensity`/`range`/`colorInfluence` — see the round-trip fix below) +
`LightSystem`'s per-frame resolved light influence for a given receiver
(Expression, recomputed every frame, never stored). Or: `AudioDefinition`
`'campfire-crackle'` (Definition) + `AudioSystem`'s currently-playing loop
Voice for it (Expression — a `GainNode`/`AudioBufferSourceNode` pair that
exists only while the loop plays, tracked in `AudioSystem._voices`, never
serialized).

## Spaces: tile and geometry

`world.space` answers where an entity may stand and, for spaces that own it, how
it moves. Two implementations share one contract (the header of
`src/space/TileSpace.js` is its source of truth):

- **TileSpace** (`kind: 'tiles'`, `ownsMovement: false`): `isWalkable` is exactly
  `world.isWalkable`, `heightOf` is always 0. Tile movement is untouched:
  `MovementSystem` keeps its own tile path.
- **GeometrySpace** (`kind: 'geometry'`, `ownsMovement: true`,
  `src/space/GeometrySpace.js`): one internal Ethereal World + Engine built from an
  Ethereal V2 room. One body per Play Engine entity that has `components.movement`,
  under the same id, each walking under a headless click-freely mover. When
  `ownsMovement` is true `MovementSystem.space` is set and every MovementSystem
  call delegates to the space.

The contract: `kind`, `ownsMovement`, `isWalkable(x, y, ignoreEntityId)`,
`heightOf(entity)`; and for owning spaces `attach`, `detach`, `moveTo(entity,
{x, y}, {arrivalRadius})`, `stop`, `isMoving`, `update(dt)`, `takeOutcomes()`
(ARRIVED / BLOCKED for bodies with `movement.announcesOutcome`), plus optional
`reset()` and `reached(entity)`. A space owns position for entities it attached:
Play Engine code does not write it, and a write between steps is a placement
request the space resolves by its own legal-placement rule. **Semantic commits
stay MovementSystem's**: it remembers the commit per entity and emits it through
the tile path's own code once the space reports the entity stopped and `reached`.

**Units.** `src/space/spaceScale.js` is the only px-to-metre conversion:
`PX_PER_METRE = 32`. Entity `position.x/y` is ground px; `position.z` is feet
height in px. The arrival radius is `max(0.1 m, pxToM(arrivalRadius))`, applied to
the final destination only.

**In MapData.** A geometry map is ordinary MapData with `space: { kind:
'geometry', room }`, where `room` is an Ethereal V2 room consumed as-is (never
converted), authored in the positive quadrant. The World's tile grid is the ceiling
of the room footprint's maximum. `MapSerializer` has a geometry branch; the
validator codes are `unknown-space-kind` and `space-outside-tiles`. Content kind
`unit3d` places units. Seeds: `src/content/seed/proof-room-3d.map.json`,
`units-room-3d.map.json`.

**Where the ported code lives.** `src/space/geometry/` (Ethereal engine, content,
rooms, units page, vendor/cyclopsmotion; read-only copy, see `PROVENANCE.md`
there; EtheralEngine is frozen as the archive). Its gate is
`validation/geometry/run.mjs` (882 checks); the space tests are
`validation/space/*.test.mjs`. Pages: `world3d.html?map=proof-room-3d|units-room-3d`
(Play Engine `Engine` + GeometrySpace; `window.game.agent`) and `units3d.html` (the
ported Ethereal units page).

## The AUTHOR → SAVE → RELOAD → PLAY → STOP round-trip contract

`src/content/MapSerializer.js` is the ONE place a live `World` and a plain
JSON `MapData` meet. The contract, unchanged in shape since Cyclops Map v0.1
but repaired in substance this milestone:

- `serializeWorld(world)` saves tile kinds, the optional Map-authored
  `particleDefinitions` asset list, and per entity: its
  `definition` id, `id`, `position`, `initialState`, and
  `definition.extractParams?.(entity)` — an OPTIONAL, per-definition hook
  that captures whatever INSTANCE-level state that definition's `create()`
  can't invent on its own. `MapSerializer` itself never special-cases any
  one content type here — the hook is what stays generic.
- The same MapData document optionally carries `manaicDefinition` and
  `eyePerformanceDefinition`. These are authored rule documents only. Active
  Impulses, Eye performance instances, channel winners, source traces, and
  Motion playheads never serialize.
- It may also carry `worldMomentDefinitions` (R3), saved only when non-empty
  so legacy maps keep their exact byte shape, and normalized on load (an
  invalid definition is dropped whole, with a warning). Pending world moments,
  their timers, recurrence position and diagnostics never serialize, and an
  autonomous body's runtime destination is not entity save data.
- `buildWorldFromMapData(mapData)` rebuilds a fresh `World`+`Player` by
  installing those normalized authored ParticleDefinitions and calling
  `definition.create(position, id, params)` for every saved entry. Runtime
  particle pools, expression ids, spawn timers, and random-stream state never
  enter MapData. Legacy maps without the optional list load unchanged.
- **The historical debt this milestone actually repaired**: Cyclops
  Light's own `entities.js` registration used to (a) never pass `params`
  through to `create()` at all, and (b) have no `extractParams` — so a
  placed Light's custom `colorInfluence`/`intensity`/`range`/`depthReach`/
  `flicker` silently reverted to definition defaults on every SAVE →
  RELOAD, while position/state happened to survive (they're handled
  generically, outside `params`). Fixed by threading `params` through
  `create` and adding a real `extractParams` (see `src/content/entities.js`'s
  `light` registration) — verified with a real Playwright round-trip test
  exercising the actual Inspector UI, a real JSON `stringify`/`parse` pass,
  and a repeated-round-trip drift check (`test_integrity_roundtrip.js`).
- **The `Infinity` ⇄ `null` edge case**: `JSON.stringify(Infinity)` produces
  `null`. `LightSystem`'s own `light.depthReach ?? DEFAULT_DEPTH_REACH`
  pattern (`DEFAULT_DEPTH_REACH = Infinity`) already handles a round-tripped
  `null` correctly via `??` (which only falls through on `null`/`undefined`,
  never on `0` or other falsy-but-meaningful values) — verified, not
  re-fixed, since it was already correct.
- **What this milestone deliberately did NOT build**: a universal/
  reflection-based serialization framework, a schema compiler, or an ORM.
  Every other content system audited this pass (Particles' placed Emitter
  presets, Surface instances, Scene bindings — see below) was found to
  already have adequate, deliberately small `extractParams` coverage for
  the instance-level state Cyclops Map actually lets an author change.
  Post-freeze creation work closed Audio's placed-instance gap with a small
  `audioSource` Entity component, registry-backed Inspector fields, and the
  same `extractParams` round-trip pattern. Audio Definitions/Effects remain
  code-authored; Map authors their placed use, not waveform internals.
- **Cyclops Scene bindings now ALSO round-trip** (new this milestone — see
  the Scene binding authoring section below): `World.sceneDefinition`, an
  optional plain object, is saved/reloaded by `MapSerializer` exactly like
  every other authored field, and re-registered into `SceneRegistry` on
  load so PLAY resolves to the freshly-loaded, author-edited bindings
  rather than a stale in-memory registry entry.

STOP's own contract is unchanged and re-verified: `PlayMode.stop()` disposes
every Play-session-only system instance (`world`/`engine`/`presentation`/
`depth`/`light`/`particles`/`reflection`/`scene`/`audio` all nulled) and
never writes back into the authored editor World — PLAY always starts from
a fresh `buildWorldFromMapData(serializeWorld(editorWorld))`, so a Play
session's own gameplay/runtime mutations (a chopped Tree, a fired Voice, a
Scene's activated environment) can never contaminate authored data. This is
proven, not assumed: the current browser validation gates exercise
byte-identical editor World/MapData before and after Play across Audio,
campfire, Reflection, compound assets, every later foundation phase, and the
Eye semantic performer.

## ONE CAUSE → MANY EXPRESSIONS (bind the cause, let systems propagate)

A Scene binding fires ONE named `event` into however many DIRECT
`responses` are authored for it (`{system, ...opaque per-system fields}`).
`SceneSystem._dispatchResponse` is the only place a response's `system`
field is interpreted, and it always calls into that system's own
already-existing public trigger API — `lightSystem.fireLightning`,
`particleSystem.triggerBurst`, `presentationSystem.fireResponse`/
`playMotion`, `reflectionSystem.triggerDisturbance`,
`audioSystem.trigger`/`startLoop`, or `manaicSystem.triggerImpulse`. For the
last route Scene supplies only an authored semantic cause, source position and
requested profile; Manaic still owns Impulse construction, magnitude/radius
interpretation, propagation, receiver delivery, lifetime and provenance. This
file never calculates light, never animates, never plays a sound directly, and
never performs environmental response mathematics.

**Why downstream natural composition beats redundant Scene bindings**: when
`environment.lightning` fires an authored Light flash, Water's own
`reflectionTint` response to that flash happens automatically through
`ReflectionSystem`'s existing `lightSystem.sampleAt` seam — a real,
already-working consequence of the SAME cause, with ZERO additional Scene
binding. Living Scene 01's own binding (`src/content/sceneSeed.js`)
deliberately binds only Light + Motion + Audio directly, and documents in
its own header why Surface/Reflection is NOT a fourth direct binding. The
rule of thumb for anyone authoring a new binding: if a system would already
react on its own once its real inputs (Light, a nearby Particle, a moved
Entity) change, don't ALSO bind it directly — that's duplicated authority
over the same consequence, and it's the first thing that goes stale when
the direct binding's assumptions and the downstream system's actual
behavior drift apart.

## The semantic / Observation flow

`ObservationSystem.emit(record)` is the ONLY thing that gets to say "this
meaningful thing happened." A few hard rules, all verified by automated
tests:

- **One cause, one Observation** — regardless of how many systems a Scene
  binding fans out to, `SceneSystem.triggerEvent` emits exactly ONE
  `scene.event` record per fired cause (never one per dispatched response,
  never one per rendered frame). This milestone added the mandated
  automated COUNT proof (not just a single-fire example): the original
  integrity milestone exercised repeated real `SceneSystem` triggers. The
  current provenance and compound browser gates retain the one-cause route;
  the historical standalone stress script is not present in this checkout.
- **Observation stays cheap regardless of subscriber count** —
  `ObservationSystem` is a `Set` of callbacks plus a small bounded ring
  buffer (`RECENT_BUFFER_SIZE = 24`); `emit()` does not degrade with zero,
  one, or several subscribers. The buffer cap remains structural source truth;
  its historical standalone stress script is not present in this checkout.
- **Debug info stays out of Observation** — voice counts, particle counts,
  reflection source counts, dispatch timing, and Scene's own bounded
  "recent events" trace (`SceneSystem.getRecentEvents`, distinct from
  `ObservationSystem`) all live in debug-only accessors
  (`getDebugState()`/`getBudget()` on each system, surfaced by the F3
  overlay) — never inside an emitted Observation record. This separation
  was already correctly established by the Scene/Audio milestones; this
  pass re-verified it (grep-audited every `observationSystem.emit(...)`
  call site) rather than finding anything to repair.
- **Event storms stay bounded** — `SceneSystem`'s own
  `EVENT_BUDGET_PER_FRAME` (16) and re-entrancy guard mean a burst of
  triggers within one frame deterministically fires up to the budget and
  blocks the rest (recorded in the debug trace, never silently dropped,
  never a freeze). The historical standalone storm script is not present in
  this checkout; current provenance gates cover the visible bounded route.

## Presentation provenance and receptor-ready seams

**"Sightability follows provenance"**: where Cyclops already knows the
mathematical relationship used to construct an expression, that
relationship is preserved as a real reference, not flattened into a
pixel/sample before it is used. The Integrity milestone first documented
the seams that already existed. Creation-first use after Foundation Freeze
then exposed one small ownership gap: Reflection could be inspected through
real references, while Particle and Audio provenance remained trapped
inside private runtime records. The engine now exposes narrow, opt-in,
read-only provenance views for those two tracks. **No Cyclops Bind, no Zilo,
no observer system, no second camera or renderer, and no machine-perception
frame stream were built**; a future receptor remains a consumer of the
existing reality, never a justification for touching Rule Zero.

Four concrete, source-verified examples:

1. **An ordinary Entity (a Tree)**: `PresentationSystem.getState(entity, nowMs)`
   resolves directly from the live `entity` object — its Art asset,
   Motion, Colour influence, and Depth are all read from real, referenced
   Definitions, never copied into a second "renderable" shadow object.
   `CanvasRenderer` consumes that SAME resolved `PresentationState`.
2. **A reflected Entity (the Player in Water)**: `ReflectionSystem._collectSources`
   (see `src/presentation/ReflectionSystem.js`) returns `{entity, state, dist}`
   for each reflected source, where `entity` is a **direct reference to the
   real `world.getEntity(...)` object** (not a copy, not a second identity)
   and `state` is the exact same `PresentationSystem.getState()` result
   ordinary rendering uses. A reflected Player traces back to the real
   Player with zero pixel analysis and zero second World.
3. **A ParticleEffect**: every emitter runtime carries `definitionId`,
   `sourceEntityId`, and `cause`. `ParticleSystem.getEmitterProvenance()`
   exposes those relationships plus direct references to the normalized
   emitter Definition and, when present, the real source Entity. The
   renderer-ready particle record retains the same three provenance keys,
   so one expression can be traced after simulation without pixel analysis.
   This deliberately does **not** give individual particles gameplay/global
   identity (spec: "particles stay cheap").
4. **An Audio source (the Campfire)**: every `AudioSystem` Voice carries
   `definitionId` (and, for a layered occurrence, `effectId`/
   `effectInstanceId`) plus `positionEntityId` when spatial.
   `AudioSystem.getVoiceProvenance()` exposes those authored identifiers,
   the normalized Definition, cause, resolved position, and a direct
   reference to the real position Entity. It deliberately excludes Web
   Audio nodes and mutable gain/panner implementation state.

**Cost check** (spec: "any provenance-preservation code changes must be
proven cheap"): the new records are constructed only when a caller invokes
the provenance methods; ordinary update/render/audio paths allocate no
observer frames. The particle renderer records add three already-owned
scalar references, not identities or duplicate state. Validation reads
provenance before and after runtime counts and proves that inspection changes
neither particle ownership nor Audio voice ownership. The structured
Observation check also proves that an existing semantic record is forwarded
by reference rather than translated into a second reality. See
`validation/provenance-readiness.html`.

## How to add a new clean-track system (checklist)

1. Give it a `Definition` (authored, registered, immutable) if it has
   reusable authored content; give placed uses their own `Instance`
   component on the Entity.
2. Never let it mutate World truth. Read World/other systems' PUBLIC state;
   never reach into another system's internals.
3. Decide its clock explicitly (render? simulation? its own, like
   AudioContext?) — don't assume "whatever frame it's convenient to update
   on."
4. Give it a real public trigger API (`fireX`/`triggerX`) so Scene (or
   anything else) can bind a cause to it without Scene reimplementing your
   math.
5. Add `extractParams`/`create(position, id, params)` to its
   ContentRegistry definition the moment it gains ANY instance-level
   authorable state — this is the #1 way round-trip bugs are introduced
   (see the Light bug this milestone fixed).
6. Emit Observation records for MEANING only, one per real occurrence —
   never per frame, never for internal bookkeeping.
7. Own your own runtime cleanup: if Scene or anything else starts your
   transient state, accept an `owner` tag and provide a
   `stopAllForOwner`/equivalent so the starter can cancel you — never
   assume another system will clean up after you (see Ownership Matrix).
8. Add a debug accessor (`getDebugState()`/`getBudget()`) rather than
   folding cost/count info into your Observation records.
9. If Cyclops Map should let an author edit it, add the SMALLEST Inspector
   section that makes sense (see `Inspector.js`'s `LIGHT_FIELDS`/
   `SURFACE_FIELDS` pattern) and route every edit through the EXISTING
   `CommandHistory` — never a parallel undo mechanism (see
   `commands.js`'s `SetComponentPropertyCommand`, generalized this
   milestone specifically so the next system doesn't need its own
   near-duplicate Command class).
10. Write a round-trip test with a NON-DEFAULT authored value, not just
    defaults — a defaults-only test cannot detect a lossy `extractParams`.

## Anti-patterns (do not do these)

- Do not make Scene render, animate, or calculate anything itself — it
  only calls other systems' existing APIs.
- Do not make Reflection duplicate World entities — it references the real
  ones.
- Do not make Particles full Entities with gameplay identity or
  interaction capability.
- Do not make Audio authoritative — a missing/failed Audio effect must
  never block or change gameplay.
- Do not emit a semantic Observation per frame, per dispatched response, or
  per internal implementation step — one per real occurrence.
- Do not serialize runtime/transient expression state (a Voice, a live
  particle, a resolved reflection frame, Scene's cooldown timestamps) —
  only authored intent.
- Do not block input for decoration — see Rule Zero's priority order.
- Do not build a second undo/redo mechanism for a new Cyclops Map authoring
  surface — extend `commands.js`/reuse `CommandHistory`.
- Do not populate an authoring dropdown from a hand-typed list when a real
  registry (`list*()`) already exists — see `ScenePanel.js`'s system/effect
  dropdowns, all sourced from `RESPONSE_SYSTEMS`/`listEmitterDefinitions`/
  `listMotionClips`/`listAudioTargets`.
- Do not silently swap a stale/missing authored reference to some other
  real value in an authoring UI — show it as missing (see `ScenePanel.js`'s
  "⚠ not found" option handling).

## Cyclops Scene binding authoring (this milestone's one authoring addition)

`src/map/ui/ScenePanel.js` is Cyclops Map's new Scene panel — a small,
structured form, deliberately NOT a node graph/Blueprint/scripting IDE. It
edits the exact same `{event, cooldownMs, responses[]}` shape
`SceneDefinition.js` already normalizes and `SceneSystem.js` already
dispatches; it never invents a second binding format.

- **Where the data lives**: `World.sceneDefinition` — an optional, plain,
  JSON-safe object, this specific Map's own authored override of a
  registered Scene's bindings. `MapSerializer` saves/reloads it exactly
  like every other authored field; on load, it is re-registered into
  `SceneRegistry` so PLAY (and the panel itself) resolve to the freshest
  authored version.
- **One undo-worthy command, reused for every edit**: `commands.js`'s
  `SetSceneDefinitionCommand` snapshots the WHOLE `SceneDefinition` per
  finished edit (a field commit, an add, a remove) — the same "one
  committed command per finished user action" discipline every other
  Cyclops Map command already follows, just applied to a structure too
  nested to cleanly decompose into per-field commands. It runs through
  Cyclops Map's OWN existing `CommandHistory` — there is no
  `SceneBindingUndo`.
- **Registry-driven, never hardcoded**: the "system" dropdown comes from
  `SceneSystem.RESPONSE_SYSTEMS` (exported from the SAME file whose
  dispatch `switch` defines real capability, so it cannot silently drift);
  the "effect/definition" dropdown per system comes from
  `listEmitterDefinitions()`/`listMotionClips()`/`listAudioTargets()`.
  Light's own effect list is a genuine one-entry list (`'lightning-flash'`)
  because that really is the only effect `_dispatchLight` recognizes in
  v0.1 — not a stand-in hardcode.
- **Missing references are shown, never silently swapped**: if an authored
  response's effect/definition id doesn't match anything currently
  registered, the dropdown shows it as a distinct "⚠ ... (not found)"
  option, selected — never silently defaulting to some other real entry.
- **Live preview**: editing happens in Edit mode (the panel is disabled
  during PLAY, same discipline as the Inspector); because `PlayMode.start()`
  always rebuilds its World fresh from the CURRENT editor state
  (`serializeWorld` → `buildWorldFromMapData`), an edited binding is
  already live the next time PLAY is pressed. The panel's own "Trigger"
  button fires the event against the REAL running `SceneSystem`
  (`playMode.scene`) for instant feedback without leaving Play mode.
- **A found-and-fixed bug along the way**: the Inspector's (and now
  ScenePanel's) "commit on native `change`, undo via `CommandHistory`"
  discipline had a real, reproducible bug — undoing two back-to-back field
  edits on the same entity only reverted one of them. Root cause: a
  focused number input still has the BROWSER'S OWN pending native `change`
  tracking even after a synthetic `dispatchEvent('change')` already
  committed that value; rebuilding the Inspector DOM on undo (to refresh
  displayed values) implicitly blurs that field, which fires the browser's
  delayed native `change` AFTER the model was already reverted, silently
  re-committing the just-undone value. Fixed by flushing (blurring) any
  focused field BEFORE performing the mutation, not after — see
  `Inspector.js`/`ScenePanel.js`'s `flushPendingEdits()` and `main.js`'s
  `doUndo`/`doRedo`. Covered by `test_integrity_roundtrip.js`.

## ZiloPlayer as the final evolving product

`zilo.html` is directly descended from the original working DrawPlayer
document, not a newly designed shell. Its class/ID structure and the base of
`zilo-style.css` come from that source, so the three-column composition,
recessed display, matte/acid language, responsive behavior, and interaction
placement remain implementation truth. Only explicit Zilo changes sit on top:
product naming, RANDOM, honest VIBE, presentation, and fullscreen.

Product behavior was migrated behind those original selectors into
`ZiloLibrary`, `ZiloShuffle`, `ZiloVibeContinuityMemory`,
`ZiloProductMemory`, and `main.js`. These own local playback, transport,
traversal, likes/history, continuity evidence, preferences, and fullscreen.

Zilo Session Flow v1 remains inside that product boundary. `main.js` owns one
bounded runtime record of genuine PLAYING/PAUSED/COMPLETED/SKIPPED outcomes and
the frozen DIRECT/PREVIOUS/NEXT/FAIR/RANDOM/VIBE cause for each play. The
Recent / Now / Possible Next UI is only a projection of that record. FAIR and
VIBE expose read-only previews; RANDOM correctly exposes no future choice.
Preview cannot commit traversal, increment play counts, or mutate continuity
evidence. Mode changes therefore affect future selection only.

The user-confirmed richer DrawPlayer centre display is now source-preserved in
`src/zilo/drawplayer-source/`. Its former product-control head is excluded, but
its logical room, geometry, light, reflective surfaces, movement, colour,
pointer response, display phrases, and audio-reactive rendering are the one
visible canvas implementation. A tiny adapter gives it the existing audio
element, track identity, and on/off lifecycle. This is an incremental
source-preservation boundary: it does not pretend that the large historical
display runtime has already been rewritten into current Cyclops systems.

`src/zilo/ZiloCyclopsDisplay.js` remains the current semantic owner on a
detached canvas, but its selected authored mechanism is now a real input to the
visible composition. `CanvasRenderer` can optionally produce a transparent,
tile-free frame; the Zilo instance withholds its duplicate room picture through
existing Presentation presence and the recovered DrawPlayer renderer composites
the finished mechanism pixels inside its `WORLD_CONTENT` layer. The same World,
three registered CompoundDefinitions, Scene/Motion/Eye semantics, promoted
presentation owners, MapData interchange, and clean Stop/restart path remain.

The boundary is deliberately narrow:

```
Zilo library / browser playback / traversal intent
        ├── session VIBE continuity memory (observed evidence only)
        │       └── bounded decision provenance → track transition
        ├── session flow (genuine media outcomes + frozen selection cause)
        │       └── Recent / Now / truthful uncommitted Possible Next
        ├── library arrival record (session-local product truth)
        │       └── available → selected → loaded → playing → outcome
        ├── VIBE attention mapping (genuine product state only)
        │       └── existing Eye LOOK / BLINK / PUPIL → Motion
        ├── one audio element + track/display lifecycle
        │       ↓
        │   source-backed DrawPlayer renderer → visible 987 × 610 logical display
        │       └── measured overall/low/mid/high snapshot (one existing graph)
        │                       ↓
        │               Zilo audio-expression bridge
        │
        └── genuine media/mode/audio-expression event
                ↓
            ZiloCyclopsDisplay
                ↓
            CompoundInstance + authored room + promoted system output
                ↓ transparent CanvasRenderer receptor
            source display `WORLD_CONTENT` composition
```

Zilo product code never draws the room or inspects compound child counts. The
source-backed renderer owns its recovered display calculations and receives an
already-rendered transparent Cyclops frame containing the authored room plus
only the selected mechanism. Living Display v2 uses the same receptor first
proved by the mechanism-only slice; it changes placement blending from additive
screen to source-over so dark resolved Surfaces can form a physical recess. The
receptor still interprets no entity, material, Light, Reflection, Motion,
Particle, or colour meaning. A mode change selects a named compound and enters
its existing SceneDefinition. The generic sustained `withheld` presentation
response remains the mechanism-presence allocation seam; systems consume
resolved visibility without mutating or serializing World truth. Transparent,
tile-free CanvasRenderer output is still the only creation-earned renderer
option and adds no product-specific drawing or subsystem interpretation.

DrawPlayer display → Cyclops Migration Proof v1 promotes exactly one visual
responsibility through that receptor: the embedded ceiling point field. Four
ordinary `ceiling-point` entities now provide authored placement/depth,
structured Infinite Colour, and tiny Point Lights; selected points receive
measured high detail through the existing EventBus → Manaic → Influence/Light
route. The shipping source renderer no longer draws its procedural star field.
The explicit `drawplayerReference=ceiling-stars` comparison route restores the
historical owner while withholding the four Cyclops points, so either path has
one owner and comparison state never enters World, MapData, or product memory.
Every other recovered display responsibility remains source-owned.

DrawPlayer Display Migration Pass 2 applies the same boundary to one isolated
overlap: the floor/ceiling horizon bridge. The shipping source render plan no
longer calls `drawHorizonBridge`; one existing authored `horizon-bridge` entity
is the production owner. Its renderable/Surface state preserves the 987 × 610
span, depth, opacity, and structured Infinite Colour identity. One restrained
Point Light and existing Manaic bindings let measured structure and track
HANDOFF/ARRIVE meaning reach it without moving light, colour, transition, or
rendering interpretation into Zilo or the recovered source renderer.

`drawplayerReference=horizon-bridge` is a mutually exclusive A/B path: it
restores the historical draw call and withholds the Cyclops entity (therefore
also its light contribution). Shipping does the inverse. Comparison state is
runtime-only, so MapData and product memory retain no migration switch. No new
system, renderer path, event family, or generalized migration framework was
created; all remaining ledger responsibilities retain their previous owner.

DrawPlayer Display Migration Pass 3 promotes the next isolated overlap: the
historical ambient-floor colour field. Shipping no longer calls
`drawAmbientFloorHue`. Existing authored floor/threshold entities receive one
named sustained presentation response, while two invisible ordinary Point
Lights at the lower room flanks supply restrained spatial colour. Existing
measured presence and track HANDOFF/ARRIVE events reach those lights through
Manaic; LightSystem retains falloff and colour ownership, and CanvasRenderer
only consumes the resolved result.

`drawplayerReference=ambient-floor` restores only the preserved historical
field and withholds both the Cyclops response and sources. Shipping reverses
that choice, comparison state never persists, save/reload reconstructs the
authored response through entity definitions, and Stop/restart restores the
single owner with byte-identical World truth. No floor renderer, transition
path, colour calculation, or new foundation seam was added.

DrawPlayer Display Migration Pass 4 promotes the isolated historical
edge-vibrance layer. Shipping no longer calls `drawEdgeVibrance`. Four existing
room fixtures—the ceiling rail, both uprights, and the threshold line—carry one
named sustained Presentation response, structured Infinite Colour, and a very
small ordinary Point Light each. Only the existing broad measured-presence
Impulse kind is authored on them; LightSystem owns spatial response and
CanvasRenderer consumes the resolved result.

`drawplayerReference=edge-vibrance` restores only the preserved historical
layer while applying `withheld` to those four Cyclops owners. Shipping reverses
that selection. This keeps A/B mutually exclusive, leaves the recovered
projection and every other historical render-plan entry untouched, and does
not serialize comparison or response runtime. Quiet and AMBIENT-fullscreen
inspection preserve the enclosure role without a new edge renderer, per-band
analysis, transition timeline, or foundation seam.

DrawPlayer Display Migration Pass 5 promotes the newly isolated ambient
side-colour field. Shipping no longer calls `drawAmbientSideHue`. The two
existing side Surfaces carry one named structured-colour Presentation response,
while two invisible authored upper-flank fixtures contribute restrained Point
Lights. Genuine measured presence may lift those sources through Manaic;
LightSystem owns falloff and colour reception, Surface owns material meaning,
and CanvasRenderer consumes the resolved result.

`drawplayerReference=side-ambience` restores only the preserved historical
field, disables the two Surface responses, and withholds the two dedicated
Light sources. Shipping reverses the selection. Quiet/windowed and
AMBIENT-fullscreen comparison preserves the broad left/right enclosure role
with slightly calmer output. The route is transient; save/reload reconstructs
authored state and Stop/restart restores one owner without changing MapData.

DrawPlayer Display Migration Pass 6 promotes exactly the passive atmospheric
enclosure. Shipping no longer calls `drawPassiveMusicAtmosphere`; the existing
ambient Light and bounded room-mote Emitter are the single owner through
Presentation, Manaic, LightSystem, ParticleSystem, structured Infinite Colour,
and CanvasRenderer. No historical gradient or band calculation moved into
Cyclops.

`drawplayerReference=passive-atmosphere` restores only the preserved source
layer and withholds exactly those two Cyclops entities. Shipping reverses that
selection. The resulting atmosphere is slightly calmer but retains passive
enclosure, depth, quiet settling, and sparse motion. Comparison state and
particle runtime never serialize. The adjacent opaque backdrop remains
DrawPlayer-owned: the current flattened Cyclops canvas is composited after
historical foreground work, so an opaque replacement would overpaint it. That
is an observed coupling pressure, not a new compositor architecture.

DrawPlayer Display Migration Pass 7 reaches the present migration frontier.
The one attempted responsibility, `logicalRenderPlan.particles` →
`drawParticleField`, remains DrawPlayer-owned. Its render entry is isolatable,
but its role is a coupled visual contract: historical FIELD-lane participation,
formation spread, perspective approach, projected tails, and measured
per-particle colour/scale. ParticleSystem already owns ordinary bounded
particle simulation and CanvasRenderer owns its rendering; neither owns the
source composition or a projected-trail primitive. Existing ambient motes and
detail glints therefore cannot provide source-backed parity, and adding the
missing semantics solely to continue migration would violate creation-first.
No alternate owner or dormant A/B path was added. This is classified as
AUTHORING/CAPABILITY plus composition COUPLING pressure, not a promoted
architecture item.

Zilo Presence Choreography v1 authors three subtle compound homes within this
same room: FAIR at `(304,176)`, RANDOM at `(336,176)`, and VIBE at `(320,170)`.
All three CompoundInstances remain Available as ordinary World entities. The
selected one becomes Present; playback may make it focal; unselected mechanisms
are withheld through the existing Presentation response. A mode request changes
product and Scene authority immediately, then uses only two replaceable timers:
the incoming mechanism is revealed after 90 ms and the settling mechanism is
withheld after 260 ms. A generation token makes rapid replacement latest-wins
and explicitly returns a superseded, never-revealed arrival to `withheld`.

The status names `arriving`, `resting`, `focal`, `settling`, and `withheld` are
inspection/composition language, not a new state owner. Scene/Motion performs
the mechanism vocabulary; Presentation resolves visibility; Light and
Reflection consume that resolved result. The Eye may use its existing
focus-left/focus-right LOOK clips to acknowledge FAIR/RANDOM homes. Track
Transition Performance remains semantically separate and never initiates a
mode handoff. The 24-entry trace and both timers are runtime-only and are
cleared on Stop; authored World/MapData does not contain presence state.

Library Presence & Track Arrival v1 remains product integration, not another
Cyclops system. ZiloPlayer owns a bounded arrival record with the actual local
track key, frozen selection reason, selected/loaded/playing timestamps, session
history link, listening outcome, measured-path snapshot after genuine playback,
and the existing VIBE evidence summary. AVAILABLE is library membership;
SELECTED changes the product's current identity; LOADED follows assignment to
the media element; PLAYING exists only after the browser's real `playing`
event. PAUSED, COMPLETED, and SKIPPED update that same arrival. Rapid selection
before a genuine play is REPLACED, never misreported as a skip.

The source-backed display receives distinct selection/load/play signals and the
existing shell relates the current Library row to Now Playing with restrained
state accents. Only genuine playing emits an authored
`zilo:track-arrival.playing` impulse: existing Manaic routes it to the ambient
Light and floor Surface, and Reflection reads the resolved surface response.
No arrival renderer, particles, loading scene, fabricated audio values, or
metadata drawing exists. Search and intake change only Library availability;
they do not reset current presentation. Prior listening is exposed as factual
inspection (`known-through-listening` or `insufficient-evidence`) but creates no
theme, ranking, colour, or inferred musical identity. The 24-record/16-phase
trace is runtime-only and never enters authored World/MapData.

Zilo Direct Presence v1 is another product composition over existing owners,
not a new input domain. The recovered DrawPlayer display already listens for
pointer entry/movement/leave and owns the authoritative contain-fit projection.
It publishes one read-only sample containing display-local pixels and the
resulting 987 × 610 logical point. `ZiloCyclopsDisplay` passes that logical point
through its existing `Camera.screenToWorld`, then may request one semantic Eye
LOOK state only while VIBE is Present.

The request is deliberately sparse: 240 ms entry delay, 92 logical-pixel
movement threshold, 720 ms reacquisition cadence, and 760 ms self-settle. Its
LOOK priority 46 is higher than calm VIBE listening (40) but lower than
CONSIDERING/FOUND/UNCERTAIN (72+). Track transition phases clear the request
and create a bounded 560 ms semantic hold; audio continues independently in its
own channels. FAIR/RANDOM, Manaic, Light, Surface, Reflection, and Particles
receive no pointer mapping. The 24-entry provenance trace and timers are
transient, Stop-cleared, and never enter authored MapData.

Zilo Durable Memory & Resume v1 sits entirely on the product side of this
boundary. `ZiloProductMemory` owns one local JSON record with schema
`ZILO_DURABLE_PRODUCT_MEMORY_V1`, explicit version 1, and bounded tracks/history.
It may retain explicit preferences, path/name + size + modified-time identity,
likes, genuine playback outcomes, FAIR counts by identity, and factual VIBE
evidence. It owns no media: `File` objects, object URLs, file permissions,
playback position, and media-element state remain current-access/runtime truth.
On restart the Library is empty and the display dormant; an exact re-import
creates fresh access and reconnects evidence without autoplay. Similar titles
do not reconnect. The prior preference key is a one-off compatibility input;
malformed or unsupported state falls back to defaults.

The durable record cannot carry active audio values, transition/arrival state,
VIBE decisions, Eye winners, pointer presence, Manaic/Particle/Light response,
or runtime presentation. An unfinished play is normalized only to a factual
`INTERRUPTED` history outcome. The recovered display's independent
`drawplayer.zilo.v1` visual cache is unchanged. Neither product store is an
authored World/MapData serializer.

Zilo Track Identity v1 remains on the same product side. `ZiloTrackIdentity`
uses the exact collision-safe local key as a deterministic seed for one of two
authored spatial arrangements. An unheard/currently under-sampled track keeps
the neutral room. At eight genuine samples, the existing factual
overall/low/mid/high summary may select balanced, low, mid, or high authored
response data without assigning musical semantics. The product selects only a
response name; PresentationSystem resolves brightness and structured Infinite
Colour, while LightSystem and Surface/Reflection remain the existing consumers.
Transition SETTLE clears the outgoing response and ARRIVE commits the prepared
incoming one. Presentation winners are transient; only the pre-existing factual
signature may survive in durable Zilo memory. Stop/reset clears all active
identity response state and exact reconnection deterministically recomputes it.

Zilo Environmental Memory v1 is a creation-local composition over that same
boundary, not another memory or rendering system. At transition SETTLE, a
genuinely played outgoing track with at least eight measured samples may fire
one of eight faint, authored timed responses. Only the room ambient/left/right
Lights and floor/threshold Surfaces receive it. PresentationSystem owns the
1.8-second decay; Infinite Colour, Light, Surface, Reflection, and
CanvasRenderer consume the ordinary resolved state. Current Track Identity and
the incoming genuine measured signal remain separate and authoritative.

Rapid replacement earned one small general seam:
`PresentationSystem.clearResponse(entityId, name)` removes only that named
sustained/timed entry without touching unrelated presentation. Zilo clears the
previous trace before firing the latest, so active capacity is one; the
inspection trail is capped at 12. No Eye state, mechanism winner, audio value,
particle burst, or traversal decision is retained. Natural expiry, Stop,
restart, and Map reload return to authored neutral truth, and neither durable
product memory nor MapData carries the trace.

Zilo AMBIENT Surround Reception v1 closes the product's outer-presentation
ownership gap without making browser chrome a second renderer. After
Presentation, Infinite Colour, Light, Surface, Reflection, Motion, Scene, and
the current presence allocation have resolved the Cyclops frame,
`ZiloCyclopsDisplay` samples only the genuinely presented room ceiling, floor,
mechanism accent, and already-resolved Light output. It publishes three
pixel-ready hues, one clamped presence scalar, active/settled state, and concise
provenance. World, entities, compound children, raw colour recipes, receiver
arrays, raw audio, and render internals do not cross the boundary.

`ZiloAmbientSurroundReceptor` is product code. It knows the selected
CLEAN/DEPTH/AMBIENT preference and the existing four DrawPlayer edge variables;
it performs no colour or light interpretation. Only AMBIENT applies a valid
active descriptor. CLEAN and DEPTH remove every dynamic variable. Publication
is cadence- and material-change-bounded, producer/receptor histories are capped,
and Stop sends a zero settled descriptor before clearing runtime history. No
descriptor or receptor state can enter World, MapData, or durable Zilo memory.

Track Identity and Environmental Memory therefore need no product-specific
edge mappings: their ordinary resolved room contribution naturally appears in
the descriptor. Track-transition changes are received from the changing world,
not replayed through an independent CSS timeline. Fullscreen uses the same
descriptor only in otherwise-unused surrounding space; the authored 987 × 610
logical display and contain-fit projection remain authoritative.

The v2 room itself is content: ordinary registered backplane, side, circular
recess, floor, and threshold Surfaces; fixtures positioned into background,
midground, and foreground; one ambient, three bounded room Point Lights, four
tiny ceiling Point Lights, one restrained horizon Point Light, and one 20-slot
continuous emitter. ReflectionSystem
resolves rough low-opacity floor/
threshold response and ordinary material response for vertical sides, which do
not opt into the current horizontal image-flip path. Only the ambient Light is
eligible for measured broad presence. Save/reload reconstructs the same entries
through MapSerializer; Stop clears only system-owned expression.

Loading a track has no play meaning. The browser's `playing` signal records one
session traversal and history entry, then drives the selected mechanism through
existing Scene/Motion or Eye semantic performance. The recovered source display
already owns a real Web Audio graph. Its measured overall/low/mid/high values
leave that graph only as one cached, bounded, attack/release-smoothed snapshot.
A creation-local bridge emits cadence-bounded body/detail meaning; existing
Manaic, Influence/Light, Particle, Scene/Motion, and Eye owners decide the
visible expression and retain receiver/winner provenance. There is no second
analyser, fake tempo, mood, energy label, or second semantic system. Stopping discards presentation,
Scene, Eye, Particle, Light, and Reflection runtime state while the serialized
World remains byte-identical.

VIBE Continuity Memory v1 is deliberately outside Cyclops World. ZiloPlayer
records only genuine playback starts, completions, interrupted departures,
session likes, successful previous→next playback, recent path, and rolling
overall/low/mid/high averages from the same cached measured signal. Its compact
deterministic score can prefer prior successful continuity, good completion
outcomes, a modest like, and close measured profiles. Without discriminating
evidence it explicitly falls back to forward library order. Current/recent
tracks are withheld and ties follow forward order; FAIR and RANDOM are
unchanged. Decisions, candidates, histories, and per-track samples are bounded.
The selected evidence snapshot crosses only the existing track-transition and
Eye presentation seams. Factual per-track outcomes/transitions/four-band
summaries may be exported by ZiloPlayer's durable product memory; active play,
pending departure, and decisions remain session-only. Nothing enters MapData.

VIBE Attention Performance v1 stays in the same product adapter. ZiloPlayer
names the factual attention condition—IDLE, LISTENING, CONSIDERING, FOUND,
UNCERTAIN, or HANDOFF—and submits an authored semantic input. The existing
EyePerformanceSystem resolves its normal LOOK/BLINK/PUPIL channels; Scene and
Presentation/Motion perform the existing neutral/open/close/focus clips. A
playback signal is required for LISTENING, the VIBE candidate request causes
CONSIDERING, real decision confidence distinguishes FOUND from honest fallback,
and Track Transition Performance supplies HANDOFF/arrival. Pause, direct or
Previous replacement, mode change, and Stop use existing reset/retrigger rules
to prevent stale performance. No Eye state enters World, MapData, or continuity
selection, and Observation's existing 24-entry ring is the only history.

When complete authored MapData is loaded, the same boundary also carries the
optional Eye semantic definition. `ZiloCyclopsDisplay` constructs the same
EyePerformanceSystem used by Map PLAY over the same EventBus, ordinary Eye
children, Motion registry, and PresentationSystem. Zilo adds no alternate
channel resolver and no Eye-specific drawing path.

The CLEAN/DEPTH/AMBIENT levels remain shell presentation only. CSS may present
the canvas as a more physical object, but the canvas's authored resolution
remains 987 × 610 in windowed, resized, and fullscreen contexts. The one
AMBIENT receptor is strictly world-to-chrome and resolved/read-only; no chrome
state can influence Cyclops.

## World-Timed Resolution (R3) V1

Accepted 2026-10-01. Earned by three independent creation findings: Dodge
Dojo (scheduled), top-down Artillery (movement-reached) and Aquarium Keeper
(recurring closed-loop). Status, evidence, accepted boundaries and known risks
are in `CYCLOPS-HANDOFF.md`, "World-Timed Resolution (R3) v1".

**The relationship.** A world-owned process can reach a resolution moment
independently of player Intent. The moment is announced on the simulation
clock, evaluates authoritative current World state, and produces authoritative
consequences.

**Ownership.**

| Concern | Owner |
|---|---|
| WHEN | The moment source: an existing World timer (`World.scheduleAfter`, simulation `dt`), or an opted-in autonomous body's own Movement outcome |
| WHAT IS TRUE NOW | World Resolution: `WorldMomentResolver` makes one single-meaning read about the moment's own subject through the existing requirement handlers |
| WHAT CHANGES | The existing authoritative effects/state machinery: the authored `met`/`unmet` list through the unchanged `EffectSystem` |
| THAT IT HAPPENED | Observation: one `world.moment.resolved` record, after the consequences |

**Authored data** (`World.worldMomentDefinitions`, MapData
`worldMomentDefinitions`):

```
{ id, check, met: [effect…], unmet: [effect…] }
check:  null | { kind: 'withinDistance', other, distance } | { kind: 'stateIn', states }
effect: changeEntityState | removeEntity | armWorldMoment { momentId, subjectId, after }
```

The check is always about the moment's own subject: `withinDistance` uses the
existing `inRange` meaning (boundary inclusive), and `stateIn` uses
`targetStateIn`. `@subject` may appear only in an effect's
`targetId`/`subjectId`. `src/world-moment/WorldMomentDefinition.js` holds the
structural rules once, for both load-time normalization (an invalid definition
is dropped whole, with a warning) and `AuthoringReferenceValidator` (five R3
codes plus the existing `missing-entity`).

**Arming.** `armWorldMoment { momentId, subjectId, after | on, cause? }` is an
ordinary effect, so only existing authoritative paths can arm: a
code-registered interaction's effects, or a resolving moment's outcome
(`after` only). `on: 'ARRIVED' | 'BLOCKED'` requires a non-actor body with
`movement.announcesOutcome === true` and an active movement target. A subject
has at most one pending moment per trigger. The pending limit is 32. Every
rejection is visible: it is recorded in diagnostics and warned, and nothing is
dropped or replaced.

**Step order** (`Engine.update`):

```
ActionSystem → MovementSystem → World timers → worldMoments.resolveStep(dt, movement.takeOutcomes())
```

Inside `resolveStep`:

1. pending moments whose subject instance is gone end as `orphaned`;
2. timer-announced moments become due;
3. each opted-in movement outcome claims its matching moment; the sibling
   alternative ends as `superseded`, and a second report for the same instance
   in one step is only an `unclaimed-movement-outcome` diagnostic;
4. due moments resolve in arming (seq) order, each one: read → apply
   consequences → diagnostic → Observation.

A moment armed while resolving is never in the current step's due set. It can
resolve no earlier than the next step.

**Movement's seam.** For opted-in bodies only, Movement records `ARRIVED` on
its existing arrival branches, and `BLOCKED` on its existing give-up branches
or when a step makes zero positional progress. `takeOutcomes()` hands those
facts over once per step. Movement emits no event and changes no state for
them. Ordinary bodies, the player included, are unchanged; the frozen golden
reference `validation/r3-movement-reference.golden.json` pins that.

**Identity and lifetime.** A pending record binds to the subject's runtime
entity object. It is eligible only while `world.getEntity(subjectId)` is that
same object, so a reused id never inherits a moment. All resolver state is
owned by the Play session's Engine. `dispose()` (called by `PlayMode.stop()`)
ends every pending moment as `stopped`. `inspectPending()` and
`getDiagnostics()` (bounded to 24) are frozen read-only copies;
`dueSimTime` is approximate and non-authoritative.

**Not provided:** contested resolution (R1), retained motion (R2),
state-shaped resolution (R4), continuous numeric evolution (P1), AI or
behaviour selection, physics, a general scheduler, public cancellation, a
predicate or scripting language, autonomous destination selection, or general
spawning promotion. `src/world-moment/` imports only the untagged
`RequirementEvaluator.js` and its own definition module.

## Ownership matrix (who starts it / who owns its lifetime / who stops it)

| Transient state | Started by | Owned/tracked by | Stopped by |
|---|---|---|---|
| A pending semantic movement commit | Direct Move Intent asks Movement to move with commit metadata | `MovementSystem`, until successful arrival; recent completed commits are bounded to 16 for inspection | Successful publication consumes it; stop/blocked/cancelled movement removes it; session reset/discard clears the owner |
| An Eye semantic performance instance/channel winner | A real EventBus binding or explicitly labelled preview/state input | `EyePerformanceSystem`; PresentationSystem owns only the resulting bounded Motion slot | Event duration expiry, source-state removal, retrigger replacement, invalid safe-skip, `EyePerformanceSystem.reset()`/`dispose()`, or session discard |
| A Scene-triggered AudioEffect Voice | `SceneSystem._dispatchAudio` | `AudioSystem._voices`, tagged `owner: sceneInstance` | `SceneSystem.exit()`/`reset()` → `audioSystem.stopAllForOwner(instance)` |
| A Scene environment ambient loop | `SceneSystem._applyEnvironment` (on enter) | `AudioSystem._voices` + `_activeLoopsByKey`, tagged by owner | Same `stopAllForOwner` call on exit |
| A local (non-Scene) one-shot Voice (e.g. Tree impact) | `PresentationSystem`'s own `visual.audio` response dispatch | `AudioSystem._voices`, untagged/global owner | Plays to completion, or stolen under voice-budget pressure |
| A Scene-triggered particle burst | `SceneSystem._dispatchParticles` → `particleSystem.triggerBurst` | `ParticleSystem._burstRuntimes` | Self-expires (`burstFired && activeCount===0`); never Scene's job to track |
| A Scene-triggered Manaic Impulse | `SceneSystem._dispatchManaic` → `manaicSystem.triggerImpulse` with truthful cause/position/profile | `ManaicSystem` bounded recent/propagating records; existing Particle/Light/Surface owners receive independently | Normal propagation completion, `ManaicSystem.reset()`/`dispose()`, or Play-session discard; never persisted |
| A continuous placed Emitter | Its own placed Entity + `ParticleSystem` reading `entity.state` | `ParticleSystem._placedRuntimes`, keyed by `sourceEntityId` | Entity's own `state` toggled `'OFF'`, or the runtime World being discarded on STOP |
| A Manaic Impulse inspection record | One matching real EventBus occurrence, or an explicitly labelled editor preview | `ManaicSystem` bounded recent trace | `ManaicSystem.reset()`/`dispose()` or Play-session discard; never persisted |
| A propagating Manaic Impulse | An authored propagating profile translates one source occurrence | `ManaicSystem` bounded active list plus snapshotted static arrival geometry/delivery flags | Completes at max radius, deterministic drop-new at cap, or `reset()`/`dispose()` on Stop; never persisted |
| A Manaic Particle response | `ManaicSystem` calls `ParticleSystem.respondToManaicImpulse` | `ParticleSystem` temporary burst runtime; authored definition is unchanged | Normal particle expiry or `ParticleSystem.reset()` |
| A Manaic Light response | `ManaicSystem` calls an opted-in Light's response API | Light owns pulse time/meaning and feeds its current scalar into a per-Light `ScalarInfluenceTarget` | Light-owned decay removes the identified contribution; `LightSystem.reset()` or session discard clears the target |
| A Manaic Surface response | `ManaicSystem` calls an opted-in Surface's response API | Surface/Reflection owns pulse time/meaning and feeds its current scalar into a per-Surface `ScalarInfluenceTarget` | Surface-owned decay removes the identified contribution; `ReflectionSystem.reset()` or session discard clears the target |
| A Reflection frame's resolved sources | `ReflectionSystem.update()` (every render frame) | `ReflectionSystem._lastFrame` (recomputed, replaced wholesale each frame) | Nothing to "stop" — it's recomputed, never accumulated |
| A Scene binding's cooldown timestamp | First successful `triggerEvent` for that binding | `SceneSystem.instance.cooldowns` (a `Map`, keyed by the binding object) | Discarded wholesale on `exit()`/`reset()` — never persisted |
| A temporary translation-follow relationship | Explicit Scene spatial response | `SpatialCommitSystem._translationFollows`; Presentation stores only its resolved named offset | Explicit release/transfer, or `SpatialCommitSystem.reset()` on Stop |
| A pending R3 world moment | An authoritative `armWorldMoment` effect (interaction effects or a resolving moment's outcome) | `WorldMomentResolver` pending set, bound to the subject's runtime entity instance; at most 32 | Resolution (`met`/`unmet`), `orphaned` (subject instance gone), `superseded` (sibling movement alternative), or `stopped` via `dispose()` on `PlayMode.stop()`; never persisted |
| An opted-in movement outcome fact (`ARRIVED`/`BLOCKED`) | `MovementSystem` ending an opted-in body's attempt | `MovementSystem` outcome list for the current step only | Handed over once by `takeOutcomes()`; cleared by `reset()` |
| A Play session's whole system stack | `PlayMode.start()` | `PlayMode`'s own fields (`this.world`/`this.audio`/etc.) | `PlayMode.stop()` — every field explicitly disposed/nulled |
| A Zilo VIBE listening observation/decision | Genuine browser playback, completion/departure, like, measured sample, or VIBE request | `ZiloVibeContinuityMemory`; bounded factual track evidence plus session-only active/decision provenance | Zilo product memory may restore factual evidence by exact track identity; active/pending/decisions restart clean; never persisted to MapData |
| A Zilo current-track identity presentation | Current track preparation plus sufficient genuine four-band evidence; committed only at arrival | `ZiloTrackIdentity` owns the transient authored-choice record; Presentation/Infinite Colour/Light/Surface/Reflection own the selected visible response | Transition settle, display Stop/reset, or replacement clears it; exact re-import may recompute it from durable factual evidence; never persisted to World/MapData |
| A Zilo recent environmental trace | Transition SETTLE after genuine playback of a sufficiently measured outgoing track | One named, timed Presentation response across three ordinary Lights and two Surfaces; `ZiloCyclopsDisplay` retains at most 12 causal inspection records | 1.8-second decay, latest-wins named-response replacement, display Stop/restart, or Map reload; never durable product memory or World/MapData |
| A Zilo listening/history record | Genuine browser `playing`, `pause`, `ended`, or a real replacement after playback began | Zilo product state in `main.js`; at most 30 entries with immutable selection reason | Clear History removes it; product restart restores only finalized outcomes, normalizing an unfinished play to `INTERRUPTED`; never World/MapData |
| Zilo durable product memory | Explicit preference change or genuine track import/like/playback evidence | `ZiloProductMemory`; one bounded versioned local JSON record | Missing/corrupt/unsupported data defaults safely; no media access or runtime presentation is restored; never Cyclops World/MapData |

The compound proof and Perceptable-facing showcase are content through this
matrix, not new rows. Their checked-in MapData composes existing owners. Play
Stop explicitly calls the existing Manaic, Particle, Light, Reflection, and
Presentation cleanup seams before discarding the runtime clone; no showcase
or compound object owns transient response state.

The worked example the spec itself calls out — Scene triggers an
AudioEffect, Audio owns the resulting Voices' runtime lifetime, Scene exit
provides owner-based cancellation, Audio performs the actual node
stop/disconnect — is the `SceneSystem`/`AudioSystem` row above, verified
by the original integrity milestone: exiting a Scene mid-flight of a layered
Thunder effect's still-scheduled body/tail layers cancels them before they can
start. That standalone historical script is not present in this checkout;
current Play/Stop gates cover owner cleanup across the live product path.

One measurement note from that same stress pass, worth keeping in mind
when writing a similar test: a stopped Voice fades out over
`STEAL_FADE_MS` (25ms) and only actually leaves `AudioSystem._voices` when
its `AudioBufferSourceNode`'s `onended` fires — a zero-real-delay stress
loop (calling `reset()` ten times back-to-back with no `await` between
them) will show `activeVoices` climbing, because none of those fades have
had real wall-clock time to complete. That is a measurement artifact of an
unrealistically tight loop, not a leak — confirmed clean (bounded,
non-growing) once the same loop is given ~80ms of real spacing between
iterations.

## Final round-trip matrix

Populated from the real automated test suites this project's development
process runs (Playwright scripts driving the real pages — see
`CYCLOPS-HANDOFF.md` for how to run them yourself). No aspirational
checkmarks: a ✅ here means an automated test currently asserts it.

Post-freeze Surface dogfooding did not earn a new material subsystem: the
existing registered SurfaceDefinition, placed SurfaceInstance overrides,
ReflectionSystem interpretation, LightSystem sampling, and CanvasRenderer
drawing already provide the required clean ownership chain. The added
`hearth-stone` preset is content through that chain. Its structured Infinite
Colour base survives Map serialization, while a nearby Point Light affects
its runtime presentation without the editor calculating or duplicating the
response. `validation/campfire-map-composition.html` is the packaged
production-composition proof.

The following Reflection-authoring pass likewise did not earn a new system.
Map owns only edits to the placed Surface component, routed through the
existing command history. ReflectionSystem alone resolves the definition and
instance overrides, selects and caps real source references, samples Light,
composes Infinite Colour, and emits a render descriptor. CanvasRenderer owns
the Canvas clip/transform/paint operations and does not select sources or
interpret authored reflection meaning. Hearth Stone remains image-reflection
off by default; opting in permits at most two nearby World sources at low
effective opacity. Structured base colour stays authored on the Entity and is
resolved by ReflectionSystem only into the transient pixel-ready descriptor.
See `validation/reflection-map-authoring.html` for the packaged 18-check proof.

The first production-asset pass exercises that ownership chain rather than
adding another one. `mechanicalEyeSeed.js` registers eight ordinary primitive
parts, a lens SurfaceDefinition, six MotionClips, and a SceneDefinition. The
checked-in `mechanical-eye-v1.map.json` composes those parts with an ordinary
Point Light. Scene conducts named performances; Presentation/Motion resolve
live state; Light and Reflection interpret their own authored components;
CanvasRenderer only paints the resulting descriptors. Stable
`mechanicalEye.assetId/assemblyId/role` metadata identifies the composition;
rendering and Motion do not branch on it. The later optional semantic
performer targets the existing authored role tags, resolves only present
performance/channel ownership, and delegates back to Motion. It does not
replace the asset's proven Scene path. The saved Map remains the reusable v1
asset format.

Creation first revealed two general seams: compound placement, and explicit
authored layer ordering at an identical ground anchor. The Eye, FAIR, and
RANDOM then reproduced only the first strongly enough to earn implementation.
Same-anchor ordering remains content-authored through tiny Y offsets; no new
renderer or Depth ownership was introduced.

FAIR Infinity and RANDOM Spiral then reproduced the composition pressure with
24 and 28 independently authored segment Entities, plus a Surface core and
Point Light in each saved Map. Their shared `cyclopsSymbol` metadata
(`family/assetId/assemblyId/role/index/phase`) is identity only; no runtime
system reads it. Four phase tags let Scene conduct travelling brightness/scale
through ordinary Motion clips. The result preserves clean ownership while
making the placement cost concrete: the Maps contain 26 and 30 entries.

`CompoundRegistry` is the deliberately small answer. A
`CompoundDefinition` owns only a name, ordinary entity-definition references,
and local offsets. A placed instance adds plain authored metadata to
`World.compounds`: `{id, definitionId, anchor, childIds}`. The children still
live in `World.entities`, serialize through their own ContentDefinitions, and
are interpreted directly by Scene, Motion, LightSystem, ReflectionSystem,
Surface/Infinite Colour, and CanvasRenderer. Map's place/move/delete commands
operate on the instance and its child references as one undoable authoring
action; PLAY clones the same metadata alongside the same ordinary entities.
There is no compound renderer, update loop, transform hierarchy, nesting,
inheritance, override propagation, rotation, or scale in v1. Scene selection
also remains independent Map composition rather than hidden compound behavior.

The canonical compound proof and product-facing showcase deliberately add no
new architecture. `reactive-world-compound-v0.map.json` combines one real
Movement commit with the existing Manaic propagation and independent response
owners. `perceptable-reactive-world-showcase-v0.map.json` changes only authored
room tiles, material instances, Light influences/strengths, Particle content,
and spatial timing. F3 reads the same bounded Movement/Manaic/domain provenance
that produced the visible result; the clean canvas has no debug dependency.
Both MapData documents run unchanged through Play Engine and ZiloPlayer.

DrawPlayer Mark I is the next creation proof, not a new character domain. Its
saved MapData owns one 18-child CompoundDefinition/instance, 22 ordinary Motion
clips, eight Scene bindings and one authored Manaic profile. Each body part is
still a normal Entity; Compound owns only whole-placement arrangement, Scene
conducts semantic movement names, Presentation/Motion owns the bounded
per-entity performance slots, and Surface/Light/Particles/Manaic retain their
existing responsibilities. The Map keeps the selected event chooser live in
PLAY because that choice is transient preview state; all controls that mutate
authored Scene truth remain disabled. Six useful poses/moves and two chained
performances were achieved without a transform hierarchy, skeleton, IK, blend
tree or character controller. Move Network v1 was later earned by the second
locomotion workload, not assumed by the first.

DrawPlayer Mark II keeps that ownership and evolves the same saved body. Its
MapData adds ordinary looping/bounded Motion clips and six Scene bindings; it
does not add an update loop, controller, state machine, transform hierarchy or
renderer. A sustained gait is simply a looping clip in each targeted entity's
existing bounded `transient` slot. STOP, turns and actions replace that slot
through the same latest-request rule. Scene still only conducts event → target
tag → Motion clip; it does not know a character pose, gait phase or facing.

That simplicity became evidence as well as architecture. Move Network v1 now
adds the narrowly earned meaning between authored choice and execution:

```text
Map Move/Link truth
  → MoveNetworkSystem availability (qualitative + observed Motion phase)
  → accepted existing Scene event
  → existing Scene responses
  → existing Presentation/Motion slots
```

A Move contains identity, its existing Scene event, bounded/looping kind,
semantic entry/exit descriptions and one read-only Motion phase source. A Link
contains CLEAN/WORKABLE/ROUGH/INVALID meaning and optional phase overrides.
Motion remains the sole clock/playhead/performance owner; Scene remains the
semantic conductor. Move Network neither advances Motion nor supplies
keyframes, rendering, transforms, movement, poses, blending, scheduling or
automatic routing. Its current Move, observed phase, manual-route cursor and
bounded provenance are session state only.

Phase-continuous replacement, parent-relative transforms, repeated multi-part
authoring and retained world orientation remain separate pressure and are not
smuggled into that decision.

The Mark II Maintenance / Interaction Vignette v1 proves the boundary against
a real task rather than another isolated move. Two contextual Moves—approach
console and return home—join the same network, and a saved ten-step Move-ID
route exposes the intended order while requiring an explicit author request for
every advance. The operation itself is not a Move or automatic condition:
`drawplayer.operate` is one explicit Scene cause routed as one Manaic Impulse
to ordinary Light and Surface receivers on an ordinary console composition.

```text
manual Move/route request
  → Move Network availability + observed Motion phase
  → accepted Scene event
  → Presentation/Motion performance

explicit drawplayer.operate
  → Scene
  → Manaic Impulse
  → ordinary console Light + Surface receivers
```

The visual approach/return uses Presentation's two established base conflict
slots, not a new animation layer model: a held `ambient` translation coexists
with replaceable `transient` gait/turn/reach. Scene now forwards the existing
`hold` option, and its authoring form exposes only `ambient`/`transient` plus
final-sample hold. Presentation owns sampling and held state. World owns the
unchanged authored position. This deliberately does not define persistent
locomotion or facing, which remain creation pressure.

The two-station creation resolves only the location half of that pressure.
When Scene explicitly requests `commit-motion-translation`,
`SpatialCommitSystem` samples the current relative translation from one
Presentation slot, rebases/optionally pauses that same Motion entry, and adds
the delta to the ordinary entities in the disposable runtime World. Thus the
pixels immediately before and after commit are identical, while subsequent
movement begins from the new current World position.

```text
Motion (one authored clip + one playhead)
  → Presentation (current relative sample)
  → explicit Scene response
  → SpatialCommitSystem (one rebase + delta commit)
  → World (current runtime entity position)
```

Authored MapData remains the starting truth; Play/Zilo build a runtime clone,
and STOP discards the clone. Its commit path has no independent clock,
destination, velocity, route, facing, controller, collision, physics or
navigation meaning. Move Network ignores a paused carrier for current-Move
observation and otherwise remains unchanged. Opposite turn/reach performances
make facing visually meaningful at both stations without claiming persistent
orientation truth.

Workshop Hoist Handoff v1 earns one adjacent relationship without changing
that ownership. `SpatialCommitSystem` can explicitly establish a transient
translation follow from ordinary follower entities to one ordinary carrier
entity and one existing Motion slot. Establishment records the carrier's
current sample as a baseline, so pickup does not teleport. Its render-clock
`update(nowMs)` samples that already-owned Motion and hands Presentation only a
resolved named translation contribution; it owns no new clock or animation.

When the carrier is spatially committed, each follower advances by exactly its
currently inherited delta and the relationship rebases to zero. Explicit
release performs the same final follower commit before deleting the old
carrier relationship. A follower cannot silently replace one active carrier
with another. Matching Compound anchors move only when all ordinary children
receive the same delta. Thus transfer is:

```text
Hoist A Motion → Presentation sample
  → SpatialCommitSystem temporary translation follow
  → cargo Presentation offset
  → explicit commit/release → cargo runtime World position
  → explicit establish on Hoist B
```

Motion and rendering ownership never transfer. Compound remains arrangement,
not a transform hierarchy. Scene conducts only explicit establish/release/
commit calls. Runtime relation ids, baselines, offsets and bounded provenance
are absent from MapData and cleared at Stop. Rotation inheritance, scale
inheritance, persistent parenting, skeletons, sockets/grips, inventory,
physics joints and constraint solving are not part of the seam.

Ordinary Workshop Process v1 uses that architecture unchanged after the cargo
has been released. An ordinary scanner Compound moves under Motion; explicit
Scene events commit only the scanner's presented translation, route process
causes through Manaic, and play one held cargo response. Light,
Surface/Reflection, Particles, Infinite Colour and Presentation interpret only
their own authored state. The same cargo entities remain stationary in current
World truth while the scanner traverses them. Completion is a disposable held
Presentation result, not a new World/process property; STOP discards it with
the runtime clone.

```text
Scene process event
  → scanner Motion / explicit scanner Spatial Commit
  → Manaic impulse → existing local receivers
  → completion → held Motion sample on the same cargo entities
  → STOP → authored MapData unchanged
```

No relationship is active during the process, so temporary moves-with remains
narrow. There is no ProcessSystem, crafting model, state machine, constraint,
rotation/scale inheritance, or object-capability owner.

Downstream Delivery v1 then proves that the held process result can survive a
second journey without promotion. The calibrated response remains in the
existing `ambient` Motion slot while a translation-only travel clip occupies
`transient`. Spatial Commit names and rebases only the transient slot, so
World position advances independently while the ambient structured-colour,
brightness and scale result remains coherent.

```text
cargo ambient slot: held calibration result
cargo transient slot: downstream translation
  → explicit transient-slot Spatial Commit / resume
  → arrival updates current World position only
  → explicit recipient.accept
  → recipient Motion + Manaic → local Light/Surface
```

Arrival and acceptance remain different Scene causes. The recipient does not
infer proximity, contain or consume cargo, and no generic capability or
recipient state is created. Both slots, current positions, acceptance response
and histories are disposable with the Play World.

Recipient Release / Outflow v1 extends the same truth without inventing an
ownership transition. Release is one explicit Scene event whose only receiver
is a bounded recipient Motion. It establishes no relation and changes no cargo
truth. The cargo's next outflow leg uses its existing `transient` slot and
named-slot Spatial Commit while the held calibration result remains in
`ambient`.

```text
recipient.accept (semantic history only)
  → recipient.release → recipient transient settle
  → cargo.outflow → cargo transient translation
  → interrupt/arrive → transient-slot Spatial Commit
  → same cargo World identity at new position
```

The release performance proves recipient independence because recipient
presentation changes while cargo remains stationary. Outflow proves the same
cargo can move again without any holder, parent, inventory or accepted-by
state. Release/result/playheads/current positions remain disposable PLAY
truth; MapData stores only the authored causes, clips and ordinary destination.

Outflow Pickup / Third-Mechanism Transfer v1 proves relationship re-entry is
already a composition, not a new semantic owner. An unrelated sled first moves
and commits beside current cargo World truth. Explicit pickup then establishes
the existing translation-follow with the carrier's current sample as baseline;
zero inherited delta means pickup cannot teleport the follower or erase its
local offset.

```text
independent sled Motion → explicit approach commit
  → explicit pickup → Spatial translation-follow
  → sled carry Motion → carrier + cargo Spatial Commit
  → same-playhead resume → final commit
  → explicit release → empty sled Motion + independent cargo
```

Carrier Motion is never copied to cargo. Spatial Commit advances both World
positions when the carrier is committed and rebases the relationship once, so
no duplicate offset accumulates. Release commits any remaining inherited delta
before removing the relation. Previous hoists, recipient and event history are
irrelevant; only current World entities and the explicit cause participate.

Processed Cargo Installation / Machine Activation v1 composes the same current
World truth with the existing Move Network availability seam. Positioning is a
real Move; install is unavailable from idle and while positioning is
incomplete. The explicit Scene cause then conducts ordinary systems:

```text
same cargo World identity → explicit positioning Move → Spatial Commit
  → explicit machine.install → machine/gate Motion + Manaic Impulse
  → Light / Surface / Particle receivers + useful access-gate opening
  → interrupt/commit/resume
  → explicit removal → gate close + cargo return → reinstall
```

The machine Compound owns arrangement only. It does not interpret cargo,
power, installation or activation. The cargo never enters containment,
ownership, a socket or a moves-with relationship; its existing ambient
calibration remains a normal Presentation contribution. Move Network owns only
truthful request availability and rejection, Scene owns named causes, Motion
owns actuator/gate performance, Spatial Commit owns current World translation,
Manaic owns impulse delivery and each receiver domain owns its response. All
runtime state is discarded with the Play World.

Open Gate Traversal v1 uses that useful gate result without adding another
world interpreter. One ordinary inspection-trolley Compound remains a set of
normal entities. The existing Move Network represents the finite authored
situation directly: no link to crossing exists while the gate is closed;
completing the real cargo installation makes crossing the next valid Move.

```text
closed gate → rejected traversal / no Motion
  → same cargo position + install → existing gate-open Motion
  → crossing Move becomes available
  → traveller Motion → interrupt → Spatial Commit → same-playhead resume
  → far-side World position → cargo removal / closed gate / traversal blocked
  → same cargo reposition + reinstall → reopened gate → return Move
```

This is authored availability, not a generic world predicate. Move Network
owns request/link truth; Scene owns named causes; Motion owns the performance;
Spatial Commit owns current World translation; World owns the resulting
position. Gate presentation and every current move, playhead, position and
trace remain disposable PLAY truth. No collision, navigation, pathfinding,
capability, persistent gate-state or condition-expression owner exists.

### DrawPlayer Mark III systemic-world parity

Mark III adds no character runtime. It reuses the exact 18-part Mark II
Compound as an ordinary participant in the existing workshop. Character intent
is authored as additional Move/Scene names; every effect on the world follows
the same ownership path used by the non-character trolley and mechanisms:

```text
Move Network request / finite link availability
  → Scene semantic cause
  → Motion-authored body-part performance
  → named-slot sample
  → Spatial Commit
  → disposable current World position

explicit sample pickup
  → SpatialCommitSystem translation-follow
  → real right-hand current Presentation translation
  → same ordinary sample identity
  → carrier + follower commit / rebase
  → explicit release

explicit relay use / handoff
  → Scene
  → Manaic Impulse
  → independent Light / Surface / Reflection / Particle receivers
```

The important body-part carrier result requires no hierarchy or socket. The
authored travel clips express coherent root translation on all body groups, so
the genuine hand entity remains a valid general relationship source even while
its ordinary gait/reach rotations continue. Translation follow remains
translation-only; rotation and local grip pose are not silently inferred.

Mark III preserves the authored/runtime split. MapData owns body/world
definitions, Motion clips, Scene bindings and Move links. The Play World owns
current positions, relationships, visibility, playheads, current Move/route and
bounded provenance. STOP destroys the latter and restores authored bytes.
There is no character-specific World mutation, gate rule, commit function,
pickup/held state, inventory, equipment, capability, navigation, IK or blend
owner.

### Two-hand alignment without a two-hand owner

The first Mark III follow-up composes one ordinary calibration beam and one
ordinary receiving fixture around the unchanged body. The relationship model
remains intentionally singular: beam children temporarily follow the genuine
right-hand entity's `transient` translation. The left hand participates through
ordinary authored Motion; it never becomes a second transform owner.

```text
right-hand Motion sample ─┐
                          ├─ SpatialCommitSystem translation-follow
beam ordinary entities ───┘        → one current World position

left-hand authored Motion ─────────→ visible brace / first release

explicit seat Scene event
  → Manaic Impulse
  → independent fixture Light / Surface / Reflection / Particle receivers
```

`SpatialCommitSystem` already refuses a second live relationship for the same
follower entity. The creation exercises that rule directly and proves it is a
useful deterministic boundary: right-hand ownership remains intact, the beam
is not double-translated, and no conflict is hidden by offsets. Coherent
two-participant performance therefore does not imply mathematical dual
ownership or a character-level “two hands” concept.

Position and intent are also separate. Grouped Motion plus Spatial Commit owns
coarse/final placement; finite Move links own availability; a named Scene event
owns explicit seating. No alignment calculation, snap, local-offset relation,
rotation inheritance, grip/socket, IK, constraint, contextual predicate or
blend system was added. Runtime relationship, positions, move phase and
receiver expression remain disposable PLAY truth; authored MapData restores
byte-identically on STOP.

### Installed beam consequence without installed-component truth

The next creation preserves the exact calibration beam and fixture, and adds
an ordinary calibration press plus an ordinary access barrier. The finite
authored sequence is sufficient to express the causal situation without a new
truth owner:

```text
one existing beam identity
  → right-hand translation-follow + Motion + Spatial Commit
  → explicit workshop.alignment.seat
  → explicit right-hand release
  → finite Move link makes workshop.machine.operate requestable
  → Scene conducts existing Motion + Manaic
  → press ram moves + independent access barrier opens
  → Light / Surface / Reflection / Particles answer independently
```

The Move Network describes only which authored request may follow the last
completed request. It does not store installation truth, infer position, run
the machine or own a world condition. Before seat, operation has no link and
is rejected without any Motion or Manaic effect. Position at the fixture is
also insufficient; explicit seat remains the cause. After seat, the existing
release leaves the beam at its current runtime World position and removes all
hand relationships before the independent machine can act.

The useful consequence is ordinary spatial work, not a status flag: Motion
lowers one tagged ram and raises the separate barrier; an arrival event commits
both samples through Spatial Commit. Interruption commits the visible samples,
pauses their existing playheads and resumes them without a blend owner. Explicit
removal temporarily re-establishes the same right-hand relationship, moves the
same beam away, resets ram/barrier positions and releases the relationship.
The finite sequence again rejects operation until the same beam is returned,
explicitly reseated and released.

Authored truth remains only entities, definitions, clips, bindings and finite
links. Current positions, relationships, playheads, current Move, receiver
expression and bounded provenance are disposable PLAY state. No installed-
component, requirement/predicate, socket/local-anchor, persistent machine
state, capability, power/resource or ownership/containment semantic was added.

### Direct control requests authored Moves; it does not own play

The Direct-Control Workshop creation adds optional `directControl.roles` to a
Move Network definition. A role associates ordinary target/focus tags with a
finite set of existing Move ids. It defines neither an input device nor a rule
for choosing the next Move. During PLAY only, `MoveInteractionAdapter`
registers one ordinary Interaction definition for each role:

```text
pointer press
  -> InputSystem
  -> InteractionSystem discovery / contextual availability
  -> IntentSystem
  -> ActionSystem
  -> MoveInteractionAdapter request
  -> MoveNetworkSystem availability / acceptance
  -> existing Scene / Motion / Spatial Commit / Manaic path
```

The adapter is a boundary, not a new semantic owner. It owns only disposable
registrations, transient Presentation focus, feedback and a 24-entry
inspection history. `MoveNetworkSystem` remains authoritative for finite-link
availability and rejection. An unavailable authored request may remain
clickable in the context menu specifically so the normal Action failure and
reason are visible; it still cannot bypass Move availability.

Pointer selection uses an optional read-only presented-position callback. This
matches the position already resolved for rendering while Motion is visible
before explicit Spatial Commit; it does not write the sampled offset to World.
STOP unregisters the adapter, clears focus/history and discards the PLAY World.
Authored MapData contains roles and Move vocabulary only, never selection,
intent, current Move, rejection, playhead or consequence state.

Five pre-existing alignment arrival Scene events became explicit bounded
confirmation Moves because direct play cannot depend on editor Scene buttons.
Their short Motion acknowledgement is presentation only; the Scene event still
owns the existing Spatial Commit. This is authored vocabulary, not automatic
route traversal, transition search or a character controller. The same request
path operates DrawPlayer parts, a beam, fixture, machine, trolley and relay.

### Playable possibility is finite composition, not an objective system

Playable World v1 adds three independent opportunities to the same initial
Move. They are ordinary Moves, qualitative links, Scene events and transient
Motion clips. Every completed choice links to both others and to the existing
workshop approach. While one choice is active, the other two use existing
`WORKABLE` links; their Scene responses replace the previous transient slot
with a short settle before starting their own ordinary response. This is the
existing latest-accepted performance rule, not an animation blend stack.

```text
human selects an ordinary target
  -> authored Interaction role exposes a finite Move request
  -> Move Network decides current qualitative availability
  -> Scene conducts ordinary Motion
  -> Presentation expresses the selected participant(s)
  -> the human may choose another legitimate finite request
```

The three choices do not mutate authored truth or introduce completion truth.
The fixture, trolley, relay and Mark III parts remain ordinary entities owned
by their established systems. Direct-role metadata is serializable definition
content; the general Map UI does not yet author those roles, so that remains a
truthful authoring pressure rather than a falsely claimed shipped control.

World-facing discovery is likewise presentation, not availability ownership.
`MoveInteractionAdapter` derives one `availableAction` response only after the
current Move/phase changes, and clears it on STOP. `InteractionSystem` still
discovers and prioritizes authored roles, `ActionSystem` still owns failure,
and `MoveNetworkSystem` remains the sole authority deciding whether the finite
request is accepted. There is no controller, predicate evaluator, objective,
action scoring, pathfinding, navigation, AI-intent or new per-frame world
calculation.

### Spatial participant choice is finite content, not a participant system

Two-Zone Field Service v1 reuses the same direct Interaction boundary with two
existing ordinary participants and two existing spatially separated targets.
The current Move graph alone says which participant/destination request is
legitimate. A participant switch is an accepted replacement Move whose Scene
response asks `SpatialCommitSystem` to commit/pause the other participant's
named transient Motion before starting the chosen participant's Motion.

```text
world target/participant click
  -> Interaction / Intent / Action
  -> authored role requests one finite Move
  -> Move Network accepts or rejects against current phase
  -> Scene commits the relinquished participant's current translation
  -> Motion performs the selected participant's travel/service
  -> return Move resumes the exact paused per-entity clips
```

No state says “active participant.” The accepted Move, ordinary entity
positions and per-entity Motion slots are already sufficient truth. No state
says “zone complete” either: the bounded first/final Move variants encode only
the five authored routes for this creation. Services conduct existing Motion
and Manaic APIs; Light and Surface own their responses. Runtime positions,
paused playheads, current Move, focus and histories remain outside MapData.

This deliberately leaves source verbosity as authoring pressure. It does not
justify a participant manager, generalized predicate/task graph, objective,
navigation/pathfinding, capability type, persistent PLAY state, automatic
route execution or animation blending.

### Reciprocal consequence is a finite causal graph, not condition architecture

Reciprocal Two-Zone Consequence v1 composes the same ordinary participants and
targets so that a successfully serviced zone changes the legitimate second
service. The condition is represented by the currently completed authored
Move and its outgoing links; it is not copied into a boolean, capability,
predicate store or task model.

```text
explicit first-zone interaction
  -> Action requests the authored service Move
  -> Move Network accepts only after real arrival
  -> Scene conducts the exact successful-service event
  -> Motion holds one visible mechanism change in the other zone
  -> outgoing finite links expose the newly legitimate actor/path
  -> Spatial Commit preserves whichever ordinary participant travels
```

The visible mechanism and the availability change share a cause but retain
separate ownership. Motion/Presentation expresses the guide or cradle;
Move Network owns whether the related next request is accepted. Arrival,
partial travel and proximity cannot accidentally cause the change because none
of them emit the successful service event. STOP discards both the displayed
Motion result and current graph position, so no transient condition enters
MapData.

Six saved routes and explicit first/final Move variants are intentionally
finite content. Their verbosity is real authoring pressure, but one compact
two-zone creation does not justify generalized world predicates, capabilities,
objectives, participant state, navigation or persistent PLAY truth.

### Reciprocal physical handling is ordinary identity plus relationship

Reciprocal Tool / Component Service v1 adds one three-part probe to that exact
place. The probe is authored once and never cloned, swapped or respawned. A
successful first service starts ordinary held Motion that makes it visibly
available beside the legitimate handler; the graph's completed Move and
outgoing links remain the only availability truth.

```text
human request -> successful first-zone Move -> Scene release Motion
  -> explicit pickup -> Spatial translation-follow
  -> participant Motion -> Spatial Commit -> explicit use
  -> Scene/Manaic/domain response -> relationship release
```

In the A-first route the probe follows the real Mark III right hand. In the
B-first route it follows the ordinary trolley. The relationship owns only
translation inheritance; it does not imply possession, inventory, equipment,
capability or a socket. Motion/Presentation expresses release, pickup and use;
Spatial Commit owns current runtime positions; Move Network owns finite
availability; Scene and Manaic conduct consequences; rendering domains keep
their existing ownership.

Pickup interruption explicitly commits the presented positions and releases
the partial follow. Carry interruption commits participant and follower
together while retaining the established relation. Bounded acknowledgement
Motions make each pause a complete finite Move before participant switching;
existing held/resume semantics then continue the same authored playhead. STOP
discards all relationships, current positions and playheads, leaving authored
MapData byte-identical.

The resulting 27 Moves, 32 links, six routes and 12 roles remain understandable
finite content. Their source verbosity is authoring pressure only. No general
world-condition, predicate, capability, inventory, ownership, local-transform,
rotation-inheritance, navigation, objective or blending architecture is earned.

### Participant handoff is sequential spatial truth, not ownership

Mark III ↔ Trolley Probe Handoff v1 reuses the exact probe, participants and
reactive two-zone place. The creation adds no entity and no runtime owner. It
authors one shared rendezvous and conducts each transfer as two ordinary human
requests:

```text
old carrier commit + translation-follow release
  -> stable uncarried runtime World position
  -> new carrier commit + translation-follow establish
```

The interval between those requests is meaningful and safe: neither
participant translates the probe. The player may wait, accept with the trolley,
or abort by reacquiring with Mark III. `SpatialCommitSystem` already refuses to
establish a second relationship for an existing follower, so dual-carrier truth
cannot arise. The reverse trolley-to-Mark handoff uses the identical law.

Movement, interruption and resume remain Motion plus explicit Spatial Commit.
Scene owns semantic conduction; Move Network owns the finite availability of
release, accept, use and recovery; Spatial Commit owns position and relationship
truth; the existing Zone B Scene/Manaic/domain responses own useful work. A
control-focus change has no physical consequence. No transaction, pending
offer, inventory, ownership, capability, cooperation, task, socket or AI
semantics are implied.

The whole Mark body is the robust selection surface for the right-hand action
because ordinary layered parts can overlap the small hand. This is input
composition only: the genuine right-hand entity remains the carrier and Motion
receiver. The creation therefore records a small authoring/selection reality,
not a new relationship or character architecture.

### Cooperative readiness is finite completed-path identity, not task state

Cooperative Calibration v1 keeps the exact 64-entry two-zone workshop and
gives its two ordinary participants materially different work. Mark III
prepares Zone A, acquires the existing probe, then explicitly releases and
establishes that same identity against the existing fixture. The trolley
travels independently to Zone B and explicitly operates its remote regulator.

The creation needs four bounded readiness situations:

```text
neither
Mark probe seating only
trolley regulation only
both preparations complete
```

Current completed Move identity expresses those situations directly. There is
no hidden boolean, condition query or cooperation record. The two single-ready
Moves link only to the missing participant's physical path. The two order-
specific both-ready Moves alone link to the existing calibration-press
operation, which still requires a separate human request. Interrupted travel
commits ordinary World position and resumes the same Motion playhead; it never
becomes contribution completion.

Scene conducts six creation-specific meanings: first/second probe seating,
first/second remote regulation, trolley travel resume, and final operation.
Spatial Commit alone owns the probe-to-fixture relationship. Existing machine
Scene responses continue to perform Motion, Manaic, Light, Surface, Reflection
and Particle consequences. The Map adds no entity, per-frame query or domain
owner.

The exact authoring cost is 22 Moves, 24 links, four routes, seven direct roles
and six new Scene events. That remains inspectable and deterministic, but it is
recurring **source-authoring pressure**. It is not runtime evidence for a
generalized predicate/condition, task, objective, cooperation, capability,
inventory/ownership, synchronization, navigation or AI system.

### Cooperative consequence use is an ordinary world continuation

Cooperative Consequence Use v1 extends the exact readiness graph rather than
introducing a cooperative result owner. Only the completed explicit shared
press links to an existing physical crossing. The ordinary trolley then uses
existing downstream traversal, approach and relay-calibration semantics.

```text
two completed contributions -> explicit press Move -> barrier Motion
  -> trolley Motion -> Spatial Commit -> explicit target Interaction
  -> relay Motion + Manaic -> Light/Surface/Reflection/Particles
```

No target, event, clip or system is new. The composition adds eight reused
Moves, ten links, four routes and three direct roles. Current Move identity
continues to own finite availability; the open barrier and moved trolley remain
ordinary disposable runtime World/presentation truth; Scene and each domain
owner interpret only their established meanings.

This longer creation earned one narrow correction to Motion observation.
`MoveNetworkSystem` may recover a Move when Scene starts its authoritative
Motion outside a Move request. It now does so only for a genuinely live
performance. A completed held sample is historical expression and cannot
replace a just-accepted confirmation Move whose own source was deliberately
paused by Spatial Commit. Accepted meaning, displayed hold and current World
position therefore remain distinct without adding another state store.

The 30-Move/34-link/eight-route/ten-role result remains explicit and
inspectable. Its source verbosity is authoring pressure, not evidence for
conditions, tasks, objectives, capabilities, navigation or persistent PLAY
state.

### Reversible access remains finite world causality

Cooperative Return / Access Reversal v1 continues the exact same creation.
Once the trolley is committed far-side, Mark III withdraws the same probe from
the fixture. Scene orders existing Spatial Commit, hand Motion, machine reset
and barrier-close responses. The probe becomes related to the real right hand;
the barrier returns to its settled World position; the trolley does not move.

```text
open + crossed
  -> release probe from fixture -> follow Mark hand
  -> existing machine reset + barrier close -> commit
  -> far-side approach + ordinary local work
  -> restore same probe (interrupt/resume safe) -> fixture follow
  -> explicit existing shared press -> barrier open
  -> authored return Motion -> Spatial Commit home
```

Return is absent from the outgoing finite links while closed, even after prior
successful crossing or relay work. It appears only after the same physical
probe is restored and the shared press is explicitly operated again. Current
completed Move identity therefore expresses availability appearing,
disappearing and reappearing without querying hidden access, zone or task
state. Spatial Commit continues to own every probe relationship and trolley
position; Scene conducts; Motion performs; Manaic and the established domain
owners answer local work.

The complete extension adds no entity or owner. It adds one authored trolley
return clip because earlier return clips have different source-backed travel
distances, plus eleven Moves, sixteen links, four replaced full routes, four
direct roles and ten explicit Scene events. A remote trolley-regulator reset
was not invented merely for symmetry: only the probe currently has a genuine
reversible physical relationship.

Finite reversible availability is **SUFFICIENT**. World-conditioned
availability, generalized predicates, explicit access state, zone/area state,
cooperative task state, navigation and persistent PLAY truth remain **NOT
EARNED**. The denser source graph is recurring authoring-tool pressure, not a
runtime-architecture requirement.

### Separated cooperation is two ordinary causal branches

Separated-Side Cooperative Recovery v1 begins only after the preceding world
has genuinely stranded the trolley far-side, closed the barrier and left Mark
III near-side holding the exact removed probe. It does not arrange a synthetic
test state and it adds no cooperative owner.

```text
near side: human -> Mark III -> restore exact probe -> fixture truth
far side:  human -> trolley -> approach/work -> settled relay truth

fixture-first or relay-first
  -> current completed Move identity represents both-ready
  -> shared press becomes available
  -> fresh human request -> existing machine/barrier opening
  -> trolley return Motion -> Spatial Commit home
```

Each branch affects only its local ordinary world objects. Their results may be
completed in either order and at different times. Partial Motion does not count;
interrupted work resumes the same playhead and only its explicit completion Move
changes finite availability. Neither branch automatically operates the machine.
Preparation and intent remain separate.

Current completed Move identity represents the bounded neither, Mark-only,
trolley-only and both-ready situations. Scene conducts five missing
branch-specific events; Motion, Spatial Commit, Manaic, Light, Surface,
Reflection and Particles retain their existing meanings. The implementation
adds twelve Moves, sixteen links, five replacement recovery routes and four
direct roles while reusing all 64 world entries and all existing Motion clips.

Finite separated readiness is **SUFFICIENT**. World-conditioned availability,
generalized predicates, participant synchronization, cooperative task state,
remote-interaction semantics, zones/areas, navigation and persistent runtime
state remain **NOT EARNED**. Direct-role/route source density remains recurring
authoring pressure only. The engine does not know that the participants are
cooperating; both simply change the same world.

### Shared readiness follows reversible current world truth

Separated-Side Readiness Withdrawal v1 continues through the genuine recovered
world until Mark's probe and the trolley's relay work are both complete, while
the shared press has not yet been operated. It introduces no stored
`bothReady`, contribution flag or dependency evaluator.

```text
seated probe + settled far-side relay -> both-ready Move -> press available
explicit Mark preparation             -> truth unchanged; may interrupt/resume
explicit physical withdrawal          -> probe follows right hand
                                       -> trolley relay remains settled
                                       -> press path absent
restore exact same probe               -> fixture follow restored
                                       -> both-ready Move -> press available
```

The preparation Motion changes only authored hand rotation/brightness. It may
be interrupted and resumed at the same playhead, but does not change the probe
relationship or availability. The first actual reversal is the explicit
withdrawal event: Spatial Commit releases the fixture follow, establishes the
existing right-hand follow and Motion performs the source-backed removal.
Restoration reuses the existing inverse and requires a separate human action.
Nothing automatically operates the press.

The trolley-side contribution is deliberately asymmetric. Its current content
has a forward relay-calibration performance but no genuine reset cause or
inverse Motion; fabricating `relay.unready` would create state rather than
reuse world truth. The valid trolley response and far-side position therefore
remain untouched while Mark withdraws and restores.

This extension adds no entity or runtime owner. Five Moves, ten links, four
routes, two roles, five Scene events and one authored unlatch clip are enough;
the complete graph remains finite at 58 Moves, 75 links, 13 routes and 20
roles. Current Move identity owns this bounded availability, Spatial Commit
owns the physical relationship, Scene conducts and Motion performs.

Finite reversible shared readiness is **SUFFICIENT**. World-conditioned
availability, generalized predicates, dependency/state graphs, cooperative
state, rollback and synchronization remain **NOT EARNED**. The denser
source-authored role/route graph remains authoring-tool pressure only.

### Unused traversal availability follows current world truth

Open-Route Cancellation Before Traversal v1 extends the same recovered world
through genuine both-ready truth and an explicit shared-press operation. The
physical route opens and the trolley return becomes discoverable, but no
opportunity object, ticket or reservation is created.

```text
both-ready -> human press -> physical open -> return discoverable, unused
prepare withdrawal                     -> route stays open
physical probe withdrawal              -> barrier closes -> return absent
cached interaction request             -> current availability rechecked -> reject
restore same probe                      -> both-ready, still closed
fresh human press                       -> physical reopen -> explicit return
```

The Interaction definition computes availability from the Move Network each
time it is discovered, requested and completed. `ActionSystem` performs the
full check again before action activation, so an earlier UI result cannot
authorize a Move after current world truth has changed. Move Network remains
the availability owner; Interaction presents and Action validates.

Preparation reuses the existing unlatch Motion and may be interrupted without
changing the probe relationship. The real withdrawal reuses existing Scene,
Motion and Spatial Commit responses to close the barrier and transfer the exact
probe to the existing right hand. Restoration returns the fixture relationship
but does not replay the earlier press. No authored or runtime boolean records
that the route “was open.”

The extension adds three Moves, ten links, five routes and two roles, and adds
zero entities, clips, Scene events, bindings or runtime systems. The finite
graph reaches 61 Moves, 85 links, 18 routes and 22 roles. Finite cancellable
availability and action revalidation are **SUFFICIENT**. Opportunity/
reservation semantics, world-conditioned availability, generalized predicates,
explicit access state and rollback/cancellation architecture remain **NOT
EARNED**. Source-authoring density remains tooling pressure only.

### Accepted traversal yields only at an explicit physical boundary

Mid-Traversal Route Withdrawal v1 begins the existing trolley return through
real Interaction/Action, advances its existing Motion to a genuine in-route
sample, and then requests withdrawal of the exact probe that caused the route
to open. The experiment distinguishes three truths:

```text
available return   -> finite link; nothing accepted or promised
accepted return    -> current Move + live Motion; World still at last commit
accepted arrival   -> explicit Spatial Commit after Motion completion
```

The first direct-composition attempt connected the live return immediately to
probe preparation. Existing ownership exposed why that is invalid: Move
identity changed to the hand preparation while the trolley Motion continued,
so the completed pixels no longer had an authored arrival link. World
correctly refused to infer the destination. The result was observable as a
completed presented trolley at `(530,390)` while its World position remained
`(720,140)`. This was rejected as a composition error, not hidden by a runtime
change.

The production composition uses the already-authored return interruption as
the physical boundary:

```text
human starts return
-> Motion advances without destination truth
-> human requests cause withdrawal
-> existing return-interrupt Move
-> Spatial Commit samples current trolley translation and pauses same playhead
-> existing probe preparation and physical withdrawal
-> barrier closes while trolley is stationary World truth
-> restore exact probe (readiness only)
-> fresh contextual shared press
-> resume same paused return Motion
-> existing arrival Move and final Spatial Commit
```

Interaction owns discover/request-time truth, then its zero-duration Action
hands authority to Move and Motion. Move owns the accepted semantic identity;
Motion owns the same retained playhead; Scene conducts the existing events;
Spatial Commit alone changes World position. Barrier, probe and trolley remain
ordinary independent world participants. The fresh post-restoration press is
one distinct Move identity because the finite graph must distinguish an
initial full return from resuming a partially committed one; it reuses the
same Scene event, barrier Motion and direct role.

Early, middle and exiting traversal samples all commit without reset,
teleportation or premature destination identity. Repeated stale input after
withdrawal begins and while the barrier responds revalidates and rejects. The
trolley stays paused through withdrawal and restoration; neither operation
advances or authorizes it. A later explicit resume can itself be interrupted,
recommitted and resumed, while arrival remains singular.

The accepted-traversal branch stays contextually distinct through physical
withdrawal, restoration and fresh reopening so all inherited unused-route
paths remain valid without hidden history. It adds eight Move identities,
eleven links and one route; roles remain 22. There are zero new entities,
clips, Scene events, bindings or runtime systems. The complete graph is 69
Moves, 96 links and 19 routes. Accepted-action
authority, Action/Motion cancellation, occupancy, deferred closure, world
conditions, predicates, reservations, rollback, transactions, explicit access
state and generalized dynamic constraints remain **NOT EARNED**. The exact
semantic verdict is: **ACCEPTED TRAVERSAL MUST COMMIT AND PAUSE BEFORE ROUTE
CAUSE WITHDRAWAL — EXISTING LANGUAGE SUFFICIENT.**

### Persistent physical world transformation follows current World truth

The Broken Walkway v1 introduces one ordinary three-part plank, two platform
surfaces, one gap and one remote marker. Mark III uses the existing transient
translation-follow relationship to carry the real plank. Motion owns the
performance, Spatial Commit owns the only changes to entity and Compound
positions, and explicit release ends the relationship. The same entity ids
remain in World throughout; there is no fake animated plank or hidden logical
bridge.

Move Network now accepts one optional, deliberately narrow link field:
`requiresEntityPositions`. Each entry contains an entity id, an authored
position and a tolerance. Normalization keeps the data portable; Move Network
reads the current World entity positions during discovery and again at request
acceptance. Missing or displaced entities make the link unavailable with a
specific reason. This does not evaluate arbitrary components, history, boolean
expressions or script callbacks and is not a generalized predicate language.

For this creation, five links require all three plank parts at either storage
or installed coordinates. Therefore current physical truth—not historical
installation—authorizes work or traversal. A cached crossing interaction
discovered while installed rejects after deliberate physical withdrawal, and
availability returns when the same physical coordinates return. Historical
Scene/Spatial provenance remains history; it never becomes route authority.

The installation boundary is explicit: near-complete alignment may commit an
almost-installed position and still cannot expose crossing. Seating is held
Presentation. The following release commits the carrier/followers once and
ends the relationship. The installed World serializes and reloads
byte-identically; no installation Motion or relationship reappears. Current
MapData has no live-session format, so an in-flight snapshot retains committed
World coordinates but intentionally omits Move identity, Motion playheads and
translation-follow relationships.

The graph grows by 28 Moves, 42 links, one route and five roles to 97 Moves,
138 links, 20 routes and 27 roles. Content adds seven entity instances, one
Compound, ten clips and 28 Scene bindings. Runtime behavior changes only in
Move link normalization and Move Network's current-position availability
check. Focused evidence is **64/64**; complete evidence is **2692/2692** across
56 pages, including ZiloPlayer **295/295**. Verdict: **PERSISTENT PHYSICAL
WORLD TRANSFORMATION — CURRENT WORLD TRUTH PLUS ONE NARROW SPATIAL AVAILABILITY
RECEPTOR SUFFICIENT.**

### Contextual physical function remains current World truth

Broken Walkway Removal & Reuse v1 reuses the exact three plank entity ids and
the existing inspection trolley. The plank moves through four meaningful
committed states: storage, installed walkway, in transit and raised service
access. A final inverse path restores the original walkway. At no point does
the plank acquire a mode, capability, role or historical installed state.

The existing `requiresEntityPositions` field is sufficient when the same ids
participate in multiple mutually exclusive uses. Walkway links require the
three original coordinates. Service-access links require a different explicit
three-part arrangement. Move Network reads only the current World sample and
rechecks it at request time, so cached walkway and service interactions both
reject after their respective configuration is physically withdrawn.

Motion continues to own every lift, carry, alignment and trolley ascent.
Spatial Commit owns every transition from presented translation to World
position and every translation-follow release. Scene conducts the authored
causes. The Move Network owns finite availability. Save/load stores committed
entity/Compound positions and intentionally omits live carrier relationships,
Move identity and Motion playheads. Consequently a saved in-transit plank
reloads honestly with neither contextual function and no phantom carrier.

The completed creation adds two ordinary environment entities, 16 Motion
clips, 30 Scene bindings, 30 Moves, 48 links, one route and four direct roles.
The final graph is 127 Moves, 186 links, 21 routes and 31 roles. It adds zero
runtime systems. Focused evidence is **74/74**; complete evidence is
**2766/2766** across 57 pages, including ZiloPlayer **295/295**.

The engine has no authoritative committed orientation: Presentation rotation
is expression, while World/MapData/Spatial Commit currently own translation.
The production second use is therefore an honest horizontal raised access bed,
not a visually rotated object whose orientation disappears on reload. A true
inclined-ramp creation may pressure a narrow orientation receptor later; that
capability is not promoted here. Verdict: **CONTEXTUAL PHYSICAL FUNCTION —
EXISTING WORLD TRUTH SUFFICIENT.**

### Authoritative planar orientation is ordinary World truth

True Inclined Service Ramp v1 proved that position alone could not truthfully
describe whether the reused plank connected the lower and raised service
levels. Entity therefore owns one `orientation` number in radians beside its
position. This is a 2D physical scalar, not a Transform component, matrix,
quaternion, hierarchy or rigid-body abstraction.

Presentation resolves World orientation as part of the base render state and
then adds relative Motion rotation. During installation, Motion owns the live
angle and playhead. The World angle remains unchanged until Scene conducts the
opt-in `commit-motion-spatial` response. Spatial Commit samples the same slot's
relative translation and rotation at one time, rebases both so pixels remain
continuous, and adds both deltas to disposable World truth. Existing
`commit-motion-translation` callers retain their established behavior.

MapData emits an entity `orientation` only when it is non-zero, preserving the
legacy byte shape at the horizontal default. Loaded entities always receive a
finite angle, defaulting to zero. Consequently stored, installed walkway,
committed partial rotation, installed incline and returned walkway snapshots
all reconstruct pixels from current World truth rather than history.

Move Network owns one matching finite availability receptor:
`requiresEntityOrientations: [{entityId, orientation, tolerance}]`. It compares
angles modulo one turn during the same `_spatialAvailability` call used by
outgoing discovery and request acceptance. It cannot query arbitrary state or
invoke callbacks. Walkway links require the three plank parts at zero; ramp
links require the three authored incline angles. One incorrect part invalidates
the physical use and cached actions revalidate normally.

The plank Compound gains no orientation owner. Three explicit entity angles
are repetitive but truthful, so shared rigid orientation and compound-local
coordinates remain authoring pressure only. Verdict: **WORLD PLANAR
ORIENTATION AND A NARROW MOVE RECEPTOR EARNED; GENERAL TRANSFORMS REJECTED.**

| System | Author (Map UI) | Save | Load | Play | Stop clean | Tested |
|---|---|---|---|---|---|---|
| Entity position/state (all types) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ current Map-backed validation suite |
| Ground Item (itemId/amount) | ✅ | ✅ | ✅ | ✅ | ✅ | historical coverage only; no dedicated current gate |
| Point Light (position/state/colorInfluence/intensity/range; deeper fields preserved) | ✅ (registry/data-backed Inspector) | ✅ | ✅ | ✅ (real LightSystem falloff) | ✅ | ✅ `validation/campfire-map-composition.html` + historical `test_integrity_roundtrip.js` |
| Emitter preset (definitionId/depth) | placement only, no live fields | ✅ | ✅ | ✅ | ✅ | ✅ `validation/particle-authoring.html` plus visual harness |
| Surface / Reflection (identity/position/state/reflectivity/roughness/reflectionOpacity/distortionAmplitude/imageReflection/planarReflection; optional impact reflectivity response; structured base colour preserved) | ✅ | ✅ (configuration only) | ✅ | ✅ (bounded local sources plus one derived-camera current-World view, current Motion/Particles/Light and temporary per-entity material result, depth/occlusion) | ✅ | ✅ `validation/surface-response-v0.html` (25/25) + `validation/reflection-v0.html` (24/24) + prior Surface suites |
| Motion (authored clips) | ✅ via Motion tool; saved clips are registry-discovered and adopted into Map | ✅ full adopted definition | ✅ | ✅ | ✅ | ✅ production-asset gates + `validation/production-authoring.html` |
| Audio Source instance (loop definition/gain/state/position) | ✅ (registry-backed Inspector) | ✅ | ✅ | ✅ (real spatial Voice) | ✅ (AudioContext disposed; authored World unchanged) | ✅ `validation/audio-map-authoring.html` |
| AudioAsset/Definition/Effect content | code-authored, not Map-authored | n/a | n/a | ✅ | ✅ | current Audio Map/campfire/provenance product gates; deeper definition coverage is historical |
| Scene bindings (event/cooldown/responses; Motion base slot/hold/resume; explicit spatial commit and transient translation follow/release) | ✅ (ScenePanel; existing ambient/transient plus the earned options and carrier id only) | ✅ | ✅ | ✅ | ✅ (runtime cooldowns/trace/paused samples/commits/relationships never written back) | ✅ `validation/integrity-scene-panel.html` + maintenance/two-station/workshop gates |
| Scene environment (ambient light/emitter/audio) | id-list only, authored in `sceneSeed.js`, not the Map UI | ✅ (as part of sceneDefinition when overridden) | ✅ | ✅ | ✅ | ✅ Scene panel/provenance/compound product gates |
| Mechanical Eye v1 composition (8 geometry/Surface parts + Point Light + 6 performances) | ✅ (ordinary parts can be placed, collected into a user-created reusable composition, and bound through Motion/Scene) | ✅ | ✅ | ✅ (real Motion/Light/Reflection/Scene stack) | ✅ (byte-identical) | ✅ `validation/mechanical-eye-production.html` (25/25) + production-authoring gate |
| Eye Semantic Performance V0 (optional event/state bindings + LOOK/BLINK/PUPIL channels) | ✅ (small Eye panel; registered Motion references; normal undo/redo) | ✅ (rules only) | ✅ (instances empty) | ✅ (real EventBus/Action input + existing Motion/Presentation; same MapData in Zilo) | ✅ (instances/channel owners cleared; byte-identical rules) | ✅ `validation/eye-semantic-performance-v0.html` (26/26) |
| ZiloPlayer evolving product (confirmed DrawPlayer source UI/display + transparent Cyclops room/mechanism composition) | product UI owns files/search/transport/FAIR-RANDOM traversal, VIBE evidence, genuine attention meaning, truthful outcomes/previews, current-track authored-choice identity, one bounded recent environmental trace, mode presence, Library/track-arrival truth, physical-pointer intake, durable product memory, and CLEAN/DEPTH/AMBIENT outer presentation; recovered renderer owns the remaining historical world roles plus logical projection; Cyclops owns the room, mechanisms, migrated ceiling points, horizon bridge, ambient-floor field, edge-vibrance enclosure, ambient side field, passive atmospheric enclosure, and read-only AMBIENT descriptor | versioned Zilo memory retains preferences, bounded identity descriptors, likes, outcomes, FAIR counts and factual VIBE evidence; local handles/object URLs, session counters, presence/arrival/direct-presence/environmental-trace/ambient-receptor/migration-comparison state, current identity choice, measurements and winners remain transient; recovered display memory stays separately owned | ✅ exact re-import → evidence reconnection → deterministic identity recomputation; outgoing identity → bounded trace → resolved Cyclops presentation → three hues/one presence scalar → AMBIENT chrome; measured high detail → Manaic/Influence/Light → migrated ceiling points; measured structure/transition → Manaic/Light → migrated horizon bridge; measured presence/transition → Manaic/Light → migrated ambient-floor field; measured presence → Manaic/Light → migrated enclosure edge; measured presence → Manaic/Light/Surface → migrated side field; measured presence → Manaic/Light → migrated ambient atmosphere; bounded room emitter → ParticleSystem → sparse motes; measurement → authored response → Presentation/Infinite Colour/Light/Surface/Reflection; measurement → bridge response → Manaic receiver / Eye winner; physical pointer → logical/Camera point → semantic LOOK; VIBE winner → attention/transition; Library item → selected/loaded/genuine playing → outcome/evidence; all provenance remains inspectable | ✅ (one media path; product receptor adds no renderer, colour, light, or runtime owner; existing Manaic/Influence/Light/Particles/Surface/Reflection/Scene/Eye perform authored expression) | ✅ (CLEAN/DEPTH isolation; AMBIENT/trace settle; restart has no media access or stale runtime/migration state; malformed memory defaults; collision-safe reconnection; World/MapData byte-identical; display Stop/restart remains clean) | ✅ `validation/ziloplayer-integration.html` (295/295; complete suite 760/760) |
| FAIR Infinity v1 (24 segments + Surface core + Point Light + 4 performances) | ✅ (ordinary segment/core placement, user-created reusable composition, existing Surface/Scene controls) | ✅ | ✅ | ✅ | ✅ (byte-identical) | ✅ `validation/fair-infinity-production.html` (23/23) + production-authoring gate |
| RANDOM Spiral v1 (28 segments + Surface core + Point Light + 4 performances) | ✅ (ordinary segment/core placement, user-created reusable composition, existing Surface/Scene controls) | ✅ | ✅ | ✅ | ✅ (byte-identical) | ✅ `validation/random-spiral-production.html` (23/23) + family/production-authoring gates |
| Compound composition v1 (named anchor + ordinary child refs/local offsets) | ✅ registry placement **and** collect selections → name → reusable Palette entry; child Inspector remains normal | ✅ definition + instance | ✅ | ✅ (metadata clone; systems still consume children) | ✅ (byte-identical) | ✅ `validation/compound-composition.html` (50/50) + `validation/production-authoring.html` (29/29) |
| Production authoring dogfood (Eye + FAIR + RANDOM + living environment + Manaic) | ✅ actual Map/Motion/Scene UI, no bespoke creation script | ✅ | ✅ semantic/Manaic/owner provenance | ✅ real reload | ✅ byte-identical | ✅ `validation/production-authoring.html` (29/29; complete suite 789/789) |
| DrawPlayer Mark I (18 ordinary parts, 22 Motion clips, six poses/moves, two chains, one footfall relationship) | ✅ real Map-authored reusable composition and child Inspector editing | ✅ MapData owns arrangement/Motion/Scene/Manaic rules | ✅ Scene/Motion part targets plus footfall/Impulse/receiver provenance | ✅ real reload | ✅ byte-identical; fresh restart empty | ✅ `validation/drawplayer-mark-i.html` (52/52; complete suite 841/841) |
| DrawPlayer Mark II (same body, 40 total clips, sustained gait/turn/stop/interruption, repeated footfalls) | ✅ Motion authoring → Map adoption → Scene form; ordinary leg/torso/arm editing | ✅ MapData only; no pose/phase runtime truth | ✅ event → clip/part winner and footfall → Impulse → receiver | ✅ real reload | ✅ byte-identical; fresh restart empty | ✅ `validation/drawplayer-mark-ii.html` (49/49; complete suite 890/890) |
| Move Network v1 (11 existing Moves, 61 links, one manual route) | ✅ compact Choreography Web; character-as-editor connection | ✅ relationship definition only; no current move/phase/route/history | ✅ request → quality/phase → accepted/rejected → Scene event; bounded history | ✅ real reload | ✅ byte-identical; fresh initial Move, empty route/history | ✅ `validation/move-network-v1.html` (45/45; complete suite 935/935) |
| Maintenance / Interaction Vignette v1 (13 Moves, 78 links, ten-step manual route, one ordinary console) | ✅ existing Motion/Map/Scene/Choreography/Inspector; Scene exposes base slot + hold | ✅ target, clips, Scene/Manaic/network definitions only; no sampled offset/operation/route cursor | ✅ Move/phase/link → request → Scene/Motion and operate → Manaic → Light/Surface | ✅ real reload | ✅ byte-identical; restart at IDLE with empty route/operation history | ✅ `validation/drawplayer-maintenance-vignette.html` (43/43; complete suite 978/978) |
| Two-Station Spatial Continuity v1 (15-Move-ID manual route; two ordinary stations) | ✅ existing Map/Motion/Scene/Choreography plus explicit spatial commit/resume authoring | ✅ authored/current/presented position separated; current commits exist only in runtime World | ✅ Move/phase → Scene → Motion sample → spatial delta → World; operation → Manaic → local owners | ✅ real reload | ✅ byte-identical; fresh origin, empty commit/route history | ✅ `validation/drawplayer-two-station-vignette.html` (51/51; complete suite 1029/1029) |
| Ordinary Cargo Handoff v1 (three-part non-character Compound; three stations) | ✅ existing Map/Compound/Motion/Scene plus unchanged spatial commit/resume | ✅ authored/current/presented position and grouped commit provenance | ✅ Scene → Motion sample → spatial delta → World; explicit handoff → Manaic → local Light/Surface | ✅ real reload | ✅ byte-identical; fresh source, empty playhead/commit history | ✅ `validation/cargo-handoff-v1.html` (40/40; complete suite 1069/1069) |
| Workshop Hoist Handoff v1 (two independent mechanisms; one cargo) | ✅ existing Compound/Motion/Scene/Manaic plus earned transient translation follow | ✅ carrier Motion → inherited offset → Spatial Commit → cargo World; explicit release/accept and local receiver provenance | ✅ real authoring-form edit/undo/redo and reload | ✅ same cargo identity through A→B; no duplicated Motion/render ownership | ✅ byte-identical; fresh relationships/history/playheads empty | ✅ `validation/workshop-hoist-v1.html` (55/55; complete suite 1124/1124) |
| Ordinary Workshop Process v1 (released cargo; independent scanner) | ✅ existing Compound/Motion/Scene/Spatial Commit/Manaic/Light/Surface/Reflection/Particles | ✅ stage → mechanism Motion/commit → causal receivers → held cargo Presentation result | ✅ real Compound move plus Scene-form edit/undo/redo and reload | ✅ same cargo ids and World position; no moves-with or duplicate offset | ✅ byte-identical; fresh result/playheads/provenance empty | ✅ `validation/workshop-process-v1.html` (46/46; complete suite 1170/1170) |
| Downstream Delivery v1 (same processed cargo; ordinary docking cradle) | ✅ existing ambient/transient Motion + Scene/Spatial Commit/Manaic/Light/Surface | ✅ calibration/travel/current position/acceptance provenance stay distinct | ✅ real Compound move plus Scene-form edit/undo/redo and reload | ✅ same cargo ids and held result; arrival quiet until explicit accept | ✅ byte-identical; fresh positions/slots/receivers/history empty | ✅ `validation/downstream-delivery-v1.html` (45/45; complete suite 1215/1215) |
| Recipient Release / Outflow v1 (same accepted cargo; independent recipient) | ✅ existing Scene/Motion/Presentation/Spatial Commit + ordinary Surface/Light destination | ✅ accept → explicit release → recipient settle → independent outflow → commit | ✅ Scene-form edit/undo/redo and full save/reload | ✅ same cargo ids/result; recipient motion never controls cargo | ✅ byte-identical; fresh positions/slots/relationships/history empty | ✅ `validation/recipient-release-outflow-v1.html` (47/47; complete suite 1262/1262) |
| Outflow Pickup / Third-Mechanism Transfer v1 (same cargo re-enters temporary follow) | ✅ existing Compound/Scene/Motion/Spatial Commit | ✅ independent approach → explicit pickup/follow → interrupted carry → explicit release/departure | ✅ Compound move and carrier-id Scene edit/undo/redo/reload | ✅ same cargo ids/result; carrier owns Motion, Spatial owns inherited translation | ✅ byte-identical; fresh positions/slots/relationships/history empty | ✅ `validation/outflow-third-mechanism-v1.html` (60/60; complete suite 1322/1322) |
| Processed Cargo Installation / Machine Activation v1 (same cargo; ordinary destination machine and access gate) | ✅ existing Compound/Move Network/Scene/Motion/Spatial Commit/Manaic/domain receivers | ✅ position availability → explicit install → useful gate opening → interrupt/resume → remove/reinstall | ✅ Compound/Scene/Move authoring, undo/redo and reload | ✅ cargo remains independently selectable; no containment, ownership, socket or follow | ✅ byte-identical; fresh move/playhead/receiver/provenance state | ✅ `validation/processed-cargo-installation-v1.html` (68/68; complete suite 1390/1390) |
| Open Gate Traversal v1 (independent seven-part traveller; closed/open passage consequence) | ✅ existing Compound/Move Network/Scene/Motion/Spatial Commit | ✅ closed rejection → real install/open → interrupted crossing/commit → close/reblock → reinstall/reopen → return | ✅ ordinary Compound move plus Scene/Move authoring, undo/redo and reload | ✅ traveller stays independent; no collision, navigation, predicate or capability owner | ✅ byte-identical; fresh closed route/current positions/playheads/history | ✅ `validation/open-gate-traversal-v1.html` (59/59; complete suite 1449/1449) |
| DrawPlayer Mark III — Systemic World Participation v1 (same 18-part Mark II body; real workshop task) | ✅ existing Compound/Move Network/Scene/Motion/Spatial Commit/translation-follow/Manaic/domain receivers | ✅ closed-gate rejection → open/cross/work → right-hand pickup → carry/return → handoff/release/settle | ✅ whole body plus genuine hand/arm/sample/target editing; save/reload and bounded provenance | ✅ same general world paths as ordinary trolley/mechanisms; no character runtime or duplicate owner | ✅ byte-identical; fresh relation/position/playhead/route/history state | ✅ `validation/drawplayer-mark-iii-systemic-world.html` (81/81; complete suite 1653/1653) |
| DrawPlayer Mark III — Two-Hand Workshop Alignment v1 (same body; ordinary beam + fixture) | ✅ existing Compound/Move Network/Scene/Motion/Spatial Commit/translation-follow/Manaic/domain receivers | ✅ approach/acquire/brace/carry/align/left-release/adjust/seat/right-release/walk-away; one truthful carrier | ✅ beam/fixture/hand selection, Compound movement, undo/redo, save/reload and bounded provenance | ✅ right hand carries; left hand performs; second-carrier probe rejects double ownership; no new runtime system | ✅ byte-identical; real STOP during carry and fresh relationship/position/playhead/history state | ✅ `validation/drawplayer-two-hand-alignment.html` (67/67; complete suite 1720/1720) |
| Installed Beam → Machine Consequence v1 (same beam/fixture; ordinary press + access barrier) | ✅ existing Compound/Move Network/Scene/Motion/Spatial Commit/translation-follow/Manaic/domain receivers | ✅ pre-seat rejection → explicit seat/release → operate/open access → interrupt/resume → remove/reject → reseat/reoperate | ✅ press Compound movement, Scene edit, undo/redo, save/reload and bounded provenance | ✅ same beam remains ordinary; press/barrier act independently; no installed-component or machine runtime | ✅ byte-identical STOP/restart; no stale position, relation, playhead, Move or receiver history | ✅ `validation/installed-beam-machine-consequence.html` (75/75; complete suite 1795/1795) |
| Installed-Beam Access → Downstream Task v1 (same beam/machine/barrier; ordinary trolley + relay) | ✅ existing Compound/Move Network/Scene/Motion/Spatial Commit/Manaic/domain receivers | ✅ pre-seat crossing/work rejection → real installation/opening → crossing interrupt/resume → far-side commit → same-beam removal/closure → local approach/work | ✅ trolley/relay Compound movement, Scene edit, undo/redo, save/reload and bounded provenance | ✅ DrawPlayer creates the condition only; trolley/relay remain ordinary and independent; no access/task runtime | ✅ byte-identical STOP/restart; no stale position, relation, playhead, Move or receiver history | ✅ `validation/installed-beam-downstream-task.html` (91/91; complete suite 1886/1886) |
| Direct-Control Workshop Playthrough v1 (same readable workshop; six ordinary target roles) | ✅ authored role-to-Move metadata; existing Map/Move/Scene content remains authoritative | ✅ roles and five explicit confirmation Moves only; no focus/intent/current-Move/runtime truth | ✅ real Map reload at 156,962 bytes | ✅ pointer → Interaction → Intent → Action → existing Move/Scene owners; invalid requests reject; DrawPlayer and ordinary trolley share the path | ✅ byte-identical; adapter registrations/focus/history/current Move discarded | ✅ `validation/direct-control-workshop.html` (49/49; phase suite 1963/1963) |
| Cyclops Playable World v1 (unchanged 61-entry workshop; original task + three free choices) | ✅ three ordinary source-authored Move/Scene/Motion opportunities; direct-role definition schema preserves labels/tags/Move ids; general role editor remains pressure | ✅ human can choose every ordering, replace an active choice, recover from rejection/interruption and still enter the original task | ✅ real Map reload at 166,050 bytes | ✅ existing Interaction/Intent/Action → Move/Scene/Motion path; fixture, Mark III, trolley and relay stay ordinary system-owned participants | ✅ byte-identical; focus/registrations/current Move/playheads/responses/history discarded | ✅ `validation/playable-world.html` (36/36; complete suite 1999/1999) |
| Cyclops Two-Zone Field Service v1 (same 61 entries; two targets + two participants) | ✅ existing direct roles, finite Move links, Scene/Motion/Spatial Commit/Manaic/Light/Surface; route variants remain source-authored pressure | ✅ choose either zone/participant, reverse order, switch mid-travel, perform unrelated work, return/resume, reject invalid input and recover | ✅ real Map reload at 157,635 bytes | ✅ no active-participant owner; current Move + ordinary World positions + per-entity Motion slots remain sufficient | ✅ byte-identical; focus/current Move/service response/positions/paused playheads/histories discarded | ✅ `validation/two-zone-field-service.html` (68/68; complete suite 2067/2067) |
| Cyclops Reciprocal Two-Zone Consequence v1 (same 61 entries; two-way world response) | ✅ existing finite Move/Scene/Motion/Spatial Commit/Manaic/domain-owner language; reciprocal roles/routes remain source-authored | ✅ exact successful service visibly transforms the other zone and changes its legitimate actor/path; interruption, rejection and recovery remain deterministic | ✅ real Map reload at 169,812 bytes | ✅ completed Move/outgoing links own finite availability; held Motion owns visible consequence; no predicate/capability/task state | ✅ byte-identical; guide/cradle expression, focus/current Move/positions/playheads/histories discarded | ✅ `validation/reciprocal-two-zone-consequence.html` (60/60; complete suite 2127/2127) |
| Cyclops Reciprocal Tool / Component Service v1 (one ordinary three-part probe added to the reciprocal place) | ✅ existing Compound/entity, Motion, Scene, finite Move and translation-follow vocabulary; graph/roles remain source-authored | ✅ A-first Mark III and B-first trolley paths release, pick up, carry, interrupt/resume, explicitly use and release the same identity | ✅ real Map reload at 196,661 bytes | ✅ completed Move links own availability; Spatial Commit/translation-follow own only runtime position; no item/inventory/capability/ownership truth | ✅ byte-identical; relationships, availability, positions, current Move, playheads and histories discarded | ✅ `validation/reciprocal-tool-service.html` (59/59; complete suite 2186/2186) |
| Cyclops Mark III ↔ Trolley Probe Handoff v1 (same 64 entries; no new entity/system) | ◐ existing Motion/Scene/Move/Spatial forms; 25 Moves, 31 links, three routes and six roles remain source-authored | ✅ Mark acquisition, two rendezvous orders, explicit sequential handoffs, trolley use/return, final release, interruption and recovery | ✅ real Map reload at 223,229 bytes | ✅ World owns identity; Spatial Commit owns one carrier and stable release position; Move owns finite availability; no transfer/inventory/ownership/cooperation truth | ✅ byte-identical; relationships, positions, current Move, playheads, focus and histories discarded | ✅ `validation/mark-trolley-probe-handoff.html` (71/71; complete suite 2257/2257) |
| Cyclops Cooperative Calibration v1 (same 64 entries; no new entity/system) | ◐ existing Motion/Scene/Move/Spatial forms; 22 Moves, 24 links, four routes, seven roles and six new events remain source-authored | ✅ Mark seats exact probe, trolley regulates remote target, either order and both interruption directions; final press remains explicit and both-only | ✅ real Map reload at 230,162 bytes | ✅ completed Move identity owns four finite readiness situations; existing domain owners perform the shared consequence; no condition/task/cooperation truth | ✅ byte-identical; readiness, relationship, positions, playheads, focus, consequences and histories discarded | ✅ `validation/cooperative-calibration.html` (62/62; complete suite 2319/2319) |
| Cyclops Cooperative Consequence Use v1 (same cooperative place; no new entity/clip/event/system) | ◐ existing Motion/Scene/Move/Spatial forms; eight reused Moves, ten links, four routes and three roles remain source-authored | ✅ both contribution orders and explicit press expose trolley crossing, cumulative commit, approach and useful relay work; interruptions recover | ✅ real Map reload at 240,209 bytes | ✅ accepted Move identity survives unrelated completed holds; existing domain owners perform every consequence; no condition/task/access truth | ✅ byte-identical; readiness, access, positions, Move/playhead/receiver state and histories discarded | ✅ `validation/cooperative-consequence-use.html` (53/53; complete suite 2372/2372) |
| Movement source V0 (`movement:committed`) | ✅ (existing Manaic source selector; Movement itself has no effect UI) | ✅ (binding only; no past commit) | ✅ | ✅ (real Movement owner) | ✅ | ✅ `validation/movement-source-v0.html` (24/24) |
| Reactive-world compound proof Map | ✅ (ordinary palette/Inspector/Particle/Manaic/Scene controls) | ✅ | ✅ | ✅ | ✅ (explicit owner cleanup; byte-identical) | ✅ `validation/reactive-world-compound-v0.html` (34/34) |
| Perceptable-facing showcase Map | ✅ (ordinary paint/placement/Inspector/Particle/Manaic/Scene controls) | ✅ | ✅ | ✅ (clean pixels plus debug provenance) | ✅ (byte-identical) | ✅ `validation/perceptable-showcase-v0.html` (31/31) |
| World tiles | ✅ | ✅ | ✅ | ✅ | n/a (tiles aren't runtime-mutable) | ✅ reactive compound and Perceptable Map gates |

See `CYCLOPS-HANDOFF.md` for the current debt register (what's intentionally
out of scope vs. what's a real known gap) and the authoritative inventory of
current browser validation gates. The concise runtime→authoring truth is kept in
`PLAY-ENGINE-AUTHORING-CAPABILITY-MATRIX.md`.

## Toolkit 3D (agent-made 3D games)

The Play Engine can be used as a toolkit by a team of agents that make a 3D game in their own folder and never edit
the engine. Design: `docs/superpowers/specs/2026-11-05-play-toolkit-3d-starter-design.md`; the record of the two
fresh-agent dry runs: `docs/toolkit-3d-dry-run.md` (repo root). Everything is data or a trusted team file in the
game folder, and the engine stays one World with the space seam.

| Piece | What | Where |
|---|---|---|
| G1 game systems | `engine.addSystem({ id, update(dt, ctx) })`, run after `world.update` and before world moments | `src/engine/Engine.js` |
| G2 Play Kit in 3D | kit sections on geometry maps; metres; `towards` uses `space.moveTo`; `edge` spawns (G5) | `src/content/playKit.js` (`checkKit(…, { space: 'geometry' })`) |
| G3 health and damage | `health`, `damage` / `heal` effects, `DESTROYED`, `kit:destroyed`, `cooldown`, `range`, nearest selector | `src/content/playKit.js`, `src/action/ActionSystem.js` |
| G4 act on a clicked thing | default verb, walks into range first; per-unit verbs with `by: [kind…]` | `src/match/seatView.js`, `src/interaction/InteractionSystem.js` |
| Kit things as bodies | kit things are GeometrySpace bodies; `ARRIVED` / `BLOCKED` outcomes, bounds | `src/space/GeometrySpace.js`, `src/space/TileSpace.js` |
| G6/G7 roster, seats, matches | roster with `respawn`, seats, stepped / real clocks, action log, replay | `src/match/Match.js`, `clock.js`, `log.js` |
| G9 HUD hook | `hud.js` items and kit counters in `look()` | `src/match/hud.js` |
| Browser view | `match3d.html?host=…&watch=…` or `&seat=…` | `match3d.html`, `src/match/match3dPage.js` |
| G7 match host | loopback HTTP: `/join /look /act /leave /stop`, `/watch`, `/log`; detached, exits when the match ends | `lounge/match-host.mjs` |
| G8 the door | `base arena-3d --to`, `match start|join|look|act|leave|stop`, `lounge_match_*` MCP tools | `lounge/cyclops-play-lounge.mjs`, `lounge/door.json`, `lounge/DOOR-CONTRACT.md` §11 |
| G10 starter base | the folder a team copies: `game.json`, `systems/`, `hud.js`, `test/`, `play/seat-loop.mjs`, README for agents | `lounge/bases/arena-3d/` |

Rules that hold: a seat sees only its `look` (screen pixels, names, health fractions, verbs, HUD), never world
coordinates, acts at no more than one action per 150 ms and commands only its own unit; `/watch` (world coordinates)
needs the separate watch token. The same seed, kit, team files and actions give the same match (the log carries a
hash of the team files). R3 golden replays and the 2D games are untouched; systems are empty by default.

Tests: from `cyclops-play-engine-integrity-v0.1`,
`node --test cyclops-engine/validation/toolkit/*.test.mjs cyclops-engine/validation/space/*.test.mjs`,
`node --test lounge/tests/*.test.mjs` and `node cyclops-engine/validation/geometry/run.mjs`. A game folder tests
itself with `node --test test/*.test.mjs`.
