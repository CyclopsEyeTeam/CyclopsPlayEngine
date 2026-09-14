import {
    createCooperativeAccessReversalMapData,
    COOPERATIVE_ACCESS_REVERSAL_SCENE_ID,
    COOPERATIVE_ACCESS_REVERSAL_NETWORK_ID,
    COOPERATIVE_ACCESS_REVERSAL_EVENTS,
    COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS,
    COOPERATIVE_ACCESS_REVERSAL_CLIPS,
    COOPERATIVE_ACCESS_RETURN_TRAVEL,
    COOPERATIVE_ACCESS_REVERSAL_PRESSURE,
} from '../src/content/seed/cooperativeAccessReversalVignette.js?v=1';
import {
    createCooperativeConsequenceUseMapData,
    COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS,
} from '../src/content/seed/cooperativeConsequenceUseVignette.js?v=cooperative-access-reversal-v1-1';
import {
    COOPERATIVE_CALIBRATION_MOVE_IDS,
    COOPERATIVE_CALIBRATION_CLIPS,
} from '../src/content/seed/cooperativeCalibrationVignette.js?v=cooperative-access-reversal-v1-1';
import {
    RECIPROCAL_TOOL_CORE_ID,
    getReciprocalToolPartIds,
} from '../src/content/seed/reciprocalToolServiceVignette.js?v=mark-trolley-probe-handoff-v1-1';
import { DRAWPLAYER_CORE_ID, DRAWPLAYER_RIGHT_HAND_ID } from '../src/content/seed/drawplayerMarkIIIWorldVignette.js?v=9';
import { ALIGNMENT_FIXTURE_LIGHT_ID } from '../src/content/seed/drawplayerTwoHandAlignmentVignette.js?v=direct-control-workshop-v1-1';
import {
    DOWNSTREAM_PARTICIPANT_CORE_ID,
    DOWNSTREAM_TARGET_CORE_ID,
    DOWNSTREAM_TARGET_LENS_ID,
    DOWNSTREAM_CROSS_CLIP,
    DOWNSTREAM_APPROACH_CLIP,
    DOWNSTREAM_WORK_CLIP,
    getDownstreamParticipantPartIds,
    getDownstreamTargetPartIds,
} from '../src/content/seed/installedBeamDownstreamTaskVignette.js?v=cooperative-access-reversal-v1-1';
import { WORKSHOP_READABILITY_POSITIONS } from '../src/content/seed/workshopReadabilityCompositionVignette.js?v=cooperative-access-reversal-v1-1';
import {
    BEAM_MACHINE_ACTUATOR_ID,
    BEAM_MACHINE_BARRIER_ID,
    BEAM_MACHINE_ID,
} from '../src/content/seed/installedBeamMachineConsequenceVignette.js?v=installed-beam-downstream-task-v1-1';

const resultEl = document.getElementById('result');
const lines = [];
let checks = 0;
let failures = 0;
const check = (condition, message) => {
    checks++;
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
};
const near = (actual, expected, epsilon = 1) => Math.abs(actual - expected) <= epsilon;
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
const frame = (win) => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    win.requestAnimationFrame(finish);
    win.setTimeout(finish, 60);
});

async function bootMap() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?cooperative-access-reversal-validation=${Date.now()}`;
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
    return play.camera.worldToScreen(
        entity.position.x + (state.offsetX ?? 0),
        entity.position.y + (state.offsetY ?? 0) - (state.elevation ?? 0),
    );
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
    return play.moveNetwork.currentMoveId;
}

function setProgress(play, fraction) {
    const now = play.canvas.ownerDocument.defaultView.performance.now();
    for (const slots of play.presentation._motion.values()) {
        for (const entry of Object.values(slots)) {
            if (!entry?.clip?.loop && !Number.isFinite(entry.pausedAtMs)) {
                entry.startedAt = now - entry.clip.duration * fraction;
            }
        }
    }
    tick(play);
}

function finishCurrentPerformance(play) {
    const now = play.canvas.ownerDocument.defaultView.performance.now();
    for (const slots of play.presentation._motion.values()) {
        for (const entry of Object.values(slots)) {
            if (!entry?.clip?.loop && !Number.isFinite(entry.pausedAtMs)) {
                entry.startedAt = now - Math.max(2, entry.clip.duration + 2);
            }
        }
    }
    tick(play);
    play.moveInteraction.update(true);
}

function position(play, entityId) {
    const value = play.world.getEntity(entityId).position;
    return { x: value.x, y: value.y };
}

function presented(play, entityId, slot = 'transient') {
    const value = play.spatial.inspect(entityId, { slot }).presentedPosition;
    return { x: value.x, y: value.y };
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

function available(play, moveId) {
    return play.moveNetwork.getOutgoingMoves().some((entry) => entry.available && entry.move?.id === moveId);
}

function requestRejected(play, moveId, cause) {
    const before = play.moveNetwork.currentMoveId;
    const beforePosition = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    const result = play.moveNetwork.requestMove(moveId, { cause });
    tick(play);
    const afterPosition = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    return !result.accepted && play.moveNetwork.currentMoveId === before
        && near(beforePosition.x, afterPosition.x) && near(beforePosition.y, afterPosition.y);
}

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

function establishAccessAndCross(play, order = 'mark-first') {
    const use = COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS;
    const orderOkay = order === 'mark-first'
        ? finishMarkContribution(play, 'First') && finishTrolleyContribution(play, 'AfterMark')
        : finishTrolleyContribution(play, 'First') && finishMarkContribution(play, 'AfterTrolley');
    chooseRole(play, BEAM_MACHINE_ACTUATOR_ID, 'cooperative-final-operate');
    finishCurrentPerformance(play);
    const open = play.moveNetwork.currentMoveId === COOPERATIVE_CALIBRATION_MOVE_IDS.finalOperate
        && available(play, use.cross);
    const before = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-use-trolley-traverse');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-use-trolley-traverse');
    finishCurrentPerformance(play);
    return { orderOkay, open, before, far: position(play, DOWNSTREAM_PARTICIPANT_CORE_ID),
        currentMove: play.moveNetwork.currentMoveId };
}

function establishInterruptedAccessAndCross(play) {
    const calibration = COOPERATIVE_CALIBRATION_MOVE_IDS;
    const use = COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS;
    chooseRole(play, DRAWPLAYER_CORE_ID, 'cooperative-mark-travel');
    setProgress(play, 0.42);
    const preparationInterrupt = chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-trolley-travel')
        === calibration.trolleyTravelDuringMark;
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_TARGET_LENS_ID, 'cooperative-zone-b-regulate');
    finishCurrentPerformance(play);
    chooseRole(play, DRAWPLAYER_CORE_ID, 'cooperative-mark-travel');
    const preparationResume = play.moveNetwork.currentMoveId === calibration.markResumeAfterTrolley;
    finishCurrentPerformance(play);
    chooseRole(play, ALIGNMENT_FIXTURE_LIGHT_ID, 'cooperative-zone-a-prepare');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-probe-acquire');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-probe-seat');
    finishCurrentPerformance(play);
    chooseRole(play, BEAM_MACHINE_ACTUATOR_ID, 'cooperative-final-operate');
    finishCurrentPerformance(play);

    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-use-trolley-traverse');
    setProgress(play, 0.46);
    const presentedAtInterrupt = presented(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    const crossingInterrupt = chooseRole(play, DRAWPLAYER_CORE_ID, 'cooperative-use-mark-interrupt')
        === use.crossInterrupt;
    const committedAtInterrupt = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    finishCurrentPerformance(play);
    const crossingResume = chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-use-trolley-traverse')
        === use.crossResume;
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-use-trolley-traverse');
    finishCurrentPerformance(play);
    return {
        preparationInterrupt, preparationResume, crossingInterrupt, crossingResume,
        presentedAtInterrupt, committedAtInterrupt,
        currentMove: play.moveNetwork.currentMoveId,
    };
}

function withdrawAndClose(play) {
    const id = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    const barrierId = `${BEAM_MACHINE_BARRIER_ID}--shutter-top`;
    const barrierBefore = presented(play, barrierId, 'ambient');
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-reversal-probe');
    const barrierAtStart = presented(play, barrierId, 'ambient');
    const clips = {
        hand: play.presentation.getActiveMotion(DRAWPLAYER_RIGHT_HAND_ID, 'transient')?.clip?.id,
        barrier: play.presentation.getActiveMotion(barrierId, 'ambient')?.clip?.id,
    };
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-reversal-probe');
    finishCurrentPerformance(play);
    return {
        barrierBefore, barrierAtStart, clips,
        currentMove: play.moveNetwork.currentMoveId,
        relation: play.spatial.inspectRelationship(RECIPROCAL_TOOL_CORE_ID),
        barrierWorld: position(play, barrierId),
        actuatorWorld: position(play, `${BEAM_MACHINE_ID}--ram`),
        closed: play.moveNetwork.currentMoveId === id.withdrawArrive,
    };
}

function finishLocalFarSideWork(play) {
    const use = COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS;
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-use-trolley-traverse');
    finishCurrentPerformance(play);
    chooseRole(play, getDownstreamTargetPartIds().find((entityId) => entityId.endsWith('--post-left')),
        'cooperative-use-far-side-work');
    finishCurrentPerformance(play);
    chooseRole(play, getDownstreamTargetPartIds().find((entityId) => entityId.endsWith('--post-left')),
        'cooperative-use-far-side-work');
    const workClip = play.presentation.getActiveMotion(DOWNSTREAM_TARGET_CORE_ID, 'ambient')?.clip?.id;
    const impulse = play.manaic.getLastImpulse();
    finishCurrentPerformance(play);
    chooseRole(play, getDownstreamTargetPartIds().find((entityId) => entityId.endsWith('--post-left')),
        'cooperative-use-far-side-work');
    finishCurrentPerformance(play);
    return { currentMove: play.moveNetwork.currentMoveId, workClip, impulse,
        complete: play.moveNetwork.currentMoveId === use.workComplete };
}

function restoreAndReopen(play, { interrupt = false } = {}) {
    const id = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-reversal-probe');
    let interruptedAt = null;
    let paused = false;
    let accessUnavailableDuringInterrupt = null;
    if (interrupt) {
        setProgress(play, 0.43);
        interruptedAt = presented(play, RECIPROCAL_TOOL_CORE_ID);
        chooseRole(play, DRAWPLAYER_CORE_ID, 'cooperative-reversal-interrupt');
        paused = play.moveNetwork.currentMoveId === id.restoreInterrupt;
        accessUnavailableDuringInterrupt = !available(play, id.return)
            && play.presentation.getActiveMotion(`${BEAM_MACHINE_BARRIER_ID}--shutter-top`, 'ambient')?.clip?.id
                !== COOPERATIVE_CALIBRATION_CLIPS.machineOperate;
        finishCurrentPerformance(play);
        chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-reversal-probe');
    }
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-reversal-probe');
    finishCurrentPerformance(play);
    const restoredRelation = play.spatial.inspectRelationship(RECIPROCAL_TOOL_CORE_ID);
    const beforePressRejected = requestRejected(play, id.return, 'return-before-restored-press');
    chooseRole(play, BEAM_MACHINE_ACTUATOR_ID, 'cooperative-reversal-reopen');
    const openClip = play.presentation.getActiveMotion(`${BEAM_MACHINE_BARRIER_ID}--shutter-top`, 'ambient')?.clip?.id;
    finishCurrentPerformance(play);
    return { interruptedAt, paused, accessUnavailableDuringInterrupt, restoredRelation, beforePressRejected, openClip,
        reopened: play.moveNetwork.currentMoveId === id.reopen && available(play, id.return) };
}

function returnHome(play, { interrupt = false } = {}) {
    const id = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    const before = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-reversal-return');
    const returnClip = play.presentation.getActiveMotion(DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient')?.clip?.id;
    let interruptedPosition = null;
    let resumed = false;
    if (interrupt) {
        setProgress(play, 0.47);
        interruptedPosition = presented(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
        chooseRole(play, DRAWPLAYER_CORE_ID, 'cooperative-reversal-interrupt');
        finishCurrentPerformance(play);
        chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-reversal-return');
        resumed = play.moveNetwork.currentMoveId === id.returnResume;
    }
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-reversal-return');
    finishCurrentPerformance(play);
    tick(play);
    return { before, after: position(play, DOWNSTREAM_PARTICIPANT_CORE_ID), returnClip,
        interruptedPosition, resumed, finalMove: play.moveNetwork.currentMoveId,
        finalPhase: play.moveNetwork.currentPhase };
}

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const markII = await fetch('../src/content/seed/drawplayer-mark-ii.map.json').then((response) => response.json());
    const parent = createCooperativeConsequenceUseMapData(markII);
    const map = createCooperativeAccessReversalMapData(markII);
    const network = map.moveNetworkDefinition;
    const id = COOPERATIVE_ACCESS_REVERSAL_MOVE_IDS;
    const use = COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS;
    const probeIds = getReciprocalToolPartIds();
    const trolleyIds = getDownstreamParticipantPartIds();
    const terminalValue = (clipId, property) => {
        const clip = map.motionClips.find((entry) => entry.id === clipId);
        const valueTrack = clip?.tracks.find((entry) => entry.property === property);
        return valueTrack?.keyframes.at(-1)?.value ?? 0;
    };
    const crossTravel = {
        x: terminalValue(DOWNSTREAM_CROSS_CLIP, 'offsetX'),
        y: terminalValue(DOWNSTREAM_CROSS_CLIP, 'offsetY'),
    };
    const approachTravel = {
        x: terminalValue(DOWNSTREAM_APPROACH_CLIP, 'offsetX'),
        y: terminalValue(DOWNSTREAM_APPROACH_CLIP, 'offsetY'),
    };

    check(map.sceneId === COOPERATIVE_ACCESS_REVERSAL_SCENE_ID && network.id === COOPERATIVE_ACCESS_REVERSAL_NETWORK_ID,
        'one Scene and finite Move Network identify the reversible cooperative creation');
    check(map.entities.length === parent.entities.length && map.compounds.length === parent.compounds.length,
        'the exact 64-entry cooperative place is reused without a reversal demo or replacement participant');
    check(probeIds.every((entityId) => map.entities.filter((entry) => entry.id === entityId).length === 1)
        && trolleyIds.every((entityId) => map.entities.filter((entry) => entry.id === entityId).length === 1),
    'the same probe and trolley remain ordinary single World identities');
    check(map.motionClips.length === parent.motionClips.length + 1
        && map.motionClips.at(-1).id === COOPERATIVE_ACCESS_REVERSAL_CLIPS.trolleyReturn,
    'only one creation-specific return Motion clip is added; reversal reuses existing expression');
    check(map.sceneDefinition.bindings.length === parent.sceneDefinition.bindings.length + 10
        && Object.values(COOPERATIVE_ACCESS_REVERSAL_EVENTS).every((event) => map.sceneDefinition.bindings.some((binding) => binding.event === event)),
    'ten explicit Scene events conduct withdrawal, restoration interruption and trolley return');
    check(network.moves.length === parent.moveNetworkDefinition.moves.length + 11,
        'eleven finite Moves express close, local work continuation, restore, reopen and return');
    check(network.links.length === parent.moveNetworkDefinition.links.length + 15,
        'one historical bypass is retired and sixteen explicit links own reversible availability');
    check(network.routes.length === parent.moveNetworkDefinition.routes.length
        && network.routes.filter((route) => route.id.startsWith('cooperative-access-reversal-')).length === 4,
    'four existing full routes are replaced by complete reversible routes without route automation');
    check(network.directControl.roles.length === parent.moveNetworkDefinition.directControl.roles.length + 4,
        'four direct roles expose real probe, press, trolley and interruption decisions');
    check(!network.links.some((link) => link.from === use.crossArrive && link.to === use.approach)
        && network.links.some((link) => link.from === use.crossArrive && link.to === id.withdraw),
    'far-side arrival now requires withdrawal of the real cooperative cause before local continuation');
    check(network.links.some((link) => link.from === id.withdrawArrive && link.to === use.approach)
        && network.links.some((link) => link.from === use.workComplete && link.to === id.restore),
    'closed access preserves the existing far-side local-work path before restoration');
    check(!network.links.some((link) => [id.withdrawArrive, use.workComplete, id.restoreArrive].includes(link.from) && link.to === id.return)
        && network.links.some((link) => link.from === id.reopen && link.to === id.return),
    'return availability disappears while closed and reappears only after explicit shared operation');
    check(network.links.some((link) => link.from === id.restore && link.to === id.restoreInterrupt)
        && network.links.some((link) => link.from === id.restoreInterrupt && link.to === id.restoreResume)
        && network.links.some((link) => link.from === id.return && link.to === id.returnInterrupt)
        && network.links.some((link) => link.from === id.returnInterrupt && link.to === id.returnResume),
    'existing cancellation/resume semantics cover restoration and return interruption');
    check(Object.values(COOPERATIVE_ACCESS_REVERSAL_PRESSURE).every((value) => typeof value === 'string')
        && COOPERATIVE_ACCESS_REVERSAL_PRESSURE.finiteReversibleAvailability.startsWith('SUFFICIENT')
        && COOPERATIVE_ACCESS_REVERSAL_PRESSURE.worldConditionedAvailability.startsWith('NOT EARNED')
        && COOPERATIVE_ACCESS_REVERSAL_PRESSURE.runtimeArchitecture.startsWith('NO NEW SEAM EARNED'),
    'finite reversible composition remains sufficient and earns no runtime architecture');
    check(COOPERATIVE_ACCESS_REVERSAL_PRESSURE.trolleySideReversal.startsWith('NOT FORCED'),
        'a fake trolley-regulator reset is not invented merely to make withdrawal symmetrical');
    check(!map.entities.some((entry) => entry.components?.zone || entry.components?.trapped
        || entry.components?.accessController || entry.components?.predicate || entry.components?.task
        || entry.components?.navigation || entry.components?.capability || entry.components?.persistentRuntime),
    'no zone, trapped-player, access controller, predicate, task, navigation, capability or persistence truth was added');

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
        `reversible cooperative authoring survives save/reload byte-identically [${authoredBytes.length} bytes]`);

    // Run 1: normal Mark-first cooperation, physical close, blocked return,
    // restoration, explicit reopen and homecoming.
    let play = await freshPlay(api, doc, win);
    const run1Entry = establishAccessAndCross(play, 'mark-first');
    check(run1Entry.orderOkay && run1Entry.open && run1Entry.currentMove === use.crossArrive,
        'Run 1: genuine Mark-first cooperation and explicit press establish access normally');
    check(near(run1Entry.far.x - run1Entry.before.x, crossTravel.x, 1.5)
        && near(run1Entry.far.y - run1Entry.before.y, crossTravel.y, 1.5),
    `Run 1: trolley physically crosses and commits truthful far-side World coordinates [before ${run1Entry.before.x.toFixed(1)},${run1Entry.before.y.toFixed(1)} → far ${run1Entry.far.x.toFixed(1)},${run1Entry.far.y.toFixed(1)}; expected delta ${crossTravel.x},${crossTravel.y}]`);
    const run1TrolleyFar = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    const run1Close = withdrawAndClose(play);
    check(run1Close.closed && run1Close.clips.hand === COOPERATIVE_ACCESS_REVERSAL_CLIPS.probeWithdraw
        && run1Close.clips.barrier === COOPERATIVE_ACCESS_REVERSAL_CLIPS.barrierClose,
    'Run 1: removing the same probe conducts the existing hand, machine reset and barrier-close performances');
    const authoredBarrier = map.entities.find((entry) => entry.id === `${BEAM_MACHINE_BARRIER_ID}--shutter-top`).position;
    const authoredActuator = map.entities.find((entry) => entry.id === `${BEAM_MACHINE_ID}--ram`).position;
    check(near(run1Close.barrierWorld.x, authoredBarrier.x, 1.5)
        && near(run1Close.barrierWorld.y, authoredBarrier.y, 1.5)
        && near(run1Close.actuatorWorld.x, authoredActuator.x, 1.5)
        && near(run1Close.actuatorWorld.y, authoredActuator.y, 1.5),
    'Run 1: closing commits the existing barrier and machine back to their real settled positions');
    check(near(run1Close.barrierBefore.x, run1Close.barrierAtStart.x, 1.5)
        && near(run1Close.barrierBefore.y, run1Close.barrierAtStart.y, 1.5),
    'Run 1: committing open held expression before closure keeps the physical barrier continuous');
    check(run1Close.relation?.carrierId === DRAWPLAYER_RIGHT_HAND_ID,
        'Run 1: the exact removed probe now follows the ordinary Mark III right hand');
    check(near(position(play, DOWNSTREAM_PARTICIPANT_CORE_ID).x, run1TrolleyFar.x)
        && near(position(play, DOWNSTREAM_PARTICIPANT_CORE_ID).y, run1TrolleyFar.y),
    'Run 1: access closure does not revoke or move the trolley from its earned far-side truth');
    check(requestRejected(play, id.return, 'run-1-closed-return'),
        'Run 1: return is cleanly rejected while access is physically closed');
    const run1Work = finishLocalFarSideWork(play);
    check(run1Work.complete && run1Work.workClip === DOWNSTREAM_WORK_CLIP,
        'Run 1: existing far-side relay work remains legitimate while return is unavailable');
    check(run1Work.impulse?.impulse?.sourceEvent?.event === COOPERATIVE_ACCESS_REVERSAL_EVENTS.return ? false : !!run1Work.impulse,
        'Run 1: local work still produces its ordinary Manaic consequence rather than access state');
    check(requestRejected(play, id.return, 'run-1-work-complete-closed-return'),
        'Run 1: successful local work history does not leave stale return availability');
    const run1Restore = restoreAndReopen(play);
    check(run1Restore.restoredRelation?.carrierId === ALIGNMENT_FIXTURE_LIGHT_ID,
        'Run 1: restoring the same probe re-establishes the real fixture relationship');
    check(run1Restore.beforePressRejected,
        'Run 1: restored preparation alone does not reopen access before explicit shared input');
    check(run1Restore.openClip === COOPERATIVE_CALIBRATION_CLIPS.machineOperate && run1Restore.reopened,
        'Run 1: the existing shared press genuinely reopens the physical route');
    const run1Return = returnHome(play);
    check(run1Return.returnClip === COOPERATIVE_ACCESS_REVERSAL_CLIPS.trolleyReturn
        && near(run1Return.after.x - run1Return.before.x, COOPERATIVE_ACCESS_RETURN_TRAVEL.x, 1.5)
        && near(run1Return.after.y - run1Return.before.y, COOPERATIVE_ACCESS_RETURN_TRAVEL.y, 1.5),
    'Run 1: trolley physically traverses home through the reopened access');
    check(near(run1Return.after.x, WORKSHOP_READABILITY_POSITIONS.trolleyStart.x, 1.5)
        && near(run1Return.after.y, WORKSHOP_READABILITY_POSITIONS.trolleyStart.y, 1.5),
    `Run 1: Spatial Commit returns the same trolley to truthful near-side coordinates [${run1Return.after.x.toFixed(1)},${run1Return.after.y.toFixed(1)} expected ${WORKSHOP_READABILITY_POSITIONS.trolleyStart.x},${WORKSHOP_READABILITY_POSITIONS.trolleyStart.y}]`);
    check(run1Return.finalMove === id.returnArrive && run1Return.finalPhase === 'complete',
        'Run 1: return arrival retains its accepted semantic Move identity after commit pauses the source');

    // Run 2: reverse cooperative order, same real reversal cycle.
    play = await freshPlay(api, doc, win);
    const run2Entry = establishAccessAndCross(play, 'trolley-first');
    check(run2Entry.orderOkay && run2Entry.open && run2Entry.currentMove === use.crossArrive,
        'Run 2: trolley-first cooperative ordering reaches the same legitimate far-side entry');
    const run2Close = withdrawAndClose(play);
    check(run2Close.closed && requestRejected(play, id.return, 'run-2-closed-return'),
        'Run 2: Mark probe withdrawal closes access and removes return after inverse preparation order');
    const run2Work = finishLocalFarSideWork(play);
    const run2Restore = restoreAndReopen(play);
    const run2Return = returnHome(play);
    check(run2Work.complete && run2Restore.reopened && run2Return.finalMove === id.returnArrive,
        'Run 2: inverse cooperative order completes local work, restoration, reopen and return');
    check(probeIds.every((entityId) => play.world.getEntity(entityId))
        && trolleyIds.every((entityId) => play.world.getEntity(entityId)),
    'Run 2: reversal never replaces the original probe or ordinary trolley identities');

    // Run 3: closure, useful far-side work, blocked return, interrupted
    // restoration and deterministic recovery.
    play = await freshPlay(api, doc, win);
    const run3Entry = establishInterruptedAccessAndCross(play);
    check(run3Entry.preparationInterrupt && run3Entry.preparationResume,
        'Run 3: cooperative preparation interruption preserves the exact paused Mark journey and resumes it');
    check(run3Entry.crossingInterrupt && run3Entry.crossingResume
        && near(run3Entry.committedAtInterrupt.x, run3Entry.presentedAtInterrupt.x, 1.5)
        && near(run3Entry.committedAtInterrupt.y, run3Entry.presentedAtInterrupt.y, 1.5),
    'Run 3: crossing interruption commits current passage truth before the same crossing resumes');
    check(run3Entry.currentMove === use.crossArrive,
        'Run 3: interrupted preparation and crossing still reach one legitimate far-side arrival');
    withdrawAndClose(play);
    const run3ClosedPosition = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    const run3Work = finishLocalFarSideWork(play);
    check(run3Work.complete
        && near(position(play, DOWNSTREAM_PARTICIPANT_CORE_ID).x - run3ClosedPosition.x, approachTravel.x, 1.5)
        && near(position(play, DOWNSTREAM_PARTICIPANT_CORE_ID).y - run3ClosedPosition.y, approachTravel.y, 1.5),
    `Run 3: trolley remains a legitimate local actor and approaches the relay while the route is closed [delta ${(position(play, DOWNSTREAM_PARTICIPANT_CORE_ID).x - run3ClosedPosition.x).toFixed(1)},${(position(play, DOWNSTREAM_PARTICIPANT_CORE_ID).y - run3ClosedPosition.y).toFixed(1)} expected ${approachTravel.x},${approachTravel.y}]`);
    check(!near(run3ClosedPosition.x, position(play, DOWNSTREAM_PARTICIPANT_CORE_ID).x)
        && requestRejected(play, id.return, 'run-3-stale-return'),
        'Run 3: local displacement is truthful but stale crossing history still cannot authorize return');
    const run3Restore = restoreAndReopen(play, { interrupt: true });
    check(run3Restore.paused && !!run3Restore.interruptedAt,
        'Run 3: participant switching interrupts probe restoration at current World truth');
    check(run3Restore.accessUnavailableDuringInterrupt,
        'Run 3: partial restoration cannot falsely reopen access or expose return');
    check(run3Restore.restoredRelation?.carrierId === ALIGNMENT_FIXTURE_LIGHT_ID && run3Restore.reopened,
        'Run 3: the same paused restoration resumes, reseats the probe and explicitly reopens access');
    const run3Return = returnHome(play);
    check(run3Return.finalMove === id.returnArrive,
        'Run 3: interrupted restoration recovers to a deterministic successful return');

    // Run 4: deliberately reject stale return during restoration, then
    // interrupt the return itself and resume the same Motion identity.
    play = await freshPlay(api, doc, win);
    establishAccessAndCross(play, 'trolley-first');
    withdrawAndClose(play);
    finishLocalFarSideWork(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-reversal-probe');
    setProgress(play, 0.38);
    const run4RestoringPosition = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    check(requestRejected(play, id.return, 'run-4-restoring-stale-return'),
        'Run 4: a stale return attempt is rejected during incomplete restoration');
    chooseRole(play, DRAWPLAYER_CORE_ID, 'cooperative-reversal-interrupt');
    finishCurrentPerformance(play);
    check(requestRejected(play, id.return, 'run-4-interrupted-restoration-return')
        && near(position(play, DOWNSTREAM_PARTICIPANT_CORE_ID).x, run4RestoringPosition.x),
    'Run 4: interrupted restoration grants neither return Motion nor World displacement');
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-reversal-probe');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-reversal-probe');
    finishCurrentPerformance(play);
    check(requestRejected(play, id.return, 'run-4-before-press'),
        'Run 4: completed restoration still requires the genuine shared press');
    chooseRole(play, BEAM_MACHINE_ACTUATOR_ID, 'cooperative-reversal-reopen');
    finishCurrentPerformance(play);
    const run4Return = returnHome(play, { interrupt: true });
    check(run4Return.resumed && !!run4Return.interruptedPosition,
        'Run 4: an interrupted return commits current passage truth and resumes the exact paused journey');
    check(run4Return.finalMove === id.returnArrive
        && near(run4Return.after.x, WORKSHOP_READABILITY_POSITIONS.trolleyStart.x, 1.5)
        && near(run4Return.after.y, WORKSHOP_READABILITY_POSITIONS.trolleyStart.y, 1.5),
    `Run 4: interruption recovery returns the same trolley home exactly once [${run4Return.after.x.toFixed(1)},${run4Return.after.y.toFixed(1)}]`);
    tick(play);
    check(play.moveNetwork.currentMoveId === id.returnArrive,
        'completed held Motion cannot overwrite the accepted return-arrival Move after Spatial Commit');

    const sceneEvents = play.scene.getRecentEvents(24);
    check(sceneEvents.some((entry) => entry.event === COOPERATIVE_ACCESS_REVERSAL_EVENTS.withdraw)
        && sceneEvents.some((entry) => entry.event === COOPERATIVE_ACCESS_REVERSAL_EVENTS.withdrawArrive)
        && sceneEvents.some((entry) => entry.event === COOPERATIVE_ACCESS_REVERSAL_EVENTS.restoreInterrupt)
        && sceneEvents.some((entry) => entry.event === COOPERATIVE_ACCESS_REVERSAL_EVENTS.restoreResume)
        && sceneEvents.some((entry) => entry.event === COOPERATIVE_ACCESS_REVERSAL_EVENTS.returnInterrupt)
        && sceneEvents.some((entry) => entry.event === COOPERATIVE_ACCESS_REVERSAL_EVENTS.returnResume),
    'Scene provenance preserves real withdrawal, closure, restoration and return interruption causes');
    check(play.moveNetwork.history.some((entry) => entry.type === 'move.rejected')
        && play.moveInteraction.history.some((entry) => entry.type === 'direct-control.accepted'),
    'Move and direct Interaction provenance retain rejected stale intent and accepted human decisions');
    check(play.spatial.getRecent(24).some((entry) => entry.type === 'spatial.translationFollowEstablished')
        && play.spatial.getRecent(24).some((entry) => entry.type === 'spatial.committed'
            && entry.entities?.some((entity) => trolleyIds.includes(entity.entityId))),
    'Spatial provenance records the real probe relationship and cumulative trolley position truth');
    check(play.moveInteraction.history.length <= 24 && play.moveNetwork.history.length <= 24
        && sceneEvents.length <= 24 && play.spatial.getRecent(99).length <= 24
        && play.manaic.getRecentImpulses(99).length <= 48,
    'Interaction, Move, Scene, Spatial and Manaic histories remain bounded');
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'withdrawal, closure, far-side position, restoration and return never enter authored MapData');

    // The final arrival source has been explicitly committed/paused. A
    // different live Scene-started Motion must still be observable, while old
    // completed holds remain unable to steal the accepted identity.
    play.scene.triggerEvent(COOPERATIVE_ACCESS_REVERSAL_EVENTS.restore, { cause: 'live-external-regression' });
    tick(play);
    check(play.moveNetwork.currentMoveId === id.restore,
        'genuinely live externally triggered Motion remains observable as a Move');

    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'STOP restores the complete reversible creation byte-identically');
    play = await freshPlay(api, doc, win);
    const restartedTrolley = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    check(play.moveNetwork.currentMoveId === 'idle'
        && near(restartedTrolley.x, WORKSHOP_READABILITY_POSITIONS.trolleyStart.x)
        && near(restartedTrolley.y, WORKSHOP_READABILITY_POSITIONS.trolleyStart.y),
    `restart restores authored trolley position and initial finite availability [move ${play.moveNetwork.currentMoveId}; ${restartedTrolley.x.toFixed(1)},${restartedTrolley.y.toFixed(1)}]`);
    check(!play.spatial.inspectRelationship(RECIPROCAL_TOOL_CORE_ID)
        && !play.presentation.getActiveMotion(`${BEAM_MACHINE_BARRIER_ID}--shutter-top`, 'ambient')
        && !play.presentation.getActiveMotion(DOWNSTREAM_TARGET_CORE_ID, 'ambient'),
    'restart retains no stale probe relationship, access or local-work performance');
    check(!play.scene.getRecentEvents(99).some((entry) => Object.values(COOPERATIVE_ACCESS_REVERSAL_EVENTS).includes(entry.event)),
        'restart retains no stale reversal provenance or cooperative runtime state');

    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'repeated PLAY/STOP leaves reversible cooperative authoring exact');

    if (persist) api.saveToLocalStorage();
    else iframe.remove();
    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__cooperativeAccessReversal = { map, frame: iframe };
}

run().catch((error) => {
    failures++;
    lines.push(`[ERROR] ${error.stack ?? error.message}`);
    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
});
