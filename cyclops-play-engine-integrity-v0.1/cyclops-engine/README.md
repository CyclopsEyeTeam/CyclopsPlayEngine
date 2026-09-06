# Cyclops Play Engine

*(known as Cyclops Engine through the Infinite Colour/Light milestones — see CHANGELOG.md)*

**v0.1 — Foundation, Reactive Presentation, Cyclops Map, Cyclops Depth,
Cyclops Art, Cyclops Motion, Cyclops Infinite Colour, Cyclops Light,
Cyclops Particles, Cyclops Surface/Reflection, Cyclops Scene, Cyclops
Audio, Cyclops Integrity & Eye Semantic Performance V0**
(see CHANGELOG.md for the full milestone-by-milestone history)

**Quick start:** `python3 -m http.server 8000` from the project root, then
open `map.html` to author content (including Scene bindings, in the new
Scene panel), `index.html` to play, or `zilo.html` for the final evolving
ZiloPlayer. See "Running it" just below for the
other tools, and `CYCLOPS-ARCHITECTURE.md` / `CYCLOPS-HANDOFF.md` for the
as-built architecture and a from-scratch handoff (repo structure, current
browser validation inventory, debt register, Foundation Freeze status) — start
there if you're picking this project up cold.

Cyclops Play Engine is the beginning of a lightweight game engine and creation
ecosystem for highly responsive interactive games. Its first major future
game is *Etheral*, a persistent online RPG — but this milestone is not
that game. v0.1.0 set out to prove two things:

1. **Interaction-first world design** — the engine discovers what an actor
   can do to a thing from generic data (capabilities, tags, requirements),
   rather than having gameplay systems hard-coded per content type.
2. **Extreme responsiveness** — input becomes intent immediately, intent
   is visually acknowledged immediately, and slower gameplay resolution
   never blocks that acknowledgement.

v0.1.1 keeps both of those completely intact and adds a third:

3. **Every visible property is live and reactive, and machine-observable
   too.** Presentation (what things look like right now) is generalized
   from a handful of hardcoded pulses into content-driven, data-described
   responses — and every meaningful visual response also emits a compact,
   structured "semantic twin" event, so a future non-human observer could
   in principle understand what just happened without parsing pixels.
   See "Reactive presentation & observation" below.

v0.1 (this package) adds a fourth milestone on top of both:

4. **The world Cyclops Map edits is the world Cyclops Play Engine runs.**
   Cyclops Map is the engine's first visual creation tool — a small,
   real level editor for the same World/Entity/Camera/Renderer/
   Presentation architecture described above, with no separate
   editor-only format and no export/convert step between editing and
   playing. See "Cyclops Map" below.
5. **A 2D world can look spatially deep without becoming a 3D one.**
   Cyclops Depth adds a small, real first slice of presentation-only
   depth — apparent height, grounded shadows, correct front/behind
   drawing, and a reactive fade that keeps an obscured actor readable —
   entirely in the presentation layer. Authoritative gameplay never
   gains a Z coordinate. See "Cyclops Depth" below.

v0.1 (this package) adds a sixth milestone: content can now be **drawn**
and **animated**, not just shaped and coloured with a flat hex string —
without touching a single line of authoritative gameplay logic.

6. **Art, Motion, and colour are all real, working creative tools now —
   not design documents.** **Cyclops Art** is a pixel-art editor that
   authors the engine's shared visual asset format (layers, an Infinite
   Colour palette, an anchor, optional Depth metadata). **Cyclops
   Motion** is a keyframe animator over that same generic Presentation
   property vocabulary (`rotation`, `scale`, `offsetX`/`offsetY`,
   `colorInfluence.*`, ...) — never gameplay timing, never skeletal
   rigging. **Cyclops Infinite Colour** is a generative BASE → INFLUENCE
   → EXPRESSION colour model (built on OKLCH) that composes a temporary
   visual influence (mood, lighting, a status effect) on top of an
   entity's authored colour identity every frame, without ever mutating
   that authored identity. See "Cyclops Art", "Cyclops Motion", and
   "Cyclops Infinite Colour" below — and the checked-in "willow" seed
   content (`src/content/seed/`), genuinely authored through both tools
   by scripted, real UI interaction, not hand-typed JSON.

v0.1 (this package) adds a seventh milestone on top of all of the above:
existing systems can now be **composed** into one living, playable
Scene, without becoming a new renderer, a new gameplay language, or a
replacement for anything that already works.

7. **Cyclops Scene conducts. The systems still perform.** Cyclops Scene
   is a thin, data-driven orchestration layer: a small authored
   `SceneDefinition` names an "environment" (which already-placed Light/
   Emitter entities switch on at ENTER) and a handful of event bindings
   (one semantic cause, such as `environment.lightning`, driving one or
   more existing-system responses — Light, Particles, Motion, Surface).
   Scene never renders, simulates, animates, calculates light/depth/
   reflection, or recolours anything itself — every one of those stays
   exactly where it already lived. See "Cyclops Scene" below, and the
   checked-in "Living Scene 01" content (`src/content/sceneSeed.js`,
   playable via `scene.html`) for the worked example.

There is no multiplayer, no skills, no crafting, no economy, no
terrain sculpting, and no procedural generation. There's one small
test world, six interactions, a small first map editor, a first slice
of presentation-only depth, a first pixel-art/animation/colour authoring
pipeline, one small living, composable Scene, and the generic machinery
that makes them work without a single `if (entity.type === 'tree')` (or
`'willow'`) anywhere in engine code.

## Running it

No build step, no npm install. From the project root:

```
python3 -m http.server 8000
```

Then open `http://localhost:8000/` in a browser to play,
`http://localhost:8000/map.html` to open **Cyclops Map** and edit the
same world, `http://localhost:8000/art.html` to open **Cyclops Art** and
draw a pixel-art asset, `http://localhost:8000/motion.html` to open
**Cyclops Motion** and keyframe-animate one, or
`http://localhost:8000/scene.html` to inspect/trigger a **Cyclops Scene**
definition directly, or `http://localhost:8000/zilo.html` to run the one
evolving **ZiloPlayer**. All are plain ES modules loaded directly — no
bundler, no build. (There's also `validation/willow-integration.html` —
not a sixth tool, a minimal harness this project's own integration test
drives; see "Seed content: the willow" below.)

**Controls**

- **WASD / Arrow keys** — move directly, immediately
- **Left click** — move to a point, or perform the default interaction on
  whatever's under the cursor (walking into range first if needed)
- **Right click** — open a context menu of currently discovered
  interactions for whatever's under the cursor
- **F3** — toggle the debug overlay
- **Space** — a presentation-only visual jump (Cyclops Depth) — proves
  the elevation mechanism; it never touches gameplay, position, or
  Intent, so it can't interrupt anything
- **L** — a lightning/flash event (Cyclops Light) — one trigger, a
  layered screen + world colour pulse, one semantic event; see "Cyclops
  Light" below

## The experience this milestone proves

Run it and you can: move around; see immediate hover feedback and an even
more immediate press reaction the instant you click something (before the
game has even decided whether that click means anything); left-click a
Tree and watch the player walk to it and start chopping automatically;
watch the action's progress and a distinct "impact" reaction (shake +
tint) fire exactly once when a hit lands; receive a Log when it
completes; see the Tree deplete and later respawn; mine a Rock the same
way and notice its reaction looks and is *labeled* differently even
though it's triggered by the exact same engine event; pick up a dropped
Log; open a Door and watch it swing (a rotation, not a color flash) while
physically walking through it; open a Chest and watch its lid "pop"
(a scale bounce — a third distinct property, same trigger again); right-
click anything to see a menu built entirely from interaction discovery;
start one action and interrupt it with a new intent, watching its
presentation responses clear immediately, not linger; walk behind a Tree
and watch it fade just enough to stay visible through it, then walk back
in front and watch yourself draw over it again; press **Space** to see
yourself visually hop — the moment its shadow separates from your own
body is the whole trick; and inspect all of this live via the F3
overlay, including a rolling list of the structured events the
presentation layer is emitting as you play, and (new in this milestone)
your own `visualElevation`/`visualDepth` shown separately from your
completely unchanged `x`/`y`.

## Architecture at a glance

```
INPUT  →  INTENT  →  ACTION SYSTEM  →  EFFECTS  →  WORLD STATE  →  RENDERER
 (mouse/kb)  (what the       (interprets intent using      (apply       (authoritative)   (Canvas 2D,
             actor wants)     InteractionSystem +           changes)                       reads World)
                              MovementSystem)
```

Every arrow above is a real module boundary, not a comment. Concretely:

| Layer | Files | Job |
|---|---|---|
| World | `src/world/` | Authoritative state: tiles, entities, collision, timers. Has no idea Canvas exists. |
| Input | `src/input/InputSystem.js` | Samples mouse/keyboard, produces Intent. Never touches gameplay directly. |
| Intent | `src/intent/IntentSystem.js` | Remembers the newest thing each actor wants. Doesn't interpret it. |
| Interaction | `src/interaction/` | Answers "what can Actor do to Target right now?" from data, not type checks. |
| Action | `src/action/` | Turns Intent into movement and/or a running ActionInstance; owns progress/interruption. |
| Movement | `src/movement/MovementSystem.js` | Simple direct-line-with-sliding movement toward a point. Not pathfinding. |
| Effects | `src/effects/EffectSystem.js` | The only place that actually mutates inventory/entity state, from declarative Effect data. |
| Events | `src/events/EventBus.js` | Lightweight pub/sub for meaningful, decoupled observations. |
| Presentation | `src/presentation/` | `PresentationSystem` + `PresentationState` — the full reactive presentation layer (rings, flashes, shakes, tints, ripples), as its own state, separate from World — see below. |
| Observation | `src/observation/ObservationSystem.js` | A lightweight, category-based bus for structured "what just meaningfully happened" events — the machine-readable twin of presentation. See below. |
| Rendering | `src/rendering/` | Renderer is an abstract contract; CanvasRenderer is the only file touching a 2D context, and only ever asks presentation "how should this look," never "what does this mean." `AssetRenderer.js` draws a Cyclops Art asset, shared with Cyclops Motion's preview. |
| Colour | `src/color/InfiniteColor.js` | Cyclops Infinite Colour — a generative BASE/INFLUENCE/EXPRESSION colour model over OKLCH. Pure functions; no DOM, no rendering. See below. |
| Art | `src/art/` | Cyclops Art — the shared visual asset data model (`AssetModel.js`) plus the pixel-art editor tool that authors it (`art.html`). See below. |
| Motion | `src/motion/` | Cyclops Motion — the MotionClip format (`MotionClip.js`) plus the keyframe animation tool that authors it (`motion.html`). See below. |
| Eye performance | `src/eye/` | Optional authored meaning→performance binding and bounded LOOK/BLINK/PUPIL conflict resolution; animation remains ordinary Motion/Presentation. |
| UI | `src/ui/` | DOM-based context menu, debug overlay, inventory readout, toast. |
| Content | `src/content/` | Everything that gives Tree/Rock/Door/Chest/Log meaning: entity factories, interaction definitions, the one test world. |

Engine code (everything outside `src/content/`) never imports from
`src/content/`, and never branches on `entity.type`. Content code is the
only place that knows what a Tree is.

## The input → intent pipeline

`InputSystem` never calls gameplay methods. A mouse click becomes:

```js
intentSystem.setIntent(player.id, { type: 'interact', targetId, interactionId });
```

or, for empty ground:

```js
intentSystem.setIntent(player.id, { type: 'move', position });
```

`IntentSystem` just remembers the newest intent per actor, stamped with a
timestamp. `ActionSystem` is what actually interprets it, every
simulation tick. Because "produce intent" and "interpret intent" are
different modules, the exact same `setIntent()` call could later come
from a gamepad, a touchscreen, or a scripted NPC — nothing about
`ActionSystem` assumes the human player is the source (see invariant #9
in the design brief this project was built from).

The newest intent always wins. There's no separate "cancel" code path
that has to be kept in sync with normal execution — cancellation and
interruption are just what happens when `ActionSystem` sees a new intent
and cancels whatever it was doing before acting on it.

## Interaction discovery (the most important system here)

`InteractionSystem` holds a registry of **InteractionDefinitions** —
plain data, authored in `src/content/interactions.js`:

```js
interactionSystem.register({
    id: 'chop',
    label: 'Chop',
    targetTags: ['choppable'],
    requirements: [
        { type: 'actorHasCapability', capability: 'chop' },
        { type: 'targetStateIn', states: ['AVAILABLE'] },
        { type: 'inRange' },
    ],
    range: 42,
    duration: 2.0,
    getEffects: (ctx) => [ /* ... */ ],
});
```

`interactionSystem.discover(actor, target, world)` matches the target's
tags against every registered definition and evaluates each one's
requirements (see `RequirementEvaluator.js`), returning which
interactions currently apply and whether each is presently available.
This is exactly what powers the right-click context menu — the menu has
no per-entity-type template; it just renders whatever `discover()`
returns. The left-click default action is simply the first available
result, in registration order.

### Capabilities

An actor's `capabilities` component is a `Set` of strings like `'chop'`
or `'open'` — "this actor is capable of attempting this type of
interaction." They are **not** RPG skill levels; nothing here checks a
number against a threshold. Where a capability comes from is
deliberately unspecified — v0.1 just puts a fixed set on the Player, but
the requirement check doesn't care whether a capability was granted by
default, an item, a buff, or the environment.

### Requirements

Requirements are small, typed, and pluggable
(`src/interaction/RequirementEvaluator.js`). v0.1 ships four:
`actorHasCapability`, `targetHasTag`, `targetStateIn`, and `inRange`.
Adding a fifth (has item, skill threshold, world state, nearby entity,
time of day...) means registering one more handler function — nothing
about `InteractionSystem`, `ActionSystem`, or the content format has to
change to support it.

## Actions and move-to-interact

An **InteractionDefinition** describes a possibility. An
**ActionInstance** (`src/action/ActionInstance.js`) describes current
execution: which actor, which target, which interaction, how far along
it is, and its state (`PENDING → MOVING → ACTIVE → COMPLETED`, or
`CANCELLED`/`FAILED` at any point before completion).

When intent selects an interaction the actor is out of range for,
`ActionSystem` doesn't special-case this — it asks `MovementSystem` to
walk the actor to within the interaction's `range`, and re-checks once
arrived. This is the same generic path for every interaction; nothing
about it mentions Tree or Chop. `MovementSystem` uses simple
direct-line movement with a little axis-sliding, not real pathfinding
(see **Known simplifications** below).

Progress is advanced by `ActionSystem.update(dt)`, called from the fixed
simulation step — not by `setTimeout`. That's what makes interruption
trivial and correct: a new intent arriving mid-action just means the next
`update()` cancels the old `ActionInstance` and starts interpreting the
new intent, with nothing left dangling in a timer callback.

## Effects

Completing an interaction produces a list of declarative **Effects**
(`giveItem`, `removeItem`, `changeEntityState`, `changeCollision`,
`spawnEntity`, `removeEntity`, `scheduleAfter`, `emitEvent`), applied by
`EffectSystem`. Content never reaches into an actor's inventory directly
— it returns effects, and `EffectSystem` is the one place that actually
mutates state and emits the corresponding event. A Tree respawning after
being chopped is just `scheduleAfter(6, [changeEntityState(AVAILABLE)])`
— owned by the world's own timer list, not a disconnected `setTimeout`.

## Events

`EventBus` is deliberately narrow: it's for meaningful, decoupled
observations (`action:completed`, `entity:stateChanged`,
`inventory:changed`, `interaction:inspected`, ...), not a general message
bus for routine per-tick work. The inventory panel and the "Inspect"
toast both work by listening for events rather than being polled or
wired directly into `ActionSystem` — a future skill-progression or quest
system could listen to `action:completed` the same way, without Chop
ever needing to know they exist.

## Reactive presentation & observation (v0.1.1)

Simulation state (`World`/`Entity`) is not the same thing as presentation
state, and Cyclops keeps them as two genuinely separate structures rather
than letting the renderer infer feedback from World on the fly. v0.1.0
proved this with a small, mostly-hardcoded `FeedbackSystem`. v0.1.1
generalizes that into the full **Reactive Presentation Foundation**:
every visible property of every entity is now data — computed fresh each
render frame from whatever's currently "active" on it — and every
meaningful response also emits a compact, structured record of what just
happened, independent of how it happened to be drawn.

### Rule Zero and Rule One

- **Rule Zero** (carried over from v0.1.0): responsiveness is a feature.
  Input becomes intent immediately; intent is acknowledged immediately;
  slower gameplay resolution never blocks that acknowledgement.
- **Rule One** (new in v0.1.1): every visible property is *live* —
  capable of reacting to what's happening, without ever contaminating
  authoritative world state. A Tree's shake, a Door's swing, a Chest's
  pop are all presentation reacting to truth, not the truth itself.

### `PresentationState` — the pure combine logic

`src/presentation/PresentationState.js` computes a single, generic,
renderer-ready state object (`scale`, `rotation`, `opacity`, `brightness`,
a shake `offsetX/offsetY`, an optional `tint`, a list of `outlines`) by
combining whatever named **responses** are currently active on an entity
(`hover`, `press`, `acknowledge`, `targeted`, `actionActive`,
`actionStarted`, `actionCompleted`/`Cancelled`/`Failed`, `stateChanged`).
Sustained responses (like `hover`) apply at full strength for as long as
they're on; transient ones (like `press`) fade out over their own
duration through a simple linear "envelope" — no animation-curve or
keyframe library, just `1 - elapsed/duration`. Multiple simultaneous
outline-producing responses (e.g. hovering something you're also
actively chopping) nest as visibly concentric rings automatically,
because each one's drawn radius is offset by its index — there's no
per-pair coordination to get wrong as more responses are added.

### `PresentationSystem` — the evolution of `FeedbackSystem`

`src/presentation/PresentationSystem.js` is what actually listens for
engine events and decides which named responses are active on which
entities. Every guarantee `FeedbackSystem` made in v0.1.0 still holds:

1. **Simulation state ≠ presentation state.** `PresentationSystem` is
   instantiated in `main.js` beside rendering and input, not inside
   `Engine`. `World` and `ActionSystem` have no idea it exists.
2. **Every useful visible property can be driven** through the same
   generic mechanism — scale, rotation, opacity, brightness, shake,
   tint, and outlines all resolve through `computeState()`, never as
   separate hardcoded cases.
3. **Immediate feedback can occur before gameplay resolution** — and
   v0.1.1 pushes this further than intent. `InputSystem` now emits an
   `input:pressed` event the instant a mousedown hits an entity, *before*
   it even decides whether that press produces an intent at all. A
   `press` response appears on whatever you clicked regardless of
   whether the interaction is valid, in range, or ever completes — this
   is checked synchronously in the automated test suite, before the
   corresponding `mouseup`.
4. **The renderer renders presentation; it does not invent feedback.**
   `CanvasRenderer` asks `presentationSystem.getState(entity, nowMs)`
   for a fully-resolved `PresentationState` and draws exactly that — it
   has no `if` statement deciding what hover or an active action should
   look like. Hover isn't special-cased in the renderer at all anymore;
   it's just another response, the same as everything else.
5. **Content definitions describe their own responses.** Where v0.1.0's
   entities carried an optional `feedback` component, v0.1.1 entities
   carry `presentation.responses`, and content can override any response
   for any entity — both its **visual** shape and its **semantic**
   meaning. `src/content/entities.js` demonstrates three genuinely
   different visible expressions of the exact same trigger name
   (`stateChanged`): Door rotates ("swing"), Chest scales ("pop"), and
   Tree/Rock both shake+tint on `actionCompleted` but with different
   color, magnitude, and duration (both self-labeled "impact"). None of
   this is decided in engine code.
6. **All of this stays lightweight and measurable.** Response lists are
   capped per entity (`MAX_TIMED_PER_KEY`) so they can never grow
   unbounded even under input spam, and the F3 overlay shows real,
   measured counts, not estimates: active response count, observations
   emitted this frame, and the same "Intent→acknowledged" milliseconds
   figure from v0.1.0.

`PresentationSystem.update(nowMs)` is called from `GameLoop`'s **render**
callback with a real `performance.now()` timestamp — the render clock,
not the fixed simulation step — exactly as `FeedbackSystem` was. That's
still what makes an acknowledgement able to appear on the very next
painted frame regardless of where the simulation's accumulator happens
to be. `update()` only prunes expired responses; it never triggers a new
one or emits an observation — those only ever happen from an event
handler, which is what keeps semantic events one-shot (see below) rather
than something that could accidentally fire every frame.

### Semantic twins and the Observation system

Every time `PresentationSystem` decides something meaningful happened —
a press, an action starting or ending, a state change — it does two
things from the exact same code path, not two independently-maintained
ones: it updates the visual response, *and* it emits one small structured
record through `src/observation/ObservationSystem.js`:

```js
{ category: 'presentation', type: 'presentation.response',
  entityId: 'tree-1', response: 'impact', cause: 'chop',
  intensity: 0.5, durationMs: 350, timestamp: 3473.9 }
```

This is the "semantic twin" of a visual response: the same event that
makes the Tree shake also says, once, in structured form, that an impact
happened to `tree-1` because of `chop`. A future non-human observer
(an AI companion, accessibility tooling, an automated test — none of
which exist yet; see "Not implemented" below) could subscribe to this
without parsing pixels or timers.

`ObservationSystem` is deliberately small: `subscribe(category, handler)`
(categories are `world`, `interaction`, `action`, `presentation`, and
`input`; `'*'` subscribes to everything), `emit(observation)`, and a
bounded 24-entry `getRecent()` ring buffer purely for the F3 overlay. It
never serializes anything to JSON or English on its own — English text
(the F3 "Recent observations" list) is derived only at display time, from
the structured record, never the other way around. With zero subscribers
it costs one array push per event; there is no per-frame cost at all,
because nothing here is ever emitted from `update()`.

### What this is *not*

This milestone builds the generic architecture a future non-human
observer could plug into — categories, structured events, a subscribe
API that's cheap when unused — but **does not implement that observer**.
There is no AI companion, no "Zilo," no networking, no accessibility
narration, and no code anywhere that branches on who or what is watching.
If you search this codebase for `zilo` you will find it only in comments
explaining why it isn't here yet.

### Camera as presentation (forward-compatible only)

`Camera.setPresentationOffset(x, y)` exists so a future screen-shake or
similar effect could nudge the camera without World ever knowing — but
nothing in v0.1.1 calls it. It's a seam, not a feature: `follow()` folds
the offset in if one's ever set, and today it's always `{0, 0}`.

## Cyclops Map (v0.1) — the first creation tool

Cyclops Map is Cyclops Play Engine's first visual editor: a small, real level
editor that opens, edits, and saves the actual world Cyclops Play Engine runs
— not a separate editor-only representation that later has to be
exported or converted. Open `map.html` instead of `index.html` to run
it (same static server, no separate build).

**Foundational principle: Cyclops Map edits the world Cyclops actually
runs.** A map you open in the editor is a real `World`, built by the
exact same code (`MapSerializer.buildWorldFromMapData`) that Play mode
and — eventually — the runtime game itself use. There is no
editor-representation → exporter → converter → runtime-representation
pipeline anywhere in this codebase.

### Layout and controls

The editor window is three columns and a header/status bar: a **World**
panel on the left (tool, ground kinds, entity palette, view toggles), the
**viewport** in the center (the actual Cyclops rendering, via the same
`Camera`/`CanvasRenderer` runtime uses), and an **Inspect** panel on the
right (the currently selected entity). The header carries Undo, Redo,
Save, Download JSON, Load JSON, and PLAY/STOP; the footer shows the
active tool, cursor world-coordinates, and entity count.

- **Left click** — acts according to the active tool: select/drag an
  entity (**Select / Move**), paint the chosen ground kind
  (**Paint Ground**), or place the chosen entity definition
  (**Place Entity**).
- **Right click** — while painting, erases (paints the default ground
  kind) instead of opening a context menu; the editor never shows the
  runtime's context menu.
- **Middle-click drag** — pans the camera.
- **Mouse wheel** — zooms in/out (0.35×–3×), keeping the point under the
  cursor fixed on screen.
- **Escape** — clears the current selection and returns to the Select
  tool.
- **Delete / Backspace** — deletes the selected entity (the Player can't
  be deleted — a map always needs exactly one spawn point).
- **F** — snaps the camera to frame the selected entity.
- **Ctrl/Cmd+Z** — undo. **Ctrl/Cmd+Shift+Z** or **Ctrl/Cmd+Y** — redo.
  The header's Undo/Redo buttons do the same thing through the same code
  path.

Panning, zooming, selection, and dragging all read/write the camera and
World directly and repaint every frame — nothing here waits on
serialization, and nothing is throttled for "editor performance."

### Editor state vs. World state

Selection, hover, the active tool, grid/snap/collision-view visibility,
and the editor's own camera position are never written into `World` or
`Entity` — they live only in `src/map/main.js` and `EditorInput.js`.
Selecting a Tree does not set `selected: true` on the Tree; it drives a
`selected` **presentation response** (see below) on an entity that is,
as far as `World` is concerned, completely unaware it's being edited.

### Grid and snapping

The **Grid** and **Snap to grid** checkboxes in the World panel toggle
independently: the grid overlay is purely visual (drawn by
`CanvasRenderer.renderGridOverlay`, reading nothing but tile size and
camera), and snapping (on by default) rounds placed/dragged positions to
the nearest tile center. Grid lines are one implementation of "where can
things go" for this v0.1 world — nothing in the editor's architecture
assumes every future Cyclops game is tile-based; `World` still stores
plain `x, y` positions throughout.

### Ground painting

The **Ground** section lists Cyclops's small tile-kind catalog (grass,
stone, water, wall — see `World.TILE_KINDS`), each swatch showing its
render color and whether it blocks movement. Left-drag paints the
selected kind across whatever tiles the cursor crosses; right-drag
erases back to the default (grass). A whole drag/erase stroke commits as
one undo step, however many tiles it touched.

### Entity palette (content-registry driven)

The **Entities** section lists whatever `ContentRegistry` currently
knows how to place — populated from `listEntityDefinitions('entity')` —
and is never hard-coded with names like Tree/Rock/Door/Chest anywhere in
`src/map/`. Content registers its own placeable definitions once, at the
bottom of `src/content/entities.js`; a future game with hundreds of
definitions requires zero changes to Cyclops Map itself, only more
`registerEntityDefinition(...)` calls in its own content files. Clicking
the world with a definition selected constructs an instance through that
definition's own `create()` — the exact same function used to build that
entity at runtime — so there is no parallel "EditorTree" class anywhere.
A placement onto a non-walkable tile is rejected (no entity is created)
and fires an `invalid` presentation response instead.

### Selection, movement, and the Inspector

Clicking an entity with the Select tool marks it editor-selected (an
outline response, not a World field) and populates the right-hand
**Inspect** panel: id, type, position (editable), state (editable, as a
free-text field — Cyclops Map doesn't know or enforce each definition's
legal state names), tags, and every component the entity carries,
rendered generically as label + a small JSON-ish preview — never a
hand-written per-type inspector. Even components the Inspector can't let
you edit (`renderable`, `collision`, `interactable`, `resource`,
`presentation`) are still *shown*, so you can see the entity's full
shape without the tool needing to understand what any of it means; that
boundary is intentionally left for a future Cyclops Entity tool.

Dragging a selected entity moves it immediately for visual feedback;
releasing the mouse snaps (if enabled) and commits exactly one
`MoveEntityCommand` — dragging is never tied to the simulation tick, and
never produces more than one undo step no matter how far or long the
drag was. Editing Position or State in the Inspector and pressing Enter
(or blurring the field) commits the same way.

### Instance vs. definition

A **definition** (`src/content/entities.js` + `ContentRegistry`) is
immutable rule data: "what is a Tree." An **instance** is one placement:
"this Tree exists at (384, 96), currently AVAILABLE." Cyclops Map only
ever edits instances — moving, deleting, or changing the state of one
placed Tree never touches the Tree definition, so every other Tree (and
every Tree placed after) is completely unaffected.

### Collision view

The **Collision** checkbox tints every tile `World` currently considers
blocked, plus entities with `collision.blocksMovement`, by calling
`CanvasRenderer.renderCollisionOverlay` — which reads `world.isWalkable`/
`getTileKind`, the exact same data `MovementSystem` already trusts at
runtime. There's no separate, editor-only collision model to keep in
sync: a closed Door shows as blocked, an opened one doesn't, because
that's what's actually true of the World the editor holds.

### Save format and versioning

Saved data is plain JSON with a `formatVersion` field (currently `1`),
tile kinds, a player spawn point, and a list of entity instances
(`definition`, `id`, `position`, `initialState`, and optional
definition-specific `params`, e.g. a Ground Item's `itemId`/`amount`):

```json
{
  "formatVersion": 1,
  "size": { "width": 16, "height": 12 },
  "tiles": [["grass", "grass", "wall"], ["...": "..."]],
  "playerSpawn": { "x": 48, "y": 48 },
  "entities": [
    { "definition": "tree", "id": "tree-1", "position": { "x": 200, "y": 96 }, "initialState": "AVAILABLE" }
  ]
}
```

Nothing runtime-only is ever saved — no active Actions, no hover or
selection state, no in-flight presentation responses, no scheduled
timers. `MapSerializer.serializeWorld`/`buildWorldFromMapData` is the
single function pair used for saving, loading, *and* building Play
mode's runtime clone, so there is exactly one way Cyclops turns map data
into a live World and one way back.

### Save / load

- **Save** writes the current map to `localStorage` (so reloading
  `map.html` picks up right where you left off, with no explicit "Load"
  step needed) and clears the dirty flag.
- **Download JSON** saves the same data as a `.json` file download, for
  a durable copy outside the browser.
- **Load JSON** reads an uploaded `.json` file back into the editor,
  replacing the current map, clearing undo/redo history, and resetting
  the editor camera.

There's no backend and no build step involved in any of this — it's the
same plain-object JSON round-tripped through `localStorage` or a
`Blob`/`FileReader` download-upload pair.

### PLAY / STOP — the defining feature

Pressing **PLAY** serializes the current authored World (the same
function Save uses), builds a brand-new, independent World/Engine/
Camera/InputSystem/PresentationSystem/ObservationSystem from that
snapshot, and starts a real `GameLoop` against it — normal Cyclops
Engine gameplay, on the same canvas, with the editor's own input and
tools detached so the two never fight over the pointer or keyboard.
There is no save-to-disk, compile, page reload, or import step: authored
data goes straight into a fresh runtime instance, which is why PLAY
feels close to instantaneous even though it's a full, real gameplay
session.

Because Play always runs against its own freshly-built World and never
touches the authored one, **STOP** requires no restoration logic at
all — it just stops the loop and discards everything Play built. If you
move a Tree in the editor, press PLAY, chop it down to DEPLETED, and
press STOP, the editor's Tree is back at AVAILABLE — not because
anything "reset" it, but because the editor's Tree was never the one
being chopped.

### Presentation and semantic observability in the editor

Hover, selection, placement, deletion, and invalid-placement feedback
all go through the exact same `PresentationSystem` public trigger API
runtime gameplay uses (`setResponseActive`, `fireResponse`,
`firePositionalResponse`) — driven by the editor's own dedicated
`PresentationSystem`/`ObservationSystem` pair (Edit mode doesn't run
gameplay simulation, so there's no gameplay `EventBus` for it to listen
to; editor actions call the trigger API directly instead). There is no
second, editor-only presentation system.

Every committed editing action also emits one structured observation
through that same `ObservationSystem` — `editor.entityPlaced`,
`editor.entityMoved`, `editor.entityDeleted`, `editor.entitySelected`,
`editor.tilePainted`, `editor.playStarted`, `editor.playStopped` — once
per finished action, never once per pointer-move frame. Dragging a Tree
across the map emits one `editor.entityMoved` observation when you
release the mouse, not hundreds while you're moving it; the same
discipline applies to paint strokes.

### Undo / redo

A small generic command-history (`src/map/CommandHistory.js` +
`commands.js`) backs Ctrl/Cmd+Z / Ctrl/Cmd+Shift+Z (or Ctrl/Cmd+Y),
supporting placing, deleting, moving an entity, painting a stroke, and
Inspector position/state edits. Every drag or paint stroke is
accumulated in memory and committed as exactly one command on release —
never a snapshot of the whole world per pointer frame — so undo reverses
one coherent action at a time.

### Dirty state

The header title reads `CYCLOPS MAP *` whenever there are unsaved
changes, and plain `CYCLOPS MAP` right after Save or Load. Play/Stop
never marks the map dirty, because Play never mutates the authored
World in the first place.

### What Cyclops Map is not (v0.1 scope)

No terrain sculpting or brushes beyond a single fixed tile-size
paint/erase, no procedural generation, no multi-map/project management
(one map is enough for v0.1, though the `localStorage` key is already
namespaced like a real `games/<game>/maps/<map>` layout would be), no
animation/art/particle/quest/NPC-AI/scripting editors, no multiplayer
editing, no 3D, and no depth/elevation painting. Cyclops Map owns *where
things are*; a future **Cyclops Entity** tool would own *what things are
and what they can do*, **Cyclops Art** *what things look like*,
**Cyclops Motion** *how things move/react over time*, and **Cyclops
World** *how larger world structures fit together* — none of these
exist yet, and Cyclops Map doesn't try to absorb their jobs. A future
**Cyclops Depth** presentation system (2D truth, dimensional visual
expression) is also not implemented; nothing here introduces a gameplay
Z axis, but map instances aren't architecturally prevented from someday
carrying presentation-only depth metadata either.

## Cyclops Depth (v0.1) — 2D truth, dimensional expression

Cyclops Play Engine is, and remains, a 2D engine. Cyclops Depth's whole job is
to make that 2D world *look* spatially deep through presentation alone —
never to turn it into a 3D one. The rule the whole feature is built
around:

> **2D TRUTH. DIMENSIONAL EXPRESSION.**

Authoritative gameplay — `entity.position`, collision, interaction
range, movement — stays exactly where it's always been, on the flat 2D
plane, completely untouched by anything described below. Cyclops Depth
lives entirely in the presentation/rendering domain, sitting beside
`PresentationSystem` the way the design calls for it:

```
AUTHORITATIVE 2D WORLD
          |
          v
     PRESENTATION
     /     |      \
Feedback  Motion  Depth
     \     |      /
          v
       RENDERER
```

(Feedback is what `PresentationSystem` already is; Motion doesn't exist
yet — see "What's not implemented" below.)

### visualElevation and visualDepth are not a gameplay Z

Cyclops Depth does **not** add a gameplay Z coordinate. Instead it adds
two purely presentational numbers, `visualElevation` (apparent height
above an entity's ground anchor) and `visualDepth` (apparent position
toward/away from the viewer), resolved by
`PresentationState.computeState()` from active responses exactly the way
`scale`/`rotation`/`tint` already are:

```
World:        x = 100, y = 240
Presentation: visualElevation = 18, visualDepth = 0.7
```

The entity is still, as far as `World` is concerned, standing at exactly
`(100, 240)`. The renderer is simply free to draw it differently. This
distinction is enforced in the code, not just the naming: nothing under
`src/presentation/` ever reads or writes `entity.position`.

### The visual jump

`PresentationState`'s response combine logic gained one new capability to
make this possible: an `envelopeShape` per response (`'decay'`, the
existing default — full strength immediately, fading to zero; or `'arc'`
— zero, rising to full strength at the midpoint, back to zero at the
end). The new `visualJump` response uses `'arc'` so a single trigger
reads as a genuine rise-and-fall of `visualElevation` (0 → 30 → 0 over
500ms), not a snap-and-fade. Press **Space** to fire it
(`presentationSystem.fireResponse(player.id, 'visualJump', ...)`,
wired directly from a keypress in `main.js`/`PlayMode.js` — it never
touches Intent or `ActionSystem`, so it can't interrupt or be
interrupted by anything gameplay is doing).

### Grounded shadows

Every entity casts a small, cheap ground shadow (`CanvasRenderer._drawShadow`,
`DepthSystem.computeShadow`) drawn at its true, authoritative ground
anchor — never affected by `visualElevation` itself. At rest the shadow
sits directly under the entity's own opaque body and is invisible; the
moment `visualElevation` rises, the sprite visually separates from its
shadow while the shadow stays exactly where the entity actually is. That
separation *is* the illusion of height — no lighting model, no physically
accurate shadow casting, just one small pure function of elevation
(`scale`/`opacity` both shrink slightly as elevation increases, never
vanishing entirely).

### Simple depth ordering

`CanvasRenderer` draws entities in the order `DepthSystem.sortEntitiesForDrawOrder`
returns — a plain painter's algorithm over each entity's ground-anchor Y,
not a new coordinate. In a top-down 2D world, standing further down the
screen reads as nearer the viewer, so that entity draws last (on top).
This alone is what makes walking in front of / behind another entity
look correct, using Y that was already authoritative world truth.

### Reactive occlusion

Content can opt an entity into occluding by setting
`renderable.occludes: true` (Tree is the only one that does, in this
milestone's test content — a generic component flag `DepthSystem` reads,
never an `entity.type === 'tree'` check anywhere in engine code). Every
render frame, `DepthSystem.update()` checks whether any occluding entity
is currently in front of (by the same Y comparison above) and visually
overlapping the one focus actor (the Player), and turns its
`occlusionFade` response on or off accordingly — a plain sustained
response, resolved by the exact same `PresentationState` machinery as
hover, just reducing opacity. Walk behind the Tree and it fades just
enough that you stay readable through it; walk back in front and it
returns to full opacity, with you drawn over it instead.

**Simplification, stated plainly:** Cyclops has no multi-layer sprites
yet, so `occlusionFade` dims the *whole* occluding entity — the spec this
was built from describes fading just a tree's front canopy layer while
its trunk stays solid, which needs depth layers (see "What's not
implemented" below) Cyclops doesn't have. The mechanism (an entity fades
to keep something behind it readable) is real and working; the
per-layer precision isn't there yet.

### Semantic twins, not per-frame narration

Depth responses follow the exact same rule every other reactive response
does: visuals are frame-driven, meaning is event-driven. A jump emits
exactly one observation for the whole 500ms arc, not one per animation
frame:

```json
{ "category": "presentation", "type": "presentation.response",
  "entityId": "player", "response": "visual-jump", "cause": "input",
  "peakElevation": 30, "durationMs": 500 }
```

Reactive occlusion is edge-triggered the same way: a new
`PresentationSystem.setReactiveResponse(entityId, name, active, {cause})`
method (distinct from the existing `setResponseActive`, which stays
silent on purpose — Cyclops Map's hover/selection use that one and
already emit their own observations separately) emits the semantic twin
**only** on the transition into "on," never while merely held and never
on the transition back off — so standing behind a Tree for ten seconds
produces exactly one `occlusion-fade` observation, not three hundred.
`peakElevation`/`peakDepth` are derived generically from whatever the
response definition declares (the same way existing `intensity` is
derived from shake/tint), never hardcoded to a specific response name.

### F3: position and depth, shown separately

The debug overlay's hovered-entity panel now shows `visualElevation` and
`visualDepth` as their own fields, next to (never merged into) the
entity's authoritative `position` — pressing Space and watching `x`/`y`
stay frozen while `visualElevation` rises and falls is the most direct,
literal proof this milestone's core principle actually holds.

### What's implemented vs. what's not

Implemented (roughly the first four steps of a nine-step "implementation
order" this milestone's own design document laid out): `visualElevation`
as a real, working presentation property; grounded shadows; simple
y-sort depth ordering; and occlusion, including its reactive fade.

Explicitly **not** implemented, and why: **depth layers / internal
parallax** (a single 2D asset internally containing multiple depth
layers like `trunk-back`/`leaves-front`, drifting slightly differently
under camera movement) — needs multi-layer sprite assets Cyclops
doesn't have; **optional depth maps** (a grayscale image describing
relative depth within a sprite) — explicitly deferred by the design
until a renderer/performance case justifies it; **a perspective or
cursor-reactivity vector** — a tiny viewing-direction input subtly
biasing depth presentation; **Motion integration** — there is no
Cyclops Motion yet, though `visualElevation`/`visualDepth` are already
generic, combinable properties a future Motion system could drive for
free, the same way it could drive scale or rotation, with zero changes
here; and **any Cyclops Art/Motion/Map authoring surface for depth** —
no editor lets you paint a depth map, author depth layers, or mark
occluder/parallax regions. Cyclops Map's Inspector will show an
entity's `renderable.occludes` flag like any other component data (it
already shows every component generically — see "Cyclops Map" above),
but has no dedicated depth-authoring UI. None of this is hidden behind
vague language: if it's not in the list above as implemented, it isn't
built.

## Cyclops Infinite Colour

> **COLOUR IS IDENTITY + INFLUENCE + EXPRESSION. COLOUR IS DATA.**

Before this milestone, `renderable.color` was a flat hex string. It still
can be — every existing shape-based entity's `'#2e7d32'` keeps working
completely unchanged. But content can now instead describe a colour as
structured data, resolved to a real hex value fresh, cheaply, every time
something needs to draw a pixel — never authored, stored, or serialized
as a flat hex itself:

```js
{ base: 'green', influence: { lightness: 0.06 }, expression: { saturation: 1.1, opacity: 1 } }
```

**Three layers**, resolved in `src/color/InfiniteColor.js`'s
`resolveInfiniteColor()`:

- **BASE** — a named hue from a small, deliberately short library
  (`BASE_COLORS`: red/orange/yellow/green/cyan/blue/violet/magenta/white/
  gray/black, each an OKLCH triple), or an explicit `{l, c, h}`, or a
  hand-picked hex (`hexToOklch()`) entering the system as one. Authored
  once, rarely changes — an entity's actual colour *identity*.
- **INFLUENCE** — composable shifts: `warmth`/`coolness` (hue pushed
  toward a warm or cool anchor hue), `lightness`/`saturation` (signed
  deltas), a named environment/state tag (`NAMED_INFLUENCES`: `dusk`,
  `night`, `daylight`, `toxic`, `ember`), or an explicit hue push.
  **Several influences can be active on the same entity at once and are
  summed**, not overridden (`composeInfluences()`) — moonlight *and* a
  hover highlight *and* a damage flash can all be pushing the same
  entity's colour simultaneously, and the sum is what actually renders.
  `relationships.lighter/darker/warmer/cooler/muted/vivid/complementary/
  nearbyHue` are small named helpers that each just return one influence
  fragment, so they compose the same way as anything else.
- **EXPRESSION** — final multipliers/overrides applied last:
  `lightness`/`saturation` multiply the resolved OKLCH channels,
  `opacity` sets final alpha.

Internally everything resolves through **OKLCH**, not raw RGB math
(`linearSrgbToOklab`/`oklabToLinearSrgb`, Björn Ottosson's OKLab
matrices) — "lighter"/"warmer"/"more saturated" mean the same *kind* of
change on every base hue there, which plain `r+20,g+20,b+20` RGB
arithmetic does not (that shifts hue unpredictably and looks different on
every colour). Display hex is only ever the *last* step.

**The authored identity is never mutated.** `resolveInfiniteColor(colorDef,
...extraInfluence)` takes any number of *additional* influence fragments
(a currently-active Presentation response, a Motion clip's sampled
`colorInfluence.*` track, a named recipe) and composes them on top of
`colorDef`'s own influence — but always returns a brand-new resolved
`{hex, alpha, oklch}`, never touching `colorDef` itself. When the
temporary influence ends, the entity's actual authored colour is still
exactly what it always was; nothing needed to be restored, because
nothing was ever changed.

`COLOR_RECIPES` (`moonlight`, `firelight`, `poison`, `selected`, `damaged`,
`ghost`) are small, reusable, generic presentation presets — not
hardcoded gameplay concepts — that any content can reference by name;
`withRecipe(base, recipeName)` builds a full colour definition from one.

**Performance (Part P):** resolving one colour definition is cheap scalar
math (a handful of multiplies, one `cbrt`, one `sin`/`cos`) — safe once
per entity per rendered frame. `InfiniteColor.js` never touches a raster
image; compositing a multi-layer *pixel-art asset* is Cyclops Art's job
(see below), done once when the art actually changes, never per frame.

**Runtime integration:** `PresentationState.computeState()` now also
returns `state.colorInfluence` — every active response's (or playing
Motion clip's) `visual.colorInfluence` fragment, scaled by that entry's
own envelope strength and summed via `composeInfluences()` (always a
real, all-zero-when-idle object, never `undefined`, so a renderer can
pass it unconditionally). `CanvasRenderer._drawEntity()` resolves a
structured `renderable.color`/`colorByState` entry with
`resolveInfiniteColor(colorSource, state.colorInfluence)` fresh every
frame; a plain hex string entry (all existing v0.1.0/v0.1.1 content)
skips this path entirely and renders exactly as it always did.

**What's not implemented:** there is no colour *picker* UI beyond
Cyclops Art's BASE `<select>` + INFLUENCE/EXPRESSION sliders (see
below) — no eyedropper, no arbitrary-hex text entry in that panel (an
asset's `palette` value can still be given an explicit `{l,c,h}` or a
hex converted via `hexToOklch()` programmatically, just not through
Cyclops Art's own UI); and there's no perceptual "closest named base"
search — the base library is intentionally the ~11 hues listed above,
not an extensible catalog.

## Cyclops Art (v0.1)

Cyclops Art is a small pixel-art editor for authoring the engine's one
shared visual asset format (`src/art/AssetModel.js`) — the same format
Cyclops Motion previews and `CanvasRenderer` draws at runtime, so nothing
is ever duplicated between "the art" and "the thing that gets animated"
or "the thing that gets rendered."

```
{
  id, name, width, height,             // resolution: 16/32/64/128 in the UI, never hardcoded to one size
  layers: [ { id, name, visible, pixels: [w*h palette-key-or-null] }, ... ],
  palette: { [key]: <Infinite Colour definition> },   // pixels store a KEY, never a raw hex — "COLOUR IS DATA"
  anchor: { x, y },                     // the ONE shared pivot — Map placement, Motion's offset tracks,
                                         // Depth's ground reference, and the renderer's draw origin
  depth: null | { groundAnchor: {x,y}, occludes: boolean },  // optional; maps 1:1 onto DepthSystem's real flag
}
```

Open `art.html`. **Tools:** Pencil, Eraser, Fill (flood fill), Line,
Rect, Circle (all filled shapes — a drag previews translucently on the
canvas and touches no asset data until release), and Set Anchor.
**Layers** (add/remove/reorder/rename/show-hide) composite bottom-to-top
exactly the way `AssetModel.compositeAsset()` does at runtime — the
editor canvas and the actual renderer share that one compositing
function, not two implementations that could drift apart. **Palette**
entries are full Infinite Colour definitions, edited live (BASE
`<select>`, INFLUENCE sliders, a named-environment `<select>`,
relationship quick-buttons, EXPRESSION sliders, recipe quick-apply
buttons — see "Cyclops Infinite Colour" above) — the swatch and the
canvas both repaint on every slider *drag*, with no Apply button.
**Depth** is opt-in via one "Occludes" checkbox, writing the exact same
`groundAnchor`/`occludes` fields `DepthSystem.js` already reads — Cyclops
Art doesn't invent a richer depth model the renderer can't act on.

**Responsiveness discipline:** a whole pencil/eraser/fill stroke, a whole
shape drag, and a whole colour-slider drag each mutate the live asset
(and repaint) immediately, but commit to undo history as exactly **one**
command on release — never one command per intermediate pixel/event
(`AssetEditCommand`, `CommandHistory.js` — reused verbatim from Cyclops
Map, not reimplemented). Save/load works exactly like Cyclops Map's:
`localStorage` for "keep working," and download/upload a `.json` file —
the save format *is* the asset object itself, with no editor-only state
(selected tool, zoom, hover) ever entering it.

**What's not implemented:** no per-pixel colour picker/eyedropper, no
onion-skinning, no symmetry/mirroring brush, no import of an external
raster image, and no more than one project open at a time — the same
"deliberately small" posture as Cyclops Map's own v0.1 scope.

## Cyclops Motion (v0.1)

> **MOTION PRINCIPLE: motion expresses change, it does not own truth.**

Cyclops Motion is a keyframe animator over **generic Presentation
property paths** — the exact same vocabulary `PresentationState.
computeState()` already understands (`rotation`, `scale`, `offsetX`,
`offsetY`, `opacity`, `brightness`, `elevation`, `depth`,
`colorInfluence.warmth`/`coolness`/`lightness`/`saturation`) — not a
hardcoded list, and a dotted path like `colorInfluence.warmth` addresses
a nested field the same way `rotation` addresses a top-level one. A
MotionClip **never** touches `entity.position`, collision, interaction
range, or any other authoritative World/Action truth; if gameplay ever
wants a visual motion to also mean something for simulation, that has to
be built as its own explicit relationship — Motion itself has no idea
gameplay exists.

```json
{
  "id": "willow-sway", "duration": 2000, "loop": true, "previewAssetId": "willow",
  "tracks": [
    { "property": "rotation", "keyframes": [
      { "t": 0, "value": -0.05, "ease": "easeInOut" },
      { "t": 1000, "value": 0.05, "ease": "easeInOut" },
      { "t": 2000, "value": -0.05 }
    ] }
  ]
}
```

A keyframe's `ease` (`'linear'` default, or one `'easeInOut'` smoothstep
curve — deliberately not a bezier/curve-editor system) describes the
segment *leading out of* that keyframe toward the next one.
`sampleMotionClip()`/`sampledToVisual()` (`src/motion/MotionClip.js`) are
pure, DOM-free functions — safe to call every render frame for a live
preview, and reused unchanged by the runtime.

Open `motion.html`. A **timeline** (one canvas: a time ruler, one lane per
track, diamond keyframe markers, a yellow playhead — deliberately not a
professional video-editor imitation) lets you click an empty lane spot to
add a keyframe, click an existing diamond to select it, or drag one
(live, committing as one undo step on release). A small inline
**keyframe inspector** edits the selected keyframe's exact time/value/
ease. A **preview panel** samples the clip at the playhead and draws it
through `src/rendering/AssetRenderer.js`'s `drawAssetAt()` — the *same*
function `CanvasRenderer` uses at runtime, referencing a Cyclops Art
asset by id (`previewAssetId`) rather than copying its pixels into the
clip. Play/Pause/Stop/Loop-playback run on the tool's own
requestAnimationFrame clock (the "Motion Preview runs on the
presentation/render clock" rule) — never the gameplay simulation step.

### The bounded motion-slot model

`PresentationSystem` gives every entity exactly **two base** motion slots —
deliberately bounded, not a full animation blend stack:

- **`ambient`** — a continuous/looping clip (idle sway, a torch flicker).
  Started once (`presentationSystem.playMotion(entityId, clipId,
  {slot:'ambient'})`) and plays until explicitly stopped or replaced.
  `src/presentation/ambientMotion.js`'s `startAmbientMotion(world,
  presentationSystem)` is the one small, generic bridge that starts this
  automatically for any entity whose content sets
  `renderable.ambientMotion` — a plain component field, not special-cased
  to any specific entity type. Both `src/main.js` and Cyclops Map's
  `PlayMode.js` call it once at startup.
- **`transient`** — a one-shot reactive clip (an impact), normally
  started by a Presentation response's own `visual.motionClip` field
  (see the willow's `press` response below) and automatically cleaned up
  the moment it finishes (`PresentationSystem.update()`) — never left
  running, never accumulating.

Starting a new clip in a slot **replaces** whatever was already playing
there — no accumulation, no abandoned instances. Both base slots can be
active on the same entity at the same time (an ambient sway *and* a
transient impact, simultaneously — see the willow's own behaviour
below), each contributing its own `visual` fragment into
`computeState()`'s ordinary combine logic exactly like any other active
response.

Eye Semantic Performance later earned three namespaced conflict slots:
`eye:look`, `eye:blink`, and `eye:pupil`. They exist only so sparse Eye
performances can coexist across the three real expression channels. They use
the same MotionClip sampling, replacement, and cleanup path as the base slots
and are not a general-purpose blend/layer stack.

### Semantic twins, not per-keyframe narration

Same rule as every other reactive system in this project: **one**
structured observation per meaningful event, never one per rendered
frame or per keyframe. A response that names a `visual.motionClip`
carries that clip's id as a single `motion` field on its one semantic
twin (`{"response":"sway-impact", "motion":"willow-impact", ...}`) — the
twelve-plus rendered frames of a willow's impact clip never each emit
their own "rotation changed"/"scale changed" event. Every authoring
action in the Motion tool itself (add track, add/move/delete keyframe,
change loop, save) emits its own single `motion.*` observation the same
way Cyclops Art emits `art.*` ones.

**What's not implemented:** no curve editor (only the one built-in
`easeInOut` shape), no clip blending/cross-fade between an outgoing and
incoming clip in the same slot (a replace is instant), no arbitrary or
user-defined slot stack, no skeletal/bone rigging (Motion animates
whole-asset Presentation properties, never individual layers or a
skeleton), and no Motion-authored gameplay timing of any kind.

## Seed content: the willow

`src/content/seed/willowAsset.js` and `src/content/seed/willowMotion.js`
ship one real, checked-in example of the whole pipeline: a small willow
tree, genuinely **drawn** in Cyclops Art (three Infinite Colour palette
entries — `bark`, `leaves`, `leaves-dark` — a filled-circle canopy, a
darker shading patch, a rect trunk, and several pencil-drawn drooping
strands) and genuinely **animated** in Cyclops Motion (`willow-sway`, a
looping ambient `rotation`+`offsetX` idle sway; `willow-impact`, a
one-shot transient `scale`+`brightness` punch). Both files are exactly
what each tool's own real Save button produced — a Playwright script
drove the actual, running `art.html`/`motion.html` UI (real form fills,
real palette/slider/tool interactions, real pointer drags on the actual
canvas, real timeline clicks) to author them; nothing here is hand-typed
JSON. `src/content/willowSeed.js` registers both into the shared runtime
registries as a module-level side effect (imported once from
`src/content/entities.js`), and `createWillow()`/its `registerEntityDefinition`
call in that same file make "Willow" placeable from Cyclops Map's palette
like Tree/Rock/Door.

The willow is deliberately **not** added to `src/content/testWorld.js`/
`src/map/defaultMap.js`'s shared default world — every existing v0.1.0/
v0.1.1/Map/Depth regression check hard-codes specific entity counts and
positions in that one shared world, and this is new seed content layered
alongside it, not a change to it. Its full runtime integration (real
asset pixels rendering, ambient sway auto-starting, a real click
triggering the transient impact clip alongside the still-playing ambient
one, the transient clip auto-cleaning-up, and the authored colour
identity staying untouched throughout) is instead validated through
`validation/willow-integration.html` — a minimal composition root
spawning exactly one Player and one willow — which is not part of the
playable game and isn't linked from it.

Building this also surfaced one real integration gap, fixed generically
rather than special-cased to willow: `InputSystem._hitTest()` only knew
how to pick a `renderable.radius` or `renderable.width`/`height` circle
— an asset-based entity (`renderable.assetId`, no radius/width/height of
its own) was silently unclickable (`Math.max(undefined, undefined)` is
`NaN`). `InputSystem._pickReach()` now falls back to the referenced
Cyclops Art asset's own dimensions, the same fallback
`CanvasRenderer`'s collision-overlay debug view already used.

## Cyclops Light (v0.1) — layered, depth-aware, reactive 2D illumination

Cyclops Play Engine is not becoming a 3D lighting engine, and Cyclops Light
doesn't try to make it one. The rule the whole feature is built around:

> **LIGHT CHANGES PERCEPTION. IT DOES NOT CHANGE WHAT EXISTS.**

A Light is an ordinary, authoritative-position Entity (so Cyclops Map can
place/drag/undo/redo one exactly like a Tree) carrying a generic `light`
component that `src/presentation/LightSystem.js` reads read-only, every
rendered frame, to decide how much of that light's own colour influence
should reach every *other* entity — never World, never `entity.position`,
never `entity.state` on anything but the light itself. Turning a light off
is never "night," never "the player is blind," never "stealth gameplay" —
those are separate systems a future game may choose to build on top of
this; `LightSystem` has no idea any of them exist, and there is no
`if (observer === 'zilo')` anywhere in it (this is not Zilo, and Light
carries no AI-vision or machine-blindness concept at all).

`LightSystem` sits exactly where `DepthSystem` already does — beside
`PresentationSystem`, not inside `Engine`:

```
AUTHORITATIVE 2D WORLD
          |
          v
     PRESENTATION
   /    |     |     \
Feedback Motion Depth Light
   \    |     |     /
          v
       RENDERER
```

### How a light actually reaches an entity

Nothing here invents a second colour model. For every receiver entity,
each currently-enabled light contributes its **own** Infinite Colour
influence fragment (`InfiniteColor.composeInfluences(light.colorInfluence)`),
scaled down by how weak that light's reach is there
(`PresentationState.scaleColorInfluence`, exported for exactly this reuse)
— combined 2D spatial falloff × Depth falloff × the light's own live
intensity. Each light's scaled fragment is pushed into
`PresentationSystem.setLightInfluences(entityId, fragments)` as its own
array entry; `PresentationSystem._lightEntries()` turns each into a
synthetic full-strength entry the exact same way `_motionEntries()`
already does for sampled Motion values, and
`PresentationState.computeState()`'s **existing**
`colorInfluenceFragments` composition loop is what actually sums them —
the same loop hover tints, damage flashes, and Motion clips already go
through. Two overlapping lights **compose**; neither ever silently wins
over the other.

### Depth-aware layering — using Depth's own `depth` property, not a new one

The mandatory proof this milestone had to deliver: a light visibly affects
different presentation layers differently, and that changes live when the
light's own Depth changes. Rather than inventing a parallel "layer" enum,
Light reuses the exact live `depth` property `PresentationState` already
resolves (the same one Cyclops Depth's shadow/elevation math sits next
to) — a light's `depthReach` (world default: unbounded, meaning "affects
every depth equally") attenuates its reach by
`|receiverDepth - lightDepth|`, both read from the same
`presentationSystem.getState(...).depth` every other system already
computes. The one real gap this surfaced: **nothing before Cyclops Light
ever gave an entity a *static*, authored `depth`** — only the transient
`visualJump` response ever touched `depth`'s sibling, `elevation`, and
only for the instant of a jump. `PresentationState.js` gained one small,
generic addition to close that: a new `depthPlacement` sustained response
(`presentation.responses.depthPlacement.visual.depth`), turned on once at
world-start by `src/presentation/depthPlacement.js` — the same generic,
call-once bridge pattern `ambientMotion.js` already established for
Motion's ambient slot. This is not a new depth model; it's the same
combine logic, given a second, permanent way to be populated instead of
only a transient pulse.

`validation/light-integration.html`'s Playwright suite is the actual
proof, not just a description: a Point Light with `depthReach: 50`
illuminates a marker at the same Depth and leaves markers 60 units away
completely dark; moving that light to a different Depth re-differentiates
which marker it reaches, live, on the very next tick.

### 2D spatial falloff

A `point` light also attenuates by ordinary 2D distance from its own
position (`entity.position` plus any presentation-only offset — e.g. a
Motion-driven wobble — so a light can visually drift without ever
touching world truth): `falloff = max(0, 1 - distance/range) ** 2`. This
is a cheap, smooth curve chosen for Canvas 2D, not a physically-accurate
inverse-square falloff — Cyclops Light is designed around the renderer it
actually has, not a GPU it doesn't. An `ambient` light skips spatial
falloff entirely (it's a uniform mood influence, e.g. "dusk over the whole
scene"), and both falloffs multiply together with the light's own live
intensity, never accumulate unboundedly.

### Motion drives a light's own properties — with zero new plumbing

A light's live intensity is just its own resolved `brightness`
(`presentationSystem.getState(lightEntity, nowMs).brightness`) — the
**same generic property** every entity already has, and the same one
`willow-impact` already animates transiently. Playing a clip in a light's
`ambient` motion slot (`renderable.ambientMotion: 'torch-flicker'`, the
exact same field willow's sway uses) makes it flicker with no
Light-specific animation code anywhere. `torch-flicker`
(`src/content/seed/lightMotion.js`) is a genuinely-authored, checked-in
example: a real Playwright script drove the real, running `motion.html`
tool (a real New-clip form fill, a real "Add Track" selection for
`brightness`, real timeline clicks for five keyframes) — nothing here is
hand-typed JSON, the same discipline `willowMotion.js` established. Every
`light` entity Cyclops Map places gets it by default (pass `{ flicker:
false }` to `createLight()` for a steady light).

### The lightning / flash event — one trigger, layered expression, one semantic event

`LightSystem.fireLightning({ colorInfluence, base, intensity, durationMs,
envelopeShape, worldInfluence, cause, observationSystem })` is Cyclops
Light's proof of "one light event, multiple layers": a single call
produces **both** a front/overlay screen-space flash (drawn by
`CanvasRenderer` as a full-viewport translucent rect, *after* every entity
this frame, resolved through the real `resolveInfiniteColor` — never a
second display-colour path) **and** a temporary world colour pulse felt by
every receiver through the exact same per-light strength/falloff
machinery as an authored light (as a short-lived `ambient`-type pseudo
source with its own decay envelope) — from one authored definition, never
four systems the caller has to wire up separately. It emits **exactly
one** `presentation.response` observation (`response: 'light-flash'`) on
trigger, never per-frame narration of its own fade, no matter how many
rendered frames that fade spans. Wired to the **L** key in both the
runtime demo (`main.js`) and Cyclops Map's Play mode (`PlayMode.js`), the
same way **Space** already fires `visualJump`.

### What a Light does NOT own

- **Shadows.** `DepthSystem.computeShadow()` is untouched and still the
  only place a shadow is computed. A light entity's own placeholder icon
  is authored with `renderable.castsShadow: false` (a light shouldn't cast
  Cyclops Depth's grounded shadow on itself), and Light never computes,
  approximates, or informs a shadow's shape — it only ever contributes
  colour-influence/intensity, per the hard ownership boundary this
  milestone's own spec drew around Depth.
- **Occlusion/line-of-sight.** Light does not cast rays, does not check
  whether a wall sits between it and a receiver, and does not build a
  masking system. A receiver simply gets whatever spatial/Depth-falloff
  strength the maths above produce, regardless of anything in between.
  This is a stated simplification, not a hidden gap — see "What's not
  implemented" below.
- **On/off as a live interaction.** A `light` entity's `state` ('ON'/
  'OFF', the exact same convention Door already uses) is an
  **authored/editor-time** property — toggleable through Cyclops Map's
  existing, fully generic Inspector "State" field, with zero Light-specific
  UI — not a live gameplay capability a Player can trigger through
  Interaction/Action in v0.1. The lightning/flash event above is the
  actual "trigger something, get one semantic event" proof this milestone
  validates live.

### A real, pre-existing bug this inspection surfaced and fixed

Cyclops Depth's own reactive-occlusion geometry
(`DepthSystem._isOccluding`) computed an entity's visual "reach" the same
way `InputSystem` used to, before the willow milestone fixed it there:
`renderable.radius ?? Math.max(renderable.width, renderable.height) / 2`.
For any **asset-based** renderable (no `radius`/`width`/`height` of its
own — every Cyclops Art asset entity, including "willow", which already
ships with `occludes: true`) this was `Math.max(undefined, undefined) /
2` = `NaN`, which silently made the `dist < reach * factor` occlusion
check always false. **An asset-based occluder has never actually been
able to occlude anything since Cyclops Depth shipped**, until this
inspection pass. Fixed the same way, in the same place `InputSystem`
already was: a shared `visualReach()` helper in `DepthSystem.js` falls
back to the registered Cyclops Art asset's own pixel footprint.

### Performance

Canvas 2D, not a GPU: `LightSystem.update()` is one `O(lights × receivers)`
pass of plain scalar math per frame, no per-pixel work, no allocation
beyond one short-lived fragment array per receiver (usually zero or one).
A receiver's own resolved Depth is only ever fetched when at least one
active light actually has a finite `depthReach` — most don't, so most
frames pay nothing beyond what light *sources* themselves already need (a
small, bounded set). The stress test in
`validation/light-integration.html` runs 25 overlapping lights against
dozens of receivers for 60 frames and confirms the lit-entity count stays
flat across ticks — no runaway accumulation.

### What's implemented vs. what's not

Implemented: a placeable `light` Entity (Ambient + Point), live per-entity
colour-influence composition through the real Infinite Colour machinery,
Depth-aware layering via a small, generic, reusable addition to Depth's
own authoring surface, 2D spatial falloff, Motion driving a light's own
`brightness` with zero new plumbing, the lightning/flash event (screen
overlay + world pulse + one semantic event from one call), full Cyclops
Map placement/drag/undo/redo/save/load/Play round-trip (via the exact
same generic `ContentRegistry`/`MapSerializer` every other entity uses —
no Light-specific authoring UI was needed), and a fixed pre-existing
asset-occlusion bug.

Post-freeze Map dogfooding completes the useful Point Light authoring
surface: the existing generic position and ON/OFF state fields are joined by
intensity, range, and a selector sourced from Infinite Colour's real named
influences. `validation/campfire-map-composition.html` creates Campfire
Embers, a Campfire Audio Source, and a Point Light as independent Entities;
the post-freeze Surface dogfood pass adds an independently authored Hearth
Stone beneath them and proves the full four-part
author/save/reload/PLAY/STOP composition.
This does not add Spot or Directional lights, and it does not create a
CampfireSystem.

Explicitly **not** implemented, and why: **true directional lights** — a
meaningful per-entity directional bias needs normal-map-style surface
data Cyclops Art doesn't produce, so v0.1 ships Ambient + Point only
rather than a directional type that couldn't do anything a top-down flat
sprite would visibly show; **line-of-sight occlusion/shadow-casting for
light itself** (a wall between a light and a receiver has no effect) —
explicitly on the "do not build" list (no ray tracing, no masking system);
**a Light-specific interaction/toggle capability** — a light's on/off
state is authored/editor-time only, not wired into
`InteractionSystem`/`ActionSystem` (see above); **a full material/normal-
map editor, volumetric fog, or an advanced particle system** — none of
these exist and none were attempted; **`extractParams` for placed
lights** — like Tree/Rock/Door/Chest, a saved Light instance preserves
position/state only, not its authored `colorInfluence`/`intensity`/
`range`/`depthReach` (those default back to `createLight()`'s own
defaults on reload) — the same documented limitation those four entities
already have, not a new one Light introduces.

`validation/light-integration.html` (+ its Playwright suite) is the
runtime proof: registration, the mandatory layered-Depth test (twice —
once showing who a light reaches, once showing that changing its Depth
changes who), multi-light colour composition, a live `range` edit taking
effect immediately, Motion-driven flicker reaching actual composed
colour, the lightning event (screen pixel change + world pulse + exactly
one semantic observation + full fade-out), a responsiveness check (300
rapid live edits), the stress test above, a real pixel-level check that
Light's influence reaches "willow"'s actually-drawn Art asset pixels (not
just numeric PresentationState), confirmation `DepthSystem.computeShadow`
is untouched, and a full Cyclops Map serialize/rebuild round trip for a
placed light — twelve checks in total, all passing, zero regressions
across every prior suite (v0.1.0/v0.1.1/Map/Depth/Art/Motion/willow).

## Cyclops Particles (v0.1) — layered, depth-aware, light-aware transient expression

Cyclops Particles is the presentation-domain system for large numbers of
short-lived visual expressions — sparks, embers, smoke, dust, snow, leaf
bursts, magic fragments. The rule the whole feature is built around:

> **PARTICLES ARE TRANSIENT EXPRESSION, NOT ENTITIES.** One meaningful
> event may produce many particles; many particles must not produce many
> semantic events. Particle count may scale with quality; particle meaning
> must not.

### Particle vs Entity

A particle is a plain record inside a pre-allocated pool slot
(`src/presentation/ParticleSystem.js`) — no id, no tags, no components, no
Interaction/Intent/Inventory/Capabilities, no per-particle EventBus
subscription/timer/closure/DOM element, and no per-particle Observation.
The *only* Entity anywhere in this picture is the optional, placed
**EmitterInstance** (`createEmitter` in `src/content/entities.js`) — an
ordinary entity with an `emitter` component, following exactly the same
pattern a placed Light already does: authoritative position (Map can
place/drag/undo/redo it), on/off through the same generic `entity.state`
('ON'/'OFF') convention Door/Light already use. Cyclops Map's existing
Inspector State field is therefore already a complete emitter on/off
control, with zero new Map UI code.

### EmitterDefinition vs EmitterInstance

The same DEFINITION/INSTANCE split Cyclops Art (`AssetModel`/
`AssetRegistry`) and Cyclops Motion (`MotionClip`/`MotionClipRegistry`)
already established: `src/particles/EmitterDefinition.js` is plain,
normalized data (shape, emission mode, per-particle ranges, colour,
forces) — WHAT an emitter is; `src/particles/EmitterRegistry.js` catalogs
definitions by id, the same shape of registry AssetRegistry/
MotionClipRegistry already are. An EmitterInstance (placed) or an
anonymous burst runtime (`ParticleSystem.triggerBurst`) is WHERE/WHEN one
actually runs. `src/content/particleSeed.js` supplies the built-in definitions
used by the original integration effects. Cyclops Map can also author a small,
bounded point-burst definition directly; both built-in and Map-authored assets
use this same normalized runtime shape (see "Authoring" below).

### World space and Screen space — one system, not two

`EmitterDefinition.space` is `'world'` or `'screen'`, both served by the
same `ParticleSystem`/`CanvasRenderer` code paths:

- **World** particles spawn/move in world coordinates, are projected to
  the screen through Depth's own parallax function (see below — the
  *existing* camera path, never a duplicated one), and are merged into
  the same Y-sorted draw order entities already use (occlusion "for
  free"). They pan and zoom with the camera exactly like an entity would.
- **Screen** particles spawn inside a definition's `screenArea` (a
  fraction of the current viewport) and are drawn in raw viewport pixels,
  completely bypassing camera math — they stay screen-relative under any
  camera pan/zoom (`validation/particle-integration.html`'s Test 3 proves
  this directly: a hard camera pan produces zero shift in a screen
  particle's own coordinates). A screen-space EmitterInstance never
  becomes World collision geometry or participates in World simulation.

### Depth, not a second depth model

A particle's `depth` is the **real** `visualDepth` number Cyclops Depth
already defines — never a "ParticleDepth." Layering across depth bands
(the Depth Storm test) is achieved by placing several emitters at
different depths, the same way Cyclops Light differentiates BACK/MID/
FRONT receivers by that same number, rather than inventing a new
"EffectDefinition" grouping abstraction.

Depth's inspection finding for this milestone: `visualDepth` previously
had **no screen-position consequence anywhere** — only Light's
`depthReach` falloff and the F3 overlay ever read it.
`DepthSystem.depthParallaxScreenPosition(camera, worldX, worldY, depth)`
is Depth's first real parallax calculation, used *only* by the particle
draw path (existing entity rendering is completely untouched, still plain
`camera.worldToScreen`) — and it is algebraically identical to
`camera.worldToScreen()` at `depth = 0`:

```
worldToScreen(x)      = (x - camera.x) * zoom
depthParallax(x, 0)   = viewportWidth/2 + (x - (camera.x + viewportWidth/zoom/2)) * 1 * zoom
                       = (x - camera.x) * zoom        // identical
```

Farther depth (negative) parallaxes less with camera movement; nearer
depth (positive) parallaxes more — never a second coordinate space, just
one extra, optional multiplier on where the same world x/y projects to.

**Occlusion** reuses `sortEntitiesForDrawOrder`'s existing Y-sorted
painter's algorithm rather than a geometry test: `CanvasRenderer`
merges world particles into that *same* sequence by their own world Y, so
a particle behind a tall `occludes: true` entity draws underneath it for
free. `validation/particle-integration.html`'s occlusion test proves this
with real pixels: two large, distinctly-coloured probe particles placed
just behind/in front of a real willow's ground anchor, sampled from the
actual rendered canvas — never a faked screen sprite standing in for
Depth.

### Infinite Colour, not a second colour model

Every particle's colour is a real `{base, influence?, expression?}`
Infinite Colour definition (`src/color/InfiniteColor.js`), resolved fresh
every frame — via `resolveInfiniteColor(particle.colorDef,
emitterMotionColorInfluence, emitterLightFragment)` — against whatever
Motion colour push and Light fragment currently apply to that particle's
*emitter*. Nothing is baked into a flat hex at spawn time, and a
malformed/missing colour definition can never reach the render loop as
`NaN` (see "Validation" below). Opacity/scale-over-lifetime are small,
explicit `{t, value}` stop lists (`EmitterDefinition.lerpStops`) — a
simple linear curve, deliberately not a gradient editor.

### Light — aggregate, never a Light per particle

`LightSystem.sampleAt(point, nowMs)` is the seam: a new public query
method (factored out of the per-frame receiver loop `LightSystem.update`
already ran) that returns "what light reaches this point right now,"
reusing that frame's already-computed light sources at zero extra
per-light cost. `ParticleSystem` calls it **exactly once per emitter per
tick** — never once per particle, and never by creating a Light. Every
particle from that emitter shares the one sampled fragment for that
frame. A campfire with hundreds of active embers still has exactly one
real, placed Light entity contributing its glow — `emissive` on an
EmitterDefinition is a rendering-only flag (additive blend, no dimming),
never a trigger that spawns a Light.

### Motion drives emitter-level properties, without a second Motion state

An EmitterInstance is an ordinary entity, so an ambient MotionClip started
through the *existing*, generic `ambientMotion.js` bridge
(`renderable.ambientMotion: '<clipId>'` — the same mechanism willow/
torch-flicker already use) resolves into the same
`PresentationState.getState()` every other entity already produces.
Rather than inventing a particle-specific bypass of `computeState()`,
`ParticleSystem` simply reads that already-computed state and reuses its
existing generic channels for emitter-level meaning: `brightness` (the
same channel Light already reuses for a torch's flicker/intensity) scales
spawn rate, `scale` scales spread, `offsetX/offsetY` nudge the spawn
position, and `colorInfluence` composes into every particle's colour.
Zero new PresentationState plumbing, zero duplicated Motion state.

### Presentation ownership and semantic twins

Particles never trigger themselves — a **meaningful event** does, through
`PresentationSystem`, which now carries two optional collaborator
references (`particleSystem`, `lightSystem`, wired once by the
composition root after both exist, to avoid a circular import).
`_triggerTimed()` reads a response's `visual.particles` (an
EmitterDefinition id) and fires `ParticleSystem.triggerBurst()` at the
triggering entity's position, and/or `visual.lightFlash` to fire a Light
pulse — the SAME response, e.g. Tree's existing `actionCompleted`
override or the new `spellImpact` engine default, that already declares
`visual.shake`/`visual.tintColor`. `_emitPresentationTwin()` then emits
**exactly one** structured observation per trigger, with a `particles`
field naming which effect fired and a `lightFlash: true` flag when one
did — never a second, separate observation for the light half (that would
double-count one event as two). One chop, one leaf burst, one
observation. One spell key-press, one particle burst *and* one Light
pulse, still one observation.

### Performance model and capacity

Each emitter runtime owns one pre-allocated, fixed-length particle-record
array (its own `maxParticles`) with O(1) free-slot reuse via a small free
index stack — no per-spawn allocation, no generic ECS/typed-array
framework. **Overflow policy** (documented, deterministic): once an
emitter is at its own `maxParticles`, new spawns are simply skipped —
never evict the oldest, never crash, never unbounded growth. A single
**global safety ceiling** (`ParticleSystem`'s `globalMaxParticles`,
default 1000) additionally bounds the sum across every emitter combined.
Cost is observable without any adaptive-performance machinery:
`ParticleSystem.getBudget()` reports active particle count, capacity,
active emitter count, spawned/expired this frame, and update time — shown
live in the F3 debug overlay's new "Cyclops Particles cost" panel.
Offscreen world particles are culled (a cheap viewport-bounds check) at
render-extraction time, not at simulation time — they keep aging/moving
even off-screen, only the draw call is skipped. Measured in the
validation suite: full-scene particle **update** time stays well under
1ms even with ~250 active particles across 8 emitters, and the median
full render-frame cost (tiles + entities + particles + light) stays under
one 60fps frame budget.

### Validation — no NaN/negative/infinite reaches the renderer

`EmitterDefinition.normalizeEmitterDefinition()` guards every numeric
field: backwards `[min, max]` ranges are reordered, `NaN`/`Infinity`
inputs fall back to safe defaults, negative capacities become a safe
positive default. `validation/particle-integration.html` registers a
deliberately hand-broken definition (backwards lifetime, `NaN` rate,
negative `maxParticles`, `Infinity` gravity/depth) and its Playwright
suite confirms every active particle it spawns still has finite opacity/
size/scale/screen-position.

### Authoring

No separate Cyclops Particle application exists. Cyclops Map now contains the
small definition-authoring seam earned by production work: authors can create
and tune a bounded point burst, preserve structured Infinite Colour, preview
it through the real ParticleSystem with an optional controlled seed, and place
an ordinary EmitterInstance that references it. Built-in continuous and
screen-space presets remain available through the entity palette. State,
dragging, undo/redo, save/reload, Play/Stop, and selection all continue through
Map's existing generic machinery. This is intentionally not a VFX graph,
particle-physics tool, or alternate preview renderer.

### Known Canvas 2D limitations

Particle appearance is a small primitive vocabulary (circle/rect/line) or
a referenced Cyclops Art asset — never a hardcoded `if (type === 'ember')`
anywhere. Blending is deliberately tiny: `normal` (`source-over`) or
`additive` (`globalCompositeOperation = 'lighter'`), reset via
`ctx.save()`/`ctx.restore()` around every particle. There is no trail
renderer, no sub-emitter graph, no GPU compute, no true blur/glow
post-processing — all explicitly out of scope for v0.1 (see below). None
of this is presented as more than it is: a cheap, readable Canvas 2D
particle layer.

### What v0.1 deliberately does NOT build

Fluid simulation, a particle physics/collision engine, GPU compute
particles, 3D particle volumes, a complex trail renderer, recursive
sub-emitter graphs, a professional VFX node editor, weather gameplay, an
Atmosphere system, a Reflection system, AI perception, Zilo. `gravity` on
an `EmitterDefinition` is a cheap constant per-second acceleration only —
never auto-connected to World physics, and there is no line-of-sight or
collision test anywhere in `ParticleSystem`.

### Future renderer / system compatibility

Every particle record already carries what a future system would need
without Particles building it now: `space` (world/screen), `depth`
(visualDepth), an `emissive` flag, its render asset reference, and its
resolved presentation position — enough for a future Cyclops Surface/
Reflection system or an Atmosphere system to consume without touching
`ParticleSystem`'s own architecture. The architecture also doesn't make a
future trail renderer or sub-emitter graph impossible — a trail would
read the same per-particle position history one frame at a time; a
sub-emitter would call the same `triggerBurst()` seam `PresentationSystem`
already uses — neither requires restructuring what exists today.

### The five mandatory test effects

All five are real, running content in `validation/particle-integration.html`.
The current repository-owned assertion coverage is
`validation/particle-authoring.html`; an earlier external Playwright script is
historical evidence only and is not present in this checkout. The effects are:
**Campfire Embers** (continuous
world emitter + one real aggregate Light, never a Light per ember);
**Tree Impact** (the existing Chop/`actionCompleted` trigger now also
fires `tree-leaf-burst`, still exactly one `impact` observation); **Screen
Particles** (screen-space snow, proven immune to camera pan); **Depth
Storm** (three real `visualDepth` bands + parallax + real pixel-level
occlusion); and **Light + Particle Event** (`spellImpact`'s `KeyK`
producing a particle burst *and* a Light flash from one trigger, one
observation). The suite additionally covers capacity/overflow, the
observation-stress test (100 triggers → 100 observations, never one per
particle), randomness/validation, Motion-driving-an-emitter, input-
responsiveness, performance, and a 240Hz-equivalent smoothness check —
with a full, zero-regression re-run of every prior suite
(v0.1.0/v0.1.1/Map/Depth/Art/Motion/willow/Light) alongside it.

## Cyclops Surface / Reflection (v0.1) — re-expressing presentation, never reconstructing it

Cyclops Play Engine's first reflective-surface system: ponds, glass, and
polished metal that show a live, layered image of what's around them. The
rule the whole feature is built around, and the one that makes it safe to
build at all:

> **REFLECTION RE-EXPRESSES ALREADY-RESOLVED PRESENTATION. IT NEVER
> RECONSTRUCTS WORLD STATE, AND IT CANNOT BECOME A NEW REFLECTION SOURCE.**
> A Surface reads the exact same `presentationSystem.getState(entity,
> nowMs)` every other system already reads — the same lit, tinted,
> elevation-adjusted numbers CanvasRenderer itself draws from. Nothing
> anywhere treats a drawn reflection as a readable entity or source; this
> is true by construction (no code path exists that could do it), not
> because of a recursion-depth counter bolted on afterward.

### SurfaceDefinition/SurfaceInstance, the same split as everything else

`src/surface/SurfaceDefinition.js`/`SurfaceRegistry.js` is the same
DEFINITION/INSTANCE split Art/Motion/Particles/Light already established:
a `SurfaceDefinition` (reflectivity, roughness, light/environment
response, tint, opacity, distortion, Depth range, reflect groups/range,
source/particle caps, bounds) is WHAT a kind of Surface is;
`normalizeSurfaceDefinition()` clamps and repairs every field so a
malformed hand-edited definition (`Infinity` reflectivity, `NaN`
roughness, a negative cap) can never reach the render loop as an unsafe
number — proven directly by a deliberately broken test definition whose
Surface still renders with finite, sane values and zero sources. A placed
`createSurface()` instance (`src/content/surfaceSeed.js`) is an ordinary
Entity, following the exact `createLight`/`createEmitter` pattern:
authoritative position Map can place/drag/undo/redo, `state: 'ON'|'OFF'`,
Depth authored through Cyclops Depth's own existing `depthPlacement`
response. Its `entity.type` is `surface-${definitionId}` (e.g.
`surface-water`), not a bare `'surface'` literal — ContentRegistry's own
contract is that an entity's `type` matches a registered definition's `id`
exactly, so `MapSerializer`'s save/rebuild round trip finds the right
definition again from nothing but the live entity, the same as every
other placeable content, never a Surface-specific serialization path.

### Three required Surfaces, one shared machinery

Never `if surface === 'water'` anywhere in the runtime — all three are
plain data through the same `ReflectionSystem`:

- **Water** — image reflection, moderate roughness (a soft, gently
  wobbling reflection), a cool tint, a continuous ripple, and Depth-
  selective (`reflectDepthMin/Max`): it skips far background and
  near-foreground content, the way a real pond only reflects what's near
  it, not the whole depth range.
- **Polished Metal** — reflective through Light-response *only*
  (`imageReflection: false`): a strong highlight that brightens and dims
  with a nearby Light, with **zero** reflected sources or particles — the
  proof that "reflective" and "duplicates an image" are different things.
- **Dark Mirror** — crisper, near-zero-roughness image reflection, a
  muted dark tint, no ripple (glass, not liquid), and reflects **every**
  Depth (`reflectDepthMin/Max` at `±Infinity`) — the same source Water
  excludes at Depth −200 shows up in Dark Mirror, proving Depth-
  selectivity is authored data per Surface, never hard-coded per kind.

The post-freeze creation pass adds a fourth, production-useful content
preset rather than another system: **Hearth Stone**. It uses the same
SurfaceDefinition/SurfaceInstance machinery, keeps its base appearance as
structured Infinite Colour data, defaults to duplicated-image reflection
off, and receives a restrained Point-Light highlight through
ReflectionSystem's existing `LightSystem.sampleAt()` seam. Through Map's
existing image-reflection checkbox an author can opt one Hearth instance
into at most two nearby World sources at deliberately faint opacity. The
four-part campfire validation proves emitters can act on independently
authored world surfaces while Audio and Particles remain separate tracks;
`validation/reflection-map-authoring.html` proves the complete authored
reflection round trip with eighteen checks.

### First production asset — Mechanical Cyclops Eye

`src/content/mechanicalEyeSeed.js` and
`src/content/seed/mechanical-eye-v1.map.json` are the first proof that these
systems can make a reusable object rather than merely expose controls. Load
the JSON through Cyclops Map's **Load JSON** control. The saved composition is
a compact machined housing, translucent lens, four aperture blades, iris,
pupil, and an independent Point Light. Every visual colour is structured
Infinite Colour data.

Choose the `mechanical-eye-performance` Scene and press **PLAY** to run the
registered `eye.neutral`, `eye.open`, `eye.close`, `eye.focus-left`,
`eye.focus-right`, and `eye.focus-centre` performances from the Scene panel.
They are ordinary Motion clips conducted by Scene; the lens is an ordinary
Surface interpreted by ReflectionSystem, and the light is an ordinary Point
Light interpreted by LightSystem. The asset contains no Eye-owned World truth,
special renderer, or product behavior. Its optional semantic performer sits
above these ordinary entities and delegates animation to the same Motion and
Presentation path that ZiloPlayer consumes.

`validation/mechanical-eye-production.html` is the focused 25-check lifecycle
proof. It covers construction, Surface editing, undo/redo, save/reload, all six
performances, Light/Reflection coexistence, stable part identity, structured
colour, ownership, and byte-identical STOP restoration. The saved Map is now
migrated to the general compound seam described below. Exact same-anchor
Surface/entity layer ordering remains an honest authoring limitation; v1 uses
tiny saved Y offsets rather than adding a renderer feature.

### FAIR Infinity and RANDOM Spiral

The remaining shuffle-symbol graphics are now production assets, not UI font
glyphs. Load `src/content/seed/fair-infinity-v1.map.json` or
`src/content/seed/random-spiral-v1.map.json` through Cyclops Map.

- **FAIR Infinity** is a symmetrical 24-segment lemniscate with a small
  Surface core and independent Point Light. Its restrained performances are
  `fair.neutral`, `fair.flow`, `fair.pulse`, and `fair.reset`.
- **RANDOM Spiral** is a 28-segment expanding mechanical track with a Surface
  core and independent Point Light. Its performances are `random.neutral`,
  `random.turn`, `random.reform`, and `random.reset`.

Both use the same machined gray primitive construction as the Eye, with cyan
for FAIR and muted violet for RANDOM. Their travelling motion comes from four
phase-tagged groups driven by ordinary Motion clips through Scene. Geometry
remains readable with lighting reduced; Surface/Reflection adds only a quiet
core response. The assets contain no FairSystem, RandomSystem, ShuffleSystem,
icon renderer, raster asset, or embedded ZiloPlayer behavior.

Run `validation/fair-infinity-production.html`,
`validation/random-spiral-production.html`, and
`validation/shuffle-symbol-family.html` for the 23 + 23 + 11 focused proofs.
The original production/family baseline remains green at 141/141.

The two compositions turned the earlier grouping pressure into concrete
repeated evidence: FAIR has 26 saved entries and RANDOM has 30. That earned the
small general seam now implemented.

### Compound composition / reusable placement

Cyclops Map's **Place Entity** tool now includes a registry-driven **Reusable
compositions** section for Mechanical Eye, FAIR Infinity, and RANDOM Spiral.
Place one and it creates the same ordinary child Entities at local offsets from
one named anchor. Clicking any child selects the mechanism; dragging it or
editing its Inspector position translates every child in one undoable action.
The Inspector still shows and edits the real selected child, so Surface, Light,
and other component authoring remain unchanged.

`CompoundRegistry.js` owns definitions (name, entity references, offsets).
`World.compounds` owns only placed arrangement metadata (instance id,
definition id, anchor, child ids). `MapSerializer` saves that metadata beside
the independently serialized children. No runtime system consumes a compound:
Scene, Motion, LightSystem, ReflectionSystem, Infinite Colour, and
CanvasRenderer continue to consume the ordinary children directly. V1 has no
nesting, inheritance, variants, override propagation, rotation, or scale.
Scene choice also remains a separate Map concern.

Run `validation/compound-composition.html` for the 50-check real-Map proof
across all three production mechanisms. Together with the unchanged 141-check
baseline, packaged validation is green at **191/191**. Exact same-anchor
Surface/entity layering remains the one observed authoring pressure point and
is still handled by the tiny saved Y offsets.

### ZiloPlayer — final product merge

Open `zilo.html`. It is the one shipping evolution of the original player,
not a second integration demo. The shipping document starts from the original
working DrawPlayer `index.html` structure itself, and `zilo-style.css` begins
with its original `styles.css` plus `folder.css`. The matte three-column
Library / Player / Shuffle Engine layout, control placement, responsive rules,
acid-lime restraint, and recessed display treatment are source-preserved rather
than recreated from memory. Scoped additions exist only for required Zilo
changes: RANDOM, honest VIBE, aspect-preserving projection, presentation, and
fullscreen.
The exact source location, hashes, preserved seams, and intentional diff are
recorded in `ORIGINAL-DRAWPLAYER-MIGRATION.md`.

The user-confirmed richer DrawPlayer centre display now ships from its real
source, preserved under `src/zilo/drawplayer-source/`. Its former monolithic
player head is excluded, so product behaviour still belongs to `ZiloLibrary`,
`ZiloShuffle`, `ZiloVibeContinuityMemory`, `ZiloProductMemory`, and `main.js`: duplicate-safe
file/folder/drop intake, search, playback, transport, volume, likes, history,
session continuity evidence, display on/off, traversal, preferences, and
fullscreen. There is one UI and one media element.

The recovered display owns the authoritative logical projection and its
unmigrated visual responsibilities. Its historical room vocabulary, reflective
sides, live geometry, movement, pointer response, audio analysis, source
phrases, FIELD / DEPTH / GEOMETRY, and input-focus controls are source-backed—
not recreated from a screenshot. Its supporting modules are copied
byte-for-byte from the confirmed source.

`ZiloCyclopsDisplay` is the Cyclops semantic/runtime owner during incremental
migration. `CanvasRenderer` produces the transparent, tile-free authored room,
selected mechanism, and migrated ceiling-point frame; the recovered renderer
places that finished output in its existing `WORLD_CONTENT` layer.
Compound/Scene/Motion/Eye/Light/Surface/Reflection/Particle ownership is
unchanged. This does not claim that the recovered display's large renderer has
already been rewritten into current Cyclops.

The existing DrawPlayer Web Audio graph now also publishes one cached,
read-only measured signal snapshot: bounded overall, low, mid, and high values
with explicit attack/release smoothing. It creates no additional analyser and
makes no musical inference. A small creation-local bridge translates four
selectively authored roles into Cyclops events: overall → ambient presence,
low → restrained Surface weight, mid → mechanism structure, and high → sparse
detail. Manaic routes them only to eligible existing Light/Influence,
Surface/Reflection, and Particle owners; FAIR/RANDOM reuse their distinct
Scene/Motion responses, while VIBE may give the Eye pupil a low-priority focus
beneath its persistent LOOK state. The twelve-entry inspection trace preserves
measurement → semantic response → receiver/winner provenance.

Track changes now conduct one short product-authored performance without a
TransitionSystem. Every genuine request records its reason and destination,
then moves through SETTLE → HANDOFF → ARRIVE while metadata and playback update
immediately. Natural completion preserves the active FAIR/RANDOM/VIBE selector;
direct selection, Next, and Previous stay explicit. Existing Scene/Motion gives
Infinity continuity and Spiral reform, the Eye performer supplies VIBE
BLINK/PUPIL acknowledgement, and EventBus/Manaic lets ordinary Light and
Surface/Reflection receivers answer. Two replaceable timers make rapid input
latest-request-wins. Autoplay arrival may wait briefly for the real `playing`
event, but is capped at 1.2 seconds and never delays or fabricates audio.
Transition inspection is bounded to twelve requests and is cleared on Stop.

FAIR selects from least-played eligible tracks; RANDOM makes an ordinary random
choice without immediate repetition. VIBE Continuity Memory v1 uses only
observed listening: completed or interrupted plays, session likes, genuine
successful previous→next playback, recent path, and small overall/low/mid/high
averages from audio that really played. A compact deterministic score is
inspectable per candidate. With insufficient evidence VIBE says so and follows
forward library order. Recent distinct tracks are withheld to prevent tight
repetition; neutral ties also follow order. Loading a file never counts as
playback. No mood, genre, BPM, key, emotion, external metadata, AI, or inferred
musical meaning exists.

The browser's successful `playing` event records traversal/history and starts a
listening observation. Departing before `ended` is a skip; the real `ended`
event is a completion. A rolling signature uses at most 256 genuine smoothed
samples per track. Decision, candidate, playback, and transition histories are
all bounded. The normal engine card shows one concise explanation; full
provenance remains available through `vibeMemory.getInspection()` and follows
the selected winner into Track Transition Performance. The Eye reuses its
existing LOOK/BLINK/PUPIL language only. Its factual per-track evidence may now
cross product restart through Zilo's versioned local memory; active playback,
pending departure, and prior selection winners remain session-only. It never
enters authored World or MapData.

VIBE Attention Performance v1 turns only genuine product activity into a small
Mechanical Eye vocabulary. IDLE is centred and settled; `playing` holds a calm
LISTENING look while the existing measured-audio pupil response remains free to
win its own channel. A VIBE request briefly looks left for CONSIDERING. At the
real transition handoff, observed evidence looks right for FOUND while an
honest fallback re-centres for UNCERTAIN; the existing close/open BLINK carries
HANDOFF and arrival. These are authored Eye bindings over the existing
LOOK/BLINK/PUPIL resolver and MotionClips, not cognition or a new Eye system.
Direct/Previous replacement, pause, mode change, and Stop clear unfinished cues
through the existing reset/retrigger semantics. The bounded Observation ring
preserves product cause → semantic input → winning channel/Motion provenance.

Zilo Living Display v2 is the first deliberately spatial creation over that
green product path. The existing Cyclops room is no longer withheld from the
transparent composition receptor: its ordinary backplane, side materials,
mechanism recess, rough reflective floor/threshold, structural fixtures, four
Lights, and one bounded emitter now arrive beside the selected compound as one
CanvasRenderer frame. Background, midground, and foreground are authored with
real placement and tiny Y offsets, not a new depth/layer stack. The source
display still owns its preserved logical frame and clip; its receptor now uses
ordinary source-over placement so dark Cyclops Surfaces can establish a recess.
It performs no material, Light, Reflection, Particle, Motion, or colour math.
Only the ambient source accepts broad audio presence, floor/threshold
reflections remain faint and rough, vertical sides avoid the horizontal
Reflection V0 image flip, and ambient motes are capped at 20 at 1.8/second.
FAIR, RANDOM, and VIBE retain the same compounds and performance semantics but
now share a physical mechanism home.

Zilo Session Flow v1 makes the whole listening session legible in the preserved
right panel. Recent shows the last genuine outcome; Now shows the one active
track and its frozen selection reason; Possible Next is explicitly a preview,
not a queue. FAIR may expose its least-played eligibility, RANDOM remains
unknown until the traversal happens, and VIBE names a likely candidate only
when existing observed continuity supports it. These read-only previews never
commit a choice, advance play counts, or add VIBE evidence.

Only the browser's real `playing`, `pause`, and `ended` signals establish
PLAYING, PAUSED, COMPLETED, and SKIPPED outcomes. Resume updates the same entry;
mode changes affect future choices without relabelling history. The product
owns a 30-entry bounded history plus current-session counters and inspection.
Local files/object URLs, media-element state, and current-session counters
remain transient. Bounded likes, factual playback outcomes, FAIR counts by
track identity, and VIBE evidence now join mode, presentation, volume, and
display preference in Zilo's versioned local product memory. The source-backed
display retains its pre-existing separate bounded visual cache. No product
memory enters World or MapData.
Sustained real-music use also moved the purely decorative mechanism cadence
from four seconds to a restrained 20 seconds; the authoritative measured-audio
path and semantic expressions are unchanged.

Zilo Presence Choreography v1 makes FAIR Infinity, RANDOM Spiral, and the VIBE
Mechanical Eye feel like three mechanisms installed in that one room. Their
ordinary compound anchors now form a restrained left balance cradle, right
turning cradle, and central observer cradle. Only the relevant mechanism is
normally Present; playback makes it focal, pause returns it to rest, and the
other two remain withheld through the existing generic Presentation response.

A mode change gives the incoming mechanism a 90 ms withheld arrival and keeps
the settling mechanism until 260 ms, producing a brief spatial handoff without
delaying product state or playback. Two replaceable timers plus a generation
token are the whole interruption model. A superseded arrival is explicitly
withheld and cannot return stale. When leaving VIBE, the Eye can use existing
LOOK focus-left/focus-right clips to acknowledge the FAIR or RANDOM home before
withdrawing. Light and Reflection continue to follow resolved Presentation;
Track Transition Performance remains a separate semantic event. The bounded
presence trace is runtime-only and Stop clears it completely.

Library Presence & Track Arrival v1 connects the preserved Library and Now
Playing area to that same room without redesigning either. Every local item is
AVAILABLE; the current item advances through genuine SELECTED, LOADED,
PLAYING, PAUSED, COMPLETED, or SKIPPED product truth. A pre-play rapid
replacement is REPLACED rather than falsely counted as a skip. The record keeps
the actual DIRECT/PREVIOUS/NEXT/FAIR/RANDOM/VIBE cause, session-history link,
existing VIBE decision id when applicable, and the authoritative measured path
only after genuine playback.

Selection and loading send distinct signals to the source-backed display and
use only a quiet relationship accent across the current Library row, Now
Playing, and physical display edge. Genuine `playing` alone sends an authored
arrival impulse through existing Manaic to the room's ambient Light and floor
Surface/Reflection; it adds no loading scene, particles, or fake audio response.
Existing starts/sample counts expose a truthful known-through-listening status
for inspection, but do not generate track colours, themes, artwork, metadata,
or inferred meaning. Import and search leave current playback untouched, and
empty Library state stays dormant. The product record is capped at 24 arrivals
and 16 phases per arrival and never enters MapData.

Zilo Direct Presence v1 lets the VIBE Mechanical Eye briefly notice a person at
the living display without turning the display into a mouse-controlled effect.
It reuses DrawPlayer's existing physical-pointer → contain-fit 987 × 610 logical
conversion, then the existing Cyclops Camera and semantic Eye LOOK channel.
Entry is delayed, tiny movement is ignored, reacquisition is cadence-bounded,
and the Eye settles by itself even while the pointer remains still. Existing
CONSIDERING/FOUND/UNCERTAIN meaning has higher LOOK priority; a track transition
clears pointer attention until its handoff settles. FAIR and RANDOM are
unchanged. The feature adds no cursor graphic, clicks, trails, particles,
environment pulse, alternate analyser, or authored state.

Inspection retains the latest display-local, logical, and world positions plus
the accepted semantic input and winning Eye response. Its 24-entry history and
two small timers are runtime-only and Stop clears them. The same mapper is used
at responsive and fullscreen sizes, so physical projection never changes the
logical meaning of a point.

ZiloPlayer Durable Memory & Resume v1 adds one versioned product boundary above
the current-media layer. It remembers explicit preferences, bounded track
descriptors, likes, genuine playback outcomes, FAIR play counts, and factual
VIBE evidence. Local identity remains the existing relative path/name + byte
size + modified-time tuple; title alone is never treated as identity. On
restart the playable Library is honestly empty, the audio source is absent,
and the living display is dormant. Zilo may name the last remembered track and
ask for re-import, but it cannot play until a real `File` produces a fresh
object URL. Exact re-import reconnects evidence and loads ready without
autoplay; similar names with different metadata remain unrelated.

The schema excludes `blob:` URLs, file handles, playback position, active audio
measurements, transitions, Eye winners, pointer presence, Manaic/Particle/Light
response, and runtime presentation. An unfinished genuine play becomes a
factual `INTERRUPTED` history outcome, not a false completion or resumable media
claim. Corrupt or unsupported data falls back safely, and the prior preference
key is adopted as a one-off compatibility input. The recovered display's
`drawplayer.zilo.v1` cache remains separately owned and unchanged.

Zilo Track Identity v1 adds a product-owned choice among eight restrained,
authored room responses. A collision-safe local track key deterministically
chooses left/right spatial balance. Until eight genuine measured samples exist,
the room stays in its neutral authored identity. Once sufficient evidence
exists, only the factual low/mid/high balance (or a near-balanced result)
selects the response family; no mood, genre, tempo, key, emotion, or other
musical meaning is inferred. The selected response uses ordinary Presentation
state, structured Infinite Colour influence, and existing Light/Surface/
Reflection rendering ownership. The outgoing identity clears at transition
SETTLE and the prepared incoming identity is presented only at ARRIVE.

Only the already-legitimate four-band evidence is durable. The stable seed,
authored response choice, active receivers, and winning presentation are
recomputed runtime state. Exact local re-import therefore restores the same
known identity, while a similar filename with different size/modified-time
metadata remains neutral and unrelated. Stop clears all identity presentation;
restart recomputes it from connected durable evidence without touching World or
MapData.

Zilo Environmental Memory v1 allows one genuinely played, sufficiently
measured outgoing track to leave a faint 1.8-second trace at transition SETTLE.
It reuses the eight authored Track Identity alternatives across three ordinary
Lights and two reflective Surfaces. Presentation owns the timed decay;
Infinite Colour, Light, Surface, Reflection, and CanvasRenderer retain their
normal ownership. Rapid replacement clears the prior named response, so one
trace is the hard capacity. The incoming track and its current identity always
remain authoritative, while Eye, particles, traversal, and raw measurements do
not linger. The 12-entry trace is transient and absent from both durable Zilo
memory and MapData.

Zilo AMBIENT Surround Reception v1 replaces the recovered DrawPlayer display's
shipping-time dynamic edge writer with one narrow product receptor. Cyclops
publishes only three resolved presentation hues, one clamped presence scalar,
active/settled state, and concise current mechanism / Track Identity /
Environmental Memory provenance. Zilo applies that result to the four existing
edge variables only in AMBIENT. It receives no World, entity list, compound
children, raw audio, Infinite Colour recipe, Light receiver list, or renderer
details, and performs no colour or lighting calculation.

CLEAN and DEPTH remove all dynamic receptor variables. AMBIENT publication is
limited to 180 ms and material changes, with 16-entry histories on both sides;
Stop settles to zero and clears transient state. Track transitions acquire no
second CSS timeline: as the resolved Cyclops world changes, the surround simply
receives it. Fullscreen uses the same faint resolved values in unused surrounding
space while leaving the 987 × 610 logical composition untouched. Four long real
stereo MP3s produced a restrained edge range around 0.030–0.041 versus the
historical direct value near 0.229.

DrawPlayer display → Cyclops Migration Proof v1 audits the recovered render
plan by visual responsibility and promotes exactly one overlapping role: the
embedded ceiling star/point-light field. Shipping now withholds the historical
52-point procedural field and uses four ordinary authored `ceiling-point`
entities with structured Infinite Colour, tiny Point Lights, and selective
high-detail response through the existing Manaic/Influence/Light path. The
query `?drawplayerReference=ceiling-stars` reverses those owners for direct A/B
comparison without persisting comparison state. The complete classification
and migration ledger lives in `ORIGINAL-DRAWPLAYER-MIGRATION.md`; every other
historical display responsibility remains untouched.

DrawPlayer Display Migration Pass 2 promotes exactly one further responsibility:
the floor/ceiling horizon bridge. Shipping no longer executes the historical
`drawHorizonBridge`; the existing authored `horizon-bridge` is now the sole
owner through ordinary Surface/renderable state, structured Infinite Colour,
one restrained Point Light, and selective measured-structure plus transition
responses resolved by Presentation, Manaic, LightSystem, and CanvasRenderer.
`?drawplayerReference=horizon-bridge` restores only the historical bridge while
withholding the Cyclops fixture for a mutually exclusive A/B comparison. It
does not persist. The room silhouette, 987 × 610 horizon placement, depth
relationship, AMBIENT restraint, and contain-fit fullscreen projection remain
coherent; all other historical display work remains source-owned.

DrawPlayer Display Migration Pass 3 promotes the isolated ambient-floor colour
field. Shipping no longer executes `drawAmbientFloorHue`; authored floor and
threshold presentation plus two restrained lower-flank Point Lights are the
single owner through existing Infinite Colour, Manaic, LightSystem, and
CanvasRenderer semantics. `?drawplayerReference=ambient-floor` restores only
the source-backed field while withholding the Cyclops receivers and sources.
Measured presence and track HANDOFF/ARRIVE meaning are proven without a new
renderer, event path, or persistent comparison state.

DrawPlayer Display Migration Pass 4 promotes exactly the isolated
logical-display edge-vibrance role. Shipping no longer executes
`drawEdgeVibrance`; the existing ceiling rail, side uprights, and threshold
line become the single authored enclosure owner through Presentation,
structured Infinite Colour, four restrained Point Lights, Manaic, LightSystem,
and CanvasRenderer. `?drawplayerReference=edge-vibrance` restores only the
historical layer while withholding those four Cyclops fixtures. Quiet and
AMBIENT-fullscreen A/B remain coherent; only broad measured presence may lift
the new owner, so no band-specific edge analyser or transition path was added.

DrawPlayer Display Migration Pass 5 re-audits the remaining ledger and
promotes exactly the ambient side-colour field. Shipping no longer executes
`drawAmbientSideHue`; the two existing side Surfaces and two invisible,
bounded upper-flank Point Lights are the single owner through Presentation,
structured Infinite Colour, Manaic, LightSystem, and CanvasRenderer.
`?drawplayerReference=side-ambience` restores only the source-backed field
while disabling/withholding those Cyclops contributions. Quiet and controlled
measured-presence A/B inspection preserve the broad left/right colour role and
room hierarchy with a slightly calmer result; no gradient renderer or new
foundation seam was added.

DrawPlayer Display Migration Pass 6 re-audits that reduced ledger and promotes
exactly the passive atmospheric enclosure. Shipping no longer executes
`drawPassiveMusicAtmosphere`; the existing ambient Light and bounded
`zilo-room-motes` Emitter now own the role through Presentation, Manaic,
LightSystem, ParticleSystem, structured Infinite Colour, and CanvasRenderer.
`?drawplayerReference=passive-atmosphere` restores only the historical layer
while withholding exactly those two entities. Direct quiet and
measured-presence A/B retains the room's passive depth, sparse motion, and mode
legibility with a slightly calmer Cyclops result. Three long stereo MP3s plus
the five-second PCM source prove direct transitions, seeking, natural
completion, all modes, AMBIENT fullscreen, and pause settling through the real
shipping file path. No entity, per-band renderer, analyser, or foundation
subsystem was added.

The adjacent opaque backdrop deliberately remains historical. The current
Cyclops output is one flattened transparent canvas composited after historical
foreground work, so using the existing opaque backplane there would overpaint
the source composition rather than sit beneath it. The migration ledger records
that as COUPLING pressure; Pass 6 does not invent a compositor to erase it.

DrawPlayer Display Migration Pass 7 re-audits the remaining ledger and attempts
exactly the historical particle field. Although the render-plan entry can be
switched independently, its visual role combines source-learned FIELD
participation, approach-camera depth projection, velocity-aligned point tails,
formation spread, and per-particle measured colour/scale. Existing Cyclops
emitters can author restrained world/screen particles, but cannot preserve that
specific source-backed contract without adding particle/projection semantics
and a bridge back to the historical composition decision. Substituting the
ambient motes or detail glints would reduce DrawPlayer's richness without
meaningfully reducing the two-runtime bridge. Pass 7 therefore migrates
nothing, leaves `drawParticleField` as the single production owner, and records
the current migration frontier instead of inventing architecture.

The logical display remains exactly 987 × 610 while its physical canvas pixels
adapt to device and performance conditions. Window growth and fullscreen
change only the surrounding CLEAN/DEPTH/AMBIENT presentation; they do not
rewrite the authored logical composition. Run
`validation/ziloplayer-integration.html` for its 295-check source-provenance,
ownership, product,
library, playback-event, rendering, reload, and lifecycle proof. With the
DrawPlayer Mark I, Mark II, Move Network v1, Maintenance Vignette and
Two-Station Spatial Continuity, Ordinary Cargo Handoff, Workshop Hoist Handoff,
Ordinary Workshop Process, Downstream Delivery and Recipient Release / Outflow
creation gates plus Outflow Pickup / Third-Mechanism Transfer v1, Processed
Cargo Installation / Machine Activation v1, Open Gate Traversal v1 and
Far-Side Maintenance / Delivery v1 and Calibrated Sample Return v1, the 1277
non-Zilo checks and 295 Zilo checks are green: current executable validation
is **1572/1572**.
`validation/all.html` runs every assertion-bearing browser suite
sequentially from one page.

### DrawPlayer Mark I — creation before character architecture

`src/content/seed/drawplayer-mark-i.map.json` is a real saved Cyclops creation:
18 ordinary mechanical body-part entities collected into one reusable
composition, 22 portable Motion clips, eight Scene events, restrained
structured Infinite Colour, one Surface core, one heart Point Light, and one
small independent stage environment. It performs NEUTRAL, ATTENTION, STEP
LEFT, STEP RIGHT, REACH and CROUCH, including the two complete chains Neutral
→ Step Left → Reach → Neutral and Neutral → Crouch → Step Right → Neutral.

The character adds no renderer, skeleton, transform hierarchy, IK, animation
graph, blend tree, controller or Move Network. Compound owns arrangement,
Scene conducts, existing Motion owns each part's performance, and the ordinary
Surface/Light/Particle owners remain independent. One restrained footfall is
authored as Scene → Manaic → existing environmental receivers; Manaic retains
all Impulse/propagation/provenance ownership. The Scene event chooser stays
available in PLAY as transient preview state while authored fields stay
locked, allowing real movement chains to be watched without a sequencer.

Focused validation is **52/52**, covering body structure, whole/part
authoring, undo/redo, save/reload, every pose/move, both chains, bounded
provenance, environmental participation, byte-identical STOP and clean
restart. Creation pressure and non-promoted ideas are recorded in
`DRAWPLAYER-CREATION-PRESSURE-LEDGER.md`.

### DrawPlayer Mark II — locomotion before Move Network

`src/content/seed/drawplayer-mark-ii.map.json` evolves the same reusable
18-part body through the real Motion → Map adoption → Scene authoring path. It
adds 18 portable clips: a quiet IDLE loop, five coordinated clips for each of
WALK FORWARD and WALK BACKWARD, three clips for each bounded left/right pivot,
and one all-part STOP settle. The saved creation now contains 40 clips, 14
Scene events and 398 keyframes.

Repeated gait, forward/backward direction, lateral steps, turns, stopping,
reach/crouch after movement and aggressive mid-performance interruption run
through existing per-entity `transient` replacement. Alternating left/right
footfalls reuse the already-promoted Scene → Manaic route. No character
controller, pathfinding, skeleton, parent transform, IK, blend stack, retained
orientation owner or Move Network was added.

Visual dogfood distinguishes deterministic correctness from quality. A
settled IDLE → WALK and an uninterrupted repeating gait are clean; WALK → STOP
and WALK → REACH are workable; a mid-gait CROUCH, mid-turn reversal and
mid-action STEP are rough because incoming clips begin from authored neutral,
not the currently sampled pose. ENTRY/ACTION/EXIT remains useful for bounded
moves, while gait needs a looping phase and explicit continuation requests.

Focused validation is **49/49** and the complete suite is **890/890**. Mark I
plus Mark II now earn a future, narrow Move Network v1 move-link/availability
experiment; this pass deliberately does not implement it. Compatibility,
recurrence and the 196-keyframe Mark II authoring cost are recorded in
`DRAWPLAYER-CREATION-PRESSURE-LEDGER.md`.

### DrawPlayer Move Network v1 — linked availability, not choreography automation

`drawplayer-mark-ii.map.json` now authors one named network around the same
eleven ordinary semantic moves: IDLE, WALK FORWARD/BACKWARD, STEP LEFT/RIGHT,
TURN LEFT/RIGHT, STOP, REACH, CROUCH and ATTENTION. Each Move points to its
existing Scene event and may observe one existing Motion clip for the
qualitative phase ENTERING, ACTIVE, EXITING or COMPLETE. Explicit Links describe
CLEAN, WORKABLE, ROUGH or INVALID availability, with phase overrides only where
the watched Mark II performance justified them.

The Map's compact **Move Network · Choreography Web** authors identity, subject,
moves, links and manually advanced saved routes through the normal undo/redo and
save/reload path. In PLAY it shows current move/phase and only lets the author
request an available outgoing move. INVALID requests are rejected before Scene;
accepted moves remain normal Scene events performed by normal Motion. The
network has no renderer, second playhead, scheduler, keyframes, automatic route
search, blend calculation, controller or movement truth.

The Mark II proof carries 61 links and one saved five-step manual route. WALK
remains the existing looping performance; route advancement and every branch
are explicit author actions. Runtime move/phase/route cursor and the bounded
24-entry provenance history do not enter MapData. STOP discards them and
restores byte-identical authored truth.

Focused validation is **45/45** and the complete suite is **935/935**. The seam
reduces manual availability recall and phase-meaning ambiguity. It does not
solve visual snapping, phase-continuous replacement, blending, retained
orientation, repeated keyframe cost, automatic sequencing, scoring, Influencer
or mood. The next evidence should be a real short Mark II interaction vignette
performed through this network before any Move Network v2 proposal.

### DrawPlayer Mark II Maintenance / Interaction Vignette v1

`src/content/seed/drawplayerMaintenanceVignette.js` builds the requested real
creation from canonical Mark II without mutating that source MapData. The
vignette replaces the old test campfire with one ordinary three-child reusable
maintenance console: a Surface body, Point Light status control and Surface
plinth. Mark II travels 48px to it, stops, turns, reaches the real status
position, performs exactly one `drawplayer.operate` semantic, then turns,
returns and settles.

The saved `maintenance-console-round-trip` route is a ten-item list of Move
IDs only. Each advance and the operation are explicit author actions; there is
no scheduler, path search, steering or AI. Move Network owns availability,
Scene conducts accepted requests, Motion owns bounded performance, and the
console responds through one target-positioned Manaic Impulse delivered to its
existing Light and Surface receivers. The route and response are inspectable
end to end.

The character's travel is intentionally presentation-only. A held `ambient`
Motion offset carries the ordinary body parts while gait/turn/reach continue in
the existing `transient` slot. Scene now preserves Presentation's already-
supported final-sample `hold` flag, and the Scene form exposes the existing two
base slots plus that flag. No new motion layer or blend rule was created, and
World position/orientation are not falsely mutated. That honesty also exposes
the main remaining pressure: an early STOP replaces gait but does not cancel
the independent travel carrier.

Focused validation is **43/43** and covers the ordinary target, target editing,
undo/redo, Scene slot/hold authoring, save/reload, manual route traversal,
physical reach alignment, one operation and Light/Surface response,
interruption/rejection cases, bounded provenance, byte-identical STOP and clean
restart. Complete validation is **978/978**. Numeric scoring, general blending,
automatic route scheduling, persistent orientation and generalized interaction
conditions all remain unpromoted; the evidence is classified in
`DRAWPLAYER-CREATION-PRESSURE-LEDGER.md`.

### DrawPlayer Mark II Two-Station Spatial Continuity v1

`src/content/seed/drawplayerTwoStationVignette.js` builds the next real
creation from canonical Mark II: origin → Station A → explicit operation A →
Station B → explicit operation B → centre settle. A and B are ordinary,
independently styled three-part Compound compositions, 320px apart. Their
responses remain one Scene cause routed through Manaic to the local existing
Light and Surface receivers.

The second destination and early STOP/resume proved the held Presentation
carrier alone insufficient. `SpatialCommitSystem` is the smallest promoted
seam: on an explicit Scene response it samples one existing Motion slot,
rebases that slot so the image does not move twice, and adds the sampled
translation to the disposable Play World's ordinary entity positions. Motion
still owns the clip and playhead; Presentation still owns the live sample;
World owns current runtime position. The commit path has no independent clock,
destination, velocity, facing, controller, route, navigation or physics.
Authored starting position remains unchanged and STOP still discards the whole
runtime clone.

The saved route is still only fifteen Move IDs and every step is manual. Move
Network observes the existing Motion phase and rejects unavailable requests;
it now correctly treats a paused carrier as resumable but not currently
moving. Right-turn/right-hand interaction at A and left-turn/left-hand
interaction at B provide meaningful opposite-facing visual evidence without
promoting persistent orientation truth.

Focused validation is **51/51**. It covers two-station authoring, undo/redo,
save/reload, authored/current/presented position inspection, early STOP and
resume to both destinations, ATTENTION, reverse/early-operation rejection,
turn interruption, local Manaic receiver provenance, a third relative travel,
generality on an ordinary Surface entity, clean restart and byte-identical
STOP. Complete validation is **1029/1029**.

### Ordinary Cargo Handoff v1 — Spatial Commit generality proof

`src/content/seed/cargoHandoffVignette.js` authors a reusable three-part
mechanical cargo module and ordinary SOURCE, CHECKPOINT and DESTINATION
stations. The same cargo travels horizontally to the checkpoint, then
vertically to the destination through two existing Motion clips. Early STOP
and same-playhead resume are exercised on both legs.

This creation adds no runtime architecture. Scene conducts explicit release,
travel, stop and handoff events; Presentation owns the live relative sample;
the existing `SpatialCommitSystem` rebases it into the disposable runtime
World; Manaic delivers each station acknowledgement to its local existing
Light and Surface owners. A shared content-authored tag addresses the ordinary
cargo children as one response group, so no Compound targeting, cargo
controller, Move Network, destination, route, physics, rotation or scale seam
was required.

Focused validation is **40/40** and the complete suite is **1069/1069**.
Authored, current World and presented positions remain inspectably distinct;
STOP and restart restore the saved MapData byte-identically. This supplies the
non-character evidence needed to classify Spatial Commit as general Cyclops
runtime language rather than a DrawPlayer mechanism.

### Workshop Hoist Handoff v1 — temporary translation relationship

`src/content/seed/workshopHoistVignette.js` creates two independent ordinary
mechanisms and reuses the mechanical cargo vocabulary. Hoist A is a five-part
horizontal gantry; Hoist B is a six-part vertical receiving lift. Three
ordinary station areas use the existing Surface/Reflection, Point Light,
Infinite Colour, Manaic and Particle systems to make pickup, transfer and
placement readable without obscuring the spatial proof.

Creation exposed one blocking limitation in the previous language. A cargo
entity could be committed after its own Motion, but remaining carried by a
different ordinary entity required manually copying that carrier's live
Motion displacement onto every cargo child. `SpatialCommitSystem` now owns the
smallest general answer: an explicit, transient, translation-only follow
relationship. It samples the carrier's existing Motion slot relative to the
moment of pickup, asks Presentation to compose only the resolved offset, and
commits that delta into the follower's runtime World position whenever the
carrier commits or the follower is released.

Scene authors `establish-translation-follow` and
`release-translation-follow` alongside the existing
`commit-motion-translation`. A follower must be released before a different
carrier can accept it, so transfer is observable and deterministic. Motion and
rendering ownership never transfer; children remain ordinary entities;
matching Compound anchors advance once; Stop clears every relation and the
authored MapData stays byte-identical.

Focused validation is **55/55** and the complete suite is **1124/1124**. It
includes release after partial travel, both interruption/resume cycles, old
carrier movement after transfer, new carrier movement after final release,
one persistent cargo identity, cumulative horizontal-plus-vertical World
position, bounded provenance, real Scene-form undo/redo, save/reload and clean
restart. This earns only temporary moves-with/translation inheritance.
Rotation inheritance, scale inheritance, persistent parent hierarchy and
sockets/grips remain explicitly unearned.

### Ordinary Workshop Process v1 — cargo calibration

`src/content/seed/workshopProcessVignette.js` continues the released cargo
from the two-hoist workshop into a restrained calibration process. One
five-part reusable scanner Compound engages and traverses the stationary cargo,
can be interrupted and resumed at the same Motion playhead, completes a held
structured-colour/brightness/scale response on the same three cargo entities,
then returns to neutral.

The process is ordinary Cyclops composition. Scene conducts explicit begin,
apply, interrupt, complete and release semantics. Motion owns scanner action
and the held cargo response; Spatial Commit rebases only the scanner's own
translation; Manaic routes the genuine process cause; existing Light,
Surface/Reflection and a four-particle definition make the interaction locally
readable. The process never establishes a moves-with relationship and adds no
process, crafting, manufacturing, constraint or object-capability runtime.

The calibrated result is deliberately disposable PLAY presentation. Cargo ids
and current World position do not change at completion, old hoists remain
independent, and no result/playhead/provenance enters MapData. STOP restores the
authored workshop byte-identically and a fresh PLAY begins with the original
cargo and scanner state.

Focused validation is **46/46** and the complete 30-page suite is
**1170/1170**. The real visible Map path was watched through delivery, begin,
apply, interrupt/resume, complete, release and STOP. Existing language was
sufficient; no new semantic seam was earned.

### Downstream Delivery v1 — processed cargo recipient

`src/content/seed/downstreamDeliveryVignette.js` carries the exact calibrated
cargo from the process station to one ordinary six-part docking cradle. The
held calibration response remains in Presentation's existing `ambient` slot;
the cargo's new translation uses the existing `transient` slot. Because
Spatial Commit explicitly samples and rebases only that slot, a midway
interrupt commits truthful World position and resumes the same travel playhead
without touching brightness, scale, structured colour or cargo identity.

Scene conducts four explicit meanings: travel, interrupt, arrive, and
recipient accept. Arrival only commits position. It does not infer intent from
proximity and produces no recipient expression. Explicit acceptance performs
one restrained cradle Motion and routes one Manaic cause to the recipient's
existing Point Light and Surface receivers. The cargo stays present and
unchanged; there is no inventory, containment, consumption, capability,
recipient or attachment owner.

Focused validation is **45/45** and the complete 31-page suite is
**1215/1215**. The real Map creation was watched through the complete earlier
hoist and process, downstream travel, interruption/resume, quiet arrival,
explicit acceptance and STOP. The process result, travel position, acceptance
history and receiver expression remain runtime-only; STOP and fresh PLAY
restore authored bytes exactly.

### Recipient Release / Outflow v1 — accepted is not owned

`src/content/seed/recipientReleaseOutflowVignette.js` continues that exact
accepted cargo again. `downstream.recipient.release` plays one bounded settle
on the ordinary cradle but creates no owner, parent, holder or containment
truth. The cargo remains stationary, present and calibrated while the
recipient moves independently in presentation.

`downstream.cargo.outflow` then replaces only the completed cargo
`transient` clip and carries the same body/band/core entities predominantly
upward to a neutral existing Surface/Point Light staging pad. Interruption
commits the exact visible translation, pauses one playhead, and the same event
resumes it without reset. The held calibration response stays in `ambient`
through release, travel and arrival.

Focused validation is **47/47** and the complete 32-page suite is
**1262/1262**. Real Map authoring, save/reload, the full upstream lifecycle,
release, recipient independence, interrupted outflow, provenance, byte-
identical STOP and clean restart are green. No new runtime seam was earned.

### Outflow Pickup / Third-Mechanism Transfer v1 — relationship re-entry

`src/content/seed/outflowThirdMechanismVignette.js` introduces one new
seven-part teal service sled built from ordinary definitions in
`src/content/outflowTransferSledContent.js`. It begins elsewhere, approaches
the staging pad under its own Motion, and commits beside the stationary cargo.
Arrival has no pickup side effect.

Explicit `outflow.sled.pickup` establishes the already-earned translation-
only follow from the same cargo children to the sled deck. The relationship's
sampled baseline is zero, so cargo neither teleports nor loses its local
offset. Carry Motion remains owned by the sled; the cargo keeps its held
calibration response and receives only Spatial Commit's resolved translation.

Interruption advances carrier and cargo World positions exactly once and
resumes the same carrier playhead. Explicit release removes every relation
before the empty sled departs; the cargo remains independently placed on the
ordinary destination Surface. Focused validation is **60/60** and the complete
33-page suite is **1322/1322**, with full authoring, reload, provenance,
byte-identical STOP and clean restart green. No new runtime seam was earned.

### Processed Cargo Installation / Machine Activation v1 — useful consequence

`src/content/seed/processedCargoInstallationVignette.js` continues the exact
same calibrated cargo into one ordinary destination machine and an independent
access gate built from definitions in
`src/content/installationMachineContent.js`. Existing Move Network
availability requires a completed positioning Move before the explicit
`machine.install` Scene cause can be accepted; premature requests are
inspectably rejected.

Install conducts ordinary Motion and Manaic responses. The actuator moves,
local Light/Surface/Particle receivers answer, and the separate access gate
opens as a useful world result. Interruption commits and resumes the same
playheads. Explicit removal closes the gate and returns the same cargo to its
prior World position; cargo stays independent and can be reinstalled without a
socket, parent, ownership transfer or moves-with relationship.

Focused validation is **68/68** and the complete 34-page suite is
**1390/1390**, including real authoring, save/reload, full upstream continuity,
premature rejection, activation interruption, remove/reinstall, provenance,
byte-identical STOP and clean restart. No new runtime seam was earned.

### Open Gate Traversal v1 — useful consequence changes availability

`src/content/seed/openGateTraversalVignette.js` extends that exact authored
world with one independent seven-part inspection trolley. Its Compound owns
only local arrangement; each constituent remains an ordinary Cyclops entity.
The access gate starts closed, and the Move Network exposes only the honest
closed-gate wait plus cargo positioning. A crossing request has no valid link
until the real cargo has been positioned and explicitly installed.

The resulting open passage is not a collision or navigation simulation. It is
one finite authored semantic progression expressed through existing Move
links. Scene owns the causes, Motion owns the crossing performance, and
Spatial Commit owns the trolley's disposable current World position. A
halfway interruption commits the visible translation exactly once and the
same event resumes the same playhead before final arrival on the far side.

Removing the cargo closes the gate and leaves the traveller beyond it; the
network again has no traversal link. Repositioning and reinstalling the same
cargo reopens the passage and permits a return journey. No gate state,
condition result, playhead, current position or route history enters MapData.

Focused validation is **59/59** and the complete 35-page suite is
**1449/1449**, zero failures; ZiloPlayer remains **295/295**. The visible Map
sequence was watched through the full upstream chain, crossing, close/reblock,
reinstall/reopen, return and Edit/STOP. Existing language was sufficient; no
new runtime seam was earned.

### Far-Side Maintenance / Delivery v1 — access enables useful work

`src/content/seed/farSideMaintenanceVignette.js` extends the exact gate and
trolley world with one ordinary calibration relay. Its nine constituent
entities remain normal Cyclops content: six restrained mechanical parts, a
Surface service bed and a Point Light arranged by one Compound. The target is
present but dormant at PLAY start; it owns no Maintenance, Objective,
Capability or Area behaviour.

The only route to the relay uses the complete real cause: the same processed
cargo is positioned and installed, the existing controller opens the existing
gate, and the inspection trolley crosses. After cargo removal closes the gate
behind it, the trolley begins its new approach from the far-side World position
already committed by Spatial Commit. Arrival does not calibrate anything.
Explicit `far-side.service` starts the relay's authored `ambient` Motion and one
Manaic impulse; Light, Surface/Reflection and Particles answer independently.

Approach and work both survive explicit interruption and resume through the
existing named Motion slots. Service resume does not repeat the Manaic cause.
The local job remains possible with the gate closed, but departure leaves the
trolley waiting at a legitimately unavailable return. Repositioning and
reinstalling the exact cargo reopens the same gate and restores the existing
return Move.

Focused validation is **63/63** and the complete 36-page suite at that milestone was
**1512/1512**, zero failures; ZiloPlayer remains **295/295**. It covers real
Map authoring, undo/redo, save/reload, the full upstream cargo path, gate/open/
cross/work/reblock/reopen/return, bounded provenance, fresh PLAY and byte-
identical STOP. The full visible sequence was watched and left in Edit/STOP.
Existing Cyclops composition remained sufficient; no new runtime seam was
earned.

### Calibrated Sample Return v1 — work produces an ordinary world thing

`src/content/seed/calibratedSampleReturnVignette.js` extends the exact far-
side world with one authored three-part calibrated sample Compound. The body,
polished Surface shell and small Point Light core retain ordinary entity and
domain ownership. The sample begins PLAY under a looping authored
`visible:false` ambient Motion: its stable World identity exists once, but it
is not presented or available to the Move progression before work succeeds.

The original cargo opens the original gate, the existing trolley crosses and
the gate closes, then explicit relay service begins. Interruption leaves the
sample withheld. Successful completion replaces withholding with a short
release Motion. Repeating completion can repeat that expression but cannot
duplicate the sample because there is no runtime creation path.

Explicit pickup establishes existing translation-follow relationships from
the sample parts to the trolley. The trolley carries that same identity back
to the closed gate, waits for the real cargo/controller to reopen it, and can
be interrupted/resumed while crossing without spatial drift. Arrival beside
the existing workshop receiver is not acceptance; only explicit handoff
releases the relations and conducts receiver Motion plus one Manaic cause to
the receiver's existing Light and Surface/Reflection owners. The sample
remains present after handoff.

Focused validation is **60/60** and the complete 37-page suite is
**1572/1572**, zero failures; ZiloPlayer remains **295/295**. It covers Map
selection and compound movement, Inspector authoring, undo/redo, save/reload,
initial withholding, service interruption/resume, exactly-one release,
pickup/follow, closed-gate rejection, genuine reopen, carried interruption/
Spatial Commit/resume, explicit acceptance, domain provenance, clean restart
and byte-identical STOP. No runtime seam was earned.

### DrawPlayer Mark III — two hands as ordinary participants

The next creation reuses the exact 18-part mechanical body in a compact
workshop task. After approaching one ordinary three-part calibration beam, the
genuine right hand establishes the one existing translation-follow relation.
The genuine left hand braces the other collar through ordinary authored Motion.
The body carries the beam, survives interruption/resume, aligns it between an
ordinary fixture's jaws, releases the left hand, performs a small final
adjustment, explicitly seats the beam, releases the right hand and walks away.

Cyclops does not contain a two-hand, grip, socket, alignment, IK or constraint
system. A direct attempt to give the same beam a second live carrier is rejected
by the existing one-follower/one-carrier rule, preventing double translation.
The left hand is still a meaningful visible participant; it simply is not a
second mathematical owner. Explicit seat remains distinct from position and
conducts the ordinary Scene → Manaic → target Light/Surface/Reflection/Particle
path.

Focused validation is **67/67** and the complete 39-page browser suite is
**1720/1720**, zero failures. The real Map path covers authoring, whole-beam
movement, undo/redo, save/reload, interruption before/after both participants,
carry/alignment interruption, sequential release, independent walk-away, real
STOP during carry, clean restart and byte-identical authored restoration. No
new runtime seam was earned.

### Installed Beam → Machine Consequence v1 — the ordinary part matters

`src/content/seed/installedBeamMachineConsequenceVignette.js` extends that
exact saved creation. It retains every beam and fixture identity, then places
one ordinary calibration press and one ordinary access barrier. Before the
beam is seated, `workshop.machine.operate` has no valid Move link and is
inspectably rejected. Position is still insufficient: only the canonical
explicit `workshop.alignment.seat` cause, followed by the existing right-hand
release, makes operation available.

Operation lowers the press ram and raises the separate barrier by 78 pixels,
opening visibly useful access. Scene conducts; existing Motion owns the two
performances; Spatial Commit owns their disposable current positions; Manaic
delivers the same explicit cause to independent Light, Surface/Reflection and
restrained Particle receivers. The beam and DrawPlayer remain ordinary and
independent once the hand relationship is released.

The creation also interrupts/commits/resumes the machine performance, then
reacquires and removes the same beam. Removal resets the ram/barrier and makes
operation unavailable again. Returning and explicitly seating that same beam
restores operation without a clone, hidden one-shot, installed-component
record or persistent machine state. Focused validation is **75/75** and the
complete 40-page suite is **1795/1795**, zero failures. The real Map path
covers authoring, undo/redo, save/reload, the complete semantic chain, bounded
provenance, byte-identical STOP and clean restart. No runtime seam was earned.
Optional interruption links remain available outside the saved complete route;
the route itself contains only completion-valid steps so it plays continuously.

### Installed-Beam Access → Downstream Task v1 — the world uses the consequence

`src/content/seed/installedBeamDownstreamTaskVignette.js` extends the exact
installed-beam world again. It reuses the existing seven-part inspection
trolley as an unrelated ordinary participant and the existing nine-part
calibration-relay construction as a useful target beyond the real access
barrier. Neither receives DrawPlayer identity or privileged runtime help.

At PLAY start, crossing and relay work are rejected. The existing DrawPlayer
must acquire, align, explicitly seat and release the same beam; the existing
press must then be explicitly operated and its real barrier travel committed.
Only that finite authored chain exposes the trolley crossing. Motion owns its
travel, Spatial Commit owns its current runtime position, and interruption/
resume uses the same retained-playhead contract already proven elsewhere.

After the trolley arrives far-side, DrawPlayer removes the same beam and the
barrier closes. The trolley stays at the coordinates it legitimately reached
and may approach the local relay. Arrival remains distinct from intent; only
an explicit calibration request conducts relay Motion and a restrained Manaic
cause to independent Light, Surface/Reflection and Particle receivers.

Focused validation is **91/91** and the complete 41-page suite is
**1886/1886**, zero failures, including ZiloPlayer **295/295**. The real Map
path covers Compound placement, Scene editing, undo/redo, save/reload, the full
cause chain, interruption/resume, bounded provenance, byte-identical STOP and
clean restart. No engine seam was earned. Return/reseat was intentionally not
added: the useful proof ends with the participant legitimately isolated on the
far side and able to complete local work.

Particle V0 and the later foundation gates are already included in the
non-Zilo checks above. See `CYCLOPS-FOUNDATION-EXECUTION.md` for their audited
execution order and recovery record; their smaller milestone totals remain
historical checkpoints, not the current total.

### Reflection System V0 — planar current-world promotion

The canonical foundation audit found that the original local Surface echo was
useful but not yet a true planar world reflection. An ordinary Surface can now
opt into **Planar world reflection** in the existing Inspector. That authored
boolean follows normal undo/redo and save/reload; the Surface's current top
edge supplies the horizontal plane.

At runtime `ReflectionSystem` derives one transient reflected Camera from the
current primary Camera and Surface. `CanvasRenderer` renders the same current
World at the same presentation moment through its normal world path into one
bounded offscreen target, then clips it into the Surface's normal depth-sorted
material contribution. The pass reads current Motion, Light, structured
Infinite Colour material state, and the same live Particle pool. It does not
clone entities, advance simulation, reflect screen-space UI, or recurse.

V0 is deliberately small: one deterministic active planar Surface, one-sided
horizontal planes, a 1024×768 target ceiling, no reflection-of-reflection, and
a base-Surface fallback when a target is unavailable. ReflectionSystem owns
interpretation/provenance; CanvasRenderer owns the transient target and pixels;
the editor owns only authored state. Stop releases all derived resources.

`validation/reflection-v0.html` proves the complete author → undo/redo → save
→ reload → Play → current-world response → ZiloPlayer parity → Stop path with
24/24 checks. With Particle V0 and the prior packaged suite, current validation
is green at **268/268**.

### Manaic V0 — optional environmental Impulse orchestration

The first Manaic slice uses a real event already earned by play: completing
the existing Mine interaction emits `world:impact` with position, normalized
direction, magnitude, source, target, and interaction context. That event is
valid when no Manaic rules exist. A map may optionally bind it to one compact
Impact profile; Manaic derives a bounded spatial Impulse, queries the current
World, applies linear distance attenuation, and asks only explicit response
capabilities to express it.

Manaic does not render, spawn particles, change authored Light values, or own
response lifetime. ParticleSystem creates a temporary effective burst with
speed/direction modulation while leaving the authored definition untouched.
LightSystem owns one decaying, replace-on-retrigger overlay over a Point
Light's unchanged base. Reflection has no Manaic response: because it already
renders the current World, it naturally shows the resulting Particle and
Light expression.

Cyclops Map exposes only the real V0 rules plus Point Light opt-in/strength/
lifetime. Preview is explicitly labelled and never fakes an ImpactEvent.
Rules and response capabilities use normal undo/redo and MapData persistence;
Impulses and active responses do not serialize. The same ManaicSystem,
ParticleSystem, and LightSystem are composed in Play, the standalone runtime,
Living Scene, and ZiloPlayer.

`validation/manaic-v0.html` proves the full real path in 34 checks, including
failure isolation, provenance, Zilo parity, legacy-content opt-out, and byte-
identical Stop. Particle V0 remains 21/21, Reflection V0 remains 24/24, and the
prior 223/223 package remains green: current validation is **302/302**.

### Surface Response V0 — temporary material expression

An ordinary Surface may now explicitly opt into one `impact` response over
its existing `reflectivity` scalar. Manaic only delivers the Impulse and local
strength. The existing combined Surface/Reflection owner validates the
property, owns the temporary contribution and its decay, and resolves the
current material result; CanvasRenderer still only draws that result. There is
no new Surface system and no fake emission feature.

The authored base remains live throughout the response. The expressed value
is recomputed as current base plus current temporary contribution, clamped by
the Surface domain. Editing the base during a response is immediately visible;
expiry removes the contribution and never writes a stored value back. Runtime
state is per entity even when several entities share one SurfaceDefinition.

Cyclops Map exposes enabled, peak contribution, and duration through normal
undo/redo and persistence, plus a read-only live `base + temporary =
expressed` trace. Active contribution age/value never serialize. The same
ReflectionSystem path runs in editor preview, Play, standalone/Living Scene,
and ZiloPlayer, and planar reflection consumes the current expressed material
without a second update.

`validation/surface-response-v0.html` proves this real path in 25 checks.
Together with the still-green Manaic, Reflection, Particle, and prior packaged
gates, current validation is **327/327**.

### Influence V0 — earned scalar extraction

Light and Surface independently proved the same non-destructive resolution
shape, so Cyclops now has one small shared runtime scalar mechanism:

`current authored base + identified active contributions → generic result`

`ScalarInfluenceTarget` stores contributions by runtime identity and resolves
them additively in stable id order. Removing one does not disturb another;
zero contributions reveals the current base; invalid values are rejected;
signed contributions are allowed. The base is supplied fresh on every read,
so nothing captures an old property for later restoration.

The resolver has no domain vocabulary or clock. Light still owns intensity
meaning, pulse timing/colour, retriggering, and its final non-negative result.
Surface still owns reflectivity meaning, response timing/retriggering, and its
[0,1] clamp. Their Inspector traces show base, active contributions, generic
result, final domain result, count, and remaining domain-owned lifetime. There
is no generic Influence authoring panel and no runtime contribution persists.

`validation/influence-v0.html` proves the extraction and real Map/Play/Zilo
paths in 22 checks. All prior gates remain green: **349/349** total.

### Manaic Propagation V0 — time-of-flight delivery

An existing Manaic profile may now keep instant delivery (the default for all
legacy content) or author a bounded propagating delivery speed. A propagating
Impulse survives across render updates and derives a simple radial wavefront
from elapsed runtime time. It changes only when environmental response APIs
are called; it never delays or changes the source event itself.

For the static-receiver V0 proof, Manaic snapshots safe receiver identities
and arrival distances at creation, then resolves each receiver's current
capability/configuration when the wavefront arrives. Deleted, disabled, or
failing receivers are skipped without stopping the wave. Delivery happens at
most once, uses the existing linear distance falloff, and keeps speed separate
from strength.

Up to 16 propagating Impulses may coexist. Overflow deterministically drops
the new propagation instance without altering source truth. Light and Surface
own overlapping responses through their existing Influence targets;
ParticleSystem owns particle overlap and capacity. Reflection only observes
the current world result and never advances Manaic.

Cyclops Map adds only delivery mode and speed to its existing Manaic panel.
Its live trace and dashed wavefront/receiver marks are editor-only debug
information rendered by CanvasRenderer; neither becomes saved content or
ZiloPlayer product expression. MapData carries authored rules only. Play,
standalone, Living Scene, and ZiloPlayer tick the same Manaic owner before the
response domains, and Stop clears every pending arrival.

`validation/manaic-propagation-v0.html` proves the complete real path in 33
checks. All prior gates remain green: **382/382** total.

### Movement Source V0 — commit belongs to Movement

A direct semantic move may now request one `movement:committed` occurrence.
The existing `MovementSystem` publishes it only after position really changed
and the destination was accepted. Input, Intent, zero-distance requests,
blocked/cancelled movement, and movement used only to approach an interaction
do not claim a commit. The event remains valid with no Manaic listener.

Map's existing Manaic source selector can bind this commit to the same ordinary
Impulse profile. That adds no Particle, Light, Surface, Audio, or camera
property to movement: Manaic translates, the response systems perform, and F3
can trace the bounded Movement → event → profile → Impulse chain.
`validation/movement-source-v0.html` proves 24 behaviours; all prior gates
remain green at **406/406**.

### Reactive World Compound Proof V0 — one cause, independent owners

`src/content/seed/reactive-world-compound-v0.map.json` is a normal Map
authoring result, not an integration script. It combines the existing
Mechanical Eye composition, two Point Lights, independent responsive
Surfaces, one authored Particle burst, and one planar Dark Mirror. A real
movement commit starts one bounded propagating Impulse; near and far receivers
answer in order through their own owners, and Reflection observes the current
world without advancing it.

F3 now includes the Movement commit at the head of the provenance chain. Play
Stop also invokes every existing reset seam before discarding its runtime
clone, making the absence of late wave/particle/influence/reflection state
explicit. `validation/reactive-world-compound-v0.html` proves the complete
author → undo/redo → save/reload → Play → failure isolation → Stop → Zilo
path in 34 checks. Total: **440/440**.

### Perceptable Reactive-World Showcase V0 — style stays in content

`src/content/seed/perceptable-reactive-world-showcase-v0.map.json` is a tiny
toy-scale room authored with normal Map paint, placement, Inspector, Particle,
Manaic, and Scene controls. A soft Water panel, sharper Polished Metal,
restrained Hearth Stone, daylight/night Point Lights, short cyan energy
flecks, the existing Mechanical Eye, and a Dark Mirror all remain ordinary
Cyclops content.

One direct move commits at normal Movement timing. Its optional local response
tail reaches the near material/light context before the far context; the same
action therefore reads differently through authored environmental identity
without changing movement code. The gate checks actual canvas-region changes
to prove the moment communicates without debug UI, and then checks the full
structured provenance when inspection is enabled.

Run `validation/perceptable-showcase-v0.html`. Its 31 checks include exact
normal-authoring output, save/reload, bounded locality, material contrast,
non-destructive Influence, current-world Reflection, Eye continuity, local
failure, explicit Stop cleanup, and same-content ZiloPlayer behaviour. All
pre-Eye foundation and packaged gates are green at **471/471**. No Perceptable
game system, character animation system, camera shake, new audio response, or
product-specific renderer was introduced.

### Eye Semantic Performance V0 — meaning drives existing Motion

Production use exposed one final audited gap: the Mechanical Eye had authored
Motion and Scene performances, but no optional semantic binding from a real
event or explicit state to a bounded performance instance. Cyclops Map now
offers a small Eye panel when a Mechanical Eye part is selected. Authors can
bind a semantic event or state to one or more of the real **LOOK**, **BLINK**,
and **PUPIL** channels, choose only registered Motion clips, set priority, and
preview the same runtime path used by Play.

`EyePerformanceSystem` owns only performance presence, channel conflict, and
inspection. It does not animate pixels, create Eye World truth, or replace
Scene: winning channel contributions are delegated to the existing
MotionClip/Presentation slots. Event performances have bounded lifetimes;
state performances remain active while their explicit state is present;
retriggering replaces rather than queues. Priority and deterministic ties are
inspectable, suppressed playheads continue without accumulating expression
debt, and invalid authored references safe-skip with diagnostics.

The authored definition is optional MapData. Runtime instances are session
only, cleared on Stop, and never serialized. Play Engine and ZiloPlayer build
the same resolver from the same saved definition and EventBus input. Run
`validation/eye-semantic-performance-v0.html`; its 26 checks bring the complete
foundation suite to **497/497**. The later final Zilo merge raises current
executable validation to **527/527** without changing that foundation gate.

### The seams reused, not rebuilt

- **Light**: `LightSystem.sampleAt(point, nowMs)` — the exact query
  Particles already introduced — called once per Surface per tick for its
  Light/environment response. No Surface ever creates or duplicates a
  Light.
- **Particles**: `ParticleSystem.getRenderParticles(nowMs).world` only.
  Screen-space particles are never even queried — the "screen particles
  are never reflected" invariant holds because the code path to reach them
  doesn't exist, not because of a filter that could be forgotten.
- **Depth**: a Surface is merged into `CanvasRenderer`'s existing Y-sorted
  painter's-algorithm draw list by its own ground position, so something
  standing in front of a pond (an `occludes: true` entity with a greater
  ground-anchor Y) simply draws over it — no second occlusion test for
  Surfaces. The same Depth range also gates *which* sources a Surface is
  willing to reflect at all.
- **Infinite Colour**: `composeInfluences`/`resolveInfiniteColor`/
  `scaleColorInfluence`, unchanged, compose a Surface's tint overlay and
  Polished-Metal-style highlight from whatever Light fragment
  `sampleAt()` returned.

### Deterministic, budgeted collection

A Surface doesn't reflect "everything nearby" unboundedly: candidates are
culled by Depth range, 2D (or screen-space, for particles) proximity, and
group membership, sorted **nearest-first with entity-id tie-breaking**,
then sliced to `maxReflectedSources`/`maxReflectedParticles`. This is what
keeps two Surfaces facing each other (or a reflective object standing
between them) provably stable — the validation suite drives 200
consecutive frames of that exact scene and confirms the active source
count never grows, only ever settling into a fixed, small number. It also
means a busy neighbourhood can genuinely crowd a distant source out of a
Surface's own capped list even while that source stays comfortably inside
the Surface's `reflectRange` — proximity and range are related but
different gates, both authored data.

### Ripple / disturbance

A cheap, bounded transient: `triggerDisturbance(surfaceEntityId, {radius,
strength, durationMs})` pushes a self-aging ripple record (capped at 8 per
Surface, oldest dropped) that temporarily boosts distortion amplitude, and
emits **at most one** semantic observation per call — mirroring
`LightSystem.fireLightning()`'s exact opt-in-`observationSystem` pattern,
so firing twenty disturbances in a row never floods Observation with one
event per ripple. Content triggers it declaratively through a new
`visual.surfaceDisturbance: { surfaceId, radius, strength, durationMs }`
field on any timed presentation response, read by
`PresentationSystem._triggerTimed()` — a `KeyT` demo binding (both the
runtime and Cyclops Map's Play mode) finds the nearest Surface and
disturbs it, the same "content declares it, Presentation orchestrates it"
discipline every other reactive response already follows.

### The reflection transform — Canvas 2D only, no offscreen buffer

A reflected Surface is drawn with a plain `ctx.translate/scale(1,-1)/
translate` flip around the Surface's own top edge (the "reflection
line"), inside a `ctx.clip()` to its authored `bounds`, with a cheap
oscillating horizontal distortion (`roughness` + any active ripple boost)
— deliberately **no** offscreen canvas, no `getImageData`/`putImageData`,
no 3D projection of any kind. `CanvasRenderer._drawEntity`/
`_drawAssetEntity` were split into an outer "shadow + outline" method and
a reusable `_drawShapeBody`/`_drawAssetBody` inner method (the base
picture only, no shadow, no outline) — a reflected copy of any entity,
shape-based or a Cyclops Art asset alike, reuses that *exact* "how do I
paint this entity's material" code, dimmed by a scaled copy of its own
resolved state/opacity (`{...state, opacity: state.opacity *
surface.reflectionOpacity}`), never mutating the real shared
`PresentationState`. This refactor is behaviour-preserving — confirmed via
a full regression rerun that the normal (non-reflected) draw path produces
identical pixels to before.

### Presentation ownership

`PresentationSystem` gained an optional `reflectionSystem` collaborator
(same nullable-collaborator discipline `particleSystem`/`lightSystem`
already use, wired once by the composition root). A Surface-bearing
entity is drawn **exclusively** by `ReflectionSystem`/
`CanvasRenderer._drawSurfaceItem` — the generic entity draw path filters
`surface`-bearing entities out — so a Surface's whole presentation (base
fill, reflection, tint, highlight) is owned in exactly one place, never
drawn twice.

### Cyclops Map integration

A small, generic Inspector addition — since neither Light nor Particles
got bespoke per-component sliders in v0.1, Surface didn't either: 4 number
fields (reflectivity/roughness/reflection opacity/distortion amplitude)
plus an image-reflection checkbox, each committing *immediately* (no
Apply button) through a new undo/redo-compatible
`SetSurfacePropertyCommand` that writes only into the placed instance's
own overrides, never the shared, registered `SurfaceDefinition`. Play/Stop
builds and discards a fresh `ReflectionSystem` exactly like Depth/Light/
Particles already do — verified directly: editing a Surface's overrides
in the editor, entering Play (where the override visibly changes the real
running reflection), triggering a ripple, then Stopping leaves the
authored editor world byte-identical to before Play, and a second Play
session starts with zero ripples carried over from the first. The F3
debug overlay gained a reflection budget panel (visible Surfaces, active
sources, reflected particles, update time).

### Validation

`validation/surface-integration.html` plus a real-browser Playwright suite
cover: image reflection with World-truth-unchanged and bounds-clipped
(Test A); a visual elevation (jump) carried into a source's reflection
without touching its authoritative x/y (Test C); Polished Metal's
highlight-only response and its dependence on a real, toggleable Light
(Tests E/T); a lightning flash's ambient pulse reaching Water with exactly
one `light-flash` observation (Test F); World-space particle reflection
alongside proven screen-particle exclusion (Tests G/I); per-Surface
Depth-selectivity in both directions (Tests J/O); a source's Depth change
updating its eligibility the same frame (Test U); occlusion via the
existing Y-sort, checked against real rendered pixels (Test L); the SAME
source appearing in two Surfaces' lists at once without ever duplicating
the source Entity (Test Q); 200 frames of two-Surfaces-facing-each-other
recursion/feedback safety with a provably bounded, stable source count
(Test P); a removed source and a re-presented source both updating
promptly with no stale cache (Tests R/S); bounded ripple lifecycle and
overflow (Tests M/N); malformed-definition safety; input-responsiveness,
performance, and a 240Hz-equivalent high-refresh smoothness check; and a
Map-serialization round trip. A second suite drives `map.html` directly —
Light/Particle/Surface preview only runs in Play mode, never Edit mode —
for real palette placement, live Inspector editing with undo/redo,
Play/Stop runtime-state discipline, and a genuine Save → reload →
localStorage round trip of authored Surface data (definition id, and both
the reflectivity and image-reflection overrides). Zero regressions across
every prior suite (v0.1.0/v0.1.1/Map/Depth/Art/Motion/willow/Light/
Particles).

### What v0.1 deliberately does NOT build

Ray-traced or physically-based reflection/refraction, an offscreen render
target or per-pixel image compositing, any 3D camera or projection,
recursive multi-bounce reflections, a dedicated Surface-authoring tool
(definitions are still hand-authored data, exactly like Light/Particles in
v0.1 — Map only edits a *placed instance's* overrides), refraction or
caustics, water physics/buoyancy, an Atmosphere system, AI perception,
Zilo.

## Cyclops Scene (v0.1) — the living composition foundation

**SCENE CONDUCTS. THE SYSTEMS PERFORM.** Cyclops Scene is not another
graphical effect, not a renderer, not a Map replacement, not a gameplay
scripting language, and not a mega-system absorbing World/Interaction/
Intent/Action/Presentation/Motion/Infinite Colour/Depth/Light/Particles/
Surface/Reflection. Its one job: take those existing systems and let them
be composed into one living, playable Scene — by binding a small number of
meaningful CAUSES to those systems' own real, already-existing trigger
APIs, never by reimplementing what they already do.

### SceneDefinition vs SceneInstance

The same DEFINITION/INSTANCE split every prior milestone established.
`SceneDefinition` (`src/scene/SceneDefinition.js`, catalogued by
`SceneRegistry.js`) is plain, authored data: an id/label, a documentation-
only `map` reference (Scene never embeds or duplicates a Map's data — the
World it composes over is always handed to it already-built, by
`src/main.js`'s own runtime, by `src/scene/main.js`'s dedicated Living
Scene 01 demo, or by Cyclops Map's `PlayMode`), a small `environment`
section, and a list of `bindings`. `SceneSystem.enter()` builds one
transient runtime instance from it — indexed bindings, per-binding
cooldown timestamps, a bounded debug event trace, a per-frame event
budget counter — that lives only as long as the Scene is ACTIVE and is
discarded wholesale on `exit()`, never written back into the definition
(PLAY/STOP must never pollute authored Scene data).

### Bindings are data, not scripting

A binding is `{event, cooldownMs?, responses: [...]}`. `event` is a plain,
stable string CAUSE (e.g. `'environment.lightning'`). Each entry in
`responses` names one EXPRESSION — `{system, ...opaque fields}` — and
`SceneSystem._dispatchResponse` is the *only* place a `system` name
(`light`/`particles`/`motion`/`surface`) is ever interpreted, always by
calling that system's own real, already-existing API
(`lightSystem.fireLightning`, `particleSystem.triggerBurst`,
`presentationSystem.fireResponse`/`playMotion`,
`reflectionSystem.triggerDisturbance`) — never a `switch (scene.id)`, and
every branch fails safely (skip + log, never throw) on an unknown system,
a missing optional collaborator, or an unresolvable target/position.

**ONE EVENT, MANY EXPRESSIONS — and "bind the cause as high as
necessary."** Living Scene 01's `environment.lightning` binds exactly TWO
direct responses: an authored Light flash, and a wind-gust MotionClip
fanned out (via `targetTag: 'reactsToWind'`) to every Tree in its grove.
It deliberately does **not** bind Surface/Reflection: Water's own
`reflectionTint` response to that Light flash already happens for free
through `ReflectionSystem`'s existing `lightSystem.sampleAt` seam — the
same mechanism the Surface/Reflection milestone's own "TEST F: Lightning +
Water" already proved works. A downstream system consuming an existing
system's output through its own existing composition is an EXPRESSION,
not a second Scene binding — this is proven live, end to end, by
triggering the event and watching Water's tint shift during the flash and
settle back after, with zero Surface-specific code in the Scene binding
itself.

### Environment (deliberately small)

`{ambientLightEntityId, continuousEmitterEntityIds}` — at ENTER, Scene
switches already-placed, already-authored Light/Emitter entities ON using
the exact same generic `entity.state` ('ON'/'OFF') convention Door/Light/
Emitter/Surface already have. Living Scene 01's campfire Light and ember
Emitter are authored OFF in the map data itself, so entering the Scene is
what visibly brings the clearing to life — not merely opening the World.
This is never Atmosphere, never Weather, never a new simulation
mechanism; it's a small, additive convenience over a toggle that already
existed.

### Lifecycle and safety

`enter()`/`exit()`/`reset()` mirror Cyclops Map's own PLAY→STOP→PLAY
discipline rather than inventing a second, incompatible reset
architecture: `reset()` discards exactly the runtime state Scene itself
owns (bindings/cooldowns/trace/environment activation) and re-applies the
authored definition fresh — undoing WORLD-level gameplay mutations (a
chopped Tree, an opened Door) is explicitly not Scene's job (Scene does
not simulate world gameplay); that already has a real mechanism
(PlayMode/`scene.html`'s own "R" key rebuild a fresh World and call
`enter()` again).

`triggerEvent(eventName, payload)` is deterministic and bounded: a
per-binding cooldown, a per-frame event budget (16), and a re-entrancy
guard (a response that itself called `triggerEvent` again is blocked, not
looped) all fail *visibly* — every skip is recorded into a small bounded
debug trace, distinct from semantic Observation, never a silent no-op.
Exactly ONE compact `scene.event` Observation is emitted per cause,
however many responses it dispatched.

### Living Scene 01

`scene.html` / `src/scene/main.js` (a dedicated composition root
mirroring `src/main.js`'s own structure exactly — Rule Zero: never touch
the already-regression-tested shared runtime demo to make a new milestone
easier) plays a small forest clearing: a Player, a Rock, a Door leading to
a grove of four Trees, a Willow (Depth-layered scenery), a small Water
Surface, a campfire (Light + ember Emitter, authored OFF until Scene
ENTER), and an always-on cool ambient Light. Every existing interaction
(chop, mine, open, inspect) works exactly as it does in the shared test
world, because it's the exact same generic Interaction/Action machinery —
Scene adds none of its own. `G` triggers `environment.lightning`; `R`
resets (see above); `F3` shows the new Scene debug panel.

### Cyclops Map integration

`World.sceneId` (plain, optional, `null` by default) names which
registered SceneDefinition a map runs alongside; `MapSerializer` threads
it through save/reload untouched, exactly like every other authored map
field. `PlayMode` constructs a `SceneSystem` on every PLAY — cheap and
harmless even when the map names no Scene at all, so every map saved
before this milestone plays with zero behavior change — and auto-`enter()`
s the named Scene, if any; `STOP` `exit()`s it, never touching the
authored Map/Scene data (proven directly: trigger the Scene's event
during Play, then verify the authored editor World is unchanged after
Stop). A `KeyG` debug trigger (same spirit as the existing KeyL/KeyK/KeyT)
fires the current map's Scene event. `window.__cyclopsMap.setSceneId`/
`getSceneId` are v0.1's entire Scene-authoring surface in Cyclops Map —
deliberately as small as Light/Emitter/Surface's own authoring surface
(an on/off flip) was; see "What v0.1 deliberately does NOT build" below
for why a graphical binding-editor panel isn't built yet.

### Debug tooling

`DebugOverlay`'s F3 panel gained a Scene section: id/state/environment/
active binding count/events this frame/last dispatch time, plus the
bounded event trace (`environment.lightning #N -> light:lightning-flash,
motion:willow-impact`) — optional and quiet whenever no `SceneSystem` is
passed in, so Cyclops Map's own editor loop (which never constructs one)
renders exactly as it did before this milestone.
`sceneSystem.inspectBinding(eventName)` is the "Event Response Inspector"
spec asked for: it reports what an event is bound to without firing it.

### What v0.1 deliberately does NOT build

Atmosphere (fog/haze/rain/wind/environment colour), Weather (a system
that would generate `environment.lightning` on its own — v0.1's lightning
is always manually triggered), a graphical Scene binding-editor UI in
Cyclops Map (bindings stay authored DATA, the same discipline
Surface/Light/Particle definitions already have — `setSceneId`/
`getSceneId` are the entire authoring surface), a general cycle-graph
solver for cause→expression chains (the one required guard —
re-entrancy — is structural, not a graph search), persistent worlds,
multiplayer (Scene assumes neither a single Actor nor a single observer),
Zilo or any non-human-observer implementation, Cyclops Etheral, Cyclops
Entity. (Audio was explicitly out of scope when this section was first
written — see "Cyclops Audio" below, which since shipped as its own
milestone reusing this exact `response.system` dispatch table.)

## Cyclops Audio (v0.1) — responsive, layered, semantic sound expression

**SOUND EXPRESSES AN OCCURRENCE. IT DOES NOT CREATE THE OCCURRENCE.**
Cyclops Audio is another EXPRESSION TRACK, sitting beside Motion/Infinite
Colour/Depth/Light/Particles/Surface/Reflection — never gameplay
authority, never Presentation's timing authority, never in the rendering
critical path. It never decides whether a Tree fell or a door opened; it
only expresses that it did. Rule Zero holds exactly as it does everywhere
else in Cyclops: Audio never delays input acknowledgement, and if the
browser has no Web Audio API (or `AudioContext` construction throws),
`AudioSystem.available` becomes `false` and every public method degrades
to a safe no-op — never a thrown error, never a blocked Scene event, never
a missing visual response. **Audio may fail. Play may not.**

### Asset vs Definition vs Effect vs Voice

The same DEFINITION/INSTANCE split every prior milestone established,
with one extra layer for Audio specifically. An **AudioAsset**
(`src/audio/AudioAsset.js`) is the raw sound data itself — this
repository ships no binary audio files, so every v0.1 asset is a
SYNTHETIC, deterministically-generated `AudioBuffer` (a decaying noise
burst, a frequency-sweep click) built with plain per-sample math against
a real `AudioContext.createBuffer` — the same buffer type
`decodeAudioData` would produce from a real file, so nothing downstream
knows or cares how it was made. An **AudioDefinition**
(`AudioDefinition.js`) is how Cyclops *uses* one or more assets: which
bus, which spatial treatment, how loud, how many can play at once, how
often it can retrigger. An **AudioEffect** (`AudioEffect.js`) layers
several Definitions with authored per-layer delays into one meaningful
occurrence (Thunder: crack immediately, body +260ms, tail +820ms) —
scheduled via real `AudioContext.currentTime` arithmetic
(`source.start(ctx.currentTime + delayMs/1000)`), never a `setTimeout`
forest. A **Voice** is purely internal runtime bookkeeping inside
`AudioSystem.js` — one current playback's own Gain/Pan/Filter/
BufferSource nodes — created fresh per trigger, discarded on end/stop,
and never exported as authored data or capable of mutating a Definition.
Swapping a synthetic generator for a real decoded file later means
changing one `AudioAsset` registration in `src/content/audioSeed.js` —
never a Scene binding, a Presentation response, or an Observation shape.

### World vs Screen, and the hard boundary between World Distance and Depth

A `space: 'world'` Definition belongs to a position in the presented
World: distance attenuation (a simple two-radius linear falloff, `inner`
full volume to `outer` silent) plus stereo pan, both derived from the
SAME listener-position function every composition root injects
(`getListenerPosition: () => player.position`) — never distance from one
coordinate source and pan from another. A `space: 'screen'` Definition
(Thunder's three layers) bypasses all of that: direct gain, centred pan,
never affected by Player or Camera movement — the honest choice for an
environment-wide sky event that has no single World position to
attenuate from, not an approximation of one.

`depthInfluence` (opt-in per Definition) is an OPTIONAL, SEPARATE,
SECONDARY multiplier read from an entity's existing Cyclops Depth
presentation value — it always COMBINES with World distance, never
replaces or is derived FROM it, and is hard-bounded: at most a 35% gain
reduction (`DEPTH_GAIN_REDUCTION_MAX`) and a lowpass floor no lower than
900Hz (`DEPTH_FILTER_MIN_HZ`), reached at -200 presentation-Depth units
and never beyond. `visualDepth = -4` never "magically" becomes a specific
filter cutoff on its own — see `AudioSystem._computeDepthFactor`.

### Voice budget: deterministic, never random

One small global ceiling (`GLOBAL_VOICE_LIMIT = 24`) plus each
Definition's own `maxVoices`. Both enforce the exact same policy: reject
an incoming sound unless some existing voice's priority is `<=` the
incoming one, in which case steal the LOWEST-priority (ties: oldest)
voice with a short (25ms) fade rather than an audible pop. This is fully
deterministic — never `Math.random()` deciding what gets cut — and
proven directly: `test_audio_integration.js` registers 25 distinct
definitions with strictly increasing priority and confirms the very
first (lowest-priority) voice is always the one the global ceiling
steals to make room for the 25th.

### Bus graph and centralized randomness

One shared `AudioContext`, one small bus graph: `source → per-voice gain
[→ filter] [→ pan] → category bus gain (sfx/ambient/music) → master gain
→ destination`. Mute/volume controls only ever touch the master/bus gain
nodes — an authored Definition's own `volume` field is never rewritten by
runtime mixing. Every variant/pitch/volume roll (which of `tree-impact`'s
three sample variants plays, its pitch jitter) goes through ONE seeded
generator (`AudioAsset.createSeededRandom`, a small mulberry32 PRNG) —
never scattered `Math.random()` — so a fixed seed reproduces an exact
playback sequence (proven directly in the test suite) while normal play
seeds itself from `Date.now()` once per `AudioSystem` construction and
simply looks like ordinary variation.

### Ownership-based cleanup — "Scene conducts. Audio performs."

Every Voice records an `owner` token. Scene-triggered audio (everything
dispatched through `{system:'audio', ...}`) is tagged with the active
`SceneInstance`; `SceneSystem.exit()`/`reset()` call
`audioSystem.stopAllForOwner(instance)`, which stops/cancels every voice
that instance ever started — INCLUDING a layered effect's not-yet-STARTED
delayed layers (calling `.stop()` on a source before its scheduled start
time is spec-legal Web Audio; it simply silences the pending start).
Ownership beats schedule: exiting a Scene mid-Thunder never lets the tail
surprise-play into a Scene that no longer exists. A local, non-Scene
one-shot (Tree's chop impact, Door's toggle, Water's splash — fired
directly by `PresentationSystem` on the exact same trigger that already
fires Motion/Particles for that response) is tagged `owner: null` and is
never touched by a Scene lifecycle transition, because it was never
Scene's to own.

### Scene integration — the SAME dispatch table, extended cleanly

`SceneSystem._dispatchResponse`'s existing `switch (response.system)`
gained one more case, `'audio'`, calling `audioSystem.trigger(effect,
{...})` — the exact same fail-safe pattern (`if (!this.audioSystem)
return false`) every other case already has. Living Scene 01's
`environment.lightning` binding — previously two direct responses (Light,
Motion) — now fires three: Light, Motion, and Audio's `thunder` effect,
all through the SAME single `triggerEvent` call, still exactly ONE
semantic `scene.event` Observation (now reporting `responsesDispatched:
3`). Scene's small `environment` concept also gained `ambientAudio:
[{definitionId, positionEntityId}]` — Living Scene 01's campfire loop
starts, world-positioned at the campfire Light's own entity, exactly once
at ENTER (idempotent under `reset()` via loop-identity keying:
`${owner}::${definitionId}`) and stops via the same `stopAllForOwner`
ENTER/EXIT already provides everything else.

### Local (non-Scene) triggering

Not every meaningful sound is Scene's business. A Presentation response
may declare `visual.audio: 'definition-or-effect-id'` — read directly by
`PresentationSystem._triggerTimed` (never by `PresentationState`'s
generic numeric channels, the same treatment `particles`/`motionClip`
already get) and folded into the SAME semantic twin Observation
`_emitPresentationTwin` already emits for that response — never a second
Observation just because Audio also played. Tree's chop impact, Door's
open/close toggle, and Water's splash (a `press` response, alongside the
Surface's own existing ripple disturbance) all use this local path.
Crucially, the Observation names WHICH sound expressed the cause even
when `AudioSystem` itself throttles or fails to actually play it (a rapid
re-chop inside `tree-impact`'s 60ms `retriggerMs` window, say) — proven
directly in the test suite: **Audio quality may fall. Meaning may not.**

### Debug tooling

`DebugOverlay`'s F3 panel gained a Cyclops Audio section: context
state (locked/ready/unavailable), active voice count against the global
ceiling, a per-bus breakdown, voices started/rejected this frame, active
loop count, decoded-buffer cache size, last event→scheduled dispatch
time, plus a bounded technical trace (distinct from semantic
Observation) — optional and quiet whenever no `AudioSystem` is wired in.
`AudioRegistry.listAudioTargets()` returns every registered
Definition/Effect's id/label/bus/space in one flat, already-normalized
list — everything a future Scene binding editor or Map Inspector dropdown
would need to populate itself without a hard-coded UI list, though no
such dropdown is built this milestone (see "Cyclops Integrity Pass"
below).

### Not built (explicitly out of scope this milestone)

Real audio files (every v0.1 asset is synthetic, procedurally-generated —
see "Asset vs Definition" above; the seam for a real decoded file is
`AudioAsset.generate`, deliberately left synchronous-only since nothing
ships a real file yet), any true 3D/HRTF spatialization (`space: 'world'`
is a simple two-radius linear falloff plus stereo pan, not
physically-accurate inverse-square acoustics or head-related transfer
functions), reverb/environmental acoustic modelling, a dynamic
music/adaptive-score system (the `music` bus exists in the graph; nothing
authors anything on it in v0.1), NPC hearing/AI sound-awareness (nothing
in this engine has ears but the human player), a Cyclops Map authoring UI
for any of AudioAsset/AudioDefinition/AudioEffect (all v0.1 Audio content
is hand-authored CODE, the same discipline every other `*Seed.js` content
file already established — see "Cyclops Integrity Pass" below for the
concrete round-trip-fidelity consequence of that choice), and per-instance
Audio authoring on a placed Map entity (unlike Light/Particles/Surface, no
placed entity's Audio behavior can currently be overridden from Cyclops
Map's Inspector at all).

### Test coverage

`test_audio_integration.js` (16 checks, driving the real, running
`scene.html` and `map.html` through Playwright — real AudioSystem/
SceneSystem/PresentationSystem, nothing mocked) covers: unlock +
environment loop idempotency across repeated `reset()`; the master
Thunder integration test (all three layers dispatch through Scene's
existing table as one semantic Observation, and every layer completes and
releases itself with zero leaked voices); the World-vs-Screen structural
distinction (a pan node exists only for World-space voices); Depth
influence's exact hard-bounded curve (0%, 17.5%, 35%-ceiling, and beyond-
ceiling clamping, plus "no position entity, no effect"); the deterministic
voice-budget/stealing policy at both the per-Definition and GLOBAL
ceilings; `retriggerMs` hygiene; the local Presentation-trigger path
proving "meaning may not fall" even under an active retrigger throttle;
the mandatory ownership-cleanup proof (Scene exit cancels a Thunder's
not-yet-started delayed layers within one fade window, never natural
duration); malformed Asset/Definition/Effect data safety; mute/volume
isolation from authored Definition volumes; centralized seeded-randomness
reproducibility; the AudioContext-leak fix across repeated full-World
resets (`KeyR`); and, in Cyclops Map's own `PlayMode`, AudioSystem
construction, the `KeyM` mute toggle, the SAME AudioContext-leak fix
across repeated PLAY/STOP cycles, and a Scene-less map still constructing
a clean, silent AudioSystem. Zero regressions across all 14 prior suites
(v0.1.0/v0.1.1/Map/Depth/Art/Motion/willow/Light/Particles/Surface/
Scene), and the Scene suite's own three response-count assertions were
updated from 2 to 3 to track Living Scene 01's now-three-response
lightning binding — a content-shape change, not a dispatch-mechanism
regression.

## Cyclops Integrity v0.1 — Foundation Consolidation & Work Handoff

The section above named this project's own cross-cutting debt at the end
of the Audio milestone, on purpose, as a handoff to whatever came next.
This milestone **is** that next pass. Full detail lives in
`CYCLOPS-ARCHITECTURE.md` (as-built architecture, restated invariants,
ownership matrix, final round-trip matrix) and `CYCLOPS-HANDOFF.md`
(run/test commands, honest test status, categorized debt register,
Foundation Freeze decision) — this section is the short, corrected
version of the debt list above, item by item, so nobody has to diff the
two to see what actually changed.

- **Round-trip fidelity debt — partially closed.** Cyclops Light's Map
  round trip was genuinely broken (a placed Light's custom
  `colorInfluence`/`intensity`/`range`/`depthReach`/`flicker` silently
  reverted to definition defaults on SAVE → RELOAD) and is now **fixed**,
  verified with a real Playwright round trip using a non-default value.
  Particles and Surface were audited and found already correct — no fix
  needed. Cyclops Scene bindings gained a brand-new Map authoring surface
  this milestone (see "Cyclops Scene binding authoring" below) with its
  own full round trip. Post-freeze creation work also closes Cyclops
  Audio's placed-instance gap: a registry-backed Audio Source can now be
  placed, assigned a loop Definition and non-default gain, saved/reloaded,
  and performed by the real AudioSystem in PLAY.
- **Scene/Map authoring debt — closed.** `AudioRegistry.listAudioTargets()`
  was an inert seam; it is now consumed directly by the new Scene panel's
  Audio-response dropdown (`ScenePanel.js`), alongside
  `SceneSystem.RESPONSE_SYSTEMS`, `listEmitterDefinitions()`, and
  `listMotionClips()` for the other response types. Every dropdown in the
  new panel is registry-driven; none are hand-typed, and a missing/stale
  authored reference shows as a visible "⚠ not found" option rather than
  silently substituting something else. The Door single-shared-toggle-sound
  compromise noted above is unchanged (out of scope for this pass) and
  still tracked in `CYCLOPS-HANDOFF.md`'s debt register.
- **Registry/naming inconsistency — unchanged, still tracked.** This
  pass deliberately did not attempt a project-wide response-field naming
  normalization (that would be new speculative work, not a repair) — it
  remains a real, named tradeoff in `CYCLOPS-HANDOFF.md`'s debt register
  for a future pass to pick up.
- **Performance/observability gap — unchanged, still tracked.** No new
  per-frame-cost regression gate was added for `AudioSystem.update()` this
  pass; it remains observed-but-unasserted headroom, listed in the debt
  register rather than silently dropped.
- **Documentation debt — this is the fix.** `CYCLOPS-ARCHITECTURE.md` and
  `CYCLOPS-HANDOFF.md` are the durable answer to "go back and fix the
  older section's own words" — they're written to be corrected in place
  as the source of truth changes, with an explicit "what to trust"
  authority ordering (source/tests first, these docs second) so staleness
  gets caught rather than compounding.
- **Test gaps — unchanged, still tracked.** The specific Audio test gaps
  named above (no missing-Web-Audio-API test, no dedicated
  `ambient`/`music` bus-volume test, `stopAllForEntity` uncovered) were
  not closed this pass — closing test gaps unrelated to a genuine
  round-trip/integrity defect would have been speculative scope creep for
  this milestone. They're preserved, not lost, in `CYCLOPS-HANDOFF.md`'s
  debt register.
- **Ownership compromise — verified healthy, not changed.** The archived
  integrity run recorded ownership-cancellation coverage for the Scene→Audio
  case the original Audio spec called out (a Scene exiting mid-flight of a
  layered effect correctly cancels its own not-yet-started scheduled layers).
  That standalone stress script is not present in this checkout. The specific gap
  named above (no entity-deletion-during-playback mechanic exists yet to
  exercise `stopAllForEntity`) is still true and still tracked, not
  fabricated as fixed.

See `CYCLOPS-HANDOFF.md` for the complete, currently-open debt register
(categorized ROUND-TRIP/AUTHORING/PERFORMANCE/OWNERSHIP/TESTING/
DOCUMENTATION/FUTURE CAPABILITY) and its Foundation Freeze decision.

## Rendering boundary

`Renderer` (`src/rendering/Renderer.js`) is a one-method abstract
contract: `renderFrame(frameState)`. `CanvasRenderer` is the *only* file
in the project that touches `CanvasRenderingContext2D` — gameplay code
produces plain data (entities with a `renderable` component describing a
shape/color/state-based color), and `CanvasRenderer` decides how to turn
that into pixels. A future WebGL/WebGPU renderer would implement the same
contract and consume the same `FrameState`; nothing in `World`,
`InteractionSystem`, `ActionSystem`, or content would need to change.

**Two entity draw paths, same `PresentationState`.** `renderable.assetId`
(a Cyclops Art asset id) routes an entity through `_drawAssetEntity()`
instead of the original shape/`color` path — both read the exact same
resolved `state` object every frame. `AssetRegistry.getCompositedPixels()`
caches the fully-resolved `{hex,alpha}` pixel buffer per asset id,
recomputed only when that asset is re-registered (a real edit), never
per rendered frame (Part P). The actual pixel blit
(`src/rendering/AssetRenderer.js`'s `drawAssetAt()`) is shared, unchanged,
by both `CanvasRenderer` and Cyclops Motion's own preview panel.

**Known limitation, stated plainly:** drawing a colour-influenced asset
at runtime approximates the influence with a single `ctx.filter` string
(hue-rotate/saturate/brightness, built by `AssetRenderer.js`'s internal
`buildFilter()`) rather than re-resolving every pixel's Infinite Colour
definition through OKLCH on every frame — the latter is exactly the kind
of "per-pixel-per-frame image processing" Part P forbids. This means a
strong `colorInfluence` on an asset-based entity reads as a close,
plausible approximation of the real OKLCH result, not a pixel-identical
match to what `resolveInfiniteColor()` would compute for that same
influence on a shape-based entity's flat colour. Cyclops Art's own
editing canvas and Cyclops Motion's own preview panel use the same
approximation, so what you author-preview is what actually renders.

## Simulation loop

`GameLoop` (`src/engine/GameLoop.js`) runs a fixed-timestep accumulator
(default 1/60s) for simulation, and renders once per `requestAnimationFrame`
using whatever the simulation's latest state is — no interpolation buffer
sits between them. That's a deliberate choice: an interpolation buffer is
exactly the kind of "conventional but unjustified" latency layer Rule
Zero asks you to think twice about, and at a 60Hz fixed step the benefit
didn't clear that bar for this milestone.

## Performance instrumentation

Press **F3**. The overlay shows FPS, frame time, simulation time, render
time, and (new in v0.1.1) **presentation update time** — all measured
directly, plus five "internal pipeline" timestamps: last input handled,
last intent set, last simulation tick, last frame submitted, and
**Intent→acknowledged**, the measured milliseconds from an intent being
set to the first rendered frame carrying its presentation acknowledgement
(see "Reactive presentation & observation" above). **These measure
Cyclops's own software pipeline only** — they are not, and are not
claimed to be, true physical input-to-photon latency. A browser cannot
reliably know when a monitor actually illuminated a pixel.

New in v0.1.1, the overlay also shows the reactive layer's own cost —
active presentation response count, observations emitted this frame, and
observation subscriber count — and a rolling list of recent structured
observations (e.g. `tree-1 | impact (chop) | presentation`), formatted
into short text only for display; the structured object underneath is
what's authoritative.

The overlay also inspects whatever entity is currently hovered — now
including its resolved presentation state and active response names, in
addition to id, type, position, state, tags, components, and its live
discovered interactions — and shows the player's current Intent, Action,
and progress.

A `window.__cyclops` global (`{ world, player, engine, camera,
presentationSystem, observationSystem, depthSystem, lightSystem }`) is also exposed purely as a
debugging convenience — the same spirit as the F3 overlay, not part of
the engine's architecture. Cyclops Art and Cyclops Motion each have their
own F3-toggled debug overlay (canvas/preview update time, asset/clip
info, undo/redo depth, recent `art.*`/`motion.*` observations) and their
own equivalent globals, `window.__cyclopsArt` and `window.__cyclopsMotion`
— the same convenience, and (not incidentally) also what this project's
own Playwright-driven authoring/validation scripts drive them through.

## Defining a new Entity

Add a factory to `src/content/entities.js` (or your own content file) that
calls the engine's generic `createEntity()`, and — if you want it
placeable in Cyclops Map — register it with the content registry:

```js
import { createEntity } from '../world/Entity.js';
import { registerEntityDefinition } from './ContentRegistry.js';

export function createBush(position, id) {
    return createEntity({
        id,
        type: 'bush',
        position,
        state: 'AVAILABLE',
        tags: ['inspectable', 'pickable'],
        components: {
            renderable: { shape: 'circle', radius: 8, color: '#558b2f' },
            collision: { blocksMovement: false },
        },
    });
}

registerEntityDefinition({ id: 'bush', label: 'Bush', category: 'entity', create: createBush });
```

No base class to extend, and no engine registration step is required to
spawn one at runtime (`world.spawnEntity(createBush(position,
'bush-1'))`). The `registerEntityDefinition` call above is only what
makes it *placeable in Cyclops Map* — it's how the editor's palette
discovers new content without ever hard-coding entity names.

## Defining a new Interaction

Add a definition to `src/content/interactions.js` (or your own) and
register it:

```js
interactionSystem.register({
    id: 'pick',
    label: 'Pick',
    targetTags: ['pickable'],
    requirements: [
        { type: 'actorHasCapability', capability: 'take' },
        { type: 'targetStateIn', states: ['AVAILABLE'] },
        { type: 'inRange' },
    ],
    range: 32,
    duration: 0.5,
    getEffects: (ctx) => [
        { type: 'giveItem', actorId: ctx.actor.id, itemId: 'berry', amount: 1 },
        { type: 'changeEntityState', targetId: ctx.target.id, state: 'DEPLETED' },
    ],
});
```

Any entity tagged `'pickable'` now offers "Pick" in its context menu (and
as its left-click default, if nothing higher-priority is available) —
automatically, with move-to-interact, progress, interruption, and
effects all handled by existing engine code.

## Known simplifications (stated plainly, not hidden)

This is v0.1.x. The following are real, deliberate simplifications rather
than bugs to be quietly patched over:

- **Movement is not pathfinding.** `MovementSystem` moves in a straight
  line toward its target with minimal axis-sliding around a single
  obstacle edge. It cannot route around an L-shaped wall. `ActionSystem`
  guards against this: if an actor can't reach interaction range within
  `ActionSystem.MAX_APPROACH_SECONDS` (8s) or gets fully stuck, the
  action fails cleanly (`action:failed`) instead of hanging in `MOVING`
  forever. The test world's layout keeps every interactable reachable in
  a straight line from anywhere a player would reasonably approach from.
- **Single human actor.** Only the Player currently produces Intent.
  The Intent/Action/Interaction pipeline doesn't assume this (nothing
  checks "is this the human"), but v0.1 doesn't include an NPC or AI
  actor to prove it with.
- **Canvas viewport is fixed-size** (480×360) — there's no window-resize
  handling in this milestone.
- **Inspect is a look, not a touch** — it has no meaningful range limit
  and only surfaces a short toast message; there's no proper "info
  panel."
- **No sound, no animation, no art** — shapes and flat colors only, on
  purpose (spec explicitly scopes art out of this milestone).
- **Door/Chest share one generic Open/Close interaction pair** —
  differentiated only by a `passableWhenOpen` tag that controls whether
  opening also toggles collision. This is intentional (proving reuse),
  not a missing feature.
- **No non-human observer exists yet.** `ObservationSystem` and the
  semantic-twin events it carries are architecture built for a future
  observer (an AI companion, accessibility tooling, automated tooling —
  informally "Zilo" in design discussion) to eventually subscribe to.
  v0.1.1 does not implement any such observer, and there is no
  observer-specific code anywhere in the engine.
- **Camera presentation is a seam, not a feature.**
  `Camera.setPresentationOffset()` exists for a future screen-shake-style
  effect but nothing in this milestone ever calls it.
- **Cyclops Map is deliberately small.** One map/project at a time, one
  fixed-size paint brush, single selection only, a free-text State field
  in the Inspector (not validated against each definition's real state
  machine), and no terrain sculpting, procedural generation, animation/
  art/particle/quest/NPC-AI/scripting editors, multiplayer editing, 3D,
  or depth painting. See "Cyclops Map" above for the full list of what
  it intentionally doesn't do yet.
- **No Cyclops Entity/Art/Motion/World tools exist**, and no dedicated
  Cyclops Depth AUTHORING tool exists either (Cyclops Depth the
  PRESENTATION SYSTEM does — see below). Cyclops Map previews the
  boundary a future Cyclops Entity tool would own (it can *show* every
  component on an entity, including ones it can't edit) but does not
  implement that tool, or Cyclops Art, Motion, or World. There is no
  code anywhere that assumes any of them exist.
- **Cyclops Depth is a small first slice, not the whole design.**
  Implemented: presentation-only `visualElevation`/`visualDepth`, a
  visual jump, grounded shadows, simple y-sort depth ordering, and
  reactive occlusion (with a stated simplification: it fades a whole
  occluding entity, since Cyclops has no multi-layer sprites to fade
  just one layer of). Not implemented: depth layers/internal parallax,
  optional depth maps, a cursor/perspective-reactivity vector, Motion
  integration (no Cyclops Motion exists yet), and any Art/Motion/Map
  authoring surface for depth. See "Cyclops Depth" above for the full
  reasoning behind each.
- **Cyclops Art is a small pixel-art editor, not an image editor.** No
  eyedropper/hex text entry in its colour panel, no onion-skinning, no
  symmetry brush, no importing an external raster image, one project
  open at a time. See "Cyclops Art" above.
- **Cyclops Motion has exactly two base motion slots per entity (`ambient` +
  `transient`) plus three bounded Eye channel slots, not a general blend
  stack**, no curve editor beyond one built-in `easeInOut` shape, no cross-fade
  between clips in the same slot, and no skeletal/bone rigging — it animates whole-asset Presentation
  properties, never individual layers or bones. See "Cyclops Motion"
  above.
- **Colour-influenced asset rendering is a `ctx.filter` approximation,
  not a second per-pixel OKLCH resolution.** A strong `colorInfluence` on
  an asset-based (Cyclops Art) entity reads as a close, plausible match
  to the real Infinite Colour math, not a pixel-identical one — see
  "Rendering boundary" above for the full reasoning (this is a Part-P
  performance tradeoff, not an oversight).
- **The willow seed entity is registered but not placed anywhere by
  default.** It's discoverable in Cyclops Map's palette and fully
  functional if placed, but `testWorld.js`/`defaultMap.js`'s shared
  default world is untouched — see "Seed content: the willow" above for
  why, and `validation/willow-integration.html` for how it's actually
  validated instead.
- **Cyclops Light has no true directional type, no line-of-sight
  occlusion/shadow-casting of its own, and no live on/off interaction
  capability** — a light's on/off state is authored/editor-time only. See
  "Cyclops Light" above for the full reasoning on each.
- **A placed Light's custom `colorInfluence`/`intensity`/`range`/
  `depthReach` don't survive a Cyclops Map save/reload** — only
  position/state do, the same documented limitation Tree/Rock/Door/Chest
  already have (no `extractParams` implemented). It reloads as a default
  `createLight()` instance at the same spot.
- **The "light" seed entity is registered but not placed anywhere by
  default**, same reasoning as the willow bullet above — validated instead
  through `validation/light-integration.html`.
- **Cyclops Particles has no separate VFX application or graph editor.** Map
  authors the small proven point-burst definition seam and ordinary placed
  Emitter references. Runtime pools, active particles, and spawn timers are
  deliberately transient and never survive save/reload. See "Cyclops
  Particles" above.
- **Cyclops Surface has no dedicated definition-authoring tool either** —
  the three required test SurfaceDefinitions
  (`water`/`polished-metal`/`dark-mirror`) and production dogfood
  `hearth-stone` are
  hand-authored data in `src/content/surfaceSeed.js`, the same discipline
  Light/Particles already established; Cyclops Map only edits a *placed
  instance's* overrides (4 number fields + an image-reflection checkbox),
  never a definition itself. Reflection is Canvas 2D-only: no ray tracing,
  no refraction/caustics, no recursive multi-bounce or multi-mirror scheduler.
  Reflection V0 now permits one bounded renderer-owned offscreen target for
  an authored horizontal planar Surface; see the promotion section above.
- **Cyclops Scene has no dedicated visual binding-editor tool in Cyclops
  Map** — a SceneDefinition (environment + event bindings) is hand-authored
  data, the same discipline every other `*Seed.js` content file already
  established; Cyclops Map only stores a *reference* to a Scene id on the
  map itself (`setSceneId`/`getSceneId`), the same "authored truth only"
  discipline as everything else it saves. **Living Scene 01's own
  `environment.lightning` event is always manually triggered** (the **G**
  key) — v0.1 builds no real Weather/timer/proximity system to fire it on
  its own, since Scene's job is to bind causes to expressions, not to
  invent new causes. See "Cyclops Scene" above for the full reasoning.
- **Cyclops Audio definition authoring is still code-based** — every
  AudioAsset/AudioDefinition/AudioEffect remains hand-authored content, but
  Map now authors placed Audio Source instances through registry-backed
  loop-definition and gain fields. It intentionally does not edit waveforms
  or synthesis internals. Every v0.1 sound asset is synthetic/
  procedurally-generated (no binary audio files ship with this project),
  spatialization is a simple two-radius linear falloff plus stereo pan
  (no true 3D/HRTF, no reverb), and Door's open/close toggle deliberately
  shares one sound rather than two. See "Cyclops Audio" and "Cyclops
  Integrity Pass" above for the full reasoning and the complete,
  code-verified list of related debt.

## Project layout

```
cyclops-engine/
    index.html          runtime entry point
    map.html             Cyclops Map entry point
    art.html              Cyclops Art entry point
    motion.html            Cyclops Motion entry point
    scene.html              Cyclops Scene entry point — Living Scene 01
    style.css            shared base styles (context menu/toast/inventory)
    map-style.css         Cyclops Map's own editor chrome styles
    art-style.css          Cyclops Art's own editor chrome styles
    motion-style.css        Cyclops Motion's own editor chrome styles
    README.md
    CHANGELOG.md
    validation/
        willow-integration.html       minimal harness (not the playable game —
        willow-integration-main.js    see README "Seed content: the willow")
        light-integration.html       minimal harness (not the playable game —
        light-integration-main.js    see README "Cyclops Light")
        particle-integration.html       minimal harness (not the playable game —
        particle-integration-main.js    see README "Cyclops Particles")
        surface-integration.html       minimal harness (not the playable game —
        surface-integration-main.js    see README "Cyclops Surface / Reflection")
        reflection-map-authoring.html  packaged Map authoring/lifecycle regression
        reflection-map-authoring.js    (18 checks; no external dependencies)
    src/
        engine/         Engine.js, GameLoop.js — composition root + fixed-step loop
        world/           World.js, Entity.js — authoritative state, tile kinds
        interaction/     InteractionSystem.js, RequirementEvaluator.js
        intent/          IntentSystem.js
        action/          ActionSystem.js, ActionInstance.js
        effects/         EffectSystem.js
        movement/        MovementSystem.js
        events/          EventBus.js
        color/           InfiniteColor.js — Cyclops Infinite Colour (BASE/
                         INFLUENCE/EXPRESSION over OKLCH, composition, recipes)
        presentation/    PresentationState.js (pure combine logic), PresentationSystem.js
                         — reactive visual responses + two base Motion slots
                         and three bounded Eye channel slots,
                         separate from World; DepthSystem.js — Cyclops Depth
                         (draw order, grounded shadows, reactive occlusion;
                         presentation-only); LightSystem.js — Cyclops Light
                         (layered, depth-aware colour-influence composition +
                         the lightning/flash event; presentation-only);
                         ParticleSystem.js — Cyclops Particles (pooled
                         emitter runtimes, spawn/evolve/expire, Depth/
                         Colour/Light/Motion reuse; render-clock, presentation-only);
                         ReflectionSystem.js — Cyclops Reflection (re-expresses
                         resolved Presentation for Water/Polished-Metal/Dark-
                         Mirror Surfaces; Light/Particle/Depth/Colour reuse,
                         bounded ripple primitive; render-clock, presentation-only);
                         ambientMotion.js — generic "start any authored
                         ambient clip at world-start" hook; depthPlacement.js
                         — the same generic pattern, for a static authored
                         presentation Depth
        observation/     ObservationSystem.js — structured "semantic twin" event bus
        eye/             EyePerformanceDefinition.js, EyePerformanceSystem.js
                         — optional semantic event/state bindings, bounded
                         LOOK/BLINK/PUPIL conflict, existing Motion delegation
        rendering/       Renderer.js, CanvasRenderer.js, Camera.js,
                         AssetRenderer.js — shared Cyclops Art asset draw
                         function (runtime + Cyclops Motion's preview panel)
        input/           InputSystem.js
        ui/              ContextMenu.js, DebugOverlay.js, InventoryPanel.js, Toast.js
        inventory/       Inventory.js
        art/             Cyclops Art: AssetModel.js (shared visual asset data +
                         pure functions), AssetRegistry.js, AssetStorage.js,
                         commands.js, ArtCanvas.js, main.js, ui/ (LayerPanel.js,
                         ColorPanel.js, ArtChrome.js, ArtDebugOverlay.js)
        motion/          Cyclops Motion: MotionClip.js (clip format + pure
                         sampling/editing), MotionClipRegistry.js,
                         MotionClipStorage.js, commands.js, main.js, ui/
                         (TrackPanel.js, PreviewPanel.js, MotionChrome.js,
                         MotionDebugOverlay.js)
        particles/       Cyclops Particles: EmitterDefinition.js (data shape
                         + normalization/validation), EmitterRegistry.js
                         (catalog by id, same shape as AssetRegistry/
                         MotionClipRegistry)
        surface/         Cyclops Surface: SurfaceDefinition.js (data shape
                         + normalization/validation), SurfaceRegistry.js
                         (catalog by id, same shape as EmitterRegistry/
                         AssetRegistry/MotionClipRegistry)
        scene/           Cyclops Scene: SceneDefinition.js (data shape +
                         normalization/validation — environment + event
                         bindings), SceneRegistry.js (catalog by id, same
                         shape as SurfaceRegistry/EmitterRegistry/
                         AssetRegistry/MotionClipRegistry), SceneSystem.js
                         (the runtime: enter/exit/reset, environment
                         activation, triggerEvent dispatch to existing
                         systems — including 'audio' — cooldown/budget/
                         re-entrancy safety, debug state + bounded event
                         trace), main.js (Cyclops Scene's own small
                         composition root for scene.html, mirroring
                         src/main.js — also wires Cyclops Audio; see below)
        audio/           Cyclops Audio: AudioAsset.js (raw sound data +
                         centralized seeded randomness), AudioDefinition.js
                         (data shape + normalization/validation — bus/space/
                         volume/pitch/priority/maxVoices/distance/
                         depthInfluence), AudioEffect.js (layered, authored-
                         delay compositions), AudioRegistry.js (catalog by
                         id, same shape as SceneRegistry/SurfaceRegistry/
                         EmitterRegistry/AssetRegistry/MotionClipRegistry),
                         AudioSystem.js (the runtime: one shared
                         AudioContext + bus graph, non-blocking unlock,
                         World/Screen spatialization, deterministic voice
                         budget/stealing, AudioContext-time layered
                         scheduling, ownership-based cleanup, dispose();
                         render-clock, presentation-only)
        content/         entities.js, interactions.js, items.js, testWorld.js,
                         ContentRegistry.js (placeable-content catalog),
                         MapSerializer.js (World <-> map JSON, shared by
                         Save/Load/Play), willowSeed.js (registers the seed
                         asset/clips below), lightSeed.js (registers
                         torch-flicker below), particleSeed.js (registers
                         every hand-authored EmitterDefinition — see README
                         "Cyclops Particles"), surfaceSeed.js (registers the
                         three required test SurfaceDefinitions — water/
                         polished-metal/dark-mirror — plus the Hearth Stone
                         production dogfood definition, createSurface(), and
                         their
                         placeable Cyclops Map presets; see README "Cyclops
                         Surface / Reflection"), sceneSeed.js (registers
                         "living-scene-01", Cyclops Scene's one showcase
                         SceneDefinition, and builds its small forest-
                         clearing World; see README "Cyclops Scene"),
                         audioSeed.js (registers every hand-authored
                         AudioAsset/AudioDefinition/AudioEffect — campfire
                         loop, tree/door/water one-shots, the layered
                         "thunder" effect; see README "Cyclops Audio"), seed/
                         (willowAsset.js, willowMotion.js, lightMotion.js —
                         genuinely authored, checked-in data)
        main.js          runtime composition root — wires everything above
                         together and starts the loop
        map/             Cyclops Map — a second composition root, reusing
                         everything above rather than duplicating it:
            main.js          editor composition root (owns editor-only state)
            EditorInput.js    Edit mode's own pointer/keyboard controller
            PlayMode.js       builds/tears down a real Engine session per Play
                             (also owns the per-session SceneSystem — enters
                             the map's `sceneId`, if any, on Play; exits on
                             Stop; see README "Cyclops Scene" — and the
                             per-session AudioSystem, disposed on Stop; see
                             README "Cyclops Audio")
            CommandHistory.js, commands.js — undo/redo (reused verbatim by
                             both Cyclops Art's and Cyclops Motion's own main.js)
            MapStorage.js     localStorage + JSON download/upload
            defaultMap.js     the initial test map, in map JSON form
            ui/              Palette.js, Inspector.js, Chrome.js — editor DOM UI
```
