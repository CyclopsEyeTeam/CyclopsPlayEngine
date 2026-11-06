#!/usr/bin/env node
// A small example driver for ONE seat: it plays like a person at a screen, using only the door's
// `match look` and `match act` one-shots. Start from it and make the policy your own.
//
//   node play/seat-loop.mjs <address> <token> [--unit k] [--name n]
//
// Each seat in a match runs its own copy (several can run at once, one per seat token). The seat is
// joined first (`--unit` is a roster kind, default the first), then the loop is: look, pick a click,
// act, until the match has ended or this seat's unit is out. It prints one line at the end.
//
// The door is found from CYCLOPS_PLAY_LOUNGE (a path to cyclops-play-lounge.mjs), else it is the
// lounge next to the engine this folder links to: engine/../lounge/cyclops-play-lounge.mjs.
import { spawnSync } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const FOLDER = join(dirname(fileURLToPath(import.meta.url)), '..');
const DOOR = process.env.CYCLOPS_PLAY_LOUNGE || join(realpathSync(join(FOLDER, 'engine')), '..', 'lounge', 'cyclops-play-lounge.mjs');

const args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(`--${name}`); return i < 0 ? undefined : args.splice(i, 2)[1]; };
const unit = option('unit');
const name = option('name');
const [address, token] = args;
if (!address || !token || !existsSync(DOOR)) {
    console.error(`usage: node play/seat-loop.mjs <address> <token> [--unit k] [--name n]   (door: ${DOOR}${existsSync(DOOR) ? '' : ', not found; set CYCLOPS_PLAY_LOUNGE'})`);
    process.exit(2);
}

/** One door call: `match <words…>` → the JSON line it printed ({ ok:false, error } on a failure). */
function door(...words) {
    const r = spawnSync(process.execPath, [DOOR, 'match', ...words.map(String)], { encoding: 'utf8' });
    try { return JSON.parse(r.stdout.trim().split('\n').pop()); } catch { return { ok: false, error: `no answer from the door: ${(r.stderr || r.stdout).trim()}` }; }
}
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/**
 * The policy, kept simple: build first, then attack before support. A pad whose `build tower` is available
 * (the team has the gold) is clicked first, and the seat then waits 1.5 s: a new click starts the unit over,
 * so clicking again too soon would never let the build finish. Otherwise attack before support: of the things
 * in view whose verb is available now, click the nearest moving one (a foe on its way), else the nearest
 * attack-verb one, and use a support verb (mend, heal, repair) only when nothing can be attacked or the thing
 * it helps is below half health.
 * Nothing available: wait 500 ms.
 */
const SUPPORT = /mend|heal|repair|restore/i;
const BUILD = /^build/i;
function decide(view) {
    const me = view.units.find((u) => u.name === view.you) ?? { x: view.view.width / 2, y: view.view.height / 2 };
    const things = [...view.units, ...(view.scenery ?? [])].filter((t) => t.verb && t.available);
    if (!things.length) return ['wait', 500];
    const away = (t) => (t.x - me.x) ** 2 + (t.y - me.y) ** 2;
    const nearest = (list) => list.reduce((a, b) => (away(b) < away(a) ? b : a));
    const pads = things.filter((t) => BUILD.test(t.verb));
    if (pads.length) { const pad = nearest(pads); return Object.assign(['click', pad.x, pad.y], { build: true }); }
    const needy = things.filter((t) => SUPPORT.test(t.verb) && t.health !== null && t.health !== undefined && t.health < 0.5);
    const attacks = things.filter((t) => !SUPPORT.test(t.verb));
    const moving = attacks.filter((t) => t.moving);
    const best = needy.length ? nearest(needy) : moving.length ? nearest(moving) : attacks.length ? nearest(attacks) : nearest(things);
    return ['click', best.x, best.y];
}

const joined = door('join', address, token, ...(unit ? ['--unit', unit] : []), ...(name ? ['--name', name] : []));
if (!joined.ok) { console.error(`seat-loop: could not join: ${joined.error}`); process.exit(2); }

let acts = 0, result = null, building = false;
for (let turns = 0; turns < 100000; turns++) {
    const view = door('look', address, token);
    if (!view.ok) { console.error(`seat-loop: ${view.error}`); process.exit(2); }
    if (view.ended) { result = view.result; break; }
    if (view.out) { result = { out: true }; break; }   // this unit fell and does not come back
    const action = building ? ['wait', 1500] : decide(view);   // after a build click: let the unit walk over and build
    const done = door('act', address, token, ...action);
    if (done.ended) { result = (door('look', address, token)).result ?? null; break; }
    if (!done.ok && /^still busy/.test(done.error ?? '')) { sleep(100); continue; }   // the other seats must act first (stepped clock)
    if (!done.ok) { console.error(`seat-loop: ${done.error}`); process.exit(2); }
    acts++;
    building = Boolean(action.build) && done.lastClick === 'acted';
}
door('leave', address, token);
console.log(JSON.stringify({ ok: true, acts, result }));
