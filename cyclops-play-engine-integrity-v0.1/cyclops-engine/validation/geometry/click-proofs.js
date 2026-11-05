// click-proofs.js — click-freely proof harness. Plays human-like click
// sessions through the real click path (InputSystem._resolveClick) and
// counts clip ticks, dead clicks and refused-but-clear clicks.
import { readFileSync } from 'node:fs';
import { resetEntityIds } from '../../src/space/geometry/entity.js';
import { Engine } from '../../src/space/geometry/engine.js';
import { World } from '../../src/space/geometry/world.js';
import { ContentRegistry } from '../../src/space/geometry/content.js';
import { buildWorldFromMapData } from '../../src/space/geometry/serializer.js';
import { InputSystem } from '../../src/space/geometry/input.js';
import { registerGameContent, createPlayer, makeSurfaceRegistry } from '../../src/space/geometry/content/content.js';
import { registerGameInteractions } from '../../src/space/geometry/content/interactions.js';

const ROOT = new URL('../..', import.meta.url).pathname;
export const ROOM = JSON.parse(readFileSync(`${ROOT}src/space/geometry/rooms/room-click-proofs.json`, 'utf8'));
export const PROVING_GROUND = JSON.parse(readFileSync(`${ROOT}src/space/geometry/rooms/room-proving-ground.json`, 'utf8'));
export const CAMERA_OFFSET = { x: 0, y: 10.75, z: 3.6 };
export const ARRIVAL = 0.15;
export const SHORT_RANGE = 6;
// Consecutive target-free ticks that count as rest (runSession).
export const IDLE_GRACE = 3;

export function freshRoom(doc = ROOM) {
    resetEntityIds();
    const reg = new ContentRegistry(); registerGameContent(reg);
    const { world, player } = buildWorldFromMapData(
        JSON.parse(JSON.stringify(doc)), { entities: reg, surfaces: makeSurfaceRegistry() }, createPlayer);
    const engine = new Engine(world); registerGameInteractions(engine.interactionSystem);
    const input = new InputSystem({
        getPlayer: () => player, world, intentSystem: engine.intentSystem,
        interactionSystem: engine.interactionSystem, observation: () => {},
        camera: null, canvas: null, getCameraTarget: () => player.transform.position,
    });
    input.movement = engine.movementSystem; input.observer = engine.movementSystem.observer;
    return { world, player, engine, input };
}

export function clickGround(input, x, z, offset = CAMERA_OFFSET) {
    // Aim at the visible surface (support top under x,z), not the y=0 plane.
    const sup = input.world.resolveSupport(x, z, 100);
    const ty = sup ? sup.topY : 0;
    const o = { x: x + offset.x, y: ty + offset.y, z: z + offset.z };
    const d = { x: -offset.x, y: -offset.y, z: -offset.z };
    const l = Math.hypot(d.x, d.y, d.z);
    input._resolveClick(
        { origin: o, direction: { x: d.x / l, y: d.y / l, z: d.z / l } },
        480, 300, { left: 0, top: 0, width: 960, height: 600 });
}

// Clear target (ruling R7): the support under the clicked ground point
// resolves, the rest pose there is free, AND that support is reachable by
// lawful steps: it is the floor, or a solid top joined to the floor through
// a chain of surfaces that meet within one march step (the engine's own
// stride law, world.marchReachable's marchStep). A 1.2 m post top is not
// clear; a ramp (its low end meets the floor) and anything the ramp's
// high end meets flush are. Geometry only — never the router's verdict,
// so a routing failure can never make a dead click "unclear". The test is
// World.reachableSurfaceIds (shared with the click path's raised-top rule,
// so "clear" and the engine's retarget agree by construction).
export function isClearTarget(world, player, x, z) {
    const s = world.resolveSupport(x, z, 100);
    if (!s) return false;
    if (!world.isPoseFree(player, { x, y: s.topY + World.entityHalfHeight(player), z })) return false;
    return s.sourceId === 'space' || world.reachableSurfaceIds().has(s.sourceId);
}

export function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function humanJitter(seed, points, jitter = 0.15) {
    const r = mulberry32(seed);
    return points.map((p) => ({ x: p.x + (r() * 2 - 1) * jitter, z: p.z + (r() * 2 - 1) * jitter }));
}

function place(ctx, p) {
    const { world, player, input } = ctx;
    const s = world.resolveSupport(p.x, p.z, 0.01);
    player.transform.position = { x: p.x, y: (s ? s.topY : 0) + World.entityHalfHeight(player), z: p.z };
    if (player.components.movement) player.components.movement.target = null;
    input._route = null;
}

export function runSession(ctx, start, clicks, { restBetween = true, ticks = 600, rapidTicks = [20, 45], seed = 1, offset = CAMERA_OFFSET } = {}) {
    const { world, player, engine, input } = ctx;
    place(ctx, start);
    let clipTicks = 0, deadClicks = 0, refusedClear = 0, walked = 0;
    const tick = () => {
        const b = player.transform.position, bx = b.x, bz = b.z;
        input.update(); engine.update(1 / 60);
        const a = player.transform.position;
        walked += Math.hypot(a.x - bx, a.z - bz);
        if (!world.isPoseFree(player, player.transform.position)) clipTicks++;
    };
    const out = [];
    clicks.forEach((t, i) => {
        const pos = player.transform.position;
        const within = Math.hypot(t.x - pos.x, t.z - pos.z) <= SHORT_RANGE;
        const clear = isClearTarget(world, player, t.x, t.z);
        clickGround(input, t.x, t.z, offset);
        const accepted = input.lastResolvedDestination !== null;
        const reason = accepted ? null : input.lastInvalidClickReason;
        const walked0 = walked;
        const last = i === clicks.length - 1;
        const budget = (restBetween || last) ? ticks : rapidTicks[i % rapidTicks.length];
        // Stop once the actor is at rest: a few consecutive ticks with no
        // movement target. A null target alone is not rest: a multi-leg
        // route starts its next leg, and a stalled plan re-plans, on the
        // next input.update.
        let idle = 0;
        for (let n = 0; n < budget; n++) {
            tick();
            if (player.components.movement?.target) { idle = 0; continue; }
            if (++idle >= IDLE_GRACE) break;
        }
        const e = player.transform.position;
        const end = { x: e.x, z: e.z };
        const dead = clear && within && (restBetween || last)
            && Math.hypot(t.x - e.x, t.z - e.z) > ARRIVAL;
        if (dead) deadClicks++;
        if (clear && within && !accepted) refusedClear++;
        out.push({ target: { x: t.x, z: t.z }, clear, accepted, reason, end, dead, path: walked - walked0 });
    });
    return { clicks: out, clipTicks, deadClicks, refusedClear };
}

// ---- proof geometry -------------------------------------------------
// Engine yaw convention (geometry.js distanceSquaredSegmentToBox):
// local = (c*ox - s*oz, s*ox + c*oz)  =>  local +x axis = (cos, -sin),
// local +z axis = (sin, cos).
const LEDGE = ROOM.solids.find((s) => s.id === 'ledge-angled');
const WEDGE = ROOM.solids.find((s) => s.id === 'ledge-wedge');
const frame = (solid) => {
    const y = solid.transform.yaw, c = solid.transform.position;
    return { c, u: { x: Math.cos(y), z: -Math.sin(y) }, v: { x: Math.sin(y), z: Math.cos(y) } };
};
const at = (f, a, l) => ({ x: f.c.x + a * f.u.x + l * f.v.x, z: f.c.z + a * f.u.z + l * f.v.z });
const L = frame(LEDGE);
const HALF_X = LEDGE.size.x / 2;
// tip-relative (along-axis from T, lateral; +lateral = side A, -lateral = side B)
const tipPt = (a, l) => at(L, HALF_X + a, l);

// Ledge-frame point: a along the long axis from the centre, l lateral
// (+l = side A). Used by the near-face and far-side tests.
export const ledgePoint = (a, l) => at(L, a, l);
export const LEDGE_HALF_Z = LEDGE.size.z / 2;

export function reflectAcrossLedge(p) {
    const ox = p.x - L.c.x, oz = p.z - L.c.z;
    const a = ox * L.u.x + oz * L.u.z, l = ox * L.v.x + oz * L.v.z;
    return at(L, a, -l);
}

// Reflect a direction (camera offset) across the ledge axis: linear part only.
export function reflectOffset(o) {
    const a = o.x * L.u.x + o.z * L.u.z, l = o.x * L.v.x + o.z * L.v.z;
    return { x: a * L.u.x - l * L.v.x, y: o.y, z: a * L.u.z - l * L.v.z };
}

const TIP_OFFSETS = [
    [0.1, 0.8], [0.5, -0.8], [-0.3, 0.7], [0.3, -0.7], [-0.5, 0.9], [0.6, -0.9],
    [0.0, 0.8], [0.4, -1.0], [-0.2, 0.9], [0.2, -0.8], [0.1, 0.7],
];
const tipBases = TIP_OFFSETS.map(([a, l]) => tipPt(a, l));
// Tightened from the brief's (+0.55 start, T-0.2/-0.6 first click): that geometry
// passes; start +0.4/+0.3 with first click at T/-0.5 reproduces the Owner's dead click.
const tipStart = tipPt(0.4, 0.3);
const tipClicks = [tipPt(0, -0.5), ...humanJitter(7, tipBases)];

const WL = frame(WEDGE);
const wedgeStart = at(WL, -3.4, -1.2);
const wedgeLocal = [
    [-1.2, -0.3], [-0.4, 0.5], [0.4, 0.2], [1.2, -0.4], [1.0, 1.9],
    [-0.6, -1.9], [0.0, 1.9], [-2.6, 0.8], [0.8, 0.9], [-1.6, -0.9],
];
const wedgeClicks = humanJitter(11, wedgeLocal.map(([a, l]) => at(WL, a, l)), 0.1);

// Pillar circling: 16 clicks stepping 45 degrees round the pillar,
// one clockwise lap (as seen from above, camera at +z) then one
// anticlockwise lap, at 1.15-1.45 m from the axis before jitter (0.1,
// so every click stays 1.0-1.6 m out). Every third click (1-based 3, 6,
// 9, 12, 15) lands on the opposite side (+180 degrees), forcing the
// path round the pillar.
const PILLAR = ROOM.solids.find((s) => s.id === 'pillar');
const PC = PILLAR.transform.position;
const onScreenAngle = (deg, d) => {
    const a = (deg * Math.PI) / 180;
    return { x: PC.x + d * Math.cos(a), z: PC.z - d * Math.sin(a) };
};
const PILLAR_DISTS = [1.3, 1.15, 1.45, 1.2, 1.4, 1.25, 1.35, 1.15, 1.45, 1.3, 1.2, 1.4, 1.25, 1.35, 1.15, 1.45];
const pillarBases = PILLAR_DISTS.map((d, i) => {
    const n = i + 1;
    let deg = n <= 8 ? -45 - 45 * (n - 1) : -45 + 45 * (n - 9);
    if (n % 3 === 0) deg += 180;
    return onScreenAngle(deg, d);
});
const pillarStart = onScreenAngle(-90, 1.3);
const pillarClicks = humanJitter(11, pillarBases, 0.1);

// Final-review proofs. Corridor wall-top click (proving ground, finding
// 1): from (3, 6) a click on the floor at (3, 6.6) whose ray first meets
// the top of corr-north (3 m wall) must walk to the actor's side of the
// wall, not round its end. Mid-ledge-top click (finding 1): beside
// ledge-angled, a click 4 cm past the ledge centreline must stay on the
// actor's side. Pillar side onto ramp (finding 2): from (5, 1.9) beside
// the pillar, each of six clicks on ledge-wedge's slope is walked onto
// (each from the same start: `fromStart`).
const midLedgeStart = ledgePoint(0, 1.2);
const midLedgeClick = ledgePoint(0, -0.04);
const RAMP_FROM_PILLAR_SIDE = [
    { x: 5, z: -2.9 }, { x: 3.8, z: -3.5 }, { x: 3.8, z: -1.7 },
    { x: 4.4, z: -2.3 }, { x: 5, z: -3.5 }, { x: 5.6, z: -3.5 },
];

// Lateral offset from ledge-angled's long axis (+ = side A).
export function ledgeLateral(p) {
    const o = ledgePoint(0, 0), v = ledgePoint(0, 1);
    return (p.x - o.x) * (v.x - o.x) + (p.z - o.z) * (v.z - o.z);
}

// `beside` proofs click a raised top the actor cannot climb: the click
// resolves beside the solid, so the law is a short walk ending on the
// actor's side (`side(end)`), not arrival at the click.
export const BESIDE_MAX_PATH = 1.5;
export const PROOFS = {
    'corridor-wall-top': { room: PROVING_GROUND, start: { x: 3, z: 6 }, clicks: [{ x: 3, z: 6.6 }], beside: { side: (e) => e.z < 7.3 } },
    'mid-ledge-top': { room: ROOM, start: midLedgeStart, clicks: [midLedgeClick], beside: { side: (e) => ledgeLateral(e) > 0 } },
    'mid-ledge-top-mirrored': { room: ROOM, start: reflectAcrossLedge(midLedgeStart), clicks: [reflectAcrossLedge(midLedgeClick)], offset: reflectOffset(CAMERA_OFFSET), beside: { side: (e) => ledgeLateral(e) < 0 } },
    'pillar-side-onto-ramp': { room: ROOM, start: { x: 5, z: 1.9 }, clicks: RAMP_FROM_PILLAR_SIDE, fromStart: true },
    'ledge-tip': { room: ROOM, start: tipStart, clicks: tipClicks },
    'ledge-tip-mirrored': { room: ROOM, start: reflectAcrossLedge(tipStart), clicks: tipClicks.map(reflectAcrossLedge), offset: reflectOffset(CAMERA_OFFSET) },
    'ledge-slant-wedge': { room: ROOM, start: wedgeStart, clicks: wedgeClicks },
    'rapid-tip': { room: ROOM, start: tipStart, clicks: tipClicks, rapid: true },
    'pillar-circle': { room: ROOM, start: pillarStart, clicks: pillarClicks },
};

// Run one named proof. `fromStart` proofs play each click as its own
// session from the proof's start; others play one session. Returns the
// summed counts and every click record. `project` arms Contextual
// Projection (production default 'local').
export function runProof(name, { project = null, ...opts } = {}) {
    const pr = PROOFS[name];
    const sessions = pr.fromStart ? pr.clicks.map((c) => [c]) : [pr.clicks];
    const out = { clicks: [], clipTicks: 0, deadClicks: 0, refusedClear: 0 };
    for (const clicks of sessions) {
        const ctx = freshRoom(pr.room);
        if (project) ctx.input.projectMode = project;
        const r = runSession(ctx, pr.start, clicks, { offset: pr.offset, ...opts });
        out.clicks.push(...r.clicks.map((c) => ({ ...c, beside: ctx.input.lastBesideRaisedTop })));
        out.clipTicks += r.clipTicks; out.deadClicks += r.deadClicks; out.refusedClear += r.refusedClear;
    }
    return out;
}
