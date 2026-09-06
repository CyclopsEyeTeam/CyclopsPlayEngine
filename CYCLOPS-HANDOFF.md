# Cyclops Play Engine — Handoff

**Milestone:** Cyclops Integrity v0.1 ("Foundation Consolidation & Work
Handoff")
**Status:** Foundation Freeze — **DECLARED** (see "Foundation Freeze
decision" below for the full acceptance-criteria walkthrough; this is not a
rubber stamp, read that section before relying on the word).
**Date:** 2026-09-04

This document is written for whoever (human or another Claude session)
picks this project up next, with zero prior context. It is deliberately
self-contained: you should not need to re-read the original milestone specs
to get productive. Where it summarizes something, `CYCLOPS-ARCHITECTURE.md`
has the full detail; where the two ever disagree, re-run the tests below
and trust those.

## What to trust, in order

1. **The real source in `src/`** and what the app actually does when you
   run it.
2. **The automated test scripts** in the project (see "How to run
   everything" below) and their actual current output.
3. `CYCLOPS-ARCHITECTURE.md` (explains the "why" behind what the source
   does, written against real test results).
4. This document (process/status/debt summary).
5. `README.md` / `CHANGELOG.md` (user-facing narrative, milestone history).

If any of 3–5 ever claims something the source/tests contradict, the
source/tests win — fix the doc, not your understanding of the code.

## Repo structure

```
cyclops-engine/
  index.html, map.html, art.html, motion.html, scene.html   # entry points
  style.css, map-style.css, art-style.css, motion-style.css # chrome-only CSS
  src/
    world/          World, Entity (authoritative state)
    interaction/, intent/, action/, effects/                # gameplay pipeline
    movement/, input/                                       # player movement, raw input
    presentation/    PresentationSystem, DepthSystem, LightSystem, ParticleSystem, ReflectionSystem
    art/, color/     Cyclops Art asset model, Infinite Colour (OKLCH)
    motion/          MotionClip authoring/registry/playback
    surface/         SurfaceDefinition/SurfaceRegistry
    audio/           AudioAsset/Definition/Effect, AudioRegistry, AudioSystem
    scene/           SceneDefinition, SceneRegistry, SceneSystem
    observation/     ObservationSystem (the ONLY semantic event bus)
    content/         ContentRegistry + *Seed.js authored content, MapSerializer
    map/             Cyclops Map: main.js, CommandHistory/commands, EditorInput,
                      PlayMode, ui/Palette.js, ui/Inspector.js, ui/ScenePanel.js, ui/Chrome.js
    engine/          GameLoop, Engine composition
    rendering/       CanvasRenderer, Camera
  validation/        (older ad-hoc validation notes/scripts from earlier milestones)
  CYCLOPS-ARCHITECTURE.md   # architecture, as-built
  CYCLOPS-HANDOFF.md        # this file
  README.md, CHANGELOG.md
```

There is no build step and no bundler. Everything is plain ES modules
loaded directly by the browser (`<script type="module">`).

## How to run everything

Serve the repo root over HTTP (module imports need a real origin, not
`file://`):

```
cd cyclops-engine
python3 -m http.server 8000
```

Then open, in a browser:
- `http://localhost:8000/index.html` — the standalone runtime demo
- `http://localhost:8000/map.html` — Cyclops Map (editor + PLAY/STOP)
- `http://localhost:8000/art.html`, `motion.html`, `scene.html` — the
  content tools

### Automated tests

The Integrity development workspace used Playwright Node scripts (not a
test *runner* — each file was a self-contained script with `console.log`
`[PASS]`/`[FAIL]` lines and a final `Failures: N` count, run directly with
`node`). They drove the real pages above via a real Chromium instance
against the HTTP server — never a mocked DOM.

**Packaging note (verified 2026-09-04):** the scripts named below are not
present in this extracted repository or in its accompanying
`cyclops-play-engine-integrity-v0.1.zip`. The results later in this handoff
are therefore the producing session's historical record, not a suite that
can currently be rerun from this package. Restore the scripts from the
development workspace before treating these as executable commands here.

One post-freeze regression is packaged and runnable without dependencies:
open `validation/integrity-scene-panel.html`. It drives the real
`map.html` in an iframe and checks visible unresolved-map-reference
warnings, Edit/PLAY ownership, live Scene triggering, and STOP restoration.
Its clean result is eight `[PASS]` lines and `Failures: 0`.

A second packaged regression, `validation/provenance-readiness.html`, drives
the real Living Scene 01 and checks the receptor-ready provenance seams. Its
ten checks prove direct real-Entity references for ordinary presentation,
Reflection, Particle, and Audio; Particle definition/source/cause retention;
identity-free particles; private Audio implementation nodes; non-mutating
provenance reads; and Observation forwarding without translation. The clean
result is ten `[PASS]` lines and `Failures: 0`.

`validation/audio-map-authoring.html` is the third packaged regression. It
drives the real Map and proves that a registry-discovered Audio Source can
be Inspector-authored with a non-default gain, serialized, JSON-reloaded,
played through the real AudioSystem at the real Entity position, and stopped
without changing authored truth. Its clean result is eight `[PASS]` lines
and `Failures: 0`.

`validation/campfire-map-composition.html` is the fourth packaged
regression. It uses the real Map UI to place a Hearth Stone Surface,
Campfire Embers, a Campfire Audio Source, and a Point Light as four
independent Entities; authors non-default Surface response plus the Light's
existing Infinite Colour influence/intensity/range; exercises undo/redo and
JSON reload; then proves Point Light reaches the Surface through the real
Light/Reflection ownership while Audio and Particles coexist in PLAY. STOP
restores byte-identical authored truth. Its clean result is fifteen
`[PASS]` lines and `Failures: 0`.

`validation/reflection-map-authoring.html` is the fifth packaged regression.
It authors Hearth Stone's existing image-reflection eligibility and restrained
response through the real Map Inspector, exercises undo/redo and JSON reload,
then proves ReflectionSystem collects a nearby real World source with a direct
Entity reference while structured Infinite Colour, Light, Audio, and Particles
remain independent. It also proves no reflected Entity is created and STOP
restores byte-identical authored truth. Its clean result is eighteen `[PASS]`
lines and `Failures: 0`.

`validation/mechanical-eye-production.html` is the sixth packaged regression
and the first production-asset proof. It constructs the Mechanical Cyclops Eye
from eight ordinary Map entities plus one ordinary Point Light, authors the
lens through the existing Surface Inspector, exercises undo/redo and JSON
reload, then enters the real `mechanical-eye-performance` Scene. Twenty-five
checks cover all six Motion performances, structured Infinite Colour, real
LightSystem and ReflectionSystem response, stable assembly/role identity, no
Eye-specific runtime or renderer ownership, and byte-identical STOP
restoration. Its clean result is twenty-five `[PASS]` lines and `Failures: 0`.

Two focused symbol regressions follow the same real-Map lifecycle:
`validation/fair-infinity-production.html` and
`validation/random-spiral-production.html`. Each has twenty-three passing
checks covering native construction, recognisable silhouette, structured
Infinite Colour, Surface editing, undo/redo, save/reload, four Scene-conducted
Motion performances, real Light/Reflection response, clean ownership, and
byte-identical STOP. `validation/shuffle-symbol-family.html` adds eleven
passing checks proving Eye/FAIR/RANDOM share one primitive, colour, light,
surface, reflection, and motion language without shared special-case runtime
code.

`validation/compound-composition.html` adds fifty checks over the real Map
page. It places Eye, FAIR, and RANDOM from the registry, verifies local
arrangement, whole selection/translation, child Inspector editing,
undo/redo, serialization/reload, independent PLAY clones, existing
Scene/Motion/Light/Reflection ownership, and byte-identical STOP. Current
packaged total: **191/191**.

The current creation-first browser inventory is now collected by
`validation/all.html`: **37 assertion pages, 1572/1572 checks, zero
failures**, freshly verified on 2026-09-06. Its **1277 non-Zilo** checks
include the complete DrawPlayer/workshop/cargo/gate lineage through
`validation/calibrated-sample-return-v1.html` (**60/60**); ZiloPlayer remains
**295/295**. The newest proof uses the exact cargo/controller/gate/trolley/
relay world, withholds one authored sample until successful explicit service,
preserves it through pickup and an interrupted return, requires the genuine
gate-reopen cause, and distinguishes receiver arrival from handoff. Save/
reload, bounded provenance, fresh PLAY and byte-identical STOP are included.

```
node test_map.js                        # Cyclops Map core (place/move/paint/undo/save/load/PLAY/STOP)
node test_map_surface.js                # Surface Inspector authoring + PLAY round trip
node test_depth.js                      # Cyclops Depth (shadow/elevation/draw order)
node test_art.js                        # Cyclops Art tool
node test_motion.js                     # Cyclops Motion tool
node test_ring_color.js                 # Infinite Colour composition
node test_ripple.js                     # Surface disturbance primitive
node test_completed_flash.js            # legacy flash/feedback regression
node test_feedback.js                   # v0.1.1 reactive presentation baseline
node test_willow_integration.js         # Art+Motion+Colour authored asset integration
node test_light_integration.js          # Cyclops Light (12 tests incl. round trip)
node test_particle_integration.js       # Cyclops Particles
node test_surface_integration.js        # Surface/Reflection full suite
node test_scene_integration.js          # Cyclops Scene runtime + Living Scene 01
node test_audio_integration.js          # Cyclops Audio full suite
node test_scene_binding_authoring.js    # Cyclops Integrity: ScenePanel authoring UI (20 assertions)
node test_integrity_roundtrip.js        # Cyclops Integrity: Light round-trip repair + undo/redo fix (13 assertions)
node test_integrity_stress.js           # Cyclops Integrity: combined stress/ownership/semantic-count tests (parts A-G)
```

(`test_asset_model.mjs`, `test_infinite_color.mjs`, `test_motion_presentation.mjs`,
`test_v011.js`, `test_cyclops*.js`, `test_light_zipcheck.js`,
`test_willow_zipcheck.js` are earlier-milestone scripts kept for historical
regression coverage; they still pass and cost nothing to keep running.)

Each script prints its own `Console errors:` / `Page errors:` / `Failures:`
summary at the end — a clean run is all three at zero (or, for
`Failures:`, matching a documented, intentional exception if one is ever
introduced — there are none as of this milestone).

## Authoring workflow (Cyclops Map, in real UI terms)

1. Open `map.html`. The Palette (left) lists placeable content —
   entities, tile-paint tools, Emitter presets.
2. Click a palette entry, then click the canvas to place/paint. Click an
   already-placed entity to select it; the Inspector (right) shows its
   editable fields (Light/Surface entities get live numeric/text fields
   there; edits apply immediately and are undo-able).
3. The **Scene panel** (bottom, new this milestone) lets you pick the
   Scene bound to this map, add/edit/remove event bindings (a name, a
   cooldown, and one or more responses targeting Light/Motion/Particles/
   Surface/Audio — each response's own fields are populated from that
   system's real registry, never hand-typed), and fire a "Trigger" button
   to test a binding live once you're in PLAY mode.
4. Ctrl+Z / Ctrl+Shift+Z (or the toolbar buttons) undo/redo — one step per
   finished user action, whether it touched the canvas, the Inspector, or
   the Scene panel.
5. Save writes the current World (including any authored Scene bindings)
   to a downloadable JSON file / localStorage; Load rebuilds a fresh World
   from that JSON — this is the exact same path a save/reload in the field
   would take.
6. PLAY builds a **fresh, separate** runtime World from the current
   authored state (`serializeWorld` → `buildWorldFromMapData`) and runs the
   real Engine/PresentationSystem/DepthSystem/LightSystem/ParticleSystem/
   ReflectionSystem/SceneSystem/AudioSystem stack against it — nothing here
   is a preview approximation. STOP disposes that whole stack and returns
   you to the untouched authored World; nothing a Play session did can
   leak back into what you're editing.

## System status

Full architectural detail for every system below lives in
`CYCLOPS-ARCHITECTURE.md`. One line each here, for orientation:

- **Core (World/Entity/Interaction/Intent/Action/Effects)** — stable since
  v0.1.0. No changes this milestone.
- **Reactive Presentation / Observation (v0.1.1)** — stable. Semantic
  separation (debug info never in an Observation record) re-verified this
  milestone.
- **Cyclops Map (editor)** — stable core; extended this milestone with the
  Scene panel and a shared `flushPendingEdits()` undo-safety fix.
- **Cyclops Depth, Art, Motion, Infinite Colour** — stable since their own
  milestones. No changes this milestone.
- **Cyclops Light** — stable at runtime; its Map round-trip was **broken
  and is now fixed** this milestone (see below).
- **Cyclops Particles, Surface/Reflection** — stable since their own
  milestones. Post-freeze creation confirmed Surface Map authoring was
  already complete; the new Hearth Stone is content using that seam, not a
  new system. Round-trip and live Point-Light response are packaged proofs.
- **Cyclops Scene** — stable runtime since its own milestone; gained a
  real Map authoring UI (ScenePanel) and round-trip this milestone.
- **Cyclops Audio** — stable runtime since its own milestone. Post-freeze
  creation added the small missing Map instance-authoring seam for looping
  definition identity and gain, with packaged round-trip/PLAY proof.
- **Mechanical Eye production asset** — authored and packaged as
  `src/content/seed/mechanical-eye-v1.map.json`. It is content composed through
  existing Entity/Map/Surface/Light/Motion/Scene/Reflection ownership, not a
  new system. The focused 25-check proof and all five prior packaged
  regressions are green (84/84 runnable checks on 2026-09-05).
- **FAIR Infinity + RANDOM Spiral** — authored and packaged as saved Maps.
  FAIR uses 24 loop segments plus a Surface core; RANDOM uses 28 expanding
  spiral segments plus a Surface core. Each composes an ordinary Point Light
  and four Scene/Motion performances. With their focused and family proofs
  plus the focused compound-placement suite, all packaged validation is green
  at 191/191 on 2026-09-05.
- **Far-Side Maintenance / Delivery v1** — the exact established cargo,
  controller, access gate and inspection trolley now enable one explicit
  calibration job at an ordinary far-side relay. Existing Move Network,
  Scene, Motion, Spatial Commit, Manaic, Light, Surface/Reflection and
  Particles express the entire creation. No task, capability, condition,
  navigation, collision, area or persistence owner was added. Current complete
  validation was 1512/1512 across 36 assertion pages at that milestone.
- **Calibrated Sample Return v1** — one ordinary three-part sample is authored
  once and withheld by Presentation until successful far-side service.
  Existing Scene, Motion, Move Network, translation-follow, Spatial Commit,
  Light and Surface/Reflection carry that stable identity through pickup,
  closed-gate rejection, genuine reopening, interrupted return and explicit
  handoff to the existing workshop receiver. Repeated completion cannot
  duplicate it. No spawn, inventory, crafting, production, capability,
  ownership or persistent-object runtime was added. Current validation is
  1572/1572 across 37 assertion pages.

## Historical test status (producing session's recorded results)

All suites listed under "Automated tests" above were run to completion
this milestone. Current state, freshly re-verified:

- `test_light_integration.js`: **12/12 pass**, 0 console errors, 0 page
  errors. (Its round-trip assertion — TEST 12 — was rewritten this
  milestone to assert the CORRECT post-fix behavior; see
  `CYCLOPS-ARCHITECTURE.md`'s round-trip section for exactly what changed
  and why the old assertion was itself testing a bug.)
- `test_integrity_roundtrip.js`: **13/13 pass**, 0/0 errors (Light
  round-trip repair + the Inspector/ScenePanel undo-ordering fix).
- `test_scene_binding_authoring.js`: **20/20 pass**, 0/0 errors (the new
  ScenePanel authoring UI, driven entirely through the real UI — no source
  edits mid-test).
- `test_integrity_stress.js`: **all parts (A-G) pass** after one TEST
  fix (not a production fix) — an initial run showed apparent monotonic
  Audio voice-count growth under a zero-delay repeated-reset loop; this
  was a measurement artifact of not giving Web Audio's async
  fade-then-`onended` cleanup any real wall-clock time, not a leak. Fixed
  by spacing iterations ~80ms apart; voice counts then oscillate cleanly
  at 0/1 across all 10 resets. See `CYCLOPS-ARCHITECTURE.md`'s Ownership
  Matrix for the measurement note.
- Every pre-existing suite (`test_map.js`, `test_map_surface.js`,
  `test_depth.js`, `test_art.js`, `test_motion.js`, `test_ring_color.js`,
  `test_ripple.js`, `test_completed_flash.js`, `test_feedback.js`,
  `test_willow_integration.js`, `test_particle_integration.js`,
  `test_surface_integration.js`, `test_scene_integration.js`,
  `test_audio_integration.js`): re-run this milestone as regression, **all
  pass**, 0/0 console/page errors. (Two of these initially reported
  `exit=124` in a batch run under a tight 60s harness timeout — not real
  failures; both pass cleanly with a longer timeout, since they were never
  hung, just slower than the arbitrary batch cap.)

No suite in this project is currently red. No suite's pass count is being
reported as anything other than what actually printed on the most recent
run.

## Round-trip status summary

See `CYCLOPS-ARCHITECTURE.md`'s "Final round-trip matrix" for the complete
per-system table. In one sentence: every system with a Map authoring
surface now correctly survives AUTHOR → SAVE → RELOAD → PLAY → STOP,
including a genuinely non-default authored value (not just defaults) —
Light's round trip was the one real bug found and fixed this milestone;
everything else audited (Particles, Surface, Scene) was already correct.
The post-freeze Audio Source extension now has the same non-default-value
round-trip proof via `validation/audio-map-authoring.html`.

## Performance baseline summary

From `test_integrity_stress.js` and the individual systems' own stress
tests (numbers are real measurements from this session's runs, on this
container's hardware — treat as relative/regression-detection baselines,
not absolute guarantees):

- 300 rapid Light property edits + recomputes: ~6ms.
- 60 frames of 25 overlapping Lights × dozens of receivers: ~30-55ms
  total.
- 500 rapid Observation emits: recent-buffer stays at its 24-item cap,
  never grows.
- 40 Scene triggers fired within a single simulated frame: budget-capped
  at 16 dispatched, remainder deterministically deferred/logged, no
  freeze.
- A layered Thunder Audio effect's mid-flight cancellation on Scene exit:
  correctly cancels not-yet-started scheduled layers (verified via
  `AudioSystem.getDebugState()`, not just "it didn't crash").
- Living Scene 01 itself, used as the combined-load benchmark per the
  spec's explicit instruction not to build a separate benchmark scene:
  runs its full stack (Light+Particles+Surface/Reflection+Motion+Audio+
  Scene) without a measured regression against each system's own
  standalone baseline.

## Debt register

Categorized honestly — "intentional and documented" vs. "a real gap
someone should eventually close." Nothing here blocks Foundation Freeze;
see the Freeze decision section for why.

**ROUND-TRIP**
- None known. The one real round-trip bug found this milestone (Cyclops
  Light) is fixed and covered by an automated non-default-value test.

**AUTHORING**
- Compound placement is now closed at the smallest earned scope.
  `CompoundRegistry` definitions name ordinary entity definitions and local
  offsets; `World.compounds` stores only instance id, definition id, anchor,
  and child ids. Map can place, select, translate, delete, undo/redo, save,
  reload, PLAY, and STOP the arrangement as one authored mechanism while each
  child remains an ordinary Entity. Eye, FAIR, and RANDOM are migrated.
  V1 deliberately has no nesting, inheritance, variants, override syncing,
  rotation, or scale, and Scene selection remains independent.
- Same-anchor Surface/entity ordering recurred only at each small core. Tiny
  authored Y offsets remained clear and stable, so an explicit renderer layer
  authoring seam is still a pressure point, not yet an earned extension.
- Cyclops Audio Definitions/Effects remain code-authored content, but the
  former placed-instance gap is closed: Map now offers a registry-backed
  Campfire Audio Source with loop-definition and gain Inspector fields.
  This is intentionally instance authoring, not a waveform/synthesis tool.
- Point Light Map authoring is complete for what the current renderer
  genuinely supports: ordinary position and ON/OFF state plus
  Infinite-Colour influence, intensity, and range. Do not add Spot or
  Directional controls for symmetry; neither has an earned rendering model.
- Surface instance authoring is complete for the renderer's existing
  semantics: registered identity, position/state, reflectivity, roughness,
  reflection opacity, distortion amplitude, and image-reflection choice.
  Definition-level light/environment response and structured Infinite Colour
  data remain registered content rather than fake per-instance controls.
  `surface-hearth-stone` is the production dogfood proof. It defaults to a
  highlight-only stone response but can opt into a faint image reflection
  capped at two nearby World sources through the existing checkbox. Do not
  grow this into a node material editor without creation pressure.
- Cyclops Scene's "environment" (which Light/Emitter/Audio entities
  activate on ENTER) is authored as an id-list in `sceneSeed.js`, not
  through the ScenePanel UI. The panel authors event **bindings**, not
  environment membership. *Deliberate v0.1 scope boundary — the spec for
  this milestone asked for binding authoring, not full Scene authoring.*
- ScenePanel is a structured form, not a node graph — multi-step/branching
  cause→effect logic beyond "one event → several direct responses" isn't
  expressible yet. *Deliberate, matches the spec's explicit "not a
  scripting IDE" instruction.*

**PERFORMANCE**
- No known regressions. Numbers above are baselines, not load-tested at
  scale far beyond Living Scene 01's own footprint — a much larger
  scene (hundreds of simultaneous Lights/Emitters/Voices) has not been
  measured and might reveal new priority-budget tuning needs, per Rule
  Zero's existing decoration-loses-first ordering.

**OWNERSHIP**
- No known leaks. One measurement-methodology pitfall is documented (Web
  Audio's async fade-then-`onended` cleanup needs real wall-clock time in
  a stress loop) so a future test author doesn't misdiagnose the same
  artifact as a leak again.

**TESTING**
- All tests are hand-written Playwright scripts with manual PASS/FAIL
  logging, not a formal test framework (no `describe`/`it`, no CI
  integration, no coverage tooling). This is consistent with the whole
  project's style since v0.1.0 and was not changed this milestone.
- No visual-regression (pixel-diff) testing exists beyond the specific
  pixel-sampling assertions individual tests already make (e.g. Light's
  Willow-canopy-pixel-changes assertion).

**DOCUMENTATION**
- `validation/` contains older, pre-Integrity ad-hoc notes from earlier
  milestones that were not rewritten this pass (out of scope: this
  milestone's mandate was repair + the two new top-level docs, not a
  rewrite of every historical note). They are harmless leftover context,
  not something currently relied on.

**FUTURE CAPABILITY (explicitly NOT built this milestone, by design)**
- Cyclops Bind / Zilo / any observer-perception system. The Presentation
  Provenance section of `CYCLOPS-ARCHITECTURE.md` documents that the
  necessary source-identity seams already exist for a future system like
  this to be built cheaply later — but nothing resembling it exists yet,
  and building it was explicitly out of scope for this milestone.
- A universal/reflection-based serialization framework or schema
  compiler for `MapSerializer` — deliberately not built; the small
  per-definition `extractParams` hook pattern was judged sufficient and
  is easier to reason about per system.

## "Do not break" invariants

These are the properties every future change must preserve — restated
from `CYCLOPS-ARCHITECTURE.md`'s "Rule Zero and the other protected
principles" section, as a scannable checklist:

- Input handling/acknowledgment never waits on any expression system
  (Rule Zero's priority order: input > world/gameplay > core presentation
  > motion/depth > light > important audio > particle quantity >
  reflection quality > ambient detail).
- Every visible/audible property is recomputed live, never cached as
  stale "how it used to look."
- Every meaningful expression has a structured Observation — one per real
  occurrence, never per frame, never per internal step.
- World state stays 2D and free of colors/particles/sounds/screen
  effects; Depth/Light/Particles/Surface/Audio are presentation-only
  illusions over that truth.
- An authored Definition/Asset is consumed as-is at runtime — never
  converted into a second internal format.
- A base colour identity is never overwritten, only influenced;
  influences compose.
- Particles never gain gameplay identity or interaction capability.
- Reflection references the real source Entity/PresentationState; it
  never duplicates or rebuilds them.
- Audio never gates or creates gameplay occurrences — a missing/failed
  Audio effect must never block or change gameplay.
- Scene only calls other systems' own existing public trigger APIs — it
  never renders, animates, or calculates anything itself.
- A new authoring surface always reuses `CommandHistory`/`commands.js` —
  never a parallel undo mechanism.
- A new authoring dropdown is always sourced from a real registry
  (`list*()` / an exported constant) — never hand-typed.
- A missing/stale authored reference is shown as visibly missing in an
  authoring UI — never silently substituted.
- AUTHOR → SAVE → RELOAD → PLAY must reproduce what was authored (see the
  round-trip contract) — test with a non-default value, not just
  defaults.
- STOP always disposes the entire Play-session system stack and never
  writes back into the authored editor World.

## Zilo readiness checkpoint

If a future milestone ever wants a "Cyclops Bind"-style observer (a
system that perceives/reasons about the world's presentation rather than
just rendering it), `CYCLOPS-ARCHITECTURE.md`'s "Presentation provenance
and receptor-ready seams" section documents the four clean tracks available
to it: ordinary Entity presentation, reflected Entity references,
`ParticleSystem.getEmitterProvenance()` plus renderer particle provenance,
and `AudioSystem.getVoiceProvenance()`. These reads point to the real World
and real authored Definitions; they do not create a second model or repeat
calculations. Read that section and run
`validation/provenance-readiness.html` first, but treat the seams as inputs
for creation-first experiments, not as a mandate to build Zilo, Bind, an
observer frame, or another foundational subsystem.

## ZiloPlayer production tests (ZiloPlayer itself is not the current milestone)

ZiloPlayer remains the player/product identity; do not rename it to
DrawPlayer. When Cyclops naturally earns resolution-independent graphical
object authoring, use three restrained mechanisms as real production tests:
The VIBE Mechanical Cyclops Eye, FAIR Infinity, and RANDOM Spiral are now
completed Cyclops-native production assets. All three use engine-native
geometry, Surface, Light, Reflection, Motion, Scene, and Infinite Colour, with
no shuffle semantics or ZiloPlayer integration. They form one restrained
machined family while retaining distinct silhouettes and accents. The next
step is not automatically ZiloPlayer; creation should first decide whether the
now-repeated grouped-composition friction earns the small general seam above.

A future ZiloPlayer fullscreen mode must preserve its authored logical
display resolution and embed that display inside a restrained CLEAN, DEPTH,
or AMBIENT presentation surround. The surround presents the player; it does
not become the show. These are future capability tests and must not reorder
creation-first Play Engine development.

## First recommended action

Begin from `validation/all.html` at **1572/1572** and the Calibrated Sample
Return v1 map in Edit/STOP. Existing language fully expressed authored
withholding, exactly-one identity, pickup/carry, gate return and explicit
acceptance; do not promote spawning, inventory or production architecture.
A useful next creation candidate is a small receiver-side sample verification:
after explicit handoff, request one bounded inspection/readout while the same
sample remains present. Attempt it with current Scene, Move, Motion, Manaic,
Light and Surface language first. This is a recommendation only, not an
automatic workshop-chain phase.

## Foundation Freeze decision

Per the originating spec, Foundation Freeze may be declared only if all of
the following are genuinely true — not aspirational. Each is checked
against this session's actual, just-run results:

1. **Core tests pass, or failures are explicitly documented** — ✅ every
   suite is green (see "Honest test status" above); zero undocumented
   failures.
2. **Round-trip guarantees are established** — ✅ the one real bug found
   (Light) is fixed and covered by a non-default-value automated test;
   every other system audited was already correct. Post-freeze Audio Source
   authoring now carries its own packaged non-default round-trip proof too.
3. **Scene bindings are authorable through the supported UI** — ✅
   ScenePanel, verified end-to-end (author → save → real page reload →
   verify → PLAY → trigger → undo/redo → trigger again) with zero source
   edits mid-test.
4. **Combined systems coexist** — ✅ Living Scene 01 runs its full stack
   (Light+Particles+Surface/Reflection+Motion+Audio+Scene) without a
   measured regression against standalone baselines; the mandated
   semantic-count, bounded-buffer, and event-storm-budget tests all pass.
5. **Runtime cleanup works** — ✅ Scene-owned Audio Voices are correctly
   cancelled on Scene exit, including mid-flight scheduled layers; PLAY→
   STOP disposes the entire session stack and never contaminates the
   authored World (byte-identical-before-and-after assertions across
   three suites).
6. **Rule Zero remains healthy** — ✅ nothing this milestone added new
   per-frame cost to input handling; the one new authoring surface
   (ScenePanel) runs only in Edit mode, disabled during PLAY, on the
   editor's own lightweight render loop, not the gameplay clock.
7. **Architecture is documented** — ✅ `CYCLOPS-ARCHITECTURE.md`.
8. **Handoff is complete** — ✅ this document.

**Foundation Freeze is DECLARED for Cyclops Integrity v0.1.** The
foundation — World/Entity/Interaction pipeline, Presentation/Observation,
Depth, Art/Motion/Infinite Colour, Light, Particles, Surface/Reflection,
Scene, Audio, and Cyclops Map's authoring surface for all of the above —
is consolidated, round-trip-correct where it claims to be, and documented
honestly, including its real remaining gaps (see Debt register). "Freeze"
here means: safe to build the next real milestone or creation-earned
authoring extension on top of this
without first re-litigating whether the foundation itself is sound — it
does not mean no future bug will ever be found, and it does not mean any
item in the Debt register above is now silently promoted to "fixed."
