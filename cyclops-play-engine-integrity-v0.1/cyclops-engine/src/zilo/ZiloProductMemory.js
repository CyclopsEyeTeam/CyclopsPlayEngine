// ZiloPlayer-owned durable product memory.
//
// This store remembers bounded, identity-backed product facts. It never owns
// media access, Cyclops World/MapData, or transient playback/presentation
// state. A remembered local track is not an available local track.

export const ZILO_PRODUCT_MEMORY_KEY = 'ziloplayer.product-memory.v1';
export const ZILO_LEGACY_PREFERENCES_KEY = 'ziloplayer.preferences.v2';
export const ZILO_PRODUCT_MEMORY_SCHEMA = 'ZILO_DURABLE_PRODUCT_MEMORY_V1';
export const ZILO_PRODUCT_MEMORY_VERSION = 1;

const TRACK_LIMIT = 512;
const HISTORY_LIMIT = 30;
const FAIR_COUNT_LIMIT = 512;
const VIBE_TRACK_LIMIT = 512;
const VIBE_TRANSITION_LIMIT = 24;
const VIBE_PLAYBACK_LIMIT = 30;
const TRACK_TRANSITION_LIMIT = 32;
const AUDIO_SAMPLE_LIMIT = 256;

const MODES = new Set(['fair', 'random', 'vibe']);
const PRESENTATIONS = new Set(['clean', 'depth', 'ambient']);
const FINAL_OUTCOMES = new Set(['completed', 'skipped', 'interrupted']);
const CHANNELS = Object.freeze(['overall', 'low', 'mid', 'high']);

const clampUnit = (value, fallback = 0) => {
    const number = Number(value);
    return Number.isFinite(number) ? Math.max(0, Math.min(1, number)) : fallback;
};
const boundedInteger = (value, maximum = Number.MAX_SAFE_INTEGER) => {
    const number = Number(value);
    return Number.isFinite(number) ? Math.max(0, Math.min(maximum, Math.floor(number))) : 0;
};
const finiteTime = (value) => Number.isFinite(Number(value)) ? Math.max(0, Number(value)) : null;
const safeText = (value, fallback = '', maximum = 512) => {
    if (typeof value !== 'string') return fallback;
    return value.slice(0, maximum);
};
const safeKey = (value) => {
    const key = safeText(value, '', 1024);
    return key && !key.startsWith('blob:') ? key : '';
};

export function defaultZiloPreferences() {
    return { mode: 'fair', presentation: 'clean', volume: 0.72, display: true };
}

function sanitizePreferences(value = {}) {
    const defaults = defaultZiloPreferences();
    return {
        mode: MODES.has(value?.mode) ? value.mode : defaults.mode,
        presentation: PRESENTATIONS.has(value?.presentation) ? value.presentation : defaults.presentation,
        volume: clampUnit(value?.volume, defaults.volume),
        display: value?.display !== false,
    };
}

export function durableTrackDescriptor(track) {
    const file = track?.file;
    const key = safeKey(track?.key);
    if (!key) return null;
    return {
        key,
        name: safeText(file?.name ?? track?.name, '', 512),
        relativePath: safeText(file?.webkitRelativePath ?? track?.relativePath, '', 1024),
        size: boundedInteger(file?.size ?? track?.size),
        lastModified: boundedInteger(file?.lastModified ?? track?.lastModified),
        title: safeText(track?.title, 'Untitled track', 512),
        artist: safeText(track?.artist, 'Local track', 512),
        folder: safeText(track?.folder, '', 1024),
    };
}

function sanitizeTracks(value) {
    const tracks = [];
    const seen = new Set();
    for (const candidate of Array.isArray(value) ? value.slice(-TRACK_LIMIT) : []) {
        const track = durableTrackDescriptor(candidate);
        if (!track || seen.has(track.key)) continue;
        seen.add(track.key);
        tracks.push(track);
    }
    return tracks;
}

function sanitizeLikes(value, knownKeys) {
    const likes = [];
    for (const candidate of Array.isArray(value) ? value : []) {
        const key = safeKey(candidate);
        if (key && knownKeys.has(key) && !likes.includes(key)) likes.push(key);
    }
    return likes.slice(-TRACK_LIMIT);
}

function sanitizeHistory(value, knownKeys) {
    return (Array.isArray(value) ? value.slice(-HISTORY_LIMIT) : []).flatMap((candidate, index) => {
        const key = safeKey(candidate?.key);
        const startedAt = finiteTime(candidate?.startedAt);
        if (!key || !knownKeys.has(key) || startedAt == null) return [];
        const outcome = FINAL_OUTCOMES.has(candidate?.outcome) ? candidate.outcome : 'interrupted';
        return [{
            id: safeText(candidate?.id, `zilo-memory-play-${startedAt}-${index}`, 256),
            key,
            title: safeText(candidate?.title, 'Untitled track', 512),
            artist: safeText(candidate?.artist, 'Local track', 512),
            engine: MODES.has(candidate?.engine) ? candidate.engine : 'fair',
            reason: safeText(candidate?.reason, 'direct', 64),
            selectionMode: MODES.has(candidate?.selectionMode) ? candidate.selectionMode : null,
            selection: safeText(candidate?.selection, 'PLAYED', 32),
            startedAt,
            endedAt: outcome === 'interrupted' ? finiteTime(candidate?.endedAt) : finiteTime(candidate?.endedAt),
            status: outcome,
            outcome,
            outcomeReason: safeText(candidate?.outcomeReason, outcome === 'interrupted' ? 'application-closed' : '', 64) || null,
            remembered: true,
        }];
    });
}

function sanitizeFair(value, knownKeys) {
    const playCounts = [];
    const seen = new Set();
    for (const candidate of Array.isArray(value?.playCounts) ? value.playCounts.slice(-FAIR_COUNT_LIMIT) : []) {
        const key = safeKey(candidate?.key);
        if (!key || !knownKeys.has(key) || seen.has(key)) continue;
        seen.add(key);
        playCounts.push({ key, count: boundedInteger(candidate?.count) });
    }
    return { playCounts };
}

function sanitizeVibeTrack(candidate, knownKeys) {
    const key = safeKey(candidate?.key);
    if (!key || !knownKeys.has(key)) return null;
    const transitions = [];
    for (const transition of Array.isArray(candidate?.transitions) ? candidate.transitions.slice(-TRACK_TRANSITION_LIMIT) : []) {
        const toKey = safeKey(transition?.toKey);
        if (!toKey || !knownKeys.has(toKey)) continue;
        transitions.push({ toKey, count: boundedInteger(transition?.count) });
    }
    const sourceAudio = candidate?.audioSignature ?? candidate?.audio ?? {};
    const audioSignature = {
        samples: boundedInteger(sourceAudio.samples, AUDIO_SAMPLE_LIMIT),
        ...Object.fromEntries(CHANNELS.map((channel) => [channel, clampUnit(sourceAudio[channel])])),
    };
    return {
        key,
        title: safeText(candidate?.title, 'Untitled track', 512),
        starts: boundedInteger(candidate?.starts),
        completions: boundedInteger(candidate?.completions),
        skips: boundedInteger(candidate?.skips),
        liked: Boolean(candidate?.liked),
        lastPlayedAt: finiteTime(candidate?.lastPlayedAt),
        transitions,
        audioSignature,
    };
}

function sanitizeVibe(value, knownKeys) {
    const tracks = [];
    const seen = new Set();
    for (const candidate of Array.isArray(value?.tracks) ? value.tracks.slice(-VIBE_TRACK_LIMIT) : []) {
        const track = sanitizeVibeTrack(candidate, knownKeys);
        if (!track || seen.has(track.key)) continue;
        seen.add(track.key);
        tracks.push(track);
    }
    const playbackHistory = (Array.isArray(value?.playbackHistory) ? value.playbackHistory.slice(-VIBE_PLAYBACK_LIMIT) : [])
        .flatMap((candidate) => {
            const key = safeKey(candidate?.key);
            if (!key || !knownKeys.has(key)) return [];
            return [{
                key,
                reason: safeText(candidate?.reason, 'direct', 64),
                selectionMode: MODES.has(candidate?.selectionMode) ? candidate.selectionMode : null,
                at: finiteTime(candidate?.at),
            }];
        });
    const transitionHistory = (Array.isArray(value?.transitionHistory) ? value.transitionHistory.slice(-VIBE_TRANSITION_LIMIT) : [])
        .flatMap((candidate) => {
            const fromKey = safeKey(candidate?.fromKey);
            const toKey = safeKey(candidate?.toKey);
            if (!fromKey || !toKey || !knownKeys.has(fromKey) || !knownKeys.has(toKey)) return [];
            return [{
                fromKey,
                toKey,
                fromOutcome: ['completed', 'skipped'].includes(candidate?.fromOutcome) ? candidate.fromOutcome : null,
                reason: safeText(candidate?.reason, 'direct', 64),
                selectionMode: MODES.has(candidate?.selectionMode) ? candidate.selectionMode : null,
                at: finiteTime(candidate?.at),
            }];
        });
    return {
        schema: 'ZILO_VIBE_DURABLE_EVIDENCE_V1',
        version: 1,
        tracks,
        playbackHistory,
        transitionHistory,
    };
}

function emptyMemory(preferences = defaultZiloPreferences()) {
    return {
        schema: ZILO_PRODUCT_MEMORY_SCHEMA,
        version: ZILO_PRODUCT_MEMORY_VERSION,
        updatedAt: null,
        preferences: sanitizePreferences(preferences),
        tracks: [],
        likes: [],
        history: [],
        fair: { playCounts: [] },
        vibe: sanitizeVibe(null, new Set()),
        lastTrackKey: null,
    };
}

function sanitizeMemory(value, now) {
    const tracks = sanitizeTracks(value?.tracks);
    const knownKeys = new Set(tracks.map(({ key }) => key));
    const lastTrackKey = safeKey(value?.lastTrackKey);
    return {
        schema: ZILO_PRODUCT_MEMORY_SCHEMA,
        version: ZILO_PRODUCT_MEMORY_VERSION,
        updatedAt: finiteTime(value?.updatedAt) ?? now(),
        preferences: sanitizePreferences(value?.preferences),
        tracks,
        likes: sanitizeLikes(value?.likes, knownKeys),
        history: sanitizeHistory(value?.history, knownKeys),
        fair: sanitizeFair(value?.fair, knownKeys),
        vibe: sanitizeVibe(value?.vibe, knownKeys),
        lastTrackKey: knownKeys.has(lastTrackKey) ? lastTrackKey : null,
    };
}

export class ZiloProductMemory {
    constructor({ storage = globalThis.localStorage, now = () => Date.now() } = {}) {
        this.storage = storage;
        this.now = typeof now === 'function' ? now : () => Date.now();
        this._memory = emptyMemory();
        this._status = 'not-loaded';
        this._error = null;
        this._suspended = false;
    }

    load() {
        this._error = null;
        let raw = null;
        try {
            raw = this.storage?.getItem(ZILO_PRODUCT_MEMORY_KEY) ?? null;
        } catch (error) {
            this._status = 'storage-unavailable';
            this._error = error?.name ?? 'STORAGE_READ_FAILED';
            this._memory = emptyMemory();
            return structuredClone(this._memory);
        }
        if (raw == null) {
            let legacy = null;
            try { legacy = JSON.parse(this.storage?.getItem(ZILO_LEGACY_PREFERENCES_KEY) ?? 'null'); } catch { legacy = null; }
            this._memory = emptyMemory(legacy ?? defaultZiloPreferences());
            this._status = legacy ? 'legacy-preferences-adopted' : 'clean-first-launch';
            return structuredClone(this._memory);
        }
        try {
            const parsed = JSON.parse(raw);
            if (parsed?.schema !== ZILO_PRODUCT_MEMORY_SCHEMA || parsed?.version !== ZILO_PRODUCT_MEMORY_VERSION) {
                this._memory = emptyMemory();
                this._status = 'unsupported-version-defaulted';
                return structuredClone(this._memory);
            }
            this._memory = sanitizeMemory(parsed, this.now);
            this._status = 'restored';
        } catch (error) {
            this._memory = emptyMemory();
            this._status = 'malformed-defaulted';
            this._error = error?.name ?? 'MALFORMED_JSON';
        }
        return structuredClone(this._memory);
    }

    save(value) {
        if (this._suspended) return false;
        this._error = null;
        const next = sanitizeMemory({ ...value, updatedAt: this.now() }, this.now);
        try {
            this.storage?.setItem(ZILO_PRODUCT_MEMORY_KEY, JSON.stringify(next));
            this._memory = next;
            this._status = 'saved';
            return true;
        } catch (error) {
            this._status = 'storage-unavailable';
            this._error = error?.name ?? 'STORAGE_WRITE_FAILED';
            return false;
        }
    }

    snapshot() {
        return structuredClone(this._memory);
    }

    suspend() {
        this._suspended = true;
        this._status = 'suspended';
    }

    getInspection() {
        return {
            schema: ZILO_PRODUCT_MEMORY_SCHEMA,
            version: ZILO_PRODUCT_MEMORY_VERSION,
            storageKey: ZILO_PRODUCT_MEMORY_KEY,
            status: this._status,
            error: this._error,
            suspended: this._suspended,
            rememberedTrackCount: this._memory.tracks.length,
            historyCount: this._memory.history.length,
            likedTrackCount: this._memory.likes.length,
            vibeEvidenceTrackCount: this._memory.vibe.tracks.length,
            objectUrlsPersisted: false,
            mediaAccessPersisted: false,
            ownership: 'ZiloPlayer product memory; never Cyclops World/MapData',
            limits: {
                tracks: TRACK_LIMIT,
                history: HISTORY_LIMIT,
                fairCounts: FAIR_COUNT_LIMIT,
                vibeTracks: VIBE_TRACK_LIMIT,
            },
        };
    }
}
