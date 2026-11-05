// Match clocks (G7, ruling 1). A match picks one when it starts.
//
// stepped (headless default) is event-driven. Each seat has `busyUntil` in game
// seconds: an act is accepted only when busyUntil <= now, applies at now, and
// sets busyUntil = now + duration / 1000. After each act (and each leave) the
// match calls advance(): it steps the sim while every live, not-out seat has
// busyUntil > now, so time runs to the earliest busyUntil and stops there, with
// the seat whose action ended owing its next one. Seats that are out or have
// left never block; with no such seats the sim does not advance. A 10 s wait
// and 150 ms clicks interleave as in real time. busyUntil is snapped up to a
// whole 1/60 s step, so the sim stops exactly there and never runs past a seat
// that owes an action.
//
// real (browser matches) steps at 60 Hz from wall time: run({ now }) takes the
// wall clock in ms (injectable, so tests drive it by hand) and each tick() runs
// the steps that are due. An act is accepted when at least AGENT_MIN_GAP_MS of
// wall time has passed since that seat's last accepted act, and applies at the
// next step (queued acts apply in seat-number order, before that step runs).
//
// No node: imports and no DOM.

export const AGENT_MIN_GAP_MS = 150;
export const STEPS_PER_S = 60;
export const REAL_STEP_MS = 1000 / STEPS_PER_S;
/** At most this many steps in one real tick; a longer stall drops the backlog (game time lags wall time). */
export const REAL_MAX_CATCH_UP_STEPS = 60;
const EPS = 1e-9;
const seconds = (s) => String(Number(s.toFixed(3)));

/**
 * The stepped clock. `now()` is game seconds, `blocking()` the seats that can block
 * (not left, not out), `step()` runs one step (false once the match has ended).
 */
export function steppedClock({ now, blocking, step }) {
    return {
        kind: 'stepped',
        /** Why this seat cannot act now, or null. */
        refuse(seat) {
            const left = seat.busyUntil - now();
            return left > EPS ? `still busy: your last action ends in ${seconds(left)} s (refused, no time spent): in a stepped match the game moves on only when every other seat has acted, so pause a moment and send it again (a wait is refused too)` : null;
        },
        /** The seat's accepted action starts now and lasts durationMs of game time. */
        begin(seat, durationMs) { seat.busyUntil = Math.ceil((now() + durationMs / 1000) * STEPS_PER_S - EPS) / STEPS_PER_S; },
        /** A seat that joins owes its first action at once. */
        joined(seat) { seat.busyUntil = now(); },
        /** Step while every blocking seat is busy; the number of steps run. */
        advance() {
            let n = 0;
            for (;;) {
                const seats = blocking();
                if (!seats.length) break;
                let earliest = Infinity;
                for (const s of seats) earliest = Math.min(earliest, s.busyUntil);
                if (earliest <= now() + EPS) break;
                if (!step()) break;
                n++;
            }
            return n;
        },
    };
}

/**
 * The real clock. `step()` runs one step (false once the match has ended); `flush()`
 * applies the queued acts, in seat-number order, just before each step.
 */
export function realClock({ step, flush }) {
    let wall = null;
    let running = false;
    let cancel = null;
    let origin = 0;
    let done = 0;
    const stop = () => { running = false; if (cancel) { const c = cancel; cancel = null; c(); } };
    const tick = () => {
        if (!running) return 0;
        let due = Math.floor((wall() - origin) / REAL_STEP_MS + EPS) - done;
        if (due > REAL_MAX_CATCH_UP_STEPS) { origin += (due - REAL_MAX_CATCH_UP_STEPS) * REAL_STEP_MS; due = REAL_MAX_CATCH_UP_STEPS; }
        let n = 0;
        while (n < due) {
            flush();
            if (!step()) { stop(); break; }
            n++;
            done++;
        }
        return n;
    };
    return {
        kind: 'real',
        refuse(seat) {
            if (!wall) return 'the real clock is not running yet (the host calls match.run)';
            if (!running) return 'the real clock has stopped, so no act can apply';
            if (seat.lastWall === null || seat.lastWall === undefined) return null;
            const since = wall() - seat.lastWall;
            return since + EPS >= AGENT_MIN_GAP_MS ? null
                : `too soon: at least ${AGENT_MIN_GAP_MS} ms of wall time between a seat's actions (${Math.ceil(AGENT_MIN_GAP_MS - since - EPS)} ms to go)`;
        },
        begin(seat) { seat.lastWall = wall(); },
        joined(seat) { seat.lastWall = null; },
        advance() { return 0; },
        /**
         * Start stepping from wall time. `now()` is wall ms; `every(fn, ms)` schedules tick and
         * returns a cancel function (default setInterval; null: the caller calls tick()).
         * → { tick() (steps run), stop(), running }.
         */
        run({ now = () => globalThis.performance.now(), every = (fn, ms) => { const h = setInterval(fn, ms); return () => clearInterval(h); } } = {}) {
            if (wall) throw new Error(running ? 'the real clock is already running' : 'the real clock has run and stopped; a match runs it once');
            if (typeof now !== 'function') throw new Error('run: now is a function giving wall time in ms');
            wall = now;
            origin = now();
            running = true;
            if (every) cancel = every(tick, REAL_STEP_MS);
            return { tick, stop, get running() { return running; } };
        },
    };
}
