// ZiloVibeContinuityMemory — bounded factual evidence for one narrow
// product question: which available track is most likely to continue this
// listening session coherently?
//
// This is not a Cyclops system and it makes no musical claims. ZiloPlayer
// supplies only observed playback outcomes, likes, successful transitions,
// and the existing measured overall/low/mid/high signal. The result remains
// an inspectable product selection; Cyclops receives only its semantic
// presentation/provenance at the existing Eye and transition boundaries.

const CHANNELS = Object.freeze(['overall', 'low', 'mid', 'high']);
const DECISION_HISTORY_LIMIT = 12;
const PLAYBACK_HISTORY_LIMIT = 30;
const TRANSITION_HISTORY_LIMIT = 24;
const CANDIDATE_TRACE_LIMIT = 16;
const TRACK_INSPECTION_LIMIT = 32;
const DURABLE_TRACK_LIMIT = 512;
const AUDIO_SAMPLE_LIMIT = 256;

const clampUnit = (value) => Math.max(0, Math.min(1, Number.isFinite(Number(value)) ? Number(value) : 0));
const round = (value, digits = 4) => Number(Number(value).toFixed(digits));

function trackRef(track, index = -1) {
    const key = typeof track?.key === 'string' ? track.key : '';
    if (!key) return null;
    return {
        key,
        index: Number.isInteger(index) ? index : -1,
        title: typeof track?.title === 'string' && track.title ? track.title : 'Untitled track',
    };
}

function forwardDistance(index, current, count) {
    return (index - current + count) % count;
}

export class ZiloVibeContinuityMemory {
    constructor({ now = () => Date.now() } = {}) {
        this.now = typeof now === 'function' ? now : () => Date.now();
        this._tracks = new Map();
        this._active = null;
        this._pendingDeparture = null;
        this._playbackHistory = [];
        this._transitionHistory = [];
        this._decisions = [];
        this._nextDecisionId = 1;
    }

    _track(track, index = -1) {
        const ref = trackRef(track, index);
        if (!ref) return null;
        let evidence = this._tracks.get(ref.key);
        if (!evidence) {
            evidence = {
                ...ref,
                starts: 0,
                completions: 0,
                skips: 0,
                liked: false,
                lastPlayedAt: null,
                transitions: new Map(),
                audio: {
                    samples: 0,
                    lastSequence: -1,
                    overall: 0,
                    low: 0,
                    mid: 0,
                    high: 0,
                },
            };
            this._tracks.set(ref.key, evidence);
        }
        evidence.index = ref.index;
        evidence.title = ref.title;
        return evidence;
    }

    notePlaybackStarted({ track, index = -1, reason = 'direct', selectionMode = null } = {}) {
        const evidence = this._track(track, index);
        if (!evidence) return false;
        if (this._active?.key === evidence.key) return false; // resume, not a second play

        const at = this.now();
        evidence.starts++;
        evidence.lastPlayedAt = at;
        const prior = this._pendingDeparture;
        if (prior?.key && prior.key !== evidence.key) {
            const source = this._tracks.get(prior.key);
            if (source) source.transitions.set(evidence.key, (source.transitions.get(evidence.key) ?? 0) + 1);
            this._transitionHistory.push({
                fromKey: prior.key,
                toKey: evidence.key,
                fromOutcome: prior.outcome,
                reason,
                selectionMode,
                at,
            });
            if (this._transitionHistory.length > TRANSITION_HISTORY_LIMIT) this._transitionHistory.shift();
        }
        this._pendingDeparture = null;
        this._active = { key: evidence.key, index, startedAt: at, maxPosition: 0, maxProgress: 0 };
        this._playbackHistory.push({ key: evidence.key, index, reason, selectionMode, at });
        if (this._playbackHistory.length > PLAYBACK_HISTORY_LIMIT) this._playbackHistory.shift();
        return true;
    }

    noteProgress({ track, index = -1, currentTime = 0, duration = 0, signal = null } = {}) {
        const evidence = this._track(track, index);
        if (!evidence) return false;
        if (this._active?.key === evidence.key) {
            const position = Math.max(0, Number.isFinite(Number(currentTime)) ? Number(currentTime) : 0);
            const length = Math.max(0, Number.isFinite(Number(duration)) ? Number(duration) : 0);
            this._active.maxPosition = Math.max(this._active.maxPosition, position);
            this._active.maxProgress = Math.max(this._active.maxProgress, length > 0 ? clampUnit(position / length) : 0);
        }
        return this.observeMeasuredSignal(track, signal, index);
    }

    observeMeasuredSignal(track, signal, index = -1) {
        const evidence = this._track(track, index);
        if (!evidence || this._active?.key !== evidence.key
            || signal?.schema !== 'CYCLOPS_MEASURED_AUDIO_SIGNAL_V1'
            || !signal.active || signal.sequence === evidence.audio.lastSequence) return false;
        evidence.audio.lastSequence = signal.sequence;
        const nextCount = Math.min(AUDIO_SAMPLE_LIMIT, evidence.audio.samples + 1);
        const weight = evidence.audio.samples < AUDIO_SAMPLE_LIMIT ? 1 / nextCount : 1 / AUDIO_SAMPLE_LIMIT;
        for (const channel of CHANNELS) {
            const sample = clampUnit(signal.smoothed?.[channel]);
            evidence.audio[channel] += (sample - evidence.audio[channel]) * weight;
        }
        evidence.audio.samples = nextCount;
        return true;
    }

    noteCompleted({ track, index = -1 } = {}) {
        const evidence = this._track(track, index);
        if (!evidence || this._active?.key !== evidence.key) return false;
        evidence.completions++;
        this._pendingDeparture = { key: evidence.key, outcome: 'completed', at: this.now() };
        this._active = null;
        return true;
    }

    noteDeparture({ track, index = -1, reason = 'direct', currentTime = 0, duration = 0 } = {}) {
        const evidence = this._track(track, index);
        if (!evidence || this._active?.key !== evidence.key) return null;
        this.noteProgress({ track, index, currentTime, duration });
        evidence.skips++;
        const departure = {
            key: evidence.key,
            outcome: 'skipped',
            reason,
            maxPosition: round(this._active.maxPosition, 2),
            maxProgress: round(this._active.maxProgress, 3),
            at: this.now(),
        };
        this._pendingDeparture = departure;
        this._active = null;
        return { ...departure };
    }

    setLiked(track, liked, index = -1) {
        const evidence = this._track(track, index);
        if (!evidence) return false;
        evidence.liked = Boolean(liked);
        return evidence.liked;
    }

    _evaluate(tracks, currentIndex) {
        const library = [...(tracks ?? [])];
        const current = trackRef(library[currentIndex], currentIndex);
        const at = this.now();
        if (library.length === 0) return {
            at, current: null, winner: null, confidence: 'fallback', fallbackReason: 'no-tracks',
            summary: 'Add tracks before VIBE can continue the session.', eligibleCount: 0, candidates: [], avoidedRecent: [],
        };
        if (library.length === 1) return {
            at, current, winner: trackRef(library[0], 0), confidence: 'fallback', fallbackReason: 'single-track',
            summary: 'Only one track is available.', eligibleCount: 1, candidates: [], avoidedRecent: [],
        };

        const baseCandidates = library.map((track, index) => trackRef(track, index))
            .filter((candidate) => candidate && candidate.index !== currentIndex);
        const avoidBudget = library.length >= 4 ? 2 : library.length >= 3 ? 1 : 0;
        const avoidedRecent = [];
        for (let offset = this._playbackHistory.length - 1; offset >= 0 && avoidedRecent.length < avoidBudget; offset--) {
            const key = this._playbackHistory[offset].key;
            if (key !== current?.key && !avoidedRecent.includes(key)) avoidedRecent.push(key);
        }
        let eligible = baseCandidates.filter((candidate) => !avoidedRecent.includes(candidate.key));
        if (eligible.length === 0) eligible = baseCandidates;

        const sourceEvidence = current ? this._tracks.get(current.key) : null;
        const scored = eligible.map((candidate) => this._scoreCandidate(candidate, sourceEvidence, currentIndex, library.length));
        scored.sort((left, right) => right.score - left.score
            || forwardDistance(left.index, currentIndex, library.length) - forwardDistance(right.index, currentIndex, library.length)
            || left.index - right.index);
        const spread = scored.length > 1 ? scored[0].score - scored.at(-1).score : 0;
        const discriminatingEvidence = scored.some((candidate) => candidate.reasons.length > 0) && spread >= 0.08;
        const fallbackIndex = eligible.slice().sort((left, right) =>
            forwardDistance(left.index, currentIndex, library.length) - forwardDistance(right.index, currentIndex, library.length))[0]?.index
            ?? ((currentIndex + 1 + library.length) % library.length);
        const winnerScore = discriminatingEvidence ? scored[0] : scored.find(({ index }) => index === fallbackIndex);
        const winner = trackRef(library[winnerScore?.index ?? fallbackIndex], winnerScore?.index ?? fallbackIndex);
        const established = discriminatingEvidence && (
            (winnerScore?.evidence.transitionCount ?? 0) >= 2
            || (winnerScore?.evidence.completions ?? 0) + (winnerScore?.evidence.skips ?? 0) >= 3
        ) && spread >= 0.7;
        const confidence = discriminatingEvidence ? (established ? 'established' : 'weak') : 'fallback';
        const reasonText = winnerScore?.reasons.slice(0, 2).map(({ label }) => label).join('; ') ?? '';
        const summary = confidence === 'fallback'
            ? 'Not enough listening evidence yet; continuing in library order.'
            : `${winner.title}: ${reasonText || 'avoids candidates with weaker observed outcomes.'}`;

        const traceCandidates = scored.slice(0, CANDIDATE_TRACE_LIMIT).map((candidate) => ({
            ...candidate,
            reasons: candidate.reasons.map((reason) => ({ ...reason })),
            evidence: { ...candidate.evidence, audioSignature: candidate.evidence.audioSignature ? { ...candidate.evidence.audioSignature } : null },
        }));
        if (winnerScore && !traceCandidates.some(({ key }) => key === winnerScore.key)) traceCandidates.push(winnerScore);
        return {
            at,
            current,
            winner,
            confidence,
            fallbackReason: confidence === 'fallback' ? 'insufficient-discriminating-evidence' : null,
            summary,
            eligibleCount: eligible.length,
            omittedCandidateCount: Math.max(0, eligible.length - traceCandidates.length),
            candidates: traceCandidates,
            avoidedRecent: avoidedRecent.slice(),
            margin: round(spread),
        };
    }

    select(tracks, currentIndex) {
        return this._recordDecision(this._evaluate(tracks, currentIndex));
    }

    /** Read-only session presentation: it neither commits a choice nor records a decision. */
    preview(tracks, currentIndex) {
        const decision = this._evaluate(tracks, currentIndex);
        return {
            ...structuredClone(decision),
            committed: false,
            presentable: decision.confidence !== 'fallback' && Boolean(decision.winner),
        };
    }

    _scoreCandidate(candidate, sourceEvidence, currentIndex, count) {
        const target = this._tracks.get(candidate.key);
        const transitionCount = sourceEvidence?.transitions.get(candidate.key) ?? 0;
        const completions = target?.completions ?? 0;
        const skips = target?.skips ?? 0;
        const attempts = completions + skips;
        let score = 0;
        const reasons = [];

        if (transitionCount > 0) {
            const contribution = Math.min(4.5, transitionCount * 1.5);
            score += contribution;
            reasons.push({ kind: 'successful-transition', contribution, label: `followed this track successfully ${transitionCount}×` });
        }
        if (attempts > 0) {
            const contribution = ((completions - skips) / attempts) * 1.25;
            score += contribution;
            reasons.push({
                kind: 'play-outcomes', contribution: round(contribution),
                label: completions >= skips ? `${completions} completed / ${skips} skipped` : `${skips} skipped / ${completions} completed`,
            });
        }
        if (target?.liked) {
            score += 0.65;
            reasons.push({ kind: 'liked', contribution: 0.65, label: 'liked in this session' });
        }

        const sourceAudio = sourceEvidence?.audio;
        const targetAudio = target?.audio;
        let audioSignature = null;
        if ((sourceAudio?.samples ?? 0) >= 4 && (targetAudio?.samples ?? 0) >= 4) {
            const distance = CHANNELS.reduce((total, channel) => total + Math.abs(sourceAudio[channel] - targetAudio[channel]), 0) / CHANNELS.length;
            const contribution = (0.5 - distance) * 1.2;
            score += contribution;
            audioSignature = {
                distance: round(distance),
                sourceSamples: sourceAudio.samples,
                candidateSamples: targetAudio.samples,
            };
            reasons.push({ kind: 'measured-profile-distance', contribution: round(contribution), label: `measured four-band distance ${round(distance, 3)}` });
        }

        return {
            ...candidate,
            score: round(score),
            sequenceDistance: forwardDistance(candidate.index, currentIndex, count),
            reasons,
            evidence: { transitionCount, completions, skips, liked: Boolean(target?.liked), audioSignature },
        };
    }

    _recordDecision(decision) {
        const record = { id: `zilo-vibe-decision-${this._nextDecisionId++}`, ...decision };
        this._decisions.push(record);
        if (this._decisions.length > DECISION_HISTORY_LIMIT) this._decisions.shift();
        return structuredClone(record);
    }

    transitionProvenance(decision) {
        if (!decision?.id) return null;
        const winner = decision.candidates?.find(({ key }) => key === decision.winner?.key) ?? null;
        return {
            decisionId: decision.id,
            confidence: decision.confidence,
            fallbackReason: decision.fallbackReason,
            summary: decision.summary,
            current: decision.current ? { ...decision.current } : null,
            winner: decision.winner ? { ...decision.winner } : null,
            eligibleCount: decision.eligibleCount,
            avoidedRecent: decision.avoidedRecent.slice(),
            winningScore: winner?.score ?? 0,
            winningReasons: winner?.reasons?.map(({ kind, contribution, label }) => ({ kind, contribution, label })) ?? [],
        };
    }

    getInspection() {
        const evidence = [...this._tracks.values()].filter((track) => track.starts || track.completions || track.skips || track.liked || track.audio.samples)
            .slice(-TRACK_INSPECTION_LIMIT)
            .map((track) => ({
                key: track.key,
                index: track.index,
                title: track.title,
                starts: track.starts,
                completions: track.completions,
                skips: track.skips,
                liked: track.liked,
                lastPlayedAt: track.lastPlayedAt,
                transitions: [...track.transitions].map(([toKey, count]) => ({ toKey, count })),
                audioSignature: {
                    samples: track.audio.samples,
                    overall: round(track.audio.overall),
                    low: round(track.audio.low),
                    mid: round(track.audio.mid),
                    high: round(track.audio.high),
                },
            }));
        return {
            persistence: 'factual evidence may be exported by ZiloPlayer product memory; active playback and decisions remain session-only',
            active: this._active ? { ...this._active } : null,
            evidenceTrackCount: [...this._tracks.values()].filter((track) => track.starts || track.completions || track.skips || track.liked || track.audio.samples).length,
            trackEvidence: evidence,
            playbackHistory: this._playbackHistory.map((entry) => ({ ...entry })),
            transitionHistory: this._transitionHistory.map((entry) => ({ ...entry })),
            decisions: structuredClone(this._decisions),
            limits: {
                decisionHistory: DECISION_HISTORY_LIMIT,
                playbackHistory: PLAYBACK_HISTORY_LIMIT,
                transitionHistory: TRANSITION_HISTORY_LIMIT,
                candidateTrace: CANDIDATE_TRACE_LIMIT,
                trackInspection: TRACK_INSPECTION_LIMIT,
                audioSamplesPerTrack: AUDIO_SAMPLE_LIMIT,
            },
        };
    }

    exportDurableState() {
        return {
            schema: 'ZILO_VIBE_DURABLE_EVIDENCE_V1',
            version: 1,
            tracks: [...this._tracks.values()]
                .filter((track) => track.starts || track.completions || track.skips || track.liked || track.audio.samples)
                .slice(-DURABLE_TRACK_LIMIT)
                .map((track) => ({
                    key: track.key,
                    title: track.title,
                    starts: track.starts,
                    completions: track.completions,
                    skips: track.skips,
                    liked: track.liked,
                    lastPlayedAt: track.lastPlayedAt,
                    transitions: [...track.transitions].slice(-TRANSITION_HISTORY_LIMIT)
                        .map(([toKey, count]) => ({ toKey, count })),
                    audioSignature: {
                        samples: track.audio.samples,
                        overall: round(track.audio.overall),
                        low: round(track.audio.low),
                        mid: round(track.audio.mid),
                        high: round(track.audio.high),
                    },
                })),
            playbackHistory: this._playbackHistory.map(({ key, reason, selectionMode, at }) => ({
                key, reason, selectionMode, at,
            })),
            transitionHistory: this._transitionHistory.map((entry) => ({ ...entry })),
        };
    }

    importDurableState(value) {
        if (value?.schema !== 'ZILO_VIBE_DURABLE_EVIDENCE_V1' || value?.version !== 1) return false;
        this.reset();
        for (const record of Array.isArray(value.tracks) ? value.tracks.slice(-DURABLE_TRACK_LIMIT) : []) {
            const evidence = this._track({ key: record?.key, title: record?.title }, -1);
            if (!evidence) continue;
            evidence.starts = Math.max(0, Math.floor(Number(record.starts) || 0));
            evidence.completions = Math.max(0, Math.floor(Number(record.completions) || 0));
            evidence.skips = Math.max(0, Math.floor(Number(record.skips) || 0));
            evidence.liked = Boolean(record.liked);
            evidence.lastPlayedAt = Number.isFinite(Number(record.lastPlayedAt)) ? Number(record.lastPlayedAt) : null;
            evidence.transitions = new Map((Array.isArray(record.transitions) ? record.transitions : [])
                .flatMap(({ toKey, count }) => typeof toKey === 'string' && toKey
                    ? [[toKey, Math.max(0, Math.floor(Number(count) || 0))]] : []));
            const signature = record.audioSignature ?? {};
            evidence.audio = {
                samples: Math.min(AUDIO_SAMPLE_LIMIT, Math.max(0, Math.floor(Number(signature.samples) || 0))),
                lastSequence: -1,
                ...Object.fromEntries(CHANNELS.map((channel) => [channel, clampUnit(signature[channel])])),
            };
        }
        this._playbackHistory = (Array.isArray(value.playbackHistory) ? value.playbackHistory : [])
            .slice(-PLAYBACK_HISTORY_LIMIT).map((entry) => ({ ...entry }));
        this._transitionHistory = (Array.isArray(value.transitionHistory) ? value.transitionHistory : [])
            .slice(-TRANSITION_HISTORY_LIMIT).map((entry) => ({ ...entry }));
        // An active media element, pending departure and past selection winner
        // are runtime facts and deliberately never resume across application boot.
        this._active = null;
        this._pendingDeparture = null;
        this._decisions = [];
        this._nextDecisionId = 1;
        return true;
    }

    reset() {
        this._tracks.clear();
        this._active = null;
        this._pendingDeparture = null;
        this._playbackHistory = [];
        this._transitionHistory = [];
        this._decisions = [];
        this._nextDecisionId = 1;
    }
}
