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
import { TILE_SIZE } from '../world/World.js';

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

        ctx.fillStyle = '#1b1f24';
        ctx.fillRect(0, 0, width, height);

        this._drawTiles(world, camera);

        for (const entity of world.allEntities()) {
            const state = presentationSystem.getState(entity, nowMs);
            this._drawEntity(entity, camera, state);
        }

        for (const ripple of presentationSystem.getPositionalRipples(nowMs)) {
            this._drawOutlinesAt(camera.worldToScreen(ripple.position.x, ripple.position.y), 4, ripple.state.outlines);
        }

        if (activeTarget && activeTarget.duration > 0) {
            const target = world.getEntity(activeTarget.targetId);
            if (target) {
                const barColor = presentationSystem.getBarColor(target, activeTarget.state === 'ACTIVE');
                this._drawActionProgress(target, activeTarget, camera, barColor);
            }
        }
    }

    _drawTiles(world, camera) {
        const ctx = this.ctx;
        const startTx = Math.max(0, Math.floor(camera.x / TILE_SIZE));
        const startTy = Math.max(0, Math.floor(camera.y / TILE_SIZE));
        const endTx = Math.min(world.widthTiles, Math.ceil((camera.x + camera.viewportWidth) / TILE_SIZE) + 1);
        const endTy = Math.min(world.heightTiles, Math.ceil((camera.y + camera.viewportHeight) / TILE_SIZE) + 1);

        for (let ty = startTy; ty < endTy; ty++) {
            for (let tx = startTx; tx < endTx; tx++) {
                const blocked = world.tileBlocked[ty][tx] === 1;
                const screen = camera.worldToScreen(tx * TILE_SIZE, ty * TILE_SIZE);
                ctx.fillStyle = blocked ? '#33393f' : ((tx + ty) % 2 === 0 ? '#242a30' : '#262c33');
                ctx.fillRect(screen.x, screen.y, TILE_SIZE, TILE_SIZE);
            }
        }
    }

    /** @param {object} state a resolved PresentationState (see PresentationState.js) */
    _drawEntity(entity, camera, state) {
        const renderable = entity.components.renderable;
        if (!renderable || !state.visible) return;

        const ctx = this.ctx;
        const screen = camera.worldToScreen(entity.position.x + state.offsetX, entity.position.y + state.offsetY);
        const baseColor = renderable.colorByState?.[entity.state] ?? renderable.color ?? '#ffffff';

        // Base shape: scale/rotation/opacity/brightness are all applied via
        // the canvas transform + filter, never by re-deciding what they
        // mean here — PresentationState already resolved the final numbers.
        ctx.save();
        ctx.translate(screen.x, screen.y);
        if (state.rotation) ctx.rotate(state.rotation);
        if (state.scale !== 1) ctx.scale(state.scale, state.scale);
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
            const baseRadius = renderable.radius ?? Math.max(renderable.width, renderable.height) / 2;
            this._drawOutlinesAt(screen, baseRadius, state.outlines);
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
    _drawOutlinesAt(screen, baseRadius, outlines) {
        const ctx = this.ctx;
        for (const outline of outlines) {
            const radius = baseRadius + 4 + outline.order * 4 + outline.radiusExtra;
            ctx.globalAlpha = outline.alpha;
            ctx.strokeStyle = outline.color;
            ctx.lineWidth = outline.width;
            ctx.beginPath();
            ctx.arc(screen.x, screen.y, Math.max(1, radius), 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
    }

    _drawActionProgress(target, activeTarget, camera, barColor) {
        const ctx = this.ctx;
        const screen = camera.worldToScreen(target.position.x, target.position.y);
        const barWidth = 36;
        const barHeight = 5;
        const x = screen.x - barWidth / 2;
        const y = screen.y - 30;
        const pct = Math.min(1, activeTarget.progress / activeTarget.duration);
        const fillWidth = activeTarget.state === 'MOVING' ? barWidth : barWidth * pct;

        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(x, y, barWidth, barHeight);
        ctx.fillStyle = barColor;
        ctx.fillRect(x, y, fillWidth, barHeight);
    }
}
