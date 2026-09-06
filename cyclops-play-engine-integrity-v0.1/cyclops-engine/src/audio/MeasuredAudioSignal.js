// MeasuredAudioSignal — a tiny, read-only description of an actual audio
// signal. It owns no analyser and makes no musical claims. The playback owner
// supplies physically measured scalar samples; this conditioner only clamps
// them and applies bounded attack/release smoothing before publishing one
// cached snapshot to any number of readers.

const CHANNELS = Object.freeze(['overall', 'low', 'mid', 'high']);
const clampUnit = (value) => Math.max(0, Math.min(1, Number.isFinite(Number(value)) ? Number(value) : 0));
const finiteTime = (value) => Number.isFinite(value) ? value : 0;

function frozenChannels(values) {
    return Object.freeze(Object.fromEntries(CHANNELS.map((channel) => [channel, clampUnit(values[channel])])));
}

export class MeasuredAudioSignal {
    constructor({ pathId = 'measured-audio-signal-v1', attackMs = 90, releaseMs = 520 } = {}) {
        this.pathId = String(pathId || 'measured-audio-signal-v1');
        this.attackMs = Math.max(1, finiteTime(attackMs) || 90);
        this.releaseMs = Math.max(1, finiteTime(releaseMs) || 520);
        this._values = { overall: 0, low: 0, mid: 0, high: 0 };
        this._lastAt = null;
        this._sequence = 0;
        this._snapshot = this._makeSnapshot(false, 0, this._values, this._values);
    }

    update(sample = {}, { active = true, nowMs = globalThis.performance?.now?.() ?? 0 } = {}) {
        const at = finiteTime(nowMs);
        const elapsedMs = this._lastAt == null ? 1000 / 60 : Math.max(1, Math.min(1000, at - this._lastAt));
        this._lastAt = at;
        const raw = {};
        for (const channel of CHANNELS) raw[channel] = active ? clampUnit(sample[channel]) : 0;

        for (const channel of CHANNELS) {
            const current = this._values[channel];
            const target = raw[channel];
            const timeConstant = target > current ? this.attackMs : this.releaseMs;
            const alpha = 1 - Math.exp(-elapsedMs / timeConstant);
            const next = current + (target - current) * alpha;
            this._values[channel] = target === 0 && next < 0.0005 ? 0 : clampUnit(next);
        }

        this._sequence++;
        this._snapshot = this._makeSnapshot(Boolean(active), at, raw, this._values);
        return this._snapshot;
    }

    read() { return this._snapshot; }
    inspect() { return this._snapshot; }

    reset(nowMs = globalThis.performance?.now?.() ?? 0) {
        for (const channel of CHANNELS) this._values[channel] = 0;
        this._lastAt = finiteTime(nowMs);
        this._sequence++;
        this._snapshot = this._makeSnapshot(false, this._lastAt, this._values, this._values);
        return this._snapshot;
    }

    _makeSnapshot(active, measuredAt, raw, smoothed) {
        return Object.freeze({
            schema: 'CYCLOPS_MEASURED_AUDIO_SIGNAL_V1',
            source: 'MEASURED_AUDIO',
            pathId: this.pathId,
            sequence: this._sequence,
            measuredAt,
            active,
            raw: frozenChannels(raw),
            smoothed: frozenChannels(smoothed),
            smoothing: Object.freeze({ attackMs: this.attackMs, releaseMs: this.releaseMs }),
        });
    }
}
