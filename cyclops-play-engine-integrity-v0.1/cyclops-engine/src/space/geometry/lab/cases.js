// lab/cases.js — deterministic movement-laboratory cases (R&D only).
//
// A case = exact mathematics: shape + yaw + intent + clearance + stride +
// candidate law + starting pose + ticks. No mouse placement, no clicks.
// Case identity strings round-trip: parse(format(c)) deep-equals c, and
// formatting is canonical (fixed decimals), so one line reproduces a run.
//
// Shapes are registered builders (yawed-box now; slopes / moving geometry /
// multi-contact later). Placement uses canonical collision geometry
// (nearestFootprintPoint) and asserts legality before simulation.

import { nearestFootprintPoint } from '../geometry.js';

export const ACTOR_RADIUS = 0.35;
export const CANONICAL_SPEED = 3.2;
export const CANONICAL_DT = 1 / 60;

// Yawed lab wall: long box centred (2,1,0), thickness 1 (local X), length
// 24 (local Z), height 2 — the §37 sweep wall. The working face is the
// local −X face; the actor starts on its outward side.
export function wallFrame(yawDeg) {
    const yaw = (yawDeg * Math.PI) / 180;
    return { cx: 2, cz: 0, hx: 0.5, hz: 12, yaw };
}

// Local outward normal (−X) and face tangent (+Z) of the working face,
// expressed in world XZ for a yawed wall (canonical rotY convention).
export function faceBasis(yawDeg) {
    const yaw = (yawDeg * Math.PI) / 180;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    // R(yaw) applied to local (−1,0) and (0,1).
    return { nx: -c, nz: s, tx: s, tz: c };
}

const toWorld = (f, lx, lz) => {
    const c = Math.cos(f.yaw), s = Math.sin(f.yaw);
    return { x: f.cx + c * lx + s * lz, z: f.cz - s * lx + c * lz };
};

// Exact legal start pose: `clearance` (surface-to-centre minus radius) off
// the working face, `along` metres along the face from its centre.
// Returns { x, z } or throws when the pose is not exactly as requested.
export function placeOnFace(yawDeg, clearance, along = -4) {
    const f = wallFrame(yawDeg);
    const centreDist = clearance + ACTOR_RADIUS;
    const start = toWorld(f, -f.hx - centreDist, along);
    // Verify against canonical geometry (independent recompute).
    const q = nearestFootprintPoint({ x: f.cx, z: f.cz }, f.hx, f.hz, f.yaw, start.x, start.z);
    const got = Math.hypot(start.x - q.x, start.z - q.z) - ACTOR_RADIUS;
    if (Math.abs(got - clearance) > 1e-6) {
        throw new Error(`[lab] placement missed: want ${clearance}, got ${got}`);
    }
    return start;
}

// Intent: inward angle φ (degrees) from the face tangent toward the wall.
// Returns a far (unreachable, behind-wall) target — hold semantics.
export function intentTarget(start, yawDeg, intentDeg, reach = 12) {
    const ph = (intentDeg * Math.PI) / 180;
    const b = faceBasis(yawDeg);
    const dx = Math.cos(ph) * b.tx - Math.sin(ph) * b.nx;
    const dz = Math.cos(ph) * b.tz - Math.sin(ph) * b.nz;
    return { x: start.x + dx * reach, z: start.z + dz * reach };
}

export function buildCaseRoom(yawDeg) {
    const yaw = (yawDeg * Math.PI) / 180;
    return {
        formatVersion: 2,
        space: { footprint: [[-12, -12], [12, -12], [12, 12], [-12, 12]], height: 6, wallThickness: 0.4, floorSurface: 'floor-stone', wallSurface: 'wall-plaster' },
        playerSpawn: { position: { x: 0, y: 0.85, z: 0 }, yaw: 0, scale: 1 },
        solids: [{ id: 'wall', kind: 'box', transform: { position: { x: 2, y: 1, z: 0 }, yaw, scale: 1 }, size: { x: 1, y: 2, z: 24 }, surfaceId: 'wall-plaster' }],
        entities: [],
    };
}

// Case identity: YBX/y{yaw}/i{intent}/c{mm}/t{ticks}/L{law}[/K{method}{mm}{manifest}],
// e.g. "YBX/y45/i45/c020/t200/Lbase/KC75v" (correction C, 75mm, vector).
// No /K suffix = correction disarmed. Clearances/budgets in millimetres.
export function formatCase({ shape = 'YBX', yaw, intent, clearance, ticks = 200, law = 'base', corr = null }) {
    const mm = Math.round(clearance * 1000);
    const base = `${shape}/y${yaw}/i${intent}/c${String(mm).padStart(3, '0')}/t${ticks}/L${law}`;
    if (!corr) return base;
    return `${base}/K${corr.method}${String(Math.round(corr.budget * 1000)).padStart(3, '0')}${corr.manifest?.[0] ?? 'v'}`;
}

export function parseCase(id) {
    const m = /^([A-Z]+)\/y(-?\d+(?:\.\d+)?)\/i(-?\d+(?:\.\d+)?)\/c(\d+)\/t(\d+)\/L([A-Za-z0-9+]+)(?:\/K([A-D])(\d+)([vsd]))?$/.exec(id);
    if (!m) throw new Error(`[lab] bad case id: ${id}`);
    return {
        shape: m[1], yaw: Number(m[2]), intent: Number(m[3]),
        clearance: Number(m[4]) / 1000, ticks: Number(m[5]), law: m[6],
        corr: m[7] ? {
            method: m[7], budget: Number(m[8]) / 1000,
            manifest: { v: 'vector', s: 'snap', d: 'decay' }[m[9]],
        } : null,
    };
}

// Full deterministic setup: room + legal start + target + basis. Throws on
// illegal setup (caller records ILLEGAL SETUP, never simulates).
export function setupCase(spec) {
    if (spec.shape !== 'YBX') throw new Error(`[lab] unknown shape: ${spec.shape}`);
    const start = placeOnFace(spec.yaw, spec.clearance);
    const target = intentTarget(start, spec.yaw, spec.intent);
    return { room: buildCaseRoom(spec.yaw), start, target, basis: faceBasis(spec.yaw) };
}
