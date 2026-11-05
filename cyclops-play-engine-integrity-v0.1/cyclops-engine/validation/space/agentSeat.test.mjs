// The headless agent seat (space/geometry/agent-seat.mjs) plays the scripted
// units session the browser agent can play: box-select everyone, order them
// past the pillar, split the hero off to the ledge. The referee counts clip
// ticks (a unit's pose not free = inside a solid) every simulated tick.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openSeat } from '../../src/space/geometry/agent-seat.mjs';

test('agent seat: scripted session never clips, nobody is lost', () => {
    const seat = openSeat();
    let v = seat.look();
    const names = v.units.map((u) => u.name).sort();
    assert.ok(names.length >= 2, 'several units seen at the start');
    const xs = v.units.map((u) => u.x), ys = v.units.map((u) => u.y);
    assert.equal(seat.drag(Math.min(...xs) - 30, Math.min(...ys) - 30, Math.max(...xs) + 30, Math.max(...ys) + 30).ok, true);
    assert.deepEqual(seat.look().selected.slice().sort(), names, 'box selected every unit');
    const pillar = v.scenery.find((s) => s.name === 'pillar');
    assert.ok(pillar, 'pillar seen');
    assert.equal(seat.click(pillar.x, Math.max(5, pillar.y - 60)).ok, true);
    seat.wait(8000);
    v = seat.look();
    assert.deepEqual(v.units.map((u) => u.name).sort(), names, 'every unit still seen after the order');
    const hero = v.units.find((u) => u.name === 'hero');
    if (hero) {
        seat.press('Escape');
        seat.click(hero.x, hero.y);
        const ledge = v.scenery.find((s) => s.name === 'ledge-angled');
        assert.ok(ledge, 'ledge seen');
        assert.equal(seat.click(ledge.x + 40, ledge.y + 30).ok, true);
        seat.wait(8000);
    }
    v = seat.look();
    assert.deepEqual(v.units.map((u) => u.name).sort(), names, 'every unit still seen at the end');
    assert.equal(seat.referee().clipTicks, 0, 'no unit was ever inside a solid');
});
