// world3dPage's DOM-free wiring (buildSession): both 3D seeds boot, pick the
// right mode, step without error, and each real mover updates once per step.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { installHeadless } from '../../../lounge/headless.mjs';

const ENGINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
installHeadless();
const { buildSession } = await import(join(ENGINE, 'src/space/world3dPage.js'));
const seed = (id) => JSON.parse(readFileSync(join(ENGINE, 'src/content/seed', `${id}.map.json`), 'utf8'));

test('proof-room-3d: single actor, steps, a move intent walks the player', () => {
    const s = buildSession(seed('proof-room-3d'));
    assert.equal(s.multi, false);
    assert.equal(s.controls, null);
    assert.equal(s.space.bodies().length, 1);
    const before = { ...s.player.position };
    s.engine.intentSystem.setIntent(s.player.id, { type: 'move', position: { x: before.x + 96, y: before.y } });
    for (let i = 0; i < 60; i++) s.engine.update(1 / 60);
    assert.ok(Math.hypot(s.player.position.x - before.x, s.player.position.y - before.y) > 1, 'player moved');
});

test('units-room-3d: units mode, six bodies, movers update once per step', () => {
    const s = buildSession(seed('units-room-3d'));
    assert.equal(s.multi, true);
    assert.equal(s.space.bodies().length, 6);
    assert.equal(s.controls.units().length, 6);
    const counts = new Map();
    for (const b of s.space.bodies()) {
        const m = s.space.mover(b.id);
        const real = m.update.bind(m);
        m.update = () => { counts.set(b.id, (counts.get(b.id) ?? 0) + 1); return real(); };
        s.controls.mover(b.id); // control's view of the same mover
    }
    s.controls.update(1 / 60);
    s.engine.update(1 / 60);
    for (const b of s.space.bodies()) assert.equal(counts.get(b.id), 1, `${b.id} updated once`);
    for (let i = 0; i < 10; i++) { s.controls.update(1 / 60); s.engine.update(1 / 60); s.pulses.update(1 / 60); }
});
