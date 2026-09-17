// DanceTime — ZiloDance's authored time unit.
//
// Cyclops Motion's MotionClip is authored in MILLISECONDS, and that stays
// true: a compiled clip is an ordinary MotionClip and the existing sampler
// reads it unchanged. But choreography is not authored in milliseconds.
// A dance is authored in PULSES — an abstract, tempo-free beat unit — and a
// TEMPO resolves pulses to milliseconds exactly once, at compile time.
//
// Why this matters, and why it is the smallest possible concession to a
// future Cyclops Sound Engine (spec discipline: design the seam, do not
// build the coupling): a Move authored as "two pulses long, lean at pulse
// one" is a statement about SHAPE, not about duration. Re-resolving the
// same authored Move against a different tempo produces a different
// MotionClip and identical choreography. When Sound later supplies a real
// BPM/beat phase, it supplies a TEMPO here and nothing authored changes.
//
// This module deliberately owns NO clock. It never reads performance.now(),
// never holds a playhead, and never knows a performance is running. It is
// pure arithmetic over authored numbers — the same purity discipline
// MotionClip.sampleMotionClip() keeps.
//
// V1 has ONE tempo concept and no musical structure beyond a bar length
// carried for display. There is no beat detection, no swing, no tempo map,
// no bar/phrase hierarchy and no sync. Those are Sound Engine concerns and
// a real creation must earn each one separately.

/** The authored unit. One pulse is one choreographic beat, tempo-free. */
export const PULSE = 'pulse';

/** V1's default tempo — 120 pulses per minute, four to a bar. Plain data. */
export const DEFAULT_TEMPO = Object.freeze({ pulseMs: 500, pulsesPerBar: 4 });

/**
 * Shape loose authored tempo data into an always-safe tempo. Never throws —
 * a malformed field defaults, exactly like SceneDefinition's normalizers.
 */
export function normalizeTempo(tempo) {
    const pulseMs = Number(tempo?.pulseMs);
    const pulsesPerBar = Number(tempo?.pulsesPerBar);
    return {
        pulseMs: Number.isFinite(pulseMs) && pulseMs > 0 ? pulseMs : DEFAULT_TEMPO.pulseMs,
        pulsesPerBar: Number.isFinite(pulsesPerBar) && pulsesPerBar >= 1
            ? Math.round(pulsesPerBar)
            : DEFAULT_TEMPO.pulsesPerBar,
    };
}

/** Authored pulses -> real milliseconds. The ONE place the conversion happens. */
export function pulsesToMs(pulses, tempo) {
    const { pulseMs } = normalizeTempo(tempo);
    const value = Number(pulses);
    return (Number.isFinite(value) ? value : 0) * pulseMs;
}

/** Milliseconds -> authored pulses. Used only to display a live playhead in authored units. */
export function msToPulses(ms, tempo) {
    const { pulseMs } = normalizeTempo(tempo);
    const value = Number(ms);
    return (Number.isFinite(value) ? value : 0) / pulseMs;
}

/**
 * Describe a pulse position the way an author reads it: bar + pulse-in-bar,
 * both 1-based. Presentation of authored time only — nothing consumes this.
 */
export function describePulses(pulses, tempo) {
    const { pulsesPerBar } = normalizeTempo(tempo);
    const value = Number.isFinite(Number(pulses)) ? Number(pulses) : 0;
    const bar = Math.floor(value / pulsesPerBar) + 1;
    const inBar = value - (bar - 1) * pulsesPerBar;
    return { bar, pulseInBar: inBar + 1, pulses: value };
}
