// InputSystem — samples raw mouse/keyboard input and turns it into Intent.
//
// This is the concrete embodiment of invariant #1: input does not directly
// own gameplay. Every branch in this file ends in either
// `intentSystem.setIntent(...)`, a meaningful `eventBus.emit(...)`, or a
// UI-only side effect (opening a context menu) — never a direct call into
// ActionSystem, EffectSystem, PresentationSystem, or an entity's own state.
//
// Because intent is just "what does the actor want," the exact same
// setIntent() calls could later come from a gamepad, a touchscreen, or a
// scripted NPC/AI actor. This file is the human-mouse-and-keyboard source
// of intent, not the definition of what intent means.
//
// v0.1.1: on a mousedown that hits an entity, this file emits `input:pressed`
// on the event bus BEFORE deciding whether that press produces an intent
// at all — that ordering is what lets PresentationSystem show an immediate
// press reaction even when the click doesn't map to any valid interaction
// (spec section 8: "the user DID press the Tree" is true regardless of
// whether the interaction succeeds). Hover changes are reported the same
// way, via `input:hover`. PresentationSystem and ObservationSystem both
// subscribe to these independently — this file doesn't know either exists.

import { getAsset } from '../art/AssetRegistry.js';

const MOVE_KEYS = {
    KeyW: { x: 0, y: -1 }, ArrowUp: { x: 0, y: -1 },
    KeyS: { x: 0, y: 1 }, ArrowDown: { x: 0, y: 1 },
    KeyA: { x: -1, y: 0 }, ArrowLeft: { x: -1, y: 0 },
    KeyD: { x: 1, y: 0 }, ArrowRight: { x: 1, y: 0 },
};

const PICK_PADDING = 6;
const RUN_DISTANCE = 2000; // "walk in this direction" — far enough to not arrive mid-press

export class InputSystem {
    constructor(canvas, { world, getPlayer, camera, interactionSystem, intentSystem, eventBus, getPresentedPosition = null, onLeftClickEmpty, onRequestContextMenu, onDismissContextMenu }) {
        this.canvas = canvas;
        this.world = world;
        this.getPlayer = getPlayer;
        this.camera = camera;
        this.interactionSystem = interactionSystem;
        this.intentSystem = intentSystem;
        this.eventBus = eventBus;
        // Optional read-only presentation receptor for pointer picking. The
        // renderer may show an ordinary entity away from its World anchor
        // during Motion before an explicit Spatial Commit; selecting those
        // visible pixels must not require the human to click stale truth.
        this.getPresentedPosition = getPresentedPosition;
        this.onLeftClickEmpty = onLeftClickEmpty;
        this.onRequestContextMenu = onRequestContextMenu;
        this.onDismissContextMenu = onDismissContextMenu;

        this.hoveredEntityId = null;
        this._pressedMoveKeys = new Set();
        this.lastInputTimestamp = 0;

        this._onMouseMove = this._onMouseMove.bind(this);
        this._onMouseDown = this._onMouseDown.bind(this);
        this._onContextMenu = this._onContextMenu.bind(this);
        this._onKeyDown = this._onKeyDown.bind(this);
        this._onKeyUp = this._onKeyUp.bind(this);
    }

    attach() {
        this.canvas.addEventListener('mousemove', this._onMouseMove);
        this.canvas.addEventListener('mousedown', this._onMouseDown);
        this.canvas.addEventListener('contextmenu', this._onContextMenu);
        window.addEventListener('keydown', this._onKeyDown);
        window.addEventListener('keyup', this._onKeyUp);
    }

    detach() {
        this.canvas.removeEventListener('mousemove', this._onMouseMove);
        this.canvas.removeEventListener('mousedown', this._onMouseDown);
        this.canvas.removeEventListener('contextmenu', this._onContextMenu);
        window.removeEventListener('keydown', this._onKeyDown);
        window.removeEventListener('keyup', this._onKeyUp);
    }

    _screenFromEvent(event) {
        const rect = this.canvas.getBoundingClientRect();
        return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }

    /**
     * Half-extent used for click picking, in world units. Mirrors
     * CanvasRenderer.js's own radius/width-height/asset fallback chain
     * (see its `_drawEntity`/`renderCollisionOverlay`) so an entity is
     * clickable over exactly the area it's actually drawn on screen —
     * including a Cyclops Art asset-based entity (`renderable.assetId`),
     * which has no `radius`/`width`/`height` of its own to fall back to.
     */
    _pickReach(renderable) {
        if (renderable.radius != null) return renderable.radius;
        if (renderable.width != null || renderable.height != null) return Math.max(renderable.width, renderable.height) / 2;
        if (renderable.assetId) {
            const asset = getAsset(renderable.assetId);
            if (asset) return (Math.max(asset.width, asset.height) * (renderable.pixelScale ?? 1)) / 2;
        }
        return 0;
    }

    /** Nearest entity whose shape contains `worldPos`, or null. */
    _hitTest(worldPos) {
        let best = null;
        let bestDist = Infinity;
        for (const entity of this.world.allEntities()) {
            const renderable = entity.components.renderable;
            if (!renderable) continue;
            const presented = this.getPresentedPosition?.(entity) ?? entity.position;
            const dx = presented.x - worldPos.x;
            const dy = presented.y - worldPos.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const reach = this._pickReach(renderable) + PICK_PADDING;
            if (dist <= reach && dist < bestDist) {
                best = entity;
                bestDist = dist;
            }
        }
        return best;
    }

    _onMouseMove(event) {
        const screen = this._screenFromEvent(event);
        const worldPos = this.camera.screenToWorld(screen.x, screen.y);
        const hit = this._hitTest(worldPos);
        const nextHoverId = hit ? hit.id : null;
        if (nextHoverId !== this.hoveredEntityId) {
            const previousEntityId = this.hoveredEntityId;
            this.hoveredEntityId = nextHoverId;
            this.eventBus.emit('input:hover', { entityId: nextHoverId, previousEntityId });
        }
    }

    _onMouseDown(event) {
        this.lastInputTimestamp = performance.now();
        this.onDismissContextMenu?.();

        const player = this.getPlayer();
        const screen = this._screenFromEvent(event);
        const worldPos = this.camera.screenToWorld(screen.x, screen.y);
        const hit = this._hitTest(worldPos);

        // Immediate press acknowledgement — fires before ANY decision about
        // whether this press produces a valid interaction. See file header.
        if (hit) {
            this.eventBus.emit('input:pressed', { entityId: hit.id, button: event.button });
        }

        if (event.button === 2) {
            event.preventDefault();
            if (hit) {
                const discovered = this.interactionSystem.discover(player, hit, this.world);
                this.onRequestContextMenu?.({ target: hit, screen, discovered });
            }
            return;
        }

        if (event.button !== 0) return;

        if (hit) {
            const defaultInteraction = this.interactionSystem.getDefaultInteraction(player, hit, this.world);
            if (defaultInteraction) {
                this.intentSystem.setIntent(player.id, {
                    type: 'interact',
                    targetId: hit.id,
                    interactionId: defaultInteraction.id,
                });
            }
        } else {
            this.intentSystem.setIntent(player.id, { type: 'move', position: worldPos });
            this.onLeftClickEmpty?.(worldPos);
        }
    }

    _onContextMenu(event) {
        event.preventDefault();
    }

    _onKeyDown(event) {
        const dir = MOVE_KEYS[event.code];
        if (!dir) return;
        if (this._pressedMoveKeys.has(event.code)) return; // ignore OS key-repeat
        this._pressedMoveKeys.add(event.code);
        this.lastInputTimestamp = performance.now();
        this._applyMoveKeyIntent();
    }

    _onKeyUp(event) {
        if (!MOVE_KEYS[event.code]) return;
        this._pressedMoveKeys.delete(event.code);
        this.lastInputTimestamp = performance.now();
        this._applyMoveKeyIntent();
    }

    _applyMoveKeyIntent() {
        const player = this.getPlayer();
        let dx = 0, dy = 0;
        for (const code of this._pressedMoveKeys) {
            dx += MOVE_KEYS[code].x;
            dy += MOVE_KEYS[code].y;
        }
        if (dx === 0 && dy === 0) {
            this.intentSystem.setIntent(player.id, { type: 'cancel' });
            return;
        }
        const len = Math.sqrt(dx * dx + dy * dy) || 1;
        const position = {
            x: player.position.x + (dx / len) * RUN_DISTANCE,
            y: player.position.y + (dy / len) * RUN_DISTANCE,
        };
        this.intentSystem.setIntent(player.id, { type: 'move', position });
    }
}
