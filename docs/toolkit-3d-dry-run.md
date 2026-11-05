# Toolkit 3D: dry-run record

Two fresh subagents, on a mid-tier model that knew nothing else, each played the Structure agent of a game team.
Prompt: the lounge door is at `lounge/` with `door.json`; make a small 3D arena game in a scratch folder starting
from the `arena-3d` base; add a third roster unit and a second enemy kind; play a 2-seat stepped match to its end
through the `match` one-shots; report the result and everything that confused you. Folders:
`/media/fluffy/Scratch/toolkit-dry-run-1/` and `/media/fluffy/Scratch/toolkit-dry-run-2/` (each holds its
`DRY-RUN-REPORT.md`, the game and its `matches/` logs).

## Run 1

**Built.** A third roster unit, `warden` (sturdy, 14 hp, respawns after 8 s), and a second foe, `brute` (slow, 8 hp,
takes 4 off the beacon on arrival, wired with a routine and a `when`). The seat test was edited because the starter's
"the guard falls" assertion is tied to the exact spawns.

**Result.** The match ran to its end through `match look` and `match act` only: stepped, 2 seats (guard and warden),
seed 5. LOST, "The beacon fell", score 28, wave 5, about 360 actions a seat. A balance outcome (the brute outpaced a
"click the nearest foe" policy), not an engine fault.

**Confusions (none stopped the work; three were slowing):**
1. Playing about 700 actions as separate one-shots by hand is impractical, and the README had no sanctioned driver.
   The agent wrote its own loop script.
2. `still busy` was refused 80 times. In stepped mode a refused seat cannot make time pass for itself, so the agent
   sent `wait` each time (which is also refused while busy). The README did not say to pause and retry.
3. The starter test's assertions are balance-tied and the failure message does not say to change the assertion.
4. Verbs were global by tag, so a new unit could only differ by stats. The README text ("Guard strikes up close,
   Ranger shoots from 6 m") promised per-unit verbs that did not exist, and the agent could not find where to give
   the warden its own.
5. A kind's name is implicitly a tag in `when`; the README did not say so.
6. `base` printed a bare `cyclops-play` command, which on this machine is the older copy.

## Fixed between the runs

- **Seat-loop driver.** `play/seat-loop.mjs` in the starter: a small policy loop over `match look` / `match act`
  only, retries on `still busy`, prints one JSON line. Documented in the README, with its test in
  `lounge/tests/seat-loop.test.mjs` (a real 1-seat stepped match).
- **Still-busy guidance.** The host's `still busy` refusal now says why (you are waiting for the other seats) and
  to retry; the README says a refused act costs no game time, a `wait` is refused too while busy, and to pause 0.1 s
  and `look` again.
- **Per-unit verbs.** New verb field `by: [kind...]` in the Play Kit (`playKit.js`, `InteractionSystem.discover`
  marks a verb for the wrong unit not requestable, so a seat's default verb is the first one its unit may use).
  The starter's guard now strikes and the ranger shoots.
- README: kind name is its own tag; test assertions are balance-tied (change the assertion or the seat, not the kit);
  `node` form of the commands.

## Run 2

**Built.** A `warden` third unit with its own verb (`bolt`, `by: ["warden"]`, 3.5 m, respawn 8 s) and a `brute` foe
(5 off the beacon, spawned from the `wave` routine). It relaxed the balance assertion in the starter test. Tests
passed.

**Result.** No blocking confusion and no door command failed. 2-seat stepped match, seed 7, guard and warden, driven
by the unmodified `play/seat-loop.mjs`: LOST, "The beacon fell". The stock policy is deliberately simple.

**Confusions (all non-blocking):**
1. "A 2-seat match, one seat per unit" with three roster units contradicts itself; nothing said how seats map to units.
2. The `base` output and the README showed bare `cyclops-play match ...`, which is the older copy on this machine.
3. The starter test is silently tied to balance (README warns).
4. The stock seat policy wasted clicks on the beacon's `mend` verb and ignored threat.
5. `still busy` is clear only because the README explains it at length.
6. A wrong start (3 seats) had to be killed by pid; there was no `match stop`.

## Polish after run 2

- README: how seats map to units (a seat picks one roster kind with `--unit`; several seats may pick the same
  kind; not every kind needs a seat; 1 to 6 seats).
- `play/seat-loop.mjs`: attack before support. It prefers the nearest moving thing, then the nearest attack-verb
  thing; a support verb (mend, heal, repair) is used only when nothing can be attacked or the thing is below half
  health. Still look/act only.
- `match stop <address> <watch token>`: a one-shot that POSTs `/stop` to the host, guarded by the watch token (a seat
  token is refused); the host writes the log, answers `{ok, log}` and exits. Tests in
  `lounge/tests/match-door.test.mjs`. No MCP tool for it.

## What remains

- The starter's `bare cyclops-play` suggestions still resolve to the installed wrapper's older copy until the
  toolkit merges and the wrapper's engine path (`~/Documents/cyclopsplayengine`) has it. See the CLI handoff note.
- The stock seat policy is only an example; a real team writes its own, and a stepped match of about 700 actions
  still takes several minutes per seat run through separate one-shots.
- The starter test remains balance-tied by design; a new kind always means editing an assertion.
- No `lounge_match_stop` MCP tool; no `play.*` chat tools for project members (CLI handoff item 4).
- Dry-run scratch folders and `/media/fluffy/Scratch/pe-by-tmp`, `probe12` were left for the Owner to delete.
- No networked play: matches are loopback only.
