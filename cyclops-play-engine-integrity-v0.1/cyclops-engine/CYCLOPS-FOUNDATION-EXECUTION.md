# Cyclops Foundation Execution Record

This is the compact recovery record for the dependency-ordered foundation
work begun on 2026-09-05. The canonical execution specification is
`/home/tom/Desktop/distilled-new..txt`. `Mega-Don-raw.txt` is historical
source material only and has not been used as an implementation authority.
Source and executable validation remain authoritative over this record.

## Repository reality audit

- The project is plain browser ES modules with no build step.
- World owns entities, tiles, timers, Scene/compound identity, and authored
  Map data. Runtime expression state stays in presentation systems.
- `GameLoop` uses a fixed 1/60 simulation step, a five-substep ceiling, a
  0.25-second frame clamp, and requestAnimationFrame rendering.
- `CanvasRenderer` plus `Camera` is the shared Play Engine/ZiloPlayer output
  path. ZiloPlayer is a thin consumer of the same World and presentation
  owners, not a second engine.
- Particle, local Canvas2D reflection, Point Light, Surface, Motion, Scene,
  Observation, Audio, compound composition, save/load, Play/Stop, and the
  three Cyclops-native mechanisms already existed before this execution.
- The real packaged starting baseline was 223/223 checked behaviours. Four
  older integration pages are visual harnesses rather than assertion suites.
- Reflection began this execution as a bounded local Surface echo. The
  canonical planar reflected-camera/current-world render path is now also
  implemented and promoted without replacing that compatible local response.
- Direct/grid movement now owns one canonical, source-independent commit
  occurrence for successful semantic moves. The Eye's established
  Motion/Scene performances remain intact and an optional semantic performer
  can now resolve current meaning across three bounded expression channels.

## Reality-resolved phase order

1. Particle System V0 — close the missing definition-authoring,
   deterministic-preview, interchange, pressure-metric, and product-parity
   seams around the existing runtime. **PROMOTED.**
2. Reflection System V0 — add only the missing planar reflected-view semantic
   path while preserving the existing ReflectionSystem owner. **PROMOTED.**
3. Manaic V0 — reuse EventBus, `World.entitiesNear`, and existing system
   APIs; introduce no second meaning/event system. **PROMOTED.**
4. Light Response V0 — merged into the Manaic slice because the canonical
   gate requires two independent real receptors. **PROMOTED.**
5. Surface Response V0 — add only the smallest receptor behaviour the
   existing combined Surface/Reflection owner can express honestly.
   **PROMOTED.**
6. Influence V0 — extract shared temporary-contribution resolution only after
   both real receptors prove the duplicated need. **PROMOTED.**
7. Manaic Propagation V0. **PROMOTED.**
8. Movement Source V0 and its one meaningful COMMIT event. **PROMOTED.**
9. Reactive World Compound Proof V0. **PROMOTED.**
10. Perceptable-facing showcase through existing generic capabilities.
    **PROMOTED.**
11. Eye Semantic Performance V0 — add only the optional meaning→performance
    resolver missing above the established Eye Motion path. **PROMOTED.**

## Particle System V0 — promoted 2026-09-05

### Smallest semantic delta

- Added a compact Particle Definition panel inside Cyclops Map for bounded
  point bursts: label, burst count, lifetime/speed/angle/size ranges,
  structured Infinite Colour base, and controlled preview seed.
- Added `particleDefinitions` to the existing MapData boundary and World
  authored state. Definitions use the current normalization/runtime shape;
  no alternate asset format exists.
- Added ordinary `emitter-custom` placement and a registry-backed definition
  selector. Constituents remain normal entities; live particles remain
  identity-free pooled expression records.
- Preview uses the real `ParticleSystem` and `CanvasRenderer`; Play Engine and
  ZiloPlayer load the same MapData definitions and produce matching seeded
  samples.
- Runtime randomness remains normal by default. A seed is opt-in for preview,
  tests, and controlled production replay.
- Capacity overflow still drops only particle decoration, now with visible
  dropped-spawn metrics and emitter provenance.
- The active authored registry is replaced on map load/undo so stale assets
  from a prior map cannot appear as valid current-map references.

### Files

Core changes are in `src/particles/SeededRandom.js`,
`src/particles/EmitterDefinition.js`, `src/particles/EmitterRegistry.js`,
`src/presentation/ParticleSystem.js`, `src/world/World.js`,
`src/content/MapSerializer.js`, `src/content/entities.js`,
`src/map/commands.js`, `src/map/ui/ParticlePanel.js`,
`src/map/ui/Inspector.js`, `src/map/main.js`, `src/map/PlayMode.js`,
`src/zilo/ZiloCyclopsDisplay.js`, and `src/ui/DebugOverlay.js`.

### Proof

- `validation/particle-authoring.html`: 21/21, zero failures.
- Existing packaged regression: 223/223, zero failures.
- Current checked total: **244/244**.
- Real path proved: author → edit → undo/redo → save/localStorage → page
  reload → Play → seeded ParticleSystem execution → ZiloPlayer interchange
  and semantic parity → Stop → byte-identical authored MapData.
- Two production animation checks were made deterministic at an exact Motion
  playhead because parallel hidden tabs can delay wall-clock timers. No test
  threshold or production behaviour was weakened.

### Deliberately still out of scope

No particle collision/physics, GPU path, VFX graph, sub-emitter graph, per-
particle identity/event subscription, or adaptive quality system was added.

## Reflection System V0 — promoted 2026-09-05

### Smallest semantic delta

- Added optional `planarReflection` authored state to an ordinary Surface.
  Its current transform defines one horizontal, one-sided reflection plane;
  no second reflection entity, world, simulation, or authored camera exists.
- `Camera` can derive a transient reflected view. `CanvasRenderer` renders the
  same current World at the same presentation moment through its normal world
  path into one renderer-owned, bounded target, then clips that target into
  the normal depth-sorted Surface contribution. ReflectionSystem continues to
  own interpretation and provenance; CanvasRenderer owns pixels/resources.
- The reflected pass reads current Motion/Presentation, Light, structured
  Surface colour, depth/occlusion, and the same live Particle pool. It cannot
  recurse and never advances simulation a second time.
- Failure to allocate/use the target drops reflection decoration only and
  leaves a valid base Surface. V0 deterministically permits one active planar
  view, skips the non-reflective side, caps targets at 1024×768, and reports
  target resolution, failure state, candidates, active views, and render cost.
- Map exposes one capability checkbox through existing Surface command
  history. Save/load carries only authored capability and transform; derived
  cameras/targets are transient and released on Stop. ZiloPlayer consumes the
  same MapData and exact ReflectionSystem/CanvasRenderer path while retaining
  its 987×610 logical display.

### Files

Core changes are in `src/rendering/Camera.js`,
`src/rendering/CanvasRenderer.js`, `src/presentation/DepthSystem.js`,
`src/presentation/ParticleSystem.js`,
`src/presentation/ReflectionSystem.js`,
`src/surface/SurfaceDefinition.js`, `src/content/surfaceSeed.js`,
`src/map/ui/Inspector.js`, `src/map/PlayMode.js`,
`src/zilo/ZiloCyclopsDisplay.js`, and `src/ui/DebugOverlay.js`.

### Proof

- `validation/reflection-v0.html`: 24/24, zero failures.
- Particle V0 gate: 21/21, zero failures.
- Existing packaged regression: 223/223, zero failures.
- Current checked total: **268/268**.
- Real path proved: author → edit → undo/redo → save/localStorage → page
  reload → Play → same-World derived view with current Motion/Particles/Light
  → target failure fallback/provenance/budget → ZiloPlayer parity → Stop →
  byte-identical authored MapData.

### Deliberately still out of scope

No ray tracing, PBR, refraction/caustics, recursive reflection, multi-mirror
scheduler, authored reflection camera, second simulation, or user-facing
quality menu was added. Rotated reflection planes remain unsupported in V0.

## Manaic V0 + Light Response V0 — promoted 2026-09-05

### Smallest semantic delta

- A completed real `mine` Action now emits one source-independent
  `world:impact` record containing position, normalized direction, magnitude,
  source, target, and interaction context. The event is valid with no Manaic
  definition or subscriber; Rock's existing local shake/tint remains its one
  direct response and does not duplicate environmental Particles or Light.
- Optional Map-authored Manaic rules translate that event into one bounded
  `impact` Impulse. Radius derives from normalized magnitude and its profile;
  routing uses the existing `World.entitiesNear` query and the canonical
  linear `magnitude * (1 - distance / radius)` attenuation.
- Manaic calls only explicit response APIs. ParticleSystem clones the authored
  burst into a temporary runtime, scales its supported speed input, and aligns
  the authored angular spread to Impulse direction. LightSystem owns one
  retrigger-by-replacement, decaying intensity/colour overlay per opted-in
  Light. Neither authored Particle nor Light truth is mutated.
- Reflection receives no Manaic callback. Its existing current-World view
  naturally shows the live Particle and Light result. Missing Particle assets
  and Light response failures are isolated from sibling response domains.
- Cyclops Map adds one compact Manaic panel plus three Point Light response
  fields using existing command history. Preview creates a labelled preview
  Impulse at selection/view centre without faking `world:impact`. MapData saves
  rules/capabilities only. Play, the standalone runtime, Living Scene, and
  ZiloPlayer compose the same Manaic/Particle/Light owners.
- F3/debug and public inspection expose source event, Impulse extent,
  receivers, local strengths, query cost, response provenance, and active
  Light overlay provenance.

### Files

Core changes are in `src/manaic/ManaicDefinition.js`,
`src/manaic/ManaicSystem.js`, `src/action/ActionSystem.js`,
`src/content/interactions.js`, `src/presentation/ParticleSystem.js`,
`src/presentation/LightSystem.js`, `src/content/entities.js`,
`src/content/MapSerializer.js`, `src/map/commands.js`,
`src/map/ui/ManaicPanel.js`, `src/map/ui/Inspector.js`,
`src/map/main.js`, `src/map/PlayMode.js`, `src/main.js`,
`src/scene/main.js`, `src/zilo/ZiloCyclopsDisplay.js`, and
`src/ui/DebugOverlay.js`.

### Proof

- `validation/manaic-v0.html`: 34/34, zero failures.
- Reflection V0 gate: 24/24, zero failures.
- Particle V0 gate: 21/21, zero failures.
- Existing packaged regression: 223/223, zero failures; all four legacy
  visual integration harnesses still load and render cleanly.
- Current checked total: **302/302**.
- Real path proved: author → edit → undo/redo → save/localStorage → page
  reload → preview → Play → real Mine/ImpactEvent → spatial Impulse →
  independent Particle + Light response → emergent Reflection → failure
  isolation/provenance → ZiloPlayer semantic parity → Stop → byte-identical
  authored MapData. Legacy content without Manaic rules stays inert while the
  underlying real event still occurs.

### Deliberately still out of scope

No general event taxonomy, propagation graph, response curves, accumulation,
Manaic rendering, direct Reflection binding, Particle count rewriting,
Surface response, generic Influence resolver, or new gameplay source was
added.

## Surface Response V0 — promoted 2026-09-05

### Smallest semantic delta

- Reused the repository's existing combined Surface/Reflection runtime owner;
  no second material system or renderer path was introduced. An ordinary
  Surface may explicitly opt into one `impact` response over the already-real
  `reflectivity` scalar. The repository has no scalar emission model, so no
  fake emission control was added.
- Manaic supplies only Impulse delivery and attenuated receiver strength.
  ReflectionSystem owns the temporary per-Surface contribution, its linear
  lifetime, replace-on-retrigger rule, supported-property validation, final
  material interpretation, and provenance. CanvasRenderer still owns pixels.
- The expressed value is recomputed from the current authored base plus the
  current contribution. Editing the base while a response is live takes
  effect immediately; expiry removes runtime state rather than restoring an
  old value. Shared SurfaceDefinitions remain isolated per placed entity.
- Map exposes only enable, peak contribution, and duration alongside a
  read-only `base + temporary = expressed` trace. Existing command history
  and MapData persist response configuration only; active age/contribution and
  expressed values never serialize.
- Play, standalone, Living Scene, and ZiloPlayer construct the same owner
  stack. Reflection observes the current expressed Surface through its normal
  material/current-World route; extra reflected renders do not duplicate or
  advance the response.

### Files

Core changes are in `src/content/surfaceSeed.js`,
`src/presentation/ReflectionSystem.js`, `src/manaic/ManaicSystem.js`,
`src/map/ui/Inspector.js`, `src/map/main.js`, `src/map/PlayMode.js`,
`src/main.js`, `src/scene/main.js`, and
`src/zilo/ZiloCyclopsDisplay.js`.

### Proof

- `validation/surface-response-v0.html`: 25/25, zero failures.
- Manaic V0 remains 34/34, Reflection V0 remains 24/24, Particle V0 remains
  21/21, and the prior packaged regression remains 223/223.
- Current checked total: **327/327**; all four legacy visual integration
  harnesses still load cleanly.
- Real path proved: author → edit → undo/redo → preview → save/reload → Play →
  real Mine/ImpactEvent → Manaic delivery → independent Surface + Particle
  response → current planar Reflection → ZiloPlayer parity → Stop → byte-
  identical authored MapData.

### Deliberately still out of scope

No emission property, material graph, second Surface system, generic response
curve, persisted runtime influence, or Manaic-owned material calculation was
added.

## Influence V0 — promoted 2026-09-05

### Smallest semantic delta

- Added one runtime-only `ScalarInfluenceTarget`: current base plus zero or
  more identified scalar contributions, resolved additively in stable id
  order. It supports set/update/remove/clear, rejects invalid contributions,
  permits signed values, and exposes cheap counts. It has no clock, clamp,
  authoring UI, persistence, or Light/Surface/Manaic property knowledge.
- Migrated Light's promoted response without changing its observable formula:
  Light maps the pulse to an additive scalar, the shared target resolves it,
  then Light applies its own non-negative interpretation and Presentation
  brightness. Light still owns pulse timing, colour, and retriggering.
- Migrated Surface's promoted reflectivity response onto the same resolver.
  Surface still owns supported-property validation, pulse timing,
  replace-on-retrigger semantics, and the [0,1] material clamp.
- Both Map traces now show current base, contribution total, generic result,
  final domain result, active count, and remaining domain-owned lifetime.
  Influence gains shared inspection but no user-facing authoring surface.

### Files

Core changes are in `src/influence/ScalarInfluenceTarget.js`,
`src/presentation/LightSystem.js`, `src/presentation/ReflectionSystem.js`,
`src/map/ui/Inspector.js`, and `src/map/main.js`. Runtime entry-point version
links were advanced so every real product path loads the migrated owners.

### Proof

- `validation/influence-v0.html`: 22/22, zero failures.
- Surface Response remains 25/25, Manaic remains 34/34, Reflection remains
  24/24, Particle remains 21/21, and the prior package remains 223/223.
- Current checked total: **349/349**; all four visual harnesses load cleanly.
- The gate covers zero/one/multiple/order-independent contributions,
  independent removal, live base, invalid/signed values, metrics, domain-
  neutral source, Light/Surface migration, generic-vs-domain inspection,
  MapData exclusion, real Play, Zilo parity, and clean Stop.

### Deliberately still out of scope

No vector/colour/transform influence, timelines, priorities, blend modes,
generic authoring UI, persistence, cache/dirty scheduling, or speculative
consumer was added.

## Manaic Propagation V0 — promoted 2026-09-05

### Smallest semantic delta

- Extended the existing Manaic Impulse profile with one delivery semantic:
  `instant` (the backward-compatible default) or `propagating`, with a
  positive finite speed only for the latter. Radius, magnitude, source event,
  and distance falloff keep their promoted meanings.
- A propagating Impulse is one bounded, long-lived Manaic record. Its radial
  wavefront is derived from authored speed and render-clock elapsed time.
  Static V0 receiver identity, position, and distance are snapshotted once;
  current response capability/configuration is resolved safely at arrival.
  Deleted, disabled, invalid, or failing receivers cannot block siblings.
- Manaic owns only when delivery occurs. Distance-zero Particle delivery and
  later Light/Surface arrivals still call the same domain APIs. Multiple
  waves coexist up to a global 16-instance cap with deterministic drop-new
  degradation; source EventBus truth remains unaffected.
- Light and Surface retain legacy instant retrigger-by-replacement, while
  separate propagating Impulses receive separate contribution identities.
  Their existing `ScalarInfluenceTarget`s resolve overlap; ParticleSystem
  continues to own its own pool/budget. No response simulation moved into
  Manaic.
- Map adds delivery mode and speed to the existing Manaic panel, plus a live
  text trace. CanvasRenderer can draw an editor-only ring and receiver marks
  from read-only inspection data. Gameplay and ZiloPlayer never call that
  debug overlay.
- Authored profile settings round-trip through normal MapData; active waves,
  reached/delivered state, and debug visuals do not. Every real render path
  advances Manaic before response owners. Stop/reset destroys pending waves
  and prevents late arrival. ZiloPlayer derives the same ordering from the
  same saved profile and geometry.

### Files

Core changes are in `src/manaic/ManaicDefinition.js`,
`src/manaic/ManaicSystem.js`, `src/presentation/LightSystem.js`,
`src/presentation/ReflectionSystem.js`, `src/map/ui/ManaicPanel.js`,
`src/rendering/CanvasRenderer.js`, `src/content/MapSerializer.js`,
`src/map/main.js`, `src/map/PlayMode.js`, `src/main.js`,
`src/scene/main.js`, and `src/zilo/ZiloCyclopsDisplay.js`.

### Proof

- `validation/manaic-propagation-v0.html`: 33/33, zero failures.
- Influence remains 22/22, Surface Response 25/25, Manaic 34/34,
  Reflection 24/24, Particle 21/21, and the prior packaged regression
  223/223.
- Current checked total: **382/382**; all four legacy visual integration
  harnesses load with zero browser errors.
- The gate proves legacy instant delivery, real profile authoring and
  undo/redo, save/reload, deterministic near/far arrival, no early or repeat
  delivery, unchanged falloff, speed/strength independence, live response at
  arrival, safe deletion/failure, multi-wave/domain overlap, Particle budget,
  global wave budget, editor-only debug, completion cleanup, Reflection
  observation without advancement, Play/Zilo parity, and byte-identical Stop.

### Deliberately still out of scope

No moving-receiver crossing semantics, propagation graph, surface transport,
wave collision/merge/reflection/refraction, physics, special time controls,
saved in-flight session state, or product-visible Manaic wave was added.

## Movement Source V0 — promoted 2026-09-05

### Smallest semantic delta

- Kept the existing direct/grid `MovementSystem` as the sole owner of
  position change. A caller may request one semantic commit, but Movement
  emits `movement:committed` only after the entity really moved and reached
  the accepted target. Raw input, Intent, zero-distance, blocked, cancelled,
  and interaction-approach movement stay silent.
- The commit is source-independent data: stable id, movement id/type, actor,
  final position, magnitude, and commit time. It is valid without Manaic.
  Movement retains only a bounded 16-entry inspection trace.
- Map's existing Manaic panel may bind its ordinary profile to the commit.
  Manaic preserves binding/profile/movement provenance and continues to own
  only Impulse translation and delivery. No Particle, Light, Surface, Audio,
  camera, or presentation field was added to movement.
- Play and ZiloPlayer use the same real Engine/Movement owner for authored
  MapData. Stop clears pending/recent runtime state by rebuilding/discarding
  the session; authored content never stores a commit.

### Proof

- `validation/movement-source-v0.html`: 24/24, zero failures.
- All prior 382 checks remain green: **406/406** total.
- The gate covers authoring/undo/redo/save/reload, source independence,
  negative commit cases, one successful commit, complete provenance,
  propagation and domain response, failure isolation, clean Stop, and exact
  Play/ZiloPlayer semantic parity.

### Deliberately still out of scope

No pathfinder, movement-effect bundle, camera shake, audio binding, general
movement taxonomy, velocity/physics event stream, or per-frame movement
Observation was added.

## Reactive World Compound Proof V0 — promoted 2026-09-05

### Smallest semantic delta

- Added no new runtime subsystem. The checked-in
  `src/content/seed/reactive-world-compound-v0.map.json` is one normally
  authored MapData composition: direct Movement → one commit → one bounded
  propagating Impulse → independent Particle, Light, Surface/Influence, and
  current-world Reflection, alongside the existing Mechanical Eye Scene.
- F3 inspection now begins at the Movement commit and carries the real
  semantic event/profile/Impulse relationship forward. It reads bounded
  owner state and creates no duplicate event or World.
- Play Stop explicitly invokes the existing Particle, Reflection, and
  Presentation reset seams in addition to the already-explicit Manaic and
  Light cleanup before discarding the runtime clone. This changes no owner;
  it makes normal cleanup inspectable and prevents late tails.
- The proof's checked-in Map is byte-for-byte the normal palette/Inspector/
  Particle/Manaic/Scene authoring result. There is no integration script,
  compound renderer, or special response owner.

### Proof

- `validation/reactive-world-compound-v0.html`: 34/34, zero failures.
- All prior 406 checks remain green: **440/440** total.
- The gate proves normal creation, undo/redo, save/reload, one real movement
  cause, ordered near/far propagation, simultaneous independent domains,
  shared-material isolation, non-destructive Influence, current-world planar
  Reflection, bounded cost, local failure, explicit cleanup, byte-identical
  Stop, and exact ZiloPlayer parity.

### Deliberately still out of scope

No compound response logic, Perceptable game rules, camera response, audio
response domain, moving-receiver propagation, or new visual subsystem was
added.

## Perceptable Reactive-World Showcase V0 — promoted 2026-09-05

### Smallest semantic delta

- Added content and proof only. Normal Map paint strokes make a small calm
  room; normal placement adds a soft Water receiver beside sharper Polished
  Metal and restrained Hearth Stone; ordinary Point Lights use registered
  Infinite Colour influences; one short cyan ParticleDefinition reinforces
  the source action; the existing Mechanical Eye stays quietly alive; and a
  restrained Dark Mirror observes the same current world.
- One real direct move commits immediately at Movement timing. Its optional
  local Manaic tail reaches the near material/light context before the far
  context. Different definitions and response strengths give the same action
  distinct character without changing movement code or hard-coding style in
  any engine owner.
- The saved scene is
  `src/content/seed/perceptable-reactive-world-showcase-v0.map.json`, exactly
  matching the normal authoring result. The showcase deliberately adds no
  Perceptable subsystem, game loop, camera response, new audio response,
  product renderer, or Eye feature.

### Proof

- `validation/perceptable-showcase-v0.html`: 31/31, zero failures.
- All prior 440 checks remain green: **471/471** total.
- Besides semantic/provenance checks, the gate compares ordinary canvas
  regions before and after near/far arrivals, proving the travelling response
  is legible without debug UI. It also covers material contrast, bounded
  locality, optional-domain failure, save/reload, explicit Stop cleanup,
  byte-identical authored truth, and same-MapData ZiloPlayer parity.

### Deliberately still out of scope

No combat, inventory expansion, enemy AI, round rules, DrawPlayer, character
animation system, camera shake, Perceptable-specific renderer, or hard-coded
toy/neon material semantics were added.

## Eye Semantic Performance V0 — promoted 2026-09-05

### Smallest semantic delta

- Added optional Map-authored semantic bindings and Eye performance
  definitions. A real EventBus occurrence or an explicitly labelled preview
  can create a transient runtime performance; state bindings remain present
  only while their source-owned condition is active. Existing Scene events
  and legacy Eye content remain unchanged when the definition is absent.
- Added exactly three earned conflict channels: LOOK, BLINK, and PUPIL. A
  performance contributes only to the channels it authors. Each channel
  resolves priority, newest start time, then stable performance identity;
  unrelated channels coexist.
- `EyePerformanceSystem` owns only binding, runtime presence, channel
  resolution, and bounded diagnostics. It delegates every visual result to
  existing MotionClips through namespaced Presentation slots. It owns no
  renderer, animation format, task truth, queue, or cognition.
- Suppressed performances keep their original start time. When a winner ends,
  fallthrough samples the already-advanced playhead rather than replaying
  delayed expression. Retrigger replaces the same performance instance.
- Cyclops Map exposes a small structured panel on Mechanical Eye selection:
  semantic input, event/state lifetime, duration, channel, registered Motion,
  and priority. Edits use normal command history; preview enters at the
  semantic-input boundary; the trace shows channel → performance → source.
- MapData saves definitions, bindings, priorities, Motion references, and
  authored parameters only. Instances, winners, playheads, and source traces
  remain session state. Play and ZiloPlayer construct the same resolver over
  the same MapData and existing Motion/Presentation owners.

### Proof

- `validation/eye-semantic-performance-v0.html`: 26/26, zero failures.
- All prior 471 checks remain green: **497/497** total. The four legacy visual
  harnesses also boot and render their Light, Particle, Surface/Reflection,
  and Motion scenes cleanly.
- The gate proves legacy Scene→Motion playback, real Action completion input,
  sparse simultaneous channels, priority/tie resolution, inspectable
  suppression, no-expression-debt fallthrough, retriggering, safe invalid
  motion/lifetime handling, authoring/undo/redo/save/reload, Play/Zilo parity,
  and byte-identical Stop restoration.

### Deliberately still out of scope

No general animation layer stack, event queue, performance inheritance,
transition graph, cognition/task system, saved live response, Eye renderer, or
Zilo-specific semantic adapter was added.

## Final ZiloPlayer product merge — promoted 2026-09-05

### Creation and smallest semantic delta

- Corrected the product baseline after the first merge pass: the shipping
  `zilo.html` now starts from the original working DrawPlayer document
  structure itself, and `zilo-style.css` starts with its exact `styles.css`
  and `folder.css`. The earlier reconstructed shell is no longer product
  authority.
- Migrated the original interaction surface behind the existing
  `ZiloLibrary`, `ZiloShuffle`, and `main.js` boundary. File/folder/drop
  intake, duplicates, search, track list, transport, direct volume, likes,
  history, display toggle, mode explanations, and responsive layout preserve
  the working baseline. Required Zilo changes are explicit: product naming,
  RANDOM replacing PURE, honest VIBE, presentation, and fullscreen.
- Kept `ZiloCyclopsDisplay` as one narrow donor adapter; the old monolithic
  custom renderer and duplicate product-local systems remain archived.
- Rebuilt the living room from ordinary Cyclops Surface, Light, Particle,
  Reflection, fixture Entity, Infinite Colour, compound, Scene, and Motion
  language. No original custom renderer or product-local system was copied.
- Creation exposed one precise absence: three available compounds at one
  product stage could not express that only the selected mechanism is present
  without changing authored state. One generic sustained `withheld` visual
  response now supplies Presence Allocation through the existing
  PresentationState read path. No subsystem receives compound-specific logic.
- Successful browser `playing`, not file loading, is the sole traversal/history
  occurrence. It drives the existing Eye semantic or Scene/Motion path; a
  restrained current-time pulse adds expression without audio analysis.

### Proof

- The untouched original source passed its 29 local checks before migration.
- `validation/ziloplayer-integration.html`: 62/62, zero failures.
- `validation/all.html` runs all 21 assertion-bearing browser suites;
  all 465 non-Zilo assertions remain green: **527/527** current total.
- The gate covers the product/library controls, file/folder/drop intake,
  duplicates, search, decoded local-media seek, playback-event meaning,
  previous/next, volume, likes/history, FAIR/RANDOM/VIBE, all three mechanisms,
  Eye channels, room Particles, Light, Reflection, structured colour,
  aspect-preserving 987 × 610 projection, preferences, and clean Stop/restart.
  Browser fullscreen and CLEAN/DEPTH/AMBIENT were also inspected through the
  live final product; all four historical visual harnesses still boot.

### Deliberately still out of scope

No advanced VIBE intelligence, analyser, tempo/energy/mood inference,
copying of retired DrawPlayer runtime systems, cloud library, recommendations,
plugin work, same-anchor layering rewrite, nested compounds, or a general
animation blend stack.

## Source-backed Zilo playback and measured-audio expression — promoted 2026-09-05

### Creation and smallest semantic delta

- At this promotion checkpoint, the user-confirmed DrawPlayer centre-display
  source was the visible renderer inside the preserved product shell and the
  detached Cyclops renderer supplied transparent mechanism output to its
  `WORLD_CONTENT` layer. Later creation slices made the authored room visible
  and migrated one ceiling responsibility without rewriting the source.
- Real playback first earned that transparent composition receptor. Continued
  playback then proved a second narrow absence: the existing Web Audio graph's
  genuine measurements could not reach the authored Cyclops world.
- One cached read-only snapshot now exposes only bounded overall/low/mid/high
  values with 90 ms attack and 520 ms release. It adds no analyser and makes no
  musical inference.
- A creation-local, cadence-bounded bridge translates measured body/detail
  into existing EventBus/Manaic response. Influence/Light and Particles remain
  the response owners; FAIR/RANDOM reuse Scene/Motion and VIBE uses a
  low-priority Eye pupil performance. The trace is capped at twelve records.
- Real playback of the available five-second 44.1 kHz PCM source produced
  non-zero measurements and complete Light/Particle/Eye provenance, then
  returned to neutral after silence. World truth remained byte-identical.

### Proof

- At that promotion gate, `validation/ziloplayer-integration.html`: **86/86**,
  zero failures; `validation/all.html`: **551/551**, zero failures.

### Deliberately still out of scope

No beat/BPM/key detection, mood/genre/emotion inference, spectral visualizer,
audio-reactive UI chrome, advanced VIBE traversal, duplicate audio graph,
general signal framework, or new Cyclops foundation phase was added.

## Current phase

The creation-first foundation remains promoted at **497/497**. The one final
evolving ZiloPlayer is promoted on top of it at **687/687**. Expression
Composition v1 is the first post-seam creation slice: overall/low/mid/high are
authored as selective ambient presence, Surface weight, mechanism structure,
and sparse detail using only existing system owners. Six real stereo sources,
pause settling, seeking, transitions, volume, all three modes, AMBIENT, and
fullscreen were exercised through the shipping local-media path. Track
Transition Performance v1 is the next creation slice: every real selection
reason conducts a short SETTLE → HANDOFF → ARRIVE progression through existing
Scene/Motion, Eye, EventBus/Manaic, Light, Surface/Reflection, Influence and
presence owners. Two replaceable timers handle interruption; genuine autoplay
arrival may wait up to 1.2 seconds without delaying playback. No analyser,
musical inference, traversal change, or new foundation system was added. Final
reconciliation found no duplicate World, renderer, clock,
event queue, Motion format, material owner, or product-specific execution
path. Authored/runtime boundaries, clean Stop, structured inspection, legacy
content, and Play/Zilo parity are covered by real browser gates. The canonical
foundation execution is complete; the next work should be creation-first and
must be earned by real use rather than another speculative foundation phase.

VIBE Continuity Memory v1 is the next product creation slice. One bounded,
session-local Zilo owner records only genuine starts, completions, interrupted
departures, likes, successful previous→next playback, recent path, and rolling
overall/low/mid/high summaries from the already-authoritative signal. Its small
deterministic candidate score is explainable; non-discriminating evidence falls
back honestly to forward library order. Recent tracks are withheld to prevent a
tight repeat loop. The winning evidence crosses the existing transition and
Eye seams; no recommendation server, database, musical classifier, AI, or
Cyclops foundation system was created. Six varied real stereo tracks proved
learning fallback, completion/skip contrast, modest like influence, repeat
control, and clean live transitions. Focused result: **128/128**.

VIBE Attention Performance v1 is the next creation slice. Genuine product
state now enters authored Eye semantics as IDLE, LISTENING, CONSIDERING, FOUND,
UNCERTAIN, or HANDOFF. The existing LOOK/BLINK/PUPIL resolver, Scene, and Motion
perform only neutral/open/close/focus clips; measured audio remains an
independent low-priority pupil input. Rapid replacement, pause, mode change,
and Stop clear stale cues through the existing reset/retrigger behavior. Six
real local tracks confirmed restrained listening, repeated skip responsiveness,
pause settling, and a clean VIBE→RANDOM interruption. No Eye system, blend
stack, cognition, random idle motion, or new inference was added. Focused
result: **143/143**; all-suite result: **608/608**.

Zilo Living Display v2 is the next creation slice. The existing authored room
is now visible through the already-proven transparent compositor and has been
recomposed as background enclosure, recessed mechanism home, and foreground
floor/threshold. Existing Surface, Light, Reflection, Infinite Colour,
Particles, Scene/Motion, presence, and audio-expression owners perform it. The
floor/threshold reflections are rough and faint, vertical sides do not misuse
the horizontal image-reflection path, and the ambient emitter is capped at 20
particles at 1.8/second. Five real MP3/M4A tracks across FAIR/RANDOM/VIBE and
quiet/dense passages proved a stronger, calmer physical hierarchy. No layer
stack, renderer rewrite, PBR, post-processing, volumetric light, camera rewrite,
or new system was earned. Focused result: **151/151**; all-suite result:
**616/616**.

Zilo Session Flow v1 is the next product creation slice. The preserved player
projects genuine browser playback into Recent, Now, and truthful Possible Next
without inventing a queue. PLAYING/PAUSED/COMPLETED/SKIPPED outcomes retain
their original DIRECT/PREVIOUS/NEXT/FAIR/RANDOM/VIBE reason. FAIR and VIBE
preview read-only eligibility/evidence; RANDOM remains unknowable until the
actual traversal. The 30-entry history, local files, likes, VIBE evidence, and
session counters are runtime-only; only mode, presentation, volume, and display
preference persist as product settings. The recovered display's separate
bounded visual cache is unchanged and is not session history. Extended
real-music use moved a repetitive decorative mechanism pulse from four to 20
seconds, with no analyser or semantic change. No SessionSystem or foundation
seam was earned. Focused result: **168/168**; all-suite result: **633/633**.

Zilo Presence Choreography v1 is the next creation slice. FAIR Infinity,
RANDOM Spiral, and the VIBE Mechanical Eye retain ordinary CompoundInstance
identity but now occupy authored left/right/central homes in the same Living
Display room. A mode request switches product/Scene authority immediately,
reveals the incoming mechanism after 90 ms, and withholds the settling
mechanism at 260 ms through the existing generic `withheld` response. Two
replaceable timers and a generation token make rapid replacement latest-wins;
the Eye's existing LOOK clips provide the only cross-mechanism acknowledgement.
Light, Reflection, audio expression, Motion, and Track Transition Performance
retain their owners. The 24-entry trace is transient, Stop clears all presence
state, and authored World/MapData remains byte-identical. Six varied real local
tracks proved rapid mode changes, pause/Next/direct selection during handoff,
and VIBE AMBIENT fullscreen without session fatigue. No PresenceSystem,
timeline, blend stack, renderer, layer stack, or new foundation seam was
earned. Focused result: **183/183**; all-suite result: **648/648**.

Library Presence & Track Arrival v1 is the next product/presentation creation
slice. A bounded Zilo-owned record now distinguishes AVAILABLE, SELECTED,
LOADED, genuine PLAYING, PAUSED, COMPLETED, and SKIPPED; rapid selection before
play is truthfully REPLACED. The original Library/Now Playing shell is
preserved. Distinct source-display signals and quiet state accents connect it
to the existing room, while only genuine playing emits one authored Manaic
arrival received by the current ambient Light and floor Surface/Reflection.
Selection reason, session-history id, measured-path snapshot after real play,
and existing VIBE evidence stay linked and inspectable. Prior listening evidence
remains neutral presentation data, not a theme. Import/search do not disturb
current playback; empty state remains dormant. The 24-record/16-phase trace is
session-only and absent from MapData. No LibrarySystem, media database,
metadata service, or new foundation seam was earned. Focused result:
**193/193**; all-suite result: **658/658**.

Zilo Direct Presence v1 is the next creation slice. The existing DrawPlayer
pointer listener now exposes its already-authoritative contain-fit logical
sample to one Zilo/Cyclops adapter. The same 987 × 610 logical point passes
through the existing Camera and can ask the VIBE Eye for one delayed,
material-movement, cadence-bounded LOOK. Product attention wins by existing
channel priority; transitions clear and briefly suppress pointer response;
audio continues independently. FAIR/RANDOM, environment, particles, click
behavior, authored World, and MapData remain unchanged. Fullscreen visual
dogfood confirmed that the Eye notices briefly and returns to rest. No new
input, interaction, gaze, camera, or foundation system was earned. Focused
result: **206/206**; all-suite result: **671/671**.

ZiloPlayer Durable Memory & Resume v1 is the next product creation slice. The
existing preference key and recovered display cache were audited first; the
display cache remains independently source-owned. One bounded Zilo product
record with explicit schema/version now stores preferences, local metadata
identity, likes, finalized/interrupted history, FAIR counts by identity, and
factual VIBE outcomes/transitions/overall-low-mid-high summaries. `File`
objects, `blob:` URLs, permissions, audio state/position, transition/arrival,
Eye/pointer winners, receiver response, and Cyclops World/MapData remain
transient. Restart therefore opens dormant with no playable Library; exact
path/name + size + modified-time re-import reconnects evidence with a fresh
object URL and no autoplay, while similar-title collisions remain new. Corrupt
or unsupported state defaults safely and the former preference record is
adopted without a migration framework. Real 115-minute MP3 dogfood proved
import → like → VIBE play → reload/unavailable → exact re-import/reconnection.
No database, cloud/account, filesystem service, playlist, or foundation seam
was earned. Focused result: **222/222**; all-suite result: **687/687**.

Zilo Track Identity v1 is the next creation slice. Repository audit found that
the exact local track key, durable factual four-band summaries, transition
phases, Presentation responses, Infinite Colour, Light, Surface, and Reflection
already supplied nearly the complete language. The only earned general delta
was allowing an entity-authored sustained Presentation response without first
promoting its product-specific name into the engine-wide defaults table.
`ZiloTrackIdentity` now selects one of eight restrained authored alternatives:
the stable key selects left/right arrangement; after eight genuine samples the
measured low/mid/high balance, or a close balanced result, selects the response
family. Unheard tracks remain neutral, outgoing identity clears at SETTLE, and
incoming identity appears only at ARRIVE. The authored choice, active receivers,
and winners are transient; existing durable evidence alone permits deterministic
recomputation after exact collision-safe re-import. Four real stereo MP3s from
62 to 120 minutes were sampled at nine spaced positions. All four truthfully
resolved low-dominant, with both spatial alternatives represented; no synthetic
variety or musical claim was added. Focused result: **233/233**; all-suite
result: **698/698**.

Zilo Environmental Memory v1 is the next creation slice. A genuinely played,
sufficiently measured outgoing track may leave one faint 1.8-second response at
transition SETTLE. It reuses the current Track Identity response family on
three ordinary Lights and two Surfaces, then lets Presentation's existing decay
and Light/Surface/Reflection/Infinite Colour ownership perform it. Rapid
replacement keeps one active trace; current identity and incoming measurement
remain authoritative. The 12-entry trace is transient and Stop/reload clears
it. No memory, theme, trail, or renderer system was added. Focused result:
**242/242**; all-suite result: **707/707**.

Zilo AMBIENT Surround Reception v1 is the next creation slice selected by the
canonical gap audit. The recovered display's direct dynamic edge writer is
retired from the shipping path and one Zilo product receptor now applies only a
small resolved Cyclops descriptor: ceiling/floor/accent hues, bounded presence,
and concise provenance. Cyclops still resolves Infinite Colour, Light, Surface,
Reflection, Motion, Track Identity, Environmental Memory, and presence; Zilo
only catches the result in AMBIENT. CLEAN/DEPTH remove it, Stop settles it to
zero, and neither producer nor receptor persists. Publication is capped at 180
ms with material-change suppression and 16-entry histories. Four real stereo
MP3s, all modes, transitions, silence, window/fullscreen, and contain-fit
projection proved a faint ~0.030–0.041 edge rather than the historical direct
~0.229 glow. No AmbientSystem, second colour/light interpretation, generalized
binding layer, or foundation seam was earned. Focused result: **254/254**;
all-suite result: **719/719**.

DrawPlayer display → Cyclops Migration Proof v1 then audits the recovered
centre-display render plan by responsibility and promotes exactly one
overlapping role: the embedded ceiling star/point field. Four already-authored
room fixtures become ordinary tiny Point Lights with structured Infinite
Colour; measured high detail reaches selected central points through the
existing EventBus/Manaic/Influence/Light chain. The historical 52-point field is
inactive in shipping. A query-only A/B path reverses ownership by withholding
the Cyclops points while restoring the historical field, so one owner is active
in either mode and no comparison state persists. All other recovered display
responsibilities remain untouched. Focused result: **261/261**; all-suite
result: **726/726**.

DrawPlayer Display Migration Pass 2 then re-audits the ledger and chooses one
further isolated overlap rather than the more coupled reflective-side or
ceiling-expression candidates: the floor/ceiling horizon bridge. Shipping
retires only `drawHorizonBridge`; one existing authored `horizon-bridge`
Surface/renderable becomes the production owner with structured Infinite
Colour, a very restrained Point Light, and selective measured-structure plus
HANDOFF/ARRIVE response through existing Presentation, Manaic, LightSystem,
and CanvasRenderer ownership. The explicit
`drawplayerReference=horizon-bridge` route reverses only those owners for A/B
inspection. Visual comparison preserves the 987 × 610 seam, enclosure depth,
colour relationship, AMBIENT restraint and contain-fit projection. Comparison
state is transient and every other historical responsibility remains
untouched. Focused result: **268/268**; all-suite result: **733/733**.

DrawPlayer Display Migration Pass 3 re-audits that ledger and selects exactly
the isolated ambient-floor colour field. Shipping retires only
`drawAmbientFloorHue`; existing floor/threshold Presentation and two ordinary
lower-flank Point Lights become the production owner through structured
Infinite Colour, Manaic, LightSystem, and CanvasRenderer. The explicit
`drawplayerReference=ambient-floor` route restores the preserved source field
while withholding both Cyclops receivers and sources. Measured presence and
the existing HANDOFF/ARRIVE events reach the replacement, save/reload preserves
its authored arrangement, and Stop restores one owner with byte-identical World
truth. No new renderer, analyser, event family, or foundation seam was earned.
Focused result: **275/275**; all-suite result: **740/740**.

DrawPlayer Display Migration Pass 4 re-audits the promoted ledger and selects
exactly the isolated `edgeVibrance` responsibility. Shipping retires only
`drawEdgeVibrance`; four existing Cyclops enclosure fixtures carry its visual
boundary through authored Presentation, structured Infinite Colour, restrained
Point Lights, Manaic, LightSystem, and CanvasRenderer. The explicit
`drawplayerReference=edge-vibrance` route restores the historical layer while
withholding those four owners. Quiet/windowed and AMBIENT-fullscreen A/B,
measured presence, FAIR/RANDOM/VIBE, transitions, save/reload, and clean Stop
remain coherent. No edge renderer, new analyser, transition path, or foundation
seam was earned. Focused result: **282/282**; all-suite result: **747/747**.

DrawPlayer Display Migration Pass 5 re-audits the changed ownership graph and
selects exactly `logicalRenderPlan.ambient` → `drawAmbientSideHue`. Shipping
retires only that historical output. Two existing side Surfaces and two
invisible authored upper-flank Point Lights preserve its broad left/right
colour role through Presentation, structured Infinite Colour, Manaic,
LightSystem, and CanvasRenderer. The explicit
`drawplayerReference=side-ambience` route restores only the historical field
while disabling/withholding those Cyclops contributions. Quiet and controlled
measured-presence A/B, FAIR/RANDOM/VIBE, windowed/AMBIENT fullscreen,
save/reload, provenance, and clean Stop remain coherent. No copied gradient
renderer or new foundation seam was earned. Focused result: **289/289**;
all-suite result: **754/754**.

DrawPlayer Display Migration Pass 6 re-audits the post-Pass-5 graph and selects
exactly `logicalRenderPlan.passiveAtmosphere` →
`drawPassiveMusicAtmosphere`. Shipping retires only that historical output.
The existing `zilo-room-ambient-light` and bounded `zilo-room-motes` Emitter
now own passive enclosure through Presentation, Manaic, LightSystem,
ParticleSystem, structured Infinite Colour, and CanvasRenderer. The explicit
`drawplayerReference=passive-atmosphere` route restores only the source layer
while withholding those two Cyclops entities. Quiet/measured A/B plus three
long stereo MP3s and the short PCM source, FAIR/RANDOM/VIBE, transitions,
windowed/AMBIENT fullscreen, save/reload, provenance, and clean Stop remain
coherent. No new entity, copied gradient,
analyser, renderer, or foundation seam was added. Focused result: **295/295**;
all-suite result: **760/760**.

The opaque base backdrop remains historical after a concrete composition
attempt: Cyclops currently reaches DrawPlayer as one flattened transparent
canvas after historical foreground layers, so an opaque Cyclops backplane
would paint over them instead of behind them. This is recorded as COUPLING
pressure and did not earn a speculative layered compositor.

DrawPlayer Display Migration Pass 7 re-audits that ledger and attempts exactly
`logicalRenderPlan.particles` → `drawParticleField`. The responsibility remains
historical/overlapping and its render entry is independently switchable, but
the current Cyclops particle language cannot preserve the source-backed FIELD
participation, approach-camera projection, velocity-aligned tails, formation
spread, and measured per-particle response as one creation. Existing ambient
motes and detail glints are deliberately quieter, semantically different
creations; substituting them would fail visual parity and would retain a bridge
to the historical composition decision. The attempt is therefore NOT MIGRATED.
Historical `drawParticleField` remains the single production owner, no A/B or
runtime path was added, and the ledger classifies the discovered pressure as
AUTHORING/CAPABILITY plus composition COUPLING. Focused result remains
**295/295**; all-suite result remains **760/760**. This is the present migration
frontier, not permission for a speculative trail/projection extension.

DrawPlayer Display Migration Pass 8 performs the ownership/per-frame frontier
audit only. Live shipping and the preserved DrawPlayer source were compared at
the same viewport; the authoritative source hash remains
`c3151460585c624d4c1e995b427a3da20310f2c945c384aaecce6b52bc54d398`
and its historical entry points are 29/29. Shipping retains the shell, logical
display, depth hierarchy and source foreground while Cyclops supplies the
authored room, selected mechanism, and six promoted environmental roles.

The 27-entry source render plan now contains six shipping no-ops and 21 active
or conditionally gated historical responsibilities, followed by the retained
main-expression/free-draw phase. No seventh migration candidate satisfies
isolation, current Cyclops expressibility, mutually exclusive parity and
meaningful bridge reduction together. Background interleaving, side-projected
surface views, musical-timing meaning, projected trails, and procedural
curve/form authoring remain creation pressures only. Pass 8 therefore confirms
the current frontier, changes no production code, and selects no Pass-9
candidate. Foreground all-suite result: **760/760**.

Final verification used all 21 repository-owned browser assertion pages. Four
timing-sensitive gates now use the owning iframe's monotonic clock and a
bounded timer fallback when background tabs throttle requestAnimationFrame;
this hardens the harness without extending effect lifetimes or relaxing any
assertion. The checkout contains no standalone `test_*.js` runner files, so
older Node-command results remain historical evidence rather than part of the
current **760/760** total.

## Workshop Hoist Handoff v1 — promoted 2026-09-06

### Repository reality and creation result

- Starting canonical remote-backed baseline: 28 browser assertion pages,
  **1069/1069**, zero failures, Ordinary Cargo Handoff v1.
- The existing Spatial Commit could truthfully rebase an entity's own Motion,
  but an independent cargo object could not remain carried by a separately
  moving mechanism without manually duplicating the carrier displacement onto
  cargo. This was reproduced with two ordinary Compound mechanisms before any
  relationship API was added.
- Hoist A now performs a horizontal carry and Hoist B a vertical carry. The
  same three ordinary cargo child ids survive explicit pickup, partial release,
  interruption/resume, A release, B acceptance, second interruption/resume,
  placement, and independent old/new carrier movement.

### Smallest semantic delta

- `SpatialCommitSystem` owns an explicit transient translation-follow
  relationship: follower entity, carrier entity, existing Motion slot, and a
  pickup-time sample baseline. It updates a resolved Presentation translation,
  coherently commits followers when the carrier commits, and commits the live
  remainder before release.
- Scene conducts only `establish-translation-follow`,
  `release-translation-follow`, and the prior
  `commit-motion-translation`. The Map Scene form authors target and carrier id
  using its existing whole-definition command/undo path.
- Motion remains with each hoist; Presentation only composes the resolved
  offset; World owns current runtime positions; Compound owns arrangement;
  Manaic/Light/Surface/Particles own station expression. No relationship state
  crosses MapData or Stop.

### Important files

Core changes are in `src/spatial/SpatialCommitSystem.js`,
`src/presentation/PresentationSystem.js`, `src/scene/SceneSystem.js`,
`src/map/ui/ScenePanel.js`, and the three composition-root update paths.
Creation content is in `src/content/workshopHoistContent.js` and
`src/content/seed/workshopHoistVignette.js`. Focused proof is
`validation/workshop-hoist-v1.html` / `.js`.

### Proof and promotion gate

- Focused real authoring/runtime gate: **55/55**, zero failures.
- Complete current browser suite: 29 pages, **1124/1124**, zero failures.
- Proven path: author/edit carrier → undo/redo → save/reload → Play → partial
  pickup/release → restart → A carry/interrupt/resume/commit/release → B
  accept/carry/interrupt/resume/commit/place → both carriers move independently
  → Stop → byte-identical authored truth → clean restart.
- Bounded Spatial/Observation provenance shows carrier Motion, inherited
  displacement, commit, release and new carrier identity. Repeated relationship
  stress leaves no active relation and never serializes transient state.

### Pressure decisions and next dependency

- Temporary moves-with relationship: **EARNED**.
- Translation inheritance: **EARNED**.
- Rotation inheritance: **NOT EARNED**.
- Scale inheritance: **NOT EARNED**.
- Persistent parent hierarchy: **NOT EARNED**.
- Sockets/grips: **NOT EARNED**.

Do not extend the seam automatically. The next work must again be a real
creation. A useful candidate is an ordinary workshop process that begins with
the released cargo and proves whether independent machine action on that object
is already expressible; it is not authorization for parenting, constraints,
inventory, physics or another foundation phase.

## Ordinary Workshop Process v1 — promoted 2026-09-06

### Repository reality and creation result

- Starting canonical remote-backed baseline: 29 browser assertion pages,
  **1124/1124**, zero failures, Workshop Hoist Handoff v1 at commit
  `811744cbdd6524624556b01e94a98348d1d6b7a6` and tag
  `cyclops-workshop-hoist-v1`.
- Creation continued the exact released three-part cargo into one ordinary
  calibration/inspection operation. A reusable five-part scanner engages,
  traverses the stationary cargo, pauses/resumes, completes, and returns.
- The same cargo entity ids and truthful current World position survive every
  stage. Completion adds a restrained held structured Infinite Colour,
  brightness and scale Presentation response for the remainder of PLAY; it
  neither swaps the object nor invents authored process truth.

### Semantic delta

None. Existing Scene, Motion, Presentation, Spatial Commit, Manaic, Point
Light, Surface/Reflection, Particles and Infinite Colour expressed the complete
operation. The scanner commits only its own translation; temporary
translation-follow is not used. Explicit Scene events name begin, apply,
interrupt, complete and release without adding an event architecture or
process state machine.

### Important files

Creation content is in `src/content/workshopProcessContent.js` and
`src/content/seed/workshopProcessVignette.js`. Registration touches only the
existing content loading path. Focused proof is
`validation/workshop-process-v1.html` / `.js`; `validation/all.js` includes the
new assertion page.

### Proof and promotion gate

- Focused real authoring/runtime gate: **46/46**, zero failures.
- Complete current browser suite: 30 pages, **1170/1170**, zero failures.
- Proven path: real Map load → Compound selection/move → undo/redo → Scene
  response edit → undo/redo → serialization/reload → Play → existing hoist
  delivery → process begin/apply → interrupt/resume → completion → release →
  bounded provenance → Stop → byte-identical authored truth → clean restart.
- The visible Map creation was watched through its full performance and left
  in Edit/STOP.

### Pressure decisions and next dependency

- Temporary moves-with expansion: **NOT EARNED**.
- Rotation inheritance: **NOT EARNED**.
- Scale inheritance: **NOT EARNED**.
- Process-state abstraction: **NOT EARNED**.
- Constraints: **NOT EARNED**.
- Generic object-capability semantics: **NOT EARNED**.

Cyclops can now express an ordinary object lifecycle through transport,
mechanism-to-mechanism handoff, independent release and another mechanism's
process without game-specific systems. The next dependency is not an engine
feature. Begin another concrete creation and allow its failure, if any, to earn
the smallest next seam.

## Downstream Delivery v1 — promoted 2026-09-06

### Repository reality and creation result

- Starting canonical remote-backed baseline: 30 browser assertion pages,
  **1170/1170**, zero failures, Ordinary Workshop Process v1 at commit
  `40349de7499291b9bd4e8b3462e9e3fa9d536299` and tag
  `cyclops-workshop-process-v1`.
- The exact processed cargo now continues from the calibration bed to one
  ordinary six-part docking cradle. Its original body/band/core ids survive
  travel, partial commit, same-playhead resume, arrival and acceptance.
- The held process-derived brightness/scale/structured-colour response remains
  coherent throughout the second journey and after arrival. Cargo stays
  present; recipient acceptance neither consumes nor contains it.

### Semantic delta

None. The process result already occupies `ambient`; downstream translation
uses the existing `transient` Motion slot. Existing named-slot Spatial Commit
rebases that translation independently. Scene keeps arrival and acceptance as
separate explicit causes; only acceptance performs recipient Motion and routes
Manaic to local Point Light and Surface owners.

### Important files

Creation content is in `src/content/downstreamRecipientContent.js` and
`src/content/seed/downstreamDeliveryVignette.js`. Focused proof is
`validation/downstream-delivery-v1.html` / `.js`; the complete suite registers
that page through `validation/all.js`.

### Proof and promotion gate

- Focused real authoring/runtime gate: **45/45**, zero failures.
- Complete current browser suite: 31 pages, **1215/1215**, zero failures.
- Proven path: recipient Compound authoring → undo/redo → Scene-form edit →
  undo/redo → save/reload → Play → upstream hoist and process → held result →
  downstream travel → partial interrupt/commit → same-playhead resume → quiet
  arrival → explicit acceptance → Motion/Manaic/Light/Surface provenance →
  Stop → byte-identical authored truth → clean restart.
- The visible Map path was watched and left in Edit/STOP.

### Pressure decisions and next dependency

- Object capability semantics: **NOT EARNED**.
- Inventory/containment: **NOT EARNED**.
- Persistent runtime object state beyond PLAY: **NOT EARNED**.
- Moves-with expansion: **NOT EARNED**.
- Attachment/sockets: **NOT EARNED**.
- Recipient-acceptance abstraction: **NOT EARNED**.

The explicit Scene event is sufficient for one recipient and keeps cargo
identity, World position, process Presentation and recipient response visibly
separate. Continue from another concrete creation; do not treat this proof as
permission for generic capability or inventory architecture.

## Recipient Release / Outflow v1 — promoted 2026-09-06

### Repository reality and creation result

- Starting canonical remote-backed baseline: 31 browser assertion pages,
  **1215/1215**, zero failures, Downstream Delivery v1 at commit
  `eb90cacad073819185736e4d5e6fb0733224ba2f` and tag
  `cyclops-downstream-delivery-v1`.
- The exact accepted cargo is deliberately released from the cradle, remains
  present and independently movable, interrupts/resumes a third journey, and
  arrives at one neutral existing Surface/Point Light staging location.
- All original body/band/core ids and the held remainder-of-PLAY calibration
  response survive. The recipient's own release Motion changes no cargo
  position and no relationship, clone or alternate outgoing object exists.

### Semantic delta

None. Acceptance was already only an explicit Scene interaction and never
created containment. Release is another explicit Scene cause with one bounded
recipient Motion response. Existing cargo `transient` Motion plus named-slot
Spatial Commit own outflow, interruption and arrival; the independent
`ambient` calibration result remains untouched.

### Important files

Creation content is in
`src/content/seed/recipientReleaseOutflowVignette.js`. Focused proof is
`validation/recipient-release-outflow-v1.html` / `.js`; `validation/all.js`
registers the new assertion page. No content definition or runtime owner was
added because the destination reuses ordinary Surface and Light content.

### Proof and promotion gate

- Focused real authoring/runtime gate: **47/47**, zero failures.
- Complete current browser suite: 32 pages, **1262/1262**, zero failures.
- Proven path: real Map load → Scene response edit/undo/redo → save/reload →
  Play → full upstream hoist/process/delivery → explicit accept → explicit
  release → independently moving/settling recipient → cargo outflow → partial
  commit → same-playhead resume → arrival → bounded provenance → Stop → byte-
  identical authored truth → clean restart.
- The visible Map creation was watched through its full lifecycle and left in
  Edit/STOP.

### Pressure decisions and next dependency

- Containment semantics: **NOT EARNED**.
- Ownership-transfer semantics: **NOT EARNED**.
- Recipient-held relationship: **NOT EARNED**.
- Moves-with expansion: **NOT EARNED**.
- Persistent object-state abstraction: **NOT EARNED**.
- Capability semantics: **NOT EARNED**.

Existing Cyclops language truthfully expresses acceptance, release and onward
movement. Continue from another concrete creation; do not promote a generic
holder, inventory, ownership or persistence model from this proof.

## Outflow Pickup / Third-Mechanism Transfer v1 — promoted 2026-09-06

### Repository reality and creation result

- Starting canonical remote-backed baseline: 32 browser assertion pages,
  **1262/1262**, zero failures, Recipient Release / Outflow v1 at commit
  `cfc2141a59c7281c7af7303762b657197c8f3c47` and tag
  `cyclops-recipient-release-outflow-v1`.
- One visually distinct seven-part service sled approaches the outflow pad,
  explicitly collects the exact original cargo, carries it diagonally through
  interruption/resume, releases it at a new ordinary destination, and departs
  independently.
- Cargo body/band/core ids and the remainder-of-PLAY calibration result survive
  unchanged. No previous lifecycle owner, recipient, hoist, scanner or history
  is consulted.

### Semantic delta

None. Existing Motion and Spatial Commit move/commit the sled. Existing
translation-follow is established only by explicit pickup, samples the current
carrier motion as its zero baseline, and supplies only resolved translation to
the same cargo entities. Carrier commit advances both World truths once;
explicit release removes the relationship before empty departure Motion.

### Important files

Ordinary part definitions are in `src/content/outflowTransferSledContent.js`;
creation composition is in
`src/content/seed/outflowThirdMechanismVignette.js`. Focused proof is
`validation/outflow-third-mechanism-v1.html` / `.js`; `validation/all.js`
registers the new assertion page.

### Proof and promotion gate

- Focused real authoring/runtime gate: **60/60**, zero failures.
- Complete current browser suite: 33 pages, **1322/1322**, zero failures.
- Proven path: Compound selection/move → undo/redo → pickup carrier-id edit →
  undo/redo → save/reload → Play → full prior lifecycle → independent approach
  → approach commit → explicit pickup → zero-offset follow → carry → partial
  carrier+cargo commit → same-playhead resume → final arrival → explicit
  release → empty carrier departure → bounded provenance → Stop → byte-
  identical authored truth → clean restart.
- The visible Map sequence was watched in full and left in Edit/STOP.

### Pressure decisions and next dependency

- Relationship re-entry abstraction: **NOT EARNED**.
- Ownership history: **NOT EARNED**.
- Containment: **NOT EARNED**.
- Moves-with expansion: **NOT EARNED**.
- Local-offset relationship: **NOT EARNED**.
- Rotation inheritance: **NOT EARNED**.
- Capability semantics: **NOT EARNED**.

Current World position plus explicit Scene meaning is sufficient for a world
thing to re-enter a temporary carrier relationship after an unrelated
lifecycle. Continue from another concrete creation; do not promote ownership,
inventory or capability architecture from this result.

## Processed Cargo Installation / Machine Activation v1 — promoted 2026-09-06

### Repository reality and creation result

- Starting canonical remote-backed baseline: 33 browser assertion pages,
  **1322/1322**, zero failures, Outflow Pickup / Third-Mechanism Transfer v1 at
  commit `634399c750619dca6204e7e45fc7680ecd80fb54` and tag
  `cyclops-outflow-third-mechanism-v1`.
- The exact original cargo explicitly positions at one ordinary destination
  machine. Premature installation is rejected before docking and while the
  positioning move is incomplete.
- Successful installation activates an ordinary actuator and opens a separate
  access gate while existing Manaic, Light, Surface and Particle receivers
  supply restrained local consequence. Removal closes the gate and returns the
  same independently selectable cargo; reinstall succeeds with the same ids.

### Semantic delta

None. Existing Move Network supplies authored availability and deterministic
rejection; Scene names install/remove causes; Motion and Spatial Commit own
performance/current position; Manaic routes one impulse to existing domain
owners. No relationship is established between cargo and machine.

### Important files

Ordinary part definitions are in `src/content/installationMachineContent.js`;
the creation is in
`src/content/seed/processedCargoInstallationVignette.js`. Focused proof is
`validation/processed-cargo-installation-v1.html` / `.js`; `validation/all.js`
registers the assertion page.

### Proof and promotion gate

- Focused real authoring/runtime gate: **68/68**, zero failures.
- Complete current browser suite: 34 pages, **1390/1390**, zero failures.
- Proven path: select/move → undo/redo → Scene edit → undo/redo → save/reload →
  Play → full upstream cargo lifecycle → rejected premature install → partial
  position/interrupt/resume/commit → explicit install → actuator and useful
  gate activation → interrupt/commit/resume → domain receivers/provenance →
  explicit removal/gate closure/cargo independence → reinstall same identity →
  Stop → byte-identical authored truth → clean restart.
- The visible Map sequence was watched through removal and reinstall and left
  in Edit/STOP.

### Pressure decisions and next dependency

- Object capability semantics: **NOT EARNED**.
- Installation abstraction: **NOT EARNED**.
- Socket/local-anchor semantics: **NOT EARNED**.
- Containment: **NOT EARNED**.
- Ownership transfer: **NOT EARNED**.
- Persistent process/object state: **NOT EARNED**.
- Power/resource semantics: **NOT EARNED**.
- Moves-with expansion: **NOT EARNED**.

One object can matter to another through explicit Scene meaning without
becoming part of its type system. The next recommended creation is an ordinary
actor/mechanism traversing the access gate, proving that the installed cargo's
useful consequence changes the world without pre-authorizing navigation,
collision, power or capability architecture.

## Open Gate Traversal v1 — promoted 2026-09-06

### Repository reality and creation result

- Starting canonical remote-backed baseline: 34 browser assertion pages,
  **1390/1390**, zero failures, Processed Cargo Installation / Machine
  Activation v1 at commit `a0a12b78a398687bdf4d9f369a229eaaa11b3d8a` and
  tag `cyclops-processed-cargo-installation-v1`.
- The exact original cargo/controller/gate chain now governs one independent
  seven-part inspection trolley. Closed-gate traversal is rejected without
  Motion or displacement. Real cargo position/install opens the passage and
  makes crossing available.
- The traveller crosses with existing Motion and Spatial Commit, supports a
  halfway commit plus same-playhead resume, and remains on the far side after
  cargo removal closes the gate. Repositioning and reinstalling the same cargo
  reopens the passage and permits return.

### Semantic delta

None. One finite authored Move Network represents this concrete world
situation through current Move identity and explicit links. Scene names the
causes; Motion and Spatial Commit own performance and current World position.
No general predicate, collision, navigation, capability or persistent gate
state was introduced.

### Important files

The ordinary traveller definitions are in
`src/content/openGateTravellerContent.js`; the complete creation is in
`src/content/seed/openGateTraversalVignette.js`. Focused proof is
`validation/open-gate-traversal-v1.html` / `.js`; `validation/all.js`
registers the new assertion page.

### Proof and promotion gate

- Focused real authoring/runtime gate: **59/59**, zero failures.
- Complete current browser suite: 35 pages, **1449/1449**, zero failures;
  ZiloPlayer remains **295/295**.
- Proven path: ordinary Compound selection/move → undo/redo → save/reload →
  Play → closed rejection → complete upstream lifecycle → cargo positioning
  interruption/resume/commit → activation interruption/resume/commit → open-
  gate availability → midway traveller commit/same-playhead resume/final
  commit → cargo removal/gate closure/reblock → cargo reposition/reinstall/
  reopen → return → bounded provenance → Stop → byte-identical authored truth
  → clean restart.
- The visible Map sequence was watched through close, reblock, reopen and
  return, then left in Edit/STOP.

### Pressure decisions and next dependency

- World-conditioned Move availability: **NOT EARNED**.
- General condition/predicate language: **NOT EARNED**.
- Collision: **NOT EARNED**.
- Navigation/pathfinding: **NOT EARNED**.
- Capability semantics: **NOT EARNED**.
- Persistent gate/world state beyond PLAY: **NOT EARNED**.

The current authored Move plus explicit links is sufficient. The next
recommended creation is one ordinary far-side delivery or maintenance task,
using the traversal to enable useful work rather than extending movement
architecture.

## Far-Side Maintenance / Delivery v1 — promoted 2026-09-06

### Repository reality and creation result

- Starting canonical remote-backed baseline: 35 browser assertion pages,
  **1449/1449**, zero failures, Open Gate Traversal v1 at commit
  `9736c8738dbb770a3a4c85f00e9efc00f6e8c776` and tag
  `cyclops-open-gate-traversal-v1`.
- One ordinary nine-part calibration relay now waits at a truthful far-side
  World position. The exact existing cargo/controller/gate chain must open the
  passage, and the exact existing trolley must cross before approaching it.
- Cargo removal closes the gate behind the trolley. The isolated trolley can
  still explicitly calibrate the local relay, but it cannot return until the
  same cargo is repositioned/reinstalled and the same gate reopens.

### Semantic delta

None. The finite Move Network supplies concrete availability and phase-aware
interruption. Scene names approach/work/departure causes; Motion and Spatial
Commit own performance/current World position; one Manaic impulse is received
by existing Light, Surface/Reflection and Particle systems. Explicit service
resume continues the `ambient` Motion without emitting a duplicate impulse.

### Important files

Ordinary target definitions are in `src/content/farSideServiceContent.js`; the
creation is in `src/content/seed/farSideMaintenanceVignette.js`. Focused proof
is `validation/far-side-maintenance-v1.html` / `.js`; `validation/all.js`
registers the new assertion page.

### Proof and promotion gate

- Focused real authoring/runtime gate: **63/63**, zero failures.
- Complete browser suite at that milestone: 36 pages, **1512/1512**, zero failures;
  ZiloPlayer remains **295/295**.
- Proven path: ordinary Compound selection/move → undo/redo → Scene edit →
  save/reload → Play → full real cargo/controller/gate lifecycle →
  opening interruption/recovery → crossing interruption/recovery → gate
  closure → approach from committed far-side World position → rejected
  premature work → approach interruption/recovery → explicit service →
  target Motion/Manaic/domain responses → service interruption/recovery →
  closed-gate local completion → blocked return → reinstall/reopen →
  successful return → bounded provenance → Stop → byte-identical
  authored truth → clean restart.
- The visible Map sequence was watched through the full cause and left in
  Edit/STOP. Creation-first inspection moved the relay into a clearer in-frame
  relationship; this was content calibration, not architecture.

### Pressure decisions and next creation

- Capability semantics: **NOT EARNED**.
- General world-condition predicates: **NOT EARNED**.
- Navigation/pathfinding: **NOT EARNED**.
- Collision: **NOT EARNED**.
- Quest/objective semantics: **NOT EARNED**.
- Area/zone semantics: **NOT EARNED**.
- Persistent World state beyond PLAY: **NOT EARNED**.

Existing Cyclops language truthfully expresses that access enabled work without
formalizing access or work into new runtime owners. A useful next creation is a
small ordinary sample produced by the calibrated relay and explicitly carried
back through the reopened gate to an existing receiver. That would test whether
work can release a new ordinary world object into the established handoff
language without inventory, objectives, capabilities or persistence. It is a
recommendation only; do not treat it as an automatic roadmap item.

## Calibrated Sample Return v1 — promoted 2026-09-06

### Repository reality and creation result

- Starting canonical remote-backed baseline: 36 browser assertion pages,
  **1512/1512**, zero failures, Far-Side Maintenance / Delivery v1 at commit
  `b866ca0a069a1920423c6cfbca83a7315104e4cd` and tag
  `cyclops-far-side-maintenance-v1`.
- One ordinary three-part sample is authored once beside the far-side relay.
  A looping ambient Motion withholds it from initial PLAY presentation. An
  interrupted service leaves it unavailable; successful explicit completion
  replaces withholding with a bounded reveal. Repeated completion cannot
  duplicate stable entity identity.
- Existing translation-follow attaches that sample to the existing trolley.
  The same sample reaches the closed gate, crosses only after real cargo/
  controller reopening, survives interruption/Spatial Commit/resume, and is
  explicitly handed to the existing near-side receiver. Arrival alone remains
  non-acceptance; receiver Motion, Light and Surface response follow handoff.

### Semantic delta

None. Authored World identity plus existing Presentation withholding expresses
the local availability transition. The finite Move Network expresses the
exactly-one sequence; Scene conducts causes; Motion, Spatial Commit, Manaic,
Light and Surface/Reflection retain ownership. No runtime creation occurs.

### Important files

Ordinary sample definitions are in `src/content/calibratedSampleContent.js`;
the complete creation is in
`src/content/seed/calibratedSampleReturnVignette.js`. Focused proof is
`validation/calibrated-sample-return-v1.html` / `.js`; `validation/all.js`
registers the assertion page.

### Proof and promotion gate

- Focused real authoring/runtime gate: **60/60**, zero failures.
- Complete current browser suite: 37 pages, **1572/1572**, zero failures;
  ZiloPlayer remains **295/295**.
- Proven path: ordinary Compound selection/move → undo/redo → Surface
  Inspector edit → save/reload → PLAY with one withheld identity →
  full existing upstream/gate/trolley/relay chain → interrupted service/no
  release → resume/success/exactly-one reveal → pickup/follow → closed-
  gate rejection → genuine reopen → carried return interruption/commit/
  resume → receiver arrival without acceptance → explicit handoff →
  receiver domain response → bounded provenance → STOP/fresh PLAY →
  byte-identical authored truth.
- The visible Map was inspected in initial withheld and successful release
  states, then left in Edit/STOP.

### Pressure decisions and next creation

- Runtime spawning: **NOT EARNED**.
- General presence/availability semantics: **NOT EARNED**.
- Exactly-once production semantics: **NOT EARNED**; stable authored identity
  plus finite Move availability is sufficient for this real case.
- Inventory: **NOT EARNED**.
- Crafting/production abstraction: **NOT EARNED**.
- Capability semantics: **NOT EARNED**.
- Ownership: **NOT EARNED**.
- Persistent object state beyond PLAY: **NOT EARNED**.

The next recommended creation is a bounded receiver-side inspection/readout of
the same accepted sample, testing whether a work-produced object can become an
explicit new cause without being consumed or promoted into inventory,
capability or persistence architecture. Recommendation only.

## Installed Beam → Machine Consequence v1 — promoted 2026-09-06

### Repository reality and creation result

- Starting canonical remote-backed baseline: 39 browser assertion pages,
  **1720/1720**, zero failures, Two-Hand Workshop Alignment v1 at commit
  `62c18513157226c5c1e16e7fb34d950fc13fd378` and tag
  `cyclops-drawplayer-two-hand-alignment-v1`.
- The exact existing calibration beam and fixture remain unchanged. One
  ordinary eight-part calibration press and one ordinary six-part access
  barrier extend the authored workshop.
- Before seating, operation is rejected. Explicit seat and right-hand release
  make it available; operation lowers the ram and opens the separate barrier.
  Removal uses the same beam identity, resets the mechanism, rejects operation
  again, and explicit reseat/release permits reoperation.

### Semantic delta

None. Finite Move links own only request availability. Scene conducts explicit
seat/operate/remove/reseat causes; Motion and Spatial Commit own performance
and current positions; Manaic reaches the existing Light, Surface/Reflection
and Particle owners. No installed-component, predicate, socket, persistent
machine-state, capability, power or containment runtime was added.

### Important files

Ordinary mechanism definitions are in
`src/content/installedBeamMachineContent.js`; the complete creation is in
`src/content/seed/installedBeamMachineConsequenceVignette.js`. Focused proof
is `validation/installed-beam-machine-consequence.html` / `.js`;
`validation/all.js` registers the assertion page.

### Proof and promotion gate

- Focused real authoring/runtime gate: **75/75**, zero failures.
- Complete current browser suite: 40 pages, **1795/1795**, zero failures;
  ZiloPlayer remains **295/295**.
- Proven path: exact beam acquisition/alignment → interrupted final alignment/
  resume → pre-seat rejection → explicit seat → hand release → operation →
  restrained domain response → operation interrupt/commit/resume → ram/barrier
  arrival commit → same-beam removal/reset → operation rejection → return →
  explicit reseat/release → reoperation → bounded provenance → STOP/fresh
  PLAY → byte-identical authored truth.
- The barrier position was tuned inward during real Map inspection so the
  closed/open useful consequence remains fully legible. The full visible route
  was watched and the saved Map was left in Edit/STOP.
- Optional interruption branches remain independently tested and available,
  while the saved complete route contains only completion-valid steps.

### Pressure decisions and next creation

- Installed-component semantics: **NOT EARNED**.
- Generalized requirement/predicate semantics: **NOT EARNED**.
- Socket/local-anchor semantics: **NOT EARNED**.
- Persistent machine state: **NOT EARNED**.
- Capability semantics: **NOT EARNED**.
- Power/resource semantics: **NOT EARNED**.
- Ownership/containment: **NOT EARNED**.

Existing Cyclops language is sufficient. A useful next creation is one ordinary
workshop participant using the newly opened access for a concrete downstream
action. That should remain a creation recommendation, not permission to build
gate predicates, capabilities or navigation.

## Installed-Beam Access → Downstream Task v1 — promoted 2026-09-06

### Repository reality and creation result

- Starting canonical remote-backed baseline: 40 browser assertion pages,
  **1795/1795**, zero failures, Installed Beam → Machine Consequence v1 at
  commit `9bd20b1e69bbab5553d9789804422b4c36386568` and tag
  `cyclops-installed-beam-machine-consequence-v1`.
- The exact beam, fixture, press and access barrier remain unchanged. One
  reused ordinary inspection trolley starts near-side and one reused ordinary
  calibration relay waits beyond the barrier.
- Passage and work reject at start. The genuine alignment/seat/release/
  operate/open chain makes crossing available; the trolley survives a
  committed interruption/resume and arrives at truthful far-side coordinates.
- Removing the same beam closes the barrier after traversal. The trolley
  remains far-side and can still explicitly approach and calibrate its local
  target.

### Semantic delta

None. Move Network expresses this finite creation's availability; Scene
conducts explicit causes; Motion owns performance; Spatial Commit owns current
runtime position; Manaic delivers calibration to the existing Light,
Surface/Reflection and Particle owners. DrawPlayer creates a world condition
but supplies no participant-specific runtime behaviour.

### Important files

The portable creation is
`src/content/seed/installedBeamDownstreamTaskVignette.js`. It reuses authored
arrangements exported by `openGateTraversalVignette.js` and
`farSideMaintenanceVignette.js`. Focused proof is
`validation/installed-beam-downstream-task.html` / `.js`; `validation/all.js`
registers the assertion page.

### Proof and promotion gate

- Focused real authoring/runtime gate: **91/91**, zero failures.
- Complete browser suite: 41 pages, **1886/1886**, zero failures; ZiloPlayer
  remains **295/295**.
- Proven path: closed rejection → genuine DrawPlayer installation → machine
  interruption/resume → barrier open → trolley crossing interruption/resume →
  far-side arrival → same-beam removal/barrier closure → local approach →
  explicit useful work → independent domain response → bounded provenance →
  STOP/fresh PLAY → byte-identical authored truth.
- Return/reseat is not required by this creation; the participant legitimately
  remains far-side and completes work after access closes.

### Pressure decisions

- Generalized installed-state semantics: **NOT EARNED**.
- World-conditioned availability: **NOT EARNED**.
- Predicate/requirement language: **NOT EARNED**.
- Collision: **NOT EARNED**.
- Navigation/pathfinding: **NOT EARNED**.
- Capability semantics: **NOT EARNED**.
- Quest/objective semantics: **NOT EARNED**.
- Persistent World state beyond PLAY: **NOT EARNED**.
- Saved-route authoring across standalone Scene confirmations: **OBSERVED,
  non-blocking; NOT EARNED**. The visible playthrough can alternate the
  existing Choreography Web and Scene preview controls without changing
  runtime semantics.

Existing Cyclops language remains sufficient. The next creation should test a
new visible authored need rather than extending access or task semantics.
