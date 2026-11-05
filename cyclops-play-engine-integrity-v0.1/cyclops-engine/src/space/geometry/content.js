// ContentRegistry — engine-owned MECHANISM, game-owned DATA.
//
// The engine provides registration + lookup; the game fills it with its
// own entity definitions. The engine never names a content type.
//
// Entity definition shape:
//   { id, create(position, id, params) => entity, extractParams(entity) => params|null,
//     appearance(state) => { color } }

export class ContentRegistry {
    constructor() {
        /** @type {Map<string, object>} */
        this._definitions = new Map();
    }

    register(definition) {
        this._definitions.set(definition.id, definition);
    }

    get(id) {
        return this._definitions.get(id);
    }

    has(id) {
        return this._definitions.has(id);
    }

    listIds() {
        return [...this._definitions.keys()];
    }
}

// SurfaceRegistry — engine-owned MECHANISM, game-owned DATA.
//
// A Surface is an authored capability record, not appearance:
//   { id, roughness: 0..1, reflectivity: 0..1, absorbsWater: bool }
// No wetness, no water, no reflection state — those are future dynamic
// condition owned by future systems, never part of this record. The
// renderer keeps painting restrained colours resolved game-side;
// Surface exists now to establish correct ownership and binding.

export function validateSurface(record, path = 'surface') {
    const issues = [];
    const fail = (problem, expected, actual, hint) => issues.push({ path, problem, expected, actual, hint });
    if (typeof record !== 'object' || record === null || Array.isArray(record)) {
        fail('not-an-object', 'a surface record {id, roughness, reflectivity, absorbsWater}', typeof record, 'author one capability record per surface');
        return issues;
    }
    if (typeof record.id !== 'string' || record.id.length === 0) {
        fail('bad-id', 'a non-empty string id', JSON.stringify(record.id), 'name the surface, e.g. "floor-stone"');
    }
    for (const key of ['roughness', 'reflectivity']) {
        if (typeof record[key] !== 'number' || !Number.isFinite(record[key]) || record[key] < 0 || record[key] > 1) {
            fail(`bad-${key}`, `${key} in [0, 1]`, JSON.stringify(record[key]), `rate ${key} from 0 to 1`);
        }
    }
    if (typeof record.absorbsWater !== 'boolean') {
        fail('bad-absorbsWater', 'absorbsWater: true|false', JSON.stringify(record.absorbsWater), 'state whether the surface can take up water later');
    }
    return issues;
}

export class SurfaceRegistry {
    constructor() {
        /** @type {Map<string, object>} */
        this._surfaces = new Map();
    }

    register(record) {
        this._surfaces.set(record.id, { ...record });
    }

    get(id) {
        return this._surfaces.get(id);
    }

    has(id) {
        return this._surfaces.has(id);
    }

    listIds() {
        return [...this._surfaces.keys()];
    }
}
