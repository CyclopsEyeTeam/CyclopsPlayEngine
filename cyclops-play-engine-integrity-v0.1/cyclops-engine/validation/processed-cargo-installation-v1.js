import {
    PROCESSED_CARGO_INSTALLATION_SCENE_ID,
    INSTALLATION_MACHINE_ID,
    INSTALLATION_MACHINE_DEFINITION_ID,
    INSTALLATION_GATE_ID,
    INSTALLATION_GATE_DEFINITION_ID,
    MACHINE_IDLE_EVENT,
    CARGO_POSITION_EVENT,
    CARGO_POSITION_INTERRUPT_EVENT,
    CARGO_POSITION_ARRIVE_EVENT,
    MACHINE_INSTALL_EVENT,
    MACHINE_ACTIVATION_INTERRUPT_EVENT,
    MACHINE_ACTIVATION_RESUME_EVENT,
    MACHINE_ACTIVATION_ARRIVE_EVENT,
    MACHINE_REMOVE_EVENT,
    MACHINE_REMOVE_ARRIVE_EVENT,
    MACHINE_IDLE_CLIP,
    CARGO_DOCK_CLIP,
    MACHINE_ACTIVATE_CLIP,
    GATE_OPEN_CLIP,
    MACHINE_SETTLE_CLIP,
    GATE_CLOSE_CLIP,
    CARGO_REMOVE_CLIP,
    INSTALLATION_MOVE_NETWORK_ID,
    INSTALLATION_IDLE_MOVE_ID,
    CARGO_POSITION_MOVE_ID,
    MACHINE_INSTALL_MOVE_ID,
    MACHINE_REMOVE_MOVE_ID,
    INSTALLATION_MACHINE_ANCHOR,
    INSTALLATION_GATE_ANCHOR,
    INSTALLATION_DOCK_POSITION,
    CARGO_DOCK_TRAVEL,
    GATE_OPEN_TRAVEL,
    MACHINE_ACTUATOR_TRAVEL,
    INSTALLATION_ACTUATOR_ID,
    INSTALLATION_STATUS_LIGHT_ID,
    INSTALLATION_MACHINE_SURFACE_ID,
    INSTALLATION_WORK_LIGHT_ID,
    INSTALLATION_GATE_SURFACE_ID,
    MACHINE_ACTIVATION_PROFILE,
    createProcessedCargoInstallationMapData,
    getInstallationMachinePartIds,
    getInstallationGatePartIds,
    getInstallationGateMovingPartIds,
} from '../src/content/seed/processedCargoInstallationVignette.js?v=processed-cargo-installation-v1-1';
import {
    INSTALLATION_MACHINE_TAG,
    INSTALLATION_ACTUATOR_TAG,
    INSTALLATION_GATE_TAG,
} from '../src/content/installationMachineContent.js?v=processed-cargo-installation-v1-1';
import {
    OUTFLOW_TRANSFER_SLED_CARRIER_ID,
    THIRD_APPROACH_EVENT,
    THIRD_APPROACH_ARRIVE_EVENT,
    THIRD_PICKUP_EVENT,
    THIRD_CARRY_EVENT,
    THIRD_ARRIVE_EVENT,
    THIRD_RELEASE_EVENT,
    THIRD_APPROACH_CLIP,
    THIRD_CARRY_CLIP,
    THIRD_DESTINATION_POSITION,
    createOutflowThirdMechanismMapData,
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
    iframe.src = `../map.html?processed-cargo-installation-validation=${Date.now()}`;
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

function completeThirdMechanism(play, { cargoIds, sledIds }) {
    trigger(play, THIRD_APPROACH_EVENT);
    setSlotTime(play, sledIds, 1440, 'ambient');
    trigger(play, THIRD_APPROACH_ARRIVE_EVENT);
    trigger(play, THIRD_PICKUP_EVENT);
    trigger(play, THIRD_CARRY_EVENT);
    setSlotTime(play, sledIds, 1940, 'ambient');
    trigger(play, THIRD_ARRIVE_EVENT);
    trigger(play, THIRD_RELEASE_EVENT);
    setSlotTime(play, sledIds, 940, 'ambient');
    return cargoIds.map((id) => ({ id, position: { ...play.world.getEntity(id).position } }));
}

const acceptedReceivers = (record) => record?.receivers?.filter((receiver) => receiver.accepted) ?? [];

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const previousMap = createOutflowThirdMechanismMapData();
    const map = createProcessedCargoInstallationMapData();
    const sourceBytes = JSON.stringify(map);
    const cargoIds = getWorkshopCargoPartIds();
    const sledIds = getOutflowTransferSledPartIds();
    const recipientIds = getDownstreamRecipientPartIds();
    const scannerIds = getCalibrationScannerPartIds();
    const hoistAIds = getHoistAPartIds();
    const hoistBIds = getHoistBPartIds();
    const machineIds = getInstallationMachinePartIds();
    const gateIds = getInstallationGatePartIds();
    const movingGateIds = getInstallationGateMovingPartIds();
    const actuatorIds = map.entities.filter((entry) => machineIds.includes(entry.id)
        && ['installation-machine-rotor', 'installation-machine-actuator'].includes(entry.definition)).map((entry) => entry.id);
    const installEvents = [MACHINE_IDLE_EVENT, CARGO_POSITION_EVENT, CARGO_POSITION_INTERRUPT_EVENT,
        CARGO_POSITION_ARRIVE_EVENT, MACHINE_INSTALL_EVENT, MACHINE_ACTIVATION_INTERRUPT_EVENT,
        MACHINE_ACTIVATION_RESUME_EVENT, MACHINE_ACTIVATION_ARRIVE_EVENT, MACHINE_REMOVE_EVENT,
        MACHINE_REMOVE_ARRIVE_EVENT];
    const bindings = map.sceneDefinition.bindings.filter((binding) => installEvents.includes(binding.event));
    const machineDefinition = map.compoundDefinitions.find((entry) => entry.id === INSTALLATION_MACHINE_DEFINITION_ID);
    const gateDefinition = map.compoundDefinitions.find((entry) => entry.id === INSTALLATION_GATE_DEFINITION_ID);

    check(map.sceneId === PROCESSED_CARGO_INSTALLATION_SCENE_ID
        && map.compounds.length === previousMap.compounds.length + 2,
    'the creation adds one destination machine and one ordinary useful access-gate component');
    check(map.compounds.find((compound) => compound.id === WORKSHOP_CARGO_ID)?.childIds.join('|') === cargoIds.join('|')
        && cargoIds.every((id) => map.entities.filter((entry) => entry.id === id).length === 1),
    'the exact processed cargo Compound and child identities still exist exactly once');
    check(machineDefinition?.children.length === 9
        && map.compounds.find((compound) => compound.id === INSTALLATION_MACHINE_ID)?.childIds.join('|') === machineIds.join('|'),
    'the destination gate controller is one reusable nine-part ordinary Compound');
    check(gateDefinition?.children.length === 7
        && map.compounds.find((compound) => compound.id === INSTALLATION_GATE_ID)?.childIds.join('|') === gateIds.join('|')
        && movingGateIds.length === 4,
    'the useful access gate remains an ordinary seven-part Compound with four addressable moving parts');
    check(bindings.length === installEvents.length && installEvents.every((event) => bindings.some((binding) => binding.event === event)),
        'position, explicit install, activation interruption, removal and arrival are authored Scene meanings');
    check(bindings.find((binding) => binding.event === MACHINE_INSTALL_EVENT)?.responses.map((response) => response.system).join('|') === 'motion|motion|manaic',
        'machine.install conducts existing Motion and one Manaic consequence only');
    check(bindings.find((binding) => binding.event === MACHINE_REMOVE_EVENT)?.responses.every((response) => response.system === 'motion')
        && bindings.find((binding) => binding.event === MACHINE_REMOVE_ARRIVE_EVENT)?.responses.every((response) => response.system === 'spatial'),
    'removal uses existing Motion followed by explicit Spatial Commit without hidden state');
    check(CARGO_DOCK_TRAVEL.x === 0 && CARGO_DOCK_TRAVEL.y === -77
        && GATE_OPEN_TRAVEL === -92 && MACHINE_ACTUATOR_TRAVEL === 10,
    'installation and useful gate travel are deliberate, visible spatial relationships');
    check(map.motionClips.some((clip) => clip.id === CARGO_DOCK_CLIP)
        && map.motionClips.some((clip) => clip.id === MACHINE_ACTIVATE_CLIP)
        && map.motionClips.some((clip) => clip.id === GATE_OPEN_CLIP)
        && map.motionClips.some((clip) => clip.id === CARGO_REMOVE_CLIP),
    'all positioning, activation, gate and removal performances are ordinary authored Motion clips');
    check(map.moveNetworkDefinition.id === INSTALLATION_MOVE_NETWORK_ID
        && map.moveNetworkDefinition.initialMoveId === INSTALLATION_IDLE_MOVE_ID
        && map.moveNetworkDefinition.moves.length === 4,
    'existing Move Network authors the four-step request availability sequence');
    const positionInstallLink = map.moveNetworkDefinition.links.find((link) =>
        link.from === CARGO_POSITION_MOVE_ID && link.to === MACHINE_INSTALL_MOVE_ID);
    check(positionInstallLink?.phaseCompatibility.active === 'invalid'
        && positionInstallLink?.phaseCompatibility.complete === 'clean'
        && !map.moveNetworkDefinition.links.some((link) => link.from === INSTALLATION_IDLE_MOVE_ID && link.to === MACHINE_INSTALL_MOVE_ID),
    'install is unavailable before positioning and while positioning remains in flight');
    check(map.moveNetworkDefinition.links.some((link) => link.from === MACHINE_REMOVE_MOVE_ID && link.to === CARGO_POSITION_MOVE_ID)
        && map.moveNetworkDefinition.routes[0].moveIds.filter((id) => id === MACHINE_INSTALL_MOVE_ID).length === 2,
    'the authored sequence explicitly permits the same cargo to be removed and reinstalled');
    check(map.entities.some((entry) => entry.id === INSTALLATION_MACHINE_SURFACE_ID)
        && map.entities.some((entry) => entry.id === INSTALLATION_GATE_SURFACE_ID)
        && map.entities.some((entry) => entry.id === INSTALLATION_STATUS_LIGHT_ID)
        && map.entities.some((entry) => entry.id === INSTALLATION_WORK_LIGHT_ID),
    'the machine environment uses ordinary authored Surface and Point Light entities');
    check(map.manaicDefinition.impulseProfiles.some((profile) => profile.id === MACHINE_ACTIVATION_PROFILE)
        && map.manaicDefinition.particleResponses.some((response) => response.kind === 'processed-cargo-machine-activation'),
    'the activation consequence is an authored Manaic profile with a restrained existing Particle response');
    check(!('installationState' in map) && !('socket' in map) && !('owner' in map)
        && !('containment' in map) && !('power' in map) && !('capabilities' in map),
    'MapData adds no installation state, socket, ownership, containment, power or capability truth');

    const [seedSource, contentSource] = await Promise.all([
        fetch('../src/content/seed/processedCargoInstallationVignette.js').then((response) => response.text()),
        fetch('../src/content/installationMachineContent.js').then((response) => response.text()),
    ]);
    check(!/class\s+\w*(?:Machine|Power|Installation|Socket|Capability|Contain|Owner)System|new\s+\w*(?:Machine|Power|Installation|Socket|Capability|Contain|Owner)System/.test(seedSource + contentSource)
        && !/drawplayer|zilo/i.test(seedSource + contentSource),
    'the creation introduces no special-purpose runtime and has no DrawPlayer/Zilo dependency');

    const iframe = await bootMap();
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    const api = win.__cyclopsMap;
    api.loadMap(structuredClone(map));
    await frame(win);
    let world = api.getWorld();

    check(machineIds.every((id) => world.getEntity(id)?.tags.has(INSTALLATION_MACHINE_TAG))
        && actuatorIds.every((id) => world.getEntity(id)?.tags.has(INSTALLATION_ACTUATOR_TAG))
        && movingGateIds.every((id) => world.getEntity(id)?.tags.has(INSTALLATION_GATE_TAG)),
    'real Map interchange reconstructs ordinary machine, actuator and gate targeting identities');
    check(cargoIds.every((id) => world.getEntity(id)?.tags.has('cargo-handoff-part'))
        && world.getEntity(INSTALLATION_MACHINE_SURFACE_ID)?.components.surface
        && world.getEntity(INSTALLATION_STATUS_LIGHT_ID)?.components.light?.type === 'point',
    'the same cargo and machine environment reconstruct through their existing domain owners');
    api.select(machineIds[0]);
    check(api.getSelectedCompound()?.id === INSTALLATION_MACHINE_ID
        && doc.querySelector('.cyclops-map-inspector').textContent.includes(INSTALLATION_MACHINE_DEFINITION_ID),
    'selecting one controller part lets the author hold the destination machine as one composition');
    const authoredMachineStart = new Map(machineIds.map((id) => [id, { ...world.getEntity(id).position }]));
    const xControl = doc.querySelector('.cyclops-map-inspector input[type="number"]');
    change(xControl, world.getEntity(machineIds[0]).position.x + 5);
    check(machineIds.every((id) => closeEnough(world.getEntity(id).position.x, authoredMachineStart.get(id).x + 5, 0.01))
        && api.history.undo(),
    'ordinary machine placement moves as one authored Compound and uses existing undo');
    check(api.history.redo() && api.history.undo()
        && machineIds.every((id) => closeEnough(world.getEntity(id).position.x, authoredMachineStart.get(id).x, 0.01)),
    'machine placement redo is deterministic and returns to authored truth');
    const authoredBytes = JSON.stringify(api.serializeCurrent());
    api.loadMap(JSON.parse(authoredBytes));
    world = api.getWorld();
    check(authoredBytes === sourceBytes && JSON.stringify(api.serializeCurrent()) === sourceBytes,
        'author → save → reload preserves the installation creation byte-identically');
    const eventSelect = doc.querySelector('[data-scene-preview-control]');
    const authoredEvents = [...eventSelect.options].map((option) => option.value);
    check(installEvents.every((event) => authoredEvents.includes(event)),
        'the real Scene authoring panel exposes every installation and removal semantic');
    check(doc.querySelector('#map-move-network-panel').textContent.includes(`Subject: ${WORKSHOP_CARGO_ID}`)
        && doc.querySelector('#map-move-network-panel').textContent.includes('Install and Activate'),
    'the real Move Network authoring panel exposes installation availability and intent');
    change(eventSelect, MACHINE_INSTALL_EVENT);
    const targetField = [...doc.querySelectorAll('.cyclops-map-scene-panel__field input')]
        .find((input) => input.value === INSTALLATION_ACTUATOR_TAG);
    change(targetField, 'temporary-installation-authoring-check');
    check(world.sceneDefinition.bindings.find((binding) => binding.event === MACHINE_INSTALL_EVENT)
        .responses.some((response) => response.targetTag === 'temporary-installation-authoring-check') && api.history.undo(),
    'machine activation targeting edits through the existing Scene command and undo path');
    check(api.history.redo() && api.history.undo()
        && JSON.stringify(world.sceneDefinition) === JSON.stringify(map.sceneDefinition),
    'installation authoring redo remains deterministic without a machine-specific panel');

    const beforePlay = JSON.stringify(api.serializeCurrent());
    startPlay(doc);
    await frame(win);
    let play = api.playMode;
    const entityCount = [...play.world.allEntities()].length;
    const cargoSource = new Map(cargoIds.map((id) => [id, { ...play.world.getEntity(id).position }]));
    const machineSource = new Map([...machineIds, ...gateIds].map((id) => [id, { ...play.world.getEntity(id).position }]));
    play.moveNetwork.update();
    check(play.moveNetwork.getInspection().networkId === INSTALLATION_MOVE_NETWORK_ID
        && play.moveNetwork.currentMoveId === INSTALLATION_IDLE_MOVE_ID,
    'PLAY starts the authored availability sequence at machine ready without touching cargo');

    const calibratedAt = completePriorLifecycle(play, { cargoIds, scannerIds, hoistAIds, hoistBIds, recipientIds });
    const releasedCargo = completeThirdMechanism(play, { cargoIds, sledIds });
    const cargoAtInstallationStart = { ...play.world.getEntity(cargoIds[0]).position };
    check(closeEnough(cargoAtInstallationStart.x, THIRD_DESTINATION_POSITION.x, 0.1)
        && closeEnough(cargoAtInstallationStart.y, THIRD_DESTINATION_POSITION.y - 1, 0.1)
        && play.spatial.getActiveTranslationFollows().length === 0,
    'the installation stage begins with the exact released cargo independently present at current World truth');
    check(cargoIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === CARGO_CALIBRATED_CLIP)
        && play.presentation.getState(play.world.getEntity(cargoIds[0]), calibratedAt + 9000).brightness > 1.1,
    'the legitimate held processed-result presentation reaches installation unchanged');
    check(closeEnough(play.world.getEntity(INSTALLATION_ACTUATOR_ID).position.x, INSTALLATION_MACHINE_ANCHOR.x - 34, 0.01)
        && closeEnough(play.world.getEntity(movingGateIds[0]).position.y, INSTALLATION_GATE_ANCHOR.y - 36, 0.01),
    'the destination machine is dormant and its access gate is physically closed');

    const impulseBeforePremature = play.manaic.getLastImpulse()?.impulse.id;
    const prematureFromIdle = play.moveNetwork.requestMove(MACHINE_INSTALL_MOVE_ID, { cause: 'premature-install-before-position' });
    check(!prematureFromIdle.accepted && prematureFromIdle.reason === 'not-linked',
        'explicit install is rejected while cargo has not been positioned');
    check(play.manaic.getLastImpulse()?.impulse.id === impulseBeforePremature
        && movingGateIds.every((id) => play.presentation.getActiveMotion(id, 'ambient') === null),
    'premature rejection starts no machine consequence, gate motion or fabricated response');

    const positioning = play.moveNetwork.requestMove(CARGO_POSITION_MOVE_ID, { cause: 'author-installation-position' });
    check(positioning.accepted && positioning.sceneEvent === CARGO_POSITION_EVENT
        && cargoIds.every((id) => play.presentation.getActiveMotion(id, 'transient')?.clip.id === CARGO_DOCK_CLIP),
    'an explicit authored request begins truthful cargo positioning through existing Motion');
    const midPositionAt = setSlotTime(play, cargoIds, 460, 'transient');
    const midCargo = play.spatial.inspect(cargoIds[0], { slot: 'transient', nowMs: midPositionAt });
    check(midCargo.motionTranslation.y < -15 && closeEnough(midCargo.worldPosition.y, cargoAtInstallationStart.y, 0.01),
        'cargo visibly approaches the machine while World truth waits for explicit commit');
    const prematureInFlight = play.moveNetwork.requestMove(MACHINE_INSTALL_MOVE_ID, { cause: 'premature-install-in-flight' });
    check(!prematureInFlight.accepted && prematureInFlight.reason === 'invalid-during-active',
        'install is also rejected while cargo positioning is visibly in flight');

    const cargoPresentedBeforeInterrupt = midCargo.presentedPosition;
    const positionInterrupted = trigger(play, CARGO_POSITION_INTERRUPT_EVENT);
    const cargoInterrupted = play.spatial.inspect(cargoIds[0], { slot: 'transient' });
    const positionPlayhead = play.presentation.getActiveMotion(cargoIds[0], 'transient').timeMs;
    check(positionInterrupted.fired
        && closeEnough(cargoInterrupted.presentedPosition.y, cargoPresentedBeforeInterrupt.y, 1.2)
        && cargoInterrupted.worldPosition.y < cargoAtInstallationStart.y - 15,
    'position interruption commits exact visible cargo placement with no snap');
    check(cargoIds.every((id) => play.presentation.getActiveMotion(id, 'transient').paused)
        && play.spatial.getActiveTranslationFollows().length === 0,
    'interruption pauses the existing cargo playhead without manufacturing a relationship');
    play.moveNetwork.update();
    const resumedPosition = play.moveNetwork.requestMove(CARGO_POSITION_MOVE_ID, { cause: 'resume-cargo-position' });
    check(resumedPosition.accepted
        && !play.presentation.getActiveMotion(cargoIds[0], 'transient').paused
        && closeEnough(play.presentation.getActiveMotion(cargoIds[0], 'transient').timeMs, positionPlayhead, 14),
    'the authored self-link resumes positioning from the same committed playhead');
    setSlotTime(play, cargoIds, 1140, 'transient');
    const positioned = trigger(play, CARGO_POSITION_ARRIVE_EVENT);
    const cargoAtDock = { ...play.world.getEntity(cargoIds[0]).position };
    check(positioned.fired
        && closeEnough(cargoAtDock.x, INSTALLATION_DOCK_POSITION.x, 0.1)
        && closeEnough(cargoAtDock.y, INSTALLATION_DOCK_POSITION.y - 1, 0.1),
    'position arrival commits the same cargo into the believable machine collar');
    check(play.spatial.getActiveTranslationFollows().length === 0
        && cargoIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === CARGO_CALIBRATED_CLIP),
    'docked cargo remains independent and visibly carries its processed result');

    play.moveNetwork.update();
    const installed = play.moveNetwork.requestMove(MACHINE_INSTALL_MOVE_ID, { cause: 'explicit-processed-cargo-install' });
    check(installed.accepted && installed.sceneEvent === MACHINE_INSTALL_EVENT
        && actuatorIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === MACHINE_ACTIVATE_CLIP)
        && movingGateIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === GATE_OPEN_CLIP),
    'explicit install activates the ordinary controller and access gate through their existing Motion owner');
    const activationImpulse = play.manaic.getLastImpulse();
    const activationReceivers = acceptedReceivers(activationImpulse);
    check(activationImpulse?.impulse.profileId === MACHINE_ACTIVATION_PROFILE
        && activationImpulse?.impulse.sourceEvent.event === MACHINE_INSTALL_EVENT
        && activationImpulse?.impulse.sourceEvent.sourceId === `${WORKSHOP_CARGO_ID}--core`,
    'activation provenance begins with the installed cargo identity and explicit machine.install cause');
    check(activationReceivers.some((receiver) => receiver.domain === 'particles')
        && activationReceivers.some((receiver) => receiver.domain === 'light' && receiver.receiverId === INSTALLATION_STATUS_LIGHT_ID)
        && activationReceivers.some((receiver) => receiver.domain === 'surface' && receiver.receiverId === INSTALLATION_MACHINE_SURFACE_ID),
    'Manaic routes restrained expression to existing Particle, Light and Surface owners');
    check(activationReceivers.some((receiver) => receiver.domain === 'light' && receiver.receiverId === INSTALLATION_WORK_LIGHT_ID)
        && activationReceivers.some((receiver) => receiver.domain === 'surface' && receiver.receiverId === INSTALLATION_GATE_SURFACE_ID),
    'the useful work area beyond the gate receives the same genuine environmental consequence');
    check(play.light.getManaicResponseProvenance(INSTALLATION_STATUS_LIGHT_ID)?.sourceEvent?.event === MACHINE_INSTALL_EVENT
        && play.reflection.getSurfaceResponseProvenance(INSTALLATION_MACHINE_SURFACE_ID)?.sourceEvent?.event === MACHINE_INSTALL_EVENT,
    'domain inspection preserves Scene → Manaic → receiver → winning response provenance');

    const midActivationAt = setSlotTime(play, [...actuatorIds, ...movingGateIds], 650, 'ambient');
    const gateMid = play.spatial.inspect(movingGateIds[0], { slot: 'ambient', nowMs: midActivationAt });
    const actuatorMid = play.spatial.inspect(actuatorIds[0], { slot: 'ambient', nowMs: midActivationAt });
    const actuatorState = play.presentation.getState(play.world.getEntity(actuatorIds[0]), midActivationAt);
    check(gateMid.motionTranslation.y < -30 && actuatorMid.motionTranslation.x > 4 && actuatorState.rotation > 0.7,
        'activation visibly turns the mechanism and begins raising a real ordinary gate');
    check(closeEnough(play.world.getEntity(cargoIds[0]).position.y, cargoAtDock.y, 0.01)
        && play.presentation.getState(play.world.getEntity(cargoIds[0]), calibratedAt + 12000).brightness > 1.1,
    'the same installed cargo remains stationary and recognisably processed while the machine works');

    const gatePresentedBeforeInterrupt = gateMid.presentedPosition;
    const actuatorPresentedBeforeInterrupt = actuatorMid.presentedPosition;
    const activationInterrupted = trigger(play, MACHINE_ACTIVATION_INTERRUPT_EVENT);
    const gateInterrupted = play.spatial.inspect(movingGateIds[0], { slot: 'ambient' });
    const actuatorInterrupted = play.spatial.inspect(actuatorIds[0], { slot: 'ambient' });
    const activationPlayhead = play.presentation.getActiveMotion(movingGateIds[0], 'ambient').timeMs;
    check(activationInterrupted.fired
        && closeEnough(gateInterrupted.presentedPosition.y, gatePresentedBeforeInterrupt.y, 1.2)
        && closeEnough(actuatorInterrupted.presentedPosition.x, actuatorPresentedBeforeInterrupt.x, 1.2),
    'machine interruption commits actuator and gate at their exact visible positions without snap');
    check([...actuatorIds, ...movingGateIds].every((id) => play.presentation.getActiveMotion(id, 'ambient').paused),
        'interruption pauses only the existing machine and gate playheads');
    const activationResumed = trigger(play, MACHINE_ACTIVATION_RESUME_EVENT);
    check(activationResumed.fired
        && [...actuatorIds, ...movingGateIds].every((id) => !play.presentation.getActiveMotion(id, 'ambient').paused)
        && closeEnough(play.presentation.getActiveMotion(movingGateIds[0], 'ambient').timeMs, activationPlayhead, 16),
    'machine activation resumes deterministically from the same committed playhead');
    const activationObservations = play.observation.getRecent(128);
    const activationProvenanceObserved = activationObservations.some((entry) =>
        entry.type === 'move.rejected' && entry.moveId === MACHINE_INSTALL_MOVE_ID)
        && activationObservations.some((entry) => entry.type === 'scene.event' && entry.event === MACHINE_INSTALL_EVENT)
        && activationObservations.some((entry) => entry.type === 'manaic.impulse'
            && entry.sourceEvent?.event === MACHINE_INSTALL_EVENT)
        && activationObservations.some((entry) => entry.type === 'spatial.committed'
            && entry.cause === MACHINE_ACTIVATION_INTERRUPT_EVENT);
    setSlotTime(play, actuatorIds, 1240, 'ambient');
    setSlotTime(play, movingGateIds, 1340, 'ambient');
    const activationArrived = trigger(play, MACHINE_ACTIVATION_ARRIVE_EVENT);
    const gateOpenWorld = { ...play.world.getEntity(movingGateIds[0]).position };
    check(activationArrived.fired
        && closeEnough(gateOpenWorld.y, machineSource.get(movingGateIds[0]).y + GATE_OPEN_TRAVEL, 0.1)
        && closeEnough(play.world.getEntity(actuatorIds[0]).position.x, machineSource.get(actuatorIds[0]).x + MACHINE_ACTUATOR_TRAVEL, 0.1),
    'activation arrival commits one open gate and engaged actuator into disposable runtime World truth');
    check(closeEnough(play.world.getEntity(cargoIds[0]).position.y, cargoAtDock.y, 0.01)
        && [...play.world.allEntities()].length === entityCount,
    'the useful gate result neither replaces nor consumes the installed cargo');

    play.moveNetwork.update();
    const removed = play.moveNetwork.requestMove(MACHINE_REMOVE_MOVE_ID, { cause: 'explicit-processed-cargo-remove' });
    check(removed.accepted && removed.sceneEvent === MACHINE_REMOVE_EVENT
        && cargoIds.every((id) => play.presentation.getActiveMotion(id, 'transient')?.clip.id === CARGO_REMOVE_CLIP)
        && movingGateIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === GATE_CLOSE_CLIP),
    'explicit removal starts cargo withdrawal, controller settling and gate closure through Motion');
    const midRemovalAt = setSlotTime(play, cargoIds, 500, 'transient');
    setSlotTime(play, actuatorIds, 500, 'ambient');
    setSlotTime(play, movingGateIds, 500, 'ambient');
    const removingCargo = play.spatial.inspect(cargoIds[0], { slot: 'transient', nowMs: midRemovalAt });
    const closingGate = play.spatial.inspect(movingGateIds[0], { slot: 'ambient', nowMs: midRemovalAt });
    check(removingCargo.motionTranslation.y > 25 && closingGate.motionTranslation.y > 15,
        'removal visibly frees the cargo while the useful gate settles closed');
    setSlotTime(play, cargoIds, 940, 'transient');
    setSlotTime(play, actuatorIds, 840, 'ambient');
    setSlotTime(play, movingGateIds, 1140, 'ambient');
    const removalArrived = trigger(play, MACHINE_REMOVE_ARRIVE_EVENT);
    check(removalArrived.fired
        && closeEnough(play.world.getEntity(cargoIds[0]).position.x, THIRD_DESTINATION_POSITION.x, 0.1)
        && closeEnough(play.world.getEntity(cargoIds[0]).position.y, THIRD_DESTINATION_POSITION.y - 1, 0.1),
    'removal returns the exact cargo identity to its prior independent World position');
    check(closeEnough(play.world.getEntity(movingGateIds[0]).position.y, machineSource.get(movingGateIds[0]).y, 0.1)
        && closeEnough(play.world.getEntity(actuatorIds[0]).position.x, machineSource.get(actuatorIds[0]).x, 0.1)
        && play.spatial.getActiveTranslationFollows().length === 0,
    'machine and gate deactivate cleanly with no stale relationship or ownership residue');
    check(cargoIds.every((id) => play.world.getEntity(id))
        && cargoIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === CARGO_CALIBRATED_CLIP),
    'removed cargo remains the same independently movable processed world thing');

    play.moveNetwork.update();
    const repositioned = play.moveNetwork.requestMove(CARGO_POSITION_MOVE_ID, { cause: 'reinstall-position' });
    setSlotTime(play, cargoIds, 1140, 'transient');
    trigger(play, CARGO_POSITION_ARRIVE_EVENT);
    play.moveNetwork.update();
    const reinstalled = play.moveNetwork.requestMove(MACHINE_INSTALL_MOVE_ID, { cause: 'explicit-reinstall' });
    const reinstallImpulse = play.manaic.getLastImpulse();
    check(repositioned.accepted && reinstalled.accepted
        && reinstallImpulse?.impulse.id !== activationImpulse?.impulse.id,
    'current truth plus explicit causes reinstall the same cargo and produce a fresh activation');
    check(movingGateIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === GATE_OPEN_CLIP)
        && cargoIds.every((id) => play.world.getEntity(id)),
    'reinstallation repeats the useful gate result without clone, reset-specific code or hidden one-shot state');
    setSlotTime(play, actuatorIds, 1240, 'ambient');
    setSlotTime(play, movingGateIds, 1340, 'ambient');
    trigger(play, MACHINE_ACTIVATION_ARRIVE_EVENT);

    const recentMoves = play.moveNetwork.getRecent(48);
    check(recentMoves.some((entry) => entry.type === 'move.rejected' && entry.moveId === MACHINE_INSTALL_MOVE_ID)
        && recentMoves.filter((entry) => entry.type === 'move.accepted' && entry.moveId === MACHINE_INSTALL_MOVE_ID).length === 2
        && recentMoves.length <= 24,
    'bounded Move Network provenance records premature rejection and two explicit accepted installs');
    const recentEvents = play.scene.getRecentEvents(48);
    check([CARGO_POSITION_EVENT, MACHINE_INSTALL_EVENT, MACHINE_ACTIVATION_INTERRUPT_EVENT,
        MACHINE_ACTIVATION_RESUME_EVENT, MACHINE_REMOVE_EVENT].every((event) => recentEvents.some((entry) => entry.event === event))
        && recentEvents.length <= 24,
    'bounded Scene history traces positioning, install, interruption, removal and reinstall');
    check(activationProvenanceObserved,
    'Observation preserves request → rejection/Scene → Motion/commit → Manaic/receiver provenance');
    check(play.scene.inspectBinding(MACHINE_INSTALL_EVENT)[0]?.responses.some((response) => response.effect === MACHINE_ACTIVATION_PROFILE)
        && play.scene.inspectBinding(MACHINE_REMOVE_EVENT)[0]?.responses.some((response) => response.effect === GATE_CLOSE_CLIP),
    'inspection identifies why the machine activates and why the useful gate later closes');
    const duringPlayMap = api.serializeCurrent();
    check(JSON.stringify(duringPlayMap) === beforePlay
        && !('installationState' in duringPlayMap)
        && !('processObjectState' in duringPlayMap)
        && !('ownershipHistory' in duringPlayMap),
    'installation, activation, removal, playheads and provenance never enter authored MapData');

    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
        'STOP discards the complete installation runtime and restores authored bytes exactly');
    startPlay(doc);
    await frame(win);
    play = api.playMode;
    check(cargoIds.every((id) => closeEnough(play.world.getEntity(id).position.x, cargoSource.get(id).x, 0.01)
        && closeEnough(play.world.getEntity(id).position.y, cargoSource.get(id).y, 0.01))
        && [...machineIds, ...gateIds].every((id) => closeEnough(play.world.getEntity(id).position.x, machineSource.get(id).x, 0.01)
            && closeEnough(play.world.getEntity(id).position.y, machineSource.get(id).y, 0.01)),
    'fresh PLAY restores cargo, destination machine and closed gate authored World truth');
    check(cargoIds.every((id) => play.presentation.getActiveMotion(id, 'ambient') === null
        && play.presentation.getActiveMotion(id, 'transient') === null)
        && movingGateIds.every((id) => play.presentation.getActiveMotion(id, 'ambient') === null)
        && play.spatial.getActiveTranslationFollows().length === 0,
    'fresh PLAY contains no stale calibration, installation, gate, removal or relationship state');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === sourceBytes,
        'save/reload → install/interrupt/remove/reinstall → STOP remains byte-identical');

    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__processedCargoInstallationV1 = { map, frame: iframe };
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
