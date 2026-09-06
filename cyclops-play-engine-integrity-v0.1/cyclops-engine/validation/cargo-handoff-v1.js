import {
    CARGO_HANDOFF_SCENE_ID,
    CARGO_COMPOUND_ID,
    CARGO_DEFINITION_ID,
    CARGO_SOURCE_ID,
    CARGO_CHECKPOINT_ID,
    CARGO_DESTINATION_ID,
    CARGO_RELEASE_SOURCE_EVENT,
    CARGO_TRAVEL_CHECKPOINT_EVENT,
    CARGO_STOP_EVENT,
    CARGO_CHECKPOINT_EVENT,
    CARGO_TRAVEL_DESTINATION_EVENT,
    CARGO_DESTINATION_EVENT,
    SOURCE_TO_CHECKPOINT,
    CHECKPOINT_TO_DESTINATION,
    createCargoHandoffMapData,
    getCargoHandoffPartIds,
    getCargoHandoffStations,
} from '../src/content/seed/cargoHandoffVignette.js?v=cargo-handoff-v1-4';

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
const closeEnough = (a, b, epsilon = 0.9) => Math.abs(a - b) <= epsilon;

async function bootMap() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?cargo-handoff-validation=${Date.now()}`;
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

function setSlotTime(play, entityIds, slot, elapsedMs) {
    const now = play.canvas.ownerDocument.defaultView.performance.now();
    for (const id of entityIds) {
        const entry = play.presentation._motion.get(id)?.[slot];
        if (entry) entry.startedAt = now - elapsedMs;
    }
    play.presentation.update(now);
    play.manaic.update(now);
    play.light.update(now);
    play.reflection.update(now);
    play.scene.update(now);
    return now;
}

function trigger(play, event) {
    play.scene.update(play.canvas.ownerDocument.defaultView.performance.now());
    return play.scene.triggerEvent(event, { intensity: 1 });
}

function startPlay(doc) {
    doc.querySelector('#map-header .cyclops-map-btn--play').click();
}

function stopPlay(doc) {
    doc.querySelector('#map-header .cyclops-map-btn--stop').click();
}

function stationReceivers(impulse, stationId) {
    return impulse?.receivers.filter((receiver) => receiver.accepted && receiver.receiverId?.startsWith(`${stationId}--`)) ?? [];
}

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const map = createCargoHandoffMapData();
    const sourceBytes = JSON.stringify(map);
    const partIds = getCargoHandoffPartIds();
    const stations = getCargoHandoffStations();
    const cargo = map.compounds.find((compound) => compound.id === CARGO_COMPOUND_ID);
    const cargoDefinition = map.compoundDefinitions.find((definition) => definition.id === CARGO_DEFINITION_ID);

    check(map.sceneId === CARGO_HANDOFF_SCENE_ID && cargo?.childIds.length === 3 && cargoDefinition?.children.length === 3,
        'one named reusable cargo composition contains three ordinary mechanical entities');
    check(partIds.every((id) => map.entities.some((entity) => entity.id === id)),
        'every cargo constituent remains an ordinary serialized Entity');
    check(stations.length === 3 && stations.every((station) => map.compounds.some((compound) => compound.id === station.id)),
        'SOURCE, CHECKPOINT and DESTINATION are three ordinary authored station compositions');
    check(stations[1].anchor.x - stations[0].anchor.x === SOURCE_TO_CHECKPOINT.x
        && stations[2].anchor.y - stations[1].anchor.y === CHECKPOINT_TO_DESTINATION.y,
    'station World positions establish one horizontal leg followed by one vertical leg');
    check(map.motionClips.length === 2 && map.motionClips.every((clip) => !clip.loop),
        'two bounded Motion clips author the different relative displacement shapes');
    check(!('moveNetworkDefinition' in map) && !JSON.stringify(map).toLowerCase().includes('drawplayer'),
        'the creation has no Move Network or DrawPlayer dependency');
    check(map.sceneDefinition.bindings.find((binding) => binding.event === CARGO_STOP_EVENT)?.responses[0]?.system === 'spatial'
        && [CARGO_TRAVEL_CHECKPOINT_EVENT, CARGO_TRAVEL_DESTINATION_EVENT].every((event) =>
            map.sceneDefinition.bindings.find((binding) => binding.event === event)?.responses.some((response) => response.resume === true)),
    'Scene authors the unchanged translation commit plus same-playhead Motion resume');
    check([CARGO_RELEASE_SOURCE_EVENT, CARGO_CHECKPOINT_EVENT, CARGO_DESTINATION_EVENT].every((event) =>
        map.sceneDefinition.bindings.find((binding) => binding.event === event)?.responses[0]?.system === 'manaic'),
    'source release, checkpoint handoff and destination placement are explicit semantic events');
    check(!/CargoSystem|TransportSystem|pathfind|navigation|destinationSystem|rotationCommit|scaleCommit/.test(JSON.stringify(map)),
        'authored content introduces no cargo controller, routing, physics, rotation or scale system');

    const iframe = await bootMap();
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    const api = win.__cyclopsMap;
    api.loadMap(structuredClone(map));
    await frame(win);
    let world = api.getWorld();
    const runtimeCargo = world.compounds.find((compound) => compound.id === CARGO_COMPOUND_ID);

    check(runtimeCargo?.childIds.every((id) => world.getEntity(id)?.tags.has('cargo-handoff-part')),
        'real Map loading reconstructs the cargo through registered ordinary content definitions');
    check(world.getEntity(`${CARGO_CHECKPOINT_ID}--status`)?.components.light
        && world.getEntity(`${CARGO_DESTINATION_ID}--plinth`)?.components.surface,
    'stations retain existing Light and Surface ownership after the real interchange path');
    api.select(partIds[0]);
    check(api.getSelectedCompound()?.id === CARGO_COMPOUND_ID
        && doc.querySelector('.cyclops-map-inspector').textContent.includes(CARGO_DEFINITION_ID),
    'selecting a cargo child exposes one whole reusable authored composition');

    const authoredBodyX = world.getEntity(partIds[0]).position.x;
    const positionControl = doc.querySelector('.cyclops-map-inspector input[type="number"]');
    change(positionControl, authoredBodyX + 6);
    check(partIds.every((id) => closeEnough(world.getEntity(id).position.x,
        map.entities.find((entity) => entity.id === id).position.x + 6, 0.01)) && api.history.undo(),
    'authoring movement translates all cargo children together and participates in undo');
    check(api.history.redo() && api.history.undo()
        && closeEnough(world.getEntity(partIds[0]).position.x, authoredBodyX, 0.01),
    'the cargo authoring edit redoes and returns cleanly to its source position');

    const authoredBytes = JSON.stringify(api.serializeCurrent());
    api.loadMap(JSON.parse(authoredBytes));
    world = api.getWorld();
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes && sourceBytes === authoredBytes,
        'author → save-shaped serialization → reload preserves the entire cargo task byte-identically');
    check(doc.querySelectorAll('[data-scene-preview-control] option').length >= 6,
        'the real Scene authoring panel exposes all six cargo events');
    const eventSelect = doc.querySelector('[data-scene-preview-control]');
    change(eventSelect, CARGO_TRAVEL_CHECKPOINT_EVENT);
    check(doc.querySelector('[data-motion-resume]')?.checked === true,
        'the real Scene form exposes same-playhead resume on the cargo Motion response');
    change(eventSelect, CARGO_STOP_EVENT);
    check(doc.querySelector('[data-spatial-slot]')?.value === 'ambient',
        'the real Scene form exposes the existing ambient translation commit without cargo UI');

    const beforePlay = JSON.stringify(api.serializeCurrent());
    startPlay(doc);
    await frame(win);
    let play = api.playMode;
    const bodyId = partIds[0];
    const authored = map.entities.find((entity) => entity.id === bodyId).position;
    check(play.active && play.world === play.engine.world && play.spatial.world === play.world
        && play.spatial.presentationSystem === play.presentation && !play.moveNetwork,
    'PLAY has one World, one Presentation owner, one Spatial Commit bridge and no Move Network');
    check(play.spatial.inspect(bodyId).authoredPosition.x === authored.x
        && play.spatial.inspect(bodyId).worldPosition.x === authored.x,
    'inspection begins with authored, current World and presented cargo positions aligned');

    const release = trigger(play, CARGO_RELEASE_SOURCE_EVENT);
    const releaseImpulse = play.manaic.getLastImpulse();
    check(release.fired && stationReceivers(releaseImpulse, CARGO_SOURCE_ID).length === 2
        && stationReceivers(releaseImpulse, CARGO_CHECKPOINT_ID).length === 0,
    'the explicit source release reaches only its local ordinary Light and Surface receivers');

    const beginCheckpoint = trigger(play, CARGO_TRAVEL_CHECKPOINT_EVENT);
    const midCheckpointAt = setSlotTime(play, partIds, 'ambient', 720);
    const midCheckpoint = play.spatial.inspect(bodyId, { nowMs: midCheckpointAt });
    check(beginCheckpoint.fired && midCheckpoint.worldPosition.x === authored.x
        && midCheckpoint.presentedPosition.x > authored.x + 35
        && midCheckpoint.presentedPosition.x < authored.x + SOURCE_TO_CHECKPOINT.x,
    'SOURCE → CHECKPOINT is live Presentation displacement while World still owns the source position');
    const beforeStopOne = play.spatial.inspect(bodyId);
    const stopOne = trigger(play, CARGO_STOP_EVENT);
    const stoppedOne = play.spatial.inspect(bodyId);
    check(stopOne.fired && stoppedOne.paused && stoppedOne.worldPosition.x > authored.x
        && closeEnough(stoppedOne.presentedPosition.x, beforeStopOne.presentedPosition.x, 1.2),
    'half-travel STOP commits the visible sample into World with no snap');
    check(play.world.compounds.find((compound) => compound.id === CARGO_COMPOUND_ID).anchor.x > cargo.anchor.x
        && play.spatial.getRecent().at(-1)?.entities.length === partIds.length,
    'the explicit group commit moves every ordinary child and its runtime Compound anchor once');
    const pausedOne = play.presentation.getActiveMotion(bodyId, 'ambient').timeMs;
    const resumeOne = trigger(play, CARGO_TRAVEL_CHECKPOINT_EVENT);
    const resumedOne = play.presentation.getActiveMotion(bodyId, 'ambient');
    check(resumeOne.fired && !resumedOne.paused && closeEnough(resumedOne.timeMs, pausedOne, 8),
        'resume continues the same Motion clip and playhead rather than starting the leg again');
    const checkpointArrivalAt = setSlotTime(play, partIds, 'ambient', 1840);
    const checkpointArrival = play.spatial.inspect(bodyId, { nowMs: checkpointArrivalAt });
    check(closeEnough(checkpointArrival.presentedPosition.x, authored.x + SOURCE_TO_CHECKPOINT.x)
        && closeEnough(checkpointArrival.presentedPosition.y, authored.y),
    'the interrupted first leg arrives at the authored CHECKPOINT relation');
    trigger(play, CARGO_STOP_EVENT);
    const atCheckpoint = play.spatial.inspect(bodyId);
    check(closeEnough(atCheckpoint.worldPosition.x, authored.x + SOURCE_TO_CHECKPOINT.x)
        && closeEnough(atCheckpoint.worldPosition.y, authored.y)
        && closeEnough(atCheckpoint.presentationOffset.x, 0),
    'CHECKPOINT commit establishes cumulative runtime World truth with no double displacement');

    const checkpointHandoff = trigger(play, CARGO_CHECKPOINT_EVENT);
    const checkpointImpulse = play.manaic.getLastImpulse();
    check(checkpointHandoff.fired && stationReceivers(checkpointImpulse, CARGO_CHECKPOINT_ID).length === 2
        && stationReceivers(checkpointImpulse, CARGO_SOURCE_ID).length === 0
        && stationReceivers(checkpointImpulse, CARGO_DESTINATION_ID).length === 0,
    'checkpoint handoff is spatially attributable only to the transfer station');
    check(play.light.getManaicResponseProvenance(`${CARGO_CHECKPOINT_ID}--status`)?.sourceEvent?.event === CARGO_CHECKPOINT_EVENT
        && play.reflection.getSurfaceResponseProvenance(`${CARGO_CHECKPOINT_ID}--plinth`)?.sourceEvent?.event === CARGO_CHECKPOINT_EVENT,
    'checkpoint provenance retains Scene → Manaic → Light/Surface ownership');

    const beginDestination = trigger(play, CARGO_TRAVEL_DESTINATION_EVENT);
    const midDestinationAt = setSlotTime(play, partIds, 'ambient', 650);
    const midDestination = play.spatial.inspect(bodyId, { nowMs: midDestinationAt });
    check(beginDestination.fired && closeEnough(midDestination.worldPosition.x, atCheckpoint.worldPosition.x)
        && midDestination.presentedPosition.y > authored.y + 25
        && midDestination.presentedPosition.y < authored.y + CHECKPOINT_TO_DESTINATION.y,
    'CHECKPOINT → DESTINATION starts from committed checkpoint truth and changes axis');
    const beforeStopTwo = play.spatial.inspect(bodyId);
    trigger(play, CARGO_STOP_EVENT);
    const stoppedTwo = play.spatial.inspect(bodyId);
    check(stoppedTwo.paused && stoppedTwo.worldPosition.y > authored.y
        && closeEnough(stoppedTwo.presentedPosition.y, beforeStopTwo.presentedPosition.y, 1.2),
    'second-leg interruption commits its current vertical sample without resetting to source or checkpoint');
    const pausedTwo = play.presentation.getActiveMotion(bodyId, 'ambient').timeMs;
    trigger(play, CARGO_TRAVEL_DESTINATION_EVENT);
    const resumedTwo = play.presentation.getActiveMotion(bodyId, 'ambient');
    check(!resumedTwo.paused && closeEnough(resumedTwo.timeMs, pausedTwo, 8),
        'the vertical leg resumes the same second playhead from the meaningful current location');
    const destinationArrivalAt = setSlotTime(play, partIds, 'ambient', 1640);
    const destinationArrival = play.spatial.inspect(bodyId, { nowMs: destinationArrivalAt });
    check(closeEnough(destinationArrival.presentedPosition.x, authored.x + SOURCE_TO_CHECKPOINT.x)
        && closeEnough(destinationArrival.presentedPosition.y, authored.y + CHECKPOINT_TO_DESTINATION.y),
    'the cargo reaches DESTINATION cumulatively without an invisible origin reset');
    trigger(play, CARGO_STOP_EVENT);
    const atDestination = play.spatial.inspect(bodyId);
    check(closeEnough(atDestination.worldPosition.x, authored.x + SOURCE_TO_CHECKPOINT.x)
        && closeEnough(atDestination.worldPosition.y, authored.y + CHECKPOINT_TO_DESTINATION.y)
        && closeEnough(atDestination.presentationOffset.x, 0) && closeEnough(atDestination.presentationOffset.y, 0),
    'destination commit leaves exactly one World transform and zero residual presented translation');

    const destinationHandoff = trigger(play, CARGO_DESTINATION_EVENT);
    const destinationImpulse = play.manaic.getLastImpulse();
    check(destinationHandoff.fired && stationReceivers(destinationImpulse, CARGO_DESTINATION_ID).length === 2
        && stationReceivers(destinationImpulse, CARGO_CHECKPOINT_ID).length === 0,
    'explicit destination placement reaches only the destination domain owners');
    check(play.scene.getRecentEvents(24).some((entry) => entry.event === CARGO_DESTINATION_EVENT)
        && play.observation.getRecent(48).some((entry) => entry.type === 'spatial.committed')
        && play.spatial.getRecent().length <= 24 && play.manaic.getRecentImpulses().length <= 24,
    'Scene, Presentation/commit, World and station-response provenance remains inspectable and bounded');
    check(JSON.stringify(api.serializeCurrent()) === beforePlay,
        'runtime cargo positions and handoff histories never enter authored MapData during PLAY');

    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
        'STOP discards cumulative runtime commits and restores byte-identical authored truth');
    startPlay(doc);
    await frame(win);
    play = api.playMode;
    const fresh = play.spatial.inspect(bodyId);
    check(fresh.worldPosition.x === authored.x && fresh.worldPosition.y === authored.y
        && play.spatial.getRecent().length === 0 && play.presentation.getActiveMotion(bodyId, 'ambient') === null,
    'fresh PLAY starts at SOURCE with empty commit history and no stale playhead');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === beforePlay,
        'save/reload → PLAY → cumulative handoff → STOP → restart remains byte-identical');

    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__cargoHandoffV1 = { map, frame: iframe };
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
