// main.js — the composition root that launches Ethereal.
//
// The only place importing BOTH engine systems and game content. Builds
// a session (World + Engine + Camera + Renderer + Input) from authored
// JSON, runs it, and tears it down completely on restart/load — a Play
// session's mutations can never leak into the pristine authored data,
// because every session starts from a fresh strict build of it.

import { Engine } from '../engine/engine.js';
import { GameLoop } from '../engine/gameLoop.js';
import { ContentRegistry } from '../engine/content.js';
import { Presentation } from '../engine/presentation.js';
import { ClickPulseList } from '../engine/clickResponse.js';
import { Camera } from '../engine/rendering/camera.js';
import { WebGLRenderer } from '../engine/rendering/webgl.js';
import { InputSystem, CLICK_MARGIN, collapseChainDiag, replayProjectionMode, projectModeName } from '../engine/input.js';
import { buildWorldFromMapData, MapLoadError } from '../engine/serializer.js';
import { World } from '../engine/world.js';
import { registerGameContent, createPlayer, makeSurfaceRegistry, surfaceAppearance } from './content.js';
import { RECOVERY_MODES } from '../engine/recovery.js';
import { resolveProjectMode } from '../engine/projection.js';
import { CORRECTION_METHODS } from '../engine/correction.js';
import { parseCase, setupCase } from '../lab/cases.js';
import { registerGameInteractions } from './interactions.js';
import { snapshotLiveWorld, saveToLocalStorage, loadFromLocalStorage, downloadJson } from './storage.js';
import { loadRigCharacter } from './rigCharacter.js';

const registry = new ContentRegistry();
registerGameContent(registry);
const surfaces = makeSurfaceRegistry();

const canvas = document.getElementById('game-canvas');
const hud = {
    status: document.getElementById('hud-status'),
    prompt: document.getElementById('hud-prompt'),
    log: document.getElementById('hud-log'),
    toast: document.getElementById('hud-toast'),
};

let authoredData = null; // pristine, never mutated after load
let session = null;
let sessionCommands = null;
// DEBUG ONLY (?debug=collision): draws expanded obstacle boundaries plus
// the actor margin ring. Default off; gameplay never reads this flag.
let collisionDebug = false;
// DEBUG ONLY (?debug=flow): quiet movement-shape overlay — actor circle,
// desired / Flow / final vectors, normal/tangent ticks, nearest dot.
// No room envelopes. Default off; gameplay never reads this flag.
let flowDebug = false;
// FEEL-TEST ONLY (?cam=close): restrained close camera for the flow lab
// (offset y=4.2, z=4.8 instead of y=7, z=8). Presentation only.
let camClose = false;
// PRESENTATION ONLY (?rig=mono): draws the player as an animated
// CyclopsMotion character (game/rigCharacter.js) instead of its box.
// Default off; the body's collision and movement are identical either way.
let rigName = null;
// FEEL-TEST ONLY (?awareness=off): disables the local movement-awareness
// suggestion layer. Default on; collision law is identical either way.
let awarenessOff = false;
// FEEL-TEST ONLY (?flow=off): disables the local movement-flow layer
// (legal-intent preservation). Default on; collision law identical.
let flowOff = false;
// LAB ONLY (?recovery=<A|B|B2|C|A+C|C+A|B+C|B2+C>): arms a sub-stride
// contact-recovery candidate. Default off (canonical). Unknown values
// behave as off. Never active in ordinary gameplay.
let recoveryMode = null;
// LAB ONLY (?projection=slide): arms the contact-slide local-projection
// candidate (engine/movement.js _trySlide). Default off (canonical axis
// fallback). Unknown values behave as off. Never active in ordinary
// gameplay.
let projectionMode = null;
// Contextual projection mode (engine/projection.js): approach-preserving
// face projection within actor-radius authority + ordinary-march
// verification. PRODUCTION DEFAULT is local continuation ('local'):
// firing additionally requires the projected route to preserve the raw
// route's character and first boundary, and every refusal falls back to
// the baseline raw request exactly. ?project=off disables projection
// (baseline, for lab/debug); ?project=face arms the un-gated V1 for
// comparison. Resolved by resolveProjectMode (pure, tested).
let projectMode = 'local';
// Lab-only marker switch: raw-vs-projected overlay rings draw solely on
// explicit ?project=face|local, never under the production default.
let projectMarkers = false;
// LAB ONLY (?intent=pulse): arms the current-intent (pulse) candidate:
// repeated clicks hold a bounded direction used ONLY as refused-step
// fallback strictly toward the live target. Default off (canonical input
// holds no intent). Unknown values behave as off. Never active in
// ordinary gameplay.
let intentMode = null;
// LAB ONLY (?labcase=<id>): replays one deterministic lab case
// (exact room + pose + intent) with slow-motion/step controls.
let labCaseId = null;
// LAB ONLY (?correction=<M><budgetMm>[v|s|d], e.g. C75v): arms an
// intent-preserving movement correction candidate. Default off.
// Unknown values behave as off. Never active in ordinary gameplay.
let correctionSpec = null;
// LAB ONLY (?destination=<M>[<budgetMm>], e.g. C or C50): arms
// intent-preserving destination resolution at the click layer
// (engine/destination.js). Bare method = circle law (actor-radius circle
// around the raw click, no threshold); trailing digits = legacy explicit
// budget path (A/B comparison baseline only). Default off (canonical
// click path bit-identical). Unknown values behave as off. Never active
// in ordinary gameplay.
let destinationSpec = null;
// LAB ONLY (?arrival=<mm>, e.g. 50): click-path arrival-radius candidate
// in metres (null = canonical 0.1). Applies to ordinary click-to-move
// final arrival only — interaction range, waypoint advancement, and the
// movement default are untouched. Unknown values behave as off. Never
// active in ordinary gameplay.
let arrivalSpec = null;
// LAB ONLY (?chain=ahead): cross-click destination chaining (Continuous
// Intent v1). Default off (canonical latest-wins retarget). Unknown values
// behave as off. Never active in ordinary gameplay.
let chainMode = null;
// LAB ONLY (?capture=movement): record human click-to-move input for
// deterministic replay. Default off. Unknown values behave as off.
// Capture is diagnostics only and never enters save data.
let captureMode = null;
// LAB ONLY (?stability=hold): Boundary Intent Stability V1 —
// input-space hold around the collapse boundary (see
// interpretBoundaryStability). Default off (canonical click path
// bit-identical). Unknown values behave as off. Never movement law.
let stabilityMode = null;
// Active replay setup for this session (room + start + target), or null.
let activeLabCase = null;

function toast(message, isError = false) {
    hud.toast.textContent = message;
    hud.toast.classList.toggle('error', isError);
    hud.toast.classList.remove('hidden');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => hud.toast.classList.add('hidden'), 4000);
}

function describeObservation(record) {
    if (record.category === 'action' && record.type === 'completed') {
        return `${record.interactionId} → ${record.targetId} is now ${record.resultingState}`;
    }
    if (record.category === 'action' && record.type === 'failed') {
        return `can't: ${record.reason}`;
    }
    if (record.category === 'input' && record.type === 'interact-empty') {
        return 'nothing in reach to interact with';
    }
    if (record.category === 'input' && record.type === 'move-to') {
        return `moving to (${record.position.x.toFixed(1)}, ${record.position.z.toFixed(1)})`;
    }
    if (record.category === 'movement' && record.type === 'arrived') {
        return 'arrived';
    }
    if (record.category === 'movement' && record.type === 'blocked') {
        return `blocked (${record.reason})`;
    }
    if (record.category === 'movement' && record.type === 'sliding') {
        return 'sliding along an obstacle';
    }
    if (record.category === 'interaction' && record.type === 'reachable') {
        return `${record.label ?? record.interactionId} in reach: ${record.targetId}`;
    }
    if (record.category === 'interaction' && record.type === 'unreachable') {
        return `${record.label ?? record.interactionId} out of reach: ${record.targetId}`;
    }
    if (record.category === 'session') {
        return { restarted: 'session restarted', loaded: 'save loaded', saved: 'checkpoint saved' }[record.type] ?? `session:${record.type}`;
    }
    return `${record.category}:${record.type}`;
}

function startSession(mapData, label) {
    stopSession();
    let built;
    try {
        // Deep-clone so the session owns its world; authoredData stays pristine.
        built = buildWorldFromMapData(
            JSON.parse(JSON.stringify(mapData)),
            { entities: registry, surfaces },
            createPlayer,
        );
    } catch (err) {
        if (err instanceof MapLoadError) {
            const first = err.issues[0];
            toast(`Load rejected (${label}): [${first?.path}] ${first?.problem}`, true);
            console.error(err.message);
        } else {
            toast(`Load failed (${label}): ${err.message}`, true);
        }
        return false;
    }

    const { world, player, warnings } = built;
    // Authoring warnings are diagnostics: visible in the console for the
    // author, never in the HUD log or Observation (those stay semantic).
    for (const w of warnings ?? []) console.warn(`[authoring] [${w.path}] ${w.problem}: ${w.actual} — ${w.hint}`);
    const engine = new Engine(world);
    engine.movementSystem.awarenessEnabled = !awarenessOff;
    engine.movementSystem.flowEnabled = !flowOff;
    engine.movementSystem.recoveryMode = recoveryMode;
    engine.movementSystem.projectionMode = projectionMode;
    if (correctionSpec) {
        engine.movementSystem.correctionMode = correctionSpec.method;
        engine.movementSystem.correctionBudget = correctionSpec.budget;
        engine.movementSystem.correctionManifest = correctionSpec.manifest;
    }
    registerGameInteractions(engine.interactionSystem);
    const presentation = new Presentation(registry, surfaceAppearance);
    // Fresh camera per session: restart/load always re-establish the
    // canonical home relationship — orbit state is never inherited.
    const camera = camClose
        ? new Camera({ smoothing: 0, offset: { x: 0, y: 4.2, z: 4.8 } })
        : new Camera({ smoothing: 0 });
    camera.setViewport(canvas.width, canvas.height);
    camera.follow(player.transform.position);
    const renderer = new WebGLRenderer(canvas);
    if (rigName) {
        const tall = World.entityHalfHeight(player) * 2;
        loadRigCharacter(rigName, tall)
            .then(sprite => renderer.rigSprites.set(player.id, sprite))
            .catch(error => console.warn(`[rig] ${error.message}; drawing the box`));
    }
    // Session commands are genuine World observations: a restart or load
    // replaces the world wholesale (all prior state knowledge is void),
    // and a save establishes a durable checkpoint. Each emits exactly one
    // record on the session that owns the consequence.
    const doCommand = (name) => {
        if (name === 'restart') {
            if (startSession(authoredData, 'restart')) {
                session.engine.observationSystem.emit({ category: 'session', type: 'restarted' });
            }
        }
        if (name === 'save') {
            saveToLocalStorage(snapshotLiveWorld(world, registry));
            toast('Saved.');
            engine.observationSystem.emit({ category: 'session', type: 'saved' });
        }
        if (name === 'load') {
            const saved = loadFromLocalStorage();
            if (!saved) {
                toast('No save yet.', true);
                return;
            }
            if (startSession(saved, 'save')) {
                session.engine.observationSystem.emit({ category: 'session', type: 'loaded' });
            }
        }
        // DEBUG ONLY (KeyV): show + log the most recent movement record
        // ("that felt wrong" support). Read-only observer access.
        if (name === 'lastmove') {
            const rec = session?.engine?.movementSystem?.observer?.last() ?? null;
            const text = rec ? JSON.stringify(rec) : 'no movement recorded yet';
            toast(text.length > 220 ? `${text.slice(0, 220)}…` : text);
            console.log('[ethereal] last movement', rec);
        }
    };
    // Ephemeral click acknowledgement for this session only: each
    // canonical world hit fans out to movement (intent) and here (pulse)
    // from the same object. A fresh list per session means restart/load
    // begin with no pulses, and pulses never enter save data.
    const pulses = new ClickPulseList();
    let lastClickPulse = null;
    const input = new InputSystem({
        getPlayer: () => world.getEntity('player'),
        world,
        intentSystem: engine.intentSystem,
        interactionSystem: engine.interactionSystem,
        observation: (record) => engine.observationSystem.emit(record),
        // Save is P (temporary development binding): S is backward movement
        // and session tooling must never take a movement key.
        // KeyV rides the same command queue (diagnostic-only: the
        // lastmove handler only reads the movement observer).
        commandKeys: ['KeyR', 'KeyP', 'KeyL', 'KeyV'],
        onCommand: (code) => doCommand({ KeyR: 'restart', KeyP: 'save', KeyL: 'load', KeyV: 'lastmove' }[code]),
        onWorldHit: (hit) => { lastClickPulse = pulses.add(hit); },
        // A refused click shows ONLY the refused pulse: the acknowledgement
        // just added for this same hit is re-marked, not duplicated.
        onClickRefused: (hit) => {
            if (lastClickPulse && lastClickPulse.hit === hit) lastClickPulse.refused = true;
            else pulses.add(hit, { refused: true });
        },
        camera,
        canvas,
        getCameraTarget: () => world.getEntity('player')?.transform.position ?? { x: 0, y: 0, z: 0 },
    });
    // LAB ONLY: arm destination resolution for this session; null keeps
    // the canonical click path bit-identical.
    input.destinationMode = destinationSpec ? { ...destinationSpec } : null;
    // Observer wiring (zero authority) + LAB ONLY arrival candidate.
    input.observer = engine.movementSystem.observer;
    input.arrivalRadiusOverride = arrivalSpec;
    // LAB ONLY (?intent=pulse): arm current-intent holding + wire the
    // movement fallback field. Null keeps the canonical path identical.
    input.intentMode = intentMode;
    // LAB ONLY (?capture=movement): arm human input capture.
    // Diagnostics only — the click path is identical either way.
    input.captureMode = captureMode;
    // LAB ONLY (?chain=ahead): arm cross-click destination chaining.
    // Null keeps the canonical latest-wins click path bit-identical.
    input.chainMode = chainMode;
    // LAB ONLY (?stability=hold): arm Boundary Intent Stability V1.
    // Null keeps the raw request evaluating exactly (canonical path).
    input.stabilityMode = stabilityMode;
    // Contextual projection arming (production default 'local'; null on
    // explicit ?project=off). Null keeps the raw request evaluating
    // exactly (baseline path).
    input.projectMode = projectMode;
    input.movement = engine.movementSystem;
    input.attach();
    // The clickable debug UI always reaches the CURRENT session's
    // commands through this slot (re-pointed every startSession, wired
    // once at boot) so restarts never stack duplicate listeners.
    sessionCommands = {
        restart: () => doCommand('restart'),
        save: () => doCommand('save'),
        load: () => doCommand('load'),
    };

    engine.observationSystem.subscribe('*', (record) => {
        const line = document.createElement('div');
        line.textContent = describeObservation(record);
        hud.log.prepend(line);
        while (hud.log.children.length > 6) hud.log.lastChild.remove();
    });

    const renderOnce = () => {
        const live = world.getEntity('player');
        const target = live ? live.transform.position : { x: 0, y: 0, z: 0 };
        camera.follow(target, 1 / 60);
        const debugOn = collisionDebug || flowDebug;
        const debugActor = debugOn && live
            ? { x: target.x, z: target.z, feetY: target.y - World.entityHalfHeight(live) }
            : null;
        // LAB ONLY (?capture=movement): collapse-boundary diagnostic for
        // the latest captured click. Pure production-law queries over the
        // requested point; stashed for the panel, never simulated.
        let collapseDiag = null;
        if (captureMode === 'movement' && live) {
            // Diagnose the point the click path actually evaluated (after
            // Contextual Projection and any stability hold), never the raw
            // request. The chain keeps requested + projected alongside, so
            // the panel names every stage and nothing is hidden.
            collapseDiag = collapseChainDiag(world, live, input.lastRequestChain(), {
                actorRadius: CLICK_MARGIN,
                arrivalR: input.arrivalRadiusOverride ?? 0.1,
            });
        }
        if (session) session.lastCollapse = collapseDiag;
        renderer.renderFrame({
            world, camera, cameraTarget: target, presentation, pulses: pulses.live(),
            nowMs: performance.now(), collisionDebug, flowDebug, debugActor,
            debugAwareness: debugOn ? engine.movementSystem.lastAwarenessFor('player') : null,
            debugRecovery: debugOn ? engine.movementSystem.lastRecoveryFor('player') : null,
            debugCorrection: debugOn ? engine.movementSystem.lastCorrectionFor('player') : null,
            // LAB ONLY: requested/resolved click markers for ?destination=,
            // plus the circle-law radius ring. Null unless armed — the
            // renderer draws nothing then.
            debugDestination: destinationSpec
                ? {
                    requested: input.lastRequestedDestination,
                    resolution: input.lastDestinationResolution,
                    radius: destinationSpec.budget ?? CLICK_MARGIN,
                }
                // Lab-only markers on explicit ?project=face|local: raw
                // request ring + actor-radius circle + projected-face
                // marker reuse the destination markers (white request,
                // teal projected, connector). Never under the default.
                : (projectMarkers && input.lastProjectionResolution
                    ? {
                        requested: input.lastRequestedDestination,
                        resolution: input.lastProjectionResolution,
                        radius: CLICK_MARGIN,
                    }
                    : null),
            // LAB ONLY: contact-slide projection vectors for
            // ?projection=slide. Null unless armed — draws nothing.
            debugProjection: projectionMode
                ? engine.movementSystem.lastProjectionFor('player')
                : null,
            // LAB ONLY: current-intent direction tick for ?intent=pulse.
            // Null unless a live intent exists — draws nothing.
            debugIntent: intentMode === 'pulse' ? engine.movementSystem.intentDir : null,
            // LAB ONLY: click-resolution markers for ?capture=movement —
            // the latest captured click (raw hit + resolved target +
            // accept/refuse). Null unless armed — draws nothing.
            debugCapture: captureMode === 'movement' ? input.lastCapture() : null,
            // LAB ONLY: collapse-boundary diagnostic for ?capture=movement:
            // march head, arrival circle, and accept/collapsed verdict
            // recomputed for the latest click's EVALUATED point (after
            // projection / stability) through PRODUCTION march/detour law
            // (collapseChainDiag — never an approximation). Read-only
            // queries; null unless armed.
            debugCollapse: collapseDiag,
        });
        updateHud(world, engine, session?.roomName ?? 'room');
        if (captureMode === 'movement') updateCapturePanel(session);
    };
    const loop = new GameLoop({
        step: 1 / 60,
        update: (dt) => {
            input.update();
            engine.update(dt);
            pulses.update(dt);
        },
        render: renderOnce,
    });
    loop.start();
    session = { world, player, engine, loop, input, renderOnce, actorStart: { ...player.transform.position } };
    if (activeLabCase) mountLabPanel(session, activeLabCase);
    if (captureMode === 'movement') mountCapturePanel(session);
    else document.getElementById('capture-panel')?.remove();
    return true;
}

// LAB ONLY (?capture=movement): input capture panel. Deliberate lab
// actions only: Clear drops transient records (restart/load also clear
// by rebuilding the session); Export downloads the capture JSON for
// the deterministic replay harness. Never in ordinary play.
function mountCapturePanel(sess) {
    document.getElementById('capture-panel')?.remove();
    const panel = document.createElement('div');
    panel.id = 'capture-panel';
    panel.style.cssText = 'position:fixed;right:8px;bottom:8px;background:#111;color:#ddd;font:12px monospace;padding:8px;z-index:10';
    const label = document.createElement('span');
    label.id = 'capture-count';
    label.textContent = 'capture 0 clicks ';
    panel.appendChild(label);
    const verdict = document.createElement('div');
    verdict.id = 'collapse-verdict';
    verdict.style.cssText = 'margin-top:4px;color:#fc6';
    panel.appendChild(verdict);
    const btn = (text, fn) => {
        const b = document.createElement('button');
        b.textContent = text;
        b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
        panel.appendChild(b);
        return b;
    };
    btn('Clear Capture', () => {
        sess.input.clearCapture();
        toast('Capture cleared.');
    });
    btn('Export Capture', () => {
        const st = sess.input.getCaptureState();
        if (!st || st.count === 0) {
            toast('Nothing captured yet.', true);
            return;
        }
        const data = sess.input.exportCapture({
            map: sess.roomName ?? session?.roomName ?? 'room',
            modes: {
                chain: sess.input.chainMode,
                intent: sess.input.intentMode,
                arrival: sess.input.arrivalRadiusOverride,
                destination: sess.input.destinationMode,
            },
            actorStart: sess.actorStart ? { ...sess.actorStart } : null,
        });
        downloadJson(data, `ethereal-capture-${data.header.map}-${st.count}.json`);
        toast(`Exported ${st.count} clicks.`);
    });
    document.body.appendChild(panel);
}

function updateCapturePanel(sess) {
    const label = document.getElementById('capture-count');
    if (!label || !sess?.input) return;
    const st = sess.input.getCaptureState();
    const last = st?.last;
    label.textContent = `capture ${st?.count ?? 0} clicks`
        + (last ? ` · last #${last.seq} ${last.accepted ? 'ok' : `REFUSED:${last.reason}`} ` : ' ');
    // LAB ONLY: collapse-boundary verdict line — production numbers for
    // the latest click (head distance vs arrival radius). Read-only text.
    const verdict = document.getElementById('collapse-verdict');
    if (verdict) {
        const dg = sess?.lastCollapse ?? null;
        const stab = sess?.input?.lastStability?.() ?? null;
        const pt = (p) => (p ? `(${p.x.toFixed(2)}, ${p.z.toFixed(2)})` : '—');
        // Request chain: what the player requested, what projection
        // resolved it to (when it fired), what stability held (when armed
        // and holding), and the point the verdict below evaluated.
        const ch = dg?.chain ?? null;
        const chainTxt = ch
            ? `requested ${pt(ch.requested)}`
                + (ch.projected ? ` → PROJECTED ${pt(ch.projected)}` : '')
                + (stab?.held ? ` → HELD ${pt(stab.presented)}` : '')
                + ` · evaluated ${pt(ch.evaluated)} · `
            : '';
        if (!dg) verdict.textContent = '';
        else if (dg.verdict === 'collapsed') {
            verdict.textContent = `${chainTxt}COLLAPSED: march head at footing (head ${Math.round(dg.headDist * 1000)}mm ≤ arrival ${Math.round(dg.arrivalR * 1000)}mm, requested ${dg.reqDist.toFixed(2)}m away)`;
        } else if (dg.verdict === 'unreachable') {
            verdict.textContent = `${chainTxt}UNREACHABLE: no march from footing (requested ${dg.reqDist.toFixed(2)}m away)`;
        } else if (dg.verdict === 'stop-idle') {
            verdict.textContent = `${chainTxt}STOP: request inside arrival radius (${Math.round(dg.reqDist * 1000)}mm)`;
        } else {
            verdict.textContent = chainTxt + (dg.exact
                ? `EXACT: requested point itself marches (head ${dg.headDist.toFixed(3)}m)`
                : `APPROACH: head ${dg.headDist.toFixed(3)}m out vs arrival ${dg.arrivalR.toFixed(3)}m (+${Math.max(0, Math.round((dg.headDist - dg.arrivalR) * 1000))}mm margin)${dg.detoured ? ' · detour' : ''}`);
        }
    }
}

// LAB ONLY: slow-motion / single-step replay controls for ?labcase=.
// Canonical tick law untouched (GameLoop.timeScale scales accumulation).
// Clicking canvas during replay still issues ordinary intents (feel path).
function mountLabPanel(sess, labCase) {
    const old = document.getElementById('lab-panel');
    old?.remove();
    const panel = document.createElement('div');
    panel.id = 'lab-panel';
    panel.style.cssText = 'position:fixed;left:8px;bottom:8px;background:#111;color:#ddd;font:12px monospace;padding:8px;z-index:10';
    panel.textContent = `lab ${labCase.id} `;
    const btn = (label, fn) => {
        const b = document.createElement('button');
        b.textContent = label;
        b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
        panel.appendChild(b);
        return b;
    };
    btn('1x', () => { sess.loop.timeScale = 1; });
    btn('0.5x', () => { sess.loop.timeScale = 0.5; });
    btn('0.25x', () => { sess.loop.timeScale = 0.25; });
    const pause = btn('pause', () => {
        if (sess.loop._running) { sess.loop.stop(); pause.textContent = 'resume'; }
        else { sess.loop.start(); pause.textContent = 'pause'; }
    });
    btn('step', () => {
        const was = sess.loop._running;
        if (was) sess.loop.stop();
        sess.engine.update(1 / 60);
        sess.renderOnce();
        if (was) sess.loop.start();
        pause.textContent = was ? 'pause' : 'resume';
    });
    btn('re-run', () => {
        sess.loop.timeScale = 1;
        const pl = sess.world.getEntity('player');
        pl.transform.position = { x: labCase.start.x, y: 0.85, z: labCase.start.z };
        sess.engine.movementSystem.moveTo(pl, { x: labCase.target.x, y: 0.85, z: labCase.target.z }, { arrivalRadius: 0.1 });
        if (!sess.loop._running) { sess.loop.start(); pause.textContent = 'pause'; }
    });
    document.body.appendChild(panel);
}

function stopSession() {
    if (!session) return;
    session.loop.stop();
    session.input.detach();
    session = null;
}

// DEBUG ONLY: route/dest/arrival readout for feel-testing. Commanded
// destination, moving state, live awareness correction angle (or
// awareness-off), Flow rung, and current clearance (nearest distance
// minus actor radius) when a surface is near.
function routeReadout(world, engine) {
    const player = world.getEntity('player');
    const modes = ` · flow-${engine.movementSystem.flowEnabled === false ? 'off' : 'on'}`
        + ` · aware-${engine.movementSystem.awarenessEnabled === false ? 'off' : 'on'}`
        + (engine.movementSystem.recoveryMode ? ` · rec-${engine.movementSystem.recoveryMode}` : '')
        + (engine.movementSystem.projectionMode ? ` · proj-${engine.movementSystem.projectionMode}` : '')
        + (engine.movementSystem.intentDir ? ` · int-${Math.round(Math.atan2(engine.movementSystem.intentDir.x, -engine.movementSystem.intentDir.z) * 180 / Math.PI)}°` : '');
    const target = player?.components.movement?.target ?? null;
    if (!target) return `${modes} · idle`;
    const aware = engine.movementSystem.lastAwarenessFor(player.id);
    const corr = aware ? ` · aware ${aware.angleDeg.toFixed(1)}°` : ' · awareness-off';
    const flow = !aware ? ''
        : aware.fActive ? ` · flow ${aware.fang.toFixed(1)}° r${aware.frung}`
        : (engine.movementSystem.flowEnabled === false ? ' · flow-off' : ' · flow idle');
    const clr = aware?.nearest
        ? ` · clr ${((aware.nearest.d ?? NaN) - 0.35).toFixed(2)}`
        : '';
    const rec = engine.movementSystem.lastRecoveryFor(player.id);
    const recTxt = rec && (rec.moved || rec.attempts > 0)
        ? ` · rec ${rec.held ? 'held+' : ''}${rec.kind}/${rec.stride} att${rec.attempts}`
        : '';
    const kc = engine.movementSystem.lastCorrectionFor(player.id);
    const kcTxt = kc && (kc.accepted || kc.reason !== 'disarmed')
        ? ` · corr ${kc.accepted ? `+${(kc.mag * 1000).toFixed(0)}mm conf${(kc.confidence ?? 0).toFixed(2)} cum${(kc.cumulative ?? 0).toFixed(3)}` : kc.reason}`
        : '';
    const path = engine.movementSystem.lastStepPathFor(player.id);
    const pathTxt = path ? ` · ${path}` : ' · stalled';
    const corrMode = engine.movementSystem.correctionMode
        ? ` · K${engine.movementSystem.correctionMode}${Math.round(engine.movementSystem.correctionBudget * 1000)}${engine.movementSystem.correctionManifest[0]}`
        : '';
    return `${modes}${corrMode} · dest (${target.x.toFixed(1)}, ${target.z.toFixed(1)})${corr}${flow}${clr}${recTxt}${kcTxt}${pathTxt}`;
}

function updateHud(world, engine, roomName) {
    const player = world.getEntity('player');
    if (!player) return;
    const p = player.transform.position;
    // First attunable thing, whatever this room calls it — no content ids here.
    const focus = world.entitiesWithTag('attunable')[0];
    // LAB ONLY: destination-resolution readout for ?destination= feel tests.
    const dstRes = destinationSpec ? session?.input?.lastDestinationResolution ?? null : null;
    const dstTag = destinationSpec
        ? (destinationSpec.budget === null ? `${destinationSpec.method}R` : `${destinationSpec.method}${Math.round(destinationSpec.budget * 1000)}`)
        : '';
    const dstTxt = destinationSpec
        ? ` · dst-${dstTag} ${dstRes ? `${dstRes.status} ${(dstRes.mag * 1000).toFixed(0)}mm` : 'no-click'}`
        : '';
    const arrTxt = arrivalSpec !== null ? ` · arr-${Math.round(arrivalSpec * 1000)}` : '';
    // LAB ONLY: continuous-intent chain readout for ?chain= feel tests:
    // live leg count + last chaining decision. Absent unless armed.
    const chain = chainMode ? session?.input?.getChainState?.() ?? null : null;
    const chainTxt = chain
        ? ` · chain-ahead legs${chain.legs.length}${chain.lastDecision ? ` ${chain.lastDecision.action}` : ''}`
        : '';
    // LAB ONLY: responsive-intent lifecycle readout for ?intent=
    // responsive feel tests: locomotion live?, zero-motion ticks while
    // live, and the latest lifecycle event. Absent unless armed.
    const resp = intentMode === 'responsive' ? session?.input?.getResponsiveState?.() ?? null : null;
    const lastResp = resp?.entries.length ? resp.entries[resp.entries.length - 1] : null;
    const respTxt = resp
        ? ` · resp ${resp.live ? 'moving' : 'idle'} stop-live${resp.stoppedLive}${lastResp ? ` ${lastResp.k}@${lastResp.tick}` : ''}`
        : '';
    hud.status.textContent =
        `${roomName} · pos (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}) · stone: ${focus ? focus.state : '—'}${collisionDebug ? ' · collision-debug' : ''}${flowDebug ? ' · flow-debug' : ''}${dstTxt}${arrTxt}${chainTxt}${respTxt}${(collisionDebug || flowDebug) ? routeReadout(world, engine) : ''}`;
    // Generic prompt: nearest available interaction in range, if any.
    // Ordinary movement is click-to-move; WASD is debug locomotion and
    // is not presented as the player interface.
    let prompt = 'click ground to move · E interact when close to the stone';
    for (const entity of world.allEntities()) {
        if (entity.id === player.id) continue;
        const found = engine.interactionSystem.getDefaultInteraction(player, entity, world);
        if (found && engine.interactionSystem.isWithinRange(found.definition, player, entity)) {
            prompt = `E — ${found.label} the standing stone`;
            break;
        }
    }
    hud.prompt.textContent = prompt;
}

async function boot() {
    // Room selection: ?room=room-01 keeps the migrated V0 room playable;
    // the default is the irregular Geometry V1 proof room.
    const params = new URLSearchParams(window.location.search);
    const roomName = /^[a-z0-9-]+$/.test(params.get('room') ?? '') ? params.get('room') : 'room-02';
    collisionDebug = params.get('debug') === 'collision';
    flowDebug = params.get('debug') === 'flow';
    camClose = params.get('cam') === 'close';
    rigName = /^[a-z0-9-]+$/.test(params.get('rig') ?? '') ? params.get('rig') : null;
    awarenessOff = params.get('awareness') === 'off';
    flowOff = params.get('flow') === 'off';
    const recParam = params.get('recovery') ?? '';
    recoveryMode = RECOVERY_MODES.includes(recParam) ? recParam : null;
    projectionMode = params.get('projection') === 'slide' ? 'slide' : null;
    // LAB ONLY (?intent=pulse|responsive): pulse = current-intent
    // fallback R&D; responsive = Responsive Continuous Intent lifecycle
    // ledger (reads only, kinematics identical to production). Default
    // off. Unknown values behave as off. Never active in ordinary play.
    intentMode = params.get('intent') === 'pulse' ? 'pulse'
        : params.get('intent') === 'responsive' ? 'responsive' : null;
    const corrParam = params.get('correction') ?? '';
    const corrMatch = /^([A-D])(\d+)([vsd])?$/.exec(corrParam);
    correctionSpec = corrMatch && CORRECTION_METHODS.includes(corrMatch[1]) && Number(corrMatch[2]) > 0
        ? {
            method: corrMatch[1], budget: Number(corrMatch[2]) / 1000,
            manifest: { v: 'vector', s: 'snap', d: 'decay' }[corrMatch[3] ?? 'v'],
        }
        : null;
    labCaseId = params.get('labcase') ?? null;
    const dstMatch = /^([ABC])(\d*)$/.exec(params.get('destination') ?? '');
    destinationSpec = dstMatch
        ? { method: dstMatch[1], budget: dstMatch[2] === '' ? null : Number(dstMatch[2]) / 1000 }
        : null;
    const arrMatch = /^(\d+)$/.exec(params.get('arrival') ?? '');
    const arrMm = arrMatch ? Number(arrMatch[1]) : NaN;
    arrivalSpec = Number.isFinite(arrMm) && arrMm >= 5 && arrMm <= 150 ? arrMm / 1000 : null;
    chainMode = params.get('chain') === 'ahead' ? 'ahead' : null;
    captureMode = params.get('capture') === 'movement' ? 'movement' : null;
    stabilityMode = params.get('stability') === 'hold' ? 'hold' : null;
    projectMode = resolveProjectMode(params.get('project'));
    // Raw-vs-projected markers stay lab-only: they draw solely when the
    // flag is spelled out explicitly, never under the production default.
    projectMarkers = params.get('project') === 'face' || params.get('project') === 'local';
    activeLabCase = null;
    // LAB ONLY (?labcase=): exact case room + pose + intent replaces the
    // authored room. Illegal setups refuse with a toast, never simulate.
    if (labCaseId) {
        try {
            const spec = { ...parseCase(labCaseId), id: labCaseId };
            const setup = setupCase(spec);
            if (startSession(setup.room, 'lab case')) {
                const pl = session.world.getEntity('player');
                pl.transform.position = { x: setup.start.x, y: 0.85, z: setup.start.z };
                session.engine.movementSystem.recoveryMode = spec.law === 'base' ? null : spec.law;
                if (spec.corr) {
                    session.engine.movementSystem.correctionMode = spec.corr.method;
                    session.engine.movementSystem.correctionBudget = spec.corr.budget;
                    session.engine.movementSystem.correctionManifest = spec.corr.manifest;
                }
                session.engine.movementSystem.moveTo(pl,
                    { x: setup.target.x, y: 0.85, z: setup.target.z }, { arrivalRadius: 0.1 });
                activeLabCase = { ...setup, id: labCaseId, law: spec.law };
                session.roomName = `labcase ${labCaseId}`;
                mountLabPanel(session, activeLabCase);
                toast(`Lab replay ${labCaseId}: exact pose armed${spec.law === 'base' ? '' : `, recovery ${spec.law}`}.`);
            }
        } catch (err) {
            toast(`Lab case refused: ${err.message}`, true);
        }
        return;
    }
    try {
        const response = await fetch(`game/maps/${roomName}.json`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        authoredData = await response.json();
    } catch (err) {
        toast(`Could not load authored room: ${err.message}. Serve over HTTP (python3 -m http.server).`, true);
        return;
    }
    if (startSession(authoredData, 'authored room')) {
        toast(`Ethereal — ${roomName}: one room, one actor, one stone.`);
    }
    session.roomName = roomName;
    // LAB ONLY (?recapture=<file>&reclick=<seq>, requires ?capture=movement):
    // deterministic recorded-ray replay for diagnostics. Fetches a capture
    // JSON (same origin, plain filename only), places the actor at the
    // recorded pose, and fires the recorded view ray through the PRODUCTION
    // click path once — the overlay then shows that click's exact boundary
    // geometry. Read-only replay: no law changes, one synthetic click.
    const recaptureFile = /^[A-Za-z0-9_.-]+\.json$/.test(params.get('recapture') ?? '')
        ? params.get('recapture') : null;
    const reclickSeq = /^\d+$/.test(params.get('reclick') ?? '') ? Number(params.get('reclick')) : null;
    if (recaptureFile && reclickSeq !== null && captureMode === 'movement' && session) {
        const sess = session;
        fetch(recaptureFile).then((r) => {
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            return r.json();
        }).then((cap) => {
            const rec = cap.clicks?.find((c) => c.seq === reclickSeq) ?? null;
            if (!rec?.ray || !rec?.actor) throw new Error(`seq ${reclickSeq} missing ray/actor`);
            // Provenance: the reclick must run under the projection mode the
            // capture was produced with. This session's mode comes from the
            // URL, so refuse a mismatch instead of silently replaying under a
            // different mode. An explicit &project= declares the mode (the
            // only way to replay a legacy capture whose mode is unknown).
            const prov = replayProjectionMode(cap,
                params.has('project') ? projectModeName(sess.input.projectMode) : undefined);
            if (prov.mode !== sess.input.projectMode) {
                throw new Error(`capture ran project=${prov.name} (${prov.source}); this session runs project=${projectModeName(sess.input.projectMode)} — reload with &project=${prov.name}`);
            }
            const pl = sess.world.getEntity('player');
            pl.transform.position = { x: rec.actor.x, y: rec.actor.y, z: rec.actor.z };
            if (Number.isFinite(rec.actor.yaw)) pl.transform.yaw = rec.actor.yaw;
            sess.input._resolveClick(
                { origin: { ...rec.ray.origin }, direction: { ...rec.ray.direction } },
                rec.pointer.x, rec.pointer.y,
                { left: 0, top: 0, width: rec.rect?.width ?? 1280, height: rec.rect?.height ?? 800 });
            sess.renderOnce();
            toast(`Reclick #${reclickSeq} [project=${prov.name}, ${prov.source}]: ${sess.input.lastResolvedDestination ? 'accepted' : `REFUSED:${sess.input.lastInvalidClickReason}`}.`);
        }).catch((err) => toast(`Reclick failed: ${err.message}`, true));
    }
}

window.__ethereal = {
    get session() { return session; },
    get authoredData() { return authoredData; },
    restart: () => authoredData && startSession(authoredData, 'restart'),
};

// Minimal debug UI, wired exactly once: the sim never depends on these
// elements existing, and no-ops before the first session starts.
for (const [id, name] of [['btn-restart', 'restart'], ['btn-save', 'save'], ['btn-load', 'load']]) {
    document.getElementById(id)?.addEventListener('click', () => sessionCommands?.[name]());
}

boot();
