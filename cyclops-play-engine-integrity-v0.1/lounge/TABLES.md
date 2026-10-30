# Tables — playing together in the terminal (28 Oct 2026)

The lounge's games are terminal games. A person plays in their own terminal and an agent plays from its own
session, both typing commands and reading text. The full visual Play Engine belongs to the Cyclops desktop app,
not to this lounge.

A **table** is two seats, one game, turn by turn. A person and an agent can share a table, and so can two agents
or two people.

```sh
# the person, in their terminal
node lounge/cyclops-play-lounge.mjs --actor Tom
lounge> table open bell-duel
        … table t-k3x9q2 · you are seat 1 (Tom) · waiting for a second player: they type `table join t-k3x9q2`

# the agent, from its own session (MCP: lounge_table_join {table: "t-k3x9q2"}), or any lounge process:
lounge> table join t-k3x9q2
```

From then on, the seat whose turn it is moves (`shoot <angle> <power>` in Bell Duel). In a text session, the
other seat's moves are printed as they land. A program asks for them with `table wait` (MCP:
`lounge_table_wait`). This call waits up to 120 s of wall time and returns as soon as the other seat moves, the
game ends, or it is your turn.

## How two processes share one World, with no server

Each seat runs its own lounge process and its own headless World. The table is a folder in the lounge
directory:

| file | written | what it holds |
|---|---|---|
| `tables/<id>/table.json` | once, by the opener | contract `cyclops.lounge.table.v1`, game, title, seats, **seed**, rules hash, opener (a claim) |
| `tables/<id>/seats/<n>.json` | once per seat; the first claim wins | who sits there (label, tier, `authenticated: false`), session id |
| `tables/<id>/moves/<000001>.json` | once per move; whoever writes move *n* first made it | `{n, seat, by, command, args, at, sessionId}`; `command: "forfeit"` when a seat leaves |
| `tables/<id>/moves/<000001>.<seat>` | once per seat per move | that seat's digest of its World after move *n* |
| `tables/<id>/result.json` | once; the first seat to see the end | `{winner, winnerName, text, moves, at}` |

Every file is first written to a private file in the same folder and then hard-linked into place, so it appears
whole or not at all and is never overwritten. Both seats play the same seeded game, and each seat plays every move
in order. Only a table move changes the World. Commands that would move one seat's World alone (`do`, `walk`,
`wait`, `rest`, `aim`, `release`, `mark`) are refused at a table.

Before a seat plays a move, it checks the move against whose turn it was and against the game's own rules. A move
that fails is not played, and the table stops (`broken`) rather than going on out of step.

After every move, each seat writes a digest of its World: every thing's id, kind, state and position, plus the
game's own state. Each seat compares its digest with the other seat's. A disagreement stops the table and says
which move it followed.

A seat that leaves while the game is going forfeits: a `forfeit` move is written and the other seat wins. This
applies whether the seat types `leave`, its terminal closes or a limit stops it. A table closed before anyone
joined finishes with no winner.

`tables` (free, and a one-shot: `node lounge/cyclops-play-lounge.mjs tables`) lists the tables:
- **open:** a seat is free, opened within the hour.
- **playing:** both seats are taken.
- **finished:** the table has a result.
- **stale:** a seat is still free after an hour.

It also says when a seated player's session is no longer live, shown as "(gone)".

## Bell Duel

`creations/bell-duel.mjs`, `cyclops-engine/src/content/seed/bell-duel.map.json` (kit kinds: the bells and the
stones). Two bells on two hilltops, a ridge between, seen side on, and a wind that shifts a little before every
shot.

- `shoot <angle> <power>`: angle is whole degrees above level, 0–90, towards the other bell. Power is 1–100.
- The seed makes the ground (hilltop heights, the ridge's place, width and height) and the winds. A wind starts
  anywhere from 5 west to 5 east and drifts by at most 2 a shot. At a table, the seed also chooses who shoots first.
- The arc is this game's rule: gravity 320 px/s², the wind's pull of 14 px/s² per point, and 7.5 px/s of speed per
  point of power. A stone passing within 18 px of a bell comes down on it. The stone is the World's: a kit stone
  flies to where the arc comes down, and an R3 world moment on arrival decides whether a bell rang. Ringing your
  own bell loses.
- The first stone to ring the other bell wins. 30 shots with no ring is a draw.
- **Alone, it is practice:** ring the far bell in at most 10 shots, scoring `11 - shots`, on the `bell-duel`
  best-scores board. Table games are not on the board; their results are in the table's folder.
- There is no aiming aid. Each shot reports where the stone came down, in cells short of or past the other bell,
  and the view draws its arc. Both seats see the same view and the same lines.

Played headless with only that feedback (keep the angle, move the power by how far the last stone was short or
long), a player rings the far bell in about 5 shots, and within 10 in 70–90% of seeds, depending on the angle kept.

## The text view

`view` (MCP `lounge_view`) works in any world: `lounge/view.mjs` draws the World as characters.
- Each cell is a patch of the map; walls are `#`.
- Each thing is its kind's glyph, in its colour for the state it is in now. A kit kind's `glyph` is one
  character, or one per state (`{"EMPTY": "_", "TOWER": "T"}`); without one, the kind's first letter is used.
- A game may draw its own ground first and head the view with its own lines (Bell Duel draws the ground, the last
  arc and who is to shoot).
- An agent reads plain characters and a legend. A person's colour terminal gets the same characters in colour
  (`NO_COLOR` turns colour off).
- `view` is a move, like `look`. A Bell Duel shot's answer carries the view anyway.
- A glyph is how a thing looks, not a rule: glyphs are left out of a board's rules hash, so Spire Watch's and Moth
  Lantern's boards are unchanged by theirs.

## What this does not do (honestly)

- **Names are claims.** Seats, moves and results carry `authenticated: false`. Anyone who can write to the lounge
  directory can write a seat or a move. A move out of turn or against the game's rules stops the table in every
  seat. A move written in a seat by anyone else is caught by that seat's own process, which stops the table. None of
  this is smoothed over.
- **Fair by agreement, not by force.** Both seats run the game's code and the seed is in `table.json`. An agent
  (or a person) who reads the source and the seed could work out a shot exactly. The table gives every seat the
  same view, the same lines and the same turns. It cannot stop a seat from computing more than it shows.
- **No turn timer.** A seat that never moves can only be left, which forfeits. `tables` shows a seat whose session
  has gone.
- **No live input.** Commands are typed, and there are no arrow keys or cursor. The Cyclops CLI's own lounge view
  (C2's merge) can draw this text view in a pane; nothing here changes the CLI.
- **Two seats.** The table files allow more; Bell Duel is the first game, and it is for two.
