// Addendum C: built-in guards — a kind field `guards: { at, range, every, damage }` makes towers without code.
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
const { checkKit, registerKitKinds, registerKitEffects, makeKitRuntime, makeKitGuardSystem, compileEffects, KIT_EVENTS, DESTROYED } = await E('src/content/playKit.js');
const { getEntityDefinition } = await E('src/content/ContentRegistry.js');
await E('src/content/entities.js');
const { World } = await E('src/world/World.js');
const { Engine } = await E('src/engine/Engine.js');
const { createMatch, replayMatch } = await E('src/match/Match.js');
const { PX_PER_METRE: M } = await E('src/space/spaceScale.js');

const STEP = 1 / 60;

// ---- checking ----------------------------------------------------------------------------

const TILE = () => ({
    title: 'Guards',
    kinds: {
        tower: { color: '#888888', health: { max: 3 }, guards: { at: 'foe', range: 100, every: 1, damage: 1 } },
        walker: { color: '#33aa33', health: { max: 3 }, tags: ['foe'] },
    },
    verbs: [{ id: 'poke', on: 'walker', do: [{ say: 'poke' }] }],
});
const GEO = () => {
    const raw = TILE();
    for (const k of Object.values(raw.kinds)) k.size = { w: 1, d: 1, h: 1 };
    raw.kinds.tower.guards.range = 4;
    return raw;
};

test('checkKit accepts guards: metres on geometry kits (stored as px), px on tile kits', () => {
    const tile = checkKit(TILE());
    assert.deepEqual(tile.issues, []);
    assert.deepEqual(tile.kit.kinds.tower.guards, { at: 'foe', range: 100, every: 1, damage: 1 });
    assert.equal('guards' in tile.kit.kinds.walker, false, 'a kind without guards is unchanged');
    const geo = checkKit(GEO(), { space: 'geometry' });
    assert.deepEqual(geo.issues, [], 'guards is on the strict geometry kind field list');
    assert.deepEqual(geo.kit.kinds.tower.guards, { at: 'foe', range: 4 * M, every: 1, damage: 1 });
    // `at` may be a kind's own name (every kind carries its name as a tag).
    const byName = TILE(); byName.kinds.tower.guards.at = 'walker';
    assert.deepEqual(checkKit(byName).issues, []);
});

test('checkKit refuses bad guards with reasons', () => {
    const bad = (mutate, re, { geo = false } = {}) => {
        const raw = geo ? GEO() : TILE();
        mutate(raw.kinds.tower, raw);
        const issues = checkKit(raw, geo ? { space: 'geometry' } : {}).issues;
        assert.ok(issues.some((m) => re.test(m)), `${re}: ${issues}`);
    };
    bad((t) => { t.guards = 'foe'; }, /kit\.kinds\.tower\.guards: \{ at: tag, range, every, damage \}/);
    bad((t) => { t.guards = []; }, /kit\.kinds\.tower\.guards: \{ at: tag/);
    bad((t) => { t.guards.at = 'nobody'; }, /kit\.kinds\.tower\.guards\.at: "nobody" is not a tag any kind carries/);
    bad((t) => { t.guards.at = 7; }, /kit\.kinds\.tower\.guards\.at: a tag/);
    bad((t) => { delete t.guards.at; }, /kit\.kinds\.tower\.guards\.at: a tag/);
    bad((t) => { t.guards.range = 15; }, /kit\.kinds\.tower\.guards\.range: 16 to 960 px/);
    bad((t) => { t.guards.range = 961; }, /guards\.range: 16 to 960 px/);
    bad((t) => { t.guards.range = 0.4; }, /kit\.kinds\.tower\.guards\.range: 0\.5 to 30 metres/, { geo: true });
    bad((t) => { t.guards.range = 31; }, /guards\.range: 0\.5 to 30 metres/, { geo: true });
    bad((t) => { t.guards.every = 0.1; }, /kit\.kinds\.tower\.guards\.every: 0\.2 to 60 seconds/);
    bad((t) => { t.guards.every = 61; }, /guards\.every: 0\.2 to 60 seconds/);
    bad((t) => { delete t.guards.every; }, /guards\.every/);
    bad((t) => { t.guards.damage = 0; }, /kit\.kinds\.tower\.guards\.damage: a whole number, 1 to 10000/);
    bad((t) => { t.guards.damage = 1.5; }, /guards\.damage: a whole number/);
    bad((t) => { t.guards.damage = 10001; }, /guards\.damage: a whole number/);
    bad((t) => { t.guards.aim = 'up'; }, /kit\.kinds\.tower\.guards: unknown field "aim"/);
    bad((t) => { t.guards.aim = 'up'; }, /kit\.kinds\.tower\.guards: unknown field "aim"/, { geo: true });
    // One reason per fault, and a kit with any is refused whole.
    const raw = TILE(); raw.kinds.tower.guards.damage = 0;
    assert.deepEqual(checkKit(raw), { kit: null, issues: ['kit.kinds.tower.guards.damage: a whole number, 1 to 10000'] });
});

// ---- the system, on a tile World ------------------------------------------------------------

function build(raw = TILE(), place = (spawn) => { spawn('tower', 'tower-1', 0, 0); spawn('walker', 'walker-1', 50, 0); }) {
    const { kit, issues } = checkKit(raw);
    assert.deepEqual(issues, []);
    registerKitKinds(kit);
    const world = new World();
    const engine = new Engine(world);
    const spawn = (kind, id, x = 0, y = 0) => world.spawnEntity(getEntityDefinition(`kit:${kind}`).create({ x, y }, id));
    place(spawn);
    const runtime = makeKitRuntime(kit, { world, actor: { id: null, position: { x: 0, y: 0 } } });
    registerKitEffects(engine.effectSystem);
    const system = makeKitGuardSystem(kit, { runtime });
    engine.addSystem(system);
    const hits = [];
    const destroyed = [];
    const original = engine.effectSystem.handlers.get('kitHealth');
    engine.effectSystem.register('kitHealth', (effect) => { hits.push({ step: t.step, ...effect }); original(effect); });
    engine.eventBus.on(KIT_EVENTS.destroyed, (p) => destroyed.push({ step: t.step, ...p }));
    const t = { kit, world, engine, runtime, system, hits, destroyed, spawn, step: 0 };
    t.run = (n) => { for (let i = 0; i < n; i++) { t.step++; engine.update(STEP); } };
    return t;
}
const hp = (t, id) => t.world.getEntity(id).components.health.current;

test('makeKitGuardSystem is a G1 system with id kit-guards', () => {
    const t = build();
    assert.equal(t.system.id, 'kit-guards');
    assert.equal(typeof t.system.update, 'function');
});

test('a tower kills a walker in range at its cadence (exact steps), once', () => {
    const t = build();
    t.run(59);
    assert.equal(hp(t, 'walker-1'), 3, 'no shot before `every` has passed since it appeared');
    t.run(1);
    assert.equal(hp(t, 'walker-1'), 2);
    t.run(200);
    assert.deepEqual(t.hits.map((h) => [h.step, h.targetId, h.delta]), [[60, 'walker-1', -1], [120, 'walker-1', -1], [180, 'walker-1', -1]]);
    assert.equal(t.world.getEntity('walker-1').state, DESTROYED);
    assert.deepEqual(t.destroyed, [{ step: 180, id: 'walker-1', kind: 'walker' }], 'kit:destroyed fires exactly once');
    assert.equal(hp(t, 'tower-1'), 3, 'a guard never hits itself');
});

test('a walker out of range is untouched; one that walks into range is shot once the cooldown is ready', () => {
    const t = build(TILE(), (spawn) => { spawn('tower', 'tower-1', 0, 0); spawn('walker', 'far-1', 101, 0); });
    t.run(150);
    assert.equal(hp(t, 'far-1'), 3);
    assert.deepEqual(t.hits, []);
    t.world.getEntity('far-1').position.x = 100;   // exactly at range counts as in range
    t.run(1);
    assert.deepEqual(t.hits.map((h) => h.step), [151], 'no target: the guard waits ready, and fires on the first step one is in range');
    t.run(59);
    assert.equal(t.hits.length, 1);
    t.run(1);
    assert.deepEqual(t.hits.map((h) => h.step), [151, 211]);
});

test('a destroyed tower stops guarding', () => {
    const t = build();
    t.run(90);
    assert.equal(hp(t, 'walker-1'), 2);
    t.engine.effectSystem.apply([{ type: 'kitHealth', targetId: 'tower-1', delta: -3 }]);
    assert.equal(t.world.getEntity('tower-1').state, DESTROYED);
    t.run(300);
    assert.equal(hp(t, 'walker-1'), 2, 'no shots after the tower fell');
    t.engine.effectSystem.apply([{ type: 'removeEntity', targetId: 'tower-1' }]);
    t.run(10);
    assert.equal(hp(t, 'walker-1'), 2, 'a removed tower fires nothing');
});

test('nearest in range wins, ties by id; destroyed things are skipped; guards fire in id order', () => {
    // Equal distance: the lower id is hit first.
    const tie = build(TILE(), (spawn) => { spawn('tower', 'tower-1', 0, 0); spawn('walker', 'walker-b', 30, 0); spawn('walker', 'walker-a', 0, 30); });
    tie.run(60);
    assert.deepEqual(tie.hits.map((h) => h.targetId), ['walker-a']);
    // Nearer beats a lower id.
    const near = build(TILE(), (spawn) => { spawn('tower', 'tower-1', 0, 0); spawn('walker', 'walker-a', 40, 0); spawn('walker', 'walker-z', 20, 0); });
    near.run(60);
    assert.deepEqual(near.hits.map((h) => h.targetId), ['walker-z']);
    // Two towers on the same step, in id order: tower-a's shot destroys walker-1, so tower-b takes walker-2.
    const raw = TILE(); raw.kinds.tower.guards.damage = 3;
    const pair = build(raw, (spawn) => { spawn('tower', 'tower-b', 0, 0); spawn('tower', 'tower-a', 0, 0); spawn('walker', 'walker-1', 10, 0); spawn('walker', 'walker-2', 20, 0); });
    pair.run(60);
    assert.deepEqual(pair.hits.map((h) => [h.step, h.targetId]), [[60, 'walker-1'], [60, 'walker-2']]);
    assert.equal(pair.world.getEntity('walker-2').state, DESTROYED);
});

test('a thing spawned later waits `every` from when it appeared; its hits go through the kit damage effect', () => {
    const raw = TILE(); raw.routines = { fallen: [{ say: 'down' }] }; raw.when = [{ tag: 'walker', state: 'DESTROYED', run: 'fallen' }];
    const t = build(raw, (spawn) => spawn('walker', 'walker-1', 50, 0));
    const said = [];
    t.engine.eventBus.on(KIT_EVENTS.say, (p) => said.push(p.text));
    t.engine.eventBus.on('entity:stateChanged', ({ entityId, next }) => { const out = t.runtime.react(t.world.getEntity(entityId), next); if (out.length) t.engine.effectSystem.apply(out); });
    t.run(30);
    t.engine.effectSystem.apply(compileEffects([{ spawn: 'tower', at: { x: 0, y: 0 }, id: 'tower-late' }], { actor: t.runtime.actor, world: t.world, kit: t.kit, runtime: t.runtime }));
    t.run(59);
    assert.deepEqual(t.hits, [], 'appeared during step 30 (between steps): ready 60 steps later');
    t.run(1);
    assert.deepEqual(t.hits.map((h) => h.step), [90]);
    t.run(120);
    assert.deepEqual(said, ['down'], 'the when-reaction to DESTROYED ran');
});

test('guards decide nothing once the game is over', () => {
    let over = false;
    const t = build();
    t.runtime.isOver = () => over;
    over = true;
    t.run(120);
    assert.deepEqual(t.hits, []);
});

// ---- in a match ---------------------------------------------------------------------------

let tokenN = 0;
const makeToken = () => (++tokenN).toString(16).padStart(16, '0');
const arena = () => JSON.parse(readFileSync(join(FIXTURE, 'game.json'), 'utf8'));
/** The arena with a tower beside the beacon that shoots walkers (tag foe). */
const towered = () => {
    const map = arena();
    map.kit.kinds.tower = { label: 'Tower', size: { w: 1, d: 1, h: 3 }, solid: true, color: '#999999', guards: { at: 'foe', range: 5, every: 0.5, damage: 1 } };
    map.entities.push({ definition: 'kit:tower', id: 'tower-1', position: { x: 9 * M, y: 8 * M } });
    return map;
};
const playOut = (map) => {
    const match = createMatch({ map, seed: 3, makeToken });
    const { token } = match.join({ name: 'Ada' });
    for (let i = 0; i < 20 && !match.result(); i++) match.act(token, { do: 'wait', ms: 10000 });
    return match;
};

test('a match registers kit-guards only when a kind has guards', () => {
    const plain = createMatch({ map: arena(), makeToken });
    assert.equal(plain.engine._systems.some((s) => s.id === 'kit-guards'), false);
    const match = createMatch({ map: towered(), makeToken });
    assert.deepEqual(match.engine._systems.map((s) => s.id), ['kit-guards']);
    assert.throws(() => createMatch({ map: towered(), makeToken, systems: [{ id: 'kit-guards', update() {} }] }), /duplicate system id: kit-guards/);
});

test('a tower holds the arena\'s beacon; the match replays identically with towers', () => {
    const bare = playOut(arena()).result();
    const match = playOut(towered());
    const result = match.result();
    assert.equal(result.won, true, JSON.stringify(result));
    assert.ok(result.score > bare.score, `the tower downs walkers (${result.score} > ${bare.score})`);
    assert.equal(result.seats[0].damageDealt, 0, 'a map-placed tower credits no seat');
    const again = playOut(towered()).result();
    assert.equal(JSON.stringify(again), JSON.stringify(result));
    const replay = replayMatch(JSON.parse(JSON.stringify(match.log())), { map: towered() });
    assert.equal(replay.same, true, replay.why);
});

test('a tower a seat built credits that seat\'s damageDealt', () => {
    const map = arena();
    map.kit.start = [];
    map.kit.kinds.spot = { label: 'Build spot', size: { w: 1, d: 1, h: 0.2 }, color: '#555555' };
    map.kit.kinds.tower = { label: 'Tower', size: { w: 1, d: 1, h: 3 }, solid: true, color: '#999999', guards: { at: 'foe', range: 5, every: 0.5, damage: 1 } };
    map.kit.verbs.push({ id: 'build', label: 'build tower', on: 'spot', range: 3, do: [{ spawn: 'tower', at: '@target', id: 'built-1' }, { remove: '@target' }] });
    map.entities.push({ definition: 'kit:spot', id: 'spot-1', position: { x: 5 * M, y: 4 * M } });
    const match = createMatch({ map, makeToken });
    const a = match.join({ name: 'Ada' });
    const spot = match.look(a.token).scenery.find((t) => t.name === 'spot-1') ?? match.look(a.token).units.find((t) => t.name === 'spot-1');
    assert.ok(spot, 'the build spot is in view');
    assert.equal(match.act(a.token, { do: 'click', x: spot.x, y: spot.y }).lastClick, 'acted');
    for (let i = 0; i < 60 && !match.world.getEntity('built-1'); i++) match.stepOnce();
    assert.ok(match.world.getEntity('built-1'), 'the tower was built');
    match.engine.effectSystem.apply([{ type: 'spawnEntity', factory: () => match.makeThing('walker', { x: 7 * M, y: 4 * M }, 'walker-x') }]);
    for (let i = 0; i < 120; i++) match.stepOnce();
    assert.ok(!match.world.getEntity('walker-x'), 'the walker fell (and the arena\'s fallen routine removed it)');
    assert.equal(match.seat(a.token).damageDealt, 2, 'the builder\'s seat is credited with the damage its tower dealt');
});

test('AC1: a guard skips a tagged thing with no health; it does not use up the cooldown', () => {
    const raw = TILE();
    raw.kinds.post = { color: '#777777', tags: ['foe'] };   // tagged foe, but nothing to damage
    const t = build(raw, (spawn) => { spawn('tower', 'tower-1', 0, 0); spawn('post', 'post-1', 10, 0); spawn('walker', 'walker-1', 50, 0); });
    t.run(60);
    assert.deepEqual(t.hits.map((h) => [h.step, h.targetId]), [[60, 'walker-1']], 'the nearer post is passed over; the walker is shot on time');
    t.run(60);
    assert.deepEqual(t.hits.map((h) => [h.step, h.targetId]), [[60, 'walker-1'], [120, 'walker-1']]);
    // Only a health-less thing in range: no shot, and the guard stays ready for the first real target.
    const lone = build(raw, (spawn) => { spawn('tower', 'tower-1', 0, 0); spawn('post', 'post-1', 10, 0); });
    lone.run(90);
    assert.deepEqual(lone.hits, []);
    lone.spawn('walker', 'walker-late', 50, 0);
    lone.run(1);
    assert.deepEqual(lone.hits.map((h) => [h.step, h.targetId]), [[91, 'walker-late']]);
});
