// main.js — Cyclops Art's composition root (spec Part B: "Cyclops Art
// v0.1"). Mirrors Cyclops Map's src/map/main.js in spirit: the one file
// that knows about DOM/canvas and wires every editor module together,
// owning only genuinely EDITOR state (current tool, selection, zoom,
// dirty flag, undo/redo) — never anything that belongs in the saved asset
// (see AssetModel.js's own header on that split).
import {
    createAsset, createLayer, addLayer, removeLayer, renameLayer, setLayerVisible, reorderLayer,
    setPaletteEntry, removePaletteEntry, setAnchor, setDepthMeta, setPixel, isValidAsset,
} from './AssetModel.js';
import { registerAsset } from './AssetRegistry.js';
import { saveToLocalStorage, loadFromLocalStorage, downloadJson, readUploadedJson } from './AssetStorage.js';
import { AssetEditCommand } from './commands.js';
import { CommandHistory } from '../map/CommandHistory.js'; // fully generic — see that file's header; reused verbatim, not duplicated
import { ArtCanvas } from './ArtCanvas.js';
import { LayerPanel } from './ui/LayerPanel.js';
import { ColorPanel } from './ui/ColorPanel.js';
import { ArtChrome } from './ui/ArtChrome.js';
import { ArtDebugOverlay } from './ui/ArtDebugOverlay.js';
import { ObservationSystem } from '../observation/ObservationSystem.js';

const DEFAULT_ASSET_ID = 'untitled';

// ---- state (Rule Two: editor-only; never lives inside the asset itself) --

const store = { current: createAsset({ id: DEFAULT_ASSET_ID, name: DEFAULT_ASSET_ID, width: 32, height: 32 }) };
const history = new CommandHistory();
const observation = new ObservationSystem();

let activeLayerId = store.current.layers[0].id;
let activePaletteKey = null;
let tool = 'pencil';
let pixelSize = 8;
let showAnchor = true;
let dirty = false;
let lastHover = null;
let lastCanvasUpdateMs = 0;

function emitArt(type, detail) {
    observation.emit({ category: 'art', type, detail });
}

function nextLayerId() {
    let n = 1;
    while (store.current.layers.some((l) => l.id === `layer-${n}`)) n++;
    return `layer-${n}`;
}

// ---- UI panels ------------------------------------------------------------

const layerPanel = new LayerPanel(document.getElementById('art-layers'), {
    onSelect: (id) => { activeLayerId = id; renderAll(); },
    onAdd: () => {
        const id = nextLayerId();
        const cmd = new AssetEditCommand(
            store,
            (asset) => addLayer(asset, createLayer({ id, name: `Layer ${asset.layers.length + 1}` }, asset.width, asset.height)),
            (asset) => removeLayer(asset, id),
            'layerCreated',
        );
        history.execute(cmd);
        activeLayerId = id;
        emitArt('art.layerCreated', { id });
        onAssetChanged();
    },
    onRemove: (id) => {
        if (store.current.layers.length <= 1) return;
        const index = store.current.layers.findIndex((l) => l.id === id);
        const removed = store.current.layers[index];
        const cmd = new AssetEditCommand(
            store,
            (asset) => removeLayer(asset, id),
            (asset) => { const layers = [...asset.layers]; layers.splice(index, 0, removed); return { ...asset, layers }; },
            'layerRemoved',
        );
        history.execute(cmd);
        if (activeLayerId === id) activeLayerId = store.current.layers[0]?.id ?? null;
        emitArt('art.layerRemoved', { id });
        onAssetChanged();
    },
    onRename: (id, name) => {
        const before = store.current.layers.find((l) => l.id === id)?.name;
        if (before === name) return;
        const cmd = new AssetEditCommand(store, (asset) => renameLayer(asset, id, name), (asset) => renameLayer(asset, id, before), 'layerRenamed');
        history.execute(cmd);
        emitArt('art.layerRenamed', { id, name });
        onAssetChanged();
    },
    onToggleVisible: (id) => {
        const before = store.current.layers.find((l) => l.id === id)?.visible;
        const cmd = new AssetEditCommand(store, (asset) => setLayerVisible(asset, id, !before), (asset) => setLayerVisible(asset, id, before), 'layerVisibilityChanged');
        history.execute(cmd);
        emitArt('art.layerVisibilityChanged', { id, visible: !before });
        onAssetChanged();
    },
    onMoveUp: (id) => moveLayer(id, 1),
    onMoveDown: (id) => moveLayer(id, -1),
});

function moveLayer(id, delta) {
    const from = store.current.layers.findIndex((l) => l.id === id);
    const to = from + delta;
    if (to < 0 || to >= store.current.layers.length) return;
    const cmd = new AssetEditCommand(store, (asset) => reorderLayer(asset, id, to), (asset) => reorderLayer(asset, id, from), 'layerMoved');
    history.execute(cmd);
    emitArt('art.layerMoved', { id, from, to });
    onAssetChanged();
}

const colorPanel = new ColorPanel(document.getElementById('art-colorpanel'), {
    getAsset: () => store.current,
    getActivePaletteKey: () => activePaletteKey,
    onSelectPaletteKey: (key) => { activePaletteKey = key; renderAll(); },
    onAddPaletteEntry: (name) => {
        if (store.current.palette[name]) { activePaletteKey = name; renderAll(); return; }
        const cmd = new AssetEditCommand(store, (asset) => setPaletteEntry(asset, name, { base: 'gray' }), (asset) => removePaletteEntry(asset, name), 'colourAdded');
        history.execute(cmd);
        activePaletteKey = name;
        emitArt('art.colourChanged', { key: name, added: true });
        onAssetChanged();
    },
    onRemovePaletteEntry: (key) => {
        const before = store.current.palette[key];
        const cmd = new AssetEditCommand(store, (asset) => removePaletteEntry(asset, key), (asset) => setPaletteEntry(asset, key, before), 'colourRemoved');
        history.execute(cmd);
        if (activePaletteKey === key) activePaletteKey = null;
        emitArt('art.colourChanged', { key, removed: true });
        onAssetChanged();
    },
    onLiveColorDraft: (key, draftDef) => {
        // Live preview only (Rule One / Part N) — no history entry yet.
        store.current = setPaletteEntry(store.current, key, draftDef);
        artCanvas.render();
    },
    onColorCommitted: (key, beforeDef, afterDef) => {
        const cmd = new AssetEditCommand(store, (asset) => setPaletteEntry(asset, key, afterDef), (asset) => setPaletteEntry(asset, key, beforeDef), 'colourChanged');
        history.execute(cmd);
        emitArt('art.colourChanged', { key });
        onAssetChanged();
    },
});

const chrome = new ArtChrome(
    { header: document.getElementById('art-header'), toolbar: document.getElementById('art-toolbar'), status: document.getElementById('art-status') },
    {
        onCreateNew: ({ id, name, width, height }) => {
            store.current = createAsset({ id, name, width, height });
            history.clear();
            activeLayerId = store.current.layers[0].id;
            activePaletteKey = null;
            setDirty(false);
            chrome.setTitle(store.current.id, false);
            onAssetChanged({ skipDirty: true });
        },
        onSaveLocal: () => {
            saveToLocalStorage(store.current);
            registerAsset(store.current);
            setDirty(false);
            emitArt('art.assetSaved', { id: store.current.id, via: 'localStorage' });
            renderDebug();
        },
        onDownload: () => {
            downloadJson(store.current);
            emitArt('art.assetSaved', { id: store.current.id, via: 'download' });
            renderDebug();
        },
        onUploadFile: (file) => {
            readUploadedJson(file)
                .then((asset) => {
                    if (!isValidAsset(asset)) throw new Error('not a valid Cyclops Art asset');
                    store.current = asset;
                    history.clear();
                    activeLayerId = asset.layers[0]?.id ?? null;
                    activePaletteKey = Object.keys(asset.palette)[0] ?? null;
                    registerAsset(asset);
                    setDirty(false);
                    onAssetChanged({ skipDirty: true });
                })
                .catch((err) => window.alert(`Could not load that file as a Cyclops Art asset: ${err.message}`));
        },
        onUndo: () => { if (history.undo()) onAssetChanged(); },
        onRedo: () => { if (history.redo()) onAssetChanged(); },
        onToolChange: (t) => { tool = t; chrome.setTool(t); updateStatus(); },
        onZoomChange: (size) => { pixelSize = size; chrome.setZoom(size); renderCanvas(); },
        onToggleAnchor: (v) => { showAnchor = v; renderCanvas(); },
        onToggleOccludes: (on) => {
            const before = store.current.depth;
            const cmd = new AssetEditCommand(
                store,
                (asset) => setDepthMeta(asset, on ? { groundAnchor: { ...asset.anchor }, occludes: true } : null),
                (asset) => setDepthMeta(asset, before),
                'depthChanged',
            );
            history.execute(cmd);
            emitArt('art.depthChanged', { occludes: on });
            onAssetChanged();
        },
    },
);

const debugOverlay = new ArtDebugOverlay(document.body);

// ---- canvas ---------------------------------------------------------------

const artCanvas = new ArtCanvas(document.getElementById('art-canvas'), {
    getAsset: () => store.current,
    getActiveLayerId: () => activeLayerId,
    getTool: () => tool,
    getPaletteKey: () => activePaletteKey,
    getPixelSize: () => pixelSize,
    getShowAnchor: () => showAnchor,
    onLivePaint: (layerId, x, y, value) => {
        // Immediate, no history entry — Rule Zero: drawing must feel live.
        // ArtCanvas batches the whole stroke and calls onStrokeCommitted once released.
        store.current = setPixel(store.current, layerId, x, y, value);
        renderCanvas();
    },
    onStrokeCommitted: (layerId, writes) => {
        const cmd = new AssetEditCommand(
            store,
            (asset) => writes.reduce((a, w) => setPixel(a, layerId, w.x, w.y, w.to), asset),
            (asset) => writes.reduce((a, w) => setPixel(a, layerId, w.x, w.y, w.from), asset),
            'strokeCommitted',
        );
        history.execute(cmd);
        emitArt('art.strokeCommitted', { layerId, pixelCount: writes.length });
        onAssetChanged();
    },
    onAnchorSet: (x, y) => {
        const before = { ...store.current.anchor };
        const cmd = new AssetEditCommand(store, (asset) => setAnchor(asset, x, y), (asset) => setAnchor(asset, before.x, before.y), 'anchorChanged');
        history.execute(cmd);
        emitArt('art.anchorChanged', { x, y });
        onAssetChanged();
    },
    onHover: (coords) => { lastHover = coords; updateStatus(); },
});

// ---- redraw / bookkeeping ---------------------------------------------------

function setDirty(value) {
    dirty = value;
    chrome.setTitle(store.current.id, dirty);
}

function renderCanvas() {
    const start = performance.now();
    artCanvas.render();
    lastCanvasUpdateMs = performance.now() - start;
    renderDebug();
}

function renderDebug() {
    debugOverlay.update({
        canvasUpdateMs: lastCanvasUpdateMs,
        assetId: store.current.id,
        width: store.current.width,
        height: store.current.height,
        activeLayer: activeLayerId,
        tool,
        paletteCount: Object.keys(store.current.palette).length,
        undoCount: history._undoStack.length,
        redoCount: history._redoStack.length,
        recentObservations: observation.getRecent(12),
    });
}

function updateStatus() {
    chrome.setStatus({ tool, coords: lastHover, width: store.current.width, height: store.current.height, layerCount: store.current.layers.length });
    renderDebug();
}

function renderAll() {
    layerPanel.render(store.current.layers, activeLayerId);
    colorPanel.render();
    chrome.setOccludes(!!store.current.depth?.occludes);
    chrome.setUndoRedoEnabled(history.canUndo, history.canRedo);
    updateStatus();
    renderCanvas();
}

function onAssetChanged({ skipDirty = false } = {}) {
    if (!skipDirty) setDirty(true);
    renderAll();
}

document.addEventListener('keydown', (e) => {
    if (e.code === 'F3') { debugOverlay.toggle(); renderDebug(); e.preventDefault(); }
    else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && !e.shiftKey) { if (history.undo()) onAssetChanged(); e.preventDefault(); }
    else if ((e.ctrlKey || e.metaKey) && (e.code === 'KeyY' || (e.code === 'KeyZ' && e.shiftKey))) { if (history.redo()) onAssetChanged(); e.preventDefault(); }
});

renderAll();

// Debugging/testing convenience, same spirit as the runtime's
// `window.__cyclops` and Cyclops Map's `window.__cyclopsMap` — used for
// manual poking and this project's own automated validation (Playwright
// literally drives this tool to author real seed content — see the
// project README).
window.__cyclopsArt = {
    getAsset: () => store.current,
    history,
    observation,
    get activeLayerId() { return activeLayerId; },
    setActiveLayerId: (id) => { activeLayerId = id; renderAll(); },
    get activePaletteKey() { return activePaletteKey; },
    setActivePaletteKey: (key) => { activePaletteKey = key; renderAll(); },
    get tool() { return tool; },
    setTool: (t) => { tool = t; chrome.setTool(t); updateStatus(); },
    setZoom: (size) => { pixelSize = size; chrome.setZoom(size); renderCanvas(); },
    getPixelSize: () => pixelSize,
    isDirty: () => dirty,
    createNew: (opts) => { store.current = createAsset(opts); history.clear(); activeLayerId = store.current.layers[0].id; activePaletteKey = null; setDirty(false); onAssetChanged({ skipDirty: true }); },
    addPaletteEntry: (name, def) => {
        const cmd = new AssetEditCommand(store, (asset) => setPaletteEntry(asset, name, def), (asset) => removePaletteEntry(asset, name), 'colourAdded');
        history.execute(cmd);
        activePaletteKey = name;
        emitArt('art.colourChanged', { key: name, added: true });
        onAssetChanged();
    },
    saveToLocalStorage: () => { saveToLocalStorage(store.current); registerAsset(store.current); setDirty(false); },
    registerCurrent: () => registerAsset(store.current),
    loadAsset: (asset) => { store.current = asset; history.clear(); activeLayerId = asset.layers[0]?.id ?? null; activePaletteKey = Object.keys(asset.palette)[0] ?? null; setDirty(false); onAssetChanged({ skipDirty: true }); },
};
