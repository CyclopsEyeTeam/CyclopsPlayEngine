// RigSprite's pure parts (presentation only): motion read off the
// canonical position, screen facing from the camera's right, the
// billboard's corners, and the rig walking in step with real travel
// at the player's own speed. Run: node --test validation/rig-sprite.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { billboardCorners, cameraRight, motionFromPositions, screenFacing, RigSprite } from '../../src/space/geometry/rendering/rigSprite.js';

const json = path => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const material = json('../../src/space/geometry/vendor/cyclopsmotion/mono.json'), spec = json('../../src/space/geometry/vendor/cyclopsmotion/mono.rig.json');

test('motion from positions: ground speed ignores height; vertical speed is kept apart', () => {
    const m = motionFromPositions({ x: 0, y: 1, z: 0 }, { x: 0.03, y: 1.04, z: 0.04 }, 1 / 60);
    assert.ok(Math.abs(m.speed - 3) < 1e-9);
    assert.ok(Math.abs(m.vy - 2.4) < 1e-9);
    assert.deepEqual(motionFromPositions(null, { x: 1, y: 0, z: 0 }, 1 / 60), { speed: 0, vx: 0, vz: 0, vy: 0 });
});

test('screen facing: across the camera turns the character; toward or away keeps it', () => {
    const right = cameraRight({ x: 0, y: 7, z: 8 }, { x: 0, y: 0, z: 0 });   // home camera, looking down −z
    assert.deepEqual([+right.x.toFixed(6), +right.z.toFixed(6)], [1, 0]);
    assert.equal(screenFacing(3, 0, right), 1);
    assert.equal(screenFacing(-3, 0.2, right), -1);
    assert.equal(screenFacing(0.1, -3, right), 0, 'walking away from the camera');
    assert.equal(screenFacing(0, 0, right), 0);
    const side = cameraRight({ x: 8, y: 7, z: 0 }, { x: 0, y: 0, z: 0 });    // orbited a quarter turn
    assert.equal(screenFacing(0, -3, side), 1, 'the same walk reads differently once the camera has moved');
});

test('billboard corners: the anchor point sits on the feet, upright, across the camera', () => {
    const feet = { x: 2, y: 0, z: -1 }, right = { x: 1, z: 0 };
    const [bl, br, tr, tl] = billboardCorners(feet, right, 2, 3, 0.5, 0.8);
    const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
    assert.ok(near(bl, [1, -0.6, -1]), `bottom-left ${bl}`);
    assert.ok(near(tr, [3, 2.4, -1]), `top-right ${tr}`);
    assert.equal(br[1], bl[1]); assert.equal(tl[1], tr[1]);
    const u = (feet.x - bl[0]) / (br[0] - bl[0]), v = (tl[1] - feet.y) / (tl[1] - bl[1]);
    assert.ok(Math.abs(u - 0.5) < 1e-12 && Math.abs(v - 0.8) < 1e-12);
});

test('mono sized to the player: its drawing spans the body, the quad covers the drawing with room to swing', () => {
    const sprite = new RigSprite({ material, spec, metresTall: 1.7, topPx: 26, motion: { walkSpeed: 1.2, runSpeed: 3.0, stride: 0.75 } });
    assert.ok(Math.abs((spec.anchor[1] - 26) / sprite.pxPerMetre - 1.7) < 1e-9);
    assert.ok(sprite.sizeMetres[1] > 1.7 && sprite.sizeMetres[0] > 1.7);
    assert.ok(sprite.anchorUV[0] > 0.4 && sprite.anchorUV[0] < 0.6 && sprite.anchorUV[1] > 0.8 && sprite.anchorUV[1] < 1);
});

test('walking at the player\'s 3.2 m/s: steps match the ground covered, facing follows the screen, standing still settles', () => {
    const sprite = new RigSprite({ material, spec, metresTall: 1.7, topPx: 26, motion: { walkSpeed: 1.2, runSpeed: 3.0, stride: 0.75 } });
    const right = { x: 1, z: 0 }, events = [];
    let x = 0, frame;
    for (let i = 0; i <= 240; i++) { frame = sprite.track({ x, y: 0.85, z: 0 }, i * 1000 / 60, right); events.push(...frame.events); x -= 3.2 / 60; }
    const steps = events.filter(e => e.startsWith('step:')).length;
    // At full run the stride is 0.75 m × the run stride (1.35): two steps a cycle.
    const expected = (3.2 * 4) / (0.75 * 1.35) * 2;
    assert.ok(Math.abs(steps - expected) <= 3, `${steps} steps for ${expected.toFixed(1)}`);
    assert.equal(frame.facing, -1, 'walking left on screen faces left');
    for (let i = 241; i < 400; i++) frame = sprite.track({ x, y: 0.85, z: 0 }, i * 1000 / 60, right);
    assert.equal(frame.facing, -1, 'stopping keeps the facing');
    assert.ok(Math.abs(frame.pose.leg_l.rot) < 1 && Math.abs(frame.pose.leg_r.rot) < 1, 'legs back under the body');
});
