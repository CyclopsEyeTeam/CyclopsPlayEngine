// Match log (G7, rulings 1 and 6): what a match needs to be played again.
//
//   { contract: 'cyclops-play.match-log', schemaVersion: 1, seed, clock, kitHash, filesHash,
//     seats: [{ seat, name, unit }], actions: [{ seat, t, action }], result }
//
// - kitHash is rulesOf(kit): the first 12 hex characters of sha256 over the
//   checked kit's JSON with `glyph` left out, exactly as lounge/creations/kit.mjs.
// - filesHash is hashTeamFiles({ path: text }) over the team's systems/*.js and
//   hud.js (the host reads the files; null when there are none, as in tests).
// - seats lists every seat that joined, in join order. A seat that left frees
//   its number (ruling T5b), so a number can appear twice; actions key on the
//   seat number, and join/leave entries in `actions` say who held it when.
// - actions are in the order they applied, each with its seat and its start in
//   game seconds (`t`, always a whole step: step / 60). Besides seat actions
//   (click, orbit, zoom, press, wait) there are { do: 'join', name, unit } and
//   { do: 'leave' }. Seat actions on one tick list in seat-number order.
// - result is match.result() (null while the match runs).
//
// sha256 here is plain JavaScript (UTF-8 via TextEncoder), so this module, like
// Match.js and clock.js, imports nothing from node: and runs in a browser too.
// It is checked against node:crypto in validation/toolkit/clock.test.mjs.

export const LOG_CONTRACT = 'cyclops-play.match-log';
export const LOG_SCHEMA_VERSION = 1;

const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);
const H0 = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
const ror = (x, n) => (x >>> n) | (x << (32 - n));

/** sha256 of a string (as UTF-8) or a Uint8Array, as 64 hex characters. */
export function sha256Hex(input) {
    const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
    const len = bytes.length;
    const total = Math.ceil((len + 9) / 64) * 64;
    const buf = new Uint8Array(total);
    buf.set(bytes);
    buf[len] = 0x80;
    const data = new DataView(buf.buffer);
    data.setUint32(total - 8, Math.floor(len / 0x20000000));   // high bits of len * 8
    data.setUint32(total - 4, (len * 8) >>> 0);
    const h = new Uint32Array(H0);
    const w = new Uint32Array(64);
    for (let off = 0; off < total; off += 64) {
        for (let i = 0; i < 16; i++) w[i] = data.getUint32(off + i * 4);
        for (let i = 16; i < 64; i++) {
            const a = w[i - 15], b = w[i - 2];
            w[i] = w[i - 16] + (ror(a, 7) ^ ror(a, 18) ^ (a >>> 3)) + w[i - 7] + (ror(b, 17) ^ ror(b, 19) ^ (b >>> 10));
        }
        let [a, b, c, d, e, f, g, hh] = h;
        for (let i = 0; i < 64; i++) {
            const t1 = (hh + (ror(e, 6) ^ ror(e, 11) ^ ror(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
            const t2 = ((ror(a, 2) ^ ror(a, 13) ^ ror(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
            hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
        }
        h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
    }
    return Array.from(h, (x) => x.toString(16).padStart(8, '0')).join('');
}

/** The kit's rules hash, as lounge/creations/kit.mjs rulesOf: sha256 of its JSON without glyphs, 12 hex. */
export const rulesOf = (kit) => sha256Hex(JSON.stringify(kit, (key, value) => (key === 'glyph' ? undefined : value))).slice(0, 12);

/**
 * sha256 over the team's files, given as { 'systems/x.js': text, 'hud.js': text }: the
 * entries sorted by path, each hashed as path, NUL, text, NUL. Key order does not matter;
 * renaming, adding or removing a file changes the hash.
 */
export function hashTeamFiles(files) {
    if (!files || typeof files !== 'object') throw new Error('hashTeamFiles: files is { path: text }');
    const paths = Object.keys(files).sort();
    return sha256Hex(paths.map((p) => `${p}\0${String(files[p])}\0`).join(''));
}

/** The JSON-safe part of an action the log keeps (only the fields that action reads). */
function keep(action) {
    switch (action.do) {
        case 'click': return { do: 'click', x: action.x, y: action.y };
        case 'orbit': return { do: 'orbit', dx: action.dx ?? 0, dy: action.dy ?? 0 };
        case 'zoom': return { do: 'zoom', steps: action.steps };
        case 'press': return { do: 'press', code: action.code };
        case 'wait': return { do: 'wait', ms: action.ms };
        case 'join': return { do: 'join', name: action.name, unit: action.unit };
        case 'leave': return { do: 'leave' };
        default: throw new Error(`the match log has no action "${action.do}"`);
    }
}
const JOIN_OR_LEAVE = new Set(['join', 'leave']);

/** A recorder for one match's log. */
export function createLog({ seed, clock, kitHash, filesHash = null }) {
    const seats = [];
    const actions = [];
    return {
        /** Record an applied entry: seat number, start in game seconds, the action. */
        add(seat, t, action) {
            const entry = { seat, t, action: keep(action) };
            if (action.do === 'join') seats.push({ seat, name: action.name, unit: action.unit });
            actions.push(entry);
        },
        get length() { return actions.length; },
        /**
         * The log object. Seat actions on one tick (a run of entries with the same t,
         * with no join or leave between them) list in seat-number order. They commute:
         * a seat action only sets its own unit's intent and its own camera, and the
         * World changes only inside a step.
         */
        toJSON(result) {
            const ordered = [];
            for (let i = 0; i < actions.length;) {
                let j = i;
                while (j < actions.length && actions[j].t === actions[i].t && !JOIN_OR_LEAVE.has(actions[j].action.do)) j++;
                if (j === i) { ordered.push(actions[i++]); continue; }
                ordered.push(...actions.slice(i, j).map((e, k) => [e, k]).sort((p, q) => p[0].seat - q[0].seat || p[1] - q[1]).map(([e]) => e));
                i = j;
            }
            return {
                contract: LOG_CONTRACT, schemaVersion: LOG_SCHEMA_VERSION, seed, clock, kitHash, filesHash,
                seats: seats.map((s) => ({ ...s })),
                actions: ordered.map((e) => ({ seat: e.seat, t: e.t, action: { ...e.action } })),
                result: result ?? null,
            };
        },
    };
}

/** Throws with a reason unless `log` is a match log this engine reads. */
export function checkLog(log) {
    if (!log || typeof log !== 'object') throw new Error(`a match log is a ${LOG_CONTRACT} object`);
    if (log.contract !== LOG_CONTRACT) throw new Error(`not a match log: contract is "${String(log.contract).slice(0, 40)}", not ${LOG_CONTRACT}`);
    if (log.schemaVersion !== LOG_SCHEMA_VERSION) throw new Error(`match log schemaVersion ${log.schemaVersion} is not ${LOG_SCHEMA_VERSION}`);
    if (!Number.isInteger(log.seed)) throw new Error('match log: seed is a whole number');
    if (!Array.isArray(log.actions) || !Array.isArray(log.seats)) throw new Error('match log: seats and actions are lists');
    for (const [i, e] of log.actions.entries()) {
        if (!e || !Number.isInteger(e.seat) || !Number.isFinite(e.t) || e.t < 0 || !e.action || typeof e.action.do !== 'string') {
            throw new Error(`match log: actions[${i}] is not { seat, t, action }`);
        }
    }
}
