import {
    WORKSHOP_PROCESS_SCENE_ID,
    CALIBRATION_SCANNER_ID,
    CALIBRATION_SCANNER_DEFINITION_ID,
    CALIBRATION_LIGHT_ID,
    CALIBRATION_BED_ID,
    PROCESS_BEGIN_EVENT,
    PROCESS_APPLY_EVENT,
    PROCESS_INTERRUPT_EVENT,
    PROCESS_COMPLETE_EVENT,
    PROCESS_RELEASE_EVENT,
    CALIBRATION_ENGAGE_CLIP,
    CALIBRATION_SCAN_CLIP,
    CALIBRATION_RETURN_CLIP,
    CALIBRATION_NEUTRAL_CLIP,
    CARGO_CALIBRATED_CLIP,
    CALIBRATION_SCANNER_START,
    CALIBRATION_ENGAGE_TRAVEL,
    CALIBRATION_SCAN_TRAVEL,
    createWorkshopProcessMapData,
    getCalibrationScannerPartIds,
} from '../src/content/seed/workshopProcessVignette.js?v=workshop-process-v1-1';
import {
    WORKSHOP_CARGO_ID,
    WORKSHOP_DESTINATION_POSITION,
    HOIST_A_CARRIER_ID,
    HOIST_B_CARRIER_ID,
    WORKSHOP_PICKUP_A_EVENT,
    WORKSHOP_TRAVEL_A_EVENT,
    WORKSHOP_RELEASE_A_EVENT,
    WORKSHOP_ACCEPT_B_EVENT,
    WORKSHOP_TRAVEL_B_EVENT,
    WORKSHOP_PLACE_EVENT,
    getWorkshopCargoPartIds,
    getHoistAPartIds,
    getHoistBPartIds,
} from '../src/content/seed/workshopHoistVignette.js?v=workshop-process-v1-1';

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
    iframe.src = `../map.html?workshop-process-validation=${Date.now()}`;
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

function deliverCargo(play, cargoIds, hoistAIds, hoistBIds) {
    trigger(play, WORKSHOP_PICKUP_A_EVENT);
    trigger(play, WORKSHOP_TRAVEL_A_EVENT);
    setSlotTime(play, hoistAIds, 1940);
    trigger(play, WORKSHOP_RELEASE_A_EVENT);
    trigger(play, WORKSHOP_ACCEPT_B_EVENT);
    trigger(play, WORKSHOP_TRAVEL_B_EVENT);
    setSlotTime(play, hoistBIds, 1740);
    trigger(play, WORKSHOP_PLACE_EVENT);
    return cargoIds.map((id) => ({ id, position: { ...play.world.getEntity(id).position } }));
}

const acceptedReceivers = (record) => record?.receivers.filter((receiver) => receiver.accepted) ?? [];

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const map = createWorkshopProcessMapData();
    const sourceBytes = JSON.stringify(map);
    const cargoIds = getWorkshopCargoPartIds();
    const scannerIds = getCalibrationScannerPartIds();
    const hoistAIds = getHoistAPartIds();
    const hoistBIds = getHoistBPartIds();
    const processEvents = [PROCESS_BEGIN_EVENT, PROCESS_APPLY_EVENT, PROCESS_INTERRUPT_EVENT, PROCESS_COMPLETE_EVENT, PROCESS_RELEASE_EVENT];
    const processBindings = map.sceneDefinition.bindings.filter((binding) => processEvents.includes(binding.event));
    const processResponses = processBindings.flatMap((binding) => binding.responses);
    const scannerDefinition = map.compoundDefinitions.find((definition) => definition.id === CALIBRATION_SCANNER_DEFINITION_ID);

    check(map.sceneId === WORKSHOP_PROCESS_SCENE_ID && map.compounds.length === 4,
        'the hoist workshop is extended by exactly one ordinary calibration mechanism Compound');
    check(map.compounds.find((compound) => compound.id === WORKSHOP_CARGO_ID)?.childIds.join('|') === cargoIds.join('|')
        && cargoIds.every((id) => map.entities.some((entry) => entry.id === id)),
    'the exact same reusable cargo identity and ordinary children continue into the process');
    check(scannerDefinition?.children.length === 5
        && map.compounds.find((compound) => compound.id === CALIBRATION_SCANNER_ID)?.childIds.length === 5,
    'the process mechanism is one reusable five-part ordinary composition');
    check(processEvents.every((event) => processBindings.some((binding) => binding.event === event)),
        'begin, apply, interrupt, complete and release are explicit Scene semantics');
    check(processResponses.every((response) => ['motion', 'spatial', 'manaic'].includes(response.system))
        && !processResponses.some((response) => response.effect?.includes('translation-follow')),
    'the process is composed only from existing performers and does not expand moves-with');
    check(map.motionClips.some((clip) => clip.id === CALIBRATION_SCAN_CLIP && clip.tracks.some((track) => track.property === 'offsetX'))
        && map.motionClips.some((clip) => clip.id === CARGO_CALIBRATED_CLIP && clip.tracks.some((track) => track.property === 'colorInfluence.coolness')),
    'existing Motion and structured Infinite Colour describe mechanism action and cargo response');
    check(map.entities.some((entry) => entry.id === CALIBRATION_LIGHT_ID && typeof entry.params.colorInfluence === 'object')
        && map.entities.some((entry) => entry.id === CALIBRATION_BED_ID && entry.params.manaicSurfaceResponse.kinds.includes('workshop-calibration'))
        && map.particleDefinitions.find((definition) => definition.id === 'workshop-calibration-sparks')?.emission.burstCount === 4,
    'Light, Surface/Reflection and four restrained particles make the operation spatially readable');
    check(!('processState' in map) && !('crafting' in map) && !('manufacturing' in map)
        && !JSON.stringify(processBindings).includes('translation-follow'),
    'authored MapData contains no process runtime, crafting framework or relationship expansion');

    const [seedSource, contentSource] = await Promise.all([
        fetch('../src/content/seed/workshopProcessVignette.js').then((response) => response.text()),
        fetch('../src/content/workshopProcessContent.js').then((response) => response.text()),
    ]);
    check(!/class\s+\w*(?:Process|Craft|Manufactur)System|new\s+\w*(?:Process|Craft|Manufactur)System/.test(seedSource + contentSource)
        && !/drawplayer|zilo/i.test(seedSource + contentSource),
    'the creation adds no special-purpose runtime and has no DrawPlayer or ZiloPlayer dependency');

    const iframe = await bootMap();
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    const api = win.__cyclopsMap;
    api.loadMap(structuredClone(map));
    await frame(win);
    let world = api.getWorld();

    check(scannerIds.every((id) => world.getEntity(id)?.tags.has('workshop-calibration-mechanism'))
        && cargoIds.every((id) => world.getEntity(id)?.tags.has('cargo-handoff-part')),
    'real Map interchange reconstructs the mechanism and same cargo through ordinary registered definitions');
    api.select(scannerIds[0]);
    check(api.getSelectedCompound()?.id === CALIBRATION_SCANNER_ID
        && doc.querySelector('.cyclops-map-inspector').textContent.includes(CALIBRATION_SCANNER_DEFINITION_ID),
    'selecting one scanner child lets the author hold the process mechanism as one composition');
    const scannerBodyX = world.getEntity(scannerIds[0]).position.x;
    const xControl = doc.querySelector('.cyclops-map-inspector input[type="number"]');
    change(xControl, scannerBodyX + 6);
    check(scannerIds.every((id) => closeEnough(world.getEntity(id).position.x,
        map.entities.find((entry) => entry.id === id).position.x + 6, 0.01)) && api.history.undo(),
    'ordinary process placement moves as a whole and uses existing undo');
    check(api.history.redo() && api.history.undo()
        && closeEnough(world.getEntity(scannerIds[0]).position.x, scannerBodyX, 0.01),
    'process placement redo is deterministic and returns to authored truth');

    const authoredBytes = JSON.stringify(api.serializeCurrent());
    api.loadMap(JSON.parse(authoredBytes));
    world = api.getWorld();
    check(authoredBytes === sourceBytes && JSON.stringify(api.serializeCurrent()) === sourceBytes,
        'author → save-shaped serialization → reload preserves the complete workshop process byte-identically');
    const eventSelect = doc.querySelector('[data-scene-preview-control]');
    const authoredEvents = [...eventSelect.options].map((option) => option.value);
    check(processEvents.every((event) => authoredEvents.includes(event)),
        'the real Scene authoring panel exposes every process stage');
    change(eventSelect, PROCESS_APPLY_EVENT);
    const targetField = [...doc.querySelectorAll('.cyclops-map-scene-panel__field input')]
        .find((input) => input.value === 'workshop-calibration-mechanism');
    change(targetField, 'temporary-authoring-check');
    check(world.sceneDefinition.bindings.find((binding) => binding.event === PROCESS_APPLY_EVENT)
        .responses.some((response) => response.targetTag === 'temporary-authoring-check') && api.history.undo(),
    'process response targeting edits through the supported Scene command and undo path');
    check(api.history.redo() && api.history.undo()
        && JSON.stringify(world.sceneDefinition) === JSON.stringify(map.sceneDefinition),
    'process response authoring redo remains deterministic without a bespoke process panel');
    check(typeof world.getEntity(CALIBRATION_LIGHT_ID).components.light.colorInfluence === 'object'
        && world.getEntity(CALIBRATION_BED_ID).components.manaicSurfaceResponse.kinds.includes('workshop-calibration'),
    'structured colour and receiver identity survive the real content interchange');

    const beforePlay = JSON.stringify(api.serializeCurrent());
    startPlay(doc);
    await frame(win);
    let play = api.playMode;
    const entityCount = [...play.world.allEntities()].length;
    const scannerStart = { ...play.world.getEntity(scannerIds[0]).position };
    const cargoSource = { ...play.world.getEntity(cargoIds[0]).position };
    const delivered = deliverCargo(play, cargoIds, hoistAIds, hoistBIds);
    const cargoAtProcess = { ...play.world.getEntity(cargoIds[0]).position };

    check(closeEnough(cargoAtProcess.x, WORKSHOP_DESTINATION_POSITION.x)
        && closeEnough(cargoAtProcess.y, WORKSHOP_DESTINATION_POSITION.y - 1)
        && play.spatial.getActiveTranslationFollows().length === 0,
    'the same cargo arrives released at the calibration bed with truthful World position');
    check(delivered.length === cargoIds.length && [...play.world.allEntities()].length === entityCount
        && play.world.getEntity(HOIST_A_CARRIER_ID) && play.world.getEntity(HOIST_B_CARRIER_ID),
    'transport-to-process preserves every cargo identity and both independent old carriers');

    const begin = trigger(play, PROCESS_BEGIN_EVENT);
    check(begin.fired && scannerIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === CALIBRATION_ENGAGE_CLIP)
        && cargoIds.every((id) => play.presentation.getActiveMotion(id, 'ambient') === null),
    'process.begin engages only the ordinary scanner mechanism');
    check(play.manaic.getLastImpulse()?.impulse.sourceEvent.event === PROCESS_BEGIN_EVENT,
        'process begin enters the existing Scene → Manaic provenance path');

    setSlotTime(play, scannerIds, 540);
    const apply = trigger(play, PROCESS_APPLY_EVENT);
    const scannerAfterEngage = play.world.getEntity(scannerIds[0]).position.x;
    check(apply.fired && closeEnough(scannerAfterEngage, scannerStart.x + CALIBRATION_ENGAGE_TRAVEL)
        && scannerIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === CALIBRATION_SCAN_CLIP),
    'process.apply commits engagement once and begins the scanner traversal through existing Motion');
    const applyImpulse = play.manaic.getLastImpulse();
    const applyReceivers = acceptedReceivers(applyImpulse);
    check(applyReceivers.some((receiver) => receiver.receiverId === CALIBRATION_LIGHT_ID && receiver.domain === 'light')
        && applyReceivers.some((receiver) => receiver.receiverId === CALIBRATION_BED_ID && receiver.domain === 'surface')
        && applyReceivers.some((receiver) => receiver.domain === 'particles'),
    'apply reaches only existing Light, Surface and restrained Particle receiver domains');

    const midScanAt = setSlotTime(play, scannerIds, 720);
    const scannerMid = play.spatial.inspect(scannerIds[0], { nowMs: midScanAt });
    const cargoMidState = play.presentation.getState(play.world.getEntity(cargoIds[0]), midScanAt);
    check(scannerMid.motionTranslation.x > 35 && closeEnough(scannerMid.worldPosition.x, scannerAfterEngage, 0.01)
        && closeEnough(play.world.getEntity(cargoIds[0]).position.x, cargoAtProcess.x, 0.01),
    'the scanner visibly crosses the stationary independent cargo without inventing a relationship');
    check(cargoMidState.colorInfluence.coolness > 0
        && cargoIds.every((id) => play.presentation.getActiveMotion(id, 'ambient') === null),
    'during apply the cargo visibly answers the existing local Light before any durable result is declared');

    const presentedBeforeInterrupt = scannerMid.presentedPosition.x;
    const interrupted = trigger(play, PROCESS_INTERRUPT_EVENT);
    const scannerInterrupted = play.spatial.inspect(scannerIds[0]);
    const pausedAt = play.presentation.getActiveMotion(scannerIds[0], 'ambient').timeMs;
    check(interrupted.fired && scannerInterrupted.worldPosition.x > scannerAfterEngage
        && closeEnough(scannerInterrupted.presentedPosition.x, presentedBeforeInterrupt, 1.2)
        && closeEnough(scannerInterrupted.presentationOffset.x, 0, 0.1),
    'interruption commits scanner World truth with no snap or duplicate displacement');
    check(play.presentation.getActiveMotion(scannerIds[0], 'ambient').paused
        && cargoIds.every((id) => closeEnough(play.world.getEntity(id).position.x, delivered.find((entry) => entry.id === id).position.x, 0.01))
        && cargoIds.every((id) => play.presentation.getActiveMotion(id, 'ambient') === null),
    'an interrupted incomplete process leaves cargo identity, World truth and result state unchanged');

    trigger(play, PROCESS_APPLY_EVENT);
    check(!play.presentation.getActiveMotion(scannerIds[0], 'ambient').paused
        && closeEnough(play.presentation.getActiveMotion(scannerIds[0], 'ambient').timeMs, pausedAt, 10),
    'apply resumes the interrupted scan from the same playhead using existing replacement semantics');
    setSlotTime(play, scannerIds, 1820);
    const completed = trigger(play, PROCESS_COMPLETE_EVENT);
    check(completed.fired
        && scannerIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === CALIBRATION_RETURN_CLIP)
        && cargoIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === CARGO_CALIBRATED_CLIP),
    'process.complete commits the mechanism, starts its return and promotes the cargo result as held Presentation');
    check([...play.world.allEntities()].length === entityCount
        && cargoIds.every((id) => play.world.getEntity(id))
        && closeEnough(play.world.getEntity(cargoIds[0]).position.x, cargoAtProcess.x, 0.01)
        && closeEnough(play.world.getEntity(cargoIds[0]).position.y, cargoAtProcess.y, 0.01),
    'completion transforms no identity and never moves or replaces the cargo');

    const calibratedAt = setSlotTime(play, cargoIds, 760);
    setSlotTime(play, scannerIds, 1020);
    const calibratedState = play.presentation.getState(play.world.getEntity(cargoIds[0]), calibratedAt);
    check(calibratedState.brightness > 1.1 && calibratedState.scale > 1
        && calibratedState.colorInfluence.coolness >= 0.15
        && calibratedState.colorInfluence.lightness > 0,
    'the completed cargo has a restrained structured-colour, brightness and scale identity');
    const muchLater = calibratedAt + 5000;
    play.presentation.update(muchLater);
    const heldState = play.presentation.getState(play.world.getEntity(cargoIds[0]), muchLater);
    check(heldState.brightness > 1.1 && heldState.colorInfluence.coolness >= 0.15,
        'the calibrated result remains bounded and held for the remainder of this PLAY session');
    const completeImpulse = play.manaic.getLastImpulse();
    check(completeImpulse.impulse.sourceEvent.event === PROCESS_COMPLETE_EVENT
        && acceptedReceivers(completeImpulse).some((receiver) => receiver.receiverId === CALIBRATION_LIGHT_ID),
    'completion provenance retains the genuine cause and accepting receiver');

    const released = trigger(play, PROCESS_RELEASE_EVENT);
    check(released.fired
        && closeEnough(play.world.getEntity(scannerIds[0]).position.x, scannerStart.x, 0.1)
        && scannerIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === CALIBRATION_NEUTRAL_CLIP),
    'release commits the returned scanner to its authored station and leaves no active process motion');
    check(play.spatial.getActiveTranslationFollows().length === 0
        && closeEnough(play.world.getEntity(cargoIds[0]).position.x, cargoAtProcess.x, 0.01)
        && play.presentation.getActiveMotion(cargoIds[0], 'ambient')?.clip.id === CARGO_CALIBRATED_CLIP,
    'released cargo retains its legitimate runtime result while the mechanism is independent');

    trigger(play, PROCESS_BEGIN_EVENT);
    setSlotTime(play, scannerIds, 540);
    trigger(play, PROCESS_APPLY_EVENT);
    setSlotTime(play, scannerIds, 610);
    trigger(play, PROCESS_INTERRUPT_EVENT);
    trigger(play, PROCESS_RELEASE_EVENT);
    check(scannerIds.every((id) => play.presentation.getActiveMotion(id, 'ambient')?.clip.id === CALIBRATION_NEUTRAL_CLIP)
        && play.spatial.getActiveTranslationFollows().length === 0
        && closeEnough(play.world.getEntity(cargoIds[0]).position.x, cargoAtProcess.x, 0.01),
    'a second partial process can be interrupted and released without stale relationship or cargo displacement');
    check(play.presentation.getActiveMotion(cargoIds[0], 'ambient')?.clip.id === CARGO_CALIBRATED_CLIP
        && play.presentation.getState(play.world.getEntity(cargoIds[0]), muchLater).brightness > 1.1,
    'reprocessing interruption does not duplicate or erase the prior completed cargo result');

    const recentEvents = play.scene.getRecentEvents(24);
    check(processEvents.every((event) => recentEvents.some((entry) => entry.event === event))
        && recentEvents.length <= 24,
    'bounded Scene inspection traces the complete process language');
    const observations = play.observation.getRecent(64);
    check(observations.some((entry) => entry.type === 'scene.event' && entry.event === PROCESS_COMPLETE_EVENT)
        && observations.some((entry) => entry.type === 'manaic.impulse' && entry.sourceEvent?.event === PROCESS_COMPLETE_EVENT)
        && observations.some((entry) => entry.type === 'spatial.committed'),
    'Observation preserves process request → mechanism commit → Manaic/receiver provenance');
    check(play.scene.inspectBinding(PROCESS_COMPLETE_EVENT)[0]?.responses.some((response) => response.effect === CARGO_CALIBRATED_CLIP)
        && play.scene.inspectBinding(PROCESS_APPLY_EVENT)[0]?.responses.some((response) => response.effect === CALIBRATION_SCAN_CLIP),
    'inspection identifies the authored mechanism action and cargo result without inferring pixels');
    const duringPlayMap = api.serializeCurrent();
    check(JSON.stringify(duringPlayMap) === beforePlay
        && !('processState' in duringPlayMap)
        && !('calibrationResult' in duringPlayMap),
    'transient process state, playheads, result and provenance never enter authored MapData');

    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
        'STOP discards the completed process and restores authored bytes exactly');
    startPlay(doc);
    await frame(win);
    play = api.playMode;
    check(closeEnough(play.world.getEntity(cargoIds[0]).position.x, cargoSource.x, 0.01)
        && closeEnough(play.world.getEntity(scannerIds[0]).position.x, scannerStart.x, 0.01)
        && play.spatial.getActiveTranslationFollows().length === 0,
    'fresh PLAY restores cargo source truth, scanner truth and empty relationship state');
    check(cargoIds.every((id) => play.presentation.getActiveMotion(id, 'ambient') === null)
        && scannerIds.every((id) => play.presentation.getActiveMotion(id, 'ambient') === null)
        && closeEnough(play.presentation.getState(
            play.world.getEntity(cargoIds[0]),
            play.canvas.ownerDocument.defaultView.performance.now(),
        ).brightness, 1, 0.01),
    'fresh PLAY contains no stale calibration result, scanner playhead or process presentation');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === sourceBytes,
        'save/reload → delivery → interrupt/resume → process → release → STOP remains byte-identical');

    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__workshopProcessV1 = { map, frame: iframe };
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
