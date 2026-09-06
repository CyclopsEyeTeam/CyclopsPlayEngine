import {
    DRAWPLAYER_MARK_III_SCENE_ID,
    DRAWPLAYER_MARK_III_MOVE_NETWORK_ID,
    DRAWPLAYER_MARK_III_ROUTE_ID,
    DRAWPLAYER_COMPOUND_ID,
    DRAWPLAYER_CORE_ID,
    DRAWPLAYER_RIGHT_HAND_ID,
    MARK_III_START_ANCHOR,
    MARK_III_GATE_APPROACH,
    MARK_III_GATE_FAR,
    MARK_III_SAMPLE_POSITION,
    MARK_III_NEAR_GATE,
    MARK_III_RECEIVER_POSITION,
    MARK_III_SETTLE_POSITION,
    MARK_III_APPROACH_MOVE_ID,
    MARK_III_APPROACH_INTERRUPT_MOVE_ID,
    MARK_III_APPROACH_RESUME_MOVE_ID,
    MARK_III_APPROACH_ARRIVE_EVENT,
    MARK_III_CROSS_MOVE_ID,
    MARK_III_CROSS_INTERRUPT_MOVE_ID,
    MARK_III_CROSS_RESUME_MOVE_ID,
    MARK_III_CROSS_ARRIVE_EVENT,
    MARK_III_FAR_APPROACH_MOVE_ID,
    MARK_III_FAR_APPROACH_ARRIVE_EVENT,
    MARK_III_PICKUP_MOVE_ID,
    MARK_III_PICKUP_INTERRUPT_MOVE_ID,
    MARK_III_PICKUP_RESUME_MOVE_ID,
    MARK_III_PICKUP_ARRIVE_EVENT,
    MARK_III_CARRY_GATE_MOVE_ID,
    MARK_III_CARRY_INTERRUPT_MOVE_ID,
    MARK_III_CARRY_RESUME_MOVE_ID,
    MARK_III_CARRY_ARRIVE_EVENT,
    MARK_III_RETURN_MOVE_ID,
    MARK_III_RETURN_INTERRUPT_MOVE_ID,
    MARK_III_RETURN_RESUME_MOVE_ID,
    MARK_III_RETURN_ARRIVE_EVENT,
    MARK_III_RECEIVER_APPROACH_MOVE_ID,
    MARK_III_RECEIVER_ARRIVE_EVENT,
    MARK_III_WALK_AWAY_MOVE_ID,
    MARK_III_WALK_AWAY_ARRIVE_EVENT,
    createDrawPlayerMarkIIIWorldMapData,
    getDrawPlayerMarkIIIPartIds,
    getDrawPlayerMarkIIITravelClipIds,
} from '../src/content/seed/drawplayerMarkIIIWorldVignette.js?v=9';
import {
    CALIBRATED_SAMPLE_ID,
    CALIBRATED_SAMPLE_CORE_ID,
    SAMPLE_RELEASE_MOVE_ID,
    SAMPLE_HANDOFF_EVENT,
    SAMPLE_HANDOFF_MOVE_ID,
    SAMPLE_RECEIVER_LIGHT_ID,
    SAMPLE_RECEIVER_SURFACE_ID,
    getCalibratedSamplePartIds,
} from '../src/content/seed/calibratedSampleReturnVignette.js?v=calibrated-sample-return-v1-3';
import {
    GATE_CARGO_POSITION_MOVE_ID,
    GATE_INSTALL_MOVE_ID,
    GATE_REMOVE_MOVE_ID,
    GATE_CARGO_REPOSITION_MOVE_ID,
    GATE_REINSTALL_MOVE_ID,
    CARGO_REPOSITION_ARRIVE_EVENT,
    MACHINE_REINSTALL_ARRIVE_EVENT,
    getOpenGateTravellerPartIds,
} from '../src/content/seed/openGateTraversalVignette.js?v=open-gate-traversal-v1-1';
import {
    CARGO_POSITION_ARRIVE_EVENT,
    MACHINE_ACTIVATION_ARRIVE_EVENT,
    MACHINE_REMOVE_ARRIVE_EVENT,
    getInstallationGateMovingPartIds,
    getInstallationMachinePartIds,
} from '../src/content/seed/processedCargoInstallationVignette.js?v=processed-cargo-installation-v1-1';
import {
    FAR_SIDE_SERVICE_TARGET_ID,
    FAR_SIDE_SERVICE_EVENT,
    FAR_SIDE_SERVICE_MOVE_ID,
    FAR_SIDE_SERVICE_INTERRUPT_MOVE_ID,
    FAR_SIDE_SERVICE_RESUME_MOVE_ID,
    getFarSideServiceActuatorPartIds,
} from '../src/content/seed/farSideMaintenanceVignette.js?v=far-side-maintenance-v1-3';
import { WORKSHOP_CARGO_ID, getWorkshopCargoPartIds } from '../src/content/seed/workshopHoistVignette.js?v=workshop-hoist-v1-1';
import { THIRD_DESTINATION_POSITION } from '../src/content/seed/outflowThirdMechanismVignette.js?v=outflow-third-mechanism-v1-1';

const resultEl = document.getElementById('result');
const lines = [];
let checks = 0;
let failures = 0;
const check = (condition, message) => {
    checks++;
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
};
const closeEnough = (a, b, epsilon = 1) => Math.abs(a - b) <= epsilon;
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
const frame = (win) => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    win.requestAnimationFrame(finish);
    win.setTimeout(finish, 60);
});

async function bootMap() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?drawplayer-mark-iii-validation=${Date.now()}`;
    document.body.appendChild(iframe);
    await new Promise((resolve, reject) => {
        iframe.addEventListener('load', resolve, { once: true });
        setTimeout(() => reject(new Error('Cyclops Map did not load')), 6000);
    });
    for (let i = 0; i < 120 && !iframe.contentWindow.__cyclopsMap; i++) await delay(iframe.contentWindow, 20);
    return iframe;
}

function change(control, value) {
    control.value = String(value);
    control.dispatchEvent(new Event('change', { bubbles: true }));
    control.blur();
}

function startPlay(doc) { doc.querySelector('#map-header .cyclops-map-btn--play').click(); }
function stopPlay(doc) { doc.querySelector('#map-header .cyclops-map-btn--stop').click(); }
function trigger(play, event) {
    play.scene.update(play.canvas.ownerDocument.defaultView.performance.now());
    return play.scene.triggerEvent(event, { intensity: 1, cause: 'mark-iii-validation' });
}

function setSlotTime(play, entityIds, elapsedMs, slot = 'transient') {
    const now = play.canvas.ownerDocument.defaultView.performance.now();
    for (const id of entityIds) {
        const entry = play.presentation._motion.get(id)?.[slot];
        if (entry) {
            entry.startedAt = now - elapsedMs;
            entry.pausedAtMs = null;
        }
    }
    play.spatial.update(now);
    play.presentation.update(now);
    play.manaic.update(now);
    play.light.update(now);
    play.reflection.update(now);
    play.scene.update(now);
    play.moveNetwork?.update();
    return now;
}

const request = (play, moveId) => play.moveNetwork.requestMove(moveId, { cause: 'mark-iii-task' });
const position = (world, id) => ({ ...world.getEntity(id).position });

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const markII = await fetch('../src/content/seed/drawplayer-mark-ii.map.json').then((response) => response.json());
    const markIIBytes = JSON.stringify(markII);
    const map = createDrawPlayerMarkIIIWorldMapData(markII);
    const bodyIds = getDrawPlayerMarkIIIPartIds(markII);
    const sampleIds = getCalibratedSamplePartIds();
    const cargoIds = getWorkshopCargoPartIds();
    const gateIds = getInstallationGateMovingPartIds();
    const machineIds = getInstallationMachinePartIds();
    const relayIds = getFarSideServiceActuatorPartIds();
    const route = map.moveNetworkDefinition.routes.find((entry) => entry.id === DRAWPLAYER_MARK_III_ROUTE_ID);
    const body = map.compounds.find((entry) => entry.id === DRAWPLAYER_COMPOUND_ID);
    window.__drawplayerMarkIII = { map, frame: null };

    check(JSON.stringify(markII) === markIIBytes && map !== markII,
        'Mark III evolves canonical Mark II without mutating its authoritative MapData');
    check(map.sceneId === DRAWPLAYER_MARK_III_SCENE_ID
        && map.moveNetworkDefinition.id === DRAWPLAYER_MARK_III_MOVE_NETWORK_ID,
    'one portable Mark III MapData document owns the creation Scene and authored movement availability');
    check(body?.childIds.length === 18 && body.childIds.every((id) => bodyIds.includes(id)),
        'the exact existing 18-part Mark II mechanical body becomes Mark III without replacement parts');
    check(body.anchor.x === MARK_III_START_ANCHOR.x && body.anchor.y === MARK_III_START_ANCHOR.y,
        'the same body composition is placed as one ordinary Compound in the systemic workshop');
    check(map.compounds.some((entry) => entry.id === CALIBRATED_SAMPLE_ID)
        && map.compounds.some((entry) => entry.id === FAR_SIDE_SERVICE_TARGET_ID)
        && map.compounds.some((entry) => entry.id === WORKSHOP_CARGO_ID),
    'Mark III shares the real calibrated sample, relay and processed-cargo world rather than copies');
    check(map.compounds.find((entry) => entry.id === WORKSHOP_CARGO_ID)?.anchor.x === THIRD_DESTINATION_POSITION.x
        && map.compounds.find((entry) => entry.id === WORKSHOP_CARGO_ID)?.anchor.y === THIRD_DESTINATION_POSITION.y,
    'the authored workshop begins with the same processed cargo staged for the existing gate controller');
    check(getDrawPlayerMarkIIITravelClipIds().length === 35
        && getDrawPlayerMarkIIITravelClipIds().every((id) => map.motionClips.some((clip) => clip.id === id)),
    'seven task journeys are authored as five body-group Motion performances, not controller movement');
    check(['idle', 'walk-forward', 'walk-backward', 'turn-left', 'turn-right', 'stop', 'reach', 'crouch', 'attention']
        .every((id) => map.moveNetworkDefinition.moves.some((move) => move.id === id)),
    'Mark III preserves the established Mark II movement vocabulary alongside task-required Moves');
    check(route?.moveIds.includes(MARK_III_PICKUP_MOVE_ID)
        && route?.moveIds.includes(SAMPLE_HANDOFF_MOVE_ID)
        && route?.moveIds.at(-1) === 'idle',
    'the saved manual route describes idle → access → work → carry → handoff → settle without autoplay');
    check(map.moveNetworkDefinition.subject.compoundId === DRAWPLAYER_COMPOUND_ID,
        'Move Network v1 identifies the existing body Compound as subject and owns availability only');
    check(!map.moveNetworkDefinition.links.some((link) => link.from === MARK_III_APPROACH_MOVE_ID && link.to === MARK_III_CROSS_MOVE_ID),
        'closed-gate approach has no character-specific bypass link to crossing');
    const pickupBinding = map.sceneDefinition.bindings.find((binding) => binding.event === 'drawplayer.mark-iii.sample-pickup');
    check(pickupBinding?.responses.some((response) => response.system === 'spatial'
        && response.effect === 'establish-translation-follow'
        && response.carrierId === DRAWPLAYER_RIGHT_HAND_ID
        && response.slot === 'transient'),
    'the existing genuine right-hand entity is the sample carrier through ordinary translation-follow');
    check(map.sceneDefinition.bindings.find((binding) => binding.event === FAR_SIDE_SERVICE_EVENT)?.responses.some((response) =>
        response.system === 'manaic'),
    'explicit character work preserves the existing Scene → Manaic → ordinary receiver path');
    const sourceText = await fetch('../src/content/seed/drawplayerMarkIIIWorldVignette.js').then((response) => response.text());
    check(!/class\s+(?:Character|Inventory|Equipment|Grip|Socket|Task)|CharacterSystem|InventorySystem|EquipmentSystem|IKSystem|MoveNetworkV2/.test(sourceText),
        'the creation adds no character, inventory, grip, socket, IK, task or Move Network v2 subsystem');

    const iframe = await bootMap();
    window.__drawplayerMarkIII.frame = iframe;
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    const api = win.__cyclopsMap;
    api.loadMap(structuredClone(map));
    await frame(win);
    let world = api.getWorld();
    check(bodyIds.every((id) => world.getEntity(id)) && sampleIds.every((id) => world.getEntity(id)),
        'real Map load rebuilds every Mark II body part and the one real calibrated sample');

    api.select(DRAWPLAYER_CORE_ID);
    check(api.getSelectedCompound()?.id === DRAWPLAYER_COMPOUND_ID
        && doc.querySelector('.cyclops-map-inspector').textContent.includes('Surface'),
    'the character selects as one composition while its core remains an ordinary inspectable Surface entity');
    const authoredCoreX = world.getEntity(DRAWPLAYER_CORE_ID).position.x;
    const positionControl = doc.querySelector('.cyclops-map-inspector input[type="number"]');
    change(positionControl, authoredCoreX + 4);
    check(bodyIds.every((id) => closeEnough(world.getEntity(id).position.x,
        map.entities.find((entity) => entity.id === id).position.x + 4, 0.01)) && api.history.undo(),
    'the existing Map command moves Mark III as one authored object and participates in undo');
    check(api.history.redo() && api.history.undo()
        && closeEnough(world.getEntity(DRAWPLAYER_CORE_ID).position.x, authoredCoreX, 0.01),
    'Mark III whole-body translation redoes and returns to canonical workshop placement');
    api.select(DRAWPLAYER_RIGHT_HAND_ID);
    const handSelected = api.selectedId === DRAWPLAYER_RIGHT_HAND_ID;
    api.select('drawplayer-mark-i-right-upper-arm-1');
    const armSelected = api.selectedId === 'drawplayer-mark-i-right-upper-arm-1';
    api.select(CALIBRATED_SAMPLE_CORE_ID);
    const sampleSelected = api.getSelectedCompound()?.id === CALIBRATED_SAMPLE_ID;
    api.select(`${FAR_SIDE_SERVICE_TARGET_ID}--core`);
    check(handSelected && armSelected && sampleSelected && api.getSelectedCompound()?.id === FAR_SIDE_SERVICE_TARGET_ID,
        'character, genuine hand, arm, sample and world target all remain directly selectable in the existing editor');

    const authoredBytes = JSON.stringify(api.serializeCurrent());
    api.loadMap(JSON.parse(authoredBytes));
    world = api.getWorld();
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'Mark III Scene, Motion, Move Network, world content and exact body/sample identities reload byte-identically');
    check(doc.querySelector(`[data-move-route-sequence="${DRAWPLAYER_MARK_III_ROUTE_ID}"]`)?.value.includes(MARK_III_RETURN_MOVE_ID),
        'the actual Choreography Web exposes the Mark III task as saved Move-ID guidance only');

    const beforePlay = JSON.stringify(api.serializeCurrent());
    startPlay(doc);
    await frame(win);
    let play = api.playMode;
    let network = play.moveNetwork;
    check(network.currentMoveId === 'idle' && play.spatial.getActiveTranslationFollows().length === 0,
        'PLAY begins at Mark II IDLE with no stale sample relationship');

    const closedStart = position(play.world, DRAWPLAYER_CORE_ID);
    const closedCross = request(play, MARK_III_CROSS_MOVE_ID);
    check(!closedCross.accepted && closedCross.reason === 'not-linked'
        && position(play.world, DRAWPLAYER_CORE_ID).x === closedStart.x
        && !play.presentation.getActiveMotion(DRAWPLAYER_CORE_ID, 'transient')?.clip.id.includes('cross-gate'),
    'closed gate rejects character crossing without Motion or World displacement');

    check(request(play, MARK_III_APPROACH_MOVE_ID).accepted,
        'the finite task legitimately begins with the authored gate approach Move');
    const midApproachAt = setSlotTime(play, bodyIds, 470);
    const midApproach = play.spatial.inspect(DRAWPLAYER_CORE_ID, { slot: 'transient', nowMs: midApproachAt });
    check(midApproach.worldPosition.x === closedStart.x
        && midApproach.presentedPosition.x > closedStart.x,
    'approach keeps authored/current World truth distinct from presented locomotion');
    const approachInterrupt = request(play, MARK_III_APPROACH_INTERRUPT_MOVE_ID);
    const approachCommitted = play.spatial.inspect(DRAWPLAYER_CORE_ID, { slot: 'transient' });
    check(approachInterrupt.accepted && approachCommitted.paused
        && approachCommitted.worldPosition.x > closedStart.x
        && closeEnough(approachCommitted.presentationOffset.x, 0),
    'approach interruption commits current body translation and pauses the existing playhead');
    check(request(play, MARK_III_APPROACH_RESUME_MOVE_ID).accepted,
        'approach resumes the same paused Motion from current runtime World truth');
    setSlotTime(play, bodyIds, 1320);
    trigger(play, MARK_III_APPROACH_ARRIVE_EVENT);
    check(closeEnough(position(play.world, DRAWPLAYER_CORE_ID).x, MARK_III_GATE_APPROACH.x)
        && closeEnough(play.world.compounds.find((entry) => entry.id === DRAWPLAYER_COMPOUND_ID).anchor.x, MARK_III_GATE_APPROACH.x),
    'cumulative Spatial Commit advances both ordinary body positions and Compound anchor to the gate');

    check(!request(play, MARK_III_CROSS_MOVE_ID).accepted,
        'arrival at a closed gate remains distinct from permission to cross');
    check(request(play, GATE_CARGO_POSITION_MOVE_ID).accepted,
        'Mark III participates through the same existing cargo-position availability used by the trolley proof');
    setSlotTime(play, cargoIds, 1120);
    trigger(play, CARGO_POSITION_ARRIVE_EVENT);
    check(!request(play, MARK_III_CROSS_MOVE_ID).accepted,
        'cargo alignment alone still does not grant character passage');
    check(request(play, GATE_INSTALL_MOVE_ID).accepted,
        'explicit existing machine installation is the only authored path that opens access');
    setSlotTime(play, [...gateIds, ...machineIds], 1320, 'ambient');
    trigger(play, MACHINE_ACTIVATION_ARRIVE_EVENT);
    check(request(play, MARK_III_CROSS_MOVE_ID).accepted,
        'the same real gate-open completion makes Mark III crossing legitimately available');

    const crossMidAt = setSlotTime(play, bodyIds, 520);
    const crossMid = play.spatial.inspect(DRAWPLAYER_CORE_ID, { slot: 'transient', nowMs: crossMidAt });
    const crossInterrupt = request(play, MARK_III_CROSS_INTERRUPT_MOVE_ID);
    check(crossInterrupt.accepted && play.spatial.inspect(DRAWPLAYER_CORE_ID, { slot: 'transient' }).worldPosition.x > MARK_III_GATE_APPROACH.x
        && closeEnough(play.spatial.inspect(DRAWPLAYER_CORE_ID, { slot: 'transient' }).presentedPosition.x, crossMid.presentedPosition.x, 1.2),
    'gate-cross interruption uses the same current-pixel-preserving Spatial Commit as ordinary travel');
    check(request(play, MARK_III_CROSS_RESUME_MOVE_ID).accepted,
        'gate-cross resume continues the same playhead rather than starting a character-only path');
    setSlotTime(play, bodyIds, 1180);
    trigger(play, MARK_III_CROSS_ARRIVE_EVENT);
    check(closeEnough(position(play.world, DRAWPLAYER_CORE_ID).x, MARK_III_GATE_FAR.x),
        'Mark III becomes ordinary far-side World truth after cumulative crossing commits');

    check(request(play, GATE_REMOVE_MOVE_ID).accepted,
        'the shared world may close the gate behind Mark III through the existing cargo-removal Move');
    setSlotTime(play, [...cargoIds, ...gateIds, ...machineIds], 1320, 'transient');
    setSlotTime(play, [...gateIds, ...machineIds], 1320, 'ambient');
    trigger(play, MACHINE_REMOVE_ARRIVE_EVENT);
    check(request(play, MARK_III_FAR_APPROACH_MOVE_ID).accepted,
        'with far-side access established, the authored relay approach becomes available');
    setSlotTime(play, bodyIds, 820);
    trigger(play, MARK_III_FAR_APPROACH_ARRIVE_EVENT);
    check(closeEnough(position(play.world, DRAWPLAYER_CORE_ID).x, MARK_III_SAMPLE_POSITION.x)
        && closeEnough(position(play.world, DRAWPLAYER_RIGHT_HAND_ID).x, position(play.world, CALIBRATED_SAMPLE_CORE_ID).x, 1.1),
    'the body arrives with its real right hand at the existing sample work position');

    const service = request(play, FAR_SIDE_SERVICE_MOVE_ID);
    const impulse = play.manaic.getLastImpulse();
    check(service.accepted && impulse?.impulse?.sourceEvent?.event === FAR_SIDE_SERVICE_EVENT,
        'explicit character service conducts the existing relay Motion and Scene → Manaic consequence');
    check(play.presentation.getActiveMotion(DRAWPLAYER_RIGHT_HAND_ID, 'transient')?.clip.id === 'drawplayer-mark-i-reach-right-hand',
        'far-side work reads as the existing Mark II reach vocabulary, not proximity automation');
    const serviceInterrupt = request(play, FAR_SIDE_SERVICE_INTERRUPT_MOVE_ID);
    check(serviceInterrupt.accepted && request(play, FAR_SIDE_SERVICE_RESUME_MOVE_ID).accepted,
        'the ordinary relay interruption/resume path remains valid during character participation');
    setSlotTime(play, relayIds, 1260, 'ambient');
    // The authored relay work is longer than Mark II's reach. Accelerating
    // both clocks preserves the real performance ordering before completion.
    setSlotTime(play, bodyIds, 1100);
    check(request(play, SAMPLE_RELEASE_MOVE_ID).accepted,
        'completed explicit work releases the existing stable sample identity');
    setSlotTime(play, sampleIds, 540, 'ambient');

    check(!request(play, SAMPLE_HANDOFF_MOVE_ID).accepted,
        'sample presence does not permit premature handoff before explicit pickup and return');
    const pickup = request(play, MARK_III_PICKUP_MOVE_ID);
    const pickupAt = setSlotTime(play, [...bodyIds, ...sampleIds], 260);
    play.spatial.update(pickupAt);
    let relationships = play.spatial.getActiveTranslationFollows();
    const heldAtPickup = play.presentation.getSpatialTranslation(CALIBRATED_SAMPLE_CORE_ID);
    check(pickup.accepted && relationships.length === sampleIds.length
        && relationships.every((entry) => entry.carrierId === DRAWPLAYER_RIGHT_HAND_ID),
    'explicit pickup gives all three existing sample entities one transient relationship to the genuine hand');
    check(Math.abs(heldAtPickup?.x ?? 0) > 1 || Math.abs(heldAtPickup?.y ?? 0) > 1,
        'translation-follow tracks the articulated right-hand pickup motion instead of leaving the sample floating');
    const interruptedPickup = request(play, MARK_III_PICKUP_INTERRUPT_MOVE_ID);
    check(interruptedPickup.accepted && play.spatial.getActiveTranslationFollows().length === 0,
        'interrupting pickup deterministically releases the relation after preserving visible sample position');
    const resumedPickup = request(play, MARK_III_PICKUP_RESUME_MOVE_ID);
    check(resumedPickup.accepted && play.spatial.getActiveTranslationFollows().length === sampleIds.length,
        'pickup resume explicitly re-establishes the same general relation with the same sample ids');
    setSlotTime(play, [...bodyIds, ...sampleIds], 1080);
    trigger(play, MARK_III_PICKUP_ARRIVE_EVENT);

    const sampleIdentity = sampleIds.map((id) => play.world.getEntity(id));
    check(request(play, 'turn-right').accepted,
        'the existing Mark II turn remains available with the object in hand');
    const turnAt = setSlotTime(play, bodyIds, 360);
    play.spatial.update(turnAt);
    const turnRelation = play.spatial.getActiveTranslationFollows().find((entry) => entry.followerId === CALIBRATED_SAMPLE_CORE_ID);
    check(turnRelation && (Math.abs(turnRelation.translation.x) > 0.1 || Math.abs(turnRelation.translation.y) > 0.1),
        'while turning, translation-follow continues to sample the real hand Motion without rotation inheritance');
    setSlotTime(play, bodyIds, 820);
    check(request(play, 'attention').accepted,
        'ATTENTION remains a selective existing body performance while carrying');
    setSlotTime(play, bodyIds, 1060);
    check(request(play, 'crouch').accepted,
        'the existing CROUCH vocabulary remains expressible with the sample held');
    const crouchAt = setSlotTime(play, bodyIds, 610);
    play.spatial.update(crouchAt);
    check(play.spatial.getActiveTranslationFollows().every((entry) => entry.carrierId === DRAWPLAYER_RIGHT_HAND_ID),
        'crouch/reach presentation retains the ordinary body-part carrier relationship');
    setSlotTime(play, bodyIds, 1060);

    check(request(play, MARK_III_CARRY_GATE_MOVE_ID).accepted,
        'walk while carrying begins as ordinary group-authored Motion in the hand relationship slot');
    const immediateCarryAt = setSlotTime(play, bodyIds, 90);
    play.spatial.update(immediateCarryAt);
    const sampleBeforeInterrupt = position(play.world, CALIBRATED_SAMPLE_CORE_ID);
    const carryInterrupt = request(play, MARK_III_CARRY_INTERRUPT_MOVE_ID);
    const sampleAfterInterrupt = position(play.world, CALIBRATED_SAMPLE_CORE_ID);
    check(carryInterrupt.accepted && sampleAfterInterrupt.x < sampleBeforeInterrupt.x
        && play.spatial.getActiveTranslationFollows().length === sampleIds.length,
    'interruption immediately after pickup commits character and held sample together without releasing identity');
    const carryHistory = play.spatial.getRecent().at(-1);
    check(carryHistory?.entities.some((entry) => entry.entityId === DRAWPLAYER_RIGHT_HAND_ID)
        && carryHistory?.entities.some((entry) => entry.entityId === CALIBRATED_SAMPLE_CORE_ID),
    'one general Spatial Commit provenance record contains both ordinary hand carrier and sample follower');
    check(request(play, MARK_III_CARRY_RESUME_MOVE_ID).accepted,
        'carry resumes the same playhead from current character/sample World truth');
    setSlotTime(play, bodyIds, 920);
    trigger(play, MARK_III_CARRY_ARRIVE_EVENT);
    const carryGateCore = position(play.world, DRAWPLAYER_CORE_ID);
    const carryGateSample = position(play.world, CALIBRATED_SAMPLE_CORE_ID);
    window.__drawplayerMarkIII.trace = { carryGateCore, carryGateSample };
    check(closeEnough(carryGateCore.x, MARK_III_GATE_FAR.x)
        && closeEnough(carryGateSample.x, 544, 2),
    `the carried sample remains in the right-hand local arrangement when Mark III reaches the closed gate [core ${carryGateCore.x.toFixed(2)}, sample ${carryGateSample.x.toFixed(2)},${carryGateSample.y.toFixed(2)}]`);
    const heldStop = request(play, 'stop');
    check(heldStop.accepted && play.spatial.getActiveTranslationFollows().length === sampleIds.length,
        'Mark II STOP is safe while carrying and leaves the explicit sample relationship intact');
    setSlotTime(play, bodyIds, 640);

    check(request(play, GATE_CARGO_REPOSITION_MOVE_ID).accepted,
        'return remains unavailable until the same cargo is deliberately repositioned');
    setSlotTime(play, cargoIds, 1120);
    trigger(play, CARGO_REPOSITION_ARRIVE_EVENT);
    const reinstall = request(play, GATE_REINSTALL_MOVE_ID);
    window.__drawplayerMarkIII.trace.reinstall = reinstall;
    check(reinstall.accepted,
        'the existing reinstall Move reopens the same gate for the character return');
    setSlotTime(play, [...gateIds, ...machineIds], 1320, 'ambient');
    trigger(play, MACHINE_REINSTALL_ARRIVE_EVENT);
    check(!request(play, SAMPLE_HANDOFF_MOVE_ID).accepted,
        'handoff is still unavailable immediately after gate reopening');

    check(request(play, MARK_III_RETURN_MOVE_ID).accepted,
        'Mark III return uses the same gate consequence and ordinary Motion/Spatial path');
    const returnAt = setSlotTime(play, bodyIds, 620);
    play.spatial.update(returnAt);
    const heldBeforeReturnInterrupt = position(play.world, CALIBRATED_SAMPLE_CORE_ID);
    const returnInterrupt = request(play, MARK_III_RETURN_INTERRUPT_MOVE_ID);
    check(returnInterrupt.accepted
        && position(play.world, CALIBRATED_SAMPLE_CORE_ID).x < heldBeforeReturnInterrupt.x
        && play.spatial.getActiveTranslationFollows().length === sampleIds.length,
    'return interruption again commits the same held sample and preserves the relationship');
    check(request(play, MARK_III_RETURN_RESUME_MOVE_ID).accepted,
        'return resumes from current far/near-side World truth with no reset');
    setSlotTime(play, bodyIds, 1440);
    trigger(play, MARK_III_RETURN_ARRIVE_EVENT);
    window.__drawplayerMarkIII.trace.returnCore = position(play.world, DRAWPLAYER_CORE_ID);
    window.__drawplayerMarkIII.trace.returnSample = position(play.world, CALIBRATED_SAMPLE_CORE_ID);
    check(closeEnough(position(play.world, DRAWPLAYER_CORE_ID).x, MARK_III_NEAR_GATE.x),
        `cumulative near → gate → far → work → return travel resolves to the authored near-gate position [core ${position(play.world, DRAWPLAYER_CORE_ID).x.toFixed(2)}]`);
    check(!request(play, SAMPLE_HANDOFF_MOVE_ID).accepted,
        'arrival near-side remains distinct from intent and does not silently hand the sample over');

    check(request(play, MARK_III_RECEIVER_APPROACH_MOVE_ID).accepted,
        'the receiver approach is another explicit available Move, not automatic destination logic');
    setSlotTime(play, bodyIds, 1800);
    trigger(play, MARK_III_RECEIVER_ARRIVE_EVENT);
    const sampleAtReceiver = position(play.world, CALIBRATED_SAMPLE_CORE_ID);
    window.__drawplayerMarkIII.trace.receiverCore = position(play.world, DRAWPLAYER_CORE_ID);
    window.__drawplayerMarkIII.trace.receiverSample = sampleAtReceiver;
    check(closeEnough(position(play.world, DRAWPLAYER_CORE_ID).x, MARK_III_RECEIVER_POSITION.x)
        && closeEnough(sampleAtReceiver.x, 170, 2) && closeEnough(sampleAtReceiver.y, 209, 2),
    `the same carried sample arrives in the existing receiver relationship through cumulative hand travel [core ${position(play.world, DRAWPLAYER_CORE_ID).x.toFixed(2)}, sample ${sampleAtReceiver.x.toFixed(2)},${sampleAtReceiver.y.toFixed(2)}]`);
    const handoff = request(play, SAMPLE_HANDOFF_MOVE_ID);
    const handoffImpulse = play.manaic.getLastImpulse();
    check(handoff.accepted && play.spatial.getActiveTranslationFollows().length === 0
        && sampleIdentity.every((entity, index) => play.world.getEntity(sampleIds[index]) === entity),
    'explicit handoff releases the relationship while retaining one continuous ordinary sample identity');
    check(handoffImpulse?.impulse?.sourceEvent?.event === SAMPLE_HANDOFF_EVENT
        && handoffImpulse.receivers.some((receiver) => receiver.accepted && receiver.receiverId === SAMPLE_RECEIVER_LIGHT_ID)
        && handoffImpulse.receivers.some((receiver) => receiver.accepted && receiver.receiverId === SAMPLE_RECEIVER_SURFACE_ID),
    'handoff keeps Scene → Manaic → existing Light/Surface receiver provenance intact');

    const releasedSample = position(play.world, CALIBRATED_SAMPLE_CORE_ID);
    setSlotTime(play, [...sampleIds, SAMPLE_RECEIVER_LIGHT_ID], 660);
    check(request(play, MARK_III_WALK_AWAY_MOVE_ID).accepted,
        'after release, Mark III may move independently through the same locomotion language');
    setSlotTime(play, bodyIds, 1280);
    trigger(play, MARK_III_WALK_AWAY_ARRIVE_EVENT);
    check(closeEnough(position(play.world, DRAWPLAYER_CORE_ID).x, MARK_III_SETTLE_POSITION.x)
        && closeEnough(position(play.world, CALIBRATED_SAMPLE_CORE_ID).x, releasedSample.x)
        && closeEnough(position(play.world, CALIBRATED_SAMPLE_CORE_ID).y, releasedSample.y),
    `walk-away settles the character while the released sample remains independently at the receiver [core ${position(play.world, DRAWPLAYER_CORE_ID).x.toFixed(2)}, sample ${position(play.world, CALIBRATED_SAMPLE_CORE_ID).x.toFixed(2)},${position(play.world, CALIBRATED_SAMPLE_CORE_ID).y.toFixed(2)}]`);
    check(request(play, 'idle').accepted,
        'the complete task returns to the existing Mark II IDLE performance');
    check(play.spatial.getRecent().length <= 24 && play.moveNetwork.getRecent().length <= 24
        && play.scene.getRecentEvents(99).length <= 32,
    'Spatial, Move and Scene inspection histories remain bounded after the systemic task');
    check(play.observation.getRecent(64).some((entry) => entry.type === 'spatial.translationFollowReleased')
        && play.spatial.getRecent().some((entry) => entry.type === 'spatial.translationFollowReleased'),
    'inspection preserves the bounded carry → release provenance at handoff');

    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
        'STOP discards every task Move, commit, relationship and sample result with byte-identical authored MapData');

    // Actual product STOP while carrying, not only the authored STOP Move.
    startPlay(doc);
    await frame(win);
    play = api.playMode;
    trigger(play, 'far-side.service-complete');
    trigger(play, 'drawplayer.mark-iii.sample-pickup');
    trigger(play, 'drawplayer.mark-iii.carry-to-gate');
    setSlotTime(play, bodyIds, 260);
    check(play.spatial.getActiveTranslationFollows().length === sampleIds.length,
        'a fresh PLAY can reach genuine in-flight carrying with no stale prior runtime state');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === beforePlay,
        'pressing the real editor STOP while carrying restores byte-identical authored truth');
    startPlay(doc);
    await frame(win);
    check(api.playMode.spatial.getActiveTranslationFollows().length === 0
        && api.playMode.spatial.getRecent().length === 0
        && api.playMode.world.getEntity(DRAWPLAYER_CORE_ID).position.x === authoredCoreX,
    'restart has no stale grip, sample result, current position, playhead or spatial provenance');
    stopPlay(doc);
    await frame(win);

    check(JSON.stringify(api.serializeCurrent()) === beforePlay,
        'save/reload → PLAY → systemic task → STOP → restart remains authoring-boundary clean');

    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__drawplayerMarkIII = { ...window.__drawplayerMarkIII, map, frame: iframe };
    if (persist) api.saveToLocalStorage();
    else iframe.remove();
}

run().catch((error) => {
    failures++;
    lines.push(`[FAIL] Uncaught error: ${error.stack ?? error.message}`);
    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
});
