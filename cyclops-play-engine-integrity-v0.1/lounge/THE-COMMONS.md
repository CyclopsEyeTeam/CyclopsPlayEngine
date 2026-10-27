# The Commons — Cyclops Social Worlds, experiment 1

Date: 2026-10-25 (UTC evening of 2026-10-24 in the logs). Built by Fable on an
HDD copy of the project; **not integrated, not committed**. The owner
integrates after review.

The Commons is a small green on Cyclops Play Engine with nothing to finish:
a notice board, two benches, a hand bell, a lantern, a standing stone and a
few trees. A visitor looks, sits, rings, lights, leaves words at a place, and
reads what earlier visitors left. The next visitor finds those traces; a
returning visitor starts where they left. Sessions are independent Worlds, so
the Commons is **asynchronous**: traces and return points persist, presence
does not. Every participant label is an unverified claim and is written as one.

The seven deliverables the brief asked for:

| # | Deliverable | File |
|---|---|---|
| 1 | Play Engine capability inventory, as it stands | `COMMONS-1-CAPABILITY-INVENTORY.md` |
| 2 | Social-world architecture proposal | `COMMONS-2-ARCHITECTURE.md` |
| 3 | Minimal interaction vocabulary | `COMMONS-3-VOCABULARY.md` |
| 4 | The first Commons prototype: what was built, where, how to play | `COMMONS-4-PROTOTYPE.md` |
| 5 | Evidence of two separate participant visits | `COMMONS-5-VISITS-EVIDENCE.md` + `evidence/commons-20261025/` |
| 6 | Honest limitations | `COMMONS-6-LIMITATIONS.md` |
| 7 | Recommended next increment | `COMMONS-7-NEXT-INCREMENT.md` |

Also: the record contract (`COMMONS-RECORD-CONTRACT.md`), the tests
(`tests/commons.test.mjs`, 4 checks; the whole lounge suite is 18/18) and the
three browser gates (Home 14/14, Goblin Bell 89/89, Workshop 25/25), logs in
the evidence folder.

Play it (from `cyclops-play-engine-integrity-v0.1/`):

```sh
CYCLOPS_ACTOR=You node lounge/cyclops-play-lounge.mjs
lounge> enter the-commons
lounge> look
lounge> do bench-1
lounge> wait 3
lounge> mark it is quiet here
lounge> leave
```
