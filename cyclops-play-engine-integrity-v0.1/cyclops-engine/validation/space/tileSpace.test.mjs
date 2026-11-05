import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { installHeadless, engineImport } from '../../../lounge/headless.mjs';

const ENGINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
installHeadless();

const { buildWorldFromMapData } = await engineImport(ENGINE, 'src/content/MapSerializer.js');
const { Engine } = await engineImport(ENGINE, 'src/engine/Engine.js');
const { TILE_SIZE } = await engineImport(ENGINE, 'src/world/World.js');
const mapData = JSON.parse(readFileSync(join(ENGINE, 'src/content/seed/canvas.map.json'), 'utf8'));

test('a tile World carries a TileSpace that does not own movement', () => {
    const world = buildWorldFromMapData(mapData).world;
    assert.equal(world.space.kind, 'tiles');
    assert.equal(world.space.ownsMovement, false);
    assert.equal(world.space.heightOf({}), 0);
});

test('TileSpace.isWalkable equals world.isWalkable across a 10x10 grid over the whole map', () => {
    const world = buildWorldFromMapData(mapData).world;
    const w = world.widthTiles * TILE_SIZE;
    const h = world.heightTiles * TILE_SIZE;
    for (let i = 0; i < 10; i++) {
        for (let j = 0; j < 10; j++) {
            const x = -TILE_SIZE + ((w + 2 * TILE_SIZE) * i) / 9;
            const y = -TILE_SIZE + ((h + 2 * TILE_SIZE) * j) / 9;
            assert.equal(world.space.isWalkable(x, y), world.isWalkable(x, y), `at ${x},${y}`);
            assert.equal(world.space.isWalkable(x, y, 'nobody'), world.isWalkable(x, y, 'nobody'));
        }
    }
});

test('a fresh Engine leaves movementSystem.space null for a tile world', () => {
    const engine = new Engine(buildWorldFromMapData(mapData).world);
    assert.equal(engine.movementSystem.space, null);
});

test('movementSystem delegates to an owning space when set', () => {
    const engine = new Engine(buildWorldFromMapData(mapData).world);
    const calls = [];
    const space = {
        ownsMovement: true,
        moveTo: (...a) => { calls.push(['moveTo', ...a]); return true; },
        stop: (...a) => calls.push(['stop', ...a]),
        isMoving: () => true,
        update: (dt) => calls.push(['update', dt]),
        takeOutcomes: () => [{ fact: 'ARRIVED' }],
    };
    engine.movementSystem.space = space;
    const e = { id: 'e', components: { movement: {} }, position: { x: 0, y: 0 } };
    assert.equal(engine.movementSystem.moveTo(e, { x: 1, y: 2 }, { arrivalRadius: 3 }), true);
    engine.movementSystem.stop(e);
    assert.equal(engine.movementSystem.isMoving(e), true);
    engine.movementSystem.update(0.5, engine.world);
    assert.deepEqual(engine.movementSystem.takeOutcomes(), [{ fact: 'ARRIVED' }]);
    assert.deepEqual(calls.map((c) => c[0]), ['moveTo', 'stop', 'update']);
    assert.equal(e.components.movement.target, undefined);
});

test('World.spawnEntity / removeEntity call space.attach / space.detach', () => {
    const world = buildWorldFromMapData(mapData).world;
    const calls = [];
    world.space = { ...world.space, attach: (e) => calls.push(['attach', e.id]), detach: (id) => calls.push(['detach', id]), isWalkable: () => true };
    const e = { id: 'probe-1', position: { x: 0, y: 0 }, components: {}, tags: [] };
    world.spawnEntity(e);
    world.removeEntity('probe-1');
    assert.deepEqual(calls, [['attach', 'probe-1'], ['detach', 'probe-1']]);
});

test('delegated moveTo keeps the semantic commit: one event within arrivalRadius, none outside, none after stop', () => {
    const run = (endX, { stopFirst = false } = {}) => {
        const engine = new Engine(buildWorldFromMapData(mapData).world);
        let moving = true;
        const e = { id: 'e', components: { movement: {} }, position: { x: 0, y: 0 } };
        engine.movementSystem.space = { ownsMovement: true, moveTo: () => true, stop: () => {}, isMoving: () => moving, update: () => {}, takeOutcomes: () => [] };
        const events = [];
        engine.eventBus.on('movement:committed', (ev) => events.push(ev));
        engine.movementSystem.moveTo(e, { x: 100, y: 0 }, { arrivalRadius: 4, semanticCommit: { event: 'movement:committed', movementId: 'direct-move' } });
        if (stopFirst) engine.movementSystem.stop(e);
        engine.movementSystem.update(0.1, engine.world);
        assert.equal(events.length, 0, 'still moving: nothing yet');
        e.position.x = endX;
        moving = false;
        engine.movementSystem.update(0.1, engine.world);
        engine.movementSystem.update(0.1, engine.world);
        return events;
    };
    const within = run(98);
    assert.equal(within.length, 1);
    assert.equal(within[0].movementId, 'direct-move');
    assert.equal(run(50).length, 0);
    assert.equal(run(98, { stopFirst: true }).length, 0);
});
