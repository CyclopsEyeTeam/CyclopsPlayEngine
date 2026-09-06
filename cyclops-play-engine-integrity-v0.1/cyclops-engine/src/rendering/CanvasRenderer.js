// CanvasRenderer — the only file in Cyclops that touches CanvasRenderingContext2D.
//
// It draws whatever FrameState it's handed each animation frame: tiles,
// entities (base shape/color come from each entity's own `renderable`
// component — this file never checks `entity.type`), and an in-world
// progress bar for the actor's active action.
//
// v0.1.1: this file answers ONLY "HOW do I draw this presentation state"
// — never "WHAT does hover/targeted/impact mean" or "HOW STRONG should
// this shake be." Every visible property it draws (scale, rotation,
// opacity, brightness, a shake offset, a tint, any number of outline
// rings) comes from `frameState.presentationSystem.getState(entity, nowMs)`
// — a plain, fully-resolved data object built by PresentationSystem +
// PresentationState.computeState(). This file has no idea a "hover" or an
// "impact" response exists; it just applies whatever numbers show up.
// That's what keeps it compatible with a future WebGL/WebGPU renderer:
// the same PresentationState shape would drive that renderer too.
//
// Shapes are placeholders (circles/rects) on purpose — v0.1 is about
// architecture and responsiveness, not art (spec section 12).
//
// Cyclops Depth (src/presentation/DepthSystem.js) follows the same rule:
// this file draws entities in whatever order it's given
// (`sortEntitiesForDrawOrder`) and offsets/shadows them by whatever
// numbers `PresentationState` resolved (`elevation`) — it has no idea
// "occlusion" or "a jump" exist, same as it has no idea what "hover"
// means.
//
// Cyclops Art / Cyclops Motion / Infinite Colour (this milestone) extend
// this same "just apply the numbers" discipline rather than adding a
// second code path with its own rules:
//   - An entity's `renderable` is EITHER a placeholder shape (unchanged:
//     `shape`/`radius`/`width`/`height`/`color`) OR an authored Cyclops
//     Art asset (`assetId`, optionally `pixelScale`) — see
//     `_drawAssetEntity`. Both still go through the exact same
//     PresentationState (`state`) for scale/rotation/opacity/brightness/
//     tint/outlines; only HOW the base picture gets drawn differs.
//   - `renderable.color` (or a `colorByState` entry) MAY be a structured
//     Infinite Colour definition (`{base, influence?, expression?}` — see
//     src/color/InfiniteColor.js) instead of a plain hex string. When it
//     is, it's resolved fresh EVERY FRAME against `state.colorInfluence`
//     (whatever Presentation/Motion currently has active) — cheap scalar
//     math, not per-pixel image processing (Part P) — so existing plain
//     hex content (Tree/Rock/Door/Chest/...) is completely unaffected and
//     needs no changes.
//   - An asset's own pixels were already resolved into a cached hex
//     buffer once, when the asset was authored/loaded (see
//     AssetRegistry.getCompositedPixels) — this file only ever draws that
//     cache (via AssetRenderer.drawAssetAt, shared with Cyclops Motion's
//     own preview panel) plus a cheap `ctx.filter` approximation of any
//     live `colorInfluence`, never re-resolving OKLCH per pixel per frame.

import { Renderer } from './Renderer.js';
import { TILE_SIZE, TILE_KINDS } from '../world/World.js';
import { sortEntitiesForDrawOrder, computeShadow } from '../presentation/DepthSystem.js';
import { resolveInfiniteColor } from '../color/InfiniteColor.js';
import { getAsset, getCompositedPixels } from '../art/AssetRegistry.js';
import { drawAssetAt } from './AssetRenderer.js';

// Cyclops Particles (this milestone): `frameState.particleSystem` is an
// OPTIONAL collaborator, same discipline as `lightSystem` already above —
// a caller that never constructs one (an older scene, a test harness) sees
// zero behaviour change. World-space particles are merged into the SAME
// Y-sorted painter's-algorithm sequence entities already draw through
// (`sortEntitiesForDrawOrder`, untouched by this) — occlusion "for free,"
// never a second geometry test (see ParticleSystem.js header). Screen-space
// particles are drawn separately, in raw viewport pixels, never touched by
// camera math (spec: "screen particles must stay screen-relative under
// camera pan").

export class CanvasRenderer extends Renderer {
    constructor(canvas, { backgroundColor = '#1b1f24', drawTiles = true } = {}) {
        super();
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        // Transparent, tile-free output is an earned composition seam: it lets
        // an authored World be presented inside another Cyclops-owned surface
        // without teaching the consumer how any entity is drawn. Normal Map,
        // PLAY and game rendering keep the established defaults above.
        this.backgroundColor = backgroundColor;
        this.drawTiles = drawTiles;
        this._reflectionTargets = new Map();
        this.reflectionTargetsEnabled = true;
    }

    resize(width, height) {
        this.canvas.width = width;
        this.canvas.height = height;
    }

    renderFrame(frameState) {
        if (frameState.reflectionSystem) this._renderPlanarTargets(frameState);
        else this.releaseReflectionTargets();
        this._renderWorldView(frameState, { reflectionDepth: 0, width: this.canvas.width, height: this.canvas.height });
    }

    /**
     * The one reusable world render path. Reflection invokes this with a
     * derived Camera and the SAME World/system state at the SAME `nowMs`;
     * it never updates any system or creates reflected World objects.
     */
    _renderWorldView(frameState, { reflectionDepth = 0, width = this.canvas.width, height = this.canvas.height } = {}) {
        const { world, camera, activeTarget, presentationSystem, lightSystem, particleSystem, reflectionSystem, nowMs } = frameState;
        const ctx = this.ctx;
        const zoom = camera.zoom ?? 1;

        if (this.backgroundColor == null) ctx.clearRect(0, 0, width, height);
        else {
            ctx.fillStyle = this.backgroundColor;
            ctx.fillRect(0, 0, width, height);
        }

        if (this.drawTiles) this._drawTiles(world, camera);

        // Extracted ONCE per frame (never per draw call) — see
        // ParticleSystem.getRenderParticles's own header for why this is
        // where colour resolution + offscreen culling happen.
        const particleRenderState = particleSystem ? particleSystem.getRenderParticles(nowMs, camera) : { world: [], screen: [] };
        const worldParticles = particleRenderState.world;

        // Cyclops Surface / Reflection (this milestone): a Surface is drawn
        // as its OWN draw-list item (ground -> reflection -> surface
        // expression, all inside `_drawSurfaceItem`, in that order — spec
        // section 26) rather than through the generic entity path — a
        // `surface`-bearing entity's own `renderable` is consulted for
        // context (colour/shape) but never independently drawn a second
        // time. Merged into the SAME Y-sorted painter's-algorithm order
        // entities/particles already use, at the Surface's own ground
        // anchor Y — occlusion "for free," the same discipline Particles
        // already established (see DepthSystem.js / ReflectionSystem.js).
        const surfaceRenderState = reflectionSystem ? reflectionSystem.getRenderReflections() : [];

        // Cyclops Depth's "simple depth ordering" (a plain y-sort painter's
        // algorithm over ground-anchor Y, not a new Z — see DepthSystem.js),
        // now merged with world-space particles by that SAME Y — a particle
        // behind a tall entity draws underneath it, entirely from existing
        // draw-order semantics, no per-particle geometry test.
        const drawList = sortEntitiesForDrawOrder(world)
            // A `surface`-bearing entity's ENTIRE presentation (base picture
            // + reflection + tint/highlight) is owned by `_drawSurfaceItem`
            // below — excluded here so it is never drawn twice.
            .filter((entity) => !entity.components.surface)
            .map((entity) => ({ kind: 'entity', entity, sortY: entity.position.y }))
            .concat(worldParticles.map((particle) => ({ kind: 'particle', particle, sortY: particle.sortY })))
            .concat(surfaceRenderState.map((surface) => ({ kind: 'surface', surface, sortY: surface.sortY })))
            .sort((a, b) => (a.sortY - b.sortY) * (camera.axisY ?? 1));
        for (const item of drawList) {
            if (item.kind === 'entity') {
                const state = presentationSystem.getState(item.entity, nowMs);
                this._drawEntity(item.entity, camera, state, zoom);
            } else if (item.kind === 'particle') {
                this._drawParticle(item.particle, zoom, camera.axisY ?? 1);
            } else {
                this._drawSurfaceItem(item.surface, camera, zoom, { suppressReflections: reflectionDepth > 0 });
            }
        }

        for (const ripple of presentationSystem.getPositionalRipples(nowMs)) {
            this._drawOutlinesAt(camera.worldToScreen(ripple.position.x, ripple.position.y), 4 * zoom, ripple.state.outlines, zoom);
        }

        if (reflectionDepth === 0 && activeTarget && activeTarget.duration > 0) {
            const target = world.getEntity(activeTarget.targetId);
            if (target) {
                const barColor = presentationSystem.getBarColor(target, activeTarget.state === 'ACTIVE');
                this._drawActionProgress(target, activeTarget, camera, barColor, zoom);
            }
        }

        // Screen-space particles (spec's World/Screen test effect): drawn
        // in raw viewport pixels, never projected through the camera, so
        // they stay put relative to the viewport as the camera pans —
        // after world content, before the top-most Light flash overlay.
        if (reflectionDepth === 0) {
            for (const particle of particleRenderState.screen) this._drawScreenParticle(particle);
        }

        // Cyclops Light: a front/overlay screen-space flash (e.g. lightning
        // — see LightSystem.fireLightning) is drawn LAST, over everything
        // else this frame produced — it's presentation-space, near the
        // viewer, not a world-local Point Light, so it never composes into
        // any entity's own colorInfluence (see LightSystem.js header).
        if (reflectionDepth === 0 && lightSystem) this._drawScreenFlash(lightSystem, nowMs, width, height);
    }

    /** Render each active planar view into one bounded transient target. */
    _renderPlanarTargets(frameState) {
        const reflectionSystem = frameState.reflectionSystem;
        const views = reflectionSystem?.getPlanarReflectionViews?.() ?? [];
        const activeIds = new Set(views.map((view) => view.surfaceEntityId));
        for (const id of [...this._reflectionTargets.keys()]) {
            if (!activeIds.has(id)) this._reflectionTargets.delete(id);
        }

        for (const surface of views) {
            const derivedCamera = surface.planarView?.derivedCamera;
            if (!this.reflectionTargetsEnabled || !derivedCamera) {
                this._reflectionTargets.delete(surface.surfaceEntityId);
                reflectionSystem.recordPlanarRender(surface.surfaceEntityId, {
                    rendered: false,
                    error: this.reflectionTargetsEnabled ? 'derived-camera-unavailable' : 'reflection-target-disabled',
                    width: 0,
                    height: 0,
                    renderTimeMs: 0,
                });
                continue;
            }

            try {
                const target = this._ensureReflectionTarget(surface.surfaceEntityId);
                if (!target) throw new Error('reflection-target-unavailable');
                const t0 = performance.now();
                const previousContext = this.ctx;
                this.ctx = target.ctx;
                try {
                    target.ctx.setTransform(1, 0, 0, 1, 0, 0);
                    target.ctx.clearRect(0, 0, target.width, target.height);
                    target.ctx.setTransform(target.scaleX, 0, 0, target.scaleY, 0, 0);
                    this._renderWorldView({ ...frameState, camera: derivedCamera, activeTarget: null }, {
                        reflectionDepth: 1,
                        width: target.logicalWidth,
                        height: target.logicalHeight,
                    });
                } finally {
                    this.ctx = previousContext;
                }
                const renderTimeMs = performance.now() - t0;
                target.lastRenderTimeMs = renderTimeMs;
                reflectionSystem.recordPlanarRender(surface.surfaceEntityId, {
                    rendered: true,
                    targetId: `planar:${surface.surfaceEntityId}`,
                    width: target.width,
                    height: target.height,
                    logicalWidth: target.logicalWidth,
                    logicalHeight: target.logicalHeight,
                    renderTimeMs,
                    reflectionDepth: 1,
                });
            } catch (error) {
                this._reflectionTargets.delete(surface.surfaceEntityId);
                reflectionSystem.recordPlanarRender(surface.surfaceEntityId, {
                    rendered: false,
                    error: error?.message ?? 'reflection-target-failed',
                    width: 0,
                    height: 0,
                    renderTimeMs: 0,
                });
            }
        }
    }

    _ensureReflectionTarget(surfaceEntityId) {
        const logicalWidth = this.canvas.width;
        const logicalHeight = this.canvas.height;
        // Known V0 bound. Current 720×480 Map and 987×610 Zilo displays fit
        // without downsampling; larger future canvases scale into this cap.
        const width = Math.max(1, Math.min(1024, logicalWidth));
        const height = Math.max(1, Math.min(768, logicalHeight));
        let target = this._reflectionTargets.get(surfaceEntityId);
        if (target && target.width === width && target.height === height
            && target.logicalWidth === logicalWidth && target.logicalHeight === logicalHeight) return target;

        const targetCanvas = this.canvas.ownerDocument?.createElement?.('canvas')
            ?? (typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(width, height) : null);
        if (!targetCanvas) return null;
        targetCanvas.width = width;
        targetCanvas.height = height;
        const targetContext = targetCanvas.getContext('2d');
        if (!targetContext) return null;
        target = {
            canvas: targetCanvas,
            ctx: targetContext,
            width,
            height,
            logicalWidth,
            logicalHeight,
            scaleX: width / logicalWidth,
            scaleY: height / logicalHeight,
            lastRenderTimeMs: 0,
        };
        this._reflectionTargets.set(surfaceEntityId, target);
        return target;
    }

    /** Drop every transient renderer-owned reflection target. */
    releaseReflectionTargets() {
        this._reflectionTargets.clear();
    }

    getReflectionTargetInfo(surfaceEntityId) {
        const target = this._reflectionTargets.get(surfaceEntityId);
        return target ? {
            width: target.width,
            height: target.height,
            logicalWidth: target.logicalWidth,
            logicalHeight: target.logicalHeight,
            renderTimeMs: target.lastRenderTimeMs,
        } : null;
    }

    /**
     * One world-space particle — appearance comes GENERICALLY from what
     * ParticleSystem resolved (never an `if particle.type === 'ember'`
     * anywhere): a primitive shape unless `assetId` names a real Cyclops
     * Art asset. `screenX/screenY` were already projected by ParticleSystem
     * via DepthSystem's `depthParallaxScreenPosition` — this method does no
     * camera math of its own. Blend vocabulary is deliberately tiny (spec:
     * "only a small blend vocabulary — normal, additive").
     */
    _drawParticle(particle, zoom, axisY = 1) {
        this._paintParticle(particle, particle.screenX, particle.screenY, zoom, axisY);
    }

    /** A screen-space particle — same paint routine, but at its own raw viewport coordinates (never camera-projected) and camera-zoom-independent (viewport pixels are already final). */
    _drawScreenParticle(particle) {
        this._paintParticle(particle, particle.x, particle.y, 1);
    }

    _paintParticle(particle, x, y, zoom, axisY = 1) {
        const size = Math.max(0.4, particle.size * particle.scale * zoom);
        if (size < 0.4 || particle.opacity <= 0.003) return;
        const ctx = this.ctx;
        ctx.save();
        ctx.globalAlpha = particle.opacity;
        ctx.globalCompositeOperation = particle.blend === 'additive' ? 'lighter' : 'source-over';

        if (particle.assetId) {
            const asset = getAsset(particle.assetId);
            const pixels = asset ? getCompositedPixels(asset.id) : null;
            if (asset && pixels) {
                const pixelScale = size / Math.max(asset.width, asset.height);
                if (axisY === -1) {
                    ctx.translate(x, y);
                    ctx.scale(1, -1);
                }
                drawAssetAt(ctx, asset, pixels, { x: axisY === -1 ? 0 : x, y: axisY === -1 ? 0 : y, pixelScale, scale: 1, rotation: 0, opacity: 1, brightness: 1 });
            }
        } else {
            ctx.fillStyle = particle.colorHex;
            ctx.beginPath();
            if (particle.renderShape === 'rect') {
                ctx.rect(x - size / 2, y - size / 2, size, size);
            } else if (particle.renderShape === 'line') {
                ctx.rect(x - size / 2, y - size / 6, size, Math.max(0.4, size / 3));
            } else {
                ctx.arc(x, y, size / 2, 0, Math.PI * 2);
            }
            ctx.fill();
        }
        ctx.restore(); // resets globalAlpha + globalCompositeOperation together
    }

    /**
     * One Surface's whole presentation for this frame — a plain-data
     * descriptor from ReflectionSystem.getRenderReflections(), painted here
     * following spec section 26's ordering literally, in one draw step:
     * ground (the Surface's own base tint) -> reflection (image, if this
     * Surface earns Level 3) -> surface expression (the authored/light
     * tint overlay, or — for a non-image Surface like Polished Metal — the
     * object's own normal picture plus a cheap highlight rim). Every
     * Canvas2D call here is save/restore/clip/transform/globalAlpha/
     * globalCompositeOperation — no getImageData/putImageData. It uses one
     * bounded offscreen target when the authored Surface opts into planar
     * Reflection V0. The legacy local "flip" remains a plain canvas transform
     * around the Surface's own top-edge screen Y — reusing each source's
     * EXISTING `_drawShapeBody`/`_drawAssetBody` unmodified inside it, so a
     * reflected Player looks exactly like the real Player, just mirrored,
     * clipped, dimmed and tinted (never a second "how do I draw this"
     * implementation — spec: "reflection consumes presentation rather than
     * reimplementing its source").
     */
    _drawSurfaceItem(surface, camera, zoom, { suppressReflections = false } = {}) {
        const ctx = this.ctx;
        const anchorScreen = camera.worldToScreen(surface.anchor.x, surface.anchor.y);
        const halfW = (surface.bounds.width / 2) * zoom;
        const halfH = (surface.bounds.height / 2) * zoom;
        const rectX = anchorScreen.x - halfW;
        const projectedTop = camera.worldToScreen(surface.anchor.x, surface.anchor.y - surface.bounds.height / 2).y;
        const projectedBottom = camera.worldToScreen(surface.anchor.x, surface.anchor.y + surface.bounds.height / 2).y;
        const topY = Math.min(projectedTop, projectedBottom);
        const rectW = halfW * 2;
        const rectH = Math.abs(projectedBottom - projectedTop);

        if (surface.planarReflection) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(rectX, topY, rectW, rectH);
            ctx.clip();

            // Base material always survives target failure and recursive
            // reflected-view rendering. Planar reflection is a contribution
            // to this normal Surface, never a screen overlay.
            ctx.globalAlpha = surface.baseFillAlpha;
            ctx.fillStyle = surface.baseFillColor;
            ctx.fillRect(rectX, topY, rectW, rectH);

            const target = !suppressReflections ? this._reflectionTargets.get(surface.surfaceEntityId) : null;
            if (target && surface.reflectionOpacity > 0.01) {
                ctx.save();
                ctx.globalAlpha = surface.reflectionOpacity;
                ctx.translate(surface.distortionOffsetX, 0);
                ctx.drawImage(target.canvas, 0, 0, target.width, target.height, 0, 0, this.canvas.width, this.canvas.height);
                ctx.restore();
            }

            if (surface.tintOverlay) {
                ctx.globalAlpha = surface.tintOverlay.alpha;
                ctx.fillStyle = surface.tintOverlay.hex;
                ctx.fillRect(rectX, topY, rectW, rectH);
            }
            ctx.restore();
            return;
        }

        if (!surface.imageReflection) {
            // Polished-Metal-style path: draw the object's own real picture
            // normally (no flip, no clip region), then a cheap additive rim
            // highlight — Level 1 response only, never a duplicated image
            // (spec Test E).
            const { entity, state } = surface;
            const renderable = entity.components.renderable;
            if (renderable && state.visible) {
                if (renderable.assetId) this._drawAssetBody(entity, camera, renderable, state, zoom);
                else this._drawShapeBody(entity, camera, renderable, state, zoom);
            }
            if (surface.highlight) {
                const radius = Math.max(halfW, halfH) * 0.8;
                ctx.save();
                ctx.globalCompositeOperation = 'lighter';
                ctx.globalAlpha = surface.highlight.alpha;
                ctx.fillStyle = surface.highlight.hex;
                ctx.beginPath();
                ctx.arc(anchorScreen.x, anchorScreen.y, Math.max(2, radius), 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
            return;
        }

        // Image reflection path (Water / Dark Mirror): clip to the
        // Surface's own presentation region (spec section 16/43) — a
        // reflected image never bleeds past its pond/panel.
        ctx.save();
        ctx.beginPath();
        ctx.rect(rectX, topY, rectW, rectH);
        ctx.clip();

        // "Ground": the Surface's own base fill (e.g. water's body colour).
        ctx.globalAlpha = surface.baseFillAlpha;
        ctx.fillStyle = surface.baseFillColor;
        ctx.fillRect(rectX, topY, rectW, rectH);

        // "Reflection": every eligible source, flipped about the top-edge
        // line, with a small horizontal wobble (spec section 20's "simple
        // oscillating offset" — cheap, not a general image-warp engine).
        if (!suppressReflections && surface.reflectionOpacity > 0.01 && (surface.sources.length > 0 || surface.particles.length > 0)) {
            ctx.save();
            ctx.translate(surface.distortionOffsetX, 0);
            ctx.translate(0, topY);
            ctx.scale(1, -1);
            ctx.translate(0, -topY);

            for (const { entity, state } of surface.sources) {
                if (!state.visible) continue;
                const renderable = entity.components.renderable;
                if (!renderable) continue;
                // `_drawShapeBody`/`_drawAssetBody` set `globalAlpha`
                // directly from the state they're given (never multiply an
                // ambient value) — so the reflection's own opacity is baked
                // into a scaled COPY of the source's state here, never
                // mutating the source's real, shared PresentationState.
                const dimmed = { ...state, opacity: state.opacity * surface.reflectionOpacity };
                if (renderable.assetId) this._drawAssetBody(entity, camera, renderable, dimmed, zoom);
                else this._drawShapeBody(entity, camera, renderable, dimmed, zoom);
            }
            for (const particle of surface.particles) {
                this._paintParticle({ ...particle, opacity: particle.opacity * surface.reflectionOpacity }, particle.screenX, particle.screenY, zoom);
            }
            ctx.restore();
        }

        // "Surface expression": the composed authored/light/environment
        // tint, layered on top of the reflected image — this is what makes
        // Water read as cool/blue-green and Dark Mirror read as muted/dark,
        // never a raw RGB multiply (spec section 19).
        if (surface.tintOverlay) {
            ctx.globalAlpha = surface.tintOverlay.alpha;
            ctx.fillStyle = surface.tintOverlay.hex;
            ctx.fillRect(rectX, topY, rectW, rectH);
        }

        ctx.restore();
    }

    _drawScreenFlash(lightSystem, nowMs, width, height) {
        const flash = lightSystem.getScreenFlashState(nowMs);
        if (!flash) return;
        const resolved = resolveInfiniteColor(flash.colorDef);
        const ctx = this.ctx;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, flash.strength)) * resolved.alpha;
        ctx.fillStyle = resolved.hex;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
    }

    /**
     * Editor-only grid overlay (Cyclops Map spec section 4) — thin lines at
     * tile boundaries. Purely a viewing aid; drawn on top of whatever
     * renderFrame() already produced, never consulted by anything else.
     */
    renderGridOverlay({ world, camera }) {
        const ctx = this.ctx;
        const zoom = camera.zoom ?? 1;
        const worldViewWidth = camera.viewportWidth / zoom;
        const worldViewHeight = camera.viewportHeight / zoom;
        const startTx = Math.max(0, Math.floor(camera.x / TILE_SIZE));
        const startTy = Math.max(0, Math.floor(camera.y / TILE_SIZE));
        const endTx = Math.min(world.widthTiles, Math.ceil((camera.x + worldViewWidth) / TILE_SIZE) + 1);
        const endTy = Math.min(world.heightTiles, Math.ceil((camera.y + worldViewHeight) / TILE_SIZE) + 1);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let tx = startTx; tx <= endTx; tx++) {
            const screen = camera.worldToScreen(tx * TILE_SIZE, 0);
            ctx.moveTo(screen.x, 0);
            ctx.lineTo(screen.x, camera.viewportHeight);
        }
        for (let ty = startTy; ty <= endTy; ty++) {
            const screen = camera.worldToScreen(0, ty * TILE_SIZE);
            ctx.moveTo(0, screen.y);
            ctx.lineTo(camera.viewportWidth, screen.y);
        }
        ctx.stroke();
    }

    /**
     * Play Engine-only explanation of invisible Manaic delivery state. The
     * renderer owns these pixels; Manaic supplies inspection data only. This
     * method is never called by gameplay or ZiloPlayer render paths.
     */
    renderManaicDebugOverlay(propagationState, camera) {
        if (!propagationState?.active?.length) return;
        const ctx = this.ctx;
        const zoom = camera.zoom ?? 1;
        ctx.save();
        ctx.lineWidth = 1.5;
        for (const wave of propagationState.active) {
            const centre = camera.worldToScreen(wave.origin.x, wave.origin.y);
            ctx.strokeStyle = 'rgba(104, 221, 255, 0.72)';
            ctx.setLineDash([6, 5]);
            ctx.beginPath();
            ctx.arc(centre.x, centre.y, wave.currentRadius * zoom, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            for (const receiver of wave.receivers ?? []) {
                if (!receiver.position || receiver.domain === 'particles') continue;
                const point = camera.worldToScreen(receiver.position.x, receiver.position.y);
                ctx.fillStyle = receiver.delivered ? 'rgba(117, 255, 154, 0.9)' : 'rgba(255, 200, 92, 0.9)';
                ctx.beginPath();
                ctx.arc(point.x, point.y, 3.5, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.restore();
    }

    /**
     * Editor-only collision visualization (Cyclops Map spec section 13):
     * draws exactly the collision information Cyclops Engine already
     * believes in — blocked tiles from `world.tileBlocked`, and a bound
     * around any entity whose `collision.blocksMovement` is currently
     * true — rather than maintaining a second, editor-only notion of what
     * blocks movement. Never called during normal gameplay rendering.
     */
    renderCollisionOverlay({ world, camera }) {
        const ctx = this.ctx;
        const zoom = camera.zoom ?? 1;
        const worldViewWidth = camera.viewportWidth / zoom;
        const worldViewHeight = camera.viewportHeight / zoom;
        const startTx = Math.max(0, Math.floor(camera.x / TILE_SIZE));
        const startTy = Math.max(0, Math.floor(camera.y / TILE_SIZE));
        const endTx = Math.min(world.widthTiles, Math.ceil((camera.x + worldViewWidth) / TILE_SIZE) + 1);
        const endTy = Math.min(world.heightTiles, Math.ceil((camera.y + worldViewHeight) / TILE_SIZE) + 1);
        const size = TILE_SIZE * zoom;

        ctx.fillStyle = 'rgba(229, 57, 53, 0.35)';
        for (let ty = startTy; ty < endTy; ty++) {
            for (let tx = startTx; tx < endTx; tx++) {
                if (world.tileBlocked[ty][tx] !== 1) continue;
                const screen = camera.worldToScreen(tx * TILE_SIZE, ty * TILE_SIZE);
                ctx.fillRect(screen.x, screen.y, size, size);
            }
        }

        ctx.strokeStyle = '#ff5252';
        ctx.lineWidth = 2;
        for (const entity of world.allEntities()) {
            if (!entity.components.collision?.blocksMovement) continue;
            const renderable = entity.components.renderable;
            if (!renderable) continue;
            const screen = camera.worldToScreen(entity.position.x, entity.position.y);
            // An asset-based renderable (Cyclops Art) has no width/height/
            // radius of its own — Art never becomes authoritative collision
            // geometry (spec Part T), so this debug box falls back to the
            // asset's own pixel footprint purely as a visual approximation.
            const asset = renderable.assetId ? getAsset(renderable.assetId) : null;
            const fallback = asset ? Math.max(asset.width, asset.height) * (renderable.pixelScale ?? 1) : 20;
            const w = (renderable.width ?? (renderable.radius != null ? renderable.radius * 2 : fallback)) * zoom;
            const h = (renderable.height ?? (renderable.radius != null ? renderable.radius * 2 : fallback)) * zoom;
            ctx.strokeRect(screen.x - w / 2, screen.y - h / 2, w, h);
        }
    }

    _drawTiles(world, camera) {
        const ctx = this.ctx;
        const zoom = camera.zoom ?? 1;
        const bounds = camera.getVisibleWorldBounds?.() ?? {
            minX: camera.x,
            maxX: camera.x + camera.viewportWidth / zoom,
            minY: camera.y,
            maxY: camera.y + camera.viewportHeight / zoom,
        };
        const startTx = Math.max(0, Math.floor(bounds.minX / TILE_SIZE));
        const startTy = Math.max(0, Math.floor(bounds.minY / TILE_SIZE));
        const endTx = Math.min(world.widthTiles, Math.ceil(bounds.maxX / TILE_SIZE) + 1);
        const endTy = Math.min(world.heightTiles, Math.ceil(bounds.maxY / TILE_SIZE) + 1);

        for (let ty = startTy; ty < endTy; ty++) {
            for (let tx = startTx; tx < endTx; tx++) {
                const kind = world.tileKinds?.[ty]?.[tx];
                const a = camera.worldToScreen(tx * TILE_SIZE, ty * TILE_SIZE);
                const b = camera.worldToScreen((tx + 1) * TILE_SIZE, (ty + 1) * TILE_SIZE);
                ctx.fillStyle = TILE_KINDS[kind]?.color ?? (world.tileBlocked[ty][tx] === 1 ? '#33393f' : '#242a30');
                ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
            }
        }
    }

    /**
     * @param {object} state a resolved PresentationState (see PresentationState.js)
     * @param {number} [zoom] camera zoom — 1 for runtime gameplay, editor
     *   viewports may pass any positive value.
     */
    _drawEntity(entity, camera, state, zoom = 1) {
        const renderable = entity.components.renderable;
        if (!renderable || !state.visible) return;

        if (renderable.assetId) {
            this._drawAssetEntity(entity, camera, renderable, state, zoom);
            return;
        }

        // Grounded shadow (Cyclops Depth, spec section 10): always drawn at
        // the entity's true, authoritative ground anchor — never affected
        // by offsetX/offsetY (shake) or elevation itself, so a jumping
        // entity visually separates from its own shadow instead of taking
        // it along for the ride.
        if (renderable.castsShadow !== false) {
            const groundScreen = camera.worldToScreen(entity.position.x, entity.position.y);
            this._drawShadow(groundScreen, renderable, state.elevation, zoom);
        }

        const screen = this._drawShapeBody(entity, camera, renderable, state, zoom);

        if (state.outlines.length > 0) {
            const baseRadius = (renderable.radius ?? Math.max(renderable.width, renderable.height) / 2) * zoom;
            this._drawOutlinesAt(screen, baseRadius, state.outlines, zoom);
        }
    }

    /**
     * The base picture ONLY — shape/colour/scale/rotation/opacity/
     * brightness/tint — with no shadow and no outline rings. Factored out
     * of `_drawEntity` so Cyclops Reflection (this milestone) can reuse the
     * EXACT same "how do I paint this entity's material" logic for a
     * flipped/clipped/tinted reflected copy, without also reflecting a
     * shadow (physically wrong for a reflection) or a selection/hover
     * outline (spec section 58/69: editor affordances and UI are never
     * reflection content). Behaviourally IDENTICAL to what `_drawEntity`
     * always drew here — this is a pure refactor, not a visual change.
     * @returns {{x:number,y:number}} the entity's own screen position (elevation-adjusted), for the caller's own outline placement
     */
    _drawShapeBody(entity, camera, renderable, state, zoom) {
        const ctx = this.ctx;
        // Elevation (Cyclops Depth): a purely visual vertical offset. It's
        // folded into the same world-space offset scale/rotate/shake
        // already use — never into entity.position — so a "visual jump"
        // is indistinguishable, to World, from standing still.
        const screen = camera.worldToScreen(entity.position.x + state.offsetX, entity.position.y + state.offsetY - state.elevation);
        const colorSource = renderable.colorByState?.[entity.state] ?? renderable.color ?? '#ffffff';
        // Infinite Colour (this milestone): a `renderable.color`/`colorByState`
        // entry MAY be a structured definition instead of a plain hex string
        // — resolved fresh every frame against whatever colorInfluence is
        // currently active (cheap per-entity scalar math, never per-pixel;
        // see InfiniteColor.js Part P). A plain string is used as-is, so
        // every existing hex-authored entity keeps working unchanged.
        let baseColor, colorAlpha;
        if (typeof colorSource === 'string') {
            baseColor = colorSource;
            colorAlpha = 1;
        } else {
            const resolved = resolveInfiniteColor(colorSource, state.colorInfluence);
            baseColor = resolved.hex;
            colorAlpha = resolved.alpha;
        }
        const totalScale = zoom * state.scale;

        // Base shape: scale/rotation/opacity/brightness are all applied via
        // the canvas transform + filter, never by re-deciding what they
        // mean here — PresentationState already resolved the final numbers.
        // Camera zoom is folded into the same transform as entity scale —
        // it's just another multiplier on how big things are drawn.
        ctx.save();
        ctx.translate(screen.x, screen.y);
        if (camera.axisY === -1) ctx.scale(1, -1);
        if (state.rotation) ctx.rotate(state.rotation);
        if (totalScale !== 1) ctx.scale(totalScale, totalScale);
        ctx.globalAlpha = state.opacity * colorAlpha;
        if (state.brightness !== 1) ctx.filter = `brightness(${Math.max(0, state.brightness * 100)}%)`;

        ctx.fillStyle = baseColor;
        this._traceShapeAt(0, 0, renderable);
        ctx.fill();

        if (state.tint) {
            ctx.filter = 'none';
            ctx.globalAlpha = state.opacity * state.tint.alpha;
            ctx.fillStyle = state.tint.color;
            this._traceShapeAt(0, 0, renderable);
            ctx.fill();
        }
        ctx.restore(); // resets transform, filter, and globalAlpha together
        return screen;
    }

    /**
     * Draws an entity whose `renderable.assetId` names a Cyclops Art asset
     * (see AssetModel.js) instead of a placeholder shape. Shares the exact
     * same PresentationState `state` (scale/rotation/opacity/brightness/
     * tint/outlines/colorInfluence) as `_drawEntity`'s shape path — only
     * the base picture's SOURCE differs. If the asset isn't registered
     * (not yet loaded/authored), this draws nothing rather than throwing —
     * a missing asset is a content problem to fix, not a crash.
     */
    _drawAssetEntity(entity, camera, renderable, state, zoom) {
        const asset = getAsset(renderable.assetId);
        if (!asset) return;
        const pixelScale = (renderable.pixelScale ?? 1) * zoom;
        const halfExtent = (Math.max(asset.width, asset.height) * pixelScale) / 2;

        if (renderable.castsShadow !== false) {
            const groundScreen = camera.worldToScreen(entity.position.x, entity.position.y);
            this._drawShadow(groundScreen, { radius: halfExtent / zoom }, state.elevation, zoom);
        }

        const screen = this._drawAssetBody(entity, camera, renderable, state, zoom, asset, pixelScale);

        if (state.outlines.length > 0) {
            this._drawOutlinesAt(screen, halfExtent, state.outlines, zoom);
        }
    }

    /**
     * The base asset picture ONLY (see `_drawShapeBody`'s header for why
     * this split exists — Cyclops Reflection reuses this, unchanged, for a
     * flipped/clipped reflected copy of an asset-based entity, e.g. a
     * willow standing beside Water). Behaviourally IDENTICAL to what
     * `_drawAssetEntity` always drew here.
     * @returns {{x:number,y:number}} the entity's own screen position
     */
    _drawAssetBody(entity, camera, renderable, state, zoom, asset = getAsset(renderable.assetId), pixelScale = (renderable.pixelScale ?? 1) * zoom) {
        if (!asset) return camera.worldToScreen(entity.position.x, entity.position.y);
        const pixels = getCompositedPixels(asset.id);
        const screen = camera.worldToScreen(entity.position.x + state.offsetX, entity.position.y + state.offsetY - state.elevation);

        const reflectedOrientation = camera.axisY === -1;
        if (reflectedOrientation) {
            this.ctx.save();
            this.ctx.translate(screen.x, screen.y);
            this.ctx.scale(1, -1);
        }
        drawAssetAt(this.ctx, asset, pixels, {
            x: reflectedOrientation ? 0 : screen.x,
            y: reflectedOrientation ? 0 : screen.y,
            pixelScale,
            scale: state.scale,
            rotation: state.rotation,
            opacity: state.opacity,
            brightness: state.brightness,
            colorInfluence: state.colorInfluence,
        });

        // Tint, drawn the same two-pass way `_drawShapeBody` tints a shape:
        // the same pixel footprint (so it never bleeds past the actual
        // artwork), recolored, layered on top at the tint's own alpha.
        if (state.tint) {
            const tinted = pixels.map((p) => (p ? { hex: state.tint.color, alpha: p.alpha } : null));
            drawAssetAt(this.ctx, asset, tinted, {
                x: reflectedOrientation ? 0 : screen.x,
                y: reflectedOrientation ? 0 : screen.y,
                pixelScale,
                scale: state.scale,
                rotation: state.rotation,
                opacity: state.opacity * state.tint.alpha,
                brightness: 1,
            });
        }
        if (reflectedOrientation) this.ctx.restore();
        return screen;
    }

    /** Cyclops Depth's grounded shadow — a flattened, cheap ellipse; see computeShadow(). */
    _drawShadow(groundScreen, renderable, elevation, zoom) {
        const { scale, opacity } = computeShadow(elevation);
        if (opacity <= 0.01) return;
        const baseRadius = renderable.radius ?? Math.max(renderable.width, renderable.height) / 2;
        const rx = baseRadius * scale * zoom;
        const ry = rx * 0.45; // flattened so it reads as a ground shadow, not a second body
        if (rx < 0.5) return;

        const ctx = this.ctx;
        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.ellipse(groundScreen.x, groundScreen.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    _traceShapeAt(x, y, renderable) {
        const ctx = this.ctx;
        ctx.beginPath();
        if (renderable.shape === 'circle') {
            ctx.arc(x, y, renderable.radius, 0, Math.PI * 2);
        } else if (renderable.shape === 'rect') {
            ctx.rect(x - renderable.width / 2, y - renderable.height / 2, renderable.width, renderable.height);
        }
    }

    /** Draw however many outline rings are active, nested by their own staggered radius — no name-based special casing. */
    _drawOutlinesAt(screen, baseRadius, outlines, zoom = 1) {
        const ctx = this.ctx;
        for (const outline of outlines) {
            const radius = baseRadius + (4 + outline.order * 4 + outline.radiusExtra) * zoom;
            ctx.globalAlpha = outline.alpha;
            ctx.strokeStyle = outline.color;
            ctx.lineWidth = outline.width * zoom;
            ctx.beginPath();
            ctx.arc(screen.x, screen.y, Math.max(1, radius), 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
    }

    _drawActionProgress(target, activeTarget, camera, barColor, zoom = 1) {
        const ctx = this.ctx;
        const screen = camera.worldToScreen(target.position.x, target.position.y);
        const barWidth = 36 * zoom;
        const barHeight = 5 * zoom;
        const x = screen.x - barWidth / 2;
        const y = screen.y - 30 * zoom;
        const pct = Math.min(1, activeTarget.progress / activeTarget.duration);
        const fillWidth = activeTarget.state === 'MOVING' ? barWidth : barWidth * pct;

        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(x, y, barWidth, barHeight);
        ctx.fillStyle = barColor;
        ctx.fillRect(x, y, fillWidth, barHeight);
    }
}
