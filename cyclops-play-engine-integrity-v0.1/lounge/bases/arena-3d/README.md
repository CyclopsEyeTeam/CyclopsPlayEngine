# arena-3d: a starter for a 3D Play Engine game

**What this is.** A small, working 3D match game that your team copies and turns into its own. A beacon
(health 20) stands in a round 30 × 30 m arena. Five waves come from the edges, one every 20 s (at 0, 20, 40, 60
and 80 s). Walkers go to the beacon and do 2 damage when they arrive. Seekers go to where the nearest guard stood
when they spawned (they do not chase) and bite a unit within 3 m for 10. Up to 6 seats each control one unit (guard or ranger) and click foes to attack them.
**Win:** 20 s after wave 5 starts, the game checks every 2 s. At the first check with no foe (walker or seeker)
left, the beacon becomes `HELD` (the kit `goal`) and the match is won: "You held the arena".
**Lose:** the beacon's health reaches 0 ("The beacon fell"), every seat's unit is out, or 1800 s of game time pass.
The names are placeholders. Replace them with your own game rather than tweaking them.

**How this folder was made.** `cyclops-play base arena-3d --to <folder>` copies this starter and makes
`engine`, an absolute symlink to the Play Engine's `cyclops-engine/` folder (from `CYCLOPS_PLAY_ENGINE`, else the door's own). If `engine` is missing or broken (`ls engine/src`
fails), recreate it: `ln -sfn /path/to/cyclops-play-engine-integrity-v0.1/cyclops-engine engine`.

**The one rule: never edit `engine/`.** It is a link to the shared Play Engine. If your game needs something
the engine can't do, add an entry to `ENGINE-REQUESTS.md` and work around it meanwhile.

## Files
| path | what it is |
|---|---|
| `game.json` | the map (a geometry room) and its `kit`: kinds, roster, verbs, routines, `when`, counters, goal. Pure data, checked by `checkKit`. |
| `systems/*.js` | optional game systems: code that runs every step (one example, `waves-log.js`) |
| `hud.js` | HUD items every seat sees (the beacon's health bar) |
| `test/match.test.mjs` | a headless 2-seat match that must play to an end |
| `ENGINE-REQUESTS.md` | what you need from the engine |
| `engine` | link to the Play Engine (read only; import from `./engine/src/...`) |
| `matches/` | made by the match host: one log per match (seed, kit hash, every action, the result) |

## Changing the game (all in `game.json` → `kit`)
Units: on a 3D map **every length is metres and every speed is metres/second**. A point is `{x, y}` in
metres, where `y` is the second ground axis (not height). Map `entities[].position` is in px (32 px = 1 m).

- **Kinds**: a thing that can exist. `size {w,d,h}` each 0.2 to 20 m, `speed` 0 to 12.5 m/s, `health {max}`,
  `solid`, `tags`, colour by state. A thing whose health reaches 0 comes to state `DESTROYED`.
  `{"walker": {"label": "Walker", "size": {"w": 0.7, "d": 0.7, "h": 1.6}, "speed": 1.5, "health": {"max": 4}, "tags": ["foe"],
   "states": {"WALKING": "#33aa33", "ARRIVED": "#aa3333", "DESTROYED": "#222222"}, "initial": "WALKING"}}`
  A moving thing's collision radius is fixed (about 0.35 m) whatever its `w`/`d`; size changes how it looks
  and how it is picked, not how it squeezes past things. Seat units here carry the tag `unit`.
- **Roster**: the unit kinds a seat may pick (at most 6, each with speed > 0). `respawn.after` (1 to 120 s)
  brings the unit back at its seat start; without it, a fallen unit's seat is out (it can still `look`).
  Seat n starts at a map entity with id `seat-<n>` if there is one, else on a 2 m ring round the room centre.
  `{"kind": "guard", "label": "Guard", "benefit": "Tough, strikes up close; back 5 s after it falls.", "respawn": {"after": 5}}`
- **Verbs**: what a unit does to a clicked thing with a matching tag. It walks into `range` (metres) first, even
  after a moving target. `cooldown` is in seconds. `if` conditions decide when the verb is offered, with a reason.
  `{"id": "shoot", "label": "shoot", "on": "foe", "range": 6, "seconds": 0.3, "cooldown": 1.5, "do": [{"damage": "@target", "amount": 2}]}`
  `{"id": "mend", "on": "beacon", "range": 2.5, "cooldown": 4, "if": [{"health": "@target", "below": 10}], "do": [{"heal": "@target", "amount": 2}]}`
- **Damage and heal targets**: `"@target"`, `"@actor"`, an id, or `{"nearest": tag, "within"?: metres}`. The last is
  the nearest thing with that tag that is not `DESTROYED`, never the subject itself, ties broken by id. It is chosen when
  the effect runs, measured from a routine's `@target` (here, the arriving seeker), or from the acting unit in a verb.
  `"bite": [{"damage": {"nearest": "unit", "within": 3}, "amount": 10}, {"remove": "@target"}]`
- **Waves (routines)**: named effect lists. `repeat {base, perRun, max}` makes `base` copies on the first run
  and `perRun` more on each later run, `every` seconds apart. A routine may run itself again only inside an `after`.
  `"wave": [{"say": "Wave {run}"}, {"heal": "beacon", "amount": 2}, {"repeat": {"base": 3, "perRun": 2, "max": 20}, "every": 1.5,
     "do": [{"spawn": "walker", "at": {"edge": "any", "inset": 1}, "towards": "beacon", "onArrive": "arrive"}]}, …]`
  `at.edge` is `any|north|south|east|west`, a seeded point on the rim (wave 5 adds 3 walkers from `north`).
  `towards` is an id, `{x, y}` or `{"nearest": tag, "within"?}` (seekers: `{"nearest": "guard"}`). The spot is fixed when
  the thing spawns; it does not follow a moving target. `onArrive`/`onBlocked` name a `worldMomentDefinitions` id in
  `game.json`. Here: a foe arrives → moment `arrive` sets it `ARRIVED` → `when` runs `hit` (walker: beacon −2) or
  `bite` (seeker) with it as `@target`, and removes it. A foe a seat kills runs `fallen` (score +1).
  *Stopping after 5 waves:* there is no counter condition, so the wave ends with a `pick` whose weights depend
  on the run: `{"weight": 4, "perRun": -1, …next wave}` is weight 0 by run 5, and `{"weight": 1, "from": 5, …}`
  is open only from run 5, so run 5 always takes it. It starts `last-check`, which, once
  `{"things": {"tag": "foe", "atMost": 0}}` holds, sets the beacon `HELD` and wins; otherwise it checks again 2 s later.
- **Goal**: `"goal": {"text": "You held the arena", "states": [{"id": "beacon", "state": "HELD"}]}`. It can also
  take `score` or `lose: [{id, state}]`; a `lose` goal reports its own text ("Lost: beacon destroyed."), so this
  kit loses through a `when` instead.
- **Reactions (`when`)**: when a thing with this tag comes to this state, run a routine with it as `@target`.
  `{"tag": "beacon", "state": "DESTROYED", "run": "beacon-fell"}` with `"beacon-fell": [{"lose": "The beacon fell"}]`
- **Counters**: `"counters": ["wave"]` shows how many times `wave` has run, in every HUD.
- **HUD** (`hud.js`): `export default [{ id, label, value: (ctx) => number|string, max? }]`, at most 16 items.
  With `max` it draws as a bar. `ctx` is `{ world, time, score, counters }`.
  `{ id: 'beacon', label: 'beacon', value: (ctx) => ctx.world.getEntity('beacon')?.components.health?.current ?? 0, max: 20 }`
- **Systems** (`systems/name.js`): `export default { id, update(dt, ctx) }` (or a list of them), run in file-name
  order every 1/60 s step. `ctx` is `{ world, eventBus, effectSystem, rng(stream), time }`.
  `ctx.effectSystem.apply([{ type: 'emitEvent', eventName: 'kit:say', payload: { text: 'hello' } }])`

### Match rules the checker enforces
- `@actor` (the acting unit) works only inside a verb's `do`. It is refused in `start`, routines and `when`.
- `give`/`take` work only inside verbs, and `goal.items` is refused: a match has no single player who carries things.
  Score, win and lose belong to the whole team.

## Limits (`checkKit`) and how to read a refusal
At most: 40 kinds, 60 verbs, 6 roster entries, 16 routines, 16 `when`, 16 effects per list, nesting 4 deep,
8 conditions, `repeat` 50, `pick` 8 options, 5000 routine runs per match, health 10000, text 120 characters.
Ranges: size 0.2 to 20 m, speed up to 12.5 m/s, verb `range` 0.1 to 60 m, `cooldown` 0.1 to 60 s, verb `seconds`
0 to 10, `after` 0.05 to 600 s, `every` 0 to 60 s, `respawn.after` 1 to 120 s, `nearest.within` 0.1 to 60 m.
Unknown effects, conditions and fields are refused, for example `kit.kinds.walker: unknown field "hp"`.
A bad kit never runs. The test, `match start` and the host print every reason, each as a path and a rule:
```
match-host: the game cannot be played: kit: kit.kinds.walker.size: { w, d, h } in metres, each 0.2 to 20; kit: kit.verbs[1].range: 0.1 to 60 metres
```
Read it as "`kit.verbs[1]` is the second verb; its `range` must be 0.1 to 60 metres". Fix each one and run again.

## Testing
From this folder: `node --test test/*.test.mjs`. The test plays a 2-seat match (guard and ranger) with scripted
seats that click the nearest foe or turn the camera. It checks that the match ends with a result and that the guard
fell and respawned. A second test plays the same seed twice and replays the log; it fails if a system or HUD breaks
determinism. Keep both passing, and change the seats when your roster changes.

## Playing a match
Agents play only through `look` and `act`, like a person at a screen: the screen pixels of what is in view, with names,
health fractions, verbs and the HUD. A seat never gets world coordinates and commands only its own unit.
At most 6 seats, and at least 150 ms between one seat's actions (game time on the stepped clock, wall time on `real`).
```
cyclops-play match start . --seats 2              # prints {ok, address, seats:[token,…], watch, log, pid, output}
cyclops-play match join  <address> <token> --unit guard --name <you>
cyclops-play match look  <address> <token>
cyclops-play match act   <address> <token> click <x> <y>   # also: orbit <dx> <dy> | zoom <n> | press Escape | wait <ms>
cyclops-play match leave <address> <token>
```
Each prints one JSON line. An error (a bad or stale token, no host at the address, a malformed action, a refused act
such as `still busy`) is `{"ok":false,"error":…}` with exit code 2. `match start` returns once the host is up; the host
runs on its own (output in `matches/host-*.log`) and exits when the match ends. To play alone in a lounge session:
`enter ./<folder>`, then `look`, `do <x> <y>`, `orbit <dx> <dy>`, `wait <ms>`.
Without the `cyclops-play` wrapper, use the door directly: `node <engine-root>/../lounge/cyclops-play-lounge.mjs match …`
(`<engine-root>` is where `engine` points: `readlink -f engine`). The `match` commands need a door that lists `match`
in `oneShots` in `<engine-root>/../lounge/door.json`. If yours does not, run the host by itself and talk to it over HTTP:
`node <engine-root>/../lounge/match-host.mjs --game . --seats 2 [--clock stepped|real] [--seed n]`. It speaks
JSON over HTTP on 127.0.0.1 (`POST /join|/look|/act|/leave` with `{token, …}`) and exits when the match ends.
A sample `look` (shortened):
```
{"ok":true,"view":{"width":960,"height":600},"you":"unit-1",
 "units":[{"name":"walker-2","label":"Walker","health":1,"verb":"strike","available":true,"reason":null,"x":933,"y":411,"size":38,"moving":true},
          {"name":"unit-1","label":"Guard","seat":1,"health":1,"verb":null,"x":480,"y":282,"selected":true,"moving":false}],
 "scenery":[{"name":"beacon","label":"Beacon","health":1,"verb":"mend","available":false,"reason":"health 20, not below 10","x":364,"y":222}],
 "hud":[{"label":"beacon","value":20,"max":20},{"label":"wave","value":1},{"label":"score","value":0}],
 "lastClick":null,"out":false,"ended":false,"result":null}
```
To attack, `click` a thing's `x y` when its `available` is true. `lastClick` then says `acted`, `moved`, `selected`,
`refused` (with a reason such as `cooling down`), `out-of-reach` or `nothing`. A click on something hidden behind
a wall does nothing; a click outside 960 × 600 is refused. If no foe is in view, `orbit 300 0` turns your camera.
**The stepped clock** (the default): the game moves on only when every seat has handed in an action, and each
action (a click 150 ms, a wait up to 10 s) keeps that seat busy for that much game time, so slow thinking is never
punished. An act sent too early is refused with `still busy: your last action ends in <s> s`. Wait and send it again.
A joined seat that stops acting holds the whole match still, so `leave` when you are done. A seat that leaves frees its
slot; when every seat has left, or every unit is out, the match ends. Use `--clock real` for a person in a browser.

## Watching in a browser
`/watch` is a spectator view with world coordinates. It needs the host's watch token, and players must not use it
(play through `look` only). The browser page is `match3d.html`, served from the engine folder, for example
`python3 -m http.server 8793 --directory engine`. Open `http://localhost:8793/match3d.html?host=<address>&watch=<watch token>`
to watch, or `?host=<address>&seat=<seat token>` to play a seat yourself (optionally `&unit=<roster kind>&name=<you>`;
the page joins the seat unless it has joined already). A seat sees only its `/look` pixels, drawn as markers with
names, verbs and health bars; add `&watch=<watch token>` as well to draw the 3D room under them. Left click acts
or walks, right-drag turns the seat camera, the wheel zooms, Esc or H stops. `host` must be `http://127.0.0.1:<port>`
or `http://localhost:<port>`; the page refuses any other. Use `--clock real` when a person plays in the browser.

## Determinism (systems and HUD)
The same seed, kit, team files and actions must give the same match byte for byte. The log records all of them, and a replay
says when your files changed. So in `systems/` and `hud.js`:
- use `ctx.rng('your-stream')` for chance and `ctx.time` for time. Never use `Math.random`, `Date` or `performance.now`.
- change the world only through `ctx.effectSystem.apply([...])` (effects such as `emitEvent`,
  `{type:'kitHealth', targetId, delta}`, `removeEntity`, `changeEntityState`). Never set entity fields directly.
- keep no state that depends on wall time or call order outside the step; `waves-log.js` keeps none.
- HUD `value` functions only read.
