// ClickResponse — ephemeral world-space click acknowledgement.
//
// A click pulse marks the exact canonical world hit a pointer event
// resolved, so the input feels 1:1 even while movement takes its time.
// It is presentation only: it owns no World state, performs no raycast
// (a pulse is always constructed FROM a hit, never resolved from a
// pixel), emits no observations, and is never serialized. The store is
// driven by an explicit dt step — no wall clock — so its lifecycle is
// deterministic under test and under the fixed-step loop.
//
// Lifetime is presentation tuning (~200ms: starts sharp, expands fast,
// decays, gone); it is not simulation semantics.

export const CLICK_PULSE_LIFETIME = 0.2;
export const CLICK_PULSE_MAX = 8;
const PULSE_START_RADIUS = 0.15;
const PULSE_END_RADIUS = 0.45;

/** Ring radius at `age` seconds: sharp onset, fast restrained expansion. */
export function pulseRadius(age) {
    const t = Math.min(1, Math.max(0, age / CLICK_PULSE_LIFETIME));
    return PULSE_START_RADIUS + (PULSE_END_RADIUS - PULSE_START_RADIUS) * t;
}

/** Refused ring radius: the mirror of pulseRadius — it shrinks inward. */
export function refusedPulseRadius(age) {
    const t = Math.min(1, Math.max(0, age / CLICK_PULSE_LIFETIME));
    return PULSE_END_RADIUS + (PULSE_START_RADIUS - PULSE_END_RADIUS) * t;
}

/** Glow at `age` seconds: full-bright at contact, decayed by expiry. */
export function pulseGlow(age) {
    return 1 - Math.min(1, Math.max(0, age / CLICK_PULSE_LIFETIME));
}

export class ClickPulseList {
    constructor() {
        this._pulses = []; // { hit, age, refused } — hit stored by reference
    }

    /**
     * Acknowledge one canonical world hit ({ position: {x,y,z}, source }).
     * Returns the pulse record, or null when there is nothing to show
     * (never throws for UI/non-world callers with no hit). Bounded:
     * beyond CLICK_PULSE_MAX the oldest pulse is evicted.
     */
    add(hit, { refused = false } = {}) {
        if (!hit || !hit.position || typeof hit.position.x !== 'number'
            || typeof hit.position.y !== 'number' || typeof hit.position.z !== 'number') return null;
        const pulse = { hit, age: 0, refused: refused === true };
        this._pulses.push(pulse);
        while (this._pulses.length > CLICK_PULSE_MAX) this._pulses.shift();
        return pulse;
    }

    /** Age all pulses by `dt` seconds; expired ones are dropped. */
    update(dt) {
        if (!(dt > 0)) return;
        for (const pulse of this._pulses) pulse.age += dt;
        this._pulses = this._pulses.filter((pulse) => pulse.age <= CLICK_PULSE_LIFETIME);
    }

    /** Currently visible pulses — the renderer projects hit.position fresh each frame. */
    live() {
        return this._pulses;
    }

    /** A session starts (and restarts) with no pulses. */
    clear() {
        this._pulses = [];
    }
}
