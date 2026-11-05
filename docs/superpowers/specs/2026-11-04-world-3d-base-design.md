# Play Engine 3D base — Step 1: trustworthy free click movement, then a 3D World

Date: 2026-11-04. Status: design, awaiting the Owner's approval. Nothing is built.

## Why

The Owner wants the Cyclops Play Engine to become the one base format for making games, with a real third dimension, so that 3D
is "just another creation": a view of the same World, not a separate engine. Two views are planned on top of it (a free, turnable
3D view, and a fixed isometric "Miniclip" view for board-readable games such as Hero Line Wars), with today's top-down view kept.

The 3D World and its click movement already exist in a separate engine, EtheralEngine (`~/Documents/EtheralEngine`): rooms as data,
geometry-derived support and ramps, routed click-to-move, and exact replay of recorded human clicks. The Owner judges it about 80%
done. What stops it being trusted is movement: in the Owner's own tests the character **clips around corners**, or the Owner
**clicks somewhere clear and the character does not move at all**. Step 1 makes click movement trustworthy, then brings that World
into the Play Engine.

## The whole programme (for orientation; only Step 1 is designed here)

1. **3D World base** — this document.
2. View A: free 3D camera (tilt, turn, zoom), lights, shadows, occlusion, depth-aware effects. A free creation base, not an Old
   School RuneScape copy; tiles and click-to-move are optional layers a game chooses.
3. View B: fixed isometric view drawn from the same 3D World.
4. Free movement: Cyclops3D's WASD/jump controller as a second way to control.
5. Creation starter for the Cyclops CLI: seed, bot, `window.game` hook, run-and-screenshot agent tool, per-lane folders.

Each later step gets its own design.

## Step 1 in two phases

### Phase 1a — fix click movement in EtheralEngine

Work happens in EtheralEngine first, because its 820-check gate (`node validation/run.mjs`) and the recorded human click sessions
(`ethereal-capture-room-proving-ground-54.json`, `-256.json`) are the oracle every change is measured against. The Owner decided
this order.

**Success, in the Owner's words: "click freely."** Concretely:

- Clicks are short, sensible distances, as a person plays. The character does **not** need a clear straight line to the click:
  when something is in the way, it **shuffles around it** (slides along the edge, steps round the corner or pillar) and carries
  on, so movement stays fluent and never rigid to angle. In the Owner's words: "we should shuffle around everything to keep
  movement fluent and engaging." No dead clicks on reachable nearby spots.
- Step 1 is short-range fluency, **not** long-range pathfinding: no mazes, no finding the long way round to a distant ramp. That
  can be a later step if a game needs it.
- The character never clips: its body never enters or cuts across a solid, corner or edge, on any route the engine chooses.
- A click that is genuinely impossible (inside a solid, an enclosed spot, an unreachable height) does not move the character but
  gives a visible "can't go there" reaction. Silence is the failure; refusal with a reaction is fine.

**The Owner's two named proofs**, each recorded as a human-style click session that replays exactly and joins the gate:

1. **Angle onto a ledge**: clicking onto a ledge from a slant, not head-on. The character climbs it when it is climbable, or stops
   lawfully at the edge; it never clips into the ledge and never freezes.
   **The Owner's own failure (sketch, 2026-11-04):** the character stands just off the end of a long, slanted wall or ledge. The
   Owner clicks right at the tip of it, very close by, on a spot that is clear, and **the character does not move at all**. The
   Owner says real cases are even tighter than the sketch. This is the first case the diagnosis must reproduce and explain. Likely
   causes to check first: the click lands within one body width of the edge and is refused instead of being moved to the nearest
   spot the body fits; the click is close enough to count as already arrived; or the click ray hits the ledge's top or side
   instead of the floor beside it.
2. **Circling a round pillar**: a human-like run of clicks all the way around a round pillar. Every click moves; none clips.

Rooms today only have `box` and `wedge` solids, so a round pillar needs a new **cylinder** solid (support, collision, routing
envelope, rendering, strict loading). The proving-ground room (or a new proof room) gains one.

**How the fix is found** (builder's method, the Owner's constraint is only the outcome above):

- First diagnose, change nothing: replay both captures and the Owner's new sessions, and list every click that clipped or died,
  with its cause (refused as ambiguous/collapsed, swallowed by arrival radius, detour cutting a corner by less than the actor
  radius, and so on). The notes in `agentnote.md` and `docs/` record where corners and near-wall clicks are refused on purpose;
  those refusals are the prime suspects for dead clicks.
- Then fix causes, each against the replays.
- Ethereal's existing research rules (no fitted constants, evidence before feel, deterministic replay as the oracle) are respected
  where they do not contradict the Owner's success criterion. Where they do — a refusal that is principled but reads to the Owner
  as a dead click — **the Owner's "click freely" wins**, and the change is recorded with the evidence.

Done when: the gate passes, both named proofs pass in replay, the existing captures show zero clips and zero dead clicks on clear
paths, and the Owner plays it and it feels free.

### Phase 1b — bring the 3D World into the Play Engine

The proven Ethereal World (Space footprint and height, box/wedge/cylinder solids, derived walls, `resolveSupport`, `isPoseFree`,
routing and detours, click projection, strict room loading, capture/replay) moves into the Play Engine as its 3D World base.

- **The Play Engine is the home.** Its content, expressions, Map editor, lounge and CLI door keep working. Every existing game and
  map loads and plays unchanged, as a flat world.
- **Coordinates:** the Play Engine's ground plane stays `position.x / position.y`; height is added as a third value. Ethereal uses
  `x / z` for ground and `y` for up, so its code is adapted on the way in (the builder chooses the mapping and units; tiles are
  32 px today, Ethereal works in metres, and the conversion must be one documented place, not scattered).
- **Two spatial kinds, one interface:** a World is either today's tile grid (flat, the existing games) or an Ethereal-style
  geometry Space (3D). Movement and queries go through one spatial interface with both behind it. An authored tile map is **not**
  converted into solids internally — the Play Engine's rule "an authored Definition is consumed as-is, never converted into a
  second internal format" stands.
- **Existing expressions** (top-down renderer, Depth, Light, Particles, Surface, Audio) keep running on 3D Worlds by reading the
  ground position and ignoring height until a view uses it. No new view is built in Step 1; Views A and B are Steps 2 and 3.
- A minimal debug view of a 3D World inside the Play Engine is enough to see and click it (Ethereal's existing renderer may serve).

Done when: the Play Engine's own validation pages and the lounge still pass; Ethereal's gate and replays pass on the moved code
inside the Play Engine; a proof room (ledge, round pillar) plays by clicking in the Play Engine with the same zero-clip,
zero-dead-click result.

## Decided by the Owner

- The Play Engine is the base; 3D is a view of the same World.
- Views A and B both, chosen per game; top-down stays.
- A is a free creation base, not a tile click-to-move copy.
- Ethereal's World and click movement move into the Play Engine; Cyclops3D's free controller comes later (Step 4).
- Fix movement in Ethereal first, then move it across.
- Success is "click freely": short sensible clicks, shuffle around whatever is in the way, no clipping, no dead clicks; proofs: angle onto a ledge (incl. the ledge-tip failure), circling a round pillar. Step 1 is short-range fluency, not long-range pathfinding.
- **The Play Engine invariant "World state stays 2D" is retired** by this decision. All other "do not break" invariants in
  `CYCLOPS-HANDOFF.md` stand: input never waits on expression; visible properties are recomputed live; one Observation per real
  occurrence; the World holds no colours, particles, sounds or screen effects; authored definitions are consumed as-is; base
  colours are influenced, never overwritten; particles have no gameplay identity; reflection references real sources; audio never
  gates gameplay.

## Calls made by the designer (the Owner may overrule any)

- **The gate:** checks that are laws stay fixed (never an illegal pose, left/right symmetry, exact replay). Recorded outcomes
  that a real fix changes (frozen poses, verdict counts) are re-recorded, each with the evidence for the change.
- **Test sessions:** the builder generates human-style click sessions for both proofs and the Owner's ledge-tip failure with
  Ethereal's capture tool; sessions the Owner records later join them.
- **What moves across in 1b:** only the shipped movement path (the production defaults). Ethereal's lab variants stay behind.
- **EtheralEngine after 1b:** it is frozen as the archive the World came from. The code is copied across and reshaped freely;
  nothing is shared between the two repositories.
- **Play Engine systems in Step 1:** "walk to a point" and "walk into range to use something" work in 3D Worlds. Move-network,
  world-moment outcomes and the lounge's text view follow in a later step.
- **Sign-off:** 1b starts once the gate and both proofs pass. If the Owner then plays 1a and it does not feel free, the fix
  returns to 1a.
- **Location:** the Play Engine target is `cyclops-play-engine-integrity-v0.1/cyclops-engine`.

## Non-goals for Step 1

- No View A or View B, no new lighting or shadow work, no free WASD controller, no CLI creation starter.
- No change to Cyclops3D; its uncommitted Geometry Foundation V1 is the Owner's review gate.
- No tile-to-geometry conversion of existing maps, and no 3D editing in the Map editor yet (a later step decides that).

## Constraints

- Plain ES modules, no build step, no npm dependencies, hand-written WebGL (both engines are this way).
- EtheralEngine's gate and captures are the oracle for Phase 1a; nothing is called fixed without them.
- The Play Engine and EtheralEngine are separate repositories; commits stay in each, ending with
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Scratch work goes on `/media/fluffy/Scratch`.

## Left to the builder

- The exact diagnosis method and which refusal rules change.
- The cylinder solid's representation and routing envelope.
- The coordinate and unit mapping, and how the spatial interface is shaped.
- Whether Ethereal's renderer or a small new one serves as the Step 1 debug view.

## Addendum 2026-11-05: one Play Engine, and what 1b now carries

**Decided by the Owner (2026-11-05):**
- Everything lives under one Play Engine and its "expanded territories". Play Engine, EtheralEngine and Cyclops3D
  stop being three engines. EtheralEngine's World moves in now (Phase 1b). Cyclops3D's free controller follows in
  Step 4, and its old review hold no longer applies.
- Creator pieces are built in the Play Engine, never in Ethereal first.

**What Phase 1a delivered beyond this design**, which moves in with the World: units mode on EtheralEngine master
`b50c7de`:
- several units selected by click, box drag, Ctrl+A and groups;
- group click-to-move into formation slots;
- the player-standard agent controls (`window.game.agent`, plus a headless agent seat). These see only what the
  camera shows, act only through screen input, and keep to a human pace.

**Calls made by the designer (the Owner may overrule any):**
- **Units:** 1 metre = 1 tile = 32 px, the one conversion, in one module (`src/space/spaceScale.js`).
  - Play Engine `position.x` / `position.y` stay the ground plane in px. Height is `position.z` in px, measured to
    the feet.
  - Ethereal's metres and its x / z ground with y up stay inside the geometry space. Its moved code is not rewritten
    into px; the conversion happens only at the space boundary.
- **The seam:** `world.space`. Tile worlds get a tile space that wraps today's World methods, and their movement
  path stays exactly as it is, so the R3 movement golden file still holds. Geometry worlds get a `GeometrySpace`.
  It owns movement for every body in it: the ported click-freely mover, so "walk to a point" and "walk into range"
  shuffle round obstacles in 3D. Range stays ground distance in px.
- **MapData:** a geometry world is an ordinary Play Engine map with one new key, `space: { kind: 'geometry', room }`.
  `room` is an Ethereal V2 room, consumed as-is, never converted to tiles. A map without `space` is a tile map,
  exactly as today.
- **Creator formats extend the Play Kit, they do not replace it.** The Play Kit (`src/content/playKit.js`) is
  already the data game definition: kinds, items, verbs with if/do, start, goal, routines, `when` reactions,
  counters, seeded chance, and a validator that refuses unknown fields. The next plan, 1b part 2, adds to it:
  - **kinds:** a body in metres for geometry worlds, and an `asset` reference to a drawn or animated asset;
  - **triggers:** more `when` triggers (a unit enters an area, a timer, an interaction completed, a state changed);
  - **effects:** a few more (move a unit, win or lose, a variable);
  - **unit types:** for units mode.
  
  A map maker for geometry rooms comes after that, in its own plan. It grows from the existing Map editor
  (CommandHistory, the commands, the Inspector).
