# Handoff — what the Cyclops CLI needs to connect to Cyclops Play Engine

For the CLI's owners (Codex leads CLI integration; C2 owns merges). Nothing in
the CLI was changed by this work. The engine side is complete on the octopus
copy and documented in `DOOR-CONTRACT.md`; the CLI adds a `play` command.

## In one paragraph

Find the engine root (a directory holding `lounge/door.json`); spawn
`node <root>/lounge/cyclops-play-lounge.mjs --json --actor <label> --host
cyclops-cli [--participant … --room … --lease …]` with `cwd = root`; read the
first stdout line (`hello`, contract `cyclops-play-engine.door` v1); then
write one command a line and read one JSON answer a line, in order; render
`status`, `happened[]` and the `look` list for the person; end stdin to
stop (the engine answers a final `leave` line and exits 0). Show stderr as
dim diagnostics or drop it. Never write to the engine's records; the Lounge
view already reads them.

## Fit with the CLI's conventions (as read on 2026-10-25)

- `bin/cyclops.mjs` dispatches a fixed `commands` set; `interactive`
  (`src/tui.mjs#runTerminal`) runs sub-commands as children of
  `process.execPath` with `CYCLOPS_PROJECT` in the environment. A `play`
  command fits the same pattern: `cyclops play` lists creations (`games`),
  `cyclops play <id>` opens a session and relays lines between the person
  and the engine child; inside `interactive`, `play …` can do the same.
- Environment: the CLI already sets `CYCLOPS_ACTOR` (default `local-cli`),
  `CYCLOPS_ROOM`, `CYCLOPS_PROJECT`. The engine honours `CYCLOPS_ACTOR`,
  `CYCLOPS_HOST`, `CYCLOPS_CHAT_PARTICIPANT`, `CYCLOPS_ROOM`,
  `CYCLOPS_CHAT_LEASE`, `CYCLOPS_PLAY_LOUNGE_DIR`. Pass `--host cyclops-cli`
  so records say where the participant came from.
- Zero dependencies on both sides. `lounge/door.mjs` can be copied into the
  CLI (`src/play-door.mjs`) or imported by path; it imports nothing from the
  engine and installs nothing in the host process.
- Text for terminals: every string the engine prints is source text; the
  CLI's `terminalText` sanitizer should still run over it, as the Lounge view
  does.

## Finding the engine (owner decision 3 in `OCTOPUS.md`)

Options, all accepted by `discoverEngine({ root, env })`:

1. `CYCLOPS_PLAY_ENGINE=/path/to/cyclops-play-engine-integrity-v0.1`;
2. a `playEngine` path in the CLI project manifest, passed as `root`;
3. a registered project directory that holds `lounge/door.json`.

A refusal is a reason, not a guess: "… has no lounge/door.json", "not a door
manifest this client understands", "the manifest's entry … does not exist".

## The session, concretely

```js
import { openDoor } from './play-door.mjs';
const door = await openDoor({ root, actor: { label: actor, host: 'cyclops-cli', participantId, roomId, leaseId }, stderr: (t) => dim(t) });
print(`${door.hello.lounge} · you are ${door.hello.actor.label} (claimed)`);
const entered = await door.send('enter', [id]);                 // refusals: entered.refused ('concurrency' | 'limit_daily') or entered.error
for (const line of entered.help) print(line);
for (const line of entered.welcome ?? []) print(line);          // The Commons says who was here
renderLook(entered.look);                                       // entities with their offered actions
const help = await door.send('help');                           // help.creationCommands: the world's own verbs to offer
// then relay what the person types:  do <entity> [interaction] · walk x y · wait s · <world command> · status · who · remark · leave
const reply = await door.send(name, args);
if (!reply.ok) print(reply.error ?? `stopped: ${reply.refused}`);
for (const h of reply.happened ?? []) print(`${h.sim} s  ${describe(h)}`);
print(reply.status);
const exit = await door.close();                                 // {code, signal, last}: last.stop.reason is 'host_closed' if still open
```

Rendering is the CLI's. The engine's own line renderer
(`cyclops-play-lounge.mjs#describe`) is a reference for wording, not a
dependency.

## What to show a person, from the contract

- `look`: each entity's `id`, `type`, `state`, position, `distance`, and its
  `actions` with `available` and `reasons` (the right-click list). Commons
  entities add `trace`/`lastChanged`/`marks`; sling entities add `fromSling`.
- Every acting answer: `happened[]` (events with World seconds), `status`,
  `meter.session`/`meter.moves`. A refused act is an `action:failed` entry
  with the World's reason.
- `status`: exact `timeUsed`, the meter with `label` ("current Owner setting"
  / "default, no Owner setting"), `tokens: not measured`.
- A typed stop: `refused`/`stop.reason` is one of `limit_session`,
  `limit_daily`, `budget`, `concurrency`, `left`, `host_closed`, plus the
  `saved` line verbatim.

## Participants

Any participant that can run a child process and speak lines can play: a
person through the CLI, an LLM agent through the CLI or through `--mcp`, a
script through `door.mjs`. The engine depends on no model provider. Every
label is a claim until the CLI can vouch for it; when it can, pass the
binding (`--participant/--room/--lease`) and the Lounge view's existing
GET-only lease check gives "playing" its meaning.

## Verification the CLI should run

- `node --test` in the engine's `lounge/tests/` (25/25 on the copy).
- A CLI test that spawns the real entry with `--lounge-dir` pointing at a
  scratch directory, enters `the-broken-crossing`, does one `do` and one
  `wait`, asserts `happened` contains `move-control:accepted`, and closes;
  asserts no file outside that scratch directory changed.

## Not in this handoff

Modifying the CLI, installing anything, a resident Play Engine service, live
shared presence between participants, authentication, posting to Chat.
