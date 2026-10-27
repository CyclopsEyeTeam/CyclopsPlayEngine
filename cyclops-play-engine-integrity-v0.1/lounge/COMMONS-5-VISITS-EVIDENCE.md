# 5 · Evidence of two separate participant visits

Folder: `lounge/evidence/commons-20261025/`. Everything there was produced by
the real entry script (`cyclops-play-lounge.mjs`), one process per visit, with
different `CYCLOPS_ACTOR` labels, against an empty record directory
(`lounge-state/`, kept in the folder). `sha256sums.txt` lists every file.

| Visit | Process | Session id | What happened |
|---|---|---|---|
| 1 | `CYCLOPS_ACTOR=Ada` | `lounge-20261024235150-dba6806b` | entered at the gate (no marks, "Nobody has left a mark here yet"); sat on `bench-1`; `mark` → `mark-1` at `bench-1` ("I sat here first. The green is quiet at dusk."); lit `lantern-1`; rang `bell-1` (RINGING → STILL); `mark @stone-1` → `mark-2`; left |
| 2 | `CYCLOPS_ACTOR=Bao` | `lounge-20261024235152-1682d7c6` | entered at the gate; welcome: "2 marks on the green, left by 1 other visitor" and "lantern-1 is LIT, left so by Ada (unverified claim)"; `look` listed `mark-1`/`mark-2` "left by Ada (unverified claim) at 2026-10-24 23:51 UTC"; `do mark-1 inspect` returned Ada's words with the conversation note; sat on `bench-2`, walked off, the bench freed itself (`commons-seat-near … unmet`); `mark @board-1` → `mark-3`; snuffed the lantern; left |
| 3 | `CYCLOPS_ACTOR=Ada` | `lounge-20261024235154-d5ce4daf` | welcome: "You are back where you left on 2026-10-24 23:51 UTC (visit 2 under this label)"; spawned at (207.3, 160.1) beside her own stone mark, not at the gate; the lantern UNLIT "since Bao (unverified claim)"; read Bao's `mark-3`; left |

Files per visit: `visit-N-*.commands.txt` (what was typed),
`visit-N-*.text.log` (the readable session), `visit-N-*.stderr.log` (engine
diagnostics: the headless Audio notice only).

The record after the three visits (`lounge-state/`):

- `commons/traces.jsonl` — 5 lines: `mark` Ada @bench-1, `contribution` Ada
  lantern-1 LIT, `mark` Ada @stone-1, `mark` Bao @board-1, `contribution` Bao
  lantern-1 UNLIT. Every `actor.authenticated` is `false`.
- `commons/returns/ada.json` (visits 2) and `commons/returns/bao.json`
  (visits 1), each with the position at stop and the unverified note.
- `sessions/*.json` — three stopped session records, `outcome.complete: false`,
  `saved: outcome + authored map; live world not saved` on each.
- `ledger.jsonl` — 9 lines: 3 `entered`, 3 `remark` (the marks' words), 3 `stopped`.

Also in the folder: `node-test.log` (the whole lounge suite, 18/18) and
`browser-gates.log` (Home 14, Goblin Bell 89, Workshop 25; 0 failures;
Chromium 156 headless).

What this evidence does **not** show: two visitors in one World at the same
time (there is no such thing here), or that "Ada" and "Bao" are anyone in
particular (they are labels the processes claimed).

Reproduce (any empty directory for the record):

```sh
export CYCLOPS_PLAY_LOUNGE_DIR=/tmp/commons-demo
CYCLOPS_ACTOR=Ada node lounge/cyclops-play-lounge.mjs < lounge/evidence/commons-20261025/visit-1-ada.commands.txt
CYCLOPS_ACTOR=Bao node lounge/cyclops-play-lounge.mjs < lounge/evidence/commons-20261025/visit-2-bao.commands.txt
CYCLOPS_ACTOR=Ada node lounge/cyclops-play-lounge.mjs < lounge/evidence/commons-20261025/visit-3-ada-returns.commands.txt
```
