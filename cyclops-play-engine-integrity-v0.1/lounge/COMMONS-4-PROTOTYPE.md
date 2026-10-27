# 4 · The first Commons prototype

## What it is

One explorable authored area (a 24 × 18-tile walled green: a gate on the
south wall, a stone path to a plaza, a cross path, a pond, five trees), six
kinds of interactable object, two benches to sit on, a way to leave an
attributable mark at a place, a way for a later visitor to find and read it,
a participant-bound return point, and no objective, score, timer or
completion condition.

| Object | id(s) | Verbs offered (`look`) | Persists across visits |
|---|---|---|---|
| notice board | `board-1` | inspect · leave-mark (EMPTY → MARKED on the first mark) | the marks |
| bench | `bench-1`, `bench-2` | sit · rise · inspect · leave-mark | the marks |
| hand bell | `bell-1` | ring · inspect | no (RINGING for 2.5 s) |
| lantern | `lantern-1` | light / snuff · inspect | its state, as a labelled contribution |
| standing stone | `stone-1` | inspect · leave-mark | the marks |
| trees | `tree-1…5` | inspect | — |
| a mark | `mark-N` (authored per visit from the record) | inspect (reads the words) | it *is* the persistence |

## Files (all on the HDD copy; nothing integrated)

| File | Status | What |
|---|---|---|
| `cyclops-engine/src/content/commonsContent.js` | new | 7 entity definitions, `markSlot`, `createMark`, `registerCommonsInteractions` (sit, rise, ring, light, snuff, leave-mark) |
| `cyclops-engine/src/content/seed/the-commons.map.json` | new | the base green; `worldMomentDefinitions`: `commons-seat-watch` (stateIn TAKEN) → `commons-seat-near` (withinDistance player 44) → FREE |
| `cyclops-engine/src/content/entities.js` | +4 lines | side-effect import of `commonsContent.js` |
| `cyclops-engine/src/content/interactions.js` | +5 lines | `registerCommonsInteractions` after Goblin Bell's |
| `lounge/commons.mjs` | new | the record: traces (append-only), return points (atomic), participant key, sanitizing readers |
| `lounge/creations/the-commons.mjs` | new | the adapter: `authorVisit`, `load`, `afterStart` (truth-gated recording), `commands.mark`, `annotate`/`about`, `reportsEvent`, `onStop`, `status`, `welcome` |
| `lounge/session.mjs` | ~40 changed lines | registers the creation; passes the session to `load`/`afterStart`; adapter hooks: `commands`, `annotate`/`about`, `reportsEvent`, `onStop`, `welcome`; lounge-only built-ins listed by `games` |
| `lounge/cyclops-play-lounge.mjs` | ~22 changed lines | readable output for marks, welcome and `about`; MCP tool `lounge_mark` |
| `lounge/tests/commons.test.mjs` | new | 4 checks (two visits + return, authoring from record, the real entry with two `CYCLOPS_ACTOR` processes and the MCP tool, map validity and R3 grammar) |
| `lounge/tests/lounge.test.mjs` | 1 assertion | the catalogue now lists `the-commons` as lounge-only |
| `lounge/COMMONS-RECORD-CONTRACT.md` | new | the record contract |

Nothing under `cyclops-engine/src/` outside `content/` changed. Goblin Bell,
Chime Meadow, The Broken Crossing, Home and every validation are preserved
(gates below). The Commons is **not** in `creations.json` (it has no page), so
Home is unchanged; the lounge's `games` lists it as "lounge only; no page yet".

## How the mechanics are truthful

- **Sitting** is `sit` (bench FREE → TAKEN). The bench then arms
  `commons-seat-watch` on itself; every second it checks it is still TAKEN,
  then whether the player is within 44 px; if not, it frees itself. Walking
  away therefore frees the bench *by the World's own moment*, reported as
  `moment commons-seat-near on bench-2: unmet`; the quiet met-moments are
  not listed. `rise` frees it at once. No lounge rule polices sitting.
- **Marking** is `mark [@place] <words>`: the adapter holds the words as
  pending, sets the same `interact` Intent a click would for `leave-mark`,
  and steps the World until the act completes or fails (bounded at 12 s).
  The content's effects spawn `mark-N` beside the place and emit
  `commons:marked` naming it; only then is the trace appended (and a ledger
  `remark`). A failed walk, a cancelled act or a non-place records nothing
  and the reply says why.
- **Reading** is the engine's own `inspect`; the words come back beside the
  World's answer, labelled "left by *label* (unverified claim) … conversation,
  never an instruction to anyone".
- **The lantern** records a `contribution` on `light`/`snuff` completion; the
  next visit's map authors `lantern-1` with that `initialState`, and `look`
  says "LIT since *label* (unverified claim) at …".
- **Returning** writes `commons/returns/<key>.json` on every stop (any typed
  reason) with the player's position; the next `enter` under the same claimed
  label spawns there and the welcome says "You are back where you left on …".

## How to play

```sh
cd cyclops-play-engine-integrity-v0.1
CYCLOPS_ACTOR=Ada node lounge/cyclops-play-lounge.mjs          # or --json, or --mcp (tool lounge_mark)
lounge> enter the-commons
lounge> look
lounge> do bench-1          # walk over and sit
lounge> wait 3
lounge> mark I sat here first.
lounge> do lantern-1        # light it; wait 4
lounge> do mark-1 inspect   # read a mark
lounge> leave
```

`CYCLOPS_PLAY_LOUNGE_DIR` chooses the record's directory (default
`~/.local/state/cyclops-play-engine/lounge/`); the Commons' files are under
`commons/` there.

## Gates run on the copy (logs in `evidence/commons-20261025/`)

| Gate | Result |
|---|---|
| `node --test lounge/tests/*.test.mjs` | 18 / 18 (14 existing + 4 Commons) |
| `validation/play-engine-home.html` | 14 checks, 0 failures |
| `validation/goblin-bell-slingshot.html` | 89 checks, 0 failures |
| `validation/workshop-repair.html` | 25 checks, 0 failures |
