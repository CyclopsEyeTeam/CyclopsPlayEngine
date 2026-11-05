// pulse.js — CURRENT INTENT (click pulse) state (R&D only).
//
// A click is not only "go to this point": while movement is happening,
// repeated clicks also mean "yes — keep developing my movement this
// way". This module holds the smallest bounded state expressing that:
//
//   dir       unit XZ direction of the current intent (human-supplied)
//   lastTick  engine tick of the latest evidencing click
//
// Distinct from IntentSystem (engine/intent.js: single-slot per-actor
// command intents, latest-wins): pulse state is cross-click DIRECTION
// memory. No history list, no waypoint queue, fixed size. Strength is
// deliberately absent: aliveness (fresh clicks) is the only confidence,
// and movement speed stays governed by existing physical law
// (clicks-per-second must never become speed).
//
// Laws:
// - continue: a click within WINDOW ticks and aligned within CONT_COS
//   bends the direction toward the new request (latest click wins);
// - replace: a misaligned or stale click starts a fresh intent;
// - self-click (|click-actor| ~ 0) carries no direction: state unchanged;
// - release: no clicks for WINDOW ticks → dead (no phantom movement);
// - fallback use (movement law): intent direction may substitute ONLY for
//   a refused primary step, ONLY while a live target exists, and ONLY
//   when strictly toward that target (dot > FALLBACK_COS) — it can never
//   move the actor away from the commanded destination, orbit, or invent
//   a side. Support/collision gate the substituted step identically.

export const PULSE_WINDOW = 45;
export const PULSE_CONT_COS = 0.7;
export const PULSE_FALLBACK_COS = 0;

export function updatePulse(prev, actorPos, clickPos, tick, { window = PULSE_WINDOW, contCos = PULSE_CONT_COS } = {}) {
    const dx = clickPos.x - actorPos.x, dz = clickPos.z - actorPos.z;
    const len = Math.hypot(dx, dz);
    if (!(len > 0.002)) return prev;
    const d = { x: dx / len, z: dz / len };
    if (prev && tick - prev.lastTick <= window
        && prev.dir.x * d.x + prev.dir.z * d.z >= contCos) {
        const bx = prev.dir.x + d.x, bz = prev.dir.z + d.z;
        const bl = Math.hypot(bx, bz) || 1;
        return { dir: { x: bx / bl, z: bz / bl }, lastTick: tick };
    }
    return { dir: d, lastTick: tick };
}

export function pulseAlive(state, tick, window = PULSE_WINDOW) {
    return !!state && tick - state.lastTick <= window;
}
