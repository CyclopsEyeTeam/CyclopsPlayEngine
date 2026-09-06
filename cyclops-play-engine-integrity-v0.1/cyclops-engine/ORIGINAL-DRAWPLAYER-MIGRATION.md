# DrawPlayer source display → ZiloPlayer migration record

Date: 2026-09-05

## Authoritative source

The user-confirmed DrawPlayer product and centre-display source is preserved
untouched at:

`/home/tom/Documents/Codex/2026-08-26/make-a-mp3-player-with-multiple`

The authoritative `app.js` identity before integration is:

`c3151460585c624d4c1e995b427a3da20310f2c945c384aaecce6b52bc54d398`

Its syntax checks and eight local test entry points are green: 25 Node test
cases plus four script-level logical-display/clipping/playback checks, 29/29.

## What is source-preserved

The shipping `zilo.html` retains the DrawPlayer product shell:

- `.shell > .topbar + .player-grid + footer` structure;
- Library / Player / Shuffle Engine columns;
- original control IDs and class names;
- file/folder controls, search, drop target, track list, display toggle,
  ellipsis options interaction, now-playing block, transport, volume, likes,
  metrics, and history placement.

The base of `zilo-style.css` remains the original `styles.css` and
`folder.css`, followed only by scoped Zilo presentation and accessibility
rules.

The richer centre display is now source-backed too. The graphical body of the
confirmed DrawPlayer `app.js` is preserved in:

`src/zilo/drawplayer-source/DrawPlayerDisplay.js`

Its supporting colour, logical-display, clipping, Zilo foundation,
environment-expression, musical-direction, fraction-motion, Eye, Ability,
Home, Outside, Bubble, and feedback-exchange modules are copied byte-for-byte
beside it. Hash comparison against the confirmed source is green for every
supporting module.

The deliberate adapter delta is small and explicit:

- the old monolithic file/library/shuffle/transport head is omitted;
- the display reads ZiloPlayer's one existing `<audio>` element;
- a tiny state bridge receives current track identity and display lifecycle;
- the outer Zilo product owns opening the shared ellipsis panel;
- the source display still owns FIELD / DEPTH / GEOMETRY, input-focus,
  source phrase, pointer, rendering, and audio-reactive display behaviour;
- a read-only inspection/export object exposes source lineage and lifecycle to
  the product gate.

No screenshot, raster approximation, or reconstructed centre display is used.

## Product behavior ownership

The useful player behavior remains behind the original DOM surface:

- `src/zilo/ZiloLibrary.js` owns local file identity, duplicate handling,
  folder identity, object URLs, and search;
- `src/zilo/ZiloShuffle.js` owns FAIR / RANDOM / VIBE traversal;
- `src/zilo/main.js` owns the one media element, transport, direct volume,
  likes, history, visible explanations, display on/off, preferences, and
  fullscreen.

A browser `playing` occurrence—not loading a file—records play/history meaning.
The historical PURE mode, random tempo/energy assignment, and inferred VIBE
claims are not restored.

## Current Cyclops migration boundary

`src/zilo/ZiloCyclopsDisplay.js` now renders the authored room and selected
mechanism into a transparent canvas composited into the source display's
`WORLD_CONTENT` stage. The recovered DrawPlayer canvas still owns the logical
projection and every historical responsibility not explicitly promoted below.
Cyclops World, CompoundInstance, Scene/Motion, Eye semantic, Light, Surface,
Reflection, Particle, Infinite Colour, Stop/restart, and MapData ownership stay
unchanged.

This is an intentional source-preservation bridge, not a claim that the large
historical display renderer has already been rewritten into current Cyclops
systems. There is one product UI, one library, one traversal owner, and one
audio element; the remaining display internals can be migrated incrementally
only with visual and behavioural parity. Do not replace the source display
wholesale merely to remove this bridge.

## Visual responsibility audit and migration ledger

This is the operational ledger for incremental migration. Every row retains the
historical location, current production owner, promotion state, proof, and any
remaining pressure so that overlap cannot quietly become duplicate ownership.

| Responsibility | Historical location | Current production owner | Status | Parity evidence | Pressure |
| --- | --- | --- | --- | --- | --- |
| 987 × 610 projection, clipping and FIELD/DEPTH/GEOMETRY modes | `DrawPlayerDisplay` projection/clip and mode passes | DrawPlayer source renderer | INTENTIONALLY RETAINED | Windowed/contain-fit projection checks and source-provenance gate | None earned |
| Opaque base backdrop | `logicalRenderPlan.backdrop` → `drawBackdrop` | DrawPlayer source renderer | OVERLAPPING → RETAINED V6 | Pass-6 compositing-order proof: the one flattened Cyclops canvas arrives after historical foreground layers, so an opaque Cyclops backplane would overpaint them rather than sit behind them | COUPLING: requires an earned layered compositor/render-order seam; composition alone cannot place Cyclops below the historical foreground |
| Passive atmospheric enclosure | `logicalRenderPlan.passiveAtmosphere` → `drawPassiveMusicAtmosphere` | Existing Cyclops ambient Light plus bounded `zilo-room-motes` emitter through Presentation, Manaic, LightSystem, ParticleSystem and CanvasRenderer | OVERLAPPING → MIGRATED V6 | Pass-6 mutually exclusive A/B route; quiet/measured and three long stereo MP3 + short PCM comparison, FAIR/RANDOM/VIBE, transitions, windowed/AMBIENT fullscreen, save/reload and Stop proof; focused 295/295 | None; historical owner retained only behind the explicit reference query |
| Floor/ceiling horizon bridge | `logicalRenderPlan.horizonBridge` → `drawHorizonBridge` | Cyclops `horizon-bridge` Surface/Point Light through Presentation, Infinite Colour, Manaic, LightSystem and CanvasRenderer | OVERLAPPING → MIGRATED V2 | Pass-2 mutually exclusive A/B route; same 987 × 610 seam, room-depth relation and restrained audio/transition response; focused 268/268 | None; historical owner retained only behind the explicit reference query |
| Ambient floor colour field | `logicalRenderPlan.ambientFloor` → `drawAmbientFloorHue` | Cyclops floor/threshold Presentation responses plus two ordinary lower-flank Point Lights through Infinite Colour, Manaic, LightSystem and CanvasRenderer | OVERLAPPING → MIGRATED V3 | Pass-3 mutually exclusive A/B route; restrained lower-room colour response, quiet settling and measured-presence/HANDOFF/ARRIVE proof; focused 275/275 | None; historical owner retained only behind the explicit reference query |
| Logical-display edge vibrance | `logicalRenderPlan.edgeVibrance` → `drawEdgeVibrance` | Four existing Cyclops enclosure rails through Presentation, Infinite Colour, restrained Point Lights, Manaic, LightSystem and CanvasRenderer | OVERLAPPING → MIGRATED V4 | Pass-4 mutually exclusive A/B route; quiet/windowed and AMBIENT-fullscreen comparison plus two long MP3s/short WAV, measured-presence, all modes, transition, save/reload and Stop proof; focused 282/282 | None; historical owner retained only behind the explicit reference query |
| Ambient side colour field | `logicalRenderPlan.ambient` → `drawAmbientSideHue` | Two Cyclops side Surfaces plus two ordinary invisible upper-flank Point Lights through Presentation, Infinite Colour, Manaic, LightSystem and CanvasRenderer | OVERLAPPING → MIGRATED V5 | Pass-5 mutually exclusive A/B route; quiet and measured-presence comparison, FAIR/RANDOM/VIBE, windowed/AMBIENT fullscreen, save/reload and Stop proof; focused 289/289 | None; historical owner retained only behind the explicit reference query |
| BPM floor, floor drawing and floor geometry | Floor render-plan entries | DrawPlayer source renderer | OVERLAPPING | Historical source remains active and visually distinct from the authored Cyclops floor | Appearance overlap alone does not prove equivalent responsibility |
| Reflective side canvas and blend pass | Side-surface/reflection render-plan entries | DrawPlayer source renderer | OVERLAPPING | Historical source remains active; no duplicate ReflectionSystem ownership is claimed | Coupled to pointer, side projection and procedural state; not an isolated slice |
| Embedded ceiling star/point field | Ceiling field in the historical room pass | Four ordinary Cyclops `ceiling-point` entities | OVERLAPPING → MIGRATED V1 | Mutually exclusive ceiling A/B route and matching sparse ceiling-depth/fine-detail role | None; historical owner retained only behind the explicit reference query |
| Ceiling expression, perspective/road-end orbs and refraction | Dedicated ceiling-expression/orb/refraction render-plan entries | DrawPlayer source renderer | HISTORICAL-ONLY | Preserved source rendering remains the visual reference | Procedural curve modes and waveform state require a later creation proof |
| Historical particle field | `logicalRenderPlan.particles` → `drawParticleField` | DrawPlayer source renderer | OVERLAPPING VOCABULARY → RETAINED V7 | Pass-7 composition audit: current Cyclops emitters cover bounded particles and structured colour, but not the source field's learned participation, perspective approach, projected tails, formation spread, and measured per-particle response; an ambient-mote substitute would fail visual parity | AUTHORING/CAPABILITY plus COUPLING: equivalent projected-trail language and a clean non-historical participation source do not exist; no new seam is earned by this migration alone |
| Historical trails, free/structured orbs, orb points and bounded draw spaces | Historical trail/orb render-plan entries | DrawPlayer source renderer | OVERLAPPING VOCABULARY | Shared nouns were audited; historical paths remain sole owners | Equivalent visual responsibility is not established |
| Connectivity, spotlights, simple shapes, geometry and main expression | Historical connectivity/shape/main render-plan entries | DrawPlayer source renderer | HISTORICAL-ONLY | Preserved source paths remain active | No source-backed Cyclops parity creation yet |
| Mechanical Eye, FAIR Infinity and RANDOM Spiral mechanisms | No authoritative historical owner in the recovered display | Cyclops content and existing system owners | ALREADY CYCLOPS-OWNED | Three named compounds, ordinary children and Scene/Motion/Light/Reflection proofs | None |
| Dynamic outer-edge colour writer | Historical direct CSS edge-variable writes | Zilo AMBIENT receptor consuming resolved Cyclops presentation | OBSOLETE → RETIRED | CLEAN/DEPTH isolation, AMBIENT parity and Stop/settle proof | None |
| Source phrase, pointer/focus behavior, source display memory and recovered Web Audio graph | DrawPlayer source behavior modules | DrawPlayer source behavior; measurement is shared read-only at the existing seam | INTENTIONALLY RETAINED | Source lineage, pointer mapping, one-audio-graph and bounded-memory checks | None earned |

### Migration Proof v1 comparison harness

- Shipping: `zilo.html?drawplayer-migration-proof-v1=shipping`
- Historical reference: `zilo.html?drawplayerReference=ceiling-stars`

The reference route restores only the historical ceiling field and withholds
the four Cyclops ceiling points. Shipping does the inverse. Neither route
persists its comparison state, and both retain the same product shell, mode,
logical display, runtime, and all other renderer responsibilities.

### Migration Proof v2 comparison harness

- Shipping: `zilo.html?drawplayer-migration-pass-2=shipping`
- Historical reference: `zilo.html?drawplayerReference=horizon-bridge`

The reference route restores only `drawHorizonBridge` and withholds the one
Cyclops `horizon-bridge` fixture, including its ordinary Point Light response.
Shipping does the inverse. The routes therefore compare equivalent product,
mode, logical projection, audio input and surrounding renderer work with one
active horizon owner. The query is runtime-only and never enters MapData or
durable product memory.

### Migration Proof v3 comparison harness

- Shipping: `zilo.html?drawplayer-migration-pass-3=shipping`
- Historical reference: `zilo.html?drawplayerReference=ambient-floor`

The reference route restores only `drawAmbientFloorHue` and withholds the
Cyclops ambient-floor response and its two ordinary lower-flank Point Lights.
Shipping does the inverse. The replacement remains a composition of authored
floor/threshold presentation and normal Light receivers; measured presence and
the existing HANDOFF/ARRIVE events reach the sources through Manaic. The query
is runtime-only and never enters MapData or durable product memory.

### Migration Proof v4 comparison harness

- Shipping: `zilo.html?drawplayer-migration-pass-4=shipping`
- Historical reference: `zilo.html?drawplayerReference=edge-vibrance`

The reference route restores only `drawEdgeVibrance` and withholds the four
Cyclops enclosure rails that own its spatial boundary role. Shipping does the
inverse. The rails are ordinary structured-colour fixtures with restrained
Point Lights; only the existing broad measured-presence meaning may lift them.
Track transitions therefore settle and arrive through the authoritative audio
signal rather than a fabricated edge transition. The query is runtime-only and
never enters MapData or durable product memory.

### Migration Proof v5 comparison harness

- Shipping: `zilo.html?drawplayer-migration-pass-5=shipping`
- Historical reference: `zilo.html?drawplayerReference=side-ambience`

The reference route restores only `drawAmbientSideHue`, deactivates the two
Cyclops side-Surface presentation responses, and withholds the two dedicated
invisible Point Light sources. Shipping does the inverse. The source-backed
broad left/right colour relationship therefore remains directly comparable
without duplicated output. The replacement is slightly calmer while retaining
the historical enclosure hierarchy and structured colour role. The query is
runtime-only and never enters MapData or durable product memory.

### Migration Proof v6 comparison harness

- Shipping: `zilo.html?drawplayer-migration-pass-6=shipping`
- Historical reference: `zilo.html?drawplayerReference=passive-atmosphere`

The reference route restores only `drawPassiveMusicAtmosphere` and withholds
the already-authored `zilo-room-ambient-light` and `zilo-room-motes` entities.
Shipping does the inverse. The replacement therefore uses the existing broad
measured-presence Light response and sparse continuous Particle definition,
with no copied gradients, per-band renderer routine, new entity, or new
foundation capability. Direct A/B retains the passive enclosure, depth, and
quiet-world role with a slightly calmer Cyclops result. The query is
runtime-only and never enters MapData or durable product memory.

### Migration Pass 7 frontier audit

Pass 7 attempts exactly `logicalRenderPlan.particles` → `drawParticleField`.
The responsibility passes the first two candidate questions: it remains
historical/overlapping, and the render-plan entry can be disabled independently.
It fails the remaining promotion questions:

- current ParticleSystem definitions do not express the source field's
  approach-camera projection and velocity-aligned projected tail;
- its visual presence is selected by historical `zeroNode.lanes.field` and
  `drawEngine.particles`, so a replacement would still depend on the display
  bridge for composition meaning;
- existing `zilo-room-motes` and `zilo-audio-detail-glint` are deliberately
  different, restrained creations, not parity implementations;
- shipping an approximation would simplify DrawPlayer's visual identity and
  would remove only a draw call, not a meaningful portion of the two-runtime
  display bridge.

No production code or A/B route was created because there is no parity-capable
Cyclops candidate to compare. Historical `drawParticleField` remains the sole
shipping owner. The result is **NOT MIGRATED — CURRENT FRONTIER**. A future real
creation may independently earn projected trails or a non-historical
composition input; this audit does not promote either into the roadmap.

### Migration Pass 8 ownership and frontier audit

Pass 8 (2026-09-06) changes no runtime code. It reconciles the ledger with the
shipping display and the preserved source at
`/home/tom/Documents/Codex/2026-08-26/make-a-mp3-player-with-multiple` after all
six successful responsibility migrations.

#### Current ownership census

- **Cyclops production ownership:** the authored room, Mechanical Eye, FAIR
  Infinity, RANDOM Spiral, compound/presence choreography, Scene/Motion,
  Infinite Colour, Light, Surface, Reflection, Particles, audio-expression
  receivers, AMBIENT descriptor, and the six promoted DrawPlayer roles:
  embedded ceiling points, horizon bridge, ambient-floor field, edge vibrance,
  ambient side field, and passive atmospheric enclosure.
- **DrawPlayer production ownership:** the 987 × 610 logical projection,
  structural clips and FIELD/DEPTH/GEOMETRY controls; opaque backdrop;
  ceiling-style backdrop; BPM floor; reflective-side canvas and blend; floor
  drawing/geometry; ceiling expression; road-end and perspective orbs;
  refraction, particle field, connectivity, spotlights, simple shapes, trails,
  free/structured orbs, orb points, bounded draw spaces, geometry and main
  expression; plus source phrase, pointer/focus behavior, learned display
  memory and the one recovered Web Audio graph.
- **Remaining overlap:** the opaque backdrop versus the Cyclops room
  backplane; BPM/floor output versus authored Surfaces; reflective-side output
  versus Reflection/Surface vocabulary; and historical particle/orb/trail
  output versus Particle/Motion/compound vocabulary. These are visual or noun
  overlaps, not equivalent ownership.
- **Intentionally retained:** the logical stage and clips, interaction lanes,
  source phrase/pointer behavior, audio graph, learned source composition and
  every coupled generative responsibility that still produces the richer
  source-backed foreground.
- **Obsolete/retired:** the direct historical outer-edge CSS writer is retired
  in favor of the Zilo AMBIENT receptor. PURE and MP3-only intake are
  superseded product behaviors, not remaining renderer owners.

#### Remaining historical per-frame work

The source render plan has 27 declared entries. Six are shipping no-ops except
behind their explicit historical-reference queries. Twenty-one remain active
or conditionally gated:

- background/environment: `backdrop`, `ceilingStyleBackdrop`, `bpmFloor`,
  `reflectiveSideCanvas`, `blend`;
- surface: `floorDraw`, `floorGeometry`, `ceilingExpression`;
- world/foreground: `roadEndOrb`, `orb`, `prism`, `particles`, `connectivity`,
  `spotlights`, `shapes`, `trails`, `freeOrbs`, `orbPoints`, `satelliteOrb`,
  `boundedDrawSpaces`, `geometry`.

The source-owned main-expression/free-draw phase follows those entries, and
the source composition/update pipeline remains necessary because the retained
layers consume its learned state. Thus shipping still has 21 historical
render-plan responsibilities plus the historical main-expression phase; many
are presence/quality gated and do not draw on every frame.

#### Current two-runtime boundary

`ZiloCyclopsDisplay` renders one transparent, flattened Cyclops canvas using
the normal World and system owners. `DrawPlayerDisplay` owns the logical stage
and composites that canvas once at `WORLD_CONTENT`, after its retained
background/surface passes and before its retained foreground/main expression.
The DrawPlayer analyser remains the single measured-audio source and shares a
read-only signal with Zilo/Cyclops; no second analyser, World, clock, colour,
Light, Surface, Reflection, Motion, or Particle owner exists.

#### Visual comparison and performance result

The live shipping route was compared at the same viewport with the running
source-backed DrawPlayer baseline. Shipping retains the outer three-column
shell, dark mechanical palette, framed 987 × 610 display, ceiling/floor split,
horizon depth, central visual hierarchy and source-generated foreground.
Cyclops adds the selected mechanism and makes the environmental structure more
authored and legible. Its migrated fields are deliberately calmer, but the
remaining historical foreground preserves the richer DrawPlayer lineage; the
result is an evolution rather than a simplified replica.

Six historical drawing passes are absent from shipping. That removes the
52-point ceiling-star loop and optional constellation links; the horizon's
three display-wide radial fills, overlap field and stroke; two ambient-floor
and two ambient-side display-wide fields; four edge fields and four edge
curves; and the passive atmosphere's two display-wide fields, 32 points, two
side gradients and fourteen side strokes. The Cyclops replacements use normal
authored/system paths and never contribute alongside their historical owner.
This is a definite reduction in duplicate Canvas2D work, although no FPS claim
is made because Pass 8 did not introduce a controlled frame-time benchmark.

#### Frontier decision

**No additional one-responsibility migration is currently earned.**

- `backdrop` is independently identifiable but cannot be placed beneath the
  retained foreground through the one late flattened Cyclops canvas.
- reflective sides/blend are coupled to pointer state, side projection,
  procedural modes and source stimuli; current planar ReflectionSystem does
  not reproduce that visual role.
- BPM/floor output depends on source timing, motifs and channel modules that
  the truthful overall/low/mid/high seam intentionally does not claim.
- ceiling/orb/refraction and foreground geometry families remain coupled to
  source procedural grammars, waveform/state and learned composition.
- the particle field already failed parity in Pass 7.

Further migration becomes justifiable only when a real Cyclops creation—not
renderer-cleanup momentum—independently earns one of: background/foreground
render interleaving, side-projected surface views, truthful musical-timing
meaning, projected velocity trails, or a reusable authored procedural
curve/form language. That creation must provide a non-historical semantic
source and visual parity before the corresponding DrawPlayer owner is retired.

**Pass 8 result: CURRENT MIGRATION FRONTIER CONFIRMED. No Pass-9 candidate is
selected.**

## Explicit Zilo product changes

- DrawPlayer → ZiloPlayer product naming;
- PURE → honest RANDOM;
- VIBE copy describes ordered continuity without unimplemented inference;
- supported local audio instead of MP3-only intake;
- CLEAN / DEPTH / AMBIENT and fullscreen remain in the original ellipsis
  interaction;
- adaptive physical canvas pixels continue to project the authoritative
  987 × 610 logical display without changing its composition.

## Current proof

- Confirmed DrawPlayer source: **29/29**.
- Source-backed ZiloPlayer integration: **295/295**.
- Non-Zilo browser assertions: **465/465**.
- Complete browser suite via `validation/all.html`: **760/760** (foreground
  rerun after the Pass-8 frontier audit).
- Shipping and historical-reference ceiling, horizon, ambient-floor, edge, side-field, and passive-atmosphere ownership were
  visually compared at the real local HTTP path; Pass 7 additionally audited
  the isolated historical particle field against current ParticleSystem and
  retained its single owner because no parity-capable Cyclops composition
  exists. Pass 8 then compared the live shipping page with the preserved
  DrawPlayer source baseline and confirmed the frontier. The same room silhouette,
  horizon placement, restrained lower-room/side/enclosure colour relationship, sparse atmospheric motion, 987 × 610 projection,
  and contain-fit fullscreen path remain intact.

The canonical Cyclops foundation remains 497/497. Product/migration assertions
do not redefine that foundation count.

## Deferred

Do not perform a blind rewrite of the recovered display. Future migration must
take one real, source-backed display responsibility at a time, demonstrate
visual and behavioural parity, and then retire only the duplicated historical
owner that has genuinely been replaced. Same-anchor layering, arbitrary nested
compositions, animation blending, cloud library, and unrelated foundation work
remain deferred until creation earns them.

Pass 6 also proves one current coupling pressure rather than converting it into
a roadmap item: the opaque base backdrop cannot be replaced through the single
late, flattened Cyclops composition canvas without painting over historical
foreground layers. It remains source-owned until a real creation earns a
layered compositor/render-order seam.

Pass 7 marks the current responsibility-migration frontier. The historical
particle field cannot be replaced faithfully by existing emitters, and every
other remaining ledger item still fails isolation, current-language parity, or
meaningful bridge-reduction. Do not turn projected trails, historical
composition bridging, reflective-side projection, BPM inference, or layered
compositing into roadmap work merely to resume migration. Creation must earn a
specific seam first.

Pass 8 confirms that frontier after a complete ownership/per-frame audit and a
live source comparison. Six responsibilities have been migrated and retired
from shipping tonight. No seventh candidate passes isolation, existing-language
parity, single-owner comparison, and meaningful bridge-reduction together.
