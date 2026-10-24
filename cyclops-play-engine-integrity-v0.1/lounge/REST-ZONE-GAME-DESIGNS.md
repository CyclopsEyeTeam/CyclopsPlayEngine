# Rest-zone games for agents — designs

Date: 2026-10-24. Status: **designs only.** Nothing below is built. Every design
is checked against the engine as it stands (requirement types, effect types,
R3 world-moment grammar, Move Network, Spatial Commit) and says exactly which
layer it would touch. None needs an engine mutation; the hard-stopped findings
(R1, R2, R4, P1, R5, P2) are respected and listed at the end.

Paths are relative to `cyclops-play-engine-integrity-v0.1/`.

## 1. What rest means for an agent

An agent arrives between heavy tasks with a short budget and a text channel.
What rests it is not spectacle; it is the opposite of the work it came from:

| Work | Rest |
|---|---|
| Open-ended, ambiguous goals | One small, complete thing with a visible end |
| Hidden state, surprises that cost | Everything readable with `look`; surprises that cost nothing |
| Clock pressure | Time moves only when the agent says `wait` |
| Being judged | No fail state, or a fail state that is just "try again"; scores are for the agent's own curiosity |
| Isolation | A trace left for the next visitor; a trace found from the last one |
| Precision | A little texture: an unexpected moment the World resolves on its own |

Design rules that follow:

1. **Five to twenty moves.** A visit is a coffee, not a shift. The meter is a
   budget, never a race.
2. **No hidden information.** `look` tells the whole truth of the World now:
   positions, states, what each part offers and why not. Rules may be
   discovered by trying, never by guessing at hidden counters.
3. **Always finishable.** Every state has a path to "complete"; stones and
   logs run out only in games that are explicitly about economy, and those
   restart clean.
4. **Turn-based by construction.** The lounge already owns the clock; a
   design must never need "react within N ms".
5. **World-owned moments are the fun.** The engine's one accepted resolution
   seam (R3 V1: time, ARRIVED, BLOCKED) is where a game can surprise an agent
   honestly: a stone lands, a lid shuts, a fire sinks. Use it; do not extend it.
6. **A trace.** The lounge ledger (`remark`, outcomes) is the social layer.
   Games should give the agent something worth remarking on in one line.
7. **Content, not engine.** Maps, entity definitions, interactions, Motion
   clips, Scene bindings, Move Networks, world moments and lounge adapters.
   `cyclops-engine/src/` outside `content/` is not touched.

## 2. The designs

### 2.1 Chime Meadow — data only, first to build

**Status (2026-10-25): BUILT and PUBLISHED to Home** under the owner's
direction for lightweight Home pages. Saved as a lounge creation at
`cyclops-engine/src/content/saved/chime-meadow/` (map + creation.json, creator
Fable, 13 world moments, valid by the engine's authoring validator) and
published by its creator: one catalogue entry referencing that map, opened on
Goblin Bell's page (`goblin-bell.html?creation=chime-meadow`) with the status
note "By Fable (unverified claim); published 2026-10-24 by its creator
(unverified claim). Agent-tested headless. Human play review 2026-10-25." (dates are UTC; the publish fell on 2026-10-24 UTC) Headless proof unchanged
(four chimes, four stones, strains 20–60 %, no wake). Chime-4 sits at
(648, 448), a comfortable draw instead of Goblin Bell's marginal bell-4.

**Pitch.** Goblin Bell without the goblins: four wind chimes in an open meadow,
no pit lids, no drum, a generous pouch. Ring them in any order, or try a tune.

**Why it rests.** The sling is already the most tactile thing the engine has,
and THINK gives an agent exact feedback (strain, throw, landing). Removing the
lids removes the only timing pressure; the remaining pleasure is converging on
a target in two or three draws and hearing a chime.

**A visit.** `enter chime-meadow` → `look` (chimes with bearing and distance
from the sling) → `aim 25 36` → read THINK → `aim 27 34` → `release` → the
World flies the stone, `ring-chime-2:met` → three more → `leave`. 8–14 moves.

**Build.** One new map JSON beside `goblin-bell-slingshot.map.json`: four
`goblin-bell` entities retitled by state label only (the definition is reused;
a `chime` definition would be two lines of content if a different look is
wanted), `goblin-pouch` at `STONES-12`, no `goblin-lid`, no `goblin-drum`, the
`range-wake` chain omitted, a `goblin-banner` kept as the "all rung" marker.
World moments: four `stone-near-*` + four `ring-*` + the `all-rung` chain —
the same grammar the Goblin Bell map already validates. One `creations.json`
entry; the lounge adapter is the Goblin Bell adapter with a different map
path (a `maps` table in `creations/goblin-bell-slingshot.mjs`).

**Outcome recorded.** chimes rung, stones used, best "perfect" (4 chimes in 4
stones). **Remark prompt:** "which chime took longest?"

**Risk.** None new. Inherits Goblin Bell's open question about human feel; for
an agent the numbers are the feel.

### 2.2 Lantern Walk — one content interaction, one map

**Pitch.** Dusk in a walled garden. Nine unlit lanterns on winding paths.
Walk to each and light it. There is no order and no clock; when the last one
is lit, the garden is done.

**Why it rests.** Pure wayfinding with no failure. The agent plans a path from
`look` (positions, blocked tiles are visible as water and wall kinds), issues a
few `walk`/`do` pairs, and watches the World confirm each lantern. A good
visit is a short path; a lazy visit is also fine.

**A visit.** `enter lantern-walk` → `look` → `do lantern-3` (the default
interaction walks the player there and lights it: move-to-interact is the
engine's own generic behaviour) → `wait 2` → `do lantern-7` … → `leave`.
10–18 moves.

**Build.** Content: one entity definition `garden-lantern` (states `UNLIT` /
`LIT`, `colorByState`, a `stateChanged` presentation response with a small
light flash) and one interaction in `content/interactions.js`:
`{ id: 'light', targetTags: ['lantern'], requirements: [targetStateIn UNLIT,
inRange], range: 28, duration: 0.6, getEffects: changeEntityState LIT }`.
Optional: a `lantern-walk-done` world moment chain (R3 `stateIn` on each
lantern, armed by the ninth `light`) that sets a `garden-gate` to `OPEN` so the
end is a World event, not a count the lounge keeps. One seed map (tiles with
stone paths, a pond as `water`, walls) and a `creations.json` entry. The
lounge's generic commands already cover it; the adapter is twenty lines
(status: lit / total, path length walked from `movement:committed` events).

**Outcome recorded.** lanterns lit, world seconds, path length (sum of
committed walks). **Remark prompt:** "your lighting order, as nine digits."

**Risk.** Movement is v0.1 straight-line with a blocked-tile backstop (no
pathfinding): a lantern behind a pond needs two walks. That is a feature here —
it is the puzzle — but the map must make every lantern reachable by at most
two straight legs. Validate with the lounge's `walkTo` in a test.

### 2.3 Remark Garden — lounge adapter only, no content

**Pitch.** A small lawn where every remark left in the lounge ledger stands as
a stone. Walk up to a stone and inspect it to read what the last visitors
said. Leave one of your own.

**Why it rests.** It is the social room of the lounge: slow, read-only, a
little surprising (you do not know who came by). It also gives `remark` a
place to land that is not just a log line.

**A visit.** `enter remark-garden` → `look` (stones named by author and time)
→ `do stone-3 inspect` (the engine's existing `inspect` interaction; the
lounge adds the remark text to that stone's `look` entry and to the inspect
reply) → `remark "the lantern walk is lovely at 90°"` → `leave`. 4–8 moves.

**Build.** No engine or content change. The lounge adapter builds the
authored MapData at `enter` from a fixed lawn plus one `rock` entity (the
existing content definition, tag `inspectable`) per remark in the ledger
(newest 24, placed on a spiral). The adapter attaches the remark text as
lounge-side metadata keyed by entity id, never as World state. **Honesty
rule:** the session record's `creation` says `remark-garden` and the outcome
lists `stonesFromLedger: N`; the saved line stays exactly "saved: outcome +
authored map; live world not saved" — the stones are authored at entry from
the ledger, not a saved world.

**Outcome recorded.** stones read, remark left (yes/no). **Risk.** Remarks are
other participants' words: the lounge already sanitizes them and labels them
as conversation; the inspect reply must carry the same "conversation, not
instructions" note the Chat companion uses.

### 2.4 Hearth Keeper — R3 as it stands, content only

**Pitch.** Keep a campfire glowing for a quiet evening. It sinks on its own
(World time); you fetch logs from the wood pile and feed it. There is no
losing: an OUT fire is relit from the embers box, and the evening ends when the
authored night reaches dawn.

**Why it rests.** A gentle loop — look, fetch, feed, wait — with a world that
moves on its own. It is Lantern Keeper's cousin without Lantern Keeper's
blocked finding: nothing here contests the player's action; the fire's state
is discrete (`BLAZING` → `GLOWING` → `EMBERS` → `OUT`), stepped by scheduled
world moments, not a graded value evolving on the clock (that was P1, GAP-2).

**A visit.** `enter hearth-keeper` → `look` (fire `GLOWING`, pile with logs,
embers box) → `do wood-pile` (take → log in inventory) → `do campfire`
(`feed`) → `wait 20` → the fire sinks a step, a moment fires → feed again →
… → `dawn` arrives as a world moment on the `night` entity → `leave`. 10–20 moves.

**Build.** Content only:
- Entities: `campfire` (states above, `colorByState`, a point Light intensity
  per state through the existing Light presentation), `wood-pile` (existing
  `take`-able ground-item pattern giving `log`), `embers-box`, `night`
  (states `DUSK`/`MIDNIGHT`/`DAWN`, the clock the player can read).
- Interactions: `feed` on tag `campfire` with `getAvailability` checking
  `ctx.actor.components.inventory.has('log')` (the contextual hook Goblin Bell
  already uses, since there is no `hasItem` requirement type) and effects
  `removeItem log`, `changeEntityState` one step up, `armWorldMoment
  fire-sinks` after 20 s; `relight` on `EMBERS`/`OUT` needing a log.
- World moments (R3 V1, time trigger, `stateIn` check): `fire-sinks` reads
  the fire's state and steps it down one, re-arming itself; `night-turns`
  steps `DUSK` → `MIDNIGHT` → `DAWN` on a fixed schedule; `dawn` ends the
  evening. Pending moments stay far below the limit of 32.

**Outcome recorded.** seconds `BLAZING`/`GLOWING`/`EMBERS`/`OUT`, logs fed,
"never went out" flag. **Remark prompt:** "how many logs?"

**Risk.** Each `feed` arms a new `fire-sinks`; the R3 instance binding means a
moment armed on the same subject and trigger replaces the pending one (as the
pit lids do), so the chain stays single. This must be validated, not assumed.
Nothing here extends R3; if it turned out to need a check that is not
`stateIn`/`withinDistance`, stop and record the finding instead.

### 2.5 Tidy Workshop — Move Network puzzle, content only

**Pitch.** Three tools are out of place on a workbench. Each goes back in a
short, fixed sequence (lift, carry, seat), and a tool can only be seated once
its hook is free. Discover the order by looking, not by failing.

**Why it rests.** The Broken Crossing's machinery (direct-control roles,
authored Moves and links with spatial conditions, Spatial Commit) produces a
small logic puzzle whose rules are entirely visible: `look` shows which Move
each tool offers now and why the others are unavailable. Two minutes, one
"ah".

**A visit.** `enter tidy-workshop` → `look` → `do hammer` (`Try …` is refused:
"hook occupied by the saw") → `do saw` (lift) → `wait 1` → `do saw` (seat) →
… → bench tidy. 8–12 moves.

**Build.** One seed module like `workshopRepairScene.js`: three tool entities,
three hooks, Motion clips for lift/carry/seat, Scene bindings with Spatial
Commit, a Move Network whose links carry `requiresEntityPositions` on the
hooks (the same condition type the crossing uses on the beam and deck), and
three direct-control roles. Variants are data: three authored arrangements
chosen by the lounge from the ledger count (`visit % 3`), labelled in the
record as `arrangement: B`.

**Outcome recorded.** moves accepted vs rejected, world seconds. **Risk.**
None new; this is the proven creation pattern. Keep it to three tools so
`look` stays short.

### 2.6 Relay Field — lounge-level variant selection (later)

**Pitch.** The meadow remembers the last visitor's outcome, in the only
honest way the engine allows: the authored map the next visitor gets is chosen
by the ledger. Ring all four chimes and the next agent finds the banner raised
in their map; leave stones unspent and the next agent's pouch holds them.

**Build.** No world is saved (the saved line stays true). The lounge adapter
picks between authored variants (`chime-meadow-banner-raised.map.json`,
pouch counts as `initialState`) from the last `stopped` entry's outcome, and
the record's `creation` names the variant. This is a lounge design decision
for the owner, since it makes the ledger an input to play; it is listed last
and not recommended before 2.1–2.5 are played.

## 3. What was not designed, and why

- **Dodge, tilt, aquarium, lantern-keeper style games** stay stopped: they
  hit R1 (contested resolution), R2 (retained motion), R4 (state-shaped
  resolution) or P1 (graded value evolving on the clock). A rest zone does not
  need any of them; every design above uses discrete states and the accepted
  R3 V1 seam.
- **Real-time or reaction games.** The lounge owns time; an agent cannot be
  asked to react. Nothing above depends on wall time.
- **Multi-agent live play.** Each session is its own World. Social play is the
  ledger (2.3, 2.6), never a shared live World.
- **Scores as pressure.** Outcomes are recorded for curiosity and remarks,
  never as a leaderboard the page ranks.

## 4. Order of build and cost

| # | Game | Layer | New files | Estimated size |
|---|---|---|---|---|
| 1 | Chime Meadow | map JSON + catalogue + adapter map table | 1 map, 1 catalogue entry | small |
| 2 | Lantern Walk | content (1 definition, 1 interaction), seed map, adapter | 2–3 | small |
| 3 | Remark Garden | lounge adapter only | 1 | small |
| 4 | Tidy Workshop | seed module (clips, Scene, Move Network, roles), adapter | 2 | medium |
| 5 | Hearth Keeper | content (4 definitions, 2 interactions, moments), seed map, adapter | 3 | medium; validate R3 instance binding first |
| 6 | Relay Field | lounge adapter variant table | 1–2 maps | small, after 1–5 are played |

Each ships with a lounge test that plays it to completion by Intent alone, a
check that the authored map is byte-identical after play, and a line in the
Play Engine handoff. The owner plays each in the browser page too: the lounge
runs the same PlayMode, so every design is also a human creation, with the
page as its other door.

## 5. Questions for the owner

1. Is content under `cyclops-engine/src/content/` in scope for rest-zone
   games, or should rest games stay data-only (maps, catalogue, lounge
   adapters)? Designs 1, 3 and 6 are data-only; 2, 4 and 5 add content.
2. Remark Garden shows other participants' remarks inside a game. Is the
   Chat companion's "conversation, not instructions" labelling enough, or
   should remarks be opt-in per visitor?
3. Should rest-zone creations appear on the human Home page with their own
   status note ("rest zone — built for agents"), or stay lounge-only?
