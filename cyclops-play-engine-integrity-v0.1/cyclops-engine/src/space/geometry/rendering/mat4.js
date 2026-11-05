// mat4 — minimal pure 4x4 math for the V0 renderer.
//
// Row-major arrays of 16. Dependency-free and DOM-free so headless Node
// tests prove projection behaviour. Only what V0 needs: identity,
// multiply, perspective, lookAt, translate, rotY, scale, compose, point.

export function identity() {
    return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

// Column-major throughout (WebGL convention): element (row r, col c)
// lives at index c * 4 + r. All literals above follow this layout.
export function multiply(a, b) {
    const out = new Array(16).fill(0);
    for (let c = 0; c < 4; c++) {
        for (let r = 0; r < 4; r++) {
            out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1]
                + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
        }
    }
    return out;
}

export function perspective(fovYRadians, aspect, near, far) {
    const f = 1 / Math.tan(fovYRadians / 2);
    const range = 1 / (near - far);
    return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * range, -1, 0, 0, 2 * far * near * range, 0];
}

function subtract(a, b) {
    return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function normalize(v) {
    const len = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z) || 1;
    return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function cross(a, b) {
    return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}

function dot(a, b) {
    return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function lookAt(eye, center, up = { x: 0, y: 1, z: 0 }) {
    const f = normalize(subtract(center, eye));
    const s = normalize(cross(f, up));
    const u = cross(s, f);
    return [
        s.x, u.x, -f.x, 0,
        s.y, u.y, -f.y, 0,
        s.z, u.z, -f.z, 0,
        -dot(s, eye), -dot(u, eye), dot(f, eye), 1,
    ];
}

export function translation(x, y, z) {
    return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
}

export function rotationY(yaw) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
}

export function scaling(k) {
    return [k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, 0, 0, 0, 1];
}

/** MVP for one entity from the canonical Transform: T * R * S. */
export function modelOf(transform) {
    const p = transform.position;
    return multiply(translation(p.x, p.y, p.z), multiply(rotationY(transform.yaw), scaling(transform.scale)));
}

/** Transform a point by a row-major matrix; returns {x, y, z} (divides by w). */
export function transformPoint(m, point) {
    const x = point.x, y = point.y, z = point.z;
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    return {
        x: (m[0] * x + m[4] * y + m[8] * z + m[12]) / w,
        y: (m[1] * x + m[5] * y + m[9] * z + m[13]) / w,
        z: (m[2] * x + m[6] * y + m[10] * z + m[14]) / w,
    };
}
