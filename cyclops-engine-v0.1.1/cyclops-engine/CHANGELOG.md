# Changelog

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
