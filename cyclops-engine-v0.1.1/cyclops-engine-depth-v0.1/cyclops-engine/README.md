# Cyclops Engine

**v0.1 — Foundation, Reactive Presentation, Cyclops Map & Cyclops Depth**
(see CHANGELOG.md for the full milestone-by-milestone history)

Cyclops Engine is the beginning of a lightweight game engine and creation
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

4. **The world Cyclops Map edits is the world Cyclops Engine runs.**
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

There is no multiplayer, no skills, no crafting, no economy, no
terrain sculpting, and no procedural generation. There's one small
test world, six interactions, a small first map editor, a first slice
of presentation-only depth, and the generic machinery that makes them
work without a single `if (entity.type === 'tree')` anywhere in engine
code.

## Running it

No build step, no npm install. From the project root:

```
python3 -m http.server 8000
```

Then open `http://localhost:8000/` in a browser to play, or
`http://localhost:8000/map.html` to open **Cyclops Map** and edit the
same world. Both are plain ES modules loaded directly — no bundler,
no build.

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
| Rendering | `src/rendering/` | Renderer is an abstract contract; CanvasRenderer is the only file touching a 2D context, and only ever asks presentation "how should this look," never "what does this mean." |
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

Cyclops Map is Cyclops Engine's first visual editor: a small, real level
editor that opens, edits, and saves the actual world Cyclops Engine runs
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

Cyclops Engine is, and remains, a 2D engine. Cyclops Depth's whole job is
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

## Rendering boundary

`Renderer` (`src/rendering/Renderer.js`) is a one-method abstract
contract: `renderFrame(frameState)`. `CanvasRenderer` is the *only* file
in the project that touches `CanvasRenderingContext2D` — gameplay code
produces plain data (entities with a `renderable` component describing a
shape/color/state-based color), and `CanvasRenderer` decides how to turn
that into pixels. A future WebGL/WebGPU renderer would implement the same
contract and consume the same `FrameState`; nothing in `World`,
`InteractionSystem`, `ActionSystem`, or content would need to change.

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
presentationSystem, observationSystem }`) is also exposed purely as a
debugging convenience — the same spirit as the F3 overlay, not part of
the engine's architecture.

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

## Project layout

```
cyclops-engine/
    index.html          runtime entry point
    map.html             Cyclops Map entry point
    style.css            shared base styles (context menu/toast/inventory)
    map-style.css         Cyclops Map's own editor chrome styles
    README.md
    CHANGELOG.md
    src/
        engine/         Engine.js, GameLoop.js — composition root + fixed-step loop
        world/           World.js, Entity.js — authoritative state, tile kinds
        interaction/     InteractionSystem.js, RequirementEvaluator.js
        intent/          IntentSystem.js
        action/          ActionSystem.js, ActionInstance.js
        effects/         EffectSystem.js
        movement/        MovementSystem.js
        events/          EventBus.js
        presentation/    PresentationState.js (pure combine logic), PresentationSystem.js
                         — reactive visual responses, separate from World;
                         DepthSystem.js — Cyclops Depth (draw order, grounded
                         shadows, reactive occlusion; presentation-only)
        observation/     ObservationSystem.js — structured "semantic twin" event bus
        rendering/       Renderer.js, CanvasRenderer.js, Camera.js
        input/           InputSystem.js
        ui/              ContextMenu.js, DebugOverlay.js, InventoryPanel.js, Toast.js
        inventory/       Inventory.js
        content/         entities.js, interactions.js, items.js, testWorld.js,
                         ContentRegistry.js (placeable-content catalog),
                         MapSerializer.js (World <-> map JSON, shared by
                         Save/Load/Play)
        main.js          runtime composition root — wires everything above
                         together and starts the loop
        map/             Cyclops Map — a second composition root, reusing
                         everything above rather than duplicating it:
            main.js          editor composition root (owns editor-only state)
            EditorInput.js    Edit mode's own pointer/keyboard controller
            PlayMode.js       builds/tears down a real Engine session per Play
            CommandHistory.js, commands.js — undo/redo
            MapStorage.js     localStorage + JSON download/upload
            defaultMap.js     the initial test map, in map JSON form
            ui/              Palette.js, Inspector.js, Chrome.js — editor DOM UI
```
