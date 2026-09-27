import { ZiloShuffle } from '../src/zilo/ZiloShuffle.js?v=session-flow-v1';
import { MeasuredAudioSignal } from '../src/audio/MeasuredAudioSignal.js?v=1';
import { ZiloTrackTransitionPerformance } from '../src/zilo/ZiloTrackTransitionPerformance.js?v=environmental-memory-v1';
import { ZiloVibeContinuityMemory } from '../src/zilo/ZiloVibeContinuityMemory.js?v=durable-memory-v1';
import {
    ZiloTrackIdentity,
    resolveZiloTrackIdentity,
    stableTrackVisualSeed,
} from '../src/zilo/ZiloTrackIdentity.js?v=track-identity-v1';
import {
    ZiloProductMemory,
    ZILO_PRODUCT_MEMORY_KEY,
    ZILO_PRODUCT_MEMORY_SCHEMA,
    ZILO_PRODUCT_MEMORY_VERSION,
} from '../src/zilo/ZiloProductMemory.js?v=durable-memory-v1';
import { buildWorldFromMapData, serializeWorld } from '../src/content/MapSerializer.js?v=eye-semantic-v0-2';
import { getEmitterDefinition } from '../src/particles/EmitterRegistry.js?v=particle-authoring-3';
import { getSurfaceDefinition } from '../src/surface/SurfaceRegistry.js?v=reflection-v0-6';
import {
    ZILO_AMBIENT_FLOOR_RESPONSE,
    ZILO_EDGE_VIBRANCE_ENTITY_IDS,
    ZILO_EDGE_VIBRANCE_RESPONSE,
    ZILO_PASSIVE_ATMOSPHERE_ENTITY_IDS,
    ZILO_SIDE_AMBIENCE_ENTITY_IDS,
    ZILO_SIDE_AMBIENCE_RESPONSE,
    ZILO_ENVIRONMENTAL_TRACE_DURATION_MS,
    ZILO_ENVIRONMENTAL_TRACE_RESPONSE_NAMES,
    ZILO_LIVING_DISPLAY_ID,
} from '../src/content/ziloLivingDisplaySeed.js?v=drawplayer-migration-pass-6-1';
import { createLogicalDisplayUnit } from '../src/zilo/drawplayer-source/logical-display.js?v=4';

const resultEl = document.getElementById('result');
const lines = [];
let checks = 0;
let failures = 0;
const validationStartedAt = performance.now();
// The real-media and durable-reload checks can take over 30 seconds in a
// foreground browser. This bounds harness lifetime, not product timing.
const validationTimeoutMs = 45000;
const check = (condition, message) => {
    checks++;
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
};

const lifecycle = {
    iframe: null,
    cleanups: new Set(),
    abortController: new AbortController(),
    tornDown: false,
    register(cleanup) {
        this.cleanups.add(cleanup);
        return cleanup;
    },
    release(cleanup) {
        this.cleanups.delete(cleanup);
    },
    attachIframe(iframe) {
        this.iframe = iframe;
    },
    teardown(reason) {
        if (this.tornDown) return;
        this.tornDown = true;
        for (const cleanup of [...this.cleanups]) {
            try { cleanup(); } catch { /* teardown must continue */ }
        }
        this.cleanups.clear();
        this.abortController.abort();

        const api = this.iframe?.contentWindow?.__ziloPlayer;
        try { api?.display?.stop?.(); } catch { /* iframe removal is authoritative */ }
        try { api?.productMemory?.suspend?.(); } catch { /* iframe removal is authoritative */ }
        this.iframe?.remove();
        this.iframe = null;

        localStorage.removeItem('ziloplayer.preferences.v2');
        localStorage.removeItem(ZILO_PRODUCT_MEMORY_KEY);
        document.documentElement.dataset.lifecycle = 'torn-down';
        document.documentElement.dataset.lifecycleReason = reason;
        document.documentElement.dataset.lifecycleResources = String(this.cleanups.size);
        document.documentElement.dataset.testIframes = String(document.querySelectorAll('iframe').length);
    },
};

// Validation waits preserve the product iframe timer as the normal semantic
// boundary: application timers registered before the wait must still win.
// The live iframe's RAF and an independent parent timer are bounded recovery
// paths only when that normal continuation does not resume. Every path measures
// real elapsed time, and the harness owns all three scheduled resources.
const delay = (win, ms = 50) => new Promise((resolve, reject) => {
    const durationMs = Math.max(0, Number(ms) || 0);
    const frameOwner = typeof win?.requestAnimationFrame === 'function' ? win : window;
    const startedAt = performance.now();
    // A full second preserves the established timer ordering under ordinary
    // browser load; recovery is for a continuation that is genuinely stalled,
    // not for shaving time from a busy-but-correct wait.
    const recoveryGraceMs = 1000;
    const frameRecoveryAtMs = durationMs + recoveryGraceMs;
    const parentRecoveryAtMs = frameRecoveryAtMs + recoveryGraceMs;
    let frameId = null;
    let timerId = null;
    let parentTimerId = null;
    let settled = false;

    const clearOwnedWork = () => {
        if (frameId != null) frameOwner.cancelAnimationFrame(frameId);
        if (timerId != null) frameOwner.clearTimeout(timerId);
        if (parentTimerId != null) window.clearTimeout(parentTimerId);
        lifecycle.release(cancel);
    };
    const finish = () => {
        if (settled) return;
        settled = true;
        clearOwnedWork();
        resolve();
    };
    const cancel = () => {
        if (settled) return;
        settled = true;
        clearOwnedWork();
        reject(new Error('validation wait cancelled during teardown'));
    };
    const onFrame = () => {
        if (performance.now() - startedAt >= frameRecoveryAtMs) {
            finish();
            return;
        }
        frameId = frameOwner.requestAnimationFrame(onFrame);
    };

    lifecycle.register(cancel);
    frameId = frameOwner.requestAnimationFrame(onFrame);
    timerId = frameOwner.setTimeout(finish, durationMs);
    parentTimerId = window.setTimeout(finish, parentRecoveryAtMs);
});
async function waitForMetadata(win, audio, timeoutMs = 2000) {
    const started = win.performance.now();
    while ((!Number.isFinite(audio.duration) || audio.readyState < 1)
        && win.performance.now() - started < timeoutMs) await delay(win, 20);
    return Number.isFinite(audio.duration) && audio.readyState >= 1;
}
const load = (iframe) => new Promise((resolve, reject) => {
    let settled = false;
    let timeoutId = null;
    const finish = (callback, value) => {
        if (settled) return;
        settled = true;
        iframe.removeEventListener('load', onLoad);
        if (timeoutId != null) window.clearTimeout(timeoutId);
        lifecycle.release(cancel);
        callback(value);
    };
    const onLoad = () => finish(resolve);
    const cancel = () => finish(reject, new Error('zilo.html load cancelled during teardown'));
    iframe.addEventListener('load', onLoad, { once: true });
    lifecycle.register(cancel);
    timeoutId = window.setTimeout(() => finish(reject, new Error('zilo.html did not load')), 5000);
});

const fetchValidationText = async (url) => {
    const response = await fetch(url, { signal: lifecycle.abortController.signal });
    return response.text();
};

function silentWav(win, name, seconds = 8) {
    const sampleRate = 8000;
    const dataLength = Math.floor(sampleRate * seconds) * 2;
    const buffer = new ArrayBuffer(44 + dataLength);
    const view = new DataView(buffer);
    const write = (offset, value) => [...value].forEach((character, index) => view.setUint8(offset + index, character.charCodeAt(0)));
    write(0, 'RIFF'); view.setUint32(4, 36 + dataLength, true); write(8, 'WAVE');
    write(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
    view.setUint16(22, 1, true); view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true); view.setUint16(34, 16, true); write(36, 'data'); view.setUint32(40, dataLength, true);
    return new win.File([buffer], name, { type: 'audio/wav', lastModified: name.length });
}

const MODES = [
    { mode: 'fair', definition: 'fair-infinity-v1', scene: 'fair-infinity-performance', tag: 'fair-infinity-phase-0', clip: 'fair-infinity-flow-0' },
    { mode: 'random', definition: 'random-spiral-v1', scene: 'random-spiral-performance', tag: 'random-spiral-phase-0', clip: 'random-spiral-turn-0' },
    { mode: 'vibe', definition: 'mechanical-eye-v1', scene: 'mechanical-eye-performance', tag: 'mechanical-eye-aperture', clip: 'mechanical-eye-close' },
];

async function run() {
    const memoryStorage = (entries = {}) => {
        const values = new Map(Object.entries(entries));
        return {
            getItem: (key) => values.has(key) ? values.get(key) : null,
            setItem: (key, value) => values.set(key, String(value)),
            removeItem: (key) => values.delete(key),
            value: (key) => values.get(key) ?? null,
        };
    };
    const cleanStorage = memoryStorage();
    const cleanProductMemory = new ZiloProductMemory({ storage: cleanStorage, now: () => 1000 });
    const cleanProductState = cleanProductMemory.load();
    check(cleanProductMemory.getInspection().status === 'clean-first-launch'
        && cleanProductState.schema === ZILO_PRODUCT_MEMORY_SCHEMA
        && cleanProductState.version === ZILO_PRODUCT_MEMORY_VERSION
        && cleanProductState.tracks.length === 0 && cleanProductState.history.length === 0,
        'durable product memory has an explicit versioned, truthful clean-first-launch state');

    const legacyStorage = memoryStorage({
        'ziloplayer.preferences.v2': JSON.stringify({ mode: 'vibe', presentation: 'ambient', volume: 0.31, display: false }),
    });
    const legacyMemory = new ZiloProductMemory({ storage: legacyStorage });
    const adoptedLegacy = legacyMemory.load();
    check(legacyMemory.getInspection().status === 'legacy-preferences-adopted'
        && adoptedLegacy.preferences.mode === 'vibe' && adoptedLegacy.preferences.presentation === 'ambient'
        && adoptedLegacy.preferences.volume === 0.31 && !adoptedLegacy.preferences.display,
        'the prior preference key is adopted once without inventing a general migration framework');

    const durableStore = memoryStorage();
    const durableUnit = new ZiloProductMemory({ storage: durableStore, now: () => 2000 });
    durableUnit.load();
    durableUnit.save({
        preferences: { mode: 'random', presentation: 'depth', volume: 0.4, display: true },
        tracks: [{
            key: 'known.wav:44:9', name: 'known.wav', size: 44, lastModified: 9,
            title: 'Known', artist: 'Local', url: 'blob:must-not-survive', runtimeEye: 'open',
        }],
        likes: ['known.wav:44:9', 'blob:invalid-like'],
        history: [{ key: 'known.wav:44:9', title: 'Known', startedAt: 1800, status: 'playing', audioMagnitude: 0.8 }],
        fair: { playCounts: [{ key: 'known.wav:44:9', count: 3 }] },
        vibe: { schema: 'ZILO_VIBE_DURABLE_EVIDENCE_V1', version: 1, tracks: [{
            key: 'known.wav:44:9', title: 'Known', starts: 1, audioSignature: { samples: 2, overall: 0.3, low: 0.4, mid: 0.2, high: 0.1 },
        }] },
        lastTrackKey: 'known.wav:44:9',
        transition: { active: true },
        pointerPresence: { inside: true },
    });
    const durableRaw = durableStore.value(ZILO_PRODUCT_MEMORY_KEY);
    const durableReload = new ZiloProductMemory({ storage: durableStore });
    const durableReloaded = durableReload.load();
    check(durableReloaded.history[0]?.outcome === 'interrupted'
        && durableReloaded.fair.playCounts[0]?.count === 3
        && durableReloaded.likes.join('|') === 'known.wav:44:9'
        && durableReloaded.lastTrackKey === 'known.wav:44:9',
        'only genuine bounded product facts survive the versioned memory round trip');
    check(!durableRaw.includes('blob:') && !durableRaw.includes('audioMagnitude')
        && !durableRaw.includes('runtimeEye') && !durableRaw.includes('pointerPresence')
        && !durableRaw.includes('"active":true'),
        'the durable schema cannot serialize object URLs or transient audio, Eye, pointer and transition state');

    const malformedStore = memoryStorage({ [ZILO_PRODUCT_MEMORY_KEY]: '{not-json' });
    const malformedMemory = new ZiloProductMemory({ storage: malformedStore });
    const malformedState = malformedMemory.load();
    const oldStore = memoryStorage({ [ZILO_PRODUCT_MEMORY_KEY]: JSON.stringify({ schema: ZILO_PRODUCT_MEMORY_SCHEMA, version: 0 }) });
    const oldMemory = new ZiloProductMemory({ storage: oldStore });
    const oldState = oldMemory.load();
    check(malformedMemory.getInspection().status === 'malformed-defaulted'
        && malformedState.tracks.length === 0 && malformedState.preferences.mode === 'fair'
        && oldMemory.getInspection().status === 'unsupported-version-defaulted'
        && oldState.history.length === 0,
        'malformed and unsupported product memory fail safely to explicit defaults');

    const signal = new MeasuredAudioSignal({ pathId: 'validation-signal', attackMs: 90, releaseMs: 300 });
    check(Object.values(signal.read().smoothed).every((value) => value === 0)
        && signal.read().source === 'MEASURED_AUDIO',
        'the read-only audio-expression input begins at an honest neutral state');
    const randomBeforeSignal = Math.random;
    let randomSignalCalls = 0;
    Math.random = () => { randomSignalCalls++; return 0.5; };
    const attackSignal = signal.update({ overall: 1.7, low: 2, mid: -1, high: 0.4 }, { active: true, nowMs: 20 });
    Math.random = randomBeforeSignal;
    check(Object.values(attackSignal.raw).every((value) => value >= 0 && value <= 1)
        && attackSignal.raw.overall === 1 && attackSignal.raw.low === 1 && attackSignal.raw.mid === 0,
        'genuine measured channels are bounded without fabricating extra features');
    check(attackSignal.smoothed.overall > 0 && attackSignal.smoothed.overall < attackSignal.raw.overall
        && attackSignal.smoothing.attackMs === 90 && attackSignal.smoothing.releaseMs === 300,
        'measured audio uses explicit bounded attack and release smoothing');
    let quietSignal = attackSignal;
    for (let index = 1; index <= 18; index++) {
        quietSignal = signal.update({}, { active: false, nowMs: 20 + index * 100 });
    }
    check(!quietSignal.active && Object.values(quietSignal.raw).every((value) => value === 0)
        && Object.values(quietSignal.smoothed).every((value) => value < 0.005),
        'silence releases the measured signal back toward neutral');
    check(randomSignalCalls === 0,
        'the measured signal conditioner performs no random feature generation');

    // Track Identity v1: stable identity may select only among restrained,
    // authored alternatives after enough genuine four-band evidence exists.
    const unheardIdentityTrack = { key: 'Collection/First Tone.wav:160044:17', title: 'First Tone' };
    const unheardIdentity = resolveZiloTrackIdentity(unheardIdentityTrack, {
        audioSignature: { samples: 0, overall: 0, low: 0, mid: 0, high: 0 },
    });
    check(unheardIdentity.evidenceStatus === 'neutral-unheard'
        && unheardIdentity.authoredChoice.responseName == null
        && unheardIdentity.claims.length === 0,
        'an unheard track receives the neutral authored room without fabricated identity');

    let identityRandomCalls = 0;
    const originalIdentityRandom = Math.random;
    Math.random = () => { identityRandomCalls++; return 0.9; };
    const measuredIdentityEvidence = {
        audioSignature: { samples: 24, overall: 0.36, low: 0.58, mid: 0.31, high: 0.2 },
    };
    const measuredIdentity = resolveZiloTrackIdentity(unheardIdentityTrack, measuredIdentityEvidence);
    const repeatedIdentity = resolveZiloTrackIdentity(unheardIdentityTrack, measuredIdentityEvidence);
    Math.random = originalIdentityRandom;
    check(measuredIdentity.evidenceStatus === 'measured'
        && measuredIdentity.authoredChoice.role === 'low'
        && measuredIdentity.authoredChoice.responseName.startsWith('zilo-track-identity-low-')
        && JSON.stringify(measuredIdentity) === JSON.stringify(repeatedIdentity)
        && identityRandomCalls === 0,
        'stable track identity and measured band balance select one reproducible authored alternative with no random drift');
    check(stableTrackVisualSeed(unheardIdentityTrack.key) !== stableTrackVisualSeed('Collection/First Tone.wav:180044:17')
        && resolveZiloTrackIdentity({ key: 'Collection/First Tone.wav:180044:17', title: 'First Tone' }).evidenceStatus === 'neutral-unheard',
        'similar filenames with different size-backed identities cannot inherit measured presentation evidence');
    check(!/(mood|genre|emotion|tempo|bpm|key|era|personality)/i.test(measuredIdentity.claims.join('|'))
        && Object.keys(measuredIdentity.evidence.measuredSignature).join('|') === 'samples|overall|low|mid|high',
        'track identity retains factual four-band provenance without musical interpretation');

    const identityPresentations = [];
    const identityUnit = new ZiloTrackIdentity({
        present: (identity, detail) => {
            const result = { responseName: identity?.authoredChoice?.responseName ?? null, phase: detail.phase };
            identityPresentations.push(result);
            return result;
        },
    });
    identityUnit.prepare(unheardIdentityTrack, {}, { cause: 'first-load' });
    identityUnit.arrive({ cause: 'first-load' });
    identityUnit.prepare(unheardIdentityTrack, measuredIdentityEvidence, { cause: 'next-arrival' });
    identityUnit.settle({ transitionId: 'transition-1' });
    identityUnit.arrive({ transitionId: 'transition-1' });
    check(identityPresentations.map(({ phase }) => phase).join('|') === 'arrive|settle|arrive'
        && identityPresentations[0].responseName == null
        && identityPresentations.at(-1).responseName === measuredIdentity.authoredChoice.responseName,
        'outgoing identity settles before the prepared incoming authored identity arrives');
    for (let index = 0; index < 20; index++) {
        identityUnit.prepare({ key: `bounded-${index}`, title: `Track ${index}` }, measuredIdentityEvidence, { cause: 'bounded-proof' });
        identityUnit.arrive({ cause: 'bounded-proof' });
    }
    const identityUnitInspection = identityUnit.getInspection();
    check(identityUnitInspection.history.length === 16
        && identityUnitInspection.persistence.includes('presentation choices and winners remain transient')
        && identityUnitInspection.excludedClaims.includes('mood'),
        'track-identity provenance is bounded and keeps transient presentation outside durable evidence');

    // VIBE Continuity Memory v1: product-owned session evidence, with no
    // mood/genre/tempo claims and no state inside Cyclops World/MapData.
    let memoryNow = 100;
    const vibeTracks = ['A', 'B', 'C', 'D', 'E'].map((title, index) => ({ key: `track-${title}`, title, index }));
    const memory = new ZiloVibeContinuityMemory({ now: () => memoryNow++ });
    const firstDecision = memory.select(vibeTracks, 0);
    check(firstDecision.winner.index === 1 && firstDecision.confidence === 'fallback'
        && firstDecision.fallbackReason === 'insufficient-discriminating-evidence',
        'zero-history VIBE admits insufficient evidence and continues in library order');

    const observedSignal = (sequence, overall, low, mid, high) => ({
        schema: 'CYCLOPS_MEASURED_AUDIO_SIGNAL_V1', pathId: 'real-path', sequence, active: true,
        measuredAt: sequence * 10, smoothed: { overall, low, mid, high },
    });
    const listen = (index, outcome, profile, sequenceBase) => {
        memory.notePlaybackStarted({ track: vibeTracks[index], index, reason: 'dogfood', selectionMode: 'vibe' });
        profile.forEach((values, offset) => memory.noteProgress({
            track: vibeTracks[index], index, currentTime: offset + 1, duration: 10,
            signal: observedSignal(sequenceBase + offset, ...values),
        }));
        if (outcome === 'completed') memory.noteCompleted({ track: vibeTracks[index], index });
        else memory.noteDeparture({ track: vibeTracks[index], index, reason: 'next', currentTime: 4, duration: 10 });
    };
    const closeProfile = Array.from({ length: 4 }, () => [0.42, 0.58, 0.34, 0.22]);
    listen(0, 'completed', closeProfile, 10);
    listen(1, 'completed', closeProfile, 20); // genuine successful A -> B playback
    listen(2, 'skipped', Array.from({ length: 4 }, () => [0.88, 0.08, 0.74, 0.81]), 30);
    listen(3, 'completed', closeProfile, 40);
    listen(4, 'completed', closeProfile, 50);
    memory.notePlaybackStarted({ track: vibeTracks[0], index: 0, reason: 'direct' });
    closeProfile.forEach((values, offset) => memory.noteProgress({
        track: vibeTracks[0], index: 0, currentTime: offset + 1, duration: 10,
        signal: observedSignal(60 + offset, ...values),
    }));
    const learnedDecision = memory.select(vibeTracks, 0);
    const learnedWinner = learnedDecision.candidates.find(({ key }) => key === learnedDecision.winner.key);
    const skippedCandidate = learnedDecision.candidates.find(({ key }) => key === vibeTracks[2].key);
    check(learnedDecision.winner.key === vibeTracks[1].key
        && learnedWinner.reasons.some(({ kind }) => kind === 'successful-transition')
        && learnedWinner.reasons.some(({ kind }) => kind === 'measured-profile-distance'),
        'completed playback, genuine transition history and measured four-band proximity can prefer continuity');
    const decisionCountBeforePreview = memory.getInspection().decisions.length;
    const continuityPreview = memory.preview(vibeTracks, 0);
    check(continuityPreview.committed === false && continuityPreview.presentable
        && continuityPreview.winner.key === learnedDecision.winner.key
        && memory.getInspection().decisions.length === decisionCountBeforePreview,
        'VIBE can present an evidence-backed possible next without committing or recording a selection');
    check(skippedCandidate.evidence.skips === 1 && skippedCandidate.score < learnedWinner.score,
        'an interrupted partial play is honest negative evidence without becoming a categorical ban');
    check(learnedDecision.avoidedRecent.includes(vibeTracks[4].key)
        && !learnedDecision.avoidedRecent.includes(learnedDecision.winner.key),
        'recent-repeat avoidance protects variety while leaving older continuity evidence eligible');

    const likeMemory = new ZiloVibeContinuityMemory({ now: () => memoryNow++ });
    likeMemory.setLiked(vibeTracks[3], true, 3);
    const likedDecision = likeMemory.select(vibeTracks, 0);
    check(likedDecision.winner.key === vibeTracks[3].key
        && likedDecision.candidates.find(({ key }) => key === vibeTracks[3].key).reasons.some(({ kind }) => kind === 'liked'),
        'a session like is visible positive evidence but carries only a small bounded contribution');
    const repeatedDecision = memory.select(vibeTracks, 0);
    check(repeatedDecision.winner.key === learnedDecision.winner.key
        && repeatedDecision.candidates.map(({ key, score }) => `${key}:${score}`).join('|')
            === learnedDecision.candidates.map(({ key, score }) => `${key}:${score}`).join('|'),
        'fixed observed evidence produces a deterministic VIBE decision');

    for (let index = 0; index < 20; index++) memory.select(vibeTracks, 0);
    const memoryInspection = memory.getInspection();
    check(memoryInspection.persistence.includes('factual evidence may be exported')
        && memoryInspection.decisions.length === 12
        && memoryInspection.playbackHistory.length <= 30
        && memoryInspection.transitionHistory.length <= 24
        && memoryInspection.decisions.every((decision) => decision.candidates.length <= 16),
        'listening evidence and explainable candidate provenance remain strictly bounded with explicit product/runtime separation');
    check(memoryInspection.trackEvidence.every(({ audioSignature }) => ['overall', 'low', 'mid', 'high']
        .every((channel) => Number.isFinite(audioSignature[channel])))
        && !/(mood|genre|tempo|bpm|emotion)/i.test(JSON.stringify(memoryInspection)),
        'track signatures remain factual overall/low/mid/high summaries with no musical inference');
    const exportedVibe = memory.exportDurableState();
    const restoredVibe = new ZiloVibeContinuityMemory({ now: () => memoryNow++ });
    check(restoredVibe.importDurableState(exportedVibe)
        && restoredVibe.getInspection().trackEvidence.find(({ key }) => key === vibeTracks[1].key)?.completions === 1
        && restoredVibe.getInspection().decisions.length === 0
        && restoredVibe.getInspection().active == null,
        'VIBE restores factual outcomes, transitions and four-band summaries but no active play or prior winner');
    const restoredDecision = restoredVibe.select(vibeTracks, 0);
    check(restoredDecision.winner.key === learnedDecision.winner.key
        && restoredDecision.candidates.find(({ key }) => key === restoredDecision.winner.key)
            .reasons.some(({ kind }) => kind === 'successful-transition'),
        'reconnected VIBE evidence produces the same truthful continuity preference without persisting a decision');

    let memoryTransitionNow = 500;
    const memoryTransitionTimers = [];
    const memoryTransition = new ZiloTrackTransitionPerformance({
        now: () => memoryTransitionNow,
        getMode: () => 'vibe',
        getSignal: () => signal.read(),
        performPhase: () => ({ fired: true }),
        schedule: (callback, delayMs) => {
            const timer = { callback, delayMs, cancelled: false };
            memoryTransitionTimers.push(timer);
            return timer;
        },
        cancelSchedule: (timer) => { timer.cancelled = true; },
    });
    const selectionProvenance = memory.transitionProvenance(learnedDecision);
    memoryTransition.request({ reason: 'natural-completion', fromIndex: 0, toIndex: learnedDecision.winner.index, selectionMode: 'vibe', selectionProvenance });
    const transitionSelection = memoryTransition.getInspection().active;
    check(transitionSelection.selectionProvenance.decisionId === learnedDecision.id
        && transitionSelection.selectionProvenance.winner.key === learnedDecision.winner.key
        && transitionSelection.selectionProvenance.winningReasons.length > 0,
        'bounded observed evidence → VIBE winner provenance survives into Track Transition Performance');
    memoryTransition.dispose();
    memory.reset();
    check(memory.getInspection().evidenceTrackCount === 0 && memory.getInspection().decisions.length === 0,
        'a product restart clears VIBE session memory completely');

    let delayedNow = 1000;
    const delayedTimers = [];
    const delayedPhases = [];
    const delayedArrival = new ZiloTrackTransitionPerformance({
        now: () => delayedNow,
        getMode: () => 'vibe',
        getSignal: () => signal.read(),
        performPhase: (phase) => { delayedPhases.push(phase); return { fired: true }; },
        schedule: (callback, delayMs) => {
            const timer = { callback, delayMs, cancelled: false };
            delayedTimers.push(timer);
            return timer;
        },
        cancelSchedule: (timer) => { timer.cancelled = true; },
    });
    delayedArrival.request({ reason: 'natural-completion', fromIndex: 0, toIndex: 1, selectionMode: 'vibe', autoplay: true });
    delayedNow = 1090;
    delayedTimers.find(({ delayMs }) => delayMs === 90).callback();
    delayedNow = 1360;
    delayedTimers.find(({ delayMs }) => delayMs === 360).callback();
    const waitingForPlayback = delayedArrival.getInspection().active;
    delayedNow = 1470;
    delayedArrival.markPlaybackStarted(1);
    const genuinelyArrived = delayedArrival.getInspection().history.at(-1);
    check(waitingForPlayback?.waitingForPlaybackAt === 1360
        && waitingForPlayback.phases.map(({ phase }) => phase).join('|') === 'settle|handoff'
        && genuinelyArrived.status === 'arrived'
        && delayedPhases.join('|') === 'settle|handoff|arrive'
        && genuinelyArrived.arrivedAt === 1470,
        'autoplay arrival waits boundedly for genuine playing instead of fabricating or delaying audio');
    delayedArrival.dispose();

    localStorage.removeItem('ziloplayer.preferences.v2');
    localStorage.removeItem(ZILO_PRODUCT_MEMORY_KEY);
    const [stylesheet, historicalDisplaySource, ziloMainSource, cyclopsDisplaySource] = await Promise.all([
        fetchValidationText('../zilo-style.css'),
        fetchValidationText('../src/zilo/drawplayer-source/DrawPlayerDisplay.js?v=drawplayer-migration-pass-6-1'),
        fetchValidationText('../src/zilo/main.js?v=drawplayer-migration-pass-6-1'),
        fetchValidationText('../src/zilo/ZiloCyclopsDisplay.js?v=drawplayer-migration-pass-6-1'),
    ]);

    const iframe = document.createElement('iframe');
    iframe.allow = 'autoplay; fullscreen';
    iframe.style.width = '1280px';
    iframe.style.height = '900px';
    iframe.src = '../zilo.html?validation=original-drawplayer-baseline-v1';
    lifecycle.attachIframe(iframe);
    const initialLoad = load(iframe);
    document.body.appendChild(iframe);
    await initialLoad;
    let win = iframe.contentWindow;
    let doc = iframe.contentDocument;
    let api = win.__ziloPlayer;
    await delay(win);

    check(doc.title === 'ZiloPlayer — intelligent shuffle player'
        && doc.querySelector('.brand')?.textContent.replace(/\s/g, '') === 'ZILOPLAYER',
        'ZiloPlayer naming is applied to the original product surface');
    check(api && api.display && api.shuffle && api.library && api.vibeMemory && api.MODE,
        'one product root joins original player behavior to the Cyclops display adapter');
    check(doc.getElementById('sessionFlow')
        && doc.getElementById('sessionRecent').textContent === 'Session beginning'
        && doc.getElementById('sessionNow').textContent === 'Room quiet'
        && doc.getElementById('sessionNext').textContent === 'No track yet',
        'the untouched pre-listening state is quiet and makes no false session or future claim');
    const emptyArrival = api.getTrackArrivalInspection();
    check(emptyArrival.schema === 'ZILO_LIBRARY_TRACK_ARRIVAL_V1'
        && emptyArrival.currentState === 'empty' && emptyArrival.currentTrackIndex === -1
        && emptyArrival.active == null && emptyArrival.history.length === 0
        && emptyArrival.library.length === 0
        && doc.getElementById('ziloShell').dataset.trackState === 'empty',
        'an empty Library leaves one coherent dormant product with no fabricated track presence');
    check(api.sourceDisplay?.lineage === 'DRAWPLAYER_SOURCE_2026_09_04'
        && api.sourceDisplay.runtime() === win.ZiloDisplayRuntime,
        'the recovered DrawPlayer source is the one visible display implementation');
    check(doc.querySelector('.player-grid > .library-panel')
        && doc.querySelector('.player-grid > .stage')
        && doc.querySelector('.player-grid > .engine-panel'),
        'the original Library / Player / Shuffle Engine document structure is the shipping UI');
    check(['addMusicTop', 'addFolderTop', 'fileInput', 'folderInput', 'searchInput', 'dropZone',
        'displayToggle', 'drawOptionsToggle', 'heartButton', 'historyList', 'engineMetric']
        .every((id) => doc.getElementById(id)),
        'the original import, search, display, like, history and metric interaction seams remain');
    check(doc.querySelectorAll('.engine-tab[data-engine]').length === 3
        && !doc.querySelector('[data-engine="pure"]')
        && doc.querySelector('[data-engine="random"]'),
        'FAIR / RANDOM / VIBE evolve the original mode controls without retaining PURE');
    check(doc.querySelectorAll('button[data-presentation]').length === 3
        && doc.getElementById('fullscreenButton')
        && doc.getElementById('drawOptions').hidden,
        'earned presentation and fullscreen controls live inside the original display-options interaction');
    check(doc.querySelectorAll('.lane-toggle').length === 3
        && doc.querySelectorAll('.sensor-button').length === 4
        && doc.getElementById('cacheModeButton')
        && doc.getElementById('resetMainForms'),
        'the source-backed FIELD / DEPTH / GEOMETRY and input-focus controls are preserved');
    check(doc.getElementById('fileInput').accept === 'audio/*'
        && ['previous', 'play', 'next', 'seek', 'volume'].every((id) => doc.getElementById(id)),
        'the original local-library and transport surface remains intact');

    check(stylesheet.includes('.player-grid{display:grid;grid-template-columns:minmax(250px,.8fr) minmax(420px,1.55fr) minmax(270px,.9fr)')
        && stylesheet.includes('--acid:#dfff00')
        && stylesheet.includes('.display-unit{height:43vh;min-height:280px'),
        'the original three-column, acid-lime, recessed-display stylesheet is used directly');
    check(stylesheet.includes('.display-unit {\n  --edge-ceiling-hue: 285;')
        && stylesheet.includes('inset 0 11px 17px #000c'),
        'the original physical display-edge treatment remains present rather than approximated');

    const canvas = doc.getElementById('visualCanvas');
    check(api.logicalDisplay.width === 987 && api.logicalDisplay.height === 610
        && canvas.dataset.logicalDisplay === 'LOGICAL_DISPLAY_UNIT'
        && canvas.dataset.logicalWidth === '987' && canvas.dataset.logicalHeight === '610'
        && api.sourceDisplay.logicalDisplay.width === 987 && api.sourceDisplay.logicalDisplay.height === 610,
        'the original 987 by 610 logical display remains authoritative over adaptive physical pixels');
    check(api.display.canvas !== canvas
        && api.sourceDisplay.canvas === canvas,
        'the source display is the visible canvas while Cyclops mode semantics remain independently owned');
    const sourceBridge = api.sourceDisplay.inspection();
    check(api.display.compositionOutput
        && api.display.renderer.backgroundColor === null
        && api.display.renderer.drawTiles === false
        && sourceBridge.mechanismCanvasAttached
        && sourceBridge.compositeLayer === 'WORLD_CONTENT',
        'the authored mechanisms reach the source display through one transparent in-world composition receptor');
    const shippingMigration = api.getDisplayMigrationInspection();
    check(shippingMigration.source.schema === 'DRAWPLAYER_CYCLOPS_MIGRATION_PROOF_V1'
        && shippingMigration.source.responsibility === 'ceiling-embedded-lights'
        && !shippingMigration.source.historicalOwnerActive
        && shippingMigration.source.shippingHistoricalOwnerActive === false
        && canvas.dataset.historicalCeilingStars === 'retired',
        'shipping retires exactly the historical DrawPlayer ceiling-star owner');
    check(shippingMigration.cyclops.comparisonMode === 'cyclops-shipping'
        && shippingMigration.cyclops.currentOwner.includes('Cyclops Entity')
        && shippingMigration.cyclops.cyclopsOwnerActive
        && shippingMigration.cyclops.entityIds.length === 4
        && shippingMigration.cyclops.activeEntityIds.length === 4,
        'four authored Cyclops ceiling points are the single active shipping owner');
    const shippingMigrationV2 = api.getDisplayMigrationInspectionV2();
    check(shippingMigrationV2.source.schema === 'DRAWPLAYER_CYCLOPS_MIGRATION_PROOF_V2'
        && shippingMigrationV2.source.responsibility === 'floor-ceiling-horizon-bridge'
        && !shippingMigrationV2.source.historicalOwnerActive
        && shippingMigrationV2.source.shippingHistoricalOwnerActive === false
        && canvas.dataset.historicalHorizonBridge === 'retired',
        'shipping retires exactly the historical DrawPlayer horizon-bridge owner');
    check(shippingMigrationV2.cyclops.comparisonMode === 'cyclops-shipping'
        && shippingMigrationV2.cyclops.currentOwner.includes('Cyclops Entity')
        && shippingMigrationV2.cyclops.cyclopsOwnerActive
        && shippingMigrationV2.cyclops.entityIds.length === 1
        && shippingMigrationV2.cyclops.activeEntityIds.length === 1,
        'one authored Cyclops horizon fixture is the single active shipping owner');
    const shippingMigrationV3 = api.getDisplayMigrationInspectionV3();
    check(shippingMigrationV3.source.schema === 'DRAWPLAYER_CYCLOPS_MIGRATION_PROOF_V3'
        && shippingMigrationV3.source.responsibility === 'ambient-floor-colour-field'
        && !shippingMigrationV3.source.historicalOwnerActive
        && shippingMigrationV3.source.shippingHistoricalOwnerActive === false
        && canvas.dataset.historicalAmbientFloor === 'retired',
        'shipping retires exactly the historical DrawPlayer ambient-floor colour field');
    check(shippingMigrationV3.cyclops.comparisonMode === 'cyclops-shipping'
        && shippingMigrationV3.cyclops.currentOwner.includes('Cyclops floor/threshold')
        && shippingMigrationV3.cyclops.cyclopsOwnerActive
        && shippingMigrationV3.cyclops.receiverEntityIds.length === 7
        && shippingMigrationV3.cyclops.activeReceiverEntityIds.length === 7
        && shippingMigrationV3.cyclops.sourceEntityIds.length === 2
        && shippingMigrationV3.cyclops.activeSourceEntityIds.length === 2,
        'authored Cyclops floor receivers and two bounded sources are the single active shipping owner');
    const shippingMigrationV4 = api.getDisplayMigrationInspectionV4();
    check(shippingMigrationV4.source.schema === 'DRAWPLAYER_CYCLOPS_MIGRATION_PROOF_V4'
        && shippingMigrationV4.source.responsibility === 'logical-display-edge-vibrance'
        && !shippingMigrationV4.source.historicalOwnerActive
        && shippingMigrationV4.source.shippingHistoricalOwnerActive === false
        && canvas.dataset.historicalEdgeVibrance === 'retired',
        'shipping retires exactly the historical DrawPlayer edge-vibrance owner');
    check(shippingMigrationV4.cyclops.comparisonMode === 'cyclops-shipping'
        && shippingMigrationV4.cyclops.currentOwner.includes('Cyclops enclosure fixtures')
        && shippingMigrationV4.cyclops.cyclopsOwnerActive
        && shippingMigrationV4.cyclops.entityIds.length === 4
        && shippingMigrationV4.cyclops.activeResponseEntityIds.length === 4
        && shippingMigrationV4.cyclops.visibleEntityIds.length === 4,
        'four authored Cyclops enclosure rails are the single active shipping edge owner');
    const shippingMigrationV5 = api.getDisplayMigrationInspectionV5();
    check(shippingMigrationV5.source.schema === 'DRAWPLAYER_CYCLOPS_MIGRATION_PROOF_V5'
        && shippingMigrationV5.source.responsibility === 'ambient-side-colour-field'
        && !shippingMigrationV5.source.historicalOwnerActive
        && shippingMigrationV5.source.shippingHistoricalOwnerActive === false
        && canvas.dataset.historicalSideAmbience === 'retired',
        'shipping retires exactly the historical DrawPlayer ambient side-colour field');
    check(shippingMigrationV5.cyclops.comparisonMode === 'cyclops-shipping'
        && shippingMigrationV5.cyclops.currentOwner.includes('Cyclops side Surfaces')
        && shippingMigrationV5.cyclops.cyclopsOwnerActive
        && shippingMigrationV5.cyclops.surfaceEntityIds.length === 2
        && shippingMigrationV5.cyclops.activeSurfaceEntityIds.length === 2
        && shippingMigrationV5.cyclops.sourceEntityIds.length === 2
        && shippingMigrationV5.cyclops.activeSourceEntityIds.length === 2,
        'two authored side Surfaces and two bounded Point Lights are the single active shipping owner');
    const shippingMigrationV6 = api.getDisplayMigrationInspectionV6();
    check(shippingMigrationV6.source.schema === 'DRAWPLAYER_CYCLOPS_MIGRATION_PROOF_V6'
        && shippingMigrationV6.source.responsibility === 'passive-atmospheric-enclosure'
        && !shippingMigrationV6.source.historicalOwnerActive
        && shippingMigrationV6.source.shippingHistoricalOwnerActive === false
        && canvas.dataset.historicalPassiveAtmosphere === 'retired',
        'shipping retires exactly the historical DrawPlayer passive-atmosphere owner');
    check(shippingMigrationV6.cyclops.comparisonMode === 'cyclops-shipping'
        && shippingMigrationV6.cyclops.currentOwner.includes('Cyclops ambient Light')
        && shippingMigrationV6.cyclops.cyclopsOwnerActive
        && shippingMigrationV6.cyclops.entityIds.length === 2
        && shippingMigrationV6.cyclops.activeEntityIds.length === 2
        && shippingMigrationV6.cyclops.ambientLightEntityIds.join('|') === 'zilo-room-ambient-light'
        && shippingMigrationV6.cyclops.emitterEntityIds.join('|') === 'zilo-room-motes',
        'one authored ambient Light and one bounded ParticleSystem emitter are the single active shipping owner');
    check(sourceBridge.logicalPointerBridge
        && typeof api.sourceDisplay.resolveLogicalPointer === 'function'
        && api.getDirectPresenceInspection().schema === 'ZILO_DIRECT_PRESENCE_V1',
        'the recovered display exposes its existing logical pointer mapper to one Cyclops presentation bridge');

    const pointerProjection = createLogicalDisplayUnit();
    const resolveInViewport = (width, height, logicalPoint) => {
        const viewport = pointerProjection.viewportTransform(width, height);
        const screen = pointerProjection.logicalToScreen(logicalPoint, viewport);
        return { logical: pointerProjection.screenToLogical(screen, viewport), viewport, inside: true };
    };
    const referencePointer = { x: 731, y: 214 };
    const responsivePointer = resolveInViewport(480, 640, referencePointer);
    const fullscreenPointer = resolveInViewport(1920, 1080, referencePointer);
    const fullscreenViewport = pointerProjection.viewportTransform(1920, 1080);
    const fullscreenLetterbox = pointerProjection.screenToLogical({ x: 1, y: 540 }, fullscreenViewport);
    check([responsivePointer, fullscreenPointer].every((sample) => sample.inside
        && Math.abs(sample.logical.x - referencePointer.x) < 0.001
        && Math.abs(sample.logical.y - referencePointer.y) < 0.001)
        && responsivePointer.viewport.fit === 'contain'
        && fullscreenPointer.viewport.fit === 'contain'
        && fullscreenLetterbox.x < 0,
        'responsive and fullscreen physical points resolve to the same 987×610 logical position with truthful letterboxing');
    api.display.render();
    const mechanismPixels = api.display.canvas.getContext('2d').getImageData(
        0, 0, api.display.canvas.width, api.display.canvas.height,
    ).data;
    let transparentPixels = 0;
    let authoredPixels = 0;
    for (let index = 3; index < mechanismPixels.length; index += 128) {
        if (mechanismPixels[index] === 0) transparentPixels++;
        else authoredPixels++;
    }
    check(transparentPixels > 0 && authoredPixels > 0,
        'composition output contains transparent room and real authored mechanism pixels rather than an opaque second scene');
    const sourceSignal = api.sourceDisplay.audioExpression();
    check(sourceSignal.schema === 'CYCLOPS_MEASURED_AUDIO_SIGNAL_V1'
        && sourceSignal.pathId === 'ziloplayer-media-element-web-audio-v1'
        && api.display.audioSignalSource() === sourceSignal,
        'one cached measured signal path feeds the visible DrawPlayer world and every Cyclops receptor');
    check(sourceBridge.audioGraph.bridgeAddsAnalysisNodes === false
        && sourceBridge.audioExpression.pathId === sourceSignal.pathId,
        'the Cyclops bridge adds no duplicate audio graph or analyser');
    const expressionRoles = api.display.audioExpression.definition.responses;
    check(expressionRoles.map(({ id, channel }) => `${id}:${channel}`).join('|')
        === 'presence:overall|weight:low|structure:mid|detail:high'
        && api.display.world.manaicDefinition?.bindings.filter(({ event }) => event.startsWith('audio:expression.')).length === 4,
        'the living display authors four truthful roles without inventing musical meaning');
    check(api.display.getRoomEntities().some((entity) => entity.components?.manaicLightResponse?.kinds?.includes('audio-presence'))
        && api.display.getRoomEntities().some((entity) => entity.components?.manaicSurfaceResponse?.kinds?.includes('audio-weight'))
        && expressionRoles.find(({ id }) => id === 'detail')?.sustainMs >= 4000,
        'presence, weight and sparse detail are selectively allocated to existing system receivers');
    const projected = canvas.getBoundingClientRect();
    check(Math.abs(projected.width / projected.height - 987 / 610) < 0.03,
        'the original display frame projects the logical canvas without changing its aspect');
    api.setPresentation('ambient');
    await delay(win, 220);
    const ambientWorldBefore = JSON.stringify(api.snapshotWorld());
    const ambientReception = api.getAmbientSurroundInspection();
    const ambientPresentationButton = doc.querySelector('.presentation-button[data-presentation="ambient"]');
    const ambientPresentationState = {
        unit: doc.getElementById('displayUnit').dataset.presentation,
        logicalWidth: api.display.canvas.width,
        logicalHeight: api.display.canvas.height,
        buttonActive: ambientPresentationButton?.classList.contains('active') ?? false,
    };
    check(ambientPresentationState.unit === 'ambient'
        && ambientPresentationState.logicalWidth === api.logicalDisplay.width
        && ambientPresentationState.logicalHeight === api.logicalDisplay.height
        && ambientPresentationState.buttonActive,
        `AMBIENT changes only the original display surround, never logical resolution (${JSON.stringify(ambientPresentationState)})`);
    check(ambientReception.output.schema === 'CYCLOPS_AMBIENT_SURROUND_OUTPUT_V1'
        && ambientReception.output.receiverAttached
        && ambientReception.receptor.schema === 'ZILO_AMBIENT_SURROUND_RECEPTOR_V1'
        && ambientReception.receptor.receiving,
        'one read-only product receptor receives the current resolved Cyclops presentation');
    const ambientDescriptor = ambientReception.output.current;
    const ambientDescriptorText = JSON.stringify(ambientDescriptor);
    check(ambientDescriptor.schema === 'CYCLOPS_AMBIENT_SURROUND_V1'
        && [ambientDescriptor.ceilingHue, ambientDescriptor.floorHue, ambientDescriptor.accentHue]
            .every((value) => Number.isFinite(value) && value >= 0 && value <= 360)
        && ambientDescriptor.presence >= 0 && ambientDescriptor.presence <= 1
        && !['entities', 'children', 'receivers', 'world', 'rawAudio', 'colorInfluence']
            .some((key) => ambientDescriptorText.includes(`"${key}"`)),
        'the bounded descriptor exposes only three presentation-ready hues, one presence scalar and concise provenance');
    check(ambientReception.output.limits.publishIntervalMs >= 120
        && ambientReception.output.history.length <= ambientReception.output.limits.history
        && ambientReception.receptor.history.length <= ambientReception.receptor.limits.history
        && ambientReception.receptor.limits.cssVariables === 4,
        'ambient publication, product application and inspection histories remain strictly bounded');
    const ambientElement = doc.getElementById('displayUnit');
    check(ambientElement.dataset.ambientReception === 'active'
        && Number(ambientElement.style.getPropertyValue('--edge-energy')) >= 0.018
        && Number(ambientElement.style.getPropertyValue('--edge-energy')) <= 0.13,
        'AMBIENT applies a restrained resolved edge result rather than raw audio brightness');
    check(JSON.stringify(api.snapshotWorld()) === ambientWorldBefore
        && ambientReception.output.persistence.includes('never World')
        && ambientReception.receptor.persistence.includes('never durable memory'),
        'ambient reception is read-only and cannot enter authored World, MapData or durable product truth');
    api.setPresentation('clean');
    await delay(win, 180);
    const cleanReception = api.getAmbientSurroundInspection().receptor;
    check(!cleanReception.receiving
        && ambientElement.dataset.ambientReception === 'isolated'
        && ['--edge-ceiling-hue', '--edge-floor-hue', '--edge-accent-hue', '--edge-energy']
            .every((key) => !ambientElement.style.getPropertyValue(key)),
        'CLEAN removes every dynamic Cyclops surround contribution and remains isolated');
    api.setPresentation('depth');
    await delay(win, 180);
    check(!api.getAmbientSurroundInspection().receptor.receiving
        && ambientElement.dataset.ambientReception === 'isolated'
        && !ambientElement.style.getPropertyValue('--edge-energy'),
        'DEPTH remains physical presentation and does not become weaker AMBIENT');
    api.setPresentation('clean');

    check(!historicalDisplaySource.includes("displayUnitElement.style.setProperty('--edge-")
        && stylesheet.includes('.display-unit[data-presentation="ambient"]:fullscreen{background:radial-gradient('),
        'the historical dynamic-edge writer is retired while the existing surround styling receives the new result');
    check(historicalDisplaySource.includes("logicalDebugQuery.get('drawplayerReference')==='ceiling-stars'")
        && historicalDisplaySource.includes("historicalCeilingStarsReference?drawTransitioned('stars'")
        && !historicalDisplaySource.includes("render:frame=>drawTransitioned('stars',masterChannelValue('ceiling')")
        && ziloMainSource.includes("drawplayerReference === 'ceiling-stars'")
        && ziloMainSource.includes('withholdCeilingPoints: historicalCeilingStarsReference')
        && cyclopsDisplaySource.includes("this.presentation.setResponseActive(entity.id, 'withheld', true)"),
        'the A/B query exposes the preserved star owner while mutually withholding the Cyclops ceiling points');
    check(historicalDisplaySource.includes("logicalDebugQuery.get('drawplayerReference')==='horizon-bridge'")
        && historicalDisplaySource.includes("historicalHorizonBridgeReference?drawTransitioned('horizonBridge'")
        && !historicalDisplaySource.includes("render:frame=>drawTransitioned('horizonBridge',true")
        && ziloMainSource.includes("drawplayerReference === 'horizon-bridge'")
        && ziloMainSource.includes('withholdHorizonBridge: historicalHorizonBridgeReference')
        && cyclopsDisplaySource.includes("entity.tags?.has?.('horizon-bridge')"),
        'the pass-2 A/B query restores the preserved horizon while mutually withholding the Cyclops owner');
    check(historicalDisplaySource.includes("logicalDebugQuery.get('drawplayerReference')==='ambient-floor'")
        && historicalDisplaySource.includes("historicalAmbientFloorReference?drawTransitioned('ambientFloor'")
        && !historicalDisplaySource.includes("render:frame=>drawTransitioned('ambientFloor',true")
        && ziloMainSource.includes("drawplayerReference === 'ambient-floor'")
        && ziloMainSource.includes('withholdAmbientFloor: historicalAmbientFloorReference')
        && cyclopsDisplaySource.includes("entity.tags?.has?.('ambient-floor-source')"),
        'the pass-3 A/B query restores the preserved ambient floor while mutually withholding its Cyclops response');
    check(historicalDisplaySource.includes("logicalDebugQuery.get('drawplayerReference')==='edge-vibrance'")
        && historicalDisplaySource.includes("historicalEdgeVibranceReference?drawTransitioned('edgeVibrance'")
        && !historicalDisplaySource.includes("render:frame=>drawTransitioned('edgeVibrance',true")
        && ziloMainSource.includes("drawplayerReference === 'edge-vibrance'")
        && ziloMainSource.includes('withholdEdgeVibrance: historicalEdgeVibranceReference')
        && cyclopsDisplaySource.includes('ZILO_EDGE_VIBRANCE_RESPONSE'),
        'the pass-4 A/B query restores the preserved edge layer while mutually withholding the Cyclops enclosure rails');
    check(historicalDisplaySource.includes("logicalDebugQuery.get('drawplayerReference')==='side-ambience'")
        && historicalDisplaySource.includes("historicalSideAmbienceReference?drawTransitioned('ambient'")
        && !historicalDisplaySource.includes("render:frame=>drawTransitioned('ambient',true")
        && ziloMainSource.includes("drawplayerReference === 'side-ambience'")
        && ziloMainSource.includes('withholdSideAmbience: historicalSideAmbienceReference')
        && cyclopsDisplaySource.includes('ZILO_SIDE_AMBIENCE_RESPONSE')
        && cyclopsDisplaySource.includes("entity.tags?.has?.('ambient-side-source')"),
        'the pass-5 A/B query restores the preserved side field while mutually withholding only its Cyclops owner');
    check(historicalDisplaySource.includes("logicalDebugQuery.get('drawplayerReference')==='passive-atmosphere'")
        && historicalDisplaySource.includes("historicalPassiveAtmosphereReference?drawTransitioned('passiveAtmosphere'")
        && !historicalDisplaySource.includes("render:frame=>drawTransitioned('passiveAtmosphere',true")
        && ziloMainSource.includes("drawplayerReference === 'passive-atmosphere'")
        && ziloMainSource.includes('withholdPassiveAtmosphere: historicalPassiveAtmosphereReference')
        && cyclopsDisplaySource.includes('ZILO_PASSIVE_ATMOSPHERE_ENTITY_IDS.includes(entity.id)'),
        'the pass-6 A/B query restores the passive field while mutually withholding only its two Cyclops owners');

    doc.getElementById('drawOptionsToggle').click();
    check(!doc.getElementById('drawOptions').hidden
        && doc.getElementById('drawOptionsToggle').getAttribute('aria-expanded') === 'true',
        'the original ellipsis display-options interaction still opens');
    doc.getElementById('drawOptionsToggle').click();

    let fullscreenRequests = 0;
    doc.getElementById('displayUnit').requestFullscreen = async () => { fullscreenRequests++; };
    await api.toggleFullscreen();
    check(fullscreenRequests === 1,
        'fullscreen requests the original physical display object rather than replacing the player UI');

    check(api.display.instances.size === 3 && api.display.world.compounds.length === 3,
        'the display consumes exactly three named CompoundInstances');
    check(MODES.every(({ mode, definition }) => api.display.getCompound(mode)?.definitionId === definition),
        'Eye, FAIR and RANDOM retain their production CompoundDefinition identities');
    const allChildIds = api.display.world.compounds.flatMap((instance) => instance.childIds);
    check(allChildIds.length < api.display.world.entities.size
        && allChildIds.every((id) => api.display.world.getEntity(id)),
        'compound children remain ordinary entities beside independent living-room content');
    const roomEntities = api.display.getRoomEntities();
    check(roomEntities.length > 8
        && roomEntities.some((entity) => entity.components?.surface)
        && roomEntities.some((entity) => entity.components?.light)
        && roomEntities.some((entity) => entity.components?.emitter),
        'the original living-room intent is reconstructed with real Cyclops surfaces, light and particles');
    const roomRoles = new Set(roomEntities.flatMap((entity) => [...(entity.tags ?? [])]));
    const roomSurfaces = roomEntities.filter((entity) => entity.components?.surface);
    check(['background-frame', 'mechanism-mount', 'foreground-floor', 'foreground-edge']
        .every((role) => roomRoles.has(role))
        && roomEntities.some((entity) => entity.components?.surface?.definitionId === 'zilo-room-mechanism-recess'),
        'Living Display v2 authors a deliberate background, mechanism home and foreground edge from ordinary entities');
    check(roomEntities.filter((entity) => entity.tags?.has('background-frame'))
        .every((entity) => entity.position.y < 180)
        && roomEntities.filter((entity) => entity.tags?.has('foreground-floor') || entity.tags?.has('foreground-edge'))
            .every((entity) => entity.position.y > 275)
        && roomEntities.filter((entity) => entity.tags?.has('mechanism-mount'))
            .every((entity) => Math.hypot(entity.position.x - 320, entity.position.y - 174) < 90),
        'the three depth regions come from authored spatial placement rather than a new layer coordinate');
    check(roomSurfaces.every((entity) => !api.display.presentation.getActiveResponseNames(entity.id).includes('withheld')),
        'the Cyclops-authored room now reaches the transparent product compositor instead of remaining a hidden proof world');
    const roomLights = roomEntities.filter((entity) => entity.components?.light);
    const ceilingPoints = roomEntities.filter((entity) => entity.tags?.has('ceiling-point'));
    const horizonBridge = roomEntities.find((entity) => entity.tags?.has('horizon-bridge'));
    const ambientFloorSources = roomEntities.filter((entity) => entity.tags?.has('ambient-floor-source'));
    const ambientFloorReceivers = roomEntities.filter((entity) =>
        entity.components?.presentation?.responses?.[ZILO_AMBIENT_FLOOR_RESPONSE]);
    const edgeVibranceEntities = ZILO_EDGE_VIBRANCE_ENTITY_IDS
        .map((id) => api.display.world.getEntity(id));
    const sideAmbienceEntities = ZILO_SIDE_AMBIENCE_ENTITY_IDS
        .map((id) => api.display.world.getEntity(id));
    const sideAmbienceSurfaces = sideAmbienceEntities.filter((entity) =>
        entity?.components?.presentation?.responses?.[ZILO_SIDE_AMBIENCE_RESPONSE]);
    const sideAmbienceSources = sideAmbienceEntities.filter((entity) =>
        entity?.tags?.has?.('ambient-side-source'));
    const passiveAtmosphereEntities = ZILO_PASSIVE_ATMOSPHERE_ENTITY_IDS
        .map((id) => api.display.world.getEntity(id));
    const localRoomLights = roomLights.filter((entity) =>
        entity.components.light.type === 'point'
        && !entity.tags?.has('ceiling-point') && !entity.tags?.has('horizon-bridge')
        && !entity.tags?.has('ambient-floor-source')
        && !entity.tags?.has('ambient-side-source')
        && !ZILO_EDGE_VIBRANCE_ENTITY_IDS.includes(entity.id));
    check(localRoomLights.length === 3
        && localRoomLights
            .every((entity) => entity.components.light.range <= 164 && entity.components.light.intensity <= 0.15)
        && roomLights.filter((entity) => entity.components?.manaicLightResponse?.kinds?.includes('audio-presence')
            && !entity.tags?.has('ambient-floor-source')
            && !entity.tags?.has('ambient-side-source')
            && !ZILO_EDGE_VIBRANCE_ENTITY_IDS.includes(entity.id)).length === 1,
        'three restrained local light pools coexist with one selectively audio-responsive ambient owner');
    check(horizonBridge?.position.x === 320 && horizonBridge.position.y === 247
        && horizonBridge.components.renderable.width === 520
        && horizonBridge.components.presentation.responses.depthPlacement.visual.depth === -14
        && typeof horizonBridge.components.renderable.color === 'object'
        && horizonBridge.components.light?.type === 'point'
        && horizonBridge.components.light.intensity === 0.012
        && horizonBridge.components.light.range === 196
        && horizonBridge.components.manaicLightResponse?.kinds.join('|')
            === 'audio-structure|track-transition-handoff|track-transition-arrive'
        && shippingMigrationV2.cyclops.structuredColourCount === 1
        && shippingMigrationV2.cyclops.pointLightCount === 1
        && shippingMigrationV2.cyclops.measuredStructureReceiverCount === 1
        && shippingMigrationV2.cyclops.transitionReceiverCount === 1,
        'the migrated horizon preserves its authored span/depth with restrained Surface/Light/audio relationships');
    check(ambientFloorSources.length === 2
        && ambientFloorSources.every((entity) => entity.components.light?.type === 'point'
            && entity.components.presentation?.base?.opacity === 0
            && entity.position.y >= 250
            && (entity.position.x <= 208 || entity.position.x >= 432)
            && entity.components.light.intensity <= 0.08
            && entity.components.light.range === 420
            && entity.components.manaicLightResponse?.kinds.includes('audio-presence'))
        && ambientFloorReceivers.length === 7
        && ambientFloorReceivers.every((entity) =>
            api.display.presentation.getActiveResponseNames(entity.id).includes(ZILO_AMBIENT_FLOOR_RESPONSE))
        && shippingMigrationV3.cyclops.pointLightCount === 2
        && shippingMigrationV3.cyclops.measuredPresenceReceiverCount === 2
        && shippingMigrationV3.cyclops.transitionReceiverCount === 2,
        'the migrated ambient floor uses existing floor presentation and two restrained lower-flank Light sources');
    check(edgeVibranceEntities.length === 4
        && edgeVibranceEntities.every((entity) => entity
            && typeof entity.components.renderable.color === 'object'
            && entity.components.presentation.responses[ZILO_EDGE_VIBRANCE_RESPONSE]?.semantic?.meaning
                === 'display-edge-vibrance'
            && entity.components.light?.type === 'point'
            && entity.components.light.intensity <= 0.012
            && entity.components.light.range <= 184)
        && shippingMigrationV4.cyclops.structuredColourCount === 4
        && shippingMigrationV4.cyclops.pointLightCount === 4,
        'the migrated edge preserves one restrained authored enclosure through structured colour and ordinary Point Lights');
    check(edgeVibranceEntities.every((entity) =>
        entity.components.manaicLightResponse?.kinds?.join('|') === 'audio-presence')
        && shippingMigrationV4.cyclops.measuredPresenceReceiverCount === 4,
        'edge vibrance accepts only truthful broad measured presence and invents no per-band edge analyser');
    check(sideAmbienceSurfaces.length === 2
        && sideAmbienceSurfaces.every((entity) => entity
            && entity.components.surface.definitionId === 'zilo-room-side'
            && typeof entity.components.renderable.color === 'object'
            && entity.components.presentation.responses[ZILO_SIDE_AMBIENCE_RESPONSE]?.semantic?.meaning
                === 'ambient-side-colour-field')
        && shippingMigrationV5.cyclops.structuredColourCount === 2,
        'the migrated side field preserves two structured-colour Surface receivers at the room flanks');
    check(sideAmbienceSources.length === 2
        && sideAmbienceSources.every((entity) => entity.components.light?.type === 'point'
            && entity.components.presentation?.base?.opacity === 0
            && entity.position.y < 120.3
            && (entity.position.x <= 88 || entity.position.x >= 552)
            && entity.components.light.intensity <= 0.06
            && entity.components.light.range === 360
            && entity.components.manaicLightResponse?.kinds?.join('|') === 'audio-presence')
        && shippingMigrationV5.cyclops.pointLightCount === 2
        && shippingMigrationV5.cyclops.measuredPresenceReceiverCount === 2,
        'two invisible bounded sources preserve broad side illumination through existing Light ownership');
    check(passiveAtmosphereEntities.length === 2
        && passiveAtmosphereEntities.every(Boolean)
        && passiveAtmosphereEntities[0].components.light?.type === 'ambient'
        && passiveAtmosphereEntities[0].components.light.intensity === 0.16
        && passiveAtmosphereEntities[0].components.manaicLightResponse?.kinds?.includes('audio-presence')
        && passiveAtmosphereEntities[1].components.emitter?.definitionId === 'zilo-ambient-motes'
        && shippingMigrationV6.cyclops.emitterDefinitionIds.join('|') === 'zilo-ambient-motes'
        && shippingMigrationV6.cyclops.measuredPresenceReceiverCount === 1,
        'the migrated atmosphere reuses one restrained ambient illumination owner and the existing sparse room motes');
    check(ceilingPoints.length === 4
        && ceilingPoints.every((entity) => entity.components.light?.type === 'point'
            && entity.components.light.intensity <= 0.016
            && entity.components.light.range <= 34
            && entity.components.manaicLightResponse?.enabled
            && entity.components.manaicLightResponse.kinds.join('|') === 'audio-detail')
        && shippingMigration.cyclops.structuredColourCount === 4
        && shippingMigration.cyclops.pointLightCount === 4
        && shippingMigration.cyclops.measuredDetailReceiverCount === 4,
        'the migrated ceiling role uses sparse structured-colour fixtures with restrained Light-owned measured-detail response');
    check(ceilingPoints.every((entity) => entity.position.y >= 72 && entity.position.y <= 112)
        && Math.min(...ceilingPoints.map((entity) => entity.position.x)) === 150
        && Math.max(...ceilingPoints.map((entity) => entity.position.x)) === 492,
        'the authored replacement retains the historical ceiling role across the logical display without becoming foreground spectacle');
    const floorSurface = api.display.world.getEntity('zilo-room-floor-1');
    const thresholdSurface = api.display.world.getEntity('zilo-room-threshold-1');
    const sideSurfaces = ['zilo-room-side-left', 'zilo-room-side-right']
        .map((id) => api.display.world.getEntity(id));
    const floorDefinition = getSurfaceDefinition(floorSurface.components.surface.definitionId);
    const thresholdDefinition = getSurfaceDefinition(thresholdSurface.components.surface.definitionId);
    check(ZILO_LIVING_DISPLAY_ID === 'zilo-living-display-v2'
        && floorDefinition.imageReflection === true && floorDefinition.reflectionOpacity === 0.11
        && floorDefinition.roughness === 0.78
        && thresholdDefinition.imageReflection === true && thresholdDefinition.reflectionOpacity === 0.075
        && sideSurfaces.every((entity) => entity.components.surface.imageReflection === false),
        'rough floor/threshold image reflections remain faint while vertical sides use material response without a false horizontal flip');
    const ambientMotes = getEmitterDefinition('zilo-ambient-motes');
    check(ambientMotes?.maxParticles === 20 && ambientMotes?.emission?.rate === 1.8,
        'atmospheric motes remain a sparse bounded accent rather than wallpaper');
    const roomSnapshot = api.snapshotWorld();
    const roomEntrySnapshot = roomSnapshot.entities.filter(({ id }) => id.startsWith('zilo-room-'));
    const { world: reloadedRoomWorld } = buildWorldFromMapData(structuredClone(roomSnapshot));
    const reloadedRoomEntries = serializeWorld(reloadedRoomWorld).entities.filter(({ id }) => id.startsWith('zilo-room-'));
    check(JSON.stringify(reloadedRoomEntries) === JSON.stringify(roomEntrySnapshot)
        && reloadedRoomWorld.getEntity('zilo-room-mechanism-recess-1')?.components?.surface?.definitionId === 'zilo-room-mechanism-recess'
        && reloadedRoomWorld.getEntity('zilo-room-threshold-1')?.components?.surface?.definitionId === 'zilo-room-threshold'
        && reloadedRoomWorld.getEntity('zilo-room-star-a')?.components?.light?.intensity === 0.016
        && reloadedRoomWorld.getEntity('zilo-room-star-d')?.components?.manaicLightResponse?.kinds?.join('|') === 'audio-detail'
        && reloadedRoomWorld.getEntity('zilo-room-horizon-rail')?.components?.light?.intensity === 0.012
        && reloadedRoomWorld.getEntity('zilo-room-horizon-rail')?.components?.manaicLightResponse?.id
            === 'zilo-audio-structure-horizon-bridge'
        && reloadedRoomWorld.getEntity('zilo-room-ambient-floor-left')?.components?.light?.range === 420
        && reloadedRoomWorld.getEntity('zilo-room-ambient-floor-right')?.components?.manaicLightResponse?.kinds?.includes('audio-presence')
        && reloadedRoomWorld.getEntity('zilo-room-floor-1')?.components?.presentation?.responses?.[ZILO_AMBIENT_FLOOR_RESPONSE]?.semantic?.meaning
            === 'ambient-floor-field'
        && ZILO_EDGE_VIBRANCE_ENTITY_IDS.every((id) =>
            reloadedRoomWorld.getEntity(id)?.components?.presentation?.responses?.[ZILO_EDGE_VIBRANCE_RESPONSE]?.semantic?.meaning
                === 'display-edge-vibrance')
        && ['zilo-room-side-left', 'zilo-room-side-right'].every((id) =>
            reloadedRoomWorld.getEntity(id)?.components?.presentation?.responses?.[ZILO_SIDE_AMBIENCE_RESPONSE]?.semantic?.meaning
                === 'ambient-side-colour-field')
        && ['zilo-room-ambient-side-left', 'zilo-room-ambient-side-right'].every((id) =>
            reloadedRoomWorld.getEntity(id)?.components?.manaicLightResponse?.kinds?.join('|') === 'audio-presence')
        && reloadedRoomWorld.getEntity('zilo-room-ambient-light')?.components?.light?.type === 'ambient'
        && reloadedRoomWorld.getEntity('zilo-room-motes')?.components?.emitter?.definitionId === 'zilo-ambient-motes',
        'the complete authored room identity and parameters survive the real MapData save/reload boundary');
    await delay(win, 500);
    const particleProofAt = win.performance.now();
    // Advance the real particle owner in its own bounded <=250 ms steps.
    // At the authored 1.8/s rate a single clamped step cannot truthfully
    // guarantee a mote; one full second can.
    for (let step = 0; step <= 4; step++) {
        api.display.particles.update(particleProofAt + step * 250);
    }
    const roomParticles = api.display.particles.getRenderParticles(particleProofAt + 1000);
    check(roomParticles.world.length + roomParticles.screen.length > 0,
        'the room emitter produces real ParticleSystem expression');
    check(![...api.display.world.entities.values()].some((entity) => /ziloplayer|compound/i.test(entity.type ?? '')),
        'the player introduces no flattened product or compound render entity');
    check(api.display.renderer.constructor.name === 'CanvasRenderer'
        && api.display.scene.constructor.name === 'SceneSystem'
        && api.display.light.constructor.name === 'LightSystem'
        && api.display.reflection.constructor.name === 'ReflectionSystem',
        'CanvasRenderer, Scene, Light and Reflection retain Cyclops ownership');
    check([...api.display.world.entities.values()].some((entity) => {
        const color = entity.components?.renderable?.color;
        return color && typeof color === 'object';
    }), 'structured Infinite Colour identity survives inside the consumed assets');

    for (const config of MODES) {
        api.setEngine(config.mode);
        await delay(win, 300);
        const instance = api.display.getCompound(config.mode);
        const target = instance.childIds
            .map((id) => api.display.world.getEntity(id))
            .find((entity) => entity.tags?.has?.(config.tag));
        check(api.state.engine === config.mode
            && api.display.activeMode === config.mode
            && api.display.scene.instance?.definition.id === config.scene
            && api.sourceDisplay.inspection().mode === config.mode,
            `${config.mode.toUpperCase()}: the original mode control selects the authored Cyclops Scene`);
        check(api.display.presentation.getActiveMotion(target.id, 'transient')?.clip.id === config.clip,
            `${config.mode.toUpperCase()}: selection performs through Scene and Motion ownership`);
        const inactiveChildren = MODES.filter(({ mode }) => mode !== config.mode)
            .flatMap(({ mode }) => api.display.getCompound(mode).childIds);
        const activeVisible = instance.childIds.filter((id) =>
            api.display.presentation.getState(api.display.world.getEntity(id), win.performance.now()).visible).length;
        const inactiveHidden = inactiveChildren.filter((id) =>
            !api.display.presentation.getState(api.display.world.getEntity(id), win.performance.now()).visible).length;
        check(activeVisible === instance.childIds.length && inactiveHidden === inactiveChildren.length,
            `${config.mode.toUpperCase()}: only the selected mechanism is present`);
    }

    // Zilo Direct Presence v1 reuses the recovered display's logical mapper,
    // Cyclops Camera and the existing semantic Eye channel. It is intentionally
    // sparse: enter waits, jitter is ignored, one LOOK settles, and product
    // meaning keeps priority.
    const directPresenceWorldBefore = JSON.stringify(api.snapshotWorld());
    const displayUnit = doc.getElementById('displayUnit');
    const pointerAt = (type, logicalPoint) => {
        const rect = canvas.getBoundingClientRect();
        const scale = Math.min(rect.width / 987, rect.height / 610);
        const offsetX = (rect.width - 987 * scale) * 0.5;
        const offsetY = (rect.height - 610 * scale) * 0.5;
        const EventType = win.PointerEvent ?? win.MouseEvent;
        displayUnit.dispatchEvent(new EventType(type, {
            clientX: rect.left + offsetX + logicalPoint.x * scale,
            clientY: rect.top + offsetY + logicalPoint.y * scale,
            bubbles: true,
        }));
    };

    const impulseBeforePointer = api.display.manaic.getLastImpulse()?.impulse?.id ?? null;
    pointerAt('pointerenter', { x: 790, y: 250 });
    const pendingDirectPresence = api.getDirectPresenceInspection();
    await delay(win, 280);
    const noticedRight = api.getDirectPresenceInspection();
    check(pendingDirectPresence.inside && !pendingDirectPresence.active
        && pendingDirectPresence.limits.enterDelayMs === 240
        && noticedRight.active && noticedRight.direction === 'right'
        && noticedRight.winningResponse?.semanticInput === 'zilo:direct-presence.look-right'
        && noticedRight.winningResponse.priority === 46,
        'pointer entry becomes one delayed, lower-priority rightward Eye acknowledgement rather than continuous tracking');
    const acknowledgementCount = noticedRight.history.filter(({ type }) => type === 'acknowledge').length;
    pointerAt('pointermove', { x: 800, y: 254 });
    await delay(win, 70);
    const jitterInspection = api.getDirectPresenceInspection();
    check(jitterInspection.history.filter(({ type }) => type === 'acknowledge').length === acknowledgementCount
        && jitterInspection.latest.logical.x > 790
        && jitterInspection.latest.world
        && jitterInspection.limits.materialDistance === 92,
        'small pointer jitter updates truthful spatial inspection without retriggering LOOK');
    await delay(win, 760);
    const stationaryInspection = api.getDirectPresenceInspection();
    check(!stationaryInspection.active
        && stationaryInspection.inside
        && stationaryInspection.history.at(-1)?.type === 'settle'
        && stationaryInspection.winningResponse?.semanticInput === 'vibe:attention.idle',
        'a stationary pointer lets the Eye settle naturally back to its authored VIBE attention');

    pointerAt('pointermove', { x: 170, y: 245 });
    await delay(win, 40);
    const noticedLeft = api.getDirectPresenceInspection();
    check(noticedLeft.active && noticedLeft.direction === 'left'
        && noticedLeft.winningResponse?.motionClip === 'mechanical-eye-focus-left'
        && noticedLeft.history.filter(({ type }) => type === 'acknowledge').length === acknowledgementCount + 1,
        'one materially changed logical position earns a bounded leftward LOOK through existing Motion ownership');

    api.display.presentVibeAttention('considering', { id: 'direct-presence-priority', cause: 'validation-priority' });
    const priorityInspection = api.getDirectPresenceInspection();
    const priorityLook = api.display.eye.getInspection(win.performance.now()).channels.find(({ channel }) => channel === 'look');
    check(priorityInspection.active
        && priorityLook.winner?.semanticInput === 'vibe:attention.considering'
        && priorityLook.winner.priority > 46
        && priorityLook.suppressed.some(({ performanceId }) => performanceId === 'eye-direct-presence-left'),
        'genuine VIBE meaning wins the existing LOOK channel while user presence remains a truthful suppressed candidate');

    const signalBeforePointer = api.sourceDisplay.audioExpression();
    check((api.display.manaic.getLastImpulse()?.impulse?.id ?? null) === impulseBeforePointer
        && api.sourceDisplay.audioExpression().pathId === signalBeforePointer.pathId
        && api.sourceDisplay.audioExpression().sequence === signalBeforePointer.sequence,
        'direct presence adds no Manaic impulse, particle effect or competing audio-analysis path');

    api.display.performTrackTransitionPhase('handoff', { id: 'direct-presence-transition', reason: 'next', fromIndex: 0, toIndex: 1 });
    pointerAt('pointermove', { x: 830, y: 260 });
    const transitionPriority = api.getDirectPresenceInspection();
    check(!transitionPriority.active
        && transitionPriority.suppression.cause === 'track-transition:handoff'
        && transitionPriority.suppression.remainingMs > 0,
        'track-transition meaning clears and suppresses pointer acknowledgement deterministically');
    await delay(win, 600);
    const resumedPresence = api.getDirectPresenceInspection();
    check(resumedPresence.active && resumedPresence.direction === 'right'
        && resumedPresence.history.some(({ type, cause }) => type === 'acknowledge' && cause === 'meaning-settled'),
        'spatial acknowledgement may resume once the meaningful transition has settled');

    pointerAt('pointerleave', { x: 1000, y: 250 });
    await delay(win, 220);
    const leftDisplay = api.getDirectPresenceInspection();
    check(!leftDisplay.inside && !leftDisplay.active
        && leftDisplay.history.some(({ type }) => type === 'leave')
        && leftDisplay.limits.pendingTimers === 0,
        'pointer leave removes every direct-presence response after one short natural settle');

    api.setEngine('fair');
    await delay(win, 300);
    pointerAt('pointerenter', { x: 760, y: 240 });
    await delay(win, 280);
    const fairPointer = api.getDirectPresenceInspection();
    api.setEngine('random');
    await delay(win, 300);
    pointerAt('pointermove', { x: 170, y: 240 });
    const randomPointer = api.getDirectPresenceInspection();
    check(!fairPointer.eligible && !fairPointer.active
        && !randomPointer.eligible && !randomPointer.active
        && !api.display.eye.getInspection(win.performance.now()).instances.some(({ input }) => input.startsWith('zilo:direct-presence.')),
        'FAIR and RANDOM keep their own identities and receive no forced pointer-following behavior');
    pointerAt('pointerleave', { x: 1000, y: 240 });
    api.setEngine('vibe');
    await delay(win, 300);
    check(JSON.stringify(api.snapshotWorld()) === directPresenceWorldBefore
        && api.getDirectPresenceInspection().persistence.includes('never authored MapData')
        && api.getDirectPresenceInspection().history.length <= 24,
        'direct-presence provenance stays bounded and never mutates authored World or MapData truth');

    // Zilo Presence Choreography v1 uses only the existing generic withheld
    // presentation seam. These checks prove the authored homes and the six
    // directed handoffs without promoting a PresenceSystem or blend stack.
    const presenceWorldBefore = JSON.stringify(api.snapshotWorld());
    let presenceInspection = api.display.getPresenceInspection(win.performance.now());
    const mechanismEntries = Object.values(presenceInspection.mechanisms);
    const authoredHomes = mechanismEntries.map(({ anchor }) => `${anchor.x}:${anchor.y}`);
    check(presenceInspection.schema === 'ZILO_PRESENCE_CHOREOGRAPHY_V1'
        && presenceInspection.limits.revealDelayMs === 90
        && presenceInspection.limits.settleMs === 260
        && new Set(authoredHomes).size === 3,
        'FAIR, RANDOM and VIBE remain available in three subtle authored mechanism homes');
    check(presenceInspection.mechanisms.vibe.state === 'resting'
        && presenceInspection.mechanisms.vibe.present
        && ['fair', 'random'].every((mode) => presenceInspection.mechanisms[mode].state === 'withheld'
            && !presenceInspection.mechanisms[mode].present),
        'the selected mechanism rests Present while the two unselected mechanisms remain truthfully withheld');

    api.setEngine('fair');
    await delay(win, 300);
    const directedHandoffs = [
        ['fair', 'random'],
        ['random', 'vibe'],
        ['vibe', 'fair'],
        ['fair', 'vibe'],
        ['vibe', 'random'],
        ['random', 'fair'],
    ];
    const handoffProofs = [];
    for (const [fromMode, toMode] of directedHandoffs) {
        api.setEngine(toMode);
        const immediate = api.display.getPresenceInspection(win.performance.now());
        const handoff = immediate.history.filter(({ type }) => type === 'handoff').at(-1);
        await delay(win, 110);
        const sharedMoment = api.display.getPresenceInspection(win.performance.now());
        await delay(win, 180);
        const settled = api.display.getPresenceInspection(win.performance.now());
        handoffProofs.push({ fromMode, toMode, immediate, handoff, sharedMoment, settled });
    }
    check(handoffProofs.every(({ fromMode, toMode, immediate }) =>
        immediate.mechanisms[fromMode].state === 'settling'
        && immediate.mechanisms[fromMode].present
        && immediate.mechanisms[toMode].state === 'arriving'
        && !immediate.mechanisms[toMode].present),
        'all six mode handoffs begin as a restrained outgoing SETTLE and withheld incoming ARRIVE');
    check(handoffProofs.every(({ fromMode, toMode, sharedMoment }) =>
        sharedMoment.mechanisms[fromMode].present
        && sharedMoment.mechanisms[toMode].present),
        'each handoff has one brief authored overlap instead of an instantaneous graphical switch');
    check(handoffProofs.every(({ toMode, settled }) => Object.entries(settled.mechanisms)
        .every(([mode, mechanism]) => mode === toMode
            ? mechanism.present && mechanism.state === 'resting'
            : !mechanism.present && mechanism.state === 'withheld')),
        'all six handoffs settle to one Present mechanism and two withheld mechanisms');
    const vibeToFair = handoffProofs.find(({ fromMode, toMode }) => fromMode === 'vibe' && toMode === 'fair')?.handoff;
    const vibeToRandom = handoffProofs.find(({ fromMode, toMode }) => fromMode === 'vibe' && toMode === 'random')?.handoff;
    check(vibeToFair?.acknowledgement?.semanticEvent === 'eye.focus-left'
        && vibeToRandom?.acknowledgement?.semanticEvent === 'eye.focus-right'
        && vibeToFair.acknowledgement.accepted && vibeToRandom.acknowledgement.accepted,
        'the Eye acknowledges its two neighbouring homes through existing LOOK semantics');

    api.display.setPlaybackPresence(true, { cause: 'validation-playing', trackIndex: 0 });
    presenceInspection = api.display.getPresenceInspection(win.performance.now());
    const focalMode = api.display.activeMode;
    api.display.setPlaybackPresence(false, { cause: 'validation-paused', trackIndex: 0 });
    const restingPresence = api.display.getPresenceInspection(win.performance.now());
    check(presenceInspection.mechanisms[focalMode].state === 'focal'
        && restingPresence.mechanisms[focalMode].state === 'resting'
        && restingPresence.mechanisms[focalMode].present,
        'genuine playback makes only the selected mechanism focal and pause returns it to its authored resting presence');

    api.display.reflection.update(win.performance.now());
    presenceInspection = api.display.getPresenceInspection(win.performance.now());
    check(presenceInspection.mechanisms[focalMode].activeLightChildren > 0
        && presenceInspection.mechanisms[focalMode].reflectedSurfaceChildren > 0
        && Object.entries(presenceInspection.mechanisms).filter(([mode]) => mode !== focalMode)
            .every(([, mechanism]) => mechanism.activeLightChildren === 0
                && mechanism.reflectedSurfaceChildren === 0),
        'Light and Reflection ownership follow presence while withheld mechanisms remain environmentally silent');

    api.setEngine('random');
    api.setEngine('vibe');
    api.setEngine('fair');
    await delay(win, 300);
    const rapidPresence = api.display.getPresenceInspection(win.performance.now());
    check(rapidPresence.activeMode === 'fair' && rapidPresence.pendingTimers === 0
        && Object.entries(rapidPresence.mechanisms).every(([mode, mechanism]) => mode === 'fair'
            ? mechanism.present && mechanism.state === 'resting'
            : !mechanism.present && mechanism.state === 'withheld'),
        'rapid RANDOM → VIBE → FAIR replacement resolves deterministically to the latest request');

    api.setEngine('vibe');
    const handoffsBeforeTrackPhase = api.display.getPresenceInspection(win.performance.now()).history
        .filter(({ type }) => type === 'handoff').length;
    const trackPhaseDuringHandoff = api.display.performTrackTransitionPhase('handoff', {
        id: 'validation-presence-track-handoff', reason: 'next', fromIndex: 0, toIndex: 1,
    });
    await delay(win, 300);
    const coexistencePresence = api.display.getPresenceInspection(win.performance.now());
    check(trackPhaseDuringHandoff.event === 'zilo:track-transition.handoff'
        && coexistencePresence.activeMode === 'vibe'
        && coexistencePresence.pendingTimers === 0
        && coexistencePresence.history.filter(({ type }) => type === 'handoff').length === handoffsBeforeTrackPhase,
        'track transition performance coexists with mode presence without becoming another mode handoff');
    check(coexistencePresence.history.length <= coexistencePresence.limits.history
        && coexistencePresence.history.some(({ type, fromMode, toMode }) =>
            type === 'handoff' && fromMode === 'fair' && toMode === 'vibe')
        && api.display.observation.getRecent().some(({ type }) => type === 'zilo.presence-handoff'),
        'mode request → presence handoff → receiver state remains bounded and inspectable');
    check(JSON.stringify(api.snapshotWorld()) === presenceWorldBefore
        && !JSON.stringify(api.snapshotWorld()).includes('ZILO_PRESENCE_CHOREOGRAPHY_V1')
        && !JSON.stringify(api.snapshotWorld()).includes('zilo-presence-'),
        'presence choreography remains transient and never mutates authored World or MapData truth');

    // VIBE Attention Performance v1 is authored entirely in the optional Eye
    // definition and the existing three Eye channels. Product events supply
    // meaning; Scene/Motion remains the visible performer.
    const attentionWorldBefore = JSON.stringify(api.snapshotWorld());
    let attentionInspection = api.display.getVibeAttentionInspection(win.performance.now());
    check(api.display.eye.getInspection().validation.length === 0
        && attentionInspection.limits.history === 24
        && ['look', 'blink', 'pupil'].every((channel) =>
            attentionInspection.channels.some((entry) => entry.channel === channel)),
        'VIBE attention is valid authored LOOK/BLINK/PUPIL composition with bounded existing inspection');
    check(attentionInspection.present && attentionInspection.activeState === 'idle'
        && attentionInspection.channels.some(({ channel, winner }) =>
            channel === 'look' && winner?.semanticInput === 'vibe:attention.idle')
        && api.display.scene.getRecentEvents().some(({ event }) => event === 'eye.close'),
        'selecting VIBE without playback produces a truthful settled IDLE Eye');

    const foundProof = api.display.performTrackTransitionPhase('handoff', {
        id: 'validation-vibe-attention-found',
        reason: 'next',
        fromIndex: 0,
        toIndex: 1,
        selectionMode: 'vibe',
        selectionProvenance: { decisionId: 'validation-found-decision', confidence: 'weak' },
    });
    attentionInspection = api.display.getVibeAttentionInspection(win.performance.now());
    check(foundProof.attentionState === 'found' && foundProof.attentionAccepted
        && attentionInspection.channels.some(({ channel, winner }) =>
            channel === 'look' && winner?.semanticInput === 'vibe:attention.found'
                && winner.motionClip === 'mechanical-eye-focus-right'),
        'evidence-supported continuity receives a restrained rightward FOUND acknowledgement');
    check(foundProof.eyeInput === 'track-transition:handoff' && foundProof.eyeAccepted
        && attentionInspection.channels.some(({ channel, winner }) =>
            channel === 'blink' && winner?.semanticInput === 'track-transition:handoff'),
        'FOUND composes with the existing mechanical blink HANDOFF instead of replacing it');

    const uncertainProof = api.display.performTrackTransitionPhase('handoff', {
        id: 'validation-vibe-attention-uncertain',
        reason: 'next',
        fromIndex: 0,
        toIndex: 1,
        selectionMode: 'vibe',
        selectionProvenance: { decisionId: 'validation-uncertain-decision', confidence: 'fallback' },
    });
    attentionInspection = api.display.getVibeAttentionInspection(win.performance.now());
    check(uncertainProof.attentionState === 'uncertain' && uncertainProof.attentionAccepted
        && attentionInspection.channels.some(({ channel, winner }) =>
            channel === 'look' && winner?.semanticInput === 'vibe:attention.uncertain'
                && winner.motionClip === 'mechanical-eye-focus-centre'),
        'insufficient evidence receives a distinguishable re-centred UNCERTAIN acknowledgement');
    const attentionTrace = attentionInspection.events;
    check(attentionTrace.some(({ state, decisionId, semanticAccepted }) =>
        state === 'found' && decisionId === 'validation-found-decision' && semanticAccepted)
        && attentionTrace.some(({ state, decisionId, semanticAccepted }) =>
            state === 'uncertain' && decisionId === 'validation-uncertain-decision' && semanticAccepted),
        'decision evidence → Eye semantic request → accepted performance remains inspectable');
    api.display.presentVibeAttention('idle', { cause: 'validation-reset' }, { replace: true });
    check(JSON.stringify(api.snapshotWorld()) === attentionWorldBefore,
        'all VIBE attention state is transient presentation and never mutates authored World truth');

    const nowMs = win.performance.now();
    api.display.presentation.update(nowMs);
    api.display.light.update(nowMs);
    api.display.particles.update(nowMs);
    api.display.reflection.update(nowMs);
    const activeMode = MODES.find(({ mode }) => mode === api.state.engine);
    const activeSurface = api.display.getCompound(activeMode.mode).childIds
        .map((id) => api.display.world.getEntity(id))
        .find((entity) => entity.components?.surface);
    check(Object.values(api.display.light.sampleAt(activeSurface.position, nowMs))
        .some((value) => typeof value === 'number' && Math.abs(value) > 0.001),
        'the selected mechanism retains genuine LightSystem response');
    const reflectedIds = new Set(api.display.reflection.getRenderReflections().map((entry) => entry.surfaceEntityId));
    check(reflectedIds.has(activeSurface.id),
        'the selected mechanism retains genuine ReflectionSystem response');

    api.display.setAudioExpressionSource(null);
    const audioWorldBefore = JSON.stringify(api.snapshotWorld());
    const bridgeSignal = new MeasuredAudioSignal({ pathId: 'validation-real-signal-path', attackMs: 1, releaseMs: 180 });
    const measuredNow = win.performance.now();
    const measuredCrest = bridgeSignal.update(
        { overall: 0.62, low: 0.7, mid: 0.5, high: 0.58 },
        { active: true, nowMs: measuredNow },
    );
    const bridgeInspection = api.display.applyAudioExpression(measuredCrest, measuredNow);
    const presenceResponse = bridgeInspection.responses.find((entry) => entry.responseId === 'presence');
    const weightResponse = bridgeInspection.responses.find((entry) => entry.responseId === 'weight');
    const structureResponse = bridgeInspection.responses.find((entry) => entry.responseId === 'structure');
    const detailResponse = bridgeInspection.responses.find((entry) => entry.responseId === 'detail');
    check([presenceResponse, weightResponse, structureResponse, detailResponse]
        .every((entry) => entry?.measurementId === `validation-real-signal-path:${measuredCrest.sequence}`),
        'one measured crest becomes four inspectable authored roles from one authoritative signal');
    check(presenceResponse.receivers.some((receiver) => receiver.domain === 'light' && receiver.accepted)
        && presenceResponse.receivers.every((receiver) => receiver.domain === 'light'),
        'overall presence reaches only the restrained ambient Light response');
    check(ambientFloorSources.every((source) => presenceResponse.receivers.some((receiver) =>
        receiver.domain === 'light' && receiver.receiverId === source.id && receiver.accepted)
        && api.display.light.getManaicResponseProvenance(source.id, measuredNow + 20)
            ?.sourceEvent?.event === 'audio:expression.presence'),
        'truthful measured overall presence reaches both migrated floor sources through Manaic and LightSystem');
    check(edgeVibranceEntities.every((entity) => presenceResponse.receivers.some((receiver) =>
        receiver.domain === 'light' && receiver.receiverId === entity.id && receiver.accepted)
        && api.display.light.getManaicResponseProvenance(entity.id, measuredNow + 20)
            ?.sourceEvent?.event === 'audio:expression.presence'),
        'truthful measured overall presence reaches the migrated edge through existing Manaic and LightSystem ownership');
    check(sideAmbienceSources.every((entity) => presenceResponse.receivers.some((receiver) =>
        receiver.domain === 'light' && receiver.receiverId === entity.id && receiver.accepted)
        && api.display.light.getManaicResponseProvenance(entity.id, measuredNow + 20)
            ?.sourceEvent?.event === 'audio:expression.presence'),
        'truthful measured overall presence reaches both side sources through Manaic and LightSystem');
    check(presenceResponse.receivers.some((receiver) =>
        receiver.domain === 'light' && receiver.receiverId === 'zilo-room-ambient-light' && receiver.accepted)
        && api.display.light.getManaicResponseProvenance('zilo-room-ambient-light', measuredNow + 20)
            ?.sourceEvent?.event === 'audio:expression.presence',
        'truthful measured overall presence reaches the migrated ambient enclosure through Manaic and LightSystem');
    check(weightResponse.receivers.some((receiver) => receiver.domain === 'surface' && receiver.accepted)
        && weightResponse.receivers.every((receiver) => receiver.domain === 'surface'),
        'measured low weight reaches only existing Surface/Reflection response ownership');
    check(structureResponse.receivers.some((receiver) => receiver.domain === 'light' && receiver.accepted)
        && structureResponse.receivers.every((receiver) => receiver.domain === 'light'),
        'measured mid structure reaches only the selected mechanism light family');
    check(structureResponse.receivers.some((receiver) => receiver.domain === 'light'
        && receiver.receiverId === horizonBridge.id && receiver.accepted)
        && api.display.light.getManaicResponseProvenance(horizonBridge.id, measuredNow + 20)
            ?.sourceEvent?.event === 'audio:expression.structure',
        'truthful measured mid structure reaches the migrated horizon through existing Manaic and Light ownership');
    const expressedMechanismChildren = new Set(api.display.getCompound(api.display.activeMode).childIds);
    const withheldMechanismLights = MODES.filter(({ mode }) => mode !== api.display.activeMode)
        .flatMap(({ mode }) => api.display.getCompound(mode).childIds)
        .map((id) => api.display.world.getEntity(id))
        .filter((entity) => entity?.components?.light);
    check(structureResponse.receivers.some(({ accepted, receiverId }) =>
        accepted && expressedMechanismChildren.has(receiverId))
        && withheldMechanismLights.every((entity) =>
            !api.display.presentation.getState(entity, measuredNow).visible)
        && Object.entries(api.display.getPresenceInspection(measuredNow).mechanisms)
            .filter(([mode]) => mode !== api.display.activeMode)
            .every(([, mechanism]) => mechanism.activeLightChildren === 0),
        'audio expression reaches the Present mechanism while withheld mechanisms produce no visible Light response');
    check(detailResponse.receivers.some((receiver) => receiver.domain === 'particles' && receiver.accepted),
        'measured high detail reaches the existing bounded ParticleSystem burst path');
    check(detailResponse.receivers.some((receiver) => receiver.domain === 'light' && receiver.accepted
        && ceilingPoints.some((entity) => entity.id === receiver.receiverId)),
        'measured high detail also reaches the migrated ceiling points through Manaic and LightSystem ownership');
    check(structureResponse.eyeWinner?.semanticInput === 'audio:measured-structure'
        && structureResponse.eyeWinner?.source?.kind === 'measured-audio-expression',
        'VIBE gives measured structure a restrained, lower-priority Eye pupil response with visible winner provenance');
    const activeMechanismEntities = api.display.getCompound('vibe').childIds
        .map((id) => api.display.world.getEntity(id));
    const activeMechanismLight = activeMechanismEntities.find((entity) => entity.components?.light);
    const activeMechanismSurface = activeMechanismEntities.find((entity) => entity.components?.surface);
    const structureLightProof = api.display.light.getManaicResponseProvenance(activeMechanismLight.id, measuredNow + 20);
    const weightSurfaceProof = api.display.reflection.getSurfaceResponseProvenance(activeMechanismSurface.id, measuredNow + 20);
    check(structureLightProof?.sourceEvent?.event === 'audio:expression.structure'
        && structureLightProof.effectiveIntensity > structureLightProof.authoredBaseIntensity
        && weightSurfaceProof?.sourceEvent?.event === 'audio:expression.weight'
        && weightSurfaceProof.expressedValue > weightSurfaceProof.authoredBase,
        'winning Light and Surface responses preserve measurement-to-visible-expression provenance');
    api.setEngine('fair');
    let nextCrest = bridgeSignal.update(
        { overall: 0.62, low: 0.7, mid: 0.5, high: 0.58 },
        { active: true, nowMs: measuredNow + 3500 },
    );
    let modeInspection = api.display.applyAudioExpression(nextCrest, measuredNow + 3500);
    const fairStructure = modeInspection.responses.filter((entry) => entry.responseId === 'structure').at(-1);
    api.setEngine('random');
    nextCrest = bridgeSignal.update(
        { overall: 0.62, low: 0.7, mid: 0.5, high: 0.58 },
        { active: true, nowMs: measuredNow + 7000 },
    );
    modeInspection = api.display.applyAudioExpression(nextCrest, measuredNow + 7000);
    const randomStructure = modeInspection.responses.filter((entry) => entry.responseId === 'structure').at(-1);
    check(fairStructure?.sceneEvent === 'fair.pulse'
        && randomStructure?.sceneEvent === 'random.reform'
        && fairStructure?.eyeWinner == null && randomStructure?.eyeWinner == null,
        'mid structure keeps FAIR calm and RANDOM reforming through their own Scene performances');
    check(modeInspection.responses.length >= 8
        && modeInspection.responses.length <= modeInspection.limits.trace
        && modeInspection.limits.trace === 12,
        'multi-role expression provenance remains strictly bounded');
    check(JSON.stringify(api.snapshotWorld()) === audioWorldBefore
        && !JSON.stringify(api.snapshotWorld()).includes('validation-real-signal-path'),
        'transient measured expression neither mutates authored World truth nor enters MapData');
    let releasedSignal = measuredCrest;
    const releaseStart = measuredNow + 7200;
    for (let index = 1; index <= 18; index++) {
        releasedSignal = bridgeSignal.update({}, { active: false, nowMs: releaseStart + index * 100 });
        api.display.applyAudioExpression(releasedSignal, releaseStart + index * 100);
    }
    api.display.eye.update(releaseStart + 2200);
    api.display.light.update(releaseStart + 2200);
    const settledInspection = api.display.getAudioExpressionInspection(releaseStart + 2200);
    check(settledInspection.neutral
        && settledInspection.responses.length <= settledInspection.limits.trace
        && !api.display.eye.getInspection(releaseStart + 2200).channels
            .some((channel) => channel.winner?.semanticInput === 'audio:measured-structure'),
        'silence settles authored response, Eye state and bounded provenance without a per-frame history');
    api.display.setAudioExpressionSource(() => api.sourceDisplay.audioExpression());

    api.display.render();
    const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let minimumLuma = 765;
    let maximumLuma = 0;
    for (let index = 0; index < pixels.length; index += 388) {
        const luma = pixels[index] + pixels[index + 1] + pixels[index + 2];
        minimumLuma = Math.min(minimumLuma, luma);
        maximumLuma = Math.max(maximumLuma, luma);
    }
    check(maximumLuma - minimumLuma > 40,
        'the real CanvasRenderer produces a non-flat living display');

    const beforeStop = JSON.stringify(api.snapshotWorld());
    api.display.stop();
    const stoppedPresence = api.display.getPresenceInspection(win.performance.now());
    check(!api.display.running && !api.display.scene.instance
        && api.display.getAudioExpressionInspection().responseCount === 0,
        'stopping discards display Scene and measured-audio runtime expression state');
    check(stoppedPresence.pendingTimers === 0 && stoppedPresence.history.length === 0
        && Object.values(stoppedPresence.mechanisms).every(({ state, present }) => state === 'withheld' && !present),
        'STOP clears every transient presence timer, trace and visible mechanism state');
    check(JSON.stringify(api.snapshotWorld()) === beforeStop,
        'STOP leaves Cyclops-authored World truth byte-identical');
    api.display.start();
    const restartedPresence = api.display.getPresenceInspection(win.performance.now());
    check(restartedPresence.pendingTimers === 0
        && restartedPresence.history.length === 0
        && restartedPresence.mechanisms[restartedPresence.activeMode].present
        && Object.entries(restartedPresence.mechanisms)
            .filter(([mode]) => mode !== restartedPresence.activeMode)
            .every(([, mechanism]) => !mechanism.present),
        'restart restores only the current product mechanism with no stale handoff residue');
    api.setEngine('fair');
    check(api.display.running && api.display.scene.instance?.definition.id === 'fair-infinity-performance',
        'the same display cleanly starts and performs again');

    const runningWorld = JSON.stringify(api.snapshotWorld());
    api.setDisplayEnabled(false);
    check(!api.state.display && !api.display.running
        && doc.getElementById('displayToggle').textContent.endsWith('OFF'),
        'the original logical-display toggle now cleanly stops Cyclops runtime work');
    check(JSON.stringify(api.snapshotWorld()) === runningWorld,
        'turning the display off does not mutate authored World truth');
    api.setDisplayEnabled(true);
    check(api.state.display && api.display.running
        && doc.getElementById('displayToggle').textContent.endsWith('ON'),
        'turning the display on cleanly restarts the same authored display');

    const fair = new ZiloShuffle(() => 0.75);
    fair.record(0); fair.record(0); fair.record(1);
    check(fair.next('fair', 3, 1) === 2,
        'FAIR selects an eligible least-played track');
    const fairPreview = fair.preview('fair', 3, 1);
    let randomPreviewCalls = 0;
    const previewRandom = new ZiloShuffle(() => { randomPreviewCalls++; return 0.5; });
    check(fairPreview.committed === false && fairPreview.indices.join('|') === '2'
        && previewRandom.preview('random', 4, 1).indices.length === 0 && randomPreviewCalls === 0,
        'Possible Next exposes FAIR eligibility while RANDOM remains genuinely uncommitted');
    const random = new ZiloShuffle(() => 0.75);
    check(random.next('random', 4, 1) === 3,
        'RANDOM is honest and avoids only an immediate repeat');
    const vibe = new ZiloShuffle(() => 0);
    check(vibe.next('vibe', 4, 1) === 2 && vibe.next('vibe', 4, 3) === 0,
        'the bare VIBE traversal fallback preserves local sequence with wraparound and performs no inference');
    fair.record(2); fair.record(1);
    check(fair.previous(1) === 2,
        'session play history supports a real previous action');
    check(fair.next('fair', 0, -1) === -1 && random.next('random', 1, 0) === 0,
        'all traversal modes fail safely for empty and one-track libraries');

    const song = new win.File(['not decoded'], 'Artist - First Song.mp3', { type: 'audio/mpeg', lastModified: 11 });
    const firstWav = silentWav(win, 'Artist - First Tone.wav');
    const secondWav = silentWav(win, 'Second Tone.wav');
    const intake = api.addFiles([song, song, firstWav, secondWav]);
    check(intake.added.length === 3 && intake.duplicates === 1 && api.state.tracks.length === 3,
        'local intake keeps supported audio and rejects duplicate file identity');
    const intakeArrival = api.getTrackArrivalInspection();
    check(intakeArrival.currentState === 'loaded'
        && intakeArrival.active?.phases.map(({ phase }) => phase).join('|') === 'selected|loaded'
        && intakeArrival.active?.reason === 'direct'
        && intakeArrival.active?.evidenceBefore.status === 'insufficient-evidence'
        && intakeArrival.active?.measuredExpression == null
        && intakeArrival.history.length === 0
        && intakeArrival.library.every(({ available }) => available),
        'first intake distinguishes AVAILABLE → SELECTED → LOADED without claiming playback or audio evidence');
    const neutralTrackIdentity = api.getTrackIdentityInspection();
    check(neutralTrackIdentity.current?.trackKey === api.state.tracks[api.state.current].key
        && neutralTrackIdentity.current.evidenceStatus === 'neutral-unheard'
        && neutralTrackIdentity.current.authoredChoice.responseName == null
        && neutralTrackIdentity.presentation.receivers.length === 0,
        'first arrival keeps the shared living room neutral until genuine track measurements exist');

    const intakeArrivalId = intakeArrival.active.id;
    doc.getElementById('searchInput').value = 'first';
    doc.getElementById('searchInput').dispatchEvent(new win.Event('input'));
    check(doc.querySelectorAll('#trackList .track').length === 2
        && api.getTrackArrivalInspection().active.id === intakeArrivalId
        && api.getTrackArrivalInspection().currentState === 'loaded',
        'the original search interaction filters Library visibility without changing loaded product truth');
    doc.getElementById('searchInput').value = '';
    doc.getElementById('searchInput').dispatchEvent(new win.Event('input'));

    const folderTrack = silentWav(win, 'Folder Track.wav');
    Object.defineProperty(folderTrack, 'webkitRelativePath', { value: 'Collected Album/Folder Track.wav' });
    const folderTransfer = new win.DataTransfer();
    folderTransfer.items.add(folderTrack);
    const folderInput = doc.getElementById('folderInput');
    folderInput.files = folderTransfer.files;
    folderInput.dispatchEvent(new win.Event('change', { bubbles: true }));
    check(api.state.tracks.at(-1).folder === 'Collected Album'
        && folderInput.multiple && folderInput.hasAttribute('webkitdirectory'),
        'recursive folder input preserves useful relative-folder identity');

    const droppedTrack = new win.File(['drop'], 'Dropped Track.ogg', { type: 'audio/ogg', lastModified: 14 });
    const dropTransfer = new win.DataTransfer();
    dropTransfer.items.add(droppedTrack);
    const beforeDrop = api.state.tracks.length;
    doc.getElementById('dropZone').dispatchEvent(new win.DragEvent('drop', {
        dataTransfer: dropTransfer,
        bubbles: true,
        cancelable: true,
    }));
    check(api.state.tracks.length === beforeDrop + 1 && api.state.tracks.at(-1).title === 'Dropped Track',
        'the original drag-and-drop interaction uses the same local intake path');
    check(api.getTrackArrivalInspection().active.id === intakeArrivalId
        && api.getTrackArrivalInspection().library.length === api.state.tracks.length
        && api.getTrackArrivalInspection().library.filter(({ state }) => state === 'available').length === api.state.tracks.length - 1,
        'folder and drop intake add AVAILABLE tracks without resetting the currently loaded display relationship');

    const firstWavIndex = api.state.tracks.findIndex((track) => track.title === 'First Tone');
    const secondWavIndex = api.state.tracks.findIndex((track) => track.title === 'Second Tone');
    api.loadTrack(firstWavIndex, false);
    await waitForMetadata(win, doc.getElementById('audio'));
    check(api.state.current === firstWavIndex
        && api.shuffle.playCounts.size === 0
        && api.state.history.length === 0,
        'loading a track does not falsely count it as played');
    const loadedArrival = api.getTrackArrivalInspection();
    check(loadedArrival.active?.index === firstWavIndex
        && loadedArrival.active?.reason === 'direct' && loadedArrival.active?.selectionMode == null
        && loadedArrival.active?.phases.map(({ phase }) => phase).join('|') === 'selected|loaded'
        && loadedArrival.active?.phases.every(({ presentation }) => presentation?.fired && !presentation.impulseId)
        && loadedArrival.measuredExpression == null
        && doc.querySelector(`.track[data-track-index="${firstWavIndex}"]`)?.dataset.trackState === 'loaded'
        && doc.querySelector('.now-playing')?.dataset.trackState === 'loaded',
        'direct selection and media loading remain distinct, restrained arrival phases in Library, Now Playing and display provenance');
    check(api.sourceDisplay.inspection().trackIndex === firstWavIndex,
        'track identity crosses the thin Zilo-to-source-display bridge');
    const unplayedEnvironmentalTrace = api.getEnvironmentalTraceInspection();
    check(unplayedEnvironmentalTrace.current == null
        && unplayedEnvironmentalTrace.history.length === 0
        && unplayedEnvironmentalTrace.persistence.includes('never Zilo durable memory or MapData'),
        'loading away from an unplayed track creates no false environmental trace');
    doc.getElementById('heartButton').click();
    check(api.state.likes.has(api.state.tracks[firstWavIndex].key)
        && doc.getElementById('heartButton').classList.contains('liked'),
        'the original heart interaction keeps honest session-local likes');
    check(api.vibeMemory.getInspection().trackEvidence
        .find(({ key }) => key === api.state.tracks[firstWavIndex].key)?.liked === true,
        'the same genuine heart state becomes bounded VIBE evidence without entering Cyclops World');

    api.setEngine('vibe');
    await api.play();
    doc.getElementById('audio').dispatchEvent(new win.Event('play'));
    doc.getElementById('audio').dispatchEvent(new win.Event('playing'));
    const eyeChannels = api.display.eye.getInspection(win.performance.now()).channels;
    const listeningAttention = api.display.getVibeAttentionInspection(win.performance.now());
    await delay(win, 80);
    check(api.shuffle.playCounts.get(firstWavIndex) === 1
        && api.state.history.at(-1)?.index === firstWavIndex,
        'the browser playing signal—not file loading—records FAIR/history meaning');
    const sessionBegin = api.getSessionInspection();
    check(sessionBegin.status === 'active' && sessionBegin.plays === 1
        && sessionBegin.history[0].selection === 'DIRECT'
        && sessionBegin.history[0].status === 'playing'
        && sessionBegin.startedAt && sessionBegin.activeHistoryId === sessionBegin.history[0].id,
        'first genuine playback begins one runtime session with truthful DIRECT selection provenance');
    check(doc.getElementById('sessionNow').textContent === api.state.tracks[firstWavIndex].title
        && doc.getElementById('sessionNowMeta').textContent === 'PLAYING · DIRECT'
        && doc.getElementById('sessionNext').textContent === 'Continuity not established',
        'Recent / Now / Possible Next presents the current play while VIBE honestly withholds an unsupported candidate');
    check(api.vibeMemory.getInspection().trackEvidence
        .find(({ key }) => key === api.state.tracks[firstWavIndex].key)?.starts === 1,
        'only the genuine browser playing signal starts a VIBE listening record');
    const firstPlayingArrival = api.getTrackArrivalInspection();
    const playingPresentation = firstPlayingArrival.active?.phases.find(({ phase }) => phase === 'playing')?.presentation;
    check(firstPlayingArrival.currentState === 'playing'
        && firstPlayingArrival.active?.historyId === sessionBegin.activeHistoryId
        && firstPlayingArrival.active?.evidenceBefore.status === 'insufficient-evidence'
        && firstPlayingArrival.active?.evidenceAfter.starts === 1
        && playingPresentation?.impulseId
        && playingPresentation.receivers.some(({ domain, accepted }) => domain === 'light' && accepted)
        && playingPresentation.receivers.some(({ domain, accepted }) => domain === 'surface' && accepted)
        && !playingPresentation.receivers.some(({ domain }) => domain === 'particles'),
        'genuine playing—not loading—lets existing Light and Surface/Reflection ownership receive the track');
    const identityTrack = api.state.tracks[firstWavIndex];
    for (let index = 0; index < 8; index++) {
        api.vibeMemory.observeMeasuredSignal(identityTrack, observedSignal(700 + index, 0.38, 0.57, 0.32, 0.21), firstWavIndex);
    }
    doc.getElementById('audio').dispatchEvent(new win.Event('playing'));
    await delay(win, 400);
    const measuredTrackIdentity = api.getTrackIdentityInspection();
    const identityDomains = new Set(measuredTrackIdentity.presentation.receivers.map(({ domain }) => domain));
    check(measuredTrackIdentity.current?.trackKey === identityTrack.key
        && measuredTrackIdentity.current.evidenceStatus === 'measured'
        && measuredTrackIdentity.current.authoredChoice.role === 'low'
        && measuredTrackIdentity.presentation.responseName === measuredTrackIdentity.current.authoredChoice.responseName,
        'genuine accumulated four-band evidence refines the current track into one measured authored identity');
    check(identityDomains.has('light') && identityDomains.has('surface') && identityDomains.has('presentation')
        && measuredTrackIdentity.presentation.receivers.every(({ active, resolved }) => active
            && Number.isFinite(resolved.brightness)
            && Number.isFinite(resolved.colorInfluence.lightness)),
        'the authored identity is expressed through existing Light, Surface/Reflection and structured Infinite Colour presentation ownership');
    api.setPresentation('ambient');
    await delay(win, 220);
    const identityAmbient = api.getAmbientSurroundInspection();
    check(identityAmbient.output.current?.provenance.trackIdentityResponse === measuredTrackIdentity.presentation.responseName
        && identityAmbient.receptor.latestDescriptor?.provenance.trackIdentityResponse === measuredTrackIdentity.presentation.responseName
        && identityAmbient.receptor.receiving,
        'AMBIENT receives the resolved current-track identity result without reading identity evidence or choosing a response');
    const identityBeforeModeChanges = measuredTrackIdentity.presentation.responseName;
    api.setEngine('fair');
    api.setEngine('random');
    api.setEngine('vibe');
    check(api.getTrackIdentityInspection().presentation.responseName === identityBeforeModeChanges
        && api.getTrackIdentityInspection().current?.trackKey === identityTrack.key,
        'FAIR, RANDOM and VIBE traversal identity never redefine the intrinsic current-track identity');
    check(eyeChannels.some(({ channel, winner }) => channel === 'blink' && winner?.semanticInput === 'action:completed')
        && eyeChannels.some(({ channel, winner }) => channel === 'pupil' && winner?.semanticInput === 'action:completed'),
        'VIBE playback enters the genuine bounded Eye semantic channels');
    check(listeningAttention.activeState === 'listening'
        && listeningAttention.channels.some(({ channel, winner }) =>
            channel === 'look' && winner?.semanticInput === 'vibe:attention.listening')
        && listeningAttention.events.some(({ state, cause }) =>
            state === 'listening' && cause === 'playback-playing'),
        'only genuine playing moves the Eye from IDLE into calm LISTENING attention');
    check(api.sourceDisplay.inspection().playback === 'playing'
        && api.sourceDisplay.inspection().audioDrive === 'WEB_AUDIO_ANALYSER',
        'visible mechanism attention is driven by real media state and the source display\'s existing Web Audio analyser');
    const liveAudioPath = api.sourceDisplay.inspection();
    check(liveAudioPath.audioGraph.mediaElementSourceCount === 1
        && liveAudioPath.audioGraph.bridgeAddsAnalysisNodes === false
        && liveAudioPath.audioExpression.pathId === api.display.audioSignalSource().pathId,
        'real playback uses one authoritative media signal graph for DrawPlayer and Cyclops expression');
    const earlyExpressionSequence = api.sourceDisplay.inspection().sequence;
    doc.getElementById('audio').currentTime = 4;
    doc.getElementById('audio').dispatchEvent(new win.Event('timeupdate'));
    check(api.getSessionInspection().expressionCadenceSeconds === 20
        && api.sourceDisplay.inspection().sequence === earlyExpressionSequence,
        'sustained listening no longer repeats a mechanism performance every four seconds');
    const measuredArrival = api.getTrackArrivalInspection().active?.measuredExpression;
    check(measuredArrival?.pathId === 'ziloplayer-media-element-web-audio-v1'
        && typeof measuredArrival.active === 'boolean'
        && Number.isInteger(measuredArrival.sequence)
        && Object.keys(measuredArrival.smoothed).join('|') === 'overall|low|mid|high',
        'after genuine playing, the one measured overall/low/mid/high path becomes the current arrival evidence');

    doc.getElementById('seek').value = '50';
    doc.getElementById('seek').dispatchEvent(new win.Event('input', { bubbles: true }));
    check(Math.abs(doc.getElementById('audio').currentTime - doc.getElementById('audio').duration / 2) < 0.15,
        'the original visible seek control changes real playback position');
    check(api.sourceDisplay.inspection().event === 'playback:seeked',
        'seeking publishes genuine player state to the visible composition receptor');
    api.pause();
    doc.getElementById('audio').dispatchEvent(new win.Event('pause'));
    check(doc.getElementById('audio').paused
        && doc.getElementById('play').getAttribute('aria-label') === 'Play',
        'the original play/pause control tracks the media element');
    await delay(win, 20);
    check(api.sourceDisplay.inspection().playback === 'paused'
        && api.display.scene.getRecentEvents().some((entry) => entry.event === 'eye.close'),
        'VIBE pause withholds attention through the existing authored Eye close performance');
    check(api.getSessionInspection().status === 'paused'
        && api.getSessionInspection().history.at(-1).status === 'paused'
        && doc.getElementById('sessionNowMeta').textContent === 'PAUSED · DIRECT',
        'short or long pause keeps one coherent session entry while the living display settles');
    const pausedArrival = api.getTrackArrivalInspection();
    check(pausedArrival.currentState === 'paused'
        && pausedArrival.active?.historyId === api.getSessionInspection().activeHistoryId
        && pausedArrival.active?.phases.at(-1).sourceEvent === 'playback:paused',
        'PAUSED remains the state of the same loaded arrival rather than becoming a new selection');
    const pausedHistoryId = api.getSessionInspection().activeHistoryId;
    await api.play();
    doc.getElementById('audio').dispatchEvent(new win.Event('playing'));
    check(api.getSessionInspection().status === 'active'
        && api.getSessionInspection().plays === 1
        && api.getSessionInspection().activeHistoryId === pausedHistoryId
        && api.getTrackArrivalInspection().active?.id === pausedArrival.active.id
        && api.getTrackArrivalInspection().currentState === 'playing',
        'resume returns to the same play and does not fabricate another session-history entry');
    api.pause();
    doc.getElementById('audio').dispatchEvent(new win.Event('pause'));

    const audio = doc.getElementById('audio');
    const originalPlay = audio.play.bind(audio);
    const originalWarn = win.console.warn;
    let interruptionWarnings = 0;
    api.loadTrack(secondWavIndex, false);
    const genuineEnvironmentalTrace = api.getEnvironmentalTraceInspection();
    const genuineTraceDomains = new Set(genuineEnvironmentalTrace.current?.receivers.map(({ domain }) => domain) ?? []);
    check(genuineEnvironmentalTrace.current?.sourceTrackKey === identityTrack.key
        && genuineEnvironmentalTrace.current.sourceIdentityResponse === identityBeforeModeChanges
        && genuineEnvironmentalTrace.current.sourceMeasurementId?.startsWith('ziloplayer-media-element-web-audio-v1:')
        && genuineEnvironmentalTrace.current.responseName.startsWith('zilo-environmental-trace-low-'),
        'a genuinely played measured track leaves one truthful residual trace at transition SETTLE');
    check(genuineEnvironmentalTrace.current?.durationMs === ZILO_ENVIRONMENTAL_TRACE_DURATION_MS
        && genuineEnvironmentalTrace.current.receivers.length === 5
        && genuineTraceDomains.has('light') && genuineTraceDomains.has('surface')
        && !genuineTraceDomains.has('particles') && !genuineTraceDomains.has('eye')
        && genuineEnvironmentalTrace.limits.activeTraces === 1
        && genuineEnvironmentalTrace.limits.maxBrightnessDelta < 0.02
        && genuineEnvironmentalTrace.limits.maxColourInfluenceComponent <= 0.004,
        'the trace is a bounded five-receiver Light/Surface response weaker than current expression');
    const tracedTransitionStart = api.transitionPerformance.getInspection().active;
    check(tracedTransitionStart?.phases[0]?.result.environmentalTrace.traceId === genuineEnvironmentalTrace.current.id
        && tracedTransitionStart.phases[0].result.environmentalTrace.responseName === genuineEnvironmentalTrace.current.responseName,
        'Track Transition Performance carries the residual trace provenance without delaying product state');
    await delay(win, 220);
    const tracedAmbient = api.getAmbientSurroundInspection();
    check(tracedAmbient.output.current?.provenance.environmentalTraceResponse === genuineEnvironmentalTrace.current.responseName
        && tracedAmbient.receptor.latestDescriptor?.provenance.environmentalTraceResponse === genuineEnvironmentalTrace.current.responseName
        && tracedAmbient.receptor.applied?.sourceAt === tracedAmbient.receptor.latestDescriptor.generatedAt,
        'Environmental Memory reaches the surround only as the current resolved presentation descriptor with matching provenance');
    audio.play = () => Promise.reject(new win.DOMException('Superseded by a new track load.', 'AbortError'));
    win.console.warn = () => { interruptionWarnings++; };
    const interruptedPlay = await api.play();
    audio.play = originalPlay;
    win.console.warn = originalWarn;
    const interruptedInspection = api.transitionPerformance.getInspection();
    const interruptedRecord = interruptedInspection.active ?? interruptedInspection.history.at(-1);
    check(interruptedPlay === false && interruptionWarnings === 0
        && interruptedRecord?.interactions.at(-1)?.type === 'playback-cancelled',
        'an in-flight play replaced by rapid navigation resolves as bounded cancellation without a false playback warning');
    check(api.getSessionInspection().history[0].outcome === 'skipped'
        && api.getSessionInspection().history[0].outcomeReason === 'direct'
        && doc.getElementById('sessionRecentMeta').textContent === 'SKIPPED · DIRECT',
        'manual replacement records the outgoing play as skipped without pretending a mode selected it');
    const replacedArrival = api.getTrackArrivalInspection();
    const skippedArrival = replacedArrival.history.find(({ historyId }) => historyId === api.getSessionInspection().history[0].id);
    check(skippedArrival?.outcome === 'skipped'
        && skippedArrival.phases.at(-1).sourceEvent === 'track:skipped'
        && replacedArrival.active?.index === secondWavIndex
        && replacedArrival.active?.state === 'loaded'
        && replacedArrival.active?.reason === 'direct',
        'a manual replacement closes the prior arrival as SKIPPED and makes only the latest direct load current');

    // Arrival establishes incoming Track Identity at 360 ms; inspect it
    // while the outgoing 1800 ms trace is still a live presentation response.
    await delay(win, 180);
    const currentWithResidual = api.getEnvironmentalTraceInspection();
    check(api.getTrackIdentityInspection().current?.trackKey === api.state.tracks[secondWavIndex].key
        && currentWithResidual.current?.sourceTrackKey === identityTrack.key
        && currentWithResidual.currentAuthority.includes('current Track Identity')
        && currentWithResidual.current.remainingMs < currentWithResidual.current.durationMs,
        'the incoming current-track identity remains explicit and authoritative over the fading prior trace');

    await api.play();
    doc.getElementById('audio').dispatchEvent(new win.Event('playing'));
    await delay(win, 80);
    check(api.getSessionInspection().history.at(-1).selection === 'DIRECT'
        && api.getSessionInspection().history.at(-1).status === 'playing'
        && api.getSessionInspection().plays === 2,
        'the arriving manual track continues the same bounded session as a new truthful play');
    await delay(win, 320);
    const playingSessionId = api.getSessionInspection().activeHistoryId;
    const playingTrackIndex = api.state.current;
    const addedDuringPlayback = api.addFiles([silentWav(win, 'Late Arrival.wav')]);
    doc.getElementById('searchInput').value = 'late arrival';
    doc.getElementById('searchInput').dispatchEvent(new win.Event('input'));
    check(addedDuringPlayback.added.length === 1 && api.state.current === playingTrackIndex
        && api.getSessionInspection().activeHistoryId === playingSessionId
        && api.getSessionInspection().status === 'active'
        && api.getTrackArrivalInspection().active?.historyId === playingSessionId
        && api.getTrackArrivalInspection().currentState === 'playing'
        && doc.querySelectorAll('#trackList .track').length === 1,
        'adding and searching the library during playback leaves the current session and play authoritative');
    doc.getElementById('searchInput').value = '';
    doc.getElementById('searchInput').dispatchEvent(new win.Event('input'));
    api.pause();
    const quietTrace = api.getEnvironmentalTraceInspection();
    await delay(win, (quietTrace.current?.remainingMs ?? 0) + 80);
    const settledEnvironmentalTrace = api.getEnvironmentalTraceInspection();
    check(settledEnvironmentalTrace.current == null
        && settledEnvironmentalTrace.activeResponseNames.length === 0
        && settledEnvironmentalTrace.latest?.status === 'decayed',
        'pause and sufficient silence let the residual response decay fully back to no environmental trace');
    await delay(win, 220);
    const quietAmbient = api.getAmbientSurroundInspection();
    check(quietAmbient.output.current?.provenance.environmentalTraceResponse == null
        && quietAmbient.output.current?.presence >= 0
        && quietAmbient.output.current?.presence <= 0.13
        && quietAmbient.output.current?.settled
        && quietAmbient.receptor.applied?.edgeEnergy <= 0.033
        && quietAmbient.receptor.receiving,
        'pause and silence remove residual-trace colour from AMBIENT while leaving only a restrained living-room floor');
    const previousIndex = api.previous(false);
    check(previousIndex === firstWavIndex && api.state.current === firstWavIndex,
        'previous follows the actual successful-play session path');
    check(api.getTrackArrivalInspection().active?.reason === 'previous'
        && api.getTrackArrivalInspection().active?.selectionMode == null
        && api.getTrackArrivalInspection().active?.evidenceBefore.status === 'known-through-listening'
        && doc.querySelector(`.track[data-track-index="${firstWavIndex}"]`)?.dataset.listeningEvidence === 'known-through-listening',
        'known-through-listening is factual prior evidence, while PREVIOUS remains the truthful selection reason');
    const historyBeforeModeChange = api.getSessionInspection().history.map(({ id, selection }) => ({ id, selection }));
    api.setEngine('random');
    check(JSON.stringify(api.getSessionInspection().history.map(({ id, selection }) => ({ id, selection })))
        === JSON.stringify(historyBeforeModeChange)
        && api.getSessionInspection().possibleNext.kind === 'chance',
        'mode changes alter only future traversal intent and never rewrite historical selection reasons');
    const beforeNext = api.state.current;
    const nextIndex = api.next(false);
    check(nextIndex >= 0 && nextIndex !== beforeNext && api.state.current === nextIndex,
        'next uses the selected traversal owner and avoids an immediate RANDOM repeat');

    // Track Transition Performance v1: the product request remains the
    // semantic cause while existing Scene/Motion/Eye/Manaic owners perform.
    await delay(win, 420);
    const transitionWorldBefore = JSON.stringify(api.snapshotWorld());
    check(api.transitionPerformance
        && api.transitionPerformance.getInspection().limits.scheduledTimers === 2
        && api.transitionPerformance.getInspection().limits.history === 12,
        'track transition is one bounded product composition, not a TransitionSystem or animation stack');

    api.pause();
    api.loadTrack(firstWavIndex, false);
    api.loadTrack(secondWavIndex, false);
    const directStart = api.transitionPerformance.getInspection().active;
    check(directStart?.reason === 'direct'
        && directStart.fromIndex === firstWavIndex && directStart.toIndex === secondWavIndex
        && directStart.phases.map(({ phase }) => phase).join('|') === 'settle',
        'direct selection begins a truthful SETTLE performance with source and destination provenance');
    check(doc.getElementById('title').textContent === api.state.tracks[secondWavIndex].title
        && api.state.current === secondWavIndex,
        'track identity and metadata become authoritative immediately without waiting for decoration');
    await delay(win, 120);
    const directHandoff = api.transitionPerformance.getInspection().active;
    check(directHandoff?.phases.at(-1)?.phase === 'handoff'
        && directHandoff.phases.at(-1).result.event === 'zilo:track-transition.handoff'
        && directHandoff.phases.at(-1).result.sceneEvent == null,
        'direct selection receives the environmental HANDOFF without falsely claiming a shuffle-mode decision');
    await delay(win, 280);
    const directArrival = api.transitionPerformance.getInspection().history.at(-1);
    check(directArrival?.status === 'arrived'
        && directArrival.phases.map(({ phase }) => phase).join('|') === 'settle|handoff|arrive'
        && directArrival.phases.at(-1).result.event === 'zilo:track-transition.arrive',
        'direct selection completes the short authored SETTLE → HANDOFF → ARRIVE progression');
    check(directArrival.phases.slice(1).every(({ result }) => result.impulseId
        && result.receivers.some(({ accepted }) => accepted)),
        'handoff and arrival propagate through genuine Manaic receivers with inspectable provenance');
    check(directArrival.phases.slice(1).every(({ result }) => result.receivers
        .some(({ receiverId, domain, accepted }) =>
            receiverId === horizonBridge.id && domain === 'light' && accepted)),
        'the migrated horizon receives existing HANDOFF and ARRIVE meaning without a second transition path');
    check(directArrival.phases.slice(1).every(({ result }) => ambientFloorSources.every((source) =>
        result.receivers.some(({ receiverId, domain, accepted }) =>
            receiverId === source.id && domain === 'light' && accepted))),
        'the migrated ambient floor receives HANDOFF and ARRIVE through its existing Light/Manaic ownership');

    api.setEngine('fair');
    api.loadTrack(firstWavIndex, false);
    await api.play();
    doc.getElementById('audio').dispatchEvent(new win.Event('playing'));
    await delay(win, 980);
    const fairCompletedPlayId = api.getSessionInspection().activeHistoryId;
    api.shuffle.playCounts.clear();
    api.state.tracks.forEach((_, index) => api.shuffle.playCounts.set(index, index === secondWavIndex ? 0 : 4));
    doc.getElementById('audio').dispatchEvent(new win.Event('ended'));
    await delay(win, 60);
    doc.getElementById('audio').dispatchEvent(new win.Event('playing'));
    await delay(win, 420);
    const fairTransition = api.transitionPerformance.getInspection().history.at(-1);
    check(fairTransition?.reason === 'natural-completion' && fairTransition.selectionMode === 'fair'
        && fairTransition.phases.find(({ phase }) => phase === 'handoff')?.result.sceneEvent === 'fair.flow'
        && api.getTrackArrivalInspection().active?.reason === 'natural-completion'
        && api.getTrackArrivalInspection().active?.selectionMode === 'fair',
        'natural FAIR selection conducts a balanced Infinity handoff through its existing Scene language');
    check(api.getSessionInspection().history.find(({ id }) => id === fairCompletedPlayId)?.outcome === 'completed'
        && api.getSessionInspection().history.at(-1).selection === 'FAIR',
        'natural completion closes the outgoing play and labels the arriving FAIR selection without rewriting either');

    api.pause();
    api.setEngine('random');
    api.loadTrack(firstWavIndex, false);
    await api.play();
    doc.getElementById('audio').dispatchEvent(new win.Event('playing'));
    await delay(win, 980);
    const savedRandom = api.shuffle.random;
    api.shuffle.random = () => (secondWavIndex + 0.1) / api.state.tracks.length;
    doc.getElementById('audio').dispatchEvent(new win.Event('ended'));
    await delay(win, 60);
    doc.getElementById('audio').dispatchEvent(new win.Event('playing'));
    await delay(win, 420);
    api.shuffle.random = savedRandom;
    const randomTransition = api.transitionPerformance.getInspection().history.at(-1);
    check(randomTransition?.reason === 'natural-completion' && randomTransition.selectionMode === 'random'
        && randomTransition.phases.find(({ phase }) => phase === 'handoff')?.result.sceneEvent === 'random.reform'
        && api.getTrackArrivalInspection().active?.reason === 'natural-completion'
        && api.getTrackArrivalInspection().active?.selectionMode === 'random',
        'natural RANDOM selection conducts a restrained Spiral reform without graphical noise');
    check(api.getSessionInspection().history.at(-1).selection === 'RANDOM'
        && api.getSessionInspection().possibleNext.kind === 'chance'
        && api.getSessionInspection().possibleNext.committed === false,
        'RANDOM history remains truthful while Possible Next refuses to preselect chance');

    api.pause();
    api.setEngine('vibe');
    api.loadTrack(firstWavIndex, false);
    await api.play();
    doc.getElementById('audio').dispatchEvent(new win.Event('playing'));
    await delay(win, 980);
    doc.getElementById('audio').dispatchEvent(new win.Event('ended'));
    const vibeSelectionObservation = api.display.observation.getRecent().find((entry) =>
        entry.type === 'vibe.selection');
    const consideringAttention = api.display.getVibeAttentionInspection(win.performance.now());
    check(consideringAttention.channels.some(({ channel, winner }) =>
        channel === 'look' && winner?.semanticInput === 'vibe:attention.considering'
            && winner.motionClip === 'mechanical-eye-focus-left')
        && consideringAttention.events.some(({ state, cause }) =>
            state === 'considering' && cause === 'vibe-selection-request'),
        'a genuine VIBE selection request produces a short leftward CONSIDERING acknowledgement');
    const vibeTransitionId = api.transitionPerformance.getInspection().active?.id;
    const waitForVibePhase = async (phase) => {
        const started = win.performance.now();
        while (win.performance.now() - started < 1500) {
            const inspection = api.transitionPerformance.getInspection();
            const record = inspection.active?.id === vibeTransitionId
                ? inspection.active : inspection.history.find(({ id }) => id === vibeTransitionId);
            if (record?.phases.some((entry) => entry.phase === phase)) return true;
            await delay(win, 10);
        }
        return false;
    };
    doc.getElementById('audio').dispatchEvent(new win.Event('playing'));
    const handoffObserved = await waitForVibePhase('handoff');
    if (handoffObserved) await new Promise((resolve) => win.requestAnimationFrame(resolve));
    const vibeHandoffAttention = api.display.getVibeAttentionInspection(win.performance.now());
    const activeVibeTransition = api.transitionPerformance.getInspection().active;
    const expectedDecisionState = activeVibeTransition?.selectionProvenance?.confidence === 'fallback'
        ? 'uncertain' : 'found';
    const activeVibeHandoff = activeVibeTransition?.phases.find(({ phase }) => phase === 'handoff')?.result;
    check(handoffObserved && activeVibeHandoff?.attentionState === expectedDecisionState
        && activeVibeHandoff.attentionAccepted
        && vibeHandoffAttention.channels.some(({ channel, winner }) =>
            channel === 'look' && winner?.semanticInput === `vibe:attention.${expectedDecisionState}`),
        'the real handoff presents FOUND or UNCERTAIN from the actual VIBE confidence provenance');
    check(vibeHandoffAttention.channels.some(({ channel, winner }) =>
        channel === 'blink' && winner?.semanticInput === 'track-transition:handoff'),
        'decision acknowledgement and HANDOFF coexist in independent Eye channels');
    const arrivalObserved = await waitForVibePhase('arrive');
    const vibeTransition = api.transitionPerformance.getInspection().history.at(-1);
    const vibeHandoff = vibeTransition?.phases.find(({ phase }) => phase === 'handoff')?.result;
    const vibeArrival = vibeTransition?.phases.find(({ phase }) => phase === 'arrive')?.result;
    check(arrivalObserved && vibeTransition?.reason === 'natural-completion' && vibeTransition.selectionMode === 'vibe'
        && vibeTransition.selectionProvenance?.decisionId
        && vibeTransition.selectionProvenance.winner.index === vibeTransition.toIndex
        && api.getTrackArrivalInspection().active?.vibeDecisionId === vibeTransition.selectionProvenance.decisionId
        && vibeHandoff?.eyeInput === 'track-transition:handoff' && vibeHandoff.eyeAccepted
        && vibeArrival?.eyeInput === 'track-transition:arrive' && vibeArrival.eyeAccepted,
        'natural VIBE selection carries its evidence into the existing Eye BLINK/PUPIL transition language');
    check(vibeSelectionObservation?.decisionId === vibeTransition.selectionProvenance.decisionId
        && vibeSelectionObservation.selectedTrackIndex === vibeTransition.toIndex,
        'the Mechanical Eye presents VIBE attention through LOOK while bounded Observation retains confidence provenance');
    check(api.display.getVibeAttentionInspection(win.performance.now()).activeState === 'listening',
        'arrival returns the Eye to LISTENING while incoming measured audio remains authoritative');
    const modeEnvironmentalTraces = [fairTransition, randomTransition, vibeTransition]
        .map((transition) => transition?.phases.find(({ phase }) => phase === 'settle')?.result.environmentalTrace);
    check(modeEnvironmentalTraces.every((trace) => trace?.presented
        && trace.responseName === genuineEnvironmentalTrace.current.responseName),
        'FAIR, RANDOM and VIBE transitions reuse the same mode-independent environmental trace');
    check(api.getEnvironmentalTraceInspection().current?.receivers.every(({ domain }) =>
        domain === 'light' || domain === 'surface')
        && api.display.getVibeAttentionInspection(win.performance.now()).activeState === 'listening',
        'environmental settling never retains or replaces the Mechanical Eye current attention truth');
    check(api.getSessionInspection().history.at(-1).selection === 'VIBE'
        && api.getSessionInspection().history.some(({ outcome }) => outcome === 'completed'),
        'VIBE traversal joins the same outcome-aware session history without changing its selection semantics');
    const sessionTimeline = api.getSessionInspection();
    check(sessionTimeline.history.length <= sessionTimeline.limits.history
        && sessionTimeline.history.some(({ outcome }) => outcome === 'completed')
        && sessionTimeline.history.some(({ outcome }) => outcome === 'skipped')
        && sessionTimeline.history.every(({ id, key, reason, selection, status }) =>
            id && key && reason && selection && status),
        'bounded session inspection preserves selection reason → playback status → outcome provenance');

    api.pause();
    api.shuffle.history.length = 0;
    api.shuffle.history.push(firstWavIndex, secondWavIndex);
    api.loadTrack(firstWavIndex, false);
    const explicitNext = api.next(false);
    const explicitNextRecord = api.transitionPerformance.getInspection().active;
    const explicitPrevious = api.previous(false);
    const explicitPreviousRecord = api.transitionPerformance.getInspection().active;
    check(explicitNext !== firstWavIndex && explicitNextRecord?.reason === 'next' && explicitNextRecord.selectionMode == null
        && explicitPrevious >= 0 && explicitPreviousRecord?.reason === 'previous' && explicitPreviousRecord.selectionMode == null,
        'Next and Previous retain explicit control reasons instead of masquerading as FAIR/RANDOM/VIBE choices');

    const interruptedA = explicitPreviousRecord.id;
    api.next(false);
    const interruptedB = api.transitionPerformance.getInspection().active.id;
    api.next(false);
    const interruptedC = api.transitionPerformance.getInspection().active.id;
    api.shuffle.history.length = 0;
    api.shuffle.history.push(firstWavIndex, secondWavIndex);
    api.previous(false);
    const interruptedD = api.transitionPerformance.getInspection().active.id;
    const interruptedHistory = api.transitionPerformance.getInspection().history;
    check(new Set([interruptedA, interruptedB, interruptedC, interruptedD]).size === 4
        && interruptedHistory.filter(({ id }) => [interruptedA, interruptedB, interruptedC].includes(id))
            .every(({ status }) => status === 'replaced')
        && api.transitionPerformance.getInspection().active.id === interruptedD,
        'Next → Next and Next → Previous replace the bounded performance deterministically');
    await delay(win, 420);
    check(api.transitionPerformance.getInspection().history.find(({ id }) => id === interruptedD)?.status === 'arrived'
        && api.transitionPerformance.getInspection().active == null,
        'only the latest interrupted transition is allowed to arrive');

    api.loadTrack(firstWavIndex, false);
    api.next(false);
    check(api.display.getVibeAttentionInspection(win.performance.now()).channels.some(({ winner }) =>
        winner?.semanticInput === 'vibe:attention.considering'),
        'a mode-change interruption begins from a genuine in-flight VIBE consideration');
    api.setEngine('random');
    await delay(win, 420);
    const modeChangedTransition = api.transitionPerformance.getInspection().history.at(-1);
    check(modeChangedTransition.interactions.some(({ type, mode }) => type === 'mode-change' && mode === 'random')
        && modeChangedTransition.phases.at(-1).mode === 'random'
        && modeChangedTransition.phases.at(-1).result.sceneEvent === 'random.turn',
        'a mode change during transition preserves the request but lets the current presented mechanism own arrival');
    check(api.display.getVibeAttentionInspection(win.performance.now()).activeState === 'inactive'
        && !api.display.eye.getInspection(win.performance.now()).channels
            .some(({ winner }) => winner?.semanticInput?.startsWith('vibe:attention.')),
        'leaving VIBE cancels unfinished Eye attention so it cannot reappear stale');

    api.setEngine('vibe');
    api.loadTrack(firstWavIndex, false);
    api.loadTrack(secondWavIndex, true);
    api.display.presentVibeAttention('considering', {
        cause: 'vibe-selection-request',
        reason: 'validation-pause-interruption',
        trackIndex: secondWavIndex,
    });
    api.pause();
    const pausedTransitionId = api.transitionPerformance.getInspection().active?.id;
    await waitForMetadata(win, doc.getElementById('audio'));
    doc.getElementById('seek').value = '35';
    doc.getElementById('seek').dispatchEvent(new win.Event('input', { bubbles: true }));
    await delay(win, 420);
    const pausedTransition = api.transitionPerformance.getInspection().history.find(({ id }) => id === pausedTransitionId);
    check(pausedTransition?.interactions.some(({ type }) => type === 'pause-request')
        && Math.abs(doc.getElementById('audio').currentTime - doc.getElementById('audio').duration * 0.35) < 0.15
        && pausedTransition.phases.at(-1).result.sceneEvent === 'eye.neutral',
        'pause during transition and a real seek after arrival remain responsive and resolve to a settled Eye');
    check(api.display.getVibeAttentionInspection(win.performance.now()).activeState === 'idle'
        && !api.display.eye.getInspection(win.performance.now()).channels.some(({ winner }) =>
            ['vibe:attention.considering', 'vibe:attention.found', 'vibe:attention.uncertain']
                .includes(winner?.semanticInput)),
        'pause replaces consideration deterministically with IDLE rather than blending stale performances');
    check(pausedTransition.outgoingMeasurement?.pathId === 'ziloplayer-media-element-web-audio-v1'
        && pausedTransition.incomingMeasurement?.pathId === pausedTransition.outgoingMeasurement.pathId
        && Number.isInteger(pausedTransition.outgoingMeasurement.sequence)
        && Number.isInteger(pausedTransition.incomingMeasurement.sequence),
        'outgoing and incoming provenance snapshots preserve the one authoritative measured-audio path');

    for (let index = 0; index < 30; index++) {
        api.loadTrack(index % 2 ? firstWavIndex : secondWavIndex, false, { reason: 'direct' });
    }
    const boundedArrivals = api.getTrackArrivalInspection();
    check(boundedArrivals.history.length === boundedArrivals.limits.history
        && boundedArrivals.history.every(({ phases }) => phases.length <= boundedArrivals.limits.phasesPerArrival)
        && boundedArrivals.active?.state === 'loaded'
        && boundedArrivals.presentationEvents.length <= boundedArrivals.limits.observation,
        'rapid replacement keeps arrival, phase and shared presentation provenance strictly bounded');
    const rapidTraceInspection = api.getEnvironmentalTraceInspection();
    const activeTraceEntriesPerEntity = api.display.getRoomEntities().map((entity) =>
        api.display.presentation.getActiveResponseNames(entity.id)
            .filter((name) => ZILO_ENVIRONMENTAL_TRACE_RESPONSE_NAMES.includes(name)).length);
    check(rapidTraceInspection.history.length <= rapidTraceInspection.limits.history
        && rapidTraceInspection.activeResponseNames.length <= 1
        && activeTraceEntriesPerEntity.every((count) => count <= 1),
        'rapid skipping replaces or clears the prior decay and cannot accumulate environmental layers');

    const transitionObservations = api.display.observation.getRecent().filter(({ type }) => type === 'track-transition.phase');
    check(transitionObservations.length > 0
        && transitionObservations.every(({ transitionId, reason, toIndex }) => transitionId && reason && Number.isInteger(toIndex)),
        'bounded Observation history preserves request → reason → destination → semantic phase');
    const selectedInstance = api.display.getCompound(api.state.engine);
    const otherChildren = MODES.filter(({ mode }) => mode !== api.state.engine)
        .flatMap(({ mode }) => api.display.getCompound(mode).childIds);
    check(selectedInstance.childIds.every((id) => api.display.presentation.getState(api.display.world.getEntity(id), win.performance.now()).visible)
        && otherChildren.every((id) => !api.display.presentation.getState(api.display.world.getEntity(id), win.performance.now()).visible),
        'transition performance preserves selective mechanism presence instead of showing all three');
    check(api.transitionPerformance.getInspection().history.length <= 12
        && api.transitionPerformance.getInspection().history.every(({ interactions }) => interactions.length <= 8),
        'transition and interruption provenance remain strictly bounded');
    check(JSON.stringify(api.snapshotWorld()) === transitionWorldBefore
        && !JSON.stringify(api.snapshotWorld()).includes('zilo-track-transition-')
        && !JSON.stringify(api.snapshotWorld()).includes('zilo-environmental-trace-')
        && !JSON.stringify(api.snapshotWorld()).includes('zilo-vibe-decision-')
        && !JSON.stringify(api.snapshotWorld()).includes('zilo-session-play-')
        && !JSON.stringify(api.snapshotWorld()).includes('zilo-track-arrival-'),
        'transition, environmental trace, arrival, VIBE memory and Session Flow remain transient product state and never enter authored World/MapData');

    api.setDisplayEnabled(false);
    const stoppedAmbient = api.getAmbientSurroundInspection();
    check(api.transitionPerformance.getInspection().active == null
        && api.transitionPerformance.getInspection().history.length === 0
        && api.display.manaic.getLastImpulse() == null
        && api.display.getVibeAttentionInspection(win.performance.now()).activeState === 'inactive'
        && !api.getDirectPresenceInspection().inside
        && !api.getDirectPresenceInspection().active
        && api.getDirectPresenceInspection().history.length === 0
        && api.getEnvironmentalTraceInspection().current == null
        && api.getEnvironmentalTraceInspection().history.length === 0
        && JSON.stringify(api.snapshotWorld()) === transitionWorldBefore,
        'STOP discards transition, environmental trace, receiver and direct-presence state while authored World stays byte-identical');
    check(stoppedAmbient.output.current?.active === false
        && stoppedAmbient.output.current.presence === 0
        && stoppedAmbient.output.current.provenance.cause === 'display-stop'
        && stoppedAmbient.output.history.length === 0
        && !stoppedAmbient.receptor.receiving
        && !doc.getElementById('displayUnit').style.getPropertyValue('--edge-energy'),
        'STOP settles Ambient Surround to zero, clears its transient history and removes all product-edge reception');
    api.setDisplayEnabled(true);
    check(api.transitionPerformance.getInspection().active == null
        && api.display.running && api.display.activeMode === api.state.engine
        && api.display.getVibeAttentionInspection(win.performance.now()).activeState === 'idle'
        && !api.getDirectPresenceInspection().inside
        && !api.getDirectPresenceInspection().active
        && api.getEnvironmentalTraceInspection().current == null
        && api.getEnvironmentalTraceInspection().history.length === 0,
        'restart returns to the current authored mechanism with no transition, environmental-memory or pointer residue');
    const restartedMigration = api.getDisplayMigrationInspection();
    const restartedMigrationV2 = api.getDisplayMigrationInspectionV2();
    const restartedMigrationV3 = api.getDisplayMigrationInspectionV3();
    const restartedMigrationV4 = api.getDisplayMigrationInspectionV4();
    const restartedMigrationV5 = api.getDisplayMigrationInspectionV5();
    const restartedMigrationV6 = api.getDisplayMigrationInspectionV6();
    check(!restartedMigration.source.historicalOwnerActive
        && restartedMigration.cyclops.cyclopsOwnerActive
        && restartedMigration.cyclops.activeEntityIds.length === 4
        && !JSON.stringify(api.snapshotWorld()).includes('DRAWPLAYER_CYCLOPS_MIGRATION_PROOF_V1')
        && !JSON.stringify(api.snapshotWorld()).includes('drawplayerReference'),
        'STOP/restart restores the single Cyclops ceiling owner while comparison state never enters MapData');
    check(!restartedMigrationV2.source.historicalOwnerActive
        && restartedMigrationV2.cyclops.cyclopsOwnerActive
        && restartedMigrationV2.cyclops.activeEntityIds.join('|') === 'zilo-room-horizon-rail'
        && !JSON.stringify(api.snapshotWorld()).includes('DRAWPLAYER_CYCLOPS_MIGRATION_PROOF_V2')
        && !JSON.stringify(api.snapshotWorld()).includes('historicalHorizonBridge'),
        'STOP/restart restores the single Cyclops horizon owner while reference state remains non-authored');
    check(!restartedMigrationV3.source.historicalOwnerActive
        && restartedMigrationV3.cyclops.cyclopsOwnerActive
        && restartedMigrationV3.cyclops.activeReceiverEntityIds.length === 7
        && restartedMigrationV3.cyclops.activeSourceEntityIds.length === 2
        && !JSON.stringify(api.snapshotWorld()).includes('DRAWPLAYER_CYCLOPS_MIGRATION_PROOF_V3')
        && !JSON.stringify(api.snapshotWorld()).includes('historicalAmbientFloor'),
        'STOP/restart restores the single Cyclops ambient-floor owner while reference state remains non-authored');
    check(!restartedMigrationV4.source.historicalOwnerActive
        && restartedMigrationV4.cyclops.cyclopsOwnerActive
        && restartedMigrationV4.cyclops.activeResponseEntityIds.length === 4
        && restartedMigrationV4.cyclops.visibleEntityIds.length === 4
        && !JSON.stringify(api.snapshotWorld()).includes('DRAWPLAYER_CYCLOPS_MIGRATION_PROOF_V4')
        && !JSON.stringify(api.snapshotWorld()).includes('historicalEdgeVibrance'),
        'STOP/restart restores the single Cyclops edge owner while reference state remains non-authored');
    check(!restartedMigrationV5.source.historicalOwnerActive
        && restartedMigrationV5.cyclops.cyclopsOwnerActive
        && restartedMigrationV5.cyclops.activeSurfaceEntityIds.length === 2
        && restartedMigrationV5.cyclops.activeSourceEntityIds.length === 2
        && !JSON.stringify(api.snapshotWorld()).includes('DRAWPLAYER_CYCLOPS_MIGRATION_PROOF_V5')
        && !JSON.stringify(api.snapshotWorld()).includes('historicalSideAmbience'),
        'STOP/restart restores the single Cyclops side-ambience owner while reference state remains non-authored');
    check(!restartedMigrationV6.source.historicalOwnerActive
        && restartedMigrationV6.cyclops.cyclopsOwnerActive
        && restartedMigrationV6.cyclops.activeEntityIds.length === 2
        && !JSON.stringify(api.snapshotWorld()).includes('DRAWPLAYER_CYCLOPS_MIGRATION_PROOF_V6')
        && !JSON.stringify(api.snapshotWorld()).includes('historicalPassiveAtmosphere'),
        'STOP/restart restores the Cyclops passive-atmosphere owners while reference state remains non-authored');

    api.loadTrack(firstWavIndex, false);
    await waitForMetadata(win, doc.getElementById('audio'));
    const durableKnownKey = api.state.tracks[firstWavIndex].key;
    const durableFairCount = api.shuffle.playCounts.get(firstWavIndex) ?? 0;
    const durableHistoryCount = api.state.history.length;
    const durableEvidence = api.vibeMemory.getInspection().trackEvidence
        .find(({ key }) => key === durableKnownKey);
    const durableWorldBefore = JSON.stringify(api.snapshotWorld());

    doc.getElementById('volume').value = '0.41';
    doc.getElementById('volume').dispatchEvent(new win.Event('input', { bubbles: true }));
    check(Math.abs(doc.getElementById('audio').volume - 0.41) < 0.001
        && doc.getElementById('volumeValue').textContent === '41%',
        'the original direct volume interaction controls the one media element');

    api.setEngine('random');
    api.setPresentation('depth');
    api.saveDurableMemory();
    const durableStored = localStorage.getItem(ZILO_PRODUCT_MEMORY_KEY);
    const durableStoredValue = JSON.parse(durableStored);
    const durableStoredStarts = durableStoredValue.vibe.tracks
        .find(({ key }) => key === durableKnownKey)?.starts ?? 0;
    check(durableStoredValue.schema === ZILO_PRODUCT_MEMORY_SCHEMA
        && durableStoredValue.version === ZILO_PRODUCT_MEMORY_VERSION
        && durableStoredValue.lastTrackKey === durableKnownKey
        && durableStoredValue.likes.includes(durableKnownKey)
        && durableStoredValue.history.length === durableHistoryCount
        && durableStoredValue.vibe.tracks.some(({ key, starts }) => key === durableKnownKey && starts >= 1),
        'real likes, listening history, last-track identity and factual VIBE evidence enter one versioned product record');
    check(!durableStored.includes('blob:') && !durableStored.includes('measuredAt')
        && !durableStored.includes('semanticInput') && !durableStored.includes('pointer')
        && !durableStored.includes('zilo-track-identity') && !durableStored.includes('authoredChoice')
        && !durableStored.includes('zilo-environmental-trace')
        && !durableStored.includes('CYCLOPS_AMBIENT_SURROUND')
        && !durableStored.includes('edgeEnergy')
        && JSON.stringify(api.snapshotWorld()) === durableWorldBefore,
        'saving durable product memory excludes media URLs and every transient identity/trace/surround presentation while leaving authored MapData byte-identical');
    const reload = load(iframe);
    iframe.contentWindow.location.reload();
    await reload;
    win = iframe.contentWindow;
    doc = iframe.contentDocument;
    api = win.__ziloPlayer;
    await delay(win);
    check(api.state.engine === 'random' && api.display.activeMode === 'random'
        && doc.getElementById('displayUnit').dataset.presentation === 'depth'
        && Math.abs(doc.getElementById('audio').volume - 0.41) < 0.001,
        'mode, presentation and volume preferences survive reload');
    const resumedMemory = api.getDurableMemoryInspection();
    check(api.state.tracks.length === 0 && !doc.getElementById('audio').src
        && resumedMemory.currentMediaAccess === 0
        && resumedMemory.unavailableRememberedTracks > 0
        && resumedMemory.lastTrack?.key === durableKnownKey && !resumedMemory.lastTrack.available,
        'restart remembers the previous track identity while truthfully exposing zero current media access');
    check(doc.getElementById('ziloShell').dataset.memoryState === 'awaiting-media'
        && doc.getElementById('dropStatus').textContent.includes('re-add local music to reconnect')
        && doc.getElementById('title').textContent === api.state.memory.rememberedTracks.get(durableKnownKey).title
        && doc.getElementById('artist').textContent.includes('local files required'),
        'the reopened product presents remembered listening without offering a false playable resume');
    check(api.vibeMemory.getInspection().persistence.includes('factual evidence may be exported')
        && api.vibeMemory.getInspection().trackEvidence
            .some(({ key, starts }) => key === durableKnownKey && starts === durableStoredStarts)
        && api.vibeMemory.getInspection().decisions.length === 0
        && api.vibeMemory.getInspection().active == null,
        'reload restores factual VIBE continuity but no active playback or stale selection winner');
    const restartedSession = api.getSessionInspection();
    check(restartedSession.status === 'ready' && restartedSession.history.length === durableHistoryCount
        && restartedSession.history.every(({ outcome, remembered }) => outcome && remembered)
        && restartedSession.plays === 0 && api.state.likes.has(durableKnownKey)
        && api.getTrackArrivalInspection().currentState === 'empty'
        && api.getTrackArrivalInspection().active == null
        && api.getTrackArrivalInspection().history.length === 0
        && restartedSession.persistence.objectUrlsPersisted === false
        && restartedSession.persistence.durablePreferences.join('|') === 'mode|presentation|volume|display enabled',
        'restart opens a new runtime session while retaining only bounded historical product evidence');
    check(api.display.manaic.getLastImpulse() == null
        && api.transitionPerformance.getInspection().active == null
        && api.transitionPerformance.getInspection().history.length === 0
        && api.getDirectPresenceInspection().history.length === 0
        && !api.sourceDisplay.audioExpression().active,
        'old audio, transitions, Manaic delivery, Eye/pointer attention and runtime presentation do not resume');

    const reimportedKnown = silentWav(win, 'Artist - First Tone.wav');
    const similarButDifferent = silentWav(win, 'Artist - First Tone.wav', 9);
    const reimport = api.addFiles([reimportedKnown, similarButDifferent]);
    const knownIndex = api.state.tracks.findIndex(({ key }) => key === durableKnownKey);
    const collisionIndex = api.state.tracks.findIndex(({ key }) => key !== durableKnownKey);
    await waitForMetadata(win, doc.getElementById('audio'));
    check(reimport.added.length === 2 && knownIndex >= 0 && collisionIndex >= 0
        && api.state.current === knownIndex && doc.getElementById('audio').src.startsWith('blob:')
        && doc.getElementById('audio').paused && api.getSessionInspection().plays === 0
        && doc.getElementById('playbackStatus').textContent.includes('remembered track'),
        're-importing the known file reconnects the last track with fresh media access but never autoplays it');
    check(api.state.likes.has(durableKnownKey) && !api.state.likes.has(api.state.tracks[collisionIndex].key)
        && api.vibeMemory.getInspection().trackEvidence.some(({ key, starts }) => key === durableKnownKey && starts === durableStoredStarts)
        && !api.vibeMemory.getInspection().trackEvidence.some(({ key }) => key === api.state.tracks[collisionIndex].key),
        'reconnection restores likes and VIBE evidence only for the exact path/name + size + modified-time identity');
    const restoredTrackIdentity = api.getTrackIdentityInspection();
    check(restoredTrackIdentity.current?.trackKey === durableKnownKey
        && restoredTrackIdentity.current.evidenceStatus === 'measured'
        && restoredTrackIdentity.presentation.responseName === identityBeforeModeChanges
        && api.state.tracks[collisionIndex].key !== restoredTrackIdentity.current.trackKey,
        'exact re-import restores the known measured identity while the similar-name collision remains neutral and unrelated');
    check(api.shuffle.playCounts.get(knownIndex) === durableFairCount
        && (api.shuffle.playCounts.get(collisionIndex) ?? 0) === 0,
        'FAIR balance spans application restarts by stable track identity rather than stale library index');
    const reconnectedStored = localStorage.getItem(ZILO_PRODUCT_MEMORY_KEY);
    check(!reconnectedStored.includes('blob:')
        && api.getDurableMemoryInspection().lastTrack.available
        && api.getDurableMemoryInspection().currentMediaAccess === 2,
        'fresh object URLs remain current-media truth and never leak back into durable product memory');
    const reconnectWorldBefore = JSON.stringify(api.snapshotWorld());
    api.setDisplayEnabled(false);
    api.setDisplayEnabled(true);
    check(JSON.stringify(api.snapshotWorld()) === reconnectWorldBefore
        && api.getDurableMemoryInspection().lastTrack.available
        && api.transitionPerformance.getInspection().active == null
        && !api.getDirectPresenceInspection().active
        && api.getTrackIdentityInspection().current?.trackKey === durableKnownKey
        && api.getTrackIdentityInspection().presentation.responseName === identityBeforeModeChanges,
        'Cyclops Stop/restart clears transient identity then truthfully recomputes it from connected durable evidence');
    check(!('manaic' in api) && !('analysis' in api) && !('inference' in api),
        'ZiloPlayer exposes no fake mood, tempo, AI or inference subsystem');
    check(!doc.documentElement.innerHTML.includes('DRAWPLAYER')
        && !doc.documentElement.innerHTML.includes('PURE RANDOM'),
        'retired DrawPlayer and PURE product identities are absent from the shipping document');

    api.display.stop();
    api.productMemory.suspend();
    localStorage.removeItem('ziloplayer.preferences.v2');
    localStorage.removeItem(ZILO_PRODUCT_MEMORY_KEY);
}

const watchdog = new Promise((resolve, reject) => {
    let timerId = null;
    const cancel = () => {
        if (timerId != null) window.clearTimeout(timerId);
        lifecycle.release(cancel);
    };
    lifecycle.register(cancel);
    timerId = window.setTimeout(() => {
        lifecycle.release(cancel);
        reject(new Error(`Zilo validation timed out after ${validationTimeoutMs}ms`));
    }, validationTimeoutMs);
});

Promise.race([run(), watchdog]).catch((error) => {
    failures++;
    lines.push(`[FAIL] ${error.stack ?? error.message}`);
}).finally(() => {
    const lifecycleReason = failures === 0 ? 'success'
        : /timed out/.test(lines.at(-1) ?? '') ? 'timeout' : 'failure';
    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    document.documentElement.dataset.validationDurationMs = String(Math.round(performance.now() - validationStartedAt));
    lifecycle.teardown(lifecycleReason);
});
