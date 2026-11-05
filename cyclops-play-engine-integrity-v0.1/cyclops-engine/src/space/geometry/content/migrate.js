// migrateV1toV2 — pure data migration from the preserved V0 room
// representation (formatVersion 1: bounds + floor/wall entities) into
// format V2 (space footprint + derived perimeter).
//
// Lives in GAME because it names game surface ids. Engine stays
// game-vocabulary-free: the v2 loader refuses v1 outright.
//
// Migration rule (deterministic, no guessing):
// - footprint = bounds expanded outward by wallThickness on all sides,
//   so derived perimeter walls land exactly on the old wall volumes;
// - wall entities coinciding (within epsilon) with a derived wall are
//   dropped — they ARE the derived truth, not separate solids;
// - non-coinciding wall entities are kept as authored solids;
// - floor entities are dropped (space subsumes them);
// - all other entities pass through untouched.
// wallThickness derives from the data (min wall cross-section), never
// from a magic number.

export const MIGRATION_EPSILON = 1e-9;

function wallThicknessFrom(v1) {
    let t = Infinity;
    for (const e of v1.entities ?? []) {
        if (e.definition !== 'wall' || !e.params?.size) continue;
        t = Math.min(t, e.params.size.x, e.params.size.z);
    }
    if (!Number.isFinite(t)) throw new Error('[migrate] v1 room has no wall entities to derive thickness from');
    return t;
}

function footprintFromBounds(bounds, t) {
    const x = bounds.x + t / 2;
    const z = bounds.z + t / 2;
    return [[-x, -z], [x, -z], [x, z], [-x, z]];
}

function close(a, b) {
    return Math.abs(a - b) <= MIGRATION_EPSILON;
}

/**
 * Would this wall entity coincide with a derived perimeter wall?
 * Compared in the footprint plane (center x/z, yaw, x/z extents) with
 * boxes canonicalized (x/z swap + quarter turn is the same volume):
 * derived walls take full room height while V0 walls were shorter, so
 * height is deliberately not compared — blocking at actor level is
 * identical, and the room owns one wall height from here on.
 */
function canonicalFrame(yaw, sizeX, sizeZ) {
    let y = yaw, sx = sizeX, sz = sizeZ;
    if (sx < sz) {
        [sx, sz] = [sz, sx];
        y += Math.PI / 2;
    }
    y = ((y % Math.PI) + Math.PI) % Math.PI;
    return { yaw: y, sizeX: sx, sizeZ: sz };
}

function coincidesWithPerimeter(space, wall) {
    const p = wall.transform.position;
    const s = wall.params.size;
    const got = canonicalFrame(wall.transform.yaw, s.x, s.z);
    for (let i = 0; i < space.footprint.length; i++) {
        const [x1, z1] = space.footprint[i];
        const [x2, z2] = space.footprint[(i + 1) % space.footprint.length];
        const edgeLen = Math.sqrt((x2 - x1) ** 2 + (z2 - z1) ** 2);
        const want = canonicalFrame(
            Math.atan2(-(z2 - z1), x2 - x1),
            edgeLen + space.wallThickness,
            space.wallThickness,
        );
        if (close(p.x, (x1 + x2) / 2) && close(p.z, (z1 + z2) / 2)
            && close(got.yaw, want.yaw) && close(got.sizeX, want.sizeX) && close(got.sizeZ, want.sizeZ)) {
            return true;
        }
    }
    return false;
}

export function migrateV1toV2(v1, { floorSurface = 'floor-stone', wallSurface = 'wall-plaster' } = {}) {
    if (v1.formatVersion !== 1) {
        throw new Error(`[migrate] expected formatVersion 1, got ${JSON.stringify(v1.formatVersion)}`);
    }
    const t = wallThicknessFrom(v1);
    const space = {
        footprint: footprintFromBounds(v1.bounds, t),
        height: 2 * v1.bounds.y,
        wallThickness: t,
        floorSurface,
        wallSurface,
    };
    const solids = [];
    const entities = [];
    for (const e of v1.entities ?? []) {
        if (e.definition === 'floor') continue; // space subsumes the floor
        if (e.definition === 'wall' && coincidesWithPerimeter(space, e)) continue; // derived truth
        if (e.definition === 'wall') {
            solids.push({
                id: e.id,
                kind: 'box',
                transform: JSON.parse(JSON.stringify(e.transform)),
                size: { ...e.params.size },
                surfaceId: wallSurface,
            });
            continue;
        }
        entities.push(JSON.parse(JSON.stringify(e)));
    }
    return {
        formatVersion: 2,
        space,
        playerSpawn: JSON.parse(JSON.stringify(v1.playerSpawn)),
        solids,
        entities,
    };
}
