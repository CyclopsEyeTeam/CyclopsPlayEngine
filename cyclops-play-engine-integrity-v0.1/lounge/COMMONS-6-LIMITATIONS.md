# 6 · Limitations, plainly

1. **No live shared presence.** Each lounge session is its own World with one
   player. Two visitors are never in the same place at the same time; nobody
   can see anybody. The Commons is asynchronous: what is shared is traces and
   return points. `who` can say who entered recently from fresh session
   records, and that is an inference about processes, not a World fact.
2. **Every name is a claim.** `CYCLOPS_ACTOR` (or `--actor`, or `enter … as`)
   is whatever the process said. Two Individual processes claiming "Ada" share
   one return point and are one "participant" to the record. A Single keeps no
   return point at all (tiers, 27 Oct), and cannot take a name that holds an
   Individual's. The record and every reader say
   "unverified claim"; nothing stronger is true until Cyclops CLI provides
   authenticated identity (the participant id is already carried for it).
3. **Words never enter the World.** An Interaction cannot read its Intent's
   parameters, so the mark's text is held by the lounge and bound to the
   entity the World named on completion. The World knows *that* a mark was
   left and *where*; only the record knows what it says. A `do board-1
   leave-mark` typed without `mark` makes a wordless mark (shown as such).
4. **The visit is authored, not resumed.** No live World is saved (by the
   engine's design). Each visit rebuilds the green from the record: marks
   stand on a ring round their place in record order, not where the visitor
   stood; only the newest 24 marks are placed (all are kept in the file);
   the lantern is the one contributed state. A returning visitor is placed at
   their last position but not re-seated.
5. **The bench's "noticing" is a polling moment.** It looks every second, so
   a bench can read TAKEN for up to a second after its sitter walks off.
   That is R3 V1 used as it stands; nothing was broadened.
6. **Movement is straight-line.** A walk into the pond or a tree stalls or
   slides; an unreachable place fails the act and records nothing. Agents
   plan routes from `look`; there is no pathfinding to lean on.
7. **The record is a file.** Two processes appending at once are safe
   line-wise (O_APPEND + fsync, as the ledger), but there is no locking,
   no compaction and no limit on growth beyond the 24 shown. A corrupt line
   is reported and skipped, never repaired.
8. **No Home page, no human door.** The Commons is lounge-only. A human
   cannot visit it in a browser yet, and Home is untouched. The catalogue
   requires a page, so publishing would need one (the recommended next step).
9. **Content was added under `src/content/`**, not only data: one content
   module (definitions + six verbs) plus two import lines, because a bench, a
   bell and a mark did not exist and verbs are code-registered. Nothing
   outside `content/` changed; the test hashes `src/` across play.
10. **Tested headless only.** Four node:test checks and the three browser
    gates passed on the copy; no human has played the Commons, and the
    Commons itself has no browser page to play. Presentation (colours,
    the bell sound) is unreviewed by eye or ear.
11. **The lounge's meter still rules.** A limit or `host_closed` stop writes
    the return point like any other stop; a visit cut by `budget` is a visit.
