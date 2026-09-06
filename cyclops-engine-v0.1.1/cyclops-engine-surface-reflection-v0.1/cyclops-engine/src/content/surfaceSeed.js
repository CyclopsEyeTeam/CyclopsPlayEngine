// surfaceSeed.js — Cyclops Surface / Reflection v0.1's hand-authored
// SurfaceDefinitions plus the placeable SurfaceInstance factory.
//
// Hand-authored, same reasoning as particleSeed.js/lightSeed.js: these are
// CONTENT, not engine code — a future Cyclops Surface authoring tool (spec
// section 61/128, explicitly NOT built this milestone) would eventually let
// someone create these without editing a JS file, but the runtime doesn't
// care where a definition came from, only that it went through
// normalizeSurfaceDefinition (see SurfaceRegistry.js).
//
// Three definitions prove the three required test Surfaces (spec section
// 92) all share ONE Surface/Reflection machinery, never `if surface ===
// 'water'` anywhere in the runtime:
//   WATER          — a region: image reflection, moderate roughness (soft,
//                    slightly wobbly reflection), a cool tint, a gentle
//                    continuous ripple, and Depth-selective (skips very far
//                    background/very near foreground content).
//   POLISHED METAL — an object: NO image reflection at all — proves a
//                    reflective Surface can mean "a strong, crisp Light
//                    highlight response" without ever duplicating an image
//                    (spec Test E).
//   DARK MIRROR    — a region: clearer/crisper (near-zero roughness) image
//                    reflection than Water, a muted/dark tint, no ripple
//                    (glass, not liquid), and reflects every Depth (proves
//                    Depth-selectivity differs per Surface, data-driven).
//
// A placed SurfaceInstance (createSurface) is an ordinary Entity — same
// discipline as createLight/createEmitter: authoritative position (Map can
// place/drag/undo/redo it), toggled on/off through the same generic
// `entity.state` ('ON'/'OFF') convention Door/Light/Emitter already use, and
// Depth authored through Cyclops Depth's OWN existing `depthPlacement`
// response — never a new, Surface-only depth field. `surface.definitionId`
// is read ONLY by src/presentation/ReflectionSystem.js — CanvasRenderer's
// generic entity path never draws a `surface`-bearing entity itself (see
// ReflectionSystem.getRenderReflections / CanvasRenderer._drawSurfaceItem);
// its `renderable` is only ever consulted for shape/size/colour context,
// never independently drawn twice.

import { createEntity } from '../world/Entity.js';
import { registerEntityDefinition } from './ContentRegistry.js';
import { registerSurfaceDefinition } from '../surface/SurfaceRegistry.js';

registerSurfaceDefinition({
    id: 'water',
    label: 'Water',
    reflectivity: 0.7,
    roughness: 0.35,
    lightResponse: 1,
    environmentResponse: 1,
    reflectionTint: { coolness: 0.22, lightness: -0.02 },
    reflectionOpacity: 0.55,
    imageReflection: true,
    distortion: { amplitude: 1.6, speed: 1.4 },
    // Skips distant background layers and near-foreground/screen-adjacent
    // content — a pond reflects what's near it, not the whole depth range.
    reflectDepthMin: -60,
    reflectDepthMax: 140,
    reflectGroups: ['world', 'particles-world'],
    reflectRange: 220,
    maxReflectedSources: 6,
    maxReflectedParticles: 30,
    bounds: { width: 150, height: 70 },
});

registerSurfaceDefinition({
    id: 'polished-metal',
    label: 'Polished Metal',
    reflectivity: 0.6,
    roughness: 0.15,
    lightResponse: 1.4,
    environmentResponse: 0.9,
    reflectionTint: null,
    reflectionOpacity: 0.2, // never actually used — imageReflection is off
    imageReflection: false, // spec Test E: reflective WITHOUT a duplicated image
    distortion: { amplitude: 0, speed: 0 },
    reflectDepthMin: -Infinity,
    reflectDepthMax: Infinity,
    reflectGroups: ['world'],
    reflectRange: 160,
    maxReflectedSources: 0, // no image sources — highlight-only
    maxReflectedParticles: 0,
    bounds: { width: 34, height: 46 },
});

registerSurfaceDefinition({
    id: 'dark-mirror',
    label: 'Dark Mirror',
    reflectivity: 0.9,
    roughness: 0.04, // crisp — glass, not liquid
    lightResponse: 0.7,
    environmentResponse: 0.6,
    reflectionTint: { lightness: -0.12, saturation: -0.04 },
    reflectionOpacity: 0.8,
    imageReflection: true,
    distortion: { amplitude: 0, speed: 0 }, // no ripple: a still, hard surface
    reflectDepthMin: -Infinity, // proves Depth-selectivity is data-driven, not hard-coded (spec Test O)
    reflectDepthMax: Infinity,
    reflectGroups: ['world', 'particles-world'],
    reflectRange: 240,
    maxReflectedSources: 6,
    maxReflectedParticles: 30,
    bounds: { width: 60, height: 96 },
});

/**
 * A placed SurfaceInstance. `params.definitionId` names a registered
 * SurfaceDefinition; `params.width/height` optionally OVERRIDE that
 * definition's authored `bounds` for this one instance (spec section
 * 8/63's definition-vs-instance split — never mutates the shared
 * definition object itself). `params.previewColor` is purely cosmetic (what
 * the editor/base picture looks like before any reflection is composed).
 *
 * `entity.type` is `surface-${definitionId}` (e.g. `surface-water`), NOT a
 * bare `'surface'` literal — ContentRegistry.js's own contract is that an
 * entity's `type` string matches a registered definition's `id` EXACTLY
 * (that's also the "definition" field MapSerializer.js saves per instance),
 * so this is what lets `registerSurfacePreset` below (and MapSerializer's
 * save/rebuild round trip) find the right definition again by nothing more
 * than the live entity itself — never a Surface-specific serialization path.
 */
export function createSurface(position, id, params = {}) {
    return createEntity({
        id,
        type: `surface-${params.definitionId}`,
        position,
        state: params.state ?? 'ON',
        tags: ['inspectable'],
        components: {
            renderable: {
                shape: 'rect',
                width: params.width ?? 120,
                height: (params.height ?? 60) * 0.4, // a flattened footprint hint — the real reflection bounds are the Surface's own `bounds`, drawn by ReflectionSystem/CanvasRenderer, not this placeholder rect
                color: params.previewColor ?? '#3b6b78',
                castsShadow: false,
                occludes: false,
            },
            surface: {
                definitionId: params.definitionId,
                // Instance-level overrides (never touch the shared
                // SurfaceRegistry definition — see ReflectionSystem.js
                // `_resolveDefinition`).
                width: params.width ?? null,
                height: params.height ?? null,
                reflectivity: params.reflectivity ?? null,
                roughness: params.roughness ?? null,
                reflectionOpacity: params.reflectionOpacity ?? null,
                distortionAmplitude: params.distortionAmplitude ?? null,
                imageReflection: params.imageReflection ?? null,
            },
            presentation: {
                responses: {
                    depthPlacement: { visual: { depth: params.depth ?? 0 } },
                    stateChanged: { visual: { scale: 1.08, tintColor: '#e0f7fa', tintAlpha: 0.4, durationMs: 220 }, semantic: { meaning: 'surface-toggled' } },
                },
            },
        },
    });
}

function registerSurfacePreset(id, label, definitionId, extra = {}) {
    registerEntityDefinition({
        id,
        label,
        category: 'entity',
        create: (position, entityId, params = {}) => createSurface(position, entityId, { definitionId, ...extra, ...params }),
        extractParams: (entity) => ({ ...entity.components.surface, depth: entity.components.presentation?.responses?.depthPlacement?.visual?.depth ?? 0 }),
    });
}

registerSurfacePreset('surface-water', 'Water (Surface)', 'water', { width: 150, height: 70, previewColor: '#2f6f80' });
registerSurfacePreset('surface-polished-metal', 'Polished Metal (Surface)', 'polished-metal', { width: 34, height: 46, previewColor: '#b0bec5' });
registerSurfacePreset('surface-dark-mirror', 'Dark Mirror (Surface)', 'dark-mirror', { width: 60, height: 96, previewColor: '#1a1f26' });
