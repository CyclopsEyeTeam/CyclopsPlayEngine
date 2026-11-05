// G7, ruling 1: the stepped and real match clocks, the match log and replay.
// Stepped: each seat is busy until its action ends in game time; the sim
// advances only while every live seat is busy, up to the earliest end. Real:
// 60 Hz from (injected) wall time, 150 ms of wall time between a seat's
// actions. The log replays a match to a byte-identical result.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installHeadless, engineImport } from '../../../lounge/headless.mjs';
import { rulesOf as loungeRulesOf } from '../../../lounge/creations/kit.mjs';

const ENGINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FIXTURE = join(ENGINE, 'validation', 'toolkit', 'fixtures', 'arena-mini');
installHeadless();
const E = (p) => engineImport(ENGINE, p);
const { createMatch, replayMatch } = await E('src/match/Match.js');
const { sha256Hex, rulesOf, hashTeamFiles, LOG_CONTRACT } = await E('src/match/log.js');
const { KIT_HEALTH } = await E('src/content/playKit.js');
const { PX_PER_METRE: M } = await E('src/space/spaceScale.js');
const { default: fixtureHud } = await import(join(FIXTURE, 'hud.js'));

const arena = () => JSON.parse(readFileSync(join(FIXTURE, 'game.json'), 'utf8'));
/** The arena with no waves and no timed win: only what a test places moves. */
const quiet = () => { const map = arena(); map.kit.start = []; return map; };
const place = (match, kind, m, id) => match.engine.effectSystem.apply([{ type: 'spawnEntity', factory: () => match.makeThing(kind, { x: m.x * M, y: m.y * M }, id) }]);
const thing = (view, name) => [...view.units, ...view.scenery].find((t) => t.name === name);
const EPS = 1e-9;
let tokenN = 0;
const makeToken = () => (++tokenN).toString(16).padStart(16, '0');
const owes = (match, token) => { const s = match.seat(token); return Boolean(s) && s.busyUntil <= match.now + EPS; };

/**
 * A simple seat player: strike a visible walker it can strike, else wait (seat 1 waits
 * 300 ms, seat 2 waits 2 s); every 7th decision is an orbit, so cameras count too.
 */
function decide(match, token) {
    const s = match.seat(token);
    s.n = (decide.count.get(token) ?? 0) + 1;
    decide.count.set(token, s.n);
    if (s.n % 7 === 0) return { do: 'orbit', dx: 24, dy: -6 };
    const view = match.look(token);
    const foe = view.units.find((u) => u.label === 'Walker' && u.available);
    if (foe) return { do: 'click', x: foe.x, y: foe.y };
    return { do: 'wait', ms: s.seat === 1 ? 300 : 2000 };
}
decide.count = new Map();

/** Play a stepped match to its end: whoever owes an action hands one in, in `order`. */
function playStepped(match, tokens, order = (list) => list) {
    decide.count = new Map();
    for (let i = 0; i < 20000 && !match.ended; i++) {
        const due = order(tokens.filter((t) => owes(match, t)));
        assert.ok(due.length, `at ${match.now} s some seat must owe an action, or the sim would have moved on`);
        for (const t of due) {
            const r = match.act(t, decide(match, t));
            assert.equal(r.ok, true, r.reason);
        }
    }
    assert.ok(match.ended, 'the match ended');
}

test('stepped: sim waits for a seat that owes an action', () => {
    const empty = createMatch({ map: quiet(), makeToken });
    assert.equal(empty.advance(), 0, 'with zero seats the sim does not advance');
    assert.equal(empty.now, 0);

    const match = createMatch({ map: quiet(), makeToken });
    const a = match.join({ name: 'Ada' });
    const b = match.join({ name: 'Bo', unit: 'guard' });
    assert.equal(match.seat(a.token).busyUntil, 0, 'a seat owes its first action when it joins');

    let r = match.act(a.token, { do: 'wait', ms: 1000 });
    assert.equal(r.ok, true);
    assert.equal(match.now, 0, 'seat 2 still owes its action, so the sim does not move');
    assert.equal(match.seat(a.token).busyUntil, 1);
    r = match.act(a.token, { do: 'wait', ms: 150 });
    assert.deepEqual([r.ok, r.reason], [false, 'still busy: your last action ends in 1 s (refused, no time spent): in a stepped match the game moves on only when every other seat has acted, so pause a moment and send it again (a wait is refused too)']);
    assert.equal(match.seat(a.token).actions, 1, 'a busy refusal is not an action');

    r = match.act(b.token, { do: 'wait', ms: 150 });
    assert.equal(r.ok, true);
    assert.ok(Math.abs(match.now - 0.15) < EPS, `the sim ran to seat 2's end (0.15 s), not ${match.now}`);
    assert.equal(owes(match, b.token), true);
    assert.equal(owes(match, a.token), false);
    assert.equal(match.act(a.token, { do: 'wait', ms: 150 }).reason, 'still busy: your last action ends in 0.85 s (refused, no time spent): in a stepped match the game moves on only when every other seat has acted, so pause a moment and send it again (a wait is refused too)');
    // An invalid action is refused and costs no time: the seat still owes.
    assert.equal(match.act(b.token, { do: 'jump' }).ok, false);
    assert.ok(Math.abs(match.now - 0.15) < EPS);

    // A seat that is out never blocks.
    match.engine.effectSystem.apply([{ type: KIT_HEALTH, targetId: b.unit.id, delta: -8 }]);
    assert.equal(match.seat(b.token).out, true);
    match.advance();
    assert.ok(Math.abs(match.now - 1) < EPS, `with seat 2 out the sim runs to seat 1's end (1 s), not ${match.now}`);
    assert.equal(owes(match, a.token), true);

    // A seat that left never blocks: c joins (owes), leaves, and a's wait runs on.
    const c = match.join({ name: 'Cy' });
    match.act(a.token, { do: 'wait', ms: 500 });
    assert.ok(Math.abs(match.now - 1) < EPS, 'the new seat owes an action');
    match.leave(c.token);
    assert.ok(Math.abs(match.now - 1.5) < EPS, `after the owing seat left the sim runs on to 1.5 s, not ${match.now}`);
});

test("stepped: a 10 s wait and 150 ms clicks interleave; sim never passes a seat's busyUntil", () => {
    const match = createMatch({ map: quiet(), makeToken });
    const a = match.join({ name: 'Ada' });
    const b = match.join({ name: 'Bo', unit: 'guard' });
    assert.equal(match.act(a.token, { do: 'wait', ms: 10000 }).ok, true);
    let clicks = 0;
    while (!owes(match, a.token)) {
        const before = match.now;
        assert.equal(owes(match, b.token), true, 'seat 2 owes the next action');
        const r = match.act(b.token, { do: 'click', x: 480 + (clicks % 5) * 20, y: 420 });
        assert.equal(r.ok, true, r.reason);
        clicks++;
        const busy = [a, b].map((s) => match.seat(s.token).busyUntil);
        assert.ok(match.now <= Math.min(...busy) + EPS, `the sim (${match.now} s) never passes a busyUntil (${busy})`);
        assert.ok(Math.abs(match.now - Math.min(before + 0.15, 10)) < EPS, `each click moves the sim on 0.15 s (or to the wait's end), at ${match.now}`);
        assert.ok(clicks <= 67, 'the wait ends after 10 s of clicks');
    }
    assert.equal(clicks, 67, '66 clicks reach 9.9 s; the 67th ends at 10.05 s, so the sim stops at the wait\'s end, 10 s');
    assert.ok(Math.abs(match.now - 10) < EPS);
    assert.equal(owes(match, b.token), false, 'seat 2 is mid-click when the wait ends');
    assert.equal(match.seat(b.token).actions, 67);
    // The log keeps each action with its seat and its start in game time.
    const log = match.log();
    assert.equal(log.actions.filter((e) => e.action.do === 'click').length, 67);
    assert.deepEqual(log.actions.slice(0, 4).map((e) => [e.seat, e.t, e.action.do]), [[1, 0, 'join'], [2, 0, 'join'], [1, 0, 'wait'], [2, 0, 'click']]);
});

test('stepped: misaligned waits (157 ms vs 160 ms) never let the sim pass a seat that owes', () => {
    const match = createMatch({ map: quiet(), makeToken });
    const a = match.join({ name: 'Ada' });
    const b = match.join({ name: 'Bo', unit: 'guard' });
    const ms = { [a.token]: [157, 1234, 157], [b.token]: [160, 160, 1001] };
    for (let i = 0; i < 300; i++) {
        for (const s of [a, b]) {
            if (!owes(match, s.token)) continue;
            const list = ms[s.token];
            assert.equal(match.act(s.token, { do: 'wait', ms: list[i % list.length] }).ok, true);
            const busy = [a, b].map((x) => match.seat(x.token).busyUntil);
            for (const u of busy) assert.ok(Math.abs(u * 60 - Math.round(u * 60)) < 1e-6, `busyUntil ${u} is on a step`);
            assert.ok(match.now <= Math.min(...busy) + EPS, `the sim (${match.now} s) never passes a busyUntil (${busy})`);
        }
        assert.ok([a, b].some((s) => owes(match, s.token)), 'after an advance some seat owes, exactly at now');
    }
    // 157 ms is 9.42 steps: snapped up to 10 steps (1/6 s).
    const fresh = createMatch({ map: quiet(), makeToken });
    const c = fresh.join({});
    fresh.join({});
    fresh.act(c.token, { do: 'wait', ms: 157 });
    assert.equal(fresh.seat(c.token).busyUntil, 10 / 60);
});

test('same-tick actions in either call order give the same result', () => {
    // Two seats strike one walker on the same tick, called in either order.
    const strike = (order) => {
        const match = createMatch({ map: quiet(), seed: 5, makeToken });
        const seats = [match.join({ name: 'Ada' }), match.join({ name: 'Bo', unit: 'guard' })];
        place(match, 'walker', { x: 7, y: 7.5 }, 'walker-x');
        const clicks = seats.map((s) => { const w = thing(match.look(s.token), 'walker-x'); assert.ok(w?.available, `seat ${s.seat} sees the walker`); return { do: 'click', x: w.x, y: w.y }; });
        for (const i of order) assert.equal(match.act(seats[i].token, clicks[i]).lastClick, 'acted');
        for (const i of order) match.act(seats[i].token, { do: 'wait', ms: 10000 });
        return match;
    };
    const one = strike([0, 1]), two = strike([1, 0]);
    assert.ok(!one.world.getEntity('walker-x'), 'both strikes landed: the walker fell and was removed');
    assert.equal(one.score, 1);
    assert.equal(JSON.stringify(one.log()), JSON.stringify(two.log()), 'the logs are byte-identical');
    assert.deepEqual(one.seats().map((s) => s.damageDealt), [1, 1]);
    assert.deepEqual(two.seats().map((s) => s.damageDealt), [1, 1]);
    assert.equal(one.score, two.score);

    // A whole match with waves, where seats act on the same ticks in either order.
    const full = (order) => {
        const match = createMatch({ map: arena(), seed: 3, hud: fixtureHud, makeToken });
        const tokens = [match.join({ name: 'Ada' }).token, match.join({ name: 'Bo', unit: 'guard' }).token];
        playStepped(match, tokens, order);
        return match;
    };
    const fwd = full((l) => l), back = full((l) => [...l].reverse());
    const shared = fwd.log().actions.filter((e, i, all) => e.action.do !== 'join' && all.some((f) => f !== e && f.t === e.t && f.seat !== e.seat && f.action.do !== 'join'));
    assert.ok(shared.length >= 2, 'some ticks have actions from both seats');
    assert.equal(JSON.stringify(fwd.result()), JSON.stringify(back.result()), 'the results are byte-identical');
    assert.equal(JSON.stringify(fwd.log()), JSON.stringify(back.log()));
});

test('replay of a full 2-seat match log gives the same result', () => {
    const play = () => {
        const match = createMatch({ map: arena(), seed: 11, hud: fixtureHud, makeToken });
        const tokens = [match.join({ name: 'Ada' }).token, match.join({ name: 'Bo', unit: 'guard' }).token];
        playStepped(match, tokens);
        return match;
    };
    const match = play();
    const result = match.result();
    assert.ok(result.seats.some((s) => s.damageDealt > 0), 'the seats fought');
    const log = JSON.parse(JSON.stringify(match.log()));
    assert.equal(log.contract, LOG_CONTRACT);
    assert.equal(log.contract, 'cyclops-play.match-log');
    assert.equal(log.schemaVersion, 1);
    assert.equal(log.seed, 11);
    assert.equal(log.clock, 'stepped');
    assert.equal(log.kitHash, loungeRulesOf(match.kit), "kitHash is the lounge's rulesOf(kit)");
    assert.equal(log.filesHash, null);
    assert.deepEqual(log.seats, [{ seat: 1, name: 'Ada', unit: 'runner' }, { seat: 2, name: 'Bo', unit: 'guard' }]);
    assert.ok(log.actions.length > 20);
    for (const e of log.actions) assert.deepEqual(Object.keys(e), ['seat', 't', 'action']);
    assert.deepEqual(log.result, result);

    // The intent stamp is wall time (performance.now); the replay must not care.
    const wall = performance.now;
    let fake = 5e8;
    performance.now = () => (fake -= 1000);
    let replay;
    try { replay = replayMatch(log, { map: arena(), systems: [], hud: fixtureHud, filesHash: null }); }
    finally { performance.now = wall; }
    assert.equal(replay.same, true, replay.why);
    assert.equal(replay.why, undefined);
    assert.equal(JSON.stringify(replay.result), JSON.stringify(result));

    // A log with a changed action does not give the same result.
    const edited = JSON.parse(JSON.stringify(log));
    for (const e of edited.actions) if (e.action.do === 'click') e.action = { do: 'wait', ms: 150 };
    assert.equal(replayMatch(edited, { map: arena(), hud: fixtureHud }).same, false);

    // A log of an unfinished match (result null) proves nothing: not the same, 'match not finished'.
    const running = createMatch({ map: arena(), seed: 11, makeToken });
    const r1 = running.join({ name: 'Ada' });
    running.join({ name: 'Bo' });
    running.act(r1.token, { do: 'wait', ms: 500 });
    const open = JSON.parse(JSON.stringify(running.log()));
    assert.equal(open.result, null);
    assert.deepEqual(replayMatch(open, { map: arena() }), { result: null, same: false, why: 'match not finished' });
    assert.throws(() => replayMatch({ ...log, contract: 'x' }, { map: arena() }), /cyclops-play\.match-log/);
});

test('replay with a different filesHash says team files changed', () => {
    // sha256 is pure JS (log.js imports nothing from node:); check it against node:crypto.
    for (const s of ['', 'abc', 'é ☃ 𝄞', 'x'.repeat(55), 'y'.repeat(56), 'z'.repeat(64), 'w'.repeat(1000)]) {
        assert.equal(sha256Hex(s), createHash('sha256').update(s, 'utf8').digest('hex'), `sha256 of ${s.length} chars`);
    }
    const files = { 'systems/b.js': 'export default 2;', 'hud.js': 'export default [];', 'systems/a.js': 'export default 1;' };
    const h = hashTeamFiles(files);
    assert.match(h, /^[0-9a-f]{64}$/);
    assert.equal(hashTeamFiles({ 'systems/a.js': files['systems/a.js'], 'hud.js': files['hud.js'], 'systems/b.js': files['systems/b.js'] }), h, 'sorted: key order does not matter');
    assert.notEqual(hashTeamFiles({ ...files, 'hud.js': 'export default [ ];' }), h);

    const match = createMatch({ map: arena(), seed: 2, hud: fixtureHud, filesHash: h, makeToken });
    const tokens = [match.join({ name: 'Ada' }).token, match.join({ name: 'Bo', unit: 'guard' }).token];
    playStepped(match, tokens);
    const log = match.log();
    assert.equal(log.filesHash, h);
    assert.equal(log.kitHash, rulesOf(match.kit));
    const same = replayMatch(log, { map: arena(), hud: fixtureHud, filesHash: h });
    assert.equal(same.same, true, same.why);
    const changed = replayMatch(log, { map: arena(), hud: fixtureHud, filesHash: hashTeamFiles({ ...files, 'systems/c.js': '' }) });
    assert.equal(changed.why, 'team files changed');
    const noFiles = replayMatch(log, { map: arena(), hud: fixtureHud, filesHash: null });
    assert.equal(noFiles.why, 'team files changed');
});

test('real: a second act inside 150 ms wall is refused', () => {
    const map = arena();
    const match = createMatch({ map, clock: 'real', seed: 4, hud: fixtureHud, makeToken });
    const a = match.join({ name: 'Ada' });
    const b = match.join({ name: 'Bo', unit: 'guard' });
    assert.match(match.act(a.token, { do: 'wait', ms: 150 }).reason, /match\.run/, 'no act before the clock runs');
    let wall = 1000;
    const clock = match.run({ now: () => wall, every: null });
    assert.throws(() => match.run({ now: () => wall, every: null }), /already running/);

    const click = { do: 'click', x: 480, y: 420 };
    let r = match.act(a.token, click);
    assert.deepEqual([r.ok, r.queued], [true, true]);
    assert.equal(match.engine.intentSystem.getIntent(a.unit.id), null, 'the act applies at the next step, not now');
    wall += 100;
    r = match.act(a.token, { do: 'wait', ms: 150 });
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'too soon: at least 150 ms of wall time between a seat\'s actions (50 ms to go)');
    assert.equal(match.act(b.token, { do: 'wait', ms: 150 }).ok, true, 'the pace is per seat');
    assert.equal(match.now, 0, 'no wall time has made a step due... ');
    assert.equal(clock.tick(), 6, '100 ms of wall time is 6 steps at 60 Hz');
    assert.equal(match.engine.intentSystem.getIntent(a.unit.id)?.type, 'move', 'the queued click applied at the step');
    wall += 50;
    assert.equal(match.act(a.token, { do: 'wait', ms: 150 }).ok, true, '150 ms after the last act is fine');

    // Play on to the end in 100 ms ticks, seat 1 striking what it can.
    decide.count = new Map();
    for (let i = 0; i < 2000 && !match.ended; i++) {
        wall += 100;
        clock.tick();
        if (i % 2 === 0) match.act(a.token, decide(match, a.token));
        if (i % 5 === 0) match.act(b.token, decide(match, b.token));
    }
    assert.ok(match.ended);
    assert.equal(clock.running, false, 'the clock stops when the match ends');
    assert.equal(clock.tick(), 0);
    const log = match.log();
    assert.equal(log.clock, 'real');
    for (const e of log.actions) assert.ok(Math.abs(e.t * 60 - Math.round(e.t * 60)) < 1e-6, 'a real action applies on a step');
    const replay = replayMatch(JSON.parse(JSON.stringify(log)), { map: arena(), hud: fixtureHud });
    assert.equal(replay.same, true, replay.why);

    // Catch-up is bounded: a long stall does not run minutes of steps in one tick.
    const late = createMatch({ map: quiet(), clock: 'real', makeToken });
    late.join({});
    let t = 0;
    const lc = late.run({ now: () => t, every: null });
    t = 60000;
    assert.ok(lc.tick() <= 60, 'at most 60 steps in one tick');
    lc.stop();
    assert.equal(lc.running, false);
    // After stop() on a match that has not ended, an act is refused, not queued forever.
    assert.equal(late.ended, false);
    const seat = late.seats()[0];
    t += 1000;
    const tokenOf = late.join({}).token;
    const refused = late.act(tokenOf, { do: 'wait', ms: 150 });
    assert.deepEqual([refused.ok, refused.reason], [false, 'the real clock has stopped, so no act can apply']);
    assert.equal(lc.tick(), 0);
    assert.equal(late.seats().find((s) => s.seat === seat.seat + 1).actions, 0);
});
