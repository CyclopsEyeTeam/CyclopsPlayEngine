import {
    CALIBRATED_SAMPLE_RETURN_SCENE_ID,
    CALIBRATED_SAMPLE_ID,
    CALIBRATED_SAMPLE_DEFINITION_ID,
    CALIBRATED_SAMPLE_CORE_ID,
    SAMPLE_PICKUP_EVENT,
    SAMPLE_RETURN_INTERRUPT_EVENT,
    SAMPLE_RETURN_RESUME_EVENT,
    SAMPLE_RECEIVER_APPROACH_EVENT,
    SAMPLE_RECEIVER_ARRIVE_EVENT,
    SAMPLE_HANDOFF_EVENT,
    SAMPLE_RELEASE_CLIP,
    SAMPLE_PICKUP_CLIP,
    SAMPLE_RECEIVER_APPROACH_CLIP,
    SAMPLE_HANDOFF_CLIP,
    SAMPLE_RECEIVER_ACK_CLIP,
    SAMPLE_HANDOFF_PROFILE,
    CALIBRATED_SAMPLE_MOVE_NETWORK_ID,
    SAMPLE_RELEASE_MOVE_ID,
    SAMPLE_PICKUP_MOVE_ID,
    SAMPLE_RETURN_INTERRUPT_MOVE_ID,
    SAMPLE_RETURN_RESUME_MOVE_ID,
    SAMPLE_RECEIVER_APPROACH_MOVE_ID,
    SAMPLE_HANDOFF_MOVE_ID,
    SAMPLE_RECEIVER_LIGHT_ID,
    SAMPLE_RECEIVER_SURFACE_ID,
    SAMPLE_ANCHOR,
    SAMPLE_RECEIVER_TROLLEY_POSITION,
    createCalibratedSampleReturnMapData,
    getCalibratedSamplePartIds,
} from '../src/content/seed/calibratedSampleReturnVignette.js?v=calibrated-sample-return-v1-3';
import {
    createFarSideMaintenanceMapData,
    FAR_SIDE_SERVICE_TARGET_ID,
    FAR_SIDE_APPROACH_EVENT,
    FAR_SIDE_APPROACH_ARRIVE_EVENT,
    FAR_SIDE_SERVICE_EVENT,
    FAR_SIDE_SERVICE_COMPLETE_EVENT,
    FAR_SIDE_DEPART_ARRIVE_EVENT,
    FAR_SIDE_SERVICE_CLIP,
    FAR_SIDE_SERVICE_PROFILE,
    FAR_SIDE_APPROACH_MOVE_ID,
    FAR_SIDE_SERVICE_MOVE_ID,
    FAR_SIDE_SERVICE_INTERRUPT_MOVE_ID,
    FAR_SIDE_SERVICE_RESUME_MOVE_ID,
    FAR_SIDE_DEPART_MOVE_ID,
    getFarSideServiceActuatorPartIds,
} from '../src/content/seed/farSideMaintenanceVignette.js?v=far-side-maintenance-v1-3';
import {
    OPEN_GATE_TRAVELLER_ID,
    OPEN_GATE_TRAVELLER_CORE_ID,
    TRAVELLER_CROSS_EVENT,
    TRAVELLER_INTERRUPT_EVENT,
    TRAVELLER_RESUME_EVENT,
    TRAVELLER_ARRIVE_EVENT,
    CARGO_REPOSITION_ARRIVE_EVENT,
    MACHINE_REINSTALL_ARRIVE_EVENT,
    TRAVELLER_RETURN_ARRIVE_EVENT,
    TRAVELLER_RETURN_CLIP,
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
import {
    INSTALLATION_DOCK_POSITION,
    CARGO_POSITION_ARRIVE_EVENT,
    MACHINE_INSTALL_EVENT,
    MACHINE_ACTIVATION_ARRIVE_EVENT,
    MACHINE_REMOVE_ARRIVE_EVENT,
    GATE_OPEN_CLIP,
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
    CALIBRATED_SAMPLE_PART_TAG,
    CALIBRATED_SAMPLE_CORE_TAG,
    CALIBRATED_SAMPLE_WITHHELD_CLIP,
} from '../src/content/calibratedSampleContent.js?v=calibrated-sample-return-v1-1';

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
    iframe.src = `../map.html?calibrated-sample-return-validation=${Date.now()}`;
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

function completePriorLifecycle(play, { cargoIds, scannerIds, hoistAIds, hoistBIds, recipientIds, sledIds }) {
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
    setSlotTime(play, cargoIds, 760, 'ambient');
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
    const previousMap = createFarSideMaintenanceMapData();
    const map = createCalibratedSampleReturnMapData();
    const sampleIds = getCalibratedSamplePartIds();
    const travellerIds = getOpenGateTravellerPartIds();
    const serviceIds = getFarSideServiceActuatorPartIds();
    const cargoIds = getWorkshopCargoPartIds();
    const sledIds = getOutflowTransferSledPartIds();
    const recipientIds = getDownstreamRecipientPartIds();
    const scannerIds = getCalibrationScannerPartIds();
    const hoistAIds = getHoistAPartIds();
    const hoistBIds = getHoistBPartIds();
    const movingGateIds = getInstallationGateMovingPartIds();
    const machineIds = getInstallationMachinePartIds();
    const machineActuatorIds = map.entities.filter((entry) => machineIds.includes(entry.id)
        && ['installation-machine-rotor', 'installation-machine-actuator'].includes(entry.definition)).map((entry) => entry.id);
    const sampleEvents = [SAMPLE_PICKUP_EVENT, SAMPLE_RETURN_INTERRUPT_EVENT,
        SAMPLE_RETURN_RESUME_EVENT, SAMPLE_RECEIVER_APPROACH_EVENT,
        SAMPLE_RECEIVER_ARRIVE_EVENT, SAMPLE_HANDOFF_EVENT];

    check(map.sceneId === CALIBRATED_SAMPLE_RETURN_SCENE_ID
        && map.compounds.length === previousMap.compounds.length + 1,
    'the creation extends the exact far-side world with one ordinary sample');
    check(map.compounds.find((entry) => entry.id === CALIBRATED_SAMPLE_ID)?.definitionId === CALIBRATED_SAMPLE_DEFINITION_ID
        && sampleIds.length === 3 && sampleIds.every((id) => map.entities.filter((entry) => entry.id === id).length === 1),
    'one three-part reusable sample has one stable authored identity');
    check(map.compounds.find((entry) => entry.id === WORKSHOP_CARGO_ID)
        && map.compounds.find((entry) => entry.id === OPEN_GATE_TRAVELLER_ID)
        && map.compounds.find((entry) => entry.id === FAR_SIDE_SERVICE_TARGET_ID),
    'the real cargo, trolley and relay remain the unchanged production chain');
    check(map.entities.find((entry) => entry.id === CALIBRATED_SAMPLE_CORE_ID)?.definition === 'calibrated-sample-core'
        && map.entities.some((entry) => entry.id === `${CALIBRATED_SAMPLE_ID}--shell` && entry.definition === 'calibrated-sample-shell'),
    'the sample combines ordinary illuminated core and restrained Surface identity');
    check(map.motionClips.find((clip) => clip.id === CALIBRATED_SAMPLE_WITHHELD_CLIP)?.tracks[0]?.keyframes.every((keyframe) => keyframe.value === false)
        && map.entities.filter((entry) => sampleIds.includes(entry.id)).every((entry) => entry.initialState === 'ON'),
    'initial absence is authored withholding, not missing entity identity or an OFF-state spawn surrogate');
    check([CALIBRATED_SAMPLE_WITHHELD_CLIP, SAMPLE_RELEASE_CLIP, SAMPLE_PICKUP_CLIP,
        SAMPLE_RECEIVER_APPROACH_CLIP, SAMPLE_HANDOFF_CLIP, SAMPLE_RECEIVER_ACK_CLIP]
        .every((id) => map.motionClips.some((clip) => clip.id === id)),
    'withhold, release, pickup, delivery and handoff are existing Motion content');
    const completionBinding = map.sceneDefinition.bindings.find((binding) => binding.event === FAR_SIDE_SERVICE_COMPLETE_EVENT);
    check(completionBinding?.responses.some((response) => response.motionClip === SAMPLE_RELEASE_CLIP
        && response.targetTag === CALIBRATED_SAMPLE_PART_TAG),
    'only successful relay completion conducts the sample release presentation');
    check(sampleEvents.every((event) => map.sceneDefinition.bindings.some((binding) => binding.event === event)),
    'pickup, carried-return interruption, receiver approach and handoff are explicit Scene semantics');
    check(map.moveNetworkDefinition.id === CALIBRATED_SAMPLE_MOVE_NETWORK_ID
        && map.moveNetworkDefinition.moves.length === 21
        && map.moveNetworkDefinition.routes[0].moveIds.length === 20,
    'one finite Move Network extends the real route without a production graph');
    check(!map.moveNetworkDefinition.links.some((link) => link.from === FAR_SIDE_SERVICE_RESUME_MOVE_ID && link.to === FAR_SIDE_DEPART_MOVE_ID)
        && map.moveNetworkDefinition.links.some((link) => link.from === FAR_SIDE_SERVICE_RESUME_MOVE_ID && link.to === SAMPLE_RELEASE_MOVE_ID)
        && map.moveNetworkDefinition.links.some((link) => link.from === SAMPLE_PICKUP_MOVE_ID && link.to === FAR_SIDE_DEPART_MOVE_ID),
    'completed service must release and collect the sample before departure');
    check(map.moveNetworkDefinition.links.some((link) => link.from === TRAVELLER_RETURN_MOVE_ID && link.to === SAMPLE_RETURN_INTERRUPT_MOVE_ID)
        && map.moveNetworkDefinition.links.some((link) => link.from === SAMPLE_RETURN_RESUME_MOVE_ID && link.to === SAMPLE_RECEIVER_APPROACH_MOVE_ID)
        && map.moveNetworkDefinition.links.some((link) => link.from === SAMPLE_RECEIVER_APPROACH_MOVE_ID && link.to === SAMPLE_HANDOFF_MOVE_ID),
    'carried interruption/resume and explicit post-arrival handoff are authorable links');
    check(map.manaicDefinition.impulseProfiles.some((profile) => profile.id === SAMPLE_HANDOFF_PROFILE)
        && map.entities.find((entry) => entry.id === SAMPLE_RECEIVER_LIGHT_ID)?.params.manaicLightResponse.kinds.includes('calibrated-sample-handoff')
        && map.entities.find((entry) => entry.id === SAMPLE_RECEIVER_SURFACE_ID)?.params.manaicSurfaceResponse.kinds.includes('calibrated-sample-handoff'),
    'the existing workshop receiver is authored to acknowledge the sample through existing domains');
    check(!('inventory' in map) && !('recipes' in map) && !('spawnRules' in map)
        && !('productionState' in map) && !('ownership' in map) && !('capabilities' in map),
    'MapData adds no inventory, crafting, spawning, production, ownership or capability model');

    const [seedSource, contentSource] = await Promise.all([
        fetch('../src/content/seed/calibratedSampleReturnVignette.js').then((response) => response.text()),
        fetch('../src/content/calibratedSampleContent.js').then((response) => response.text()),
    ]);
    check(!/class\s+\w*(?:Sample|Item|Inventory|Craft|Production|Spawn|Ownership|Capability)System|new\s+\w*(?:Sample|Item|Inventory|Craft|Production|Spawn|Ownership|Capability)System/.test(seedSource + contentSource),
    'the creation adds no bespoke sample, item, inventory, crafting, spawn or ownership runtime');

    const iframe = await bootMap();
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    const api = win.__cyclopsMap;
    api.loadMap(structuredClone(map));
    await frame(win);
    let world = api.getWorld();

    check(sampleIds.every((id) => world.getEntity(id)?.tags.has(CALIBRATED_SAMPLE_PART_TAG))
        && world.getEntity(CALIBRATED_SAMPLE_CORE_ID)?.tags.has(CALIBRATED_SAMPLE_CORE_TAG)
        && world.getEntity(CALIBRATED_SAMPLE_CORE_ID)?.components.light
        && world.getEntity(`${CALIBRATED_SAMPLE_ID}--shell`)?.components.surface,
    'real Map load preserves ordinary tags, Light and Surface ownership');
    api.select(CALIBRATED_SAMPLE_CORE_ID);
    check(api.getSelectedCompound()?.id === CALIBRATED_SAMPLE_ID
        && doc.querySelector('.cyclops-map-inspector').textContent.includes(CALIBRATED_SAMPLE_DEFINITION_ID),
    'one sample part selects the complete reusable sample composition');
    const sampleStart = new Map(sampleIds.map((id) => [id, { ...world.getEntity(id).position }]));
    const xControl = doc.querySelector('.cyclops-map-inspector input[type="number"]');
    change(xControl, world.getEntity(CALIBRATED_SAMPLE_CORE_ID).position.x + 6);
    check(sampleIds.every((id) => closeEnough(world.getEntity(id).position.x, sampleStart.get(id).x + 6, 0.01))
        && api.history.undo(),
    'sample moves as one authored composition and uses existing undo');
    check(api.history.redo() && api.history.undo()
        && sampleIds.every((id) => closeEnough(world.getEntity(id).position.x, sampleStart.get(id).x, 0.01)),
    'sample redo is deterministic and source placement restores cleanly');
    api.select(`${CALIBRATED_SAMPLE_ID}--shell`);
    const reflectivity = doc.querySelector('[data-surface-field="reflectivity"]');
    const originalReflectivity = world.getEntity(`${CALIBRATED_SAMPLE_ID}--shell`).components.surface.reflectivity;
    change(reflectivity, 0.31);
    check(world.getEntity(`${CALIBRATED_SAMPLE_ID}--shell`).components.surface.reflectivity === 0.31
        && api.history.undo(),
    'the ordinary sample Surface is authored through the existing Inspector and undo');
    check(api.history.redo() && api.history.undo()
        && world.getEntity(`${CALIBRATED_SAMPLE_ID}--shell`).components.surface.reflectivity === originalReflectivity,
    'sample Surface redo is deterministic without special object authoring');
    const authoredBytes = JSON.stringify(api.serializeCurrent());
    api.loadMap(JSON.parse(authoredBytes));
    world = api.getWorld();
    const reloadedBytes = JSON.stringify(api.serializeCurrent());
    check(reloadedBytes === authoredBytes
        && JSON.parse(reloadedBytes).entities.filter((entry) => sampleIds.includes(entry.id)).length === sampleIds.length,
    'author → undo/redo → save → reload preserves the complete creation byte-identically');
    const authoredEvents = [...doc.querySelector('[data-scene-preview-control]').options].map((option) => option.value);
    check([FAR_SIDE_SERVICE_EVENT, FAR_SIDE_SERVICE_COMPLETE_EVENT, ...sampleEvents]
        .every((event) => authoredEvents.includes(event)),
    'the real Scene panel exposes production, pickup, return and explicit handoff');

    const beforePlay = JSON.stringify(api.serializeCurrent());
    startPlay(doc);
    await frame(win);
    let play = api.playMode;
    const initialEntityCount = [...play.world.allEntities()].length;
    const sampleWorldStart = new Map(sampleIds.map((id) => [id, { ...play.world.getEntity(id).position }]));
    const gateWorldStart = new Map(movingGateIds.map((id) => [id, { ...play.world.getEntity(id).position }]));
    const initialNow = win.performance.now();
    check(sampleIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === CALIBRATED_SAMPLE_WITHHELD_CLIP
        && play.presentation.getState(play.world.getEntity(id), initialNow).visible === false),
    'PLAY starts with one authored sample identity genuinely withheld from presentation');
    play.light.update(initialNow);
    check(play.light._sources.every((entry) => entry.sourceEntityId !== CALIBRATED_SAMPLE_CORE_ID),
    'the withheld sample contributes no visible Light before successful work');
    const prematureRelease = play.moveNetwork.requestMove(SAMPLE_RELEASE_MOVE_ID, { cause: 'release-before-service' });
    const prematurePickup = play.moveNetwork.requestMove(SAMPLE_PICKUP_MOVE_ID, { cause: 'pickup-before-production' });
    check(!prematureRelease.accepted && !prematurePickup.accepted
        && play.spatial.getActiveTranslationFollows().length === 0,
    'sample is unavailable for production or pickup at initial PLAY state');

    completePriorLifecycle(play, { cargoIds, scannerIds, hoistAIds, hoistBIds, recipientIds, sledIds });
    check(closeEnough(play.world.getEntity(cargoIds[0]).position.x, THIRD_DESTINATION_POSITION.x, 0.1),
    'the exact genuine upstream cargo reaches the established controller path');
    const positionRequest = play.moveNetwork.requestMove(GATE_CARGO_POSITION_MOVE_ID, { cause: 'sample-return-position-cargo' });
    setSlotTime(play, cargoIds, 1140, 'transient');
    trigger(play, CARGO_POSITION_ARRIVE_EVENT);
    play.moveNetwork.update();
    check(positionRequest.accepted
        && closeEnough(play.world.getEntity(cargoIds[0]).position.x, INSTALLATION_DOCK_POSITION.x, 0.1),
    'the original cargo is positioned through the real controller');
    const installRequest = play.moveNetwork.requestMove(GATE_INSTALL_MOVE_ID, { cause: 'sample-return-open-gate' });
    setSlotTime(play, machineActuatorIds, 1240, 'ambient');
    setSlotTime(play, movingGateIds, 1340, 'ambient');
    trigger(play, MACHINE_ACTIVATION_ARRIVE_EVENT);
    play.moveNetwork.update();
    check(installRequest.accepted
        && movingGateIds.every((id) => play.world.getEntity(id).position.y < gateWorldStart.get(id).y - 90)
        && movingGateIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === GATE_OPEN_CLIP),
    'real cargo installation opens the existing gate before sample work');
    const crossRequest = play.moveNetwork.requestMove(TRAVELLER_CROSS_MOVE_ID, { cause: 'sample-return-cross' });
    setSlotTime(play, travellerIds, 790, 'transient');
    trigger(play, TRAVELLER_INTERRUPT_EVENT);
    const crossingPausedAt = play.presentation.getActiveMotion(OPEN_GATE_TRAVELLER_CORE_ID, 'transient').timeMs;
    trigger(play, TRAVELLER_RESUME_EVENT);
    check(crossRequest.accepted
        && closeEnough(play.presentation.getActiveMotion(OPEN_GATE_TRAVELLER_CORE_ID, 'transient').timeMs, crossingPausedAt, 20),
    'the same trolley crosses through the gate with existing interruption/resume');
    setSlotTime(play, travellerIds, 1640, 'transient');
    trigger(play, TRAVELLER_ARRIVE_EVENT);
    play.moveNetwork.update();
    check(closeEnough(play.world.getEntity(OPEN_GATE_TRAVELLER_CORE_ID).position.x, TRAVELLER_FAR_POSITION.x, 0.1),
    'the trolley commits its genuine far-side World position');
    const closeRequest = play.moveNetwork.requestMove(GATE_REMOVE_MOVE_ID, { cause: 'sample-return-close-behind' });
    setSlotTime(play, cargoIds, 940, 'transient');
    setSlotTime(play, machineActuatorIds, 840, 'ambient');
    setSlotTime(play, movingGateIds, 1140, 'ambient');
    trigger(play, MACHINE_REMOVE_ARRIVE_EVENT);
    play.moveNetwork.update();
    check(closeRequest.accepted
        && movingGateIds.every((id) => closeEnough(play.world.getEntity(id).position.y, gateWorldStart.get(id).y, 0.1)),
    'the real gate closes behind the trolley before local production');
    const approachRequest = play.moveNetwork.requestMove(FAR_SIDE_APPROACH_MOVE_ID, { cause: 'sample-return-approach-relay' });
    setSlotTime(play, travellerIds, 1090, 'transient');
    trigger(play, FAR_SIDE_APPROACH_ARRIVE_EVENT);
    play.moveNetwork.update();
    check(approachRequest.accepted
        && sampleIds.every((id) => play.presentation.getState(play.world.getEntity(id), win.performance.now()).visible === false),
    'arrival at the relay leaves the sample withheld and performs no production');

    const serviceRequest = play.moveNetwork.requestMove(FAR_SIDE_SERVICE_MOVE_ID, { cause: 'begin-sample-calibration' });
    setSlotTime(play, serviceIds, 570, 'ambient');
    const serviceInterrupt = play.moveNetwork.requestMove(FAR_SIDE_SERVICE_INTERRUPT_MOVE_ID, { cause: 'interrupt-before-sample' });
    check(serviceRequest.accepted && serviceInterrupt.accepted
        && sampleIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === CALIBRATED_SAMPLE_WITHHELD_CLIP)
        && [...play.world.allEntities()].length === initialEntityCount,
    'interrupted service produces no sample presentation and no duplicate entity');
    const pausedServiceAt = play.presentation.getActiveMotion(serviceIds[0], 'ambient').timeMs;
    const serviceResume = play.moveNetwork.requestMove(FAR_SIDE_SERVICE_RESUME_MOVE_ID, { cause: 'resume-before-sample' });
    check(serviceResume.accepted
        && closeEnough(play.presentation.getActiveMotion(serviceIds[0], 'ambient').timeMs, pausedServiceAt, 24),
    'service resumes its existing playhead while the sample remains unavailable');
    setSlotTime(play, serviceIds, 1290, 'ambient');
    play.moveNetwork.update();
    const releaseRequest = play.moveNetwork.requestMove(SAMPLE_RELEASE_MOVE_ID, { cause: 'complete-and-release-one-sample' });
    const releaseNow = win.performance.now();
    check(releaseRequest.accepted && releaseRequest.sceneEvent === FAR_SIDE_SERVICE_COMPLETE_EVENT
        && sampleIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === SAMPLE_RELEASE_CLIP
            && play.presentation.getState(play.world.getEntity(id), releaseNow).visible),
    'successful explicit completion replaces withholding and releases the sample');
    check([...play.world.allEntities()].length === initialEntityCount
        && play.world.compounds.filter((entry) => entry.id === CALIBRATED_SAMPLE_ID).length === 1
        && sampleIds.every((id) => play.world.getEntity(id)),
    'release exposes exactly one stable authored sample identity without spawning');
    const afterFirstReleaseCount = [...play.world.allEntities()].length;
    trigger(play, FAR_SIDE_SERVICE_COMPLETE_EVENT);
    check([...play.world.allEntities()].length === afterFirstReleaseCount
        && sampleIds.every((id) => play.presentation.getState(play.world.getEntity(id), win.performance.now()).visible),
    'repeated explicit completion only replays reveal presentation and cannot duplicate the sample');
    const productionHistory = play.scene.getRecentEvents(24);
    setSlotTime(play, sampleIds, 560, 'ambient');
    play.moveNetwork.update();
    const pickupRequest = play.moveNetwork.requestMove(SAMPLE_PICKUP_MOVE_ID, { cause: 'explicit-sample-pickup' });
    const relations = play.spatial.getActiveTranslationFollows();
    check(pickupRequest.accepted && pickupRequest.sceneEvent === SAMPLE_PICKUP_EVENT
        && relations.length === sampleIds.length
        && relations.every((entry) => entry.carrierId === OPEN_GATE_TRAVELLER_CORE_ID),
    'explicit pickup establishes one existing translation-follow per sample part');
    check(sampleIds.every((id) => play.presentation.getActiveMotion(id, 'transient')?.clip.id === SAMPLE_PICKUP_CLIP),
    'pickup acknowledgement remains ordinary sample Motion, not inventory state');
    setSlotTime(play, sampleIds, 390, 'transient');
    play.moveNetwork.update();
    const sampleBeforeDepart = { ...play.world.getEntity(CALIBRATED_SAMPLE_CORE_ID).position };
    const departRequest = play.moveNetwork.requestMove(FAR_SIDE_DEPART_MOVE_ID, { cause: 'carry-sample-to-closed-gate' });
    setSlotTime(play, travellerIds, 1020, 'transient');
    trigger(play, FAR_SIDE_DEPART_ARRIVE_EVENT);
    play.moveNetwork.update();
    check(departRequest.accepted
        && play.world.getEntity(CALIBRATED_SAMPLE_CORE_ID).position.y > sampleBeforeDepart.y + 55
        && play.spatial.inspectRelationship(CALIBRATED_SAMPLE_CORE_ID),
    'trolley carries and commits the same sample to the far side of the closed gate');
    const blockedReturn = play.moveNetwork.requestMove(TRAVELLER_RETURN_MOVE_ID, { cause: 'sample-return-while-closed' });
    check(!blockedReturn.accepted && blockedReturn.reason === 'not-linked'
        && play.spatial.inspectRelationship(CALIBRATED_SAMPLE_CORE_ID),
    'the carried sample does not bypass the legitimately closed gate');

    const repositionRequest = play.moveNetwork.requestMove(GATE_CARGO_REPOSITION_MOVE_ID, { cause: 'sample-return-reposition-cargo' });
    setSlotTime(play, cargoIds, 1140, 'transient');
    trigger(play, CARGO_REPOSITION_ARRIVE_EVENT);
    play.moveNetwork.update();
    const reinstallRequest = play.moveNetwork.requestMove(GATE_REINSTALL_MOVE_ID, { cause: 'sample-return-reinstall' });
    setSlotTime(play, machineActuatorIds, 1240, 'ambient');
    setSlotTime(play, movingGateIds, 1340, 'ambient');
    trigger(play, MACHINE_REINSTALL_ARRIVE_EVENT);
    play.moveNetwork.update();
    check(repositionRequest.accepted && reinstallRequest.accepted
        && movingGateIds.every((id) => play.world.getEntity(id).position.y < gateWorldStart.get(id).y - 90),
    'the exact cargo/controller cause reopens the gate for the sample return');
    const returnRequest = play.moveNetwork.requestMove(TRAVELLER_RETURN_MOVE_ID, { cause: 'carry-sample-through-gate' });
    const sampleBeforeReturn = { ...play.world.getEntity(CALIBRATED_SAMPLE_CORE_ID).position };
    const returnMidAt = setSlotTime(play, travellerIds, 720, 'transient');
    const trolleyMid = play.spatial.inspect(OPEN_GATE_TRAVELLER_CORE_ID, { slot: 'transient', nowMs: returnMidAt });
    const sampleMid = play.spatial.inspect(CALIBRATED_SAMPLE_CORE_ID, { slot: 'transient', nowMs: returnMidAt });
    check(returnRequest.accepted && sampleMid.inheritedTranslation.x < -70
        && closeEnough(sampleMid.inheritedTranslation.x, trolleyMid.motionTranslation.x, 0.1),
    'sample stays spatially coherent with the trolley inside the return traversal');
    const interruptReturn = play.moveNetwork.requestMove(SAMPLE_RETURN_INTERRUPT_MOVE_ID, { cause: 'interrupt-return-with-sample' });
    const pausedReturnAt = play.presentation.getActiveMotion(OPEN_GATE_TRAVELLER_CORE_ID, 'transient').timeMs;
    check(interruptReturn.accepted
        && play.presentation.getActiveMotion(OPEN_GATE_TRAVELLER_CORE_ID, 'transient').paused
        && play.world.getEntity(CALIBRATED_SAMPLE_CORE_ID).position.x < sampleBeforeReturn.x - 70,
    'interruption commits carrier and sample World positions exactly once');
    const resumeReturn = play.moveNetwork.requestMove(SAMPLE_RETURN_RESUME_MOVE_ID, { cause: 'resume-return-with-sample' });
    check(resumeReturn.accepted
        && closeEnough(play.presentation.getActiveMotion(OPEN_GATE_TRAVELLER_CORE_ID, 'transient').timeMs, pausedReturnAt, 24)
        && play.spatial.inspectRelationship(CALIBRATED_SAMPLE_CORE_ID),
    'return resumes the same playhead and translation-follow relationship');
    setSlotTime(play, travellerIds, 1540, 'transient');
    trigger(play, TRAVELLER_RETURN_ARRIVE_EVENT);
    play.moveNetwork.update();
    check(closeEnough(play.world.getEntity(OPEN_GATE_TRAVELLER_CORE_ID).position.x, TRAVELLER_START_POSITION.x, 0.1)
        && closeEnough(play.world.getEntity(CALIBRATED_SAMPLE_CORE_ID).position.x, TRAVELLER_START_POSITION.x, 0.1),
    'Spatial Commit brings trolley and the same sample to the near side');
    const approachReceiver = play.moveNetwork.requestMove(SAMPLE_RECEIVER_APPROACH_MOVE_ID, { cause: 'approach-existing-receiver' });
    const receiverImpulseBefore = play.manaic.getLastImpulse()?.impulse.id ?? null;
    setSlotTime(play, travellerIds, 1160, 'transient');
    trigger(play, SAMPLE_RECEIVER_ARRIVE_EVENT);
    play.moveNetwork.update();
    check(approachReceiver.accepted
        && closeEnough(play.world.getEntity(OPEN_GATE_TRAVELLER_CORE_ID).position.x, SAMPLE_RECEIVER_TROLLEY_POSITION.x, 0.1)
        && closeEnough(play.world.getEntity(OPEN_GATE_TRAVELLER_CORE_ID).position.y, SAMPLE_RECEIVER_TROLLEY_POSITION.y, 0.1),
    'the loaded trolley explicitly approaches the existing near-side receiver');
    check(play.spatial.inspectRelationship(CALIBRATED_SAMPLE_CORE_ID)
        && (play.manaic.getLastImpulse()?.impulse.id ?? null) === receiverImpulseBefore,
    'arrival alone keeps the sample with its carrier and is not receiver acceptance');
    const sampleAtReceiver = { ...play.world.getEntity(CALIBRATED_SAMPLE_CORE_ID).position };
    const handoffRequest = play.moveNetwork.requestMove(SAMPLE_HANDOFF_MOVE_ID, { cause: 'explicit-existing-receiver-handoff' });
    const handoffImpulse = play.manaic.getLastImpulse();
    const handoffReceivers = acceptedReceivers(handoffImpulse);
    check(handoffRequest.accepted && handoffRequest.sceneEvent === SAMPLE_HANDOFF_EVENT
        && play.spatial.getActiveTranslationFollows().filter((entry) => sampleIds.includes(entry.followerId)).length === 0,
    'explicit handoff releases every temporary sample relationship');
    check(sampleIds.every((id) => play.world.getEntity(id))
        && closeEnough(play.world.getEntity(CALIBRATED_SAMPLE_CORE_ID).position.x, sampleAtReceiver.x, 0.1)
        && play.presentation.getActiveMotion(CALIBRATED_SAMPLE_CORE_ID, 'transient')?.clip.id === SAMPLE_HANDOFF_CLIP,
    'the same sample remains present and identifiable after acceptance');
    check(handoffImpulse?.impulse.profileId === SAMPLE_HANDOFF_PROFILE
        && handoffImpulse?.impulse.sourceEvent.event === SAMPLE_HANDOFF_EVENT
        && handoffReceivers.some((receiver) => receiver.domain === 'light' && receiver.receiverId === SAMPLE_RECEIVER_LIGHT_ID)
        && handoffReceivers.some((receiver) => receiver.domain === 'surface' && receiver.receiverId === SAMPLE_RECEIVER_SURFACE_ID),
    'the existing receiver answers through genuine Manaic → Light/Surface ownership');
    check(play.presentation.getActiveMotion(SAMPLE_RECEIVER_LIGHT_ID, 'transient')?.clip.id === SAMPLE_RECEIVER_ACK_CLIP
        && play.light.getManaicResponseProvenance(SAMPLE_RECEIVER_LIGHT_ID)?.sourceEvent?.event === SAMPLE_HANDOFF_EVENT
        && play.reflection.getSurfaceResponseProvenance(SAMPLE_RECEIVER_SURFACE_ID)?.sourceEvent?.event === SAMPLE_HANDOFF_EVENT,
    'receiver Motion and domain provenance preserve the explicit handoff cause');

    const finalEntityCount = [...play.world.allEntities()].length;
    const duplicateHandoff = play.moveNetwork.requestMove(SAMPLE_HANDOFF_MOVE_ID, { cause: 'duplicate-handoff' });
    check(!duplicateHandoff.accepted && finalEntityCount === initialEntityCount
        && [...play.world.allEntities()].length === initialEntityCount,
    'completed handoff cannot create or accept a duplicate sample result');
    const recentMoves = play.moveNetwork.getRecent(48);
    const recentScene = play.scene.getRecentEvents(24);
    check(productionHistory.some((entry) => entry.event === FAR_SIDE_SERVICE_EVENT)
        && productionHistory.some((entry) => entry.event === FAR_SIDE_SERVICE_COMPLETE_EVENT)
        && recentScene.some((entry) => entry.event === SAMPLE_HANDOFF_EVENT)
        && recentMoves.some((entry) => entry.type === 'move.rejected' && entry.moveId === TRAVELLER_RETURN_MOVE_ID)
        && recentMoves.length <= 24 && recentScene.length <= 24,
    'bounded provenance preserves production, blocked return and final handoff');
    check(play.scene.inspectBinding(FAR_SIDE_SERVICE_COMPLETE_EVENT)[0]?.responses.some((response) => response.effect === SAMPLE_RELEASE_CLIP)
        && play.scene.inspectBinding(SAMPLE_PICKUP_EVENT)[0]?.responses.some((response) => response.effect === 'establish-translation-follow')
        && play.scene.inspectBinding(SAMPLE_HANDOFF_EVENT)[0]?.responses.some((response) => response.effect === SAMPLE_HANDOFF_PROFILE),
    'inspection explains completion → presence → pickup → handoff → receiver response');
    const duringPlayMap = api.serializeCurrent();
    check(JSON.stringify(duringPlayMap) === beforePlay
        && !('sampleState' in duringPlayMap) && !('productionState' in duringPlayMap)
        && !('ownershipState' in duringPlayMap) && !('inventoryState' in duringPlayMap),
    'presence, current position, relationships and production history never enter authored MapData');

    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
    'STOP discards the full produced-object runtime and restores authored bytes exactly');
    startPlay(doc);
    await frame(win);
    play = api.playMode;
    const restartNow = win.performance.now();
    check(sampleIds.every((id) => closeEnough(play.world.getEntity(id).position.x, sampleWorldStart.get(id).x, 0.01)
        && closeEnough(play.world.getEntity(id).position.y, sampleWorldStart.get(id).y, 0.01)
        && play.presentation.getState(play.world.getEntity(id), restartNow).visible === false),
    'fresh PLAY restores the sample at its authored relay position and withholds it again');
    check(play.moveNetwork.currentMoveId === GATE_CLOSED_MOVE_ID
        && play.spatial.getActiveTranslationFollows().length === 0
        && play.manaic.getLastImpulse()?.impulse.profileId !== SAMPLE_HANDOFF_PROFILE,
    'fresh PLAY contains no stale production, relationship, route or receiver state');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
    'save/reload → produce/carry/return/handoff → STOP remains byte-identical');

    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__calibratedSampleReturnV1 = { map, frame: iframe };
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
