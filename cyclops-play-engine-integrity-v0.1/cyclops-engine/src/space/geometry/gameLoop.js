// GameLoop — fixed-timestep simulation with a render callback.
//
// The sim advances in fixed steps regardless of display rate; rendering
// reads the newest state directly (no interpolation buffer — unjustified
// bureaucracy at V0 scale). Long frames are clamped and capped to avoid
// a spiral of death. `step(dt)` is public so headless tests can drive
// the sim deterministically without rAF.

export class GameLoop {
    constructor({ step = 1 / 60, maxSubSteps = 5, update, render, onStats, raf = null, now = null } = {}) {
        this.step = step;
        this.maxSubSteps = maxSubSteps;
        this.update = update;
        this.render = render;
        this.onStats = onStats;
        this._raf = raf ?? ((cb) => requestAnimationFrame(cb));
        this._caf = typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame : () => {};
        this._now = now ?? (() => performance.now());
        this._accumulator = 0;
        this._lastTime = null;
        this._rafId = null;
        // LAB ONLY (slow-motion replay): scales real-time accumulation;
        // the canonical fixed step is untouched. Default 1.
        this.timeScale = 1;
        this._running = false;
        this._frame = this._frame.bind(this);
    }

    start() {
        this._lastTime = null;
        this._accumulator = 0;
        this._running = true;
        this._rafId = this._raf(this._frame);
    }

    stop() {
        // A stop issued mid-frame (e.g. restart draining a session command
        // inside update) must ALSO suppress the re-schedule at the end of
        // that very frame — otherwise the stopped loop keeps rendering its
        // disposed world over the new session, forever.
        this._running = false;
        if (this._rafId !== null) this._caf(this._rafId);
        this._rafId = null;
    }

    /** Advance the accumulator by `frameDeltaSeconds` (used by _frame and tests). */
    advance(frameDeltaSeconds) {
        const clamped = Math.min(frameDeltaSeconds, 0.25);
        this._accumulator += clamped;
        let steps = 0;
        while (this._accumulator >= this.step && steps < this.maxSubSteps) {
            this.update(this.step);
            this._accumulator -= this.step;
            steps++;
        }
        if (steps === this.maxSubSteps) this._accumulator = 0;
        return steps;
    }

    _frame(nowMs) {
        if (this._lastTime === null) this._lastTime = nowMs;
        const steps = this.advance(((nowMs - this._lastTime) / 1000) * (this.timeScale ?? 1));
        this._lastTime = nowMs;
        this.render?.();
        this.onStats?.({ steps });
        this._rafId = this._running ? this._raf(this._frame) : null;
    }
}
