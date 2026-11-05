// Ethereal game content — definitions the ENGINE never names.
//
// The engine knows these only as ids, tags, and components. Appearance
// maps state → colour here, in game land, read by engine Presentation.
// Instance size variation (walls, floor) travels through `params`, which
// is what makes the serializer round-trip genuinely prove something.

import { createEntity } from '../entity.js';
import { SurfaceRegistry, validateSurface } from '../content.js';

const hex = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];

// Surface records: authored capabilities (roughness/reflectivity/
// absorbsWater), never dynamic condition. Paint stays game-side in
// SURFACE_PAINT — capabilities must not become appearance.
export const SURFACE_RECORDS = [
    { id: 'floor-stone', roughness: 0.9, reflectivity: 0.05, absorbsWater: true },
    { id: 'wall-plaster', roughness: 0.7, reflectivity: 0.1, absorbsWater: true },
];

const SURFACE_PAINT = {
    'floor-stone': { color: hex('#232733'), emissive: 0 },
    'wall-plaster': { color: hex('#4a4458'), emissive: 0 },
};

export function surfaceAppearance(surfaceId) {
    return SURFACE_PAINT[surfaceId] ?? { color: hex('#ff00ff'), emissive: 0.5 };
}

export function registerGameSurfaces(registry) {
    for (const record of SURFACE_RECORDS) {
        const problems = validateSurface(record, `game surface ${record.id}`);
        if (problems.length > 0) throw new Error(`[content] invalid surface: ${JSON.stringify(problems)}`);
        registry.register(record);
    }
}

export function makeSurfaceRegistry() {
    const registry = new SurfaceRegistry();
    registerGameSurfaces(registry);
    return registry;
}

export function createPlayer(transform) {
    return createEntity({
        id: 'player',
        type: 'player',
        transform,
        state: 'IDLE',
        tags: [],
        components: {
            renderable: { kind: 'box', size: { x: 0.6, y: 1.7, z: 0.6 } },
            // Physical truth for the body's vertical range (feet/head =
            // origin ± halfExtents.y): support grounding and the
            // collision probe read this. Non-blocking — the actor is
            // never an obstacle to anyone, including itself.
            collision: { shape: 'aabb', halfExtents: { x: 0.3, y: 0.85, z: 0.3 }, blocksMovement: false },
            movement: { speed: 3.2, target: null, arrivalRadius: 0.1 },
            actor: {},
        },
    });
}

export const playerDefinition = {
    id: 'player',
    appearance: () => ({ color: hex('#3aa3ff'), emissive: 0.15 }),
};

// A commandable unit (units mode, units.html): the player's body, given
// its own id, so a room can field several. Non-blocking like the player —
// units never obstruct each other's movement.
export const unitDefinition = {
    id: 'unit',
    create(transform, id) {
        const unit = createPlayer(transform);
        unit.id = id;
        unit.type = 'unit';
        return unit;
    },
    appearance: () => ({ color: hex('#2fc4a4'), emissive: 0.15 }),
};

export const standingStoneDefinition = {
    id: 'standing-stone',
    create(transform, id) {
        return createEntity({
            id,
            type: 'standing-stone',
            transform,
            state: 'DORMANT',
            tags: ['attunable', 'inspectable'],
            components: {
                renderable: { kind: 'box', size: { x: 0.9, y: 1.8, z: 0.9 } },
                collision: { shape: 'aabb', halfExtents: { x: 0.45, y: 0.9, z: 0.45 }, blocksMovement: true },
            },
        });
    },
    appearance: (state) => (state === 'LIT'
        ? { color: hex('#ffbe5c'), emissive: 0.85 }
        : { color: hex('#6b7280'), emissive: 0.05 }),
};

// A Play Kit thing that does not walk (GeometrySpace): an upright box of
// w x d x h metres, the same static blocking-aabb shape a standing stone
// uses, so collision (isPoseFree), routing (_routeCandidateFrames) and
// sight (lineOfSightClear) treat it as they treat the room's stones. It
// blocks only when its kind is solid. Not registered as a definition:
// the space spawns it directly and the room file never names it.
export function createKitBox(transform, id, { w, d, h }, { solid = false } = {}) {
    return createEntity({
        id,
        type: 'kit-box',
        transform,
        state: 'IDLE',
        tags: [],
        components: {
            renderable: { kind: 'box', size: { x: w, y: h, z: d } },
            collision: { shape: 'aabb', halfExtents: { x: w / 2, y: h / 2, z: d / 2 }, blocksMovement: solid },
        },
    });
}

export function registerGameContent(registry) {
    registry.register(playerDefinition);
    registry.register(standingStoneDefinition);
    registry.register(unitDefinition);
    registry.register(labOrbDefinition);
}

// DIAGNOSTIC ONLY (room-flow-lab): an exact circular blocker. Collision is
// a true sphere (radial normals, canonical isPoseFree/flow support); the
// visual is a unit-cylinder disc of the SAME radius, so what the human
// sees is what collision uses. Exactness condition: a resting orb with
// radius 0.85 sits its centre at actor-origin height (dy = 0), so the
// sphere reads as a pure cylindrical pillar in XZ — no height-dependent
// footprint mismatch. Never used by game rooms.
export const labOrbDefinition = {
    id: 'lab-orb',
    create(transform, id, params) {
        const radius = params?.radius;
        const height = params?.height;
        const R = typeof radius === 'number' && Number.isFinite(radius) && radius > 0 ? radius : 1;
        const H = typeof height === 'number' && Number.isFinite(height) && height > 0 ? height : 2 * R;
        return createEntity({
            id,
            type: 'lab-orb',
            transform,
            state: 'DORMANT',
            tags: [],
            components: {
                renderable: { kind: 'disc', size: { x: R, y: H, z: R } },
                collision: { shape: 'sphere', radius: R, blocksMovement: true },
            },
        });
    },
    extractParams: (entity) => ({
        radius: entity.components.collision?.radius ?? 1,
        height: entity.components.renderable?.size?.y ?? 2,
    }),
    appearance: () => ({ color: hex('#8a9bb5'), emissive: 0.05 }),
};
