// A headless 2-seat match on this folder's game, played to an end by two scripted seats.
// Run it with `node --test test/*.test.mjs` from the game folder (it needs the `engine` link).
// Each seat looks; if a build pad's `build tower` is available (the team has 5 gold) it clicks the pad,
// else it clicks the nearest foe it can act on, then waits 500 ms so the unit can walk up and act;
// when it sees nothing to do it orbits its camera to look round the arena.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const GAME = join(dirname(fileURLToPath(import.meta.url)), '..');
const { createMatch, replayMatch, MATCH_TIME_LIMIT_S } = await import(pathToFileURL(join(GAME, 'engine', 'src', 'match', 'Match.js')).href);

/** The folder game as the match host loads it: game.json, systems/*.js (sorted), hud.js. */
async function loadGame() {
    const map = JSON.parse(readFileSync(join(GAME, 'game.json'), 'utf8'));
    const systems = [];
    const dir = join(GAME, 'systems');
    for (const name of existsSync(dir) ? readdirSync(dir).filter((n) => n.endsWith('.js')).sort() : []) {
        const mod = await import(pathToFileURL(join(dir, name)).href);
        systems.push(...[mod.default].flat());
    }
    const hudPath = join(GAME, 'hud.js');
    const hud = existsSync(hudPath) ? (await import(pathToFileURL(hudPath).href)).default : [];
    return { map, systems, hud };
}

/** One decision from a seat's look(): build on a pad when it can, else click the nearest foe it can act on, else turn the camera. */
function decide(view) {
    // The seat camera frames its own unit; when the unit is hidden (behind the beacon), measure from mid-screen.
    const me = view.units.find((u) => u.name === view.you) ?? { x: view.view.width / 2, y: view.view.height / 2 };
    const d = (u) => (u.x - me.x) ** 2 + (u.y - me.y) ** 2;
    const nearest = (list) => list.reduce((a, b) => (d(b) < d(a) ? b : a));
    const pads = [...view.units, ...view.scenery].filter((t) => t.verb === 'build tower' && t.available);
    if (pads.length) { const pad = nearest(pads); return { do: 'click', x: pad.x, y: pad.y, build: true }; }
    const targets = view.units.filter((u) => u.verb && u.available && u.verb !== 'build tower');   // foes: walkers and seekers
    if (!targets.length) return { do: 'orbit', dx: 300, dy: 0 };
    const best = nearest(targets);
    return { do: 'click', x: best.x, y: best.y };
}

async function play(seed) {
    const { map, systems, hud } = await loadGame();
    const match = createMatch({ map, seed, systems, hud });
    const said = [], towerEvents = [], destroyedAt = new Map();   // what the seats saw in look().events
    match.engine.eventBus.on('kit:say', ({ text }) => said.push(`${match.now.toFixed(1)} s: ${text}`));
    const seats = [match.join({ name: 'one', unit: 'guard' }), match.join({ name: 'two', unit: 'ranger' })];
    for (const s of seats) assert.ok(s.token, `join: ${s.refused}`);
    for (let turn = 0; !match.ended && turn < 50000; turn++) {
        for (const s of seats) {
            if (match.ended) break;
            const seat = match.seat(s.token);
            if (seat.out || seat.busyUntil > match.now) continue;   // only a seat that owes an action acts
            // After a click that acted, give the unit time to walk up and act before clicking again:
            // a new click starts over, so re-clicking a pad too soon would never let the build finish.
            const view = s.clicked ? null : match.look(s.token);
            if (view) for (const e of view.events) {
                if (/^tower-/.test(e.who ?? '') || e.what === 'spawned' && /^tower-/.test(e.whom ?? '')) towerEvents.push(e);
                if (e.what === 'destroyed') destroyedAt.set(e.whom, e.t);
            }
            const action = view ? decide(view) : { do: 'wait', ms: s.clicked };
            const r = match.act(s.token, { ...action, build: undefined });
            s.clicked = r.lastClick === 'acted' ? (action.build ? 1500 : 500) : 0;
            if (!r.ok) match.act(s.token, { do: 'wait', ms: 500 });   // a refused act costs no time: hand in a wait instead
        }
    }
    return { match, said, towerEvents, destroyedAt };
}

test('a 2-seat match (guard, ranger) plays to an end with a result', async () => {
    // Seed 2: a seed where the seekers reach the guard (the ranger shoots them from range). It was 3 until the
    // starter gained towers: with towers guarding, the guard no longer fell on seed 3, so the seed moved.
    const { match, said, towerEvents, destroyedAt } = await play(2);
    for (const line of said) console.log(`kit:say ${line}`);
    const result = match.result();
    console.log(`result: ${JSON.stringify(result)} at ${match.now.toFixed(1)} s`);
    assert.ok(match.ended, 'the match ended');
    assert.ok(result && typeof result.won === 'boolean' && result.text, 'it has a result');
    assert.ok(match.now < MATCH_TIME_LIMIT_S, 'it ended before the time limit');
    assert.ok(said.some((l) => l.includes('Wave 2')), 'the waves came');
    assert.ok(said.some((l) => l.includes('walkers alive')), 'the waves-log system spoke');
    assert.deepEqual(result.seats.map((s) => s.unit), ['guard', 'ranger']);
    // Seekers hunt the guard: it falls at least once and its roster respawn brings it back (its seat is not out).
    const guard = match.seats().find((s) => s.kind === 'guard');
    assert.ok(result.seats[0].unitsLost >= 1, `the guard fell at least once (unitsLost ${result.seats[0].unitsLost})`);
    assert.equal(guard.out, false, 'the guard respawned, so its seat is not out');
    // Building: the team starts with 5 gold, so a seat builds a tower on a pad; foes it downs bring more gold.
    // What the seats saw in look().events: a tower appearing, and a walker whose fatal hit came from a tower
    // (the hit is recorded just before the `destroyed` it causes, at the same game time).
    const key = (e) => `${e.t}|${e.what}|${e.who ?? ''}|${e.whom ?? ''}`;
    const seen = [...new Map(towerEvents.map((e) => [key(e), e])).values()];
    const built = seen.filter((e) => e.what === 'spawned').map((e) => e.whom);
    const kills = seen.filter((e) => e.what === 'hit' && /^walker-/.test(e.whom) && destroyedAt.get(e.whom) === e.t);
    console.log(`towers built: ${built.join(', ')}; walkers a tower finished: ${kills.length}; e.g. ${JSON.stringify(kills[0])}`);
    assert.ok(built.length >= 1, 'a seat built a tower (a spawned tower-… in look events)');
    assert.ok(kills.length >= 1, 'a tower destroyed a walker (its hit and the walker\'s destroyed at the same game time)');
});

test('the same seed and actions give the same match, and its log replays (determinism)', async () => {
    const a = await play(11), b = await play(11);
    assert.equal(JSON.stringify(a.match.result()), JSON.stringify(b.match.result()), 'two runs, one result');
    const { map, systems, hud } = await loadGame();
    const replay = replayMatch(a.match.log(), { map, systems, hud });
    assert.equal(replay.same, true, `replay: ${replay.why ?? ''}`);
});
