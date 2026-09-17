// DanceStage — the live performer view inside ZiloDance.
//
// This is not a viewport system and not a second renderer. It is the
// existing CanvasRenderer, pointed at the existing World, reading the
// existing PresentationSystem, on the existing render clock. The only thing
// ZiloDance adds is a selection outline and the click/drag that turns a
// pointer gesture into an AUTHORED value — the tool's one act of direct
// manipulation, and the only reason it touches pixels at all.
//
// Dragging a part does not move anything. It writes offsetX/offsetY into
// the authored state at the current playhead, then lets the ordinary
// compile -> play -> present path show the result. There is no live
// "editing pose" separate from the authored data, which is what keeps the
// editor from becoming a second source of truth.

import { CanvasRenderer } from '../../rendering/CanvasRenderer.js';
import { Camera } from '../../rendering/Camera.js';

export class DanceStage {
    constructor(canvas, { onPartPicked, onPartDragged }) {
        this.canvas = canvas;
        this.renderer = new CanvasRenderer(canvas, { backgroundColor: '#12161d', drawTiles: false });
        this.camera = new Camera({ viewportWidth: canvas.width, viewportHeight: canvas.height, smoothing: 0, zoom: 1 });
        this.onPartPicked = onPartPicked;
        this.onPartDragged = onPartDragged;
        this.world = null;
        this.presentation = null;
        this.selectedEntityIds = new Set();
        this._drag = null;
        this._bind();
    }

    attach({ world, presentation, focusPosition }) {
        this.world = world;
        this.presentation = presentation;
        if (focusPosition) this.camera.follow(focusPosition, 1);
    }

    setSelection(entityIds) {
        this.selectedEntityIds = new Set(entityIds ?? []);
    }

    _bind() {
        this.canvas.addEventListener('pointerdown', (event) => {
            const hit = this._pick(event);
            if (!hit) return;
            this.canvas.setPointerCapture?.(event.pointerId);
            const world = this._toWorld(event);
            this._drag = { entityId: hit.id, fromX: world.x, fromY: world.y, moved: false };
            this.onPartPicked?.(hit.id);
        });
        this.canvas.addEventListener('pointermove', (event) => {
            if (!this._drag) return;
            const world = this._toWorld(event);
            const dx = world.x - this._drag.fromX;
            const dy = world.y - this._drag.fromY;
            if (!this._drag.moved && Math.hypot(dx, dy) < 2) return;
            this._drag.moved = true;
            this.onPartDragged?.({ entityId: this._drag.entityId, dx, dy, done: false });
        });
        const finish = (event) => {
            if (!this._drag) return;
            const world = this._toWorld(event);
            if (this._drag.moved) {
                this.onPartDragged?.({
                    entityId: this._drag.entityId,
                    dx: world.x - this._drag.fromX,
                    dy: world.y - this._drag.fromY,
                    done: true,
                });
            }
            this._drag = null;
        };
        this.canvas.addEventListener('pointerup', finish);
        this.canvas.addEventListener('pointercancel', finish);
    }

    _toWorld(event) {
        const rect = this.canvas.getBoundingClientRect();
        // The canvas is laid out by CSS but drawn at its intrinsic size, so
        // display pixels must be mapped back to the intrinsic plane before
        // the camera converts them — the same correction Cyclops Motion's
        // timeline pointer already makes.
        const x = (event.clientX - rect.left) * (this.canvas.width / rect.width);
        const y = (event.clientY - rect.top) * (this.canvas.height / rect.height);
        return this.camera.screenToWorld(x, y);
    }

    /** Nearest presented part under the pointer. Presented, not authored — the author clicks what they can see. */
    _pick(event) {
        if (!this.world) return null;
        const point = this._toWorld(event);
        let best = null;
        let bestDistance = Infinity;
        for (const entity of this.world.allEntities()) {
            if (!entity.components.drawplayer) continue;
            const state = this.presentation?.getState?.(entity, performance.now());
            const offset = this.presentation?.getSpatialTranslation?.(entity.id) ?? { x: 0, y: 0 };
            const px = entity.position.x + (state?.offsetX ?? 0) + offset.x;
            const py = entity.position.y + (state?.offsetY ?? 0) + offset.y;
            const renderable = entity.components.renderable ?? {};
            const radius = renderable.radius ?? Math.max(renderable.width ?? 16, renderable.height ?? 16) / 2;
            const distance = Math.hypot(point.x - px, point.y - py);
            if (distance <= Math.max(radius, 9) && distance < bestDistance) { best = entity; bestDistance = distance; }
        }
        return best;
    }

    render(nowMs) {
        if (!this.world || !this.presentation) return;
        this.renderer.renderFrame({
            world: this.world,
            camera: this.camera,
            activeTarget: null,
            presentationSystem: this.presentation,
            lightSystem: null,
            particleSystem: null,
            reflectionSystem: null,
            nowMs,
        });
        this._drawSelection(nowMs);
    }

    _drawSelection(nowMs) {
        if (this.selectedEntityIds.size === 0) return;
        const ctx = this.renderer.ctx;
        ctx.save();
        ctx.strokeStyle = '#6fd3ff';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        for (const entityId of this.selectedEntityIds) {
            const entity = this.world.getEntity(entityId);
            if (!entity) continue;
            const state = this.presentation.getState(entity, nowMs);
            const offset = this.presentation.getSpatialTranslation(entityId) ?? { x: 0, y: 0 };
            const screen = this.camera.worldToScreen(
                entity.position.x + (state?.offsetX ?? 0) + offset.x,
                entity.position.y + (state?.offsetY ?? 0) + offset.y,
            );
            const renderable = entity.components.renderable ?? {};
            const radius = (renderable.radius ?? Math.max(renderable.width ?? 16, renderable.height ?? 16) / 2) + 4;
            ctx.beginPath();
            ctx.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.restore();
    }
}
