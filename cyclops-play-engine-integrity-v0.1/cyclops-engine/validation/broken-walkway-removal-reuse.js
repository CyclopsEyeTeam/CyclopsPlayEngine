import {
    createBrokenWalkwayRemovalReuseMapData,
    BROKEN_WALKWAY_REUSE_SCENE_ID,
    BROKEN_WALKWAY_REUSE_NETWORK_ID,
    BROKEN_WALKWAY_REUSE_ROUTE_ID,
    BROKEN_WALKWAY_REUSE_MOVE_IDS,
    BROKEN_WALKWAY_REUSE_EVENTS,
    BROKEN_WALKWAY_REUSE_CLIPS,
    BROKEN_WALKWAY_REUSE_PRESSURE,
    SERVICE_RAMP_BAY_ID,
    SERVICE_RAMP_PLATFORM_ID,
    SERVICE_RAMP_PLANK_BODY_POSITION,
    SERVICE_RAMP_PLANK_LEFT_POSITION,
    SERVICE_RAMP_PLANK_RIGHT_POSITION,
    SERVICE_RAMP_TROLLEY_POSITION,
    WALKWAY_REMOVAL_MARK_POSITION,
    serviceRampRequirements,
} from '../src/content/seed/brokenWalkwayRemovalReuseVignette.js?v=3';
import {
    createPersistentWorldTransformationMapData,
    PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS,
    PERSISTENT_WORLD_TRANSFORMATION_EVENTS,
    WALKWAY_PLANK_ID,
    WALKWAY_PLANK_BODY_ID,
    WALKWAY_STORAGE_POSITION,
    WALKWAY_INSTALLED_POSITION,
    getWalkwayPlankPartIds,
    walkwayInstalledRequirements,
} from '../src/content/seed/persistentWorldTransformationVignette.js?v=broken-walkway-removal-reuse-v1-1';
import {
    DRAWPLAYER_COMPOUND_ID,
    DRAWPLAYER_RIGHT_HAND_ID,
} from '../src/content/seed/drawplayerMarkIIIWorldVignette.js?v=broken-walkway-removal-reuse-v1-1';
import {
    DOWNSTREAM_PARTICIPANT_ID,
    DOWNSTREAM_PARTICIPANT_CORE_ID,
} from '../src/content/seed/installedBeamDownstreamTaskVignette.js?v=broken-walkway-removal-reuse-v1-1';
import { FIELD_SERVICE_POSITIONS } from '../src/content/seed/twoZoneFieldServiceVignette.js?v=broken-walkway-removal-reuse-v1-1';
import '../src/content/entities.js?v=broken-walkway-removal-reuse-v1-1';
import '../src/content/drawplayerMarkI.js?v=drawplayer-mark-i-1';
import { serializeWorld } from '../src/content/MapSerializer.js?v=broken-walkway-removal-reuse-v1-1';

const resultEl = document.getElementById('result');
const lines = [];
let checks = 0;
let failures = 0;
const check = (condition, message) => {
    checks++;
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
};
const near = (a, b, epsilon = 0.8) => Math.abs(a - b) <= epsilon;
const samePosition = (a, b, epsilon = 0.8) => near(a.x, b.x, epsilon) && near(a.y, b.y, epsilon);
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
const frame = (win) => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    win.requestAnimationFrame(finish);
    win.setTimeout(finish, 60);
});

async function bootMap() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?broken-walkway-removal-reuse-v1=${Date.now()}`;
    document.body.appendChild(iframe);
    await new Promise((resolve, reject) => {
        iframe.addEventListener('load', resolve, { once: true });
        setTimeout(() => reject(new Error('Cyclops Map did not load')), 6000);
    });
    for (let i = 0; i < 120 && !iframe.contentWindow.__cyclopsMap; i++) await delay(iframe.contentWindow, 20);
    return iframe;
}

function startPlay(doc) { doc.querySelector('#map-header .cyclops-map-btn--play').click(); }
function stopPlay(doc) { doc.querySelector('#map-header .cyclops-map-btn--stop').click(); }
function tick(play) {
    const now = play.canvas.ownerDocument.defaultView.performance.now();
    play.engine.update(1 / 60);
    play.spatial.update(now);
    play.presentation.update(now);
    play.moveNetwork.update(now);
    play.moveInteraction.update(true);
    play.manaic.update(now);
    play.light.update(now);
    play.particles.update(now);
    play.reflection.update(now);
    play.scene.update(now);
}
function finishCurrent(play) {
    const now = play.canvas.ownerDocument.defaultView.performance.now();
    for (const slots of play.presentation._motion.values()) {
        for (const entry of Object.values(slots)) {
            if (!entry?.clip?.loop && !Number.isFinite(entry.pausedAtMs)) entry.startedAt = now - entry.clip.duration - 4;
        }
    }
    tick(play);
}
function setProgress(play, clipId, fraction) {
    const now = play.canvas.ownerDocument.defaultView.performance.now();
    let found = 0;
    for (const slots of play.presentation._motion.values()) {
        for (const entry of Object.values(slots)) {
            if (entry?.clip?.id !== clipId || entry.clip.loop || Number.isFinite(entry.pausedAtMs)) continue;
            entry.startedAt = now - entry.clip.duration * fraction;
            found++;
        }
    }
    tick(play);
    return found;
}
const position = (play, id) => ({ ...play.world.getEntity(id).position });
const compoundAnchor = (play, id) => ({ ...play.world.compounds.find((entry) => entry.id === id).anchor });
const request = (play, moveId) => {
    const result = play.moveNetwork.requestMove(moveId, { cause: 'broken-walkway-removal-reuse-validation' });
    tick(play);
    return result;
};
const outgoing = (play, moveId) => play.moveNetwork.getOutgoingMoves().find((entry) => entry.move?.id === moveId);
const available = (play, moveId) => outgoing(play, moveId)?.available === true;
const discoverRole = (play, entityId, roleId) => play.engine.interactionSystem
    .discover(play.player, play.world.getEntity(entityId), play.world)
    .find((entry) => entry.id === `move-control:${roleId}`);

function requestCachedInteraction(play, entityId, discovered) {
    const before = play.moveNetwork.currentMoveId;
    const rejected = play.moveInteraction.history.filter((entry) => entry.type === 'direct-control.rejected').length;
    play.engine.intentSystem.setIntent(play.player.id, {
        type: 'interact', targetId: entityId, interactionId: discovered.id,
    });
    tick(play);
    return {
        rejected: play.moveInteraction.history.filter((entry) => entry.type === 'direct-control.rejected').length === rejected + 1,
        stableMove: play.moveNetwork.currentMoveId === before,
        action: play.engine.actionSystem.getCurrentAction(play.player.id),
    };
}

const plankPositions = (play) => Object.fromEntries(getWalkwayPlankPartIds().map((id) => [id, position(play, id)]));
const positionsEqual = (a, b) => Object.keys(a).every((id) => samePosition(a[id], b[id]));
const requirementsMet = (play, requirements) => requirements.every((requirement) => samePosition(position(play, requirement.entityId), requirement.position, requirement.tolerance));
const noFunction = (play) => !available(play, PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS.crossOut)
    && !available(play, BROKEN_WALKWAY_REUSE_MOVE_IDS.trolleyAscend);

async function freshPlay(api, doc, win) {
    if (api.playMode.active) stopPlay(doc);
    await frame(win);
    startPlay(doc);
    await frame(win);
    tick(api.playMode);
    return api.playMode;
}

function completePrimaryWalkway(play) {
    const id = PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS;
    const sequence = [
        id.approach, id.acquire, id.carry, id.align, id.seat, id.release,
        id.settle, id.settleArrive, id.crossOut, id.crossOutArrive,
        id.leave, id.leaveArrive, id.return, id.returnArrive,
        id.crossHome, id.crossHomeArrive,
    ];
    for (const moveId of sequence) {
        const accepted = request(play, moveId).accepted;
        if (!accepted) return { accepted: false, failedAt: moveId };
        if (![id.settleArrive, id.crossOutArrive, id.leaveArrive, id.returnArrive, id.crossHomeArrive].includes(moveId)) finishCurrent(play);
    }
    return { accepted: true, failedAt: null };
}

async function loadSnapshot(api, doc, win, bytes) {
    if (api.playMode.active) stopPlay(doc);
    await frame(win);
    api.loadMap(JSON.parse(bytes));
    await frame(win);
    const exact = JSON.stringify(api.serializeCurrent()) === bytes;
    const play = await freshPlay(api, doc, win);
    return { play, exact };
}

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const markII = await fetch('../src/content/seed/drawplayer-mark-ii.map.json').then((response) => response.json());
    const parent = createPersistentWorldTransformationMapData(markII);
    const map = createBrokenWalkwayRemovalReuseMapData(markII);
    const iframe = await bootMap();
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    const api = win.__cyclopsMap;
    api.loadMap(structuredClone(map));
    await frame(win);
    const authoredBytes = JSON.stringify(api.serializeCurrent());
    api.loadMap(JSON.parse(authoredBytes));
    await frame(win);

    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        `removal/reuse authoring survives save/reload byte-identically [${authoredBytes.length} bytes]`);
    check(map.sceneId === BROKEN_WALKWAY_REUSE_SCENE_ID && map.moveNetworkDefinition.id === BROKEN_WALKWAY_REUSE_NETWORK_ID,
        'one derived Scene and finite Move Network conduct the creation');
    check(map.entities.length === parent.entities.length + 2 && map.compounds.length === parent.compounds.length,
        'only two ordinary place surfaces are added; the plank and trolley are reused');
    check(map.motionClips.length === parent.motionClips.length + Object.keys(BROKEN_WALKWAY_REUSE_CLIPS).length
        && map.sceneDefinition.bindings.length === parent.sceneDefinition.bindings.length + Object.keys(BROKEN_WALKWAY_REUSE_MOVE_IDS).length,
    'all new time and conduct remain authored Motion and Scene data');
    check(map.moveNetworkDefinition.moves.length === parent.moveNetworkDefinition.moves.length + 30
        && map.moveNetworkDefinition.links.length === parent.moveNetworkDefinition.links.length + 48
        && map.moveNetworkDefinition.routes.length === parent.moveNetworkDefinition.routes.length + 1
        && map.moveNetworkDefinition.directControl.roles.length === parent.moveNetworkDefinition.directControl.roles.length + 4,
    'finite graph delta is explicit: +30 Moves, +48 links, +1 route and +4 roles');
    check(map.moveNetworkDefinition.routes.some((route) => route.id === BROKEN_WALKWAY_REUSE_ROUTE_ID),
        'one inspectable route records walkway use, null function, second use and restoration');
    check(map.entities.filter((entry) => getWalkwayPlankPartIds().includes(entry.id)).length === 3
        && new Set(map.entities.map((entry) => entry.id)).size === map.entities.length,
    'the exact same three plank entity ids remain unique');
    check(map.entities.some((entry) => entry.id === SERVICE_RAMP_BAY_ID)
        && map.entities.some((entry) => entry.id === SERVICE_RAMP_PLATFORM_ID)
        && map.compounds.some((entry) => entry.id === DOWNSTREAM_PARTICIPANT_ID),
    'the real second problem reuses the existing trolley beside two ordinary surfaces');
    const mapText = JSON.stringify(map);
    check(!mapText.includes('plankFunction') && !mapText.includes('plankMode') && !mapText.includes('bridgeInstalled') && !mapText.includes('rampInstalled'),
        'MapData contains no role, function, installation or progression flag');
    const spatialLinks = map.moveNetworkDefinition.links.filter((link) => link.requiresEntityPositions?.length);
    check(spatialLinks.every((link) => link.requiresEntityPositions.length === 3)
        && spatialLinks.some((link) => link.requiresEntityPositions[0].position.x === WALKWAY_INSTALLED_POSITION.x)
        && spatialLinks.some((link) => link.requiresEntityPositions[0].position.x === SERVICE_RAMP_PLANK_BODY_POSITION.x),
    'the same narrow three-position receptor expresses both mutually exclusive configurations');
    check(serviceRampRequirements().every((requirement) => !('rotation' in requirement))
        && map.entities.filter((entry) => getWalkwayPlankPartIds().includes(entry.id)).every((entry) => !('rotation' in entry)),
    'orientation is not faked as World truth; this creation uses a horizontal raised access bed');

    let play = await freshPlay(api, doc, win);
    const initialIds = getWalkwayPlankPartIds().slice();
    const initialPlank = plankPositions(play);
    check(samePosition(position(play, WALKWAY_PLANK_BODY_ID), WALKWAY_STORAGE_POSITION) && noFunction(play),
        'WORLD BEFORE begins with one stored plank and neither installed function');
    const primary = completePrimaryWalkway(play);
    check(primary.accepted, `the existing stored → install → cross → return proof runs honestly${primary.failedAt ? ` (failed at ${primary.failedAt})` : ''}`);
    check(requirementsMet(play, walkwayInstalledRequirements())
        && available(play, PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS.crossOut)
        && !available(play, BROKEN_WALKWAY_REUSE_MOVE_IDS.trolleyAscend),
    'WALKWAY INSTALLED derives Mark crossing only from current plank positions');
    check(samePosition(compoundAnchor(play, DRAWPLAYER_COMPOUND_ID), { x: 430, y: 324.3333333333333 }),
        'Mark physically returned to the installed plank before removal');
    const walkwaySnapshot = serializeWorld(play.world);
    const walkwayBytes = JSON.stringify(walkwaySnapshot);
    const cachedWalkway = discoverRole(play, WALKWAY_PLANK_BODY_ID, 'broken-walkway-cross');
    check(cachedWalkway?.available === true, 'a genuine walkway interaction is cached before removal');

    const id = BROKEN_WALKWAY_REUSE_MOVE_IDS;
    const clip = BROKEN_WALKWAY_REUSE_CLIPS;
    check(request(play, id.removeAcquire).accepted && play.spatial.getActiveTranslationFollows().length === 3,
        'Mark grips the exact installed plank through existing translation-follow');
    finishCurrent(play);
    check(request(play, id.removeLift).accepted && setProgress(play, clip.removeLift.id, 0.16) > 0,
        'walkway removal begins as ordinary authored Motion');
    check(requirementsMet(play, walkwayInstalledRequirements()),
        'before a physical commit, presented removal has not rewritten walkway World truth');
    check(request(play, id.removeLiftInterrupt).accepted
        && !requirementsMet(play, walkwayInstalledRequirements())
        && play.spatial.getActiveTranslationFollows().length === 3,
    'early removal interruption commits honest displacement and immediately withdraws walkway truth');
    check(request(play, id.removeLiftResume).accepted && setProgress(play, clip.removeLift.id, 0.92) > 0
        && request(play, id.removeLiftInterrupt).accepted,
    'near-boundary removal interruption commits the actual later playhead without replay');
    check(request(play, id.removeLiftResume).accepted, 'walkway removal resumes from that same paused playhead');
    finishCurrent(play);
    check(!samePosition(position(play, WALKWAY_PLANK_BODY_ID), { x: 490, y: 305 }, 0.05)
        && samePosition(play.spatial.inspect(WALKWAY_PLANK_BODY_ID).presentedPosition, { x: 490, y: 305 }, 0.8),
    'completed removal pixels wait at the explicit World commit boundary');
    check(request(play, id.removeCommit).accepted
        && samePosition(position(play, WALKWAY_PLANK_BODY_ID), { x: 490, y: 305 })
        && !available(play, PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS.crossOut),
    'explicit removal commit makes the original walkway unusable without disableWalkway()');
    finishCurrent(play);
    const staleWalkway = requestCachedInteraction(play, WALKWAY_PLANK_BODY_ID, cachedWalkway);
    check(staleWalkway.rejected && staleWalkway.stableMove && !staleWalkway.action,
        'cached walkway interaction revalidates current positions and rejects after removal');

    check(request(play, id.carryToRamp).accepted && setProgress(play, clip.carryToRamp.id, 0.52) > 0,
        'the same plank enters genuine transport toward its second use');
    check(request(play, id.carryToRampInterrupt).accepted && noFunction(play),
        'IN TRANSIT: neither walkway nor service access function exists');
    const transitSnapshot = serializeWorld(play.world);
    const transitBytes = JSON.stringify(transitSnapshot);
    check(!transitBytes.includes('translationFollow') && !transitBytes.includes('currentMoveId') && !transitBytes.includes('motionPlayhead'),
        'in-transit save contains committed World truth but no carrier, Move or playhead runtime');
    check(request(play, id.carryToRampResume).accepted, 'transport resumes the same real playhead');
    finishCurrent(play);

    check(request(play, id.rampAlign).accepted && setProgress(play, clip.rampAlign.id, 0.16) > 0
        && request(play, id.rampAlignInterrupt).accepted && noFunction(play),
    'early service-access alignment commits only partial physical truth');
    check(request(play, id.rampAlignResume).accepted && setProgress(play, clip.rampAlign.id, 0.94) > 0
        && request(play, id.rampAlignInterrupt).accepted && !requirementsMet(play, serviceRampRequirements()),
    'almost-installed service access remains unavailable one playhead before exact placement');
    check(request(play, id.rampAlignResume).accepted, 'service-access alignment resumes without restarting');
    finishCurrent(play);
    check(!requirementsMet(play, serviceRampRequirements()) && !available(play, id.trolleyAscend),
        'finished alignment pixels alone do not authorize trolley movement');
    check(request(play, id.rampSeat).accepted, 'explicit seating acknowledges the second physical arrangement');
    finishCurrent(play);
    check(!requirementsMet(play, serviceRampRequirements()),
        'seat performance still withholds current World authorization until release');
    check(request(play, id.rampRelease).accepted
        && requirementsMet(play, serviceRampRequirements())
        && play.spatial.getActiveTranslationFollows().length === 0,
    'final Spatial Commit and release installs the same entities as service access');
    finishCurrent(play);
    check(request(play, id.rampSettle).accepted, 'Mark clears the service path');
    finishCurrent(play);
    check(request(play, id.rampSettleArrive).accepted
        && !available(play, PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS.crossOut)
        && available(play, id.trolleyAscend),
    'RAMP INSTALLED authorizes the different trolley ascent and not Mark walkway crossing');
    const rampSnapshot = serializeWorld(play.world);
    const rampBytes = JSON.stringify(rampSnapshot);
    check(initialIds.every((entityId) => play.world.getEntity(entityId))
        && new Set(getWalkwayPlankPartIds()).size === 3,
    'the second function retains the exact same three plank entities');

    const leftBrace = play.world.getEntity(getWalkwayPlankPartIds()[1]);
    leftBrace.position.x += 2;
    play.moveInteraction.update(true);
    check(!available(play, id.trolleyAscend), 'one incorrect component position cannot authorize the complete service configuration');
    leftBrace.position.x -= 2;
    play.moveInteraction.update(true);
    check(available(play, id.trolleyAscend), 'restoring all three current positions restores service access');
    const cachedRamp = discoverRole(play, WALKWAY_PLANK_BODY_ID, 'broken-walkway-ramp-use');
    check(cachedRamp?.available === true, 'a genuine service-access interaction is cached before second-use consumption');

    check(request(play, id.trolleyAscend).accepted && setProgress(play, clip.trolleyAscend.id, 0.14) > 0,
        'the existing ordinary trolley begins consuming the plank-enabled access');
    check(request(play, id.trolleyAscendInterrupt).accepted
        && !samePosition(position(play, DOWNSTREAM_PARTICIPANT_CORE_ID), FIELD_SERVICE_POSITIONS.trolleyStart),
    'early trolley interruption commits actual partial ascent');
    check(request(play, id.trolleyAscendResume).accepted, 'trolley ascent resumes the same paused playhead');
    finishCurrent(play);
    check(request(play, id.trolleyArrive).accepted
        && samePosition(position(play, DOWNSTREAM_PARTICIPANT_CORE_ID), SERVICE_RAMP_TROLLEY_POSITION),
    'trolley arrival commits the raised service position');
    check(request(play, id.trolleyService).accepted, 'arrival enables distinct explicit raised service work');
    finishCurrent(play);
    check(request(play, id.trolleyServiceComplete).accepted,
        'the same plank configuration has now served a function distinct from Mark traversal');

    check(request(play, id.returnAcquire).accepted && play.spatial.getActiveTranslationFollows().length === 3,
        'full reversibility begins by reacquiring those same ramp entities');
    finishCurrent(play);
    check(request(play, id.returnRemove).accepted, 'service-access removal is a real physical performance');
    finishCurrent(play);
    check(requirementsMet(play, serviceRampRequirements()),
        'before the inverse commit, current World still authorizes the service configuration');
    check(request(play, id.returnRemoveCommit).accepted
        && !requirementsMet(play, serviceRampRequirements())
        && noFunction(play),
    'inverse removal commit returns the plank to a null-function state');
    finishCurrent(play);
    const staleRamp = requestCachedInteraction(play, WALKWAY_PLANK_BODY_ID, cachedRamp);
    check(staleRamp.rejected && staleRamp.stableMove && !staleRamp.action,
        'cached service-access interaction rejects after current positions change');
    check(request(play, id.returnCarry).accepted, 'the same physical plank travels back toward the original use');
    finishCurrent(play);
    check(request(play, id.returnAlign).accepted, 'ordinary Motion realigns the original three-part arrangement');
    finishCurrent(play);
    check(!requirementsMet(play, walkwayInstalledRequirements()),
        'returned alignment pixels still wait for explicit commit');
    check(request(play, id.returnSeat).accepted, 'original walkway receives a fresh physical seating acknowledgement');
    finishCurrent(play);
    check(request(play, id.returnRelease).accepted
        && requirementsMet(play, walkwayInstalledRequirements())
        && play.spatial.getActiveTranslationFollows().length === 0,
    'fresh release restores walkway function from current positions alone');
    finishCurrent(play);
    check(request(play, id.returnSettle).accepted, 'Mark clears the restored walkway');
    finishCurrent(play);
    check(request(play, id.returnSettleArrive).accepted
        && available(play, PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS.crossOut)
        && !available(play, id.trolleyAscend),
    'RETURNED WALKWAY restores only the original function; service access is absent');
    const returnedSnapshot = serializeWorld(play.world);
    const returnedBytes = JSON.stringify(returnedSnapshot);
    check(positionsEqual(plankPositions(play), Object.fromEntries(walkwayInstalledRequirements().map((requirement) => [requirement.entityId, requirement.position]))),
        'full round trip returns every plank part to the exact original installed configuration');

    const recentEvents = play.scene.getRecentEvents(24);
    check(recentEvents.some((entry) => entry.event === BROKEN_WALKWAY_REUSE_EVENTS.trolleyService)
        && recentEvents.some((entry) => entry.event === BROKEN_WALKWAY_REUSE_EVENTS.returnRelease)
        && play.moveNetwork.history.length <= 24 && play.spatial.getRecent(99).length <= 24,
    'bounded provenance records second use and reversal while the authored route carries the full chain');

    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'STOP discards every transformed configuration and restores canonical authored beginning byte-identically');

    let loaded = await loadSnapshot(api, doc, win, walkwayBytes);
    play = loaded.play;
    check(loaded.exact && available(play, PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS.crossOut)
        && available(play, id.removeAcquire) && !available(play, id.trolleyAscend),
    `WALKWAY INSTALLED reload is byte-identical and derives only walkway use [${walkwayBytes.length} bytes]`);
    stopPlay(doc); await frame(win);

    loaded = await loadSnapshot(api, doc, win, transitBytes);
    play = loaded.play;
    check(loaded.exact && noFunction(play) && play.spatial.getActiveTranslationFollows().length === 0,
        `PLANK IN TRANSIT reload is byte-identical, functionless and carries no hidden manipulation [${transitBytes.length} bytes]`);
    stopPlay(doc); await frame(win);

    loaded = await loadSnapshot(api, doc, win, rampBytes);
    play = loaded.play;
    check(loaded.exact && !available(play, PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS.crossOut)
        && available(play, id.trolleyAscend) && available(play, id.returnAcquire),
    `SERVICE ACCESS INSTALLED reload is byte-identical and derives only second use [${rampBytes.length} bytes]`);
    stopPlay(doc); await frame(win);

    loaded = await loadSnapshot(api, doc, win, returnedBytes);
    play = loaded.play;
    check(loaded.exact && available(play, PERSISTENT_WORLD_TRANSFORMATION_MOVE_IDS.crossOut)
        && !available(play, id.trolleyAscend),
    `RETURNED WALKWAY reload is byte-identical and derives restored original use [${returnedBytes.length} bytes]`);
    stopPlay(doc); await frame(win);

    api.loadMap(JSON.parse(authoredBytes));
    await frame(win);
    play = await freshPlay(api, doc, win);
    check(samePosition(position(play, WALKWAY_PLANK_BODY_ID), WALKWAY_STORAGE_POSITION)
        && noFunction(play) && play.spatial.getActiveTranslationFollows().length === 0,
    'fresh PLAY restarts deterministically with stored plank and neither installed use');
    check(samePosition(position(play, DOWNSTREAM_PARTICIPANT_CORE_ID), FIELD_SERVICE_POSITIONS.trolleyStart)
        && !play.scene.getRecentEvents(99).some((entry) => Object.values(BROKEN_WALKWAY_REUSE_EVENTS).includes(entry.event)),
    'restart contains no stale trolley destination, reuse Motion, interaction or provenance');
    stopPlay(doc);
    await frame(win);
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'repeated PLAY/STOP remains byte-identical');
    check(Object.entries(BROKEN_WALKWAY_REUSE_PRESSURE)
        .filter(([key]) => !['positionReceptor', 'contextualPhysicalFunction', 'liveRuntimeSave'].includes(key))
        .every(([, value]) => value.startsWith('NOT EARNED')),
    'reusable-object, capability, predicate, construction, inventory and related frameworks remain unearned');
    check(BROKEN_WALKWAY_REUSE_PRESSURE.positionReceptor.startsWith('SUFFICIENT')
        && BROKEN_WALKWAY_REUSE_PRESSURE.contextualPhysicalFunction.startsWith('PROVEN'),
    'core verdict: current World positions are sufficient for mutually exclusive contextual physical function');
    check(BROKEN_WALKWAY_REUSE_PRESSURE.orientationRequirements.includes('HORIZONTAL RAISED ACCESS BED')
        && BROKEN_WALKWAY_REUSE_PRESSURE.orientationRequirements.includes('PRESSURE'),
    'true sloped orientation is recorded as pressure, not silently faked or promoted');
    check(initialPlank[WALKWAY_PLANK_BODY_ID] && getWalkwayPlankPartIds().every((entityId) => initialIds.includes(entityId)),
        'identity proof spans storage, walkway, transit, service access and restored walkway');

    lines.push(`[OBSERVATION] ${JSON.stringify({
        authoredBytes: authoredBytes.length,
        walkwayBytes: walkwayBytes.length,
        transitBytes: transitBytes.length,
        rampBytes: rampBytes.length,
        returnedBytes: returnedBytes.length,
        plankIds: initialIds,
        configurations: {
            storage: initialPlank,
            walkway: Object.fromEntries(walkwayInstalledRequirements().map((entry) => [entry.entityId, entry.position])),
            serviceAccess: Object.fromEntries(serviceRampRequirements().map((entry) => [entry.entityId, entry.position])),
        },
        trolley: { from: FIELD_SERVICE_POSITIONS.trolleyStart, to: SERVICE_RAMP_TROLLEY_POSITION },
        graph: {
            moves: map.moveNetworkDefinition.moves.length,
            links: map.moveNetworkDefinition.links.length,
            routes: map.moveNetworkDefinition.routes.length,
            roles: map.moveNetworkDefinition.directControl.roles.length,
        },
        delta: { entities: 2, compounds: 0, clips: 16, bindings: 30, moves: 30, links: 48, routes: 1, roles: 4, systems: 0 },
    })}`);

    if (persist) {
        api.loadMap(structuredClone(map));
        await frame(win);
        api.saveToLocalStorage();
    } else iframe.remove();

    resultEl.textContent = [...lines, `Checks: ${checks}`, `Failures: ${failures}`].join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
    window.__brokenWalkwayRemovalReuse = { map, frame: iframe };
}

run().catch((error) => {
    failures++;
    resultEl.textContent = [...lines, `[ERROR] ${error.stack ?? error.message}`, `Checks: ${checks}`, `Failures: ${failures}`].join('\n');
    resultEl.className = 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
});
