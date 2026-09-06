// DepthSystem — Cyclops Depth (first real slice).
//
// CORE PRINCIPLE: 2D TRUTH. DIMENSIONAL EXPRESSION.
//
// Cyclops Engine is not becoming a 3D engine. Authoritative gameplay stays
// entirely on the existing 2D world plane: `entity.position` is still just
// {x, y}, collision/interaction range/movement/pathfinding are completely
// untouched by anything in this file, and there is no gameplay Z anywhere.
// Cyclops Depth exists only in the presentation/rendering domain, sitting
// beside PresentationSystem exactly where the design calls for it:
//
//   AUTHORITATIVE 2D WORLD -> PRESENTATION (Feedback / Motion / Depth) -> RENDERER
//
// This file never mutates World or Entity — it only ever READS position
// and renderable data, and WRITES to PresentationSystem (which itself
// still never touches World either). Two new presentation-only numbers,
// `visualElevation` and `visualDepth`, ride on top of the existing
// PresentationState combine machinery (see PresentationState.js) exactly
// like scale/rotation/tint already do — see the `visualJump` and
// `occlusionFade` response defaults there. What's left, and what this
// file actually contains, is: a plain y-sort draw order (no new Z, just
// using the ground anchor that's already authoritative truth), a pure
// function deriving a grounded shadow from elevation, and reactive
// occlusion (spec sections 8/9).
//
// What this milestone deliberately does NOT build (see README "Cyclops
// Depth" for the full reasoning): depth layers / internal parallax (needs
// multi-layer sprite assets Cyclops doesn't have), optional depth maps,
// a perspective/cursor-reactivity vector, and any Art/Motion/Map editor
// authoring surface for depth. Implementation order followed here is
// roughly steps 1-4 of the design document's own list: visualElevation,
// grounded shadows, simple depth ordering, occlusion (+ its reactive
// fade) — nothing past that.
//
// Cyclops Light inspection note: this file's shadow math (computeShadow)
// and occlusion geometry are the ownership boundary Light must never cross
// — Light only ever contributes colour-influence/intensity, never a
// competing shadow or occlusion mechanism (see LightSystem.js's own header).

import { getAsset } from '../art/AssetRegistry.js';

/**
 * Simple depth ordering: a plain painter's algorithm over each entity's
 * ground-anchor Y. In a top-down 2D world, an entity standing "further
 * down" the screen is meant to read as nearer the viewer, so it draws
 * LAST (on top) — this alone is what makes "player walks behind Tree" and
 * "player walks in front of Tree" look correct, using Y that was already
 * authoritative world truth. No new coordinate, no gameplay meaning
 * attached to draw order.
 * @param {import('../world/World.js').World} world
 * @returns {object[]} entities in the order CanvasRenderer should draw them
 */
export function sortEntitiesForDrawOrder(world) {
    return [...world.allEntities()].sort((a, b) => {
        if (a.position.y !== b.position.y) return a.position.y - b.position.y;
        return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; // stable, deterministic tie-break
    });
}

/**
 * Pure presentation math for a grounded shadow (spec section 10): as
 * visualElevation rises, the shadow shrinks and fades slightly — enough to
 * read as "this is now above the ground" without any real lighting model.
 * Never fully vanishes (it's still grounded, just softer/smaller), and
 * never depends on anything but the one elevation number.
 * @param {number} elevation current resolved `visualElevation`
 * @returns {{scale:number, opacity:number}}
 */
export function computeShadow(elevation) {
    const clamped = Math.max(0, elevation);
    const falloff = 1 / (1 + clamped / 40); // cheap, no allocations, no lookup table
    return {
        scale: 0.55 + 0.45 * falloff,
        opacity: 0.35 * falloff,
    };
}

// How much of the combined visual radius must overlap before two entities
// read as "occluding," not merely standing near each other.
const OCCLUSION_OVERLAP_FACTOR = 0.85;

// ---- Cyclops Particles' parallax seam ------------------------------------
//
// Depth's first REAL parallax calculation (spec inspection finding:
// `visualDepth` previously had NO screen-position consequence anywhere —
// only Light's depthReach falloff and the F3 debug overlay ever read it).
// Deliberately used ONLY by the new particle draw path (see
// ParticleSystem.getRenderParticles/CanvasRenderer) — existing entity
// rendering still goes through plain `camera.worldToScreen`, completely
// unchanged, so this never risks retrofitting working code. This is the
// ONE parallax calculation Cyclops now has (spec: "do not implement a
// second parallax calculation if one already exists" — satisfied by being
// the only one), kept deliberately small: a single per-axis multiplier on
// how much camera movement an entity/particle appears to experience,
// nothing resembling a multi-plane rendering system.
const PARALLAX_STRENGTH = 0.004; // small and cheap: +/-100 depth reads as a subtle shift, never a distinct "layer" system of its own
const PARALLAX_FACTOR_MIN = 0.1;
const PARALLAX_FACTOR_MAX = 3;

/**
 * World position -> screen position for a given presentation Depth,
 * algebraically IDENTICAL to `camera.worldToScreen(worldX, worldY)` at
 * `depth = 0` (proof: expand both — see README "Cyclops Particles" for the
 * worked derivation) — so every existing entity, which never passes a
 * depth here, is completely unaffected by this function's existence.
 * Farther depth (negative) parallaxes LESS with camera movement; nearer
 * depth (positive) parallaxes MORE — the familiar background/foreground
 * illusion — without ever introducing a second coordinate space: this is
 * still exactly `entity.position`/a particle's own world x/y, just
 * projected to the screen with one extra, optional multiplier.
 * @param {{x:number,y:number,zoom?:number,viewportWidth:number,viewportHeight:number}} camera
 * @param {number} worldX
 * @param {number} worldY
 * @param {number} [depth] presentation-only visualDepth, defaults to 0 (= no parallax adjustment at all)
 * @returns {{x:number,y:number}}
 */
export function depthParallaxScreenPosition(camera, worldX, worldY, depth = 0) {
    const zoom = camera.zoom ?? 1;
    const safeDepth = Number.isFinite(depth) ? depth : 0;
    const factor = Math.max(PARALLAX_FACTOR_MIN, Math.min(PARALLAX_FACTOR_MAX, 1 + safeDepth * PARALLAX_STRENGTH));
    const centerX = camera.x + camera.viewportWidth / zoom / 2;
    const centerY = camera.y + camera.viewportHeight / zoom / 2;
    return {
        x: camera.viewportWidth / 2 + (worldX - centerX) * factor * zoom,
        y: camera.viewportHeight / 2 + (worldY - centerY) * factor * zoom,
    };
}

/**
 * An entity's visual "reach" (half-extent) for occlusion geometry, with the
 * same asset-size fallback InputSystem._pickReach() already uses for hit-
 * testing. Confirmed bug fixed here (Cyclops Light inspection pass): a
 * renderable with none of radius/width/height — every Cyclops Art asset-
 * based entity, e.g. "willow", which already ships with `occludes: true` —
 * previously fell through to `Math.max(undefined, undefined) / 2` = NaN,
 * which made `_isOccluding`'s `dist < reach * FACTOR` comparison silently
 * always false. An asset-based occluder has therefore never actually been
 * able to occlude anything since Cyclops Depth shipped. Fixed the same way
 * InputSystem's identical bug was fixed: fall back to the registered
 * asset's own pixel footprint.
 * @param {object} renderable
 */
function visualReach(renderable) {
    if (renderable.radius != null) return renderable.radius;
    if (renderable.width != null || renderable.height != null) return Math.max(renderable.width ?? 0, renderable.height ?? 0) / 2;
    if (renderable.assetId) {
        const asset = getAsset(renderable.assetId);
        if (asset) return (Math.max(asset.width, asset.height) * (renderable.pixelScale ?? 1)) / 2;
    }
    return 0;
}

export class DepthSystem {
    /**
     * @param {{ world, presentationSystem, getFocusEntityId: () => (string|null) }} deps
     *   `getFocusEntityId` names the one entity whose readability reactive
     *   occlusion protects — the human player, in this milestone (Cyclops
     *   still has only one human actor; see README "Known simplifications").
     */
    constructor({ world, presentationSystem, getFocusEntityId }) {
        this.world = world;
        this.presentationSystem = presentationSystem;
        this.getFocusEntityId = getFocusEntityId;
    }

    /**
     * Reactive occlusion (spec sections 8/9), called once per rendered
     * frame. Any entity whose content opts in (`renderable.occludes`) and
     * currently sits visually in front of, and overlapping, the focus
     * entity gets its `occlusionFade` response turned on; everything else
     * gets it turned off. The fade itself, and its one-shot semantic twin,
     * are entirely PresentationSystem's existing machinery — this method's
     * only job is deciding the on/off boolean from world geometry.
     */
    update() {
        const focusId = this.getFocusEntityId?.();
        const focus = focusId ? this.world.getEntity(focusId) : null;
        const focusRenderable = focus?.components.renderable;
        if (!focus || !focusRenderable) return;
        const focusReach = visualReach(focusRenderable);

        for (const entity of this.world.allEntities()) {
            if (entity.id === focus.id) continue;
            const renderable = entity.components.renderable;
            // Only content that explicitly opts in participates — this
            // file never branches on entity.type (e.g. "if tree"), only on
            // a generic component flag content chooses to carry.
            if (!renderable?.occludes) continue;

            const occluding = this._isOccluding(entity, renderable, focus, focusReach);
            this.presentationSystem.setReactiveResponse(entity.id, 'occlusionFade', occluding, { cause: 'player-obscured' });
        }
    }

    _isOccluding(entity, renderable, focus, focusReach) {
        // "In front of," under the same y-sort rule sortEntitiesForDrawOrder
        // uses: the occluder's ground anchor must be further down-screen
        // (drawn later / on top) than the focus's.
        if (entity.position.y <= focus.position.y) return false;
        const reach = visualReach(renderable) + focusReach;
        const dx = entity.position.x - focus.position.x;
        const dy = entity.position.y - focus.position.y;
        return Math.sqrt(dx * dx + dy * dy) < reach * OCCLUSION_OVERLAP_FACTOR;
    }
}
