# Cyclops Play Engine — Handoff

**Milestone:** Cyclops Integrity v0.1 ("Foundation Consolidation & Work
Handoff")
**Status:** Foundation Freeze — **DECLARED** (see "Foundation Freeze
decision" below for the full acceptance-criteria walkthrough; this is not a
rubber stamp, read that section before relying on the word).
**Date:** 2026-09-05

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
  home.html, play.html, workshop.html                       # player shell: Home, a creation, the Workshop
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
    manaic/          authored Impact rules + optional event→Impulse routing
    eye/             optional semantic bindings + LOOK/BLINK/PUPIL resolver
    observation/     bounded observer-facing structured meaning record
    content/         ContentRegistry + *Seed.js authored content, MapSerializer,
                     DrawPlayer Mark I parts + Mark I/II saved MapData
    map/             Cyclops Map: main.js, CommandHistory/commands, EditorInput,
                      PlayMode, ui/Palette.js, ui/Inspector.js, ui/ScenePanel.js,
                      ui/ParticlePanel.js, ui/ManaicPanel.js,
                      ui/EyePerformancePanel.js, ui/Chrome.js
    engine/          GameLoop, Engine composition
    rendering/       CanvasRenderer, Camera
    zilo/            ZiloCyclopsDisplay adapter, ZiloShuffle behavior, player composition
  validation/        (older ad-hoc validation notes/scripts from earlier milestones)
  zilo.html, zilo-style.css  # one final evolving ZiloPlayer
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
- `http://localhost:8000/home.html` — Play Engine Home: the player's list of
  playable creations (`src/content/creations.json`); each opens through
  `play.html?creation=<id>` and returns with "← Play Engine"; the Workshop
  (`workshop.html`, the unchanged Cyclops Map under the same bar) is one
  quiet link away
- `http://localhost:8000/index.html` — the standalone runtime demo
- `http://localhost:8000/map.html` — Cyclops Map (editor + PLAY/STOP)
- `http://localhost:8000/art.html`, `motion.html`, `scene.html` — the
  content tools

For everyday use, the Play Engine launcher (`../launcher/`, outside
`cyclops-engine/`) owns a stable local service at `http://127.0.0.1:8790`,
whose `/` opens Play Engine Home. Its "Cyclops Play Engine" menu entry opens
Home in the default browser. Play Engine is not integrated into CyclopsView
yet; that work is paused (see `../launcher/README.md`). The launcher changes
nothing in the engine; the ad-hoc `http.server` route above keeps working.

**Agent Play Lounge** (`../lounge/`, outside `cyclops-engine/`, like the
launcher): agents connected to the Cyclops CLI play the catalogued creations
headless, in Node, through the real PlayMode. Input is Intent, reading is
Observation and World truth, time moves only when the agent waits. Line
session (`node lounge/cyclops-play-lounge.mjs`), `--json` and `--mcp` modes;
records under `~/.local/state/cyclops-play-engine/lounge/` are what the CLI
project page's Lounge view reads. Every limit is checked before any call and
every stop is typed. See `../lounge/README.md` and
`../lounge/LOUNGE-RECORD-CONTRACT.md`; `node --test lounge/tests/*.test.mjs`
(14 checks) hashes `src/` (outside `src/content/saved/`) to prove the engine is
unchanged by play. Saved lounge creations live in `src/content/saved/<id>/`; a
published one is one `creations.json` entry with a `map` reference, opened on
its base creation's page (`goblin-bell.html?creation=<id>`). Chime Meadow is
the first, published by its creator; Home validation H11 covers it.

**Adding a creation to Home** is data only: one entry in
`src/content/creations.json` (`id`, `title`, `summary`, `entry` — a page in
`cyclops-engine/` itself — `status` `preserved` | `preview`, optional
`statusNote`, `poster` under `src/content/posters/`, `accent`). List only a
creation that genuinely plays from its own page, with a truthful status.
`src/home/catalogue.js` validates the list; an invalid entry is dropped and
named on Home, never half-shown. `validation/play-engine-home.html` covers it.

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

`validation/ziloplayer-integration.html` adds thirty-two checks for the first
ZiloPlayer consumer slice. It proves product identity, basic controls, honest
FAIR/RANDOM/VIBE traversal, all three real compound identities, ordinary child
ownership, structured Infinite Colour, real Light/Reflection response,
Scene-conducted Motion, one existing CanvasRenderer, fixed 987 × 610 logical
resolution, presentation preferences across reload, and byte-identical World
truth after display STOP. Packaged total at that milestone: **223/223**.

`validation/particle-authoring.html` is the first canonical-foundation gate
added after the repository audit. Its twenty-one checks drive the real Map UI
through point-burst definition creation/tuning, undo/redo, ordinary emitter
placement, MapData/localStorage reload, real ParticleSystem Play, controlled
seed reproducibility, capacity pressure/provenance, ZiloPlayer interchange,
and byte-identical Stop restoration. The prior 223 checks remain green, for a
current packaged total of **244/244**.

`validation/reflection-v0.html` is the next canonical-foundation gate. Its
twenty-four checks prove ordinary Surface capability authoring, undo/redo,
save/reload, a current-transform plane, a derived Camera, one same-World
render-only pass, current Motion/Particles/Light/material response,
depth/occlusion clipping, resource-failure fallback, structured provenance,
bounded measured cost, one-sided skipping, ZiloPlayer parity, target cleanup,
and byte-identical Stop. The prior 244 checks remain green, for a current
packaged total of **268/268**.

`validation/manaic-v0.html` is the current canonical-foundation gate. Its
thirty-four checks prove a real Mine-produced `world:impact`, optional
authored event→Impulse translation, current-World radius query and linear
attenuation, temporary Particle speed/direction modulation, explicit Light
response/decay, failure isolation, emergent Reflection, structured
provenance, authoring preview, undo/redo, save/reload, Play/Stop, ZiloPlayer
parity, and legacy opt-out. The prior 268 checks remain green, for a current
packaged total of **302/302**. The four older visual integration harnesses
also continue to load and render cleanly.

`validation/surface-response-v0.html` is the next canonical-foundation gate.
Its twenty-five checks prove the smallest honest response over the existing
reflectivity scalar: explicit authoring, undo/redo, real editor preview, a
live base/contribution/expressed trace, shared-definition isolation, live-base
editing, expiry without restore writes, save/reload of configuration only,
real Mine→Manaic→Surface/Particle execution, current planar Reflection,
failure isolation, Play/Stop cleanup, ZiloPlayer parity, and legacy opt-out.
All prior checks remain green, for a current packaged total of **327/327**.

`validation/influence-v0.html` is the current canonical-foundation gate. Its
twenty-two checks prove the earned domain-neutral scalar extraction: zero,
one, and multiple order-independent contributions; independent removal; live
base; invalid/signed values; metrics; source neutrality; preserved Light and
Surface semantics; generic-versus-domain inspection; no direct authoring or
persistence; real Play; ZiloPlayer parity; and clean Stop. The prior 327 checks
remain green, for a current packaged total of **349/349**.

`validation/manaic-propagation-v0.html` is the current canonical-foundation
gate. Its thirty-three checks prove legacy instant compatibility; authored
mode/speed with undo/redo and save/reload; bounded long-lived radial delivery;
static near/far arrival without early/repeat delivery; unchanged falloff and
speed/strength independence; live response lookup; safe deletion/failure;
multi-wave Light/Surface Influence overlap and Particle budgeting; structured
inspection plus editor-only debug rendering; cleanup; Reflection observation
without advancement; Play/Zilo parity; and byte-identical Stop. The prior 349
checks remain green, for a current packaged total of **382/382**.

`validation/movement-source-v0.html` proves the smallest source-independent
movement semantic: one successful direct move publishes exactly one commit at
Movement-owned completion; input/Intent/blocked/zero-distance/interaction-
approach movement do not. Optional Manaic binding, complete provenance,
save/reload, clean Stop, and exact Zilo parity are green in 24 checks. Total:
**406/406**.

`validation/reactive-world-compound-v0.html` loads the checked-in, normally
authored `src/content/seed/reactive-world-compound-v0.map.json` and proves one
movement cause across independent Particle, Light, Surface/Influence,
Reflection, Scene/Motion, and Zilo paths. Its 34 checks bring the total to
**440/440**.

`validation/perceptable-showcase-v0.html` is the product-facing content proof.
It authors a tiny room through normal Map controls, verifies near/far canvas
changes without debug UI and full provenance with inspection, and runs the
exact same saved MapData in ZiloPlayer. Its 31 checks establish the pre-Eye
promoted total of **471/471**. The saved content is
`src/content/seed/perceptable-reactive-world-showcase-v0.map.json`; it adds no
Perceptable-specific engine architecture.

`validation/eye-semantic-performance-v0.html` closes the final audited
semantic-performer gap without replacing the Eye's existing Scene/Motion
path. Its 26 checks cover optional authoring, normal undo/redo and MapData
round trip, real ActionSystem input, event/state lifetime, sparse
LOOK/BLINK/PUPIL coexistence, deterministic priority/ties, inspectable
suppression, no-expression-debt fallthrough, retriggering, safe invalid data,
clean Stop, and identical resolution in Play Engine and ZiloPlayer. All prior
471 checks remain green: **497/497** foundation baseline.

This checkout has no Node test runner or `test_*.js` files. Earlier handoff
revisions listed those historical commands, but they are not executable
repository reality and must not be reported as current coverage. The current
suite is the 34 assertion pages in `validation/`, served through the same
browser module path as the products:

- packaged regression: Mechanical Eye 25, compound composition 50, FAIR 23,
  RANDOM 23, shared family 11, ZiloPlayer 295, Audio Map 8, campfire 15, Scene
  panel 8, provenance 10, Reflection Map 18, production authoring 29,
  DrawPlayer Mark I 52, DrawPlayer Mark II 49, Move Network v1 45,
  Maintenance Vignette 43, Two-Station Spatial Continuity 51, Ordinary Cargo
  Handoff 40, Workshop Hoist Handoff 55, Ordinary Workshop Process 46,
  Downstream Delivery 45, Recipient Release / Outflow 47, Outflow Pickup /
  Third-Mechanism Transfer 60, Processed Cargo Installation / Machine
  Activation 68, Open Gate Traversal 59 — **1175/1175**;
- foundation gates: Particle authoring 21, planar Reflection 24, Manaic/Light
  34, Surface response 25, Influence 22, Manaic propagation 33, Movement
  source 24, reactive compound 34, Perceptable showcase 31 — **248/248**;
- Eye Semantic Performance: **26/26**.

Each assertion page ends in `Failures: 0`. `willow-integration.html`,
`light-integration.html`, `particle-integration.html`, and
`surface-integration.html` are live visual harnesses rather than assertion
suites; all four also boot and render. Current total: **1449/1449** across 35
assertion pages.

## Authoring workflow (Cyclops Map, in real UI terms)

1. Open `map.html`. The Palette (left) lists placeable content —
   entities, tile-paint tools, Emitter presets.
2. Click a palette entry, then click the canvas to place/paint. Click an
   already-placed entity to select it; the Inspector (right) shows its
   editable fields (Light/Surface entities get live numeric/text fields
   there; edits apply immediately and are undo-able).
3. **Make Reusable Composition** can collect successive ordinary selections,
   name their local arrangement, and add it directly to the Palette. It saves
   definition metadata plus normal child entities; it does not create a
   renderer object or permit nested compositions.
4. **Motion Assets** discovers clips saved through `motion.html`; Adopt into
   Map carries the complete clip through interchange and exposes it to Scene.
5. The **Scene panel** (bottom) lets you pick the
   Scene bound to this map, add/edit/remove event bindings (a name, a
   cooldown, and one or more responses targeting Light/Motion/Particles/
   Surface/Audio — each response's own fields are populated from that
   system's real registry, never hand-typed), and fire a "Trigger" button
   to test a binding live once you're in PLAY mode.
6. The **Manaic V0** section authors the optional real-impact or direct-
   movement-commit rule and can
   preview one clearly labelled Impulse at the selection/view centre. Point
   Lights expose their explicit response opt-in, strength, and lifetime in
   the Inspector. Preview never creates a fake world ImpactEvent.
7. Selecting a Mechanical Eye part exposes the optional **Eye semantic
   performance** panel. It binds an event or explicit state to existing
   registered Motion clips over LOOK/BLINK/PUPIL channels; preview enters at
   that semantic boundary and the trace names the winning route.
8. Ctrl+Z / Ctrl+Shift+Z (or the toolbar buttons) undo/redo — one step per
   finished user action, whether it touched the canvas, the Inspector, or
   either authoring panel.
9. Save writes the current World (including portable composition/Motion and
   authored Scene/Eye bindings)
   to a downloadable JSON file / localStorage; Load rebuilds a fresh World
   from that JSON — this is the exact same path a save/reload in the field
   would take.
10. PLAY builds a **fresh, separate** runtime World from the current
   authored state (`serializeWorld` → `buildWorldFromMapData`) and runs the
   real Engine/PresentationSystem/DepthSystem/LightSystem/ParticleSystem/
   ReflectionSystem/SceneSystem/AudioSystem/ManaicSystem/EyePerformanceSystem
   stack against it — nothing here is a preview approximation. STOP disposes
   that whole stack and returns you to the untouched authored World; nothing
   a Play session did can leak back into what you're editing.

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
- **Cyclops Particles** — the original runtime remains intact and now has the
  smallest earned Map definition-authoring/interchange seam. Its focused
  21-check gate and the prior suite are green: 244/244 total.
- **Surface/Reflection** — the compatible local Surface-echo behaviour remains
  green, and the missing planar reflected-camera/current-world path is now
  promoted. ReflectionSystem derives one bounded view and provenance;
  CanvasRenderer owns its transient target and shared render path. Stop
  releases it. The focused gate plus prior suite are green at 268/268.
- **Manaic / Light Response** — one optional real-impact orchestration path is
  promoted. Manaic owns event→Impulse translation and spatial routing;
  Particle/Light own expression and lifetime; Reflection sees their current-
  world result normally. The focused gate plus prior suite are green at
  302/302.
- **Surface Response** — one optional `impact` response over the already-real
  reflectivity scalar is promoted. The existing Surface/Reflection owner keeps
  per-entity temporary state and material meaning; authored/shared truth stays
  unchanged. The focused gate plus prior suite are green at 327/327.
- **Influence V0** — the duplicated Light/Surface live-base resolution pattern
  is now one small scalar runtime mechanism. Domains still own all meaning,
  timing, clamps, and authoring. The focused gate plus prior suite are green at
  349/349.
- **Manaic Propagation V0** — the existing Impulse profile now optionally
  owns bounded time-of-flight delivery. Source truth remains immediate;
  Manaic owns arrival time only; Light/Surface/Particles own response and
  overlap. Static receiver geometry is snapshotted, response meaning is live
  at arrival, editor debug is non-product, and Play/Zilo/Stop/interchange are
  green at 382/382.
- **Movement Source V0** — direct Movement alone owns one optional successful
  `movement:committed` occurrence. It remains valid without Manaic and gains no
  presentation fields. Play/Zilo/Stop/interchange are green at 406/406.
- **World-Timed Resolution (R3) V1** — accepted 2026-10-01. A world-owned
  moment (scheduled, or an opted-in autonomous body's own ARRIVED/BLOCKED)
  reads current authoritative World truth on the simulation clock and applies
  authored existing effects; Observation records one `world.moment.resolved`.
  Ordinary Movement is unchanged (frozen golden reference). See "World-Timed
  Resolution (R3) v1" below.
- **Reactive World Compound Proof V0** — one normal MapData composition proves
  the complete independent-owner chain, bounded cost/provenance, failure
  isolation, and explicit cleanup at 440/440.
- **Perceptable Reactive-World Showcase V0** — style remains authored content:
  a small room makes one movement response visibly travel through contrasting
  ordinary surfaces/lights/particles and a restrained current-world mirror.
  Normal pixels, inspection, save/Stop, and Zilo parity establish the 471/471
  pre-Eye baseline.
- **Eye Semantic Performance V0** — optional Map-authored event/state
  bindings create session-only performances over three bounded channels.
  EyePerformanceSystem owns presence/conflict/inspection and delegates all
  animation to existing Motion/Presentation. Legacy Scene performances remain
  intact; real Action input, authoring, invalid fallback, Stop, and Play/Zilo
  parity establish the 497/497 foundation baseline.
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
- **ZiloPlayer source-display correction** — the user-confirmed DrawPlayer DOM,
  CSS, and richer centre-display source are now the implementation baseline,
  not design inspiration for a rebuilt shell. Product behavior remains behind
  the original controls; the recovered display body supplies the one visible
  canvas. The first real-playback pass now composites the selected transparent
  Cyclops mechanism inside that display instead of leaving the semantic donor
  invisible. The genuine-audio pass now exposes the existing Web Audio graph's
  bounded overall/low/mid/high measurements through one cached read-only
  snapshot. A cadence-bounded bridge lets existing Manaic/Influence/Light,
  Surface/Reflection, Particles, Scene/Motion, and Eye owners perform four
  selectively authored roles without changing traversal or World truth.
  Expression Composition v1 maps overall/low/mid/high to restrained
  presence/weight/structure/detail. Track Transition Performance v1 gives
  every genuine track change a bounded SETTLE → HANDOFF → ARRIVE performance.
  Direct/Next/Previous reasons remain explicit; natural completion preserves
  its FAIR/RANDOM/VIBE selector. It reuses Scene/Motion, Eye, EventBus/Manaic,
  Light, Surface/Reflection and presence ownership, with two replaceable timers
  for interruption and a 1.2-second maximum wait for genuine autoplay arrival.
  VIBE Continuity Memory v1 now learns only from genuine session plays,
  completion/interruption, likes, successful transitions, recent path, and
  bounded overall/low/mid/high averages. Its deterministic winner explanation
  enters the existing transition/Eye path; insufficient evidence reports a
  forward-order fallback. Factual evidence may now survive product restart by
  exact track identity; active play and prior decisions remain session-only and
  nothing enters MapData.
  VIBE Attention Performance v1 adds only authored product-to-Eye mappings:
  IDLE, LISTENING, CONSIDERING, FOUND, UNCERTAIN, and HANDOFF reuse the existing
  Scene/Motion clips and LOOK/BLINK/PUPIL resolver. Direct/Previous replacement,
  pause, mode change, and Stop cancel stale cues through existing reset/retrigger
  semantics; Observation retains the bounded causal trace. Living Display v2
  then promotes the existing room through the same transparent receptor: real
  Surfaces, four Lights, restrained Reflection, 20 bounded ambient motes, and
  ordinary fixtures form background enclosure, mechanism recess, and foreground
  floor/threshold. The receptor uses source-over only to place the already-
  resolved frame and owns no rendering semantics. Session Flow v1 now projects
  genuine browser outcomes as Recent / Now / Possible Next: FAIR may expose
  uncommitted eligibility, RANDOM remains unknown until traversal, and VIBE only
  previews an evidence-backed candidate. History retains frozen DIRECT,
  PREVIOUS, NEXT, FAIR, RANDOM, or VIBE provenance and is bounded. Finalized
  outcomes may now survive restart; current-session counters remain transient.
  Presence Choreography v1 places FAIR left, RANDOM right, and VIBE centrally
  within the same room. Mode changes reuse generic `withheld` plus a 90 ms
  incoming reveal and 260 ms outgoing settle; rapid requests replace those two
  timers through a generation token. Existing Scene/Motion, Eye LOOK,
  Presentation, Light, and Reflection owners perform the visible handoff.
  Presence history is bounded to 24 and cleared on Stop; no presence state is
  serialized.
  Library Presence & Track Arrival v1 now records the genuine Zilo-owned path
  AVAILABLE → SELECTED → LOADED → PLAYING → PAUSED/COMPLETED/SKIPPED, with
  REPLACED reserved for a rapid pre-play supersession. It freezes the true
  DIRECT/PREVIOUS/NEXT/FAIR/RANDOM/VIBE cause, links successful playback to the
  session history and existing VIBE evidence, and attributes the one measured
  signal only after real `playing`. The source display receives distinct
  selection/load/play signals; only genuine playing emits the small authored
  Manaic arrival received by the existing ambient Light and floor Surface/
  Reflection owners. Import/search never reset current presence. The trace is
  capped at 24 arrivals and 16 phases each, stays session-only, and creates no
  media database, metadata service, theme generator, or Cyclops LibrarySystem.
  Zilo Direct Presence v1 then reuses the recovered display's existing pointer
  listener and contain-fit 987 × 610 projection. One thin callback carries the
  logical sample through the existing Camera into the semantic Eye LOOK
  channel. Entry delay, material movement, cadence, and self-settle limits make
  the acknowledgement sparse; product/VIBE meaning and track transitions win,
  while audio continues independently. FAIR/RANDOM receive no pointer response.
  The bounded trace is transient and Stop-cleared; no pointer state reaches
  MapData and no input, gaze, interaction, camera, or environment system was
  added.
  Durable Memory & Resume v1 adds one versioned Zilo-owned local JSON record.
  It remembers explicit preferences, bounded track descriptors, likes,
  finalized/interrupted listening history, FAIR counts by track identity, and
  factual VIBE outcomes/transitions/four-band summaries. The playable Library
  remains empty after restart: no `File`, object URL, permission, audio state,
  position, transition, Eye/pointer state, or Cyclops runtime is restored. Exact
  path/name + size + modified-time re-import reconnects evidence without
  autoplay; title collisions remain unrelated. Malformed/old state defaults
  safely and the former preference key is adopted once. This is product memory,
  never World/MapData, and no database/cloud/filesystem service was added.
  Zilo Track Identity v1 now turns the exact collision-safe track key and, once
  eight genuine samples exist, the existing factual four-band signature into
  one of eight restrained authored room responses. New/unheard tracks stay
  neutral. The product chooses the response name only; Presentation, structured
  Infinite Colour, Light, Surface, Reflection, and CanvasRenderer retain their
  existing ownership. SETTLE clears the outgoing identity, ARRIVE presents the
  incoming identity, and measurements may refine a pending arrival without
  presenting it early. Choices/winners stay transient; exact re-import
  recomputes the same known identity from durable evidence. Real-music dogfood
  used four stereo MP3s (62–120 minutes) with nine spaced playback samples each.
  All four honestly measured low-dominant in this related corpus, so no forced
  mid/high variety was fabricated; left/right alternatives kept variation
  slight.
  Zilo Environmental Memory v1 leaves one faint 1.8-second trace when a
  genuinely played, sufficiently measured track reaches transition SETTLE.
  The trace reuses eight authored Track Identity alternatives on only three
  ordinary Lights and two reflective Surfaces. Presentation's existing decay
  envelope removes it; Infinite Colour, Light, Surface, Reflection, and the
  renderer keep their existing interpretation ownership. A new transition
  explicitly clears/replaces the prior named response, so rapid skips retain at
  most one trace. Current Track Identity and genuine measured expression remain
  authoritative; Eye attention, particles, traversal decisions, transitions,
  and audio measurements never linger. The causal record is capped at 12,
  Stop/reload clears it, and neither durable Zilo memory nor MapData can contain
  it. Real-player dogfood across four long stereo MP3s, all three modes, direct
  changes, rapid skips, pause/silence, and natural completion found the effect
  subtle enough to improve continuity without accumulating or obscuring the
  current track. Focused result: **242/242**; complete suite: **707/707**.
  Zilo AMBIENT Surround Reception v1 then replaces only the recovered display's
  direct dynamic-edge writer. Cyclops publishes a bounded resolved descriptor
  containing ceiling/floor/accent hues, one presence scalar, settled state, and
  concise current mechanism / Track Identity / Environmental Memory provenance.
  A tiny Zilo product receptor applies that result to the four existing edge
  variables in AMBIENT only. CLEAN/DEPTH isolate completely; Stop settles to
  zero and clears both capped histories. Publication is cadence/material-change
  bounded and no World/entity/receiver/raw-audio/colour recipe crosses the
  boundary. Four real stereo MP3s, all modes, transitions, pause/silence,
  window/fullscreen, and contain-fit projection produced a faint ~0.030–0.041
  edge instead of the historical direct ~0.229 value. Focused result:
  **254/254**; complete suite: **719/719**.
  DrawPlayer display → Cyclops Migration Proof v1 then audits the recovered
  render plan by responsibility and promotes only its embedded ceiling
  star/point-light field. The 52 historical procedural points are inactive in
  shipping; four ordinary Cyclops `ceiling-point` entities now use authored
  position/depth, structured Infinite Colour, tiny Point Lights, and selective
  high-detail response through existing Manaic/Influence/Light ownership. The
  `drawplayerReference=ceiling-stars` A/B path restores the historical owner and
  withholds the Cyclops points, preserving a single owner. No comparison state
  enters MapData or product memory, and all other historical display roles
  remain untouched. Focused result: **261/261**; complete suite: **726/726**.
  DrawPlayer Display Migration Pass 2 then promotes exactly one further
  overlapping responsibility: the floor/ceiling horizon bridge. Shipping
  retires only `drawHorizonBridge`; the existing authored `horizon-bridge`
  Surface/renderable becomes the production owner with structured Infinite
  Colour, a restrained Point Light, and selective measured-structure plus
  HANDOFF/ARRIVE response through existing Presentation, Manaic, LightSystem,
  and CanvasRenderer ownership. `drawplayerReference=horizon-bridge` reverses
  only those owners for a mutually exclusive A/B comparison. The 987 × 610
  seam, enclosure depth, AMBIENT restraint, and contain-fit projection remain
  coherent; comparison state never persists and every other historical role
  remains untouched. Focused result: **268/268**; complete suite: **733/733**.
  DrawPlayer Display Migration Pass 3 promotes exactly the historical ambient
  floor colour field. Shipping retires `drawAmbientFloorHue`; authored
  floor/threshold Presentation and two lower-flank Point Lights now own it
  through existing Infinite Colour, Manaic, LightSystem, and CanvasRenderer.
  `drawplayerReference=ambient-floor` reverses only those owners for A/B. The
  response survives save/reload, receives measured presence plus
  HANDOFF/ARRIVE, remains transient where appropriate, and restores cleanly on
  Stop. Focused result: **275/275**; complete suite: **740/740**.
  DrawPlayer Display Migration Pass 4 promotes exactly the isolated historical
  edge-vibrance layer. Shipping retires `drawEdgeVibrance`; the existing
  ceiling rail, side uprights, and threshold line own the role through
  Presentation, structured Infinite Colour, restrained Point Lights, Manaic,
  LightSystem, and CanvasRenderer. `drawplayerReference=edge-vibrance` restores
  only the source layer while withholding all four Cyclops owners. Quiet and
  AMBIENT-fullscreen A/B, measured presence, modes, transitions, save/reload,
  and Stop remain green. Focused result: **282/282**; complete suite:
  **747/747**.
  DrawPlayer Display Migration Pass 5 re-audits the remaining ledger and
  promotes exactly `logicalRenderPlan.ambient` → `drawAmbientSideHue`.
  Shipping retires only that historical output. Two existing side Surfaces
  plus two invisible authored upper-flank Point Lights now preserve its broad
  left/right colour role through Presentation, Infinite Colour, Manaic,
  LightSystem, and CanvasRenderer. `drawplayerReference=side-ambience`
  restores only the preserved source field while disabling/withholding those
  Cyclops contributions. Quiet and controlled measured-presence A/B,
  FAIR/RANDOM/VIBE, windowed/AMBIENT fullscreen, save/reload, and Stop remain
  green. Focused result: **289/289**; complete suite: **754/754**.
  DrawPlayer Display Migration Pass 6 then promotes exactly the passive
  atmospheric enclosure. Shipping retires `drawPassiveMusicAtmosphere`; the
  already-authored ambient Light and bounded room-mote Emitter are its single
  owner through existing Presentation, Manaic, LightSystem, ParticleSystem,
  Infinite Colour, and CanvasRenderer behavior.
  `drawplayerReference=passive-atmosphere` restores only the historical layer
  while withholding those two entities. Quiet/measured A/B plus three long
  stereo MP3s and the short PCM source, FAIR/RANDOM/VIBE, transitions,
  windowed/AMBIENT fullscreen, save/reload, provenance, and Stop remain green.
  The opaque base backdrop was not forced:
  the current late flattened Cyclops canvas cannot place an opaque backplane
  beneath historical foreground work. Focused result: **295/295**; complete
  suite: **760/760**.

## Archived test status (producing session's recorded results)

The entries below preserve evidence from the earlier producing session. Their
standalone scripts are absent from this checkout, so these numbers were not
re-run during the current foundation execution and are not included in the
current 760-check executable suite:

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

At the time of that archived run no suite was red. Current executable truth is
the 23 browser assertion gates listed above, all freshly green.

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

The following are archived measurements from `test_integrity_stress.js` and
the individual systems' earlier stress runs. The scripts are absent here, so
treat these as historical relative baselines, not fresh measurements or
absolute guarantees:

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

**WORLD-TIMED RESOLUTION (R3) V1**
- Nine known risks/V1 limits are recorded, deliberately unfixed, in "World-Timed
  Resolution (R3) v1 → Known risks and V1 limits" below. None blocked
  acceptance. The first of them is now promoted to the EXPRESSION ISOLATION
  debt below.

**EXPRESSION ISOLATION — production-reachable debt (promoted 2026-10-01)**
- Expression runs synchronously inside authoritative state changes:
  `EffectSystem` → `EventBus.emit` → `PresentationSystem` → a content
  response's `visual.audio` / `visual.particles` / `visual.lightFlash`.
  Nothing catches an error on that path. Goblin Bell Slingshot (uncommitted
  creation, `goblin-bell-slingshot-report.md`) makes this reachable from
  ordinary production content.
- **Reproduction:** on `goblin-bell.html`, make `play.audio.trigger` (or
  `particles.triggerBurst` / `light.fireLightning`) throw, then release the
  sling.
- **Consequence:**
  - The release's effect list stops after `sling-1 → FIRING`. The pouch is
    unspent, no stone is created, nothing is armed, and the round is
    soft-locked.
  - In live PLAY the exception also escapes `GameLoop._frame` before it
    schedules the next frame. The simulation and canvas halt: 0 further
    steps, and the player cannot move.
  - Only STOP → PLAY recovers.
- Graceful failure modes are unaffected and identical to normal play: Web Audio
  unavailable (AudioSystem's designed no-op path), particles off, flash off,
  muted, or absent.
- **Not fixed.** Remediation is a separate architectural/debt task requiring
  its own review. Do not patch EventBus, EffectSystem, audio, particles,
  presentation or interaction processing inside a creation run.

**FUTURE CAPABILITY (explicitly NOT built this milestone, by design)**
- Cyclops Bind or another observer-perception system. The Presentation
  Provenance section of `CYCLOPS-ARCHITECTURE.md` documents the source-
  identity seams a future receptor could use. ZiloPlayer now exists as a
  thin product consumer, but it is not such a perception system and no
  generalized Bind layer was invented for it.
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
- ~~World state stays 2D~~ — RETIRED (spec 2026-11-04): a World may carry
  a geometry space (`world.space`, see "Spaces: tile and geometry" in
  `CYCLOPS-ARCHITECTURE.md`). World state still stays free of
  colors/particles/sounds/screen effects; Depth/Light/Particles/Surface/Audio are presentation-only
  illusions over that truth.
- Tile movement path unchanged; geometry bodies move only through
  GeometrySpace (nothing else writes a geometry body's position).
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
- A world moment (R3) never touches player Intent, Actions or Movement
  targets; it changes the World only through its authored existing effects.
- Movement reports ARRIVED/BLOCKED only for bodies that opt in with
  `movement.announcesOutcome`; every ordinary body, the player included,
  moves exactly as `validation/r3-movement-reference.golden.json` records.
- Pending world moments, their timers and recurrence position never enter
  MapData; STOP ends every pending moment without consequence.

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

## ZiloPlayer final product merge

ZiloPlayer remains the player/product identity; DrawPlayer and the thin first
slice are archived reference, not competing shipping paths. `zilo.html`
starts from the original working player's actual document structure, and
`zilo-style.css` begins with its exact two stylesheets. The matte three-column
layout, complete local-library interaction surface, living-display frame,
responsive rules, and restrained acid-lime language are source-preserved.
The richer centre display is also sourced from the confirmed DrawPlayer
`app.js` and its exact supporting modules. Product behavior remains behind the
original IDs in `ZiloLibrary`, `ZiloShuffle`, and `main.js`.
See `ORIGINAL-DRAWPLAYER-MIGRATION.md` for the untouched source location,
recorded hashes, source-level diff boundary, and validation evidence.

The confirmed DrawPlayer runtime owns the visible centre display: its room,
reflective sides, lighting, geometry, motion, colour, pointer response, and
audio-reactive expression are not approximated. Its former monolithic
file/library/shuffle/transport head is excluded so Zilo still has one product
owner and one audio element. `ZiloCyclopsDisplay` runs on a detached canvas and
now supplies the selected authored compound as transparent renderer output to
the recovered display's `WORLD_CONTENT` layer. It retains the ordinary
Compound/Scene/Motion/Eye/Light/Surface/Reflection/Particle owners and engine
interchange proofs; neither the product nor recovered renderer reinterprets its
children. The boundary remains transitional—do not claim the rest of the
historical display internals have already been promoted into Cyclops.

FAIR is least-played and RANDOM is honest and immediate-repeat-safe. VIBE
Continuity Memory v1 uses only observed session evidence: successful playback,
completion or interruption, likes, genuine previous→next playback, recent
path, and rolling averages of the existing overall/low/mid/high measurements.
The small deterministic score and every winner are inspectable. When evidence
cannot distinguish candidates, VIBE explicitly reports LEARNING and follows
forward library order. Recent tracks are withheld and neutral ties stay in
order. No duplicate graph, tempo, mood, genre, key, emotion, AI, or musical
understanding is invented.

Only a successful browser `playing` signal starts a listening record and drives
Scene/Motion or Eye semantic performance; loading is silent. VIBE state belongs
to ZiloPlayer, remains bounded and session-only, and never enters World or
MapData. Display Stop/start keeps the listening session; page reload starts
clean. The chosen evidence snapshot follows the winner into Track Transition
Performance and the normal engine card shows one concise reason. The Eye reuses
LOOK/BLINK/PUPIL; it does not represent cognition.

Track Transition Performance v1 gives each genuine selection a short SETTLE →
HANDOFF → ARRIVE progression. Natural completion preserves the active mode as
selector; direct, Next and Previous remain explicit reasons. Existing
Scene/Motion, Eye, EventBus/Manaic, Light, Surface/Reflection and presence
owners perform it. Two replaceable timers make rapid input latest-request-wins;
autoplay arrival waits for genuine `playing` only up to a 1.2-second bound.
Stop clears the bounded transition trace and no runtime phase enters MapData.

Zilo Living Display v2 makes the existing Cyclops-authored room visible through
that same transparent receptor. Registered Surfaces and fixtures form a quiet
enclosure, central recess, and foreground floor/threshold; one ambient, three
local Point Lights, four tiny ceiling Point Lights, and one restrained horizon
Point Light provide restrained illumination; rough low-opacity reflection
and a 20-particle ambient cap preserve depth without spectacle. FAIR, RANDOM,
and VIBE keep the same compounds and system owners in one shared room. No layer
stack, new renderer, PBR, post-processing, camera rewrite, or room intelligence
was added.

Zilo Session Flow v1 is product-owned continuity over the real media events,
not a SessionSystem. The preserved right panel shows Recent, Now, and a
truthful Possible Next. A successful `playing` begins one history entry, pause
updates that entry, `ended` completes it, and a genuine replacement after play
marks it skipped. Resume does not double-count. FAIR preview is least-played
eligibility, RANDOM has no preview, and VIBE preview is read-only and withheld
until observed evidence distinguishes a candidate. Mode changes never relabel
history. The ring is capped at 30 entries and stays with files, likes, and VIBE
evidence in runtime-only session state; only mode, presentation, volume, and
display preference persist as product settings. The recovered display keeps its
existing separate bounded visual cache; it is not session history or VIBE
evidence. No session or preview state enters MapData.

Zilo Presence Choreography v1 keeps all three canonical CompoundInstances
Available while deliberately moving Present attention between their authored
homes. FAIR occupies the left balance cradle, RANDOM the right turning cradle,
and VIBE the central observer cradle. The selected mechanism is `resting` when
quiet and `focal` during genuine playback. A mode handoff briefly stages
`settling` and `arriving` before returning the old mechanism to the generic
`withheld` response. The product/Scene mode changes immediately; the two
presentation timers do not delay playback or metadata. A superseded arrival is
explicitly withheld, so rapid changes are latest-wins. The Eye uses only its
existing focus-left/focus-right LOOK vocabulary to acknowledge FAIR/RANDOM.
Track transitions remain a different semantic performance. Light, Reflection,
Motion, and audio expression continue to follow resolved presence through
their existing owners.

Library Presence & Track Arrival v1 is the product seam between the preserved
Library and that room. ZiloPlayer—not World—owns the bounded arrival record.
AVAILABLE is membership; SELECTED is current product identity; LOADED follows
media source assignment; PLAYING follows only the browser's real event. Pause,
completion, and genuine skipped departures update the same record. Distinct
source-display signals and restrained Library/Now Playing/display-edge accents
make the machine continuous without a new loading scene. Only genuine playing
uses existing EventBus/Manaic to let ambient Light and the floor Surface/
Reflection acknowledge receipt. Known-through-listening is factual inspection
from prior starts/measured samples, never a visual rank or generated theme.
Search and new intake leave current playback authoritative. Arrival data is
session-only, bounded to 24 records × 16 phases, and absent from MapData.

ZiloPlayer Durable Memory & Resume v1 keeps four truths separate: authored
Cyclops content, durable product facts, current media access, and transient
runtime expression. `ZiloProductMemory` stores an explicit version-1 bounded
record for preferences, identity descriptors, likes, playback outcomes, FAIR
counts, and factual VIBE evidence. Restart restores those facts but no media:
the Library/audio source is empty and the display dormant until a matching
local file is re-added. The existing path/name + size + modified-time identity
reconnects exact files; title alone never does. The prior preference key is
adopted once, corrupt/unsupported state defaults safely, and `blob:` URLs,
handles, positions, audio values, transitions, Eye/pointer state, and Cyclops
runtime never enter the record or MapData.

CLEAN/DEPTH/AMBIENT and fullscreen change the surround, never the authoritative
987 × 610 logical composition. AMBIENT now receives only the current resolved
Cyclops descriptor; CLEAN and DEPTH remain isolated. DrawPlayer display →
Cyclops Migration Proof v1 retires only the historical embedded ceiling field
in favor of four ordinary Cyclops point-light fixtures; its reference query
reverses those owners for A/B inspection. DrawPlayer Display Migration Pass 2
then retires only the historical floor/ceiling horizon bridge in favor of one
ordinary authored Cyclops horizon fixture; its reference query likewise
reverses only those owners. Pass 3 retires only the ambient-floor colour field
in favor of authored floor/threshold response and two ordinary Point Lights;
its reference query again reverses exactly those owners. Pass 4 retires only
the source edge-vibrance layer in favor of four existing authored enclosure
rails; its reference query reverses only those owners. Pass 5 retires only the
ambient side-colour field in favor of two side Surfaces and two bounded Point
Lights; its reference query again reverses exactly those contributions. Pass 6
retires only the passive atmosphere in favor of the existing ambient Light and
bounded room-mote Emitter; its reference query reverses those two owners. Pass
7 attempts exactly the source particle field but does not migrate it:
current ParticleSystem authoring cannot preserve the field's learned
participation, perspective approach, projected tails, formation relationship,
and per-particle measured response without new semantics, and an ambient-mote
substitute would weaken the historical visual identity without removing the
composition bridge. `drawParticleField` remains the single production owner;
the current migration frontier is recorded in
`ORIGINAL-DRAWPLAYER-MIGRATION.md`.

Pass 8 is the audit-only frontier confirmation. Six responsibilities were
migrated tonight and exactly six historical shipping owners were retired:
ceiling points, horizon bridge, ambient floor, edge vibrance, ambient side and
passive atmosphere. Twenty-one historical render-plan entries remain active or
gated, followed by the source-owned main-expression/free-draw phase. The
two-runtime boundary is still one transparent Cyclops canvas composited into
DrawPlayer's `WORLD_CONTENT`; DrawPlayer retains the logical stage, source
composition and foreground while Cyclops owns its authored room, mechanisms
and promoted environmental roles. Live comparison with the preserved
DrawPlayer page confirms the shell, depth, hierarchy and rich source foreground
remain intact, with clearer authored mechanism/environment structure.

No next migration candidate is selected. Backdrop needs interleaved render
ordering; reflective sides need side-projected surface semantics; floor/ceiling
families depend on source timing/procedural composition; particles need
projected trails plus independent presence meaning. These are creation
pressures, not roadmap permissions. Resume migration only after a real creation
independently earns one of those seams and can prove source-backed parity. The
focused product gate is 295/295; with Production Authoring, DrawPlayer Mark
I/II, Move Network v1, Maintenance Vignette, Two-Station Spatial Continuity,
Ordinary Cargo Handoff, Workshop Hoist Handoff, Ordinary Workshop Process,
Downstream Delivery, Recipient Release / Outflow and Outflow Pickup / Third-
Mechanism Transfer creation gates the complete executable suite is
**1322/1322**. Run every assertion page from
`validation/all.html`.

## Production Authoring Dogfood — promoted

Cyclops has now been used through its real Map, Motion, and Scene interfaces to
make and save three user-authored reusable mechanisms plus a small living
environment. `Workshop Eye` collects nine ordinary Eye/Light entities;
`Workshop FAIR` and `Workshop RANDOM` collect their ordinary core/segment/Light
arrangements. Their children remain normal entities owned by Motion, Light,
Surface, Reflection, Infinite Colour, and Scene.

Creation proved two blocking authoring gaps and earned only two small seams:

- `CompoundPanel` collects successive real selections, derives local offsets
  and existing entity params, and saves one-level `compoundDefinitions` with
  the Map. The definition appears immediately in the ordinary Palette. No
  nesting, inheritance, variants, overrides, rotation, scale, renderer, update
  loop, or compound behaviour was added.
- `MotionLibraryPanel` discovers clips saved by the existing Cyclops Motion
  tool and adopts the full clip into MapData. The Scene panel then discovers
  that same registry entry. The dogfood clip
  `authoring-mechanism-arrive` drives ordinary Eye focus parts from the custom
  semantic event `authoring.mechanism-arrive`.

The workshop environment independently authors a Hearth Surface with restrained
planar response, an Ember Point Light, Campfire particles and spatial Audio, and
a reusable Eye. Existing Manaic authoring binds one real source/profile to
independently opted-in Light and Surface receivers. Runtime Impulses,
contributions, particles, voices, playheads, winners, and traces never enter
MapData. Save → reload → PLAY → Scene trigger → STOP is clean, and the focused
29-check lifecycle gate plus every prior gate are green.

One precision issue was also fixed inside the already-existing Motion authoring
surface: timeline pointer coordinates now map CSS pixels to the canvas's
intrinsic time/track plane. It did not earn a new animation system.

The current authoring truth, including partial/runtime-only areas and explicit
pressure, is in `PLAY-ENGINE-AUTHORING-CAPABILITY-MATRIX.md`. Same-anchor
ordering, nested compounds, prefab overrides, arbitrary geometry/path tooling,
general Infinite Colour recipe construction, box selection, and a general
animation blend stack remain unpromoted. Mark I/II later proved basic
mechanical character performance without promoting those seams; Move Network
v1 now resolves only linked availability. Richer character authoring remains
evidence-led product pressure, not automatic Play Engine work.

## DrawPlayer Mark I — first character creation promoted

`src/content/seed/drawplayer-mark-i.map.json` is the real reusable creation.
It carries an 18-child ordinary-Entity compound, 22 portable Motion clips,
eight Scene events, restrained structured Infinite Colour, one core Surface,
one heart Point Light, and a small independent stage Surface/Light/Emitter.
`src/content/drawplayerMarkI.js` registers the ordinary placeable part
definitions needed to reconstruct those saved entities; the finished runtime
path consumes the saved MapData and there is no
DrawPlayer renderer, character runtime or skeleton owner.

Mark I visibly performs NEUTRAL, ATTENTION, STEP LEFT, STEP RIGHT, REACH and
CROUCH. Two real authoring sequences were watched in one PLAY session:
Neutral → Step Left → Reach → Neutral and Neutral → Crouch → Step Right →
Neutral. The consistent 0/220/610/1050ms action clips made ENTRY/ACTION/EXIT
useful as an authoring cadence, but did not require a new Motion type. Existing
per-entity `transient` replacement plus a final all-part Neutral response kept
both sequences coherent.

Creation earned exactly two small general seams:

- `SceneSystem` can dispatch a response to public
  `ManaicSystem.triggerImpulse`. Scene supplies truthful cause/position/profile;
  Manaic retains profile, propagation, receiver, lifetime and provenance
  ownership. Mark I uses this for one footfall relationship that reaches the
  independent stage Particle, Light and Surface receivers.
- The Scene event chooser is explicitly preview state and remains enabled in
  PLAY so an author can trigger several real events in sequence. Every control
  that changes authored Scene truth remains disabled.

Whole-character placement/movement works through the existing compound anchor;
selecting a limb still exposes the genuine child and its generic Inspector
properties. That is a useful beginning of “character as editor,” but dense
selection, repeated multi-part pose work, manually timed footfall semantics and
pose-to-move compatibility remain pressure. No parent transform, skeleton, IK,
animation graph, blend stack, character controller, Move Network, Influencer
or mood system was added. The evidence, workaround, severity and promotion
decision for every observation is maintained in
`DRAWPLAYER-CREATION-PRESSURE-LEDGER.md`.

`validation/drawplayer-mark-i.html` adds 52 focused checks for the complete
author → select/move/edit → undo/redo → save/reload → PLAY → both chains →
footfall/provenance → STOP/restart path. It and all existing gates are green:
**841/841**.

## DrawPlayer Mark II — locomotion/interruption creation promoted

`src/content/seed/drawplayer-mark-ii.map.json` is the real evolved creation.
It reuses Mark I's 18 ordinary part entities and compound arrangement, then
adds 18 clips authored in Cyclops Motion, adopted into MapData and bound with
the normal Scene form. The result carries 40 total portable Motion clips, 14
Scene bindings and 398 total keyframes. Mark II adds IDLE, sustained WALK
FORWARD/BACKWARD, bounded TURN LEFT/RIGHT and STOP while retaining the existing
STEP, REACH, CROUCH, ATTENTION and alternating footfall language.

The repeated gait runs indefinitely in one bounded replaceable slot per part.
Direction changes, turns, reach/crouch from movement, lateral steps, semantic
attention and rapid mixed interruption were watched through the real live
Scene chooser. Latest request remains deterministic and bounded, but the
visual assessment is intentionally not all “clean”: mid-gait CROUCH and
mid-turn reversal are rough because a replacement begins from the incoming
clip's neutral frame rather than the interrupted sampled pose. WALK → STOP and
WALK → REACH are workable; settled transitions are clean. Turning is a
readable bounded pivot, not retained world orientation.

Mark II promotes **no engine seam**. It reuses Scene, Motion, Compound,
Manaic, Particles, Light, Surface and Reflection with existing ownership.
Repeated left/right footfalls preserve source identity and bounded provenance;
STOP rebuilds byte-identical authored truth and restart has no stale gait,
interruption or Impulse state.

`validation/drawplayer-mark-ii.html` reconstructs the checked-in map through
the Motion/Map/Scene authoring commands and adds 49 focused checks. Complete
validation is **890/890**.

The second workload changes the evidence decision: **Move Network v1 is now
earned as a future narrow move-link/availability experiment, but remains
unimplemented.** Recurring entry/exit conditions, incompatible mid-phase
transitions, manual STOP/wait/reissue sequencing, Scene's lack of availability
meaning, and 196 new keyframes satisfy that gate. This does not earn blending,
IK, a skeleton, a character controller, pathfinding, automatic transition
search, percentage compatibility or retained orientation. See
`DRAWPLAYER-CREATION-PRESSURE-LEDGER.md` for the exact compatibility table.

## DrawPlayer Move Network v1 — linked availability promoted

The Mark II MapData now owns one `moveNetworkDefinition` around its eleven
existing semantic moves. A Move names the existing Scene event and observes one
existing Motion clip for ENTERING/ACTIVE/EXITING/COMPLETE. A Link records only
CLEAN/WORKABLE/ROUGH/INVALID meaning, with optional phase overrides. This is
authored relationship truth, not a duplicate pose, keyframe, playhead or
movement state.

`MoveNetworkSystem` owns only availability interpretation. It reads Motion's
current clip and timing through Presentation, rejects INVALID manual requests,
and asks the existing `SceneSystem` to conduct accepted events. It does not
render, calculate a pose, advance Motion, schedule a route, mutate transforms,
or choose gameplay behavior. Direct Scene/Motion changes remain observable, so
the network recovers current move/phase without becoming authoritative over the
performance.

The Map now docks a compact **Move Network · Choreography Web** beside Scene.
The author can create/edit the named network, Moves, Links, phase overrides and
saved route lists through the ordinary CommandHistory. In PLAY it shows current
move/phase and outgoing availability; saved routes advance only when the author
requests the next step. Selecting a Mark II part reveals the subject connection
without replacing ordinary Inspector editing.

The checked-in Mark II network contains 11 Moves, 61 Links and the manual route
IDLE → WALK FORWARD → TURN LEFT → REACH → STOP. Looping WALK is not restarted by
an internal clock. Runtime current move, observed phase, route cursor and the
bounded 24-entry inspection history never enter MapData. STOP discards the
session and restores byte-identical authored truth; restart begins from the
authored initial Move with no stale route or history.

`validation/move-network-v1.html` performs real panel edits, undo/redo,
save/reload, every compatibility class, phase-aware requests, looping gait,
interruption, manual route traversal, provenance and STOP/restart in 45 checks.
The complete suite is **935/935**.

This promotion reduces availability recall and makes compatibility meaning
durable. It does not reduce phase-continuity/snapping, blending, persistent
orientation, repeated multi-part keyframes, automatic path search/scheduling,
numeric scoring, Influencer or mood pressure. No Move Network v2 is earned. The
next creation should be a short Mark II maintenance/interaction vignette using
this network against a real world target, with deliberate interruption, before
any of those larger seams are considered.

## DrawPlayer Mark II Maintenance / Interaction Vignette v1 — promoted

`src/content/seed/drawplayerMaintenanceVignette.js` creates one standalone
MapData document from canonical Mark II without mutating the source. The old
test-stage campfire is replaced by a real ordinary maintenance console
composition: Surface body, Point Light status control and Surface plinth. The
character visibly approaches 48px, stops, turns, reaches the status control,
performs exactly one `drawplayer.operate` cause, turns back, returns and settles.

The Move Network grows only from 11 to 13 Moves and 61 to 78 explicit Links.
Its ten-step `maintenance-console-round-trip` route is a saved list of Move IDs
and never advances itself. Move Network still owns availability only. Accepted
requests go to Scene; Scene dispatches ordinary Motion; a separate explicit
operation goes Scene → Manaic and reaches the console's existing Light and
Surface receivers. There is no pathfinder, scheduler, InteractionSystem,
locomotion controller, AI or automatic condition evaluation.

The creation earned one narrower seam than any of those systems. Scene now
passes an authored Motion response's existing `hold` instruction into
Presentation, and the Scene form exposes Presentation's already-supported
`ambient`/`transient` slots plus final-sample hold. The travel carrier can
therefore coexist with replaceable gait/turn/reach performances. Presentation
still owns sampling and hold; World position never changes. The visible route
is honest presentation travel, not a claim of persistent locomotion truth.

Interruption dogfood is explicit: approach → ATTENTION → resume works; an early
STOP ends gait but the independent travel carrier still reaches its held final
sample; turn reversal and REACH-before-ready are rejected while active;
mid-step CROUCH is accepted as ROUGH; interrupted REACH commits no operation
and explicit STOP → REACH → operate resumes cleanly. This makes persistent
World position/orientation and carrier cancellation stronger pressure, not
permission for Move Network v2 or a blend stack.

`validation/drawplayer-maintenance-vignette.html` adds 43 checks over the real
Map/Scene/Choreography/PLAY path: target placement/editing, undo/redo,
slot/hold authoring, serialization/reload, complete route, spatial hand/target
alignment, one operation, receiver/provenance truth, interruption, runtime
exclusion, byte-identical STOP and clean restart. Complete validation is
**978/978**.

Post-creation decisions are all explicit: numeric compatibility scoring **NO**;
general animation blending **NO**; automatic route scheduling **NO**;
persistent orientation promotion **NO for now** (recurring pressure, semantic
owner still unproved); generalized interaction conditions **NO**. See
`DRAWPLAYER-CREATION-PRESSURE-LEDGER.md` for the evidence table.

## DrawPlayer Mark II Two-Station Spatial Continuity v1 — promoted

`src/content/seed/drawplayerTwoStationVignette.js` authors two materially
separated ordinary maintenance stations and a fifteen-step manual route:
origin → A → operate A → Station B → operate B → centre settle. Station A uses
a right-turn/right-hand relationship; Station B uses a left-turn/left-hand
relationship. Both explicit operations remain Scene → Manaic causes delivered
only to their local existing Light and Surface receivers.

The task proved the prior Presentation carrier pressure blocking. A held
offset could show one trip, but it could not honestly establish the current
starting location for a second destination or stop/resume midway. The smallest
general seam is `src/spatial/SpatialCommitSystem.js`: an explicit request
samples one existing Motion slot, asks Presentation to rebase/pause that same
playhead, and applies only the sampled translation to ordinary positions in
the disposable runtime World. Its commit path owns no independent clock,
destination, velocity, facing, navigation, controller, route, physics or
second World.

Scene exposes the single `commit-motion-translation` response and Motion's
matching-clip resume flag. Move Network ignores paused carriers when observing
the current Move; it still owns only authored availability. STOP discards the
runtime clone, committed positions and bounded commit history, leaving authored
MapData byte-identical. The seam also works unchanged on an ordinary Surface.

Focused validation is **51/51**; its then-current full validation was
**1029/1029** and the cargo generality pass below brings the current total to
**1069/1069**. Current decisions: runtime spatial position **EARNED**;
persistent facing, route context
beyond Move IDs, general blending, numeric scoring and automatic routing **NOT
EARNED**. The pressure ledger contains the full evidence.

## Ordinary Cargo Handoff v1 — Spatial Commit generality proven

`src/content/seed/cargoHandoffVignette.js` creates one reusable three-part
mechanical cargo Compound plus ordinary SOURCE, CHECKPOINT and DESTINATION
stations. Two authored Motion clips carry the object horizontally and then
vertically. Each leg is stopped halfway, explicitly committed, and resumed on
the same existing playhead before its station handoff.

The creation uses the promoted seam unchanged: Scene conducts; Motion owns
relative displacement and time; Presentation owns the live sample;
`SpatialCommitSystem` rebases it into the disposable runtime World; Manaic
routes explicit release/handoff/place causes to the local existing Light and
Surface owners. There is no Move Network or DrawPlayer dependency and no
CargoSystem, controller, destination, navigation, physics, rotation or scale
commit.

Focused validation is **40/40** and complete validation is **1069/1069**.
Authoring, undo/redo, save/reload, cumulative multi-axis travel, two
interrupt/resume cycles, bounded provenance, zero double displacement,
byte-identical STOP and clean restart are green. Spatial Commit is therefore
proven as general Cyclops runtime spatial language, not character-specific
machinery. Shared authored tags solved compound response targeting cleanly;
no additional architecture was earned.

## Workshop Hoist Handoff v1 — temporary moves-with earned

`src/content/seed/workshopHoistVignette.js` puts the existing mechanical cargo
between two independent ordinary Compound mechanisms. Hoist A performs a
horizontal gantry carry; Hoist B performs a vertical lift. Pickup, A release,
B accept, and destination place are explicit Scene causes. Existing Manaic,
Point Light, Surface/Reflection and a restrained six-particle authored burst
make those stations answer without taking over the spatial test.

The existing-language attempt found one precise blocking gap: keeping an
ordinary cargo entity coherent under a different entity's live carrier Motion
required duplicating that Motion onto cargo. The smallest promoted seam stays
inside `SpatialCommitSystem`: an explicit transient translation-follow
relationship. It samples a named existing carrier Motion slot from the moment
of establishment, supplies only a resolved offset to Presentation, commits the
follower coherently whenever its carrier commits, and commits any remaining
inherited delta before explicit release. A follower cannot silently switch
carrier; release and later acceptance are separately inspectable.

Motion remains owned by the hoist. Presentation remains the live-expression
combiner. Spatial Commit owns relationship meaning and World rebasing. World
owns current runtime positions. Compound still owns arrangement only. Scene
conducts establish/release/commit calls; Manaic and receiver systems own the
station response. Runtime relationships and bounded provenance never enter
MapData, and Stop clears them before the disposable Play World is discarded.

Focused validation is **55/55** and complete validation is **1124/1124**. The
gate covers partial release, A and B interruption/resume, transfer without
destroy/spawn, old-carrier independence, final new-carrier independence,
cumulative World truth, no double displacement, authoring undo/redo,
save/reload, provenance, byte-identical Stop and clean restart.

Pressure decisions are explicit: temporary moves-with **EARNED**; translation
inheritance **EARNED**; rotation inheritance **NOT EARNED**; scale inheritance
**NOT EARNED**; persistent parent hierarchy **NOT EARNED**; sockets/grips
**NOT EARNED**.

## Ordinary Workshop Process v1 — existing language is sufficient

`src/content/seed/workshopProcessVignette.js` begins with the released cargo
from Workshop Hoist Handoff and adds exactly one independent reusable
calibration scanner. The scanner is five ordinary entities in one Compound;
the original cargo remains the same three ordinary entity ids throughout.

Scene conducts explicit `workshop.process.begin`, `.apply`, `.interrupt`,
`.complete`, and `.release` events. Existing Motion owns engagement, traversal,
return and the cargo's held calibrated response. Existing Spatial Commit
rebases only scanner Motion on interruption/completion/release. Manaic carries
the genuine process cause into the existing local Light, Surface/Reflection
and four-particle receivers. Infinite Colour remains structured.

Interruption commits the visible scanner position without snap, pauses the
single playhead, and the existing resume semantics continue it. Incomplete
work does not alter cargo presentation. Completion keeps the same cargo ids and
World position but gives them a restrained held brightness/scale/coolness
Presentation response for the remainder of PLAY. That result is intentionally
transient: no process state, playhead, impulse, provenance or calibration
result enters MapData; STOP and fresh PLAY restore the source workshop bytes
and empty runtime state.

Focused validation is **46/46** and the complete 30-page browser suite is
**1170/1170**, zero failures. The actual visible Map flow was watched through
hoist delivery, process begin/apply, interrupt/resume, completion, release and
STOP. No DrawPlayer or ZiloPlayer code participates.

Pressure decisions: temporary moves-with expansion **NOT EARNED**; rotation
inheritance **NOT EARNED**; scale inheritance **NOT EARNED**; process-state
abstraction **NOT EARNED**; constraints **NOT EARNED**; generic object-
capability semantics **NOT EARNED**. Ordinary object movement → handoff →
independent process is now proven without game-specific systems. Continue from
another real creation; do not convert this evidence into a factory roadmap.

## Downstream Delivery v1 — processed result survives movement

`src/content/seed/downstreamDeliveryVignette.js` continues the exact processed
cargo into one ordinary six-part docking cradle. No cargo entity is replaced:
the original body, band and core leave the calibration bed, interrupt/resume a
second journey, arrive at the recipient and remain present after acceptance.

The held calibration result remains in Presentation's existing `ambient`
slot. Downstream translation uses the already-existing `transient` slot and
the same explicit Spatial Commit operation. Committing or resuming that named
slot changes current runtime World position without replacing or disturbing
the independent structured-colour/brightness/scale result. No blend or state
seam was needed.

Scene conducts `downstream.cargo.travel`, `.interrupt`, `.arrive`, and
`downstream.recipient.accept`. Arrival only commits position and deliberately
does not wake the cradle. Explicit acceptance separately plays one recipient
Motion and routes one Manaic impulse to the cradle's local Point Light and
Surface receivers. Proximity never implies intent; the recipient neither
contains nor consumes cargo.

Focused validation is **45/45** and the complete 31-page browser suite is
**1215/1215**, zero failures. Real Map authoring covers whole-recipient move,
undo/redo, Scene-form editing, save/reload, the entire upstream hoist/process,
downstream interrupt/resume, quiet arrival, explicit acceptance, bounded
provenance and byte-identical STOP/restart. The visible creation was watched
and left in Edit/STOP.

Pressure decisions: object capability semantics **NOT EARNED**;
inventory/containment **NOT EARNED**; persistent runtime object state beyond
PLAY **NOT EARNED**; moves-with expansion **NOT EARNED**; attachment/sockets
**NOT EARNED**; recipient-acceptance abstraction **NOT EARNED**. One explicit
Scene cause remains the clearer authoring truth for this one recipient.

## Recipient Release / Outflow v1 — accepted is not owned

`src/content/seed/recipientReleaseOutflowVignette.js` continues the same
accepted body/band/core entities. Explicit `downstream.recipient.release`
starts one short non-held Motion on the cradle only. At its visible midpoint
the recipient has moved and dimmed while cargo World and presented position,
identity and held calibration response remain unchanged. No relationship
exists before, during or after release.

Outflow uses a second translation-only `transient` Motion. Starting it replaces
the completed downstream travel in that one slot while the independent
calibration result remains held in `ambient`. Midway interruption commits the
exact visible position, pauses one playhead and resumes it from the committed
World position. Arrival places the original cargo at an ordinary staging
Surface and Point Light predominantly above the cradle; the cradle remains at
its authored World position.

Focused validation is **47/47** and the complete 32-page browser suite is
**1262/1262**, zero failures. The real visible creation was watched from the
original hoists through process, downstream acceptance, release, interrupted
outflow, arrival and STOP. Save/reload and fresh PLAY preserve authored bytes
and contain no stale result, release, relationship, playhead or provenance.

Pressure decisions: containment semantics **NOT EARNED**; ownership-transfer
semantics **NOT EARNED**; recipient-held relationship **NOT EARNED**;
moves-with expansion **NOT EARNED**; persistent object-state abstraction
**NOT EARNED**; capability semantics **NOT EARNED**. Explicit Scene meaning
plus existing Motion/Presentation/Spatial Commit remain sufficient.

## Outflow Pickup / Third-Mechanism Transfer v1 — relationship re-entry

`src/content/seed/outflowThirdMechanismVignette.js` adds one independent
seven-part low service sled using ordinary definitions from
`src/content/outflowTransferSledContent.js`. It is visibly distinct from both
hoists, begins elsewhere, approaches the outflow pad under its own `ambient`
Motion and commits beside the cargo. Approach arrival alone establishes no
relationship.

Explicit `outflow.sled.pickup` establishes the existing transient translation-
follow from each original cargo child to the sled deck. Spatial Commit samples
the carrier at a zero baseline, so pickup preserves cargo World/presented
position and its local vertical offset. The sled's carry clip remains its own;
cargo retains the held calibration Motion in `ambient` and its completed
outflow clip in `transient`, receiving only a resolved spatial translation.

Mid-carry interruption commits every sled and cargo child exactly once, rebases
inherited translation and pauses the one carrier playhead. The same carry event
resumes from that playhead and final arrival commits the remaining delta.
Explicit release removes every relationship before the empty sled begins its
own departure, leaving cargo independently at the new ordinary Surface/Light
destination. No prior hoist, scanner, recipient or semantic history is read.

Focused validation is **60/60** and the complete 33-page browser suite is
**1322/1322**, zero failures. The visible full lifecycle was watched and left
in Edit/STOP. Save/reload, bounded Scene/Observation provenance, byte-identical
STOP and fresh PLAY with empty relationships/playheads/results are green.

Pressure decisions: relationship re-entry abstraction **NOT EARNED**;
ownership history **NOT EARNED**; containment **NOT EARNED**; moves-with
expansion **NOT EARNED**; local-offset relationship **NOT EARNED**; rotation
inheritance **NOT EARNED**; capability semantics **NOT EARNED**. Current World
truth plus explicit Scene semantics remains sufficient.

## Processed Cargo Installation / Machine Activation v1 — a thing can matter

`src/content/seed/processedCargoInstallationVignette.js` continues the exact
original cargo into one ordinary destination machine and one independently
authored access gate. The machine and gate are reusable Compounds of ordinary
entities registered by `src/content/installationMachineContent.js`; neither
owns runtime behaviour.

The existing Move Network is used only as authored availability. Cargo must
first complete `machine.cargo.position`; `machine.install` is deliberately not
linked from idle and is rejected while position is entering, active or
exiting. A successful explicit install then conducts existing Motion and one
Manaic impulse. The actuator moves, ordinary local Light/Surface/Particle
receivers answer, and the separate gate opens to create a useful new passage.

Interruption uses existing explicit Spatial Commit plus same-playhead resume.
Explicit `machine.remove` settles the actuator, closes the gate and returns
the same cargo to its prior World position. No translation-follow relation is
created: the cargo remains independently selectable and movable throughout,
keeps its held calibration response, and can be installed again as the same
entity ids. STOP discards every current move, playhead, response and World
position while leaving MapData byte-identical.

Focused validation is **68/68** and the complete 34-page browser suite is
**1390/1390**, zero failures. The real Map sequence was watched through the
full upstream lifecycle, premature rejection, positioning, installation,
activation interruption/resume, removal and reinstall.

Pressure decisions: object capability **NOT EARNED**; installation abstraction
**NOT EARNED**; socket/local-anchor semantics **NOT EARNED**; containment
**NOT EARNED**; ownership transfer **NOT EARNED**; persistent process/object
state **NOT EARNED**; power/resource semantics **NOT EARNED**; moves-with
expansion **NOT EARNED**. Existing Scene, Move Network, Motion, Spatial Commit,
Manaic and domain receivers express the creation without a new runtime seam.

## Open Gate Traversal v1 — a world consequence changes what can happen

`src/content/seed/openGateTraversalVignette.js` reuses the exact controller,
access gate and original cargo lifecycle above. It adds one independent
seven-part inspection trolley from `src/content/openGateTravellerContent.js`.
The traveller is ordinary Compound content; children retain normal entity
identity and every existing owner continues to interpret its own state.

The gate begins closed. The finite authored Move Network has no link from
`Wait — Gate Closed` to `Cross Open Gate`, so a premature request is rejected
without Motion or World displacement. Completing the real cargo-position and
install chain opens the gate and advances the current authored move to the
only state from which crossing is available.

Scene names wait/cross/interrupt/resume/arrive. Motion owns the visual journey
and Spatial Commit owns current World translation. A halfway interruption
commits exactly once, pauses the existing playhead and resumes that same
playhead to a final far-side commit. Removing cargo closes the gate while the
trolley remains across it and exposes no return. Explicitly repositioning and
reinstalling the same cargo reopens the passage and permits the authored
return Move.

Focused validation is **59/59** and the complete 35-page browser suite is
**1449/1449**, zero failures; ZiloPlayer remains **295/295**. Real Map
placement/selection/movement, undo/redo, save/reload, closed rejection, both
interruption cycles, final commits, close/reblock/reopen, bounded provenance,
byte-identical STOP and clean restart are green. The complete visible route
was watched and left in Edit/STOP.

Pressure decisions: world-conditioned move availability **NOT EARNED**;
general condition/predicate language **NOT EARNED**; collision **NOT EARNED**;
navigation/pathfinding **NOT EARNED**; capability semantics **NOT EARNED**;
persistent gate/world state beyond PLAY **NOT EARNED**. The current Move plus
explicit links is sufficient for this one finite world situation.

## DrawPlayer Mark III — Systemic World Participation v1

`src/content/seed/drawplayerMarkIIIWorldVignette.js` evolves the exact Mark II
character rather than replacing it. The same 18 ordinary child entities,
Compound definition, body proportions, materials, authored movement vocabulary
and Move Network identity participate in the complete existing workshop. The
Map contains 107 ordinary entities and reuses the real cargo/controller, access
gate, far-side relay, calibrated sample and near-side receiver; there are no
simplified character-only copies.

The authored route is:

```text
IDLE
  → approach closed gate / interrupt / resume
  → position + install the real cargo / open access
  → cross / interrupt / resume
  → approach + explicitly service the far-side relay
  → interrupt / resume / complete work / release the existing sample
  → acquire the sample with the real right hand
  → interrupt pickup / resume
  → turn + attention + crouch while carrying
  → carry / interrupt / resume / STOP
  → reposition + reinstall the same cargo / reopen access
  → return / interrupt / resume
  → approach existing receiver / explicit handoff + release
  → walk away / settle
```

Character/world parity is exact at the ownership boundary:

- travel: **SAME GENERAL PATH** — ordinary Motion clips conducted by Scene;
- interruption: **SAME GENERAL PATH** — current named-slot sample and
  same-playhead resume;
- Spatial Commit: **SAME GENERAL PATH** — `SpatialCommitSystem` advances
  disposable World position and grouped Compound children;
- gate availability: **SAME GENERAL PATH** — explicit Move Network links reject
  the closed crossing and expose the open crossing;
- pickup and moves-with: **SAME GENERAL PATH** — the existing translation-follow
  relationship, with the genuine right-hand entity as carrier;
- explicit use: **SAME GENERAL PATH** — arrival remains separate from the Scene
  cause that services the relay;
- Manaic response: **SAME GENERAL PATH** — Scene emits the cause, Manaic delivers,
  Light/Surface/Reflection/Particles interpret their own receivers;
- release and handoff: **SAME GENERAL PATH** — explicit relation release followed
  by the existing receiver Motion/Manaic path.

Only authored intent/event names and the mechanical body's part performances
are character-specific. No character-specific World semantics, renderer,
spatial path, gate bypass, inventory, equipment or interaction owner exists.

The important hand test is green. Every grouped travel clip applies the same
transient translation to each body group while preserving ordinary gait
rotation. The real right hand therefore supplies a coherent current
Presentation sample for the sample to follow. The sample remains stable through
walking, turn, attention, crouch, STOP, immediate carry interruption,
same-playhead resume, return interruption and handoff. Spatial Commit advances
carrier and follower exactly once, and release leaves the same sample identity
independently placed. No local-offset, rotation-inheritance, socket or grip seam
was required.

The third character-as-editor probe is green: the author can select/move the
whole character, select the real hand and arm, inspect the sample and target,
edit ordinary authoring state, undo/redo, save and reload through the current
Map/Motion/Scene/Choreography controls. The richer task strengthens the value of
the existing connected editors but does not earn another editor.

Focused validation is **81/81**. The complete 38-page browser suite is
**1653/1653**, zero failures, including ZiloPlayer and every ordinary-world
proof. Edit→PLAY→STOP and fresh restart clear relations, positions, playheads,
route/provenance histories and visibility while restoring authored MapData
byte-for-byte. The final dogfood Map is saved and left in Edit/STOP at
`map.html?drawplayer-mark-iii-systemic-world-v1=dogfood`.

Pressure decisions: body-part carrier relationship **EARNED AS AN EXISTING-
LANGUAGE CREATION USE**; local-offset moves-with **NOT EARNED**; rotation
inheritance **NOT EARNED**; grip/socket semantics **NOT EARNED**; contextual
Move availability while carrying **NOT EARNED**; blending **NOT EARNED**;
persistent facing **NOT EARNED**; inventory/equipment **NOT EARNED**; capability
semantics **NOT EARNED**; Influencer **NOT EARNED**.

## DrawPlayer Mark III — Two-Hand Workshop Alignment v1

`src/content/seed/drawplayerTwoHandAlignmentVignette.js` reuses the exact
18-part mechanical body in one standalone 29-entity workshop Map. One ordinary
three-part calibration beam begins between the hand positions reached by the
authored approach. One ordinary four-part fixture provides the receiving jaws,
Surface and Point Light. Neither content definition owns task behaviour.

The bounded performance is:

```text
IDLE
  → approach / interrupt / same-playhead resume
  → right hand acquires one translation-follow relationship
  → interrupt / commit carrier and beam once / resume
  → left arm and hand brace through ordinary Motion
  → interrupt / resume while the one right-hand relationship remains
  → carry / interrupt / Spatial Commit / resume
  → coarse align / interrupt / resume
  → left hand releases first
  → right-hand-led final 6px adjustment
  → explicit seat
  → Scene → Manaic → fixture Light/Surface/Particle response
  → right hand releases second
  → character walks away; beam remains installed
  → IDLE
```

The core result is deliberately asymmetric at the transform boundary. The
right hand is the only mathematical carrier. The left hand is an ordinary
visible participant through authored Motion and semantics. A direct pressure
probe attempts to establish the same beam entities against the left hand while
the right relationship is live; `SpatialCommitSystem` rejects the second
carrier and preserves the first, so the beam cannot receive doubled or fighting
translation. That one-carrier rule is sufficient for the creation and remains
the truthful current boundary.

The initial reuse of Mark I's generic right-hand reach moved the long beam
37.77px off its authored centre. Real visual dogfood rejected that authoring.
The final acquisition/brace clips are restrained in-place hand performances:
the hands already meet the beam collars, so Motion communicates control without
inventing a socket or correcting position in engine code. Carry, coarse align
and final adjustment then resolve exactly to beam x=512, x=526 and seated
x=532 through ordinary grouped Motion plus Spatial Commit.

Explicit position and explicit intent remain distinct. Reaching the fixture
does not make `alignment-seat` available. The finite Move links first require
coarse alignment, left release and the small final adjustment. Only the
explicit seat event conducts the Manaic cause. Light, Surface/Reflection and
Particles remain independent receivers; seating does not release the right
hand until the next explicit Move.

Focused validation is **67/67**. The complete 39-page browser suite is
**1720/1720**, zero failures, including ZiloPlayer **295/295** and all earlier
ordinary-world proofs. Authoring movement/undo/redo, save/reload, the full
interruption matrix, second-carrier rejection, no double displacement, target
arrival, sequential release, target provenance, real STOP during carry,
byte-identical restoration and clean restart are green. The complete visible
performance was watched and the saved Map is left in Edit/STOP at
`map.html?two-hand-alignment-v1=dogfood`.

Pressure decisions, independently:

- multiple simultaneous spatial relationships — **NOT EARNED**;
- local-offset relationship — **NOT EARNED**;
- rotation inheritance — **NOT EARNED**;
- grip/socket semantics — **NOT EARNED**;
- generalized explicit-alignment system — **NOT EARNED** (named Scene/Move
  events already express this creation's intent);
- contextual Move availability — **NOT EARNED** (finite links are sufficient);
- IK — **NOT EARNED**;
- constraints — **NOT EARNED**;
- general blending — **NOT EARNED**.

Cyclops did not need to understand “two hands.” The finished creation is
ordinary entities + one ordinary relationship + Motion + Spatial Commit +
Scene semantics + Manaic/domain receivers. No runtime seam was promoted.

## Installed Beam → Machine Consequence v1

`src/content/seed/installedBeamMachineConsequenceVignette.js` continues the
exact Two-Hand Map rather than copying its beam or fixture. One ordinary
eight-part calibration press and one ordinary six-part access barrier form the
smallest downstream mechanism. The barrier was authored inward from the right
display edge so its full closed/open silhouette remains legible in the real
logical display.

The causal progression is explicit and inspectable:

```text
same beam carried/aligned → explicit seat → right-hand release
  → explicit machine operation → press ram + useful barrier travel
  → operation arrival/Spatial Commit
  → remove same beam → reset + operation rejected
  → return → explicit reseat/release → reoperate
```

Correct position alone cannot operate the machine. Before seat and after
removal, the request is rejected by ordinary finite Move availability and
causes no false Motion/Manaic response. Scene conducts operation, Motion owns
ram/barrier performance, Spatial Commit owns their current runtime positions,
and Manaic reaches independent Light, Surface/Reflection and Particle owners.
Interruption commits the visible operation and resumes the existing playheads.
The beam remains the same ordinary three entities throughout and no stale hand
relationship survives release.

Focused validation is **75/75**. Complete validation is **1795/1795**, zero
failures across 40 assertion pages, including ZiloPlayer **295/295**. The real
Map author/save/reload/PLAY/STOP path, continuous authored route, removal/
reseat, bounded provenance, byte-identical authored restoration and clean
restart are green. No engine file or runtime owner changed.
Optional interrupt/resume branches remain independently requestable, but are
not mandatory saved-route steps; real dogfood proved that keeping the complete
route completion-only avoids stranding its manual cursor.

Pressure decisions: installed-component semantics **NOT EARNED**; generalized
requirements/predicates **NOT EARNED**; socket/local-anchor semantics **NOT
EARNED**; persistent machine state **NOT EARNED**; capabilities **NOT EARNED**;
power/resources **NOT EARNED**; ownership/containment **NOT EARNED**.

## Installed-Beam Access → Downstream Task v1

`src/content/seed/installedBeamDownstreamTaskVignette.js` extends the exact
remote-backed installed-beam MapData. It reuses the ordinary inspection
trolley and far-side relay arrangements without importing their older gate or
task meanings. The real beam, fixture, calibration press and access barrier
remain unchanged and authoritative.

The causal progression is explicit and inspectable:

```text
closed access: crossing/work rejected
  → DrawPlayer acquires, aligns, seats and releases the same beam
  → explicit machine operation opens the real barrier
  → ordinary trolley crosses, including interrupt/commit/resume
  → far-side arrival commits truthful World position
  → same beam removed; real barrier closes behind trolley
  → local approach remains available
  → explicit relay calibration reaches Motion + Manaic domain receivers
```

Arrival never implies work, and barrier closure never revokes legitimate
travel. DrawPlayer creates the condition only; it neither owns nor helps the
trolley/relay at runtime. The relay's Light, Surface/Reflection and Particle
responses remain independent owners. Return/reseat was deliberately not
authored because the completed proof ends with useful local work behind the
closed access.

Focused validation is **91/91**. Complete validation is **1886/1886**, zero
failures across 41 assertion pages, including ZiloPlayer **295/295**. Real Map
placement/edit/undo/redo, save/reload, interruption/recovery, bounded
provenance, byte-identical STOP and clean restart are green. No engine file or
runtime owner changed.

Pressure decisions: generalized installed state **NOT EARNED**;
world-conditioned availability **NOT EARNED**; predicates/requirements **NOT
EARNED**; collision **NOT EARNED**; navigation/pathfinding **NOT EARNED**;
capabilities **NOT EARNED**; quests/objectives **NOT EARNED**; persistent World
state beyond PLAY **NOT EARNED**. The visible full playthrough also exposed one
non-blocking authoring friction: saved Move routes do not encode the standalone
Scene arrival/commit confirmations used between several requests. The existing
Scene preview and Choreography Web controls still express the performance
truthfully, so route automation/generalization remains **NOT EARNED**.

## Workshop Readability Composition v1 — visual causality

`src/content/seed/workshopReadabilityCompositionVignette.js` is a presentation-
only restaging of the exact Installed-Beam Access → Downstream Task MapData. It
retains every authored entity identity and all Scene, Move Network, Manaic,
compound, particle and system ownership. No new entity or runtime system was
introduced.

The existing 61-entry creation now fits the normal Map viewport as a restrained
two-tier workshop: DrawPlayer/beam/fixture establish the left-hand cause, the
calibration press occupies the centre, the trolley has a clear lower traversal
lane through the right-hand barrier, and the dormant far-side relay remains
visible above it as the eventual destination. Existing local Point Lights,
Surface/Reflection response and structured Infinite Colour were tuned to move
attention from seat → operate → open → cross → work without global wash or UI
explanation. Existing crossing and relay-approach Motion clips were adjusted
only to land at the restaged authored anchors.

Two complete visible PLAY sequences were watched through beam acquisition,
alignment, seating, machine operation, access opening, trolley crossing,
barrier closure, relay approach and explicit downstream work. The process is
readable without Inspector/provenance assistance and returns to the same
Edit/STOP composition each time. Focused validation is **28/28**. Complete
validation is **1914/1914**, zero failures across 42 assertion pages, including
ZiloPlayer **295/295**. Real save/reload is byte-identical at **148,407 bytes**;
STOP/restart and repeated PLAY/STOP restore authored truth byte-identically.

No runtime architecture was earned. The existing saved-route versus standalone
Scene-arrival authoring friction remains real but non-blocking and is not a
roadmap item. The next creation should be a genuinely new visible production
need that reuses this readable workshop language; do not deepen task,
predicate, navigation, installed-state or route-automation semantics merely to
generalize this proof.

## Direct-Control Workshop Playthrough v1 — choices in the player's hands

`src/content/seed/directControlWorkshopVignette.js` extends the exact readable
61-entry workshop without redesigning or duplicating it. Six authored
`directControl.roles` associate ordinary tagged world targets with finite sets
of existing Move ids: DrawPlayer, alignment beam, fixture, machine actuator,
inspection trolley and far-side relay. The roles define possible requests;
they contain no input device, transition search, world mutation or automatic
route.

In PLAY, the disposable `MoveInteractionAdapter` turns those authored roles
into ordinary Interaction definitions. The established path remains:

```text
pointer input -> Interaction -> Intent -> Action
  -> Move request -> Scene -> Motion
  -> Spatial Commit / Manaic -> ordinary world consequence
```

Move Network remains the owner of current availability. Scene, Motion,
Spatial Commit, Manaic, Light, Surface/Reflection and Particles retain their
existing meanings. Selection is transient Presentation state. Unavailable
world choices remain explicitly requestable through the context menu so the
normal Action rejection and its reason are visible rather than silently
hidden. Pointer picking reads the same resolved presentation position that the
renderer displays during pre-commit Motion, without changing World truth.

Creation pressure promoted only two small seams. First, the five existing
alignment arrival/commit Scene meanings are now explicit confirmation Moves,
because a player cannot use an editor Scene button. Second, the generic PLAY
bridge supplies contextual labels/availability, bounded provenance and
read-only presentation-aware picking. It does not choose an action for the
human or own any consequence. A shared source Motion clip retains the accepted
start/resume Move identity while live, preventing semantic relabelling by
array order.

Three complete manual browser playthroughs used the shipping PLAY surface only.
The first completed beam acquisition/alignment/seating, machine operation,
barrier opening, trolley crossing, beam removal, relay approach and explicit
downstream work. The second first requested the unavailable machine, then
recovered from interrupted beam approach, interrupted right-hand acquisition
and interrupted trolley crossing before completing the same causal chain. No
Scene editor button, Move authoring control, console call, validation control
or autoplay route was used. The stopped map remains PLAY-ready.

AUTHORING defines entities, Moves, links, Scene responses, Motion and world
relationships. PLAYING chooses among the legitimate authored possibilities.
Runtime focus, rejections, Move history and performance never enter MapData.
Focused validation is **49/49**; the phase's complete 43-page browser gate is
**1963/1963**, zero failures, including ZiloPlayer **295/295**. Save/reload is
byte-identical at **156,962 bytes** and repeated PLAY/STOP restores authored
truth byte-identically with no stale selection or request history.

Pressure decisions: general direct-action requesting **EARNED as a thin
generic adapter**; contextual action presentation **EARNED minimally**;
focus/selection semantics **EARNED as transient Presentation only**;
conventional character controller **NOT EARNED**; world-conditioned predicate
framework **NOT EARNED**; route automation **NOT EARNED**; navigation/pathfinding
**NOT EARNED**; quest/objective UI **NOT EARNED**; Influencer **NOT EARNED**.
The existing finite Move graph remains sufficient for this creation.

## Cyclops Playable World v1 — direct authored possibility

`src/content/seed/playableWorldVignette.js` extends the same direct-control
workshop without adding any entity, Compound, runtime system, state machine or
new Motion slot. At the initial Move, the player can pursue the original
workshop task or independently choose three bounded ordinary-world responses:

1. observe the alignment fixture, with the unchanged Mark III body making a
   restrained survey and the fixture answering;
2. exercise the ordinary inspection trolley with a small reversible sensor
   movement; or
3. ping the far-side relay and receive a local mechanical/light response that
   deliberately does not claim task completion.

All six orderings are authored finite links. A choice in progress can be
abandoned for either other choice using the existing latest-accepted Motion
replacement rule. Completion leaves the other opportunities and the original
workshop approach legitimate. No objective, score, quest, controller,
navigation, AI intent or hidden capability state chooses for the player.

Real play also earned three small interaction refinements. Authored direct
roles now retain priority over generic Inspect even while unavailable;
availability breaks equal-priority ties. Context labels explicitly say
`UNAVAILABLE`, current legitimate targets receive one restrained
`availableAction` Presentation response, and a rejected request briefly marks
the whole ordinary target group. The adapter recomputes that cue only when the
current Move or phase changes. These are runtime presentation/feedback only;
they contain no availability mathematics or World truth.

Three manual free-choice runs covered two complete orderings and one rapid
replacement ordering with an unavailable machine request. The final
consolidation playthrough completed the entire beam → machine → barrier →
trolley → relay workshop through canvas interaction, recovered from a real
machine interruption, then exercised a fresh alternate-choice sequence and
invalid request. No editor Scene buttons, Choreography controls, validation
buttons, console calls or autoplay were used.

Focused Playable World evidence is **36/36**. The complete 44-page browser
suite is **1999/1999**, zero failures, including ZiloPlayer **295/295**. The
real saved document is byte-identical at **166,050 bytes**; STOP/restart clears
focus, interactions, current Move, playheads, response state and bounded
history while restoring authored truth exactly.

The preserved parent remains commit
`398eea44069ba50a92265867a67cb029b539c75a` and tag
`cyclops-workshop-readability-v1`. The consolidated milestone is identified by
the annotated tag `cyclops-playable-world-v1` once preservation is complete.

## Cyclops Two-Zone Field Service v1 — spatial player choice

`src/content/seed/twoZoneFieldServiceVignette.js` reuses the exact 61-entry
Playable World. The existing alignment fixture is Zone A; the existing
far-side relay is Zone B. Mark III and the ordinary inspection trolley are the
two participants. Nothing is cloned, privileged or retyped.

At PLAY start, four finite Move requests are genuinely available: Mark III or
the trolley may travel to either zone. Mark III performs a restrained manual
contact/alignment role; the trolley performs a distinct sensor-calibration
role. Scene conducts each service, Motion owns actor and target performance,
Spatial Commit turns only requested presented translation into disposable
runtime World position, and Manaic delivers the service meaning to ordinary
Light and Surface receivers. A completed service leaves a restrained remote
acknowledgement in the other zone without becoming a generalized world flag.

The production pressure path is deliberately explicit and bounded:

```text
Mark III begins Zone A travel
  -> player chooses the trolley while Mark III is moving
  -> Spatial Commit preserves Mark III's partial position and pauses its clips
  -> trolley travels to and services Zone B
  -> player returns to Mark III
  -> the same per-entity Motion playheads resume
  -> Mark III arrives and explicitly services Zone A
```

Participant switching therefore does not reset positions, advance unattended
work, create a second movement owner or require a participant manager. The
finite graph uses separate first/final Move identities to keep four orderings
and the one interruption route readable. This is source-authored production
content; direct-role editing remains partial authoring pressure rather than a
falsely claimed general UI.

Four visible-player runs used only ordinary canvas interactions: Mark III → A
→ trolley → B; trolley → B → Mark III → A; start A → interrupt → service B →
return A; and repeated invalid/rapid switching followed by recovery. The last
run produced a genuine `invalid-during-active` response and still reached the
same deterministic end. Focused evidence is **68/68**. The complete 45-page
suite is **2067/2067**, zero failures, including ZiloPlayer **295/295**.
Save/reload is byte-identical at **157,635 bytes**; repeated STOP/restart clears
current Move, focus, service expression, committed positions, paused playheads
and bounded histories.

No new engine or authoring seam was promoted. Navigation/pathfinding,
task/objective state, generalized predicates, capability semantics, persistent
PLAY state, participant ownership, animation blending and route automation
remain unearned. The preserved parent commit/tag remain
`d430a3b6b652fbec078f9784c94e84b1a459e288` / `cyclops-playable-world-v1`;
this creation is intentionally still a working-tree milestone until the user
requests preservation.

## Cyclops Reciprocal Two-Zone Consequence v1 — world reactivity

`src/content/seed/reciprocalTwoZoneConsequenceVignette.js` keeps the exact
61-entry Two-Zone Field Service place. It adds no entity, component, runtime
system or privileged participant. Instead, the finite authored Move/Scene
composition makes one successful service materially change how the other zone
can legitimately be handled:

```text
Zone A explicit service
  -> Scene conducts a held Motion on the existing Zone B relay lens
  -> a visible manual guide deploys
  -> Mark III becomes the legitimate Zone B finisher

Zone B explicit service
  -> Scene conducts a held Motion on the existing Zone A fixture light
  -> a visible sensor cradle releases
  -> the trolley becomes the legitimate Zone A finisher
```

The successful first-service Move is the finite world condition. There is no
parallel “zone complete” flag, predicate evaluator, capability grant or task
state. Arrival, proximity and partial Motion do nothing: only the exact Scene
event emitted by explicit successful service starts the remote consequence.
Move Network still owns availability; Scene conducts; Motion performs;
Spatial Commit owns current positions; Manaic and the rendering-domain systems
own the resulting local response.

Six explicit routes cover both orderings, both alternate participant pairings
and both directions of interruption. The two same-participant continuations
use ordinary cumulative travel clips; all other legs reuse the prior
Two-Zone content. Existing first-leg travel was retimed as authored content so
a human can interrupt it reliably. This changed no update, input or scheduling
semantics.

Four visible canvas playthroughs proved: Mark III A-first then B; trolley
B-first then A; trolley A-first followed by Mark III at B; and a Mark III
Zone-A interruption followed by trolley Zone-B service, explicit rejection of
the stale Mark III return, and recovery through the newly released trolley
path to Zone A. The result stays legible in the world without Inspector-only
knowledge.

Focused evidence is **60/60**. The complete 46-page suite is **2127/2127**,
zero failures, including ZiloPlayer **295/295**. Save/reload is byte-identical
at **169,812 bytes**; repeated STOP/restart clears the consequence motions,
current Move, focus, positions, playheads and bounded provenance while
restoring authored truth exactly.

No new runtime or authoring seam was promoted. Finite branches remain verbose
but inspectable. World-conditioned availability, generalized predicates,
capabilities, objectives, participant ownership, navigation/pathfinding,
persistent PLAY state and animation blending remain unearned. The preserved
parent remains commit `04cd16ae7e24c1b0808781ff4721bb52909afb17` and tag
`cyclops-two-zone-field-service-v1`; this creation remains an uncommitted
working-tree milestone until preservation is requested.

## Cyclops Reciprocal Tool / Component Service v1 — physical consequence

`src/content/seed/reciprocalToolServiceVignette.js` preserves the complete
Reciprocal Two-Zone creation and adds one ordinary three-part service probe.
The probe begins visibly docked but unavailable. The exact first successful
service conducts held Motion that routes the same authored identity to the
participant made legitimate by that reciprocal path:

```text
A first -> probe releases to Mark III -> explicit right-hand pickup
  -> carry to B -> explicit use -> release

B first -> same probe releases to trolley -> explicit pickup
  -> carry to A -> explicit use -> release
```

The composition owns no hidden object state. Completed Move identity and its
finite outgoing links own availability; Scene conducts release/pickup/use;
Motion owns performance; Spatial Commit owns current runtime position and the
existing translation-follow relationship; Manaic and the rendering domains
own the receiving world response. The three constituent entities remain
ordinary Cyclops entities throughout. No ToolSystem, ItemSystem, Inventory,
ownership, capability, predicate, socket, parent transform, navigation,
objective or persistent PLAY-state owner was added.

Interruption is likewise composition. A pickup interruption commits the
visible positions, releases the partial relationship, performs a bounded pause
acknowledgement, permits a switch to the trolley, then resumes the retained
pickup. A carry interruption commits Mark III and the followed probe together
while retaining their one unambiguous relationship; after an unrelated trolley
inspection, the same travel playhead resumes. This exposed no blend or
cancellation-system requirement.

Four browser paths cover A-first/Mark III, B-first/trolley, pickup and carry
interruption with participant switches, and invalid pickup/use/wrong actor/
stale route followed by recovery. Focused evidence is **59/59**. Complete
validation is **2186/2186**, zero failures across 47 assertion pages, including
ZiloPlayer **295/295**. Save/reload is byte-identical at **196,661 bytes**;
repeated STOP/restart clears relationships, runtime positions, current Move,
playheads, consequences and bounded histories.

Finite reciprocal object handling remains sufficient at 27 Moves, 32 links,
six routes and 12 direct roles. This is real authoring verbosity, but not yet a
runtime condition/capability seam. The preserved baseline is commit
`ea1b14de57a7d78c0db0698de6b707996f286078`, tagged
`cyclops-reciprocal-two-zone-v1`; this physical-object creation remains an
uncommitted working-tree milestone until preservation is requested.

## Cyclops Mark III ↔ Trolley Probe Handoff v1 — participant cooperation

`src/content/seed/markTrolleyProbeHandoffVignette.js` keeps the exact 64-entry
Reciprocal Tool Service place and changes only finite authored composition.
The same probe identity follows this human-directed path:

```text
Mark III acquires -> Mark and trolley rendezvous independently
  -> Mark release -> stable uncarried World truth -> trolley accept
  -> trolley carry/use/return -> trolley release -> Mark accept
  -> Mark carry -> final release -> both participants move independently
```

Every transfer is sequential and deliberate. Spatial Commit first commits the
old carrier and all three followers to current runtime World truth, then clears
the relation. A later input establishes the next carrier from that stable
position. Its existing one-carrier refusal prevents dual translation. Control
focus does not accept, release, move or advance Motion.

The first approach supports Mark-first, trolley-first and interrupted Mark
travel with same-playhead resume. The first transfer can be abandoned after
release: Mark may reacquire and re-release the waiting probe before the trolley
accepts. Trolley carry can also be committed, paused and resumed with the
relationship intact. Existing Zone B service responses remain authoritative
for probe use; the object stays with the trolley for the return handoff.

No new entity or runtime/authoring seam was added. The 25 Moves, 31 links,
three routes and six physical-world roles remain source-authored but bounded.
Whole-body Mark selection exposes the right-hand action reliably through the
layered 18-part body; the right-hand entity remains the actual translation
carrier and Motion receiver. Focused evidence is **71/71**. Complete validation
is **2257/2257**, zero failures across 48 pages, including ZiloPlayer
**295/295**. Save/reload is byte-identical at **223,229 bytes**; repeated
STOP/restart clears all carrier relations, positions, playheads, current Move
and bounded provenance.

Explicit participant handoff is **SUFFICIENT**. Transfer transactions,
offer/pending state, multiple carriers, inventory, ownership, local-offset
relationships, sockets/grips, capabilities and cooperation/task semantics are
**NOT EARNED**. The preserved starting milestone is commit
`df1dae6fdd7441288bf71d85f9e7ebeb2ed8a057`, tagged
`cyclops-reciprocal-tool-service-v1`. The completed handoff is preserved at
commit `41413833951dc3accc86cee4909ef94383ed37d9`, tagged
`cyclops-mark-trolley-probe-handoff-v1`, and verified on `origin/main`.

## Cyclops Cooperative Calibration v1 — shared world consequence

`src/content/seed/cooperativeCalibrationVignette.js` keeps the exact preserved
64-entry handoff workshop but asks the participants to change different world
parts. Mark III prepares Zone A, acquires the same service probe, then
explicitly releases and establishes it against the existing fixture. The
ordinary trolley independently travels to Zone B and explicitly settles the
remote regulator. Either participant may finish first.

The current completed Move is the only finite readiness truth:

```text
idle -> neither ready
mark seat first / during trolley -> Mark-only
trolley regulate first / during Mark -> trolley-only
mark seat after trolley / trolley regulate after Mark -> both ready
```

Only the two both-ready Moves link to a separate human-requested press
operation. Neither arrival, participant focus, interrupted travel nor one
finished contribution exposes that operation. Both interruption directions
commit ordinary World position and later resume the same participant Motion
playhead. The final event reuses the existing press/barrier Motion and
Manaic/Light/Surface/Reflection/Particle responses, opening substantial useful
access rather than merely changing an indicator.

World readability stays local and causal: the seated probe visibly remains at
Zone A; the regulator lens visibly remains settled at Zone B; once both exist,
the central press lens acknowledges readiness. There is no progress UI and no
hidden readiness component. Spatial Commit alone owns the probe/fixture
relationship.

The full authoring cost is 22 Moves, 24 links, four routes, seven direct roles
and six new Scene events. This is recurring dense source-authoring pressure,
but the finite runtime language remains clear. No generalized world condition,
predicate, cooperation/task state, objective, capability, inventory/ownership,
synchronization, navigation or AI seam was earned.

Focused evidence is **62/62**. Complete validation is **2319/2319**, zero
failures across 49 pages, including ZiloPlayer **295/295**. Save/reload is
byte-identical at **230,162 bytes**; repeated STOP/restart discards readiness,
relationships, current positions, playheads, focus, domain responses and
bounded provenance. The preserved starting milestone is commit
`41413833951dc3accc86cee4909ef94383ed37d9`, tagged
`cyclops-mark-trolley-probe-handoff-v1`. Cooperative Calibration is preserved
at commit `196fb866abef0d9092eac67a085ed4c86a104bae`, tagged
`cyclops-cooperative-calibration-v1`, and verified on `origin/main`.

## Cyclops Cooperative Consequence Use v1 — shared work enables downstream action

`src/content/seed/cooperativeConsequenceUseVignette.js` keeps the exact
Cooperative Calibration place and makes its opened access materially useful.
The existing ordinary trolley is the honest downstream participant: after
Mark III seats the same probe, the trolley settles Zone B, and the central
press is explicitly operated, the trolley can cross the existing barrier,
approach the existing far-side relay, and explicitly calibrate it.

```text
Mark contribution + trolley contribution -> explicit shared press
  -> existing barrier opens -> ordinary trolley traversal
  -> Spatial Commit -> explicit relay approach
  -> explicit useful work -> existing domain responses
```

The creation adds no entity, clip, binding or Scene event. It reuses eight
existing Moves through ten new links, four extended routes and three direct
roles. The complete map is 30 Moves, 34 links, eight routes and ten roles.
Neither-ready, Mark-only, trolley-only and both-ready-before-press all reject
the continuation. Four browser runs cover both contribution orders,
interrupted contribution, interrupted crossing, participant switching,
premature target use and full recovery. Existing authored paths do not
honestly allow Mark III to perform the far-side task, so no false symmetry was
added.

Real composition exposed one narrow Move Network observation defect. A
confirmation Move may explicitly commit and pause its Motion source; at that
point an unrelated old held pose was being mistaken for a newly observed Move.
`MoveNetworkSystem` now permits external Scene Motion to replace identity only
while that performance is genuinely live. Completed held expression remains
visible but cannot steal the accepted semantic Move. This is an earned and
closed observation rule, not a new clock, state machine, blend layer or owner.

Focused evidence is **53/53**. Complete validation is **2372/2372**, zero
failures across 50 pages, including ZiloPlayer **295/295**. Save/reload is
byte-identical at **240,209 bytes**; repeated STOP/restart discards readiness,
relationships, positions, access, current Move, playheads, receiver response
and bounded provenance. The preserved starting milestone is commit
`196fb866abef0d9092eac67a085ed4c86a104bae`, tagged
`cyclops-cooperative-calibration-v1`. Cooperative Consequence Use is preserved
at commit `d5639eceb8907f9752f955a6d8961ea256cc3dbf`, tagged
`cyclops-cooperative-consequence-use-v1`, and verified on `origin/main`.

## Cyclops Cooperative Return / Access Reversal v1 — reversible world access

`src/content/seed/cooperativeAccessReversalVignette.js` retains the exact
64-entry Cooperative Consequence Use place. After the real two-contribution
sequence, explicit press and trolley crossing, Mark III withdraws the same
seated probe. Spatial Commit releases it from the fixture and establishes it
against the existing right hand while the already-authored machine-reset and
barrier-close Motion performs the physical access reversal.

The open held machine/barrier expression is committed before the inverse clips
begin, so closure is visually continuous. On confirmation, barrier and machine
are back at their real settled World positions. The trolley stays at its
committed far-side coordinates. Its existing approach and relay-calibration
path remains available while closed, proving that access controls traversal,
not permission to exist or act in a region. Return attempts reject without
Motion or World displacement.

Mark restores the same probe through the inverse hand Motion. Restoration may
be interrupted, committed and resumed at the same playhead. Completion
re-establishes the probe-to-fixture relationship, but return remains blocked
until a separate human input operates the same shared press. The existing
machine/barrier opening response then makes one source-backed return Motion
legitimate. That clip reverses the whole readability-authored journey,
including earlier Zone B preparation, crossing and relay approach; Spatial
Commit returns the trolley exactly to `(530,390)`.

```text
real cooperation -> explicit press -> cross/commit
  -> same probe withdrawn -> machine/barrier close
  -> trolley remains far-side -> local relay work
  -> same probe restored -> explicit press -> reopen
  -> trolley return/commit home
```

Four real Map browser runs cover both preparation orders, inherited
preparation interruption, crossing interruption, restoration interruption,
return interruption, stale return attempts, closed-side local work and full
recovery. Completed held Motion still cannot overwrite an accepted Move after
Spatial Commit pauses its source, while genuinely live external Motion remains
observable.

The graph adds eleven Moves and sixteen links, replaces four complete saved
routes, adds four direct roles and ten Scene events, and retires one direct
cross-arrival-to-approach bypass. Only one authored return clip is new. A
trolley-side regulator reset was not forced: the probe is the only contribution
with an existing honest reversible physical relationship.

Focused evidence is **64/64**. Complete validation is **2436/2436**, zero
failures across 51 pages, including ZiloPlayer **295/295**. Save/reload is
byte-identical at **256,981 bytes**; STOP/restart discards access, positions,
relationships, Move/playhead state and provenance. The preserved starting
milestone is commit `d5639eceb8907f9752f955a6d8961ea256cc3dbf`, tagged
`cyclops-cooperative-consequence-use-v1`. Cooperative Return / Access Reversal
is preserved at commit `5caf7f036bd2252720989443090fe3075d08e39e`, tagged
`cyclops-cooperative-access-reversal-v1`, and verified on `origin/main`.

## Cyclops Separated-Side Cooperative Recovery v1 — two sides, one world

`src/content/seed/separatedSideCooperativeRecoveryVignette.js` continues from
the exact preserved access-reversal creation. The opening sequence genuinely
crosses the trolley, withdraws the same probe, closes the barrier and leaves
Mark III near-side while the trolley remains at committed far-side coordinates.
No participant is teleported into a recovery test arrangement.

Mark's local branch restores the exact probe through its existing hand Motion,
interruption/resume and Spatial Commit fixture relationship. The trolley's
independent branch approaches and completes useful work at the existing
far-side relay. Scene conducts the existing Motion/Manaic/domain responses;
arrival or partial Motion never counts as a contribution.

Both orderings are explicit finite paths:

```text
Mark restores -> relay still required -> trolley works -> both ready
trolley works -> probe still required -> Mark restores -> both ready

both ready -> shared press available, barrier still closed
fresh human press -> existing machine/barrier opening -> physical return home
```

Mark restoration may be interrupted while the trolley completes its branch;
the same Mark playhead later resumes. Trolley work may likewise be interrupted
after Mark completes; its exact service playhead resumes. Repeated participant
switching and stale press/return requests resolve deterministically. Completed
held Motion cannot overwrite an accepted Move identity, while genuinely live
external Motion remains observable.

The seed reuses all 64 world entries, every Compound and all 164 Motion clips.
It adds twelve Moves, sixteen links, five complete recovery routes in place of
four one-order reversal routes, four direct roles and five semantic Scene
events. The inherited closure event also uses an existing neutral confirmation
clip to retire stale shared-ready presentation. No engine or authoring seam was
promoted.

Five real Map browser runs cover Mark-first, trolley-first, both interruption
directions and repeated switching/premature requests through final operation
and return. Focused evidence is **60/60**. Complete validation is **2496/2496**,
zero failures across 52 pages, including ZiloPlayer **295/295**. Save/reload is
byte-identical at **271,996 bytes**; repeated STOP/restart clears current Move,
positions, relationships, playheads, responses and bounded histories. The
starting milestone is commit `5caf7f036bd2252720989443090fe3075d08e39e`,
tagged `cyclops-cooperative-access-reversal-v1`. Separated-Side Cooperative
Recovery is preserved at commit `b511825cc1d0e90730553fb92ce59a13892a7e86`,
tagged `cyclops-separated-side-cooperative-recovery-v1`, and verified on
`origin/main`.

## Cyclops Separated-Side Readiness Withdrawal v1 — current truth can cease

`src/content/seed/separatedSideReadinessWithdrawalVignette.js` reaches genuine
both-ready through the complete separated recovery sequence, before the shared
press is operated. It never seeds a prepared state and introduces no hidden
readiness or contribution value.

Mark first performs one new restrained probe-unlatch Motion. Preparation may be
interrupted and resumed at the exact playhead, but it changes neither the
fixture relationship nor press availability. A later direct input performs the
real withdrawal: the same probe releases from the fixture, follows the existing
right-hand carrier and settles with Mark. At that point the trolley remains at
its far-side World coordinates, its relay contribution stays intact, and the
shared press is no longer linked from current Move truth.

Stale both-ready history cannot operate the press, move the barrier or emit a
false machine consequence. Existing restoration Motion and Spatial Commit
return the exact same probe to the fixture; interruption remains resumable.
Completion restores the both-ready Move and press availability, but a fresh
human press is still required.

Five browser runs cover Mark-first, trolley-first, interrupted withdrawal
preparation, interrupted restoration, two rapid withdraw/reject/restore cycles
and the trolley-side audit. The relay has no existing reset cause or inverse
performance, so trolley-side reversal is honestly absent instead of being
fabricated for symmetry.

The creation adds one clip, five events/bindings, five Moves, ten links, four
routes and two roles, for 64 world entries, 165 clips, 58 Moves, 75 links, 13
routes and 20 roles. Focused evidence is **45/45**. Complete validation is
**2541/2541**, zero failures across 53 pages, including ZiloPlayer **295/295**.
Save/reload is byte-identical at **284,943 bytes**; repeated STOP/restart clears
all relation, readiness, position, playhead and bounded provenance truth. The
milestone is preserved at commit
`1775341557d380dc1f47c292298ee9ffb0c5dc12`, tagged
`cyclops-separated-side-readiness-withdrawal-v1`, and verified on
`origin/main`.

## Cyclops Open-Route Cancellation Before Traversal v1 — unused is not promised

`src/content/seed/openRouteCancellationVignette.js` reaches genuine separated
both-ready truth, requires an explicit human press and physically opens the
existing barrier. The trolley's return is then both available and discoverable,
but remains unused.

Mark may interrupt and resume one reused unlatch preparation while the same
probe remains seated and the route remains open. The later direct withdrawal is
the real cancellation: existing Spatial Commit transfers the probe to Mark's
right hand while existing machine-reset and barrier-close Motion physically
removes access. Trolley World position is unchanged.

The focused proof deliberately retains the exact interaction id discovered
while the route is open, completes withdrawal, then submits that id through the
real Intent → Action path. `ActionSystem` asks `InteractionSystem` to evaluate
the role's current Move availability again. It rejects cleanly, records bounded
provenance and starts no trolley Motion. Discovery is presentation, never
authority.

Restoring the exact probe returns the existing both-ready identity, but return
remains unavailable. A fresh human press is required to reopen the physical
route; only then may explicit trolley input start, interrupt, resume and commit
the final traversal.

The creation adds no entity, clip, Scene event, binding or runtime owner. Three
Moves, ten links, five routes and two roles extend the finite graph to 61 Moves,
85 links, 18 routes and 22 roles. Five real browser runs cover both contribution
orders, stale action use, interruption at every material boundary and rapid
open/cancel/restore cycles.

Focused evidence is **47/47**. Complete validation is **2588/2588**, zero
failures across 54 pages, including ZiloPlayer **295/295**. Save/reload is
byte-identical at **296,519 bytes**; repeated STOP/restart clears all current
Move, access expression, relationship, position, playhead and bounded history.
The creation remains deliberately uncommitted for inspection on top of
preserved commit `1775341557d380dc1f47c292298ee9ffb0c5dc12`.

## Cyclops Mid-Traversal Route Withdrawal v1 — accepted action yields explicitly

`src/content/seed/midTraversalRouteWithdrawalVignette.js` continues from the
canonical Open-Route milestone. The real separated path reaches both-ready,
the human opens the barrier, and ordinary trolley interaction starts the
existing return Motion. Focused tests sample that Motion shortly after entry,
at mid-route and during its exiting phase while World still owns only the last
committed position.

The required observation-first experiment was performed before promotion. A
temporary direct link from live return to probe preparation allowed the trolley
Motion to continue after Move identity changed. The barrier closed, the pixels
eventually reached `(530,390)`, but no return-arrival Move remained available
and World correctly stayed at `(720,140)`. This is the rejected composition
boundary: never replace a live translating Move and leave its Motion orphaned.
No runtime behaviour was changed to make that result appear valid.

The completed creation instead reuses the existing explicit return-interrupt
Move. Choosing the real probe while return is live first samples the trolley's
presented translation through Spatial Commit, advances World to that exact
in-route coordinate and pauses the same Motion playhead. Only after that
truthful boundary does Mark perform the existing unlatch and real probe
withdrawal. The machine reset and barrier close while the trolley remains
stationary in both World and Presentation.

Restoring the exact probe leaves the trolley paused and does not inherit the
old press. The contextual branch's fresh-press Move identity reuses the
existing shared-press Scene event and barrier clip; fresh input opens the
physical route and exposes only `returnResume`. Trolley input resumes the same
retained playhead and the existing arrival Move performs one final Spatial
Commit.

Focused validation is **40/40**. Complete validation is **2628/2628**, zero
failures across 55 pages, including ZiloPlayer **295/295**. Save/reload is
byte-identical at **305,068 bytes**. Four complete interaction playthroughs
cover early, middle and near-complete interruption; the inherited unused-route
stale-input law; input after withdrawal
starts and during barrier response; restoration interruption; a second
interruption after resume; singular arrival; bounded provenance; STOP and
fresh restart.

The finite graph is now 69 Moves, 96 links, 19 routes and 22 roles: a delta of
eight contextual Moves, eleven links and one route, with zero new entities,
clips, roles, Scene events, bindings or runtime owners. The contextual branch
preserves every inherited unused-route path without depending on hidden
history. Semantic verdict:

**ACCEPTED TRAVERSAL MUST COMMIT AND PAUSE BEFORE ROUTE CAUSE WITHDRAWAL —
EXISTING LANGUAGE SUFFICIENT.**

Accepted-action authority, Action/Motion cancellation, route occupancy,
deferred closure, world conditions, predicates, reservations, rollback,
transactional movement, explicit access state and generalized dynamic world
constraints remain **NOT EARNED**. Direct-role and finite-graph source density
remains recurring authoring pressure only.

## Cyclops Persistent World Transformation v1 — the Broken Walkway

`src/content/seed/persistentWorldTransformationVignette.js` derives from the
canonical Mid-Traversal milestone. It adds one genuine three-part plank at a
storage position and a short broken walkway. Mark III approaches, establishes
the existing right-hand translation-follow relationship, carries and aligns
the same entities, then crosses an explicit release boundary that performs the
single final Spatial Commit and ends the relationship.

The important new general seam is intentionally smaller than a world-condition
system. Move links may optionally carry `requiresEntityPositions`; Move
Network alone reads those requirements from current World positions during
discovery and request-time revalidation. Five creation-local links require all
three plank parts at storage or installed coordinates. A nearly aligned plank
cannot authorize traversal, and an earlier successful installation event
cannot keep the route open after the physical plank is displaced.

The transformed MapData reloads byte-identically at **343,404 bytes**. The
plank remains installed, there is no duplicate at storage, crossing is derived
again from current positions, and no installation Motion or follow relation
returns. The existing format does not save live Move/Motion/relationship state
during manipulation; it honestly saves only the committed World sample. No
live-save seam was added. STOP/restart restores the authored 343,525-byte
broken walkway exactly.

Authored delta: seven entity instances, one Compound, ten clips, 28 Scene
bindings/events, 28 Moves, 42 links, one route and five roles. The final graph
is 97 Moves, 138 links, 20 routes and 27 roles. Focused validation is **64/64**;
complete validation is **2692/2692** across 56 pages; ZiloPlayer is **295/295**.
This parent creation is preserved at
`06a6ed6ea0288d0c29cfa2e7569ddb2c385a7c24`, tagged
`cyclops-persistent-world-transformation-v1`.

Semantic verdict: **PERSISTENT PHYSICAL WORLD TRANSFORMATION — CURRENT WORLD
TRUTH PLUS ONE NARROW SPATIAL AVAILABILITY RECEPTOR SUFFICIENT.** No persistent
transformation, ownership, inventory, generalized carry, attachment,
construction, generalized predicate/condition, dynamic-route, rollback,
transaction or progression-flag system was earned.

## Broken Walkway Removal & Reuse v1 — contextual physical function

`src/content/seed/brokenWalkwayRemovalReuseVignette.js` derives directly from
the preserved Persistent World Transformation milestone. It first performs
that creation honestly: the stored plank is acquired, carried, aligned,
released as the walkway, crossed, left, revisited and crossed home.

Mark then establishes the existing right-hand translation follow on the exact
same three plank entities. Removal has an explicit commit boundary. Before a
commit, World still satisfies the walkway coordinates even while Presentation
shows the lift; interruption or final removal commits the real partial/final
position and crossing disappears immediately. A cached crossing interaction
revalidates and rejects after displacement.

The plank is carried to a separate service bay. During transport neither the
walkway nor second-use links are available. The second arrangement places the
same body and supports as a horizontal raised service-access bed. Only after
the final Mark/support Spatial Commits and translation-follow release do all
three explicit service coordinates match. The existing inspection trolley can
then ascend, interrupt/resume from a real playhead, commit at the raised
platform and perform visible service work. This is a different consumer and
use, not another Mark gap crossing.

The inverse is fully authored. Mark reacquires the service configuration,
removes it, carries it home, restores the support arrangement and releases it
at the original walkway coordinates. Service access disappears and walkway
traversal returns. A cached service interaction also rejects after removal.
History records what happened; only current World coordinates authorize use.

Byte-identical save/reload is proven for walkway installed, plank in transit,
service access installed and returned walkway. The in-transit reload contains
committed positions but no relationship, Move or playhead, matching the
existing honest live-save boundary. STOP/restart returns to the authored stored
plank with neither installed use, and repeated PLAY/STOP remains exact.

Authored delta: two ordinary place entities, zero Compounds, 16 clips, 30
Scene bindings/events, 30 Moves, 48 links, one route and four roles. The final
graph is 127 Moves, 186 links, 21 routes and 31 roles. Runtime delta: zero
systems. Focused validation is **74/74**; complete validation is **2766/2766**
across 57 pages; ZiloPlayer remains **295/295**. The work is deliberately
uncommitted on top of `06a6ed6ea0288d0c29cfa2e7569ddb2c385a7c24`.

The same position receptor remains sufficient. Repeated three-coordinate sets
are verbose but still explicit and inspectable; no spatial-configuration or
predicate abstraction is earned. A true inclined ramp would need committed
orientation, which the current World/serialization/Spatial Commit contract
does not own. This creation deliberately uses a horizontal raised access bed
and records authoritative orientation as future creation pressure rather than
faking persistent rotation through Presentation.

Semantic verdict: **CONTEXTUAL PHYSICAL FUNCTION — EXISTING WORLD TRUTH
SUFFICIENT.** Reusable-object, capability, role, predicate, construction,
inventory, ownership, generalized carry/attachment, configuration,
dynamic-route, rollback, transaction and occupancy systems remain unearned.

## True Inclined Service Ramp v1 — preserved authoritative-orientation milestone

The creation pressure identified above was real. The same three plank entities
now connect `(900,345)` to `(1020,275)` at an authoritative
`-0.5280744484263596` radians. World owns one planar entity angle; Presentation
adds relative Motion; the existing Spatial Commit owner has one opt-in
translation+orientation operation; MapData preserves non-zero angles; Move
Network reads finite `requiresEntityOrientations` beside its existing position
requirements during both discovery and request.

The 30.26° incline is not cosmetic. Ramp coordinates with a zero or out-of-
tolerance angle reject. Correct coordinates and angles accept. One incorrect
part rejects. A cached valid interaction rejects after orientation changes.
The horizontal walkway now likewise requires zero angles because that physical
use would be invalid when rotated.

The complete stored → walkway → transit → interrupted partial rotations →
inclined ramp → interrupted trolley ascent → service → removal → transit →
restored walkway cycle is green. Five diagnostic snapshots (walkway, transit,
partial, incline, returned) each reload byte-identically to itself; their byte
lengths are intentionally not compared across runs. STOP and repeated restart
restore canonical authored MapData exactly.

Authoring delta over Contextual Physical Function v1: zero entities, zero
Compounds, four clips, zero Scene bindings/events, zero Moves, zero links, zero
routes and zero roles. Runtime delta: Entity planar angle, optional MapData
field, relative-rotation rebase, one opt-in Spatial commit effect and one finite
Move-link receptor. No new system exists. Compound-local transforms remain
pressure because three explicit entity angles are verbose but correct.

Focused evidence is **80/80**; complete validation is **2846/2846**, zero
failures across 58 pages, including ZiloPlayer **295/295**. The milestone is
preserved at `4f0b443fa12239ebe825ea73ff9f3878fe712558`, tagged
`cyclops-authoritative-planar-orientation-v1`.

Validation-environment pressure remains disclosed. During two separate loaded
`validation/all.html` browser runs, the unrelated Movement Source assertion
`one real movement commit drives Particle, Light, and Surface owners without
direct Move effects` and the unrelated Zilo assertion `pause and silence remove
residual-trace colour from AMBIENT while leaving only a restrained living-room
floor` each flickered once. Each passed immediately in its standalone page and
both passed together in the final isolated 58-page run. No orientation runtime
code, assertion, deadline, retry behavior or threshold was changed to obtain
green. Treat this as browser scheduling/load pressure in the aggregate harness,
not as evidence for another engine seam.

## Mechanical Valve v1 — orientation generality proven

`src/content/seed/mechanicalValveVignette.js` is deliberately independent of
the plank history. It authors the canonical Mark III mechanical body beside
three ordinary entities: a fixed valve body, a same-position rotatable handle
and a downstream indicator. The MapData contains no plank, carrier,
construction or installation identity.

The handle stays at `(470,250)`. At zero radians the finite downstream Move
rejects with `required-entity-not-at-orientation:mechanical-valve-handle-1`.
Mark approaches and explicitly operates the handle through Interaction → Move
→ Scene → Motion. Presentation visibly reaches early, halfway, near-final and
finished samples while World remains at the previous committed angle. Existing
`commit-motion-spatial` pauses/rebases the real playhead and changes only
orientation; every recorded handle commit has identical before/after position.

At exactly `π/2`, the same World position exposes downstream operation. After
reclosing to zero, a cached interaction discovered while open revalidates and
rejects without beginning an Action. Reopening restores availability solely
because the current angle satisfies the same finite requirement. Three repeated
open/close cycles show no angle drift, duplicate Motion, stale availability or
provenance corruption.

Closed, partial, open and reclosed snapshots reload byte-identically to
themselves at 28,189 / 28,222 / 28,222 / 28,189 bytes. The partial snapshot
preserves committed angle but no live Motion playhead, matching the honest
runtime-save boundary. STOP and restart restore the authored closed map, empty
spatial history and no stale input.

Authoring delta is three entities, zero Compounds, seven clips, twelve Scene
bindings/events, twelve Moves, twenty links, one route and three roles.
Orientation-runtime delta is zero. `src/content/entities.js` only registers the
three new ordinary definitions; no owner or receptor changed.

Focused validation is **61/61**. Complete validation is **2907/2907** across 59
pages; independent ZiloPlayer validation is **295/295**. One simultaneous
standalone Zilo run reproduced its already-documented AMBIENT silence-settling
timing flicker; the same assertion passed in the aggregate suite and the
immediate isolated rerun. No timing, assertion or product code changed.

Semantic verdicts:

- **ORIENTATION GENERALITY — PROVEN.**
- **ORIENTATION ALONE CAN AUTHORIZE LEGITIMATE WORLD FUNCTION WITHOUT
  DUPLICATED MECHANISM STATE.**

General mechanism state, boolean switches, generalized predicates, angle-state
enumeration, snapping, Transform hierarchy, RotationSystem, physics and
collision remain unearned.

## Rotary Workshop Diverter v1 — physical orientation selects consequence

`src/content/seed/rotaryWorkshopDiverterVignette.js` composes the unchanged
18-part Mark III body with five ordinary entities: one fixed body, one
same-position rotatable arm, receiver A, receiver B and one movable carrier.
It imports no Mechanical Valve or plank content and introduces no specialized
diverter identity beyond ordinary content definitions.

The arm stays at `(470,270)`. At exactly `0` radians, current World orientation
exposes only the finite route to receiver A. At exactly `π/2`, it exposes only
the finite route to receiver B. After an interrupted turn commits the authored
intermediate angle `0.1415574137753671`, neither route exists. No boolean,
enum, switch, mode, selected-route field or historical operation substitutes
for that physical truth.

Both cached branch interactions revalidate and reject when the arm leaves the
required angle. Correct alignment moves the same ordinary carrier from
`(560,270)` to A `(690,190)` or B `(690,350)`, and each receiver has an honest
orientation-and-position-gated return. Arm interruption is proven at early,
halfway and near-final samples; carrier interruption is proven on both routes.
The arm's World position is identical before and after every turn.

The live-change pressure test accepts carrier travel, advances it, then tries
both cached and direct arm operation. Both reject without perturbing the live
carrier Motion. This is not a hidden lock: while an accepted carrier Move owns
the current finite route, the source graph simply exposes no diverter-operation
continuation. The carrier must reach its existing commit/pause boundary before
another human operation can become available. Reservations, occupancy, route
ownership, transactions and generalized dynamic routing remain unearned.

Five diagnostic states reload byte-identically to themselves: angle A 54,234
bytes, intermediate 54,267, angle B 54,267, carrier at A 54,234 and carrier at
B 54,267. Repeated A → B → A → B → A operation has zero orientation or
position drift. STOP/restart restores the authored beginning, clears transient
Motion and spatial history, and preserves no stale branch authority.

Authoring delta is five entities, zero new Compounds, ten clips, twenty-three
Scene bindings/events, twenty-three Moves, seventy links, two routes and four
roles. Runtime-system delta is zero. The only runtime-path edits are ordinary
content registration and cache revision; no owner, receptor or interpreter
changed.

Focused validation is **94/94**. Complete validation is **3001/3001** across 60
pages; independent ZiloPlayer validation is **295/295**.

Semantic verdicts:

- **PHYSICAL ORIENTATION SELECTS CONSEQUENCE — PROVEN.**
- **MULTI-BRANCH PHYSICAL ROUTING — EXISTING FINITE LANGUAGE SUFFICIENT.**
- **LIVE DIVERTER CHANGE — EXISTING ACCEPTED-MOVE BOUNDARY SUFFICIENT.**

General mechanism state, route-selection state, generalized predicates,
reservations, occupancy, locking, transactions, dynamic route generation,
collision, physics and Transform hierarchy remain unearned.

## Physical Consequence Chaining v1 — Two-Machine Service Station

`src/content/seed/twoMachineServiceStationVignette.js` extends the preserved
Rotary Workshop Diverter composition with four ordinary entities: a fixed
Machine-A frame and movable lift component, plus a fixed Machine-B frame and
rotatable service fixture. Mark III, the diverter arm, both receivers and the
same carrier are reused unchanged.

The causal ownership is deliberately split by current physical fact:

- diverter World orientation owns which carrier route can begin;
- carrier World position at `(690,190)` owns Machine-A service availability;
- carrier World position at `(690,350)` owns Machine-B service availability;
- the lift's committed World position owns Machine A's result;
- the fixture's committed World orientation owns Machine B's result.

At angle A or B, selecting and beginning a route does not expose local service.
Mid-travel carrier pixels also grant nothing. Only the existing explicit
carrier Spatial Commit establishes arrival. A committed arrival at A exposes
only the lift; a committed arrival at B exposes only the rotary fixture.
Wrong-station requests reject before Action.

After arrival A, the diverter can physically turn to B while the carrier stays
at A; A service remains legitimate. The symmetric B → angle-A case behaves the
same. This proves local function follows current arrival rather than upstream
selection history. While either service Motion is accepted, a conflicting
upstream change rejects through the current finite Move phase; no lock,
reservation or transaction owner exists.

Machine A translates its lift from `(748,218)` to `(748,158)`. Machine B
commits its fixture from zero to `π/2`. Both operations interrupt at a real
playhead, commit only sampled partial physical truth, pause, resume that same
playhead and require a separate final commit. Carrier departure withdraws the
service opportunity. Cached A/B interactions discovered on arrival revalidate
and reject after departure.

Ten save states reload byte-identically to themselves at 68,492 / 68,492 /
68,520 / 68,492 / 68,540 / 68,525 / 68,525 / 68,525 / 68,525 / 68,525 bytes:
authored beginning, angle A selected, carrier mid-A, arrived A, A partial, A
complete, angle B selected, arrived B, B partial and B complete. Reload derives
availability from current World position/orientation only. STOP/restart restores
authored angle A, carrier start, lowered lift, zero-angle fixture, empty service
availability and no stale Motion/interaction/provenance.

The authoring delta over Rotary Diverter is four entities, zero Compounds, two
clips, eight Scene bindings/events, eight Moves, twenty-two links, zero routes
and two direct roles. The complete graph is 27 entities, one Compound, twelve
clips, 31 bindings, 31 Moves, 92 links, two routes and six roles. Runtime
semantic delta is zero: only ordinary content registration, validation
inventory and browser cache revisions changed existing runtime-path files.

Focused validation is **92/92**. Complete validation is **3093/3093** across 61
pages; independent ZiloPlayer validation is **295/295**, with lifecycle
`torn-down`, zero owned resources and zero remaining iframes.

Semantic verdicts:

- **PHYSICAL CONSEQUENCE CHAINING — PROVEN.**
- **PHYSICAL ARRIVAL AUTHORIZES LOCAL FUNCTION — PROVEN.**
- **DOWNSTREAM AUTHORITY IS INDEPENDENT OF LATER UPSTREAM SELECTION — PROVEN.**
- **FINITE CAUSAL DEPTH — EXISTING LANGUAGE SUFFICIENT.**

Workflow/progression state, station state, generalized predicates, arbitrary
conditions, event-bus expansion, trigger systems, dependency graphs, dynamic
routing, reservations, locks, transactions, occupancy and capabilities remain
unearned.

## Service-Result Handoff / Reuse v1 — physical object carries consequence

`src/content/seed/serviceResultHandoffVignette.js` adds one ordinary Rotary
Service Coupler to the proven two-machine place. It begins at Machine A input
`(720,190)` with authoritative orientation `0`. Machine A performs ordinary
Motion on that same entity; interruption commits a truthful partial angle and
resumes the same playhead, while final Spatial Commit establishes `π/2` as the
complete physical result. No processed/component/quality/workflow flag records
that history.

Mark III approaches A, explicitly acquires the coupler through the existing
right-hand translation-follow relationship, carries it to B and commits its
World position at `(720,350)`. Translation-follow remains translation-only:
the object's World orientation stays `π/2` throughout. Acquisition, carry and
placement each interrupt and resume without teleport, duplicate relationship
or replacement identity. Placement explicitly releases the relation.

Machine B qualification is a finite conjunction of existing receptors:

1. coupler World position equals `(720,350)`;
2. coupler World orientation equals `π/2`;
3. the existing B fixture is at its ready angle `0`.

Wrong/wrong, right-position/wrong-angle and wrong-position/right-angle all
reject. Right/right accepts. A successfully processed coupler deliberately
reset to raw angle at B rejects; a coupler placed directly into the valid
physical configuration accepts without Machine-A history. Cached B actions
also revalidate and reject separately after position or angle invalidation.
Current physical truth is the complete authority.

Accepted B use rotates the existing fixture from `0` to `π/2`, with ordinary
partial commit, pause, resume and final commit. Mark then reacquires the same
coupler, returns it to A, releases it and can pick it up again. B availability
disappears immediately when the qualifying object leaves. The object is never
spawned, replaced, consumed or hidden.

Twelve committed snapshots reload byte-identically: authored raw, at A,
partial A, complete A, acquired, mid-carry, B right-position/wrong-angle, B
right-angle/wrong-position, B valid, B consequence partial/complete and
removed/returned. Reload preserves one ID, exact World position/orientation and
freshly derived availability. Translation relationships and Motion playheads
remain intentionally transient. STOP/restart restores raw position/orientation,
both machines, no relation, no stale authority and byte-identical MapData.

The authoring delta is one entity, zero Compounds, six clips, 25 Scene
bindings/events, 25 Moves, 41 links, one route and three roles. The complete
graph is 28 entities, one Compound, 18 clips, 56 bindings, 56 Moves, 133 links,
three routes and nine roles. Runtime semantic delta is zero; only ordinary
content registration, validation inventory and cache revisions touch existing
runtime-path files.

Focused validation is **94/94**. Complete validation is **3187/3187** across 62
pages; independent ZiloPlayer validation is **295/295**, lifecycle
`torn-down/success`, with zero owned resources and zero remaining test iframes.

Semantic verdicts:

- **PORTABLE PHYSICAL CONSEQUENCE — PROVEN.**
- **SAME-OBJECT IDENTITY THROUGH PROCESS/TRANSPORT/USE/REUSE — PROVEN.**
- **FINITE POSITION + ORIENTATION CONJUNCTION — SUFFICIENT.**
- **HISTORY INDEPENDENCE — PROVEN.**
- **TRANSLATION-FOLLOW TRANSPORT — SUFFICIENT.**
- **POST-USE ORDINARY REUSE — PROVEN.**

Processed-item, crafting, quality, generalized predicate/condition, inventory,
ownership, attachment hierarchy, parent transform, generalized carry, socket,
workflow, dependency, transaction, consumable and replacement semantics remain
unearned.

## World-Timed Resolution (R3) v1 — world-owned moments resolve current truth

**Status: accepted Play Engine capability (2026-10-01).** R3 was earned by game
creation, not designed ahead of it. It was implemented through four reviewed
gates: A scheduled, B movement-reached, C recurring, D integrated acceptance.
The historical records are kept as written at each gate:
`GAME-CREATION-FINDINGS-REVIEW.md`, `R3-WORLD-TIMED-RESOLUTION-REVIEW-BRIEF.md`,
`R3-WORLD-TIMED-RESOLUTION-IMPLEMENTATION-PROPOSAL.md` (Revision 2) and
`R3-WORLD-TIMED-RESOLUTION-IMPLEMENTATION-PLAN.md`. The five creation reports
are `lantern-keeper-plan.md`, `tilt-marble-plan.md`, `dodge-dojo-plan.md`,
`artillery-plan.md` and `aquarium-keeper-plan.md`. Mechanics are in
`CYCLOPS-ARCHITECTURE.md`, "World-Timed Resolution (R3) V1".

**The relationship.** A world-owned process can reach a resolution moment
independently of player Intent. R3 gives that moment a simulation-clock path to
be announced, to evaluate authoritative current World state, and to produce
authoritative consequences.

**Ownership model (binding):**

- **Moment source owns WHEN** — an existing World timer on simulation `dt`, or
  an opted-in autonomous body's own Movement outcome.
- **World Resolution owns WHAT IS TRUE NOW** — `WorldMomentResolver` makes one
  single-meaning read about the moment's own subject through the existing
  requirement handlers (`inRange`, `targetStateIn`).
- **Existing authoritative effects/state machinery owns WHAT CHANGES** — the
  authored `met`/`unmet` effect list, applied through the unchanged
  EffectSystem.
- **Observation records THAT IT HAPPENED** — one `world.moment.resolved`
  record, after the consequences.

**Supported V1 routes:**

1. scheduled world moment (`armWorldMoment {after}`);
2. opted-in autonomous Movement `ARRIVED` (`armWorldMoment {on: 'ARRIVED'}`);
3. opted-in autonomous Movement `BLOCKED` (`armWorldMoment {on: 'BLOCKED'}`);
4. a consequence may arm a later scheduled moment (`after` only, subject
   `@subject`), which makes closed-loop recurrence possible.

Route 4 needed no engine code. Gate C proved recurrence entirely by composing
the capability of Gates A and B.

**Earned by three independent creation findings:**

| Creation | Route | What could not be expressed before R3 |
|---|---|---|
| Dodge Dojo (`dodge-dojo-plan.md`) | Scheduled | A strike scheduled on the simulation clock could not read where the player actually was. Probe D3: the player is safe in lane B and is bruised anyway, because scheduled effects are fixed data chosen when scheduled. |
| Artillery / Slingshot, top-down (`artillery-plan.md`) | Movement-reached | A released shell travels on its own, but its arrival or blockage announced and evaluated nothing. Probes A3/A5: the shell lands on the target with 0 events and the sling stays FIRING; a gate closed mid-flight leaves it stalled forever. |
| Aquarium Keeper (`aquarium-keeper-plan.md`) | Recurring closed-loop | The open-loop schedule could not read current state. Probe Q3: the fish is fed at about 6 s and the switch-on schedule still makes it HUNGRY. |

**Positive findings preserved:**

- player Intent remains untouched (the same object across every resolution);
- scheduled world resolution is deterministic and independent of the render
  clock;
- Movement announces movement truth and owns no gameplay consequence;
- player → world-body handoff works: a player-owned release creates a body that
  owns its own destination while the player stays independently controllable;
- open-loop autonomy already existed (World timers, nested `scheduleAfter`);
- R3 enables closed-loop world resolution through composition;
- runtime pending moments are not saved;
- STOP destroys runtime moment progress, and PLAY restores authored truth;
- expression failure does not affect gameplay outcomes.

**Runtime / save / STOP boundary:**

- MapData may carry an optional `worldMomentDefinitions` list of authored
  rules. It is absent when empty, so maps without R3 definitions keep their
  legacy byte shape. Invalid definitions are dropped whole, with a warning, at
  load.
- Pending moments, their timers, announcements, recurrence position, sequence
  counter and diagnostics are runtime-only and live in the Play session's
  `WorldMomentResolver`. A runtime snapshot reloads with nothing pending and
  never resumes a chain; a reloaded autonomous body has no destination.
- STOP (`PlayMode.stop()` → `worldMoments.dispose()`) ends every pending moment
  as `stopped`, without consequence. Stepping a discarded runtime applies
  nothing. A fresh PLAY starts empty, at seq 1, from authored truth.
- A pending moment binds to its subject's runtime entity instance, not only its
  id. A removed subject ends the moment as `orphaned`; a replacement with the
  same id never inherits it.

**Accepted V1 boundaries (do not change without a new reviewed decision):**

- pending limit 32 (`MAX_PENDING_WORLD_MOMENTS`): arming beyond it is rejected
  visibly as `pending-limit`, and no pending moment is dropped or replaced;
- the P1 usage boundary is validation-only (proof-content audits), not a
  runtime minimum delay or authoring heuristic;
- exactly one `world.moment.resolved` Observation per resolution:
  `{category: 'world', type, entityId, momentId, trigger, outcome}`; resolution
  detail stays in diagnostics;
- trigger vocabulary `time | ARRIVED | BLOCKED`; outcome vocabulary
  `met | unmet`;
- runtime-instance binding rather than numeric-id-only binding;
- read-only diagnostics: `inspectPending()` and `getDiagnostics()` return frozen
  copies;
- no public cancellation: `orphaned`, `superseded` and `stopped` are lifecycle
  endings, not gameplay cancellation;
- existing range semantics (`inRange`: distance ≤ value, boundary inclusive);
- ordinary Movement behaviour, pinned by the frozen
  `validation/r3-movement-reference.golden.json` (regenerate only for an
  approved Movement semantics change);
- maps without R3 definitions retain their legacy byte shape.

`dueSimTime` in `inspectPending()` is an approximate, **non-authoritative**
diagnostic. The World timer's own floating-point countdown decides the actual
resolution step (a 6 s moment fires at step 361, not 360).

**R3 V1 does NOT provide:** R1 Contested Resolution; R2 Retained Motion; R4
State-Shaped Resolution; P1 Continuous Numeric Evolution; general AI or
behaviour selection; physics; general scheduling; public gameplay
cancellation; arbitrary predicates or scripting; autonomous destination
selection; or general spawning promotion. Gate D reproduced the original
failure shapes with R3 active: R1 (Push Square Q1/Q2/Q5), R2 (Tilt Marble T2),
R4 (bruised dodge D2) and P1. All still fail as required.

**Known risks and V1 limits (recorded, not fixed):**

- synchronous EventBus/Observation subscriber errors propagate;
  `ObservationSystem.emit` does not catch them. **Promoted 2026-10-01 to
  production-reachable expression isolation debt** (see Debt register,
  EXPRESSION ISOLATION);
- stale bounded World timers remain after orphan/STOP; when they fire they only
  record a `stale-announcement` diagnostic;
- PRE-EXISTING Perceptable pixel flake (`perceptable-showcase-v0`);
- PRE-EXISTING Zilo integration timeout (`ziloplayer-integration` in the
  aggregate run);
- `AuthoringReferenceValidator` is not invoked automatically before PLAY;
  structural faults are dropped with a warning at load, and broken references
  surface as `missingTargets` diagnostics at resolution;
- the diagnostics buffer caps at 24 entries, so bulk counts such as a STOP of
  32 pending moments must come from `dispose()`'s return value;
- Observation records are shared objects between subscribers: one subscriber
  can alter what later subscribers see, but never gameplay truth;
- opted-in bodies can still be retargeted through the existing
  `MovementSystem.moveTo`; R3 adds no path to it;
- tiny positive `after` values can create one discrete moment per simulation
  step. That still writes only discrete states, never P1 numeric evolution.

V1 authoring limit: there is no Map UI for world-moment definitions or arming.
Definitions are MapData content checked by `AuthoringReferenceValidator`;
moments are armed by code-registered authoritative effects (interactions) or
by outcome effects. Checks are only `withinDistance {other, distance}` and
`stateIn {states}`, both about the moment's own subject. Outcomes are only
`changeEntityState`, `removeEntity` and `armWorldMoment` (`after` only).

**Validation.** Focused pages: `validation/r3-gate-a-scheduled-resolution.html`
24/24, `r3-gate-b-movement-resolution.html` 15/15,
`r3-gate-c-recurring-resolution.html` 11/11 and `r3-gate-d-acceptance.html`
16/16. Ordinary Movement matches the 70,466-byte golden reference byte for
byte. The complete `validation/all.html` battery runs 68 pages and 2996 checks;
its only failure is the PRE-EXISTING `ziloplayer-integration` aggregate
timeout. The game-word audit over `src/world-moment/`, `Engine.js`,
`MovementSystem.js` and `MapSerializer.js` finds zero hits.

**Runtime footprint.** New: `src/world-moment/WorldMomentDefinition.js` and
`src/world-moment/WorldMomentResolver.js`. Changed: `Engine.js` (construct,
plus one final step phase), `World.js` (one field), `MapSerializer.js`
(conditional save, normalized load), `PlayMode.js` (Observation injection,
STOP dispose), `MovementSystem.js` (flag-guarded outcome facts only),
`AuthoringReferenceValidator.js` (one R3 block), plus Map PLAY cache tags in
`map.html` and `src/map/main.js`. Two architectural concepts: world-moment
resolution, and opt-in autonomous movement announcement. Zero game-specific
branches.

## Current creation frontier

**Goblin Bell Slingshot** (top-down Artillery V1 return) is accepted as a
successful resurrection of Artillery V1. It is **uncommitted, awaiting human
play**. See `goblin-bell-slingshot-report.md`.

| Item | Status |
|---|---|
| Artillery V1 resurrected by R3 | YES |
| Zero Play Engine mutation | YES |
| Core ownership loop expressible | YES |
| Human feel | UNVERIFIED (human play drove THINK, the direct hold, the physical sling, the relational sling, the live held pull, player reach with stronger resistance, possibility, drawn scale, scale reconciliation (approved in play) and loaded direction; next play pending) |
| R5 — Contact Termination | single-game finding (provisional) |
| P2 — Multi-Entity World Query | pressure under observation |
| P3 — Held Relational Pre-Commit Resolution | single-game pressure (provisional; content and page only) |
| P4 — Possibility Assertion | single-game pressure (provisional; content and page only) |
| P5 — Represented Scale Constraint | single-game pressure (provisional; content only) |
| Expression isolation failure | production-reachable debt (see Debt register) |
| Artillery V2 (side-view / gravity / wind) | DEFERRED |

**Next gate: the owner's next human play** of the loaded sling turning (build
`loaded-turn-1`):
1. With little tension, can I redirect naturally?
2. Under heavy tension, does spinning the mouse now feel resisted?
3. Does a fast sweep visibly outrun the loaded sling?
4. Can I regain directional freedom by relaxing first?
5. If I release mid-turn, does the shot come from where the sling actually was
   rather than where my cursor jumped?

Loaded direction (2026-10-03, after play approved the reconciled scale and the
stationary draw):
- Once the hand carries a load, each step of the hold moves it along the line
  the sling pulls exactly as before (straight draws and every settled hold are
  unchanged). Across that line it moves only by the turn's yield (`holdTurning`).
- The yield is the arm's spare strength share × the bands' spare energy share.
  It is read from the relationship each step; nothing is authored. It is 1
  unloaded and 0 at full stretch.
- Loaded, the draw is read from how far the pointer is from the sling (behind
  it), so swinging the pointer round does not let the bands take the draw back.
  Along the line, a request off to one side never pulls harder than one
  straight behind.
- A hard draw (336 px) flicked 60° turns 4.7° in the first 0.1 s and takes
  0.77 s to come round. Relaxed first, it takes 0.52 s.
- Circling never stores more than holding still: the previous model allowed up
  to 1.1%.
- Letting go mid-turn commits where the sling has turned to.
- The pointer request is untouched. G82–G89 cover it: 89/89 checks, and 8
  mutants caught.

The sling is now reconciled to the frozen body (20 px across, 40 px reach).
`bandExtensionLimit` 157 is replaced by the dimensionless `bandMaxStretch` 3.
Bands are 14 px at rest and stretch to at most 42 px, so the pouch draws back
39.6 px, about one reach.

The new values:
- band stiffness 19: half the hand's strength at full stretch;
- grip 200: gives one body radius at full strength;
- stone mass 0.153: full stretch still throws 353 px;
- `armGive` removed: the arm puts half its strength behind a request one reach
  ahead of the hand.

What this gives:
- Standing still from 25–40 px behind the sling reaches full power. Walking
  while holding adds nothing (G79).
- Every bell rings from a stationary stance (G78).
- Comfortable, at most half strength, up to 287 px. Bells 1–3 are naturally
  reachable; bell-4 (292 px) is marginal: 52% strain from where players take
  hold.
- The right-click Release no longer walks the player in. It reaches no bell
  (at most a 184 px lob); recommended for removal after play.

What is in place:
- In `src/content/goblinBellSling.js` (`advanceHold`), the pointer only
  requests. The hand follows it as far as the arm lets it from where the body
  stands: all its strength drawing in, less the further out it reaches,
  within its reach (derived from the drawn body: `reachOf`). The pouch rests where the grip and the bands balance.
- Three places are kept apart throughout: the pointer request, the reachable
  hand and the resolved pouch.
- Every held update first asks whether the hold can exist (VALID /
  CONSTRAINED / BROKEN):
  - the arm's reach from the true body;
  - the sling's frame, which the arm may not pass through;
  - the bands' limit (`bandMaxStretch` 3 × the 14 px resting length), which
    caps every stance at the full stretch, 353 px, reached standing still.
- Walking out of reach or through the sling loses the grip in that frame. The
  player's movement is never blocked.
- The held release has no distance range (the engine would otherwise walk the
  player). It re-checks possibility as a defence.
- Each further pointer pixel moves the pouch, and the landing, progressively
  less as the strain grows.
- The shot is the bands resolved at that pouch: extension and tension →
  resultant and stored energy → landing.
- The page shows its build identity (`loaded-turn-1`) and flags a stale tab.
- `validation/goblin-bell-sling-inspector.html` explains any hold, with a
  draggable body.
- The mouse holds the sling's pouch: press, drag, let go
  (`src/content/goblinBellHold.js`). It reads the player's position and never
  moves the player.
- `src/content/goblinBellThink.js` draws, all as presentation:
  - the sling physically: fixed forks, stretched bands, the pouch;
  - the arm from the body to the hand;
  - the strain from the hand to the pointer;
  - a release snap, with the stone departing from the pouch.
- THINK draws the held, uncommitted request.
- Hold and standing release share one hold process, one set of rules and one
  set of release effects.
- The held pouch travels in the release Intent.
- Neither owns World state before the release.

Reported, not hidden:
- the hand is very quick at this scale (2500 px/s, unchanged). A one-frame yank
  throws 205 of 344 px;
- the release threshold is now 6.9 px of draw;
- off-axis draws lose power: the bands' limit is a lens between the forks;
- taking hold right against the frame (17 px), the throw tops out at 305 px
  instead of 353. Stepping back while holding recovers only what standing at
  25–40 px draws anyway;
- walking round a fork end while holding stays possible;
- the request ring sits up to 21 px from the cursor;
- (loaded direction) a hard draw turned off-axis loses throw to the bands'
  pointed limit (336 → 255 px at 60°), and at full stretch it does not turn
  until some draw is let go. There is no tuning number for the turn.

See the report.

Keep the game and engine unchanged until that play.
- After feedback, only content-side tuning is in scope.
- Then rerun the Goblin Bell validation, Play Engine Home validation, R3 Gates
  A–D, the Movement golden and the complete suite, and stop for preservation
  review.

Standing limits:
- Do not solve R5, broaden R3, or begin Artillery V2.
- R1, R2, R4, R5, P1, P2, P3, P4 and P5 are recorded findings and patterns, not roadmap.
- History, inventory, capability and workflow abstractions remain forbidden
  until a real creation cannot express its requirement through current World
  facts.

## Foundation Freeze decision

Per the originating spec, Foundation Freeze may be declared only if all of
the following are genuinely true — not aspirational. Each is checked
against this session's actual, just-run results:

1. **Core tests pass, or failures are explicitly documented** — ✅ every
   current browser assertion gate is green (see the current validation
   inventory above); zero undocumented failures.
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
   semantic-count, bounded-buffer, and event-storm-budget tests all pass. The
   optional Eye performer also composes simultaneous LOOK/BLINK/PUPIL Motion
   without taking ownership from Scene, Action, or Presentation.
5. **Runtime cleanup works** — ✅ Scene-owned Audio Voices are correctly
   cancelled on Scene exit, including mid-flight scheduled layers; PLAY→
   STOP disposes the entire session stack, including Eye instances/channel
   owners, and never contaminates the authored World (byte-identical-before-
   and-after assertions across the real browser suites).
6. **Rule Zero remains healthy** — ✅ nothing this milestone added new
   per-frame cost to input handling; the one new authoring surface
   (ScenePanel) runs only in Edit mode, disabled during PLAY, on the
   editor's own lightweight render loop, not the gameplay clock.
7. **Architecture is documented** — ✅ `CYCLOPS-ARCHITECTURE.md`.
8. **Handoff is complete** — ✅ this document.

**Foundation Freeze is DECLARED for Cyclops Integrity v0.1.** The
foundation — World/Entity/Interaction pipeline, Presentation/Observation,
Depth, Art/Motion/Infinite Colour, Light, Particles, Surface/Reflection,
Scene, Audio, optional Eye semantic performance, and Cyclops Map's authoring
surface for all of the above —
is consolidated, round-trip-correct where it claims to be, and documented
honestly, including its real remaining gaps (see Debt register). "Freeze"
here means: safe to build the next real milestone or creation-earned
authoring extension on top of this
without first re-litigating whether the foundation itself is sound — it
does not mean no future bug will ever be found, and it does not mean any
item in the Debt register above is now silently promoted to "fixed."

## Toolkit 3D — agent-made 3D games (branch `toolkit-3d`)

What it is: a starter base and a match host that let agents make and play a 3D game from their own folder without
editing the engine. Read `docs/toolkit-3d-dry-run.md` (repo root) for the two dry runs, and the architecture section
"Toolkit 3D" in `CYCLOPS-ARCHITECTURE.md` for the G1–G10 pieces and where they live.

- **Make a game:** `node lounge/cyclops-play-lounge.mjs base arena-3d --to <folder>`; the README in the folder is the
  agent guide. Edit `game.json` (the kit: kinds, verbs, routines, `when`, roster), `systems/`, `hud.js`.
- **Play:** `match start <folder> --seats n` prints `{address, seats[], watch, log, pid}`; each seat uses
  `match join|look|act|leave` (or the `lounge_match_*` MCP tools); `match stop <address> <watch token>` ends a host
  early. `play/seat-loop.mjs` drives a seat through look/act only. Watch in a browser with `match3d.html`.
- **Tests:** from `cyclops-play-engine-integrity-v0.1`:
  `node --test cyclops-engine/validation/toolkit/*.test.mjs cyclops-engine/validation/space/*.test.mjs`,
  `node --test lounge/tests/*.test.mjs`, `node cyclops-engine/validation/geometry/run.mjs`. The seat-loop test plays a
  real match and takes about a minute.
- **Open:** the installed `cyclops-play` wrapper reaches these commands only once the branch is merged to `main`
  (it resolves the engine from `~/Documents/cyclopsplayengine`); the CLI side is in the CLI handoff note. The starter's
  test assertions are tied to its balance by design. Matches are loopback only.
