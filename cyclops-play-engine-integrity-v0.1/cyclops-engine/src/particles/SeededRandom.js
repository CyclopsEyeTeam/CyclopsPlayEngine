// Small deterministic random source for particle preview and validation.
// Runtime variation remains the default; callers opt into a controlled
// seed when they need repeatable authoring comparison or product-parity
// proof. This is particle execution detail, not gameplay/world truth.

/** Turn a number or string into a stable unsigned 32-bit seed. */
export function normalizeSeed(value) {
    if (value == null || value === '') return null;
    if (Number.isFinite(value)) return Math.trunc(value) >>> 0;
    if (typeof value !== 'string') return null;

    let hash = 2166136261;
    for (let i = 0; i < value.length; i++) {
        hash ^= value.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
}

/** Derive an independent stable stream for one runtime within a seeded system. */
export function deriveSeed(baseSeed, salt) {
    const base = normalizeSeed(baseSeed);
    if (base == null) return null;
    return normalizeSeed(`${base}:${salt ?? ''}`);
}

/** Mulberry32: tiny, deterministic, and sufficient for visual variation. */
export function createSeededRandom(seed) {
    let state = normalizeSeed(seed);
    if (state == null) return Math.random;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let value = state;
        value = Math.imul(value ^ (value >>> 15), value | 1);
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
}
