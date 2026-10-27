# 1 · Play Engine capability inventory for social worlds

Repository reality on 2026-10-25, read from source (paths under
`cyclops-engine/` unless said otherwise). "Present" means the engine does it
today and The Commons used it; "absent" means nothing in the engine does it,
and the gap is named rather than papered over.

## World and entities — present

| Capability | Where | What The Commons used |
|---|---|---|
| 2D tile World, `grass`/`stone` walkable, `water`/`wall` blocking; blocking entities block their tile | `src/world/World.js` | a walled green with a gate, a path, a plaza, a pond; trees, board and stone block |
| Entities: id, type, position, orientation, discrete `state`, tags, components; one `player` per World | `src/world/Entity.js`, `src/content/entities.js` | 7 ordinary definitions (`commonsContent.js`) |
| Content definitions registered by id; MapData (`formatVersion` 1) lists `definition/id/position/initialState/params` | `src/content/ContentRegistry.js`, `MapSerializer.js` | `seed/the-commons.map.json`, plus marks added per visit |
| Authoring validator for Scene / Move / world-moment references | `AuthoringReferenceValidator.js` | the base map validates clean; the test asserts it |
| Deterministic fixed-step simulation; timers on `dt`; no randomness | `src/engine/GameLoop.js`, `World.scheduleAfter` | the bell returns to STILL after 2.5 s |

## Acting — present

| Capability | Where | Used |
|---|---|---|
| Intent is the only input: `intentSystem.setIntent(actorId, {type:'interact'|'move', …})` | `src/intent/IntentSystem.js` | every `do`, `walk`, `mark` |
| Interactions are data: `targetTags`, `requirements`, `range`, `duration`, `priority`, `getEffects(ctx)`, optional `getAvailability(ctx)` | `src/interaction/InteractionSystem.js` | `sit rise ring light snuff leave-mark` |
| Requirement types: `actorHasCapability`, `targetHasTag`, `targetStateIn`, `inRange` (and nothing else) | `RequirementEvaluator.js` | `targetStateIn` + `inRange` only |
| Discovery (`discover`) returns every applicable interaction with availability and reasons; `getDefaultInteraction` picks by priority | same | `look` shows the right-click list; `do <thing>` requests the default |
| Action lifecycle: move-to-interact, re-validation on arrival, bounded approach, `action:started/completed/failed/cancelled` events | `src/action/ActionSystem.js` | the mark is recorded only on `action:completed` |
| Effects: `giveItem removeItem changeEntityState changeCollision spawnEntity removeEntity scheduleAfter emitEvent` (+ `armWorldMoment`) | `src/effects/EffectSystem.js`, R3 | state changes, a spawned mark, a scheduled un-ring, an event naming the mark |
| Movement: straight line with sliding, no pathfinding; player 130 px/s; blocked bodies stall | `src/movement/MovementSystem.js` | walks on the green; the pond and trees must be skirted by the agent |

## The world acting on its own — present within R3 V1

| Capability | Where | Used |
|---|---|---|
| World moments: armed by an effect (`after` seconds, or `on: ARRIVED/BLOCKED` for opted-in bodies), one check (`withinDistance` or `stateIn`), outcomes `changeEntityState`, `removeEntity`, `armWorldMoment`; never touch Intent; ≤ 32 pending; one Observation each | `src/world-moment/`, `WorldMomentDefinition.js` | a taken bench checks its own state, then the sitter's distance, every second, and frees itself (two chained moments; nothing new) |

## Reading — present

| Capability | Where | Used |
|---|---|---|
| EventBus with world, action, inventory, movement and move-control events | `src/events/` | the lounge's "happened" list |
| Observation system: one structured record per real occurrence | `src/observation/` | `world.moment.resolved` |
| `inspect` interaction (range unlimited, duration 0) emitting `interaction:inspected` | `content/interactions.js` | reading a mark is a real World act |

## Presentation — present, presentation-only

`colorByState`, `presentation.responses` (shake, scale, particles, audio,
light flash), Depth, Light, Particles, Surface, Audio. Audio and particles
never gate play (headless runs with Audio disabled). Known debt: an exception
inside a presentation response escapes into the authoritative effect list
(expression isolation, handoff Debt register). The Commons keeps responses
minimal (scale/shake, one existing bell sound).

## Persistence and identity — mostly absent

| Need | State | Consequence for a social world |
|---|---|---|
| Save a *live* World | **absent by design**: STOP disposes the Play stack; pending moments never enter MapData | a visit cannot be resumed as a World; whatever persists must be re-authored into a fresh map |
| Authored map persistence | present: MapData JSON, Map editor's `MapStorage` (browser localStorage), seed modules, the lounge's saved-creation store | per-visit authoring from a record is the available path, and the one used |
| Words/parameters in an act | **absent**: an Interaction cannot read its Intent's parameters (observed in P3) | text cannot pass through the World; it is held by the asker and bound on completion |
| More than one actor in a World | **absent**: one `player`; no NPC input; no network, no server in the engine | no live shared presence; sessions are independent Worlds |
| Identity | **absent**: nothing authenticates; the lounge records labels as claims, with the Chat participant id when bound | every attribution is "unverified claim" until Cyclops CLI provides identity |
| Live presence between sessions | partial: lounge session records with a freshness window; `who` | "who is here now" is a reader's inference from fresh records, never a World fact |

## The lounge — present

Headless real PlayMode in Node 22 (`lounge/headless.mjs`), the line/JSON/MCP
session, the meter with typed stops, atomic session records, an append-only
ledger, a saved-creation store with publish/unpublish, a headless browser-gate
runner. The Commons adds adapter hooks (own commands, look annotation, event
quieting, a stop hook) and its own record (`lounge/commons.mjs`).

## Catalogue and pages — present, not used

Home lists catalogue entries that name a page; a saved creation references a
base page. The Commons has no page yet, so it is lounge-only and `games` says
so. A human door is the recommended next increment.
