// src/dance/main.js — ZiloDance's composition root (dance.html).
//
// Its own small entry point, mirroring src/motion/main.js and src/scene/main.js
// rather than touching any existing tool — Rule Zero: never modify working,
// already-regression-tested code to make a new milestone easier.
//
// What it builds is deliberately thin. It is an AUTHORING tool, so it wires
// up only what authored choreography actually needs to be seen and judged:
//
//   World + Presentation + SpatialCommit   the real engine, unmodified
//   CanvasRenderer + Camera                the real renderer, unmodified
//   DanceLibrary                           the authored catalog
//   DancePerformance                       the cue dispatcher
//
// No Engine, no InputSystem, no gameplay, no Light/Particles/Reflection/
// Audio. A dance tool has no business simulating a game, and leaving those
// out keeps it obvious that ZiloDance performs through Presentation rather
// than owning anything.
//
// THE EDIT LOOP: every authored change recompiles and reloads the
// performance at the same playhead. There is no separate "apply" step and
// no live editing state that could diverge from the saved document — what
// you see is always the authored data, compiled a moment ago.

import { buildWorldFromMapData } from '../content/MapSerializer.js';
import { PresentationSystem } from '../presentation/PresentationSystem.js';
import { SpatialCommitSystem } from '../spatial/SpatialCommitSystem.js';
import { ObservationSystem } from '../observation/ObservationSystem.js';
import { EventBus } from '../events/EventBus.js';
import { GameLoop } from '../engine/GameLoop.js';
import '../content/entities.js';
import '../content/drawplayerMarkI.js';

import { DanceLibrary } from './DanceLibrary.js';
import { createSeedLibrary } from './danceSeed.js';
import { compileDance, inspectCompiledDance } from './DanceCompiler.js';
import { DancePerformance } from './DancePerformance.js';
import { normalizeDance, normalizeMove, inspectMove, EXPRESSIVE_CHANNELS, describeTarget } from './DanceDefinition.js';
import { msToPulses, pulsesToMs, describePulses } from './DanceTime.js';
import { resolvePerformer, resolveTarget } from './DancePerformer.js';
import { saveLibraryToLocalStorage, loadLibraryDocumentFromLocalStorage, clearLibraryFromLocalStorage, downloadLibraryJson, readUploadedLibraryJson } from './DanceStorage.js';
import { DanceStage } from './ui/DanceStage.js';
import { DanceTimeline } from './ui/DanceTimeline.js';
import { renderLibraryPanel, renderMovePanel, renderDancePanel, renderInspector } from './ui/DancePanels.js';

const PERFORMER_ID = 'drawplayer-mark-i';
const MAP_URL = '../src/content/seed/drawplayer-mark-i.map.json';

const el = (id) => document.getElementById(id);
const stageCanvas = el('zd-stage');
const timelineCanvas = el('zd-timeline');

// ---- engine -----------------------------------------------------------------

const mapData = await fetch(MAP_URL).then((response) => response.json());
const { world, player } = buildWorldFromMapData(JSON.parse(JSON.stringify(mapData)));
// MapSerializer always spawns a gameplay player beside the authored content.
// ZiloDance has no gameplay, so it removes the one entity it did not ask for
// rather than rendering an unexplained actor next to the performer. This
// World is the tool's own disposable copy; nothing authored is affected.
if (player) world.removeEntity(player);
const observation = new ObservationSystem();
const presentation = new PresentationSystem(new EventBus(), observation, world);
const spatial = new SpatialCommitSystem({ world, presentationSystem: presentation, observationSystem: observation });
const performance_ = new DancePerformance({ world, presentationSystem: presentation, spatialCommitSystem: spatial, observationSystem: observation });
let performer = resolvePerformer(world, PERFORMER_ID);

// ---- authored state ---------------------------------------------------------

let library = new DanceLibrary();
const stored = loadLibraryDocumentFromLocalStorage();
if (stored) library.loadDocument(stored); else library = createSeedLibrary();

const selection = {
    danceId: library.listDances()[0]?.id ?? null,
    moveId: library.listMoves()[0]?.id ?? null,
    channelId: null,
    stateId: null,
    entityId: null,
};
let previewTarget = 'dance'; // 'dance' | 'move'
let compiled = null;
let storageNote = '';

// ---- compile / preview ------------------------------------------------------

/**
 * Preview of a single Move is an ordinary one-step Dance. It is DATA, built
 * here and thrown away — there is no "preview mode" in the compiler or the
 * runtime, and nothing about performing one Move differs from performing a
 * whole choreography.
 */
function previewDocument() {
    if (previewTarget === 'move') {
        const move = library.getMove(selection.moveId);
        if (!move) return null;
        const host = library.getDance(selection.danceId);
        return normalizeDance({
            id: `preview:${move.id}`,
            label: `${move.label} (single Move)`,
            performer: move.performer,
            tempo: host?.tempo ?? { pulseMs: 500, pulsesPerBar: 4 },
            loop: true,
            steps: [{ id: 'sp-0', moveId: move.id, atPulses: 0 }],
        });
    }
    return library.getDance(selection.danceId);
}

function recompile({ keepPlayhead = true } = {}) {
    const document_ = previewDocument();
    const wasPlaying = performance_.state === 'playing';
    const playhead = performance_.playheadMs;
    compiled = document_ ? compileDance(document_, library) : null;
    performance_.load(compiled);
    if (compiled && keepPlayhead && playhead > 0) performance_.seek(Math.min(playhead, compiled.durationMs));
    if (wasPlaying) performance_.play();
    renderAll();
}

/** Anything that changed authored data comes through here. */
function authored() {
    saveDirty = true;
    recompile();
}

let saveDirty = false;

// ---- selection --------------------------------------------------------------

const controller = {
    view: () => ({
        library: { moves: library.listMoves(), dances: library.listDances() },
        dance: library.getDance(selection.danceId),
        move: library.getMove(selection.moveId),
        selection,
        performer,
        previewTarget,
        channels: EXPRESSIVE_CHANNELS,
    }),

    selectDance(id) { selection.danceId = id; previewTarget = 'dance'; performance_.stop(); recompile({ keepPlayhead: false }); },
    selectMove(id) { selection.moveId = id; selection.channelId = null; selection.stateId = null; renderAll(); },
    selectChannel(id) { selection.channelId = id; renderAll(); },
    selectState(channelId, stateId) { selection.channelId = channelId; selection.stateId = stateId; renderAll(); },
    selectPart(entityId) { selection.entityId = entityId; stage.setSelection([entityId]); renderAll(); },

    moveNotices: () => {
        const move = library.getMove(selection.moveId);
        return move ? inspectMove(move).notices : [];
    },

    // ---- library ----------------------------------------------------------
    libraryAction(action) {
        if (action === 'new-move') {
            const id = uniqueId('zd-move', (candidate) => library.hasMove(candidate));
            library.putMove({ id, label: 'New Move', performer: PERFORMER_ID, durationPulses: 2, travel: 'in-place', channels: [], commits: [] });
            selection.moveId = id;
            previewTarget = 'move';
            authored();
            return;
        }
        if (action === 'new-dance') {
            const id = uniqueId('zd-dance', (candidate) => library.hasDance(candidate));
            library.putDance({ id, label: 'New Dance', performer: PERFORMER_ID, tempo: { pulseMs: 500, pulsesPerBar: 4 }, steps: [] });
            selection.danceId = id;
            previewTarget = 'dance';
            authored();
            return;
        }
        if (action === 'save') {
            saveLibraryToLocalStorage(library);
            saveDirty = false;
            storageNote = `Saved ${library.listMoves().length} Moves and ${library.listDances().length} Dances.`;
            renderAll();
            return;
        }
        if (action === 'reload') {
            const document_ = loadLibraryDocumentFromLocalStorage();
            if (!document_) { storageNote = 'Nothing saved yet.'; renderAll(); return; }
            // Reload into a FRESH library from the saved document alone, so a
            // reload can never inherit anything the live session was holding.
            library = new DanceLibrary().loadDocument(document_);
            if (!library.hasDance(selection.danceId)) selection.danceId = library.listDances()[0]?.id ?? null;
            if (!library.hasMove(selection.moveId)) selection.moveId = library.listMoves()[0]?.id ?? null;
            saveDirty = false;
            storageNote = 'Reloaded from saved authored data.';
            performance_.stop();
            recompile({ keepPlayhead: false });
            return;
        }
        if (action === 'export') { downloadLibraryJson(library); return; }
        if (action === 'reset') {
            clearLibraryFromLocalStorage();
            library = createSeedLibrary();
            selection.danceId = library.listDances()[0]?.id ?? null;
            selection.moveId = library.listMoves()[0]?.id ?? null;
            storageNote = 'Reset to the seed vocabulary.';
            performance_.stop();
            recompile({ keepPlayhead: false });
        }
    },

    async importLibrary(file) {
        if (!file) return;
        try {
            const document_ = await readUploadedLibraryJson(file);
            library = new DanceLibrary().loadDocument(document_);
            selection.danceId = library.listDances()[0]?.id ?? null;
            selection.moveId = library.listMoves()[0]?.id ?? null;
            storageNote = `Imported ${file.name}.`;
            performance_.stop();
            recompile({ keepPlayhead: false });
        } catch (error) {
            storageNote = `Could not read that file: ${error.message}`;
            renderAll();
        }
    },

    // ---- move editing ------------------------------------------------------
    setMoveField(field, value) {
        const move = library.getMove(selection.moveId);
        if (!move) return;
        library.putMove({ ...move, [field]: value });
        authored();
    },

    setChannelField(channelId, field, raw) {
        const move = library.getMove(selection.moveId);
        if (!move) return;
        const value = field === 'target' ? parseTarget(raw) : raw;
        library.putMove({ ...move, channels: move.channels.map((c) => (c.id === channelId ? { ...c, [field]: value } : c)) });
        authored();
    },

    setStateField(channelId, stateId, field, value) {
        const move = library.getMove(selection.moveId);
        if (!move) return;
        library.putMove({
            ...move,
            channels: move.channels.map((c) => (c.id !== channelId ? c
                : { ...c, states: c.states.map((s) => (s.id === stateId ? { ...s, [field]: value } : s)) })),
        });
        authored();
    },

    setStateValue(channelId, stateId, path, value) {
        const move = library.getMove(selection.moveId);
        if (!move) return;
        library.putMove({
            ...move,
            channels: move.channels.map((c) => (c.id !== channelId ? c : {
                ...c,
                states: c.states.map((s) => {
                    if (s.id !== stateId) return s;
                    const values = { ...s.values };
                    if (value === null || Number.isNaN(value)) delete values[path]; else values[path] = value;
                    return { ...s, values };
                }),
            })),
        });
        authored();
    },

    setCommitField(commitId, field, value) {
        const move = library.getMove(selection.moveId);
        if (!move) return;
        const resolved = field === 'target' ? parseTarget(value) : value;
        library.putMove({ ...move, commits: move.commits.map((c) => (c.id === commitId ? { ...c, [field]: resolved } : c)) });
        authored();
    },

    moveAction(action, { channelId, stateId, commitId }) {
        const move = library.getMove(selection.moveId);
        if (!move) return;
        const atPulses = round(playheadPulsesWithinMove());
        if (action === 'preview-move') { previewTarget = 'move'; performance_.stop(); recompile({ keepPlayhead: false }); return; }
        if (action === 'add-channel') {
            const id = nextId('ch', move.channels);
            const target = performer.groups[0] ? { group: performer.groups[0].tag } : { role: performer.roles[0] ?? 'core' };
            library.putMove({ ...move, channels: [...move.channels, { id, target, slot: 'transient', states: [{ id: 'st-0', atPulses: 0, values: {} }] }] });
            selection.channelId = id;
            authored();
            return;
        }
        if (action === 'del-channel') {
            library.putMove({ ...move, channels: move.channels.filter((c) => c.id !== channelId) });
            authored();
            return;
        }
        if (action === 'add-state') {
            library.putMove({
                ...move,
                channels: move.channels.map((c) => (c.id !== channelId ? c
                    : { ...c, states: [...c.states, { id: nextId('st', c.states), atPulses, values: {} }] })),
            });
            authored();
            return;
        }
        if (action === 'del-state') {
            library.putMove({
                ...move,
                channels: move.channels.map((c) => (c.id !== channelId ? c : { ...c, states: c.states.filter((s) => s.id !== stateId) })),
            });
            authored();
            return;
        }
        if (action === 'add-commit') {
            const channel = move.channels.find((c) => c.id === selection.channelId) ?? move.channels[0];
            library.putMove({
                ...move,
                commits: [...move.commits, {
                    id: nextId('cm', move.commits),
                    atPulses: atPulses || move.durationPulses,
                    target: channel?.target ?? { group: performer.groups[0]?.tag ?? 'unknown' },
                    slot: channel?.slot ?? 'ambient',
                    includeOrientation: false,
                    label: 'commit',
                }],
            });
            authored();
            return;
        }
        if (action === 'del-commit') {
            library.putMove({ ...move, commits: move.commits.filter((c) => c.id !== commitId) });
            authored();
        }
    },

    // ---- dance editing -----------------------------------------------------
    setDanceField(field, value) {
        const dance = library.getDance(selection.danceId);
        if (!dance) return;
        if (field === 'pulseMs' || field === 'pulsesPerBar') {
            library.putDance({ ...dance, tempo: { ...dance.tempo, [field]: value } });
        } else {
            library.putDance({ ...dance, [field]: value });
        }
        authored();
    },

    setStepField(stepId, field, value) {
        const dance = library.getDance(selection.danceId);
        if (!dance) return;
        library.putDance({ ...dance, steps: dance.steps.map((s) => (s.id === stepId ? { ...s, [field]: value } : s)) });
        authored();
    },

    danceAction(action, { stepId, moveId }) {
        const dance = library.getDance(selection.danceId);
        if (!dance) return;
        if (action === 'preview-dance') { previewTarget = 'dance'; performance_.stop(); recompile({ keepPlayhead: false }); return; }
        if (action === 'add-step' && moveId) {
            library.putDance({ ...dance, steps: [...dance.steps, { id: nextId('sp', dance.steps), moveId, atPulses: round(msToPulses(performance_.playheadMs, dance.tempo)) }] });
            authored();
            return;
        }
        if (action === 'del-step') {
            library.putDance({ ...dance, steps: dance.steps.filter((s) => s.id !== stepId) });
            authored();
        }
    },

    // ---- transport ---------------------------------------------------------
    transport: {
        play: () => { performance_.play(); renderAll(); },
        pause: () => { performance_.pause(); renderAll(); },
        stop: () => { performance_.stop(); renderAll(); },
        seek: (ms) => { performance_.seek(ms); renderAll(); },
        seekPulses: (pulses) => { performance_.seek(pulsesToMs(pulses, compiled?.tempo)); renderAll(); },
        toggleLoop: () => { performance_.setLoop(!performance_.loop); renderAll(); },
        setLoop: (on) => { performance_.setLoop(on); renderAll(); },
    },

    // ---- inspection --------------------------------------------------------
    inspect() {
        const dance = library.getDance(selection.danceId);
        const move = library.getMove(selection.moveId);
        const state = performance_.getState();
        const tempo = compiled?.tempo ?? dance?.tempo ?? { pulseMs: 500, pulsesPerBar: 4 };
        const at = describePulses(state.playheadPulses, tempo);
        const compiledReport = compiled ? inspectCompiledDance(compiled) : { expressive: [], conflicts: [], missing: [] };
        // Reachability is reported MOVE-LOCALLY: a channel reaches World when
        // this Move's own commits address the same target and slot. Borrowing
        // the whole compiled dance's commit set would tell an author that a
        // purely expressive Move changes World truth just because some other
        // Move in the dance happens to commit the same slot.
        const reachable = new Set((move?.commits ?? []).map((c) => `${describeTarget(c.target)}|${c.slot}`));
        const part = selection.entityId ? performer.parts.find((p) => p.entityId === selection.entityId) : null;

        const notices = [];
        for (const conflict of compiledReport.conflicts) {
            notices.push({ level: 'conflict', message: `${conflict.moves.join(' + ')} both start on ${conflict.target} / ${conflict.slot} at ${Math.round(conflict.atMs)}ms — ${conflict.resolution}` });
        }
        for (const missing of compiledReport.missing) notices.push({ level: 'missing', message: `this Dance names a Move that is not in the library: ${missing}` });
        if (saveDirty) notices.push({ level: 'unsaved', message: 'authored changes are not saved yet' });
        if (storageNote) notices.push({ level: 'storage', message: storageNote });

        return {
            dance: dance ? { id: dance.id, label: dance.label, steps: dance.steps.length, tempo: dance.tempo, loop: dance.loop } : null,
            move: move ? { id: move.id, label: move.label, durationPulses: move.durationPulses, holdPulses: move.holdPulses } : null,
            inPerformance: !!move && (compiled?.steps ?? []).some((step) => step.moveId === move.id),
            part: part ? { ...part, spatial: spatial.inspect(part.entityId, { slot: 'ambient' }) } : null,
            pulse: { ...at, playheadPulses: state.playheadPulses, durationPulses: state.durationPulses, tempo },
            channels: (move?.channels ?? []).map((channel) => ({
                id: channel.id,
                target: describeTarget(channel.target),
                slot: channel.slot,
                paths: [...new Set(channel.states.flatMap((s) => Object.keys(s.values)))],
                resolves: resolveTarget(performer, channel.target).length,
                reachesWorld: reachable.has(`${describeTarget(channel.target)}|${channel.slot}`),
            })),
            travel: move?.travel ?? null,
            commits: move?.commits ?? [],
            performance: { ...state, previewTarget },
            compileNotices: notices,
        };
    },

    getLibrary: () => library,
    getPerformer: () => performer,
    getWorld: () => world,
    getCompiled: () => compiled,
};

// ---- helpers ----------------------------------------------------------------

function parseTarget(raw) {
    const [kind, ...rest] = String(raw).split(':');
    const value = rest.join(':');
    if (kind === 'all') return { all: true };
    if (kind === 'role') return { role: value };
    if (kind === 'entity') return { entityId: value };
    return { group: value };
}

function nextId(prefix, existing) {
    let index = existing.length;
    const taken = new Set(existing.map((item) => item.id));
    while (taken.has(`${prefix}-${index}`)) index++;
    return `${prefix}-${index}`;
}

function uniqueId(prefix, taken) {
    let index = 1;
    while (taken(`${prefix}-${index}`)) index++;
    return `${prefix}-${index}`;
}

const round = (value) => Math.round(value * 4) / 4;

/** The playhead expressed inside the Move currently being edited, so "+ State" lands where the author is looking. */
function playheadPulsesWithinMove() {
    if (!compiled) return 0;
    const state = performance_.getState();
    if (previewTarget === 'move') return state.playheadPulses;
    const active = state.activeSteps.find((step) => step.moveId === selection.moveId);
    if (!active) return 0;
    return msToPulses(performance_.playheadMs - active.startMs, compiled.tempo);
}

// ---- stage + timeline -------------------------------------------------------

const stage = new DanceStage(stageCanvas, {
    onPartPicked: (entityId) => controller.selectPart(entityId),
    onPartDragged: ({ entityId, dx, dy, done }) => {
        if (!done) return;
        // A drag is an AUTHORING act: it writes offsetX/offsetY into the
        // authored state at the current playhead for whichever channel
        // already addresses this part, creating the state if the author is
        // between authored moments. It never nudges the World or holds a
        // pose of its own.
        const move = library.getMove(selection.moveId);
        if (!move) return;
        const atPulses = round(playheadPulsesWithinMove());
        const part = performer.parts.find((p) => p.entityId === entityId);
        const channel = move.channels.find((c) => resolveTarget(performer, c.target).includes(entityId))
            ?? { id: nextId('ch', move.channels), target: part?.role ? { role: part.role } : { entityId }, slot: 'transient', states: [] };
        const existing = channel.states.find((s) => Math.abs(s.atPulses - atPulses) < 0.001);
        const base = existing ?? { id: nextId('st', channel.states), atPulses, values: {} };
        const updated = {
            ...base,
            values: { ...base.values, offsetX: round2((base.values.offsetX ?? 0) + dx), offsetY: round2((base.values.offsetY ?? 0) + dy) },
        };
        const states = existing
            ? channel.states.map((s) => (s.id === base.id ? updated : s))
            : [...channel.states, updated];
        const channels = move.channels.some((c) => c.id === channel.id)
            ? move.channels.map((c) => (c.id === channel.id ? { ...c, states } : c))
            : [...move.channels, { ...channel, states }];
        library.putMove({ ...move, channels });
        selection.channelId = channel.id;
        selection.stateId = updated.id;
        authored();
    },
});
const round2 = (value) => Math.round(value * 100) / 100;

const timeline = new DanceTimeline(timelineCanvas, {
    onScrub: (pulses) => {
        if (performance_.state === 'playing') performance_.pause();
        performance_.seek(pulsesToMs(pulses, compiled?.tempo));
        renderAll();
    },
});

// ---- rendering --------------------------------------------------------------

function timelineModel() {
    if (!compiled) return null;
    const tempo = compiled.tempo;
    const totalPulses = Math.max(1, msToPulses(compiled.durationMs, tempo));
    const document_ = previewDocument();
    const rows = [];
    const seen = new Map();
    for (const cue of compiled.cues) {
        if (cue.kind !== 'motion') continue;
        const move = library.getMove(cue.moveId);
        const channel = move?.channels.find((c) => c.id === cue.channelId);
        const key = `${cue.targetLabel}|${cue.slot}`;
        let row = seen.get(key);
        if (!row) {
            row = {
                label: `${cue.targetLabel.replace('group:drawplayer-mark-i-', '').replace('role:', '·').replace('performer:all', 'every part')} ${cue.slot === 'ambient' ? '(root)' : ''}`.trim(),
                kind: 'expression',
                marks: [],
                muted: resolveTarget(performer, cue.target).length === 0,
            };
            seen.set(key, row);
            rows.push(row);
        }
        const startPulses = msToPulses(cue.atMs, tempo);
        for (const state of channel?.states ?? []) row.marks.push({ atPulses: startPulses + state.atPulses });
    }
    const worldRow = { label: 'WORLD commits', kind: 'world', marks: [] };
    for (const cue of compiled.cues) {
        if (cue.kind !== 'commit') continue;
        worldRow.marks.push({ atPulses: msToPulses(cue.atMs, tempo), label: cue.label });
    }
    rows.push(worldRow);

    const spans = (document_?.steps ?? []).map((step) => {
        const move = library.getMove(step.moveId);
        return {
            label: step.label ?? move?.label ?? step.moveId,
            fromPulses: step.atPulses,
            toPulses: step.atPulses + (move ? move.durationPulses + move.holdPulses : 1),
            travel: move?.travel ?? 'in-place',
        };
    });

    return { totalPulses, tempo, rows, spans, playheadPulses: performance_.getState().playheadPulses };
}

function renderTransport() {
    const state = performance_.getState();
    el('zd-play').textContent = state.state === 'playing' ? 'Playing' : 'Play';
    el('zd-play').classList.toggle('on', state.state === 'playing');
    el('zd-pause').classList.toggle('on', state.state === 'paused');
    el('zd-loop').classList.toggle('on', performance_.loop);
    el('zd-clock').textContent = `${state.playheadPulses.toFixed(2)}p · ${Math.round(state.playheadMs)}ms / ${state.durationPulses.toFixed(2)}p`;
    el('zd-subject').textContent = previewTarget === 'move'
        ? `Move · ${library.getMove(selection.moveId)?.label ?? '—'}`
        : `Dance · ${library.getDance(selection.danceId)?.label ?? '—'}`;
}

let renderQueued = false;
function renderAll() {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(() => {
        renderQueued = false;
        renderLibraryPanel(el('zd-library'), controller);
        renderMovePanel(el('zd-move'), controller);
        renderDancePanel(el('zd-dance'), controller);
        renderInspector(el('zd-inspector'), controller);
        timeline.setModel(timelineModel());
        renderTransport();
    });
}

// ---- boot -------------------------------------------------------------------

// Frame the performer from the parts themselves rather than a magic offset,
// so a differently-built performer is centred too.
function performerCentre() {
    const positions = performer.parts.map((part) => world.getEntity(part.entityId)?.position).filter(Boolean);
    if (positions.length === 0) return world.compounds?.[0]?.anchor ?? { x: 0, y: 0 };
    const xs = positions.map((p) => p.x);
    const ys = positions.map((p) => p.y);
    return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
}
stage.attach({ world, presentation, focusPosition: performerCentre() });
stage.camera.follow(performerCentre(), 1);

el('zd-play').addEventListener('click', () => controller.transport.play());
el('zd-pause').addEventListener('click', () => controller.transport.pause());
el('zd-stop').addEventListener('click', () => controller.transport.stop());
el('zd-loop').addEventListener('click', () => controller.transport.toggleLoop());

recompile({ keepPlayhead: false });

// Presentation and the performance both run on the RENDER clock, the same
// way PresentationSystem is driven everywhere else in Cyclops. Choreography
// is expression, not simulation, so it never touches a fixed step.
let lastPanelRefresh = 0;
const loop = new GameLoop({
    update: () => {},
    render: () => {
        const nowMs = performance.now();
        performance_.update(nowMs);
        presentation.update(nowMs);
        spatial.update(nowMs);
        stage.render(nowMs);
        timeline.setModel(timelineModel());
        renderTransport();
        if (performance_.state === 'playing' && nowMs - lastPanelRefresh > 180) {
            lastPanelRefresh = nowMs;
            renderInspector(el('zd-inspector'), controller);
        }
    },
});
loop.start();

// The tool's own handle, exactly like Cyclops Map's `__cyclopsMap` — the
// validation suite drives the real tool through this rather than a copy.
window.__zilodance = controller;
