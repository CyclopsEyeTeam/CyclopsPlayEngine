import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshRoom, runSession, PROOFS, ROOM, reflectAcrossLedge, ledgePoint, LEDGE_HALF_Z, clickGround, isClearTarget } from './click-proofs.js';

const run = (name, opts) => runSession(freshRoom(ROOM), PROOFS[name].start, PROOFS[name].clicks, { offset: PROOFS[name].offset, ...opts });

for (const name of ['ledge-tip', 'ledge-tip-mirrored', 'ledge-slant-wedge', 'pillar-circle']) {
    test(name, () => {
        const r = run(name);
        console.log(`# ${name}: clipTicks=${r.clipTicks} deadClicks=${r.deadClicks} refusedClear=${r.refusedClear}`);
        assert.equal(r.clipTicks, 0); assert.equal(r.deadClicks, 0); assert.equal(r.refusedClear, 0);
    });
}

// Production arms Contextual Projection 'local' (game/main.js); the
// sessions above run the engine default (off). Same laws under 'local'.
test('proof sessions under the production default (project=local)', () => {
    const local = (name) => {
        const ctx = freshRoom(ROOM); ctx.input.projectMode = 'local';
        return runSession(ctx, PROOFS[name].start, PROOFS[name].clicks, { offset: PROOFS[name].offset });
    };
    for (const name of ['ledge-tip', 'ledge-tip-mirrored', 'ledge-slant-wedge', 'pillar-circle']) {
        const r = local(name);
        assert.equal(r.clipTicks, 0, name); assert.equal(r.deadClicks, 0, name); assert.equal(r.refusedClear, 0, name);
    }
    const a = local('ledge-tip'), b = local('ledge-tip-mirrored');
    a.clicks.forEach((c, i) => {
        const e = reflectAcrossLedge(c.end);
        assert.ok(Math.hypot(e.x - b.clicks[i].end.x, e.z - b.clicks[i].end.z) < 1e-6, `local mirror click ${i}`);
    });
});

test('slanted-ray tip click', () => {
    const ctx = freshRoom(ROOM);
    const r = runSession(ctx, PROOFS['ledge-tip'].start, [PROOFS['ledge-tip'].clicks[0]]);
    const c = r.clicks[0];
    assert.equal(c.accepted, true, `refused: ${c.reason}`);
    assert.ok(Math.hypot(c.end.x - c.target.x, c.end.z - c.target.z) <= 0.15, `ended ${JSON.stringify(c.end)} vs ${JSON.stringify(c.target)}`);
});

test('ledge-tip mirrored', () => {
    const a = run('ledge-tip'), b = run('ledge-tip-mirrored');
    const reflect = reflectAcrossLedge;
    a.clicks.forEach((c, i) => {
        const e = reflect(c.end);
        assert.ok(Math.hypot(e.x - b.clicks[i].end.x, e.z - b.clicks[i].end.z) < 1e-6,
            `click ${i}: reflected ${JSON.stringify(e)} vs mirrored ${JSON.stringify(b.clicks[i].end)}`);
    });
});

test('rapid session', () => {
    const r = runSession(freshRoom(ROOM), PROOFS['rapid-tip'].start, PROOFS['rapid-tip'].clicks, { restBetween: false });
    console.log(`# rapid-tip: clipTicks=${r.clipTicks} deadClicks=${r.deadClicks} refusedClear=${r.refusedClear}`);
    assert.equal(r.clipTicks, 0); assert.equal(r.refusedClear, 0);
});

test('near-face click resolves', () => {
    // Click 0.2 m from ledge-angled's side-A face: inside the actor
    // margin, so not clear. Approached obliquely from side A, and from
    // behind (side B), where the nearest clear point is round the tip.
    for (const [label, start] of [['side A oblique', ledgePoint(-1.2, 1.6)], ['from behind', ledgePoint(1.5, -1.0)]]) {
        const ctx = freshRoom(ROOM);
        const click = ledgePoint(1.5, LEDGE_HALF_Z + 0.2);
        const r = runSession(ctx, start, [click]);
        const c = r.clicks[0];
        assert.equal(c.clear, false, `${label}: the near-face click itself must not be clear`);
        assert.equal(c.accepted, true, `${label}: refused: ${c.reason}`);
        assert.equal(r.clipTicks, 0, `${label}: clip ticks`);
        assert.ok(Math.hypot(c.end.x - click.x, c.end.z - click.z) <= 0.5, `${label}: ended ${JSON.stringify(c.end)} vs click ${JSON.stringify(click)}`);
        assert.ok(isClearTarget(ctx.world, ctx.player, c.end.x, c.end.z), `${label}: end is not a clear point`);
    }
});

test('far-side bounded', () => {
    // A click ~9 m away behind the long ledge: _resolveClick returns in
    // under 50 ms and either accepts or fires a refusal; never throws.
    const ctx = freshRoom(ROOM);
    const start = ledgePoint(3, 3.5), click = ledgePoint(-2, -4);
    assert.ok(Math.hypot(click.x - start.x, click.z - start.z) > 8.5);
    runSession(ctx, start, []);
    const t0 = performance.now();
    clickGround(ctx.input, click.x, click.z);
    const ms = performance.now() - t0;
    const accepted = ctx.input.lastResolvedDestination !== null;
    assert.ok(accepted || typeof ctx.input.lastInvalidClickReason === 'string', 'neither accepted nor refused');
    console.log(`# far-side: ${accepted ? 'accepted' : ctx.input.lastInvalidClickReason} in ${ms.toFixed(1)} ms`);
    assert.ok(ms < 50, `_resolveClick took ${ms.toFixed(1)} ms`);
});

// ---- final review proofs -------------------------------------------------
import { runProof, ledgeLateral, reflectAcrossLedge as reflectL } from './click-proofs.js';

for (const project of [null, 'local']) {
    const tag = project ? ' (project=local)' : '';
    test(`corridor wall-top click stays on the actor's side${tag}`, () => {
        // The ray meets corr-north's top (z 7.3-7.7) before the floor at
        // (3, 6.6): the click resolves beside the wall. The walk must be
        // the short one to the actor's (south) side, not ~9.7 m round the
        // wall end. (The floor point itself is not what the ray hit, so
        // the dead-click count does not apply to this click.)
        const r = runProof('corridor-wall-top', { project });
        const c = r.clicks[0];
        console.log(`# corridor-wall-top${tag}: path=${c.path.toFixed(2)} end=(${c.end.x.toFixed(3)}, ${c.end.z.toFixed(3)})`);
        assert.equal(c.accepted, true, `refused: ${c.reason}`);
        assert.ok(c.beside, 'resolved beside the wall');
        assert.equal(r.clipTicks, 0);
        assert.ok(c.path <= 1.5, `walked ${c.path.toFixed(2)} m`);
        assert.ok(c.end.z < 7.3, `ended at z ${c.end.z.toFixed(3)}, past the wall`);
    });

    test(`mid-ledge-top click stays on the actor's side, mirror-exact${tag}`, () => {
        const a = runProof('mid-ledge-top', { project }), b = runProof('mid-ledge-top-mirrored', { project });
        for (const r of [a, b]) {
            const c = r.clicks[0];
            assert.equal(c.accepted, true, `refused: ${c.reason}`);
            assert.ok(c.beside, 'resolved beside the ledge');
            assert.equal(r.clipTicks, 0);
            assert.ok(c.path <= 1.5, `walked ${c.path.toFixed(2)} m`);
        }
        // Actor's side: same lateral sign as the start (side A, +l).
        assert.ok(ledgeLateral(a.clicks[0].end) > 0, 'ended on side A (the actor\'s)');
        const e = reflectL(a.clicks[0].end);
        assert.ok(Math.hypot(e.x - b.clicks[0].end.x, e.z - b.clicks[0].end.z) < 1e-6, 'mirror');
        console.log(`# mid-ledge-top${tag}: path=${a.clicks[0].path.toFixed(2)}`);
    });

    test(`pillar side onto ramp: six slope clicks walked onto${tag}`, () => {
        const r = runProof('pillar-side-onto-ramp', { project });
        r.clicks.forEach((c, i) => assert.ok(c.clear, `click ${i} should be clear`));
        console.log(`# pillar-side-onto-ramp${tag}: clipTicks=${r.clipTicks} deadClicks=${r.deadClicks} refusedClear=${r.refusedClear} ends=${r.clicks.map((c) => Math.hypot(c.end.x - c.target.x, c.end.z - c.target.z).toFixed(3)).join(',')}`);
        assert.equal(r.clipTicks, 0); assert.equal(r.deadClicks, 0); assert.equal(r.refusedClear, 0);
    });
}
