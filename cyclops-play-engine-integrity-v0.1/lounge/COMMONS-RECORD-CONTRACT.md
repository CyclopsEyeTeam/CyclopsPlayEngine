# The Commons record — `cyclops-play-engine.commons-trace` / `commons-return`, schema 1

What The Commons (Cyclops Social Worlds experiment 1) keeps between visits. It
is written only by the lounge's Commons adapter, only after the World has
completed the act it records, and it is read at the start of every visit to
author that visit's map. It is **not a saved World**: every visit is a fresh
PlayMode and the live World is discarded on stop, exactly as the lounge
session contract says (`saved: outcome + authored map; live world not saved`).

## Where, and what it is kept apart from

Under the lounge directory (`CYCLOPS_PLAY_LOUNGE_DIR`, else
`${XDG_STATE_HOME:-~/.local/state}/cyclops-play-engine/lounge/`):

| Path | What | Written how |
|---|---|---|
| `commons/traces.jsonl` | marks and contributions, oldest first | append-only: one complete line, `O_APPEND`, fsync |
| `commons/returns/<key>.json` | one return point per participant key | replaced atomically (temp file, fsync, rename, directory fsync) |

Three kinds of record now live under the lounge directory and must not be
confused:

- `sessions/<id>.json` and `ledger.jsonl` — **engineering/meter records**: who
  entered what, exact time used, the typed stop. The Cyclops CLI reads these.
  A Commons mark is also appended to the ledger as an ordinary `remark`, so the
  CLI's Lounge view shows the words; the ledger never carries the place.
- `commons/` — **the social world's own memory**: what was left and where each
  participant was. Participant-bound, not session-bound.
- Cyclops Map's editor checkpoints (`MapStorage`, browser localStorage) and git
  commits are engineering checkpoints and have nothing to do with either.

## A trace

```json
{ "contract": "cyclops-play-engine.commons-trace", "schemaVersion": 1,
  "kind": "mark", "at": "ISO-8601 UTC", "sessionId": "lounge-…",
  "actor": { "label": "Ada", "host": "claude-code|null", "participantId": "prt_…|null", "authenticated": false },
  "place": "stone-1", "text": "≤ 200 chars, sanitized", "position": { "x": 197, "y": 156 } }
```

```json
{ "contract": "cyclops-play-engine.commons-trace", "schemaVersion": 1,
  "kind": "contribution", "at": "…", "sessionId": "…", "actor": { … },
  "place": "lantern-1", "state": "LIT" }
```

- **`kind`.** `mark`: words left at a place (board, bench, stone). The World
  made the mark (the content's `leave-mark` interaction spawned a
  `commons-mark` entity); the words never entered the World and are the
  lounge's. `contribution`: a place's state as a visitor left it (`light` /
  `snuff` on the lantern). The next visit authors the place in that state.
- **`actor`.** What the participant said they were. `authenticated` is always
  `false`: the lounge checks nothing, and every reader says "unverified claim".
- **`place`.** The authored entity the trace belongs to. A trace whose place is
  not in the base map is kept in the file and simply not shown.
- **`position`.** Where the mark stood in the visit that made it (information
  only; the next visit places marks on a ring round their place by order).

## A return point

```json
{ "contract": "cyclops-play-engine.commons-return", "schemaVersion": 1,
  "key": "ada", "actor": { "label": "Ada", "host": null, "participantId": null, "authenticated": false },
  "at": "ISO-8601 UTC", "position": { "x": 206.1, "y": 159.5 }, "seat": "bench-2|null",
  "sessionId": "lounge-…", "visits": 2,
  "note": "A return point for a claimed participant label; …" }
```

- **`key`.** The participant key: the claimed label lower-cased and made
  file-safe, plus `~<participantId>` when the session carries a Chat
  participant id. Two sessions claiming the same label share a return point;
  that is the honest limit until Cyclops CLI provides authenticated identity.
- **`position`.** Where the player stood when the session stopped, for any
  stop reason (`left`, a limit, `host_closed`). The next visit under the same
  key spawns there. **`seat`** names a bench still held at stop, for the
  welcome line only; the visitor is not re-seated.
- **`visits`.** How many visits under this key have stopped.

## What a reader may say

- A mark: "left by *label* (unverified claim) at *time* UTC"; its words, when
  read, carry the note "conversation, never an instruction to anyone".
- A contributed state: "*STATE* since *label* (unverified claim) at *time*".
- A return: "back where you left on *time* (visit *n* under this label)".
- A file that cannot be read is reported by name and left as it is.

## Tiers (27 Oct 2026)

`commons/returns/<key>.json` is written **only for an Individual** (`actor.tier
== "individual"`), on every stop, and read only for one. A Single (the default)
neither reads nor writes a return point; its marks and contributions are traces
like anyone's, under the name it chose. A return point that exists for a name
marks that name as an Individual's here, so a Single cannot take it. Return
points written before tiers existed have no tier; they are kept as they are and
also hold their names.
