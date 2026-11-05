import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PX_PER_METRE, toMetres, toPx, pxToM, mToPx } from '../../src/space/spaceScale.js';

test('PX_PER_METRE is 32', () => {
    assert.equal(PX_PER_METRE, 32);
});

test('toPx(toMetres(p)) round-trips a Play Engine point', () => {
    const p = { x: 96, y: -64, z: 16 };
    assert.deepEqual(toPx(toMetres(p)), p);
});

test('toMetres maps ground x/y and feet height z to the Ethereal frame', () => {
    assert.deepEqual(toMetres({ x: 32, y: 64 }), { x: 1, y: 0, z: 2 });
});

test('pxToM and mToPx convert scalars', () => {
    assert.equal(pxToM(48), 1.5);
    assert.equal(mToPx(1.5), 48);
});
