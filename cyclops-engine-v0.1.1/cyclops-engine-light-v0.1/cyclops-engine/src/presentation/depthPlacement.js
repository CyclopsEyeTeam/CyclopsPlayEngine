// depthPlacement.js — a small, generic bridge between content and Cyclops
// Depth's `depthPlacement` response (see PresentationState.js's
// PRESENTATION_DEFAULTS), following the EXACT pattern ambientMotion.js
// already established for Motion's ambient slot.
//
// Before Cyclops Light, nothing in Cyclops ever gave an entity a STATIC
// authored `depth` — only the transient `visualJump` response ever touched
// `depth`'s sibling property, `elevation`, and only for the instant of a
// jump. Light's depth-based layering (spec: "affects BACK/MID/FRONT layers
// differently, changes when the light's Depth changes") needs some way for
// content to place an entity at a non-zero presentation depth PERMANENTLY,
// not just pulse through one — so content declares
// `presentation.responses.depthPlacement.visual.depth` (see
// src/content/entities.js) and this bridge turns that response on, once,
// at world-start, exactly the way ambientMotion.js starts an ambient
// MotionClip. It is not Light-specific and does not import LightSystem —
// it is a small, generic extension to Depth's own existing authoring
// surface that Light happens to be the first real consumer of.
//
// Same non-goals as ambientMotion.js: this does not run every frame and
// does not watch for entities spawned later — an entity placed after
// startup activates its own depthPlacement at spawn time the same way
// ambient motion is started at spawn time elsewhere (see
// src/content/entities.js's createLight/createWillow factories, and
// Cyclops Map's placement command, for the spawn-time equivalent).
export function startDepthPlacement(world, presentationSystem) {
    for (const entity of world.allEntities()) {
        const hasDepthPlacement = entity.components.presentation?.responses?.depthPlacement;
        if (hasDepthPlacement) presentationSystem.setResponseActive(entity.id, 'depthPlacement', true);
    }
}
