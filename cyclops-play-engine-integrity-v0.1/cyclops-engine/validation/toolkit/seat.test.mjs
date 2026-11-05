// G4, ruling 8: seat views and seat actions through Play Engine intents.
// A seat sees what its own camera shows (screen pixels, names, health
// fractions, verb labels, HUD) and acts only through clicks and keys that
// become intents on its own unit.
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
const { createMatch } = await E('src/match/Match.js');
const { SEAT_RECT, seatDuration } = await E('src/match/seatView.js');
const { PX_PER_METRE: M } = await E('src/space/spaceScale.js');
const { default: fixtureHud } = await import(join(FIXTURE, 'hud.js'));

const arena = () => JSON.parse(readFileSync(join(FIXTURE, 'game.json'), 'utf8'));
/** The arena with no waves and no timed win: only what a test places moves. */
const quiet = (edit = () => {}) => { const map = arena(); map.kit.start = []; edit(map); return map; };
const steps = (match, n) => { for (let i = 0; i < n; i++) match.stepOnce(); };
const place = (match, kind, m, id) => match.engine.effectSystem.apply([{ type: 'spawnEntity', factory: () => match.makeThing(kind, { x: m.x * M, y: m.y * M }, id) }]);
const thing = (view, name) => [...view.units, ...view.scenery].find((t) => t.name === name);
let tokenN = 0;
const makeToken = () => (++tokenN).toString(16).padStart(16, '0');

// Seat 1 at (4, 12) m with a 2.8 m wall at z 8.8 m, between its camera and a walker at (4, 8) m.
const walled = (wall = true) => quiet((map) => {
    map.entities.find((e) => e.id === 'seat-1').position = { x: 4 * M, y: 12 * M };
    if (wall) map.space.room.solids.push({ id: 'screen-wall', kind: 'box', transform: { position: { x: 4, y: 1.4, z: 8.8 }, yaw: 0, scale: 1 }, size: { x: 3, y: 2.8, z: 0.4 }, surfaceId: 'wall-plaster' });
});

/** Every x / y / z key in a look() result that is not a thing's screen pixel. */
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

test('look lists only visible things with verb, health fraction, hud; no world coordinates', () => {
    const open = createMatch({ map: walled(false), hud: fixtureHud, makeToken });
    const o = open.join({ name: 'Ada' });
    place(open, 'walker', { x: 4, y: 8 }, 'walker-a');
    const seen = open.look(o.token);
    const w = thing(seen, 'walker-a');
    assert.ok(w, 'with no wall the walker is in view');

    const match = createMatch({ map: walled(), hud: fixtureHud, makeToken });
    const a = match.join({ name: 'Ada' });
    place(match, 'walker', { x: 4, y: 8 }, 'walker-a');
    place(match, 'walker', { x: 6, y: 11 }, 'walker-b');
    const view = match.look(a.token);
    assert.equal(thing(view, 'walker-a'), undefined, 'a walker behind the wall is not listed');
    const b = thing(view, 'walker-b');
    assert.ok(b, 'a walker in plain sight is listed');
    assert.equal(b.verb, 'strike');
    assert.equal(b.available, true);
    assert.equal(b.reason, null);
    assert.equal(b.health, 1);
    assert.equal(b.label, 'Walker');
    assert.equal(view.you, a.unit.id);
    const me = thing(view, a.unit.id);
    assert.ok(me && me.selected, 'the seat sees its own unit, selected');
    assert.equal(me.verb, null);
    assert.deepEqual(view.view, { width: SEAT_RECT.width, height: SEAT_RECT.height });
    assert.deepEqual(view.hud, match.hudValues());
    assert.equal(view.lastClick, null);
    assert.equal(view.out, false);
    assert.equal(view.ended, false);
    assert.equal(view.result, null);
    assert.deepEqual(worldKeys(view), [], 'screen pixels only');
    assert.equal(match.world.getEntity('player'), undefined, 'a match has no map player: the seats\' units are its players');
    assert.ok(!view.units.some((u) => u.name === 'player'));
    for (const t of [...view.units, ...view.scenery]) {
        assert.ok(t.x >= 0 && t.x < 960 && t.y >= 0 && t.y < 600, `${t.name} is on screen`);
    }
    // Health is a fraction rounded to 0.05.
    match.engine.effectSystem.apply([{ type: 'kitHealth', targetId: 'walker-b', delta: -1 }]);
    assert.equal(thing(match.look(a.token), 'walker-b').health, 0.5);
    assert.equal(match.look('ffffffffffffffff'), null, 'an unknown token sees nothing');
});

test('click a visible walker in range attacks it (health drops)', () => {
    const match = createMatch({ map: quiet(), makeToken });
    const a = match.join({ name: 'Ada' });
    place(match, 'walker', { x: 5, y: 4 }, 'near-1');
    const w = thing(match.look(a.token), 'near-1');
    const r = match.act(a.token, { do: 'click', x: w.x, y: w.y });
    assert.deepEqual(r, { ok: true, lastClick: 'acted', duration: 150 });
    assert.equal(match.engine.intentSystem.getIntent(a.unit.id).type, 'interact');
    steps(match, 30);
    assert.equal(match.world.getEntity('near-1').components.health.current, 1);
    assert.equal(match.seat(a.token).damageDealt, 1);
    assert.equal(match.seat(a.token).actions, 1, 'act counts the action');
    assert.equal(match.look(a.token).lastClick, 'acted');
});

test('click a walker out of range walks into range then attacks', () => {
    const match = createMatch({ map: quiet(), makeToken });
    const a = match.join({ name: 'Ada' });
    place(match, 'walker', { x: 9, y: 4 }, 'far-1');
    const w = thing(match.look(a.token), 'far-1');
    assert.ok(w, 'the far walker is in view');
    assert.equal(match.act(a.token, { do: 'click', x: w.x, y: w.y }).lastClick, 'acted');
    const unit = match.world.getEntity(a.unit.id);
    const start = { ...unit.position };
    steps(match, 10);
    assert.equal(match.world.getEntity('far-1').components.health.current, 2, 'not yet: still walking');
    assert.ok(unit.position.x > start.x + 0.5 * M, 'the unit walks towards it');
    steps(match, 170);
    assert.equal(match.world.getEntity('far-1').components.health.current, 1, 'struck once in range');
    assert.ok(Math.hypot(unit.position.x - 9 * M, unit.position.y - 4 * M) <= 2 * M + 1e-6, 'within the verb range');
});

test('a walker out of reach reports out-of-reach', () => {
    const match = createMatch({ map: quiet(), makeToken });
    const a = match.join({ name: 'Ada' });
    place(match, 'walker', { x: 9, y: 4 }, 'far-1');
    const w = thing(match.look(a.token), 'far-1');
    match.act(a.token, { do: 'click', x: w.x, y: w.y });
    // The World gives up the approach (as ActionSystem does when the unit cannot get there).
    match.engine.eventBus.emit('action:failed', { actorId: a.unit.id, targetId: 'far-1', reason: 'could not reach target' });
    assert.equal(match.look(a.token).lastClick, 'out-of-reach');
});

test('click a walker hidden behind a solid does nothing', () => {
    const open = createMatch({ map: walled(false), makeToken });
    const o = open.join({ name: 'Ada' });
    place(open, 'walker', { x: 4, y: 8 }, 'walker-a');
    const at = thing(open.look(o.token), 'walker-a');
    assert.ok(at, 'control: without the wall the walker shows at this pixel');

    const match = createMatch({ map: walled(), makeToken });
    const a = match.join({ name: 'Ada' });
    place(match, 'walker', { x: 4, y: 8 }, 'walker-a');
    const r = match.act(a.token, { do: 'click', x: at.x, y: at.y });
    assert.equal(r.ok, true);
    assert.equal(r.lastClick, 'nothing');
    assert.equal(match.engine.intentSystem.getIntent(a.unit.id), null, 'no intent reaches the unit');
    steps(match, 120);
    assert.equal(match.world.getEntity('walker-a').components.health.current, 2);
    // A click outside the view is refused, never cast.
    assert.deepEqual(match.act(a.token, { do: 'click', x: 960, y: 10 }), { ok: false, reason: 'outside the view', duration: 150 });
});

test('a seat cannot command another seat\'s unit', () => {
    const match = createMatch({ map: quiet(), makeToken });
    const a = match.join({ name: 'Ada' });
    const b = match.join({ name: 'Bo', unit: 'guard' });
    // Stepped clock (Task 7): seat 1 hands in a long wait, so each of seat 2's acts runs its 0.15 s.
    assert.equal(match.act(a.token, { do: 'wait', ms: 10000 }).ok, true);
    const other = thing(match.look(b.token), a.unit.id);
    assert.ok(other, 'seat 2 sees seat 1\'s unit');
    assert.equal(other.verb, null);
    const before = match.engine.intentSystem.getIntent(a.unit.id);
    const r = match.act(b.token, { do: 'click', x: other.x, y: other.y });
    assert.ok(!['selected', 'moved'].includes(r.lastClick), `lastClick ${r.lastClick}`);
    assert.equal(r.lastClick, 'refused');
    assert.match(r.reason, /only its own unit/);
    assert.equal(match.engine.intentSystem.getIntent(a.unit.id), before, 'the other unit\'s intent is unchanged');
    // A click on its own unit selects it; on open ground it moves.
    const mine = thing(match.look(b.token), b.unit.id);
    assert.equal(match.act(b.token, { do: 'click', x: mine.x, y: mine.y }).lastClick, 'selected');
    const moved = match.act(b.token, { do: 'click', x: mine.x + 120, y: mine.y });
    assert.equal(moved.lastClick, 'moved');
    const intent = match.engine.intentSystem.getIntent(b.unit.id);
    assert.equal(intent.type, 'move');
    assert.ok(Number.isFinite(intent.position.x) && Number.isFinite(intent.position.y));
    assert.equal(match.engine.intentSystem.getIntent(a.unit.id), before);
});

test('cooldown shows available:false reason "cooling down" in look', () => {
    const match = createMatch({ map: quiet(), makeToken });
    const a = match.join({ name: 'Ada' });
    place(match, 'walker', { x: 5, y: 4 }, 'near-1');
    const w = thing(match.look(a.token), 'near-1');
    match.act(a.token, { do: 'click', x: w.x, y: w.y });
    steps(match, 20);   // 0.3 s strike: done, 0.5 s cooldown running
    assert.equal(match.world.getEntity('near-1').components.health.current, 1);
    const hot = thing(match.look(a.token), 'near-1');
    assert.equal(hot.verb, 'strike');
    assert.equal(hot.available, false);
    assert.equal(hot.reason, 'cooling down');
    assert.equal(hot.health, 0.5);
    const again = match.act(a.token, { do: 'click', x: hot.x, y: hot.y });
    assert.equal(again.lastClick, 'refused');
    assert.equal(again.reason, 'cooling down');
    steps(match, 31);
    assert.equal(thing(match.look(a.token), 'near-1').available, true);
});

test('orbit, zoom, press and wait; durations; refusals', () => {
    const match = createMatch({ map: quiet(), makeToken });
    const a = match.join({ name: 'Ada' });
    place(match, 'walker', { x: 5, y: 4 }, 'near-1');
    const before = thing(match.look(a.token), 'near-1');
    assert.deepEqual(match.act(a.token, { do: 'orbit', dx: 120, dy: 0 }), { ok: true, duration: 150 });
    const after = thing(match.look(a.token), 'near-1');
    assert.ok(after && (after.x !== before.x || after.y !== before.y), 'orbiting moves the view');
    assert.equal(match.act(a.token, { do: 'zoom', steps: 2 }).ok, true);
    assert.equal(match.act(a.token, { do: 'zoom', steps: 'far' }).ok, false);
    assert.equal(match.act(a.token, { do: 'orbit', dx: 900, dy: 0 }).reason, 'outside the view');

    const ground = thing(match.look(a.token), a.unit.id);
    match.act(a.token, { do: 'click', x: ground.x + 100, y: ground.y });
    assert.deepEqual(match.act(a.token, { do: 'press', code: 'Escape' }), { ok: true, duration: 150 });
    assert.equal(match.engine.intentSystem.getIntent(a.unit.id).type, 'cancel');
    assert.equal(match.act(a.token, { do: 'press', code: 'KeyH' }).ok, true);
    assert.match(match.act(a.token, { do: 'press', code: 'KeyW' }).reason, /Escape/);

    assert.deepEqual(match.act(a.token, { do: 'wait', ms: 40 }), { ok: true, duration: 150 });
    assert.equal(match.act(a.token, { do: 'wait', ms: 2500 }).duration, 2500);
    assert.equal(match.act(a.token, { do: 'wait', ms: 60000 }).duration, 10000);
    assert.equal(seatDuration({ do: 'wait', ms: 99999 }), 10000);
    assert.equal(match.act(a.token, { do: 'dance' }).ok, false);
    assert.equal(match.act(a.token, null).ok, false);
    assert.match(match.act('0000000000000bad', { do: 'wait', ms: 1 }).reason, /seat/);
    const counted = match.seat(a.token).actions;
    assert.equal(counted, 8, 'every accepted act counts once, refusals do not');

    // An out seat may still watch; it cannot click.
    match.engine.effectSystem.apply([{ type: 'kitHealth', targetId: a.unit.id, delta: -3 }]);
    const b = match.join({ name: 'Bo', unit: 'guard' });
    match.engine.effectSystem.apply([{ type: 'kitHealth', targetId: b.unit.id, delta: -8 }]);
    assert.equal(match.look(b.token).out, true);
    assert.match(match.act(b.token, { do: 'click', x: 10, y: 10 }).reason, /out/);
    assert.equal(match.act(b.token, { do: 'orbit', dx: 10, dy: 0 }).ok, true);
});

test('T6b: clicking a walker that walks past chases it into range and strikes', () => {
    const match = createMatch({ map: quiet(), makeToken });
    const a = match.join({ name: 'Ada' });
    // A walker 4 m east of the unit walking north-east, away and across (1.5 m/s).
    const walker = match.makeThing('walker', { x: 8 * M, y: 4 * M }, 'passer');
    walker.components.movement = { speed: match.kit.kinds.walker.speed, target: { x: 14 * M, y: 1.5 * M }, arrivalRadius: 2 };
    match.engine.effectSystem.apply([{ type: 'spawnEntity', factory: () => walker }]);
    steps(match, 2);
    const w = thing(match.look(a.token), 'passer');
    assert.ok(w && w.moving, 'the walker is walking, in view');
    assert.equal(match.act(a.token, { do: 'click', x: w.x, y: w.y }).lastClick, 'acted');
    const failed = [];
    match.engine.eventBus.on('action:failed', (p) => failed.push(p.reason));
    steps(match, 8 * 60);
    assert.deepEqual(failed, [], 'the approach never gave up');
    assert.equal(match.world.getEntity('passer').components.health.current, 1, 'the unit caught up and struck');
    assert.equal(match.look(a.token).lastClick, 'acted', 'never out-of-reach');
});

test('a picked thing with no verb does not move the unit to the floor behind it', () => {
    const match = createMatch({ map: quiet(), makeToken });
    const a = match.join({ name: 'Ada' });
    const beacon = thing(match.look(a.token), 'beacon');
    assert.ok(beacon && beacon.verb === null, 'the beacon is in view with no verb');
    const r = match.act(a.token, { do: 'click', x: beacon.x, y: beacon.y });
    assert.equal(r.lastClick, 'nothing');
    assert.equal(match.engine.intentSystem.getIntent(a.unit.id), null);
    // A non-solid box (the seat pad, under the unit's feet is excluded): placed apart, click it, nothing.
    place(match, 'pad', { x: 6, y: 5 }, 'pad-2');
    const pad = thing(match.look(a.token), 'pad-2');
    assert.ok(pad, 'a non-solid pad is in view');
    assert.equal(match.act(a.token, { do: 'click', x: pad.x, y: pad.y }).lastClick, 'nothing');
});
