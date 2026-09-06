// ZiloPlayer Track Transition Performance v1.
//
// This is a product composition, not an engine system. It gives one genuine
// track-selection request a short SETTLE -> HANDOFF -> ARRIVE performance and
// delegates every visible expression to the existing Cyclops owners supplied
// by `performPhase`. Two replaceable timers are the entire interruption model:
// a newer request cancels the old schedule, while Scene/Motion and Manaic keep
// their already-proven replacement semantics.

const HISTORY_LIMIT = 12;
const INTERACTION_LIMIT = 8;
const HANDOFF_DELAY_MS = 90;
const ARRIVAL_DELAY_MS = 360;
const MAXIMUM_ARRIVAL_WAIT_MS = 1200;

function signalSnapshot(signal) {
    if (!signal || signal.schema !== 'CYCLOPS_MEASURED_AUDIO_SIGNAL_V1') return null;
    return {
        schema: signal.schema,
        pathId: signal.pathId,
        sequence: signal.sequence,
        active: Boolean(signal.active),
        measuredAt: signal.measuredAt,
        smoothed: { ...signal.smoothed },
    };
}

function selectionSnapshot(selection) {
    if (!selection || typeof selection !== 'object' || !selection.decisionId) return null;
    return structuredClone(selection);
}

export class ZiloTrackTransitionPerformance {
    constructor({ performPhase, getMode, getSignal, now, schedule, cancelSchedule } = {}) {
        this.performPhase = typeof performPhase === 'function' ? performPhase : () => null;
        this.getMode = typeof getMode === 'function' ? getMode : () => null;
        this.getSignal = typeof getSignal === 'function' ? getSignal : () => null;
        this.now = typeof now === 'function' ? now : () => performance.now();
        this.schedule = typeof schedule === 'function' ? schedule : (callback, delayMs) => setTimeout(callback, delayMs);
        this.cancelSchedule = typeof cancelSchedule === 'function' ? cancelSchedule : (timer) => clearTimeout(timer);
        this._nextId = 1;
        this._history = [];
        this._active = null;
        this._handoffTimer = null;
        this._arrivalTimer = null;
    }

    request({ reason = 'direct', fromIndex, toIndex, selectionMode = null, selectionProvenance = null, autoplay = false } = {}) {
        if (!Number.isInteger(fromIndex) || !Number.isInteger(toIndex) || fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return null;
        const at = this.now();
        const id = `zilo-track-transition-${this._nextId++}`;
        if (this._active) {
            this._active.status = 'replaced';
            this._active.replacedAt = at;
            this._active.replacedBy = id;
        }
        this._clearTimers();
        const record = {
            id,
            reason,
            fromIndex,
            toIndex,
            selectionMode: ['fair', 'random', 'vibe'].includes(selectionMode) ? selectionMode : null,
            selectionProvenance: selectionSnapshot(selectionProvenance),
            requestedMode: this.getMode(),
            autoplay: Boolean(autoplay),
            requestedAt: at,
            loadedAt: null,
            playbackStartedAt: null,
            waitingForPlaybackAt: null,
            arrivedAt: null,
            status: 'active',
            phases: [],
            interactions: [],
            outgoingMeasurement: signalSnapshot(this.getSignal()),
            incomingMeasurement: null,
        };
        this._active = record;
        this._history.push(record);
        if (this._history.length > HISTORY_LIMIT) this._history.shift();
        this._runPhase(record, 'settle');
        this._handoffTimer = this.schedule(() => this._runPhase(record, 'handoff'), HANDOFF_DELAY_MS);
        this._arrivalTimer = this.schedule(() => this._tryArrive(record), ARRIVAL_DELAY_MS);
        return id;
    }

    markLoaded(id, toIndex) {
        if (!this._active || this._active.id !== id || this._active.toIndex !== toIndex) return false;
        this._active.loadedAt = this.now();
        return true;
    }

    markPlaybackStarted(toIndex) {
        if (!this._active || this._active.toIndex !== toIndex) return false;
        this._active.playbackStartedAt = this.now();
        if (this._active.waitingForPlaybackAt != null) {
            if (this._arrivalTimer != null) this.cancelSchedule(this._arrivalTimer);
            this._arrivalTimer = null;
            this._arrive(this._active);
        }
        return true;
    }

    noteInteraction(type, detail = {}) {
        if (!this._active) return false;
        this._active.interactions.push({ type, at: this.now(), ...detail });
        if (this._active.interactions.length > INTERACTION_LIMIT) this._active.interactions.shift();
        return true;
    }

    _runPhase(record, phase) {
        if (!record || record !== this._active || record.status !== 'active') return false;
        const at = this.now();
        const lastTransportIntent = record.interactions.filter(({ type }) =>
            type === 'play-request' || type === 'pause' || type === 'pause-request').at(-1) ?? null;
        const playbackStarted = record.playbackStartedAt != null;
        const detail = {
            id: record.id,
            phase,
            reason: record.reason,
            fromIndex: record.fromIndex,
            toIndex: record.toIndex,
            selectionMode: record.selectionMode,
            selectionProvenance: record.selectionProvenance,
            requestedMode: record.requestedMode,
            mode: this.getMode(),
            autoplay: record.autoplay,
            playbackStarted,
            playing: playbackStarted && (!lastTransportIntent
                || lastTransportIntent.type === 'play-request'),
            outgoingMeasurement: record.outgoingMeasurement
                ? structuredClone(record.outgoingMeasurement) : null,
            at,
        };
        const result = this.performPhase(phase, detail) ?? null;
        record.phases.push({ phase, at, mode: detail.mode, result });
        return true;
    }

    _tryArrive(record) {
        if (!record || record !== this._active || record.status !== 'active') return false;
        const lastTransportIntent = record.interactions.filter(({ type }) =>
            type === 'play-request' || type === 'pause' || type === 'pause-request').at(-1) ?? null;
        const stopped = record.interactions.some(({ type }) => type === 'playback-error')
            || ['pause', 'pause-request'].includes(lastTransportIntent?.type);
        const deadline = record.requestedAt + MAXIMUM_ARRIVAL_WAIT_MS;
        if (record.autoplay && record.playbackStartedAt == null && !stopped && this.now() < deadline) {
            record.waitingForPlaybackAt ??= this.now();
            this._arrivalTimer = this.schedule(() => this._arrive(record), Math.max(0, deadline - this.now()));
            return false;
        }
        return this._arrive(record);
    }

    _arrive(record) {
        if (!record || record !== this._active || record.status !== 'active') return false;
        this._runPhase(record, 'arrive');
        record.incomingMeasurement = signalSnapshot(this.getSignal());
        record.arrivedAt = this.now();
        record.status = 'arrived';
        this._active = null;
        this._clearTimers();
        return true;
    }

    _clearTimers() {
        if (this._handoffTimer != null) this.cancelSchedule(this._handoffTimer);
        if (this._arrivalTimer != null) this.cancelSchedule(this._arrivalTimer);
        this._handoffTimer = null;
        this._arrivalTimer = null;
    }

    getInspection() {
        const copyRecord = (record) => ({
            ...record,
            phases: record.phases.map((phase) => ({ ...phase })),
            interactions: record.interactions.map((interaction) => ({ ...interaction })),
            outgoingMeasurement: record.outgoingMeasurement ? structuredClone(record.outgoingMeasurement) : null,
            incomingMeasurement: record.incomingMeasurement ? structuredClone(record.incomingMeasurement) : null,
            selectionProvenance: record.selectionProvenance ? structuredClone(record.selectionProvenance) : null,
        });
        return {
            active: this._active ? copyRecord(this._active) : null,
            history: this._history.map(copyRecord),
            limits: {
                history: HISTORY_LIMIT,
                interactions: INTERACTION_LIMIT,
                scheduledTimers: 2,
                handoffDelayMs: HANDOFF_DELAY_MS,
                arrivalDelayMs: ARRIVAL_DELAY_MS,
                maximumArrivalWaitMs: MAXIMUM_ARRIVAL_WAIT_MS,
            },
        };
    }

    reset() {
        this._clearTimers();
        this._active = null;
        this._history = [];
    }

    dispose() { this.reset(); }
}
