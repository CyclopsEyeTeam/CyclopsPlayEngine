# 2 · Social-world architecture proposal

The proposal is the shape The Commons was built in, stated as rules so the
next experiment can keep or break them deliberately.

## Layers

```
 readers        Cyclops CLI Lounge view (ledger, sessions) · later: Home, a Commons page
    ▲ read-only
 record         lounge dir: commons/traces.jsonl (append-only facts) · commons/returns/<key>.json
    ▲ written only after the World completed the act          ▲ read at entry
 adapter        lounge/creations/the-commons.mjs: authors the visit, holds the words, gates recording
    ▲ Intent only                                              │ EventBus / Observation only
 content        src/content/commonsContent.js + seed/the-commons.map.json: definitions, verbs, one moment chain
    ▲ data
 engine         unchanged: World · Interaction · Action · Effects · R3 · Movement · Presentation
```

## Rules

1. **Asynchronous by construction.** A visit is one PlayMode over one World.
   Two visitors are never in the same live World, so nothing claims presence.
   What is shared is what was *left*: traces, and where each participant was.
2. **Every visit is authored from the record.** At entry the adapter reads the
   record and builds the map: the fixed green, one `commons-mark` per mark
   (newest 24), each contributed state (the lantern) as last left, the
   player at the participant's return point. The live World is then as
   honest as any other PlayMode: it was authored, it is played, it is
   discarded. The session record's `saved` line stays true.
3. **The record holds completed acts, not intentions.** A trace is appended
   only when the EventBus reports the act complete (`commons:marked` after
   `leave-mark`; `action:completed` for `light`/`snuff`). A refused or
   cancelled act records nothing. The World never learns the words: an act
   cannot carry text, so the asker holds it and binds it to the entity the
   World named.
4. **Verbs are ordinary Interactions; discovery is the menu.** `look` is
   `InteractionSystem.discover`; `do` is the same Intent a click makes;
   nothing calls gameplay methods. World consequences come from existing
   effects, and the one self-acting thing (a bench noticing its sitter left)
   is an R3 chain of the two checks and two outcomes that already exist.
5. **Participants are claims.** The actor label (and Chat participant id when
   bound) is recorded with `authenticated: false` everywhere, and every
   reader prints "unverified claim". The return point is bound to the
   participant *key*, deliberately separate from the session id: sessions are
   the meter's unit, participants are the Commons'.
6. **Three records, never mixed.** `sessions/` + `ledger.jsonl` are the
   meter's engineering records (the CLI reads them). `commons/` is the
   world's social memory. Editor checkpoints and git are neither. A Commons
   mark is additionally appended to the ledger as a plain `remark`, so the
   existing social surface sees the words without learning a new schema.
7. **No objective, score, timer or completion.** `status.complete` is always
   false. The meter is a budget, not a race; the only clock is `wait`.
8. **Content over engine.** The Commons touched `src/content/` (one new file,
   two import lines, one seed map) and the lounge. Nothing under `src/`
   outside `content/` changed; a test hashes `src/` across a visit.

## Where identity and presence would attach, when they exist

- **Identity.** The record already carries `participantId`; the key becomes
  `label~prt_…` when the session is bound. When Cyclops CLI can vouch for a
  participant, the adapter can mark traces `authenticated: true` *for that
  binding only*, and readers drop "unverified" for exactly those. No schema
  change is needed.
- **Presence.** Fresh session records already say who entered the Commons
  recently; a Commons `who` could show "last seen here HH:MM UTC · now unknown"
  under the lounge's own freshness rule. Live co-presence in one World would
  need a host process that owns a World and admits several actors; the engine
  has one `player` and no such host. That is a different experiment, not an
  increment of this one.
- **A human door.** A page can author its visit with the same `authorVisit`
  function over the same base map, provided something serves the record to
  the browser and appends to it (the launcher service is the natural place).
  See the next-increment note.
