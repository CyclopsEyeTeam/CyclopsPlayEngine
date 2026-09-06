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

import { Renderer } from './Renderer.js';
import { TILE_SIZE, TILE_KINDS } from '../world/World.js';

export class CanvasRenderer extends Renderer {
    constructor(canvas) {
        super();
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
    }

    resize(width, height) {
        this.canvas.width = width;
        this.canvas.height = height;
    }

    renderFrame(frameState) {
        const { world, camera, activeTarget, presentationSystem, nowMs } = frameState;
        const ctx = this.ctx;
        const { width, height } = this.canvas;
        const zoom = camera.zoom ?? 1;

        ctx.fillStyle = '#1b1f24';
        ctx.fillRect(0, 0, width, height);

        this._drawTiles(world, camera);

        for (const entity of world.allEntities()) {
            const state = presentationSystem.getState(entity, nowMs);
            this._drawEntity(entity, camera, state, zoom);
        }

        for (const ripple of presentationSystem.getPositionalRipples(nowMs)) {
            this._drawOutlinesAt(camera.worldToScreen(ripple.position.x, ripple.position.y), 4 * zoom, ripple.state.outlines, zoom);
        }

        if (activeTarget && activeTarget.duration > 0) {
            const target = world.getEntity(activeTarget.targetId);
            if (target) {
                const barColor = presentationSystem.getBarColor(target, activeTarget.state === 'ACTIVE');
                this._drawActionProgress(target, activeTarget, camera, barColor, zoom);
            }
        }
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
            const w = (renderable.width ?? renderable.radius * 2) * zoom;
            const h = (renderable.height ?? renderable.radius * 2) * zoom;
            ctx.strokeRect(screen.x - w / 2, screen.y - h / 2, w, h);
        }
    }

    _drawTiles(world, camera) {
        const ctx = this.ctx;
        const zoom = camera.zoom ?? 1;
        const worldViewWidth = camera.viewportWidth / zoom;
        const worldViewHeight = camera.viewportHeight / zoom;
        const startTx = Math.max(0, Math.floor(camera.x / TILE_SIZE));
        const startTy = Math.max(0, Math.floor(camera.y / TILE_SIZE));
        const endTx = Math.min(world.widthTiles, Math.ceil((camera.x + worldViewWidth) / TILE_SIZE) + 1);
        const endTy = Math.min(world.heightTiles, Math.ceil((camera.y + worldViewHeight) / TILE_SIZE) + 1);
        const size = TILE_SIZE * zoom;

        for (let ty = startTy; ty < endTy; ty++) {
            for (let tx = startTx; tx < endTx; tx++) {
                const kind = world.tileKinds?.[ty]?.[tx];
                const screen = camera.worldToScreen(tx * TILE_SIZE, ty * TILE_SIZE);
                ctx.fillStyle = TILE_KINDS[kind]?.color ?? (world.tileBlocked[ty][tx] === 1 ? '#33393f' : '#242a30');
                ctx.fillRect(screen.x, screen.y, size, size);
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

        const ctx = this.ctx;
        const screen = camera.worldToScreen(entity.position.x + state.offsetX, entity.position.y + state.offsetY);
        const baseColor = renderable.colorByState?.[entity.state] ?? renderable.color ?? '#ffffff';
        const totalScale = zoom * state.scale;

        // Base shape: scale/rotation/opacity/brightness are all applied via
        // the canvas transform + filter, never by re-deciding what they
        // mean here — PresentationState already resolved the final numbers.
        // Camera zoom is folded into the same transform as entity scale —
        // it's just another multiplier on how big things are drawn.
        ctx.save();
        ctx.translate(screen.x, screen.y);
        if (state.rotation) ctx.rotate(state.rotation);
        if (totalScale !== 1) ctx.scale(totalScale, totalScale);
        ctx.globalAlpha = state.opacity;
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

        if (state.outlines.length > 0) {
            const baseRadius = (renderable.radius ?? Math.max(renderable.width, renderable.height) / 2) * zoom;
            this._drawOutlinesAt(screen, baseRadius, state.outlines, zoom);
        }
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
