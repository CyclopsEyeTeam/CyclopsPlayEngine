// main.js — Cyclops Map's composition root.
//
// This is the editor's equivalent of src/main.js: the one file that knows
// about DOM, canvas, and every editor-side module, wiring them to the SAME
// World/Camera/CanvasRenderer/PresentationSystem/ObservationSystem classes
// Cyclops Engine itself uses (Rule One — this tool renders the actual
// rendering architecture, not an approximation of it). It owns the pieces
// that are genuinely EDITOR state (spec section "Rule Two"): current tool,
// selection, snap/grid/collision-view toggles, dirty flag, undo/redo
// history, and the editor's own camera. Everything else — entity
// definitions, world content, interaction rules — is read straight from
// Cyclops Engine's existing modules.

import { TILE_SIZE } from '../world/World.js';
import { listEntityDefinitions } from '../content/ContentRegistry.js';
// Side-effect import: registers Cyclops Scene's "living-scene-01"
// SceneDefinition into the shared SceneRegistry (see that file's header) —
// never builds a World itself, so this has zero effect on Cyclops Map's own
// default/loaded map until a saved map actually names `sceneId:
// "living-scene-01"` (see World.js/MapSerializer.js).
import '../content/sceneSeed.js';
import { serializeWorld, buildWorldFromMapData } from '../content/MapSerializer.js';
import { getDefaultMapData } from './defaultMap.js';
import { saveToLocalStorage, loadFromLocalStorage, downloadJson, readUploadedJson } from './MapStorage.js';
import { CommandHistory } from './CommandHistory.js';
import { MoveEntityCommand, SetEntityStateCommand, SetSurfacePropertyCommand } from './commands.js';
import { EditorInput } from './EditorInput.js';
import { PlayMode } from './PlayMode.js';
import { Palette } from './ui/Palette.js';
import { Inspector } from './ui/Inspector.js';
import { Chrome } from './ui/Chrome.js';
import { CanvasRenderer } from '../rendering/CanvasRenderer.js';
import { Camera } from '../rendering/Camera.js';
import { PresentationSystem } from '../presentation/PresentationSystem.js';
import { ObservationSystem } from '../observation/ObservationSystem.js';
import { EventBus } from '../events/EventBus.js';

const canvas = document.getElementById('map-canvas');
const renderer = new CanvasRenderer(canvas);
const camera = new Camera({ viewportWidth: canvas.width, viewportHeight: canvas.height, smoothing: 0 });

// The editor's OWN small reactive-presentation stack (spec sections 20/21)
// — never the runtime Engine's. Edit mode doesn't run gameplay simulation
// at all (spec section 27: "the editor does not need the entire gameplay
// simulation running continuously while in Edit mode"), so there's no
// Engine/EventBus of gameplay events here for PresentationSystem to listen
// to — everything editor-triggered goes through its public trigger API
// (setResponseActive/fireResponse/firePositionalResponse) instead.
const editorObservation = new ObservationSystem();
const editorPresentation = new PresentationSystem(new EventBus(), editorObservation, null);

const history = new CommandHistory();

// ---- editor state (Rule Two: never written into World/Entity) -----------

let editorWorld = null;
let selectedId = null;
let tool = 'select';
let paintKind = 'grass';
let placeDefinitionId = listEntityDefinitions('entity')[0]?.id ?? null;
let snapEnabled = true;
let gridVisible = true;
let collisionVisible = false;
let dirty = false;

// ---- UI panels -------------------------------------------------------------

const palette = new Palette(document.getElementById('map-palette'), {
    entityDefinitions: listEntityDefinitions('entity'),
    onToolChange: (t) => { tool = t; },
    onPaintKindChange: (k) => { paintKind = k; },
    onPlaceDefinitionChange: (id) => { placeDefinitionId = id; },
    onToggleGrid: (on) => { gridVisible = on; },
    onToggleSnap: (on) => { snapEnabled = on; },
    onToggleCollision: (on) => { collisionVisible = on; },
});

const inspector = new Inspector(document.getElementById('map-inspector'), {
    onPositionCommit: (entityId, position) => {
        const entity = editorWorld.getEntity(entityId);
        if (!entity) return;
        const from = { x: entity.position.x, y: entity.position.y };
        history.execute(new MoveEntityCommand({ world: editorWorld, entityId, from, to: position }));
        editorObservation.emit({ category: 'editor', type: 'editor.entityMoved', entityId, from, to: position });
        onWorldChanged();
    },
    onStateCommit: (entityId, state) => {
        const entity = editorWorld.getEntity(entityId);
        if (!entity) return;
        history.execute(new SetEntityStateCommand({ world: editorWorld, entityId, from: entity.state, to: state }));
        onWorldChanged();
    },
    // Cyclops Surface / Reflection (this milestone): live, no-Apply-button
    // editing of one Surface instance property (spec section 60) — commits
    // immediately through the same undoable Command history as position/
    // state above.
    onSurfacePropertyCommit: (entityId, key, value) => {
        const entity = editorWorld.getEntity(entityId);
        if (!entity?.components.surface) return;
        const from = entity.components.surface[key] ?? null;
        if (from === value) return;
        history.execute(new SetSurfacePropertyCommand({ world: editorWorld, entityId, key, from, to: value }));
        onWorldChanged();
    },
});

const chrome = new Chrome(
    { header: document.getElementById('map-header'), status: document.getElementById('map-status') },
    {
        onPlay: () => enterPlayMode(),
        onStop: () => exitPlayMode(),
        onSaveLocal: () => { saveToLocalStorage(serializeWorld(editorWorld)); setDirty(false); },
        onDownload: () => { downloadJson(serializeWorld(editorWorld)); setDirty(false); },
        onUploadFile: (file) => {
            readUploadedJson(file)
                .then((mapData) => loadMap(mapData))
                .catch((err) => window.alert(`Could not load that file as a Cyclops map: ${err.message}`));
        },
        onUndo: () => doUndo(),
        onRedo: () => doRedo(),
    },
);

// ---- editor input (tools, selection, drag, paint, pan/zoom, shortcuts) ---

const editorInput = new EditorInput(canvas, {
    getWorld: () => editorWorld,
    camera,
    history,
    presentation: editorPresentation,
    observation: editorObservation,
    getTool: () => tool,
    getPaintKind: () => paintKind,
    getPlaceDefinitionId: () => placeDefinitionId,
    getSnap: () => snapEnabled,
    getSelectedId: () => selectedId,
    select,
    setTool: (t) => { tool = t; palette.setTool(t); },
    nextEntityId,
    onWorldChanged,
    onStatus: ({ coords }) => updateStatus(coords),
    undo: doUndo,
    redo: doRedo,
});
editorInput.attach();

// ---- Play mode -------------------------------------------------------------

const playMode = new PlayMode({
    canvas,
    renderer,
    hostElement: document.getElementById('map-viewport'),
    getEditorWorld: () => editorWorld,
    editorObservation,
});

function enterPlayMode() {
    if (playMode.active) return;
    editorInput.detach();
    palette.setEnabled(false);
    inspector.setEnabled(false);
    playMode.start();
    chrome.setPlaying(true);
    updateStatus(null);
}

function exitPlayMode() {
    if (!playMode.active) return;
    playMode.stop();
    editorInput.attach();
    palette.setEnabled(true);
    inspector.setEnabled(true);
    chrome.setPlaying(false);
    updateStatus(null);
}

// ---- selection / dirty / undo-redo bookkeeping ---------------------------

function select(entityId) {
    selectedId = entityId;
    const entity = entityId ? editorWorld.getEntity(entityId) : null;
    if (entity) inspector.show(entity);
    else inspector.clear();
}

function setDirty(value) {
    dirty = value;
    chrome.setDirty(dirty);
}

function onWorldChanged({ selectionMayBeStale = false } = {}) {
    setDirty(true);
    chrome.setUndoRedoEnabled(history.canUndo, history.canRedo);
    if (selectionMayBeStale) {
        if (selectedId && !editorWorld.getEntity(selectedId)) {
            select(null);
        } else if (selectedId) {
            inspector.show(editorWorld.getEntity(selectedId)); // position/state may have changed under undo/redo
        }
    }
    updateStatus(null);
}

function doUndo() {
    if (history.undo()) onWorldChanged({ selectionMayBeStale: true });
}

function doRedo() {
    if (history.redo()) onWorldChanged({ selectionMayBeStale: true });
}

function nextEntityId(definitionId) {
    let n = 1;
    while (editorWorld.getEntity(`${definitionId}-${n}`)) n++;
    return `${definitionId}-${n}`;
}

function updateStatus(coords) {
    chrome.setStatus({
        tool,
        coords,
        entityCount: editorWorld ? [...editorWorld.allEntities()].length : 0,
        playing: playMode.active,
    });
}

// ---- loading a map ----------------------------------------------------------

function loadMap(mapData) {
    const { world } = buildWorldFromMapData(mapData);
    editorWorld = world;
    editorPresentation.world = world;
    editorPresentation.reset();
    history.clear();
    selectedId = null;
    inspector.clear();
    camera.x = 0;
    camera.y = 0;
    camera.zoom = 1;
    setDirty(false);
    chrome.setUndoRedoEnabled(false, false);
    updateStatus(null);
}

loadMap(loadFromLocalStorage() ?? getDefaultMapData());

// ---- render loop (presentation-driven, no simulation — spec section 27) --

function frame() {
    if (!playMode.active) {
        const nowMs = performance.now();
        editorPresentation.update(nowMs);
        renderer.renderFrame({ world: editorWorld, camera, activeTarget: null, presentationSystem: editorPresentation, nowMs });
        if (gridVisible) renderer.renderGridOverlay({ world: editorWorld, camera });
        if (collisionVisible) renderer.renderCollisionOverlay({ world: editorWorld, camera });
    }
    requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Debugging convenience, same spirit as runtime's `window.__cyclops` — not
// part of the editor's architecture, used for manual poking and the
// project's own automated validation.
window.__cyclopsMap = {
    getWorld: () => editorWorld,
    history,
    presentation: editorPresentation,
    observation: editorObservation,
    playMode,
    camera,
    select,
    get selectedId() { return selectedId; },
    get tool() { return tool; },
    setTool: (t) => { tool = t; palette.setTool(t); },
    setPaintKind: (k) => { paintKind = k; palette.setPaintKind(k); },
    setPlaceDefinitionId: (id) => { placeDefinitionId = id; palette.setPlaceDefinition(id); },
    setSnap: (on) => { snapEnabled = on; },
    setCollisionVisible: (on) => { collisionVisible = on; },
    isDirty: () => dirty,
    saveToLocalStorage: () => { saveToLocalStorage(serializeWorld(editorWorld)); setDirty(false); },
    serializeCurrent: () => serializeWorld(editorWorld),
    loadMap,
    TILE_SIZE,
    // Cyclops Scene (this milestone): the ONE authoring surface v0.1 gives
    // a map for naming which SceneDefinition it runs alongside — see
    // World.js/MapSerializer.js. No dedicated visual binding-editor panel
    // is built this milestone (Scene bindings stay authored DATA, the same
    // way Surface/Light/Particle definitions already are — see README);
    // this is deliberately as small as Light/Emitter/Surface's own
    // Map-authoring surface (an on/off state flip) was.
    setSceneId: (id) => { editorWorld.sceneId = id || null; setDirty(true); },
    getSceneId: () => editorWorld.sceneId ?? null,
};
