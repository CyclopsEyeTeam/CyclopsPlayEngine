import {
    FAR_SIDE_MAINTENANCE_SCENE_ID,
    FAR_SIDE_SERVICE_TARGET_ID,
    FAR_SIDE_SERVICE_DEFINITION_ID,
    FAR_SIDE_SERVICE_CORE_ID,
    FAR_SIDE_SERVICE_LIGHT_ID,
    FAR_SIDE_SERVICE_SURFACE_ID,
    FAR_SIDE_APPROACH_EVENT,
    FAR_SIDE_APPROACH_INTERRUPT_EVENT,
    FAR_SIDE_APPROACH_RESUME_EVENT,
    FAR_SIDE_APPROACH_ARRIVE_EVENT,
    FAR_SIDE_SERVICE_EVENT,
    FAR_SIDE_SERVICE_INTERRUPT_EVENT,
    FAR_SIDE_SERVICE_RESUME_EVENT,
    FAR_SIDE_SERVICE_COMPLETE_EVENT,
    FAR_SIDE_DEPART_EVENT,
    FAR_SIDE_DEPART_ARRIVE_EVENT,
    FAR_SIDE_APPROACH_CLIP,
    FAR_SIDE_SERVICE_CLIP,
    FAR_SIDE_DEPART_CLIP,
    FAR_SIDE_SERVICE_PROFILE,
    FAR_SIDE_MOVE_NETWORK_ID,
    FAR_SIDE_APPROACH_MOVE_ID,
    FAR_SIDE_APPROACH_INTERRUPT_MOVE_ID,
    FAR_SIDE_APPROACH_RESUME_MOVE_ID,
    FAR_SIDE_SERVICE_MOVE_ID,
    FAR_SIDE_SERVICE_INTERRUPT_MOVE_ID,
    FAR_SIDE_SERVICE_RESUME_MOVE_ID,
    FAR_SIDE_DEPART_MOVE_ID,
    FAR_SIDE_SERVICE_ANCHOR,
    FAR_SIDE_WORK_POSITION,
    FAR_SIDE_APPROACH_TRAVEL,
    createFarSideMaintenanceMapData,
    getFarSideServiceTargetPartIds,
    getFarSideServiceActuatorPartIds,
} from '../src/content/seed/farSideMaintenanceVignette.js?v=far-side-maintenance-v1-3';
import {
    createOpenGateTraversalMapData,
    OPEN_GATE_TRAVELLER_ID,
    OPEN_GATE_TRAVELLER_CORE_ID,
    TRAVELLER_CROSS_EVENT,
    TRAVELLER_INTERRUPT_EVENT,
    TRAVELLER_RESUME_EVENT,
    TRAVELLER_ARRIVE_EVENT,
    CARGO_REPOSITION_ARRIVE_EVENT,
    MACHINE_REINSTALL_ARRIVE_EVENT,
    TRAVELLER_RETURN_ARRIVE_EVENT,
    TRAVELLER_CROSS_CLIP,
    TRAVELLER_RETURN_CLIP,
    CARGO_REPOSITION_CLIP,
    GATE_REOPEN_CLIP,
    GATE_CLOSED_MOVE_ID,
    GATE_CARGO_POSITION_MOVE_ID,
    GATE_INSTALL_MOVE_ID,
    TRAVELLER_CROSS_MOVE_ID,
    GATE_REMOVE_MOVE_ID,
    GATE_CARGO_REPOSITION_MOVE_ID,
    GATE_REINSTALL_MOVE_ID,
    TRAVELLER_RETURN_MOVE_ID,
    TRAVELLER_START_POSITION,
    TRAVELLER_FAR_POSITION,
    getOpenGateTravellerPartIds,
} from '../src/content/seed/openGateTraversalVignette.js?v=open-gate-traversal-v1-1';
import { OPEN_GATE_TRAVELLER_TAG } from '../src/content/openGateTravellerContent.js?v=open-gate-traversal-v1-1';
import {
    INSTALLATION_GATE_ID,
    INSTALLATION_GATE_DEFINITION_ID,
    INSTALLATION_DOCK_POSITION,
    CARGO_POSITION_ARRIVE_EVENT,
    MACHINE_INSTALL_EVENT,
    MACHINE_ACTIVATION_INTERRUPT_EVENT,
    MACHINE_ACTIVATION_RESUME_EVENT,
    MACHINE_ACTIVATION_ARRIVE_EVENT,
    MACHINE_REMOVE_EVENT,
    MACHINE_REMOVE_ARRIVE_EVENT,
    CARGO_DOCK_CLIP,
    GATE_OPEN_CLIP,
    GATE_CLOSE_CLIP,
    getInstallationGatePartIds,
    getInstallationGateMovingPartIds,
    getInstallationMachinePartIds,
} from '../src/content/seed/processedCargoInstallationVignette.js?v=processed-cargo-installation-v1-1';
import {
    THIRD_APPROACH_EVENT,
    THIRD_APPROACH_ARRIVE_EVENT,
    THIRD_PICKUP_EVENT,
    THIRD_CARRY_EVENT,
    THIRD_ARRIVE_EVENT,
    THIRD_RELEASE_EVENT,
    THIRD_DESTINATION_POSITION,
    getOutflowTransferSledPartIds,
} from '../src/content/seed/outflowThirdMechanismVignette.js?v=outflow-third-mechanism-v1-1';
import {
    RECIPIENT_RELEASE_EVENT,
    OUTFLOW_TRAVEL_EVENT,
    OUTFLOW_ARRIVE_EVENT,
} from '../src/content/seed/recipientReleaseOutflowVignette.js?v=recipient-release-outflow-v1-1';
import {
    DOWNSTREAM_TRAVEL_EVENT,
    DOWNSTREAM_ARRIVE_EVENT,
    DOWNSTREAM_ACCEPT_EVENT,
    getDownstreamRecipientPartIds,
} from '../src/content/seed/downstreamDeliveryVignette.js?v=downstream-delivery-v1-2';
import {
    PROCESS_BEGIN_EVENT,
    PROCESS_APPLY_EVENT,
    PROCESS_COMPLETE_EVENT,
    PROCESS_RELEASE_EVENT,
    CARGO_CALIBRATED_CLIP,
    getCalibrationScannerPartIds,
} from '../src/content/seed/workshopProcessVignette.js?v=workshop-process-v1-1';
import {
    WORKSHOP_CARGO_ID,
    WORKSHOP_PICKUP_A_EVENT,
    WORKSHOP_TRAVEL_A_EVENT,
    WORKSHOP_RELEASE_A_EVENT,
    WORKSHOP_ACCEPT_B_EVENT,
    WORKSHOP_TRAVEL_B_EVENT,
    WORKSHOP_PLACE_EVENT,
    getWorkshopCargoPartIds,
    getHoistAPartIds,
    getHoistBPartIds,
} from '../src/content/seed/workshopHoistVignette.js?v=workshop-hoist-v1-1';
import {
    FAR_SIDE_SERVICE_TARGET_TAG,
    FAR_SIDE_SERVICE_ACTUATOR_TAG,
} from '../src/content/farSideServiceContent.js?v=far-side-maintenance-v1-1';

const resultEl = document.getElementById('result');
const lines = [];
let checks = 0;
let failures = 0;
const check = (condition, message) => {
    checks++;
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
};
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
const frame = (win) => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    win.requestAnimationFrame(finish);
    win.setTimeout(finish, 60);
});
const closeEnough = (a, b, epsilon = 1) => Math.abs(a - b) <= epsilon;
const acceptedReceivers = (record) => record?.receivers?.filter((receiver) => receiver.accepted) ?? [];

async function bootMap() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?far-side-maintenance-validation=${Date.now()}`;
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
    return play.scene.triggerEvent(event, { intensity: 1 });
}

function setSlotTime(play, entityIds, elapsedMs, slot = 'ambient') {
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

function completePriorLifecycle(play, { cargoIds, scannerIds, hoistAIds, hoistBIds, recipientIds }) {
    trigger(play, WORKSHOP_PICKUP_A_EVENT);
    trigger(play, WORKSHOP_TRAVEL_A_EVENT);
    setSlotTime(play, hoistAIds, 1940);
    trigger(play, WORKSHOP_RELEASE_A_EVENT);
    trigger(play, WORKSHOP_ACCEPT_B_EVENT);
    trigger(play, WORKSHOP_TRAVEL_B_EVENT);
    setSlotTime(play, hoistBIds, 1740);
    trigger(play, WORKSHOP_PLACE_EVENT);
    trigger(play, PROCESS_BEGIN_EVENT);
    setSlotTime(play, scannerIds, 540);
    trigger(play, PROCESS_APPLY_EVENT);
    setSlotTime(play, scannerIds, 1820);
    trigger(play, PROCESS_COMPLETE_EVENT);
    const calibratedAt = setSlotTime(play, cargoIds, 760, 'ambient');
    setSlotTime(play, scannerIds, 1020);
    trigger(play, PROCESS_RELEASE_EVENT);
    trigger(play, DOWNSTREAM_TRAVEL_EVENT);
    setSlotTime(play, cargoIds, 1740, 'transient');
    trigger(play, DOWNSTREAM_ARRIVE_EVENT);
    trigger(play, DOWNSTREAM_ACCEPT_EVENT);
    setSlotTime(play, recipientIds, 650, 'transient');
    trigger(play, RECIPIENT_RELEASE_EVENT);
    setSlotTime(play, recipientIds, 720, 'transient');
    trigger(play, OUTFLOW_TRAVEL_EVENT);
    setSlotTime(play, cargoIds, 1640, 'transient');
    trigger(play, OUTFLOW_ARRIVE_EVENT);
    return calibratedAt;
}

function completeThirdMechanism(play, sledIds) {
    trigger(play, THIRD_APPROACH_EVENT);
    setSlotTime(play, sledIds, 1440, 'ambient');
    trigger(play, THIRD_APPROACH_ARRIVE_EVENT);
    trigger(play, THIRD_PICKUP_EVENT);
    trigger(play, THIRD_CARRY_EVENT);
    setSlotTime(play, sledIds, 1940, 'ambient');
    trigger(play, THIRD_ARRIVE_EVENT);
    trigger(play, THIRD_RELEASE_EVENT);
    setSlotTime(play, sledIds, 940, 'ambient');
}

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const previousMap = createOpenGateTraversalMapData();
    const map = createFarSideMaintenanceMapData();
    const sourceBytes = JSON.stringify(map);
    const travellerIds = getOpenGateTravellerPartIds();
    const targetIds = getFarSideServiceTargetPartIds();
    const serviceActuatorIds = getFarSideServiceActuatorPartIds();
    const cargoIds = getWorkshopCargoPartIds();
    const sledIds = getOutflowTransferSledPartIds();
    const recipientIds = getDownstreamRecipientPartIds();
    const scannerIds = getCalibrationScannerPartIds();
    const hoistAIds = getHoistAPartIds();
    const hoistBIds = getHoistBPartIds();
    const gateIds = getInstallationGatePartIds();
    const movingGateIds = getInstallationGateMovingPartIds();
    const machineIds = getInstallationMachinePartIds();
    const machineActuatorIds = map.entities.filter((entry) => machineIds.includes(entry.id)
        && ['installation-machine-rotor', 'installation-machine-actuator'].includes(entry.definition)).map((entry) => entry.id);
    const farSideEvents = [FAR_SIDE_APPROACH_EVENT, FAR_SIDE_APPROACH_INTERRUPT_EVENT,
        FAR_SIDE_APPROACH_RESUME_EVENT, FAR_SIDE_APPROACH_ARRIVE_EVENT,
        FAR_SIDE_SERVICE_EVENT, FAR_SIDE_SERVICE_INTERRUPT_EVENT,
        FAR_SIDE_SERVICE_RESUME_EVENT, FAR_SIDE_SERVICE_COMPLETE_EVENT,
        FAR_SIDE_DEPART_EVENT, FAR_SIDE_DEPART_ARRIVE_EVENT];

    check(map.sceneId === FAR_SIDE_MAINTENANCE_SCENE_ID
        && map.compounds.length === previousMap.compounds.length + 1,
    'the creation extends the exact open-gate world with one far-side target');
    check(map.compounds.find((entry) => entry.id === INSTALLATION_GATE_ID)?.definitionId === INSTALLATION_GATE_DEFINITION_ID
        && gateIds.every((id) => map.entities.filter((entry) => entry.id === id).length === 1),
    'the actual existing controller gate is reused exactly once');
    check(map.compounds.find((entry) => entry.id === WORKSHOP_CARGO_ID)?.childIds.join('|') === cargoIds.join('|')
        && map.compounds.find((entry) => entry.id === OPEN_GATE_TRAVELLER_ID)?.childIds.join('|') === travellerIds.join('|'),
    'the exact original cargo and inspection trolley remain the causal participants');
    check(map.compounds.find((entry) => entry.id === FAR_SIDE_SERVICE_TARGET_ID)?.definitionId === FAR_SIDE_SERVICE_DEFINITION_ID
        && targetIds.length === 9 && targetIds.every((id) => map.entities.some((entry) => entry.id === id)),
    'one nine-part ordinary calibration relay exists at the truthful far-side position');
    check(FAR_SIDE_SERVICE_ANCHOR.x > 540 && FAR_SIDE_WORK_POSITION.x > 540
        && FAR_SIDE_WORK_POSITION.x === TRAVELLER_FAR_POSITION.x + FAR_SIDE_APPROACH_TRAVEL.x
        && FAR_SIDE_WORK_POSITION.y === TRAVELLER_FAR_POSITION.y + FAR_SIDE_APPROACH_TRAVEL.y,
    'the target requires a second authored approach from the committed far-side position');
    check(farSideEvents.every((event) => map.sceneDefinition.bindings.some((binding) => binding.event === event))
        && [FAR_SIDE_APPROACH_CLIP, FAR_SIDE_SERVICE_CLIP, FAR_SIDE_DEPART_CLIP]
            .every((id) => map.motionClips.some((clip) => clip.id === id)),
    'approach, explicit work, interruption, recovery and departure are existing Scene/Motion content');
    check(map.moveNetworkDefinition.id === FAR_SIDE_MOVE_NETWORK_ID
        && map.moveNetworkDefinition.moves.length === 15
        && map.moveNetworkDefinition.routes[0].moveIds.length === 14,
    'one finite authored Move Network expresses access, work and return without route search');
    check(!map.moveNetworkDefinition.links.some((link) => link.from === GATE_CLOSED_MOVE_ID && link.to === FAR_SIDE_SERVICE_MOVE_ID)
        && map.moveNetworkDefinition.links.some((link) => link.from === FAR_SIDE_APPROACH_RESUME_MOVE_ID && link.to === FAR_SIDE_SERVICE_MOVE_ID)
        && !map.moveNetworkDefinition.links.some((link) => link.from === FAR_SIDE_DEPART_MOVE_ID && link.to === TRAVELLER_RETURN_MOVE_ID),
    'work requires completed approach and closed-gate return stays unavailable');
    check(!('capabilities' in map) && !('worldPredicates' in map) && !('navigation' in map)
        && !('objectives' in map) && !('areas' in map) && !('gateState' in map),
    'MapData adds no capability, predicate, navigation, objective, area or gate-state model');

    const [seedSource, contentSource] = await Promise.all([
        fetch('../src/content/seed/farSideMaintenanceVignette.js').then((response) => response.text()),
        fetch('../src/content/farSideServiceContent.js').then((response) => response.text()),
    ]);
    check(!/class\s+\w*(?:Maintenance|Quest|Objective|Inventory|Condition|Navigation|Collision|Capability)System|new\s+\w*(?:Maintenance|Quest|Objective|Inventory|Condition|Navigation|Collision|Capability)System/.test(seedSource + contentSource)
        && !/drawplayer|zilo/i.test(seedSource + contentSource),
    'the creation adds no bespoke task runtime and has no DrawPlayer or Zilo dependency');

    const iframe = await bootMap();
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    const api = win.__cyclopsMap;
    api.loadMap(structuredClone(map));
    await frame(win);
    let world = api.getWorld();

    check(serviceActuatorIds.every((id) => world.getEntity(id)?.tags.has(FAR_SIDE_SERVICE_ACTUATOR_TAG))
        && world.getEntity(FAR_SIDE_SERVICE_CORE_ID)?.tags.has(FAR_SIDE_SERVICE_TARGET_TAG)
        && world.getEntity(FAR_SIDE_SERVICE_LIGHT_ID)?.components.light
        && world.getEntity(FAR_SIDE_SERVICE_SURFACE_ID)?.components.surface,
    'real Map loading preserves ordinary actuator, Light and Surface ownership');
    api.select(FAR_SIDE_SERVICE_CORE_ID);
    check(api.getSelectedCompound()?.id === FAR_SIDE_SERVICE_TARGET_ID
        && doc.querySelector('.cyclops-map-inspector').textContent.includes(FAR_SIDE_SERVICE_DEFINITION_ID),
    'selecting one relay part selects the far-side target as one authored composition');
    const targetStart = new Map(targetIds.map((id) => [id, { ...world.getEntity(id).position }]));
    const xControl = doc.querySelector('.cyclops-map-inspector input[type="number"]');
    change(xControl, world.getEntity(FAR_SIDE_SERVICE_CORE_ID).position.x + 6);
    check(targetIds.every((id) => closeEnough(world.getEntity(id).position.x, targetStart.get(id).x + 6, 0.01))
        && api.history.undo(),
    'the ordinary relay moves as one composition and uses existing undo');
    check(api.history.redo() && api.history.undo()
        && targetIds.every((id) => closeEnough(world.getEntity(id).position.x, targetStart.get(id).x, 0.01)),
    'relay redo is deterministic and restores source-authored placement');
    const authoredBytes = JSON.stringify(api.serializeCurrent());
    api.loadMap(JSON.parse(authoredBytes));
    world = api.getWorld();
    check(authoredBytes === sourceBytes && JSON.stringify(api.serializeCurrent()) === sourceBytes,
    'author → undo/redo → save → reload preserves the far-side creation byte-identically');
    const authoredEvents = [...doc.querySelector('[data-scene-preview-control]').options].map((option) => option.value);
    check(farSideEvents.every((event) => authoredEvents.includes(event))
        && authoredEvents.includes(MACHINE_INSTALL_EVENT) && authoredEvents.includes(TRAVELLER_CROSS_EVENT),
    'the real Scene panel exposes the full install → cross → far-side work chain');
    check(doc.querySelector('#map-move-network-panel').textContent.includes(`Subject: ${OPEN_GATE_TRAVELLER_ID}`)
        && doc.querySelector('#map-move-network-panel').textContent.includes('Wait — Gate Closed'),
    'the real Choreography Web begins with the genuine closed-gate situation');

    const beforePlay = JSON.stringify(api.serializeCurrent());
    startPlay(doc);
    await frame(win);
    let play = api.playMode;
    const travellerSource = new Map(travellerIds.map((id) => [id, { ...play.world.getEntity(id).position }]));
    const targetWorldStart = new Map(targetIds.map((id) => [id, { ...play.world.getEntity(id).position }]));
    const gateSource = new Map(movingGateIds.map((id) => [id, { ...play.world.getEntity(id).position }]));
    const entityCount = [...play.world.allEntities()].length;
    play.moveNetwork.update();
    check(play.moveNetwork.currentMoveId === GATE_CLOSED_MOVE_ID
        && closeEnough(play.world.getEntity(OPEN_GATE_TRAVELLER_CORE_ID).position.x, TRAVELLER_START_POSITION.x, 0.01),
    'PLAY starts with the gate closed and trolley independently near-side');
    check(serviceActuatorIds.every((id) => play.presentation.getActiveMotion(id, 'ambient') === null)
        && closeEnough(play.world.getEntity(FAR_SIDE_SERVICE_CORE_ID).position.x, targetWorldStart.get(FAR_SIDE_SERVICE_CORE_ID).x, 0.01),
    'the far-side target exists truthfully but no useful work has occurred');
    const impulseBeforePremature = play.manaic.getLastImpulse()?.impulse.id ?? null;
    const prematureWork = play.moveNetwork.requestMove(FAR_SIDE_SERVICE_MOVE_ID, { cause: 'premature-far-side-work' });
    check(!prematureWork.accepted && prematureWork.reason === 'not-linked'
        && (play.manaic.getLastImpulse()?.impulse.id ?? null) === impulseBeforePremature,
    'work is rejected before access rather than becoming actionable at PLAY start');
    const closedCross = play.moveNetwork.requestMove(TRAVELLER_CROSS_MOVE_ID, { cause: 'closed-gate-cross' });
    check(!closedCross.accepted && closedCross.reason === 'not-linked'
        && travellerIds.every((id) => play.presentation.getActiveMotion(id, 'transient')?.clip.id !== TRAVELLER_CROSS_CLIP),
    'the existing closed gate still rejects traversal with no animation');

    const calibratedAt = completePriorLifecycle(play, { cargoIds, scannerIds, hoistAIds, hoistBIds, recipientIds });
    completeThirdMechanism(play, sledIds);
    check(closeEnough(play.world.getEntity(cargoIds[0]).position.x, THIRD_DESTINATION_POSITION.x, 0.1)
        && cargoIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === CARGO_CALIBRATED_CLIP),
    'the complete genuine upstream lifecycle leaves the exact processed cargo at the controller');
    const positionRequest = play.moveNetwork.requestMove(GATE_CARGO_POSITION_MOVE_ID, { cause: 'position-real-cargo' });
    setSlotTime(play, cargoIds, 1140, 'transient');
    trigger(play, CARGO_POSITION_ARRIVE_EVENT);
    check(positionRequest.accepted
        && closeEnough(play.world.getEntity(cargoIds[0]).position.x, INSTALLATION_DOCK_POSITION.x, 0.1),
    'the real cargo is explicitly positioned and committed in the existing controller');

    play.moveNetwork.update();
    const installRequest = play.moveNetwork.requestMove(GATE_INSTALL_MOVE_ID, { cause: 'open-real-gate' });
    check(installRequest.accepted && installRequest.sceneEvent === MACHINE_INSTALL_EVENT
        && movingGateIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === GATE_OPEN_CLIP),
    'the genuine install cause begins opening the actual gate');
    const gateMidAt = setSlotTime(play, [...machineActuatorIds, ...movingGateIds], 650, 'ambient');
    const gateMid = play.spatial.inspect(movingGateIds[0], { slot: 'ambient', nowMs: gateMidAt });
    trigger(play, MACHINE_ACTIVATION_INTERRUPT_EVENT);
    const gatePlayhead = play.presentation.getActiveMotion(movingGateIds[0], 'ambient').timeMs;
    check(play.presentation.getActiveMotion(movingGateIds[0], 'ambient').paused
        && closeEnough(play.spatial.inspect(movingGateIds[0], { slot: 'ambient' }).presentedPosition.y, gateMid.presentedPosition.y, 1.2),
    'gate opening interruption commits its visible point without snap');
    trigger(play, MACHINE_ACTIVATION_RESUME_EVENT);
    check(!play.presentation.getActiveMotion(movingGateIds[0], 'ambient').paused
        && closeEnough(play.presentation.getActiveMotion(movingGateIds[0], 'ambient').timeMs, gatePlayhead, 16),
    'the real gate resumes the same activation playhead');
    setSlotTime(play, machineActuatorIds, 1240, 'ambient');
    setSlotTime(play, movingGateIds, 1340, 'ambient');
    trigger(play, MACHINE_ACTIVATION_ARRIVE_EVENT);
    play.moveNetwork.update();
    check(movingGateIds.every((id) => play.world.getEntity(id).position.y < gateSource.get(id).y - 90)
        && play.moveNetwork.getOutgoingMoves().some((entry) => entry.move?.id === TRAVELLER_CROSS_MOVE_ID && entry.available),
    'completed cargo installation opens the actual gate and exposes crossing');

    const crossRequest = play.moveNetwork.requestMove(TRAVELLER_CROSS_MOVE_ID, { cause: 'cross-to-useful-work' });
    const crossMidAt = setSlotTime(play, travellerIds, 790, 'transient');
    const crossMid = play.spatial.inspect(OPEN_GATE_TRAVELLER_CORE_ID, { slot: 'transient', nowMs: crossMidAt });
    check(crossRequest.accepted && crossMid.presentedPosition.x > crossMid.worldPosition.x + 80,
    'the trolley enters the open passage through existing Scene and Motion');
    trigger(play, TRAVELLER_INTERRUPT_EVENT);
    const crossPlayhead = play.presentation.getActiveMotion(OPEN_GATE_TRAVELLER_CORE_ID, 'transient').timeMs;
    check(play.presentation.getActiveMotion(OPEN_GATE_TRAVELLER_CORE_ID, 'transient').paused
        && play.world.getEntity(OPEN_GATE_TRAVELLER_CORE_ID).position.x > TRAVELLER_START_POSITION.x + 80,
    'crossing interruption commits one cumulative World position');
    trigger(play, TRAVELLER_RESUME_EVENT);
    check(closeEnough(play.presentation.getActiveMotion(OPEN_GATE_TRAVELLER_CORE_ID, 'transient').timeMs, crossPlayhead, 16)
        && !play.presentation.getActiveMotion(OPEN_GATE_TRAVELLER_CORE_ID, 'transient').paused,
    'crossing resumes from the same playhead');
    setSlotTime(play, travellerIds, 1640, 'transient');
    trigger(play, TRAVELLER_ARRIVE_EVENT);
    play.moveNetwork.update();
    check(closeEnough(play.world.getEntity(OPEN_GATE_TRAVELLER_CORE_ID).position.x, TRAVELLER_FAR_POSITION.x, 0.1),
    'final crossing commit places the trolley truthfully on the far side');

    const removeRequest = play.moveNetwork.requestMove(GATE_REMOVE_MOVE_ID, { cause: 'close-behind-trolley' });
    setSlotTime(play, cargoIds, 940, 'transient');
    setSlotTime(play, machineActuatorIds, 840, 'ambient');
    setSlotTime(play, movingGateIds, 1140, 'ambient');
    trigger(play, MACHINE_REMOVE_ARRIVE_EVENT);
    play.moveNetwork.update();
    check(removeRequest.accepted && movingGateIds.every((id) => closeEnough(play.world.getEntity(id).position.y, gateSource.get(id).y, 0.1))
        && closeEnough(play.world.getEntity(OPEN_GATE_TRAVELLER_CORE_ID).position.x, TRAVELLER_FAR_POSITION.x, 0.1),
    'cargo removal closes the gate behind the trolley without undoing access already gained');

    const approachRequest = play.moveNetwork.requestMove(FAR_SIDE_APPROACH_MOVE_ID, { cause: 'approach-far-side-relay' });
    const approachMidAt = setSlotTime(play, travellerIds, 470, 'transient');
    const approachMid = play.spatial.inspect(OPEN_GATE_TRAVELLER_CORE_ID, { slot: 'transient', nowMs: approachMidAt });
    check(approachRequest.accepted && approachMid.worldPosition.x === TRAVELLER_FAR_POSITION.x
        && approachMid.presentedPosition.y < TRAVELLER_FAR_POSITION.y - 15,
    'far-side approach begins from the committed crossing position, never the authored origin');
    const workDuringApproach = play.moveNetwork.requestMove(FAR_SIDE_SERVICE_MOVE_ID, { cause: 'work-before-arrival' });
    check(!workDuringApproach.accepted && workDuringApproach.reason.startsWith('invalid-during-')
        && serviceActuatorIds.every((id) => play.presentation.getActiveMotion(id, 'ambient') === null),
    'arrival remains distinct from intent and premature work is rejected during approach');
    const approachInterrupt = play.moveNetwork.requestMove(FAR_SIDE_APPROACH_INTERRUPT_MOVE_ID, { cause: 'interrupt-far-side-approach' });
    const approachPausedAt = play.presentation.getActiveMotion(OPEN_GATE_TRAVELLER_CORE_ID, 'transient').timeMs;
    check(approachInterrupt.accepted
        && play.presentation.getActiveMotion(OPEN_GATE_TRAVELLER_CORE_ID, 'transient').paused
        && play.world.getEntity(OPEN_GATE_TRAVELLER_CORE_ID).position.y < TRAVELLER_FAR_POSITION.y - 15,
    'approach interruption commits cumulative far-side World position without snap');
    const approachResume = play.moveNetwork.requestMove(FAR_SIDE_APPROACH_RESUME_MOVE_ID, { cause: 'resume-far-side-approach' });
    check(approachResume.accepted
        && closeEnough(play.presentation.getActiveMotion(OPEN_GATE_TRAVELLER_CORE_ID, 'transient').timeMs, approachPausedAt, 16),
    'approach resumes from the same existing playhead');
    setSlotTime(play, travellerIds, 1090, 'transient');
    trigger(play, FAR_SIDE_APPROACH_ARRIVE_EVENT);
    play.moveNetwork.update();
    check(closeEnough(play.world.getEntity(OPEN_GATE_TRAVELLER_CORE_ID).position.x, FAR_SIDE_WORK_POSITION.x, 0.1)
        && closeEnough(play.world.getEntity(OPEN_GATE_TRAVELLER_CORE_ID).position.y, FAR_SIDE_WORK_POSITION.y, 0.1),
    'approach arrival commits the trolley beside the real far-side target');
    check(serviceActuatorIds.every((id) => play.presentation.getActiveMotion(id, 'ambient') === null)
        && play.manaic.getLastImpulse()?.impulse.profileId !== FAR_SIDE_SERVICE_PROFILE,
    'arrival alone leaves the relay dormant and does not perform the job');
    check(movingGateIds.every((id) => closeEnough(play.world.getEntity(id).position.y, gateSource.get(id).y, 0.1)),
    'the trolley remains able to perform local work while isolated behind the closed gate');

    const serviceRequest = play.moveNetwork.requestMove(FAR_SIDE_SERVICE_MOVE_ID, { cause: 'explicit-far-side-calibration' });
    const serviceImpulse = play.manaic.getLastImpulse();
    const receivers = acceptedReceivers(serviceImpulse);
    check(serviceRequest.accepted && serviceRequest.sceneEvent === FAR_SIDE_SERVICE_EVENT
        && serviceActuatorIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === FAR_SIDE_SERVICE_CLIP),
    'one explicit service request starts the ordinary relay Motion');
    check(serviceImpulse?.impulse.profileId === FAR_SIDE_SERVICE_PROFILE
        && serviceImpulse?.impulse.sourceEvent.event === FAR_SIDE_SERVICE_EVENT
        && serviceImpulse?.impulse.sourceEvent.sourceId === FAR_SIDE_SERVICE_CORE_ID,
    'useful-work provenance begins with the explicit semantic and truthful target position');
    check(receivers.some((receiver) => receiver.domain === 'light' && receiver.receiverId === FAR_SIDE_SERVICE_LIGHT_ID)
        && receivers.some((receiver) => receiver.domain === 'surface' && receiver.receiverId === FAR_SIDE_SERVICE_SURFACE_ID)
        && receivers.some((receiver) => receiver.domain === 'particles'),
    'existing Light, Surface/Reflection and Particle owners receive restrained calibration expression');
    check(play.light.getManaicResponseProvenance(FAR_SIDE_SERVICE_LIGHT_ID)?.sourceEvent?.event === FAR_SIDE_SERVICE_EVENT
        && play.reflection.getSurfaceResponseProvenance(FAR_SIDE_SERVICE_SURFACE_ID)?.sourceEvent?.event === FAR_SIDE_SERVICE_EVENT,
    'domain inspection preserves Scene → Manaic → receiver provenance');
    const serviceMidAt = setSlotTime(play, serviceActuatorIds, 570, 'ambient');
    const serviceMid = play.spatial.inspect(FAR_SIDE_SERVICE_CORE_ID, { slot: 'ambient', nowMs: serviceMidAt });
    const serviceState = play.presentation.getState(play.world.getEntity(FAR_SIDE_SERVICE_CORE_ID), serviceMidAt);
    check(serviceMid.motionTranslation.y < -3 && serviceState.rotation > 0.5 && serviceState.brightness > 1.1,
    'the dormant relay visibly turns, lifts and energizes under existing Motion');
    const serviceImpulseId = serviceImpulse.impulse.id;
    const serviceInterrupt = play.moveNetwork.requestMove(FAR_SIDE_SERVICE_INTERRUPT_MOVE_ID, { cause: 'interrupt-relay-calibration' });
    const servicePausedAt = play.presentation.getActiveMotion(FAR_SIDE_SERVICE_CORE_ID, 'ambient').timeMs;
    const serviceInterruptedMotion = play.presentation.getActiveMotion(FAR_SIDE_SERVICE_CORE_ID, 'ambient');
    const serviceCommittedY = play.world.getEntity(FAR_SIDE_SERVICE_CORE_ID).position.y;
    check(serviceInterrupt.accepted
        && serviceInterruptedMotion.paused
        && serviceCommittedY < targetWorldStart.get(FAR_SIDE_SERVICE_CORE_ID).y - 2,
    'work interruption commits the actuator position and pauses the existing playhead');
    const serviceResume = play.moveNetwork.requestMove(FAR_SIDE_SERVICE_RESUME_MOVE_ID, { cause: 'resume-relay-calibration' });
    const resumedServiceMotion = play.presentation.getActiveMotion(FAR_SIDE_SERVICE_CORE_ID, 'ambient');
    check(serviceResume.accepted
        && closeEnough(resumedServiceMotion.timeMs, servicePausedAt, 24)
        && play.manaic.getLastImpulse().impulse.id === serviceImpulseId,
    'work resumes from the same playhead without fabricating a second work impulse');
    setSlotTime(play, serviceActuatorIds, 1290, 'ambient');
    trigger(play, FAR_SIDE_SERVICE_COMPLETE_EVENT);
    play.moveNetwork.update();
    const completedState = play.presentation.getState(play.world.getEntity(FAR_SIDE_SERVICE_CORE_ID), serviceMidAt + 5000);
    check(play.world.getEntity(FAR_SIDE_SERVICE_CORE_ID).position.y < targetWorldStart.get(FAR_SIDE_SERVICE_CORE_ID).y - 8
        && completedState.rotation > 1.5 && completedState.brightness > 1.05,
    'explicit completion leaves a restrained visible calibrated result for this PLAY session');
    const workSceneHistory = play.scene.getRecentEvents(24);
    check(movingGateIds.every((id) => closeEnough(play.world.getEntity(id).position.y, gateSource.get(id).y, 0.1))
        && closeEnough(play.world.getEntity(OPEN_GATE_TRAVELLER_CORE_ID).position.x, FAR_SIDE_WORK_POSITION.x, 0.1),
    'local useful work succeeds while the access gate remains closed behind the trolley');

    const departRequest = play.moveNetwork.requestMove(FAR_SIDE_DEPART_MOVE_ID, { cause: 'leave-relay-for-gate' });
    setSlotTime(play, travellerIds, 1020, 'transient');
    trigger(play, FAR_SIDE_DEPART_ARRIVE_EVENT);
    play.moveNetwork.update();
    check(departRequest.accepted
        && closeEnough(play.world.getEntity(OPEN_GATE_TRAVELLER_CORE_ID).position.x, TRAVELLER_FAR_POSITION.x, 0.1),
    'after useful work the trolley returns to the far-side gate position through authored Motion');
    const blockedReturn = play.moveNetwork.requestMove(TRAVELLER_RETURN_MOVE_ID, { cause: 'return-while-gate-closed' });
    check(!blockedReturn.accepted && blockedReturn.reason === 'not-linked'
        && play.presentation.getActiveMotion(OPEN_GATE_TRAVELLER_CORE_ID, 'transient')?.clip.id !== TRAVELLER_RETURN_CLIP,
    'the completed job does not bypass the closed gate; return remains unavailable');

    const repositionRequest = play.moveNetwork.requestMove(GATE_CARGO_REPOSITION_MOVE_ID, { cause: 'reopen-after-work' });
    setSlotTime(play, cargoIds, 1140, 'transient');
    trigger(play, CARGO_REPOSITION_ARRIVE_EVENT);
    play.moveNetwork.update();
    check(repositionRequest.accepted
        && cargoIds.every((id) => play.presentation.getActiveMotion(id, 'transient')?.clip.id === CARGO_REPOSITION_CLIP),
    'return access again begins with the same cargo repositioning cause');
    const reinstallRequest = play.moveNetwork.requestMove(GATE_REINSTALL_MOVE_ID, { cause: 'reinstall-after-work' });
    setSlotTime(play, machineActuatorIds, 1240, 'ambient');
    setSlotTime(play, movingGateIds, 1340, 'ambient');
    trigger(play, MACHINE_REINSTALL_ARRIVE_EVENT);
    play.moveNetwork.update();
    check(reinstallRequest.accepted
        && movingGateIds.every((id) => play.world.getEntity(id).position.y < gateSource.get(id).y - 90)
        && play.moveNetwork.getOutgoingMoves().some((entry) => entry.move?.id === TRAVELLER_RETURN_MOVE_ID && entry.available),
    'reinstalling the same cargo reopens the gate and legitimately exposes return');
    const returnRequest = play.moveNetwork.requestMove(TRAVELLER_RETURN_MOVE_ID, { cause: 'return-after-restored-access' });
    setSlotTime(play, travellerIds, 1540, 'transient');
    trigger(play, TRAVELLER_RETURN_ARRIVE_EVENT);
    check(returnRequest.accepted
        && closeEnough(play.world.getEntity(OPEN_GATE_TRAVELLER_CORE_ID).position.x, TRAVELLER_START_POSITION.x, 0.1),
    'the same trolley returns near-side only after genuine access is restored');

    const moveHistory = play.moveNetwork.getRecent(48);
    const sceneHistory = play.scene.getRecentEvents(24);
    check(moveHistory.some((entry) => entry.type === 'move.rejected' && entry.moveId === TRAVELLER_RETURN_MOVE_ID)
        && moveHistory.some((entry) => entry.type === 'move.accepted' && entry.moveId === TRAVELLER_RETURN_MOVE_ID)
        && moveHistory.length <= 24,
    'bounded Move provenance distinguishes blocked and restored return');
    check([FAR_SIDE_APPROACH_EVENT, FAR_SIDE_SERVICE_EVENT, FAR_SIDE_SERVICE_INTERRUPT_EVENT,
        FAR_SIDE_SERVICE_RESUME_EVENT]
        .every((event) => workSceneHistory.some((entry) => entry.event === event))
        && sceneHistory.some((entry) => entry.event === FAR_SIDE_DEPART_EVENT)
        && workSceneHistory.length <= 24 && sceneHistory.length <= 24,
    'bounded Scene history preserves approach → explicit work → recovery → departure');
    check(play.scene.inspectBinding(FAR_SIDE_SERVICE_EVENT)[0]?.responses.some((response) => response.effect === FAR_SIDE_SERVICE_PROFILE)
        && play.scene.inspectBinding(FAR_SIDE_SERVICE_EVENT)[0]?.responses.some((response) => response.effect === FAR_SIDE_SERVICE_CLIP),
    'inspection explains explicit work → Motion/Manaic → ordinary target response');
    check([...play.world.allEntities()].length === entityCount
        && travellerIds.every((id) => play.world.getEntity(id))
        && targetIds.every((id) => play.world.getEntity(id)),
    'the complete lifecycle preserves traveller, target and every prior world identity');
    check(play.presentation.getState(play.world.getEntity(cargoIds[0]), calibratedAt + 14000).brightness >= 1,
    'the creation never invalidates the existing processed-cargo presentation owner');
    const duringPlayMap = api.serializeCurrent();
    check(JSON.stringify(duringPlayMap) === beforePlay
        && !('taskState' in duringPlayMap) && !('capabilityState' in duringPlayMap)
        && !('gateState' in duringPlayMap) && !('areaState' in duringPlayMap),
    'access, task result, current positions, playheads and provenance never enter authored MapData');

    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
    'STOP discards the complete access/work runtime and restores authored bytes exactly');
    startPlay(doc);
    await frame(win);
    play = api.playMode;
    check(travellerIds.every((id) => closeEnough(play.world.getEntity(id).position.x, travellerSource.get(id).x, 0.01)
        && closeEnough(play.world.getEntity(id).position.y, travellerSource.get(id).y, 0.01))
        && targetIds.every((id) => closeEnough(play.world.getEntity(id).position.x, targetWorldStart.get(id).x, 0.01)
            && closeEnough(play.world.getEntity(id).position.y, targetWorldStart.get(id).y, 0.01)),
    'fresh PLAY restores near-side traveller and dormant far-side target positions');
    check(play.moveNetwork.currentMoveId === GATE_CLOSED_MOVE_ID
        && serviceActuatorIds.every((id) => play.presentation.getActiveMotion(id, 'ambient') === null)
        && play.manaic.getLastImpulse()?.impulse.profileId !== FAR_SIDE_SERVICE_PROFILE
        && play.spatial.getActiveTranslationFollows().length === 0,
    'fresh PLAY contains no stale task result, availability, relationship or work provenance');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === sourceBytes,
    'save/reload → enable/cross/work/reblock/reopen/return → STOP remains byte-identical');

    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__farSideMaintenanceV1 = { map, frame: iframe };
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
