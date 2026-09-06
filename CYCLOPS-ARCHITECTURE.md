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
  Intent.

**Expression** (never authoritative, always recomputed):
- `src/presentation/PresentationSystem.js` — the central resolver: combines
  a content-authored response, Motion, Infinite Colour influence, and Depth
  into one `PresentationState` per entity per frame/read.
- `src/art/`, `src/color/` — Cyclops Art's Asset model and Infinite Colour's
  OKLCH-based composition library.
- `src/motion/` — MotionClip authoring/registry/playback.
- `src/presentation/DepthSystem.js` — draw order, elevation, shadow.
- `src/presentation/LightSystem.js` — world/screen light influence,
  lightning/flash transient events.
- `src/presentation/ParticleSystem.js` — pooled, transient particle
  emitters/bursts.
- `src/surface/`, `src/presentation/ReflectionSystem.js` — Surface
  definitions and the Reflection runtime that re-expresses existing
  presentation over a reflective Surface.
- `src/audio/` — AudioAsset/AudioDefinition/AudioEffect content model,
  AudioRegistry, and AudioSystem (Web Audio voices/buses).

**Composition**:
- `src/scene/` — SceneDefinition (authored bindings), SceneRegistry, and
  SceneSystem (the runtime that binds one CAUSE to several systems'
  existing APIs).

**Authoring**:
- `src/map/` — Cyclops Map's own composition root (`main.js`), undo/redo
  (`CommandHistory.js`/`commands.js`), input (`EditorInput.js`), PLAY/STOP
  (`PlayMode.js`), and UI (`ui/Palette.js`, `ui/Inspector.js`,
  `ui/ScenePanel.js`, `ui/Chrome.js`).
- `src/content/MapSerializer.js`, `src/map/MapStorage.js` — the
  World ⇄ MapData round trip and its localStorage/file persistence.
- `src/content/ContentRegistry.js` and every `src/content/*Seed.js` file —
  registered, placeable content definitions.

**Meaning**:
- `src/observation/ObservationSystem.js` — the semantic event bus. Nothing
  else in the engine is allowed to be the "record of what happened."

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
```

## The clocks that actually exist

Cyclops does not have one universal clock — it has a small number of real,
independent ones, and every system above is explicit about which one drives
it:

1. **Simulation / fixed-step** (`src/engine/GameLoop.js`'s sim tick,
   `Engine.update`) — World mutation: movement, interaction, effects. This
   is the only clock authoritative state moves on.
2. **Presentation / render** (`requestAnimationFrame`, driving
   `PresentationSystem.update`, `DepthSystem`, `LightSystem`,
   `ParticleSystem.update`, `ReflectionSystem.update`, `SceneSystem.update`,
   `AudioSystem.update`, and `CanvasRenderer.renderFrame`) — every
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

## The AUTHOR → SAVE → RELOAD → PLAY → STOP round-trip contract

`src/content/MapSerializer.js` is the ONE place a live `World` and a plain
JSON `MapData` meet. The contract, unchanged in shape since Cyclops Map v0.1
but repaired in substance this milestone:

- `serializeWorld(world)` saves tile kinds, and per entity: its
  `definition` id, `id`, `position`, `initialState`, and
  `definition.extractParams?.(entity)` — an OPTIONAL, per-definition hook
  that captures whatever INSTANCE-level state that definition's `create()`
  can't invent on its own. `MapSerializer` itself never special-cases any
  one content type here — the hook is what stays generic.
- `buildWorldFromMapData(mapData)` rebuilds a fresh `World`+`Player` by
  calling `definition.create(position, id, params)` for every saved entry.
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
proven, not assumed: `test_map.js`/`test_map_surface.js`/
`test_scene_integration.js` all include a byte-identical-editor-World-before-
and-after-Play assertion.

## ONE CAUSE → MANY EXPRESSIONS (bind the cause, let systems propagate)

A Scene binding fires ONE named `event` into however many DIRECT
`responses` are authored for it (`{system, ...opaque per-system fields}`).
`SceneSystem._dispatchResponse` is the only place a response's `system`
field is interpreted, and it always calls into that system's own
already-existing public trigger API — `lightSystem.fireLightning`,
`particleSystem.triggerBurst`, `presentationSystem.fireResponse`/
`playMotion`, `reflectionSystem.triggerDisturbance`,
`audioSystem.trigger`/`startLoop`. This file never calculates light, never
animates, never plays a sound directly.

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
  automated COUNT test (not just a single-fire test): triggering the same
  cause 10 times through a real `SceneSystem` produces exactly 10 semantic
  Observations — see `test_integrity_stress.js`, part A.
- **Observation stays cheap regardless of subscriber count** —
  `ObservationSystem` is a `Set` of callbacks plus a small bounded ring
  buffer (`RECENT_BUFFER_SIZE = 24`); `emit()` does not degrade with zero,
  one, or several subscribers. Verified under stress: 500 rapid emits leave
  the recent buffer at exactly its cap, never growing (`test_integrity_stress.js`,
  part B).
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
  never a freeze) — verified with 40 rapid triggers in one tick
  (`test_integrity_stress.js`, part C).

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

## Ownership matrix (who starts it / who owns its lifetime / who stops it)

| Transient state | Started by | Owned/tracked by | Stopped by |
|---|---|---|---|
| A Scene-triggered AudioEffect Voice | `SceneSystem._dispatchAudio` | `AudioSystem._voices`, tagged `owner: sceneInstance` | `SceneSystem.exit()`/`reset()` → `audioSystem.stopAllForOwner(instance)` |
| A Scene environment ambient loop | `SceneSystem._applyEnvironment` (on enter) | `AudioSystem._voices` + `_activeLoopsByKey`, tagged by owner | Same `stopAllForOwner` call on exit |
| A local (non-Scene) one-shot Voice (e.g. Tree impact) | `PresentationSystem`'s own `visual.audio` response dispatch | `AudioSystem._voices`, untagged/global owner | Plays to completion, or stolen under voice-budget pressure |
| A Scene-triggered particle burst | `SceneSystem._dispatchParticles` → `particleSystem.triggerBurst` | `ParticleSystem._burstRuntimes` | Self-expires (`burstFired && activeCount===0`); never Scene's job to track |
| A continuous placed Emitter | Its own placed Entity + `ParticleSystem` reading `entity.state` | `ParticleSystem._placedRuntimes`, keyed by `sourceEntityId` | Entity's own `state` toggled `'OFF'`, or the runtime World being discarded on STOP |
| A Reflection frame's resolved sources | `ReflectionSystem.update()` (every render frame) | `ReflectionSystem._lastFrame` (recomputed, replaced wholesale each frame) | Nothing to "stop" — it's recomputed, never accumulated |
| A Scene binding's cooldown timestamp | First successful `triggerEvent` for that binding | `SceneSystem.instance.cooldowns` (a `Map`, keyed by the binding object) | Discarded wholesale on `exit()`/`reset()` — never persisted |
| A Play session's whole system stack | `PlayMode.start()` | `PlayMode`'s own fields (`this.world`/`this.audio`/etc.) | `PlayMode.stop()` — every field explicitly disposed/nulled |

The worked example the spec itself calls out — Scene triggers an
AudioEffect, Audio owns the resulting Voices' runtime lifetime, Scene exit
provides owner-based cancellation, Audio performs the actual node
stop/disconnect — is the `SceneSystem`/`AudioSystem` row above, verified
under stress this milestone (`test_integrity_stress.js` part G: exiting a
Scene mid-flight of a layered Thunder effect's still-scheduled body/tail
layers correctly cancels them; they never start after exit).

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
`mechanicalEye.assetId/assemblyId/role` metadata identifies the composition but
has no runtime system behind it. The saved Map is the reusable v1 asset format.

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

Far-Side Maintenance / Delivery v1 extends the real processed-cargo,
controller, access-gate and inspection-trolley composition without another
runtime owner. One finite Move Network carries the concrete causal
progression:

```
cargo install -> gate open -> trolley cross -> gate close
              -> approach from committed World position
              -> explicit service -> ordinary domain responses
              -> blocked return -> reinstall/reopen -> return
```

The relay is a nine-child Compound for arrangement only. Its children remain
ordinary renderable parts, one Surface and one Point Light. Scene names each
cause; Motion owns the approach and relay actuator playheads; Spatial Commit
owns the traveller's disposable current World position; Manaic routes the one
service Impulse; LightSystem, ReflectionSystem/Surface, ParticleSystem and
CanvasRenderer retain interpretation and pixel ownership. Arrival is not work,
gate closure does not invalidate already-reached local work, and service resume
continues the existing `ambient` playhead without emitting a second Impulse.

No access flag, capability, objective, area, condition evaluation, pathfinding,
collision or durable task result exists in World or MapData. The current Move
and its explicit links are the entire concrete availability truth. PLAY owns
that progression and STOP discards it with byte-identical authored restoration.
`validation/far-side-maintenance-v1.html` is the focused 63-check proof; the
complete browser suite at that milestone was 1512/1512 across 36 pages.

Calibrated Sample Return v1 then proves a completed work cause can make one
ordinary authored world thing available without runtime spawning. The sample
is one three-child Compound whose ordinary body, Surface shell and Point Light
core exist once in World. A looping ambient Motion with `visible:false`
withholds Presentation at PLAY start; LightSystem independently omits that
invisible core. Successful service completion replaces the ambient slot with a
bounded reveal. A repeated completion can replay the reveal but cannot create
another identity because no runtime creation path exists.

Pickup establishes existing translation-follow relationships to the existing
trolley. Spatial Commit advances the carrier and followers together through
interruption/resume; the existing Move links keep the return unavailable until
the real cargo/controller reopens the gate. Receiver arrival changes nothing.
Explicit handoff releases the relationships, retains the sample in World and
routes one Manaic impulse to the existing receiver's Light and Surface owners.
Scene owns names/conduction, Motion owns performance, Spatial Commit owns
disposable position/follow state, and the domain systems own expression.

No sample, item, spawn, inventory, crafting, production, exactly-once,
availability, capability, ownership or persistent-object system exists. The
finite Move progression and the fact that one authored identity can only be
revealed are sufficient local semantics. Focused validation is 60/60; the
complete current browser suite is 1572/1572 across 37 pages.

| System | Author (Map UI) | Save | Load | Play | Stop clean | Tested |
|---|---|---|---|---|---|---|
| Entity position/state (all types) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ `test_map.js` |
| Ground Item (itemId/amount) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ `test_map.js` |
| Point Light (position/state/colorInfluence/intensity/range; deeper fields preserved) | ✅ (registry/data-backed Inspector) | ✅ | ✅ | ✅ (real LightSystem falloff) | ✅ | ✅ `validation/campfire-map-composition.html` + historical `test_integrity_roundtrip.js` |
| Emitter preset (definitionId/depth) | placement only, no live fields | ✅ | ✅ | ✅ | ✅ | ✅ `test_particle_integration.js` |
| Surface / Reflection (identity/position/state/reflectivity/roughness/reflectionOpacity/distortionAmplitude/imageReflection; structured base colour preserved) | ✅ | ✅ | ✅ | ✅ (real bounded ReflectionSystem sources + Light response) | ✅ | ✅ `validation/reflection-map-authoring.html` + `validation/campfire-map-composition.html` + historical `test_map_surface.js` |
| Motion (authored clips) | authored via Motion tool, not Map Inspector | ✅ (id reference only) | ✅ | ✅ | ✅ | ✅ `test_motion.js` |
| Audio Source instance (loop definition/gain/state/position) | ✅ (registry-backed Inspector) | ✅ | ✅ | ✅ (real spatial Voice) | ✅ (AudioContext disposed; authored World unchanged) | ✅ `validation/audio-map-authoring.html` |
| AudioAsset/Definition/Effect content | code-authored, not Map-authored | n/a | n/a | ✅ | ✅ | historical `test_audio_integration.js` record |
| Scene bindings (event/cooldown/responses) | ✅ (ScenePanel, this milestone) | ✅ (this milestone) | ✅ (this milestone) | ✅ | ✅ (runtime cooldowns/trace never written back) | ✅ `test_scene_binding_authoring.js` |
| Scene environment (ambient light/emitter/audio) | id-list only, authored in `sceneSeed.js`, not the Map UI | ✅ (as part of sceneDefinition when overridden) | ✅ | ✅ | ✅ | ✅ `test_scene_integration.js` |
| Mechanical Eye v1 composition (8 geometry/Surface parts + Point Light + 6 performances) | ✅ (ordinary Map placement + existing Surface/Scene controls; definitions/clips are registered content) | ✅ | ✅ | ✅ (real Motion/Light/Reflection/Scene stack) | ✅ (byte-identical) | ✅ `validation/mechanical-eye-production.html` (25/25) |
| FAIR Infinity v1 (24 segments + Surface core + Point Light + 4 performances) | ✅ (saved Map + existing Surface/Scene controls) | ✅ | ✅ | ✅ | ✅ (byte-identical) | ✅ `validation/fair-infinity-production.html` (23/23) |
| RANDOM Spiral v1 (28 segments + Surface core + Point Light + 4 performances) | ✅ (saved Map + existing Surface/Scene controls) | ✅ | ✅ | ✅ | ✅ (byte-identical) | ✅ `validation/random-spiral-production.html` (23/23) + family proof (11/11) |
| Compound composition v1 (named anchor + ordinary child refs/local offsets) | ✅ (registry-backed palette; select/move as one; child Inspector remains normal) | ✅ | ✅ | ✅ (metadata clone; systems still consume children) | ✅ (byte-identical) | ✅ `validation/compound-composition.html` (50/50 across Eye/FAIR/RANDOM) |
| Far-Side Maintenance / Delivery v1 (real gate enables explicit relay work) | ✅ (ordinary Compound/Scene/Move controls) | ✅ | ✅ | ✅ (Motion/Spatial Commit/Manaic/domain owners) | ✅ (byte-identical) | ✅ `validation/far-side-maintenance-v1.html` (63/63); complete suite 1512/1512 |
| Calibrated Sample Return v1 (successful work reveals one stable ordinary sample) | ✅ (Compound/Surface/Light/Scene/Move controls) | ✅ | ✅ | ✅ (withhold/reveal/follow/commit/handoff through existing owners) | ✅ (byte-identical) | ✅ `validation/calibrated-sample-return-v1.html` (60/60); complete suite 1572/1572 |
| World tiles | ✅ | ✅ | ✅ | ✅ | n/a (tiles aren't runtime-mutable) | ✅ `test_map.js` |

See `CYCLOPS-HANDOFF.md` for the current debt register (what's
intentionally out of scope vs. what's a real known gap) and exact commands
to re-run every test above yourself.
