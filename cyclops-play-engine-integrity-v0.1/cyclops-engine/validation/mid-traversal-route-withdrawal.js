import {
    createMidTraversalRouteWithdrawalMapData,
    MID_TRAVERSAL_ROUTE_WITHDRAWAL_SCENE_ID,
    MID_TRAVERSAL_ROUTE_WITHDRAWAL_NETWORK_ID,
    MID_TRAVERSAL_ROUTE_WITHDRAWAL_MOVE_IDS,
    MID_TRAVERSAL_ROUTE_WITHDRAWAL_PRESSURE,
} from '../src/content/seed/midTraversalRouteWithdrawalVignette.js?v=2';
import {
    createOpenRouteCancellationMapData,
} from '../src/content/seed/openRouteCancellationVignette.js?v=mid-traversal-route-withdrawal-v1-1';
import {
    COOPERATIVE_ACCESS_REVERSAL_EVENTS,
    COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS,
    COOPERATIVE_ACCESS_REVERSAL_CLIPS,
} from '../src/content/seed/cooperativeAccessReversalVignette.js?v=mid-traversal-route-withdrawal-v1-1';
import { COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS } from '../src/content/seed/cooperativeConsequenceUseVignette.js?v=open-route-cancellation-v1-1';
import { COOPERATIVE_CALIBRATION_MOVE_IDS } from '../src/content/seed/cooperativeCalibrationVignette.js?v=open-route-cancellation-v1-1';
import { RECIPROCAL_TOOL_CORE_ID } from '../src/content/seed/reciprocalToolServiceVignette.js?v=mark-trolley-probe-handoff-v1-1';
import { DRAWPLAYER_CORE_ID, DRAWPLAYER_RIGHT_HAND_ID } from '../src/content/seed/drawplayerMarkIIIWorldVignette.js?v=9';
import { ALIGNMENT_FIXTURE_LIGHT_ID } from '../src/content/seed/drawplayerTwoHandAlignmentVignette.js?v=direct-control-workshop-v1-1';
import {
    DOWNSTREAM_PARTICIPANT_CORE_ID,
    DOWNSTREAM_TARGET_LENS_ID,
    getDownstreamTargetPartIds,
} from '../src/content/seed/installedBeamDownstreamTaskVignette.js?v=open-route-cancellation-v1-1';
import { BEAM_MACHINE_ACTUATOR_ID, BEAM_MACHINE_BARRIER_ID } from '../src/content/seed/installedBeamMachineConsequenceVignette.js?v=installed-beam-downstream-task-v1-1';

const resultEl = document.getElementById('result');
const lines = [];
let checks = 0;
let failures = 0;
const check = (condition, message) => {
    checks++;
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
};
const near = (actual, expected, epsilon = 0.01) => Math.abs(actual - expected) <= epsilon;
const samePosition = (a, b, epsilon = 0.01) => near(a.x, b.x, epsilon) && near(a.y, b.y, epsilon);
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
const frame = (win) => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    win.requestAnimationFrame(finish);
    win.setTimeout(finish, 60);
});

async function bootMap() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?mid-traversal-route-withdrawal-observation=${Date.now()}`;
    document.body.appendChild(iframe);
    await new Promise((resolve, reject) => {
        iframe.addEventListener('load', resolve, { once: true });
        setTimeout(() => reject(new Error('Cyclops Map did not load')), 6000);
    });
    for (let i = 0; i < 120 && !iframe.contentWindow.__cyclopsMap; i++) await delay(iframe.contentWindow, 20);
    return iframe;
}

function startPlay(doc) { doc.querySelector('#map-header .cyclops-map-btn--play').click(); }
function stopPlay(doc) { doc.querySelector('#map-header .cyclops-map-btn--stop').click(); }

function tick(play, dt = 1 / 60) {
    const now = play.canvas.ownerDocument.defaultView.performance.now();
    play.engine.update(dt);
    play.spatial.update(now);
    play.presentation.update(now);
    play.moveNetwork.update(now);
    play.moveInteraction.update();
    play.manaic.update(now);
    play.light.update(now);
    play.particles.update(now);
    play.reflection.update(now);
    play.scene.update(now);
}

function entityScreen(play, entityId) {
    play.camera.follow(play.player.position, 1 / 60);
    const entity = play.world.getEntity(entityId);
    const state = play.presentation.getState(entity, play.canvas.ownerDocument.defaultView.performance.now());
    return play.camera.worldToScreen(entity.position.x + (state.offsetX ?? 0), entity.position.y + (state.offsetY ?? 0) - (state.elevation ?? 0));
}

function pressEntity(play, entityId, button = 0) {
    const screen = entityScreen(play, entityId);
    const rect = play.canvas.getBoundingClientRect();
    play.canvas.dispatchEvent(new play.canvas.ownerDocument.defaultView.MouseEvent('mousedown', {
        clientX: rect.left + screen.x,
        clientY: rect.top + screen.y,
        button,
        bubbles: true,
        cancelable: true,
    }));
}

function discoverRole(play, entityId, roleId) {
    const target = play.world.getEntity(entityId);
    return play.engine.interactionSystem.discover(play.player, target, play.world)
        .find((entry) => entry.id === `move-control:${roleId}`);
}

function chooseRole(play, entityId, roleId) {
    const discovered = discoverRole(play, entityId, roleId);
    if (!discovered) throw new Error(`Role ${roleId} is not discoverable on ${entityId}`);
    pressEntity(play, entityId, 2);
    const buttons = [...play.contextMenu.el.querySelectorAll('.cyclops-context-menu__item')];
    const button = buttons.find((candidate) => candidate.textContent.replace(' · UNAVAILABLE', '') === discovered.label);
    if (!button) throw new Error(`Role ${roleId} is absent from the real context menu on ${entityId}`);
    button.click();
    tick(play);
    return { moveId: play.moveNetwork.currentMoveId, available: discovered.available };
}

function finishCurrentPerformance(play) {
    const now = play.canvas.ownerDocument.defaultView.performance.now();
    for (const slots of play.presentation._motion.values()) {
        for (const entry of Object.values(slots)) {
            if (!entry?.clip?.loop && !Number.isFinite(entry.pausedAtMs)) entry.startedAt = now - entry.clip.duration - 2;
        }
    }
    tick(play);
    play.moveInteraction.update(true);
}

function setMotionProgress(play, entityId, slot, fraction) {
    const entry = play.presentation._motion.get(entityId)?.[slot];
    if (!entry?.clip || entry.clip.loop) throw new Error(`No finite ${slot} Motion on ${entityId}`);
    const now = play.canvas.ownerDocument.defaultView.performance.now();
    entry.startedAt = now - entry.clip.duration * fraction;
    tick(play);
    return entry;
}

function setClipProgress(play, clipId, fraction) {
    const now = play.canvas.ownerDocument.defaultView.performance.now();
    let count = 0;
    for (const slots of play.presentation._motion.values()) {
        for (const entry of Object.values(slots)) {
            if (entry?.clip?.id !== clipId || entry.clip.loop || Number.isFinite(entry.pausedAtMs)) continue;
            entry.startedAt = now - entry.clip.duration * fraction;
            count++;
        }
    }
    tick(play);
    return count;
}

const position = (play, entityId) => {
    const value = play.world.getEntity(entityId).position;
    return { x: value.x, y: value.y };
};
const presented = (play, entityId, slot = 'transient') => {
    const value = play.spatial.inspect(entityId, { slot }).presentedPosition;
    return { x: value.x, y: value.y };
};
const available = (play, moveId) => play.moveNetwork.getOutgoingMoves()
    .some((entry) => entry.available && entry.move?.id === moveId);
const relayInteractionId = () => getDownstreamTargetPartIds().find((entityId) => entityId.endsWith('--post-left'));

function finishMarkContribution(play, suffix) {
    const id = COOPERATIVE_CALIBRATION_MOVE_IDS;
    chooseRole(play, DRAWPLAYER_CORE_ID, 'cooperative-mark-travel');
    finishCurrentPerformance(play);
    chooseRole(play, ALIGNMENT_FIXTURE_LIGHT_ID, 'cooperative-zone-a-prepare');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-probe-acquire');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-probe-seat');
    finishCurrentPerformance(play);
    return play.moveNetwork.currentMoveId === id[`markSeat${suffix}`];
}

function finishTrolleyContribution(play, suffix) {
    const id = COOPERATIVE_CALIBRATION_MOVE_IDS;
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-trolley-travel');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_TARGET_LENS_ID, 'cooperative-zone-b-regulate');
    finishCurrentPerformance(play);
    return play.moveNetwork.currentMoveId === id[`trolleyRegulate${suffix}`];
}

function reachBothReady(play) {
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    finishMarkContribution(play, 'First');
    finishTrolleyContribution(play, 'AfterMark');
    chooseRole(play, BEAM_MACHINE_ACTUATOR_ID, 'cooperative-final-operate');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-use-trolley-traverse');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-use-trolley-traverse');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-reversal-probe');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-reversal-probe');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'separated-recovery-mark');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'separated-recovery-mark');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'separated-recovery-trolley');
    finishCurrentPerformance(play);
    chooseRole(play, relayInteractionId(), 'separated-recovery-relay');
    finishCurrentPerformance(play);
    chooseRole(play, relayInteractionId(), 'separated-recovery-relay');
    finishCurrentPerformance(play);
    chooseRole(play, relayInteractionId(), 'separated-recovery-relay');
    finishCurrentPerformance(play);
    return available(play, reversal.reopen);
}

async function freshPlay(api, doc, win) {
    if (api.playMode.active) {
        stopPlay(doc);
        await frame(win);
    }
    startPlay(doc);
    await frame(win);
    const play = api.playMode;
    play.loop.stop();
    tick(play);
    return play;
}

function requestCachedInteraction(play, targetId, discovered) {
    const beforeMove = play.moveNetwork.currentMoveId;
    const beforeWorld = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    const beforePresented = presented(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    const rejectedBefore = play.moveInteraction.history.filter((entry) => entry.type === 'direct-control.rejected').length;
    play.engine.intentSystem.setIntent(play.player.id, {
        type: 'interact',
        targetId,
        interactionId: discovered.id,
    });
    tick(play);
    return {
        rejected: play.moveInteraction.history.filter((entry) => entry.type === 'direct-control.rejected').length === rejectedBefore + 1,
        stableMove: play.moveNetwork.currentMoveId === beforeMove,
        stableWorld: samePosition(position(play, DOWNSTREAM_PARTICIPANT_CORE_ID), beforeWorld),
        stablePresented: samePosition(presented(play, DOWNSTREAM_PARTICIPANT_CORE_ID), beforePresented),
        action: play.engine.actionSystem.getCurrentAction(play.player.id),
    };
}

async function completeWithdrawalCase(api, doc, win, fraction, {
    interruptRestoration = false,
    interruptResumedTraversal = false,
} = {}) {
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    const id = MID_TRAVERSAL_ROUTE_WITHDRAWAL_MOVE_IDS;
    const play = await freshPlay(api, doc, win);
    const ready = reachBothReady(play);
    chooseRole(play, BEAM_MACHINE_ACTUATOR_ID, 'cooperative-reversal-reopen');
    finishCurrentPerformance(play);
    const open = available(play, reversal.return);
    const departure = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-reversal-return');
    const actionAfterAcceptance = play.engine.actionSystem.getCurrentAction(play.player.id);
    setMotionProgress(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient', fraction);
    const motionBefore = play.presentation.getActiveMotion(DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient');
    const worldBefore = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    const presentedBefore = presented(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    const cachedWithdrawal = discoverRole(play, RECIPROCAL_TOOL_CORE_ID, 'open-route-cancellation-probe');

    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'open-route-cancellation-probe');
    const interruptedWorld = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    const interruptedPresented = presented(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    const pausedMotion = play.presentation.getActiveMotion(DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient');
    const interruptedMove = play.moveNetwork.currentMoveId;
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'open-route-cancellation-probe');
    const prepareMove = play.moveNetwork.currentMoveId;
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'open-route-cancellation-probe');
    const withdrawalMove = play.moveNetwork.currentMoveId;
    const probeDuringWithdrawal = play.spatial.inspectRelationship(RECIPROCAL_TOOL_CORE_ID);

    setClipProgress(play, COOPERATIVE_ACCESS_REVERSAL_CLIPS.barrierClose, 0.24);
    const staleAfterStart = requestCachedInteraction(play, RECIPROCAL_TOOL_CORE_ID, cachedWithdrawal);
    setClipProgress(play, COOPERATIVE_ACCESS_REVERSAL_CLIPS.barrierClose, 0.68);
    const staleDuringBarrier = requestCachedInteraction(play, RECIPROCAL_TOOL_CORE_ID, cachedWithdrawal);
    const duringBarrierWorld = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    const duringBarrierPresented = presented(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    const duringBarrierPlayhead = play.presentation.getActiveMotion(DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient')?.timeMs ?? 0;

    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'open-route-cancellation-probe');
    finishCurrentPerformance(play);
    const closedMove = play.moveNetwork.currentMoveId;
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'open-route-cancellation-probe');
    let restorationInterruption = null;
    if (interruptRestoration) {
        setMotionProgress(play, DRAWPLAYER_RIGHT_HAND_ID, 'transient', 0.44);
        chooseRole(play, DRAWPLAYER_CORE_ID, 'open-route-cancellation-interrupt');
        const pausedAt = play.presentation.getActiveMotion(DRAWPLAYER_RIGHT_HAND_ID, 'transient')?.timeMs ?? 0;
        finishCurrentPerformance(play);
        chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'open-route-cancellation-probe');
        const resumedAt = play.presentation.getActiveMotion(DRAWPLAYER_RIGHT_HAND_ID, 'transient')?.timeMs ?? 0;
        restorationInterruption = { pausedAt, resumedAt, moveId: play.moveNetwork.currentMoveId };
    }
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'open-route-cancellation-probe');
    finishCurrentPerformance(play);
    const restoredMove = play.moveNetwork.currentMoveId;
    const probeAfterRestore = play.spatial.inspectRelationship(RECIPROCAL_TOOL_CORE_ID);
    const playheadAfterRestore = play.presentation.getActiveMotion(DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient')?.timeMs ?? 0;
    const resumeBeforeFreshPress = available(play, reversal.returnResume);
    const freshPressAvailable = available(play, id.reopen);

    chooseRole(play, BEAM_MACHINE_ACTUATOR_ID, 'cooperative-reversal-reopen');
    finishCurrentPerformance(play);
    const reopenedMove = play.moveNetwork.currentMoveId;
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-reversal-return');
    let resumedAt = play.presentation.getActiveMotion(DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient')?.timeMs ?? 0;
    let secondInterruption = null;
    if (interruptResumedTraversal) {
        const laterFraction = Math.min(0.97, Math.max(fraction + 0.05, 0.2));
        setMotionProgress(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient', laterFraction);
        chooseRole(play, DRAWPLAYER_CORE_ID, 'open-route-cancellation-interrupt');
        const pausedAt = play.presentation.getActiveMotion(DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient')?.timeMs ?? 0;
        const committedAt = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
        finishCurrentPerformance(play);
        chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-reversal-return');
        const resumedAgainAt = play.presentation.getActiveMotion(DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient')?.timeMs ?? 0;
        secondInterruption = { pausedAt, resumedAgainAt, committedAt };
        resumedAt = resumedAgainAt;
    }
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-reversal-return');
    finishCurrentPerformance(play);
    tick(play);

    return {
        play,
        ready,
        open,
        departure,
        actionAfterAcceptance,
        motionBefore: { clipId: motionBefore?.clip?.id, timeMs: motionBefore?.timeMs ?? 0 },
        worldBefore,
        presentedBefore,
        interruptedWorld,
        interruptedPresented,
        pausedMotion: { paused: !!pausedMotion?.paused, timeMs: pausedMotion?.timeMs ?? 0 },
        interruptedMove,
        prepareMove,
        withdrawalMove,
        probeDuringWithdrawal,
        staleAfterStart,
        staleDuringBarrier,
        duringBarrierWorld,
        duringBarrierPresented,
        duringBarrierPlayhead,
        closedMove,
        restorationInterruption,
        restoredMove,
        probeAfterRestore,
        playheadAfterRestore,
        resumeBeforeFreshPress,
        freshPressAvailable,
        reopenedMove,
        resumedAt,
        secondInterruption,
        finalMove: play.moveNetwork.currentMoveId,
        finalPhase: play.moveNetwork.currentPhase,
        finalWorld: position(play, DOWNSTREAM_PARTICIPANT_CORE_ID),
    };
}

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const markII = await fetch('../src/content/seed/drawplayer-mark-ii.map.json').then((response) => response.json());
    const parent = createOpenRouteCancellationMapData(markII);
    const map = createMidTraversalRouteWithdrawalMapData(markII);
    const reversal = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    const id = MID_TRAVERSAL_ROUTE_WITHDRAWAL_MOVE_IDS;
    const iframe = await bootMap();
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    const api = win.__cyclopsMap;
    api.loadMap(structuredClone(map));
    await frame(win);
    const authoredBytes = JSON.stringify(api.serializeCurrent());
    api.loadMap(JSON.parse(authoredBytes));
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        `mid-traversal withdrawal survives save/reload byte-identically [${authoredBytes.length} bytes]`);
    let play = await freshPlay(api, doc, win);

    check(map.sceneId === MID_TRAVERSAL_ROUTE_WITHDRAWAL_SCENE_ID
        && map.moveNetworkDefinition.id === MID_TRAVERSAL_ROUTE_WITHDRAWAL_NETWORK_ID,
    'pressure creation is one derived Scene and finite Move Network');
    check(map.entities.length === parent.entities.length && map.compounds.length === parent.compounds.length
        && map.motionClips.length === parent.motionClips.length
        && map.sceneDefinition.bindings.length === parent.sceneDefinition.bindings.length,
    'the exact authored world, entities, compounds, clips and Scene bindings are retained');
    check(map.moveNetworkDefinition.moves.length === parent.moveNetworkDefinition.moves.length + 8
        && map.moveNetworkDefinition.links.length === parent.moveNetworkDefinition.links.length + 11
        && map.moveNetworkDefinition.routes.length === parent.moveNetworkDefinition.routes.length + 1
        && map.moveNetworkDefinition.directControl.roles.length === parent.moveNetworkDefinition.directControl.roles.length,
    'eight contextual Moves, eleven links and one route preserve the parent graph without a new role');
    check(map.moveNetworkDefinition.links.some((link) => link.from === reversal.returnInterrupt && link.to === id.prepare)
        && !map.moveNetworkDefinition.links.some((link) => link.from === reversal.return && link.to === id.prepare)
        && !map.moveNetworkDefinition.links.some((link) => link.from === reversal.returnResume && link.to === id.prepare),
    'accepted traversal reaches its contextual cause-withdrawal path only through explicit interruption');
    check(map.moveNetworkDefinition.links.some((link) => link.from === id.restoreArrive && link.to === id.reopen)
        && map.moveNetworkDefinition.links.some((link) => link.from === id.reopen && link.to === reversal.returnResume)
        && map.moveNetworkDefinition.links.some((link) => link.from === reversal.restoreArrive && link.to === reversal.reopen),
    'contextual restoration requires a fresh press/resume while the preserved unused-cancellation path stays intact');
    const linkKeys = new Set(map.moveNetworkDefinition.links.map((link) => `${link.from}->${link.to}`));
    check(map.moveNetworkDefinition.routes.every((route) => route.moveIds
        .slice(1).every((moveId, index) => linkKeys.has(`${route.moveIds[index]}->${moveId}`))),
    'all inherited and contextual saved routes remain completely linked');
    check(!map.entities.some((entry) => entry.components?.occupancy || entry.components?.reservation
        || entry.components?.accessState || entry.components?.predicate || entry.components?.transaction
        || entry.components?.rollback || entry.components?.constraint),
    'no occupancy, reservation, access, predicate, transaction, rollback or dynamic-constraint state was added');
    check(reachBothReady(play), 'real separated cooperation reaches both-ready');
    chooseRole(play, BEAM_MACHINE_ACTUATOR_ID, 'cooperative-reversal-reopen');
    finishCurrentPerformance(play);
    check(available(play, reversal.return), 'explicit human press physically opens the route');

    const worldAtDeparture = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-reversal-return');
    setMotionProgress(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient', 0.56);
    const live = play.presentation.getActiveMotion(DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient');
    const worldMid = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    const presentedMid = presented(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    check(play.moveNetwork.currentMoveId === reversal.return && play.moveNetwork.currentPhase === 'active'
        && live?.clip?.id === COOPERATIVE_ACCESS_REVERSAL_CLIPS.trolleyReturn
        && live.timeMs > 0 && presentedMid.x !== worldMid.x,
    'traversal is accepted, Motion-live and physically advanced without Spatial Commit');

    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'open-route-cancellation-probe');
    const afterInterruptRequest = {
        moveId: play.moveNetwork.currentMoveId,
        trolleyClip: play.presentation.getActiveMotion(DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient')?.clip?.id,
        trolleyPaused: !!play.presentation.getActiveMotion(DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient')?.paused,
        trolleyWorld: position(play, DOWNSTREAM_PARTICIPANT_CORE_ID),
        trolleyPresented: presented(play, DOWNSTREAM_PARTICIPANT_CORE_ID),
    };
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'open-route-cancellation-probe');
    const afterPrepare = {
        moveId: play.moveNetwork.currentMoveId,
        trolleyPaused: !!play.presentation.getActiveMotion(DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient')?.paused,
        trolleyWorld: position(play, DOWNSTREAM_PARTICIPANT_CORE_ID),
        trolleyPresented: presented(play, DOWNSTREAM_PARTICIPANT_CORE_ID),
    };
    setMotionProgress(play, DRAWPLAYER_RIGHT_HAND_ID, 'transient', 1.01);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'open-route-cancellation-probe');
    setClipProgress(play, COOPERATIVE_ACCESS_REVERSAL_CLIPS.barrierClose, 0.52);
    const duringClosure = {
        moveId: play.moveNetwork.currentMoveId,
        barrierClip: play.presentation.getActiveMotion(`${BEAM_MACHINE_BARRIER_ID}--shutter-top`, 'ambient')?.clip?.id,
        trolleyWorld: position(play, DOWNSTREAM_PARTICIPANT_CORE_ID),
        trolleyPresented: presented(play, DOWNSTREAM_PARTICIPANT_CORE_ID),
        trolleyTimeMs: play.presentation.getActiveMotion(DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient')?.timeMs ?? null,
        trolleyPaused: !!play.presentation.getActiveMotion(DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient')?.paused,
        arrivalAvailable: available(play, reversal.returnArrive),
    };

    check(afterInterruptRequest.moveId === reversal.returnInterrupt && afterInterruptRequest.trolleyPaused
        && afterInterruptRequest.trolleyClip === COOPERATIVE_ACCESS_REVERSAL_CLIPS.trolleyReturn
        && afterInterruptRequest.trolleyWorld.x === afterInterruptRequest.trolleyPresented.x
        && afterInterruptRequest.trolleyWorld.y === afterInterruptRequest.trolleyPresented.y,
    'existing traversal interruption commits current physical position and pauses the same Motion before cause reversal');
    check(afterPrepare.moveId === id.prepare && afterPrepare.trolleyPaused
        && afterPrepare.trolleyWorld.x === afterPrepare.trolleyPresented.x
        && afterPrepare.trolleyWorld.y === afterPrepare.trolleyPresented.y,
    'probe preparation begins only after the accepted traversal has truthful paused World identity');
    check(duringClosure.moveId === id.withdraw
        && duringClosure.barrierClip === COOPERATIVE_ACCESS_REVERSAL_CLIPS.barrierClose
        && duringClosure.trolleyPaused
        && duringClosure.trolleyPresented.x === duringClosure.trolleyWorld.x
        && duringClosure.trolleyPresented.y === duringClosure.trolleyWorld.y
        && !duringClosure.arrivalAvailable,
    'the barrier may close only after trolley Motion is paused and its current position is World truth');
    check(worldAtDeparture.x === worldMid.x && worldAtDeparture.y === worldMid.y
        && (worldAtDeparture.x !== duringClosure.trolleyWorld.x || worldAtDeparture.y !== duringClosure.trolleyWorld.y),
    'Spatial Commit records physical mid-route progress without inventing arrival');

    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'open-route-cancellation-probe');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'open-route-cancellation-probe');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'open-route-cancellation-probe');
    finishCurrentPerformance(play);
    check(play.moveNetwork.currentMoveId === id.restoreArrive
        && available(play, id.reopen) && !available(play, reversal.returnResume),
    'restoring the same probe restores readiness only; the interrupted traversal still awaits a fresh press');
    chooseRole(play, BEAM_MACHINE_ACTUATOR_ID, 'cooperative-reversal-reopen');
    finishCurrentPerformance(play);
    check(play.moveNetwork.currentMoveId === id.reopen && available(play, reversal.returnResume),
    'fresh human operation physically reopens the route for the same paused journey');
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-reversal-return');
    const resumed = play.presentation.getActiveMotion(DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient');
    const resumedAt = resumed?.timeMs ?? 0;
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-reversal-return');
    finishCurrentPerformance(play);
    const afterArrival = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    check(resumedAt > 0 && play.moveNetwork.currentMoveId === reversal.returnArrive
        && (afterArrival.x !== duringClosure.trolleyWorld.x || afterArrival.y !== duringClosure.trolleyWorld.y),
    'explicit resume continues the same real playhead and final Spatial Commit accepts arrival exactly once');
    const mainSceneEvents = play.scene.getRecentEvents(24);
    check(mainSceneEvents.some((entry) => entry.event === COOPERATIVE_ACCESS_REVERSAL_EVENTS.return)
        && mainSceneEvents.some((entry) => entry.event === COOPERATIVE_ACCESS_REVERSAL_EVENTS.returnInterrupt)
        && mainSceneEvents.some((entry) => entry.event === COOPERATIVE_ACCESS_REVERSAL_EVENTS.withdraw)
        && mainSceneEvents.some((entry) => entry.event === COOPERATIVE_ACCESS_REVERSAL_EVENTS.restoreArrive)
        && mainSceneEvents.some((entry) => entry.event === COOPERATIVE_ACCESS_REVERSAL_EVENTS.returnResume)
        && mainSceneEvents.some((entry) => entry.event === COOPERATIVE_ACCESS_REVERSAL_EVENTS.returnArrive),
    'bounded Scene provenance reconstructs acceptance, interruption, real withdrawal, restoration, resume and arrival');
    check(play.moveInteraction.history.length <= 24 && play.moveNetwork.history.length <= 24
        && mainSceneEvents.length <= 24 && play.spatial.getRecent(99).length <= 24,
    'Interaction, Move, Scene and Spatial provenance remain bounded');
    check(Object.values(MID_TRAVERSAL_ROUTE_WITHDRAWAL_PRESSURE).every((entry) => typeof entry === 'string')
        && MID_TRAVERSAL_ROUTE_WITHDRAWAL_PRESSURE.runtimeArchitecture.startsWith('NO NEW SEAM EARNED'),
    'the observed hole is resolved by existing interruption/Spatial Commit ownership, not new runtime architecture');

    lines.push(`[OBSERVATION] ${JSON.stringify({ worldAtDeparture, worldMid, presentedMid, afterInterruptRequest, afterPrepare, duringClosure, resumedAt, afterArrival })}`);

    const early = await completeWithdrawalCase(api, doc, win, 0.08, { interruptRestoration: true });
    check(early.ready && early.open && !early.actionAfterAcceptance
        && early.motionBefore.clipId === COOPERATIVE_ACCESS_REVERSAL_CLIPS.trolleyReturn
        && early.motionBefore.timeMs > 0 && !samePosition(early.presentedBefore, early.worldBefore),
    'early case: real Interaction hands accepted authority to a live Move/Motion after leaving departure');
    check(early.interruptedMove === reversal.returnInterrupt && early.pausedMotion.paused
        && samePosition(early.interruptedWorld, early.interruptedPresented)
        && !samePosition(early.departure, early.interruptedWorld),
    'early case: explicit interruption commits the small real displacement with no reset or teleport');
    check(early.prepareMove === id.prepare && early.withdrawalMove === id.withdraw
        && early.probeDuringWithdrawal?.carrierId === DRAWPLAYER_RIGHT_HAND_ID,
    'early case: Mark then reverses the same physical probe relationship through existing Scene ownership');
    check(early.staleAfterStart.rejected && early.staleAfterStart.stableMove
        && early.staleAfterStart.stableWorld && early.staleAfterStart.stablePresented && !early.staleAfterStart.action
        && early.staleDuringBarrier.rejected && early.staleDuringBarrier.stableMove
        && early.staleDuringBarrier.stableWorld && early.staleDuringBarrier.stablePresented,
    'early case: repeated stale interruption/withdrawal intent rejects after reversal begins and while the barrier responds');
    check(samePosition(early.duringBarrierWorld, early.duringBarrierPresented)
        && near(early.duringBarrierPlayhead, early.pausedMotion.timeMs, 5),
    'early case: barrier response cannot advance, reset or hide the paused trolley playhead');
    check(early.closedMove === id.withdrawArrive && early.restorationInterruption?.pausedAt > 0
        && early.restorationInterruption?.resumedAt > 0
        && early.restorationInterruption?.moveId === id.restoreResume,
    'early case: cause restoration itself survives an ordinary interruption and resumes its real playhead');
    check(early.restoredMove === id.restoreArrive
        && early.probeAfterRestore?.carrierId === ALIGNMENT_FIXTURE_LIGHT_ID
        && !early.resumeBeforeFreshPress && early.freshPressAvailable
        && near(early.playheadAfterRestore, early.pausedMotion.timeMs, 5),
    'early case: restoration restores readiness only and leaves the accepted traversal paused until fresh input');
    check(early.reopenedMove === id.reopen && early.resumedAt > early.pausedMotion.timeMs - 5
        && early.finalMove === reversal.returnArrive && early.finalPhase === 'complete'
        && samePosition(early.finalWorld, afterArrival),
    'early case: fresh press and explicit resume finish the same journey at the one accepted destination');

    const late = await completeWithdrawalCase(api, doc, win, 0.92, { interruptResumedTraversal: true });
    check(late.ready && late.open && late.motionBefore.timeMs > early.motionBefore.timeMs
        && late.interruptedMove === reversal.returnInterrupt && late.pausedMotion.paused,
    'near-complete case: exiting traversal remains interruptible before the final Spatial Commit boundary');
    check(!samePosition(late.departure, late.interruptedWorld)
        && samePosition(late.interruptedWorld, late.interruptedPresented)
        && samePosition(late.duringBarrierWorld, late.duringBarrierPresented),
    'near-complete case: current physical truth commits in place and remains stable throughout closure');
    check(late.staleAfterStart.rejected && late.staleDuringBarrier.rejected
        && late.closedMove === id.withdrawArrive && late.restoredMove === id.restoreArrive,
    'near-complete case: adversarial repeated input produces no duplicate Motion, stale arrival or leaked access');
    check(late.secondInterruption?.pausedAt > late.pausedMotion.timeMs
        && late.secondInterruption?.resumedAgainAt > 0
        && samePosition(late.finalWorld, afterArrival)
        && late.finalMove === reversal.returnArrive,
    'near-complete case: resumed traversal may be interrupted again, recommits current truth, then resumes to one arrival');

    const finalSceneEvents = late.play.scene.getRecentEvents(24);
    check(finalSceneEvents.filter((entry) => entry.event === COOPERATIVE_ACCESS_REVERSAL_EVENTS.returnArrive).length === 1
        && !available(late.play, reversal.returnArrive),
    'rapid case ends with exactly one arrival event and no replayable stale arrival');

    play = await freshPlay(api, doc, win);
    check(reachBothReady(play), 'unaccepted regression: the inherited world still reaches genuine both-ready');
    chooseRole(play, BEAM_MACHINE_ACTUATOR_ID, 'cooperative-reversal-reopen');
    finishCurrentPerformance(play);
    const unacceptedDeparture = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    const cachedUnusedReturn = discoverRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-reversal-return');
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'open-route-cancellation-probe');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'open-route-cancellation-probe');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'open-route-cancellation-probe');
    finishCurrentPerformance(play);
    const staleUnused = requestCachedInteraction(play, DOWNSTREAM_PARTICIPANT_CORE_ID, cachedUnusedReturn);
    check(cachedUnusedReturn?.available === true && staleUnused.rejected && staleUnused.stableMove
        && staleUnused.stableWorld && staleUnused.stablePresented
        && samePosition(position(play, DOWNSTREAM_PARTICIPANT_CORE_ID), unacceptedDeparture),
    'unaccepted regression: the previous open-route stale interaction law remains exact in the derived creation');

    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'four real playthroughs and every interruption remain transient outside authored MapData');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes, 'STOP restores the pressure creation byte-identically');

    play = await freshPlay(api, doc, win);
    check(play.moveNetwork.currentMoveId === 'idle'
        && !play.presentation.getActiveMotion(DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient')
        && !play.spatial.inspectRelationship(RECIPROCAL_TOOL_CORE_ID)
        && !play.scene.getRecentEvents(99).some((entry) => Object.values(COOPERATIVE_ACCESS_REVERSAL_EVENTS).includes(entry.event)),
    'restart contains no stale traversal, route cause, relationship, arrival identity or provenance');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'repeated PLAY/STOP leaves mid-traversal withdrawal authoring exact');

    if (persist) api.saveToLocalStorage();
    else iframe.remove();

    resultEl.textContent = [...lines, `Checks: ${checks}`, `Failures: ${failures}`].join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__midTraversalRouteWithdrawal = { map, frame: iframe };
}

run().catch((error) => {
    failures++;
    resultEl.textContent = [...lines, `[ERROR] ${error.stack ?? error.message}`, `Checks: ${checks}`, `Failures: ${failures}`].join('\n');
    resultEl.className = 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
});
