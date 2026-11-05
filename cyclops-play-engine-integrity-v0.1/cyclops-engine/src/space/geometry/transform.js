// Transform — the ONE canonical spatial representation in Ethereal.
//
// Every boundary (World, movement, collision, camera, serialization,
// rendering) consumes this exact shape. There is no separate render
// position: presentation observes `entity.transform` and nothing else.
//
//   { position: { x, y, z }, yaw, scale }
//
// - `position` is in metres, world space, right-handed, +Y up.
// - `yaw` is rotation about +Y in radians. Full 3-axis orientation is
//   deliberately absent: V0 creation pressure needs only facing.
// - `scale` is a single uniform factor (> 0).
//
// Validation is fail-closed: `validateTransform` returns a list of precise
// diagnostics (empty = valid). The strict map loader rejects on any entry.

export function validateTransform(t, path = 'transform') {
    const issues = [];
    const fail = (sub, problem, expected, actual, hint) => issues.push({
        path: sub ? `${path}.${sub}` : path, problem, expected, actual, hint,
    });
    if (typeof t !== 'object' || t === null || Array.isArray(t)) {
        fail('', 'not-an-object', '{position, yaw, scale}', typeof t, 'author a transform object');
        return issues;
    }
    const p = t.position;
    if (typeof p !== 'object' || p === null || Array.isArray(p)) {
        fail('position', 'not-an-object', '{x, y, z} of finite numbers', typeof p, 'author position explicitly');
    } else {
        for (const axis of ['x', 'y', 'z']) {
            if (typeof p[axis] !== 'number' || !Number.isFinite(p[axis])) {
                fail(`position.${axis}`, 'non-finite-coordinate', 'a finite number', JSON.stringify(p[axis]), 'use a finite number');
            }
        }
    }
    if (typeof t.yaw !== 'number' || !Number.isFinite(t.yaw)) {
        fail('yaw', 'non-finite-yaw', 'a finite number (radians about +Y)', JSON.stringify(t.yaw), 'face somewhere definite');
    }
    if (typeof t.scale !== 'number' || !Number.isFinite(t.scale) || t.scale <= 0) {
        fail('scale', 'bad-scale', 'a finite number > 0', JSON.stringify(t.scale), 'scale positively or omit the field');
    }
    return issues;
}

export function isValidTransform(t) {
    return validateTransform(t).length === 0;
}

export function cloneTransform(t) {
    return {
        position: { x: t.position.x, y: t.position.y, z: t.position.z },
        yaw: t.yaw,
        scale: t.scale,
    };
}

/** Facing vector on the XZ plane derived from yaw. Pure; used by movement. */
export function facingOf(yaw) {
    return { x: Math.sin(yaw), z: Math.cos(yaw) };
}
