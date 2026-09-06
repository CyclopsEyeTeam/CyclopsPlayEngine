import {
    OUTFLOW_THIRD_MECHANISM_SCENE_ID,
    OUTFLOW_TRANSFER_SLED_ID,
    OUTFLOW_TRANSFER_SLED_DEFINITION_ID,
    OUTFLOW_TRANSFER_SLED_CARRIER_ID,
    THIRD_APPROACH_EVENT,
    THIRD_APPROACH_ARRIVE_EVENT,
    THIRD_PICKUP_EVENT,
    THIRD_CARRY_EVENT,
    THIRD_INTERRUPT_EVENT,
    THIRD_ARRIVE_EVENT,
    THIRD_RELEASE_EVENT,
    THIRD_APPROACH_CLIP,
    THIRD_CARRY_CLIP,
    THIRD_DEPART_CLIP,
    THIRD_SLED_START,
    THIRD_PICKUP_POSITION,
    THIRD_DESTINATION_POSITION,
    THIRD_APPROACH_TRAVEL,
    THIRD_CARRY_TRAVEL,
    THIRD_DESTINATION_SURFACE_ID,
    THIRD_DESTINATION_LIGHT_ID,
    createOutflowThirdMechanismMapData,
    getOutflowTransferSledPartIds,
} from '../src/content/seed/outflowThirdMechanismVignette.js?v=outflow-third-mechanism-v1-1';
import {
    RECIPIENT_RELEASE_EVENT,
    OUTFLOW_TRAVEL_EVENT,
    OUTFLOW_ARRIVE_EVENT,
    OUTFLOW_TRAVEL_CLIP,
    OUTFLOW_DESTINATION_POSITION,
    OUTFLOW_PLATFORM_SURFACE_ID,
    OUTFLOW_PLATFORM_LIGHT_ID,
    createRecipientReleaseOutflowMapData,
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
    iframe.src = `../map.html?outflow-third-mechanism-validation=${Date.now()}`;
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
        if (entry) entry.startedAt = now - elapsedMs;
    }
    play.spatial.update(now);
    play.presentation.update(now);
    play.manaic.update(now);
    play.light.update(now);
    play.reflection.update(now);
    play.scene.update(now);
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

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const previousMap = createRecipientReleaseOutflowMapData();
    const map = createOutflowThirdMechanismMapData();
    const sourceBytes = JSON.stringify(map);
    const cargoIds = getWorkshopCargoPartIds();
    const sledIds = getOutflowTransferSledPartIds();
    const recipientIds = getDownstreamRecipientPartIds();
    const scannerIds = getCalibrationScannerPartIds();
    const hoistAIds = getHoistAPartIds();
    const hoistBIds = getHoistBPartIds();
    const thirdEvents = [THIRD_APPROACH_EVENT, THIRD_APPROACH_ARRIVE_EVENT, THIRD_PICKUP_EVENT,
        THIRD_CARRY_EVENT, THIRD_INTERRUPT_EVENT, THIRD_ARRIVE_EVENT, THIRD_RELEASE_EVENT];
    const bindings = map.sceneDefinition.bindings.filter((binding) => thirdEvents.includes(binding.event));
    const responses = bindings.flatMap((binding) => binding.responses);
    const sledDefinition = map.compoundDefinitions.find((entry) => entry.id === OUTFLOW_TRANSFER_SLED_DEFINITION_ID);

    check(map.sceneId === OUTFLOW_THIRD_MECHANISM_SCENE_ID
        && map.compounds.length === previousMap.compounds.length + 1,
    'the re-entry creation adds exactly one independent ordinary mechanism Compound');
    check(map.compounds.find((compound) => compound.id === WORKSHOP_CARGO_ID)?.childIds.join('|') === cargoIds.join('|')
        && cargoIds.every((id) => map.entities.filter((entry) => entry.id === id).length === 1),
    'the exact original cargo Compound and child ids still exist exactly once');
    check(sledDefinition?.children.length === 7
        && map.compounds.find((compound) => compound.id === OUTFLOW_TRANSFER_SLED_ID)?.childIds.join('|') === sledIds.join('|'),
    'the transfer sled is one reusable seven-part ordinary composition');
    check(sledDefinition.children.every((child) => child.definition.startsWith('outflow-sled-'))
        && !sledDefinition.children.some((child) => child.definition.includes('hoist')),
    'the low service sled is visually and definitionally distinct from both hoists');
    check(thirdEvents.every((event) => bindings.some((binding) => binding.event === event))
        && bindings.length === 7,
    'approach, pickup, carry, interruption, arrival and release are explicit Scene meanings');
    check(bindings.find((binding) => binding.event === THIRD_APPROACH_EVENT)?.responses[0]?.motionClip === THIRD_APPROACH_CLIP
        && bindings.find((binding) => binding.event === THIRD_APPROACH_ARRIVE_EVENT)?.responses[0]?.effect === 'commit-motion-translation',
    'approach genuinely travels under Motion and arrives through explicit Spatial Commit');
    check(!bindings.find((binding) => binding.event === THIRD_APPROACH_ARRIVE_EVENT)?.responses.some((response) => response.effect === 'establish-translation-follow')
        && bindings.find((binding) => binding.event === THIRD_PICKUP_EVENT)?.responses.some((response) =>
            response.effect === 'establish-translation-follow' && response.carrierId === OUTFLOW_TRANSFER_SLED_CARRIER_ID),
    'approach arrival does not imply pickup; only the explicit pickup semantic establishes follow');
    check(bindings.find((binding) => binding.event === THIRD_CARRY_EVENT)?.responses[0]?.motionClip === THIRD_CARRY_CLIP
        && bindings.find((binding) => binding.event === THIRD_CARRY_EVENT)?.responses[0]?.resume === true,
    'carry uses the existing resumable Motion contract without cargo Motion duplication');
    check(bindings.find((binding) => binding.event === THIRD_RELEASE_EVENT)?.responses[0]?.effect === 'release-translation-follow'
        && bindings.find((binding) => binding.event === THIRD_RELEASE_EVENT)?.responses.some((response) => response.motionClip === THIRD_DEPART_CLIP),
    'explicit release removes follow before the now-empty carrier departs');
    check(responses.every((response) => ['motion', 'spatial'].includes(response.system)),
        'Scene composes only existing Motion and Spatial performers');
    check(THIRD_APPROACH_TRAVEL.x === 200 && THIRD_APPROACH_TRAVEL.y === 0
        && THIRD_CARRY_TRAVEL.x === -330 && THIRD_CARRY_TRAVEL.y === 172,
    'approach and onward carry are deliberate materially visible world journeys');
    check(map.entities.some((entry) => entry.id === THIRD_DESTINATION_SURFACE_ID && entry.definition === 'surface-polished-metal')
        && map.entities.some((entry) => entry.id === THIRD_DESTINATION_LIGHT_ID && entry.definition === 'light'),
    'the new destination remains ordinary existing Surface and Point Light content');
    check(!('owner' in map) && !('ownershipHistory' in map) && !('parent' in map)
        && !('inventory' in map) && !('containment' in map) && !('capabilities' in map),
    'MapData adds no ownership history, parent, inventory, containment or capability truth');

    const [seedSource, contentSource] = await Promise.all([
        fetch('../src/content/seed/outflowThirdMechanismVignette.js').then((response) => response.text()),
        fetch('../src/content/outflowTransferSledContent.js').then((response) => response.text()),
    ]);
    check(!/class\s+\w*(?:Carrier|Pickup|Transfer|Reentry|Owner|Inventory|Contain|Capability)System|new\s+\w*(?:Carrier|Pickup|Transfer|Reentry|Owner|Inventory|Contain|Capability)System/.test(seedSource + contentSource)
        && !/drawplayer|zilo/i.test(seedSource + contentSource),
    'the creation adds no special-purpose runtime and has no DrawPlayer/Zilo dependency');

    const iframe = await bootMap();
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    const api = win.__cyclopsMap;
    api.loadMap(structuredClone(map));
    await frame(win);
    let world = api.getWorld();

    check(sledIds.every((id) => world.getEntity(id)?.tags.has('outflow-transfer-sled-moving'))
        && world.getEntity(OUTFLOW_TRANSFER_SLED_CARRIER_ID)?.tags.has('outflow-transfer-sled-carrier'),
    'real Map interchange reconstructs the sled group and explicit carrier part identity');
    check(cargoIds.every((id) => world.getEntity(id)?.tags.has('cargo-handoff-part'))
        && world.getEntity(THIRD_DESTINATION_SURFACE_ID)?.components.surface
        && world.getEntity(THIRD_DESTINATION_LIGHT_ID)?.components.light?.type === 'point',
    'the original cargo and destination reconstruct through their existing domain owners');
    api.select(sledIds[0]);
    check(api.getSelectedCompound()?.id === OUTFLOW_TRANSFER_SLED_ID
        && doc.querySelector('.cyclops-map-inspector').textContent.includes(OUTFLOW_TRANSFER_SLED_DEFINITION_ID),
    'selecting one sled part lets the author hold the mechanism as one composition');
    const sledAuthoredStart = new Map(sledIds.map((id) => [id, { ...world.getEntity(id).position }]));
    const xControl = doc.querySelector('.cyclops-map-inspector input[type="number"]');
    change(xControl, world.getEntity(sledIds[0]).position.x + 6);
    check(sledIds.every((id) => closeEnough(world.getEntity(id).position.x, sledAuthoredStart.get(id).x + 6, 0.01))
        && api.history.undo(),
    'ordinary sled placement moves as a whole and uses existing undo');
    check(api.history.redo() && api.history.undo()
        && sledIds.every((id) => closeEnough(world.getEntity(id).position.x, sledAuthoredStart.get(id).x, 0.01)),
    'sled placement redo is deterministic and returns to authored truth');
    const authoredBytes = JSON.stringify(api.serializeCurrent());
    api.loadMap(JSON.parse(authoredBytes));
    world = api.getWorld();
    check(authoredBytes === sourceBytes && JSON.stringify(api.serializeCurrent()) === sourceBytes,
        'author → save → reload preserves the complete third-mechanism creation byte-identically');
    const eventSelect = doc.querySelector('[data-scene-preview-control]');
    const authoredEvents = [...eventSelect.options].map((option) => option.value);
    check(thirdEvents.every((event) => authoredEvents.includes(event)),
        'the real Scene authoring panel exposes every third-mechanism semantic');
    change(eventSelect, THIRD_PICKUP_EVENT);
    const carrierField = [...doc.querySelectorAll('.cyclops-map-scene-panel__field input')]
        .find((input) => input.value === OUTFLOW_TRANSFER_SLED_CARRIER_ID);
    change(carrierField, 'temporary-carrier-authoring-check');
    check(world.sceneDefinition.bindings.find((binding) => binding.event === THIRD_PICKUP_EVENT)
        .responses.some((response) => response.carrierId === 'temporary-carrier-authoring-check') && api.history.undo(),
    'pickup carrier identity edits through the existing Scene command and undo path');
    check(api.history.redo() && api.history.undo()
        && JSON.stringify(world.sceneDefinition) === JSON.stringify(map.sceneDefinition),
    'pickup authoring redo remains deterministic without a carrier-specific panel');

    const beforePlay = JSON.stringify(api.serializeCurrent());
    startPlay(doc);
    await frame(win);
    let play = api.playMode;
    const entityCount = [...play.world.allEntities()].length;
    const cargoSource = { ...play.world.getEntity(cargoIds[0]).position };
    const sledSource = new Map(sledIds.map((id) => [id, { ...play.world.getEntity(id).position }]));
    const calibratedAt = completePriorLifecycle(play, { cargoIds, scannerIds, hoistAIds, hoistBIds, recipientIds });
    const cargoAtPad = { ...play.world.getEntity(cargoIds[0]).position };
    const priorWorld = new Map([...recipientIds, ...hoistAIds, ...hoistBIds].map((id) => [id, { ...play.world.getEntity(id).position }]));

    check(closeEnough(cargoAtPad.x, OUTFLOW_DESTINATION_POSITION.x, 0.1)
        && closeEnough(cargoAtPad.y, OUTFLOW_DESTINATION_POSITION.y - 1, 0.1),
    'the transfer stage begins with the exact cargo stationary on the outflow pad');
    check(closeEnough(play.world.getEntity(OUTFLOW_TRANSFER_SLED_CARRIER_ID).position.x, THIRD_SLED_START.x, 0.01)
        && play.spatial.getActiveTranslationFollows().length === 0,
    'the third mechanism begins elsewhere and no moves-with relationship exists');
    check(cargoIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === CARGO_CALIBRATED_CLIP)
        && play.presentation.getState(play.world.getEntity(cargoIds[0]), calibratedAt + 7000).brightness > 1.1,
    'the legitimate held calibration result reaches the re-entry stage unchanged');

    const approach = trigger(play, THIRD_APPROACH_EVENT);
    check(approach.fired
        && sledIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === THIRD_APPROACH_CLIP),
    'the independent sled begins a genuine authored approach Motion');
    const midApproachAt = setSlotTime(play, sledIds, 700, 'ambient');
    const midApproach = play.spatial.inspect(OUTFLOW_TRANSFER_SLED_CARRIER_ID, { slot: 'ambient', nowMs: midApproachAt });
    const cargoDuringApproach = play.spatial.inspect(cargoIds[0], { slot: 'transient', nowMs: midApproachAt });
    check(midApproach.presentedPosition.x > THIRD_SLED_START.x + 85
        && closeEnough(midApproach.worldPosition.x, THIRD_SLED_START.x, 0.01),
    'approach is visibly in flight while sled World position remains truthful');
    check(closeEnough(cargoDuringApproach.presentedPosition.x, cargoAtPad.x, 0.1)
        && play.spatial.getActiveTranslationFollows().length === 0,
    'cargo remains stationary and unrelated throughout approach');
    setSlotTime(play, sledIds, 1440, 'ambient');
    const approachArrived = trigger(play, THIRD_APPROACH_ARRIVE_EVENT);
    const sledAtPickup = { ...play.world.getEntity(OUTFLOW_TRANSFER_SLED_CARRIER_ID).position };
    check(approachArrived.fired
        && closeEnough(sledAtPickup.x, THIRD_PICKUP_POSITION.x, 0.1)
        && closeEnough(sledAtPickup.y, THIRD_PICKUP_POSITION.y + 20, 0.1),
    'approach arrival commits the sled beside the cargo without teleport');
    check(closeEnough(play.world.getEntity(cargoIds[0]).position.x, cargoAtPad.x, 0.01)
        && play.spatial.getActiveTranslationFollows().length === 0,
    'arrival alone neither moves cargo nor implies pickup');

    const cargoPresentedBeforePickup = play.spatial.inspect(cargoIds[0], { slot: 'transient' }).presentedPosition;
    const impulseBeforePickup = play.manaic.getLastImpulse()?.impulse.id;
    const pickedUp = trigger(play, THIRD_PICKUP_EVENT);
    const relations = play.spatial.getActiveTranslationFollows();
    check(pickedUp.fired && relations.length === cargoIds.length
        && relations.every((entry) => entry.carrierId === OUTFLOW_TRANSFER_SLED_CARRIER_ID),
    'explicit pickup establishes one existing translation-follow per cargo child');
    check(relations.every((entry) => closeEnough(entry.translation.x, 0, 0.01) && closeEnough(entry.translation.y, 0, 0.01))
        && closeEnough(play.spatial.inspect(cargoIds[0], { slot: 'transient' }).presentedPosition.y, cargoPresentedBeforePickup.y, 0.1),
    'pickup samples a zero baseline and does not teleport cargo or erase its local offset');
    check(play.manaic.getLastImpulse()?.impulse.id === impulseBeforePickup,
        'pickup remains a spatial semantic and fabricates no unrelated environmental response');

    const carry = trigger(play, THIRD_CARRY_EVENT);
    check(carry.fired
        && sledIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === THIRD_CARRY_CLIP)
        && cargoIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === CARGO_CALIBRATED_CLIP),
    'carry starts on the sled while cargo retains only its independent calibration Motion');
    check(cargoIds.every((id) => play.presentation.getActiveMotion(id, 'transient')?.clip.id === OUTFLOW_TRAVEL_CLIP),
        'pickup does not copy or replace cargo Motion with the carrier clip');
    const midCarryAt = setSlotTime(play, sledIds, 860, 'ambient');
    const midCarrier = play.spatial.inspect(OUTFLOW_TRANSFER_SLED_CARRIER_ID, { slot: 'ambient', nowMs: midCarryAt });
    const midCargo = play.spatial.inspect(cargoIds[0], { slot: 'transient', nowMs: midCarryAt });
    check(midCarrier.motionTranslation.x < -125 && midCarrier.motionTranslation.y > 55
        && closeEnough(midCargo.inheritedTranslation.x, midCarrier.motionTranslation.x, 0.1)
        && closeEnough(midCargo.inheritedTranslation.y, midCarrier.motionTranslation.y, 0.1),
    'cargo follows the carrier resolved translation exactly during live carry');
    check(closeEnough(midCargo.worldPosition.x, cargoAtPad.x, 0.01)
        && midCargo.presentedPosition.x < cargoAtPad.x - 125,
    'live follow changes presentation while cargo World truth waits for explicit commit');
    check(play.presentation.getState(play.world.getEntity(cargoIds[0]), calibratedAt + 9000).brightness > 1.1
        && [...play.world.allEntities()].length === entityCount,
    'carry preserves held process expression and creates no replacement entity');

    const carrierPresentedBeforeInterrupt = midCarrier.presentedPosition;
    const cargoPresentedBeforeInterrupt = midCargo.presentedPosition;
    const interrupted = trigger(play, THIRD_INTERRUPT_EVENT);
    const carrierInterrupted = play.spatial.inspect(OUTFLOW_TRANSFER_SLED_CARRIER_ID, { slot: 'ambient' });
    const cargoInterrupted = play.spatial.inspect(cargoIds[0], { slot: 'transient' });
    const interruptedPlayhead = play.presentation.getActiveMotion(OUTFLOW_TRANSFER_SLED_CARRIER_ID, 'ambient').timeMs;
    check(interrupted.fired
        && closeEnough(carrierInterrupted.presentedPosition.x, carrierPresentedBeforeInterrupt.x, 1.2)
        && closeEnough(cargoInterrupted.presentedPosition.x, cargoPresentedBeforeInterrupt.x, 1.2),
    'interruption commits carrier and cargo at their exact visible positions without snap');
    check(closeEnough(cargoInterrupted.worldPosition.x - cargoAtPad.x,
        carrierInterrupted.worldPosition.x - sledAtPickup.x, 0.1)
        && closeEnough(cargoInterrupted.inheritedTranslation.x, 0, 0.1),
    'Spatial Commit advances both World positions once and rebases inherited translation');
    check(play.presentation.getActiveMotion(OUTFLOW_TRANSFER_SLED_CARRIER_ID, 'ambient').paused
        && play.spatial.getActiveTranslationFollows().length === cargoIds.length,
    'interruption pauses one carrier playhead while retaining the explicit temporary relationship');

    const resumed = trigger(play, THIRD_CARRY_EVENT);
    check(resumed.fired
        && !play.presentation.getActiveMotion(OUTFLOW_TRANSFER_SLED_CARRIER_ID, 'ambient').paused
        && closeEnough(play.presentation.getActiveMotion(OUTFLOW_TRANSFER_SLED_CARRIER_ID, 'ambient').timeMs, interruptedPlayhead, 12),
    'carry resumes the same playhead from committed current positions');
    setSlotTime(play, sledIds, 1940, 'ambient');
    const arrived = trigger(play, THIRD_ARRIVE_EVENT);
    const cargoAtDestination = { ...play.world.getEntity(cargoIds[0]).position };
    const sledAtDestination = { ...play.world.getEntity(OUTFLOW_TRANSFER_SLED_CARRIER_ID).position };
    check(arrived.fired
        && closeEnough(cargoAtDestination.x, THIRD_DESTINATION_POSITION.x, 0.1)
        && closeEnough(cargoAtDestination.y, THIRD_DESTINATION_POSITION.y - 1, 0.1),
    'carry arrival commits the exact original cargo at the new destination');
    check(closeEnough(sledAtDestination.x, THIRD_DESTINATION_POSITION.x, 0.1)
        && closeEnough(sledAtDestination.y, THIRD_DESTINATION_POSITION.y + 20, 0.1),
    'the carrier reaches its matching World destination without double displacement');
    check(closeEnough(cargoAtDestination.x, cargoAtPad.x + THIRD_CARRY_TRAVEL.x, 0.1)
        && closeEnough(cargoAtDestination.y, cargoAtPad.y + THIRD_CARRY_TRAVEL.y, 0.1)
        && play.spatial.getActiveTranslationFollows().length === cargoIds.length,
    'cumulative carry delta is exact while relationship remains explicit until release');

    const impulseBeforeRelease = play.manaic.getLastImpulse()?.impulse.id;
    const released = trigger(play, THIRD_RELEASE_EVENT);
    check(released.fired && play.spatial.getActiveTranslationFollows().length === 0,
        'explicit release removes every cargo follow relationship');
    check(closeEnough(play.world.getEntity(cargoIds[0]).position.x, cargoAtDestination.x, 0.01)
        && play.presentation.getActiveMotion(cargoIds[0], 'ambient')?.clip.id === CARGO_CALIBRATED_CLIP,
    'released cargo remains independently present at truthful World position with calibration intact');
    check(sledIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === THIRD_DEPART_CLIP),
        'the empty sled begins its own departure only after release');
    const departAt = setSlotTime(play, sledIds, 650, 'ambient');
    const departingSled = play.spatial.inspect(OUTFLOW_TRANSFER_SLED_CARRIER_ID, { slot: 'ambient', nowMs: departAt });
    const releasedCargo = play.spatial.inspect(cargoIds[0], { slot: 'transient', nowMs: departAt });
    check(departingSled.presentedPosition.x > sledAtDestination.x + 65
        && closeEnough(releasedCargo.presentedPosition.x, cargoAtDestination.x, 0.1)
        && closeEnough(releasedCargo.presentedPosition.y, cargoAtDestination.y, 0.1),
    'carrier moves away independently while released cargo does not follow');
    check([...recipientIds, ...hoistAIds, ...hoistBIds].every((id) =>
        closeEnough(play.world.getEntity(id).position.x, priorWorld.get(id).x, 0.01)
        && closeEnough(play.world.getEntity(id).position.y, priorWorld.get(id).y, 0.01)),
    'prior recipient and hoists remain irrelevant to re-entry, carry and release');
    check(play.manaic.getLastImpulse()?.impulse.id === impulseBeforeRelease,
        'release remains a spatial boundary and adds no synthetic receiver effect');

    const recentEvents = play.scene.getRecentEvents(48);
    check(thirdEvents.every((event) => recentEvents.some((entry) => entry.event === event))
        && recentEvents.length <= 48,
    'bounded Scene history traces approach, pickup, carry, interruption, arrival and release');
    const observations = play.observation.getRecent(128);
    check(observations.some((entry) => entry.type === 'spatial.translationFollowEstablished' && entry.cause === THIRD_PICKUP_EVENT)
        && observations.some((entry) => entry.type === 'spatial.committed' && entry.cause === THIRD_INTERRUPT_EVENT)
        && observations.some((entry) => entry.type === 'spatial.translationFollowReleased' && entry.cause === THIRD_RELEASE_EVENT),
    'Observation preserves pickup → follow → commit → release provenance');
    check(play.scene.inspectBinding(THIRD_PICKUP_EVENT)[0]?.responses.some((response) => response.effect === 'establish-translation-follow')
        && play.scene.inspectBinding(THIRD_RELEASE_EVENT)[0]?.responses.some((response) => response.effect === 'release-translation-follow'),
    'inspection identifies the existing spatial owner at both relationship boundaries');
    check(JSON.stringify(api.serializeCurrent()) === beforePlay
        && !('relationshipHistory' in api.serializeCurrent())
        && !('ownershipHistory' in api.serializeCurrent())
        && !('calibrationResult' in api.serializeCurrent()),
    'relationships, lifecycle history, calibration and current positions never contaminate MapData');

    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
        'STOP discards the complete transfer runtime and restores authored bytes exactly');
    startPlay(doc);
    await frame(win);
    play = api.playMode;
    const freshNow = play.canvas.ownerDocument.defaultView.performance.now();
    check(closeEnough(play.world.getEntity(cargoIds[0]).position.x, cargoSource.x, 0.01)
        && closeEnough(play.world.getEntity(sledIds[0]).position.x, sledSource.get(sledIds[0]).x, 0.01)
        && play.spatial.getActiveTranslationFollows().length === 0,
    'fresh PLAY restores source cargo, source sled and empty relationship state');
    check(cargoIds.every((id) => play.presentation.getActiveMotion(id, 'ambient') === null
        && play.presentation.getActiveMotion(id, 'transient') === null)
        && sledIds.every((id) => play.presentation.getActiveMotion(id, 'ambient') === null)
        && closeEnough(play.presentation.getState(play.world.getEntity(cargoIds[0]), freshNow).brightness, 1, 0.01),
    'fresh PLAY contains no stale calibration, approach, carry, release or departure result');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === sourceBytes,
        'save/reload → lifecycle → pickup/carry/interrupt/release → STOP remains byte-identical');

    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__outflowThirdMechanismV1 = { map, frame: iframe };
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
