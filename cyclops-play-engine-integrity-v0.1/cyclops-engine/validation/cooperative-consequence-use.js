import {
    createCooperativeConsequenceUseMapData,
    COOPERATIVE_CONSEQUENCE_USE_SCENE_ID,
    COOPERATIVE_CONSEQUENCE_USE_NETWORK_ID,
    COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS,
    COOPERATIVE_CONSEQUENCE_USE_EVENTS,
    COOPERATIVE_CONSEQUENCE_USE_PRESSURE,
} from '../src/content/seed/cooperativeConsequenceUseVignette.js?v=2';
import {
    createCooperativeCalibrationMapData,
    COOPERATIVE_CALIBRATION_EVENTS,
    COOPERATIVE_CALIBRATION_MOVE_IDS,
    COOPERATIVE_CALIBRATION_CLIPS,
} from '../src/content/seed/cooperativeCalibrationVignette.js?v=cooperative-consequence-use-v1-1';
import {
    RECIPROCAL_TOOL_CORE_ID,
    getReciprocalToolPartIds,
} from '../src/content/seed/reciprocalToolServiceVignette.js?v=mark-trolley-probe-handoff-v1-1';
import {
    DRAWPLAYER_CORE_ID,
} from '../src/content/seed/drawplayerMarkIIIWorldVignette.js?v=9';
import {
    ALIGNMENT_FIXTURE_LIGHT_ID,
} from '../src/content/seed/drawplayerTwoHandAlignmentVignette.js?v=direct-control-workshop-v1-1';
import {
    DOWNSTREAM_PARTICIPANT_CORE_ID,
    DOWNSTREAM_TARGET_CORE_ID,
    DOWNSTREAM_TARGET_LENS_ID,
    DOWNSTREAM_CROSS_CLIP,
    DOWNSTREAM_APPROACH_CLIP,
    DOWNSTREAM_WORK_CLIP,
    DOWNSTREAM_WORK_PROFILE_ID,
    DOWNSTREAM_WORK_KIND,
    getDownstreamParticipantPartIds,
    getDownstreamTargetPartIds,
} from '../src/content/seed/installedBeamDownstreamTaskVignette.js?v=cooperative-consequence-use-v1-1';
import {
    BEAM_MACHINE_ACTUATOR_ID,
    BEAM_MACHINE_BARRIER_ID,
    BEAM_MACHINE_ID,
} from '../src/content/seed/installedBeamMachineConsequenceVignette.js?v=installed-beam-downstream-task-v1-1';

const resultEl = document.getElementById('result');
const DOWNSTREAM_TARGET_INTERACTION_ID = getDownstreamTargetPartIds()
    .find((entityId) => entityId.endsWith('--post-left'));
const lines = [];
let checks = 0;
let failures = 0;
const check = (condition, message) => {
    checks++;
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
};
const near = (actual, expected, epsilon = 0.8) => Math.abs(actual - expected) <= epsilon;
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
const frame = (win) => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    win.requestAnimationFrame(finish);
    win.setTimeout(finish, 60);
});

async function bootMap() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?cooperative-consequence-use-validation=${Date.now()}`;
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

function focusEntityWithoutAction(play, entityId) {
    pressEntity(play, entityId, 2);
    play.contextMenu.hide();
    tick(play);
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

function presented(play, entityId) {
    const value = play.spatial.inspect(entityId, { slot: 'transient' }).presentedPosition;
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
    const result = play.moveNetwork.requestMove(moveId, { cause });
    tick(play);
    return !result.accepted && play.moveNetwork.currentMoveId === before;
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

function finishSharedPress(play) {
    chooseRole(play, BEAM_MACHINE_ACTUATOR_ID, 'cooperative-final-operate');
    const started = play.moveNetwork.currentMoveId === COOPERATIVE_CALIBRATION_MOVE_IDS.finalOperate;
    const clip = play.presentation.getActiveMotion(`${BEAM_MACHINE_BARRIER_ID}--shutter-top`, 'ambient')?.clip?.id;
    finishCurrentPerformance(play);
    return started && clip === COOPERATIVE_CALIBRATION_CLIPS.machineOperate;
}

function finishDownstreamUse(play) {
    const id = COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS;
    const before = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-use-trolley-traverse');
    const crossing = play.presentation.getActiveMotion(DOWNSTREAM_PARTICIPANT_CORE_ID, 'transient')?.clip?.id;
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-use-trolley-traverse');
    finishCurrentPerformance(play);
    const crossed = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-use-trolley-traverse');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_TARGET_INTERACTION_ID, 'cooperative-use-far-side-work');
    finishCurrentPerformance(play);
    const approached = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    chooseRole(play, DOWNSTREAM_TARGET_INTERACTION_ID, 'cooperative-use-far-side-work');
    const workClip = play.presentation.getActiveMotion(DOWNSTREAM_TARGET_CORE_ID, 'ambient')?.clip?.id;
    const impulse = play.manaic.getLastImpulse();
    const particles = play.particles.getBudget().activeParticles;
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_TARGET_INTERACTION_ID, 'cooperative-use-far-side-work');
    finishCurrentPerformance(play);
    return { before, crossed, approached, crossing, workClip,
        impulseProfile: impulse?.impulse?.profileId,
        impulseEvent: impulse?.impulse?.sourceEvent?.event,
        particles, currentMove: play.moveNetwork.currentMoveId,
        currentPhase: play.moveNetwork.currentPhase,
        finalMove: play.moveNetwork.currentMoveId === id.workComplete,
        impulse,
    };
}

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const markII = await fetch('../src/content/seed/drawplayer-mark-ii.map.json').then((response) => response.json());
    const parent = createCooperativeCalibrationMapData(markII);
    const map = createCooperativeConsequenceUseMapData(markII);
    const network = map.moveNetworkDefinition;
    const id = COOPERATIVE_CONSEQUENCE_USE_MOVE_IDS;
    const toolIds = getReciprocalToolPartIds();
    const trolleyIds = getDownstreamParticipantPartIds();
    const targetIds = getDownstreamTargetPartIds();
    const terminalValue = (clipId, property) => {
        const clip = map.motionClips.find((entry) => entry.id === clipId);
        const track = clip?.tracks.find((entry) => entry.property === property);
        return track?.keyframes.at(-1)?.value ?? 0;
    };
    const crossTravel = {
        x: terminalValue(DOWNSTREAM_CROSS_CLIP, 'offsetX'),
        y: terminalValue(DOWNSTREAM_CROSS_CLIP, 'offsetY'),
    };
    const approachTravel = {
        x: terminalValue(DOWNSTREAM_APPROACH_CLIP, 'offsetX'),
        y: terminalValue(DOWNSTREAM_APPROACH_CLIP, 'offsetY'),
    };

    check(map.sceneId === COOPERATIVE_CONSEQUENCE_USE_SCENE_ID && network.id === COOPERATIVE_CONSEQUENCE_USE_NETWORK_ID,
        'one Scene and finite Move Network identify the downstream-use creation');
    check(map.entities.length === parent.entities.length && map.compounds.length === parent.compounds.length,
        'the exact cooperative workshop is reused without adding a simplified downstream demo');
    check(map.motionClips.length === parent.motionClips.length && map.sceneDefinition.bindings.length === parent.sceneDefinition.bindings.length,
        'existing Motion and Scene vocabulary supplies the complete continuation without new performance ownership');
    check(toolIds.every((entityId) => map.entities.filter((entry) => entry.id === entityId).length === 1),
        'the exact seated service probe remains one World identity');
    check([...trolleyIds, ...targetIds].every((entityId) => map.entities.filter((entry) => entry.id === entityId).length === 1),
        'the same ordinary trolley and existing far-side relay become the downstream participant and target');
    check(network.moves.length === parent.moveNetworkDefinition.moves.length + 8
        && network.links.length === parent.moveNetworkDefinition.links.length + 10,
    'eight reused Moves and ten explicit links extend the shared consequence into useful work');
    check(network.routes.length === parent.moveNetworkDefinition.routes.length + 4
        && network.directControl.roles.length === parent.moveNetworkDefinition.directControl.roles.length + 3,
    'four complete routes and three direct roles expose the continuation without task UI');
    check(Object.values(COOPERATIVE_CONSEQUENCE_USE_EVENTS).every((event) => parent.sceneDefinition.bindings.some((binding) => binding.event === event)),
        'all eight downstream meanings already belong to the preserved Scene vocabulary');
    check(network.links.some((link) => link.from === COOPERATIVE_CALIBRATION_MOVE_IDS.finalOperate && link.to === id.cross)
        && !network.links.some((link) => ['idle', COOPERATIVE_CALIBRATION_MOVE_IDS.markSeatFirst,
            COOPERATIVE_CALIBRATION_MOVE_IDS.trolleyRegulateFirst].includes(link.from) && link.to === id.cross),
    'only the completed shared press exposes downstream traversal');
    check(network.links.some((link) => link.from === id.cross && link.to === id.crossInterrupt)
        && network.links.some((link) => link.from === id.crossInterrupt && link.to === id.crossResume),
    'existing cancellation/replacement semantics express traversal interruption and exact resume');
    check(network.links.some((link) => link.from === id.crossArrive && link.to === id.approach)
        && network.links.some((link) => link.from === id.approachArrive && link.to === id.work),
    'arrival and approach remain distinct from explicit useful work');
    check(Object.values(COOPERATIVE_CONSEQUENCE_USE_PRESSURE).every((value) => typeof value === 'string')
        && COOPERATIVE_CONSEQUENCE_USE_PRESSURE.finiteCooperativeConsequenceUse.startsWith('SUFFICIENT')
        && COOPERATIVE_CONSEQUENCE_USE_PRESSURE.directRoleRouteAuthoringSeam.startsWith('NOT EARNED'),
    'finite consequence use remains sufficient while dense source authoring stays recorded pressure');
    check(!map.entities.some((entry) => entry.components?.cooperation || entry.components?.task
        || entry.components?.objective || entry.components?.condition || entry.components?.predicate
        || entry.components?.capability || entry.components?.navigation || entry.components?.persistentAccess
        || entry.components?.ai || entry.components?.scheduler),
    'no co-op task, condition, objective, capability, navigation, persistence, AI or scheduler truth was added');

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
        `downstream-use authoring survives save/reload byte-identically [${authoredBytes.length} bytes]`);

    // Run 1: Mark first, trolley second, press, opened route, useful work.
    let play = await freshPlay(api, doc, win);
    check(requestRejected(play, id.cross, 'run-1-neither-cross') && requestRejected(play, id.work, 'run-1-neither-work'),
        'Run 1: neither-ready rejects both access and downstream work');
    check(finishMarkContribution(play, 'First'),
        'Run 1: Mark III first establishes the genuine probe-to-fixture contribution');
    check(requestRejected(play, id.cross, 'run-1-mark-only'),
        'Run 1: Mark-only preparation cannot expose downstream access');
    check(finishTrolleyContribution(play, 'AfterMark'),
        'Run 1: trolley independently completes the remote regulator contribution');
    check(requestRejected(play, id.cross, 'run-1-both-before-press'),
        'Run 1: both-ready still requires the explicit shared press operation');
    check(finishSharedPress(play) && available(play, id.cross),
        'Run 1: explicit existing press operation opens the only legitimate downstream continuation');
    const run1 = finishDownstreamUse(play);
    check(run1.crossing === DOWNSTREAM_CROSS_CLIP
        && near(run1.crossed.x - run1.before.x, crossTravel.x, 1.5)
        && near(run1.crossed.y - run1.before.y, crossTravel.y, 1.5),
    'Run 1: ordinary trolley physically traverses the cooperatively opened access');
    check(near(run1.approached.x - run1.crossed.x, approachTravel.x, 1.5)
        && near(run1.approached.y - run1.crossed.y, approachTravel.y, 1.5),
    'Run 1: traversal and relay approach finish at truthful cumulative World coordinates');
    check(run1.workClip === DOWNSTREAM_WORK_CLIP && run1.finalMove,
        'Run 1: explicit existing relay calibration completes as concrete downstream work');
    check(run1.impulse?.impulse.profileId === DOWNSTREAM_WORK_PROFILE_ID
        && run1.impulse?.impulse.sourceEvent.event === COOPERATIVE_CONSEQUENCE_USE_EVENTS.work,
    'Run 1: Manaic provenance names the genuine downstream action rather than a co-op completion flag');
    check(run1.particles > 0,
        'Run 1: the existing downstream particle response participates through its ordinary owner');

    // Run 2: trolley first, Mark second, then the same downstream result.
    play = await freshPlay(api, doc, win);
    const run2TrolleyIdentities = trolleyIds.map((entityId) => play.world.getEntity(entityId));
    const run2TargetIdentities = targetIds.map((entityId) => play.world.getEntity(entityId));
    check(finishTrolleyContribution(play, 'First'),
        'Run 2: trolley may establish its remote contribution first');
    check(requestRejected(play, id.cross, 'run-2-trolley-only'),
        'Run 2: trolley-only preparation cannot expose its own downstream route');
    check(finishMarkContribution(play, 'AfterTrolley') && finishSharedPress(play),
        'Run 2: later Mark preparation and explicit press produce the same open access');
    const run2 = finishDownstreamUse(play);
    check(run2.finalMove && run2.workClip === DOWNSTREAM_WORK_CLIP,
        'Run 2: inverse contribution ordering reaches the same useful downstream work');
    check(run2TrolleyIdentities.every((entity, index) => play.world.getEntity(trolleyIds[index]) === entity)
        && run2TargetIdentities.every((entity, index) => play.world.getEntity(targetIds[index]) === entity),
    'Run 2: participant and target identities survive the complete chain without replacement');

    // Run 3: interrupt Mark contribution, recover, then interrupt the opened traversal.
    play = await freshPlay(api, doc, win);
    chooseRole(play, DRAWPLAYER_CORE_ID, 'cooperative-mark-travel');
    setProgress(play, 0.42);
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-trolley-travel')
        === COOPERATIVE_CALIBRATION_MOVE_IDS.trolleyTravelDuringMark,
    'Run 3: switching participants interrupts Mark III before its contribution completes');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_TARGET_LENS_ID, 'cooperative-zone-b-regulate');
    finishCurrentPerformance(play);
    check(requestRejected(play, id.cross, 'run-3-partial'),
        'Run 3: completed trolley work plus interrupted Mark travel still grants no access');
    chooseRole(play, DRAWPLAYER_CORE_ID, 'cooperative-mark-travel');
    finishCurrentPerformance(play);
    chooseRole(play, ALIGNMENT_FIXTURE_LIGHT_ID, 'cooperative-zone-a-prepare');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-probe-acquire');
    finishCurrentPerformance(play);
    chooseRole(play, RECIPROCAL_TOOL_CORE_ID, 'cooperative-probe-seat');
    finishCurrentPerformance(play);
    check(finishSharedPress(play),
        'Run 3: explicit resumed Mark work recovers the shared consequence');
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-use-trolley-traverse');
    setProgress(play, 0.46);
    const interruptedPresented = presented(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    check(chooseRole(play, DRAWPLAYER_CORE_ID, 'cooperative-use-mark-interrupt') === id.crossInterrupt,
        'Run 3: direct participant switching interrupts the active downstream traversal');
    check(near(position(play, DOWNSTREAM_PARTICIPANT_CORE_ID).x, interruptedPresented.x, 1.5)
        && near(position(play, DOWNSTREAM_PARTICIPANT_CORE_ID).y, interruptedPresented.y, 1.5),
    'Run 3: interruption commits the trolley at current passage truth without granting arrival');
    check(requestRejected(play, id.work, 'run-3-interrupted-work'),
        'Run 3: interrupted passage cannot falsely expose downstream work');
    finishCurrentPerformance(play);
    check(chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-use-trolley-traverse') === id.crossResume,
        'Run 3: returning control to the same trolley resumes the exact paused journey');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-use-trolley-traverse');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_PARTICIPANT_CORE_ID, 'cooperative-use-trolley-traverse');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_TARGET_INTERACTION_ID, 'cooperative-use-far-side-work');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_TARGET_INTERACTION_ID, 'cooperative-use-far-side-work');
    finishCurrentPerformance(play);
    chooseRole(play, DOWNSTREAM_TARGET_INTERACTION_ID, 'cooperative-use-far-side-work');
    finishCurrentPerformance(play);
    check(play.moveNetwork.currentMoveId === id.workComplete,
        'Run 3: interrupted contribution and interrupted traversal both recover to useful work');

    // Run 4: all partial states reject, focus alone changes nothing, then recover.
    play = await freshPlay(api, doc, win);
    const neither = play.moveNetwork.currentMoveId;
    focusEntityWithoutAction(play, DRAWPLAYER_CORE_ID);
    focusEntityWithoutAction(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    focusEntityWithoutAction(play, DOWNSTREAM_TARGET_INTERACTION_ID);
    check(play.moveNetwork.currentMoveId === neither,
        'Run 4: participant and target focus alone changes no work or world truth');
    check(requestRejected(play, id.cross, 'run-4-neither') && requestRejected(play, id.work, 'run-4-neither-work'),
        'Run 4: neither-ready rejects passage and target use');
    const run4RejectedIntentRecorded = play.moveNetwork.history.some((entry) => entry.type === 'move.rejected');
    finishMarkContribution(play, 'First');
    check(requestRejected(play, id.cross, 'run-4-mark-only'),
        'Run 4: Mark-only rejects passage');
    play = await freshPlay(api, doc, win);
    finishTrolleyContribution(play, 'First');
    check(requestRejected(play, id.cross, 'run-4-trolley-only'),
        'Run 4: trolley-only rejects passage');
    finishMarkContribution(play, 'AfterTrolley');
    finishSharedPress(play);
    const run4 = finishDownstreamUse(play);
    check(run4.finalMove,
        'Run 4: all rejected partial situations recover through genuine cooperation into useful work');

    const sceneEvents = play.scene.getRecentEvents(24);
    check(sceneEvents.some((entry) => entry.event === COOPERATIVE_CALIBRATION_EVENTS.trolleyRegulateFirst)
        && sceneEvents.some((entry) => entry.event === COOPERATIVE_CALIBRATION_EVENTS.markSeatAfterTrolley)
        && sceneEvents.some((entry) => entry.event === COOPERATIVE_CALIBRATION_EVENTS.finalOperate)
        && sceneEvents.some((entry) => entry.event === COOPERATIVE_CONSEQUENCE_USE_EVENTS.cross)
        && sceneEvents.some((entry) => entry.event === COOPERATIVE_CONSEQUENCE_USE_EVENTS.work),
    'Scene provenance preserves two contributions, shared operation, traversal and downstream work');
    check(run4RejectedIntentRecorded
        && play.moveInteraction.history.some((entry) => entry.type === 'direct-control.accepted'),
    'Move and direct Interaction provenance retain rejected and accepted human intent');
    check(play.spatial.getRecent(24).some((entry) => entry.type === 'spatial.committed'
        && entry.entities?.some((entity) => trolleyIds.includes(entity.entityId))),
    'Spatial provenance records cumulative ordinary trolley traversal truth');
    check(play.moveInteraction.history.length <= 24 && play.moveNetwork.history.length <= 24
        && sceneEvents.length <= 24 && play.spatial.getRecent(99).length <= 24
        && play.manaic.getRecentImpulses(99).length <= 48,
    'Interaction, Move, Scene, Spatial and Manaic histories remain bounded');
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'readiness, open access, traversal and useful work never enter authored MapData');

    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'STOP restores the complete downstream-use creation byte-identically');
    play = await freshPlay(api, doc, win);
    const restartEvents = play.scene.getRecentEvents(99);
    const authoredTrolley = map.entities.find((entry) => entry.id === DOWNSTREAM_PARTICIPANT_CORE_ID).position;
    const restartedTrolley = position(play, DOWNSTREAM_PARTICIPANT_CORE_ID);
    check(play.moveNetwork.currentMoveId === 'idle'
        && near(restartedTrolley.x, authoredTrolley.x) && near(restartedTrolley.y, authoredTrolley.y)
        && !restartEvents.some((entry) => Object.values(COOPERATIVE_CONSEQUENCE_USE_EVENTS).includes(entry.event)),
    'restart restores the authored trolley position with no stale access or downstream performance');
    check(!play.presentation.getActiveMotion(DOWNSTREAM_TARGET_CORE_ID, 'ambient')
        && !play.presentation.getActiveMotion(`${BEAM_MACHINE_BARRIER_ID}--shutter-top`, 'ambient'),
    'restart leaves target and barrier free of stale runtime expression');
    check(toolIds.every((entityId) => play.world.getEntity(entityId)),
        'restart retains the exact ordinary probe and all authored world identities');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'repeated PLAY/STOP leaves downstream-use authoring exact');

    if (persist) api.saveToLocalStorage();
    else iframe.remove();
    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__cooperativeConsequenceUse = { map, frame: iframe };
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
