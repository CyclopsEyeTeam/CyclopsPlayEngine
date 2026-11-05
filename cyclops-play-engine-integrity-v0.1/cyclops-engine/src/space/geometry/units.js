// UnitControls — select units and send them places, the way a player does.
//
// DOM-free core: the composition root forwards pointer and key events in
// canvas pixels (rect space, like clientX/Y); tests call the same methods
// directly. Everything a click learns comes through the camera, so what
// a person can see is exactly what they can select or command:
//
//   left click a unit          select it (shift: add / remove it)
//   left drag                  box-select every unit seen inside the box
//   left click the ground      selected units go there (click-freely)
//   Ctrl+A                     select every unit in view
//   Shift+1..9 / 1..9          store / recall a selection group
//                              (Ctrl+digit also stores where the
//                              browser does not keep it for tabs)
//   Esc                        clear the selection
//   H                          stop the selected units
//   Space                      centre the view on the selection
//   W A S D / arrows (held)    pan the view
//
// Movement is not re-implemented here. Each unit owns a headless
// InputSystem (its "mover") and every command is one ordinary click ray
// handed to that mover's _resolveClick, so every unit walks with exactly
// the click-freely laws: shuffle round obstacles, walk beside raised
// tops, refuse impossible spots with a visible pulse. A group command
// gives each unit its own formation slot around the clicked point.
//
// Known limit (v1): units do not block each other while walking (actors
// are never movement obstacles in this engine); formation slots keep
// them apart where they stop.

import { InputSystem, screenRay, resolveWorldHit, CLICK_MARGIN } from './input.js';
import { World } from './world.js';
import { containsPoint } from './geometry.js';
import { seenAt, pickActor } from './sight.js';

// Units-mode camera offset: steeper than the single-actor follow camera,
// as strategy views are, so the eye looks down over the perimeter walls
// instead of through them.
export const UNITS_CAMERA_OFFSET = { x: 0, y: 10, z: 5.5 };

// A press that travels further than this (px) is a box drag, not a click.
export const DRAG_THRESHOLD = 6;
// View pan speed (m/s) while a pan key is held.
export const PAN_SPEED = 8;
// Gap between neighbouring formation slots, beyond two click margins.
export const SLOT_GAP = 0.3;
// Formation rings searched for clear slots before units share the centre.
export const SLOT_RINGS = 5;

const PAN_KEYS = {
    KeyW: [0, 1], ArrowUp: [0, 1],
    KeyS: [0, -1], ArrowDown: [0, -1],
    KeyA: [-1, 0], ArrowLeft: [-1, 0],
    KeyD: [1, 0], ArrowRight: [1, 0],
};

/** True when a unit could stand at (x, z): support, free pose, reachable surface. */
export function standable(world, unit, x, z) {
    if (!containsPoint(world.space.footprint, x, z)) return false;
    const s = world.resolveSupport(x, z, 100);
    if (!s) return false;
    if (!world.isPoseFree(unit, { x, y: s.topY + World.entityHalfHeight(unit), z })) return false;
    return s.sourceId === 'space' || world.reachableSurfaceIds().has(s.sourceId);
}

/**
 * Formation slots around a clicked point: the point itself first, then
 * hexagonal rings outward. A slot counts only when a unit could stand
 * there and the straight line from the centre stays standable (no slot
 * on the far side of a wall or ledge). Returns up to `count` points;
 * fewer when the area is cramped — callers send the rest to the centre.
 */
export function formationSlots(world, unit, center, count, spacing = 2 * CLICK_MARGIN + SLOT_GAP) {
    const slots = [{ x: center.x, z: center.z }];
    const lineClear = (x, z) => {
        const d = Math.hypot(x - center.x, z - center.z);
        const n = Math.max(1, Math.ceil(d / 0.2));
        for (let k = 1; k <= n; k++) {
            const t = k / n;
            if (!standable(world, unit, center.x + (x - center.x) * t, center.z + (z - center.z) * t)) return false;
        }
        return true;
    };
    for (let ring = 1; ring <= SLOT_RINGS && slots.length < count; ring++) {
        const r = ring * spacing;
        const n = 6 * ring;
        for (let i = 0; i < n && slots.length < count; i++) {
            const a = (i / n) * Math.PI * 2;
            const x = center.x + Math.cos(a) * r, z = center.z + Math.sin(a) * r;
            if (lineClear(x, z)) slots.push({ x, z });
        }
    }
    return slots;
}

/** A headless click-freely mover for one unit (the production click path). */
export function createUnitMover({ world, engine, unitId, onWorldHit = null, onClickRefused = null }) {
    const mover = new InputSystem({
        getPlayer: () => world.getEntity(unitId),
        world,
        intentSystem: engine.intentSystem,
        interactionSystem: engine.interactionSystem,
        observation: (record) => engine.observationSystem.emit(record),
        onWorldHit,
        onClickRefused,
        camera: null,
        canvas: null,
        getCameraTarget: () => world.getEntity(unitId)?.transform.position ?? { x: 0, y: 0, z: 0 },
    });
    // Production default (game/main.js): Contextual Projection 'local'.
    mover.projectMode = 'local';
    mover.movement = engine.movementSystem;
    return mover;
}

// Where a ray meets the y = 0 plane (null when it never does).
function groundPoint(ray) {
    if (!(ray.direction.y < -1e-9)) return null;
    const t = -ray.origin.y / ray.direction.y;
    return { x: ray.origin.x + ray.direction.x * t, z: ray.origin.z + ray.direction.z * t };
}

export class UnitControls {
    /**
     * @param {object} o
     * @param {World} o.world
     * @param {object} o.engine        Engine (intent + observation)
     * @param {object} o.camera        Camera
     * @param {() => object} o.getRect canvas rect {left, top, width, height}
     * @param {(id: string) => object} [o.makeMover] mover factory (default createUnitMover)
     * @param {(ids: string[]) => void} [o.onSelectionChange]
     */
    constructor({ world, engine, camera, getRect, makeMover = null, onSelectionChange = null, onWorldHit = null, onClickRefused = null }) {
        this.world = world;
        this.engine = engine;
        this.camera = camera;
        this.getRect = getRect;
        this.onSelectionChange = onSelectionChange;
        this._makeMover = makeMover ?? ((unitId) => createUnitMover({ world, engine, unitId, onWorldHit, onClickRefused }));
        this._movers = new Map();
        this.selection = [];
        this.groups = new Map();
        this._held = new Set();
        this._press = null;
        // Live drag box in rect pixels {x0, y0, x1, y1}, null when none.
        this.dragBox = null;
        // What the last left click did: 'selected' | 'moved' | 'refused'
        // | 'nothing' — the same feedback a person reads from the screen
        // (selection ring, yellow or red-orange pulse).
        this.lastClick = null;
        const first = this.units()[0];
        const p = first ? first.transform.position : { x: 0, y: 0.85, z: 0 };
        this.focus = { x: p.x, y: p.y, z: p.z };
    }

    /** Every unit the player commands: the room's actors. */
    units() {
        return this.world.entitiesWithComponent('actor');
    }

    mover(unitId) {
        let m = this._movers.get(unitId);
        if (!m) { m = this._makeMover(unitId); this._movers.set(unitId, m); }
        return m;
    }

    isSelected(unitId) {
        return this.selection.includes(unitId);
    }

    setSelection(ids) {
        const live = ids.filter((id, i) => this.world.getEntity(id) && ids.indexOf(id) === i);
        const changed = live.length !== this.selection.length || live.some((id, i) => id !== this.selection[i]);
        this.selection = live;
        if (changed) this.onSelectionChange?.(this.selection.slice());
    }

    /** Units a person can see right now, with where they appear. */
    visibleUnits() {
        const rect = this.getRect();
        const out = [];
        for (const u of this.units()) {
            const at = seenAt(this.world, this.camera, this.focus, rect, u);
            if (at) out.push({ unit: u, at });
        }
        return out;
    }

    pointerDown(x, y, { shift = false } = {}) {
        this._press = { x, y, shift };
        this.dragBox = null;
    }

    pointerMove(x, y) {
        if (!this._press) return;
        if (this.dragBox || Math.hypot(x - this._press.x, y - this._press.y) > DRAG_THRESHOLD) {
            this.dragBox = { x0: this._press.x, y0: this._press.y, x1: x, y1: y };
        }
    }

    pointerUp(x, y, { shift } = {}) {
        const press = this._press;
        this._press = null;
        if (!press) return;
        const add = shift ?? press.shift;
        if (this.dragBox) {
            this.dragBox = { x0: press.x, y0: press.y, x1: x, y1: y };
            this._boxSelect(this.dragBox, add);
            this.dragBox = null;
            return;
        }
        this.click(press.x, press.y, { shift: add });
    }

    /** One left click at canvas pixel (x, y). */
    click(x, y, { shift = false } = {}) {
        const rect = this.getRect();
        const ray = screenRay(this.camera, this.focus, rect, x, y);
        if (!ray) { this.lastClick = 'nothing'; return; }
        const unit = this._pickUnit(ray);
        if (unit) {
            if (shift) {
                this.setSelection(this.isSelected(unit.id)
                    ? this.selection.filter((id) => id !== unit.id)
                    : [...this.selection, unit.id]);
            } else {
                this.setSelection([unit.id]);
            }
            this.lastClick = 'selected';
            return;
        }
        if (this.selection.length === 0) { this.lastClick = 'nothing'; return; }
        this._commandMove(ray, x, y, rect);
    }

    keyDown(code, { ctrl = false, shift = false } = {}) {
        if (code === 'KeyA' && ctrl) { this.setSelection(this.visibleUnits().map((v) => v.unit.id)); return; }
        if (PAN_KEYS[code]) { this._held.add(code); return; }
        if (code === 'Escape') { this.setSelection([]); return; }
        if (code === 'KeyH') { this.stop(); return; }
        if (code === 'Space') { this.centreOnSelection(); return; }
        const digit = /^Digit([1-9])$/.exec(code);
        if (digit) {
            if (ctrl || shift) this.groups.set(digit[1], this.selection.slice());
            else if (this.groups.has(digit[1])) this.setSelection(this.groups.get(digit[1]));
        }
    }

    keyUp(code) {
        this._held.delete(code);
    }

    /** Release every held key (window blur: no key stays stuck down). */
    releaseKeys() {
        this._held.clear();
    }

    stop() {
        for (const id of this.selection) {
            const m = this.mover(id);
            m._route = null;
            this.engine.intentSystem.setIntent(id, { type: 'cancel' });
        }
    }

    centreOnSelection() {
        const sel = this.selection.map((id) => this.world.getEntity(id)).filter(Boolean);
        if (sel.length === 0) return;
        let x = 0, z = 0;
        for (const u of sel) { x += u.transform.position.x; z += u.transform.position.z; }
        this.focus.x = x / sel.length;
        this.focus.z = z / sel.length;
        this._clampFocus();
    }

    /** Per sim step: pan the view, then advance every unit's route. */
    update(dt) {
        let px = 0, pz = 0;
        for (const code of this._held) { const d = PAN_KEYS[code]; px += d[0]; pz += d[1]; }
        if (px !== 0 || pz !== 0) {
            const f = this.camera.framedOffset();
            const fl = Math.hypot(f.x, f.z) || 1;
            // Screen-up is away from the camera; screen-right is its right.
            const fwd = { x: -f.x / fl, z: -f.z / fl };
            const right = { x: -fwd.z, z: fwd.x };
            const len = Math.hypot(px, pz);
            this.focus.x += ((right.x * px + fwd.x * pz) / len) * PAN_SPEED * dt;
            this.focus.z += ((right.z * px + fwd.z * pz) / len) * PAN_SPEED * dt;
            this._clampFocus();
        }
        for (const u of this.units()) this.mover(u.id).update();
        if (this.selection.some((id) => !this.world.getEntity(id))) this.setSelection(this.selection);
    }

    _clampFocus() {
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (const [x, z] of this.world.space.footprint) {
            minX = Math.min(minX, x); maxX = Math.max(maxX, x);
            minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
        }
        this.focus.x = Math.min(maxX, Math.max(minX, this.focus.x));
        this.focus.z = Math.min(maxZ, Math.max(minZ, this.focus.z));
    }

    // You cannot click a unit you cannot see (sight.js pickActor).
    _pickUnit(ray) {
        return pickActor(this.world, ray);
    }

    _boxSelect(box, add) {
        const x0 = Math.min(box.x0, box.x1), x1 = Math.max(box.x0, box.x1);
        const y0 = Math.min(box.y0, box.y1), y1 = Math.max(box.y0, box.y1);
        const inside = this.visibleUnits()
            .filter(({ at }) => at.x >= x0 && at.x <= x1 && at.y >= y0 && at.y <= y1)
            .map(({ unit }) => unit.id);
        this.setSelection(add ? [...this.selection, ...inside] : inside);
        this.lastClick = 'selected';
    }

    _commandMove(ray, x, y, rect) {
        const units = this.selection.map((id) => this.world.getEntity(id)).filter(Boolean);
        // The unit nearest the clicked spot takes the very ray the person
        // clicked, so it walks exactly as a single click would (including
        // the ground-plane case of a click past a wall). Where it is sent
        // becomes the formation centre for the rest.
        if (units.length === 0) { this.lastClick = 'nothing'; return; }
        const aim = resolveWorldHit(ray, this.world)?.position ?? groundPoint(ray);
        const byDistance = (p) => (u) => Math.hypot(u.transform.position.x - p.x, u.transform.position.z - p.z);
        const order = aim ? units.slice().sort((a, b) => byDistance(aim)(a) - byDistance(aim)(b)) : units;
        // A unit's own refusal (say it is pressed against the wall the
        // click lies behind) does not refuse the group: the next nearest
        // unit tries the same ray.
        let lead = null, centre = null;
        for (const u of order) {
            const m = this.mover(u.id);
            m._resolveClick(ray, x, y, rect);
            if (m.lastResolvedDestination) { lead = u; centre = m.lastResolvedDestination; break; }
        }
        if (!centre) { this.lastClick = 'refused'; return; }
        this.lastClick = 'moved';
        const rest = units.filter((u) => u !== lead);
        if (rest.length === 0) return;
        const slots = formationSlots(this.world, lead, centre, units.length).slice(1);
        // Fill slots from the centre outward, each with the nearest unit
        // still unassigned: short, mostly uncrossed walks. Slots the area
        // has no room for fall back to the centre itself.
        const top = this.world.space.height + 1;
        for (let i = 0; i < rest.length; i++) {
            const slot = slots[i] ?? centre;
            const k = rest.slice(i).reduce((bi, u, j) => (byDistance(slot)(u) < byDistance(slot)(rest[i + bi]) ? j : bi), 0);
            [rest[i], rest[i + k]] = [rest[i + k], rest[i]];
            // A straight-down ray onto the slot: the spot a person would
            // click to put that one unit there.
            this.mover(rest[i].id)._resolveClick({ origin: { x: slot.x, y: top, z: slot.z }, direction: { x: 0, y: -1, z: 0 } }, x, y, rect);
        }
    }
}
