import {
    OPEN_GATE_TRAVERSAL_SCENE_ID,
    OPEN_GATE_TRAVELLER_ID,
    OPEN_GATE_TRAVELLER_DEFINITION_ID,
    OPEN_GATE_TRAVELLER_CORE_ID,
    OPEN_GATE_PASSAGE_SURFACE_ID,
    TRAVELLER_WAIT_EVENT,
    TRAVELLER_CROSS_EVENT,
    TRAVELLER_INTERRUPT_EVENT,
    TRAVELLER_RESUME_EVENT,
    TRAVELLER_ARRIVE_EVENT,
    CARGO_REPOSITION_EVENT,
    CARGO_REPOSITION_ARRIVE_EVENT,
    MACHINE_REINSTALL_EVENT,
    MACHINE_REINSTALL_ARRIVE_EVENT,
    TRAVELLER_RETURN_EVENT,
    TRAVELLER_RETURN_ARRIVE_EVENT,
    TRAVELLER_CROSS_CLIP,
    TRAVELLER_RETURN_CLIP,
    CARGO_REPOSITION_CLIP,
    GATE_REOPEN_CLIP,
    OPEN_GATE_MOVE_NETWORK_ID,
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
    TRAVELLER_TRAVEL,
    createOpenGateTraversalMapData,
    getOpenGateTravellerPartIds,
} from '../src/content/seed/openGateTraversalVignette.js?v=open-gate-traversal-v1-1';
import { OPEN_GATE_TRAVELLER_TAG } from '../src/content/openGateTravellerContent.js?v=open-gate-traversal-v1-1';
import {
    INSTALLATION_GATE_ID,
    INSTALLATION_GATE_DEFINITION_ID,
    INSTALLATION_GATE_ANCHOR,
    INSTALLATION_DOCK_POSITION,
    CARGO_POSITION_INTERRUPT_EVENT,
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
    MACHINE_ACTIVATION_PROFILE,
    createProcessedCargoInstallationMapData,
    getInstallationGatePartIds,
    getInstallationGateMovingPartIds,
    getInstallationMachinePartIds,
} from '../src/content/seed/processedCargoInstallationVignette.js?v=processed-cargo-installation-v1-1';
import {
    OUTFLOW_TRANSFER_SLED_CARRIER_ID,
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

async function bootMap() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?open-gate-traversal-validation=${Date.now()}`;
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

function completeThirdMechanism(play, { sledIds }) {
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
    const previousMap = createProcessedCargoInstallationMapData();
    const map = createOpenGateTraversalMapData();
    const sourceBytes = JSON.stringify(map);
    const travellerIds = getOpenGateTravellerPartIds();
    const cargoIds = getWorkshopCargoPartIds();
    const sledIds = getOutflowTransferSledPartIds();
    const recipientIds = getDownstreamRecipientPartIds();
    const scannerIds = getCalibrationScannerPartIds();
    const hoistAIds = getHoistAPartIds();
    const hoistBIds = getHoistBPartIds();
    const gateIds = getInstallationGatePartIds();
    const movingGateIds = getInstallationGateMovingPartIds();
    const machineIds = getInstallationMachinePartIds();
    const actuatorIds = map.entities.filter((entry) => machineIds.includes(entry.id)
        && ['installation-machine-rotor', 'installation-machine-actuator'].includes(entry.definition)).map((entry) => entry.id);
    const traversalEvents = [TRAVELLER_WAIT_EVENT, TRAVELLER_CROSS_EVENT, TRAVELLER_INTERRUPT_EVENT,
        TRAVELLER_RESUME_EVENT, TRAVELLER_ARRIVE_EVENT, CARGO_REPOSITION_EVENT,
        CARGO_REPOSITION_ARRIVE_EVENT, MACHINE_REINSTALL_EVENT, MACHINE_REINSTALL_ARRIVE_EVENT,
        TRAVELLER_RETURN_EVENT, TRAVELLER_RETURN_ARRIVE_EVENT];

    check(map.sceneId === OPEN_GATE_TRAVERSAL_SCENE_ID
        && map.compounds.length === previousMap.compounds.length + 1,
    'the new creation adds exactly one independent ordinary traveller to the installation world');
    check(map.compounds.find((entry) => entry.id === INSTALLATION_GATE_ID)?.definitionId === INSTALLATION_GATE_DEFINITION_ID
        && gateIds.every((id) => map.entities.filter((entry) => entry.id === id).length === 1),
    'the actual existing installation gate is reused exactly once rather than replaced by a test gate');
    check(map.compounds.find((entry) => entry.id === WORKSHOP_CARGO_ID)?.childIds.join('|') === cargoIds.join('|')
        && cargoIds.every((id) => map.entities.filter((entry) => entry.id === id).length === 1),
    'the exact original processed cargo remains the sole activation participant');
    check(map.compounds.find((entry) => entry.id === OPEN_GATE_TRAVELLER_ID)?.childIds.join('|') === travellerIds.join('|')
        && map.compoundDefinitions.find((entry) => entry.id === OPEN_GATE_TRAVELLER_DEFINITION_ID)?.children.length === 7,
    'the inspection trolley is a reusable seven-part ordinary Compound');
    check(TRAVELLER_START_POSITION.x < INSTALLATION_GATE_ANCHOR.x - 60
        && TRAVELLER_FAR_POSITION.x > INSTALLATION_GATE_ANCHOR.x + 60
        && TRAVELLER_TRAVEL.x === 244,
    'authored start and destination visibly place the traveller on opposite sides of the real gate');
    check(map.entities.some((entry) => entry.id === OPEN_GATE_PASSAGE_SURFACE_ID)
        && map.motionClips.some((clip) => clip.id === TRAVELLER_CROSS_CLIP)
        && map.motionClips.some((clip) => clip.id === TRAVELLER_RETURN_CLIP),
    'the passage and both crossing directions use ordinary Surface and Motion content');
    check(traversalEvents.every((event) => map.sceneDefinition.bindings.some((binding) => binding.event === event)),
    'wait, crossing, interruption, commit, reinstallation and return are explicit Scene meanings');
    check(map.moveNetworkDefinition.id === OPEN_GATE_MOVE_NETWORK_ID
        && map.moveNetworkDefinition.initialMoveId === GATE_CLOSED_MOVE_ID
        && map.moveNetworkDefinition.subject.compoundId === OPEN_GATE_TRAVELLER_ID,
    'one existing Move Network describes the independent traveller world-consequence sequence');
    check(!map.moveNetworkDefinition.links.some((link) => link.from === GATE_CLOSED_MOVE_ID && link.to === TRAVELLER_CROSS_MOVE_ID)
        && map.moveNetworkDefinition.links.some((link) => link.from === GATE_INSTALL_MOVE_ID && link.to === TRAVELLER_CROSS_MOVE_ID),
    'closed world meaning withholds crossing while completed installation makes it authoritatively available');
    check(!map.moveNetworkDefinition.links.some((link) => link.from === GATE_REMOVE_MOVE_ID && link.to === TRAVELLER_RETURN_MOVE_ID)
        && map.moveNetworkDefinition.links.some((link) => link.from === GATE_REINSTALL_MOVE_ID && link.to === TRAVELLER_RETURN_MOVE_ID),
    'cargo removal re-blocks return and explicit reinstallation makes return available again');
    check(map.moveNetworkDefinition.moves.length === 8
        && map.moveNetworkDefinition.routes[0].moveIds.length === 7,
    'the semantic sequence is finite authored content rather than path search or automatic routing');
    check(!('gateState' in map) && !('worldPredicates' in map) && !('collision' in map)
        && !('navigation' in map) && !('capabilities' in map),
    'MapData adds no gate-state, predicate, collision, navigation or capability model');

    const [seedSource, contentSource] = await Promise.all([
        fetch('../src/content/seed/openGateTraversalVignette.js').then((response) => response.text()),
        fetch('../src/content/openGateTravellerContent.js').then((response) => response.text()),
    ]);
    check(!/class\s+\w*(?:Gate|Condition|Predicate|Collision|Navigation|Capability)System|new\s+\w*(?:Gate|Condition|Predicate|Collision|Navigation|Capability)System/.test(seedSource + contentSource)
        && !/drawplayer|zilo/i.test(seedSource + contentSource),
    'the creation adds no special runtime system and has no DrawPlayer or Zilo dependency');

    const iframe = await bootMap();
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    const api = win.__cyclopsMap;
    api.loadMap(structuredClone(map));
    await frame(win);
    let world = api.getWorld();

    check(travellerIds.every((id) => world.getEntity(id)?.tags.has(OPEN_GATE_TRAVELLER_TAG))
        && world.getEntity(OPEN_GATE_PASSAGE_SURFACE_ID)?.components.surface,
    'real Map loading reconstructs the trolley and passage through ordinary domain ownership');
    api.select(travellerIds[0]);
    check(api.getSelectedCompound()?.id === OPEN_GATE_TRAVELLER_ID
        && doc.querySelector('.cyclops-map-inspector').textContent.includes(OPEN_GATE_TRAVELLER_DEFINITION_ID),
    'selecting one trolley part lets the author select the independent traveller as one composition');
    const authoredStart = new Map(travellerIds.map((id) => [id, { ...world.getEntity(id).position }]));
    const xControl = doc.querySelector('.cyclops-map-inspector input[type="number"]');
    change(xControl, world.getEntity(travellerIds[0]).position.x + 6);
    check(travellerIds.every((id) => closeEnough(world.getEntity(id).position.x, authoredStart.get(id).x + 6, 0.01))
        && api.history.undo(),
    'the ordinary trolley moves as one authored Compound and uses existing undo');
    check(api.history.redo() && api.history.undo()
        && travellerIds.every((id) => closeEnough(world.getEntity(id).position.x, authoredStart.get(id).x, 0.01)),
    'trolley redo is deterministic and returns to source-authored position');
    const authoredBytes = JSON.stringify(api.serializeCurrent());
    api.loadMap(JSON.parse(authoredBytes));
    world = api.getWorld();
    check(authoredBytes === sourceBytes && JSON.stringify(api.serializeCurrent()) === sourceBytes,
    'author → save → reload preserves the open-gate creation byte-identically');
    const authoredEvents = [...doc.querySelector('[data-scene-preview-control]').options].map((option) => option.value);
    check(traversalEvents.every((event) => authoredEvents.includes(event))
        && authoredEvents.includes(MACHINE_INSTALL_EVENT),
    'the real Scene panel exposes traversal semantics beside the existing genuine installation event');
    check(doc.querySelector('#map-move-network-panel').textContent.includes(`Subject: ${OPEN_GATE_TRAVELLER_ID}`)
        && doc.querySelector('#map-move-network-panel').textContent.includes('Wait — Gate Closed'),
    'the real Choreography Web exposes the traveller and its closed initial world meaning');

    const beforePlay = JSON.stringify(api.serializeCurrent());
    startPlay(doc);
    await frame(win);
    let play = api.playMode;
    const travellerSource = new Map(travellerIds.map((id) => [id, { ...play.world.getEntity(id).position }]));
    const gateSource = new Map(movingGateIds.map((id) => [id, { ...play.world.getEntity(id).position }]));
    const entityCount = [...play.world.allEntities()].length;
    play.moveNetwork.update();
    check(play.moveNetwork.currentMoveId === GATE_CLOSED_MOVE_ID
        && play.moveNetwork.getInspection().networkId === OPEN_GATE_MOVE_NETWORK_ID,
    'PLAY begins in the explicitly authored closed-gate world situation');
    check(closeEnough(play.world.getEntity(OPEN_GATE_TRAVELLER_CORE_ID).position.x, TRAVELLER_START_POSITION.x, 0.01)
        && closeEnough(play.world.getEntity(movingGateIds[0]).position.y, gateSource.get(movingGateIds[0]).y, 0.01),
    'the traveller starts independently on the near side while the real gate is visibly closed');
    const closedRequest = play.moveNetwork.requestMove(TRAVELLER_CROSS_MOVE_ID, { cause: 'attempt-while-gate-closed' });
    check(!closedRequest.accepted && closedRequest.reason === 'not-linked',
    'a passage request is honestly rejected while the gate is closed');
    check(travellerIds.every((id) => play.presentation.getActiveMotion(id, 'transient')?.clip.id !== TRAVELLER_CROSS_CLIP)
        && closeEnough(play.world.getEntity(OPEN_GATE_TRAVELLER_CORE_ID).position.x, TRAVELLER_START_POSITION.x, 0.01),
    'closed-gate rejection starts no crossing animation and leaves traveller World truth untouched');
    check(play.moveNetwork.getRecent(8).some((entry) => entry.type === 'move.rejected'
        && entry.moveId === TRAVELLER_CROSS_MOVE_ID),
    'the rejected closed passage request is inspectable in bounded Move Network provenance');

    const calibratedAt = completePriorLifecycle(play, { cargoIds, scannerIds, hoistAIds, hoistBIds, recipientIds });
    completeThirdMechanism(play, { sledIds });
    check(closeEnough(play.world.getEntity(cargoIds[0]).position.x, THIRD_DESTINATION_POSITION.x, 0.1)
        && play.spatial.getActiveTranslationFollows().length === 0,
    'the full real upstream chain leaves the exact processed cargo independently beside the controller');
    check(cargoIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === CARGO_CALIBRATED_CLIP)
        && play.presentation.getState(play.world.getEntity(cargoIds[0]), calibratedAt + 9000).brightness > 1.1,
    'the cargo legitimate processed expression remains present without hidden quality state');

    const positionRequest = play.moveNetwork.requestMove(GATE_CARGO_POSITION_MOVE_ID, { cause: 'enable-passage-position-cargo' });
    check(positionRequest.accepted && cargoIds.every((id) => play.presentation.getActiveMotion(id, 'transient')?.clip.id === CARGO_DOCK_CLIP),
    'the real activation chain begins with explicit cargo positioning');
    const positionMidAt = setSlotTime(play, cargoIds, 470, 'transient');
    const positionBeforeInterrupt = play.spatial.inspect(cargoIds[0], { slot: 'transient', nowMs: positionMidAt }).presentedPosition;
    trigger(play, CARGO_POSITION_INTERRUPT_EVENT);
    const positionPlayhead = play.presentation.getActiveMotion(cargoIds[0], 'transient').timeMs;
    check(closeEnough(play.spatial.inspect(cargoIds[0], { slot: 'transient' }).presentedPosition.y, positionBeforeInterrupt.y, 1.2)
        && play.presentation.getActiveMotion(cargoIds[0], 'transient').paused,
    'cargo positioning interruption commits its visible point without snap');
    const positionResume = play.moveNetwork.requestMove(GATE_CARGO_POSITION_MOVE_ID, { cause: 'resume-enable-passage-position' });
    check(positionResume.accepted
        && closeEnough(play.presentation.getActiveMotion(cargoIds[0], 'transient').timeMs, positionPlayhead, 16),
    'the existing self-link resumes cargo positioning from the same playhead');
    setSlotTime(play, cargoIds, 1140, 'transient');
    trigger(play, CARGO_POSITION_ARRIVE_EVENT);
    check(closeEnough(play.world.getEntity(cargoIds[0]).position.x, INSTALLATION_DOCK_POSITION.x, 0.1)
        && closeEnough(play.world.getEntity(cargoIds[0]).position.y, INSTALLATION_DOCK_POSITION.y - 1, 0.1),
    'cargo position commits truthfully inside the real controller docking collar');

    play.moveNetwork.update();
    const installRequest = play.moveNetwork.requestMove(GATE_INSTALL_MOVE_ID, { cause: 'enable-passage-explicit-install' });
    check(installRequest.accepted && installRequest.sceneEvent === MACHINE_INSTALL_EVENT
        && movingGateIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === GATE_OPEN_CLIP),
    'explicit machine.install begins the real controller and gate activation chain');
    const activationMidAt = setSlotTime(play, [...actuatorIds, ...movingGateIds], 650, 'ambient');
    const gateBeforeInterrupt = play.spatial.inspect(movingGateIds[0], { slot: 'ambient', nowMs: activationMidAt }).presentedPosition;
    trigger(play, MACHINE_ACTIVATION_INTERRUPT_EVENT);
    const gatePlayhead = play.presentation.getActiveMotion(movingGateIds[0], 'ambient').timeMs;
    check(closeEnough(play.spatial.inspect(movingGateIds[0], { slot: 'ambient' }).presentedPosition.y, gateBeforeInterrupt.y, 1.2)
        && movingGateIds.every((id) => play.presentation.getActiveMotion(id, 'ambient').paused),
    'gate activation interruption commits the real gate without snap');
    trigger(play, MACHINE_ACTIVATION_RESUME_EVENT);
    check(movingGateIds.every((id) => !play.presentation.getActiveMotion(id, 'ambient').paused)
        && closeEnough(play.presentation.getActiveMotion(movingGateIds[0], 'ambient').timeMs, gatePlayhead, 16),
    'the real gate resumes its existing activation playhead');
    setSlotTime(play, actuatorIds, 1240, 'ambient');
    setSlotTime(play, movingGateIds, 1340, 'ambient');
    trigger(play, MACHINE_ACTIVATION_ARRIVE_EVENT);
    play.moveNetwork.update();
    check(movingGateIds.every((id) => play.world.getEntity(id).position.y < gateSource.get(id).y - 90)
        && play.moveNetwork.currentMoveId === GATE_INSTALL_MOVE_ID,
    'the genuine cargo/controller cause commits the actual access gate open');
    const availableAfterOpen = play.moveNetwork.getOutgoingMoves().find((entry) => entry.move?.id === TRAVELLER_CROSS_MOVE_ID);
    check(availableAfterOpen?.available && availableAfterOpen.quality === 'clean',
    'only the completed open-gate world meaning exposes the crossing request');

    const crossRequest = play.moveNetwork.requestMove(TRAVELLER_CROSS_MOVE_ID, { cause: 'cross-genuinely-open-gate' });
    check(crossRequest.accepted && crossRequest.sceneEvent === TRAVELLER_CROSS_EVENT
        && travellerIds.every((id) => play.presentation.getActiveMotion(id, 'transient')?.clip.id === TRAVELLER_CROSS_CLIP),
    'the accepted passage request starts ordinary trolley Motion through Scene');
    const crossMidAt = setSlotTime(play, travellerIds, 790, 'transient');
    const crossMid = play.spatial.inspect(OPEN_GATE_TRAVELLER_CORE_ID, { slot: 'transient', nowMs: crossMidAt });
    check(crossMid.presentedPosition.x > INSTALLATION_GATE_ANCHOR.x - 25
        && closeEnough(crossMid.worldPosition.x, TRAVELLER_START_POSITION.x, 0.01),
    'the trolley visibly enters the newly open passage while World awaits explicit commit');
    const crossPresentedBeforeInterrupt = crossMid.presentedPosition;
    trigger(play, TRAVELLER_INTERRUPT_EVENT);
    const crossInterrupted = play.spatial.inspect(OPEN_GATE_TRAVELLER_CORE_ID, { slot: 'transient' });
    const crossPlayhead = play.presentation.getActiveMotion(OPEN_GATE_TRAVELLER_CORE_ID, 'transient').timeMs;
    check(closeEnough(crossInterrupted.presentedPosition.x, crossPresentedBeforeInterrupt.x, 1.2)
        && crossInterrupted.worldPosition.x > TRAVELLER_START_POSITION.x + 80,
    'halfway interruption commits exactly the trolley visible crossing position');
    check(travellerIds.every((id) => play.presentation.getActiveMotion(id, 'transient').paused)
        && play.spatial.getActiveTranslationFollows().length === 0,
    'crossing interruption pauses one existing playhead per ordinary part and creates no relationship');
    trigger(play, TRAVELLER_RESUME_EVENT);
    check(travellerIds.every((id) => !play.presentation.getActiveMotion(id, 'transient').paused)
        && closeEnough(play.presentation.getActiveMotion(OPEN_GATE_TRAVELLER_CORE_ID, 'transient').timeMs, crossPlayhead, 16),
    'the same crossing playhead resumes without reset or double displacement');
    setSlotTime(play, travellerIds, 1640, 'transient');
    trigger(play, TRAVELLER_ARRIVE_EVENT);
    const crossingProvenanceObserved = play.observation.getRecent(128).some((entry) =>
        entry.type === 'spatial.committed' && entry.cause === TRAVELLER_ARRIVE_EVENT);
    play.moveNetwork.update();
    check(closeEnough(play.world.getEntity(OPEN_GATE_TRAVELLER_CORE_ID).position.x, TRAVELLER_FAR_POSITION.x, 0.1)
        && closeEnough(play.world.getEntity(OPEN_GATE_TRAVELLER_CORE_ID).position.y, TRAVELLER_FAR_POSITION.y, 0.1),
    'final Spatial Commit places the independent trolley truthfully on the far side');
    check(travellerIds.every((id) => play.world.getEntity(id)) && [...play.world.allEntities()].length === entityCount,
    'crossing preserves the exact traveller identities and every existing world entity');

    const removeRequest = play.moveNetwork.requestMove(GATE_REMOVE_MOVE_ID, { cause: 'close-after-traveller-clear' });
    check(removeRequest.accepted && removeRequest.sceneEvent === MACHINE_REMOVE_EVENT
        && movingGateIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === GATE_CLOSE_CLIP),
    'after crossing, explicit cargo removal begins closing the real gate');
    setSlotTime(play, cargoIds, 940, 'transient');
    setSlotTime(play, actuatorIds, 840, 'ambient');
    setSlotTime(play, movingGateIds, 1140, 'ambient');
    trigger(play, MACHINE_REMOVE_ARRIVE_EVENT);
    play.moveNetwork.update();
    check(movingGateIds.every((id) => closeEnough(play.world.getEntity(id).position.y, gateSource.get(id).y, 0.1))
        && closeEnough(play.world.getEntity(OPEN_GATE_TRAVELLER_CORE_ID).position.x, TRAVELLER_FAR_POSITION.x, 0.1),
    'gate closure does not undo the trolley committed far-side World position');
    const blockedReturn = play.moveNetwork.requestMove(TRAVELLER_RETURN_MOVE_ID, { cause: 'attempt-return-after-gate-close' });
    check(!blockedReturn.accepted && blockedReturn.reason === 'not-linked'
        && play.presentation.getActiveMotion(OPEN_GATE_TRAVELLER_CORE_ID, 'transient')?.clip.id !== TRAVELLER_RETURN_CLIP,
    'the closed gate re-blocks passage rather than remaining technically decorative');

    const repositionRequest = play.moveNetwork.requestMove(GATE_CARGO_REPOSITION_MOVE_ID, { cause: 'reopen-position-same-cargo' });
    check(repositionRequest.accepted
        && cargoIds.every((id) => play.presentation.getActiveMotion(id, 'transient')?.clip.id === CARGO_REPOSITION_CLIP),
    'reopening begins by explicitly repositioning the same removed cargo');
    setSlotTime(play, cargoIds, 1140, 'transient');
    trigger(play, CARGO_REPOSITION_ARRIVE_EVENT);
    play.moveNetwork.update();
    const reinstallRequest = play.moveNetwork.requestMove(GATE_REINSTALL_MOVE_ID, { cause: 'reopen-explicit-reinstall' });
    check(reinstallRequest.accepted && reinstallRequest.sceneEvent === MACHINE_REINSTALL_EVENT
        && movingGateIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === GATE_REOPEN_CLIP),
    'explicit reinstallation reactivates the same controller and real gate without hidden one-shot state');
    const reinstallImpulse = play.manaic.getLastImpulse();
    check(reinstallImpulse?.impulse.profileId === MACHINE_ACTIVATION_PROFILE
        && reinstallImpulse?.impulse.sourceEvent.event === MACHINE_REINSTALL_EVENT
        && reinstallImpulse?.impulse.sourceEvent.sourceId === `${WORKSHOP_CARGO_ID}--core`,
    'reopening provenance remains same cargo → explicit reinstall → existing Manaic consequence');
    setSlotTime(play, actuatorIds, 1240, 'ambient');
    setSlotTime(play, movingGateIds, 1340, 'ambient');
    trigger(play, MACHINE_REINSTALL_ARRIVE_EVENT);
    play.moveNetwork.update();
    check(play.moveNetwork.getOutgoingMoves().some((entry) => entry.move?.id === TRAVELLER_RETURN_MOVE_ID && entry.available)
        && movingGateIds.every((id) => play.world.getEntity(id).position.y < gateSource.get(id).y - 90),
    'reopened World meaning legitimately makes the far-side return passage available');
    const returnRequest = play.moveNetwork.requestMove(TRAVELLER_RETURN_MOVE_ID, { cause: 'return-through-reopened-gate' });
    setSlotTime(play, travellerIds, 1540, 'transient');
    trigger(play, TRAVELLER_RETURN_ARRIVE_EVENT);
    check(returnRequest.accepted
        && closeEnough(play.world.getEntity(OPEN_GATE_TRAVELLER_CORE_ID).position.x, TRAVELLER_START_POSITION.x, 0.1),
    'the same independent trolley can return through the genuinely reopened gate and commit home');

    const moveHistory = play.moveNetwork.getRecent(48);
    const sceneHistory = play.scene.getRecentEvents(48);
    check(moveHistory.some((entry) => entry.type === 'move.rejected' && entry.moveId === TRAVELLER_RETURN_MOVE_ID)
        && moveHistory.some((entry) => entry.type === 'move.accepted' && entry.moveId === TRAVELLER_RETURN_MOVE_ID)
        && moveHistory.length <= 24,
    'bounded Move Network provenance distinguishes reblocked and reopened passage requests');
    check([MACHINE_INSTALL_EVENT, TRAVELLER_CROSS_EVENT, TRAVELLER_INTERRUPT_EVENT,
        MACHINE_REMOVE_EVENT, MACHINE_REINSTALL_EVENT, TRAVELLER_RETURN_EVENT]
        .every((event) => sceneHistory.some((entry) => entry.event === event)) && sceneHistory.length <= 24,
    'bounded Scene history preserves install → open → cross → close → reopen → return causes');
    check(crossingProvenanceObserved
        && play.scene.inspectBinding(TRAVELLER_CROSS_EVENT)[0]?.responses.some((response) => response.effect === TRAVELLER_CROSS_CLIP),
    'inspection preserves traveller request → Scene → Motion → Spatial Commit provenance');
    const duringPlayMap = api.serializeCurrent();
    check(JSON.stringify(duringPlayMap) === beforePlay
        && !('gateState' in duringPlayMap) && !('worldPredicates' in duringPlayMap)
        && !('navigationState' in duringPlayMap),
    'gate openness, move availability, crossings, playheads and provenance never enter authored MapData');

    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
    'STOP discards the complete world-consequence runtime and restores authored bytes exactly');
    startPlay(doc);
    await frame(win);
    play = api.playMode;
    check(travellerIds.every((id) => closeEnough(play.world.getEntity(id).position.x, travellerSource.get(id).x, 0.01)
        && closeEnough(play.world.getEntity(id).position.y, travellerSource.get(id).y, 0.01))
        && movingGateIds.every((id) => closeEnough(play.world.getEntity(id).position.y, gateSource.get(id).y, 0.01)),
    'fresh PLAY restores the independent trolley at its start and the real gate closed');
    check(play.moveNetwork.currentMoveId === GATE_CLOSED_MOVE_ID
        && travellerIds.every((id) => play.presentation.getActiveMotion(id, 'transient')?.clip.id !== TRAVELLER_CROSS_CLIP)
        && play.spatial.getActiveTranslationFollows().length === 0,
    'fresh PLAY has no stale opening, crossing, relationship or availability history');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === sourceBytes,
    'save/reload → blocked/open/cross/close/reopen/return → STOP remains byte-identical');

    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__openGateTraversalV1 = { map, frame: iframe };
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
