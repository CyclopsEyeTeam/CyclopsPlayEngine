// GameLoop — owns the fixed-timestep simulation accumulator and the
// requestAnimationFrame render loop.
//
// Why fixed-step for simulation: predictable, stable update cost
// regardless of display refresh rate or frame hitches (spec section 9:
// "the simulation/update loop should own progression," and the
// performance philosophy's "predictable update cost").
//
// Why NOT a separate interpolation buffer for rendering: rendering reads
// the authoritative World directly, every rAF, right after any simulation
// steps for that frame have been applied. That's the newest available
// state, with no added latency. Cyclops deliberately skips the
// conventional "render the previous interpolated state" pattern here —
// it's the kind of architectural bureaucracy Rule Zero asks us to
// justify before adding, and at v0.1's fixed-step rate the visible
// benefit doesn't clear that bar.
//
// A frame that runs long (tab was backgrounded, a GC pause, etc.) is
// clamped and capped at `maxSubSteps` to avoid a "spiral of death" where
// each frame takes longer to simulate than the last.

export class GameLoop {
    constructor({ step = 1 / 60, maxSubSteps = 5, update, render, onStats }) {
        this.step = step;
        this.maxSubSteps = maxSubSteps;
        this.update = update;
        this.render = render;
        this.onStats = onStats;

        this._accumulator = 0;
        this._lastTime = null;
        this._rafId = null;
        this._frame = this._frame.bind(this);
    }

    start() {
        this._lastTime = null;
        this._accumulator = 0;
        this._rafId = requestAnimationFrame(this._frame);
    }

    stop() {
        if (this._rafId !== null) cancelAnimationFrame(this._rafId);
        this._rafId = null;
    }

    _frame(nowMs) {
        if (this._lastTime === null) this._lastTime = nowMs;
        let frameDelta = (nowMs - this._lastTime) / 1000;
        this._lastTime = nowMs;
        frameDelta = Math.min(frameDelta, 0.25); // clamp huge pauses (e.g. backgrounded tab)

        this._accumulator += frameDelta;

        const simStart = performance.now();
        let steps = 0;
        while (this._accumulator >= this.step && steps < this.maxSubSteps) {
            this.update(this.step);
            this._accumulator -= this.step;
            steps++;
        }
        if (steps === this.maxSubSteps) this._accumulator = 0; // drop remainder rather than spiral
        const simTime = performance.now() - simStart;

        const renderStart = performance.now();
        this.render();
        const renderTime = performance.now() - renderStart;

        this.onStats?.({ frameTime: frameDelta * 1000, simTime, renderTime, steps });

        this._rafId = requestAnimationFrame(this._frame);
    }
}
