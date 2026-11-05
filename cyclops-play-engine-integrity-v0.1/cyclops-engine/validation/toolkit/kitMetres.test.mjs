// G5: metres on geometry kits, edge spawns, space bounds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installHeadless, engineImport } from '../../../lounge/headless.mjs';

const ENGINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
installHeadless();
const E = (p) => engineImport(ENGINE, p);
const { checkKit, compileEffects, resolveEdgePoint, makeRng, KIT_EVENTS } = await E('src/content/playKit.js');
const { buildWorldFromMapData } = await E('src/content/MapSerializer.js');
const { World, TILE_SIZE } = await E('src/world/World.js');

const here = dirname(fileURLToPath(import.meta.url));
const load = (p) => JSON.parse(readFileSync(p, 'utf8'));
const unitsRoom = () => buildWorldFromMapData(load(join(ENGINE, 'src/content/seed/units-room-3d.map.json'))).world;
const solidRim = () => buildWorldFromMapData(load(join(here, 'fixtures/solid-rim-room-3d.map.json'))).world;

const GEO = {
    kinds: { tower: { size: { w: 1, d: 1, h: 3 } }, mite: { size: { w: 0.5, d: 0.5, h: 0.5 }, speed: 2 } },
    verbs: [{ id: 'poke', on: 'tower', range: 2, do: [{ spawn: 'mite', at: { x: 2, y: 3 } }] }],
};

test('geometry kit sizes and points are metres, stored as px', () => {
    const { kit, issues } = checkKit(GEO, { space: 'geometry' });
    assert.deepEqual(issues, []);
    assert.equal(kit.kinds.tower.size3d.h, 3);
    assert.deepEqual(kit.kinds.tower.size3d, { w: 1, d: 1, h: 3 });
    assert.equal(kit.verbs[0].range, 64);
    assert.deepEqual(kit.verbs[0].do[0].at, { x: 64, y: 96 });
    const edge = checkKit({ ...GEO, start: [{ spawn: 'mite', at: { edge: 'north', inset: 2 } }] }, { space: 'geometry' });
    assert.deepEqual(edge.issues, []);
    assert.deepEqual(edge.kit.start[0].at, { edge: 'north', inset: 64 });
});

test('tile kit with {w,d,h} size is refused, and the reverse', () => {
    const t = checkKit(GEO);
    assert.ok(t.issues.some((i) => i.includes('kit.kinds.tower.size')), t.issues.join('|'));
    const g = checkKit({ kinds: { a: { size: 10 } }, verbs: GEO.verbs.map((v) => ({ ...v, on: 'a' })) }, { space: 'geometry' });
    assert.ok(g.issues.some((i) => i.includes('kit.kinds.a.size')), g.issues.join('|'));
    const big = checkKit({ kinds: { a: { size: { w: 21, d: 1, h: 1 } } }, verbs: [{ id: 'x', on: 'a', do: [{ say: 'hi' }] }] }, { space: 'geometry' });
    assert.ok(big.issues.some((i) => i.includes('kit.kinds.a.size')));
    // tile kits stay exactly as they were
    const ok = checkKit({ kinds: { a: { size: 10 } }, verbs: [{ id: 'x', on: 'a', range: 32, do: [{ say: 'hi' }] }] });
    assert.deepEqual(ok.issues, []);
    assert.equal(ok.kit.kinds.a.size, 10);
    assert.equal(ok.kit.verbs[0].range, 32);
});

test('edge spec is checked', () => {
    const bad = checkKit({ ...GEO, start: [{ spawn: 'mite', at: { edge: 'up' } }] }, { space: 'geometry' });
    assert.ok(bad.issues.some((i) => i.includes('edge')));
    const badInset = checkKit({ ...GEO, start: [{ spawn: 'mite', at: { edge: 'any', inset: -1 } }] }, { space: 'geometry' });
    assert.ok(badInset.issues.some((i) => i.includes('inset')));
    const tile = checkKit({ kinds: { a: {} }, verbs: [{ id: 'x', on: 'a', do: [{ say: 'hi' }] }], start: [{ spawn: 'a', at: { edge: 'east' } }] });
    assert.deepEqual(tile.issues, []);
    assert.deepEqual(tile.kit.start[0].at, { edge: 'east', inset: TILE_SIZE });
});

test('space.bounds() is px: tiles and geometry', () => {
    const w = new World(5, 4);
    assert.deepEqual(w.space.bounds(), { minX: 0, minY: 0, maxX: 5 * TILE_SIZE, maxY: 4 * TILE_SIZE });
    assert.deepEqual(unitsRoom().space.bounds(), { minX: 0, minY: 0, maxX: 20 * 32, maxY: 16 * 32 });
});

test('edge spawns land on the rim, inset, walkable, same for same seed', () => {
    const run = () => {
        const world = unitsRoom();
        const rng = makeRng(7, 'edge');
        const pts = [];
        for (let i = 0; i < 50; i++) pts.push(resolveEdgePoint({ edge: 'any', inset: 32 }, { world, rng }));
        return { world, pts };
    };
    const a = run(), b = run();
    assert.deepEqual(a.pts, b.pts);
    const bd = a.world.space.bounds();
    for (const p of a.pts) {
        assert.ok(p, 'every spawn found room');
        assert.ok(a.world.space.isWalkable(p.x, p.y));
        const onRim = [Math.abs(p.x - (bd.minX + 32)), Math.abs(p.x - (bd.maxX - 32)), Math.abs(p.y - (bd.minY + 32)), Math.abs(p.y - (bd.maxY - 32))].some((d) => d < 1e-6);
        assert.ok(onRim, `${p.x},${p.y} is on the inset rim`);
        assert.ok(p.x >= bd.minX + 32 - 1e-6 && p.x <= bd.maxX - 32 + 1e-6 && p.y >= bd.minY + 32 - 1e-6 && p.y <= bd.maxY - 32 + 1e-6);
    }
    for (const side of ['north', 'south', 'east', 'west']) {
        const p = resolveEdgePoint({ edge: side, inset: 32 }, { world: a.world, rng: makeRng(1, side) });
        const want = { north: ['y', bd.minY + 32], south: ['y', bd.maxY - 32], west: ['x', bd.minX + 32], east: ['x', bd.maxX - 32] }[side];
        assert.ok(Math.abs(p[want[0]] - want[1]) < 1e-6, side);
    }
});

test('edge spawn through compileEffects is seeded; default inset is 1 m / 1 tile', () => {
    const { kit } = checkKit({ ...GEO, start: [{ spawn: 'mite', at: { edge: 'any' } }] }, { space: 'geometry' });
    assert.equal(kit.start[0].at.inset, 32);
    const world = unitsRoom();
    const actor = { id: 'a', position: { x: 0, y: 0 } };
    const spawnAt = () => { const fx = compileEffects(kit.start, { actor, world, kit, run: 1, rng: makeRng(3, 'start') }); return fx[0].factory().position; };
    assert.deepEqual(spawnAt(), spawnAt());
});

test('edge with no walkable rim refuses with a say, routine continues', () => {
    const world = solidRim();
    assert.equal(resolveEdgePoint({ edge: 'north', inset: 32 }, { world, rng: makeRng(1, 'x') }), null);
    const { kit, issues } = checkKit({ ...GEO, start: [{ spawn: 'mite', at: { edge: 'north' } }, { say: 'still here' }] }, { space: 'geometry' });
    assert.deepEqual(issues, []);
    const fx = compileEffects(kit.start, { actor: { id: 'a', position: { x: 0, y: 0 } }, world, kit, run: 1, rng: makeRng(1, 'start') });
    assert.equal(fx.length, 2);
    assert.equal(fx[0].type, 'emitEvent');
    assert.equal(fx[0].eventName, KIT_EVENTS.say);
    assert.equal(fx[0].payload.text, 'no room to spawn mite at the north edge');
    assert.equal(fx[1].payload.text, 'still here');
});
