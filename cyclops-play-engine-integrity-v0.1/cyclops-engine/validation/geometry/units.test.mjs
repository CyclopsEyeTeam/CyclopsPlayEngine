import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UNIT_CHECKS } from './units.js';

for (const [name, run] of Object.entries(UNIT_CHECKS)) {
    test(name, () => {
        const { ok, extra } = run();
        assert.ok(ok, extra);
    });
}

test('agent seat: every action takes at least the browser agent pace', async () => {
    const { openSeat, SEAT_ACTION_TICKS } = await import('../../src/space/geometry/agent-seat.mjs');
    assert.equal(SEAT_ACTION_TICKS, 9);
    const seat = openSeat();
    const hero = seat.look().units.find((u) => u.name === 'hero');
    seat.click(hero.x, hero.y);
    const before = seat.look().units.find((u) => u.name === 'hero');
    seat.click(hero.x, Math.max(5, hero.y - 150));
    const after = seat.look().units.find((u) => u.name === 'hero');
    // 9 ticks at 3.2 m/s is ~0.48 m of walking, visible on screen.
    assert.ok(Math.hypot(after.x - before.x, after.y - before.y) > 5, JSON.stringify({ before, after }));
    assert.equal(seat.click(-1, 10).ok, false);
});
