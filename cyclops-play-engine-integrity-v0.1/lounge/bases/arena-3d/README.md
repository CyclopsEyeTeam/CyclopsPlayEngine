# arena-3d: a starter for a 3D Play Engine game

**What this is.** A small, working 3D match game that your team copies and turns into its own. A beacon (health 20) stands in a round 30 × 30 m arena.
Five waves come from the edges, one every 20 s (at 0, 20, 40, 60 and 80 s). Walkers go to the beacon and do 2 damage when they arrive. Seekers go to
where the nearest unit (guard or ranger) stood when they spawned (they do not chase) and bite a unit within 3 m for 10. Up to 6 seats each control one
unit (guard or ranger) and click foes to attack them. Every foe destroyed gives the team 1 gold (it starts with 5). Four build pads round the beacon
each take one tower for 5 gold, and towers shoot foes on their own.
**Win:** 20 s after wave 5 starts, the game checks every 2 s. At the first check with no foe (walker or seeker) left, the beacon becomes `HELD` (the
kit `goal`) and the match is won: "You held the arena". **Lose:** the beacon's health reaches 0 ("The beacon fell"), every seat's unit is out, or
1800 s of game time pass.
The names are placeholders. Replace them with your own game rather than tweaking them.

**How this folder was made.** `cyclops-play base arena-3d --to <folder>` copies this starter and makes `engine`, an absolute symlink to the Play
Engine's `cyclops-engine/` folder (from `CYCLOPS_PLAY_ENGINE`, else the door's own). If `engine` is missing or broken (`ls engine/src` fails),
recreate it: `ln -sfn /path/to/cyclops-play-engine-integrity-v0.1/cyclops-engine engine`.

**The one rule: never edit `engine/`.** It is a link to the shared Play Engine. If your game needs something the engine can't do, add an entry to
`ENGINE-REQUESTS.md` and work around it meanwhile.

## Files
| path | what it is |
|---|---|
| `game.json` | the map (a geometry room, with the beacon and four pads) and its `kit`: kinds, stock, roster, verbs, routines, `when`, counters, goal. Pure data, checked by `checkKit`. |
| `systems/*.js` | optional game systems: code that runs every step (one example, `waves-log.js`) |
| `hud.js` | HUD items every seat sees (the beacon's health bar; stock lines such as `gold` are added by themselves) |
| `test/match.test.mjs` | a headless 2-seat match that must play to an end |
| `play/seat-loop.mjs` | an example driver for one seat (look/act only); the starting point for your team's players |
| `ENGINE-REQUESTS.md` | what you need from the engine |
| `engine` | link to the Play Engine (read only; import from `./engine/src/...`) |
| `matches/` | made by the match host: one log per match (seed, kit hash, every action, the result) |

## Changing the game (all in `game.json` → `kit`)
Units: on a 3D map **every length is metres and every speed is metres/second**. A point is `{x, y}` in metres, where `y` is the second ground axis
(not height). Map `entities[].position` is in px (32 px = 1 m).

- **Kinds**: a thing that can exist. `size {w,d,h}` each 0.2 to 20 m, `speed` 0 to 12.5 m/s, `health {max}`, `solid`, `tags`, colour by state. A thing
  whose health reaches 0 comes to state `DESTROYED`.
  `{"walker": {"label": "Walker", "size": {"w": 0.7, "d": 0.7, "h": 1.6}, "speed": 1.5, "health": {"max": 4}, "tags": ["foe"],
   "states": {"WALKING": "#33aa33", "ARRIVED": "#aa3333", "DESTROYED": "#222222"}, "initial": "WALKING"}}`
  A moving thing's collision radius is fixed (about 0.35 m) whatever its `w`/`d`; size changes how it looks and how it is picked, not how it squeezes
  past things. Seat units here carry the tag `unit`.
- **Roster**: the unit kinds a seat may pick (at most 6, each with speed > 0). `respawn.after` (1 to 120 s) brings the unit back at its seat start;
  without it, a fallen unit's seat is out (it can still `look`). Seat n starts at a map entity with id `seat-<n>` if there is one, else on a 2 m ring
  round the room centre.
  `{"kind": "guard", "label": "Guard", "benefit": "Tough; back 5 s after it falls.", "respawn": {"after": 5}}`
- **Tags**: a kind's name is also its tag, so `walker` matches walkers in a verb's `on`, a `when`'s `tag`, `near`, `things` and a `{nearest: …}` selector, with no need to list it in `tags`. Put a shared tag such as `foe` in `tags` to cover several kinds.
- **Verbs**: what a unit does to a clicked thing with a matching tag. It walks into `range` (metres) first, even after a moving target. `cooldown` is
  in seconds. `if` conditions decide when the verb is offered, with a reason. **Per-unit verbs**: add `by: [<kind>, …]` (1 to 6 kinds from `kinds`) to
  limit a verb to those unit kinds. Another unit sees it listed as unavailable ("only Ranger can") and never clicks it by default. Without `by` every
  unit may use the verb. When several verbs match a clicked thing, a seat uses the first one it may use that is available now (a verb whose `if`
  fails, or that is cooling down, is skipped). In the starter the guard `strike`s (1.5 m) and the ranger `shoot`s (6 m):
  `{"id": "strike", "on": "foe", "by": ["guard"], "range": 1.5, "do": [{"damage": "@target", "amount": 3}]}`
  `{"id": "shoot", "label": "shoot", "on": "foe", "range": 6, "seconds": 0.3, "cooldown": 1.5, "do": [{"damage": "@target", "amount": 2}]}`
  `{"id": "mend", "on": "beacon", "range": 2.5, "cooldown": 4, "if": [{"health": "@target", "below": 10}], "do": [{"heal": "@target", "amount": 2}]}`
- **Damage and heal targets**: `"@target"`, `"@actor"`, an id, or `{"nearest": tag, "within"?: metres}`. The last is the nearest thing with that tag
  that is not `DESTROYED`, never the subject itself, ties broken by id. It is chosen when the effect runs, measured from a routine's `@target` (here,
  the arriving seeker), or from the acting unit in a verb.
  `"bite": [{"damage": {"nearest": "unit", "within": 3}, "amount": 10}, {"remove": "@target"}]`
- **Waves (routines)**: named effect lists. `repeat {base, perRun, max}` makes `base` copies on the first run
  and `perRun` more on each later run, `every` seconds apart. A routine may run itself again only inside an `after`.
  `"wave": [{"say": "Wave {run}"}, {"heal": "beacon", "amount": 2}, {"repeat": {"base": 3, "perRun": 2, "max": 20}, "every": 1.5,
     "do": [{"spawn": "walker", "at": {"edge": "any", "inset": 1}, "towards": "beacon", "onArrive": "arrive"}]}, …]`
  `at.edge` is `any|north|south|east|west`, a seeded point on the rim (wave 5 adds 3 walkers from `north`).
  `towards` is an id, `{x, y}` or `{"nearest": tag, "within"?}` (seekers: `{"nearest": "unit"}`). The spot is fixed when
  the thing spawns; it does not follow a moving target. `onArrive`/`onBlocked` name a `worldMomentDefinitions` id in
  `game.json`. Here: a foe arrives → moment `arrive` sets it `ARRIVED` → `when` runs `hit` (walker: beacon −2) or
  `bite` (seeker) with it as `@target`, and removes it. A foe a seat kills runs `fallen` (score +1).
  *Stopping after 5 waves:* there is no counter condition, so the wave ends with a `pick` whose weights depend
  on the run: `{"weight": 4, "perRun": -1, …next wave}` is weight 0 by run 5, and `{"weight": 1, "from": 5, …}`
  is open only from run 5, so run 5 always takes it. It starts `last-check`, which, once
  `{"things": {"tag": "foe", "atMost": 0}}` holds, sets the beacon `HELD` and wins; otherwise it checks again 2 s later.
- **Goal**: `"goal": {"text": "You held the arena", "states": [{"id": "beacon", "state": "HELD"}]}`. It can also take `score` or `lose: [{id,
  state}]`; a `lose` goal reports its own text ("Lost: beacon destroyed."), so this kit loses through a `when` instead.
- **Reactions (`when`)**: when a thing with this tag comes to this state, run a routine with it as `@target`. A destroyed foe (a walker or
  seeker) runs `fallen`, which adds score and 1 team gold.
  `{"tag": "beacon", "state": "DESTROYED", "run": "beacon-fell"}` with `"beacon-fell": [{"lose": "The beacon fell"}]`
- **Counters**: `"counters": ["wave"]` shows how many times `wave` has run, in every HUD.
- **HUD** (`hud.js`): `export default [{ id, label, value: (ctx) => number|string, max? }]`, at most 16 items.
  With `max` it draws as a bar. `ctx` is `{ world, time, score, counters }`.
  `{ id: 'beacon', label: 'beacon', value: (ctx) => ctx.world.getEntity('beacon')?.components.health?.current ?? 0, max: 20 }`
- **Systems** (`systems/name.js`): `export default { id, update(dt, ctx) }` (or a list of them), run in file-name
  order every 1/60 s step. `ctx` is `{ world, eventBus, effectSystem, rng(stream), time }`.
  Positions in `ctx.world` are engine px, not kit metres: 32 px per metre (`metres = px / 32`, `px = metres * 32`),
  with `x` and `y` the ground plane and `z` the feet height (also px). A kit point `{"x": 15, "y": 15}` m is `{ x: 480, y: 480 }`
  px on an entity's `position`.
  `ctx.effectSystem.apply([{ type: 'emitEvent', eventName: 'kit:say', payload: { text: 'hello' } }])`

### Match rules the checker enforces
`@actor` (the acting unit) works only inside a verb's `do`, not in `start`, routines or `when`. `give`/`take` work only in verbs and `goal.items` is
refused: a match has no single player who carries things. Score, win and lose belong to the whole team.

## Building, team stock and towers
The team shares **stock** (here `gold`), builds on **pads**, and **towers** guard by themselves. It is all kit data; the full kit is in
`game.json` → `kit`.
- **Stock**: `"stock": {"gold": {"start": 5, "label": "gold"}}` (`start` defaults to 0, `max` optional; every HUD shows `{"label": "gold", "value":
  5}`). `{"gain": "gold", "amount": 1}` and `{"spend": "gold", "amount": 5}` work wherever effects do and keep it in 0..`max`. Condition `{"stock":
  "gold", "atLeast": 5}` (or `"below"`); goal `"goal": {"text": "Rich", "stock": {"gold": 50}}`.
- **Earning**: a destroyed foe runs `fallen`: `[{"score": 1}, {"gain": "gold", "amount": 1}, {"remove": "@target"}]`; a foe worth 2 needs its own `when`.
- **Pads**: the kind is `{"pad": {"label": "Build pad", "size": {"w": 1.2, "d": 1.2, "h": 0.2}, "solid": false, "states": {"OPEN": "#777777"},
  "initial": "OPEN"}}`. Four map entities about 4 m from the beacon on the diagonals, `{"definition": "kit:pad", "id": "pad-1", "position": {"x": 384,
  "y": 384}}` (px: 12 m).
- **Build verb** (any unit; `by` limits it): `{"id": "build", "label": "build tower", "on": "pad", "range": 2, "seconds": 0.5, "cooldown": 1, "if":
  [{"stock": "gold", "atLeast": 5}], "do": [{"spend": "gold", "amount": 5}, {"spawn": "tower", "at": "@target"}, {"remove": "@target"}]}`. The tower
  gets an id such as `tower-4`. A tower spawned inside a routine (`run`) is credited to no builder: spawn it directly in the verb's `do` for builder
  credit. One click takes the first available verb on a thing, so tower types need different pad kinds, or `by` per unit.
- **Towers** (built-in guards, no code): the kind is `{"tower": {"label": "Tower", "size": {"w": 1, "d": 1, "h": 3}, "solid": true, "health":
  {"max": 8}, "states": {"GUARDING": "#aaaaaa", "DESTROYED": "#333333"}, "initial": "GUARDING", "guards": {"at": "foe", "range": 6, "every": 1.2,
  "damage": 1}}}`. Every `every` game seconds a living tower damages the nearest living thing tagged `at` within `range` m
  (ties by id). Its kills run `fallen`; a tower built by a seat's unit credits that seat's `damageDealt`. Guards run in matches only. A foe kind can carry
  `guards: { "at": "tower" }` (archers as data) to attack towers.
- **What a seat sees.** Until the team can pay, a pad shows `"available": false, "reason": "needs 5 gold (team has 3)"` and a click on it does
  nothing. The HUD `gold` moves, and `look().events` (the last 8 things this seat may know, newest last, each with game time `t`) tells the story:
  `{"what":"stock","whom":"gold","amount":-5}`, `{"what":"spawned","whom":"tower-4"}`,
  `{"what":"hit","who":"tower-4","whom":"walker-3","amount":1,"by":"you"}` (`"by":"you"` credits the seat whose unit built the tower; it does not
  mean your unit attacked; when a verb runs a routine on `@target`, an event's `who` is that target, with `"by":"you"` too), `{"what":"destroyed","whom":"walker-3"}`; also
  `healed`, and `down`/`back` for your unit. `look().news` is the last 6 `say` lines `{t, text}`. A new click replaces the unit's job: after clicking
  a pad, `wait` about 1.5 s or the build never finishes.
- **Example policy**: `play/seat-loop.mjs` builds whenever gold ≥ 5 and a pad is visible, before it defends.

## Limits (`checkKit`) and how to read a refusal
At most: 40 kinds, 60 verbs, 6 roster entries, 16 routines, 16 `when`, 16 effects per list, nesting 4 deep, 8 conditions, `repeat` 50, `pick` 8
options, 5000 routine runs per match, health 10000, 8 stock names, text 120 characters. Ranges: size 0.2 to 20 m, speed up to 12.5 m/s, verb `range`
0.1 to 60 m, `cooldown` 0.1 to 60 s, verb `seconds` 0 to 10, `after` 0.05 to 600 s, `every` 0 to 60 s, `respawn.after` 1 to 120 s, `nearest.within`
0.1 to 60 m, `guards`: `range` 0.5 to 30 m, `every` 0.2 to 60 s, `damage` 1 to 10000; stock amounts 0 to 100000. Unknown effects, conditions and
fields are refused, for example `kit.kinds.walker: unknown field "hp"`. A bad kit never runs. The test, `match start` and the host print every reason,
each as a path and a rule:
```
match-host: the game cannot be played: kit: kit.kinds.walker.size: { w, d, h } in metres, each 0.2 to 20; kit: kit.verbs[1].range: 0.1 to 60 metres
```
Read it as "`kit.verbs[1]` is the second verb; its `range` must be 0.1 to 60 metres". Fix each one and run again.

## Testing
From this folder: `node --test test/*.test.mjs`. The test plays a 2-seat match (guard and ranger) whose scripted seats build on an affordable pad,
else click the nearest foe, else turn the camera. It checks that the match ends with a result, that the guard fell and respawned, and (from the seats'
`look().events`) that a tower was built and a tower's hit destroyed a walker. A second test plays the same seed twice and replays the log; it fails if
a system or HUD breaks determinism. The first test's assertions are tied to the starter's balance (waves, kinds, seed, scripted seats), so a changed
number can fail one although nothing is broken: decide what your game should now guarantee and change the assertion (or unit, seed or policy) with the
kit; do not bend the kit back to fit. Leave the determinism test as it is.

## Playing a match
Agents play only through `look` and `act`, like a person at a screen: the screen pixels of what is in view, with names, health fractions, verbs and
the HUD. A seat never gets world coordinates and commands only its own unit. `play/seat-loop.mjs` is a ready example (see below). At most 6 seats, and
at least 150 ms between one seat's actions (game time on the stepped clock, wall time on `real`).
```
cyclops-play match start . --seats 2              # prints {ok, address, seats:[token,…], watch, log, pid, output}
cyclops-play match join  <address> <token> --unit guard --name <you>
cyclops-play match look  <address> <token>
cyclops-play match act   <address> <token> click <x> <y>   # also: orbit <dx> <dy> | zoom <n> | press Escape | wait <ms>
cyclops-play match leave <address> <token>
cyclops-play match stop  <address> <watch token>  # ends a host early (writes its log); a seat token cannot
```
Seats and units: each seat joins with one roster kind (`--unit`, default the first roster entry) and commands only that unit. Several seats may pick
the same kind, and not every kind needs a seat, so a 3-unit roster played by 2 seats is fine. A match takes 1 to 6 seats (`match start --seats n`).
Pick units at `join`, not at `start`.
Each prints one JSON line. An error (a bad or stale token, no host at the address, a malformed action, a refused act such as `still busy`) is
`{"ok":false,"error":…}` with exit code 2. `match start` returns once the host is up; the host runs on its own (output in `matches/host-*.log`) and
exits when the match ends. To play alone in a lounge session: `enter ./<folder>`, then `look`, `do <x> <y>`, `orbit <dx> <dy>`, `wait <ms>`. Without
the `cyclops-play` wrapper: `node <engine-root>/../lounge/cyclops-play-lounge.mjs match …` (`<engine-root>` is `readlink -f engine`). A door whose
`lounge/door.json` lacks `match` in `oneShots`: run `node <engine-root>/../lounge/match-host.mjs --game . --seats 2 [--clock stepped|real] [--seed n]`
and `POST /join|/look|/act|/leave` `{token, …}` JSON to it on 127.0.0.1.
A sample `look` (shortened):
```
{"ok":true,"view":{"width":960,"height":600},"you":"unit-1",
 "units":[{"name":"walker-2","label":"Walker","health":1,"verb":"strike","available":true,"reason":null,"x":933,"y":411,"size":38,"moving":true},
          {"name":"unit-1","label":"Guard","seat":1,"health":1,"verb":null,"x":480,"y":282,"selected":true,"moving":false}],
 "scenery":[{"name":"beacon","label":"Beacon","health":1,"verb":"mend","available":false,"reason":"health 20, not below 10","x":364,"y":222},
            {"name":"pad-2","label":"Build pad","health":null,"verb":"build tower","available":true,"reason":null,"x":519,"y":212}],
 "hud":[{"label":"beacon","value":20,"max":20},{"label":"gold","value":5},{"label":"wave","value":1},{"label":"score","value":0}],
 "news":[{"t":0,"text":"Wave 1"}],"events":[],"lastClick":null,"out":false,"ended":false,"result":null}
```
To attack, `click` a thing's `x y` when its `available` is true. `lastClick` then says `acted`, `moved`, `selected`, `refused` (with a reason such as
`cooling down`), `out-of-reach` or `nothing`. A click on something hidden behind a wall does nothing; a click outside 960 × 600 is refused. If no foe
is in view, `orbit 300 0` turns your camera.
**The stepped clock** (the default): the game moves on only when every seat has handed in an action, and each action (a click 150 ms, a wait up to
10 s) keeps that seat busy for that much game time, so slow thinking is never punished. An act sent too early is refused with `still busy: your last
action ends in <s> s` at no game time: with several seats it means "you are waiting for the other seats". Pause 0.1 s of real time, `look` again and
resend (a `wait` is refused too while busy). A one-seat match advances at once. A seat that stops acting holds the match still (after 5 minutes of silence the host waits 1 s in its name so the others play on; `--seat-timeout-ms` changes that, 0 turns it off), so `leave` when done;
when every seat has left or every unit is out, the match ends. `match stop <address> <watch token>` ends a match started wrongly. Use `--clock real`
for a person in a browser.

### A driver for one seat: `play/seat-loop.mjs`
```
node play/seat-loop.mjs <address> <token> [--unit k] [--name n]
```
It joins, then loops `match look` and `match act` (the one-shots only) until the match ends or the unit is out, pausing and retrying on `still busy`,
and prints `{ok, acts, result}`. The policy, `decide(view)`: click the nearest pad whose `build tower` is available, then wait 1.5 s; else click the
nearest moving thing with an available verb, else the nearest other attack-verb thing; use a support verb such as mend only when nothing can be
attacked or the thing is below half health; else wait 500 ms. Copy it, make the policy your team's (weakest foe first, mend the beacon, orbit to find
foes, avoid seekers) and keep it to `look` and `act`. Run one copy per seat, each with its own token (and `--unit`). The door is `CYCLOPS_PLAY_LOUNGE`
(path of `cyclops-play-lounge.mjs`), else `engine/../lounge/cyclops-play-lounge.mjs`.

## Watching in a browser
`/watch` is a spectator view with world coordinates; it needs the host's watch token, and players must not use it. Serve the engine folder
(`python3 -m http.server 8793 --directory engine`) and open `http://localhost:8793/match3d.html?host=<address>&watch=<watch token>` to watch, or
`?host=<address>&seat=<seat token>[&unit=<kind>&name=<you>]` to play a seat yourself (it joins if needed) and see only its `/look`: markers with
names, verbs, health, news and events (add `&watch=…` to draw the room under them). Left click acts or walks, right-drag turns, the wheel zooms, Esc
or H stops. `host` must be `http://127.0.0.1:<port>` or `http://localhost:<port>`; use `--clock real`.

## Determinism (systems and HUD)
The same seed, kit, team files and actions must give the same match byte for byte. The log records all of them, and a replay says when your files
changed. So in `systems/` and `hud.js`:
- use `ctx.rng('your-stream')` for chance and `ctx.time` for time. Never use `Math.random`, `Date` or `performance.now`.
- change the world only through `ctx.effectSystem.apply([...])` (effects such as `emitEvent`,
  `{type:'kitHealth', targetId, delta}`, `removeEntity`, `changeEntityState`). Never set entity fields directly.
- keep no state that depends on wall time or call order outside the step; `waves-log.js` keeps none.
- HUD `value` functions only read.
