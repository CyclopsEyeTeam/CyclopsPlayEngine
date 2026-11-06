// Addendum A: news and events in a seat's look() — the "return feel" of a match.
// news: the last 6 kit say lines with game time. events: the last 8 happenings
// this seat may know (its own unit's hits and falls, things in its view, team
// stock), as names and numbers only, never coordinates. Events never feed the sim.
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
const { createMatch, replayMatch } = await E('src/match/Match.js');
const { compileEffects } = await E('src/content/playKit.js');
const { PX_PER_METRE: M } = await E('src/space/spaceScale.js');

const arena = () => JSON.parse(readFileSync(join(FIXTURE, 'game.json'), 'utf8'));
const quiet = (edit = () => {}) => { const map = arena(); map.kit.start = []; edit(map); return map; };
const steps = (match, n) => { for (let i = 0; i < n; i++) match.stepOnce(); };
const place = (match, kind, m, id) => match.engine.effectSystem.apply([{ type: 'spawnEntity', factory: () => match.makeThing(kind, { x: m.x * M, y: m.y * M }, id) }]);
const thing = (view, name) => [...view.units, ...view.scenery].find((t) => t.name === name);
const hit = (match, id, delta) => match.engine.effectSystem.apply([{ type: 'kitHealth', targetId: id, delta }]);
let tokenN = 0;
const makeToken = () => (++tokenN).toString(16).padStart(16, '0');
const strip = (events) => events.map(({ t, ...rest }) => rest);

function worldKeys(value, path = 'view') {
    const found = [];
    if (!value || typeof value !== 'object') return found;
    const pixelPair = /^view\.(units|scenery)\[\d+\]$/.test(path);
    for (const [k, v] of Object.entries(value)) {
        const at = Array.isArray(value) ? `${path}[${k}]` : `${path}.${k}`;
        if (['x', 'y', 'z'].includes(k) && !(pixelPair && k !== 'z')) found.push(at);
        if (['position', 'transform', 'target', 'point'].includes(k)) found.push(at);
        found.push(...worldKeys(v, at));
    }
    return found;
}

test('news: the kit say lines with game time, the last 6', () => {
    const match = createMatch({ map: arena(), makeToken });
    const a = match.join({ name: 'Ada' });
    const view = match.look(a.token);
    assert.deepEqual(view.news, [{ t: 0, text: 'Wave 1' }]);
    for (let i = 0; i < 8; i++) match.engine.eventBus.emit('kit:say', { text: `line ${i}` });
    const news = match.look(a.token).news;
    assert.equal(news.length, 6);
    assert.deepEqual(news.map((n) => n.text), ['line 2', 'line 3', 'line 4', 'line 5', 'line 6', 'line 7']);
    assert.deepEqual(match.said, news.map((n) => n.text), 'match.said stays the plain lines');
});

test('a seat sees its own hit with the health actually lost; a destroyed walker in view appears', () => {
    const match = createMatch({ map: quiet(), makeToken });
    const a = match.join({ name: 'Ada' });
    place(match, 'walker', { x: 5, y: 4 }, 'near-1');
    const first = match.look(a.token);
    const w = thing(first, 'near-1');
    assert.ok(w, 'the walker is in view');
    assert.deepEqual(strip(first.events), [{ what: 'spawned', whom: 'near-1' }], 'a kit thing spawned in view');
    assert.equal(match.act(a.token, { do: 'click', x: w.x, y: w.y }).lastClick, 'acted');
    steps(match, 30);
    const seen = match.look(a.token).events;
    const last = seen.at(-1);
    assert.deepEqual({ ...last, t: undefined }, { t: undefined, what: 'hit', who: 'you', whom: 'near-1', amount: 1 });
    assert.equal(typeof last.t, 'number');
    assert.equal(last.t, Math.round(last.t * 10) / 10, 'game time rounded to 0.1 s');
    // A second strike destroys it and the arena's fallen routine removes it: it was in view at the last look.
    hit(match, 'near-1', -5);
    assert.equal(match.world.getEntity('near-1'), undefined, 'removed by the fallen routine');
    const after = strip(match.look(a.token).events);
    assert.deepEqual(after.slice(-2), [{ what: 'hit', whom: 'near-1', amount: 1 }, { what: 'destroyed', whom: 'near-1' }]);
    assert.ok(after.length <= 8);
});

test('another seat does not see a hit out of its view', () => {
    // Seat cameras look towards -y (kit ground axis): seat 1 at (4, 4) m has the walker at (4, 11) m behind it;
    // seat 2 at (4, 14) m sees the walker and seat 1's unit ahead of it.
    const map = quiet((m) => {
        m.entities.find((e) => e.id === 'seat-1').position = { x: 4 * M, y: 4 * M };
        m.entities.push({ definition: 'kit:pad', id: 'seat-2', position: { x: 4 * M, y: 14 * M } });
    });
    const match = createMatch({ map, makeToken });
    const a = match.join({ name: 'Ada' });
    const b = match.join({ name: 'Bo' });
    place(match, 'walker', { x: 4, y: 11 }, 'hidden-1');
    assert.equal(thing(match.look(a.token), 'hidden-1'), undefined, 'seat 1 cannot see the walker');
    assert.ok(thing(match.look(b.token), 'hidden-1'), 'seat 2 can');
    match.engine.effectSystem.apply([{ type: 'kitHealth', targetId: 'hidden-1', delta: -1, by: b.unit.id }]);
    assert.deepEqual(strip(match.look(b.token).events).at(-1), { what: 'hit', who: 'you', whom: 'hidden-1', amount: 1 });
    assert.ok(!match.look(a.token).events.some((e) => e.whom === 'hidden-1'), 'seat 1 hears nothing of it');
    assert.ok(!match.look(a.token).events.some((e) => e.whom === b.unit.id), 'nor of seat 2\'s unit, out of its view');
    // Seat 1's own unit taking a hit: 'you' to seat 1; to seat 2, which sees it, it is seat 1's unit by name.
    hit(match, a.unit.id, -1);
    assert.deepEqual(strip(match.look(a.token).events).at(-1), { what: 'hit', whom: 'you', amount: 1 });
    assert.ok(thing(match.look(b.token), a.unit.id), 'seat 2 sees seat 1\'s unit');
    assert.deepEqual(strip(match.look(b.token).events).at(-1), { what: 'hit', whom: a.unit.id, amount: 1 });
});

test('down and back: the seat\'s unit falls and respawns', () => {
    const match = createMatch({ map: quiet(), makeToken });
    const a = match.join({ name: 'Ada' });   // runner: back in 5 s
    match.look(a.token);
    hit(match, a.unit.id, -10);
    const down = strip(match.look(a.token).events);
    assert.deepEqual(down.slice(-3), [{ what: 'hit', whom: 'you', amount: 3 }, { what: 'destroyed', whom: 'you' }, { what: 'down' }]);
    steps(match, 5 * 60);
    const back = strip(match.look(a.token).events);
    assert.deepEqual(back.at(-1), { what: 'back' });
    assert.ok(!back.some((e) => e.what === 'spawned' && e.whom === match.seat(a.token).unit), 'its own new unit is "back", not "spawned"');
});

test('healed, team stock, and the last 8 only', () => {
    const map = quiet((m) => { m.kit.stock = { gold: { start: 0, label: 'Gold' } }; });
    const match = createMatch({ map, makeToken });
    const a = match.join({ name: 'Ada' });
    hit(match, a.unit.id, -2);
    hit(match, a.unit.id, 1);
    match.engine.effectSystem.apply(compileEffects([{ gain: 'gold', amount: 4 }], { actor: match.runtime.actor, world: match.world, kit: match.kit, runtime: match.runtime }));
    assert.deepEqual(strip(match.look(a.token).events), [
        { what: 'hit', whom: 'you', amount: 2 }, { what: 'healed', whom: 'you', amount: 1 }, { what: 'stock', whom: 'Gold', amount: 4 },
    ]);
    for (let i = 0; i < 10; i++) hit(match, a.unit.id, i % 2 ? -1 : 1);
    const many = match.look(a.token).events;
    assert.equal(many.length, 8);
    assert.ok(many.every((e, i) => i === 0 || e.t >= many[i - 1].t), 'newest last');
});

test('a tower\'s hit on a walker in view names the tower, and by: you when the seat built it', () => {
    const map = quiet();
    map.kit.kinds.spot = { label: 'Build spot', size: { w: 1, d: 1, h: 0.2 }, color: '#555555' };
    map.kit.kinds.tower = { label: 'Tower', size: { w: 1, d: 1, h: 3 }, solid: true, color: '#999999', guards: { at: 'foe', range: 5, every: 0.5, damage: 1 } };
    map.kit.verbs.push({ id: 'build', label: 'build tower', on: 'spot', range: 3, do: [{ spawn: 'tower', at: '@target', id: 'tower-built' }, { remove: '@target' }] });
    map.entities.push({ definition: 'kit:spot', id: 'spot-1', position: { x: 5 * M, y: 4 * M } });
    const match = createMatch({ map, makeToken });
    const a = match.join({ name: 'Ada' });
    const spot = thing(match.look(a.token), 'spot-1');
    assert.equal(match.act(a.token, { do: 'click', x: spot.x, y: spot.y }).lastClick, 'acted');
    for (let i = 0; i < 60 && !match.world.getEntity('tower-built'); i++) match.stepOnce();
    place(match, 'walker', { x: 6, y: 4 }, 'walker-t');
    assert.ok(thing(match.look(a.token), 'walker-t'), 'the walker is in view');
    steps(match, 40);
    const events = strip(match.look(a.token).events);
    assert.ok(events.some((e) => e.what === 'spawned' && e.whom === 'tower-built'), JSON.stringify(events));
    assert.deepEqual(events.find((e) => e.what === 'hit'), { what: 'hit', who: 'tower-built', whom: 'walker-t', amount: 1, by: 'you' });
});

test('a new seat in a freed slot starts with no events; look carries no coordinates', () => {
    const match = createMatch({ map: arena(), makeToken });
    const a = match.join({ name: 'Ada' });
    place(match, 'walker', { x: 5, y: 4 }, 'near-1');
    hit(match, a.unit.id, -1);
    const view = match.look(a.token);
    assert.ok(view.events.length >= 2);
    assert.ok(view.news.length >= 1);
    assert.deepEqual(worldKeys(view), [], 'events and news are names and numbers only');
    match.join({ name: 'Bo' });   // keeps the match going while seat 1 leaves
    match.leave(a.token);
    const c = match.join({ name: 'Cy' });
    assert.equal(c.seat, 1, 'the slot is reused');
    const fresh = match.look(c.token).events;
    assert.ok(!fresh.some((e) => e.whom === 'you' && e.what === 'hit'), 'none of seat 1\'s old events');
    assert.ok(!fresh.some((e) => e.whom === 'near-1'), 'nothing from before the join');
});

test('looking changes nothing: a played match replays identically, looked at or not', () => {
    const play = (looks) => {
        const match = createMatch({ map: arena(), seed: 5, makeToken });
        const { token } = match.join({ name: 'Ada' });
        for (let i = 0; i < 20 && !match.result(); i++) { if (looks) match.look(token); match.act(token, { do: 'wait', ms: 10000 }); }
        return match;
    };
    const looked = play(true);
    const plain = play(false);
    assert.equal(JSON.stringify(looked.result()), JSON.stringify(plain.result()));
    const replay = replayMatch(JSON.parse(JSON.stringify(looked.log())), { map: arena() });
    assert.equal(replay.same, true, replay.why);
});

test('a routine or `when` hit names its subject: the walker that struck the beacon', () => {
    const match = createMatch({ map: quiet(), makeToken });
    const a = match.join({ name: 'Ada' });
    place(match, 'walker', { x: 8, y: 7 }, 'walker-s');
    assert.ok(thing(match.look(a.token), 'beacon'), 'the seat sees the beacon');
    // The arena's `when` STRIKING → routine `hit`: damage the beacon 2, remove @target.
    match.engine.effectSystem.apply([{ type: 'changeEntityState', targetId: 'walker-s', state: 'STRIKING' }]);
    assert.equal(match.world.getEntity('beacon').components.health.current, 18);
    const events = strip(match.look(a.token).events);
    assert.deepEqual(events.find((e) => e.what === 'hit'), { what: 'hit', who: 'walker-s', whom: 'beacon', amount: 2 });
    // An effect with no subject (as the kit's start) names no who.
    match.engine.effectSystem.apply(compileEffects([{ damage: 'beacon', amount: 1 }], { actor: match.runtime.actor, target: null, world: match.world, kit: match.kit, runtime: match.runtime }));
    assert.deepEqual(strip(match.look(a.token).events).at(-1), { what: 'hit', whom: 'beacon', amount: 1 });
});
