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
import '../content/entities.js?v=broken-walkway-removal-reuse-v1-1';
// Mark I contributes ordinary placeable content definitions only. The
// finished character, Motion clips and Scene stay in authored MapData.
import '../content/drawplayerMarkI.js?v=drawplayer-mark-i-1';
import { listEntityDefinitions } from '../content/ContentRegistry.js';
import { compoundForChild, listCompoundDefinitions } from '../content/CompoundRegistry.js?v=production-authoring-1';
// Map's palette must see the newest Surface content registrations directly;
// runtime interpretation still belongs entirely to ReflectionSystem.
import '../content/surfaceSeed.js?v=surface-response-v0-1';
// Side-effect import: registers Cyclops Scene's "living-scene-01"
// SceneDefinition into the shared SceneRegistry (see that file's header) —
// never builds a World itself, so this has zero effect on Cyclops Map's own
// default/loaded map until a saved map actually names `sceneId:
// "living-scene-01"` (see World.js/MapSerializer.js).
import '../content/sceneSeed.js?v=surface-response-v0-1';
import { serializeWorld, buildWorldFromMapData } from '../content/MapSerializer.js?v=true-inclined-service-ramp-v1-1';
import { getDefaultMapData } from './defaultMap.js';
import { saveToLocalStorage, loadFromLocalStorage, downloadJson, readUploadedJson } from './MapStorage.js';
import { CommandHistory } from './CommandHistory.js';
import { MoveEntityCommand, MoveCompoundCommand, SetEntityStateCommand, SetSurfacePropertyCommand, SetComponentPropertyCommand, CreateAuthoredCompoundCommand } from './commands.js?v=move-network-v1-1';
import { EditorInput } from './EditorInput.js?v=production-authoring-1';
import { PlayMode } from './PlayMode.js?v=true-inclined-service-ramp-v1-1';
import { Palette } from './ui/Palette.js?v=production-authoring-1';
import { Inspector } from './ui/Inspector.js?v=influence-v0-1';
import { ScenePanel } from './ui/ScenePanel.js?v=true-inclined-service-ramp-v1-1';
import { ParticlePanel } from './ui/ParticlePanel.js?v=particle-authoring-3';
import { ManaicPanel } from './ui/ManaicPanel.js?v=reactive-compound-v0-1';
import { EyePerformancePanel } from './ui/EyePerformancePanel.js?v=production-authoring-1';
import { CompoundPanel } from './ui/CompoundPanel.js?v=production-authoring-1';
import { MotionLibraryPanel } from './ui/MotionLibraryPanel.js?v=production-authoring-1';
import { MoveNetworkPanel } from './ui/MoveNetworkPanel.js?v=move-network-v1-1';
import { Chrome } from './ui/Chrome.js';
import { CanvasRenderer } from '../rendering/CanvasRenderer.js?v=propagation-v0-1';
import { Camera } from '../rendering/Camera.js?v=reflection-v0-6';
import { PresentationSystem } from '../presentation/PresentationSystem.js?v=true-inclined-service-ramp-v1-1';
import { ObservationSystem } from '../observation/ObservationSystem.js';
import { EventBus } from '../events/EventBus.js';
import { ParticleSystem } from '../presentation/ParticleSystem.js?v=manaic-v0-1';
import { LightSystem } from '../presentation/LightSystem.js?v=propagation-v0-1';
import { ManaicSystem } from '../manaic/ManaicSystem.js?v=scene-manaic-1';
import { ReflectionSystem } from '../presentation/ReflectionSystem.js?v=propagation-v0-1';
import { EyePerformanceSystem } from '../eye/EyePerformanceSystem.js?v=eye-semantic-v0-2';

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
// Preview is the real ParticleSystem with placed sources disabled. The
// authoring panel triggers real burst runtimes explicitly; renderer and
// simulation semantics are therefore identical to PLAY/Zilo.
const editorParticles = new ParticleSystem({ world: null, presentationSystem: editorPresentation, camera, placedEmittersEnabled: false });
const editorLight = new LightSystem({ world: null, presentationSystem: editorPresentation });
const editorReflection = new ReflectionSystem({
    world: null,
    presentationSystem: editorPresentation,
    lightSystem: editorLight,
    particleSystem: editorParticles,
    camera,
});
const editorManaic = new ManaicSystem({
    world: null,
    observationSystem: editorObservation,
    particleSystem: editorParticles,
    lightSystem: editorLight,
    surfaceSystem: editorReflection,
});
const editorEye = new EyePerformanceSystem({
    world: null,
    presentationSystem: editorPresentation,
    observationSystem: editorObservation,
});
editorPresentation.lightSystem = editorLight;
editorPresentation.particleSystem = editorParticles;
editorPresentation.reflectionSystem = editorReflection;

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
    compoundDefinitions: listCompoundDefinitions(),
    onToolChange: (t) => { tool = t; },
    onPaintKindChange: (k) => { paintKind = k; },
    onPlaceDefinitionChange: (id) => { placeDefinitionId = id; },
    onToggleGrid: (on) => { gridVisible = on; },
    onToggleSnap: (on) => { snapEnabled = on; },
    onToggleCollision: (on) => { collisionVisible = on; },
});

const compoundPanel = new CompoundPanel(document.getElementById('map-palette'), {
    getWorld: () => editorWorld,
    getSelectedId: () => selectedId,
    nextDefinitionId: nextCompoundDefinitionId,
    nextCompoundId,
    onCreate: ({ definition, instance }) => {
        history.execute(new CreateAuthoredCompoundCommand({ world: editorWorld, definition, instance }));
        palette.setCompoundDefinitions(listCompoundDefinitions());
        editorObservation.emit({ category: 'editor', type: 'editor.compoundAuthored', definitionId: definition.id, childCount: instance.childIds.length });
        onWorldChanged();
    },
});

const motionLibraryPanel = new MotionLibraryPanel(document.getElementById('map-palette'), {
    getWorld: () => editorWorld,
    history,
    onWorldChanged,
    onLibraryChanged: () => scenePanel.render(),
});

const particlePanel = new ParticlePanel(document.getElementById('map-palette'), {
    getWorld: () => editorWorld,
    history,
    onWorldChanged,
    onPreview: (definition) => {
        if (!editorWorld || playMode.active) return null;
        editorParticles.reset();
        const position = camera.screenToWorld(canvas.width / 2, canvas.height / 2);
        return editorParticles.triggerBurst(definition, {
            position,
            depth: definition.visualDepth,
            cause: 'authoring-preview',
            seed: definition.previewSeed,
        });
    },
});

const manaicPanel = new ManaicPanel(document.getElementById('map-palette'), {
    getWorld: () => editorWorld,
    history,
    onWorldChanged,
    onDefinitionChanged: (definition) => editorManaic.setDefinition(definition),
    onPreview: ({ profileId, magnitude }) => {
        if (!editorWorld || playMode.active) return null;
        const selected = selectedId ? editorWorld.getEntity(selectedId) : null;
        const position = selected?.position ?? camera.screenToWorld(canvas.width / 2, canvas.height / 2);
        return editorManaic.previewImpulse({ position, profileId, magnitude });
    },
});

const eyePanel = new EyePerformancePanel(document.getElementById('map-palette'), {
    getWorld: () => editorWorld,
    history,
    onWorldChanged,
    onDefinitionChanged: (definition) => editorEye.setDefinition(definition),
    isPlaying: () => playMode.active,
    getEditorEye: () => editorEye,
    getPlayEye: () => playMode.eye,
});

const inspector = new Inspector(document.getElementById('map-inspector'), {
    onPositionCommit: (entityId, position) => {
        const entity = editorWorld.getEntity(entityId);
        if (!entity) return;
        const from = { x: entity.position.x, y: entity.position.y };
        const compound = compoundForChild(editorWorld, entityId);
        if (compound) {
            const dx = position.x - from.x;
            const dy = position.y - from.y;
            const fromPositions = compound.childIds.map((id) => ({ id, position: { ...editorWorld.getEntity(id).position } }));
            const toPositions = fromPositions.map((entry) => ({ id: entry.id, position: { x: entry.position.x + dx, y: entry.position.y + dy } }));
            history.execute(new MoveCompoundCommand({ world: editorWorld, compoundId: compound.id, fromAnchor: compound.anchor, toAnchor: { x: compound.anchor.x + dx, y: compound.anchor.y + dy }, fromPositions, toPositions }));
        } else {
            history.execute(new MoveEntityCommand({ world: editorWorld, entityId, from, to: position }));
        }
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
    // Cyclops Integrity: the same immediate-commit, undoable Inspector
    // editing pattern as Surface above, generalized (see commands.js's
    // SetComponentPropertyCommand) rather than duplicated — Light's own
    // intensity/range fields are the first of what should be a growing
    // list of small per-system Inspector sections built on the SAME
    // generic command going forward.
    onLightPropertyCommit: (entityId, key, value) => {
        const entity = editorWorld.getEntity(entityId);
        if (!entity?.components.light) return;
        const from = entity.components.light[key] ?? null;
        if (from === value) return;
        history.execute(new SetComponentPropertyCommand({ world: editorWorld, entityId, component: 'light', key, from, to: value }));
        onWorldChanged();
    },
    onManaicLightResponsePropertyCommit: (entityId, key, value) => {
        const entity = editorWorld.getEntity(entityId);
        if (!entity?.components.manaicLightResponse) return;
        const from = entity.components.manaicLightResponse[key] ?? null;
        if (from === value) return;
        history.execute(new SetComponentPropertyCommand({ world: editorWorld, entityId, component: 'manaicLightResponse', key, from, to: value }));
        onWorldChanged();
    },
    onManaicSurfaceResponsePropertyCommit: (entityId, key, value) => {
        const entity = editorWorld.getEntity(entityId);
        if (!entity?.components.manaicSurfaceResponse) return;
        const from = entity.components.manaicSurfaceResponse[key] ?? null;
        if (from === value) return;
        history.execute(new SetComponentPropertyCommand({ world: editorWorld, entityId, component: 'manaicSurfaceResponse', key, from, to: value }));
        onWorldChanged();
    },
    onAudioSourcePropertyCommit: (entityId, key, value) => {
        const entity = editorWorld.getEntity(entityId);
        if (!entity?.components.audioSource) return;
        const from = entity.components.audioSource[key] ?? null;
        if (from === value) return;
        history.execute(new SetComponentPropertyCommand({ world: editorWorld, entityId, component: 'audioSource', key, from, to: value }));
        onWorldChanged();
    },
    onEmitterPropertyCommit: (entityId, key, value) => {
        const entity = editorWorld.getEntity(entityId);
        if (!entity?.components.emitter) return;
        const from = entity.components.emitter[key] ?? null;
        if (from === value) return;
        history.execute(new SetComponentPropertyCommand({ world: editorWorld, entityId, component: 'emitter', key, from, to: value }));
        onWorldChanged();
    },
});

// Cyclops Integrity (this milestone): the Scene binding authoring panel —
// see ScenePanel.js's own header for why it needs `history` (reuses Cyclops
// Map's existing undo/redo, never a parallel mechanism) and `getPlayScene`
// (the live "Trigger now" preview only works against a REAL, currently
// running SceneSystem — see PlayMode.js's own `this.scene`).
const scenePanel = new ScenePanel(document.getElementById('map-scene-panel'), {
    getWorld: () => editorWorld,
    history,
    onWorldChanged,
    isPlaying: () => playMode.active,
    getPlayScene: () => playMode.scene,
});

// Move Network is a sibling authoring document to Scene: it points at
// Scene events and observes Motion, but never edits or dispatches either
// domain itself while in Edit mode.
const moveNetworkPanel = new MoveNetworkPanel(document.getElementById('map-move-network-panel'), {
    getWorld: () => editorWorld,
    getSelectedId: () => selectedId,
    history,
    onWorldChanged,
    isPlaying: () => playMode.active,
    getPlayMoveNetwork: () => playMode.moveNetwork,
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
    nextCompoundId,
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
    compoundPanel.setEnabled(false);
    motionLibraryPanel.setEnabled(false);
    particlePanel.setEnabled(false);
    manaicPanel.setEnabled(false);
    eyePanel.setEnabled(false);
    inspector.setEnabled(false);
    scenePanel.setEnabled(false); // editing is an Edit-mode-only action (spec section 27/28) — Play mode owns the live SceneSystem the panel's "Trigger" button previews against instead
    moveNetworkPanel.setEnabled(false);
    playMode.start();
    chrome.setPlaying(true);
    scenePanel.render(); // refresh so "Trigger now" becomes enabled against the just-started live Scene
    moveNetworkPanel.render();
    updateStatus(null);
}

function exitPlayMode() {
    if (!playMode.active) return;
    playMode.stop();
    editorInput.attach();
    palette.setEnabled(true);
    compoundPanel.setEnabled(true);
    motionLibraryPanel.setEnabled(true);
    particlePanel.setEnabled(true);
    manaicPanel.setEnabled(true);
    eyePanel.setEnabled(true);
    inspector.setEnabled(true);
    scenePanel.setEnabled(true);
    moveNetworkPanel.setEnabled(true);
    chrome.setPlaying(false);
    scenePanel.render(); // "Trigger now" goes back to disabled — no live SceneSystem in Edit mode
    moveNetworkPanel.render();
    updateStatus(null);
}

// ---- selection / dirty / undo-redo bookkeeping ---------------------------

function select(entityId) {
    selectedId = entityId;
    const entity = entityId ? editorWorld.getEntity(entityId) : null;
    if (entity) {
        inspector.show(entity, compoundForChild(editorWorld, entity.id));
        // Selection itself is an inspection action. Publish the current
        // Surface response immediately rather than briefly presenting the
        // freshly-rendered trace as inactive until a later editor frame.
        inspector.updateSurfaceResponseInspection(
            entity.id,
            editorReflection.getSurfaceInfluenceInspection(entity.id),
        );
        inspector.updateLightInfluenceInspection(entity.id, editorLight.getInfluenceInspection(entity.id));
    }
    else inspector.clear();
    compoundPanel.selectionChanged(entity);
    eyePanel.setSelection(entity);
    moveNetworkPanel.setSelection(entity);
}

function setDirty(value) {
    dirty = value;
    chrome.setDirty(dirty);
}

function onWorldChanged({ selectionMayBeStale = false } = {}) {
    setDirty(true);
    chrome.setUndoRedoEnabled(history.canUndo, history.canRedo);
    palette.setCompoundDefinitions(listCompoundDefinitions());
    if (selectionMayBeStale) {
        editorEye.setDefinition(editorWorld.eyePerformanceDefinition);
        if (selectedId && !editorWorld.getEntity(selectedId)) {
            select(null);
        } else if (selectedId) {
            inspector.show(editorWorld.getEntity(selectedId), compoundForChild(editorWorld, selectedId)); // position/state may have changed under undo/redo
        }
        // An undo/redo can equally have been a Scene panel edit (a binding,
        // a response, or the map's own sceneId) — refresh it too, the same
        // "may have changed under undo/redo" reasoning as the Inspector
        // line above. Harmless/no-op to call when nothing Scene-related
        // changed; ScenePanel's own render() is cheap (small DOM, see that
        // file).
        scenePanel.render();
        moveNetworkPanel.render();
        particlePanel.render();
        manaicPanel.render();
        motionLibraryPanel.render();
        compoundPanel.render();
        eyePanel.setSelection(selectedId ? editorWorld.getEntity(selectedId) : null);
    }
    updateStatus(null);
}

function doUndo() {
    // Cyclops Integrity finding: an Inspector field a user just edited (or a
    // Playwright test just committed via a synthetic `dispatchEvent('change')`)
    // can still be focused with its native change-tracking "dirty" — a
    // browser fires its OWN native `change` event on such a field the
    // moment it loses focus, EVEN IF a synthetic `change` already committed
    // that same value. Undo/redo rebuilds the Inspector DOM (see
    // onWorldChanged's `selectionMayBeStale` branch below), which tears
    // down that focused field — an implicit blur — but only AFTER the
    // model has already been mutated by undo(). That ordering meant the
    // resulting native `change` read the ALREADY-undone value as stale
    // and silently re-committed the pre-undo value right back (see
    // Inspector.js's `flushPendingEdits`). Flushing FIRST, before the
    // mutation, means that native `change` (if it fires at all) compares
    // against the CURRENT, not-yet-mutated value and no-ops harmlessly.
    inspector.flushPendingEdits();
    scenePanel.flushPendingEdits();
    particlePanel.flushPendingEdits();
    manaicPanel.flushPendingEdits();
    eyePanel.flushPendingEdits();
    moveNetworkPanel.flushPendingEdits();
    if (history.undo()) onWorldChanged({ selectionMayBeStale: true });
}

function doRedo() {
    inspector.flushPendingEdits();
    scenePanel.flushPendingEdits();
    particlePanel.flushPendingEdits();
    manaicPanel.flushPendingEdits();
    eyePanel.flushPendingEdits();
    moveNetworkPanel.flushPendingEdits();
    if (history.redo()) onWorldChanged({ selectionMayBeStale: true });
}

function nextEntityId(definitionId) {
    let n = 1;
    while (editorWorld.getEntity(`${definitionId}-${n}`)) n++;
    return `${definitionId}-${n}`;
}

function nextCompoundId(definitionId) {
    let n = 1;
    while (editorWorld.compounds.some((instance) => instance.id === `${definitionId}-${n}`)) n++;
    return `${definitionId}-${n}`;
}

function nextCompoundDefinitionId(baseId) {
    let id = baseId;
    let n = 2;
    while (listCompoundDefinitions().some((definition) => definition.id === id)) id = `${baseId}-${n++}`;
    return id;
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
    editorParticles.world = world;
    editorParticles.reset();
    editorLight.world = world;
    editorLight.reset();
    editorManaic.setWorld(world);
    editorEye.setWorld(world);
    editorReflection.world = world;
    editorReflection.reset();
    history.clear();
    selectedId = null;
    inspector.clear();
    compoundPanel.reset();
    camera.x = 0;
    camera.y = 0;
    camera.zoom = 1;
    setDirty(false);
    chrome.setUndoRedoEnabled(false, false);
    scenePanel.render(); // a freshly loaded map has its own sceneId/sceneDefinition (or none) — never carry over the previous map's
    moveNetworkPanel.setSelection(null);
    particlePanel.render();
    manaicPanel.render();
    eyePanel.setSelection(null);
    palette.setCompoundDefinitions(listCompoundDefinitions());
    motionLibraryPanel.render();
    updateStatus(null);
}

loadMap(loadFromLocalStorage() ?? getDefaultMapData());

// ---- render loop (presentation-driven, no simulation — spec section 27) --

function frame() {
    if (!playMode.active) {
        const nowMs = performance.now();
        editorPresentation.update(nowMs);
        editorEye.update(nowMs);
        editorManaic.update(nowMs);
        editorParticles.update(nowMs);
        editorLight.update(nowMs);
        editorReflection.update(nowMs);
        const propagationInspection = editorManaic.getPropagationInspection(nowMs);
        manaicPanel.updatePropagationInspection(propagationInspection);
        eyePanel.updateInspection(editorEye.getInspection(nowMs));
        moveNetworkPanel.updateInspection();
        if (selectedId) {
            inspector.updateSurfaceResponseInspection(selectedId, editorReflection.getSurfaceInfluenceInspection(selectedId, nowMs));
            inspector.updateLightInfluenceInspection(selectedId, editorLight.getInfluenceInspection(selectedId, nowMs));
        }
        renderer.renderFrame({ world: editorWorld, camera, activeTarget: null, presentationSystem: editorPresentation, lightSystem: editorLight, particleSystem: editorParticles, reflectionSystem: editorReflection, nowMs });
        renderer.renderManaicDebugOverlay(propagationInspection, camera);
        if (gridVisible) renderer.renderGridOverlay({ world: editorWorld, camera });
        if (collisionVisible) renderer.renderCollisionOverlay({ world: editorWorld, camera });
    }
    if (playMode.active) moveNetworkPanel.updateInspection();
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
    particles: editorParticles,
    particlePanel,
    light: editorLight,
    reflection: editorReflection,
    manaic: editorManaic,
    manaicPanel,
    eye: editorEye,
    eyePanel,
    observation: editorObservation,
    renderer,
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
    // Cyclops Scene: debugging convenience for the same map-level sceneId
    // authored by ScenePanel. Scene bindings themselves are edited through
    // that panel and stored in World.sceneDefinition.
    setSceneId: (id) => { editorWorld.sceneId = id || null; setDirty(true); },
    getSceneId: () => editorWorld.sceneId ?? null,
    getSelectedCompound: () => selectedId ? compoundForChild(editorWorld, selectedId) : null,
    getCompoundDefinitions: () => listCompoundDefinitions(),
    compoundPanel,
    motionLibraryPanel,
    moveNetworkPanel,
    previewManaicImpulse: (options = {}) => editorManaic.previewImpulse(options),
};
