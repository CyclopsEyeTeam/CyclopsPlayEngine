# Goblin Bell Slingshot — Artillery V1 creation return

Date: 2026-10-01. **Accepted** as a successful resurrection of Artillery V1.
**Uncommitted**: held for human play review. Do not preserve or commit it
before the owner has played it.

Paths are relative to `cyclops-play-engine-integrity-v0.1/cyclops-engine/`.
Baseline: R3 V1 preserved at commit `c81efba` /
tag `cyclops-world-timed-resolution-v1`.

## Status

| Item | Status |
|---|---|
| Artillery V1 resurrected by R3 | **YES** |
| Zero Play Engine mutation | **YES** — nothing outside `src/content/` differs from the R3 V1 tag |
| Core ownership loop expressible | **YES** |
| Human feel | **UNVERIFIED**. Human play so far has driven these passes: THINK (the guide), the direct mouse hold, the physical sling, the relational sling, the live held pull (the sling resists being drawn), player reach with stronger resistance (the hand belongs to the body), possibility (impossible holds cannot exist), drawn scale (the reach derived from the drawn body), scale reconciliation (the sling rebuilt for that body: full power standing still; approved in play), and loaded direction (a loaded sling turns only as freely as it yields). The next human play is pending. |
| R5 — Contact Termination | **Single-game finding** (provisional; not proposed) |
| P2 — Multi-Entity World Query | **Pressure under observation** (not a GAP, not a proposal) |
| P3 — Held Relational Pre-Commit Resolution | **Single-game pressure, provisional** (not a system, engine API, drag framework, physics, force or constraint engine) |
| P4 — Possibility Assertion | **Single-game pressure, provisional** (not collision, IK, a capability system, a constraint or physics engine) |
| P5 — Represented Scale Constraint | **Single-game pressure, provisional** (not an anatomy, skeleton, IK or scale system) |
| Expression isolation failure | **Production-reachable debt** (recorded; not fixed) |
| Artillery V2 (side-view / gravity / wind) | **DEFERRED** |

## The game

A top-down hilltop range: one sling, a pouch of 7 stones, four goblin bells.
Two of the bells sit in pits whose lids the goblins open and shut. The first
stone wakes the goblin camp: the war drum booms and the lid rhythm starts.
Ringing every bell lowers the goblin banner, which is the authoritative success
state. A clean round uses 5 stones (one opening shot, then four hits).

**Scope ruling (accepted):** the field is an open hilltop. Blocking
barricades were removed because obstacles are not fundamental to Artillery
V1's ownership loop (see R5). BLOCKED support and its validation remain. The
shipped field does not need to produce BLOCKED.

### Ownership

- **Player:** aim (standing behind the sling *is* the pull), the release
  decision, and free movement during flight. Release is an ordinary
  Interaction.
- **World after release:**
  - the stone's identity;
  - its body-owned planar destination and speed, fixed at release from the
    resolved sling (see "The relational sling"); originally sling + pull × 3.2,
    (distance ÷ 0.8 s);
  - its ARRIVED/BLOCKED truth;
  - the World read at resolution;
  - the hit/miss consequence;
  - the sling returning READY;
  - the success banner.
- **Not predicted at release:** only the landing point is fixed then; no
  target is selected.

### Files (uncommitted)

| Kind | File |
|---|---|
| NEW | `src/content/goblinBellContent.js` — definitions, release interaction, content-authored sounds |
| NEW | `src/content/seed/goblin-bell-slingshot.map.json` — saved Map: 18 world moments, 3 particle bursts, 7 stones |
| NEW | `goblin-bell.html`, `src/content/goblinBellPage.js` — playable page (HUD reads World; never authority) |
| NEW | `src/content/goblinBellSling.js` — the sling's bands (resolveSling, bandLimit) and the live held pull: body → reachable hand → resolved pouch, with possibility (VALID / CONSTRAINED / BROKEN: reach, frame, the bands' stretch limit) and the loaded turn (along the load line as ever; across it only by the turn's yield) (advanceHold, settleHold, holdPossibility, armStrength, holdStrain, holdTurning, aroundSling); build identity; pure content |
| NEW | `src/content/goblinBellThink.js` — the sling's physical presentation (forks, bands, pouch, release snap, stone departure) and THINK, all drawn from the solved sling; expression only |
| NEW | `validation/goblin-bell-sling-inspector.html` — development-only inspector: the body (draggable), pointer, hand and pouch, the hold's status and reason (VALID / CONSTRAINED / BROKEN), the frame and the bands' limit, why a hold makes its landing, and how the loaded sling turns (bearings, still to turn, the turn's yield, a three-second trace strip); old model alongside |
| NEW | `src/content/goblinBellHold.js` — the mouse hold on the sling's pouch (press, drag, let go): reads the pointer and the player's position, keeps the pointer request, reachable hand and resolved pouch apart, loses the grip the moment the hold becomes impossible; page input only |
| NEW | `validation/goblin-bell-slingshot.html` / `.js` — 89 creation checks (G82–G89 for loaded direction, G77–G81 for scale reconciliation, G73–G76 for drawn scale): G01–G15 at acceptance, G16–G23 for THINK, G24 for the real page, G25–G37 for the hold, G38–G46 for the physical sling, G47–G53 for the relational sling, G54–G59 for the live held pull, G60–G65 for player reach, stronger resistance, the combined traces and authority, G66–G72 for possibility |
| CHANGE | `src/content/entities.js` — one content import |
| CHANGE | `src/content/interactions.js` — registers the release (the only code-interaction path that reaches Map PLAY) |
| CHANGE | `validation/all.js` — suite registration |
| DOCS | this report; R5/P2 addendum in `GAME-CREATION-FINDINGS-REVIEW.md`; debt and frontier in `CYCLOPS-HANDOFF.md` |

### Validation at acceptance

- Goblin Bell validation: **15/15**, five consecutive runs.
- R3 Gates A–D: 24/24, 15/15, 11/11, 16/16.
- Movement golden: byte-identical, 70,466 bytes.
- Complete suite: 69 suites, 3011 checks.
  - The only failures are PRE-EXISTING: the `ziloplayer-integration`
    aggregate timeout on every run, and the `perceptable-showcase-v0` pixel
    check on one run, which is the same check as the run-start baseline.

## R5 — Contact Termination (provisional single-game finding)

**An autonomous movement attempt cannot terminate at its first contact with
blocking World truth while preserving existing ordinary-body Movement
semantics.**

Evidence comes from Goblin Bell Slingshot only. **Do not propose or implement
R5.** Wait for independent creation pressure.

### Mechanism (source)

An opted-in body (`movement.announcesOutcome`) uses the same contact response
as every body. When its next position is not walkable, `MovementSystem` slides
along the free axis. The per-step direction is renormalised toward the target
each step. After a glancing contact, the remaining offset along the wall
therefore shrinks geometrically, and the slide decays toward zero speed. BLOCKED
is announced only when a step makes *exactly* zero positional progress
(head-on, or a corner), or on an existing give-up branch. Glancing contact
"skates" for many seconds before that happens, or slides around the obstacle
and arrives beyond it.

### Measured skating (real `World` + `MovementSystem`, all pulls at 3-px spacing, 3663 aims)

| Field | Clean arrival ≤ 0.83 s | Arrived after skating | BLOCKED ≤ 1.25 s | BLOCKED after skating | > 2 s | Worst |
|---|---:|---:|---:|---:|---:|---:|
| Barricades + palisade (draft 17×15) | 987 | 264 | 228 | 2184 | 2064 | 17.3 s |
| Palisade/border only (draft 17×15) | 1583 | 0 | 237 | 1843 | 1732 | 15.3 s |
| Open hilltop (shipped 24×24) | **3663** | 0 | 0 | 0 | **0** | — |

Additional measurements:
- The first headless playthrough on the barricaded draft hit a shallow-angle
  rampart. Release came at step 29; the shot completed (BLOCKED) at step 694,
  about 11 s later, and the sling stayed FIRING throughout.
- Validation G14 pins the shape. A validation-local wall met at a glancing
  angle keeps the stone skating for **11.2 s**. On the shipped field, all 910
  sampled pulls land within the 0.8 s flight.
- A **head-on** wall terminates promptly as one BLOCKED resolution
  (validation G03).

Consequence for creation: blocking obstacles cannot be authored as projectile
stoppers. They are deferred, not worked around.

## P2 — Multi-Entity World Query pressure (pattern under observation)

R3 V1's checks are deliberately single-relationship. `withinDistance` names
one `other`, `stateIn` reads one subject, and each subject holds at most one
pending moment per trigger. When gameplay must inspect several entities, the
authored world moments become **serial chains**. This is currently
expressible and is **not a blocker**. **Do not broaden R3.** No collection
queries, selectors, predicates or target search.

### Shape in Goblin Bell

- **Landing:** "which bell, if any?" is 4 chained links (`stone-lands` →
  `stone-near-bell-4` → `stone-near-bell-1` → `stone-near-bell-2`), each
  armed 0.04 s after the last. Pit bells come first, so their lid is read
  soonest.
- **Success:** "all bells rung?" is 4 chained links (`all-rung-1…4`) across
  bells and broken lids. Only the last can lower the banner.
- **Bobbing pit bells:** each needs a separate lid entity. The bell's own
  pending lid-rhythm moment would otherwise make a hit check on the bell
  `already-pending`.
- **Waking the camp:** the first-shot wake is a content conditional on the
  drum's state, so the authored wake moment is armed exactly once.

### Measured cost (one complete round, 5 stones)

| Shot | Chain links | Ring | Success links | Resolutions (and resolution Observations) | Decision after landing | Last moment after landing |
|---|---:|---:|---:|---:|---:|---:|
| Opening miss | 4 | 0 | 0 | 4 | +9 steps | +9 steps |
| bell-1 hit | 3 | 1 | 2 | 6 | +9 | +15 |
| bell-2 hit | 4 | 1 | 3 | 8 | +12 | +21 (0.35 s) |
| bell-3 hit (pit) | 1 | 1 | 4 | 6 | +3 | +15 |
| bell-4 hit (pit, success) | 2 | 1 | 4 | 7 | +6 | +18 |

Of the 18 authored world moments, six exist only to serialise multi-entity
queries: the three extra landing links and three extra success links.

## Production-reachable expression isolation debt

The accepted synchronous expression-error risk is now **reachable through
ordinary production content**. Goblin Bell is the first R3 content whose
presentation responses use `visual.audio`, `visual.particles` and
`visual.lightFlash`. **Not fixed in this creation run.** Do not change
EventBus, EffectSystem, audio, particles, presentation or interaction
processing here. Remediation is a separate architectural/debt task with its
own review.

### Reproduction

1. Open `goblin-bell.html` (PLAY active).
2. Make an expression call throw, for example
   `window.__goblinBell.play.audio.trigger = () => { throw new Error('x'); }`.
   Any of `audio.trigger`, `particles.triggerBurst` or
   `light.fireLightning` does the same.
3. Release: `play.engine.intentSystem.setIntent('player', { type: 'interact', targetId: 'sling-1', interactionId: 'goblin-bell:release' })`.

Call path:

```
ActionSystem._completeAction → EffectSystem.apply → changeEntityState(sling-1 → FIRING)
  → EventBus.emit('entity:stateChanged') → PresentationSystem._onStateChanged
  → _triggerTimed → audioSystem.trigger(visual.audio)  ✗ throws
```

### Consequence

- **Partial application.** The effect list stops after its first effect. The
  sling is **FIRING**; the pouch is **unspent** (`STONES-7`); **no stone** was
  created; **nothing** is pending. Release then stays unavailable (sling not
  READY), so the round is soft-locked.
- **Live PLAY halts.** The exception escapes `GameLoop._frame` before it
  schedules the next frame. After the failing step the simulation advanced
  **0** further steps and rendered no frame. The player could not move (a new
  move Intent was never processed), and the page HUD still showed "Stone in
  the air…".
- **Recovery:** only STOP followed by PLAY ("New round"), which restarts from
  authored truth.
- **Not affected:** graceful expression failure modes are identical to normal
  play (validation G10): Web Audio unavailable (AudioSystem's designed no-op
  path), particles off, light flash off, audio muted, or no expression at all.

## THINK — the drawn aiming guide (after the first human play, 2026-10-02)

*The sections below record each pass in order. Where they mention 3.2, 40 px or
110 px, "The relational sling" has since replaced those rules.*

The first human play showed that aiming by standing behind the sling and
reading pull % and angle numbers made the player reason from numbers. THINK
gives the pull a spatial language before the player commits it.

**What the player sees.** It is drawn while a click on the sling would release
right now: the sling is READY, the player is within reach and has pulled at
least 40 px, stones are left, and bells are still hanging. It shows:
- a short warm **band** from the sling to the player, a little thicker the
  harder the pull;
- a **dashed line** from the sling to where the stone would be asked to land,
  slightly brighter the harder the pull;
- a **landing marker**: a cream ring with a centre dot and a dark edge, so it
  reads on grass and on a bell.

It moves live as the player walks. It disappears in the step that releases,
stays away for the whole flight and resolution, and returns the moment the
sling is READY again. It also disappears when the player is too close, out of
reach, the pouch is empty, every bell has rung, or PLAY stops. The pull %
and angle numbers stay in the side panel as secondary information. They now
show by the same rule as the guide; otherwise the panel says "Step behind the
sling, within reach, to pull it back."

**Ownership.**
- THINK lives in `goblinBellThink.js` and draws on its own overlay canvas
  laid over the range.
- It reads the World, asks the release Interaction's own full validity check
  (`checkFullyValid`, the check the release itself must pass), and draws.
- It creates no entity, spends no stone, arms no moment, sets no Intent,
  selects nothing, and is never saved.
- If drawing throws, THINK switches itself off with one console warning, and
  play continues untouched.
- It is not a Play Engine system and adds no engine API.

**One calculation.** `landingFor(actor, sling)` in `goblinBellContent.js` is
the single meaning of the pull: sling + (sling − player) × 3.2. The release
fixes it on the stone; THINK draws it beforehand. The release's arithmetic is
unchanged; it was moved into this function, not rewritten.

**Prediction boundary.** THINK expresses only the landing *request*. It does
not predict which bell is hit, whether a lid will be open, ARRIVED or
BLOCKED, the R3 outcome, or future World state. G21 proves this. The same
drawn landing on the open pit bell rings it when released early. Released
late, the goblins shut the lid mid-flight and R3 answers "Clonk".

**Validation (G16–G24).**

| Check | Proves |
|---|---|
| G16 | Shown exactly while a release is possible; cleared in every other case. |
| G17 | It updates live while walking. |
| G18 | 400 readings each change no World byte, Intent, entity, stone, moment, event or Observation. |
| G19 | At 36 pulls, the drawn endpoint `===` the stone's fixed target, and the marker sits on that point. |
| G20 | It is cleared on release and returns on READY. |
| G21 | The same preview can ring or clonk. |
| G22 | A full round is identical with no THINK, with THINK every step, and with a THINK that throws. |
| G23 | Repeated aim, release, STOP and PLAY leak nothing; snapshots are byte-identical to runs without THINK; the authored bytes are restored. |
| G24 | On the real page, a real press on the sling releases exactly what was drawn. |

Mutants, each reverted after its run:

| Mutant | Caught by |
|---|---|
| A rounded "approximate" landing | 4 checks |
| Guide shown regardless of validity | 5 |
| A 1e-6 px nudge of the player | 8 |
| A re-issued Intent | 3 |

## The hold — direct mouse control (after the second human play, 2026-10-02)

THINK answered "where would this land?", but the mouse still aimed indirectly.
The player clicked the grass to move the character into a pull, read the
guide, then clicked the sling. Now the mouse is the player's hand on the
sling.

**The gesture.**
- **Press** on the sling (within 24 px) to take hold. The cursor shows `grab`
  over a READY sling and `grabbing` while held.
- **Drag** away from it. The pouch follows the pointer, never further than
  110 px from the sling. The stone flies the opposite way, 3.2 × as far.
- **Let go** to shoot.

While held, THINK draws the hold itself:
- two bands stretched from the sling's prongs to the pouch, thinner and
  warmer, tan to orange, the harder the pull;
- the pouch;
- a faint reach ring at 110 px, which brightens at full draw;
- an inner ring at 40 px, which brightens while the pull is too short;
- once the pull is a real release, the dashed line and landing marker.

Drawing past the reach ring, even far outside the field, holds at full draw
in that direction. A pull under 40 px, a tap, Escape, a lost pointer or a
pointer-cancel fires nothing. STOP or "New round" also ends a hold without
firing. The panel says "Holding the sling. Let go to shoot." and shows the
pull numbers. A press that fires nothing says why ("Too short a pull…",
"Walk back to the sling…").

**One meaning of pull.** A pull is the vector from the pouch to the sling.
- The body makes it by standing behind the sling: `bodyPull`.
- The hand makes it by dragging: `pullToward`, clamped to 110 px.

Both releases use the same `releaseRuleFailures` (40 px, stones, banner), the
same requirements (READY sling, player within 110 px), the same
`releaseEffects` and the same `landingFor(pull, sling)`. G28 fires eight
pulls both ways and gets identical targets, speeds, states and armed moments.

**Authority.**
- Holding and dragging change nothing in the World and set no Intent.
- Letting go sets one Intent, `{ type: 'interact', interactionId:
  'goblin-bell:release-held', pull }`, so the pull travels with the player's
  own Intent.
- The engine gives interactions only `{ actor, target, world }`. So the page
  registers, per PLAY run, a held release that reads the pull from that
  run's IntentSystem. Its target tag matches no entity, so it never appears
  in a menu or as a click default.
- The engine is unchanged. After release the World owns the stone exactly as
  before, and R3 decides on arrival (G34).

**Click ownership.** The hold claims a left press on the sling
(`preventDefault` on `pointerdown`). The browser then sends no compatibility
`mousedown`, so the ordinary click input never also walks or click-releases.
A left press anywhere else is untouched and still walks. A right press on the
sling still opens its menu.

**The standing control is kept as the alternate.** With no hold, THINK draws
the standing guide at about half strength. Release comes from the sling's
right-click menu, "Release (N stones left)". A left click on the sling no
longer releases from where the body stands: a press on the sling always
means the hold.

**The character need not move.** From the spawn point (72 px from the sling)
every shot is reachable by the hold alone. G36 plays a whole round of five
held shots without the player moving. Taking hold needs the player within
the sling's 110 px reach, as the release always has.

**Validation (G24–G37).**

| Check | Proves |
|---|---|
| G24 | The real page. |
| G25 | A press alone changes nothing. |
| G26 | Dragging changes only THINK; the Intent object is untouched. |
| G27 | Press ownership: the sling never walks; the grass still walks. |
| G28 | One meaning of pull: held and body give identical releases. |
| G29 | Exactly one release, one stone spent, one stone made, target = final THINK endpoint. |
| G30 | Cancel, lost capture and Escape fire nothing. |
| G31 | Invalid pulls and refused holds fire nothing; exactly 40 px fires. |
| G32 | No double-fire; two holds before a step give one stone, the newer pull. |
| G33 | Far outside the field: steady full draw, one exact release. |
| G34 | The World still decides. |
| G35 | The standing control via the menu. |
| G36 | Expression failure: identical held rounds. |
| G37 | STOP during a hold leaves no residue; PLAY again starts with no hold. |

A real-input probe with trusted browser mouse events confirmed:
- the claim on `mousedown`;
- release outside the canvas;
- ringing bell 1;
- the right-click Release;
- a grass click walking;
- a tap firing nothing.

Six hold mutants were each caught; the source was restored byte-identical
after each:

| Mutant | Checks that failed |
|---|---|
| Press not claimed | 9 |
| A second pull meaning | 4 |
| Cancel fires | 1 |
| Any pointerup fires | 4 |
| Hold outlives STOP | aborts the run |
| Release ignores the held pull | 8 |

## The physical sling — relativity pass (after human play, 2026-10-02)

The hold worked but still felt like operating an aiming interface. Now the
sling itself takes part. All of this is presentation; the rules, the shot
and the engine are unchanged.

**Three points.**
- Two **forks** are fixed at the ends of the sling's frame (sling y ± 14).
- A **pouch** carries the loaded stone. It rests at the sling's centre,
  drawn loaded when a stone is ready and empty while one flies.
- Both **bands** run from their fork to the pouch.
- No entity was added: they are drawn on THINK's overlay.

**The hand holds the pouch.**
- A press takes hold *where it touches* (the grip, up to 24 px off the
  pouch's centre). The pouch does not jump to the pointer.
- The pouch then moves exactly as the hand moves, 1:1. Left is left; around
  the sling, the bands swing about the fixed forks.
- It stops only at the authored 110 px reach. The hand may carry on, shown
  by a faint dotted line from the stopped pouch to the hand.
- Nothing rescales the movement.

**Tension comes from distance, continuously.**
- The bands thin from 3 px to 1.4 px and warm from leather brown to hot
  orange as the pull grows.
- The 110 px reach ring fades in with the square of the pull.
- The 40 px threshold ring fades out as it is passed.
- The dashed line and landing marker are now secondary: thinner, and
  fainter until the pull is strong. They appear only once the pull would
  really release (40 px).

**Letting go.**
- The release Intent is set at pointer-up, exactly as before.
- The pouch snaps back to the forks in 90 ms, overshoots through them by up
  to about 13 % of the pull, and settles by 230 ms.
- The World's stone is given a presentation-only departure: a motion clip
  whose offset starts at the pouch and converges to zero within 90 ms. Its
  first presented frame is about 4 px from the snapping pouch (about 60 px
  without it).
- The stone's World position is never touched. If the departure fails, the
  stone simply appears at the sling and flies identically (G44).

**Camera.**
- PlayMode's camera snaps to centre on the player every rendered frame (no
  smoothing, no presentation offset in this game). So it moves only when the
  player's World position moves. With the mouse alone it never moves during
  a hold.
- If the player walks with the keyboard while holding, the hand stays where
  it is on screen, carried with the body. The World-fixed sling slides
  beneath it, and the pull changes by the same amount: about 35 px over
  0.7 s in G41.
- Pointer, pouch, forks and drawing stay locked through one conversion:
  pointer → current camera → World pull → current camera → overlay. Drift
  was 0 in G41 and 5.7e-14 px in G46.
- Camera follow was **not** paused: that would mean overriding PlayMode's
  camera from the page, and the view would jump at release. It is an owner
  decision if keyboard-walking while holding matters.

**Drift found and fixed (page only).** The page drew the overlay in its own
`requestAnimationFrame` loop. After "New round" that loop ran *before* the
new run's GameLoop in each frame. With the camera moving, the sling's
presentation was then drawn one frame behind the World (G46 without the fix:
0 of 20 frames in order). `restart()` now re-schedules the page's frame after
the new run's GameLoop, so every frame draws the sling after the World with
the same camera (20 of 20).

**Validation (G38–G46).**

| Check | Proves |
|---|---|
| G38 | The pouch rests at the sling; a press attaches it at the grip with no jump. |
| G39 | 1:1 following, fixed forks, bands ending at the pouch, pull relative to the sling, continuous tension. |
| G40 | Clamping only at 110 px, in five directions. |
| G41 | Camera relativity. |
| G42 | Rendered pouch → THINK → release target, exactly, at 24 pulls × 4 grips. |
| G43 | The release does not wait for the snap; the stone departs from the pouch and converges onto its World flight. |
| G44 | Departure failure changes nothing. |
| G45 | STOP while held clears everything; repeated holds leak nothing. |
| G46 | Frame order on the real page, including after "New round". |

Mutants, each restored byte-identical after its run:

| Mutant | Checks that failed |
|---|---|
| Pouch jumps to the pointer | 6 |
| Departure moves the real stone | 4 |
| Release waits for the snap | 2, run aborted |
| Frame-order fix removed | G46 |

## The relational sling (after human play, 2026-10-02)

Human play rejected the direct mapping again: still too sensitive, still an
interface. The cause was deeper than mouse sensitivity, so the model was
replaced rather than re-tuned. **No sensitivity constant, divisor, zone or
response curve was added, and the bell hitbox is unchanged.**

**Old mapping, removed:**
`hand displacement → pull (clamped 110, ignored under 40) → landing = sling + pull × 3.2`.
`landingFor`, `bodyPull`, `describePull`, `pullToward`, `maxPull`, `minPull`
and `power` no longer exist. The old content files are archived in the
session scratchpad, and the inspector reproduces the old numbers for
comparison only. No selectable old mode remains.

**The live relationship** (`src/content/goblinBellSling.js`, `resolveSling`).
The hand supplies one input: where the pouch is held, as an offset from the
sling. Every call then derives, from nothing else:
1. **Forks:** the two ends of the sling's frame, (0, ∓14), from its drawn
   14 × 30 geometry. Each band rests at 14 px, just reaching the centre.
2. **Pouch:** where the hand holds it, unless a band would pass its stretch
   limit. Then it stops at the nearest point both bands can reach: a lens
   around the forks, 199.5 px deep straight back and 186 px along the frame.
3. **Each band:** its length from pouch to fork; its extension past rest;
   its tension, `k × extension` (the simplest continuous law); its force
   along the band towards its fork.
4. **Resultant:** the two forces added, which is the way the sling pulls.
   **Stored energy:** ½k(eA² + eB²).
5. **Release:** speed √(2E/m); distance = speed × 0.8 s (Artillery V1's fixed
   flight time); direction along the resultant; landing = sling + direction
   × distance.
6. **Releasable:** the throw must carry the stone clear of the sling's own
   frame (15 + 5 = 20 px).

The solver keeps no state between calls. The same hold always gives the same
result (G47). An independent recomputation matches it at 3025 sampled holds,
worst relative error 5e-15 (G48).

**One solver, three views.**
- THINK's bands and pouch are drawn from `solution.bands` and
  `solution.pouch`, and its guide from `solution.landing`.
- The hold commits `solution.pouch` in the release Intent.
- The release resolves that same pouch with the same solver, so THINK's
  endpoint and the stone's target are the same numbers (G29, G42).
- Standing behind the sling resolves the body's position through the same
  solver.
- THINK computes no aim of its own.

**Every authored constant, classified:**

| Constant | Class | Decision |
|---|---|---|
| `power` 3.2 | legacy tuning | **Removed.** Distance now comes from stored energy through `bandStiffness / stoneMass` and the flight time. |
| `minPull` 40 | legacy tuning | **Removed.** No release happens when the throw would not clear the sling's own frame (20 px), which straight back first happens at a 20.2 px pull. That threshold comes from the frame's size and the stone's size. |
| `maxPull` 110 (pull limit) | legacy tuning | **Replaced** by `bandStretchLimit` 200: a band property, so the limit is a lens, not a circle. |
| `maxPull` 110 (interaction range) | structural | **Kept as a rule, re-derived.** You must be close enough to hold the pouch, so range = `bandStretchLimit`. |
| `bandStiffness` 2.8 / `stoneMass` 1 | physical | **New.** Only the ratio matters. It was chosen so a full straight draw throws 352 px, the old maximum, which keeps the field's authored reach. |
| `bandStretchLimit` 200 | physical | **New.** How far the bands stretch. It is the one property that sets the overall hand-to-throw scale (see sensitivity). 200 keeps the drawn pouch on screen around the sling from the spawn point. |
| `stoneRadius` 5 | structural | **Kept.** The stone's existing size, now also used for the clearance. |
| `flightSeconds` 0.8 | structural | **Kept.** Artillery V1's fixed flight time, used by R3 and the lob. |
| fork span, band rest length | geometry | **Derived** from the sling's drawn frame. Not new constants. |
| `GRAB_RADIUS` 24 | input / presentation | **Kept.** How near a press must be to take hold. |
| snap timings, ring alphas | presentation | **Kept.** Unrelated to the shot. |

**Representative holds** (hand relation → extension → resultant → landing):

| Hand relation (pouch from sling) | Band extensions (top / bottom) | Resultant | Stored energy | Landing |
|---|---|---|---|---|
| near rest: 8 px back | 2.1 / 2.1 px | 5.9 towards 0° | 13 | 4 px: no release |
| weak: 30 px back | 19.1 / 19.1 px | 97 towards 0° | 1022 | 36.2 px → (420, 384) |
| weak, angled: 30.8 px | 11.3 / 26.6 px | 100 towards 39.5° | 1171 | 38.7 px → (414, 409) |
| medium: 90 px back | 77.1 / 77.1 px | 427 towards 0° | 16637 | 145.9 px → (530, 384) |
| medium, angled: 89 px | 84.3 / 67.1 px | 421 towards −38.3° | 16255 | 144.2 px → (497, 295) |
| strong: 160 px back | 146.6 / 146.6 px | 818 towards 0° | 60186 | 277.6 px → (662, 384) |
| strong, angled: 163 px | 140.6 / 158.6 px | 836 towards 40° | 62891 | 283.7 px → (601, 567) |
| full draw (hand 400 px back) | 186 / 186 px (stopped at the limit) | 1039 towards 0° | 96869 | 352.1 px → (736, 384) |

**Sensitivity**, in landing px per 1 px of hand, along the pull / across it:

| Hand distance | Old model | Relational, straight back | 30° | 60° | Along the frame (85°) |
|---|---|---|---|---|---|
| 10 px | no shot | 1.12 / 2.34 (no release) | 1.13 / 0.85 | 1.29 / 0.64 | 1.34 / 0.56 |
| 25 px | no shot | 1.66 / 1.36 | 1.62 / 1.39 | 1.57 / 1.28 | 1.34 / 0.86 |
| 60 px | 3.20 / 3.20 | 1.84 / 1.53 | 1.84 / 1.52 | 1.82 / 1.50 | 1.81 / 1.49 |
| 110 px | 3.20 / 3.20 | 1.88 / 1.67 | 1.88 / 1.67 | 1.87 / 1.67 | 1.87 / 1.67 |
| 160 px | clamped | 1.89 / 1.74 | 1.89 / 1.74 | 1.88 / 1.73 | 1.88 / 1.73 |
| 190 px | clamped | 1.89 / 1.76 | 1.89 / 1.76 | 0.06 / 1.74 (at limit) | 0.01 / 1.72 (at limit) |

Hand precision to stay within a bell's 22 px, previously ±6.9 px everywhere:

| Bell | Hand drawn back (old) | Along | Across |
|---|---|---|---|
| bell 1 | 121 px (64) | ±11.7 | ±13.0 |
| bell 2 | 127 px (67) | ±11.7 | ±13.0 |
| bell 3 | 153 px (83) | ±11.7 | ±12.7 |
| bell 4 | 168 px (91) | ±11.7 | ±12.6 |

**What the relationship itself contributes, and what it does not.**
- **Geometry.** The pull starts gently straight back. It starts immediately
  along the frame, because one band stretches at once. It reaches its
  ceiling of `0.8 × √(2k/m)` = 1.89 smoothly, with no steps (G50).
- **Direction.** The throw leans from straight-opposite only near the frame:
  at most 5° at 30 px, 0.09° at 100 px (G49).
- **Resolution at the bells is set by the band stretch range against the
  throw range, not by the geometry.** With the bands limited to the old
  110 px, the same relational model would be *more* sensitive than before:
  3.6 along the pull. At 200 px it is about 1.9 along and 1.7 across, and
  this is a physical property of the bands, not of the mouse. If play still
  finds it too sensitive or too slack, that property is the honest lever,
  not a mouse divisor.

**Inspectability.**
- `validation/goblin-bell-sling-inspector.html` (development only): drag a
  hand anywhere and see each band, the resultant, the energy, the speed and
  the landing, with the old model alongside.
- On the page, `__goblinBell.think.frame.solution` holds the live solved
  state for the current hold.

**Validation.**
- The existing checks were moved onto the solver: G02, G03, G14, G16, G17,
  G19, G28, G31, G33, G40, G42.
- Bell aims use an exact Newton inverse of the solver.
- G40 checks the lens against independent geometry and a brute-force
  nearest point.
- Seven checks are new:

  | Check | Proves |
  |---|---|
  | G47 | One relationship, one result: path, event rate or wandering never changes it |
  | G48 | First-principles band oracle |
  | G49 | Symmetry, mirroring and direction |
  | G50 | Rest and continuity |
  | G51 | Camera independence |
  | G52 | Held-round replay |
  | G53 | Relationship and sensitivity table |

Mutants, each restored byte-identical after its run:

| Mutant | Checks that failed |
|---|---|
| Release keeps its own formula | 21 |
| THINK rounds its own landing | 15 |
| Hidden pointer smoothing | 7 |
| Stepped power levels | 10, run aborted |
| One band ignored | 2 |

## The live held pull (after human play, 2026-10-02)

Human play: *"It should start off light and get heavier the more we pull.
Right now there is no indication I am doing anything other than aligning a
line to position."* The relational sling solved the shot from a position, but
nothing resisted the **act** of pulling. The pointer *was* the pouch. Now the
pointer is the hand's request, and the pouch is what resists.

**The held process** is `advanceHold` in `goblinBellSling.js`. It is pure,
runs in fixed 1/240 s steps, and its only memory is the held state it is
given. Each step:
- **Hand pull** = towards the hand's request, `gripStiffness × gap`, capped at
  `handStrength`. The grip and arm give as the hand gets ahead of the pouch.
- **Bands' pull** = their resultant at the pouch, back towards the forks: the
  same per-band tension `k·e` as before.
- **Pouch velocity** = (hand pull + bands' pull) × `handSpeed / handStrength`.
  This is a linear force–velocity relation: the net pull moves the pouch.

Consequences, all emerging from that one relationship:
- **Near rest** the bands barely pull, so the pouch keeps up with the hand.
  Drawing at 60 px/s, the hand is 2.6 px ahead (G39).
- **As the bands stretch** the net pull shrinks. The pouch yields less every
  frame, smoothly (G55), and the hand gets ahead: 13 px at mid-draw, 27 px
  near maximum (G39).
- **The most it can be drawn** is where the bands pull back as hard as the
  hand can (100% draw weight): a strongly resisted region approached ever
  more slowly, not a clamp (G40). The old 200 px stretch-limit lens is gone.
- **Relaxing inwards** is helped by the bands. One frame of moving the hand
  40 px back in lets the pouch come about 6× further than moving 40 px out
  (G56).
- **Pulling across the bands:** the sideways part of their pull drags the
  pouch round. At rest the bands always pull straight back against the hand,
  so the draw weight never exceeds the hand's strength.
- **Time matters:** yanking the hand out and letting go at once commits a
  pouch that has barely moved. A sustained pull to the same hand position
  draws it fully (G57).

**Ownership.**
- The hold's runtime state (resolved pouch and sub-step time) lives only
  while held. It is not saved, not World, not Intent; STOP or a new run
  clears it (G59).
- The page resolves it once per frame, before THINK draws.
- THINK, the HUD and the release all use **the resolved pouch**, never the
  pointer.
- The release commits that resolved pouch in the Intent, exactly what THINK
  last drew (G58).
- The pointer is only read, never locked or moved (G58).
- The standing (right-click) release is the body's **settled** hold: the same
  process run to rest with the body as the hand.

**Slow draw** (hand straight back at 150 px/s to 260 px, then held):

| time | hand | pouch | band extensions | resultant (draw weight) | stored energy | landing |
|---|---|---|---|---|---|---|
| time | hand | pouch | band extensions | resultant (draw weight) | stored energy | landing |
| 0.25 s | 38 px | 32.7 px | 21.6 / 21.6 | 111 (11%) | 1306 | 40.9 px |
| 0.50 s | 75 px | 67.1 px | 54.6 / 54.6 | 299 (29%) | 8339 | 103.3 px |
| 0.75 s | 113 px | 101.4 px | 88.4 / 88.4 | 490 (47%) | 21883 | 167.4 px |
| 1.00 s | 150 px | 135.7 px | 122.5 / 122.5 | 682 (66%) | 41995 | 231.8 px |
| 1.25 s | 188 px | 167.3 px | 153.9 / 153.9 | 859 (83%) | 66283 | 291.3 px |
| 1.50 s | 225 px | 184.3 px | 170.8 / 170.8 | 954 (92%) | 81704 | 323.4 px |
| 1.75 s | 260 px | 192.4 px | 178.9 / 178.9 | 999 (96%) | 89595 | 338.6 px |
| 2.00 s | 260 px | 196.2 px | 182.7 / 182.7 | 1021 (98%) | 93471 | 345.9 px |
| 2.25 s | 260 px | 198.0 px | 184.5 / 184.5 | 1031 (99%) | 95340 | 349.3 px |
| 2.50 s | 260 px | 198.9 px | 185.4 / 185.4 | 1036 (100%) | 96234 | 351.0 px |

**Fast yank** (hand jumps to 260 px at once; each row is what letting go then would commit):

| time | hand | pouch | band extensions | resultant (draw weight) | stored energy | landing |
|---|---|---|---|---|---|---|
| time | hand | pouch | band extensions | resultant (draw weight) | stored energy | landing |
| 0.05 s | 260 px | 26.8 px | 16.3 / 16.3 | 81 (8%) | 741 | 30.8 px |
| 0.10 s | 260 px | 50.6 px | 38.5 / 38.5 | 208 (20%) | 4160 | 73.0 px |
| 0.15 s | 260 px | 71.2 px | 58.6 / 58.6 | 322 (31%) | 9612 | 110.9 px |
| 0.20 s | 260 px | 89.0 px | 76.1 / 76.1 | 421 (40%) | 16207 | 144.0 px |
| 0.25 s | 260 px | 104.3 px | 91.2 / 91.2 | 506 (49%) | 23303 | 172.7 px |
| 0.45 s | 260 px | 147.1 px | 133.8 / 133.8 | 746 (72%) | 50099 | 253.2 px |
| 0.65 s | 260 px | 170.7 px | 157.3 / 157.3 | 878 (84%) | 69256 | 297.7 px |
| 0.85 s | 260 px | 183.7 px | 170.2 / 170.2 | 951 (91%) | 81148 | 322.3 px |

On the real page with trusted mouse input:
- a slow draw showed the hand 3 → 6 → 10 → 13 → 20 → 46 → 62 px ahead as
  the draw weight rose 13% → 100%;
- a yank released after about 2 frames committed a 29 px pouch: a 34 px
  shot, against 352 px drawn and held.

**Constants, re-classified:**

| Constant | Class | Note |
|---|---|---|
| `bandStiffness` 2.8, `stoneMass` 1 | physical | Kept. |
| `handStrength` 1040 | physical (the hand) | **New.** The hardest the hand pulls. Set to the old full-draw resultant, so the asymptotic maximum throw stays ≈ 352 px. |
| `handSpeed` 550 px/s | physical (the hand) | **New.** How fast the hand drags an unresisting pouch. Bell range takes about 0.45 s of sustained pull. |
| `gripStiffness` 60 | physical (the hand) | **New.** How much harder the hand pulls per px it gets ahead. **A deviation from the approved plan** (which named two hand properties): without it, a slow draw shows no hand–pouch separation until near the maximum, so heaviness would not be visible. It is the strain the owner sees. |
| `bandStretchLimit` 200 | — | **Removed.** The maximum emerges where the bands meet the hand's strength. |
| `holdReach` 200 | structural | How near the player must be to hold the sling. Value unchanged. |

**Build identity.**
- The page shows `build relational-resistance-1 · current`.
- It re-fetches its own solver from the server (no-store) and says **STALE —
  reload** if the tab is running an older build.
- The Start Menu path was checked:
  - the menu entry runs `launcher/cyclops_play_engine.py browser`;
  - that opens `http://127.0.0.1:8790/` in Brave;
  - the service serves this working tree, and every Goblin Bell file served
    was byte-identical to it;
  - a new launcher test follows exactly that path and proves it.

**Validation (G54–G59, plus the reworked hold checks).**

| Check | Proves |
|---|---|
| G54 | Pure, frame-split-invariant held process. |
| G55 | Yield falls smoothly under load. |
| G56 | Relaxing is assisted. |
| G57 | Yank versus sustained, with traces in evidence. |
| G58 | Guide and release are the resolved pouch; the pointer is untouched. |
| G59 | STOP clears; a new hold starts at rest. |

- G24 and Home H05/H06 hold on the real page.
- G39 and G40 now test light-to-heavy and the emergent maximum.
- G47 tests that history matters while pulling and settles identically.

Mutants, each restored byte-identical after its run:

| Mutant | Checks that failed |
|---|---|
| No resistance | 21 |
| Plain time-lag filter | 19 |
| Release commits the pointer | 15 |
| Inward resisted like outward | 3 |
| Stepped load stages | 3 |

## Player reach and stronger resistance (after human play, 2026-10-02)

Human play found two problems:
1. **Resistance was not perceptible enough.** Moving the hand further should
   move the pouch progressively less as tension rises, giving fine control.
   Mouse sensitivity is not the fix.
2. **The hand was not attached to the player.** The chain is: player body →
   reachable hand → resisted pouch → sling. The body stays planted.

**Three places, kept apart.** None is ever written into another.

| Place | What it is | Where it comes from |
|---|---|---|
| pointer request | where the pointer is, in the World | the pointer through the camera (read only) |
| reachable hand | where the player's hand actually is | moved by the arm towards the request, against the bands' pull felt through the grip; never further than `armReach` from the body |
| resolved pouch | where the pouch actually is | rests where the grip's pull and the bands' pull balance |

**The process** is `advanceHold`. It is still pure, runs in fixed 1/240 s
steps, and its only memory is the held state: hand, pouch and leftover time.
Each step:
- **Arm strength:** `handStrength` when drawing in towards the body (or
  across it). When reaching out away from the body it is multiplied by
  (1 − reach / `armReach`), so the arm has none left at full reach.
- **Arm pull:** that strength × lead / (lead + `armGive`), towards the
  request. At a lead of 60 px the arm pulls with half its strength. More lead
  gives ever more pull, never all of it.
- **Hand movement:** (arm pull + bands' resultant) × `handSpeed` /
  `handStrength`. This is the previous pass's force–velocity relation, now
  moving the hand.
- **Arm length:** the hand is never further than `armReach` from the body.
  The arm's own pull fades to nothing before full reach, so this limit only
  acts when the body moves away.
- **Pouch:** rests where `gripStiffness` × (hand − pouch) balances the bands.
  Their energy has exactly one minimum, found by Newton's method.

**Why the resistance is now progressive.** In the previous pass the hand's
pull rose linearly with its lead and then hit a cap. A held hand therefore
settled with the pouch at a constant share (about 0.9) of the way to it until
the cap, and heaviness only showed near the maximum. Now three things grow
together as the sling is drawn:
- the bands pull harder;
- the arm must lead further to pull that hard;
- the further the hand reaches out from the body, the less it has left.

So each further pointer pixel reaches the pouch less, continuously.

**Body support and the maximum.** The most the sling draws is where the bands
pull as hard as the arm can at that reach. From the spawn point, with the
pointer as far as it goes, that is a **351.9 px** throw, the hilltop's reach
as before. The hand stops about 105 px past the body (out of 200), and
reaching forward past the sling the arm draws much less (G40).

**Constants**, each with one role:

| Constant | Value | Role |
|---|---|---|
| `bandStiffness` | 2.8 | The sling's bands. Kept. |
| `stoneMass` | 0.71 (was 1) | The stone. Re-set so the most the arm draws from the spawn point still throws 352 px (the hilltop's reach). |
| `handStrength` | 2000 (was 1040) | The player's pull capability: the hardest the hand pulls, drawing in to the body. |
| `armReach` | 200 | **New.** The player's reach: how far the hand gets from the body. The sling must be within it to take hold; it is also both releases' range. Replaces `holdReach` 200 (same value, now with a body). |
| `armGive` | 60 px | **New.** The arm's give: the lead at which the arm pulls with half its strength. **Flagged:** this sets how early the resistance becomes progressive. It is the arm's compliance, not a pointer scale, but it is the constant nearest to "feel". |
| `handSpeed` | 2500 px/s (was 550) | How fast an unresisted hand moves. Near rest the hand trails a 300 px/s pointer by about 8 px. |
| `gripStiffness` | 60 | Unchanged. Now only between the hand and the pouch. |
| band extension limit | not added | Tried as a stiffening band in scratch. The pouch did yield progressively, but stored energy grew so fast near the limit that the landing moved about 2 px per pointer px through the bells: twitchier, not finer. |

There is no `mouseSensitivity`, `dragScale`, `resistanceFeel`,
`heavyThreshold`, `maxScreenDrag` or easing anywhere.

**Stronger resistance (G63).** From a settled hold, 20 px more pointer, held
for 0.25 s:

| pointer back | strain | throw | the pouch moves | the landing moves |
|---|---|---|---|---|
| 30 px | 4% | 35 px | 15.8 px | 32.7 px |
| 60 px | 10% | 85 px | 15.3 px | 33.4 px |
| 90 px | 17% | 134 px | 13.5 px | 29.9 px |
| 120 px | 25% | 178 px | 11.7 px | 26.0 px |
| 150 px | 35% | 216 px | 9.5 px | 21.1 px |
| 180 px | 44% | 246 px | 7.2 px | 16.0 px |
| 210 px | 52% | 269 px | 5.2 px | 11.6 px |
| 240 px | 59% | 286 px | 3.7 px | 8.4 px |
| 260 px | 63% | 295 px | 3.0 px | 6.7 px |
| 300 px | 70% | 307 px | 2.0 px | 4.5 px |
| 360 px | 76% | 318 px | 1.2 px | 2.7 px |
| 400 px | 79% | 323 px | 0.9 px | 2.0 px |

- Near rest the pouch almost tracks.
- At bell-1's range it visibly falls behind.
- At bell-4's range (about 260 px), 20 px of pointer moves the landing 6.7 px.
- Near the limit, the pull is mostly visible strain.
- Each 10 px further on, the yield is at least 85% of the last, so there are
  no steps.
- The landing gets finer as the sling is drawn, not twitchier. The previous
  pass moved it about 2 px per pointer px all the way to its cap.

**Slow draw at 60 px/s (G39):**

| pointer | pointer ahead of the pouch | of which ahead of the hand | hand ahead of the pouch | strain |
|---|---|---|---|---|
| 20 | 2.5 | 1.9 | 0.6 | 2% |
| 40 | 6.5 | 4.5 | 1.9 | 6% |
| 80 | 15.8 | 11.1 | 4.7 | 14% |
| 120 | 29.4 | 22.3 | 7.2 | 26% |
| 160 | 48.1 | 39.0 | 9.1 | 38% |
| 200 | 72.8 | 62.2 | 10.6 | 50% |
| 240 | 102.6 | 91.1 | 11.5 | 60% |

**Combined traces (G64).** Recorded every 0.1 s on the real hold, with full
rows in validation evidence. Positions are World px. The player starts at
(312, 384) and the sling is at (384, 384).

| run | t | player | pointer | hand | pouch | extensions | resultant | strain | landing |
|---|---|---|---|---|---|---|---|---|---|
| light | 0.3 s | (312, 384) | (344, 384) | (348.2, 384) | (350.2, 384) | 22.6 / 22.6 | 117 | 6% | (434.8, 384) |
| steady medium | 1.1 s | (312, 384) | (234, 384) | (266.1, 384) | (275.0, 384) | 95.9 / 95.9 | 533 | 35% | (599.5, 384) |
| strong | 1.6 s | (312, 384) | (104, 384) | (224.1, 384) | (236.6, 384) | 134.1 / 134.1 | 747 | 67% | (685.2, 384) |
| far beyond reach | 0.5 s | (312, 384) | (−516, 324) | (204.6, 372) | (218.7, 373) | 151.3 / 153.2 | 850 | 92% | (725.3, 406.8) |
| moving, walking in | 1.1 s | (353.2, 384) | (124, 384) | (247.0, 384) | (257.5, 384) | 113.3 / 113.3 | 631 | 67% | (638.5, 384) |
| moving, walking back | 3.0 s | (234, 424) | (124, 384) | (196.5, 384) | (211.3, 384) | 159.2 / 159.2 | 889 | 55% | (741.8, 384) |

**Reach, validated:**
- **G33:** with the pointer 3,315–8,616 px from the player, the hand stays
  within 162 px of the body and the pouch within 169 px. The arm strains at
  98–99% of its strength there. The player is not moved, and the Intent is
  untouched.
- **G60:** the range shown at 768 px and at 1,536 px wide resolves the same
  World requests byte-identically, so a larger window grants no reach.
- **G61:** swinging the camera up to 214 px every frame changes nothing (at
  most 5e-13 px, the camera's own rounding).
- **G62:** held far beyond reach for 2 s, the player is not moved and no
  Intent is set.
  - Walking the player in towards the sling eases the draw from 163 to
    139 px.
  - Walking back from it draws it further, to 212 px.
  - The hand stays within reach throughout.
  - The player's path is identical to the same walk with no hold.

**Authority (G65 and others):**
- **Before letting go:** the World is byte-identical to a run with no hold.
  There is no Intent rewrite, no player movement, no stone and no armed
  moment.
- **On letting go:** one release Intent carries the resolved pouch, which is
  neither the hand nor the pointer (G58, G65).
- **After letting go:** only the next World step spawns the stone and arms
  its R3 moments.
- **STOP** clears the hand, the pouch and the guide (G59).
- **The body release** (right-click) is the same hold with the request at the
  body. It equals a mouse hold drawn in to the body within 1e-5 at 8 pulls
  (G28).

**THINK** now draws:
- the pointer request, quietly;
- the strain line from the hand to the request, warming with strain;
- the arm from the body to the hand, plainer and thicker as it reaches out;
- the grip from the hand to the pouch;
- the bands, heating with their share of the strain;
- the pouch;
- the hand, warming as it strains;
- the landing guide.

The HUD reads "Strain N% · throw N px · aiming θ°". Strain is the bands' pull
against what the arm can pull where the hand is.

**Real input on the Start Menu path.** The route `/` → Home → Goblin Bell
reads `build player-reach-1 · current`. Trusted mouse and keyboard on the
page gave:

| state | pointer ahead of hand | hand ahead of pouch | hand from body | strain | throw |
|---|---|---|---|---|---|
| light (40 px) | 3.8 | 2.0 | 36 | 6% | 52 |
| medium (145 px) | 30.3 | 8.7 | 45 | 34% | 211 |
| strong (260 px) | 105.2 | 12.2 | 86 | 64% | 295 |
| pointer 650 px from the body, past the canvas edge | 541.6 | 14.0 | 107 | 90% | 339 |

Letting go landed exactly on the drawn guide. The captures are a montage, a
GIF of a slow draw out past reach, and stills, in the session scratchpad
(`reach-captures/`).

**Mutants.** Each was restored byte-identical after its run, and every one
was caught:

| Mutant | Checks that failed |
|---|---|
| No arm: the hand is the pointer | 26 |
| Release commits the hand, not the pouch | 16 |
| Hard-knee arm (full strength once the lead reaches `armGive`) | 12 |
| Reach from the sling, not the player's body | 10 |
| Arm strength does not fade with reach | 10 |
| Reach as a screen clamp (pointer clamped to the canvas) | 7 |
| The request read in screen pixels (no camera) | 7 |
| Pouch fixed to the hand | 7 |
| The hold walks the player after the hand | 4 |

**Incoherences found (reported, not hidden; the next pass, "Possibility",
resolves the first, third and fourth):**
- **Standing further back draws harder.** That is the arm pulling in to the
  body over a longer stretch. From 199 px behind the sling it draws a 524 px
  throw, past the hilltop, which ends at the map's edge. Walking back while
  holding does the same: in the real-input capture, walking 78 px back with
  the mouse still drew a 385 px throw onto the map's right edge. Whether
  standing back should be the strongest draw is the owner's call.
- **With the mouse still, walking carries the pointer request with the
  body,** because the camera follows the player. The whole hold walks along,
  and the draw changes only as the body's relation to the sling changes.
- **The player can walk past or through the sling while holding.** The
  sling does not block walking. The arm then reaches back through it: in the
  capture the player stood 47 px in front of the sling with the hand 121 px
  behind them.
- **Walking out of arm's reach of the sling keeps the hold.** The body
  carries the hand, which drags the pouch. Letting go then refuses with "You
  stepped out of arm's reach of the sling, so nothing fired."
- **Even a light pull trails the pointer a little:** about 8 px at 300 px/s,
  and 6.5 px when held still at 40 px. That is the arm's give.
- **A yank is punished less than before.** The hand is now fast, so a release
  two frames into a 260 px yank throws 103 px, against 295 px held. Before it
  was 34 px against 352. Most of a draw arrives within about 0.2 s; holding
  matters mainly near the maximum.
- **The further the pointer leads, the more of the arm's strength it calls
  on,** approaching but never reaching all of it:
  - pointer at the canvas edge: about 330 px;
  - pointer thousands of px out (pointer capture): about 350 px.

  The hand stays within reach either way.
- **The bells sit at moderate strain:** bell-1 at about 35%, bell-4 at about
  63%. The far 15% of the range is reached only with a long, strained lead.

## Possibility — what the held relationship can be (after human play, 2026-10-02)

Human play still rejected the interaction. The finding is not about
resistance: some held relationships are impossible and must never exist. The
previous pass allowed all of these:
- walking through the sling while holding;
- reaching back through the sling;
- walking away and still holding;
- a 524 px throw from standing far back;
- an impossible hold that was refused only at pointer-up.

**The chain is now:** pointer request → **possibility** → resistance →
resolved hand and pouch → THINK → release.

Each held update resolves to one of three outcomes (`advanceHold` returns
`status` and `reason`):

| Outcome | When | What happens |
|---|---|---|
| **VALID** | The request is possible. | Resolves normally, with continuous resistance. |
| **CONSTRAINED** | The exact request is impossible, but the hold can go on at a boundary. Reasons: `beyond reach` (the pointer is further than the arm reaches), `through the frame` (the arm would have to pass through the sling), `fully stretched` (a band is at its limit). | The hand stops at the boundary: against the frame, or with the bands fully stretched. The pointer is never warped. |
| **BROKEN** | The grip itself can no longer exist. Reasons: `out of reach` (the body moved so the hand is beyond the arm's reach) and `through the frame` (the body moved so the arm would pass through the sling). | The grip is lost **in that frame**. The hold ends, the pouch snaps home with its stone, and the strain and guide vanish. Nothing fires, nothing is spent, and no Intent or R3 moment is involved. |

**Only the body moving can break a hold;** the pointer can only constrain it.
Player movement keeps its authority:
- the hold never blocks, drags back or teleports the player;
- it never rewrites the player's Intent;
- it never moves the sling.

The consequence of walking away is simply losing the grip.

**The geometry**, the smallest assertions for this one sling, all content:
- **Reach:** the arm runs from the player's **true** body position to the
  hand, which holds the pouch. It never reaches further than `armReach` (200).
- **Frame:** the arm may not pass through the sling's frame, the segment
  between its two ends (30 px).
  - A hand **on** the frame (the pouch at rest) is fine.
  - So is an arm passing **beyond a fork end**.
  - Pushed through the frame from behind, the hand stops against it and may
    slide along it, or go round an end.
- **Bands:** each band stretches at most `bandExtensionLimit` = 157 px.
  - The pouch solve is constrained to the lens where both bands are within
    their limit.
  - The hand's load is the grip force, so at full stretch the grip visibly
    stretches.
- **Strain** (the HUD and THINK) is now the share of the arm's strength
  actually spent: the lesser of the load it holds and its own pull. Where the
  hand rests against the frame, the frame takes the rest. Before this change,
  pulling far forward from behind read 383%.

**Reach is not throw power.**
- The shot was already the bands resolved at the pouch, with no body input.
- The 524 px came from the longer **band extension** that standing back made
  possible.
- The bands' own limit now caps every stance at 352.7 px, the hilltop's reach.
  From the spawn point the arm's maximum is 351.9 px, so the spawn feel and the
  resistance ladder are unchanged.
- Standing further back only makes the full stretch easier to reach.
- The same pouch gives the byte-identical stone, whoever holds it from wherever.

**The held release no longer measures distance to the sling.**
- `ActionSystem` walks any actor who is beyond an interaction's `range`
  towards the target (`src/action/ActionSystem.js:104-108`).
- A distance range on the held release would therefore either refuse a hold
  that is still possible, or walk the player.
- So it has requirements `[READY]` and `range: Infinity`. Its defence is
  re-checking the hold's possibility from the Intent's `{ pouch, hand }` and
  where the player stands.
- Taking hold checks the same possibility for the pouch at rest: within the
  arm's reach, with the same message as before.
- The body (right-click) release is unchanged.

**THINK on a lost grip:** the pouch snaps home through the forks with its
stone still loaded, a new `grip-lost` state. The arm, strain, hand and guide
vanish at once, and the panel says "You lost your grip on the sling: it was
out of your reach." or "…: your arm cannot reach through it." The hand is now
drawn where it holds the pouch, so the drawn arm is exactly the arm checked.
The request ring is drawn at the pointer less where on the pouch it was
grabbed, so it sits up to 24 px from the OS cursor.

**Constants:**

| Constant | Value | Role |
|---|---|---|
| `bandExtensionLimit` | 157 px | **New.** How far each band can stretch. Fully stretched, the bands throw the stone 352.7 px, the hilltop's reach. |
| everything else | unchanged | `armReach` 200, `armGive` 60, `handStrength` 2000, `handSpeed` 2500, `gripStiffness` 60, `bandStiffness` 2.8, `stoneMass` 0.71. |

**Validation** (G66–G72 new; G14, G31, G33, G38, G40, G42, G43, G62 and G64 adapted):

| Check | Proves |
|---|---|
| G66 | A pointer 829 px from the player is CONSTRAINED (`beyond reach`) every frame: the request stays exactly the pointer, the hand 108 px from the body. Back within reach it is VALID again. |
| G67 | Walking away (the player's own move Intent), the grip is lost **in the very frame** the hand passes the arm's reach (200.07 px). See below for the details. |
| G68 | Walking straight through the sling loses the grip (`through the frame`). Pushing forward through the frame from behind is CONSTRAINED, the hand against the frame, the pouch on the player's side. Forward-and-up goes round a fork end. In no held frame does the arm cross the frame or exceed reach. |
| G69 | The same pouch gives a byte-identical stone from different stances and hands. Fully stretched from 120 and 180 px back gives the same pouch and 352.7 px. Over 18 stances (40–199 px, three angles), the longest throw is 352.74 px: the 524 px throw is impossible. |
| G70 | From 130 px behind the sling, the extra-pull yield falls continuously up to full stretch (reached at 280 px of pointer), then is exactly 0: one explicit boundary, not a stage. |
| G71 | STOP while CONSTRAINED clears everything. A lost grip leaves no runtime residue, only presentation, which STOP clears. The next PLAY starts at rest and VALID. |
| G72 | The release-time check is a defence only. Moving the body out of reach and releasing before the hold looks again is refused as a lost grip. From 300 px away, a possible hold fires at once **without the engine walking the player**; from 400 px it is refused where they stand. |

G67 in more detail:
- The note appears at that moment, and the guide is gone.
- Pointer-up later fires and says nothing.
- No stone is spent, no R3 moment is armed, and the walk is identical to the
  same walk with no hold.
- **As on the page** (camera following, mouse still), the pointer's request
  walks with the body, so the arm keeps drawing until the bands are fully
  stretched.
  - Walking down and back, the grip is lost 366 px from the spawn point.
  - **Walking straight back, the hilltop's edge (384 px behind the sling)
    comes first:** the hold lasts, fully stretched, never more than 352.7 px.

The G43 snap-start check is now timing-robust: it brackets the real-time
snap by the clock around the draw, where before it assumed under 0.8 ms
between let-go and draw.

**Mutants:** each was restored byte-identical, and every one was caught.

| Mutant | Checks that failed |
|---|---|
| The body drags the hand (reach never breaks) | G31, G67, G71, G72 |
| No frame rule | G40, G68 |
| No band limit | G14, G43, G62, G67, G69, G70 |
| Grip lost only at letting go | G67, G68, G71 |
| The shot grows with how far the player stands | 15 checks, including G69 |
| The frame stalls the hand instead of stopping it against the frame | G33, G40, G68 |
| Losing the grip walks the player back | G31, G67, G68, G71, G72 |
| The held release keeps a sling-distance range | G72 |

The previous pass's 9 reach mutants still fail 6–26 checks each.

**Real input on the Start Menu path** (`build possibility-1 · current`; trusted mouse and keys):

| Scene | Result |
|---|---|
| A strong draw | VALID, strain 60%, 286 px. |
| The pointer past the canvas edge | CONSTRAINED (`beyond reach`), hand 107 px from the body, 340 px. |
| Walking away down-left (S + A) while holding | Fully stretched first (339 px), then "You lost your grip on the sling: it was out of your reach." Releasing later fired nothing; 7 stones. |
| Walking forward through the sling (D) | "…your arm cannot reach through it."; nothing fired. |
| Pushing forward from behind | CONSTRAINED (`through the frame`), hand on the frame. |
| Standing 150 px back, pointer far | CONSTRAINED (`fully stretched`), 352.7 px (not 524); letting go landed exactly on the guide. |

Captures, a montage and a walk-away GIF are in the session scratchpad
(`possibility-captures/`).

**Judgments the owner should see:**
- **Walking round a fork end while holding stays VALID.** The arm passes
  beside the frame, not through it; only the frame between its ends blocks.
- (Superseded by "Drawn scale" below: the reach is now derived from the drawn body, 40 px.)
- **The arm is 200 px long**, about nine times the player's body width. The
  bands stop at about 170 px behind the sling, so walking straight back from
  the spawn point the hilltop's edge comes before the grip is lost.
  `armReach` is a content value; a shorter arm would make walking away break
  sooner. It was left unchanged because this pass tests the boundary, not the
  feel.
- **The request ring sits up to 24 px from the OS cursor** (the grip offset),
  because the hand is drawn where it holds the pouch.
- **At full stretch the grip line visibly lengthens** (up to about 30 px) as
  the arm keeps pulling against bands that cannot stretch further.

## P4 — Possibility Assertion (provisional)

A player's request may describe a state that cannot physically or logically
exist. A held interaction must distinguish:
- what was requested;
- what can be constrained into a valid relationship (CONSTRAINED: the hold
  continues at the boundary);
- when the relationship itself must cease (BROKEN: the grip is lost
  immediately, pre-commit, with nothing committed).

Continuous resistance operates only inside the possible region. The boundary
is an explicit assertion, not a resistance stage. Only the participant with
its own authority (here the player's body) can end the relationship; requests
can only be constrained.

Demonstrated by **Goblin Bell Slingshot only**, entirely in content and page
code:
- reach from the true body;
- the sling's frame as a segment the arm may not cross;
- the bands' extension limit as a constrained pouch solve;
- a status on each held update;
- a held release with no distance range, whose defence re-checks possibility.

**Observed edge:** an Interaction's `range` makes the engine walk the actor
(move-to-interact), so a held relationship whose possibility is not a
distance cannot use it. Recorded, not proposed.

**Do not** promote P4 into Play Engine. Do not build:
- general collision;
- IK or reach systems;
- a capability system;
- a constraint engine;
- a physics engine.

Creation first: wait for independent pressure.

## Drawn scale — the digital body (after human play, 2026-10-02)

Human play: possibility now worked, but its limits were not grounded in what
is drawn. `armReach = 200` gave a player 20 px across an invisible arm ten
body lengths long. *"The systems have been created. Now they need to align to
our own drawing, our pixel size, our digital hand."*

**What is actually drawn.** Everything is in the same World pixels; the camera
zoom is 1 and there are no sprites.

| Thing | Size | Where it comes from |
|---|---|---|
| Player | circle, radius 10 (**20 px across**) | `createPlayer` renderable (`src/content/entities.js`) |
| Tile | 32 px (movement collision is per tile) | `World.js` `TILE_SIZE` |
| Sling frame | 14 × 30 rect | `goblin-sling` renderable |
| Forks | at ±14 from the sling's centre (**28 px apart**) | `slingFrame` (inset 1 from the frame's ends) |
| Band rest length | 14 | `slingFrame` |
| Sling pouch (held) | disc of radius 7 (14 px across), stone inside 4.5 | THINK drawing |
| Stone | radius 5 | `stoneRadius`, stone renderable |
| Stone bag (`pouch-1`) | radius 9 | its renderable (the stock, not the sling's pouch) |
| Bell / lid / drum / banner | radius 11 / 30 × 30 / radius 15 / 14 × 36 | their renderables |
| Bell hit distance | 22 | the Map's `withinDistance` world moments |
| Grab: a press lands on the sling within | **21 px** of its centre | the sling's drawn half-length 15 + the Play Engine's own 6 px click allowance (InputSystem picking); was a standalone 24 |
| Hand reach | **40 px** from the body's centre | derived (below); was a standalone 200 |

**The digital body.**
- **What it is:** the drawn circle: a centre (the player's position) and an
  extent (the drawn radius). There is no skeleton, IK or anatomy system.
- **The reach is derived:** `reach = body diameter × reachInBodyLengths`. The
  only authored number is dimensionless: `reachInBodyLengths = 2`, meaning
  "this creature reaches about two of its own body lengths from its centre".
- **Why 2:** that is about one and a half body lengths of arm beyond the
  body's edge, roughly a person's arm seen from above if the circle is their
  shoulders.
- **It was not chosen to keep any throw.** The old 352 px shot is not
  preserved.
- **Where it comes from in code:**
  - `bodyOf(actor)` and `reachOf(actor)` read the actor's renderable;
  - `holdProperties(actor)` hands the derived reach to the hold;
  - nothing in the content holds a pixel reach any more.

**Ratios** (to check the scale by eye):

| Ratio | Value |
|---|---|
| reach / player diameter | 2.0 (was 10) |
| grab reach / sling-pouch diameter | 1.5 (21 / 14) |
| grab reach / sling half-length | 1.4 |
| fork spacing / sling width | 2.0 (28 / 14) |
| fork spacing / player diameter | 1.4 |
| sling height / player diameter | 1.5 |
| stone radius / bell radius | 0.45 (5 / 11) |
| bell hit distance / bell radius | 2.0 (22 / 11) |
| band extension limit / player diameter | **7.85** |
| band extension limit / reach | **3.9** |
| arm give / reach | **1.5** (the arm's 60 px give is larger than its 40 px reach) |

**Taking hold needs proximity.**
- A press on the sling (within 21 px of it) only *requests* the grip. The
  body must be able to reach the pouch: the sling within 40 px of the
  player's centre.
- From the spawn point (72 px) nothing is grabbed, no Intent is set and the
  player is not moved. The panel says "Walk up to the sling to take hold of
  it."
- Direct mouse manipulation never auto-walks: move close enough, then grab.
- The right-click **Release** keeps the engine's ordinary approach. Its range
  is the reach of the player as the engine creates it. Asked from the spawn
  point, it walks the player into reach and releases.
  - Its availability now leaves reach to that range: the settled hold is not
    judged from out of reach.
  - Before this fix the Map editor offered "Inspect" instead of "Release"
    from the spawn point.

**Separate participants.**
- The body decides where the hand can be. The sling decides how far the
  pouch resolves and how much energy it stores.
- The same pouch, let go by a player drawn at radius 10 or at radius 30,
  makes the byte-identical stone.
- A taller sling with stiffer, shorter bands leaves the reach exactly where
  the body puts it (G76).

**Validation:** 76 checks, G73–G76 new. Every existing check was re-grounded
at the drawn scale:
- players start a step inside reach (30 px behind the sling) to take hold;
- long draws are made by walking back while holding;
- headless rounds let go of holds, because the standing release can no longer
  reach a bell.

| Check | Proves |
|---|---|
| G73 | Reach = 2 × the drawn diameter: 40 px, with no standalone pixel reach. Radius 5/10/20/40 gives 20/40/80/160 px. Drawn twice as big, the player could take hold from the spawn point and its hand reaches 63 px instead of 34. Window size changes nothing (G60). |
| G74 | From 39 px the player takes hold; from 41 px or the spawn point it does not (the pointer alone grants nothing; no Intent, no movement). A press lands on the sling within 21 px and not beyond. |
| G75 | No auto-walk is introduced. Pressing from the spawn point grabs nothing and never moves the player. The menu's Release keeps the ordinary approach (walks in to 39.5 px, then releases). |
| G76 | Reach adds no throw, and the sling adds no reach. |

**Mutants** (each restored byte-identical; all caught):

| Mutant | Checks that failed |
|---|---|
| A standalone pixel reach (200) again | 16 checks |
| Reach ignoring the drawn body | G73 |
| Taking hold ignoring the body | G24, G31, G74 |
| A standalone grab radius (24) again | G74 |
| A bigger body throwing further | G76 |
| The sling lending the player reach | 15 checks |
| The standing release no longer walking in | G15, G75 |

The previous gates' 17 mutants are still all caught.

**Real input on the Start Menu path** (`build drawn-scale-1 · current`):
1. From the spawn point, pressing and dragging on the sling grabbed nothing:
   "Walk up to the sling to take hold of it."
2. Walked up (D) to 26 px from the sling, took hold and pulled far back: the
   hand stopped 33.5 px from the body, the pouch 56 px back, a **98 px**
   throw, CONSTRAINED (`beyond reach`).
3. Walked back (A) for 1.2 s while holding: the pouch reached the bands' full
   stretch (170 px back), a **352.7 px** throw, CONSTRAINED (`fully
   stretched`). The hand sat 7 px from the body.
4. Let go: the stone landed at the hilltop's far edge.

Captures and the inspector are in the session scratchpad
(`scale-captures/`).

**Natural consequences (reported, not tuned):**
- **Standing still**, the most the little player can draw is about 69 px of
  pouch, from the very edge of its reach and pulling straight back: a throw
  of about **127 px**. From where it usually takes hold (30 px behind the
  sling) it is about 107 px.
- **No bell is reachable standing still.** The bells need 205–292 px, which
  is 1.6–2.3× the standing-still maximum.
- **Long shots exist only by walking backward while holding.**
  - The arm keeps the pouch while the body walks back.
  - The bands reach their full stretch (352.7 px, every bell in range) about
    185 px behind the sling.
  - The grip is lost about 40 px further back.
  - Body position therefore becomes the main way to draw again. Earlier
    passes avoided "body-position aiming"; now it is what a small body has to
    do with this sling. The pointer still aims.
- **The standing (right-click) release throws at most about 50 px:** the body
  draws the pouch in to itself within its 40 px reach. It can no longer reach
  any bell.
- **Field layout:**
  - The spawn point is out of reach, so every shot starts with walking up.
  - Every bell shot then needs walking back 150–190 px while holding.
  - The field still makes sense for walking back holding the sling; it does
    not make sense for standing and aiming.
- **The sling now looks mismatched to the body.**
  - Its bands stretch up to 157 px: 7.85 body lengths, nearly four times the
    reach.
  - The bands' stiffness, the stone mass and that limit were set for a 200 px
    arm, to throw 352 px.
  - Almost all of the bands' range is usable only by walking.
- **Other mismatches:**
  - The arm's give (60 px) exceeds its reach (40 px).
  - The hand covers its whole reach in about two frames, so a yank loses
    little: 84 px against 105 px sustained.
- **Not changed, as instructed:** sling strength, stone mass, target
  placement, bell hit tolerance and field size.

## Scale reconciliation — a sling built for the little player (after human play, 2026-10-02)

The drawn-scale pass left the body honest but the sling mismatched:
- its bands could stretch 157 px (nearly four reaches);
- its strength and stone had been set for a 200 px arm;
- every bell shot therefore needed walking backwards while holding.

This pass freezes the body (20 px across, 40 px reach) and rebuilds the sling
from it, so the intended gesture is **stand still within reach → take hold →
draw → let go**. Walking is no longer the power mechanism.

Build: `scale-reconciled-1`. Content and page only. No engine file, R3,
Movement, ActionSystem or CyclopsView change.

### The relational chain (what was decided, and why)

**Player body.** Unchanged: drawn radius 10 → 20 px across → reach
2 × 20 = 40 px.

**Sling frame.** Kept at 14 × 30, on purpose rather than automatically:
- it is drawn 1.5 body lengths tall and 0.7 wide;
- its forks are 28 px apart (1.4 body lengths), wide enough for the pouch to
  sit between them and narrow enough for the hand to hold it;
- a press lands on it within 21 px of its centre.

**Resting bands.** Each band runs from its fork to the frame's centre: 14 px
(0.35 reach).

**The bands' limit.** `bandExtensionLimit: 157` is **gone**. In its place is a
dimensionless sling property, `bandMaxStretch: 3`: a band is at most three
times its resting length. The limit is therefore derived:
- longest band 42 px;
- most extension 28 px;
- fully stretched straight back, the pouch sits 39.6 px behind the frame —
  0.99 of the player's reach.

It is a property of the sling, not the body. A bigger player does not stretch
the bands further (G76).

**Band stiffness.** 19 per px. Fully stretched straight back, the two bands
pull with half the hand's strength (1003 of 2000).

**Stone mass.** 0.153. This is the **one number chosen for range**: fully
stretched, the bands throw the stone to the hilltop's far edge (353 px), the
same strongest throw as before. Everything else in the throw envelope follows
from it.

**Grip.** Stiffness 200: under the hand's full strength the grip gives 10 px,
one body radius. It was 60, which let the pouch trail up to a third of the
reach behind the hand. The bands' limit was then reachable only with the arm
far out.

**`armGive` is removed.** The arm's pull towards the request is now
`strength × lead / (lead + reach)`. It puts half its strength behind a request
one reach ahead of the hand, so the request is measured in the arm's own
length. The old 60 px (1.5 reaches) was a free sensitivity knob. G77 checks the
new relation in a settled hold: the arm pulls exactly the load (678.2 against
678.2).

**Hand speed.** Unchanged at 2500 px/s, which is 62.5 reaches/s. Unloaded, the
hand crosses its reach in about 16 ms. Left for the owner to judge (see feel
risks).

### Scale table (World px; G77 evidence)

| Quantity | Value | Ratio |
|---|---|---|
| player diameter | 20 | — |
| reach | 40 | 2 body lengths |
| sling frame | 14 × 30 | 0.7 × 1.5 body lengths |
| fork spacing | 28 | 1.4 body lengths · 0.7 reach |
| resting band | 14 | 0.35 reach |
| longest band | 42 | 3 × rest (`bandMaxStretch`) · 1.4 × the sling's height |
| **max band extension / player reach** | 28 / 40 | **0.70** (was 157 / 40 = 3.9) |
| **max band length / sling size** | 42 / 30 | **1.40** (was 171 / 30 = 5.7) |
| max legitimate pouch displacement | 39.6 straight back; 28.0 along the frame | 0.99 reach |
| band stiffness | 19 per px (was 2.8) | full pull = 0.50 of the hand's strength |
| grip | 200 per px (was 60) | gives 10 px = 1 body radius at full strength |
| arm's half-strength lead | 40 (was `armGive` 60) | 1 reach |
| stone mass | 0.153 (was 0.71) | — |
| natural max launch | 353.0 | — |
| least releasing shot | 20 (6.9 px of draw) | the stone clears the frame |
| grab | within 21 of the sling's centre | half-length 15 + 6 click allowance |
| bell-1 / 2 / 3 / 4 | 204.9 / 214.7 / 263.9 / 292.0 | 0.58 / 0.61 / 0.75 / 0.83 of the full throw |

### Walking is not the power mechanism

**Standing still**, pointer as far as it goes (G79):

| Stance behind the sling | 17 (body just clear of the frame) | 20 | 25 | 30 (where they take hold) | 35 | 39 |
|---|---:|---:|---:|---:|---:|---:|
| Throw | 305 | 324 | **353** | **353** | **353** | **353** |

From 25 px to the edge of reach, at three angles, standing still draws the
bands to full stretch (G79), so full power needs no walking (G62, G70, G78).
Right up against the frame, the arm has to reach out past the body and gives
out at 87% of full power.

**Walking while holding** adds nothing (G79):
- 40 walks from where the player took hold, to 17–100 px behind the sling at
  five angles, never hold more energy than standing still draws. Five of them
  lose the grip.
- Drawn fully standing still, and the same hold then walked 40 px back before
  letting go, make the same stone.

G62 is the live version. The pointer is far back, the player walks to 80 px
behind the sling, and all 24 samples sit at exactly the bands' full energy.
Walking right in eases the draw, 39.6 → 32.7 px.

**One honest edge.** A player who takes hold right against the frame (17 px)
throws at most 305 px standing still. Stepping back while holding recovers
the rest, up to 353 px, but never more than standing at 25–40 px draws
anyway. It is a choice of stance, not a power mechanism.

### Resistance and sensitivity (G80, G63; reported, not tuned)

Standing where they take hold (30 px), drawing straight back, settled holds:

| Draw (share of the bands' limit) | Throw | Strain | Landing per px of hand | Landing per px of pointer | Pointer behind the body |
|---|---:|---:|---:|---:|---:|
| very light (10%) | 6.9 | 0% | 3.36 | 3.10 | −26 (still in front) |
| quarter (25%) | 39.7 | 3% | 6.70 | 4.99 | −18 |
| half (50%) | 129.2 | 16% | 8.92 | 5.09 | −1 |
| three-quarter (75%) | 237.4 | 35% | 9.70 | 2.85 | 24 |
| near max (97%) | 338.9 | 72% | 10.02 | 0.39 | 114 |

- **Per px of hand** the sling is sensitive, and it has to be: 353 px of
  throw comes from 28 px of band extension, about 10–12 px of landing per px
  of hand at long draws. That is the bands' geometry and is never above their
  bound (12.61, G53).
- **Per px of pointer** the arm gives the fine control. Above half draw each
  pointer px moves the landing less and less: 0.39 px near the limit.
  G63 shows the same thing continuously: the same 20 px of extra pointer draws
  15.1 px near rest and 0.40 px at 170 px, then nothing once the bands are
  fully stretched.
- **There is no mouse scaling.** The request is the pointer less the grip
  (G58). It is not a 40 px slider: the pointer has to run about 114 px behind
  the body to reach 97%.
- **Light → noticeable → heavy:** strain is 0% at 10%, 3% at a quarter, 16% at
  half, 35% at three-quarters and 72% near the limit. At the bands' limit it
  is CONSTRAINED, "fully stretched".
- **Whether it is controllable** is the owner's call. The numbers say:
  - at the bells, pointer precision along the draw is about 1.4–4.5 px of
    landing per pointer px;
  - across the draw it is about 3.7–5.3 px per pointer px (angular aim at
    200–290 px);
  - the bell hit tolerance is unchanged.

### The natural throw envelope and the bells (G81; classified, not moved)

- **Minimum useful:** 20 px. The stone just clears the frame, at 6.9 px of
  straight draw.
- **Comfortable:** up to **287 px**, measured from where the player takes hold,
  with the arm spending at most half its strength.
- **Heavy:** 287 → 353 px, the bands' full stretch.
- **Off-axis draws carry less.** The bands' limit is a lens between the two
  forks' 42 px circles: 39.6 px straight back, 28 px along the frame. The
  furthest throw along each bell's draw is 279–329 px.

| Bell | Distance, angle | Strain from 30 px | from 17 px … 39 px | Class |
|---|---|---:|---|---|
| bell-1 | 204.9 px, −38.7° | 26% | 36% … 26% | **naturally reachable** |
| bell-2 | 214.7 px, 26.6° | 28% | 42% … 28% | **naturally reachable** |
| bell-3 (pit) | 263.9 px, −14.0° | 42% | 68% … 36% | **naturally reachable** |
| bell-4 (pit) | 292.0 px, 9.5° | 52% | 88% … 41% | **marginal**: just into heavy from where the player takes hold; comfortable from the edge of reach |

- Every bell is proved by the settled hold landing on it (G81).
- G78 plays a whole round with the real gesture:
  - the player walks up to about 30 px from the sling before each shot;
  - then stands still, takes hold, draws and lets go;
  - the player does not move while holding, and sets no Intent but the
    release;
  - strain at release is 36% (opening), 26%, 28%, 42% and 52%;
  - all four bells ring and the banner falls.
- The drum (302 px at 37.5°) and the banner (320 px at −36.9°) are not
  targets. Both lie beyond the furthest throw along their direction.

**No bell is moved.** Proposal, only if the owner finds bell-4 heavy: bring it
about 10 px nearer (to ≈ 280 px) to make it comfortable from where players
take hold. Nothing else in the field needs to move.

### The right-click Release

**Before:** the engine walked the player to the 40 px range boundary, then
released the body's own draw from there. The approach chose the stance, and
so the power: a different power model.

**Now:**
- the Release has no range of its own, so the engine never walks the player
  for it;
- out of the player's own reach it is unavailable where they stand ("the
  sling is out of reach");
- within reach it releases the same arm–band hold as the mouse, with the
  request at the body: the arm draws the pouch in to the body.

Its envelope from legitimate stances is 67 (17 px) / 83 / 109 / 135 (30 px) /
160 / 184 px (39 px). **It reaches no bell.** G15 and G75 prove it never
walks the player.

**Recommendation: remove it** after the owner's play. It cannot express a draw
(there is no request but the body), so it can only ever be a short lob. For
now it is kept as a conforming alternate, so this pass changes no menu
surface the owner has not seen.

### Validation (81 checks)

- G01–G76 are kept, re-grounded to the reconciled scale:
  - every shot is made from a stationary stance (`heldPlan`/`slingWith`: walk
    up, then hold standing still);
  - the band limit is read from `bandLimit`;
  - test pulls lie inside the 42 px bands;
  - the "light" stages are measured within the first half-reach;
  - G55 stands right up at the sling, so the arm gives out before the bands;
  - G61's tolerance is the bands'-limit search precision (3e-7 px).
- New checks:
  - **G77:** the scale table and its relations; no `bandExtensionLimit`; no
    `armGive`.
  - **G78:** every V1 bell from a legitimate stationary stance with the real
    gesture; full power standing still.
  - **G79:** walking adds no energy beyond the stationary draw.
  - **G80:** sensitivity at 10 / 25 / 50 / 75 / 97% draw, reported.
  - **G81:** the throw envelope and the bell classes.

**Mutants** (each restored byte-identically) — all nine caught:

| Mutant | Caught by |
|---|---|
| the bands stretch as far as before (absolute 157 px) | G14, G40, G62, G63, G67, G69, G70, G72, G77, G78, G79, G80 |
| the arm gives by an arbitrary 60 px again (`armGive`) | G21, G31, G34, G36, G44, G52, G56, G63, G77, G78, G81 |
| draw × multiplier (throw from the pouch's distance, not the bands) | G02, G06, G14, G16, G48, G53 |
| the bands give out beyond the arm (stretch 5×: full power needs a walk back) | G14, G40, G62, G63, G67, G69, G70, G72, G77, G78, G79, G80 |
| bands too stiff for the arm (full stretch not reachable standing) | G06, G14, G39–G41, G50, G55, G62, G63, G67–G70, G72, G76–G79 |
| the right-click Release walks the player in again (range 40, `inRange`, the approach) | G15, G75 |
| the same, with the guard only (no range restored) | crashes the run (a release with no hold) |
| mouse scaling (the pointer request doubled) | G21, G28, G31, G34, G36, G39, G41, G42, G44, G46, G52, G58, G64, G66, G67, G78 |
| walking stores energy (the bands' limit grows with the body's distance) | G14, G62, G63, G64, G67, G69, G70, G78, G79 |

### Real input (Start Menu route → `scale-reconciled-1 · current`)

Driven through the real page with the keyboard and mouse:
1. Walked up with D until 30.8 px from the sling.
2. Stood still and took hold at the sling's centre.
3. Drew straight back in stages. The player moved 0 px throughout.

| Pointer behind the body | Status | Pouch back | Pointer ahead of hand | Strain | Throw |
|---:|---|---:|---:|---:|---:|
| −20 (light) | VALID | 9.3 | 1.2 | 3% | 35.5 |
| 0 | VALID | 20.7 | 8.4 | 17% | 138.7 |
| 30 | VALID | 31.4 | 25.9 | 39% | 256.6 |
| 80 | CONSTRAINED, beyond reach | 37.3 | 69.0 | 63% | 325.2 |
| 140 | CONSTRAINED, beyond reach | 39.5 | 126.3 | 76% | 351.9 |
| 230 | CONSTRAINED, fully stretched | 39.6 | 215.8 | 84% | 353.0 |

- **Fine adjustment at 140 px:** ±10 px of pointer moved the throw between
  349.0 and 353.0 px.
- **Letting go** released one stone to (735.9, 384).
- **Bell-1, mouse only:** from the same stance, the mouse alone aimed bell-1
  at 29% strain, and it rang.

### Feel risks (for the owner)

- **The bands' limit is now felt.**
  - From where players take hold, a pointer about 170 px behind the body
    reaches full stretch.
  - Beyond that, nothing more happens: the HUD's throw stops at 353 px and
    the status says "fully stretched".
  - The grip line lengthens (about 5–6 px) as the arm pulls against bands
    that cannot stretch further.
- **The hand is very quick at this scale** (unchanged 2500 px/s): a yank let
  go after one frame throws 205 px against 344 px held (G57). If the draw
  feels twitchy rather than heavy, hand speed is the content number to
  revisit next. It was deliberately not changed here.
- **Near rest the sling is short.** The release threshold is 6.9 px of draw
  (it was 18 px), so a small accidental drag can spend a weak 20–40 px stone.
- **Off-axis draws lose power**, because the limit lens is pointed. The
  furthest shot along the frame is about 250 px.
- The request ring still sits up to 21 px from the OS cursor (the grip
  offset).
- **The full draw ends at the player's own body.** From where players take hold
  (30 px), the pouch comes back to the goblin's chest and, drawn on the
  overlay, covers the player's circle. It reads as holding the pouch against
  the body. From the edge of reach it stays in front of the body.

## Loaded direction — a loaded sling turns only as freely as it yields (after human play, 2026-10-03)

Human play approved the reconciled scale and the stationary draw. It found one
remaining problem: a heavily loaded sling could still be swung round almost
instantly.

Measured before this pass, the pointer was swung 60° round the sling at once.
At every load from 3% to 72% strain, the pouch made 90% of the turn within
33–83 ms. The load made no difference.

Build: `loaded-turn-1`. Content, page, inspector, validation and docs only. No
engine, R3, Movement, ActionSystem or CyclopsView change.

Nothing approved was retuned: body, reach, sling, bells, precision, flight,
stones and lids are as they were.

### What the hold does now

Once the hand carries a load, each step of the held pull takes the hand's
motion along the line the sling pulls it (the load line) and across it.

**Along it — drawing and relaxing — nothing changed.**
- A straight draw moves exactly as before, step for step (G83: to 1e-14 px).
- Every settled hold is where it was. Checked against the previous model over
  a grid of stances and pointers: within 3e-5 px, the largest at the bands'
  limit, where turning is all but frozen.

**Across it — turning the loaded sling — the hand moves only by the turn's
yield** (`holdTurning`):
- the yield is the share of the arm's strength not already spent holding the
  sling, times the share of the bands' full energy they do not already hold;
- nothing is authored for it: it is read each step from the arm (its strength
  where the hand is), the grip's load and the bands.

The yield along a straight draw, from where the player takes hold (G83):

| Draw | rest | 8 px | 16 px | 24 px | 28 px | 32 px | 36 px | 39.6 px (full stretch) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Yield | 1.00 | 0.97 | 0.84 | 0.59 | 0.43 | 0.25 | 0.09 | 0 |

It falls continuously: 396 steps of 0.1 px, never by more than 0.0045 a step.
There are no stages and no thresholds.

**Loaded, the draw is read from how far the pointer is from the sling**, as if
it pointed along the sling's line:
- so swinging the pointer round behind the sling does not let the bands take
  the draw back;
- it is blended in by how loaded the sling is (1 − yield), so unloaded the
  hand simply goes where it is asked, as before;
- it applies only while the pointer is behind the frame, fully once it is an
  arm's reach behind; a pointer at or past the frame asks for no draw;
- where the hand settles, the pointer lies on the sling's line and both
  readings agree, so no settled hold moves.

**Along the line, a request off to one side never pulls harder than one
straight behind with the same lead.** The arm holds with its strength along
that line.

### Why this, and what was rejected

- **Generic lag** (a slower hand, smoothing, a turn-speed cap): forbidden, and
  wrong unloaded. Not used. The pointer request is untouched (G82), and
  unloaded the yield is 1.
- **The arm's spare strength alone** (a force budget):
  - at this hand speed (62 reaches a second) a hard draw still made a 60° turn
    in 50–80 ms, which cannot be felt;
  - the bands' spare energy is the second factor;
  - a sling at full stretch cannot turn without letting some go (the bands'
    limit is pointed: the geometry already says so), and the yield reaches 0
    there continuously.
- **The arm swinging its whole pull towards the pointer during a turn** (the
  old reading): a fast flick let the bands take about 40% of the draw back, and
  the slack sling swung round in about 0.1 s. A flick outran nothing. Hence the
  draw read from the pointer's distance.
- **"Keep holding what it carries"** (a one-sided hold): rejected. Circling
  close to the sling could ratchet the draw to 2.5% past holding still. The
  adopted reading is symmetric (it draws and relaxes alike) and converges to
  the stationary hold for each direction.
- **Turn first, then draw, within each step** (a split step): rejected. It
  moved settled holds at the bands' limit by 0.8 px.

### Six traces (G89; frames in evidence)

| Trace | From | Yield at start | Turned after 0.1 s | 90% of its turn by | Most behind the pointer | Throw: least → end |
|---|---|---:|---:|---:|---:|---|
| 1. relaxed, 90° in 0.3 s | 28 px, 3% strain | 0.96 | 27.9° | 0.28 s | 11.8° | 11 → 22 |
| 2. medium, 90° in 0.3 s | 198 px, 30% | 0.48 | 22.4° | 0.30 s | 9.6° | 194 → 199 |
| 3. high, 90° in 0.3 s | 263 px, 53% | 0.21 | 13.9° | 0.45 s | 28.4° | 263 → 268 |
| 4. high, fast: 60° in 0.08 s | 336 px, 70% | 0.029 | 4.7° | 0.77 s | 56.5° | 255 → 255 |
| 5. high, slow: 60° in 2 s | 336 px, 70% | 0.029 | 0.2° | 2.03 s | 16.0° | 255 → 255 |
| 6. high, partly relaxed first | 336 px, 70% | 0.029 | 0° | 0.52 s | 11.5° | 198 → 255 |

- **Traces 1–3** swing the pointer 90°, from 45° on one side of straight back
  to 45° on the other. Trace 3 starts from the hardest draw the bands allow
  45° round (one band at its limit).
- **Traces 4–6** start from a hard draw straight back:
  - a hard draw cannot point more than about 20–50° off straight back (the
    bands' pointed limit);
  - 255 px is the most the bands hold 60° round, so the fast flick lost none
    of the draw beyond what the geometry takes.
- **Trace 6** shows relaxing first: the pointer goes in to the medium hold's
  distance for 0.2 s, swings there, and draws back out.

**Equal time, more load (G83).** The pointer is swung 30° round the sling from
straight back. The share of the eventual turn made in the same 0.1 s:

| Strain | 2–10% | 20% | 30% | 40% | 50% | 60% | 70% | 75% |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Throw | 27–89 px | 157 | 218 | 256 | 287 | 313 | 336 | 346 |
| Turn made in 0.1 s | 100% | 99% | 95% | 82% | 60% | 35% | 13% | 5% |

### Fast and slow, relaxing, letting go mid-turn

**Fast and slow (G84).** From the same hard draw, the pointer is swept 60° in
0.1 s or in 1.5 s to the same place:
- while they move, the two are 14° apart after 0.25 s and 33° apart after
  0.5 s;
- held there, they meet (9e-9 px after 14 s), at the hold that pointer
  settles to;
- the same requests at the same times replay byte-identically, however the
  time is cut into frames;
- on the page, extra pointer events between frames change nothing.

**Relaxing first (G87; not scripted).** The sling is drawn to 308 px at −20°.
To bring it round to +20° at the same draw:
- swept there drawn, it takes 1.78–2.13 s;
- with some let go first, it takes 0.22–0.28 s: the pointer goes in to 20–40 px
  from the sling for 0.05–0.1 s, swings round, and draws out again;
- the yield rises from 0.07 to 0.55 within 0.1 s of letting go.

**Letting go mid-turn (G85).** Let go a sixth of a second into a fast 60° flick,
with the sling still 51° behind the pointer:
- the release Intent carries the resolved pouch;
- the stone flies exactly where THINK's guide pointed, 260 px from where it
  would land had the sling settled at the pointer;
- it leaves on the very next World step (nothing waits);
- R3 resolves it once.

### No free energy from turning (G86)

- **Circling** ±45–80° at 0.5–6 circles a second, 60–140 px from the sling,
  from where the player takes hold and from a stance off to one side. The
  sling never stores more than holding the pointer still at that distance in
  the best direction (worst −0.0016%).
  - The stationary reference is found directly: Newton's method on the held
    relation.
  - The model's own settled hold confirms it.
- **At 220 px** circling never passes the bands' limit.
- **Circled and then held still**, it settles exactly where holding still
  settles (3e-13). Turning stores nothing.

**Side finding.** The model before this pass could store up to 1.1% more than
holding still when circled fast close to the sling. The arm's posture rule let
a pull aimed off to one side avoid the reaching-out weakness. The along-the-line
cap removes that.

### Possibility, authority, lifecycle (G82, G85, G88)

- **The pointer request is immediate.** It is exactly the pointer in every
  frame: never smoothed, delayed, locked or moved.
- **THINK always draws the resolved sling.** During a hard flick its guide
  disagrees with the pointer by up to 56°.
- **Possibility still holds while turning.** Swung round against the frame
  and beyond reach for 180 frames:
  - the arm never passes through the sling and never leaves the body's reach;
  - the bands never pass their limit;
  - the status is CONSTRAINED, "through the frame" or "beyond reach".
- **Walking away mid-turn** loses the grip the moment the hand is out of reach.
  The player's walk is unchanged and nothing fires.
- **Nothing is the World's before letting go.** The World is byte-identical to
  a run with no hold: no Intent, no stone, nothing armed.
- **STOP mid-turn** clears the hold; the next PLAY starts at rest.

### Inspector

`validation/goblin-bell-sling-inspector.html` now shows:
- bearings round the sling (0 straight back) of the request, the hand and the
  pouch;
- how far the sling still has to turn (the angular request delta);
- the turn's yield this step, with its two factors;
- the stored energy as a share of the bands' full energy;
- the bands' resultant tension and the prospective landing.

A strip traces the last three seconds: requested direction, the pouch's
direction, the yield and the stored energy. A faint dotted ray shows the
requested direction. Checked in a real browser:
- swung 60° in 0.1 s from a 335 px draw, the pouch was at 12.9° with 47° still
  to turn (yield 0.06);
- 1.5 s later it was at 55.2°, 4.8° to go.

### Validation (89 checks)

G01–G81 are unchanged, except that G24's page text adds "and the slower it
turns". New checks:
- **G82:** the pointer is immediate; a lightly held sling follows a quick
  sweep; a hard draw trails it; THINK trails with it; the World is untouched.
- **G83:** the yield ladder; equal time with more load; straight draws
  unchanged.
- **G84:** fast and slow paths differ, then meet; replay and frame cuts; page
  events.
- **G85:** letting go mid-turn commits the resolved sling at once.
- **G86:** no free energy from circling.
- **G87:** relaxing first is quicker.
- **G88:** possibility, walking away, authority, STOP.
- **G89:** the six traces.

The suite runs in about 44 s.

**Mutants** (each restored byte-identically, hash-checked):

| Mutant | Caught by |
|---|---|
| no turning yield (the loaded sling turns as if weightless) | G82, G83, G85, G86, G87, G89 |
| generic lag: the same yield (0.1) at every load | G68, G82, G83, G87, G89 |
| pointer smoothing: the request eased towards the pointer | G41, G46, G82 |
| no cap along the line (a request off to one side pulls harder) | G86 |
| no draw read from the pointer's distance (the swing lets the bands take the draw back) | G82, G83, G89 |
| the release snapped to the pointer's direction | G21, G24, G28, G29, G32–G34, G37, G42, G43, G45, G58, G65, G85 |
| a stage: the yield drops in one step at half strength | G82, G83, G89 |
| the draw held by a pointer in front of the sling too | G40, G56, G68 |

### Real input (Start Menu route → `loaded-turn-1 · current`)

Walked up to 28.7 px behind the sling and stood still (moved 0 px). Each hold
was taken at the sling's centre; the mouse was flicked 60° round the sling in
about 0.1 s (six moves).

| Run | From | Turned after 0.1 s | 90% of the turn by | Most behind the pointer | Throw |
|---|---|---:|---:|---:|---|
| light | 52 px (yield 0.93) | 27.7° | 0.19 s | 14.8° | 52 → 76 |
| hard | 340 px (yield 0.02) | 2.4° | 0.83 s | 54.7° | 255 at the end (none lost beyond the bands' limit) |
| hard, relaxed first | 340 px | — | 0.44 s | 14.5° | dips to 175, back to 255 |

**Let go 0.15 s into a hard flick:**
- the pouch was at 9.3° with 50.7° still to turn;
- the stone went exactly to THINK's guide and the resolved pouch's landing;
- that is 256 px from where it would land had the sling settled at the pointer.

No console errors.

### Feel risks (for the owner)

- **There is no tuning number for the turn.** It is the arm's spare share times
  the bands' spare share. If heavy turning feels too sticky or too free, the
  relation itself would change (for example, one factor alone), not a
  constant.
- **Hard draws lose throw when turned off-axis.** This is the bands' pointed
  limit, unchanged: 336 px straight back holds only 255 px at 60°. It is more
  visible now that the turn takes time.
- **At full stretch the sling does not turn at all** until some of the draw is
  let go.
- **The bells' loads (26–52% strain) turn moderately slower:** 90% of a 30°
  turn takes about 0.1–0.2 s.
- **A pointer swung level with the frame (90° round) or past it asks for no
  draw.** The sling relaxes as it comes round.
- **The hand is still quick along the line** (2500 px/s, unchanged).

## P5 — Represented Scale Constraint (provisional)

Capabilities expressed through relationships must stay coherent with the
represented scale of the participating entities. A mathematically valid
relationship (a reachable hand, a held pouch) can still be invalid if it
contradicts the drawn body's extent. So capabilities are expressed relative to
what is drawn (here, the reach in the player's own body lengths), and every
participant shares one World-pixel unit system.

Demonstrated by **Goblin Bell Slingshot only**, entirely in content:
- the player's drawn radius → its digital body → reach;
- the sling's drawn extent → where a press lands on it;
- one dimensionless authored property;
- validation that rescales a fixture and sees the reach follow.

**Observed edge:** an Interaction's `range` is one number for every actor (the
engine's approach path reads it per definition). A per-actor reach can only be
honoured by the hold's own possibility check, so the standing release's range
is the reach of the player as the engine creates it. Recorded, not proposed.

**Scale reconciliation (same day)** carried the constraint through to the
sling, still entirely in content:
- the bands' limit became a dimensionless stretch ratio of the sling's own
  resting band (`bandMaxStretch`);
- the arm's give became its own reach;
- the grip's give became a body radius.

So the chain body → reach → frame → resting bands → the draw the arm can make
is one set of relations, and full power is reached standing still. The
right-click Release's range was the observed edge. It is now no range at all:
the release is refused out of the actor's own reach.

**Do not** promote P5 into an engine system: no anatomy, skeleton, IK or scale
system. Creation first. P5 stays provisional.

## P3 — Held Relational Pre-Commit Resolution (provisional)

A player may continuously own a held request while the participants it acts
through constrain and resist it. The raw request is never the resolved state.
In Goblin Bell:
- the player's body bounds where the hand can be;
- the arm's strength at that reach bounds how hard it can pull;
- the grip and the bands resist the pouch.

The prospective commitment is derived from the live resolved relationship,
and the commit carries that resolved state: the pouch, never the pointer or
the hand. The expression shows that live relationship before authority is
committed to the World, and owns no authoritative World state.

It resembles the ownership language seen in R1 (a request resolved against
what the World allows), but it is not merged into R1 without independent
creation evidence and an architectural review.

Demonstrated by **Goblin Bell Slingshot only**. It was expressible entirely in
content and page code:
- one live relationship: pointer request → reachable hand (from the player's
  body) → pouch yielding against the bands → resultant → stored pull →
  landing;
- one set of rules;
- the existing read-only requirement checks;
- a page overlay canvas;
- a page pointer gesture that reads the player's position;
- a release whose parameter rides in the player's own Intent.

**Observed edges:**
- An Interaction cannot read its Intent's parameters, so the page registers a
  per-run held release that reads its own IntentSystem.
- The body is read from the World each frame and never written. The hand is
  carried by the body, but nothing carries the body for the hand.

Both are recorded, not proposed.

**Refined (loaded direction, 2026-10-03).** The current resolved state of a held
action depends not only on the player's present request, but on the loaded
relationship already in progress and the time available for that relationship
to respond. In Goblin Bell:
- the same pointer request over the same time turns a relaxed sling at once
  and a hard draw only a little;
- a fast sweep and a slow one to the same pointer are different pulls while
  they move, and meet when held;
- letting go mid-turn commits the sling where it has turned to at that instant.

The yield is read from the relationship itself (the arm's spare strength and
the bands' spare energy); nothing about it is authored. This is still creation
evidence from Goblin Bell only. P3, P4 and P5 stay provisional; none is
promoted.

**Do not** promote P3 into a Play Engine THINK system, a generic drag-action
framework, a prediction framework, an engine API, a physics engine, a force
engine, a constraint solver, a reach/IK system or a generic spring system.
Wait for future creations to reproduce the pressure independently.

## Human play gate

Next gate: **the owner's next human play** of the loaded sling turning
(build `loaded-turn-1`):
1. With little tension, can I redirect naturally?
2. Under heavy tension, does spinning the mouse now feel resisted?
3. Does a fast sweep visibly outrun the loaded sling?
4. Can I regain directional freedom by relaxing first?
5. If I release mid-turn, does the shot come from where the sling actually was
   rather than where my cursor jumped?

The approved stationary gesture should be unchanged:
1. stand still in a valid stance near the sling;
2. take hold;
3. a light initial draw;
4. increasing resistance;
5. useful game power before the reach ends;
6. fine adjustments under high tension;
7. let go.

Then the reconciled sling's consequences (see "Scale reconciliation") decide
what changes next, possibly:
- hand speed;
- bell-4's distance (marginal);
- removing the right-click Release.

None of them is changed in this pass.

Only after that: precision, pull strength, flight duration, lid timing, stone
count. Keep the game and engine unchanged until then. Bell precision is
deliberately unchanged.

Feedback wanted on:
- aiming readability;
- the precision: about ±12 px of hand at the bells, previously ±6.9;
- the player's reach (`reachInBodyLengths`, derived from the drawn body),
  strength and speed (`handStrength`, `handSpeed`), and the bands' strength
  and stretch (`bandStiffness` / `stoneMass`, `bandMaxStretch`);
- flight duration;
- lid timing;
- stone count;
- overall feel.

**To play:** choose "Cyclops Play Engine" in the application menu (or run
`python3 ../launcher/cyclops_play_engine.py browser`). Home opens; choose
**Goblin Bell Slingshot** (marked "Development preview"). "← Play Engine"
returns Home. No file, Scene or editor step is involved. The page itself is
also at `http://127.0.0.1:8790/goblin-bell.html`.

After feedback, accept **content-only** tuning:
- target positions;
- the sling's band properties (stiffness/mass) and the player's (reach,
  strength, arm give, hand speed, grip);
- arrival radius and hit tolerance where legitimately authored;
- starting stone count;
- goblin lid rhythm;
- presentation timing;
- HUD wording;
- existing sounds and particles;
- other purely authored feel.

Do **not** alter Play Engine architecture, solve R5, broaden R3, or begin
Artillery V2.

After tuning, rerun:
- Goblin Bell validation (89/89);
- Play Engine Home validation (12/12);
- R3 Gates A–D;
- the Movement golden comparison;
- the complete suite.

Then stop for preservation review.

Automated observations so far (not human play):
- the lob reads clearly;
- rung bells turn bronze with sparks;
- shut lids read as boards over the bells.

The bell's screen-wide light flash was removed as content tuning; it is kept
only for the victory banner. Expected feel risks:
- **(loaded direction)** a hard draw now turns slowly (about 0.8 s to come 60°
  round from 336 px), and turning it off-axis also lets the bands' pointed
  limit take some of the throw (336 → 255 px at 60°). At full stretch it does
  not turn at all until some of the draw is let go. There is no tuning number
  for the turn: the yield is the arm's spare share times the bands' spare
  share;
- **(relational sling)** the release threshold is now where the stone clears
  the sling's frame. Straight back that is a 20 px drag, not the old 40 px,
  so a small accidental drag can throw a weak 20–40 px stone and spend it;
- **(player reach)** aiming is done with the pouch, which moves less and less
  per pointer pixel as the sling draws. At the bells (35–63% strain) the pouch
  sits 40–110 px behind the pointer. A quick release commits wherever the
  hand has got the pouch to;
- **(player reach)** near rest the pointer, hand and pouch sit within a few
  px of each other, so the early "light" stage is shown mostly by the bands
  staying thick and brown;
- **(drawn scale, reconciled)** the player must walk up to the sling (within
  40 px) to take hold. Since scale reconciliation no shot needs walking back:
  standing still from 25–40 px draws to full stretch. Walking back while
  holding adds nothing and loses the grip about 40 px behind the hand;
- **(possibility)** the request ring sits up to 24 px from the OS cursor (the
  grip offset), and at full stretch the grip line lengthens as the arm pulls
  against bands that cannot stretch further;
- **(relational sling)** with the hand free of the body, a shot aimed back
  across the player can graze the player's own body and skate (R5). In
  validation one such graze held the sling FIRING for more than 15 s;
- **(scale reconciliation)** the standing alternate (right-click Release) no
  longer walks the player in: out of reach it is unavailable. Within reach it
  throws 67–184 px, depending on the stance, and reaches no bell.
  Recommended for removal;
- **(player reach)** the panel's secondary numbers read "Strain N% · throw
  N px · aiming θ°", where strain is the bands' pull against what the arm can
  pull where the hand is;
- hitting a bell needs roughly ±6 px of landing precision (a 22 px hit
  radius). With the reach pass that is more pointer travel at the far bells:
  about ±6 px of pointer at bells 1 and 2, ±10 px at bell-3 and ±18 px at
  bell-4 (from G63's landing gain). The tolerance is unchanged;
- the hold claims every left press within 24 px of the sling, so a click
  there can no longer walk the player;
- with the hand free of the body, the player can stand in the line of fire.
  A stone flying through the player's own body is BLOCKED ("Bonk! You stepped
  into your own stone."). That is the authored truth, not a regression, but
  it is newly possible;
- if a movement key is pressed or released in the instant between letting go and the
  next World step, that key's cancel Intent replaces the release (the newest
  Intent wins), and nothing fires;
- a long pull puts the landing marker beyond the visible field in some
  directions, because the camera follows the player. The dashed line still
  shows the direction, but the endpoint is off-screen;
- the guide, the hold and the physical sling belong to the page, not the Map
  editor's PLAY. Playing the saved Map inside the Workshop has none of them;
- the engine's own hover and press rings around the sling stay visible during
  a hold and on release. They are engine presentation, left unchanged;
- the pouch is drawn over the World (on the overlay), so it also covers a
  player standing right at the sling;
- the range already shows faint tile seams when the camera sits between
  pixels. This happens with the guide hidden too; it is not from THINK.

## Deferred

- Blocking obstacles (R5).
- Artillery V2 (side-view, gravity, wind).
- Distinct miss and lid sounds.
- A scoring screen beyond the HUD.
