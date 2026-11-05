// Final whole-branch review fixes (items 1, 2, 3, 5, 6): a downed seat unit does nothing until it is
// back; @actor in a tile kit's start stays allowed; a destroyed target refuses only verbs that hurt or
// heal it; game systems get one cached stream per name; spawned ids are per World, not per process.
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
const { checkKit, registerKitKinds, registerKitVerbs, KIT_HEALTH, DESTROYED } = await E('src/content/playKit.js');
const { Engine } = await E('src/engine/Engine.js');
const { World } = await E('src/world/World.js');
const { PX_PER_METRE: M } = await E('src/space/spaceScale.js');

const arena = () => JSON.parse(readFileSync(join(FIXTURE, 'game.json'), 'utf8'));
const quiet = (edit = () => {}) => { const map = arena(); map.kit.start = []; edit(map); return map; };
const place = (match, kind, m, id) => match.engine.effectSystem.apply([{ type: 'spawnEntity', factory: () => match.makeThing(kind, { x: m.x * M, y: m.y * M }, id) }]);
let tokenN = 0;
const makeToken = () => (++tokenN).toString(16).padStart(16, '0');
const kill = (match, id) => match.engine.effectSystem.apply([{ type: KIT_HEALTH, targetId: id, delta: -1000 }]);
/** Click the ground until a click moves the unit (screen points round the view). */
function clickGround(match, token) {
    let last;
    for (const [x, y] of [[480, 500], [100, 500], [800, 500], [480, 100], [300, 300]]) {
        last = match.act(token, { do: 'click', x, y });
        if (last.lastClick === 'moved' || !last.ok) return last;
        while (match.seat(token).busyUntil > match.now) match.advance();
    }
    return last;
}
const waitOut = (match, token, ms) => { for (let t = 0; t < ms; t += 150) match.act(token, { do: 'wait', ms: 150 }); };

// ---- item 1: a destroyed seat unit neither moves nor acts until it respawns ----

test('item 1: a downed unit cannot click or press (it is back in N s), waits are allowed, the respawned unit acts', () => {
    const match = createMatch({ map: quiet(), makeToken });
    const s = match.join({ unit: 'runner' });   // respawn after 5 s
    kill(match, s.unit.id);
    const down = match.world.getEntity(s.unit.id);
    assert.equal(down.state, DESTROYED);
    const before = { ...down.position };
    const click = match.act(s.token, { do: 'click', x: 480, y: 500 });
    assert.equal(click.ok, false, 'a click from a downed unit is refused');
    assert.match(click.reason, /^your unit is down; it is back in 5(\.0+)? s$/);
    const press = match.act(s.token, { do: 'press', code: 'Escape' });
    assert.equal(press.ok, false);
    assert.match(press.reason, /^your unit is down/);
    const wait = match.act(s.token, { do: 'wait', ms: 1000 });
    assert.equal(wait.ok, true, 'a wait is allowed');
    assert.match(match.act(s.token, { do: 'click', x: 480, y: 500 }).reason, /back in 4(\.0+)? s$/, 'the time left counts down');
    assert.deepEqual(match.world.getEntity(s.unit.id).position, before, 'the downed unit did not move');
    waitOut(match, s.token, 4200);
    const back = match.seat(s.token).unit;
    assert.notEqual(back, s.unit.id, 'the seat has a fresh unit');
    assert.equal(clickGround(match, s.token).lastClick, 'moved', 'the respawned unit moves again');
});

test('item 1: a unit downed mid-walk stops where it fell', () => {
    const match = createMatch({ map: quiet(), makeToken });
    const s = match.join({ unit: 'runner' });
    assert.equal(clickGround(match, s.token).lastClick, 'moved');
    const unit = match.world.getEntity(s.unit.id);
    kill(match, s.unit.id);
    const at = { ...unit.position };
    match.act(s.token, { do: 'wait', ms: 1000 });
    assert.deepEqual(unit.position, at, 'a destroyed unit does not walk on');
});

test('item 1: a kit verb is unavailable to a destroyed actor, and one completing after its actor fell does nothing', () => {
    const match = createMatch({ map: quiet(), makeToken });
    const s = match.join({ unit: 'runner' });
    const unit = match.world.getEntity(s.unit.id);
    place(match, 'walker', { x: unit.position.x / M + 1, y: unit.position.y / M }, 'walker-a');
    const walker = match.world.getEntity('walker-a');
    const def = match.engine.interactionSystem.getDefinition('kit:strike');
    const ctx = { actor: unit, target: walker, world: match.world };
    assert.equal(def.getAvailability(ctx).ok, true);
    // Start the strike (0.3 s), then fall before it completes.
    match.engine.intentSystem.setIntent(unit.id, { type: 'interact', targetId: 'walker-a', interactionId: 'kit:strike' });
    match.stepOnce();
    assert.equal(match.engine.actionSystem.currentActions.has(unit.id), true, 'the strike is under way');
    kill(match, unit.id);
    const avail = def.getAvailability(ctx);
    assert.equal(avail.ok, false);
    assert.deepEqual(avail.failures, ['you are down']);
    assert.deepEqual(def.getEffects(ctx), [], 'no effects from a destroyed actor');
    for (let i = 0; i < 60; i++) match.stepOnce();
    assert.equal(walker.components.health.current, 2, 'the walker took no damage');
});

// ---- item 2: @actor in a tile kit's start or routines checks clean, as on main ----

const actorKit = () => ({ kinds: { gob: { speed: 40 }, bell: {} }, verbs: [{ id: 'ring', on: 'bell', do: [{ say: 'ding' }] }],
    start: [{ spawn: 'gob', at: { x: 10, y: 10 }, towards: '@actor' }], routines: { r: [{ spawn: 'gob', at: { x: 5, y: 5 }, towards: '@actor' }] } });

test('item 2: a tile kit may use @actor in start and routines (the single player)', () => {
    assert.deepEqual(checkKit(actorKit()).issues, []);
});

test('item 2: a match or geometry kit still refuses @actor outside a verb', () => {
    const asMatch = checkKit(actorKit(), { match: true }).issues;
    assert.ok(asMatch.some((i) => i.startsWith('kit.start[0].towards: @actor only means')), asMatch.join('; '));
    assert.ok(asMatch.some((i) => i.startsWith('kit.routines.r[0].towards: @actor only means')), asMatch.join('; '));
    const withRoster = checkKit({ ...actorKit(), kinds: { gob: { speed: 40 }, bell: {} }, roster: [{ kind: 'gob', benefit: 'goes' }] }).issues;
    assert.ok(withRoster.some((i) => i.includes('@actor only means')), withRoster.join('; '));
});

// ---- item 3: a destroyed target refuses only verbs that damage or heal it ----

function tileVerbs(verbs) {
    const { kit, issues } = checkKit({ kinds: { crate: { health: { max: 3 }, states: { WHOLE: '#888888', DESTROYED: '#222222' } } }, verbs });
    assert.deepEqual(issues, []);
    registerKitKinds(kit);
    const world = new World();
    const engine = new Engine(world);
    registerKitVerbs(engine.interactionSystem, kit);
    const crate = { id: 'crate-1', state: DESTROYED, position: { x: 0, y: 0 }, tags: new Set(['crate']), components: { health: { current: 0, max: 3 } } };
    const actor = { id: 'p', state: 'HERE', position: { x: 0, y: 0 }, tags: new Set(), components: {} };
    return (id) => engine.interactionSystem.getDefinition(`kit:${id}`).getAvailability({ actor, target: crate, world });
}

test('item 3: a verb that damages or heals a destroyed target is refused; a rebuild verb on it still works', () => {
    const avail = tileVerbs([
        { id: 'hit', on: 'crate', do: [{ damage: '@target', amount: 1 }] },
        { id: 'mend', on: 'crate', do: [{ heal: '@target', amount: 1 }] },
        { id: 'rebuild', on: 'crate', do: [{ set: '@target', state: 'WHOLE' }] },
        { id: 'look', on: 'crate', do: [{ say: 'a broken crate' }] },
    ]);
    assert.deepEqual(avail('hit'), { ok: false, failures: ['it is destroyed'] });
    assert.deepEqual(avail('mend'), { ok: false, failures: ['it is destroyed'] });
    assert.deepEqual(avail('rebuild'), { ok: true, failures: [] }, 'a rebuild verb still works on a destroyed thing');
    assert.deepEqual(avail('look'), { ok: true, failures: [] }, 'a tile verb that does not hurt it is unchanged');
});

// ---- item 5: ctx.rng streams are cached per engine ----

test('item 5: an engine without injected streams gives game systems one cached stream per name', () => {
    const engine = new Engine(new World());
    const seen = [];
    engine.addSystem({ id: 'roll', update: (dt, ctx) => seen.push(ctx.rng('dice')()) });
    engine.update(1 / 60);
    engine.update(1 / 60);
    assert.equal(seen.length, 2);
    assert.notEqual(seen[0], seen[1], 'two calls in successive steps give different values');
    const again = new Engine(new World());
    const first = [];
    again.addSystem({ id: 'roll', update: (dt, ctx) => first.push(ctx.rng('dice')()) });
    again.update(1 / 60);
    assert.equal(first[0], seen[0], 'a fresh engine starts its stream from the beginning');
});

test('item 5: a match keeps its own seeded streams', () => {
    const map = quiet();
    const values = [];
    const match = createMatch({ map, seed: 7, makeToken, systems: [{ id: 'roll', update: (dt, ctx) => values.push(ctx.rng('dice')()) }] });
    match.stepOnce(); match.stepOnce();
    const other = [];
    const again = createMatch({ map: quiet(), seed: 7, makeToken, systems: [{ id: 'roll', update: (dt, ctx) => other.push(ctx.rng('dice')()) }] });
    again.stepOnce(); again.stepOnce();
    assert.notEqual(values[0], values[1]);
    assert.deepEqual(values, other, 'same seed, same streams');
});

// ---- item 6: spawned ids are per World, so a second match in one process names its spawns the same ----

test('item 6: two matches in one process with the same seed spawn the same ids', () => {
    const run = () => {
        const match = createMatch({ map: arena(), seed: 5, makeToken });
        match.join({ unit: 'runner' });
        for (let i = 0; i < 4 * 60; i++) match.stepOnce();
        return [...match.world.allEntities()].map((e) => e.id).filter((id) => id.startsWith('walker-')).sort();
    };
    const a = run(), b = run();
    assert.ok(a.length > 0, 'the wave spawned walkers');
    assert.deepEqual(b, a);
});
