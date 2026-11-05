// Geometry maps are ordinary MapData: load, round trip, validate.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installHeadless, engineImport } from '../../../lounge/headless.mjs';

const ENGINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
installHeadless();
const { buildWorldFromMapData, serializeWorld } = await engineImport(ENGINE, 'src/content/MapSerializer.js');
const { validateAuthoredMapData } = await engineImport(ENGINE, 'src/content/AuthoringReferenceValidator.js');
const { Engine } = await engineImport(ENGINE, 'src/engine/Engine.js');
const seed = (n) => JSON.parse(readFileSync(join(ENGINE, 'src/content/seed', n), 'utf8'));

test('proof-room-3d loads as a geometry world; the player has a body', () => {
    const map = seed('proof-room-3d.map.json');
    const { world, player } = buildWorldFromMapData(map);
    assert.equal(world.space.kind, 'geometry');
    assert.equal(world.widthTiles, 20);
    assert.equal(world.heightTiles, 16);
    assert.ok(world.space.bodies().some((b) => b.id === player.id));
    assert.doesNotThrow(() => new Engine(world));
});

test('units-room-3d: five unit3d entities each get a body', () => {
    const { world } = buildWorldFromMapData(seed('units-room-3d.map.json'));
    const ids = world.space.bodies().map((b) => b.id).sort();
    assert.deepEqual(ids, ['player', 'unit-2', 'unit-3', 'unit-4', 'unit-5', 'unit-6']);
});

for (const name of ['proof-room-3d.map.json', 'units-room-3d.map.json']) {
    test(`${name}: space round-trips and a second save is identical`, () => {
        const map = seed(name);
        const save1 = serializeWorld(buildWorldFromMapData(map).world);
        assert.equal(JSON.stringify(save1.space), JSON.stringify(map.space));
        const save2 = serializeWorld(buildWorldFromMapData(JSON.parse(JSON.stringify(save1))).world);
        assert.equal(JSON.stringify(save2), JSON.stringify(save1));
        assert.equal(JSON.stringify(save1), JSON.stringify(map));
    });
}

test('canvas.map.json still loads as tiles', () => {
    const map = seed('canvas.map.json');
    const { world } = buildWorldFromMapData(map);
    assert.equal(world.space.kind, 'tiles');
    assert.equal(serializeWorld(world).space, undefined);
});

test('validator: unknown space kind, negative footprint, seeds pass', () => {
    const issues = validateAuthoredMapData({ space: { kind: 'voxels' } });
    assert.ok(issues.some((i) => i.code === 'unknown-space-kind' && i.path === 'space.kind'));
    for (const n of ['proof-room-3d.map.json', 'units-room-3d.map.json']) {
        assert.deepEqual(validateAuthoredMapData(seed(n)), []);
    }
    const bad = seed('proof-room-3d.map.json');
    bad.space.room.space.footprint = [[-1, 0], [5, 0], [5, 5], [-1, 5]];
    assert.ok(validateAuthoredMapData(bad).some((i) => i.code === 'space-outside-tiles' && i.path === 'space.room.space.footprint'));
});

test('validator: a geometry space without a room footprint of 3+ points is space-room-missing', () => {
    const at = (space) => validateAuthoredMapData({ space }).filter((i) => i.code === 'space-room-missing');
    for (const space of [{ kind: 'geometry' }, { kind: 'geometry', room: {} }, { kind: 'geometry', room: { space: { footprint: [[0, 0], [1, 0]] } } }, { kind: 'geometry', room: { space: { footprint: 'square' } } }]) {
        assert.deepEqual(at(space).map((i) => i.path), ['space.room.space.footprint'], JSON.stringify(space));
    }
    assert.deepEqual(at({ kind: 'voxels' }), [], 'tiles/other kinds are not asked for a room');
    assert.deepEqual(at(seed('proof-room-3d.map.json').space), []);
});
