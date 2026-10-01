# Aquarium Keeper — plan and HARD STOP report

Date: 2026-10-01. Status: **HARD STOP before any game code.** I changed no
engine, content or validation file. All plans are uncommitted.

Paths are relative to `cyclops-play-engine-integrity-v0.1/cyclops-engine/`.

## Recorded rulings (user, 2026-10-01)

**Aquarium Keeper is accepted as the third independent R3 finding.** It
remains HARD STOPPED. Do not redesign it around the existing pre-authored
schedule.

- **Open-loop autonomy exists.** Once started, deterministic pre-authored world
  changes continue on the simulation clock without further player input.
- **Closed-loop autonomy does not yet exist.** A world-owned process cannot
  reach a moment, inspect current authoritative World state, resolve from what
  is true now, and use that result to decide or continue what it does next.

The three R3 routes stay distinct. They are independent game findings
supporting the same architectural pressure:
1. **Scheduled resolution (Dodge Dojo).**
2. **Movement-reached resolution (Artillery).**
3. **Recurring closed-loop resolution (Aquarium Keeper).**

R3 has earned an engine-seam **proposal for review**, not implementation. See
`R3-WORLD-TIMED-RESOLUTION-REVIEW-BRIEF.md`.

## Intended design (stated before investigation, not reshaped afterwards)

A small tank. Three fish swim about on their own. Over time each fish grows
hungrier and the water slowly clouds. The keeper occasionally drops food or
cleans the water. A hungry fish notices food and swims to it, and the first
fish to reach a pellet eats it. Well-fed fish in clean water stay lively;
neglected fish slow down and sicken gradually. Nothing attacks the keeper, and
nothing ends abruptly.

## Ownership paragraph

- **The keeper owns** occasional interventions: when and where to feed, and
  when to clean. Nothing contests the keeper's request.
- **The world owns** everything else:
  - each fish's movement and choices;
  - hunger;
  - water quality;
  - who reaches the food first.
- **The contest** is neglect over time.

What the keeper should feel: "the tank lives without me; what I do matters,
and how the fish respond is theirs."

## Requirements, from source

| Requirement | Verdict | Evidence |
|---|---|---|
| World evolves with no continuous player input | **PARTIAL** | Probe Q1 sets `world:LIT → LEAFY/PECKISH → BLOOM/HUNGRY`. A finite authored schedule of state changes runs on the simulation clock with no further input and replays deterministically, using nested `scheduleAfter` (`src/effects/EffectSystem.js:74`; `src/world/World.js:222-243`). It is **open-loop**: fixed data chosen when scheduled. |
| An autonomous process can start by itself at PLAY | **GAP (minor)** | Nothing authoritative starts until a player action completes. Probe Q1: 3 s of PLAY changed nothing. Entity `create(position, id, params)` has no World access (`src/content/MapSerializer.js:194`). Scene's environment and ambient Motion are expression only (`src/presentation/ambientMotion.js:20-24`). A "switch the tank on" action works around this and fits the design. |
| Fish move on their own (authoritative) | **GAP** | Probe Q2: the fish stays at (300, 180) with no target. A destination reaches an existing body only through the player's Intent (`src/action/ActionSystem.js:65,108`). No Effect sets a movement target. Spawn-with-target (Artillery) is one-shot at creation. Looping ambient Motion can *show* swimming, but only as presentation. |
| Hunger and water drift over time | **PARTIAL** | Discrete steps work through the open-loop schedule. Graded drift has no owner, because no simulation-clock rule evolves a numeric value. |
| Keeper interventions are distinct | **EXISTS** | Intent → Action → Effects, separate from world timers and gated by tank state (`targetStateIn`). |
| Interventions change present state | **EXISTS** | Probe Q3: feeding sets the pellet FLOATING and the fish FED. |
| Interventions change the world's *subsequent* evolution | **GAP** | Probe Q3: the fish is FED at about 6 s, and the schedule set at switch-on still makes it HUNGRY at 8 s. Scheduled effects cannot read current state, and timers cannot be cancelled (`World.js:222-238`, no API). |
| Fish notice food and decide to pursue it | **GAP** | Nothing world-side reads current state to issue a fish's next move. The pellet stays FLOATING forever (Q3). |
| Eating resolves (first fish to reach the pellet) | **GAP** | No arrival occurrence exists for a world-owned body, and nothing evaluates it (see the Artillery check). |
| Neglect shapes how fish move | **GAP** (secondary) | Movement reads only target, constant speed and walkability. |
| Deterministic | **EXISTS** | Simulation clock; Q1 replay is identical. |

## Positive capability (recorded separately)

**Open-loop autonomous world evolution works.** After one player-started
action, a finite authored sequence of authoritative state changes runs on the
simulation clock with no further input, deterministically. Expression systems
can make it visible: `stateChanged` responses, Light ON/OFF, ambient Motion
and particles. That supports a "living backdrop" (plants growing, light cycles)
whose future is fixed in advance.

## Rejected workaround (recorded, not used)

The keeper's interventions could be made to revise the future by putting
hunger on a disposable "clock" entity. Removing that entity turns its pending
timers into silent no-ops (Q4: `changeEntityState` on a missing target returns,
`EffectSystem.js:51`). I rejected it because:
- entity identity would become a timer handle;
- hunger would no longer live on the fish;
- it would normalise spawn and remove churn into a runtime pattern.

## Smallest missing relationship (in Aquarium's own terms)

**Closed-loop autonomy.** A world-owned process cannot read current
authoritative state at the moments it advances. Every autonomous simulation
process is open-loop:
- timers apply data fixed when they were scheduled;
- Movement follows a target set once.

So the world's future cannot respond to what happened after it was set in
motion, including the keeper's interventions. Interventions are distinct and
change the present, but they are not consequential for how the world evolves
next.

Secondary: no Effect or world-side path can give an *existing* world-owned body
a new destination.

## Comparison with existing findings (made after the finding)

- **R3 — World-Timed Resolution: MATCHES, by both recorded routes.**
  - The scheduled hunger step is a world-chosen moment that must read current
    state ("fed since?"). This is the Dodge Dojo route.
  - A fish arriving somewhere is a moment reached by autonomous movement, which
    must be announced and evaluated to choose the next move or to eat. This is
    the Artillery route.
  - New in Aquarium: the moments *recur*, and their consequence must *continue
    the same process* (next tick, next destination). Neither Dodge Dojo nor
    Artillery needed that.
  - I am reporting this as a candidate third independent R3 finding, for your
    acceptance. I did not design toward it: it was the first break in the
    stated loop.
- **P1 — Continuous Numeric Evolution: applies to the graded parts.** Gradual
  hunger and water clouding need it. The discrete version avoids P1 but still
  hits the closed-loop gap, so P1 is secondary here.
- **R4 — State-Shaped Resolution: analogous, not identical.** Neglect shaping
  how *world-owned* fish move resembles R4, but R4 is defined for player-owned
  actions. Secondary.
- **R1 — Contested Resolution: no.** Nothing contests the keeper.
- **R2 — Retained Motion: no.** The fish need successive destinations, not
  momentum.

## Tests I would write (not written: blocked)

These would live in `validation/aquarium-keeper.html/.js`:

- With no input after switch-on, the tank evolves deterministically on the sim
  clock.
- Feeding changes the fish's next hunger step, not only its present state.
- A hungry fish pursues the nearest pellet, and only one fish eats it.
- A neglected fish moves measurably slower than a fed one.
- Keeper Intent always equals what the keeper sent.
- One Observation per meaningful world event (eat, sicken, recover), never one
  per step.
- Save and reload of a non-default tank layout and timings.
- STOP leaves the map byte-identical.

## Evidence

Disposable `aquarium-probe.mjs` (session scratchpad only) uses the real,
unmodified engine modules. Output:

```text
Q1 before any action (3s): DARK/SPROUT; after switch-on, 9s no input:
   tank:LIT plant:LEAFY fish-1:PECKISH plant:BLOOM fish-1:HUNGRY; replay identical
Q2 fish at (300,180) after 9s, movement.target null
Q3 fed at ~6s -> FED; 3s later HUNGRY (old schedule); pellet FLOATING forever
Q4 removing a clock entity silences its pending timer (rejected workaround)
```
