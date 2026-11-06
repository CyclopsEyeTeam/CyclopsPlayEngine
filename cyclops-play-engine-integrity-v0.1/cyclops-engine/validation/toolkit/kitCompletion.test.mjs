// Addendum final fix 1: a verb's conditions are re-checked when it completes, so team stock is never double-spent.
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
const { createMatch } = await E('src/match/Match.js');
const { PX_PER_METRE: M } = await E('src/space/spaceScale.js');

const arena = () => JSON.parse(readFileSync(join(FIXTURE, 'game.json'), 'utf8'));
let tokenN = 0;
const makeToken = () => (++tokenN).toString(16).padStart(16, '0');
const thing = (view, name) => [...view.units, ...view.scenery].find((t) => t.name === name);

/** Two seats, two plots each within reach of both, 5 gold: building costs 5. */
function buildMap() {
    const map = arena();
    map.kit.start = [];
    const kit = map.kit;
    kit.stock = { gold: { start: 5, label: 'gold' } };
    kit.kinds.plot = { label: 'Plot', size: { w: 0.6, d: 0.6, h: 0.2 }, color: '#665544' };
    kit.kinds.tower = { label: 'Tower', size: { w: 0.8, d: 0.8, h: 2 }, color: '#888888', solid: false };
    kit.verbs.push({ id: 'build', label: 'build tower', on: 'plot', range: 2, seconds: 0.5,
        if: [{ stock: 'gold', atLeast: 5 }],
        do: [{ spend: 'gold', amount: 5 }, { spawn: 'tower', at: '@target' }, { remove: '@target' }] });
    const at = (id, def, x, y) => ({ id, definition: `kit:${def}`, position: { x: x * M, y: y * M } });
    map.entities = map.entities.filter((e) => e.id === 'beacon');
    map.entities.push(at('seat-1', 'pad', 4, 12), at('seat-2', 'pad', 5, 12), at('plot-1', 'plot', 4.5, 10), at('plot-2', 'plot', 4.6, 10.4));
    return map;
}

test('two seats build on the same tick with 5 gold: exactly one tower, gold 0, the other build does nothing', () => {
    const match = createMatch({ map: buildMap(), makeToken });
    const a = match.join({ name: 'Ada' });
    const b = match.join({ name: 'Bo' });
    const ra = match.act(a.token, { do: 'click', ...pick(match.look(a.token), 'plot-1') });
    const rb = match.act(b.token, { do: 'click', ...pick(match.look(b.token), 'plot-2') });
    assert.equal(ra.lastClick, 'acted', JSON.stringify(ra));
    assert.equal(rb.lastClick, 'acted', JSON.stringify(rb));
    for (let i = 0; i < 90; i++) match.stepOnce();
    const towers = [...match.world.allEntities()].filter((e) => e.type === 'kit:tower');
    assert.equal(towers.length, 1, 'only one tower is built');
    assert.equal(match.runtime.stock.gold, 0, 'one spend, not two');
});
function pick(view, name) { const t = thing(view, name); assert.ok(t, `${name} in view`); return { x: t.x, y: t.y }; }
