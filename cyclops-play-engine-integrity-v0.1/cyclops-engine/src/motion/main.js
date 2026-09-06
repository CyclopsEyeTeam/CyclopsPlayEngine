// main.js — Cyclops Motion's composition root (spec Part C: "Cyclops
// Motion v0.1"). Same spirit as Cyclops Art's src/art/main.js and Cyclops
// Map's src/map/main.js: the one file that knows about DOM/canvas and
// wires every editor module together, owning only genuinely EDITOR state
// (current playhead, selection, zoom, playing/paused, undo/redo) — never
// anything that belongs in the saved MotionClip itself.
import {
    createClip, setClipMeta, addTrack, removeTrack, addKeyframe, removeKeyframe, moveKeyframe, setKeyframeValue, setKeyframeEase,
    isValidClip, isClipFinished, clipDuration,
} from './MotionClip.js';
import { registerMotionClip } from './MotionClipRegistry.js?v=production-authoring-1';
import { saveToLocalStorage, downloadJson, readUploadedJson } from './MotionClipStorage.js?v=production-authoring-1';
import { ClipEditCommand } from './commands.js';
import { CommandHistory } from '../map/CommandHistory.js'; // fully generic — reused verbatim, see that file's header
import { TrackPanel } from './ui/TrackPanel.js?v=production-authoring-1';
import { PreviewPanel } from './ui/PreviewPanel.js';
import { MotionChrome } from './ui/MotionChrome.js';
import { MotionDebugOverlay } from './ui/MotionDebugOverlay.js';
import { ObservationSystem } from '../observation/ObservationSystem.js';
import { getAsset, registerAsset } from '../art/AssetRegistry.js';

const store = { current: createClip({ id: 'untitled-clip', duration: 1000, loop: false }) };
const history = new CommandHistory();
const observation = new ObservationSystem();

let playheadMs = 0;
let playing = false;
let pixelsPerMs = 0.4;
let selectedKeyframe = null; // { property, id }
let dirty = false;
let lastPreviewUpdateMs = 0;
let rafHandle = null;
let playStartedAtWall = 0;
let playStartedAtPlayhead = 0;

function emitMotion(type, detail) {
    observation.emit({ category: 'motion', type, detail });
}

// ---- keyframe inspector (small inline panel, not a separate video-editor-style curve UI) ----

const inspectorEl = document.getElementById('motion-keyframe-inspector');
function renderInspector() {
    inspectorEl.innerHTML = '';
    if (!selectedKeyframe) {
        inspectorEl.textContent = '(no keyframe selected — click an empty spot on a track to add one, or a diamond to select it)';
        return;
    }
    const track = store.current.tracks.find((t) => t.property === selectedKeyframe.property);
    const kf = track?.keyframes.find((k) => k.id === selectedKeyframe.id);
    if (!kf) { selectedKeyframe = null; renderInspector(); return; }

    const label = document.createElement('strong');
    label.textContent = `${track.property}`;
    inspectorEl.appendChild(label);

    const timeInput = document.createElement('input');
    timeInput.type = 'number';
    timeInput.value = String(kf.t);
    timeInput.title = 'time (ms)';
    timeInput.addEventListener('change', () => {
        const from = kf.t;
        const to = Math.max(0, Number(timeInput.value) || 0);
        commitKeyframeMove(track.property, kf.id, from, to);
    });
    inspectorEl.appendChild(timeInput);

    const valueInput = document.createElement('input');
    valueInput.type = 'number';
    valueInput.step = '0.01';
    valueInput.value = String(kf.value);
    valueInput.title = 'value';
    valueInput.addEventListener('change', () => {
        const from = kf.value;
        const to = Number(valueInput.value);
        if (from === to) return;
        const cmd = new ClipEditCommand(store, (c) => setKeyframeValue(c, track.property, kf.id, to), (c) => setKeyframeValue(c, track.property, kf.id, from), 'keyframeValueChanged');
        history.execute(cmd);
        emitMotion('motion.keyframeMoved', { property: track.property, id: kf.id, value: to });
        onClipChanged();
    });
    inspectorEl.appendChild(valueInput);

    const easeSelect = document.createElement('select');
    for (const ease of ['linear', 'easeInOut']) {
        const opt = document.createElement('option');
        opt.value = ease;
        opt.textContent = ease;
        if ((kf.ease ?? 'linear') === ease) opt.selected = true;
        easeSelect.appendChild(opt);
    }
    easeSelect.addEventListener('change', () => {
        const from = kf.ease ?? 'linear';
        const to = easeSelect.value;
        const cmd = new ClipEditCommand(store, (c) => setKeyframeEase(c, track.property, kf.id, to), (c) => setKeyframeEase(c, track.property, kf.id, from), 'keyframeEaseChanged');
        history.execute(cmd);
        onClipChanged();
    });
    inspectorEl.appendChild(easeSelect);

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'cyclops-motion-btn cyclops-motion-btn--tiny';
    deleteBtn.textContent = 'Delete keyframe';
    deleteBtn.addEventListener('click', () => {
        const cmd = new ClipEditCommand(store, (c) => removeKeyframe(c, track.property, kf.id), (c) => { const [withIt] = addKeyframe(c, track.property, kf.t, kf.value, kf.ease); return withIt; }, 'keyframeRemoved');
        history.execute(cmd);
        selectedKeyframe = null;
        onClipChanged();
    });
    inspectorEl.appendChild(deleteBtn);
}

function commitKeyframeMove(property, id, fromT, toT) {
    if (fromT === toT) return;
    const cmd = new ClipEditCommand(store, (c) => moveKeyframe(c, property, id, toT), (c) => moveKeyframe(c, property, id, fromT), 'keyframeMoved');
    history.execute(cmd);
    emitMotion('motion.keyframeMoved', { property, id, t: toT });
    onClipChanged();
}

// ---- panels -----------------------------------------------------------

const trackPanel = new TrackPanel(document.getElementById('motion-timeline'), {
    getClip: () => store.current,
    getPlayheadMs: () => playheadMs,
    getSelectedKeyframe: () => selectedKeyframe,
    getPixelsPerMs: () => pixelsPerMs,
    onScrub: (t) => { playheadMs = Math.max(0, Math.min(t, clipDuration(store.current))); renderPreview(); renderTimeline(); },
    onAddKeyframe: (property, t) => {
        const [next, id] = addKeyframe(store.current, property, t, 0);
        const cmd = new ClipEditCommand(store, () => next, (c) => removeKeyframe(c, property, id), 'keyframeAdded');
        history.execute(cmd);
        selectedKeyframe = { property, id };
        emitMotion('motion.keyframeAdded', { property, id, t });
        onClipChanged();
    },
    onSelectKeyframe: (property, id) => { selectedKeyframe = { property, id }; renderInspector(); renderTimeline(); updateStatus(); },
    onKeyframeDrag: (property, id, t) => {
        // Live drag preview only — no history entry yet (Part H).
        store.current = moveKeyframe(store.current, property, id, t);
        renderPreview();
        renderTimeline();
    },
    onKeyframeDragCommitted: (property, id, fromT, toT) => {
        // The live drag above already applied `toT` directly to store.current;
        // this command's forward re-application is idempotent (same pattern
        // Cyclops Map's PaintStrokeCommand uses — see commands.js there).
        const cmd = new ClipEditCommand(store, (c) => moveKeyframe(c, property, id, toT), (c) => moveKeyframe(c, property, id, fromT), 'keyframeMoved');
        history.execute(cmd);
        emitMotion('motion.keyframeMoved', { property, id, t: toT });
        onClipChanged();
    },
});

const previewPanel = new PreviewPanel(document.getElementById('motion-preview'), {
    getClip: () => store.current,
    getPlayheadMs: () => playheadMs,
});

const chrome = new MotionChrome(
    { header: document.getElementById('motion-header'), transport: document.getElementById('motion-transport'), status: document.getElementById('motion-status') },
    {
        onCreateNew: ({ id, duration, loop, previewAssetId }) => {
            store.current = createClip({ id, duration, loop, previewAssetId });
            history.clear();
            selectedKeyframe = null;
            playheadMs = 0;
            setDirty(false);
            chrome.setLoop(loop);
            chrome.setPreviewAssetId(previewAssetId);
            onClipChanged({ skipDirty: true });
        },
        onSaveLocal: () => {
            saveToLocalStorage(store.current);
            registerMotionClip(store.current);
            setDirty(false);
            emitMotion('motion.clipSaved', { id: store.current.id, via: 'localStorage' });
            renderDebug();
        },
        onDownload: () => {
            downloadJson(store.current);
            emitMotion('motion.clipSaved', { id: store.current.id, via: 'download' });
            renderDebug();
        },
        onUploadFile: (file) => {
            readUploadedJson(file)
                .then((clip) => {
                    if (!isValidClip(clip)) throw new Error('not a valid Cyclops Motion clip');
                    store.current = clip;
                    history.clear();
                    selectedKeyframe = null;
                    playheadMs = 0;
                    registerMotionClip(clip);
                    setDirty(false);
                    chrome.setLoop(!!clip.loop);
                    chrome.setPreviewAssetId(clip.previewAssetId);
                    onClipChanged({ skipDirty: true });
                })
                .catch((err) => window.alert(`Could not load that file as a Cyclops Motion clip: ${err.message}`));
        },
        onUndo: () => { if (history.undo()) onClipChanged(); },
        onRedo: () => { if (history.redo()) onClipChanged(); },
        onAddTrack: (property) => {
            if (!property || store.current.tracks.some((t) => t.property === property)) return;
            const cmd = new ClipEditCommand(store, (c) => addTrack(c, property), (c) => removeTrack(c, property), 'trackAdded');
            history.execute(cmd);
            emitMotion('motion.trackChanged', { property, added: true });
            onClipChanged();
        },
        onPlay: () => startPlaying(),
        onPause: () => stopPlaying(),
        onStop: () => { stopPlaying(); playheadMs = 0; renderPreview(); renderTimeline(); updateStatus(); },
        onToggleLoop: (on) => {
            const before = store.current.loop;
            const cmd = new ClipEditCommand(store, (c) => setClipMeta(c, { loop: on }), (c) => setClipMeta(c, { loop: before }), 'loopChanged');
            history.execute(cmd);
            onClipChanged();
        },
        onZoomChange: (px) => { pixelsPerMs = px; renderTimeline(); },
        onSetPreviewAsset: (assetId) => {
            const before = store.current.previewAssetId;
            const cmd = new ClipEditCommand(store, (c) => setClipMeta(c, { previewAssetId: assetId }), (c) => setClipMeta(c, { previewAssetId: before }), 'previewAssetChanged');
            history.execute(cmd);
            onClipChanged();
        },
    },
);

const debugOverlay = new MotionDebugOverlay(document.body);

// ---- playback (the tool's OWN preview/render clock — spec Part B: "Motion
// Preview runs on presentation/render clock") ----------------------------

function startPlaying() {
    if (playing) return;
    playing = true;
    chrome.setPlaying(true);
    playStartedAtWall = performance.now();
    playStartedAtPlayhead = playheadMs;
    emitMotion('motion.previewStarted', { clipId: store.current.id });
    const tick = () => {
        if (!playing) return;
        const elapsed = performance.now() - playStartedAtWall;
        playheadMs = playStartedAtPlayhead + elapsed;
        const duration = clipDuration(store.current);
        if (store.current.loop && duration > 0) {
            playheadMs = playheadMs % duration;
        } else if (isClipFinished(store.current, playheadMs)) {
            playheadMs = duration;
            stopPlaying();
        }
        renderPreview();
        renderTimeline();
        updateStatus();
        rafHandle = requestAnimationFrame(tick);
    };
    rafHandle = requestAnimationFrame(tick);
}

function stopPlaying() {
    playing = false;
    chrome.setPlaying(false);
    if (rafHandle) cancelAnimationFrame(rafHandle);
    rafHandle = null;
}

// ---- redraw / bookkeeping ------------------------------------------------

function setDirty(value) {
    dirty = value;
    chrome.setTitle(store.current.id, dirty);
}

function renderPreview() {
    const start = performance.now();
    const state = previewPanel.render();
    lastPreviewUpdateMs = performance.now() - start;
    lastResolvedState = state;
    renderDebug();
}
let lastResolvedState = null;

function renderTimeline() {
    trackPanel.render();
}

function renderDebug() {
    debugOverlay.update({
        previewUpdateMs: lastPreviewUpdateMs,
        clipId: store.current.id,
        playheadMs,
        duration: clipDuration(store.current),
        trackCount: store.current.tracks.length,
        playing,
        undoCount: history._undoStack.length,
        redoCount: history._redoStack.length,
        resolvedState: lastResolvedState,
        recentObservations: observation.getRecent(12),
    });
}

function updateStatus() {
    chrome.setStatus({
        playheadMs,
        duration: clipDuration(store.current),
        trackCount: store.current.tracks.length,
        selected: selectedKeyframe ? { property: selectedKeyframe.property, ...findKeyframe(selectedKeyframe) } : null,
    });
    renderDebug();
}

function findKeyframe({ property, id }) {
    const track = store.current.tracks.find((t) => t.property === property);
    const kf = track?.keyframes.find((k) => k.id === id);
    return kf ? { t: kf.t, value: kf.value } : { t: 0, value: 0 };
}

function renderAll() {
    chrome.setUndoRedoEnabled(history.canUndo, history.canRedo);
    renderInspector();
    renderTimeline();
    renderPreview();
    updateStatus();
}

function onClipChanged({ skipDirty = false } = {}) {
    if (!skipDirty) setDirty(true);
    renderAll();
}

document.addEventListener('keydown', (e) => {
    if (e.code === 'F3') { debugOverlay.toggle(); renderDebug(); e.preventDefault(); }
    else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && !e.shiftKey) { if (history.undo()) onClipChanged(); e.preventDefault(); }
    else if ((e.ctrlKey || e.metaKey) && (e.code === 'KeyY' || (e.code === 'KeyZ' && e.shiftKey))) { if (history.redo()) onClipChanged(); e.preventDefault(); }
    else if (e.code === 'Space' && document.activeElement?.tagName !== 'INPUT') { playing ? stopPlaying() : startPlaying(); e.preventDefault(); }
});

renderAll();

// Debugging/testing convenience — same spirit as window.__cyclopsArt.
window.__cyclopsMotion = {
    getClip: () => store.current,
    history,
    observation,
    get playheadMs() { return playheadMs; },
    scrub: (t) => { playheadMs = Math.max(0, t); renderPreview(); renderTimeline(); updateStatus(); },
    play: startPlaying,
    pause: stopPlaying,
    stop: () => { stopPlaying(); playheadMs = 0; renderPreview(); renderTimeline(); },
    get isPlaying() { return playing; },
    isDirty: () => dirty,
    createNew: (opts) => {
        store.current = createClip(opts);
        history.clear();
        selectedKeyframe = null;
        playheadMs = 0;
        setDirty(false);
        onClipChanged({ skipDirty: true });
    },
    addTrack: (property) => {
        const cmd = new ClipEditCommand(store, (c) => addTrack(c, property), (c) => removeTrack(c, property), 'trackAdded');
        history.execute(cmd);
        onClipChanged();
    },
    addKeyframe: (property, t, value, ease) => {
        const [next, id] = addKeyframe(store.current, property, t, value, ease);
        const cmd = new ClipEditCommand(store, () => next, (c) => removeKeyframe(c, property, id), 'keyframeAdded');
        history.execute(cmd);
        emitMotion('motion.keyframeAdded', { property, id, t });
        onClipChanged();
        return id;
    },
    setPreviewAssetId: (id) => {
        const before = store.current.previewAssetId;
        const cmd = new ClipEditCommand(store, (c) => setClipMeta(c, { previewAssetId: id }), (c) => setClipMeta(c, { previewAssetId: before }), 'previewAssetChanged');
        history.execute(cmd);
        chrome.setPreviewAssetId(id);
        onClipChanged();
    },
    saveToLocalStorage: () => { saveToLocalStorage(store.current); registerMotionClip(store.current); setDirty(false); },
    registerCurrent: () => registerMotionClip(store.current),
    loadClip: (clip) => { store.current = clip; history.clear(); selectedKeyframe = null; playheadMs = 0; registerMotionClip(clip); setDirty(false); onClipChanged({ skipDirty: true }); },
    getPreviewAsset: () => (store.current.previewAssetId ? getAsset(store.current.previewAssetId) : null),
    // Lets the Motion tool (or a test/automation driving it) load a
    // Cyclops Art asset for live preview without round-tripping through a
    // file — e.g. pasting in the JSON Cyclops Art just saved. Registering
    // is exactly what art.html's own "Save"/"Load" already does; exposed
    // here too since Motion previews an asset it doesn't own or edit.
    registerAssetForPreview: (asset) => { registerAsset(asset); renderPreview(); },
};
