// The lounge plays tile maps only (ruling R15), except folder games (Task 9, G8): any
// saved map with a `space` key is refused at validation, with the arena-3d base hint,
// in the same issues-string reply shape as any other.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateMapFor } from '../saved.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ENGINE = join(HERE, '..', '..', 'cyclops-engine');
const seed = (n) => JSON.parse(readFileSync(join(ENGINE, 'src/content/seed', n), 'utf8'));
const REFUSAL = '3D games open from the arena-3d base: base arena-3d --to <folder>';

test('validateMapFor refuses proof-room-3d on every base', async () => {
    for (const base of ['place', 'goblin-bell-slingshot']) {
        const issues = await validateMapFor(ENGINE, seed('proof-room-3d.map.json'), base);
        assert.ok(Array.isArray(issues) && issues.every((i) => typeof i === 'string'));
        assert.ok(issues.includes(REFUSAL), `${base}: ${JSON.stringify(issues)}`);
    }
});

test('validateMapFor refuses a room-less geometry map, naming the missing room too', async () => {
    const bare = { ...seed('proof-room-3d.map.json'), space: { kind: 'geometry' } };
    const issues = await validateMapFor(ENGINE, bare, 'place');
    assert.ok(issues.includes(REFUSAL));
    assert.ok(issues.some((i) => i.startsWith('space-room-missing at space.room.space.footprint')), JSON.stringify(issues));
});

test('a tile map is not refused for being 3D', async () => {
    const issues = await validateMapFor(ENGINE, seed('the-commons.map.json'), 'place');
    assert.ok(!issues.includes(REFUSAL));
});

test('the lounge catalogue leaves out 3D rooms (entry world3d.html) that Home lists', async () => {
    const { listCreations } = await import('../session.mjs');
    const home = JSON.parse(readFileSync(join(ENGINE, 'src/content/creations.json'), 'utf8')).creations;
    const threeD = home.filter((c) => c.entry === 'world3d.html').map((c) => c.id);
    assert.ok(threeD.includes('proof-room-3d') && threeD.includes('units-room-3d'), 'Home lists the 3D rooms');
    const { creations } = await listCreations(ENGINE);
    const ids = creations.map((c) => c.id);
    for (const id of threeD) assert.ok(!ids.includes(id), `${id} is not in the lounge listing`);
    assert.ok(creations.every((c) => c.page !== 'world3d.html'));
    assert.ok(ids.includes('goblin-bell-slingshot'), 'tile creations are still listed');
});
