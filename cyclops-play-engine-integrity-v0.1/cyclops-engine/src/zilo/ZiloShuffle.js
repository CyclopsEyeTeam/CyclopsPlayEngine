// ZiloPlayer behavior only. It chooses track indices; it knows nothing about
// Cyclops graphics, compounds, rendering, or Motion.
export class ZiloShuffle {
    constructor(random = Math.random) {
        this.random = random;
        this.playCounts = new Map();
        this.history = [];
    }

    record(index) {
        if (index < 0) return;
        this.playCounts.set(index, (this.playCounts.get(index) ?? 0) + 1);
        if (this.history.at(-1) !== index) this.history.push(index);
    }

    previous(current) {
        if (this.history.length < 2) return current;
        this.history.pop();
        return this.history.at(-1);
    }

    /** Truthful read-only preview; RANDOM never commits its future choice here. */
    preview(mode, count, current) {
        if (count <= 0) return { mode, committed: false, indices: [] };
        if (count === 1) return { mode, committed: false, indices: [0] };
        if (mode !== 'fair') return { mode, committed: false, indices: [] };
        const candidates = Array.from({ length: count }, (_, index) => index).filter((index) => index !== current);
        const minimum = Math.min(...candidates.map((index) => this.playCounts.get(index) ?? 0));
        return {
            mode,
            committed: false,
            indices: candidates.filter((index) => (this.playCounts.get(index) ?? 0) === minimum),
        };
    }

    next(mode, count, current) {
        if (count <= 0) return -1;
        if (count === 1) return 0;
        if (mode === 'fair') {
            return this.preview(mode, count, current).indices[0];
        }
        if (mode === 'random') {
            let index = current;
            while (index === current) index = Math.floor(this.random() * count);
            return index;
        }
        // VIBE v1 is intentionally honest: preserve local ordering as a
        // lightweight continuity cue. It performs no inference or analysis.
        return (current + 1 + count) % count;
    }
}
