# Artillery / Slingshot — plan and HARD STOP report

Date: 2026-10-01. Status: **HARD STOP before any game code.** I changed no
engine, content or validation file. Lantern Keeper, Tilt Marble and Dodge Dojo
remain stopped. All plans are uncommitted.

Paths are relative to `cyclops-play-engine-integrity-v0.1/cyclops-engine/`.

## Recorded rulings (user, 2026-10-01)

**R3 — World-Timed Resolution: accepted as recurring evidence from two
independent creations.** Sharpened definition: a world-owned process can reach
a resolution moment independently of player Intent, but Play Engine lacks a
simulation-clock path for that moment to:
- be announced;
- evaluate authoritative current World state;
- produce authoritative consequences.

The two routes stay recorded separately:
- **Dodge Dojo:** a strike reaches a moment the world has *scheduled*, and must
  inspect the player's current state.
- **Artillery:** autonomous world-owned movement reaches arrival or impact. That
  moment must be announced, inspect current World state, resolve the outcome,
  and return control.

Do not collapse the two routes into one implementation assumption.

Tilt Marble's silent rim and goal behaviour is supporting evidence only.
R3 is now a recurring pattern worthy of architectural review. That does
**not** authorise implementation.

**Design ruling: top-down Artillery is the intended design.**
- Planar shell movement is authoritative.
- The landing point is fixed at release.
- Travel runs autonomously on the simulation clock.
- The visible lob and height are presentation derived from that journey. They
  never become collision or trajectory truth.

**DEFERRED ALTERNATE DESIGN:** side-view, gravity or in-flight-wind Artillery.
It would deliberately demand different language, including retained or
evolving motion.

**Positive finding: player → world authority transfer works.** After release,
a non-player body continues autonomously toward an already-authored target on
the simulation clock while the player does something else. The failure is
world resolution and return, not the takeover itself.

**Caveats, preserved as findings and NOT established production practice:**
- `spawnEntity` exists in the v0.1 core but no content had used it before.
- The shell's `movement.target` is set as component data, bypassing `moveTo`.

## Ownership paragraph

- **Before release:** the player owns the aim (pull direction and strength)
  and the moment of release. Nothing contests the aim.
- **At release, authority passes.** The shell becomes a world-owned body and
  flies on its own. The player cannot steer it.
- **Landing:** when the shell lands or strikes something, the world resolves
  the shot from what is actually there at that moment, and the sling becomes
  the player's again.

What the player should feel: "I chose the shot; the world decided what it did;
now it's my turn again."

## Design interpretation (surfaced, not silent)

Cyclops World truth is 2D top-down, and height is Depth expression
(CYCLOPS-ARCHITECTURE "Depth: 2D truth, dimensional expression"). For a lobbed
shell with no drag or wind, the true ground track is a straight line at
constant speed to a landing point fixed at release. The arc is height, and
height is presentation. I therefore tested **top-down artillery**.

A side-view, Worms-style game (gravity bending the path in the World plane) or
any in-flight wind would be a different design. It would need retained,
influenced motion. That choice is yours.

## Requirements, from source

| Requirement | Verdict | Evidence |
|---|---|---|
| Player-owned aim | **PARTIAL** | No aim Intent shape exists (move/interact/cancel only, `src/intent/IntentSystem.js`). The standard player actor works as the sling pouch: its offset from the anchor is the pull, read at release through the completion `ctx` (probe A1). Finite aim choices via direct-control roles also exist. The player definition cannot be authored (`src/content/entities.js:109`). |
| Player-owned release | **EXISTS** | An ordinary Interaction: Intent → Action → completion effects (`src/action/ActionSystem.js:168-200`). It is gated by the sling's state (`targetStateIn`). |
| Authority passes to a world-owned body that evolves on the sim clock | **EXISTS, with caveats** | Probe A1–A4. `spawnEntity` (`src/effects/EffectSystem.js:63`) creates the shell with its `movement.target` set at birth. `MovementSystem.update` moves *any* entity with a movement target, not only actors (`src/movement/MovementSystem.js:56`). The shell then flies without input, on the sim clock, deterministically (identical replay, A4), while the player moves freely. |
| Authoritative resolution at landing or contact | **GAP** | Arrival clears the target (`MovementSystem.js:65-68`) but publishes nothing for a body that `moveTo` did not request (separate check: 0 events). Blocked contact is a silent stall with the target still set (A5). Nothing reads current World truth at the landing moment: the shell sits on the target and the target stays STANDING (A3). |
| Control returns after resolution | **GAP** (depends on the row above) | The sling stays FIRING forever (A3). Only an occurrence at resolution could legitimately make "release" available again. |
| Deterministic | **EXISTS** | Sim-clock flight; identical replay (A4). |

The spawn route works, but with three caveats:
- `spawnEntity` exists in the v0.1 core but **no content has ever used it**.
  The handoff warns against *promoting* spawning; using the existing Effect is
  not promotion, but it is new territory.
- The pre-set target is component data that bypasses `moveTo`, the documented
  API. It works because Movement reads plain data.
- A pre-placed shell cannot be launched, because no Effect sets an existing
  entity's movement target. Creating the entity with its target already set is
  the only way the simulation can take authority over a non-player body.

## Expressible alternate designs (not built, not counted)

- **Predicted outcome:**
  - How it works: compute hit or miss at release, then schedule the consequence
    and the sling reset at the predicted flight time (`scheduleAfter`).
  - Why it fails: probe A5 shows the prediction diverging from what actually
    happens. A gate closes mid-flight and the shell stalls at (284, 200), but a
    pre-computed result would still claim the hit.
  - This is not authoritative resolution.
- **Player-confirmed landing** (the established Move Network pattern):
  - How it works: finite aims, authored flight Motion, and an arrival
    confirmation that the player requests (as in Direct-Control Workshop).
  - Why it fails: authority returns only because the human confirms it. The
    world never resolves the shot.

## Smallest missing relationship

**When a world-owned body's autonomous evolution reaches its resolution
condition (arrival or contact), the simulation produces no authoritative
resolution.**

It has two layers:
1. The moment is not surfaced. Movement knows the arrival or blocking instant,
   but announces it only for moves a player actor requested.
2. Nothing evaluates current World truth at that moment to decide the
   consequence and hand the sling back.

## Comparison with existing findings (made after the finding)

- **R3 — World-Timed Resolution: RECURS.**
  - Artillery needs exactly R3's relationship: the world, not the player,
    chooses the resolution moment, and current authoritative state is read
    then.
  - Dodge Dojo reached it through a *scheduled* strike. Artillery reached it
    independently through a moment that *simulation evolution* reaches (landing
    or contact).
  - Difference that matters for review: a scheduled-only answer would not
    satisfy Artillery, and Artillery adds layer 1 (surfacing the moment).
  - Supporting, not counted: Tilt Marble's secondary findings (silent rim
    contact, unannounced goal arrival) have the same shape, but they were never
    reached as a primary blocker.
- **R1 — Contested Resolution: no.** Nothing contests the player's request,
  because after release the shell is world-owned.
- **R2 — Retained Motion: not needed for the top-down design.** Constant-speed
  ground track plus Depth arc is enough. It *would* be needed for side-view
  gravity or in-flight wind.
- **R4 — State-Shaped Resolution: no.**
- **P1 — Continuous Numeric Evolution: no.**

**Positive finding.** Authority *can* pass from a player-owned release to an
autonomous, deterministic, sim-owned world body using only existing v0.1
language. The gap is the return leg: resolution and hand-back.

## Tests I would write (not written: blocked)

These would live in `validation/artillery.html/.js`, registered in `validation/all.js`:

- Aim and Intent equal what the player sent.
- After release, no player input changes the flight.
- The same aim produces an identical flight on the sim clock.
- The shot resolves against what is at the landing point *at landing*. This
  includes a target moved, and a gate closed, during flight.
- One Observation per resolved shot.
- The sling becomes available only after resolution.
- Save and reload of non-default anchor and target layouts.
- STOP leaves the map byte-identical.

## Evidence

Disposable `artillery-probe.mjs` and `artillery-commit-check.mjs` (session
scratchpad only) use the real, unmodified engine modules. Output:

```text
A1 release: sling FIRING; shell spawned at anchor heading to (496,200)
A2 shell x at 30/60/90: 224/344/464 with no input; arrived (496,200)
A3 shell on target; target STANDING; shell landing emitted 0 events; sling FIRING forever
A4 identical trajectory on replay
A5 gate closed mid-flight: shell stalled at (284,200), target still set, 0 impact events
check: shell arrival -> movement:committed sources = [] (the A3 commit was the player's own move)
```
