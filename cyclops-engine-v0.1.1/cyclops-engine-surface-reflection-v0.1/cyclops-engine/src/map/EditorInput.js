// EditorInput — Cyclops Map's Edit-mode pointer/keyboard handling.
//
// This is Edit mode's OWN input system, deliberately separate from
// src/input/InputSystem.js (spec section 28: Edit mode owns tools and
// selection, Play mode owns player Intent — the two must never fight over
// the same pointer/keyboard). It never produces gameplay Intent and never
// runs while Play mode is active (main.js detaches this and attaches the
// real InputSystem instead — see PlayMode.js).
//
// What it DOES reuse from Cyclops Engine directly: the World it edits is a
// real World; camera pan/zoom read/write the same Camera class runtime
// uses; and every hover/select/place/delete/invalid reaction goes through
// the real PresentationSystem's public trigger API (setResponseActive/
// fireResponse/firePositionalResponse) and the real ObservationSystem —
// not a second, editor-only presentation system.
//
// Undo-worthy mutations only ever get bundled into ONE command per finished
// action (spec section 22): a drag becomes one MoveEntityCommand on
// release, a whole paint stroke becomes one PaintStrokeCommand on release —
// never a snapshot per pointer-move frame. Meaning is equally disciplined
// (section 21): a drag emits at most one `editor.entityMoved` observation,
// a stroke at most one `editor.tilePainted` — visual feedback is
// frame-driven, meaning is event-driven.

import { TILE_SIZE, DEFAULT_TILE_KIND } from '../world/World.js';
import { PlaceEntityCommand, DeleteEntityCommand, MoveEntityCommand, PaintStrokeCommand } from './commands.js';

const PICK_PADDING = 6;
const ZOOM_MIN = 0.35;
const ZOOM_MAX = 3;
const ZOOM_STEP = 1.15;

export class EditorInput {
    constructor(canvas, ctx) {
        this.canvas = canvas;
        this.ctx = ctx; // see main.js for the full shape passed in

        this._drag = null; // { entityId, startPosition, startPointerWorld }
        this._pan = null; // { startScreenX, startScreenY, startCameraX, startCameraY }
        this._stroke = null; // { kind, cells: Map<"tx,ty", {tx,ty,from,to}> }
        this._hoveredId = null;

        this._onMouseMove = this._onMouseMove.bind(this);
        this._onMouseDown = this._onMouseDown.bind(this);
        this._onMouseUp = this._onMouseUp.bind(this);
        this._onWheel = this._onWheel.bind(this);
        this._onContextMenu = this._onContextMenu.bind(this);
        this._onKeyDown = this._onKeyDown.bind(this);
    }

    attach() {
        this.canvas.addEventListener('mousemove', this._onMouseMove);
        this.canvas.addEventListener('mousedown', this._onMouseDown);
        window.addEventListener('mouseup', this._onMouseUp);
        this.canvas.addEventListener('wheel', this._onWheel, { passive: false });
        this.canvas.addEventListener('contextmenu', this._onContextMenu);
        window.addEventListener('keydown', this._onKeyDown);
    }

    detach() {
        this.canvas.removeEventListener('mousemove', this._onMouseMove);
        this.canvas.removeEventListener('mousedown', this._onMouseDown);
        window.removeEventListener('mouseup', this._onMouseUp);
        this.canvas.removeEventListener('wheel', this._onWheel);
        this.canvas.removeEventListener('contextmenu', this._onContextMenu);
        window.removeEventListener('keydown', this._onKeyDown);
        if (this._hoveredId) this.ctx.presentation.setResponseActive(this._hoveredId, 'hover', false);
        this._hoveredId = null;
        this._drag = this._pan = this._stroke = null;
    }

    _screenFromEvent(event) {
        const rect = this.canvas.getBoundingClientRect();
        return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }

    _hitTest(worldPos) {
        const world = this.ctx.getWorld();
        let best = null;
        let bestDist = Infinity;
        for (const entity of world.allEntities()) {
            const renderable = entity.components.renderable;
            if (!renderable) continue;
            const dx = entity.position.x - worldPos.x;
            const dy = entity.position.y - worldPos.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const reach = (renderable.radius ?? Math.max(renderable.width, renderable.height) / 2) + PICK_PADDING;
            if (dist <= reach && dist < bestDist) {
                best = entity;
                bestDist = dist;
            }
        }
        return best;
    }

    _snap(position) {
        if (!this.ctx.getSnap()) return position;
        return {
            x: Math.floor(position.x / TILE_SIZE) * TILE_SIZE + TILE_SIZE / 2,
            y: Math.floor(position.y / TILE_SIZE) * TILE_SIZE + TILE_SIZE / 2,
        };
    }

    // ---- pointer -----------------------------------------------------------

    _onMouseMove(event) {
        const screen = this._screenFromEvent(event);
        const worldPos = this.ctx.camera.screenToWorld(screen.x, screen.y);
        this.ctx.onStatus({ coords: worldPos });

        if (this._pan) {
            const dxScreen = event.clientX - this._pan.startScreenX;
            const dyScreen = event.clientY - this._pan.startScreenY;
            this.ctx.camera.x = this._pan.startCameraX - dxScreen / this.ctx.camera.zoom;
            this.ctx.camera.y = this._pan.startCameraY - dyScreen / this.ctx.camera.zoom;
            return;
        }

        if (this._drag) {
            const dx = worldPos.x - this._drag.startPointerWorld.x;
            const dy = worldPos.y - this._drag.startPointerWorld.y;
            const raw = { x: this._drag.startPosition.x + dx, y: this._drag.startPosition.y + dy };
            const next = this._snap(raw);
            const entity = this.ctx.getWorld().getEntity(this._drag.entityId);
            if (entity) {
                entity.position.x = next.x;
                entity.position.y = next.y;
            }
            return;
        }

        if (this._stroke) {
            this._paintAt(worldPos, this._stroke.kind);
            return;
        }

        // Plain hover — only meaningful when nothing else is being dragged/painted/panned.
        const hit = this._hitTest(worldPos);
        const nextId = hit ? hit.id : null;
        if (nextId !== this._hoveredId) {
            if (this._hoveredId) this.ctx.presentation.setResponseActive(this._hoveredId, 'hover', false);
            if (nextId) this.ctx.presentation.setResponseActive(nextId, 'hover', true);
            this._hoveredId = nextId;
        }
    }

    _onMouseDown(event) {
        const screen = this._screenFromEvent(event);
        const worldPos = this.ctx.camera.screenToWorld(screen.x, screen.y);

        if (event.button === 1) {
            event.preventDefault();
            this._pan = { startScreenX: event.clientX, startScreenY: event.clientY, startCameraX: this.ctx.camera.x, startCameraY: this.ctx.camera.y };
            return;
        }

        const tool = this.ctx.getTool();

        if (tool === 'paint') {
            const kind = event.button === 2 ? DEFAULT_TILE_KIND : this.ctx.getPaintKind();
            this._stroke = { kind, cells: new Map() };
            this._paintAt(worldPos, kind);
            return;
        }

        if (event.button !== 0) return; // select/place tools only act on left click

        if (tool === 'place') {
            this._placeAt(worldPos);
            return;
        }

        // Select tool.
        const hit = this._hitTest(worldPos);
        this._select(hit);
        if (hit) {
            this._drag = { entityId: hit.id, startPosition: { ...hit.position }, startPointerWorld: worldPos };
        }
    }

    _onMouseUp() {
        if (this._pan) {
            this._pan = null;
            return;
        }

        if (this._drag) {
            const { entityId, startPosition } = this._drag;
            this._drag = null;
            const entity = this.ctx.getWorld().getEntity(entityId);
            if (entity && (entity.position.x !== startPosition.x || entity.position.y !== startPosition.y)) {
                const to = { x: entity.position.x, y: entity.position.y };
                this.ctx.history.execute(new MoveEntityCommand({ world: this.ctx.getWorld(), entityId, from: startPosition, to }));
                this.ctx.observation.emit({ category: 'editor', type: 'editor.entityMoved', entityId, from: startPosition, to });
                this.ctx.onWorldChanged();
            }
            return;
        }

        if (this._stroke) {
            const cells = [...this._stroke.cells.values()];
            const kind = this._stroke.kind;
            this._stroke = null;
            if (cells.length > 0) {
                this.ctx.history.execute(new PaintStrokeCommand({ world: this.ctx.getWorld(), cells }));
                this.ctx.observation.emit({ category: 'editor', type: 'editor.tilePainted', tileKind: kind, cellCount: cells.length });
                this.ctx.onWorldChanged();
            }
        }
    }

    _onWheel(event) {
        event.preventDefault();
        const camera = this.ctx.camera;
        const screen = this._screenFromEvent(event);
        const worldBefore = camera.screenToWorld(screen.x, screen.y);

        const factor = event.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP;
        camera.zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, camera.zoom * factor));

        // Keep the world point under the cursor fixed on screen while zooming.
        camera.x = worldBefore.x - screen.x / camera.zoom;
        camera.y = worldBefore.y - screen.y / camera.zoom;
    }

    _onContextMenu(event) {
        event.preventDefault();
    }

    // ---- keyboard ------------------------------------------------------------

    _onKeyDown(event) {
        const meta = event.ctrlKey || event.metaKey;

        if (meta && event.key.toLowerCase() === 'z' && !event.shiftKey) {
            event.preventDefault();
            this.ctx.undo();
            return;
        }
        if ((meta && event.shiftKey && event.key.toLowerCase() === 'z') || (meta && event.key.toLowerCase() === 'y')) {
            event.preventDefault();
            this.ctx.redo();
            return;
        }
        if (event.key === 'Escape') {
            this._select(null);
            this.ctx.setTool('select');
            return;
        }
        if (event.key === 'Delete' || event.key === 'Backspace') {
            this._deleteSelected();
            return;
        }
        if (event.key === 'f' || event.key === 'F') {
            this._focusSelected();
        }
    }

    // ---- actions -------------------------------------------------------------

    _select(entity) {
        const previousId = this.ctx.getSelectedId();
        if (previousId) this.ctx.presentation.setResponseActive(previousId, 'selected', false);
        this.ctx.select(entity ? entity.id : null);
        if (entity) {
            this.ctx.presentation.setResponseActive(entity.id, 'selected', true);
            this.ctx.observation.emit({ category: 'editor', type: 'editor.entitySelected', entityId: entity.id });
        }
    }

    _placeAt(worldPos) {
        const definitionId = this.ctx.getPlaceDefinitionId();
        if (!definitionId) return;
        const position = this._snap(worldPos);
        const world = this.ctx.getWorld();

        if (!world.isWalkable(position.x, position.y, null)) {
            this.ctx.presentation.firePositionalResponse(position, 'invalid');
            return;
        }

        const id = this.ctx.nextEntityId(definitionId);
        const command = new PlaceEntityCommand({ world, definitionId, id, position });
        this.ctx.history.execute(command);
        this.ctx.presentation.fireResponse(id, 'placed', { cause: 'editor' });
        this.ctx.observation.emit({ category: 'editor', type: 'editor.entityPlaced', entityId: id, definition: definitionId, position });
        this._select(world.getEntity(id));
        this.ctx.onWorldChanged();
    }

    _paintAt(worldPos, kind) {
        const world = this.ctx.getWorld();
        const { tx, ty } = world.tileAt(worldPos.x, worldPos.y);
        if (!world.isTileInBounds(tx, ty)) return;
        const key = `${tx},${ty}`;
        const currentKind = world.getTileKind(tx, ty);
        if (currentKind === kind) return;
        if (!this._stroke.cells.has(key)) {
            this._stroke.cells.set(key, { tx, ty, from: currentKind, to: kind });
        } else {
            this._stroke.cells.get(key).to = kind; // keep the ORIGINAL `from`, update the running `to`
        }
        world.setTileKind(tx, ty, kind);
    }

    _deleteSelected() {
        const entityId = this.ctx.getSelectedId();
        if (!entityId) return;
        const world = this.ctx.getWorld();
        const entity = world.getEntity(entityId);
        if (!entity) return;
        if (entity.type === 'player') return; // a map always needs exactly one spawn point

        this.ctx.presentation.firePositionalResponse(entity.position, 'removed');
        this.ctx.presentation.setResponseActive(entityId, 'selected', false);
        this.ctx.history.execute(new DeleteEntityCommand({ world, entityId }));
        this.ctx.observation.emit({ category: 'editor', type: 'editor.entityDeleted', entityId });
        this.ctx.select(null);
        this.ctx.onWorldChanged();
    }

    _focusSelected() {
        const entityId = this.ctx.getSelectedId();
        const entity = entityId ? this.ctx.getWorld().getEntity(entityId) : null;
        if (!entity) return;
        const camera = this.ctx.camera;
        camera.x = entity.position.x - camera.viewportWidth / camera.zoom / 2;
        camera.y = entity.position.y - camera.viewportHeight / camera.zoom / 2;
    }

}
