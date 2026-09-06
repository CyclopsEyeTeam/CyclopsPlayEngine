import {
    RECIPIENT_RELEASE_OUTFLOW_SCENE_ID,
    RECIPIENT_RELEASE_EVENT,
    OUTFLOW_TRAVEL_EVENT,
    OUTFLOW_INTERRUPT_EVENT,
    OUTFLOW_ARRIVE_EVENT,
    RECIPIENT_RELEASE_CLIP,
    OUTFLOW_TRAVEL_CLIP,
    OUTFLOW_DESTINATION_POSITION,
    OUTFLOW_TRAVEL,
    OUTFLOW_PLATFORM_SURFACE_ID,
    OUTFLOW_PLATFORM_LIGHT_ID,
    createRecipientReleaseOutflowMapData,
} from '../src/content/seed/recipientReleaseOutflowVignette.js?v=recipient-release-outflow-v1-1';
import {
    DOWNSTREAM_RECIPIENT_ID,
    DOWNSTREAM_RECIPIENT_POSITION,
    DOWNSTREAM_TRAVEL_EVENT,
    DOWNSTREAM_ARRIVE_EVENT,
    DOWNSTREAM_ACCEPT_EVENT,
    DOWNSTREAM_TRAVEL_CLIP,
    createDownstreamDeliveryMapData,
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
    iframe.src = `../map.html?recipient-release-outflow-validation=${Date.now()}`;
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

function acceptCargo(play, cargoIds) {
    trigger(play, DOWNSTREAM_TRAVEL_EVENT);
    setSlotTime(play, cargoIds, 1740, 'transient');
    trigger(play, DOWNSTREAM_ARRIVE_EVENT);
    return trigger(play, DOWNSTREAM_ACCEPT_EVENT);
}

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const previousMap = createDownstreamDeliveryMapData();
    const map = createRecipientReleaseOutflowMapData();
    const sourceBytes = JSON.stringify(map);
    const cargoIds = getWorkshopCargoPartIds();
    const recipientIds = getDownstreamRecipientPartIds();
    const scannerIds = getCalibrationScannerPartIds();
    const hoistAIds = getHoistAPartIds();
    const hoistBIds = getHoistBPartIds();
    const outflowEvents = [RECIPIENT_RELEASE_EVENT, OUTFLOW_TRAVEL_EVENT, OUTFLOW_INTERRUPT_EVENT, OUTFLOW_ARRIVE_EVENT];
    const bindings = map.sceneDefinition.bindings.filter((binding) => outflowEvents.includes(binding.event));
    const responses = bindings.flatMap((binding) => binding.responses);

    check(map.sceneId === RECIPIENT_RELEASE_OUTFLOW_SCENE_ID
        && map.compounds.length === previousMap.compounds.length,
    'outflow extends the accepted-cargo creation without adding a holder Compound');
    check(map.compounds.find((compound) => compound.id === WORKSHOP_CARGO_ID)?.childIds.join('|') === cargoIds.join('|')
        && cargoIds.every((id) => map.entities.filter((entry) => entry.id === id).length === 1),
    'the exact same cargo Compound and three constituent entity ids continue exactly once');
    check(outflowEvents.every((event) => bindings.some((binding) => binding.event === event))
        && bindings.length === 4,
    'release, outflow, interruption and arrival are four explicit Scene meanings');
    check(bindings.find((binding) => binding.event === RECIPIENT_RELEASE_EVENT)?.responses[0]?.targetTag === 'downstream-recipient-mechanism'
        && bindings.find((binding) => binding.event === RECIPIENT_RELEASE_EVENT)?.responses[0]?.motionClip === RECIPIENT_RELEASE_CLIP,
    'explicit release addresses only the ordinary recipient through Motion');
    check(bindings.find((binding) => binding.event === OUTFLOW_TRAVEL_EVENT)?.responses[0]?.targetTag === 'cargo-handoff-part'
        && bindings.find((binding) => binding.event === OUTFLOW_TRAVEL_EVENT)?.responses[0]?.slot === 'transient'
        && bindings.find((binding) => binding.event === OUTFLOW_TRAVEL_EVENT)?.responses[0]?.resume === true,
    'outflow addresses only cargo and preserves same-playhead transient Motion semantics');
    check(responses.every((response) => ['motion', 'spatial'].includes(response.system))
        && !responses.some((response) => response.effect?.includes('translation-follow')),
    'release/outflow uses existing performers and establishes no movement relationship');
    check(map.motionClips.some((clip) => clip.id === RECIPIENT_RELEASE_CLIP && clip.duration === 680 && clip.loop === false)
        && map.motionClips.some((clip) => clip.id === OUTFLOW_TRAVEL_CLIP
            && clip.tracks.filter((entry) => ['offsetX', 'offsetY'].includes(entry.property)).length === 2),
    'one bounded recipient settle and one ordinary cargo translation are authored clips');
    check(OUTFLOW_TRAVEL.y < -150 && Math.abs(OUTFLOW_TRAVEL.y) > Math.abs(OUTFLOW_TRAVEL.x) * 10,
        'outflow is a materially different predominantly vertical journey');
    check(map.entities.some((entry) => entry.id === OUTFLOW_PLATFORM_SURFACE_ID && entry.definition === 'surface-polished-metal')
        && map.entities.some((entry) => entry.id === OUTFLOW_PLATFORM_LIGHT_ID && entry.definition === 'light'),
    'the destination is only an ordinary existing Surface and Point Light');
    check(!('releaseState' in map) && !('acceptedBy' in map) && !('owner' in map)
        && !('parent' in map) && !('inventory' in map) && !('containment' in map)
        && !('capabilities' in map),
    'authored MapData adds no release, ownership, parent, inventory, containment or capability truth');

    const [seedSource, recipientSource] = await Promise.all([
        fetch('../src/content/seed/recipientReleaseOutflowVignette.js').then((response) => response.text()),
        fetch('../src/content/downstreamRecipientContent.js').then((response) => response.text()),
    ]);
    check(!/class\s+\w*(?:Outflow|Release|Holder|Owner|Inventory|Contain|Capability)System|new\s+\w*(?:Outflow|Release|Holder|Owner|Inventory|Contain|Capability)System/.test(seedSource + recipientSource)
        && !/drawplayer|zilo/i.test(seedSource + recipientSource),
    'the creation adds no special-purpose runtime and has no DrawPlayer/Zilo dependency');

    const iframe = await bootMap();
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    const api = win.__cyclopsMap;
    api.loadMap(structuredClone(map));
    await frame(win);
    let world = api.getWorld();

    check(cargoIds.every((id) => world.getEntity(id)?.tags.has('cargo-handoff-part'))
        && recipientIds.every((id) => world.getEntity(id)?.tags.has('downstream-recipient-mechanism')),
    'real Map interchange reconstructs the original cargo and independent recipient identities');
    check(world.getEntity(OUTFLOW_PLATFORM_SURFACE_ID)?.components.surface
        && world.getEntity(OUTFLOW_PLATFORM_LIGHT_ID)?.components.light?.type === 'point',
    'real domain owners reconstruct the ordinary outflow destination');
    const authoredBytes = JSON.stringify(api.serializeCurrent());
    api.loadMap(JSON.parse(authoredBytes));
    world = api.getWorld();
    check(authoredBytes === sourceBytes && JSON.stringify(api.serializeCurrent()) === sourceBytes,
        'author → save → reload preserves the complete release/outflow creation byte-identically');
    const eventSelect = doc.querySelector('[data-scene-preview-control]');
    const authoredEvents = [...eventSelect.options].map((option) => option.value);
    check(outflowEvents.every((event) => authoredEvents.includes(event)),
        'the real Scene authoring panel exposes every release/outflow semantic');
    change(eventSelect, RECIPIENT_RELEASE_EVENT);
    const releaseTargetField = [...doc.querySelectorAll('.cyclops-map-scene-panel__field input')]
        .find((input) => input.value === 'downstream-recipient-mechanism');
    change(releaseTargetField, 'temporary-release-authoring-check');
    check(world.sceneDefinition.bindings.find((binding) => binding.event === RECIPIENT_RELEASE_EVENT)
        .responses.some((response) => response.targetTag === 'temporary-release-authoring-check') && api.history.undo(),
    'release targeting edits through the existing Scene command and undo path');
    check(api.history.redo() && api.history.undo()
        && JSON.stringify(world.sceneDefinition) === JSON.stringify(map.sceneDefinition),
    'release authoring redo is deterministic and returns to source truth');

    const beforePlay = JSON.stringify(api.serializeCurrent());
    startPlay(doc);
    await frame(win);
    let play = api.playMode;
    const entityCount = [...play.world.allEntities()].length;
    const cargoSource = { ...play.world.getEntity(cargoIds[0]).position };
    const recipientWorldStart = new Map(recipientIds.map((id) => [id, { ...play.world.getEntity(id).position }]));
    deliverCargo(play, hoistAIds, hoistBIds);
    const calibratedAt = processCargo(play, cargoIds, scannerIds);
    const accepted = acceptCargo(play, cargoIds);
    const cargoAtRecipient = { ...play.world.getEntity(cargoIds[0]).position };

    check(accepted.fired
        && closeEnough(cargoAtRecipient.x, DOWNSTREAM_RECIPIENT_POSITION.x, 0.1)
        && closeEnough(cargoAtRecipient.y, DOWNSTREAM_RECIPIENT_POSITION.y - 1, 0.1),
    'the same cargo reaches the cradle and receives explicit acceptance first');
    check(cargoIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === CARGO_CALIBRATED_CLIP)
        && play.presentation.getState(play.world.getEntity(cargoIds[0]), calibratedAt + 5000).brightness > 1.1,
    'the process-derived held presentation remains coherent through acceptance');
    check(play.spatial.getActiveTranslationFollows().length === 0
        && [...play.world.allEntities()].length === entityCount,
    'accepted cargo is already uncontained: no relationship or replacement entity exists');

    const acceptImpulseId = play.manaic.getLastImpulse()?.impulse.id;
    const released = trigger(play, RECIPIENT_RELEASE_EVENT);
    check(released.fired
        && recipientIds.every((id) => play.presentation.getActiveMotion(id, 'transient')?.clip.id === RECIPIENT_RELEASE_CLIP),
    'explicit release starts one bounded settle on the recipient mechanism');
    check(closeEnough(play.world.getEntity(cargoIds[0]).position.x, cargoAtRecipient.x, 0.01)
        && closeEnough(play.world.getEntity(cargoIds[0]).position.y, cargoAtRecipient.y, 0.01)
        && play.presentation.getActiveMotion(cargoIds[0], 'ambient')?.clip.id === CARGO_CALIBRATED_CLIP,
    'release neither recreates, moves nor strips the accepted cargo');
    check(play.manaic.getLastImpulse()?.impulse.id === acceptImpulseId
        && play.spatial.getActiveTranslationFollows().length === 0,
    'release fabricates no receiver influence and leaves no stale moves-with relation');
    const releaseAt = setSlotTime(play, recipientIds, 230, 'transient');
    const releasedRecipient = play.spatial.inspect(recipientIds[0], { slot: 'transient', nowMs: releaseAt });
    const releasedCargo = play.spatial.inspect(cargoIds[0], { slot: 'transient', nowMs: releaseAt });
    check(releasedRecipient.motionTranslation.x < -5
        && closeEnough(releasedCargo.presentedPosition.x, cargoAtRecipient.x, 0.2),
    'the recipient visibly moves to release while cargo remains independently stationary');
    check(recipientIds.every((id) => closeEnough(play.world.getEntity(id).position.x, recipientWorldStart.get(id).x, 0.01))
        && cargoIds.every((id) => play.world.getEntity(id)),
    'recipient release presentation changes no World position or cargo identity');
    const semanticOrder = play.scene.getRecentEvents(32).slice().reverse().filter((entry) =>
        [DOWNSTREAM_ACCEPT_EVENT, RECIPIENT_RELEASE_EVENT].includes(entry.event));
    check(semanticOrder.at(-2)?.event === DOWNSTREAM_ACCEPT_EVENT
        && semanticOrder.at(-1)?.event === RECIPIENT_RELEASE_EVENT,
    'bounded Scene history preserves accepted → explicit release semantic continuity');

    const outflow = trigger(play, OUTFLOW_TRAVEL_EVENT);
    check(outflow.fired
        && cargoIds.every((id) => play.presentation.getActiveMotion(id, 'transient')?.clip.id === OUTFLOW_TRAVEL_CLIP)
        && cargoIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === CARGO_CALIBRATED_CLIP),
    'outflow replaces only completed cargo travel while the ambient process result survives');
    const midOutflowAt = setSlotTime(play, cargoIds, 690, 'transient');
    const midOutflow = play.spatial.inspect(cargoIds[0], { slot: 'transient', nowMs: midOutflowAt });
    check(closeEnough(midOutflow.worldPosition.y, cargoAtRecipient.y, 0.01)
        && midOutflow.presentedPosition.y < cargoAtRecipient.y - 55,
    'outflow moves the released cargo visibly while current World position stays truthful');
    check(closeEnough(play.world.getEntity(recipientIds[0]).position.x, recipientWorldStart.get(recipientIds[0]).x, 0.01)
        && play.spatial.getActiveTranslationFollows().length === 0,
    'the independently releasing recipient supplies no cargo movement authority');
    setSlotTime(play, recipientIds, 720, 'transient');
    check(recipientIds.every((id) => play.presentation.getActiveMotion(id, 'transient') === null)
        && closeEnough(play.spatial.inspect(recipientIds[0]).presentedPosition.x, recipientWorldStart.get(recipientIds[0]).x, 0.1),
    'recipient release settles cleanly to its own authored presentation');
    check(play.presentation.getState(play.world.getEntity(cargoIds[0]), calibratedAt + 7000).brightness > 1.1
        && play.presentation.getActiveMotion(cargoIds[0], 'ambient')?.clip.id === CARGO_CALIBRATED_CLIP,
    'calibration result remains truthful during the third spatial journey');

    const beforeInterrupt = midOutflow.presentedPosition;
    const interrupted = trigger(play, OUTFLOW_INTERRUPT_EVENT);
    const interruptedSpatial = play.spatial.inspect(cargoIds[0], { slot: 'transient' });
    const interruptedPlayhead = play.presentation.getActiveMotion(cargoIds[0], 'transient').timeMs;
    check(interrupted.fired
        && interruptedSpatial.worldPosition.y < cargoAtRecipient.y - 55
        && closeEnough(interruptedSpatial.presentedPosition.y, beforeInterrupt.y, 1.2)
        && closeEnough(interruptedSpatial.presentationOffset.y, 0, 0.1),
    'outflow interruption commits the exact visible cargo position with no snap');
    check(play.presentation.getActiveMotion(cargoIds[0], 'transient').paused
        && cargoIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === CARGO_CALIBRATED_CLIP),
    'interruption pauses one outflow playhead without disturbing the held result');
    check([...play.world.allEntities()].length === entityCount
        && cargoIds.every((id) => play.world.getEntity(id))
        && play.spatial.getActiveTranslationFollows().length === 0,
    'interruption creates no cargo clone, containment or movement relationship');

    const resumed = trigger(play, OUTFLOW_TRAVEL_EVENT);
    check(resumed.fired
        && !play.presentation.getActiveMotion(cargoIds[0], 'transient').paused
        && closeEnough(play.presentation.getActiveMotion(cargoIds[0], 'transient').timeMs, interruptedPlayhead, 12),
    'outflow resumes the same playhead from its committed current position');
    setSlotTime(play, cargoIds, 1640, 'transient');
    const arrived = trigger(play, OUTFLOW_ARRIVE_EVENT);
    const cargoAtOutflow = { ...play.world.getEntity(cargoIds[0]).position };
    check(arrived.fired
        && closeEnough(cargoAtOutflow.x, OUTFLOW_DESTINATION_POSITION.x, 0.1)
        && closeEnough(cargoAtOutflow.y, OUTFLOW_DESTINATION_POSITION.y - 1, 0.1),
    'arrival commits the released original cargo at the ordinary outflow pad');
    check(closeEnough(cargoAtOutflow.x, cargoAtRecipient.x + OUTFLOW_TRAVEL.x, 0.1)
        && closeEnough(cargoAtOutflow.y, cargoAtRecipient.y + OUTFLOW_TRAVEL.y, 0.1)
        && closeEnough(play.spatial.inspect(cargoIds[0]).presentationOffset.y, 0, 0.1),
    'cumulative recipient-to-outflow World translation is exact with no double displacement');
    check(cargoIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === CARGO_CALIBRATED_CLIP)
        && play.presentation.getState(play.world.getEntity(cargoIds[0]), calibratedAt + 9000).brightness > 1.1,
    'the intended remainder-of-PLAY calibration result survives release and outflow arrival');
    check(recipientIds.every((id) => closeEnough(play.world.getEntity(id).position.x, recipientWorldStart.get(id).x, 0.01))
        && [...play.world.allEntities()].length === entityCount,
    'recipient and cargo remain independent world things after outflow completes');

    const recentEvents = play.scene.getRecentEvents(40);
    check([DOWNSTREAM_ACCEPT_EVENT, ...outflowEvents].every((event) => recentEvents.some((entry) => entry.event === event))
        && recentEvents.length <= 40,
    'bounded Scene inspection traces acceptance, release, travel, interruption and arrival');
    const observations = play.observation.getRecent(96);
    check(observations.some((entry) => entry.type === 'spatial.committed' && entry.cause === OUTFLOW_INTERRUPT_EVENT)
        && observations.some((entry) => entry.type === 'spatial.committed' && entry.cause === OUTFLOW_ARRIVE_EVENT),
    'Observation preserves outflow Motion → interruption/arrival Spatial Commit provenance');
    check(play.scene.inspectBinding(RECIPIENT_RELEASE_EVENT)[0]?.responses.some((response) => response.effect === RECIPIENT_RELEASE_CLIP)
        && play.scene.inspectBinding(OUTFLOW_TRAVEL_EVENT)[0]?.responses.some((response) => response.effect === OUTFLOW_TRAVEL_CLIP),
    'inspection identifies distinct recipient release and cargo outflow ownership');
    check(JSON.stringify(api.serializeCurrent()) === beforePlay
        && !('releaseState' in api.serializeCurrent())
        && !('acceptedBy' in api.serializeCurrent())
        && !('calibrationResult' in api.serializeCurrent()),
    'acceptance, release, current position, result and provenance never contaminate authored MapData');

    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
        'STOP discards release/outflow runtime state and restores authored bytes exactly');
    startPlay(doc);
    await frame(win);
    play = api.playMode;
    const freshNow = play.canvas.ownerDocument.defaultView.performance.now();
    check(closeEnough(play.world.getEntity(cargoIds[0]).position.x, cargoSource.x, 0.01)
        && closeEnough(play.world.getEntity(recipientIds[0]).position.x, recipientWorldStart.get(recipientIds[0]).x, 0.01)
        && play.spatial.getActiveTranslationFollows().length === 0,
    'fresh PLAY restores source cargo, recipient and empty relationship state');
    check(cargoIds.every((id) => play.presentation.getActiveMotion(id, 'ambient') === null
        && play.presentation.getActiveMotion(id, 'transient') === null)
        && recipientIds.every((id) => play.presentation.getActiveMotion(id, 'transient') === null)
        && closeEnough(play.presentation.getState(play.world.getEntity(cargoIds[0]), freshNow).brightness, 1, 0.01),
    'fresh PLAY contains no stale calibration, acceptance, release or outflow presentation');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === sourceBytes,
        'save/reload → accept → release → interrupt/resume → outflow → STOP remains byte-identical');

    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__recipientReleaseOutflowV1 = { map, frame: iframe };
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
