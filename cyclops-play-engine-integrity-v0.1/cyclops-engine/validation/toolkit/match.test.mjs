// G6, G9, rulings 3 and 7: the Match core (roster, seats, units, respawn, HUD, systems) on one engine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installHeadless, engineImport } from '../../../lounge/headless.mjs';

const ENGINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FIXTURE = join(ENGINE, 'validation', 'toolkit', 'fixtures', 'arena-mini');
installHeadless();
const E = (p) => engineImport(ENGINE, p);
const { createMatch, MATCH_TIME_LIMIT_S } = await E('src/match/Match.js');
const { createHud } = await E('src/match/hud.js');
const { checkKit, KIT_HEALTH, DESTROYED } = await E('src/content/playKit.js');
const { PX_PER_METRE: M } = await E('src/space/spaceScale.js');
const { default: fixtureHud } = await import(join(FIXTURE, 'hud.js'));

const arena = () => JSON.parse(readFileSync(join(FIXTURE, 'game.json'), 'utf8'));
const near = (p, q, metres = 0.05) => Math.hypot(p.x - q.x, p.y - q.y) <= metres * M;
const steps = (match, n) => { for (let i = 0; i < n; i++) match.stepOnce(); };
let tokenN = 0;
const makeToken = () => (++tokenN).toString(16).padStart(16, '0');

test('join spawns roster units at seat starts; a 7th join is refused', () => {
    const match = createMatch({ map: arena(), seed: 7 });
    const a = match.join({ name: 'Ada' });
    assert.equal(a.seat, 1);
    assert.match(a.token, /^[0-9a-f]{16}$/);
    assert.equal(a.unit.kind, 'runner', 'the first roster entry by default');
    const ua = match.world.getEntity(a.unit.id);
    assert.ok(near(ua.position, { x: 4 * M, y: 4 * M }), 'seat 1 starts at map entity seat-1');
    assert.equal(ua.type, 'kit:runner');
    assert.ok(ua.components.movement, 'a seat unit can be sent somewhere');

    const b = match.join({ name: 'Bo', unit: 'guard' });
    assert.equal(b.seat, 2);
    assert.equal(b.unit.kind, 'guard');
    assert.notEqual(b.token, a.token);
    // No seat-2 entity: a 2 m ring round the room centre (8, 8) m, at (2 - 1) * 60 degrees.
    const ring = { x: (8 + 2 * Math.cos(Math.PI / 3)) * M, y: (8 + 2 * Math.sin(Math.PI / 3)) * M };
    assert.ok(near(match.world.getEntity(b.unit.id).position, ring), 'seat 2 on the ring');

    assert.match(match.join({ unit: 'dragon' }).refused, /dragon/, 'an unknown unit is refused with a reason');
    for (let n = 3; n <= 6; n++) assert.equal(match.join({}).seat, n);
    const seventh = match.join({ name: 'Late' });
    assert.equal(seventh.seat, undefined);
    assert.match(seventh.refused, /full/);

    assert.equal(match.seat(a.token).name, 'Ada');
    assert.equal(match.seat(a.token).unit, a.unit.id);
    assert.equal(match.seat('0000000000000000'), null);
    assert.equal(match.seat(undefined), null);
});

test('tokens come from the injected maker and never feed the sim', () => {
    const run = (opts) => {
        const match = createMatch({ map: arena(), seed: 3, ...opts });
        match.join({ name: 'A' });
        match.join({ name: 'B', unit: 'guard' });
        steps(match, 600);
        return JSON.stringify([...match.world.allEntities()].map((e) => [e.id, e.state, Math.round(e.position.x * 1000), Math.round(e.position.y * 1000)]));
    };
    const one = run({ makeToken });
    const two = run({});
    assert.equal(one, two, 'the same seed plays the same whatever the tokens');
    const m = createMatch({ map: arena(), makeToken: () => 'abcdefabcdefabcd' });
    assert.equal(m.join({}).token, 'abcdefabcdefabcd');
});

test('a destroyed unit with respawn comes back after its delay at its seat start; without it the seat is out', () => {
    const match = createMatch({ map: arena(), seed: 1, makeToken });
    const runner = match.join({ name: 'R' });   // seat 1 at seat-1, respawn after 5 s
    const guard = match.join({ name: 'G', unit: 'guard' });
    const first = runner.unit.id;
    match.engine.effectSystem.apply([{ type: KIT_HEALTH, targetId: first, delta: -3 }]);
    assert.equal(match.world.getEntity(first).state, DESTROYED);
    assert.equal(match.seat(runner.token).unitsLost, 1);
    assert.equal(match.seat(runner.token).out, false);
    steps(match, 60 * 5 - 1);
    assert.equal(match.seat(runner.token).unit, first, 'not back before 5 s');
    steps(match, 1);
    const again = match.seat(runner.token).unit;
    assert.notEqual(again, first, 'the seat is re-bound to a fresh unit');
    const fresh = match.world.getEntity(again);
    assert.equal(fresh.type, 'kit:runner');
    assert.equal(fresh.components.health.current, 3);
    assert.ok(near(fresh.position, { x: 4 * M, y: 4 * M }), 'at its seat start');
    assert.equal(match.world.getEntity(first), undefined, 'the fallen unit is cleared when its seat respawns');

    match.engine.effectSystem.apply([{ type: KIT_HEALTH, targetId: guard.unit.id, delta: -8 }]);
    assert.equal(match.seat(guard.token).out, true, 'no respawn: the seat is out');
    steps(match, 60 * 10);
    assert.equal(match.seat(guard.token).unit, guard.unit.id, 'and never re-bound');
    assert.equal(match.seat(guard.token).unitsLost, 1);
});

test('hudValues lists hud items, counters, score', () => {
    const match = createMatch({ map: arena(), hud: fixtureHud });
    assert.deepEqual(match.hudValues(), [{ label: 'Beacon', value: 20, max: 20 }, { label: 'wave', value: 1 }, { label: 'score', value: 0 }]);
    match.engine.effectSystem.apply([{ type: KIT_HEALTH, targetId: 'beacon', delta: -5 }]);
    assert.deepEqual(match.hudValues()[0], { label: 'Beacon', value: 15, max: 20 });

    // A score goal shows the score in the goal, not twice.
    const map = arena();
    map.kit.goal = { text: 'Ten points.', score: 10 };
    assert.deepEqual(createMatch({ map, hud: fixtureHud }).hudValues().map((h) => h.label), ['Beacon', 'wave']);

    // hud.add checks its items.
    const hud = createHud();
    hud.add({ id: 'w', label: 'Words', value: () => 'calm' });
    assert.throws(() => hud.add({ id: 'w', label: 'Again', value: () => 1 }), /twice/);
    assert.throws(() => hud.add({ id: 'x', label: 'X', value: 3 }), /value/);
    assert.throws(() => hud.add({ id: 'y', label: 'Y', value: () => 1, max: -1 }), /max/);
    assert.deepEqual(hud.values({}), [{ label: 'Words', value: 'calm' }]);
});

test('@actor in start is refused', () => {
    const base = arena().kit;
    const why = '@actor only means something inside a verb';
    const start = checkKit({ ...base, start: [{ set: '@actor', state: 'READY' }] }, { space: 'geometry', mapEntityIds: ['beacon', 'seat-1'], momentIds: ['strike'] });
    assert.ok(start.issues.some((i) => i.startsWith('kit.start[0]') && i.includes(why)), start.issues.join(' | '));
    const routine = checkKit({ ...base, routines: { ...base.routines, hit: [{ damage: '@actor', amount: 1 }] } }, { space: 'geometry', mapEntityIds: ['beacon', 'seat-1'], momentIds: ['strike'] });
    assert.ok(routine.issues.some((i) => i.startsWith('kit.routines.hit[0]') && i.includes(why)), routine.issues.join(' | '));
    const deep = checkKit({ ...base, start: [{ after: 1, do: [{ spawn: 'walker', at: '@actor' }] }] }, { space: 'geometry', mapEntityIds: ['beacon', 'seat-1'], momentIds: ['strike'] });
    assert.ok(deep.issues.some((i) => i.includes(why)), deep.issues.join(' | '));
    // Inside a verb @actor is the acting unit, as before.
    const verb = checkKit({ ...base, verbs: [...base.verbs, { id: 'rest', on: 'beacon', do: [{ heal: '@actor', amount: 1 }] }] }, { space: 'geometry', mapEntityIds: ['beacon', 'seat-1'], momentIds: ['strike'] });
    assert.deepEqual(verb.issues, []);
    const map = arena();
    map.kit.start = [{ set: '@actor', state: 'READY' }];
    assert.throws(() => createMatch({ map }), new RegExp(why));
});

test('the roster is checked: kinds that move, at most 6, respawn 1 to 120 s', () => {
    const base = arena().kit;
    const issues = (roster) => checkKit({ ...base, roster }, { space: 'geometry', mapEntityIds: ['beacon', 'seat-1'], momentIds: ['strike'] }).issues;
    assert.deepEqual(issues(base.roster), []);
    assert.ok(issues([{ kind: 'dragon', label: 'D', benefit: 'x' }]).some((i) => i.startsWith('kit.roster[0].kind')));
    assert.ok(issues([{ kind: 'beacon', label: 'B', benefit: 'x' }]).some((i) => i.includes('speed')));
    assert.ok(issues([{ kind: 'runner', label: 'R', benefit: 'x', respawn: { after: 0 } }]).some((i) => i.includes('respawn')));
    assert.ok(issues([{ kind: 'runner', label: 'R', benefit: 'x', respawn: { after: 121 } }]).some((i) => i.includes('respawn')));
    assert.ok(issues([{ kind: 'runner', label: 'R', benefit: 'x'.repeat(121) }]).some((i) => i.includes('benefit')));
    assert.ok(issues(Array.from({ length: 7 }, () => ({ kind: 'runner', label: 'R', benefit: 'x' }))).some((i) => i.includes('at most 6')));
    assert.ok(issues('runner').some((i) => i.startsWith('kit.roster')));
    const { kit } = checkKit({ ...base }, { space: 'geometry', mapEntityIds: ['beacon', 'seat-1'], momentIds: ['strike'] });
    assert.deepEqual(kit.roster[0], { kind: 'runner', label: 'Runner', benefit: 'Fast but fragile; back in 5 s when it falls.', respawn: { after: 5 } });
    assert.deepEqual(kit.roster[1], { kind: 'guard', label: 'Guard', benefit: 'Slow and tough; it does not come back.' });
    const noRoster = arena();
    delete noRoster.kit.roster;
    assert.throws(() => createMatch({ map: noRoster }), /roster/);
});

test('game systems get ctx.rng and ctx.time', () => {
    const record = (seed) => {
        const seen = [];
        const match = createMatch({ map: arena(), seed, systems: [{ id: 'probe', update(dt, ctx) { seen.push({ dt, time: ctx.time, a: ctx.rng('a')(), b: ctx.rng('b')(), world: ctx.world === match.world }); } }] });
        steps(match, 3);
        return seen;
    };
    const one = record(5);
    assert.equal(one.length, 3);
    assert.deepEqual(one.map((s) => s.dt), [1 / 60, 1 / 60, 1 / 60]);
    one.forEach((s, i) => assert.ok(Math.abs(s.time - (i + 1) / 60) < 1e-9, `time ${s.time}`));
    assert.ok(one.every((s) => s.world));
    assert.notEqual(one[0].a, one[1].a, 'a stream goes on from step to step');
    assert.notEqual(one[0].a, one[0].b, 'streams differ');
    assert.deepEqual(record(5), one, 'the same seed draws the same');
    assert.notDeepEqual(record(6).map((s) => s.a), one.map((s) => s.a), 'another seed draws otherwise');
});

test('a verb credits its acting seat: actions, damage dealt; the runtime actor is the acting unit', () => {
    const match = createMatch({ map: arena(), seed: 2 });
    const a = match.join({ name: 'A' });
    const unit = match.world.getEntity(a.unit.id);
    // A walker beside the unit, out of the wave's way.
    match.engine.effectSystem.apply([{ type: 'spawnEntity', factory: () => match.makeThing('walker', { x: unit.position.x + M, y: unit.position.y }, 'target-1') }]);
    const target = match.world.getEntity('target-1');
    const def = match.engine.interactionSystem.getDefinition('kit:strike');
    const ctx = { actor: unit, target, world: match.world };
    match.engine.effectSystem.apply(def.getEffects(ctx));
    assert.equal(target.components.health.current, 1);
    assert.notEqual(match.runtime.actor, unit, 'ruling T5a: the runtime actor is reset once the verb has compiled');
    assert.equal(match.runtime.actor.id, null);
    assert.equal(match.seat(a.token).damageDealt, 1);
    assert.equal(def.getAvailability(ctx).failures[0], 'cooling down', 'cooldowns run on game time');
    steps(match, 31);
    assert.equal(def.getAvailability(ctx).ok, true);
});

test('a match ends on the kit end, when every seat has left, or at the time limit', () => {
    assert.equal(MATCH_TIME_LIMIT_S, 1800);
    const left = createMatch({ map: arena(), makeToken });
    const a = left.join({ name: 'A' });
    const b = left.join({ name: 'B', unit: 'guard' });
    assert.equal(left.result(), null);
    left.leave(a.token);
    assert.equal(left.ended, false);
    assert.equal(left.world.getEntity(a.unit.id), undefined, 'a seat that leaves takes its unit');
    assert.equal(left.seat(a.token), null);
    left.leave(b.token);
    assert.equal(left.ended, true);
    const r = left.result();
    assert.equal(r.won, false);
    assert.match(r.text, /left/);
    assert.deepEqual(r.counters, { wave: 1 });
    assert.deepEqual(r.seats.map((s) => [s.seat, s.name, s.unit, s.actions, s.damageDealt, s.unitsLost]), [[1, 'A', 'runner', 0, 0, 0], [2, 'B', 'guard', 0, 0, 0]]);
    assert.match(left.join({}).refused, /ended/);

    const won = createMatch({ map: arena(), seed: 4 });
    won.join({});
    won.engine.effectSystem.apply([{ type: 'emitEvent', eventName: 'kit:end', payload: { won: true, text: 'Held.' } }]);
    assert.equal(won.ended, true);
    assert.deepEqual([won.result().won, won.result().text], [true, 'Held.']);
    const t = won.time;
    won.stepOnce();
    assert.equal(won.time, t, 'an ended match does not step');

    // A lose condition reached stands over a later win.
    const lost = createMatch({ map: arena() });
    lost.join({});
    lost.engine.effectSystem.apply([{ type: KIT_HEALTH, targetId: 'beacon', delta: -20 }]);
    lost.stepOnce();
    assert.equal(lost.ended, true);
    assert.equal(lost.result().won, false);
    assert.match(lost.result().text, /beacon destroyed/);

    // An endless kit stops at the time limit of game time.
    const map = arena();
    map.kit.start = [{ run: 'wave' }];
    delete map.kit.goal;
    const endless = createMatch({ map });
    endless.join({});
    let n = 0;
    while (endless.stepOnce()) n++;
    assert.equal(n, MATCH_TIME_LIMIT_S * 60);
    assert.match(endless.result().text, /Time is up/);
});

const MAP_IDS = { space: 'geometry', mapEntityIds: ['beacon', 'seat-1'], momentIds: ['strike'] };

test('T5a: a match kit refuses goal.items and give/take outside verbs; routines never act on the last unit', () => {
    const base = { ...arena().kit, items: { gem: 'Gem' } };
    const items = checkKit({ ...base, goal: { text: 'Gems.', items: { gem: 3 } } }, MAP_IDS).issues;
    assert.ok(items.some((i) => i.startsWith('kit.goal.items') && /match/.test(i)), items.join(' | '));
    const inStart = checkKit({ ...base, start: [{ give: 'gem' }] }, MAP_IDS).issues;
    assert.ok(inStart.some((i) => i.startsWith('kit.start[0]') && /inside a verb/.test(i) && /match/.test(i)), inStart.join(' | '));
    const inRoutine = checkKit({ ...base, routines: { ...base.routines, hit: [{ take: 'gem' }, ...base.routines.hit] } }, MAP_IDS).issues;
    assert.ok(inRoutine.some((i) => i.startsWith('kit.routines.hit[0]') && /inside a verb/.test(i)), inRoutine.join(' | '));
    const nested = checkKit({ ...base, start: [{ after: 2, do: [{ give: 'gem' }] }] }, MAP_IDS).issues;
    assert.ok(nested.some((i) => i.startsWith('kit.start[0].do[0]')), nested.join(' | '));
    // Inside a verb it is the acting unit's, as before.
    assert.deepEqual(checkKit({ ...base, verbs: [...base.verbs, { id: 'grab', on: 'beacon', do: [{ give: 'gem' }] }] }, MAP_IDS).issues, []);
    // A kit with no roster (the lounge's) keeps both.
    const { roster, ...solo } = base;
    assert.deepEqual(checkKit({ ...solo, start: [{ give: 'gem' }, ...solo.start], goal: { text: 'Gems.', items: { gem: 3 } } }, MAP_IDS).issues, []);
    // A verb that runs a routine: the routine's effects are compiled with no acting unit.
    const map = arena();
    map.kit.start = [];
    map.kit.routines.echo = [{ say: 'echo' }];
    map.kit.verbs.push({ id: 'ping', on: 'beacon', do: [{ run: 'echo' }] });
    const match = createMatch({ map, seed: 9 });
    const a = match.join({});
    const def = match.engine.interactionSystem.getDefinition('kit:ping');
    const unit = match.world.getEntity(a.unit.id);
    let actorAtRun = 'unset';
    const run = match.runtime.run;
    match.runtime.run = (name, target) => { actorAtRun = match.runtime.actor; return run(name, target); };
    match.engine.effectSystem.apply(def.getEffects({ actor: unit, target: match.world.getEntity('beacon'), world: match.world }));
    assert.equal(actorAtRun?.id, null, 'the routine ran with no acting unit');
    assert.deepEqual(match.said.at(-1), 'echo');
});

test('T5b: a seat that leaves frees its slot; a later join may reuse its number', () => {
    const match = createMatch({ map: arena(), makeToken });
    const joined = Array.from({ length: 6 }, (_, i) => match.join({ name: `S${i + 1}` }));
    assert.match(match.join({}).refused, /full/);
    assert.equal(match.leave(joined[2].token), true);
    const again = match.join({ name: 'Late' });
    assert.equal(again.seat, 3, 'the freed seat number');
    assert.notEqual(again.unit.id, joined[2].unit.id, 'a fresh unit id, never a departed one');
    assert.match(match.join({}).refused, /full/, 'at most 6 live seats');
    assert.equal(match.seat(joined[2].token), null);
    assert.equal(match.seat(again.token).seat, 3);
    assert.equal(match.seats().filter((s) => !s.left).length, 6);
});

test('T5c: when every joined seat is out, the match is lost', () => {
    const match = createMatch({ map: arena(), makeToken });
    const g1 = match.join({ unit: 'guard' });
    const g2 = match.join({ unit: 'guard' });
    match.engine.effectSystem.apply([{ type: KIT_HEALTH, targetId: g1.unit.id, delta: -8 }]);
    assert.equal(match.ended, false, 'one seat is still in');
    match.engine.effectSystem.apply([{ type: KIT_HEALTH, targetId: g2.unit.id, delta: -8 }]);
    assert.equal(match.ended, true);
    assert.equal(match.result().won, false);
    assert.match(match.result().text, /Every unit is out/);
    // A seat that respawns is not out.
    const other = createMatch({ map: arena(), makeToken });
    const r = other.join({});
    other.engine.effectSystem.apply([{ type: KIT_HEALTH, targetId: r.unit.id, delta: -3 }]);
    assert.equal(other.ended, false);
});

test('T5d: a unit destroyed inside engine.update respawns exactly `after` seconds of steps later', () => {
    let match = null, killedAt = null, unitId = null;
    const KILL_STEP = 10;
    const killer = { id: 'killer', update(dt, ctx) {
        if (killedAt === null && Math.round(ctx.time * 60) === KILL_STEP) {
            killedAt = KILL_STEP;
            match.engine.effectSystem.apply([{ type: KIT_HEALTH, targetId: unitId, delta: -3 }]);
        }
    } };
    match = createMatch({ map: arena(), seed: 1, makeToken, systems: [killer] });
    const r = match.join({});
    unitId = r.unit.id;
    steps(match, KILL_STEP);
    assert.equal(killedAt, KILL_STEP);
    assert.equal(match.world.getEntity(unitId).state, DESTROYED);
    steps(match, 5 * 60 - 1);
    assert.equal(match.seat(r.token).unit, unitId, 'one step short of 5 s: not back');
    steps(match, 1);
    assert.notEqual(match.seat(r.token).unit, unitId, 'exactly 300 steps after the kill');
});
