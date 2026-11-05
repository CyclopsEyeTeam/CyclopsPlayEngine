// GeometrySpace — Play Engine movement in 3D. Every test drives the real Play
// Engine World / Engine / IntentSystem / ActionSystem; only world.space differs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installHeadless, engineImport } from '../../../lounge/headless.mjs';
import { ROOM, PROOFS, isClearTarget, SHORT_RANGE, ARRIVAL, IDLE_GRACE } from '../geometry/click-proofs.js';

const ENGINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
installHeadless();

const { World } = await engineImport(ENGINE, 'src/world/World.js');
const { Engine } = await engineImport(ENGINE, 'src/engine/Engine.js');
const { createEntity } = await engineImport(ENGINE, 'src/world/Entity.js');
const { GeometrySpace } = await engineImport(ENGINE, 'src/space/GeometrySpace.js');
const { toPx, toMetres, mToPx } = await engineImport(ENGINE, 'src/space/spaceScale.js');

const DT = 1 / 60;
const NEAR = mToPx(ARRIVAL);
const TOUCH = { id: 'test-touch', label: 'Touch', targetTags: ['touchable'], requirements: [{ type: 'inRange' }], range: 48, duration: 0.25, getEffects: () => [] };
const PINPOINT = { ...TOUCH, id: 'test-pinpoint', range: 8 };

// 1 tile = 1 m; Play Engine px and the room's metres share one origin.
function footprintTiles(room) {
    const xs = room.space.footprint.map((p) => p[0]), zs = room.space.footprint.map((p) => p[1]);
    return [Math.ceil(Math.max(...xs) - Math.min(...xs)), Math.ceil(Math.max(...zs) - Math.min(...zs))];
}

const ground = (x, z) => { const p = toPx({ x, y: 0, z }); return { x: p.x, y: p.y }; };

function actor(id, x, z) {
    const e = createEntity({ id, type: 'player', position: ground(x, z), components: { actor: {}, movement: { speed: 100 } } });
    return e;
}

function setup(room = ROOM, { at = { x: 0, z: -6 }, spawnBefore = true } = {}) {
    const [w, h] = footprintTiles(room);
    const world = new World(w, h);
    const space = new GeometrySpace(JSON.parse(JSON.stringify(room)), world);
    world.space = space;
    const player = actor('player', at.x, at.z);
    if (spawnBefore) world.spawnEntity(player);
    const engine = new Engine(world);
    engine.interactionSystem.register(TOUCH);
    engine.interactionSystem.register(PINPOINT);
    const events = [];
    for (const type of ['action:completed', 'action:failed', 'action:started']) {
        engine.eventBus.on?.(type, (payload) => events.push({ type, ...payload }));
    }
    let clipTicks = 0;
    const step = (n = 1) => {
        for (let i = 0; i < n; i++) {
            engine.update(DT);
            for (const body of space.bodies()) {
                if (!space.internalWorld.isPoseFree(body, body.transform.position)) clipTicks++;
            }
        }
    };
    return { world, space, engine, player, events, step, clips: () => clipTicks };
}

const distPx = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const body = (space, id) => space.bodies().find((b) => b.id === id);

test('GeometrySpace announces its kind and owns movement; the internal player is gone', () => {
    const { space, engine } = setup();
    assert.equal(space.kind, 'geometry');
    assert.equal(space.ownsMovement, true);
    assert.equal(engine.movementSystem.space, space);
    assert.deepEqual(space.bodies().map((b) => b.id), ['player']);
    assert.ok(space.mover('player'));
    assert.equal(space.mover('player').projectMode, 'local');
    assert.deepEqual(space.takeOutcomes(), []);
});

test('walk to a point', () => {
    const { space, engine, player, step, clips } = setup(ROOM, { at: { x: 0, z: -6 } });
    assert.deepEqual({ x: player.position.x, y: player.position.y }, ground(0, -6));
    const goal = ground(2.5, -2);
    engine.intentSystem.setIntent(player.id, { type: 'move', position: goal });
    step(600);
    assert.ok(distPx(player.position, goal) <= NEAR, `ended ${distPx(player.position, goal).toFixed(2)} px from goal`);
    assert.equal(clips(), 0);
    // (2.5, -2) is on ledge-wedge's low slope: the feet stand above the floor.
    assert.ok(space.heightOf(player) > 0);
    assert.equal(space.heightOf(player), player.position.z);
    assert.equal(engine.movementSystem.isMoving(player), false);
});

for (const name of ['ledge-tip', 'ledge-tip-mirrored', 'ledge-slant-wedge', 'pillar-circle']) {
    test(`click-freely proof through Play Engine intents: ${name}`, () => {
        const pr = PROOFS[name];
        const { space, engine, player, step, clips } = setup(pr.room, { at: pr.start });
        const iw = space.internalWorld;
        const misses = [];
        let dead = 0, checked = 0;
        for (const t of pr.clicks) {
            const b = body(space, 'player');
            const pos = b.transform.position;
            const within = Math.hypot(t.x - pos.x, t.z - pos.z) <= SHORT_RANGE;
            const clear = isClearTarget(iw, b, t.x, t.z);
            const goal = ground(t.x, t.z);
            engine.intentSystem.setIntent(player.id, { type: 'move', position: goal });
            let idle = 0;
            for (let n = 0; n < 600; n++) {
                step();
                if (engine.movementSystem.isMoving(player)) { idle = 0; continue; }
                if (++idle >= IDLE_GRACE) break;
            }
            if (clear && within) checked++;
            if (clear && within && distPx(player.position, goal) > NEAR) {
                dead++;
                misses.push({ t, end: toMetres(player.position), d: distPx(player.position, goal) });
            }
        }
        console.log(`# ${name}: clicks=${pr.clicks.length} clearChecked=${checked} clipTicks=${clips()} dead=${dead}`);
        assert.ok(checked > 0, 'some clicks are clear targets');
        assert.equal(clips(), 0, 'clip ticks');
        assert.equal(dead, 0, `dead clicks: ${JSON.stringify(misses)}`);
    });
}

test('walk into range: interact with a target beyond the pillar completes without clipping', () => {
    const { world, engine, player, events, step, clips } = setup(ROOM, { at: { x: 5, z: 1.2 } });
    const target = createEntity({ id: 'beacon', type: 'beacon', position: ground(5, 4.9), tags: ['touchable'], components: {} });
    world.spawnEntity(target);
    engine.intentSystem.setIntent(player.id, { type: 'interact', targetId: 'beacon', interactionId: 'test-touch' });
    let done = false;
    for (let n = 0; n < 60 * 10 && !done; n++) {
        step();
        done = events.some((e) => e.type === 'action:completed' || e.type === 'action:failed');
    }
    assert.deepEqual(events.filter((e) => e.type !== 'action:started').map((e) => e.type), ['action:completed'], JSON.stringify(events));
    assert.ok(distPx(player.position, target.position) <= 48);
    assert.equal(clips(), 0);
});

const insideFootprint = (room, pos) => {
    const m = toMetres(pos), xs = room.space.footprint.map((q) => q[0]), zs = room.space.footprint.map((q) => q[1]);
    return m.x >= Math.min(...xs) && m.x <= Math.max(...xs) && m.z >= Math.min(...zs) && m.z <= Math.max(...zs);
};

test('a move 5 m outside the room beyond a wall: the mover\'s verdict, never a clip, never outside', () => {
    const { space, engine, player, step, clips } = setup(ROOM, { at: { x: 0, z: -6 } });
    const before = { ...player.position };
    const accepted = engine.movementSystem.moveTo(player, ground(0, -13));
    const verdict = space.mover('player').lastResolvedDestination;
    assert.equal(accepted, verdict !== null);
    step(600);
    assert.equal(clips(), 0);
    assert.ok(insideFootprint(ROOM, player.position), `ended at ${JSON.stringify(toMetres(player.position))}`);
    if (!accepted) assert.ok(distPx(player.position, before) < 1e-9);
    else assert.ok(distPx(player.position, ground(verdict.x, verdict.z)) <= NEAR, 'walked to the wall-side point the mover chose');
});

test('refused move: the mover refuses, moveTo returns false and the actor stays put', () => {
    // Standing against the south wall, a point beyond it collapses onto the actor's own footing.
    const { space, engine, player, step, clips } = setup(ROOM, { at: { x: 0, z: -7.45 } });
    const before = { ...player.position };
    assert.equal(engine.movementSystem.moveTo(player, ground(0, -9)), false);
    assert.equal(space.mover('player').lastInvalidClickReason, 'collapsed');
    assert.equal(engine.movementSystem.isMoving(player), false);
    step(120);
    assert.ok(distPx(player.position, before) < 1e-9, `moved to ${JSON.stringify(player.position)}`);
    assert.equal(clips(), 0);
});

test('a move onto the pillar top walks beside the pillar, on the actor\'s side', () => {
    const { space, engine, player, step, clips } = setup(ROOM, { at: { x: 5, z: 1.2 } });
    const pillar = ROOM.solids.find((x) => x.id === 'pillar');
    const c = pillar.transform.position, r = pillar.size.x / 2;
    assert.equal(engine.movementSystem.moveTo(player, ground(c.x, c.z)), true);
    assert.ok(space.mover('player').lastBesideRaisedTop, 'beside retarget');
    step(600);
    const m = toMetres(player.position);
    const fromEdge = Math.hypot(m.x - c.x, m.z - c.z) - r;
    assert.ok(fromEdge >= 0 && fromEdge <= 1, `ended ${fromEdge.toFixed(3)} m from the pillar edge`);
    assert.ok(m.z < c.z, 'on the actor\'s side');
    assert.equal(space.reached(player), true);
    assert.equal(clips(), 0);
});

test('semantic commits: five moves to clear spots commit once each; a refused move commits none', () => {
    const { space, engine, player, step } = setup(ROOM, { at: { x: 0, z: -6 } });
    let commits = 0;
    engine.eventBus.on('movement:committed', () => commits++);
    const spots = [[0, -3], [-3, -5], [2.5, -2], [6, 6], [-8, 5]];
    for (const [x, z] of spots) {
        assert.ok(isClearTarget(space.internalWorld, body(space, 'player'), x, z), `(${x}, ${z}) is clear`);
        const before = commits;
        engine.intentSystem.setIntent(player.id, { type: 'move', position: ground(x, z) });
        step(900);
        assert.equal(commits - before, 1, `one commit for (${x}, ${z})`);
    }
    const refused = setup(ROOM, { at: { x: 0, z: -7.45 } });
    let none = 0;
    refused.engine.eventBus.on('movement:committed', () => none++);
    refused.engine.intentSystem.setIntent('player', { type: 'move', position: ground(0, -9) });
    refused.step(300);
    assert.equal(refused.space.mover('player').lastResolvedDestination, null);
    assert.equal(none, 0);
});

test('refused move: an interact on a target sealed inside a solid fails within 8 s', () => {
    const { world, engine, player, events, step, clips } = setup(ROOM, { at: { x: 5, z: 1.2 } });
    world.spawnEntity(createEntity({ id: 'sealed', type: 'beacon', position: ground(5, 3), tags: ['touchable'], components: {} }));
    engine.intentSystem.setIntent(player.id, { type: 'interact', targetId: 'sealed', interactionId: 'test-pinpoint' });
    let ticks = 0;
    for (; ticks < 60 * 9; ticks++) {
        step();
        if (events.some((e) => e.type === 'action:completed' || e.type === 'action:failed')) break;
    }
    const ends = events.filter((e) => e.type !== 'action:started').map((e) => e.type);
    assert.deepEqual(ends, ['action:failed']);
    assert.ok(ticks <= 60 * 8 + 1, `failed after ${ticks} ticks`);
    assert.equal(clips(), 0);
});

test('spawned mid-play walks', () => {
    const { world, space, engine, step, clips } = setup(ROOM, { at: { x: 0, z: -6 } });
    const late = actor('late', -2, -6);
    world.spawnEntity(late);
    assert.ok(body(space, 'late'));
    const goal = ground(-2, -3);
    engine.intentSystem.setIntent('late', { type: 'move', position: goal });
    step(300);
    assert.ok(distPx(late.position, goal) <= NEAR, `ended ${distPx(late.position, goal).toFixed(2)} px from goal`);
    assert.equal(clips(), 0);
});

test('removed with a live route: no throw, and the body is gone', () => {
    const { world, space, engine, player, step } = setup(ROOM, { at: { x: 5, z: 1.2 } });
    engine.intentSystem.setIntent(player.id, { type: 'move', position: ground(5, 4.9) });
    step(20);
    assert.equal(engine.movementSystem.isMoving(player), true);
    world.removeEntity(player.id);
    assert.doesNotThrow(() => step(120));
    assert.equal(body(space, 'player'), undefined);
    assert.equal(space.mover('player'), undefined);
});

test('isWalkable: open floor yes, pillar interior and outside the room no', () => {
    const { space } = setup();
    const at = (x, z) => { const p = ground(x, z); return space.isWalkable(p.x, p.y); };
    assert.equal(at(0, 0), true);
    assert.equal(at(5, 3), false);
    assert.equal(at(2.5, -2), true, 'the ramp counts');
    assert.equal(at(-5, 0), false, 'the unclimbable ledge top does not');
    assert.equal(at(30, 0), false);
});

test('reset clears every route and intent', () => {
    const { space, engine, player, step } = setup(ROOM, { at: { x: 0, z: -6 } });
    engine.intentSystem.setIntent(player.id, { type: 'move', position: ground(0, 2) });
    step(10);
    engine.movementSystem.reset?.();
    step(3);
    assert.equal(space.isMoving(player), false);
    const p = { ...player.position };
    step(30);
    assert.ok(distPx(player.position, p) < 1e-9);
});

test('a refused move mid-walk keeps the live wide-radius move: no throw, it still arrives', () => {
    const { space, engine, player, step, clips } = setup(ROOM, { at: { x: -3, z: -7.45 } });
    const dest = ground(3, -7.45);
    assert.equal(space.moveTo(player, dest, { arrivalRadius: 48 }), true);
    step(20);
    assert.equal(space.isMoving(player), true);
    assert.equal(space.moveTo(player, { x: player.position.x, y: mToPx(-9) }, { arrivalRadius: 48 }), false);
    assert.equal(space.isMoving(player), true, 'the previous command is still live');
    assert.doesNotThrow(() => step(600));
    assert.ok(distPx(player.position, dest) <= 48 + 1e-6, `ended ${distPx(player.position, dest).toFixed(2)} px from the destination`);
    assert.equal(space.isMoving(player), false);
    assert.equal(space.reached(player), true);
    assert.equal(clips(), 0);
});

test('attach places on the ramp: a legal pose with the feet on the wedge', () => {
    const { world, space } = setup();
    world.spawnEntity(actor('ramp', 2.5, -2));
    const b = body(space, 'ramp');
    assert.ok(b);
    assert.equal(space.internalWorld.isPoseFree(b, b.transform.position), true);
    assert.ok(space.heightOf(world.getEntity('ramp')) > 0, 'feet on the wedge, not the floor under it');
});

test('attach never creates an illegal pose: inside the pillar, outside the room, against a wall', () => {
    const { world, space } = setup();
    const warn = console.warn; const warnings = [];
    console.warn = (...a) => warnings.push(a.join(' '));
    try {
        for (const [id, x, z] of [['in-pillar', 5, 3], ['outside', 0, -13], ['at-wall', 0, -7.9]]) {
            const e = actor(id, x, z);
            world.spawnEntity(e);
            const b = body(space, id);
            if (!b) { assert.ok(warnings.some((w) => w.includes(id)), `${id}: refused with a diagnostic`); continue; }
            assert.equal(space.internalWorld.isPoseFree(b, b.transform.position), true, `${id}: legal pose`);
            const m = toMetres(e.position);
            assert.ok(Math.hypot(m.x - x, m.z - z) <= 3, `${id}: placed nearby`);
            assert.ok(insideFootprint(ROOM, e.position), `${id}: inside the room`);
        }
    } finally { console.warn = warn; }
    assert.ok(body(space, 'in-pillar') && body(space, 'at-wall'), 'pillar and wall spawns have a legal spot nearby');
});

test('a Play Engine position write between steps re-places the body there', () => {
    const { space, engine, player, step, clips } = setup(ROOM, { at: { x: 0, z: -6 } });
    engine.intentSystem.setIntent(player.id, { type: 'move', position: ground(0, 2) });
    step(10);
    player.position = { ...player.position, ...ground(-3, -5) };
    step(1);
    const b = body(space, 'player').transform.position;
    assert.ok(Math.hypot(b.x + 3, b.z + 5) < 1e-9, `body at ${JSON.stringify(b)}`);
    assert.ok(distPx(player.position, ground(-3, -5)) < 1e-6);
    step(60);
    assert.ok(distPx(player.position, ground(-3, -5)) < 1e-6, 'the write stopped the old walk');
    assert.equal(clips(), 0);
});

test('an entity removed during a step (event handler, world timer): no throw, body gone', () => {
    const { world, space, engine, player, step } = setup(ROOM, { at: { x: 0, z: -6 } });
    const other = actor('other', -2, -6);
    world.spawnEntity(other);
    world.spawnEntity(createEntity({ id: 'beacon', type: 'beacon', position: ground(0, 0), tags: ['touchable'], components: {} }));
    // Inside ActionSystem.update: the approach starts, the actor is removed at once.
    engine.eventBus.on('action:started', ({ actorId }) => world.removeEntity(actorId));
    // Inside World.update: a timer removes a walking entity.
    engine.intentSystem.setIntent('other', { type: 'move', position: ground(-2, 0) });
    world.scheduleAfter(0.2, () => world.removeEntity('other'));
    engine.intentSystem.setIntent(player.id, { type: 'interact', targetId: 'beacon', interactionId: 'test-touch' });
    assert.doesNotThrow(() => step(120));
    assert.equal(body(space, 'player'), undefined);
    assert.equal(body(space, 'other'), undefined);
    assert.equal(space.mover('other'), undefined);
});

test('a thing spawned with a preset movement.target walks there (R14)', () => {
    const { world, space, engine, step, clips } = setup();
    const goal = ground(2, -4);
    const stone = createEntity({ id: 'stone', type: 'stone', position: ground(-2, -4), components: { movement: { speed: 100, target: { ...goal }, arrivalRadius: 2, announcesOutcome: true } } });
    world.spawnEntity(stone);
    assert.equal(stone.components.movement.target, null, 'the tile-side target is handed to the space');
    assert.equal(engine.movementSystem.isMoving(stone), true);
    step(300);
    assert.ok(distPx(stone.position, goal) <= NEAR, `ended ${distPx(stone.position, goal).toFixed(2)} px from the target`);
    assert.equal(space.isMoving(stone), false);
    assert.equal(clips(), 0);
});

test('an arrived/blocked world moment is refused in a geometry world; a tile world still arms it', async () => {
    const warn = console.warn; console.warn = () => {};
    try {
        const arm = (engine, on) => engine.effectSystem.apply([{ type: 'armWorldMoment', momentId: 'landed', subjectId: 'stone', on }]);
        const thing = (target) => createEntity({ id: 'stone', type: 'stone', position: ground(-2, -4), components: { movement: { speed: 100, target, arrivalRadius: 2, announcesOutcome: true } } });
        const [w, h] = footprintTiles(ROOM);
        const geo = new World(w, h);
        geo.space = new GeometrySpace(ROOM, geo);
        geo.worldMomentDefinitions = [{ id: 'landed' }];
        geo.spawnEntity(thing(ground(2, -4)));
        const ge = new Engine(geo);
        for (const on of ['ARRIVED', 'BLOCKED']) arm(ge, on);
        const reasons = ge.worldMoments.getDiagnostics().filter((d) => d.type === 'rejected-arm').map((d) => d.reason);
        assert.deepEqual(reasons, ['movement-outcomes-unavailable', 'movement-outcomes-unavailable']);

        const tiles = new World(20, 20);
        tiles.worldMomentDefinitions = [{ id: 'landed' }];
        tiles.spawnEntity(thing({ x: 300, y: 64 }));
        const te = new Engine(tiles);
        arm(te, 'ARRIVED');
        assert.deepEqual(te.worldMoments.getDiagnostics().filter((d) => d.type === 'rejected-arm'), [], 'tile path arms as before');
    } finally { console.warn = warn; }
});

test('a refused move in the same tick as an accepted one keeps the accepted goal', () => {
    const { space, player, step, clips } = setup(ROOM, { at: { x: -3, z: -7.45 } });
    const dest = ground(3, -7.45);
    assert.equal(space.moveTo(player, dest, { arrivalRadius: 48 }), true);
    // Same tick: the internal engine has not taken the command up yet.
    assert.equal(space.moveTo(player, ground(-3, -9), { arrivalRadius: 48 }), false);
    assert.equal(space.isMoving(player), true);
    step(600);
    assert.ok(distPx(player.position, dest) <= 48 + 1e-6);
    assert.equal(space.reached(player), true);
    assert.equal(clips(), 0);
});

test('the space keeps its own copy of the room', () => {
    const room = JSON.parse(JSON.stringify(ROOM));
    const [w, h] = footprintTiles(room);
    const world = new World(w, h);
    const space = new GeometrySpace(room, world);
    assert.notEqual(space.room, room);
    assert.deepEqual(space.room, room);
    room.space.height = 99;
    assert.equal(space.room.space.height, ROOM.space.height);
});
