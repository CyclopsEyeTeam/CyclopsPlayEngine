import {
    WORKSHOP_HOIST_SCENE_ID,
    WORKSHOP_CARGO_ID,
    WORKSHOP_CARGO_DEFINITION_ID,
    HOIST_A_ID,
    HOIST_B_ID,
    HOIST_A_CARRIER_ID,
    HOIST_B_CARRIER_ID,
    WORKSHOP_PICKUP_A_EVENT,
    WORKSHOP_TRAVEL_A_EVENT,
    WORKSHOP_STOP_A_EVENT,
    WORKSHOP_RELEASE_A_EVENT,
    WORKSHOP_ACCEPT_B_EVENT,
    WORKSHOP_TRAVEL_B_EVENT,
    WORKSHOP_STOP_B_EVENT,
    WORKSHOP_PLACE_EVENT,
    WORKSHOP_RETURN_A_EVENT,
    WORKSHOP_RETURN_B_EVENT,
    HOIST_A_TRAVEL,
    HOIST_B_TRAVEL,
    createWorkshopHoistMapData,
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
    iframe.src = `../map.html?workshop-hoist-validation=${Date.now()}`;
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

function setSlotTime(play, entityIds, elapsedMs) {
    const now = play.canvas.ownerDocument.defaultView.performance.now();
    for (const id of entityIds) {
        const entry = play.presentation._motion.get(id)?.ambient;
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

function stationReceivers(impulse, prefix) {
    return impulse?.receivers.filter((receiver) => receiver.accepted && receiver.receiverId?.startsWith(prefix)) ?? [];
}

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const map = createWorkshopHoistMapData();
    const sourceBytes = JSON.stringify(map);
    const cargoIds = getWorkshopCargoPartIds();
    const hoistAIds = getHoistAPartIds();
    const hoistBIds = getHoistBPartIds();
    const sceneBytes = JSON.stringify(map.sceneDefinition);
    const motionResponses = map.sceneDefinition.bindings.flatMap((binding) => binding.responses)
        .filter((response) => response.system === 'motion');
    const relationshipResponses = map.sceneDefinition.bindings.flatMap((binding) => binding.responses)
        .filter((response) => response.system === 'spatial' && response.effect?.includes('translation-follow'));

    check(map.sceneId === WORKSHOP_HOIST_SCENE_ID && map.compounds.length === 3,
        'one cargo and two mechanisms are three ordinary authored Compounds');
    check(map.compounds.find((compound) => compound.id === WORKSHOP_CARGO_ID)?.definitionId === WORKSHOP_CARGO_DEFINITION_ID
        && cargoIds.length === 3 && cargoIds.every((id) => map.entities.some((entity) => entity.id === id)),
    'the same reusable mechanical cargo retains one stable compound identity and three ordinary children');
    check(hoistAIds.length === 5 && hoistBIds.length === 6
        && !hoistAIds.some((id) => hoistBIds.includes(id)),
    'Hoist A and Hoist B are visually substantial, independent ordinary mechanisms');
    check(motionResponses.every((response) => response.targetTag !== 'cargo-handoff-part')
        && !cargoIds.some((id) => motionResponses.some((response) => response.targetId === id)),
    'the creation gives cargo no copied Motion track or manual carrier displacement');
    check(relationshipResponses.some((response) => response.effect === 'establish-translation-follow' && response.carrierId === HOIST_A_CARRIER_ID)
        && relationshipResponses.some((response) => response.effect === 'establish-translation-follow' && response.carrierId === HOIST_B_CARRIER_ID)
        && relationshipResponses.filter((response) => response.effect === 'release-translation-follow').length === 2,
    'authored Scene explicitly establishes, releases and transfers one translation relationship');
    check(map.motionClips.some((clip) => clip.tracks.some((track) => track.property === 'offsetX' && track.keyframes.at(-1).value === HOIST_A_TRAVEL.x))
        && map.motionClips.some((clip) => clip.tracks.some((track) => track.property === 'offsetY' && track.keyframes.at(-1).value === HOIST_B_TRAVEL.y)),
    'Hoist A owns horizontal performance while Hoist B owns vertical performance');
    check([WORKSHOP_PICKUP_A_EVENT, WORKSHOP_RELEASE_A_EVENT, WORKSHOP_ACCEPT_B_EVENT, WORKSHOP_PLACE_EVENT]
        .every((event) => map.sceneDefinition.bindings.some((binding) => binding.event === event)),
    'pickup, release, accept and place are explicit ordinary Scene events');
    check(map.entities.some((entry) => entry.id === 'workshop-horizontal-rail' && entry.params.definitionId === 'polished-metal')
        && map.entities.filter((entry) => entry.definition === 'light').length === 3
        && map.particleDefinitions[0]?.emission.burstCount === 6,
    'existing Surface, Reflection, Light and restrained Particle language builds the readable workshop environment');
    check(!('translationFollows' in map) && !('spatialRelationships' in map)
        && !/HoistSystem|CargoSystem|TransportSystem|parentId|socket|gripId|inventory|rotationFollow|scaleFollow/.test(sourceBytes),
    'authored MapData contains no runtime relationship, parent, socket, inventory or special-purpose system');

    const iframe = await bootMap();
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    const api = win.__cyclopsMap;
    api.loadMap(structuredClone(map));
    await frame(win);
    let world = api.getWorld();

    check(cargoIds.every((id) => world.getEntity(id)?.tags.has('cargo-handoff-part'))
        && hoistAIds.every((id) => world.getEntity(id)?.tags.has('workshop-hoist-a-moving'))
        && hoistBIds.every((id) => world.getEntity(id)?.tags.has('workshop-hoist-b-moving')),
    'real Map interchange reconstructs cargo and both mechanisms through registered ordinary definitions');
    api.select(cargoIds[0]);
    check(api.getSelectedCompound()?.id === WORKSHOP_CARGO_ID
        && doc.querySelector('.cyclops-map-inspector').textContent.includes(WORKSHOP_CARGO_DEFINITION_ID),
    'selecting one cargo child lets the author hold the same cargo composition as one object');

    const bodyX = world.getEntity(cargoIds[0]).position.x;
    const xControl = doc.querySelector('.cyclops-map-inspector input[type="number"]');
    change(xControl, bodyX + 5);
    check(cargoIds.every((id) => closeEnough(world.getEntity(id).position.x,
        map.entities.find((entry) => entry.id === id).position.x + 5, 0.01)) && api.history.undo(),
    'cargo remains movable as a whole through ordinary authoring and undo');
    check(api.history.redo() && api.history.undo() && closeEnough(world.getEntity(cargoIds[0]).position.x, bodyX, 0.01),
        'cargo authoring redo is deterministic and can return to source truth');

    const authoredBytes = JSON.stringify(api.serializeCurrent());
    api.loadMap(JSON.parse(authoredBytes));
    world = api.getWorld();
    check(authoredBytes === sourceBytes && JSON.stringify(api.serializeCurrent()) === sourceBytes,
        'author → save-shaped serialization → reload preserves the complete workshop byte-identically');
    const eventSelect = doc.querySelector('[data-scene-preview-control]');
    check(eventSelect.querySelectorAll('option').length >= 11,
        'the real Scene authoring panel exposes the complete ten-event handoff performance');
    change(eventSelect, WORKSHOP_PICKUP_A_EVENT);
    const carrierField = doc.querySelector('[data-spatial-carrier]');
    check(carrierField?.value === HOIST_A_CARRIER_ID
        && [...doc.querySelectorAll('[data-scene-response-effect] option')].some((option) => option.value === 'release-translation-follow'),
    'the real authoring form exposes the small establish/release relationship vocabulary and carrier identity');
    change(carrierField, HOIST_B_CARRIER_ID);
    check(world.sceneDefinition.bindings.find((binding) => binding.event === WORKSHOP_PICKUP_A_EVENT)
        ?.responses.find((response) => response.effect === 'establish-translation-follow')?.carrierId === HOIST_B_CARRIER_ID
        && api.history.undo(),
    'carrier identity edits use the existing whole-Scene command and undo path');
    check(api.history.redo() && api.history.undo() && JSON.stringify(world.sceneDefinition) === sceneBytes,
        'carrier identity redo remains deterministic and authored Scene truth restores exactly');

    const beforePlay = JSON.stringify(api.serializeCurrent());
    startPlay(doc);
    await frame(win);
    let play = api.playMode;
    const cargoStart = { ...play.world.getEntity(cargoIds[0]).position };
    const aStart = { ...play.world.getEntity(HOIST_A_CARRIER_ID).position };
    const bStart = { ...play.world.getEntity(HOIST_B_CARRIER_ID).position };
    const entityCount = [...play.world.allEntities()].length;
    check(play.active && play.spatial.world === play.world && play.spatial.presentationSystem === play.presentation,
        'PLAY has one runtime World and the existing Spatial/Presentation ownership boundary');
    check(play.spatial.getActiveTranslationFollows().length === 0,
        'the reusable mechanisms begin independent with no implicit proximity pickup');

    // Awkward creation case first: release after PARTIAL travel, then prove
    // the old carrier can move without its former follower. Restarting the
    // disposable Play session afterward gives the complete handoff its
    // canonical source state without bespoke rewind code.
    trigger(play, WORKSHOP_PICKUP_A_EVENT);
    trigger(play, WORKSHOP_TRAVEL_A_EVENT);
    const partialReleaseAt = setSlotTime(play, hoistAIds, 520);
    const partialPresented = play.spatial.inspect(cargoIds[0], { nowMs: partialReleaseAt }).presentedPosition.x;
    trigger(play, WORKSHOP_RELEASE_A_EVENT);
    const partialReleasedX = play.world.getEntity(cargoIds[0]).position.x;
    check(partialReleasedX > cargoStart.x && partialReleasedX < cargoStart.x + HOIST_A_TRAVEL.x
        && closeEnough(partialReleasedX, partialPresented, 1.2)
        && play.spatial.getActiveTranslationFollows().length === 0,
    'release after partial Hoist A movement commits the truthful current cargo position and clears the relationship');
    trigger(play, WORKSHOP_RETURN_A_EVENT);
    const partialOldCarrierAt = setSlotTime(play, hoistAIds, 240);
    check(play.spatial.inspect(HOIST_A_CARRIER_ID, { nowMs: partialOldCarrierAt }).motionTranslation.x < -15
        && closeEnough(play.world.getEntity(cargoIds[0]).position.x, partialReleasedX, 0.01)
        && closeEnough(play.spatial.inspect(cargoIds[0], { nowMs: partialOldCarrierAt }).presentationOffset.x, 0, 0.01),
    'the partially releasing carrier immediately becomes independent from cargo');
    stopPlay(doc);
    await frame(win);
    startPlay(doc);
    await frame(win);
    play = api.playMode;
    check(play.spatial.getActiveTranslationFollows().length === 0
        && closeEnough(play.world.getEntity(cargoIds[0]).position.x, cargoStart.x, 0.01),
    'PLAY restart clears the awkward-case relationship and restores authored source truth before the full handoff');

    const pickup = trigger(play, WORKSHOP_PICKUP_A_EVENT);
    const picked = play.spatial.getActiveTranslationFollows();
    check(pickup.fired && picked.length === cargoIds.length
        && picked.every((relation) => relation.carrierId === HOIST_A_CARRIER_ID),
    'explicit pickup establishes one inspectable A→cargo translation relationship per ordinary child');
    check(play.spatial.establishTranslationFollow(cargoIds, { carrierId: HOIST_B_CARRIER_ID }) === null
        && play.spatial.getActiveTranslationFollows().every((relation) => relation.carrierId === HOIST_A_CARRIER_ID),
    'a follower cannot silently change carrier; release is required before transfer');
    check(cargoIds.every((id) => closeEnough(play.world.getEntity(id).position.x,
        map.entities.find((entry) => entry.id === id).position.x, 0.01)),
    'pickup samples the current carrier and never teleports cargo');

    const beginA = trigger(play, WORKSHOP_TRAVEL_A_EVENT);
    const midAAt = setSlotTime(play, hoistAIds, 760);
    const cargoMidA = play.spatial.inspect(cargoIds[0], { nowMs: midAAt });
    const carrierMidA = play.spatial.inspect(HOIST_A_CARRIER_ID, { nowMs: midAAt });
    check(beginA.fired && hoistAIds.every((id) => play.presentation.getActiveMotion(id, 'ambient'))
        && cargoIds.every((id) => play.presentation.getActiveMotion(id, 'ambient') === null)
        && hoistBIds.every((id) => play.presentation.getActiveMotion(id, 'ambient') === null),
    'only Hoist A owns the first leg Motion; cargo remains an independently owned entity');
    check(cargoMidA.worldPosition.x === cargoStart.x && cargoMidA.inheritedTranslation.x > 35
        && closeEnough(cargoMidA.inheritedTranslation.x, carrierMidA.motionTranslation.x, 0.1),
    'live cargo movement is one inherited carrier translation while World truth remains at SOURCE');
    check(cargoIds.every((id) => closeEnough(play.spatial.inspect(id, { nowMs: midAAt }).inheritedTranslation.x,
        cargoMidA.inheritedTranslation.x, 0.01)),
    'the cargo arrangement stays coherent without flattening or merging its constituent entities');

    const beforeStopA = cargoMidA.presentedPosition.x;
    const stopA = trigger(play, WORKSHOP_STOP_A_EVENT);
    const stoppedCargoA = play.spatial.inspect(cargoIds[0]);
    check(stopA.fired && stoppedCargoA.worldPosition.x > cargoStart.x
        && closeEnough(stoppedCargoA.presentedPosition.x, beforeStopA, 1.2)
        && closeEnough(stoppedCargoA.inheritedTranslation.x, 0, 0.1),
    'interruption commits carrier and cargo into current World space with no snap or double displacement');
    check(play.world.compounds.find((compound) => compound.id === HOIST_A_ID).anchor.x > map.compounds.find((compound) => compound.id === HOIST_A_ID).anchor.x
        && play.world.compounds.find((compound) => compound.id === WORKSHOP_CARGO_ID).anchor.x > map.compounds.find((compound) => compound.id === WORKSHOP_CARGO_ID).anchor.x,
    'one Spatial Commit advances both ordinary Compound anchors exactly once');
    check(play.spatial.getActiveTranslationFollows().every((relation) => relation.carrierId === HOIST_A_CARRIER_ID)
        && play.presentation.getActiveMotion(HOIST_A_CARRIER_ID, 'ambient').paused,
    'interruption preserves the explicit relationship and paused carrier playhead for resume');
    const pausedA = play.presentation.getActiveMotion(HOIST_A_CARRIER_ID, 'ambient').timeMs;
    trigger(play, WORKSHOP_TRAVEL_A_EVENT);
    check(!play.presentation.getActiveMotion(HOIST_A_CARRIER_ID, 'ambient').paused
        && closeEnough(play.presentation.getActiveMotion(HOIST_A_CARRIER_ID, 'ambient').timeMs, pausedA, 8),
    'Hoist A resumes the same playhead rather than restarting the cargo leg');
    const arriveAAt = setSlotTime(play, hoistAIds, 1940);
    check(closeEnough(play.spatial.inspect(cargoIds[0], { nowMs: arriveAAt }).presentedPosition.x, cargoStart.x + HOIST_A_TRAVEL.x),
        'the resumed horizontal mechanism and same cargo arrive together at TRANSFER');

    const releaseA = trigger(play, WORKSHOP_RELEASE_A_EVENT);
    const cargoAtTransfer = { ...play.world.getEntity(cargoIds[0]).position };
    check(releaseA.fired && play.spatial.getActiveTranslationFollows().length === 0
        && closeEnough(cargoAtTransfer.x, cargoStart.x + HOIST_A_TRAVEL.x),
    'TRANSFER explicitly commits and releases cargo from Hoist A with no stale carrier');
    const transferImpulse = play.manaic.getLastImpulse();
    check(stationReceivers(transferImpulse, 'workshop-transfer--').length === 2
        && stationReceivers(transferImpulse, 'workshop-source--').length === 0
        && transferImpulse.receivers.some((receiver) => receiver.domain === 'particles' && receiver.accepted),
    'handoff expression reaches restrained Particles plus only the local Light and Surface receivers');

    trigger(play, WORKSHOP_RETURN_A_EVENT);
    const aReturnAt = setSlotTime(play, hoistAIds, 330);
    const cargoWhileAReturns = play.spatial.inspect(cargoIds[0], { nowMs: aReturnAt });
    check(play.spatial.inspect(HOIST_A_CARRIER_ID, { nowMs: aReturnAt }).motionTranslation.x < -20
        && closeEnough(cargoWhileAReturns.worldPosition.x, cargoAtTransfer.x, 0.01)
        && closeEnough(cargoWhileAReturns.presentationOffset.x, 0, 0.01),
    'released cargo stays at TRANSFER while old Hoist A moves independently');

    const acceptB = trigger(play, WORKSHOP_ACCEPT_B_EVENT);
    check(acceptB.fired && play.spatial.getActiveTranslationFollows().length === cargoIds.length
        && play.spatial.getActiveTranslationFollows().every((relation) => relation.carrierId === HOIST_B_CARRIER_ID)
        && [...play.world.allEntities()].length === entityCount,
    'Hoist B explicitly accepts the same cargo identities; transfer spawns or duplicates nothing');

    const beginB = trigger(play, WORKSHOP_TRAVEL_B_EVENT);
    const midBAt = setSlotTime(play, hoistBIds, 680);
    const cargoMidB = play.spatial.inspect(cargoIds[0], { nowMs: midBAt });
    const carrierMidB = play.spatial.inspect(HOIST_B_CARRIER_ID, { nowMs: midBAt });
    check(beginB.fired && hoistBIds.every((id) => play.presentation.getActiveMotion(id, 'ambient'))
        && cargoIds.every((id) => play.presentation.getActiveMotion(id, 'ambient') === null),
    'only Hoist B owns the vertical carry Motion after acceptance');
    check(cargoMidB.worldPosition.y === cargoStart.y && cargoMidB.inheritedTranslation.y > 25
        && closeEnough(cargoMidB.inheritedTranslation.y, carrierMidB.motionTranslation.y, 0.1),
    'the same cargo now inherits vertical translation from Hoist B, not Hoist A');
    const beforeStopB = cargoMidB.presentedPosition.y;
    trigger(play, WORKSHOP_STOP_B_EVENT);
    const stoppedCargoB = play.spatial.inspect(cargoIds[0]);
    check(stoppedCargoB.worldPosition.y > cargoStart.y
        && closeEnough(stoppedCargoB.presentedPosition.y, beforeStopB, 1.2)
        && play.presentation.getActiveMotion(HOIST_B_CARRIER_ID, 'ambient').paused,
    'vertical interruption commits current World truth with visual continuity');
    const pausedB = play.presentation.getActiveMotion(HOIST_B_CARRIER_ID, 'ambient').timeMs;
    trigger(play, WORKSHOP_TRAVEL_B_EVENT);
    check(!play.presentation.getActiveMotion(HOIST_B_CARRIER_ID, 'ambient').paused
        && closeEnough(play.presentation.getActiveMotion(HOIST_B_CARRIER_ID, 'ambient').timeMs, pausedB, 8),
    'Hoist B resumes the same vertical playhead cleanly');
    const arriveBAt = setSlotTime(play, hoistBIds, 1740);
    check(closeEnough(play.spatial.inspect(cargoIds[0], { nowMs: arriveBAt }).presentedPosition.x, cargoStart.x + HOIST_A_TRAVEL.x)
        && closeEnough(play.spatial.inspect(cargoIds[0], { nowMs: arriveBAt }).presentedPosition.y, cargoStart.y + HOIST_B_TRAVEL.y),
    'the handoff produces cumulative horizontal-plus-vertical presented position');

    const place = trigger(play, WORKSHOP_PLACE_EVENT);
    const cargoPlaced = { ...play.world.getEntity(cargoIds[0]).position };
    check(place.fired && play.spatial.getActiveTranslationFollows().length === 0
        && closeEnough(cargoPlaced.x, cargoStart.x + HOIST_A_TRAVEL.x)
        && closeEnough(cargoPlaced.y, cargoStart.y + HOIST_B_TRAVEL.y),
    'destination placement releases one cargo at cumulative World truth and clears the relationship');
    const destinationImpulse = play.manaic.getLastImpulse();
    check(stationReceivers(destinationImpulse, 'workshop-destination--').length === 2
        && stationReceivers(destinationImpulse, 'workshop-transfer--').length === 0
        && destinationImpulse.receivers.some((receiver) => receiver.domain === 'particles' && receiver.accepted)
        && play.particles.getBudget().activeParticles > 0,
    'destination expression remains a restrained, spatially attributable Manaic Light/Surface/Particle event');

    trigger(play, WORKSHOP_RETURN_B_EVENT);
    const bReturnAt = setSlotTime(play, hoistBIds, 350);
    check(play.spatial.inspect(HOIST_B_CARRIER_ID, { nowMs: bReturnAt }).motionTranslation.y < -25
        && closeEnough(play.spatial.inspect(cargoIds[0], { nowMs: bReturnAt }).worldPosition.y, cargoPlaced.y, 0.01)
        && closeEnough(play.spatial.inspect(cargoIds[0], { nowMs: bReturnAt }).presentationOffset.y, 0, 0.01),
    'released cargo stays placed while Hoist B moves independently afterward');
    check(play.spatial.inspectRelationship(cargoIds[0]) === null
        && play.spatial.getRecent().some((record) => record.type === 'spatial.translationFollowEstablished')
        && play.spatial.getRecent().some((record) => record.type === 'spatial.translationFollowReleased'),
    'inspection shows no stale carrier and bounded provenance contains establish/release history');
    check(play.observation.getRecent(64).some((entry) => entry.type === 'spatial.translationFollowEstablished')
        && play.observation.getRecent(64).some((entry) => entry.type === 'spatial.translationFollowReleased')
        && play.observation.getRecent(64).some((entry) => entry.type === 'spatial.committed'),
    'Observation preserves request → relationship → World commit provenance without per-frame narration');
    check(play.scene.inspectBinding(WORKSHOP_PICKUP_A_EVENT)[0]?.responses.some((response) => response.carrierId === HOIST_A_CARRIER_ID)
        && play.scene.inspectBinding(WORKSHOP_ACCEPT_B_EVENT)[0]?.responses.some((response) => response.carrierId === HOIST_B_CARRIER_ID),
    'Scene inspection identifies both ordinary handoff carriers explicitly');

    for (let i = 0; i < 30; i++) {
        play.spatial.establishTranslationFollow(cargoIds, { carrierId: HOIST_B_CARRIER_ID, cause: `bound-${i}` });
        play.spatial.releaseTranslationFollow(cargoIds, { cause: `bound-${i}` });
    }
    check(play.spatial.getRecent().length <= 24 && play.spatial.getActiveTranslationFollows().length === 0,
        'relationship provenance stays bounded and repeated establish/release leaves no stale runtime state');
    check(JSON.stringify(api.serializeCurrent()) === beforePlay
        && !JSON.stringify(api.serializeCurrent()).includes('translation-follow-'),
    'live movement, carriers and relationship history never enter authored MapData');

    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
        'STOP discards cumulative cargo/mechanism runtime truth and restores authored bytes exactly');
    startPlay(doc);
    await frame(win);
    play = api.playMode;
    check(play.spatial.getActiveTranslationFollows().length === 0 && play.spatial.getRecent().length === 0
        && cargoIds.every((id) => closeEnough(play.world.getEntity(id).position.x,
            map.entities.find((entry) => entry.id === id).position.x, 0.01)),
    'fresh PLAY begins with cargo at SOURCE, empty relationship state and empty spatial history');
    check(closeEnough(play.world.getEntity(HOIST_A_CARRIER_ID).position.x, aStart.x, 0.01)
        && closeEnough(play.world.getEntity(HOIST_B_CARRIER_ID).position.y, bStart.y, 0.01)
        && play.presentation.getActiveMotion(HOIST_A_CARRIER_ID, 'ambient') === null
        && play.presentation.getActiveMotion(HOIST_B_CARRIER_ID, 'ambient') === null,
    'fresh PLAY restores both mechanisms independently with no stale playhead');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === sourceBytes,
        'save/reload → PLAY → two-machine handoff → STOP → restart remains byte-identical');

    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__workshopHoistV1 = { map, frame: iframe };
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
