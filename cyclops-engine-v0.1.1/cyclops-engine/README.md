# Cyclops Engine

**v0.1.1 — Reactive Presentation Foundation** (builds on the v0.1.0
Foundation milestone; see CHANGELOG.md for the full history)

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

There is no multiplayer, no skills, no crafting, no economy, and no map
editor here. There's one small test world, six interactions, and the
generic machinery that makes them work without a single
`if (entity.type === 'tree')` anywhere in engine code.

## Running it

No build step, no npm install. From the project root:

```
python3 -m http.server 8000
```

Then open `http://localhost:8000/` in a browser. That's it — everything
is plain ES modules loaded directly by `index.html`.

**Controls**

- **WASD / Arrow keys** — move directly, immediately
- **Left click** — move to a point, or perform the default interaction on
  whatever's under the cursor (walking into range first if needed)
- **Right click** — open a context menu of currently discovered
  interactions for whatever's under the cursor
- **F3** — toggle the debug overlay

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
presentation responses clear immediately, not linger; and inspect all of
this live via the F3 overlay, including a rolling list of the structured
events the presentation layer is emitting as you play.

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
calls the engine's generic `createEntity()`:

```js
import { createEntity } from '../world/Entity.js';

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
```

No base class to extend, no engine registration step. Spawn it into a
world with `world.spawnEntity(createBush(position, 'bush-1'))`.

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

## Project layout

```
cyclops-engine/
    index.html
    style.css
    README.md
    CHANGELOG.md
    src/
        engine/         Engine.js, GameLoop.js — composition root + fixed-step loop
        world/           World.js, Entity.js — authoritative state
        interaction/     InteractionSystem.js, RequirementEvaluator.js
        intent/          IntentSystem.js
        action/          ActionSystem.js, ActionInstance.js
        effects/         EffectSystem.js
        movement/        MovementSystem.js
        events/          EventBus.js
        presentation/    PresentationState.js (pure combine logic), PresentationSystem.js
                         — reactive visual responses, separate from World
        observation/     ObservationSystem.js — structured "semantic twin" event bus
        rendering/       Renderer.js, CanvasRenderer.js, Camera.js
        input/           InputSystem.js
        ui/              ContextMenu.js, DebugOverlay.js, InventoryPanel.js, Toast.js
        inventory/       Inventory.js
        content/         entities.js, interactions.js, items.js, testWorld.js
        main.js          wires everything above together and starts the loop
```
