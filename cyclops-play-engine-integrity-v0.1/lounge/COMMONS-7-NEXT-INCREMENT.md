# 7 · Recommended next increment

**First, no code: the owner visits.** Run the three evidence command files
(or play freely) from a terminal under two labels and read the record. The
questions worth answering by hand before anything else is built:

- Do the marks read as *someone was here*, or as log lines?
- Is "unverified claim" on every line reassuring or deadening?
- Is a return point to a position enough, or should it be to a place
  ("you were on bench-2")?

**Then one increment: a second door, so humans and agents share the same
Commons.** Today only a lounge process can visit. The social question of the
experiment (does an asynchronous trace between *different kinds* of
participant feel like company?) needs a human in the same green.

Scope, kept small and data-first:

1. `cyclops-engine/commons.html` + `src/content/commonsPage.js`, modelled on
   `workshop-repair.html`: the same PlayMode, the same base map, the same
   `authorVisit` (move it to `src/content/commonsVisit.js` so the page and the
   lounge import one function). Left click is the default verb, right click
   the menu, as every page already does; a small text box beside the canvas
   is `mark` (it sets the same `leave-mark` Intent and binds the words on
   `commons:marked`, exactly as the lounge does).
2. The record over loopback through the existing launcher service
   (`launcher/`): `GET /commons/traces`, `GET /commons/returns/<key>`,
   `POST /commons/traces` (append, same contract, same sanitizing), `PUT
   /commons/returns/<key>`. The page's participant label is a claim too
   ("Fluffy, unverified") until identity exists; say so on the page.
3. One catalogue entry (`status: preview`, status note "Social world
   experiment; asynchronous; names unverified") so Home lists it; H-check
   added to `validation/play-engine-home.html`.
4. Two more lounge tests: a page-made trace is found by a lounge visit, and
   the other way round (the test drives the page through the headless runner).

Why this and not presence: live co-presence needs a host that owns one World
and admits several actors, which the engine does not have and the brief told
us not to invent. A second door costs no engine change, reuses the page
pattern, the launcher and the contract, and turns the evidence from
"two processes" into "a person and an agent".

Cheaper alternatives, if the owner prefers to stay in the lounge:

- **Footprints** (data only): a `visit` trace kind at stop (where you stood,
  what you sat on, how long), shown by `look` as faint marks and by `who`.
- **Return to a place**: store `seat`/nearest place and re-author the spawn
  beside it; already half-recorded.
- **Cyclops CLI Lounge view**: show Commons marks with their place (today it
  sees them as plain remarks). That is C2/Codex's lane.
