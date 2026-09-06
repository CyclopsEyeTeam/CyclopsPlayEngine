// Zilo Track Identity v1 — product-owned selection of restrained authored
// presentation alternatives from genuine, stable track evidence.
//
// This is not an analyser, classifier, theme engine or Cyclops System. A stable
// key chooses only a left/right arrangement among authored alternatives. A
// genuinely measured four-band signature may choose which measured band is
// visually emphasised. Existing Cyclops owners perform the selected response.

export const ZILO_TRACK_IDENTITY_SCHEMA = 'ZILO_TRACK_IDENTITY_V1';
export const ZILO_TRACK_IDENTITY_MIN_SAMPLES = 8;

const HISTORY_LIMIT = 16;
const CHANNELS = Object.freeze(['overall', 'low', 'mid', 'high']);
const clampUnit = (value) => Math.max(0, Math.min(1, Number.isFinite(Number(value)) ? Number(value) : 0));
const round = (value, digits = 4) => Number(Number(value).toFixed(digits));

export function stableTrackVisualSeed(key) {
    const text = typeof key === 'string' ? key : '';
    let hash = 0x811c9dc5;
    for (let index = 0; index < text.length; index++) {
        hash ^= text.charCodeAt(index);
        hash = Math.imul(hash, 0x01000193);
    }
    return hash >>> 0;
}

function measuredSignature(evidence = {}) {
    const candidate = evidence.audioSignature ?? evidence.audio ?? {};
    const samples = Math.max(0, Math.floor(Number(candidate.samples) || 0));
    return {
        samples,
        ...Object.fromEntries(CHANNELS.map((channel) => [channel, round(clampUnit(candidate[channel]))])),
    };
}

export function resolveZiloTrackIdentity(track, evidence = {}, {
    minimumSamples = ZILO_TRACK_IDENTITY_MIN_SAMPLES,
} = {}) {
    const key = typeof track?.key === 'string' ? track.key : '';
    if (!key) return null;
    const seed = stableTrackVisualSeed(key);
    const arrangement = seed % 2 === 0 ? 'left' : 'right';
    const signature = measuredSignature(evidence);
    if (signature.samples < minimumSamples) return {
        schema: ZILO_TRACK_IDENTITY_SCHEMA,
        trackKey: key,
        title: typeof track?.title === 'string' ? track.title : 'Untitled track',
        seed,
        evidenceStatus: 'neutral-unheard',
        evidence: { measuredSignature: signature },
        authoredChoice: { role: 'neutral', arrangement, responseName: null },
        claims: [],
    };

    const bands = ['low', 'mid', 'high'].map((channel) => ({ channel, value: signature[channel] }));
    bands.sort((left, right) => right.value - left.value || left.channel.localeCompare(right.channel));
    const spread = bands[0].value - bands.at(-1).value;
    const role = spread < 0.035 ? 'balanced' : bands[0].channel;
    return {
        schema: ZILO_TRACK_IDENTITY_SCHEMA,
        trackKey: key,
        title: typeof track?.title === 'string' ? track.title : 'Untitled track',
        seed,
        evidenceStatus: 'measured',
        evidence: { measuredSignature: signature, bandSpread: round(spread) },
        authoredChoice: {
            role,
            arrangement,
            responseName: `zilo-track-identity-${role}-${arrangement}`,
        },
        claims: ['measured-four-band-balance', 'stable-authored-arrangement'],
    };
}

export class ZiloTrackIdentity {
    constructor({ present, minimumSamples = ZILO_TRACK_IDENTITY_MIN_SAMPLES } = {}) {
        this.present = typeof present === 'function' ? present : () => null;
        this.minimumSamples = Math.max(1, Math.floor(Number(minimumSamples) || ZILO_TRACK_IDENTITY_MIN_SAMPLES));
        this._pending = null;
        this._current = null;
        this._history = [];
    }

    prepare(track, evidence = {}, detail = {}) {
        this._pending = resolveZiloTrackIdentity(track, evidence, { minimumSamples: this.minimumSamples });
        this._record('prepared', this._pending, detail);
        return this._pending ? structuredClone(this._pending) : null;
    }

    settle(detail = {}) {
        const outgoing = this._current;
        this._current = null;
        const presentation = this.present(null, { phase: 'settle', ...detail });
        this._record('settled', outgoing, detail, presentation);
        return presentation;
    }

    arrive(detail = {}) {
        this._current = this._pending;
        this._pending = null;
        const presentation = this.present(this._current, { phase: 'arrive', ...detail });
        this._record('arrived', this._current, detail, presentation);
        return this._current ? structuredClone(this._current) : null;
    }

    refine(track, evidence = {}, detail = {}) {
        const target = this._current?.trackKey === track?.key
            ? this._current
            : this._pending?.trackKey === track?.key
                ? this._pending
                : null;
        if (!target || target.evidenceStatus === 'measured') return false;
        const refined = resolveZiloTrackIdentity(track, evidence, { minimumSamples: this.minimumSamples });
        if (!refined || refined.evidenceStatus !== 'measured') return false;
        if (target === this._pending) {
            // Measured evidence can become sufficient while a transition is in
            // SETTLE/HANDOFF. Refine the waiting identity without presenting it;
            // ARRIVE remains the single truthful visual handoff point.
            this._pending = refined;
            this._record('prepared-refined', this._pending, detail);
            return true;
        }
        this._current = refined;
        const presentation = this.present(this._current, { phase: 'refined', ...detail });
        this._record('refined', this._current, detail, presentation);
        return true;
    }

    reset({ clearHistory = true, cause = 'lifecycle-reset' } = {}) {
        this._pending = null;
        this._current = null;
        this.present(null, { phase: 'reset', cause });
        if (clearHistory) this._history = [];
    }

    _record(phase, identity, detail = {}, presentation = null) {
        this._history.push({
            phase,
            trackKey: identity?.trackKey ?? null,
            evidenceStatus: identity?.evidenceStatus ?? null,
            authoredChoice: identity?.authoredChoice ? { ...identity.authoredChoice } : null,
            cause: detail.cause ?? null,
            transitionId: detail.transitionId ?? detail.id ?? null,
            presentation: presentation ? structuredClone(presentation) : null,
        });
        if (this._history.length > HISTORY_LIMIT) this._history.shift();
    }

    getInspection() {
        return {
            schema: ZILO_TRACK_IDENTITY_SCHEMA,
            current: this._current ? structuredClone(this._current) : null,
            pending: this._pending ? structuredClone(this._pending) : null,
            history: structuredClone(this._history),
            truthfulInputs: ['stable local track identity', 'measured overall', 'measured low', 'measured mid', 'measured high'],
            excludedClaims: ['mood', 'genre', 'emotion', 'tempo', 'key', 'era', 'personality'],
            persistence: 'stable evidence is reused from Zilo durable memory; presentation choices and winners remain transient',
            limits: { history: HISTORY_LIMIT, minimumMeasuredSamples: this.minimumSamples, authoredRoles: 4 },
        };
    }
}
