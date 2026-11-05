// G2: kit things as 3D bodies, kits on geometry maps, ARRIVED / BLOCKED outcomes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installHeadless, engineImport } from '../../../lounge/headless.mjs';

const ENGINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
installHeadless();
const E = (p) => engineImport(ENGINE, p);
await E('src/content/entities.js');
const { checkKit, registerKitKinds, registerKitEffects, makeKitRuntime, resolveEdgePoint, KIT_EVENTS } = await E('src/content/playKit.js');
const { buildWorldFromMapData } = await E('src/content/MapSerializer.js');
const { Engine } = await E('src/engine/Engine.js');
const { PX_PER_METRE } = await E('src/space/spaceScale.js');

const M = PX_PER_METRE;
const px = (x, y) => ({ x: x * M, y: y * M });

// An open 12 x 8 m room; the map places one beacon at (9, 4) m.
function geoMap(kitRaw, { entities = [{ definition: 'kit:beacon', id: 'beacon-1', position: px(9, 4) }], moments = [] } = {}) {
    return {
        formatVersion: 1, size: { width: 12, height: 8 }, playerSpawn: px(1, 1), entities,
        sceneId: null, sceneDefinition: null, particleDefinitions: [], manaicDefinition: null, eyePerformanceDefinition: null, compounds: [],
        worldMomentDefinitions: moments,
        space: { kind: 'geometry', room: {
            formatVersion: 2,
            space: { footprint: [[0, 0], [12, 0], [12, 8], [0, 8]], height: 2.5, wallThickness: 0.4, floorSurface: 'floor-stone', wallSurface: 'wall-plaster' },
            playerSpawn: { position: { x: 1, y: 0.85, z: 1 }, yaw: 0, scale: 1 }, solids: [], entities: [] } },
        kit: kitRaw,
    };
}

const KINDS = {
    beacon: { size: { w: 1, d: 1, h: 2 }, solid: true, health: { max: 10 }, states: { LIT: '#ffcc00', DESTROYED: '#333333' }, initial: 'LIT' },
    walker: { size: { w: 0.6, d: 0.6, h: 1.7 }, speed: 2, states: { WALKING: '#33aa33', STRIKING: '#aa3333' }, initial: 'WALKING' },
    wall: { size: { w: 1, d: 4, h: 2 }, solid: true },
};

// The kit game's wiring as the lounge does it: check, register kinds, build, runtime, reactions.
function build(raw, opts = {}) {
    const map = geoMap(raw, opts);
    const { kit, issues } = checkKit(map.kit, { space: 'geometry', mapEntityIds: map.entities.map((e) => e.id), momentIds: map.worldMomentDefinitions.map((d) => d.id), verbsRequired: false });
    assert.deepEqual(issues, []);
    registerKitKinds(kit);
    const { world, player } = buildWorldFromMapData(map);
    const engine = new Engine(world);
    registerKitEffects(engine.effectSystem);
    const runtime = makeKitRuntime(kit, { world, actor: player });
    engine.eventBus.on('entity:stateChanged', ({ entityId, next }) => {
        const effects = runtime.react(world.getEntity(entityId), next);
        if (effects.length) engine.effectSystem.apply(effects);
    });
    const destroyed = [];
    engine.eventBus.on(KIT_EVENTS.destroyed, (p) => destroyed.push(p));
    return { kit, world, engine, runtime, space: world.space, destroyed, start: () => engine.effectSystem.apply(runtime.start()) };
}

test('a static kit beacon gets a solid box body of its size3d', () => {
    const t = build({ kinds: KINDS });
    const beacon = t.world.getEntity('beacon-1');
    assert.deepEqual(beacon.components.kitShape, { w: 1, d: 1, h: 2 });
    const body = t.space.internalWorld.getEntity('beacon-1');
    assert.ok(body, 'the beacon has a body');
    assert.deepEqual(body.components.collision, { shape: 'aabb', halfExtents: { x: 0.5, y: 1, z: 0.5 }, blocksMovement: true });
    assert.equal(body.components.movement, undefined, 'no mover');
    assert.equal(t.space.mover('beacon-1'), undefined);
    assert.deepEqual(body.transform.position, { x: 9, y: 1, z: 4 });
    assert.equal(t.space.isWalkable(9 * M, 4 * M), false, 'nothing stands inside the beacon');
    assert.equal(t.space.isWalkable(7 * M, 4 * M), true);
    // Movers keep today's bodies() list; the beacon is not a mover.
    assert.ok(!t.space.bodies().some((b) => b.id === 'beacon-1'));
    // detach on remove
    t.world.removeEntity('beacon-1');
    assert.equal(t.space.internalWorld.getEntity('beacon-1'), undefined);
    assert.equal(t.space.isWalkable(9 * M, 4 * M), true);
});

test('a non-solid kit thing has a box body that blocks nothing', () => {
    const t = build({ kinds: { ...KINDS, beacon: { ...KINDS.beacon, solid: false } } });
    const body = t.space.internalWorld.getEntity('beacon-1');
    assert.equal(body.components.collision.blocksMovement, false);
    assert.equal(t.space.isWalkable(9 * M, 4 * M), true);
});

test('a walker spawned with towards the beacon arrives and fires onArrive once', () => {
    const moments = [{ id: 'strike', check: { kind: 'stateIn', states: ['WALKING'] }, met: [{ type: 'changeEntityState', targetId: '@subject', state: 'STRIKING' }], unmet: [] }];
    const t = build({
        kinds: KINDS,
        start: [{ spawn: 'walker', id: 'walker-1', at: { x: 2, y: 4 }, towards: 'beacon-1', onArrive: 'strike' }],
        routines: { hit: [{ damage: 'beacon-1', amount: 3 }] },
        when: [{ tag: 'walker', state: 'STRIKING', run: 'hit' }],
    }, { moments });
    t.start();
    const walker = t.world.getEntity('walker-1');
    assert.ok(walker, 'the walker spawned');
    assert.equal(walker.components.movement.speed, 2 * M, 'speed m/s stored as px/s');
    const body = t.space.internalWorld.getEntity('walker-1');
    assert.equal(body.components.movement.speed, 2, 'the body walks at 2 m/s');
    assert.equal(body.components.collision.halfExtents.y, 0.85, 'body size from size3d');
    const facts = [];
    const take = t.engine.movementSystem.takeOutcomes.bind(t.engine.movementSystem);
    t.engine.movementSystem.takeOutcomes = () => { const o = take(); facts.push(...o.map((x) => x.fact)); return o; };
    for (let i = 0; i < 60 * 12; i++) t.engine.update(1 / 60);
    assert.deepEqual(facts, ['ARRIVED']);
    assert.equal(walker.state, 'STRIKING');
    assert.equal(t.world.getEntity('beacon-1').components.health.current, 7, 'one hit');
    assert.ok(Math.hypot(walker.position.x - 9 * M, walker.position.y - 4 * M) < 1.5 * M, 'beside the beacon');
});

test('a mover routes round a solid kit box', () => {
    const t = build({ kinds: KINDS, start: [{ spawn: 'walker', id: 'walker-1', at: { x: 3, y: 4 }, towards: { x: 9.5, y: 4 } }] },
        { entities: [{ definition: 'kit:wall', id: 'wall-1', position: px(6, 4) }] });
    t.start();
    const iw = t.space.internalWorld;
    const body = iw.getEntity('walker-1');
    // The geometry validation clip counter (validation/geometry/units.js): a tick whose body pose is not free.
    let clipTicks = 0, inside = 0;
    for (let i = 0; i < 60 * 15; i++) {
        t.engine.update(1 / 60);
        if (!iw.isPoseFree(body, body.transform.position)) clipTicks++;
        const p = body.transform.position;
        if (Math.abs(p.x - 6) < 0.5 && Math.abs(p.z - 4) < 2) inside++;
    }
    assert.equal(clipTicks, 0);
    assert.equal(inside, 0, 'never inside the wall');
    const w = t.world.getEntity('walker-1');
    assert.ok(Math.hypot(w.position.x - 9.5 * M, w.position.y - 4 * M) < 0.3 * M, `arrived: (${w.position.x / M}, ${w.position.y / M})`);
});

// A closed pen of four solid kit walls round (9, 4) m.
const PEN_KINDS = { ...KINDS, hwall: { size: { w: 3.4, d: 0.4, h: 2 }, solid: true }, vwall: { size: { w: 0.4, d: 3.4, h: 2 }, solid: true } };
const PEN = [['n', 'hwall', 9, 2.5], ['s', 'hwall', 9, 5.5], ['w', 'vwall', 7.5, 4], ['e', 'vwall', 10.5, 4]]
    .map(([id, kind, x, y]) => ({ definition: `kit:${kind}`, id, position: px(x, y) }));

test('a walker the mover refuses reports BLOCKED once, and onBlocked fires', () => {
    // Standing against the pen, sent inside it: the only reachable point is its own footing, so the mover refuses.
    const moments = [{ id: 'stuck', check: { kind: 'stateIn', states: ['WALKING'] }, met: [{ type: 'changeEntityState', targetId: '@subject', state: 'STRIKING' }], unmet: [] }];
    const t = build({ kinds: PEN_KINDS, start: [{ spawn: 'walker', id: 'walker-1', at: { x: 6.95, y: 4 }, towards: { x: 9, y: 4 }, onBlocked: 'stuck' }] }, { entities: PEN, moments });
    t.start();
    const facts = [];
    const take = t.engine.movementSystem.takeOutcomes.bind(t.engine.movementSystem);
    t.engine.movementSystem.takeOutcomes = () => { const o = take(); facts.push(...o.map((x) => x.fact)); return o; };
    for (let i = 0; i < 60 * 4; i++) t.engine.update(1 / 60);
    assert.deepEqual(facts, ['BLOCKED']);
    assert.equal(t.world.getEntity('walker-1').state, 'STRIKING', 'onBlocked fired');
});

test('a body that makes no progress for 2 s is BLOCKED, once', () => {
    const t = build({ kinds: KINDS, start: [{ spawn: 'walker', id: 'walker-1', at: { x: 2, y: 4 }, towards: { x: 10, y: 4 } }] });
    t.start();
    const s = t.space;
    const walker = t.world.getEntity('walker-1');
    // The body cannot walk (speed 0): its command never makes progress.
    s.internalWorld.getEntity('walker-1').components.movement.speed = 0;
    const out = [];
    let at = null, i = 0;
    const take = t.engine.movementSystem.takeOutcomes.bind(t.engine.movementSystem);
    t.engine.movementSystem.takeOutcomes = () => { const o = take(); if (o.length && at === null) at = (i + 1) / 60; out.push(...o); return o; };
    for (; i < 60 * 4; i++) t.engine.update(1 / 60);
    assert.deepEqual(out.map((o) => [o.entityId, o.fact, o.entity === walker]), [['walker-1', 'BLOCKED', true]]);
    assert.ok(at >= 2 && at < 2.2, `blocked after ${at} s`);
    assert.equal(s.isMoving(walker), false, 'and stopped');
});

test('bodies without announcesOutcome report nothing (world3d players and units)', () => {
    const t = build({ kinds: KINDS });
    const player = [...t.world.allEntities()].find((e) => e.id === 'player');
    t.engine.movementSystem.moveTo(player, px(5, 5));
    const out = [];
    const take = t.engine.movementSystem.takeOutcomes.bind(t.engine.movementSystem);
    t.engine.movementSystem.takeOutcomes = () => { const o = take(); out.push(...o); return o; };
    for (let i = 0; i < 60 * 5; i++) t.engine.update(1 / 60);
    assert.ok(Math.hypot(player.position.x - 5 * M, player.position.y - 5 * M) < 0.3 * M, 'the player walked there');
    assert.deepEqual(out, []);
});

test('Ruling T3a: geometry kind speed is m/s, stored as px/s; tile kits unchanged', () => {
    const g = checkKit({ kinds: { mite: { size: { w: 0.5, d: 0.5, h: 0.5 }, speed: 2 } }, verbs: [{ id: 'x', on: 'mite', do: [{ say: 'hi' }] }] }, { space: 'geometry' });
    assert.deepEqual(g.issues, []);
    assert.equal(g.kit.kinds.mite.speed, 2 * M);
    const fast = checkKit({ kinds: { mite: { size: { w: 0.5, d: 0.5, h: 0.5 }, speed: 13 } }, verbs: [{ id: 'x', on: 'mite', do: [{ say: 'hi' }] }] }, { space: 'geometry' });
    assert.ok(fast.issues.some((i) => i.includes('kit.kinds.mite.speed') && i.includes('m/s')), fast.issues.join('|'));
    const tile = checkKit({ kinds: { moth: { speed: 36 } }, verbs: [{ id: 'x', on: 'moth', do: [{ say: 'hi' }] }] });
    assert.deepEqual(tile.issues, []);
    assert.equal(tile.kit.kinds.moth.speed, 36);
});

test('Ruling T3b: edge "any" re-picks the side on every try; a named side keeps one side', () => {
    const b = { minX: 0, minY: 0, maxX: 320, maxY: 320 };
    // Only the north rim is blocked.
    const world = { space: { kind: 'geometry', bounds: () => b, isWalkable: (_x, y) => y > 32 } };
    const script = (values) => { let i = 0; return () => values[i++ % values.length]; };
    // First try: side 0 (north, blocked); second try: side 0.3 * 4 = 1 (south, free).
    const p = resolveEdgePoint({ edge: 'any', inset: 32 }, { world, rng: script([0, 0.5, 0.3, 0.5]) });
    assert.deepEqual(p, { x: 160, y: 288 });
    assert.equal(resolveEdgePoint({ edge: 'north', inset: 32 }, { world, rng: script([0.3, 0.5]) }), null);
});
