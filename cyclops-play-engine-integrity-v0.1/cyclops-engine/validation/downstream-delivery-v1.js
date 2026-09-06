import {
    DOWNSTREAM_DELIVERY_SCENE_ID,
    DOWNSTREAM_RECIPIENT_ID,
    DOWNSTREAM_RECIPIENT_DEFINITION_ID,
    DOWNSTREAM_RECIPIENT_LIGHT_ID,
    DOWNSTREAM_RECIPIENT_SURFACE_ID,
    DOWNSTREAM_TRAVEL_EVENT,
    DOWNSTREAM_INTERRUPT_EVENT,
    DOWNSTREAM_ARRIVE_EVENT,
    DOWNSTREAM_ACCEPT_EVENT,
    DOWNSTREAM_TRAVEL_CLIP,
    DOWNSTREAM_ACCEPT_CLIP,
    DOWNSTREAM_ACCEPT_PROFILE,
    DOWNSTREAM_RECIPIENT_POSITION,
    DOWNSTREAM_TRAVEL,
    createDownstreamDeliveryMapData,
    getDownstreamRecipientPartIds,
} from '../src/content/seed/downstreamDeliveryVignette.js?v=downstream-delivery-v1-2';
import {
    PROCESS_BEGIN_EVENT,
    PROCESS_APPLY_EVENT,
    PROCESS_COMPLETE_EVENT,
    PROCESS_RELEASE_EVENT,
    CARGO_CALIBRATED_CLIP,
    CALIBRATION_ENGAGE_CLIP,
    CALIBRATION_SCAN_CLIP,
    CALIBRATION_RETURN_CLIP,
    getCalibrationScannerPartIds,
} from '../src/content/seed/workshopProcessVignette.js?v=downstream-delivery-v1-1';
import {
    WORKSHOP_CARGO_ID,
    WORKSHOP_DESTINATION_POSITION,
    WORKSHOP_PICKUP_A_EVENT,
    WORKSHOP_TRAVEL_A_EVENT,
    WORKSHOP_RELEASE_A_EVENT,
    WORKSHOP_ACCEPT_B_EVENT,
    WORKSHOP_TRAVEL_B_EVENT,
    WORKSHOP_PLACE_EVENT,
    getWorkshopCargoPartIds,
    getHoistAPartIds,
    getHoistBPartIds,
} from '../src/content/seed/workshopHoistVignette.js?v=downstream-delivery-v1-1';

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
    iframe.src = `../map.html?downstream-delivery-validation=${Date.now()}`;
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

function deliverCargo(play, hoistAIds, hoistBIds) {
    trigger(play, WORKSHOP_PICKUP_A_EVENT);
    trigger(play, WORKSHOP_TRAVEL_A_EVENT);
    setSlotTime(play, hoistAIds, 1940);
    trigger(play, WORKSHOP_RELEASE_A_EVENT);
    trigger(play, WORKSHOP_ACCEPT_B_EVENT);
    trigger(play, WORKSHOP_TRAVEL_B_EVENT);
    setSlotTime(play, hoistBIds, 1740);
    trigger(play, WORKSHOP_PLACE_EVENT);
}

function processCargo(play, cargoIds, scannerIds) {
    trigger(play, PROCESS_BEGIN_EVENT);
    setSlotTime(play, scannerIds, 540);
    trigger(play, PROCESS_APPLY_EVENT);
    setSlotTime(play, scannerIds, 1820);
    trigger(play, PROCESS_COMPLETE_EVENT);
    const calibratedAt = setSlotTime(play, cargoIds, 760, 'ambient');
    setSlotTime(play, scannerIds, 1020);
    trigger(play, PROCESS_RELEASE_EVENT);
    return calibratedAt;
}

const acceptedReceivers = (record) => record?.receivers.filter((receiver) => receiver.accepted) ?? [];

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const map = createDownstreamDeliveryMapData();
    const sourceBytes = JSON.stringify(map);
    const cargoIds = getWorkshopCargoPartIds();
    const scannerIds = getCalibrationScannerPartIds();
    const recipientIds = getDownstreamRecipientPartIds();
    const hoistAIds = getHoistAPartIds();
    const hoistBIds = getHoistBPartIds();
    const downstreamEvents = [DOWNSTREAM_TRAVEL_EVENT, DOWNSTREAM_INTERRUPT_EVENT, DOWNSTREAM_ARRIVE_EVENT, DOWNSTREAM_ACCEPT_EVENT];
    const bindings = map.sceneDefinition.bindings.filter((binding) => downstreamEvents.includes(binding.event));
    const responses = bindings.flatMap((binding) => binding.responses);
    const recipientDefinition = map.compoundDefinitions.find((definition) => definition.id === DOWNSTREAM_RECIPIENT_DEFINITION_ID);

    check(map.sceneId === DOWNSTREAM_DELIVERY_SCENE_ID && map.compounds.length === 5,
        'the process workshop is extended by exactly one ordinary downstream recipient Compound');
    check(map.compounds.find((compound) => compound.id === WORKSHOP_CARGO_ID)?.childIds.join('|') === cargoIds.join('|')
        && cargoIds.every((id) => map.entities.some((entry) => entry.id === id)),
    'the exact same cargo identity and three ordinary children continue downstream');
    check(recipientDefinition?.children.length === 6
        && map.compounds.find((compound) => compound.id === DOWNSTREAM_RECIPIENT_ID)?.childIds.join('|') === recipientIds.join('|'),
    'the docking cradle is one reusable six-part ordinary composition');
    check(downstreamEvents.every((event) => bindings.some((binding) => binding.event === event)),
        'travel, interruption, arrival and explicit recipient acceptance are authored Scene semantics');
    check(responses.every((response) => ['motion', 'spatial', 'manaic'].includes(response.system))
        && !responses.some((response) => response.effect?.includes('translation-follow')),
    'downstream delivery composes existing performers without a relationship expansion');
    check(bindings.find((binding) => binding.event === DOWNSTREAM_TRAVEL_EVENT)?.responses[0]?.slot === 'transient'
        && bindings.find((binding) => binding.event === DOWNSTREAM_INTERRUPT_EVENT)?.responses[0]?.slot === 'transient'
        && map.motionClips.some((clip) => clip.id === DOWNSTREAM_TRAVEL_CLIP && clip.tracks.every((entry) => ['offsetX', 'offsetY'].includes(entry.property))),
    'the existing transient Motion slot carries cargo independently of the ambient calibration result');
    check(map.motionClips.some((clip) => clip.id === DOWNSTREAM_ACCEPT_CLIP
        && clip.tracks.some((entry) => entry.property === 'colorInfluence.coolness'))
        && map.entities.find((entry) => entry.id === DOWNSTREAM_RECIPIENT_LIGHT_ID)?.params.manaicLightResponse.kinds.includes('downstream-acceptance')
        && map.entities.find((entry) => entry.id === DOWNSTREAM_RECIPIENT_SURFACE_ID)?.params.manaicSurfaceResponse.kinds.includes('downstream-acceptance'),
    'recipient Motion, structured Infinite Colour, Light and Surface define a restrained acceptance response');
    check(!bindings.find((binding) => binding.event === DOWNSTREAM_ARRIVE_EVENT)?.responses.some((response) => response.system === 'manaic')
        && bindings.find((binding) => binding.event === DOWNSTREAM_ACCEPT_EVENT)?.responses.some((response) => response.effect === DOWNSTREAM_ACCEPT_PROFILE),
    'arrival does not imply acceptance; only the explicit acceptance cause reaches Manaic');
    check(!('recipientState' in map) && !('inventory' in map) && !('capabilities' in map)
        && !('containment' in map),
    'authored MapData contains no recipient, inventory, capability or containment runtime state');

    const [seedSource, contentSource] = await Promise.all([
        fetch('../src/content/seed/downstreamDeliveryVignette.js').then((response) => response.text()),
        fetch('../src/content/downstreamRecipientContent.js').then((response) => response.text()),
    ]);
    check(!/class\s+\w*(?:Recipient|Inventory|Capability|Contain|Consume|Craft)System|new\s+\w*(?:Recipient|Inventory|Capability|Contain|Consume|Craft)System/.test(seedSource + contentSource)
        && !/drawplayer|zilo/i.test(seedSource + contentSource),
    'the creation adds no special-purpose runtime and has no DrawPlayer or ZiloPlayer dependency');

    const iframe = await bootMap();
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    const api = win.__cyclopsMap;
    api.loadMap(structuredClone(map));
    await frame(win);
    let world = api.getWorld();

    check(recipientIds.every((id) => world.getEntity(id)?.tags.has('downstream-recipient-mechanism'))
        && cargoIds.every((id) => world.getEntity(id)?.tags.has('cargo-handoff-part')),
    'real Map interchange reconstructs the ordinary recipient and original cargo definitions');
    api.select(recipientIds[0]);
    check(api.getSelectedCompound()?.id === DOWNSTREAM_RECIPIENT_ID
        && doc.querySelector('.cyclops-map-inspector').textContent.includes(DOWNSTREAM_RECIPIENT_DEFINITION_ID),
    'selecting one cradle child lets the author hold the recipient as one composition');
    const recipientStart = new Map(recipientIds.map((id) => [id, { ...world.getEntity(id).position }]));
    const xControl = doc.querySelector('.cyclops-map-inspector input[type="number"]');
    change(xControl, world.getEntity(recipientIds[0]).position.x + 6);
    check(recipientIds.every((id) => closeEnough(world.getEntity(id).position.x, recipientStart.get(id).x + 6, 0.01))
        && api.history.undo(),
    'ordinary recipient placement moves as a whole and uses existing undo');
    check(api.history.redo() && api.history.undo()
        && recipientIds.every((id) => closeEnough(world.getEntity(id).position.x, recipientStart.get(id).x, 0.01)),
    'recipient placement redo is deterministic and returns to authored truth');

    const authoredBytes = JSON.stringify(api.serializeCurrent());
    api.loadMap(JSON.parse(authoredBytes));
    world = api.getWorld();
    check(authoredBytes === sourceBytes && JSON.stringify(api.serializeCurrent()) === sourceBytes,
        'author → serialization → reload preserves the full downstream creation byte-identically');
    const eventSelect = doc.querySelector('[data-scene-preview-control]');
    const authoredEvents = [...eventSelect.options].map((option) => option.value);
    check(downstreamEvents.every((event) => authoredEvents.includes(event)),
        'the real Scene authoring panel exposes all downstream semantics');
    change(eventSelect, DOWNSTREAM_ACCEPT_EVENT);
    const targetField = [...doc.querySelectorAll('.cyclops-map-scene-panel__field input')]
        .find((input) => input.value === 'downstream-recipient-mechanism');
    change(targetField, 'temporary-recipient-authoring-check');
    check(world.sceneDefinition.bindings.find((binding) => binding.event === DOWNSTREAM_ACCEPT_EVENT)
        .responses.some((response) => response.targetTag === 'temporary-recipient-authoring-check') && api.history.undo(),
    'recipient response targeting edits through the existing Scene command and undo path');
    check(api.history.redo() && api.history.undo()
        && JSON.stringify(world.sceneDefinition) === JSON.stringify(map.sceneDefinition),
    'recipient Scene authoring redo remains deterministic without a bespoke recipient panel');
    check(typeof world.getEntity(DOWNSTREAM_RECIPIENT_LIGHT_ID).components.light.colorInfluence === 'object'
        && world.getEntity(DOWNSTREAM_RECIPIENT_SURFACE_ID).components.manaicSurfaceResponse.kinds.includes('downstream-acceptance'),
    'structured colour and recipient receiver identity survive real content interchange');

    const beforePlay = JSON.stringify(api.serializeCurrent());
    startPlay(doc);
    await frame(win);
    let play = api.playMode;
    const entityCount = [...play.world.allEntities()].length;
    const cargoSource = { ...play.world.getEntity(cargoIds[0]).position };
    deliverCargo(play, hoistAIds, hoistBIds);
    const cargoAtProcess = { ...play.world.getEntity(cargoIds[0]).position };
    const calibratedAt = processCargo(play, cargoIds, scannerIds);
    const calibratedState = play.presentation.getState(play.world.getEntity(cargoIds[0]), calibratedAt);

    check(closeEnough(cargoAtProcess.x, WORKSHOP_DESTINATION_POSITION.x)
        && closeEnough(cargoAtProcess.y, WORKSHOP_DESTINATION_POSITION.y - 1)
        && play.spatial.getActiveTranslationFollows().length === 0,
    'the same cargo begins downstream work independently at the completed process station');
    check(cargoIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === CARGO_CALIBRATED_CLIP)
        && calibratedState.brightness > 1.1
        && calibratedState.colorInfluence.coolness >= 0.15,
    'the legitimate held calibration result exists on the same cargo before downstream travel');
    check([...play.world.allEntities()].length === entityCount
        && cargoIds.every((id) => play.world.getEntity(id))
        && recipientIds.every((id) => play.world.getEntity(id)),
    'process completion preserves every cargo identity beside the independent recipient');

    const impulseBeforeTravel = play.manaic.getLastImpulse()?.impulse.id;
    const travel = trigger(play, DOWNSTREAM_TRAVEL_EVENT);
    check(travel.fired
        && cargoIds.every((id) => play.presentation.getActiveMotion(id, 'transient')?.clip.id === DOWNSTREAM_TRAVEL_CLIP)
        && cargoIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === CARGO_CALIBRATED_CLIP),
    'downstream travel starts beside—not instead of—the ambient process result');
    const midTravelAt = setSlotTime(play, cargoIds, 720, 'transient');
    const midSpatial = play.spatial.inspect(cargoIds[0], { slot: 'transient', nowMs: midTravelAt });
    const midState = play.presentation.getState(play.world.getEntity(cargoIds[0]), midTravelAt);
    check(midSpatial.motionTranslation.x > 45
        && closeEnough(midSpatial.worldPosition.x, cargoAtProcess.x, 0.01)
        && midSpatial.presentedPosition.x > cargoAtProcess.x + 45,
    'processed cargo moves visibly while current World position remains truthful before commit');
    check(midState.brightness > 1.1 && midState.colorInfluence.coolness >= 0.15
        && play.presentation.getActiveMotion(cargoIds[0], 'ambient')?.clip.id === CARGO_CALIBRATED_CLIP,
    'the held process result remains coherent during live downstream Motion');

    const presentedBeforeInterrupt = midSpatial.presentedPosition.x;
    const interrupted = trigger(play, DOWNSTREAM_INTERRUPT_EVENT);
    const interruptedSpatial = play.spatial.inspect(cargoIds[0], { slot: 'transient' });
    const interruptedPlayhead = play.presentation.getActiveMotion(cargoIds[0], 'transient').timeMs;
    check(interrupted.fired
        && interruptedSpatial.worldPosition.x > cargoAtProcess.x
        && closeEnough(interruptedSpatial.presentedPosition.x, presentedBeforeInterrupt, 1.2)
        && closeEnough(interruptedSpatial.presentationOffset.x, 0, 0.1),
    'interruption commits the exact visible cargo translation with no snap or double displacement');
    check(play.presentation.getActiveMotion(cargoIds[0], 'transient').paused
        && cargoIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === CARGO_CALIBRATED_CLIP)
        && play.presentation.getState(play.world.getEntity(cargoIds[0]), midTravelAt).brightness > 1.1,
    'interrupted travel pauses one playhead without losing the independent calibration result');
    check(play.spatial.getActiveTranslationFollows().length === 0
        && cargoIds.every((id) => play.world.getEntity(id))
        && [...play.world.allEntities()].length === entityCount,
    'interruption creates no relationship, replacement entity or duplicated cargo');

    const resumed = trigger(play, DOWNSTREAM_TRAVEL_EVENT);
    check(resumed.fired
        && !play.presentation.getActiveMotion(cargoIds[0], 'transient').paused
        && closeEnough(play.presentation.getActiveMotion(cargoIds[0], 'transient').timeMs, interruptedPlayhead, 12),
    'downstream travel resumes the same existing playhead from its committed current position');
    setSlotTime(play, cargoIds, 1740, 'transient');
    const arrived = trigger(play, DOWNSTREAM_ARRIVE_EVENT);
    const cargoAtRecipient = { ...play.world.getEntity(cargoIds[0]).position };
    check(arrived.fired
        && closeEnough(cargoAtRecipient.x, DOWNSTREAM_RECIPIENT_POSITION.x, 0.1)
        && closeEnough(cargoAtRecipient.y, DOWNSTREAM_RECIPIENT_POSITION.y - 1, 0.1),
    'arrival commits the remaining translation into the same cargo current World position');
    check(closeEnough(cargoAtRecipient.x, cargoAtProcess.x + DOWNSTREAM_TRAVEL.x, 0.1)
        && closeEnough(cargoAtRecipient.y, cargoAtProcess.y + DOWNSTREAM_TRAVEL.y, 0.1)
        && closeEnough(play.spatial.inspect(cargoIds[0]).presentationOffset.x, 0, 0.1),
    'cumulative process-to-recipient World position is exact with no duplicate offset');
    check(cargoIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === CARGO_CALIBRATED_CLIP)
        && play.presentation.getState(play.world.getEntity(cargoIds[0]), calibratedAt + 6000).brightness > 1.1,
    'the process-derived presentation remains held after spatial arrival');
    check(play.manaic.getLastImpulse()?.impulse.id === impulseBeforeTravel
        && recipientIds.every((id) => play.presentation.getActiveMotion(id, 'transient') === null),
    'arrival alone produces no recipient acknowledgement or inferred acceptance');

    const accepted = trigger(play, DOWNSTREAM_ACCEPT_EVENT);
    const acceptImpulse = play.manaic.getLastImpulse();
    const receivers = acceptedReceivers(acceptImpulse);
    check(accepted.fired
        && recipientIds.every((id) => play.presentation.getActiveMotion(id, 'transient')?.clip.id === DOWNSTREAM_ACCEPT_CLIP)
        && acceptImpulse?.impulse.sourceEvent.event === DOWNSTREAM_ACCEPT_EVENT,
    'explicit recipient acceptance starts the ordinary mechanism response and truthful Manaic cause');
    check(receivers.some((receiver) => receiver.receiverId === DOWNSTREAM_RECIPIENT_LIGHT_ID && receiver.domain === 'light')
        && receivers.some((receiver) => receiver.receiverId === DOWNSTREAM_RECIPIENT_SURFACE_ID && receiver.domain === 'surface'),
    'acceptance reaches the recipient Light and Surface through their existing domain owners');
    const acceptAt = setSlotTime(play, recipientIds, 240, 'transient');
    const recipientState = play.presentation.getState(play.world.getEntity(recipientIds[0]), acceptAt);
    check(recipientState.brightness > 1.15
        && recipientState.colorInfluence.coolness > 0.1,
    'the recipient visibly acknowledges acceptance with restrained structured expression');
    check(closeEnough(play.world.getEntity(cargoIds[0]).position.x, cargoAtRecipient.x, 0.01)
        && play.presentation.getActiveMotion(cargoIds[0], 'ambient')?.clip.id === CARGO_CALIBRATED_CLIP
        && [...play.world.allEntities()].length === entityCount,
    'acceptance neither consumes, moves, replaces nor strips the processed cargo');

    const recentEvents = play.scene.getRecentEvents(24);
    check(downstreamEvents.every((event) => recentEvents.some((entry) => entry.event === event))
        && recentEvents.length <= 24,
    'bounded Scene inspection traces travel, interruption, arrival and acceptance');
    const observations = play.observation.getRecent(64);
    check(observations.some((entry) => entry.type === 'spatial.committed' && entry.cause === DOWNSTREAM_INTERRUPT_EVENT)
        && observations.some((entry) => entry.type === 'manaic.impulse' && entry.sourceEvent?.event === DOWNSTREAM_ACCEPT_EVENT),
    'Observation preserves downstream Motion → Spatial Commit and acceptance → Manaic provenance');
    check(play.scene.inspectBinding(DOWNSTREAM_TRAVEL_EVENT)[0]?.responses.some((response) => response.effect === DOWNSTREAM_TRAVEL_CLIP)
        && play.scene.inspectBinding(DOWNSTREAM_ACCEPT_EVENT)[0]?.responses.some((response) => response.effect === DOWNSTREAM_ACCEPT_PROFILE),
    'inspection identifies separate cargo travel and explicit recipient response ownership');
    check(JSON.stringify(api.serializeCurrent()) === beforePlay
        && !('recipientState' in api.serializeCurrent())
        && !('calibrationResult' in api.serializeCurrent()),
    'current position, process result, acceptance and provenance never contaminate authored MapData');

    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
        'STOP discards delivery, process and recipient runtime state and restores authored bytes exactly');
    startPlay(doc);
    await frame(win);
    play = api.playMode;
    const freshNow = play.canvas.ownerDocument.defaultView.performance.now();
    check(closeEnough(play.world.getEntity(cargoIds[0]).position.x, cargoSource.x, 0.01)
        && closeEnough(play.world.getEntity(recipientIds[0]).position.x, recipientStart.get(recipientIds[0]).x, 0.01)
        && play.spatial.getActiveTranslationFollows().length === 0,
    'fresh PLAY restores source cargo, recipient placement and empty relationship state');
    check(cargoIds.every((id) => play.presentation.getActiveMotion(id, 'ambient') === null
        && play.presentation.getActiveMotion(id, 'transient') === null)
        && recipientIds.every((id) => play.presentation.getActiveMotion(id, 'transient') === null)
        && closeEnough(play.presentation.getState(play.world.getEntity(cargoIds[0]), freshNow).brightness, 1, 0.01),
    'fresh PLAY contains no stale calibration, travel, acceptance or presentation result');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === sourceBytes,
        'save/reload → process → travel/interrupt/resume → accept → STOP remains byte-identical');

    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__downstreamDeliveryV1 = { map, frame: iframe };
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
