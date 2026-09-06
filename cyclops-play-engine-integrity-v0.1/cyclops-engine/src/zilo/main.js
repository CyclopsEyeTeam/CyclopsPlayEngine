// ZiloPlayer's shipping composition starts from the original DrawPlayer
// product surface. Product/library behaviour remains here. The recovered
// DrawPlayer source owns the visible centre display while the proven Cyclops
// adapter continues to own Zilo's authored mode semantics during migration.

import { ZiloCyclopsDisplay, ZILO_LOGICAL_DISPLAY } from './ZiloCyclopsDisplay.js?v=workshop-hoist-v1-1';
import { ZiloAmbientSurroundReceptor } from './ZiloAmbientSurroundReceptor.js?v=ambient-surround-v1';
import { DrawPlayerSourceDisplay } from './drawplayer-source/DrawPlayerDisplay.js?v=drawplayer-migration-pass-6-1';
import { ZiloShuffle } from './ZiloShuffle.js?v=session-flow-v1';
import { ZiloLibrary } from './ZiloLibrary.js?v=1';
import { ZiloTrackTransitionPerformance } from './ZiloTrackTransitionPerformance.js?v=environmental-memory-v1';
import { ZiloVibeContinuityMemory } from './ZiloVibeContinuityMemory.js?v=durable-memory-v1';
import { ZiloTrackIdentity } from './ZiloTrackIdentity.js?v=track-identity-v1';
import {
    ZiloProductMemory,
    durableTrackDescriptor,
} from './ZiloProductMemory.js?v=durable-memory-v1';
import { serializeWorld } from '../content/MapSerializer.js?v=production-authoring-2';

const SESSION_HISTORY_LIMIT = 30;
const SESSION_EXPRESSION_INTERVAL_SECONDS = 20;
const TRACK_ARRIVAL_HISTORY_LIMIT = 24;
const TRACK_ARRIVAL_PHASE_LIMIT = 16;
const TRACK_ARRIVAL_FINAL_STATES = new Set(['completed', 'skipped', 'replaced']);

export const MODE = Object.freeze({
    fair: Object.freeze({
        title: 'FAIR SHUFFLE',
        description: 'Maintains a play count for every track and chooses from the least-played pool.',
        metric: 'PLAY BALANCE',
        phrase: 'MECHANISM IN BALANCE',
        enterEvent: 'fair.flow',
        pulseEvent: 'fair.pulse',
    }),
    random: Object.freeze({
        title: 'RANDOM SHUFFLE',
        description: 'Chooses honestly at random while avoiding only an immediate repeat.',
        metric: 'TRAVERSAL',
        phrase: 'TRAVERSAL TURNS',
        enterEvent: 'random.turn',
        pulseEvent: 'random.reform',
    }),
    vibe: Object.freeze({
        title: 'VIBE SHUFFLE',
        description: 'Uses only observed listening continuity. With little evidence, it stays honest and follows the library.',
        metric: 'CONTINUITY',
        phrase: 'THE EYE IS LISTENING',
        enterEvent: 'eye.open',
        pulseEvent: null,
    }),
});

const MODES = new Set(Object.keys(MODE));
const PRESENTATIONS = new Set(['clean', 'depth', 'ambient']);

const byId = (id) => document.getElementById(id);
const ui = Object.fromEntries([
    'ziloShell', 'fileInput', 'folderInput', 'trackList', 'searchInput',
    'dropZone', 'dropStatus', 'addMusicTop', 'addFolderTop', 'engineLabel',
    'displayToggle', 'displayUnit', 'visualCanvas', 'drawOptionsToggle',
    'drawOptions', 'fullscreenButton', 'displayPhrase', 'title', 'artist',
    'heartButton', 'elapsed', 'seek', 'duration', 'previous', 'play', 'next',
    'volume', 'volumeValue', 'playbackStatus', 'engineMetric', 'metricValue',
    'metricBar', 'engineDescription', 'clearHistory', 'historyList', 'audio',
    'sessionFlow', 'sessionRecent', 'sessionRecentMeta', 'sessionNow',
    'sessionNowMeta', 'sessionNext', 'sessionNextMeta',
].map((id) => [id, byId(id)]));

function clampUnit(value) {
    const number = Number(value);
    return Math.max(0, Math.min(1, Number.isFinite(number) ? number : 0));
}

function formatTime(value) {
    if (!Number.isFinite(value) || value < 0) return '0:00';
    return `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, '0')}`;
}

const productMemory = new ZiloProductMemory({ storage: localStorage });
const durableProductState = productMemory.load();
const preferences = durableProductState.preferences;
const library = new ZiloLibrary();
const shuffle = new ZiloShuffle();
const vibeMemory = new ZiloVibeContinuityMemory();
vibeMemory.importDurableState(durableProductState.vibe);
const rememberedTracks = new Map(durableProductState.tracks.map((track) => [track.key, track]));
const durableFairCounts = new Map(durableProductState.fair.playCounts.map(({ key, count }) => [key, count]));
const semanticCanvas = document.createElement('canvas');
semanticCanvas.width = ZILO_LOGICAL_DISPLAY.width;
semanticCanvas.height = ZILO_LOGICAL_DISPLAY.height;
const drawplayerReference = new URLSearchParams(location.search).get('drawplayerReference');
const historicalCeilingStarsReference = drawplayerReference === 'ceiling-stars';
const historicalHorizonBridgeReference = drawplayerReference === 'horizon-bridge';
const historicalAmbientFloorReference = drawplayerReference === 'ambient-floor';
const historicalEdgeVibranceReference = drawplayerReference === 'edge-vibrance';
const historicalSideAmbienceReference = drawplayerReference === 'side-ambience';
const historicalPassiveAtmosphereReference = drawplayerReference === 'passive-atmosphere';
const display = new ZiloCyclopsDisplay(semanticCanvas, (mode) => setEngine(mode), {
    compositionOutput: true,
    withholdCeilingPoints: historicalCeilingStarsReference,
    withholdHorizonBridge: historicalHorizonBridgeReference,
    withholdAmbientFloor: historicalAmbientFloorReference,
    withholdEdgeVibrance: historicalEdgeVibranceReference,
    withholdSideAmbience: historicalSideAmbienceReference,
    withholdPassiveAtmosphere: historicalPassiveAtmosphereReference,
});
const ambientSurround = new ZiloAmbientSurroundReceptor(ui.displayUnit);
const sourceDisplay = DrawPlayerSourceDisplay;
sourceDisplay.setMechanismCanvas(semanticCanvas);
sourceDisplay.setLogicalPointerListener((sample) => display.presentDirectPresence(sample));
display.setAudioExpressionSource(() => sourceDisplay.audioExpression());
display.setAmbientSurroundReceiver((descriptor) => ambientSurround.receive(descriptor));
const state = {
    tracks: library.tracks,
    current: -1,
    engine: preferences.mode,
    presentation: preferences.presentation,
    display: preferences.display,
    likes: new Set(durableProductState.likes),
    history: durableProductState.history,
    playbackError: null,
    playRecordedForLoad: false,
    expressionBucket: -1,
    pendingPlayback: null,
    lastVibeDecision: null,
    nextHistoryId: durableProductState.history.reduce((maximum, entry) => {
        const match = /zilo-session-play-(\d+)$/.exec(entry.id ?? '');
        return Math.max(maximum, match ? Number(match[1]) + 1 : 1);
    }, 1),
    memory: {
        rememberedTracks,
        fairPlayCounts: durableFairCounts,
        lastTrackKey: durableProductState.lastTrackKey,
        loadStatus: productMemory.getInspection().status,
    },
    trackArrival: {
        active: null,
        history: [],
        currentState: 'empty',
        nextId: 1,
    },
    session: {
        status: 'ready',
        startedAt: null,
        lastActivityAt: null,
        activeHistoryId: null,
        plays: 0,
        completions: 0,
        skips: 0,
    },
};

function trackIdentityEvidence(track) {
    const evidence = vibeMemory.exportDurableState().tracks.find(({ key }) => key === track?.key) ?? null;
    return evidence ? {
        starts: evidence.starts,
        completions: evidence.completions,
        skips: evidence.skips,
        liked: evidence.liked,
        audioSignature: evidence.audioSignature ? { ...evidence.audioSignature } : null,
    } : { audioSignature: { samples: 0, overall: 0, low: 0, mid: 0, high: 0 } };
}

const trackIdentity = new ZiloTrackIdentity({
    present: (identity, detail) => display.presentTrackIdentity(identity, detail),
});

const transitionPerformance = new ZiloTrackTransitionPerformance({
    getMode: () => state.engine,
    getSignal: () => sourceDisplay.audioExpression(),
    performPhase: (phase, detail) => {
        const phaseDetail = { ...detail };
        sourceDisplay.signal(`track:transition-${phase}`, phaseDetail);
        let environmentalTrace = null;
        if (phase === 'settle') {
            environmentalTrace = display.leaveEnvironmentalTrace({
                identity: trackIdentity.getInspection().current,
                signal: phaseDetail.outgoingMeasurement,
                genuinePlayback: state.playRecordedForLoad,
            }, { ...phaseDetail, transitionId: phaseDetail.id, cause: 'track-transition' });
            trackIdentity.settle({ ...phaseDetail, transitionId: phaseDetail.id, cause: 'track-transition' });
        }
        const result = display.performTrackTransitionPhase(phase, phaseDetail);
        if (phase === 'arrive') trackIdentity.arrive({ ...phaseDetail, transitionId: phaseDetail.id, cause: 'track-transition' });
        return environmentalTrace ? {
            ...result,
            environmentalTrace: {
                presented: environmentalTrace.presented,
                reason: environmentalTrace.reason ?? null,
                traceId: environmentalTrace.traceId ?? null,
                responseName: environmentalTrace.responseName ?? null,
                durationMs: environmentalTrace.durationMs ?? null,
            },
        } : result;
    },
});

function currentTrack() {
    return state.tracks[state.current] ?? null;
}

function selectionLabel(reason = 'direct', selectionMode = null) {
    if (reason === 'natural-completion' && MODES.has(selectionMode)) return selectionMode.toUpperCase();
    return ({ direct: 'DIRECT', next: 'NEXT', previous: 'PREVIOUS' })[reason] ?? 'PLAYED';
}

function measuredAudioSnapshot() {
    const signal = sourceDisplay.audioExpression();
    return {
        schema: signal?.schema ?? null,
        pathId: signal?.pathId ?? null,
        sequence: Number.isInteger(signal?.sequence) ? signal.sequence : -1,
        active: Boolean(signal?.active),
        measuredAt: Number.isFinite(signal?.measuredAt) ? signal.measuredAt : null,
        smoothed: signal?.smoothed ? {
            overall: clampUnit(signal.smoothed.overall),
            low: clampUnit(signal.smoothed.low),
            mid: clampUnit(signal.smoothed.mid),
            high: clampUnit(signal.smoothed.high),
        } : { overall: 0, low: 0, mid: 0, high: 0 },
    };
}

function trackEvidenceSnapshot(track) {
    const evidence = vibeMemory.getInspection().trackEvidence.find(({ key }) => key === track?.key) ?? null;
    const starts = evidence?.starts ?? 0;
    const samples = evidence?.audioSignature?.samples ?? 0;
    return {
        status: starts > 0 || samples > 0 ? 'known-through-listening' : 'insufficient-evidence',
        starts,
        completions: evidence?.completions ?? 0,
        skips: evidence?.skips ?? 0,
        liked: Boolean(evidence?.liked),
        measuredSamples: samples,
    };
}

function syncTrackArrivalUi() {
    const phase = state.current < 0 ? 'empty' : state.trackArrival.currentState;
    ui.ziloShell.dataset.trackState = phase;
    ui.displayUnit.dataset.trackArrival = phase;
    ui.title.closest('.now-playing')?.setAttribute('data-track-state', phase);
}

function presentationSummary(result) {
    if (!result) return null;
    return {
        fired: Boolean(result.fired),
        event: result.event ?? null,
        impulseId: result.impulseId ?? null,
        receivers: (result.receivers ?? []).map(({ domain, receiverId, responseProfileId, accepted }) => ({
            domain, receiverId, responseProfileId, accepted,
        })),
    };
}

function recordTrackArrivalState(phase, detail = {}) {
    const record = state.trackArrival.active;
    if (!record || record.index !== state.current) return null;
    const track = currentTrack();
    const at = Date.now();
    const evidence = trackEvidenceSnapshot(track);
    const measurement = phase === 'playing' ? measuredAudioSnapshot() : null;
    const sourceEvent = ({
        selected: 'track:selected',
        loaded: 'track:loaded',
        playing: 'playback:playing',
        paused: 'playback:paused',
        completed: 'playback:ended',
        skipped: 'track:skipped',
    })[phase] ?? null;
    if (sourceEvent) sourceDisplay.signal(sourceEvent, {
        arrivalId: record.id,
        trackIndex: record.index,
        reason: record.reason,
        selectionMode: record.selectionMode,
    });
    const presentation = !['selected', 'loaded', 'playing'].includes(phase) || !state.display
        ? null
        : display.presentTrackArrival(phase, {
            id: record.id,
            trackIndex: record.index,
            reason: record.reason,
            selectionMode: record.selectionMode,
            transitionId: record.transitionId,
            vibeDecisionId: record.vibeDecisionId,
            evidenceStatus: record.evidenceBefore.status,
            historyId: detail.historyId ?? record.historyId ?? null,
        });
    record.state = phase;
    record.updatedAt = at;
    record.historyId = detail.historyId ?? record.historyId ?? null;
    record.evidenceAfter = evidence;
    if (measurement) record.measuredExpression = measurement;
    record.phases.push({
        phase,
        at,
        evidenceStatus: evidence.status,
        sourceEvent,
        presentation: presentationSummary(presentation),
    });
    if (record.phases.length > TRACK_ARRIVAL_PHASE_LIMIT) record.phases.shift();
    state.trackArrival.currentState = phase;
    if (TRACK_ARRIVAL_FINAL_STATES.has(phase)) {
        record.outcome = phase;
        record.outcomeReason = detail.reason ?? null;
        record.endedAt = at;
        state.trackArrival.history.push(record);
        if (state.trackArrival.history.length > TRACK_ARRIVAL_HISTORY_LIMIT) state.trackArrival.history.shift();
        state.trackArrival.active = null;
    }
    syncTrackArrivalUi();
    renderTracks();
    return record;
}

function beginTrackArrival(track, index, detail = {}) {
    if (state.trackArrival.active) {
        recordTrackArrivalState('replaced', { reason: 'new-selection' });
    }
    state.current = index;
    const at = Date.now();
    const record = {
        id: `zilo-track-arrival-${state.trackArrival.nextId++}`,
        index,
        key: track.key,
        title: track.title,
        reason: detail.reason ?? 'direct',
        selectionMode: detail.selectionMode ?? null,
        selection: selectionLabel(detail.reason, detail.selectionMode),
        transitionId: detail.transitionId ?? null,
        vibeDecisionId: detail.vibeDecisionId ?? null,
        selectedAt: at,
        updatedAt: at,
        endedAt: null,
        state: 'selected',
        outcome: null,
        outcomeReason: null,
        historyId: null,
        evidenceBefore: trackEvidenceSnapshot(track),
        evidenceAfter: null,
        measuredExpression: null,
        phases: [],
    };
    state.trackArrival.active = record;
    state.trackArrival.currentState = 'selected';
    sourceDisplay.setTrackIndex(index);
    recordTrackArrivalState('selected');
    return record;
}

function recordCurrentTrackMeasurement() {
    const record = state.trackArrival.active;
    if (!record || record.index !== state.current || !['playing', 'paused'].includes(record.state)) return false;
    const measurement = measuredAudioSnapshot();
    if (!measurement.active || measurement.sequence < 0) return false;
    record.measuredExpression = measurement;
    record.evidenceAfter = trackEvidenceSnapshot(currentTrack());
    return true;
}

function getTrackArrivalInspection() {
    const active = state.trackArrival.active;
    const currentState = state.current < 0 ? 'empty' : state.trackArrival.currentState;
    const libraryItems = state.tracks.map((track, index) => ({
        index,
        key: track.key,
        title: track.title,
        available: true,
        selected: index === state.current,
        state: index === state.current ? currentState : 'available',
        evidence: trackEvidenceSnapshot(track),
    }));
    const sourceInspection = sourceDisplay.inspection();
    return {
        schema: 'ZILO_LIBRARY_TRACK_ARRIVAL_V1',
        currentState,
        currentTrackIndex: state.current,
        active: active ? structuredClone(active) : null,
        history: structuredClone(state.trackArrival.history),
        library: libraryItems,
        sourceDisplay: {
            trackIndex: sourceInspection.trackIndex,
            event: sourceInspection.event,
            playback: sourceInspection.playback,
        },
        measuredExpression: active?.measuredExpression ? structuredClone(active.measuredExpression) : null,
        presentationEvents: display.observation.getRecent().filter(({ type }) => type === 'track-arrival.phase'),
        persistence: 'session-only product state; never authored MapData',
        limits: {
            history: TRACK_ARRIVAL_HISTORY_LIMIT,
            phasesPerArrival: TRACK_ARRIVAL_PHASE_LIMIT,
            observation: 24,
        },
    };
}

function activeHistoryEntry() {
    return state.history.find(({ id }) => id === state.session.activeHistoryId) ?? null;
}

function possibleNext() {
    if (!state.tracks.length || state.current < 0) {
        return { kind: 'none', label: 'No track yet', detail: 'Add local music', committed: false, indices: [] };
    }
    if (state.tracks.length === 1) {
        return { kind: 'single', label: 'Only track', detail: 'No traversal needed', committed: false, indices: [0] };
    }
    if (state.engine === 'random') {
        return { kind: 'chance', label: 'Chosen at traversal', detail: 'RANDOM has not committed', committed: false, indices: [] };
    }
    if (state.engine === 'fair') {
        const preview = shuffle.preview('fair', state.tracks.length, state.current);
        if (preview.indices.length === 1) {
            return {
                kind: 'eligible',
                label: state.tracks[preview.indices[0]]?.title ?? 'Balanced choice',
                detail: 'FAIR eligible',
                committed: false,
                indices: preview.indices.slice(),
            };
        }
        return {
            kind: 'eligible-pool',
            label: `${preview.indices.length} balanced choices`,
            detail: 'FAIR eligibility, not a queue',
            committed: false,
            indices: preview.indices.slice(),
        };
    }
    const preview = vibeMemory.preview(state.tracks, state.current);
    if (!preview.presentable) {
        return {
            kind: 'insufficient-evidence',
            label: 'Continuity not established',
            detail: 'VIBE has no likely track yet',
            committed: false,
            indices: [],
            confidence: preview.confidence,
        };
    }
    return {
        kind: 'continuity-candidate',
        label: preview.winner.title,
        detail: `${preview.confidence.toUpperCase()} observed continuity`,
        committed: false,
        indices: [preview.winner.index],
        confidence: preview.confidence,
    };
}

function renderSessionFlow() {
    if (!ui.sessionFlow) return;
    const active = activeHistoryEntry();
    const recent = [...state.history].reverse().find((entry) => entry.id !== active?.id && entry.outcome);
    const track = currentTrack();
    const next = possibleNext();
    ui.sessionFlow.dataset.status = state.session.status;
    ui.sessionRecent.textContent = recent?.title ?? 'Session beginning';
    ui.sessionRecentMeta.textContent = recent
        ? `${recent.outcome.toUpperCase()} · ${recent.selection}`
        : 'Nothing behind you yet';
    ui.sessionNow.textContent = track?.title ?? 'Room quiet';
    ui.sessionNowMeta.textContent = active
        ? `${active.status.toUpperCase()} · ${active.selection}`
        : track ? 'READY' : 'WAITING';
    ui.sessionNext.textContent = next.label;
    ui.sessionNextMeta.textContent = next.detail;
    ui.sessionNext.title = next.indices.map((index) => state.tracks[index]?.title).filter(Boolean).join(' · ');
}

function markSessionActivity(status = state.session.status) {
    state.session.status = status;
    state.session.lastActivityAt = Date.now();
}

function markCurrentHistoryStatus(status) {
    const entry = activeHistoryEntry();
    if (entry && !entry.outcome) entry.status = status;
    markSessionActivity(status === 'playing' ? 'active' : status);
    renderHistory();
    renderSessionFlow();
    scheduleDurableMemorySave(250);
    return entry;
}

function finishCurrentHistory(outcome, detail = {}) {
    const entry = activeHistoryEntry();
    if (!entry || entry.outcome) return null;
    entry.status = outcome;
    entry.outcome = outcome;
    entry.endedAt = Date.now();
    entry.outcomeReason = detail.reason ?? null;
    if (outcome === 'completed') state.session.completions++;
    if (outcome === 'skipped') state.session.skips++;
    state.session.activeHistoryId = null;
    markSessionActivity('settled');
    renderHistory();
    renderSessionFlow();
    saveDurableMemory();
    return entry;
}

function getSessionInspection() {
    return {
        status: state.session.status,
        startedAt: state.session.startedAt,
        lastActivityAt: state.session.lastActivityAt,
        activeHistoryId: state.session.activeHistoryId,
        plays: state.session.plays,
        completions: state.session.completions,
        skips: state.session.skips,
        history: structuredClone(state.history),
        possibleNext: structuredClone(possibleNext()),
        expressionCadenceSeconds: SESSION_EXPRESSION_INTERVAL_SECONDS,
        persistence: {
            durableProductMemory: ['bounded playback history', 'likes', 'FAIR counts by track identity', 'factual VIBE evidence'],
            runtimeSession: ['current media access', 'active playback', 'Previous stack', 'selection decisions'],
            durablePreferences: ['mode', 'presentation', 'volume', 'display enabled'],
            sourceDisplayVisualCache: 'separate source-owned localStorage; not session history or VIBE evidence',
            objectUrlsPersisted: false,
        },
        limits: { history: SESSION_HISTORY_LIMIT },
    };
}

let durableSaveTimer = null;

function rememberCurrentLibrary() {
    for (const track of state.tracks) {
        const descriptor = durableTrackDescriptor(track);
        if (descriptor) state.memory.rememberedTracks.set(descriptor.key, descriptor);
    }
}

function durableMemorySnapshot() {
    rememberCurrentLibrary();
    state.tracks.forEach((track, index) => {
        const count = shuffle.playCounts.get(index);
        if (Number.isFinite(count)) state.memory.fairPlayCounts.set(track.key, Math.max(0, Math.floor(count)));
    });
    return {
        preferences: {
            mode: state.engine,
            presentation: state.presentation,
            volume: clampUnit(ui.volume.value),
            display: state.display,
        },
        tracks: [...state.memory.rememberedTracks.values()],
        likes: [...state.likes],
        history: state.history,
        fair: {
            playCounts: [...state.memory.fairPlayCounts].map(([key, count]) => ({ key, count })),
        },
        vibe: vibeMemory.exportDurableState(),
        lastTrackKey: state.memory.lastTrackKey,
    };
}

function saveDurableMemory() {
    if (durableSaveTimer != null) {
        clearTimeout(durableSaveTimer);
        durableSaveTimer = null;
    }
    return productMemory.save(durableMemorySnapshot());
}

function scheduleDurableMemorySave(delayMs = 1200) {
    if (durableSaveTimer != null) return false;
    durableSaveTimer = setTimeout(() => {
        durableSaveTimer = null;
        productMemory.save(durableMemorySnapshot());
    }, Math.max(0, delayMs));
    return true;
}

function getDurableMemoryInspection() {
    const memory = productMemory.snapshot();
    const availableKeys = new Set(state.tracks.map(({ key }) => key));
    const lastTrack = memory.tracks.find(({ key }) => key === state.memory.lastTrackKey) ?? null;
    return {
        ...productMemory.getInspection(),
        loadStatus: state.memory.loadStatus,
        currentMediaAccess: state.tracks.length,
        unavailableRememberedTracks: memory.tracks.filter(({ key }) => !availableKeys.has(key)).length,
        lastTrack: lastTrack ? {
            key: lastTrack.key,
            title: lastTrack.title,
            available: availableKeys.has(lastTrack.key),
        } : null,
        media: {
            authority: 'current browser File objects and their live object URLs',
            objectUrlsPersisted: false,
            fileHandlesPersisted: false,
            playbackPositionPersisted: false,
        },
        transient: [
            'audio magnitude', 'audio element state', 'track transition', 'Manaic impulses',
            'Eye semantic winners', 'pointer presence', 'particles', 'runtime presentation',
        ],
        mapDataIsolation: 'durable product memory never enters authored Cyclops World/MapData',
    };
}

function presentDormantMemory() {
    if (state.tracks.length || !state.memory.rememberedTracks.size) return false;
    const remembered = state.memory.rememberedTracks.get(state.memory.lastTrackKey)
        ?? [...state.memory.rememberedTracks.values()].at(-1);
    ui.ziloShell.dataset.memoryState = 'awaiting-media';
    ui.title.textContent = remembered?.title ?? 'Re-add your music';
    ui.artist.textContent = 'Listening memory available · local files required';
    ui.dropStatus.textContent = `Zilo remembers ${state.memory.rememberedTracks.size} track${state.memory.rememberedTracks.size === 1 ? '' : 's'} · re-add local music to reconnect`;
    setPlayerStatus('Previous listening is remembered. Re-add local music before playback.');
    return true;
}

function savePreferences() {
    const volume = clampUnit(ui.volume.value);
    ui.audio.volume = volume;
    return saveDurableMemory();
}

function setPlayerStatus(message, { error = false } = {}) {
    state.playbackError = error ? message : null;
    ui.playbackStatus.textContent = message;
    ui.playbackStatus.classList.toggle('player-status-error', error);
}

window.addEventListener('zilo:source-display-status', (event) => {
    const { message, error = false } = event.detail ?? {};
    if (message) setPlayerStatus(message, { error });
});

function setPlaybackVolume(value = ui.volume.value) {
    const level = clampUnit(value);
    ui.audio.volume = level;
    ui.volume.value = String(level);
    ui.volumeValue.textContent = `${Math.round(level * 100)}%`;
    ui.volume.setAttribute('aria-valuetext', `${Math.round(level * 100)} percent`);
    savePreferences();
    return level;
}

function renderTracks() {
    ui.trackList.replaceChildren();
    const matches = library.search(ui.searchInput.value);
    if (!matches.length) return;
    for (const { track, index } of matches) {
        const isCurrent = index === state.current;
        const trackState = isCurrent ? state.trackArrival.currentState : 'available';
        const evidence = trackEvidenceSnapshot(track);
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `track ${isCurrent ? 'current' : ''}`;
        button.dataset.trackIndex = String(index);
        button.dataset.trackState = trackState;
        button.dataset.listeningEvidence = evidence.status;
        button.setAttribute('aria-current', isCurrent ? 'true' : 'false');

        const number = document.createElement('span');
        number.className = 'track-index';
        number.textContent = String(index + 1).padStart(2, '0');

        const copy = document.createElement('span');
        const title = document.createElement('strong');
        title.textContent = track.title;
        const detail = document.createElement('small');
        detail.className = 'track-folder';
        detail.textContent = track.folder ? `${track.artist} · ${track.folder}` : track.artist;
        copy.append(title, detail);

        const duration = document.createElement('span');
        duration.className = 'track-duration';
        duration.textContent = track.duration ? formatTime(track.duration) : track.file.name.split('.').at(-1)?.toUpperCase() || 'AUDIO';

        button.append(number, copy, duration);
        button.addEventListener('click', () => loadTrack(index, true));
        ui.trackList.append(button);
    }
}

function renderHistory() {
    ui.historyList.replaceChildren();
    if (!state.history.length) {
        const empty = document.createElement('li');
        empty.className = 'empty-history';
        empty.textContent = 'Nothing played yet';
        ui.historyList.append(empty);
        return;
    }
    for (const entry of state.history.slice(-12).reverse()) {
        const item = document.createElement('li');
        item.className = `history-entry history-${entry.status}`;
        item.dataset.outcome = entry.outcome ?? '';
        item.dataset.selection = entry.selection;
        const title = document.createElement('span');
        title.textContent = entry.title;
        const detail = document.createElement('small');
        detail.textContent = `${entry.status.toUpperCase()} · ${entry.selection}`;
        item.title = `${entry.artist} · ${detail.textContent}`;
        item.append(title, detail);
        ui.historyList.append(item);
    }
}

function renderLike() {
    const track = currentTrack();
    const liked = Boolean(track && state.likes.has(track.key));
    ui.heartButton.textContent = liked ? '♥' : '♡';
    ui.heartButton.classList.toggle('liked', liked);
    ui.heartButton.setAttribute('aria-label', liked ? 'Unlike track' : 'Like track');
    ui.heartButton.disabled = !track;
}

function updateMetric() {
    let value = 100;
    let label = '100%';
    if (state.engine === 'fair' && state.tracks.length) {
        const counts = state.tracks.map((_, index) => shuffle.playCounts.get(index) ?? 0);
        const maximum = Math.max(...counts);
        const minimum = Math.min(...counts);
        value = maximum ? Math.round(100 - ((maximum - minimum) / maximum) * 100) : 100;
        label = `${value}%`;
    } else if (state.engine === 'random') {
        value = 72;
        label = 'UNBOUND';
    } else if (state.engine === 'vibe') {
        const confidence = state.lastVibeDecision?.confidence ?? null;
        value = confidence === 'established' ? 84 : confidence === 'weak' ? 56 : 24;
        label = confidence === 'established' ? 'CONTINUITY' : confidence === 'weak' ? 'OBSERVED' : 'LEARNING';
    }
    ui.metricValue.textContent = label;
    ui.metricBar.style.width = `${value}%`;
    ui.engineDescription.textContent = state.engine === 'vibe' && state.lastVibeDecision
        ? state.lastVibeDecision.summary
        : MODE[state.engine].description;
}

function addFiles(files) {
    const knownBefore = new Set(state.memory.rememberedTracks.keys());
    const result = library.add(files);
    for (const track of result.added) {
        const descriptor = durableTrackDescriptor(track);
        if (descriptor) state.memory.rememberedTracks.set(track.key, descriptor);
    }
    state.tracks.forEach((track, index) => {
        const durableCount = state.memory.fairPlayCounts.get(track.key) ?? 0;
        if (durableCount > 0) shuffle.playCounts.set(index, durableCount);
        else shuffle.playCounts.delete(index);
    });
    const reconnected = result.added.filter(({ key }) => knownBefore.has(key));
    if (result.added.length && state.current < 0) {
        const rememberedIndex = state.tracks.findIndex(({ key }) => key === state.memory.lastTrackKey);
        loadTrack(rememberedIndex >= 0 ? rememberedIndex : 0, false, {
            reason: rememberedIndex >= 0 ? 'resume-reconnect' : 'direct',
        });
    }
    renderTracks();
    renderSessionFlow();
    const added = `${result.added.length} track${result.added.length === 1 ? '' : 's'} added`;
    const duplicates = result.duplicates
        ? ` · ${result.duplicates} duplicate${result.duplicates === 1 ? '' : 's'} skipped`
        : '';
    if (result.added.length) {
        const reconnection = reconnected.length
            ? ` · ${reconnected.length} remembered track${reconnected.length === 1 ? '' : 's'} reconnected`
            : '';
        ui.ziloShell.dataset.memoryState = reconnected.length ? 'reconnected' : 'media-available';
        ui.dropStatus.textContent = `${added}${duplicates}${reconnection} · files stay on this device`;
        setPlayerStatus(reconnected.length
            ? `${reconnected.length} remembered track${reconnected.length === 1 ? '' : 's'} reconnected. Press play when ready.`
            : `${added}${duplicates}.`);
    } else if (result.duplicates) {
        ui.dropStatus.textContent = `${result.duplicates} duplicate track${result.duplicates === 1 ? '' : 's'} already in the library`;
        setPlayerStatus(ui.dropStatus.textContent);
    } else {
        setPlayerStatus('No supported local audio files were found.', { error: true });
    }
    updateMetric();
    saveDurableMemory();
    return result;
}

function loadTrack(index, autoplay = false, { reason = 'direct', selectionMode = null, vibeDecision = null } = {}) {
    const track = state.tracks[index];
    if (!track) return false;
    const fromIndex = state.current;
    const outgoing = currentTrack();
    if (outgoing) {
        const departure = vibeMemory.noteDeparture({
            track: outgoing,
            index: fromIndex,
            reason,
            currentTime: ui.audio.currentTime,
            duration: ui.audio.duration,
        });
        if (departure) {
            const historyEntry = finishCurrentHistory('skipped', { reason });
            recordTrackArrivalState('skipped', { reason, historyId: historyEntry?.id ?? null });
        }
    }
    if (state.engine === 'vibe' && state.display && !vibeDecision) {
        // Direct/Previous requests replace any unfinished VIBE consideration.
        // The current real media condition remains authoritative; a stale
        // Eye acknowledgement is never allowed to leak into the new request.
        display.presentVibeAttention(ui.audio.paused ? 'idle' : 'listening', {
            cause: 'non-vibe-transition-request',
            reason,
            trackIndex: index,
        }, { replace: true });
    }
    trackIdentity.prepare(track, trackIdentityEvidence(track), {
        cause: 'track-selection',
        fromIndex,
        toIndex: index,
        reason,
        selectionMode,
    });
    const transitionId = transitionPerformance.request({
        reason,
        fromIndex,
        toIndex: index,
        selectionMode,
        selectionProvenance: vibeMemory.transitionProvenance(vibeDecision),
        autoplay,
    });
    state.playRecordedForLoad = false;
    state.expressionBucket = -1;
    state.pendingPlayback = {
        reason,
        selectionMode,
        transitionId,
        vibeDecisionId: vibeDecision?.id ?? null,
    };
    beginTrackArrival(track, index, {
        reason,
        selectionMode,
        transitionId,
        vibeDecisionId: vibeDecision?.id ?? null,
    });
    state.memory.lastTrackKey = track.key;
    markSessionActivity(autoplay ? 'transitioning' : 'ready');
    ui.audio.src = track.url;
    ui.audio.load();
    ui.title.textContent = track.title;
    ui.artist.textContent = track.folder ? `${track.artist} · ${track.folder}` : track.artist;
    ui.elapsed.textContent = '0:00';
    ui.duration.textContent = track.duration ? formatTime(track.duration) : '0:00';
    ui.seek.value = '0';
    recordTrackArrivalState('loaded');
    if (!transitionId) trackIdentity.arrive({ cause: 'track-loaded-without-handoff', toIndex: index, reason, selectionMode });
    if (transitionId) transitionPerformance.markLoaded(transitionId, index);
    renderTracks();
    renderLike();
    renderSessionFlow();
    setPlayerStatus(`Loaded ${track.title}.`);
    if (autoplay) void playCurrent();
    saveDurableMemory();
    return true;
}

function recordSuccessfulPlayback() {
    if (state.playRecordedForLoad || state.current < 0) return false;
    const track = currentTrack();
    state.playRecordedForLoad = true;
    shuffle.record(state.current);
    state.memory.fairPlayCounts.set(track.key, shuffle.playCounts.get(state.current) ?? 0);
    const pending = state.pendingPlayback ?? {};
    vibeMemory.notePlaybackStarted({
        track,
        index: state.current,
        reason: pending.reason ?? 'direct',
        selectionMode: pending.selectionMode ?? null,
    });
    state.pendingPlayback = null;
    const at = Date.now();
    const entry = {
        id: `zilo-session-play-${state.nextHistoryId++}`,
        index: state.current,
        key: track.key,
        title: track.title,
        artist: track.artist,
        engine: state.engine,
        reason: pending.reason ?? 'direct',
        selectionMode: pending.selectionMode ?? null,
        selection: selectionLabel(pending.reason, pending.selectionMode),
        transitionId: pending.transitionId ?? null,
        vibeDecisionId: pending.vibeDecisionId ?? null,
        startedAt: at,
        endedAt: null,
        status: 'playing',
        outcome: null,
    };
    state.history.push(entry);
    if (state.history.length > SESSION_HISTORY_LIMIT) state.history.splice(0, state.history.length - SESSION_HISTORY_LIMIT);
    state.session.startedAt ??= at;
    state.session.activeHistoryId = entry.id;
    state.session.plays++;
    markSessionActivity('active');
    renderHistory();
    renderSessionFlow();
    updateMetric();
    saveDurableMemory();
    return true;
}

function performPlaybackExpression() {
    if (!state.display) return { fired: false, reason: 'display-off' };
    ui.displayUnit.classList.remove('engaged');
    void ui.displayUnit.offsetWidth;
    ui.displayUnit.classList.add('engaged');
    sourceDisplay.signal('playback:pulse', { mode: state.engine, trackIndex: state.current });
    if (state.engine === 'vibe') {
        return display.performEyeSemantic('action:completed', {
            action: 'track-playback',
            trackIndex: state.current,
        });
    }
    return display.perform(MODE[state.engine].pulseEvent);
}

async function playCurrent() {
    if (state.current < 0 && state.tracks.length) loadTrack(0, false);
    if (!currentTrack() || !ui.audio.src) {
        setPlayerStatus('Add a track to begin playback.', { error: true });
        return false;
    }
    const requestedTrackIndex = state.current;
    const requestedTrackKey = currentTrack()?.key ?? null;
    transitionPerformance.noteInteraction('play-request', { trackIndex: requestedTrackIndex });
    try {
        await ui.audio.play();
        state.playbackError = null;
        setPlayerStatus(`Playing ${currentTrack().title}.`);
        return true;
    } catch (error) {
        const replacedByNewLoad = requestedTrackKey !== (currentTrack()?.key ?? null);
        if (error?.name === 'AbortError' || replacedByNewLoad) {
            transitionPerformance.noteInteraction('playback-cancelled', {
                trackIndex: requestedTrackIndex,
                replacementTrackIndex: state.current,
            });
            return false;
        }
        console.warn('ZiloPlayer could not start playback.', error);
        transitionPerformance.noteInteraction('playback-error', { trackIndex: state.current, name: error?.name ?? 'Error' });
        setPlayerStatus('Playback was blocked or this track could not be decoded.', { error: true });
        ui.play.textContent = '▶';
        ui.play.setAttribute('aria-label', 'Play');
        return false;
    }
}

function pause() {
    transitionPerformance.noteInteraction('pause-request', { trackIndex: state.current });
    ui.audio.pause();
    return true;
}

function next(autoplay = !ui.audio.paused, { reason = 'next', selectionMode = null } = {}) {
    let vibeDecision = null;
    if (state.engine === 'vibe' && state.display) {
        display.presentVibeAttention('considering', {
            cause: 'vibe-selection-request',
            reason,
            trackIndex: state.current,
        });
    }
    const index = state.engine === 'vibe'
        ? (vibeDecision = vibeMemory.select(state.tracks, state.current)).winner?.index ?? -1
        : shuffle.next(state.engine, state.tracks.length, state.current);
    if (index < 0) {
        setPlayerStatus('Add audio files before choosing a track.', { error: true });
        return -1;
    }
    if (vibeDecision) {
        state.lastVibeDecision = vibeDecision;
        sourceDisplay.signal('vibe:selection', {
            decisionId: vibeDecision.id,
            confidence: vibeDecision.confidence,
            selectedTrackIndex: index,
            fallbackReason: vibeDecision.fallbackReason,
        });
        display.presentVibeDecision(vibeDecision);
        updateMetric();
    }
    loadTrack(index, autoplay, { reason, selectionMode, vibeDecision });
    return index;
}

function previous(autoplay = !ui.audio.paused) {
    if (!state.tracks.length) {
        setPlayerStatus('Add audio files before choosing a track.', { error: true });
        return -1;
    }
    const previousIndex = shuffle.previous(state.current);
    const index = Number.isInteger(previousIndex) && previousIndex >= 0
        ? previousIndex
        : Math.max(0, state.current - 1);
    loadTrack(index, autoplay, { reason: 'previous' });
    return index;
}

function setEngine(name) {
    if (!MODES.has(name)) return false;
    state.engine = name;
    sourceDisplay.setMode(name);
    const definition = MODE[name];
    ui.engineLabel.textContent = definition.title;
    ui.engineMetric.textContent = definition.metric;
    ui.engineDescription.textContent = definition.description;
    for (const button of document.querySelectorAll('.engine-tab')) {
        const active = button.dataset.engine === name;
        button.classList.toggle('active', active);
        button.setAttribute('aria-selected', String(active));
    }
    if (state.display) {
        display.selectMode(name, definition.enterEvent, { cause: 'mode-change' });
        display.setPlaybackPresence(!ui.audio.paused && Boolean(currentTrack()), {
            cause: 'mode-change',
            trackIndex: state.current,
        });
        if (name === 'vibe') {
            display.presentVibeAttention(!ui.audio.paused && currentTrack() ? 'listening' : 'idle', {
                cause: 'mode-change',
                trackIndex: state.current,
            }, { replace: true });
        }
    }
    transitionPerformance.noteInteraction('mode-change', { mode: name });
    updateMetric();
    renderSessionFlow();
    savePreferences();
    return true;
}

function setPresentation(name) {
    if (!PRESENTATIONS.has(name)) return false;
    state.presentation = name;
    ui.displayUnit.dataset.presentation = name;
    ambientSurround.setPresentation(name);
    for (const button of document.querySelectorAll('[data-presentation]')) {
        const active = button.dataset.presentation === name;
        button.classList.toggle('active', active);
        button.setAttribute('aria-checked', String(active));
    }
    savePreferences();
    return true;
}

function setDisplayEnabled(enabled) {
    state.display = Boolean(enabled);
    ambientSurround.setEnabled(state.display);
    ui.displayToggle.textContent = `LOGICAL DISPLAY UNIT: ${state.display ? 'ON' : 'OFF'}`;
    ui.displayUnit.classList.toggle('display-off', !state.display);
    ui.visualCanvas.setAttribute('aria-hidden', String(!state.display));
    if (state.display) {
        sourceDisplay.start();
        display.start();
        display.selectMode(state.engine, MODE[state.engine].enterEvent, { cause: 'display-restart' });
        display.setPlaybackPresence(!ui.audio.paused && Boolean(currentTrack()), {
            cause: 'display-restart',
            trackIndex: state.current,
        });
        if (state.engine === 'vibe') {
            display.presentVibeAttention(!ui.audio.paused && currentTrack() ? 'listening' : 'idle', {
                cause: 'display-restart',
                trackIndex: state.current,
            }, { replace: true });
        }
        const track = currentTrack();
        if (track) {
            trackIdentity.prepare(track, trackIdentityEvidence(track), { cause: 'display-restart' });
            trackIdentity.arrive({ cause: 'display-restart', toIndex: state.current });
        }
    } else {
        trackIdentity.reset({ clearHistory: true, cause: 'display-stop' });
        transitionPerformance.reset();
        sourceDisplay.stop();
        display.stop();
    }
    savePreferences();
    return state.display;
}

function toggleDisplayOptions() {
    const expanded = ui.drawOptionsToggle.getAttribute('aria-expanded') !== 'true';
    ui.drawOptionsToggle.setAttribute('aria-expanded', String(expanded));
    ui.drawOptionsToggle.setAttribute('aria-label', expanded ? 'Hide display options' : 'Show display options');
    ui.drawOptionsToggle.textContent = expanded ? '×' : '•••';
    ui.drawOptions.hidden = !expanded;
    return expanded;
}

async function toggleFullscreen() {
    try {
        if (!document.fullscreenElement) await ui.displayUnit.requestFullscreen();
        else await document.exitFullscreen();
        return true;
    } catch {
        setPlayerStatus('Fullscreen is unavailable in this browser context.', { error: true });
        return false;
    }
}

function snapshotWorld() {
    return serializeWorld(display.world);
}

function enableKeyboardActivation(control, action) {
    control?.addEventListener('keydown', (event) => {
        if (event.repeat || (event.key !== 'Enter' && event.key !== ' ')) return;
        event.preventDefault();
        action();
    });
}

ui.fileInput.addEventListener('change', () => {
    addFiles(ui.fileInput.files);
    ui.fileInput.value = '';
});
ui.folderInput.addEventListener('change', () => {
    addFiles(ui.folderInput.files);
    ui.folderInput.value = '';
});
ui.addMusicTop.addEventListener('click', () => ui.fileInput.click());
ui.addFolderTop.addEventListener('click', () => ui.folderInput.click());
ui.searchInput.addEventListener('input', renderTracks);
ui.dropZone.addEventListener('click', () => ui.fileInput.click());
enableKeyboardActivation(ui.dropZone, () => ui.fileInput.click());
for (const control of document.querySelectorAll('.library-actions [role="button"]')) {
    enableKeyboardActivation(control, () => control.querySelector('input[type="file"]')?.click());
}
for (const eventName of ['dragenter', 'dragover']) {
    ui.dropZone.addEventListener(eventName, (event) => {
        event.preventDefault();
        ui.dropZone.classList.add('drag');
    });
}
for (const eventName of ['dragleave', 'drop']) {
    ui.dropZone.addEventListener(eventName, (event) => {
        event.preventDefault();
        ui.dropZone.classList.remove('drag');
    });
}
ui.dropZone.addEventListener('drop', (event) => addFiles(event.dataTransfer.files));

ui.play.addEventListener('click', () => ui.audio.paused ? void playCurrent() : pause());
ui.previous.addEventListener('click', () => previous());
ui.next.addEventListener('click', () => next());
ui.audio.addEventListener('play', () => {
    ui.play.textContent = 'Ⅱ';
    ui.play.setAttribute('aria-label', 'Pause');
});
ui.audio.addEventListener('playing', () => {
    const firstGenuinePlay = recordSuccessfulPlayback();
    recordTrackArrivalState('playing', { historyId: activeHistoryEntry()?.id ?? null });
    trackIdentity.refine(currentTrack(), trackIdentityEvidence(currentTrack()), { cause: 'genuine-playback' });
    transitionPerformance.markPlaybackStarted(state.current);
    display.setPlaybackPresence(true, { cause: 'playback-playing', trackIndex: state.current });
    if (state.engine === 'vibe') {
        display.presentVibeAttention('listening', {
            cause: 'playback-playing',
            trackIndex: state.current,
        });
    }
    if (firstGenuinePlay) performPlaybackExpression();
    else markCurrentHistoryStatus('playing');
    setPlayerStatus(`Playing ${currentTrack()?.title ?? 'local audio'}.`);
});
ui.audio.addEventListener('pause', () => {
    if (!ui.audio.ended && state.playRecordedForLoad) {
        recordTrackArrivalState('paused', { historyId: activeHistoryEntry()?.id ?? null });
    }
    display.setPlaybackPresence(false, { cause: 'playback-paused', trackIndex: state.current });
    if (state.engine === 'vibe') {
        display.presentVibeAttention('idle', {
            cause: 'playback-paused',
            trackIndex: state.current,
        }, { replace: true });
    }
    transitionPerformance.noteInteraction('pause', { trackIndex: state.current });
    ui.play.textContent = '▶';
    ui.play.setAttribute('aria-label', 'Play');
    if (!ui.audio.ended) markCurrentHistoryStatus('paused');
    if (!ui.audio.ended && currentTrack()) setPlayerStatus(`Paused ${currentTrack().title}.`);
});
ui.audio.addEventListener('ended', () => {
    display.setPlaybackPresence(false, { cause: 'playback-ended', trackIndex: state.current });
    const track = currentTrack();
    if (track) {
        vibeMemory.noteProgress({ track, index: state.current, currentTime: ui.audio.duration, duration: ui.audio.duration, signal: sourceDisplay.audioExpression() });
        vibeMemory.noteCompleted({ track, index: state.current });
        const historyEntry = finishCurrentHistory('completed', { reason: 'natural-completion' });
        recordTrackArrivalState('completed', {
            reason: 'natural-completion',
            historyId: historyEntry?.id ?? null,
        });
        saveDurableMemory();
    }
    if (state.tracks.length > 1) next(true, { reason: 'natural-completion', selectionMode: state.engine });
    else {
        if (state.engine === 'vibe') {
            display.presentVibeAttention('idle', {
                cause: 'playback-ended',
                trackIndex: state.current,
            }, { replace: true });
        }
        ui.audio.currentTime = 0;
        ui.seek.value = '0';
        ui.elapsed.textContent = '0:00';
        markSessionActivity('settled');
        renderSessionFlow();
    }
});
ui.audio.addEventListener('timeupdate', () => {
    const duration = Number.isFinite(ui.audio.duration) ? ui.audio.duration : 0;
    const track = currentTrack();
    const evidenceChanged = track ? vibeMemory.noteProgress({
        track, index: state.current, currentTime: ui.audio.currentTime, duration,
        signal: sourceDisplay.audioExpression(),
    }) : false;
    if (evidenceChanged) scheduleDurableMemorySave();
    if (evidenceChanged) trackIdentity.refine(track, trackIdentityEvidence(track), { cause: 'measured-playback' });
    recordCurrentTrackMeasurement();
    ui.elapsed.textContent = formatTime(ui.audio.currentTime);
    ui.duration.textContent = formatTime(duration);
    ui.seek.value = duration ? String(ui.audio.currentTime / duration * 100) : '0';
    const bucket = Math.floor(ui.audio.currentTime / SESSION_EXPRESSION_INTERVAL_SECONDS);
    if (bucket > 0 && bucket !== state.expressionBucket) {
        state.expressionBucket = bucket;
        performPlaybackExpression();
    }
});
ui.audio.addEventListener('loadedmetadata', () => {
    const track = currentTrack();
    if (track) track.duration = Number.isFinite(ui.audio.duration) ? ui.audio.duration : 0;
    ui.duration.textContent = formatTime(ui.audio.duration);
    renderTracks();
});
ui.audio.addEventListener('waiting', () => setPlayerStatus('Buffering local audio.'));
ui.audio.addEventListener('stalled', () => setPlayerStatus('Waiting for more audio data.'));
ui.audio.addEventListener('error', () => {
    const code = ui.audio.error?.code || 0;
    display.setPlaybackPresence(false, { cause: 'playback-error', trackIndex: state.current });
    setPlayerStatus(`This track could not be read${code ? ` (error ${code})` : ''}.`, { error: true });
    transitionPerformance.noteInteraction('playback-error', { trackIndex: state.current, code });
});
ui.seek.addEventListener('input', () => {
    if (Number.isFinite(ui.audio.duration)) {
        ui.audio.currentTime = Number(ui.seek.value) / 100 * ui.audio.duration;
        sourceDisplay.signal('playback:seeked', { trackIndex: state.current, progress: Number(ui.seek.value) / 100 });
        transitionPerformance.noteInteraction('seek', { trackIndex: state.current, progress: Number(ui.seek.value) / 100 });
        markSessionActivity(ui.audio.paused ? 'paused' : 'active');
        renderSessionFlow();
    }
});
ui.volume.addEventListener('input', () => setPlaybackVolume());
ui.heartButton.addEventListener('click', () => {
    const track = currentTrack();
    if (!track) return;
    if (state.likes.has(track.key)) state.likes.delete(track.key);
    else state.likes.add(track.key);
    vibeMemory.setLiked(track, state.likes.has(track.key), state.current);
    renderLike();
    updateMetric();
    renderSessionFlow();
    saveDurableMemory();
});
ui.clearHistory.addEventListener('click', () => {
    state.history.length = 0;
    shuffle.history.length = 0;
    renderHistory();
    state.session.activeHistoryId = null;
    renderSessionFlow();
    updateMetric();
    setPlayerStatus('Session history cleared.');
    saveDurableMemory();
});
for (const button of document.querySelectorAll('.engine-tab')) {
    button.addEventListener('click', () => setEngine(button.dataset.engine));
}
for (const button of document.querySelectorAll('[data-presentation]')) {
    button.addEventListener('click', () => setPresentation(button.dataset.presentation));
}
ui.displayToggle.addEventListener('click', () => setDisplayEnabled(!state.display));
ui.drawOptionsToggle.addEventListener('click', toggleDisplayOptions);
ui.fullscreenButton.addEventListener('click', () => void toggleFullscreen());
document.addEventListener('fullscreenchange', () => {
    ui.fullscreenButton.textContent = document.fullscreenElement ? 'EXIT FULLSCREEN' : 'FULLSCREEN';
});
window.addEventListener('pagehide', saveDurableMemory);
window.addEventListener('beforeunload', () => {
    saveDurableMemory();
    transitionPerformance.dispose();
    sourceDisplay.setLogicalPointerListener(null);
    sourceDisplay.stop();
    display.stop();
    display.setAmbientSurroundReceiver(null);
    ambientSurround.reset();
    library.dispose();
});

ui.volume.value = String(preferences.volume);
setPlaybackVolume(preferences.volume);
renderTracks();
renderHistory();
renderLike();
renderSessionFlow();
syncTrackArrivalUi();
setPresentation(preferences.presentation);
display.start();
setEngine(preferences.mode);
if (!preferences.display) setDisplayEnabled(false);
presentDormantMemory();

window.__ziloPlayer = {
    state,
    library,
    shuffle,
    display,
    sourceDisplay,
    MODE,
    logicalDisplay: ZILO_LOGICAL_DISPLAY,
    addFiles,
    addTracks: addFiles,
    loadTrack,
    play: playCurrent,
    pause,
    next,
    previous,
    setEngine,
    setMode: setEngine,
    setPresentation,
    setDisplayEnabled,
    toggleDisplayOptions,
    toggleFullscreen,
    snapshotWorld,
    transitionPerformance,
    vibeMemory,
    productMemory,
    getSessionInspection,
    getTrackArrivalInspection,
    getDurableMemoryInspection,
    trackIdentity,
    getTrackIdentityInspection: () => ({
        ...trackIdentity.getInspection(),
        presentation: display.getTrackIdentityPresentationInspection(),
    }),
    getEnvironmentalTraceInspection: () => display.getEnvironmentalTraceInspection(),
    getAmbientSurroundInspection: () => ({
        output: display.getAmbientSurroundInspection(),
        receptor: ambientSurround.getInspection(),
    }),
    getDisplayMigrationInspection: () => ({
        source: sourceDisplay.inspection().migrationProof,
        cyclops: display.getDisplayMigrationInspection(),
    }),
    getDisplayMigrationInspectionV2: () => ({
        source: sourceDisplay.inspection().migrationProofV2,
        cyclops: display.getDisplayMigrationInspectionV2(),
    }),
    getDisplayMigrationInspectionV3: () => ({
        source: sourceDisplay.inspection().migrationProofV3,
        cyclops: display.getDisplayMigrationInspectionV3(),
    }),
    getDisplayMigrationInspectionV4: () => ({
        source: sourceDisplay.inspection().migrationProofV4,
        cyclops: display.getDisplayMigrationInspectionV4(),
    }),
    getDisplayMigrationInspectionV5: () => ({
        source: sourceDisplay.inspection().migrationProofV5,
        cyclops: display.getDisplayMigrationInspectionV5(),
    }),
    getDisplayMigrationInspectionV6: () => ({
        source: sourceDisplay.inspection().migrationProofV6,
        cyclops: display.getDisplayMigrationInspectionV6(),
    }),
    getDirectPresenceInspection: () => display.getDirectPresenceInspection(),
    ambientSurround,
    savePreferences,
    saveDurableMemory,
};
