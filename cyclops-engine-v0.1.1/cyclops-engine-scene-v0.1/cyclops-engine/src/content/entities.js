// entities.js — content-level entity factories.
//
// Every factory here just calls the engine's generic createEntity() with a
// particular combination of tags and components. There is no inheritance
// hierarchy (no `Tree extends ResourceNode`) — a Tree and a Rock share
// nothing except that they both happen to have a `renderable` and a
// `collision` component and a tag the interaction registry cares about.
//
// The engine never imports this file. Only src/content/testWorld.js and
// src/content/interactions.js (for effect factories) reference it.

import { createEntity } from '../world/Entity.js';
import { Inventory } from '../inventory/Inventory.js';
import { registerEntityDefinition } from './ContentRegistry.js';
// Side-effect import: registers the checked-in "willow" Cyclops Art asset +
// Cyclops Motion clips into the shared runtime registries — see that
// file's header. Anything below that references assetId 'willow' or
// motionClip 'willow-sway'/'willow-impact' depends on this having run.
import './willowSeed.js';
// Side-effect import: registers the checked-in "torch-flicker" Cyclops
// Motion clip (Cyclops Light v0.1) — see that file's header.
import './lightSeed.js';
// Side-effect import: registers every hand-authored Cyclops Particles
// EmitterDefinition (Cyclops Particles v0.1) — see that file's header for
// why these are hand-authored data rather than tool output.
import './particleSeed.js';
// Side-effect import: registers every hand-authored Cyclops Surface
// SurfaceDefinition plus the placeable SurfaceInstance content definitions
// (Cyclops Surface / Reflection v0.1) — see that file's header.
import './surfaceSeed.js';

export function createPlayer(position) {
    return createEntity({
        id: 'player',
        type: 'player',
        position,
        state: 'IDLE',
        tags: ['inspectable'],
        components: {
            renderable: { shape: 'circle', radius: 10, color: '#3aa3ff' },
            collision: { blocksMovement: true },
            movement: { speed: 130, target: null, arrivalRadius: 2 },
            actor: {},
            capabilities: new Set(['move', 'inspect', 'take', 'chop', 'mine', 'open']),
            inventory: new Inventory(),
        },
    });
}

export function createTree(position, id) {
    return createEntity({
        id,
        type: 'tree',
        position,
        state: 'AVAILABLE',
        tags: ['inspectable', 'choppable'],
        components: {
            renderable: {
                shape: 'circle',
                radius: 15,
                colorByState: { AVAILABLE: '#2e7d32', DEPLETED: '#8d6e63' },
                // Cyclops Depth (spec sections 8/9): Tree is the one piece
                // of test content tall enough to plausibly hide something
                // standing behind it, so it opts into reactive occlusion —
                // a generic component flag DepthSystem reads, not a
                // `type === 'tree'` check anywhere in engine code.
                occludes: true,
            },
            collision: { blocksMovement: true },
            // Content-authored presentation responses (see
            // src/presentation/PresentationState.js for the engine defaults
            // every response here is overriding). A Tree reacting to Chop
            // completion isn't hardcoded anywhere in engine code — this is
            // the ONLY place "a chopped tree shakes and calls it an impact"
            // is decided. Anything not listed here (hover, press, targeted)
            // just uses the generic engine default.
            presentation: {
                responses: {
                    // The moment of the hit: a short shake, self-described
                    // as "impact" so a future observer doesn't have to
                    // guess that from the visual alone.
                    // Cyclops Particles (this milestone), Test Effect 2
                    // ("Tree Impact"): the SAME existing Chop/actionCompleted
                    // trigger now also fires a one-shot leaf/debris burst
                    // (see src/content/particleSeed.js's 'tree-leaf-burst')
                    // — reusing the trigger that already exists rather than
                    // inventing a new one. Still exactly ONE semantic twin
                    // for the whole thing (see PresentationSystem's
                    // `_emitPresentationTwin`), never a per-leaf observation.
                    actionCompleted: {
                        visual: { shake: 5, tintColor: '#a5d6a7', tintAlpha: 0.35, durationMs: 260, particles: 'tree-leaf-burst' },
                        semantic: { meaning: 'impact' },
                    },
                },
            },
        },
    });
}

export function createRock(position, id) {
    return createEntity({
        id,
        type: 'rock',
        position,
        state: 'AVAILABLE',
        tags: ['inspectable', 'mineable'],
        components: {
            renderable: {
                shape: 'circle',
                radius: 13,
                colorByState: { AVAILABLE: '#78716c', DEPLETED: '#d6d3d1' },
            },
            collision: { blocksMovement: true },
            // Visually distinct from Tree's reaction on purpose (spec asks
            // for "similar but visually distinct"): a paler, sparser spark
            // instead of a leafy shake, still self-labeled "impact".
            presentation: {
                responses: {
                    actionCompleted: {
                        visual: { shake: 2, tintColor: '#fff59d', tintAlpha: 0.5, durationMs: 220 },
                        semantic: { meaning: 'impact' },
                    },
                },
            },
        },
    });
}

export function createDoor(position, id) {
    return createEntity({
        id,
        type: 'door',
        position,
        state: 'CLOSED',
        tags: ['inspectable', 'openable', 'passableWhenOpen'],
        components: {
            renderable: {
                shape: 'rect',
                width: 30,
                height: 10,
                colorByState: { CLOSED: '#6d4c41', OPEN: '#c9b8a8' },
            },
            collision: { blocksMovement: true },
            // A door reacting to its own state changing should look like a
            // door reacting — a swing, not a generic color flash. This
            // overrides `stateChanged`'s default tint down to nothing
            // (tintAlpha: 0) and drives rotation instead, proving the same
            // trigger can express itself through a completely different
            // visible property depending purely on what content asks for.
            presentation: {
                responses: {
                    stateChanged: {
                        visual: { rotation: 0.4, tintAlpha: 0, durationMs: 260 },
                        semantic: { meaning: 'swing' },
                    },
                },
            },
        },
    });
}

export function createChest(position, id) {
    return createEntity({
        id,
        type: 'chest',
        position,
        state: 'CLOSED',
        tags: ['inspectable', 'openable'],
        components: {
            renderable: {
                shape: 'rect',
                width: 26,
                height: 20,
                colorByState: { CLOSED: '#8d6e63', OPEN: '#d7ccc8' },
            },
            collision: { blocksMovement: true },
            // A different property again — a lid "pop" (scale bounce)
            // instead of Door's swing or Tree/Rock's shake+tint. Same
            // engine trigger (stateChanged), three different visible
            // expressions, all content-decided.
            presentation: {
                responses: {
                    stateChanged: {
                        visual: { scale: 1.18, tintAlpha: 0, durationMs: 220 },
                        semantic: { meaning: 'pop' },
                    },
                },
            },
        },
    });
}

export function createGroundItem(position, itemId, amount, id) {
    return createEntity({
        id,
        type: 'groundItem',
        position,
        state: 'AVAILABLE',
        tags: ['inspectable', 'takeable'],
        components: {
            renderable: { shape: 'rect', width: 10, height: 10, color: '#a1662f' },
            collision: { blocksMovement: false },
            item: { itemId, amount },
        },
    });
}

// Cyclops Art + Cyclops Motion demo content (this milestone): the first
// entity whose visuals come from an authored pixel-art asset instead of a
// primitive shape, and whose presentation includes real Motion clips. It
// deliberately follows the exact same "just a combination of tags and
// components" pattern as Tree/Rock/Door above — `renderable.assetId` and
// `renderable.ambientMotion` are ordinary, generic component fields
// (CanvasRenderer.js and ambientMotion.js respectively already know how to
// read them for ANY entity), not special-cased to "willow" anywhere in
// engine code. Willow is registered below so Cyclops Map's palette can
// place it, but is deliberately NOT added to testWorld.js/defaultMap.js's
// default world — every existing Map/Depth/v0.1.1 regression test hard-
// codes specific entity counts/positions in that shared world, and this is
// new seed content layered alongside it, not a change to it.
export function createWillow(position, id) {
    return createEntity({
        id,
        type: 'willow',
        position,
        state: 'AVAILABLE',
        tags: ['inspectable'],
        components: {
            renderable: {
                assetId: 'willow',
                pixelScale: 1,
                // Cyclops Depth: same real flag Tree already uses (see
                // above) — a willow is tall enough to plausibly occlude,
                // and the authored asset's own depth.occludes agrees.
                occludes: true,
                // Cyclops Motion: read once at world-start by
                // src/presentation/ambientMotion.js — an ordinary generic
                // field, not "willow" special-cased into that helper.
                ambientMotion: 'willow-sway',
            },
            collision: { blocksMovement: true },
            // A plain press (no interaction/capability needed — anyone can
            // click it) triggers the authored "willow-impact" MotionClip in
            // Presentation's TRANSIENT slot, layered on top of whatever
            // "willow-sway" is doing in the AMBIENT slot at that moment
            // (Cyclops's two-slot model — see PresentationSystem.js).
            presentation: {
                responses: {
                    press: {
                        visual: { motionClip: 'willow-impact' },
                        semantic: { meaning: 'sway-impact' },
                    },
                },
            },
        },
    });
}

// Cyclops Light demo content (this milestone): a placeable Light entity —
// authoritative position (so Cyclops Map can place/drag/undo/redo it like
// anything else — spec: "Light does not own world truth"), toggled on/off
// through the exact same generic `entity.state` mechanism Door already
// uses ('ON'/'OFF', flipped through the Map Inspector's existing State
// field or `world`/interaction code — no new toggle machinery). Its
// `light` component is read ONLY by src/presentation/LightSystem.js —
// CanvasRenderer/DepthSystem/PresentationState have no idea it exists,
// same discipline as `renderable.assetId`/`ambientMotion` before it.
// `renderable.castsShadow: false` because a light's own placeholder icon
// shouldn't cast Cyclops Depth's grounded shadow onto itself.
export function createLight(position, id, params = {}) {
    return createEntity({
        id,
        type: 'light',
        position,
        state: params.state ?? 'ON',
        tags: ['inspectable'],
        components: {
            renderable: {
                shape: 'circle', radius: 6, color: '#ffe082', castsShadow: false,
                // Cyclops Motion (this milestone): the genuinely-authored
                // "torch-flicker" clip (see src/content/seed/lightMotion.js)
                // drives this light's own `brightness` — read once at
                // world-start by ambientMotion.js, exactly like willow's sway.
                // Optional: pass params.flicker: false for a steady light.
                ...(params.flicker === false ? {} : { ambientMotion: 'torch-flicker' }),
            },
            light: {
                type: params.lightType ?? 'point',
                colorInfluence: params.colorInfluence ?? 'ember',
                intensity: params.intensity ?? 1,
                range: params.range ?? 220,
                depthReach: params.depthReach ?? Infinity,
            },
            // Content-authored feedback for the one meaningful thing a
            // Light's own AUTHORITATIVE state does (turning on/off) — the
            // same `stateChanged` trigger Door/Chest already use, just
            // expressed as a brief flare instead of a swing or a pop.
            presentation: {
                responses: {
                    stateChanged: { visual: { scale: 1.35, tintColor: '#fff59d', tintAlpha: 0.5, durationMs: 240 }, semantic: { meaning: 'light-toggled' } },
                },
            },
        },
    });
}

// Cyclops Particles demo content (this milestone): a placeable
// EmitterInstance — an ordinary Entity (spec: "Particle EMITTERS may be
// placed... particle INSTANCES themselves are never Entities" — this is
// the emitter, not a particle), following the EXACT createLight pattern:
// authoritative position (Map can place/drag/undo/redo it), toggled
// on/off through the same generic `entity.state` ('ON'/'OFF') convention
// Door/Light already use — Cyclops Map's existing Inspector State field is
// therefore already a complete, working emitter on/off control, with zero
// new Map UI code. `depth` is authored through Cyclops Depth's OWN existing
// `depthPlacement` response (see PresentationState.js) — never a new,
// particle-only depth field — so an emitter's layering is the same real
// visualDepth number DepthSystem/LightSystem already understand.
// `params.ambientMotion` is optional and, if set, reuses ambientMotion.js's
// existing generic bridge unchanged (see ParticleSystem.js's own "MOTION"
// header section for how that then drives spawnRate/spread/colour).
// `emitter.definitionId` is read ONLY by src/presentation/ParticleSystem.js
// — CanvasRenderer/DepthSystem/PresentationState have no idea it exists,
// same discipline as `renderable.assetId`/`light` before it.
export function createEmitter(position, id, params = {}) {
    return createEntity({
        id,
        // Cyclops Scene inspection finding (the same class of bug already
        // fixed once for Surface — see surfaceSeed.js's own header): a bare
        // `'emitter'` type string never matched any registered
        // ContentRegistry id (only the specific presets below —
        // 'emitter-campfire'/'emitter-screen-snow'/'emitter-snow-*' — are
        // ever registered), so a placed Emitter has been silently DROPPED
        // by MapSerializer.buildWorldFromMapData on every save/reload since
        // Cyclops Particles shipped (`getEntityDefinition('emitter')` was
        // always undefined). `registerEmitterPreset` below now passes its
        // OWN registry id through as `params.contentId`, so a rebuilt
        // instance's `type` always matches the exact definition that placed
        // it — the same "type matches its own definition id exactly"
        // contract every other placeable content type already honors.
        type: params.contentId ?? 'emitter',
        position,
        state: params.state ?? 'ON',
        tags: ['inspectable'],
        components: {
            renderable: {
                shape: 'circle', radius: 5, color: '#90a4ae', castsShadow: false,
                ...(params.ambientMotion ? { ambientMotion: params.ambientMotion } : {}),
            },
            emitter: { definitionId: params.definitionId },
            presentation: {
                responses: {
                    depthPlacement: { visual: { depth: params.depth ?? 0 } },
                    stateChanged: { visual: { scale: 1.3, tintColor: '#b0bec5', tintAlpha: 0.45, durationMs: 200 }, semantic: { meaning: 'emitter-toggled' } },
                },
            },
        },
    });
}

// ---- content registry -------------------------------------------------
//
// Registering here (a module-level side effect, same spirit as
// registerContentInteractions) is what lets Cyclops Map's entity palette
// discover Tree/Rock/Door/Chest/Ground Item without the editor's own code
// ever naming them. `id` matches each factory's `type` string exactly —
// that's also the "definition" field a saved map stores per instance (see
// MapSerializer.js), so a placed instance and its factory always agree on
// which definition produced it.
//
// Player is registered too, but tagged 'special': it exists exactly once
// per world (as a spawn point Cyclops Map lets you drag like anything
// else), so it's excluded from a normal entity-placement palette rather
// than offered as something you can place additional copies of.

registerEntityDefinition({
    id: 'tree',
    label: 'Tree',
    category: 'entity',
    create: (position, id) => createTree(position, id),
});

registerEntityDefinition({
    id: 'rock',
    label: 'Rock',
    category: 'entity',
    create: (position, id) => createRock(position, id),
});

registerEntityDefinition({
    id: 'door',
    label: 'Door',
    category: 'entity',
    create: (position, id) => createDoor(position, id),
});

registerEntityDefinition({
    id: 'chest',
    label: 'Chest',
    category: 'entity',
    create: (position, id) => createChest(position, id),
});

registerEntityDefinition({
    id: 'groundItem',
    label: 'Ground Log',
    category: 'entity',
    create: (position, id, params = {}) => createGroundItem(position, params.itemId ?? 'log', params.amount ?? 1, id),
    // The reverse of `create`'s `params` — what a saved instance needs to
    // remember beyond position/state to be rebuilt identically later.
    extractParams: (entity) => ({ itemId: entity.components.item.itemId, amount: entity.components.item.amount }),
});

registerEntityDefinition({
    id: 'player',
    label: 'Player',
    category: 'special',
    create: (position) => createPlayer(position),
});

registerEntityDefinition({
    id: 'willow',
    label: 'Willow (Art/Motion demo)',
    category: 'entity',
    create: (position, id) => createWillow(position, id),
});

registerEntityDefinition({
    id: 'light',
    label: 'Light (Cyclops Light demo)',
    category: 'entity',
    create: (position, id) => createLight(position, id),
});

// Cyclops Particles: each placeable preset below is its own small
// ContentRegistry definition (same reason Light only ever places one
// preset in v0.1 — Cyclops Map's placement flow doesn't pass creation
// params, see EditorInput.js/commands.js) wrapping createEmitter with a
// specific EmitterDefinition id + authored Depth. `extractParams` is what
// lets a placed emitter survive Cyclops Map's serialize/rebuild round trip
// (see MapSerializer.js) with its definitionId/depth intact — the exact
// same instance-vs-definition discipline Ground Item's itemId/amount
// already established.
function registerEmitterPreset(id, label, definitionId, depth = 0) {
    registerEntityDefinition({
        id,
        label,
        category: 'entity',
        create: (position, entityId, params = {}) => createEmitter(position, entityId, { definitionId, depth, ...params, contentId: id }),
        extractParams: (entity) => ({
            definitionId: entity.components.emitter.definitionId,
            depth: entity.components.presentation?.responses?.depthPlacement?.visual?.depth ?? 0,
        }),
    });
}

registerEmitterPreset('emitter-campfire', 'Campfire Embers (Emitter)', 'campfire-embers', 0);
registerEmitterPreset('emitter-screen-snow', 'Screen Snow (Emitter)', 'screen-snow', 0);
registerEmitterPreset('emitter-snow-far', 'Snow — Far (Emitter)', 'snow-far', -90);
registerEmitterPreset('emitter-snow-mid', 'Snow — Mid (Emitter)', 'snow-mid', 0);
registerEmitterPreset('emitter-snow-near', 'Snow — Near (Emitter)', 'snow-near', 90);
