// Seat view — what one match seat sees and how its clicks and keys become
// Play Engine intents (G4, ruling 8). Pure and DOM-free: the match host and a
// browser page run the same module.
//
// Each seat has its own Camera (UNITS_CAMERA_OFFSET, smoothing 0) over the
// geometry space's internal world, framing the seat's current unit, with the
// view rect SEAT_RECT (960 x 600, as world3dPage.js). Camera, orbit and zoom
// are presentation only: nothing a camera does reaches the sim.
//
//   look()   describeView for that camera, each visible thing extended with
//            { label, health (fraction, rounded to 0.05, or null), verb (the
//            default kit verb's label, or null), available, reason }. Screen
//            pixels only, never world coordinates (player standard).
//   click    a screenRay from the seat camera, then:
//              1. pickSeatThing: the nearest actor body (sight.js pickActor)
//                 or kit box the ray meets with clear sight from the eye;
//              2. the seat's own unit → `selected`;
//              3. another thing whose default kit verb is available → intent
//                 { type: 'interact', targetId, interactionId } on the seat's
//                 unit (`acted`; the ActionSystem walks into range first, and
//                 gives `out-of-reach` if it gives up the approach); a verb
//                 that is not available now → `refused` with its reason;
//                 another seat's unit with no verb → `refused` (a seat
//                 commands only its own unit); any other picked thing with
//                 no verb → `nothing` (never a move to the floor behind it);
//              4. nothing picked: the ground point the ray meets (resolveWorldHit),
//                 when the eye can see it → intent { type: 'move', position:
//                 toPx(point) } (`moved`); ground hidden behind a solid →
//                 `nothing`; no ground at all → `refused`.
//            A thing that is hidden or off screen is never picked.
//   orbit / zoom / press (Escape, KeyH: stop) / wait.
//
// Kit boxes (kit things with no movement) have no `actor` in the internal
// world, so sight.js pickActor cannot hit them (and world3d / units pages keep
// selecting exactly what they did). pickSeatThing adds them on the seat side:
// a ray against each static kit body's box, the same tMax and sight rules.

import { Camera } from '../space/geometry/rendering/camera.js';
import { UNITS_CAMERA_OFFSET } from '../space/geometry/units.js';
import { screenRay, resolveWorldHit } from '../space/geometry/input.js';
import { pickActor, lineOfSightClear, PICK_PAD } from '../space/geometry/sight.js';
import { World as GeometryWorld } from '../space/geometry/world.js';
import { describeView } from '../space/geometry/agentView.js';
import { toPx } from '../space/spaceScale.js';
import { KIT_PREFIX } from '../content/playKit.js';

export const SEAT_RECT = Object.freeze({ left: 0, top: 0, width: 960, height: 600 });
/** Every seat action takes at least this long (ms); `wait` at most SEAT_WAIT_MAX_MS. */
export const SEAT_MIN_MS = 150;
export const SEAT_WAIT_MAX_MS = 10000;
export const SEAT_ZOOM_MAX_STEPS = 10;
export const SEAT_KEYS = Object.freeze(['Escape', 'KeyH']);
// The same orbit feel and wheel notch as world3dPage.js and the agent.
const ORBIT_SENSITIVITY = 0.005;
const WHEEL_STEP = 1.1;

/** How long an action takes in ms (Task 7 paces seats with it). */
export function seatDuration(action) {
    if (action?.do === 'wait' && Number.isFinite(action.ms)) return Math.max(SEAT_MIN_MS, Math.min(action.ms, SEAT_WAIT_MAX_MS));
    return SEAT_MIN_MS;
}

/** Health as a bar shows it: a fraction rounded to 0.05, or null for a thing with no health. */
export function healthFraction(entity) {
    const h = entity?.components?.health;
    if (!h || !(h.max > 0)) return null;
    return Math.round((h.current / h.max) * 20) / 20;
}

/** Where a ray enters an axis-aligned box ({ center, half }), or null. */
function rayBox(o, d, c, h) {
    let t0 = 0, t1 = Infinity;
    for (const a of ['x', 'y', 'z']) {
        const lo = c[a] - h[a], hi = c[a] + h[a];
        if (Math.abs(d[a]) < 1e-12) { if (o[a] < lo || o[a] > hi) return null; continue; }
        let ta = (lo - o[a]) / d[a], tb = (hi - o[a]) / d[a];
        if (ta > tb) [ta, tb] = [tb, ta];
        t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
        if (t0 > t1) return null;
    }
    return t0;
}

/**
 * The thing a seat's click ray lands on: the nearest actor body (pickActor)
 * or static kit box, with clear sight from the eye, before any surface. Null
 * when none.
 */
export function pickSeatThing(internal, ray, boxes = []) {
    if (!ray) return null;
    const o = ray.origin, d = ray.direction;
    const actor = pickActor(internal, ray);
    let best = actor, bestT = Infinity;
    if (actor) {
        // Where the ray enters the actor's pick body (sight.js pickActor's padded cylinder), as its bounding box.
        const p = actor.transform.position;
        const r = (actor.components.collision?.halfExtents?.x ?? 0.3) + PICK_PAD;
        const hh = GeometryWorld.entityHalfHeight(actor);
        bestT = rayBox(o, d, { x: p.x, y: p.y + PICK_PAD / 2, z: p.z }, { x: r, y: hh + PICK_PAD / 2, z: r })
            ?? Math.hypot(p.x - o.x, p.y - o.y, p.z - o.z);
    }
    const hit = resolveWorldHit(ray, internal);
    const tMax = hit ? Math.hypot(hit.position.x - o.x, hit.position.y - o.y, hit.position.z - o.z) + 0.5 : Infinity;
    for (const box of boxes) {
        const s = box.transform.scale ?? 1;
        const h = box.components.collision.halfExtents;
        const t = rayBox(o, d, box.transform.position, { x: h.x * s, y: h.y * s, z: h.z * s });
        if (t === null || t >= tMax || t >= bestT) continue;
        const at = { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t };
        if (!lineOfSightClear(internal, o, at, box.id)) continue;
        best = box; bestT = t;
    }
    return best;
}

/**
 * One seat's view and controls.
 * @param {object} o
 * @param {object} o.world     the Play Engine World
 * @param {object} o.engine    the Play Engine Engine
 * @param {object} o.kit       the checked kit (kind labels)
 * @param {() => string} o.unit           the seat's current unit id
 * @param {(id: string) => object|null} o.seatOf  the seat record ({ seat, name }) owning a unit id, or null
 */
export function createSeatView({ world, engine, kit, unit, seatOf }) {
    const space = world.space;
    const internal = space.internalWorld;
    const camera = new Camera({ smoothing: 0, offset: UNITS_CAMERA_OFFSET });
    camera.setViewport(SEAT_RECT.width, SEAT_RECT.height);
    let focus = { x: 0, y: 0.85, z: 0 };
    let lastClick = null;

    const frame = () => {
        const body = internal.getEntity(unit());
        if (body) focus = { ...body.transform.position };
        camera.follow(focus);
    };
    const kitVerb = (actor, target) => {
        if (!actor || !target) return null;
        const best = engine.interactionSystem.getDefaultInteraction(actor, target, world);
        return best && best.id.startsWith(KIT_PREFIX) ? best : null;
    };
    const about = (body) => {
        const e = world.getEntity(body.id);
        if (!e) return { name: body.id };
        const kind = String(e.type).startsWith(KIT_PREFIX) ? kit.kinds[e.type.slice(KIT_PREFIX.length)] : null;
        const verb = body.id === unit() ? null : kitVerb(world.getEntity(unit()), e);
        const owner = seatOf(body.id);
        return {
            name: e.id,
            label: kind?.label ?? e.type,
            ...(owner ? { seat: owner.seat } : {}),
            health: healthFraction(e),
            verb: verb ? verb.label : null,
            available: verb ? verb.available : false,
            reason: verb && !verb.available ? (verb.reasons.join(', ') || 'not now') : null,
        };
    };

    return {
        camera,
        get lastClick() { return lastClick; },
        /** The World gave up the approach to a clicked thing. */
        outOfReach() { lastClick = 'out-of-reach'; },
        /** The World refused a clicked verb once the unit got there. */
        refusedByWorld() { lastClick = 'refused'; },
        look() {
            frame();
            const id = unit();
            return describeView({ world: internal, camera, target: focus, rect: SEAT_RECT, selection: [id], extra: about });
        },
        click(x, y) {
            frame();
            const me = world.getEntity(unit());
            const ray = screenRay(camera, focus, SEAT_RECT, x, y);
            if (!ray || !me) return { lastClick: (lastClick = 'nothing') };
            const picked = pickSeatThing(internal, ray, space.staticBodies());
            if (picked) {
                if (picked.id === me.id) return { lastClick: (lastClick = 'selected') };
                const target = world.getEntity(picked.id);
                const verb = kitVerb(me, target);
                if (verb?.available) {
                    engine.intentSystem.setIntent(me.id, { type: 'interact', targetId: target.id, interactionId: verb.id });
                    return { lastClick: (lastClick = 'acted') };
                }
                if (verb) return { lastClick: (lastClick = 'refused'), reason: verb.reasons.join(', ') || 'not now' };
                const owner = seatOf(picked.id);
                if (owner) return { lastClick: (lastClick = 'refused'), reason: `that is ${owner.name}'s unit (seat ${owner.seat}); a seat commands only its own unit` };
                // A thing with nothing to do on it: the click stops there, never at the floor behind it.
                return { lastClick: (lastClick = 'nothing') };
            }
            const hit = resolveWorldHit(ray, internal);
            if (!hit) return { lastClick: (lastClick = 'refused'), reason: 'no ground there' };
            const p = hit.position;
            if (hit.source === 'space' && !lineOfSightClear(internal, ray.origin, { x: p.x, y: p.y + 0.01, z: p.z })) return { lastClick: (lastClick = 'nothing') };
            const px = toPx({ x: p.x, y: 0, z: p.z });
            engine.intentSystem.setIntent(me.id, { type: 'move', position: { x: px.x, y: px.y } });
            return { lastClick: (lastClick = 'moved') };
        },
        orbit(dx, dy) { camera.orbit(-dx * ORBIT_SENSITIVITY, dy * ORBIT_SENSITIVITY); },
        /** Wheel notches: positive zooms out, negative zooms in. */
        zoom(steps) { camera.zoom(WHEEL_STEP ** steps); },
        stop() { engine.intentSystem.setIntent(unit(), { type: 'cancel' }); },
    };
}
