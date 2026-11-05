// Serializer — the ONE bridge between a live World and plain authored data.
//
// Format V2 (strict; v1 is refused — migrate data with game/migrate.js):
//   { formatVersion: 2,
//     space: { footprint: [[x,z]...], height, wallThickness,
//              floorSurface, wallSurface },
//     playerSpawn: Transform,
//     solids: [ { id, kind: 'box'|'wedge'|'cylinder', transform, size: {x,y,z},
//                surfaceId, slope?: { axis: 'x'|'z', lowTop, highTop } } ],
//     (wedge = bbox + planar top; slope heights above the bbox bottom,
//     within [0, size.y] — geometry, never stair semantics),
//     entities: [ { definition, id, transform, initialState, params? } ],
//     regions?: [] (reserved; non-empty is a hard error naming the
//              deferred region behaviour — never silently accepted) }
//
// Fail-closed: every problem below REJECTS loading with structured
// diagnostics {path, problem, expected, actual, hint} instead of
// producing a partial World. The human-readable message is derived
// from those records. Warnings (overlap union, near-wall placement,
// unused surfaces) allow construction and NEVER enter Observation —
// they are returned alongside the World as authoring diagnostics.
//
// What is saved is AUTHORED TRUTH ONLY: space, spawn, authored solids
// (derived perimeter walls are regenerated, never stored), and per
// entity definition/id/transform/initialState/params. Never
// serialized: timers, intents, in-flight actions, observations,
// presentation state, derived geometry.

import { World, SUPPORT_EPS } from './world.js';
import { validateTransform } from './transform.js';
import { validateFootprint, containsPoint, boxesOverlap, nearestFootprintPoint } from './geometry.js';

export const MAP_FORMAT_VERSION = 2;

export class MapLoadError extends Error {
    constructor(issues) {
        super(
            `[Serializer] rejecting map: ${issues.length} problem(s):\n`
            + issues.map((i) => `- [${i.path}] ${i.problem} (expected ${i.expected}, got ${i.actual}). ${i.hint}`).join('\n'),
        );
        this.name = 'MapLoadError';
        this.issues = issues;
    }
}

function isPlainObject(v) {
    return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function fail(issues, path, problem, expected, actual, hint) {
    issues.push({ path, problem, expected, actual, hint });
}

function validatePositiveNumber(value, path, issues, what) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
        fail(issues, path, `bad-${what}`, `${what} > 0, finite`, JSON.stringify(value), `author a positive finite ${what}`);
        return null;
    }
    return value;
}

function validateSpace(space, surfaces, issues) {
    if (!isPlainObject(space)) {
        fail(issues, 'space', 'not-an-object', 'space {footprint, height, wallThickness, floorSurface, wallSurface}', typeof space, 'author the room space explicitly');
        return null;
    }
    issues.push(...validateFootprint(space.footprint, 'space.footprint'));
    const height = validatePositiveNumber(space.height, 'space.height', issues, 'height');
    const wallThickness = validatePositiveNumber(space.wallThickness, 'space.wallThickness', issues, 'wallThickness');
    for (const key of ['floorSurface', 'wallSurface']) {
        if (typeof space[key] !== 'string' || !surfaces.has(space[key])) {
            fail(issues, `space.${key}`, 'unknown-surface', `a registered surface id (known: ${surfaces.listIds().join(', ') || 'none'})`, JSON.stringify(space[key]), 'register the surface or fix the reference');
        }
    }
    if (issues.length > 0) return null;
    return {
        footprint: space.footprint.map(([x, z]) => [x, z]),
        height,
        wallThickness,
        floorSurface: space.floorSurface,
        wallSurface: space.wallSurface,
    };
}

function validateSolid(entry, index, surfaces, seenIds, issues) {
    const path = `solids[${index}]`;
    let ok = true;
    if (!isPlainObject(entry)) {
        fail(issues, path, 'not-an-object', 'solid {id, kind, transform, size, surfaceId}', typeof entry, 'author one solid object per entry');
        return null;
    }
    if (typeof entry.id !== 'string' || entry.id.length === 0) {
        fail(issues, `${path}.id`, 'bad-id', 'a non-empty string id', JSON.stringify(entry.id), 'name every solid');
        ok = false;
    } else if (seenIds.has(entry.id)) {
        fail(issues, `${path}.id`, 'duplicate-id', 'globally unique ids', JSON.stringify(entry.id), 'rename one of the duplicates');
        ok = false;
    } else {
        seenIds.add(entry.id);
    }
    // Wedges are ordinary yawed bounding boxes with a planar top —
    // general incline geometry (slope axis + endpoint heights above the
    // bbox bottom), never stair semantics. Anything else stays refused.
    // Slope bounds need the parsed size, so validation runs below.
    // Cylinders are upright round solids: size.x = size.z = diameter,
    // size.y = height, flat top; yaw is depiction-only.
    const wantSlope = entry.kind === 'wedge';
    const isCylinder = entry.kind === 'cylinder';
    if (!wantSlope && !isCylinder && entry.kind !== 'box') {
        fail(issues, `${path}.kind`, 'unknown-kind', '"box", "wedge" or "cylinder"', JSON.stringify(entry.kind), 'author a box solid, a wedge incline or a cylinder');
        ok = false;
    }
    const transformIssues = validateTransform(entry.transform, `${path}.transform`);
    issues.push(...transformIssues);
    if (transformIssues.length > 0) ok = false;
    let size = null;
    if (!isPlainObject(entry.size)) {
        fail(issues, `${path}.size`, 'not-an-object', 'size {x, y, z} of positive finite numbers', typeof entry.size, 'author box dimensions explicitly');
        ok = false;
    } else {
        size = {};
        for (const axis of ['x', 'y', 'z']) {
            const v = validatePositiveNumber(entry.size[axis], `${path}.size.${axis}`, issues, `size.${axis}`);
            if (v === null) ok = false;
            else size[axis] = v;
        }
    }
    if (isCylinder && size && size.x !== undefined && size.z !== undefined && size.x !== size.z) {
        fail(issues, `${path}.size`, 'cylinder-not-round', 'a cylinder with size.x equal to size.z (the diameter)',
            `x=${size.x} z=${size.z}`, 'author one diameter for both x and z');
        ok = false;
    }
    if (typeof entry.surfaceId !== 'string' || !surfaces.has(entry.surfaceId)) {
        fail(issues, `${path}.surfaceId`, 'unknown-surface', `a registered surface id (known: ${surfaces.listIds().join(', ') || 'none'})`, JSON.stringify(entry.surfaceId), 'register the surface or fix the reference');
        ok = false;
    }
    let slope = null;
    if (wantSlope) {
        slope = validateSlope(entry.slope, `${path}.slope`, size?.y, issues);
        if (!slope) ok = false;
    } else if (entry.slope !== undefined) {
        fail(issues, `${path}.slope`, 'slope-without-wedge', 'slope only on kind "wedge"', JSON.stringify(entry.slope), 'remove slope or author a wedge');
        ok = false;
    }
    if (!ok) return null;
    const solid = {
        id: entry.id,
        kind: wantSlope ? 'wedge' : isCylinder ? 'cylinder' : 'box',
        transform: {
            position: { ...entry.transform.position },
            yaw: entry.transform.yaw,
            scale: entry.transform.scale,
        },
        size,
        surfaceId: entry.surfaceId,
    };
    if (slope) solid.slope = slope;
    return solid;
}

/**
 * Validate a wedge slope against the parsed box height: axis 'x'|'z',
 * endpoint heights finite, within [0, size.y]. Rejects stair-like
 * semantics by construction — only axis + endpoint heights exist.
 */
function validateSlope(slope, path, sizeY, issues) {
    let ok = true;
    if (!isPlainObject(slope)) {
        fail(issues, path, 'not-an-object', 'slope {axis, lowTop, highTop}', typeof slope, 'author the incline plane explicitly');
        return null;
    }
    if (slope.axis !== 'x' && slope.axis !== 'z') {
        fail(issues, `${path}.axis`, 'bad-axis', '"x" or "z"', JSON.stringify(slope.axis), 'slope varies along one local horizontal axis');
        ok = false;
    }
    const tops = {};
    for (const end of ['lowTop', 'highTop']) {
        const v = slope[end];
        if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || (typeof sizeY === 'number' && v > sizeY)) {
            fail(issues, `${path}.${end}`, 'bad-endpoint', `a finite height in [0, size.y (${JSON.stringify(sizeY)})]`, JSON.stringify(v), 'keep the top plane inside the bounding box');
            ok = false;
        } else {
            tops[end] = v;
        }
    }
    if (ok && tops.lowTop === 0 && tops.highTop === 0) {
        fail(issues, path, 'empty-wedge', 'a top plane with some height above the bottom', JSON.stringify(slope), 'raise an endpoint: a zero-volume wedge is just a floor mark');
        ok = false;
    }
    if (!ok) return null;
    return { axis: slope.axis, lowTop: tops.lowTop, highTop: tops.highTop };
}

function validateEntityEntry(entry, index, entities, seenIds, issues) {
    const path = `entities[${index}]`;
    let ok = true;
    if (!isPlainObject(entry)) {
        fail(issues, path, 'not-an-object', 'entity {definition, id, transform, ...}', typeof entry, 'author one entity object per entry');
        return null;
    }
    if (typeof entry.definition !== 'string' || !entities.has(entry.definition)) {
        fail(issues, `${path}.definition`, 'unknown-definition', `a registered definition (known: ${entities.listIds().join(', ') || 'none'})`, JSON.stringify(entry.definition), 'register the definition or fix the reference');
        ok = false;
    }
    if (typeof entry.id !== 'string' || entry.id.length === 0) {
        fail(issues, `${path}.id`, 'bad-id', 'a non-empty string id', JSON.stringify(entry.id), 'name every entity');
        ok = false;
    } else if (seenIds.has(entry.id)) {
        fail(issues, `${path}.id`, 'duplicate-id', 'globally unique ids', JSON.stringify(entry.id), 'rename one of the duplicates');
        ok = false;
    } else {
        seenIds.add(entry.id);
    }
    const transformIssues = validateTransform(entry.transform, `${path}.transform`);
    issues.push(...transformIssues);
    if (transformIssues.length > 0) ok = false;
    if (entry.initialState !== undefined && typeof entry.initialState !== 'string') {
        fail(issues, `${path}.initialState`, 'bad-initialState', 'a string when present', JSON.stringify(entry.initialState), 'name the initial state or omit it');
        ok = false;
    }
    if (entry.params !== undefined && !isPlainObject(entry.params)) {
        fail(issues, `${path}.params`, 'bad-params', 'an object when present', typeof entry.params, 'author params as an object or omit them');
        ok = false;
    }
    if (!ok) return null;
    return entry;
}

/**
 * Snapshot a live World into plain, JSON-safe MapData (format V2).
 * Derived perimeter walls are regenerated at load, never stored.
 * @param {World} world
 * @param {object} entityRegistry content definitions (for extractParams)
 */
export function serializeWorld(world, entityRegistry) {
    const entities = [];
    let playerSpawn = null;
    for (const entity of world.orderedEntities()) {
        if (entity.type === 'player') {
            playerSpawn = {
                position: { ...entity.transform.position },
                yaw: entity.transform.yaw,
                scale: entity.transform.scale,
            };
            continue;
        }
        const definition = entityRegistry.get(entity.type);
        const entry = {
            definition: entity.type,
            id: entity.id,
            transform: {
                position: { ...entity.transform.position },
                yaw: entity.transform.yaw,
                scale: entity.transform.scale,
            },
            initialState: entity.state,
        };
        const params = definition?.extractParams?.(entity);
        if (params !== undefined && params !== null) entry.params = params;
        entities.push(entry);
    }
    return {
        formatVersion: MAP_FORMAT_VERSION,
        space: {
            footprint: world.space.footprint.map(([x, z]) => [x, z]),
            height: world.space.height,
            wallThickness: world.space.wallThickness,
            floorSurface: world.space.floorSurface,
            wallSurface: world.space.wallSurface,
        },
        playerSpawn: playerSpawn ?? { position: { x: 0, y: 0, z: 0 }, yaw: 0, scale: 1 },
        solids: world.authoredSolids.map((s) => {
            const entry = {
                id: s.id,
                kind: s.kind,
                transform: {
                    position: { ...s.transform.position },
                    yaw: s.transform.yaw,
                    scale: s.transform.scale,
                },
                size: { ...s.size },
                surfaceId: s.surfaceId,
            };
            if (s.slope) entry.slope = { ...s.slope };
            return entry;
        }),
        entities,
    };
}

/**
 * Build a fresh live World (+ player) from V2 MapData. Throws
 * MapLoadError collecting EVERY problem (structured records, not just
 * the first) so authors get one precise diagnostic pass. Returns
 * {world, player, warnings} — warnings allow construction and never
 * enter Observation.
 * @param {object} mapData plain parsed JSON
 * @param {object} stores { entities: ContentRegistry, surfaces: SurfaceRegistry }
 * @param {Function} createPlayer (spawnTransform) => entity
 */
export function buildWorldFromMapData(mapData, stores, createPlayer) {
    const { entities: entityRegistry, surfaces: surfaceRegistry } = stores;
    const issues = [];

    if (!isPlainObject(mapData)) {
        throw new MapLoadError([{ path: 'map', problem: 'not-an-object', expected: 'a map object', actual: typeof mapData, hint: 'author the map as one JSON object' }]);
    }
    if (mapData.formatVersion !== MAP_FORMAT_VERSION) {
        throw new MapLoadError([{
            path: 'formatVersion',
            problem: mapData.formatVersion === 1 ? 'version-retired' : 'unsupported-version',
            expected: `formatVersion ${MAP_FORMAT_VERSION}`,
            actual: JSON.stringify(mapData.formatVersion),
            hint: mapData.formatVersion === 1
                ? 'migrate v1 data with game/migrate.js — v1 is refused, never guessed'
                : 'author formatVersion 2',
        }]);
    }
    const space = validateSpace(mapData.space, surfaceRegistry, issues);

    const spawnIssues = validateTransform(mapData.playerSpawn, 'playerSpawn');
    issues.push(...spawnIssues);

    if (!Array.isArray(mapData.entities)) {
        fail(issues, 'entities', 'not-an-array', 'an array of entity entries', typeof mapData.entities, 'author entities as an array');
    }
    if (mapData.solids !== undefined && !Array.isArray(mapData.solids)) {
        fail(issues, 'solids', 'not-an-array', 'an array of solid entries', typeof mapData.solids, 'author solids as an array or omit them');
    }
    if (mapData.regions !== undefined) {
        if (!Array.isArray(mapData.regions)) {
            fail(issues, 'regions', 'not-an-array', 'an array (reserved; must stay empty)', typeof mapData.regions, 'omit regions for now');
        } else if (mapData.regions.length > 0) {
            fail(issues, 'regions', 'regions-deferred', 'an empty array until region behaviour exists', `${mapData.regions.length} region(s)`, 'remove regions: behaviourless authored data is refused, never silently kept');
        }
    }

    const seenIds = new Set();
    const solids = [];
    if (Array.isArray(mapData.solids)) {
        mapData.solids.forEach((entry, index) => {
            const solid = validateSolid(entry, index, surfaceRegistry, seenIds, issues);
            if (solid) solids.push(solid);
        });
    }
    const entries = [];
    if (Array.isArray(mapData.entities)) {
        mapData.entities.forEach((entry, index) => {
            const valid = validateEntityEntry(entry, index, entityRegistry, seenIds, issues);
            if (valid) entries.push(valid);
        });
    }
    if (seenIds.has('player')) {
        fail(issues, 'entities', 'reserved-id', 'id "player" free for the spawn', '"player" taken', 'rename the entity; the spawn always takes "player"');
    }

    // Placement containment: solid centres and entity origins must lie
    // inside Space (boundary counts as inside). Blocking-volume overlap
    // at spawn is legal (union semantics); being outside the room is not.
    if (space) {
        for (const solid of solids) {
            const p = solid.transform.position;
            if (!containsPoint(space.footprint, p.x, p.z)) {
                fail(issues, `solids[${mapData.solids.findIndex((e) => e.id === solid.id)}].transform`, 'outside-space', 'solid centre inside the footprint', `(${p.x}, ${p.z})`, 'move the solid inside the room or enlarge the footprint');
            }
        }
        for (const entry of entries) {
            const p = entry.transform.position;
            const idx = mapData.entities.findIndex((e) => e.id === entry.id);
            if (!containsPoint(space.footprint, p.x, p.z) || p.y < 0 || p.y > space.height) {
                fail(issues, `entities[${idx}].transform`, 'outside-space', `origin inside the footprint and y in [0, ${space.height}]`, `(${p.x}, ${p.y}, ${p.z})`, 'spawn the entity inside the room');
            }
        }
        const spawn = mapData.playerSpawn;
        if (spawn && isPlainObject(spawn.position)
            && (!containsPoint(space.footprint, spawn.position.x, spawn.position.z)
                || spawn.position.y < 0 || spawn.position.y > space.height)) {
            fail(issues, 'playerSpawn', 'outside-space', 'spawn inside the room', JSON.stringify(spawn.position), 'move the spawn inside the footprint');
        }
    }

    if (issues.length > 0) throw new MapLoadError(issues);

    const world = new World(space, solids);
    const warnings = collectWarnings(world, entries, surfaceRegistry);
    for (const entry of entries) {
        const definition = entityRegistry.get(entry.definition);
        const entity = definition.create(entry.transform, entry.id, entry.params);
        if (entry.initialState !== undefined) entity.state = entry.initialState;
        world.spawnEntity(entity);
    }
    const player = createPlayer(mapData.playerSpawn);
    world.spawnEntity(player);
    // Groundedness: every entity origin must rest on derived support —
    // feet resolve to a walkable top within tolerance. Floating entities
    // are authoring errors, rejected fail-closed like everything else.
    // Support itself is never stored: it re-derives identically at load.
    for (const entity of world.orderedEntities()) {
        const p = entity.transform.position;
        const feet = p.y - World.entityHalfHeight(entity);
        const support = world.resolveSupport(p.x, p.z, feet);
        if (!support || Math.abs(support.topY - feet) > SUPPORT_EPS) {
            const path = entity.type === 'player' ? 'playerSpawn' : `entities[${mapData.entities.findIndex((e) => e.id === entity.id)}].transform`;
            fail(issues, path, 'unsupported-placement', 'feet resting on derived support (Space floor or a solid top)',
                `feet at y=${feet} over (${p.x}, ${p.z})`, 'place the entity on the floor or a solid top, exactly');
        }
    }
    if (issues.length > 0) throw new MapLoadError(issues);
    return { world, player, warnings };
}

/**
 * Authoring overlap for two solid frames. Box/wedge pairs keep the
 * historic bounding-box test; a cylinder measures its disc exactly
 * (vertical ranges must meet, then centre distance against the other
 * disc or the other footprint). Touching counts as overlap, as for boxes.
 */
function solidFramesOverlap(a, b) {
    if (a.kind !== 'cylinder' && b.kind !== 'cylinder') return boxesOverlap(a, b);
    if (Math.abs(a.center.y - b.center.y) > a.halfExtents.y + b.halfExtents.y + 1e-9) return false;
    if (a.kind === 'cylinder' && b.kind === 'cylinder') {
        return Math.hypot(a.center.x - b.center.x, a.center.z - b.center.z) <= a.halfExtents.x + b.halfExtents.x + 1e-9;
    }
    const [cyl, box] = a.kind === 'cylinder' ? [a, b] : [b, a];
    const q = nearestFootprintPoint(box.center, box.halfExtents.x, box.halfExtents.z, box.yaw, cyl.center.x, cyl.center.z);
    return Math.hypot(q.x - cyl.center.x, q.z - cyl.center.z) <= cyl.halfExtents.x + 1e-9;
}

/**
 * Authoring diagnostics that allow construction. Returned, never
 * thrown, never observed: overlapping authored solids (union applies),
 * entities resting near walls, registered-but-unused surfaces.
 */
export function collectWarnings(world, entries, surfaceRegistry) {
    const warnings = [];
    const frames = world.authoredSolids.map((s) => ({ id: s.id, kind: s.kind, ...World.solidFrame(s) }));
    for (let i = 0; i < frames.length; i++) {
        for (let j = i + 1; j < frames.length; j++) {
            if (solidFramesOverlap(frames[i], frames[j])) {
                warnings.push({
                    path: 'solids',
                    problem: 'overlapping-solids',
                    expected: 'disjoint blocking solids (union applies where they meet)',
                    actual: `${frames[i].id} overlaps ${frames[j].id}`,
                    hint: 'separate them or accept union walkability',
                });
            }
        }
    }
    for (const entry of entries) {
        const probe = { id: entry.id, transform: entry.transform, components: {}, tags: [] };
        const p = entry.transform.position;
        const pos = { x: p.x, y: p.y, z: p.z };
        if (world.isPoseFree(probe, pos, 0.35) && !world.isPoseFree(probe, pos, 0.7)) {
            const idx = entries.indexOf(entry);
            warnings.push({
                path: `entities[${idx}]`,
                problem: 'near-wall-placement',
                expected: 'rest pose clear of blocking volumes by margin',
                actual: `${entry.id} rests within double margin of a wall`,
                hint: 'nudge the spawn transform or accept the tight fit',
            });
        }
    }
    const used = new Set([world.space.floorSurface, world.space.wallSurface]);
    for (const s of world.authoredSolids) used.add(s.surfaceId);
    for (const id of surfaceRegistry.listIds()) {
        if (!used.has(id)) {
            warnings.push({
                path: 'surfaces',
                problem: 'unused-surface',
                expected: 'every registered surface referenced',
                actual: `"${id}" unreferenced`,
                hint: 'bind it to a solid/space or remove the registration',
            });
        }
    }
    return warnings;
}
