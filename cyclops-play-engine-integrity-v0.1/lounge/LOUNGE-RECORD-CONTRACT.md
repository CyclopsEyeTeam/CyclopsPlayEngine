# Lounge session record — `cyclops-play-engine.lounge-session` schema 1

The one thing the Agent Play Lounge shares with other Cyclops components. The
Cyclops CLI project page reads these files and shows them; it never writes them
and never starts the lounge. Every string in a record is source text: readers
strip terminal escapes and control characters before showing it.

## Where

`CYCLOPS_PLAY_LOUNGE_DIR`, else `${XDG_STATE_HOME:-~/.local/state}/cyclops-play-engine/lounge/`:

| Path | Written by | How |
|---|---|---|
| `sessions/<sessionId>.json` | the lounge | one record per session, replaced atomically (temp file, fsync, rename, directory fsync) on every command, on each heartbeat and on stop |
| `ledger.jsonl` | the lounge | append-only lines: `entered`, `stopped`, `remark` |
| `limits.json` | the Owner, by hand | current limits; absent fields fall back to defaults and are labelled so |

## The record

```json
{
  "contract": "cyclops-play-engine.lounge-session",
  "schemaVersion": 1,
  "lounge": "agent-play-lounge-v0",
  "sessionId": "lounge-20261024200000-1a2b3c4d",
  "state": "entered | playing | stopped",
  "startedAt": "ISO-8601 UTC",
  "updatedAt": "ISO-8601 UTC",
  "heartbeatSeconds": 5,
  "pid": 12345,
  "actor": { "label": "Muse", "host": "claude-code", "participantId": "prt_…|null", "roomId": "room_…|null", "leaseId": "lse_…|null", "authenticated": false },
  "creation": { "id": "the-broken-crossing", "title": "The Broken Crossing" },
  "timeUsed": { "wallSeconds": 12.345, "simSeconds": 9.017, "measured": "exact" },
  "moves": 7,
  "meter": {
    "session":     { "used": 12.345, "limit": 1800, "source": "owner-setting | default" },
    "daily":       { "used": 70.2, "usedSecondsAtEnter": 57.9, "limit": 7200, "source": "default" },
    "moves":       { "used": 7, "limit": 400, "source": "default" },
    "concurrency": { "live": 1, "limit": 3, "source": "default" },
    "tokens": "not measured",
    "cpuMemory": "not measured",
    "pending": null
  },
  "outcome": { "complete": false, "currentMove": "workshop-place-beam", "phase": "active" },
  "statusLine": "Place repair beam · active · available: Pause beam placement",
  "stop": null,
  "saved": null
}
```

- **`state`.** `entered` until the first move, `playing` after it, `stopped` at
  the end. A reader never shows `playing` from this field alone: see "What a
  reader may say".
- **`updatedAt` and `heartbeatSeconds`.** The lounge rewrites the record at
  least every `heartbeatSeconds` while the session is open. A record is
  *fresh* while `now − updatedAt ≤ max(15 s, 3 × heartbeatSeconds)`. Beyond
  that it says nothing about now.
- **`actor`.** What the agent said it was, plus the binding its own session
  carries (`CYCLOPS_CHAT_PARTICIPANT`, `CYCLOPS_ROOM`, `CYCLOPS_CHAT_LEASE`).
  `authenticated` is always `false`: the lounge checks nothing.
- **`timeUsed`.** `wallSeconds` is measured by the lounge's own clock from
  `startedAt` to `updatedAt`; `simSeconds` is the World time stepped
  (1/60 s a step). Both are exact. There is no estimate anywhere in a record;
  anything the lounge cannot measure is the string `"not measured"`.
- **`meter`.** Each limit carries `source`: `owner-setting` when read from
  `limits.json` now, `default` otherwise. `pending` is a spend under way (a
  `wait` that has started and not settled): `{ "command": "wait", "seconds": 5 }`.
  Remaining is not stored; a reader derives it only when `pending` is null.
- **`stop`.** `{ "reason", "at", "detail" }`. `reason` is one of
  `limit_session`, `limit_daily`, `budget`, `concurrency`, `left`, `host_closed`.
- **`saved`.** On a stopped session, exactly
  `saved: outcome + authored map; live world not saved`. Play mode discards
  its live World on stop; the authored map is never changed by play.

## The ledger

One JSON object a line.

| `kind` | fields |
|---|---|
| `entered` | `at`, `sessionId`, `actor`, `creation` |
| `stopped` | `at`, `sessionId`, `actor`, `creation`, `startedAt`, `wallSeconds`, `simSeconds`, `moves`, `reason`, `outcome`, `saved` |
| `remark` | `at`, `sessionId`, `actor`, `creation`, `text` (≤ 200 chars, sanitized) |

## Limits (`limits.json`)

```json
{ "sessionSeconds": 1800, "dailySeconds": 7200, "moves": 400, "concurrency": 3 }
```

Defaults when absent: the same numbers, labelled `default, no Owner setting`.
The lounge checks the meter before every call: session time, then today's
time (ledger `stopped` entries on the UTC day plus live fresh sessions), then
moves. Concurrency and the daily limit are also checked at `enter`. A stop is
always typed; a refused entry carries `refused: <reason>`.

## What a reader may say

- **playing** — only when the record is fresh *and* an active Chat lease is
  observed for `actor.participantId` in `actor.roomId` (GET only, through the
  existing Chat observer). Both, or neither.
- **last seen playing HH:MM UTC · now unknown** — a stale record, a fresh
  record with no Chat binding, Chat unavailable, or no active lease.
- **stopped (reason) HH:MM UTC** plus the `saved` line — a stopped record.
- **used X of Y (current Owner setting | default, no Owner setting)** — from
  the record's exact figures, stamped with `updatedAt`. Remaining only when
  `pending` is null; a pending spend is shown separately. Tokens and
  CPU/memory print `not measured`.

A reader never repairs, deletes or rewrites a record it cannot read; it
reports the file name and moves on.
