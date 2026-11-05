// Space boundary: the one place the two frames meet.
//
// Play Engine space: pixels. position.x and position.y are ground coordinates,
// position.z is feet height above the ground.
// Ethereal (3D world) space: metres. x and z are ground coordinates, y is up.
//
// Every conversion between the two frames goes through this module. Nothing
// else should swap axes or scale by PX_PER_METRE.

export const PX_PER_METRE = 32;

export function pxToM(n) {
    return n / PX_PER_METRE;
}

export function mToPx(n) {
    return n * PX_PER_METRE;
}

// Play Engine px -> Ethereal metres. Axes map as: px.x -> x, px.z -> y (up), px.y -> z (ground).
export function toMetres({ x, y, z = 0 }) {
    return { x: pxToM(x), y: pxToM(z), z: pxToM(y) };
}

// Ethereal metres -> Play Engine px. Inverse of toMetres.
export function toPx({ x, y, z }) {
    return { x: mToPx(x), y: mToPx(z), z: mToPx(y) };
}
