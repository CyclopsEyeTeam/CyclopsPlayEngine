import {
    DRAWPLAYER_MAINTENANCE_VIGNETTE_ID,
    DRAWPLAYER_MAINTENANCE_TARGET_ID,
    DRAWPLAYER_MAINTENANCE_ROUTE_ID,
    DRAWPLAYER_OPERATE_EVENT,
    DRAWPLAYER_APPROACH_DISTANCE,
    createDrawPlayerMaintenanceVignetteMapData,
    getDrawPlayerMaintenanceBodyIds,
} from '../src/content/seed/drawplayerMaintenanceVignette.js?v=maintenance-vignette-v1-1';
import { isValidMoveNetworkDefinition } from '../src/move-network/MoveNetworkDefinition.js?v=move-network-v1-1';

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
const closeEnough = (a, b, epsilon = 0.75) => Math.abs(a - b) <= epsilon;

async function bootMap() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?maintenance-vignette-validation=${Date.now()}`;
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
    const now = performance.now();
    for (const id of entityIds) {
        const entry = play.presentation._motion.get(id)?.[slot];
        if (entry) entry.startedAt = now - elapsedMs;
    }
    play.presentation.update(now);
    play.manaic.update(now);
    play.light.update(now);
    play.reflection.update(now);
    play.moveNetwork.update();
    return now;
}

function startPlay(doc) {
    doc.querySelector('#map-header .cyclops-map-btn--play').click();
}

function stopPlay(doc) {
    doc.querySelector('#map-header .cyclops-map-btn--stop').click();
}

function sceneCount(play, event) {
    return play.scene.getRecentEvents(99).filter((entry) => entry.event === event).length;
}

async function run() {
    const persist = new URLSearchParams(location.search).has('persist');
    const markII = await fetch('../src/content/seed/drawplayer-mark-ii.map.json').then((response) => response.json());
    const baseBytes = JSON.stringify(markII);
    const vignette = createDrawPlayerMaintenanceVignetteMapData(markII);
    const bodyIds = getDrawPlayerMaintenanceBodyIds();
    const networkDefinition = vignette.moveNetworkDefinition;
    const route = networkDefinition.routes.find((entry) => entry.id === DRAWPLAYER_MAINTENANCE_ROUTE_ID);
    const targetDefinition = vignette.compoundDefinitions.find((entry) => entry.id === 'drawplayer-maintenance-console');
    const targetInstance = vignette.compounds.find((entry) => entry.id === DRAWPLAYER_MAINTENANCE_TARGET_ID);

    check(JSON.stringify(markII) === baseBytes && vignette !== markII,
        'the creation recipe evolves canonical Mark II without mutating its authoritative MapData');
    check(vignette.sceneId === DRAWPLAYER_MAINTENANCE_VIGNETTE_ID
        && vignette.entities.length === 21 && vignette.compounds.length === 2,
    'the vignette is one standalone saved world: eighteen body parts plus one three-part target');
    check(targetDefinition?.children.length === 3 && targetInstance?.childIds.length === 3
        && targetInstance.anchor.x === 530 && targetInstance.anchor.y === 220,
    'the maintenance console is one named reusable composition at a clear authored world position');
    check(targetInstance.childIds.every((id) => vignette.entities.some((entity) => entity.id === id))
        && targetDefinition.children.map((child) => child.definition).join(',') === 'surface-polished-metal,light,surface-hearth-stone',
    'the target keeps an ordinary Surface body, Point Light status and Surface plinth as genuine children');
    check(!vignette.entities.some((entity) => ['surface-hearth-stone-1', 'light-1', 'emitter-campfire-1'].includes(entity.id)),
        'the prior test-stage campfire is absent so the console is the single truthful task target');

    const operateBindings = vignette.sceneDefinition.bindings.filter((binding) => binding.event === DRAWPLAYER_OPERATE_EVENT);
    check(operateBindings.length === 1 && operateBindings[0].responses.length === 1
        && operateBindings[0].responses[0].system === 'manaic',
    'exactly one drawplayer.operate semantic conducts one Manaic response rather than an InteractionSystem');
    check(vignette.manaicDefinition.impulseProfiles.some((profile) => profile.id === 'drawplayer-console-operation-v1'
        && profile.kind === 'machine-operation' && profile.deliveryMode === 'instant'),
    'the operation uses one restrained authored machine-operation Impulse profile');
    check(vignette.motionClips.filter((clip) => clip.id.startsWith('drawplayer-maintenance-')).length === 4
        && vignette.motionClips.filter((clip) => clip.id.startsWith('drawplayer-maintenance-')).every((clip) => !clip.loop),
    'four ordinary bounded Motion clips carry approach/return rhythm and visual translation');
    check(vignette.sceneDefinition.bindings
        .filter((binding) => ['drawplayer.approach-console', 'drawplayer.return-home'].includes(binding.event))
        .every((binding) => binding.responses.some((response) => response.slot === 'ambient' && response.hold === true)),
    'Scene authoring preserves Presentation’s existing final-sample hold for the visual travel carrier');

    check(isValidMoveNetworkDefinition(networkDefinition)
        && networkDefinition.moves.length === 13 && networkDefinition.links.length === 78,
    'the real v1 network gains only two contextual Moves and their explicit qualitative relationships');
    check(networkDefinition.moves.filter((move) => ['approach-console', 'return-home'].includes(move.id)).every((move) =>
        vignette.sceneDefinition.bindings.some((binding) => binding.event === move.performance.sceneEvent)
        && vignette.motionClips.some((clip) => clip.id === move.phaseSource.motionClipId)),
    'both contextual Moves still reference existing Scene and Motion ownership rather than embedding performance');
    check(route?.moveIds.join('>') === 'idle>approach-console>stop>turn-right>reach>stop>turn-left>return-home>stop>idle',
        'the saved maintenance route is a ten-step list of Move IDs with no timestamps or autoplay');
    const forbidden = JSON.stringify(vignette).match(/pathfind|navmesh|steering|behaviorTree|goalPlanner|autoRoute|blendStack|interactionSystem/i);
    check(!forbidden, 'vignette data contains no pathfinding, AI, scheduler, blend-stack or interaction-framework payload');

    const iframe = await bootMap();
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    const api = win.__cyclopsMap;
    const original = api.serializeCurrent();
    api.loadMap(structuredClone(vignette));
    await frame(win);
    let world = api.getWorld();
    check(world.getEntity('maintenance-console-1--status')?.components.light
        && world.getEntity('maintenance-console-1--body')?.components.surface
        && world.compounds.find((entry) => entry.id === DRAWPLAYER_MAINTENANCE_TARGET_ID),
    'real Map loading rebuilds the target through normal Light, Surface and Compound registries');

    api.select('maintenance-console-1--status');
    check(api.getSelectedCompound()?.id === DRAWPLAYER_MAINTENANCE_TARGET_ID
        && doc.querySelector('.cyclops-map-inspector').textContent.includes('Point Light'),
    'selecting the console status exposes both its ordinary Inspector owner and whole-composition identity');
    const targetX = world.getEntity('maintenance-console-1--status').position.x;
    const xControl = doc.querySelector('.cyclops-map-inspector input[type="number"]');
    change(xControl, targetX + 4);
    const movedTogether = targetInstance.childIds.every((id) => closeEnough(world.getEntity(id).position.x,
        vignette.entities.find((entity) => entity.id === id).position.x + 4, 0.01));
    check(movedTogether && api.history.undo(),
        'one ordinary position edit moves the authored target composition together and undoes cleanly');
    check(api.history.redo() && api.history.undo()
        && closeEnough(world.getEntity('maintenance-console-1--status').position.x, targetX, 0.01),
    'the same real target edit redoes and returns to the canonical interaction position');

    const authored = api.serializeCurrent();
    const authoredBytes = JSON.stringify(authored);
    api.loadMap(JSON.parse(authoredBytes));
    world = api.getWorld();
    check(JSON.stringify(api.serializeCurrent()) === authoredBytes,
        'console, Motion, Scene, Manaic, Move Network and saved route survive save/reload byte-for-byte');
    check(doc.querySelector('[data-move-route-sequence="maintenance-console-round-trip"]')?.value
        .includes('approach-console'),
    'the actual Choreography Web exposes the saved maintenance route without becoming a timeline');

    const eventSelect = doc.querySelector('[data-scene-preview-control]');
    change(eventSelect, 'drawplayer.approach-console');
    const holdControl = doc.querySelector('[data-motion-hold]');
    const slotControl = doc.querySelector('[data-motion-slot]');
    holdControl.click();
    const holdRemoved = !world.sceneDefinition.bindings
        .find((binding) => binding.event === 'drawplayer.approach-console')
        .responses.find((response) => response.motionClip === 'drawplayer-maintenance-approach-offset').hold;
    const holdUndo = api.history.undo();
    const holdRedo = api.history.redo();
    const holdRestore = api.history.undo();
    check(slotControl?.value === 'ambient' && holdControl
        && holdRemoved && holdUndo && holdRedo && holdRestore
        && world.sceneDefinition.bindings
            .find((binding) => binding.event === 'drawplayer.approach-console')
            .responses.find((response) => response.motionClip === 'drawplayer-maintenance-approach-offset').hold === true,
    'the real Scene form authors the existing ambient slot/final-sample hold and preserves undo/redo');

    const beforePlay = JSON.stringify(api.serializeCurrent());
    startPlay(doc);
    await frame(win);
    let play = api.playMode;
    let network = play.moveNetwork;
    check(network.currentMoveId === 'idle'
        && play.presentation.getActiveMotion('drawplayer-mark-i-core-1', 'transient')?.clip.id === 'drawplayer-mark-ii-idle',
    'PLAY begins at authored IDLE through Move Network → Scene → Motion');

    doc.querySelector('[data-move-route-begin]').click();
    doc.querySelector('[data-move-route-next]').click();
    check(network.currentMoveId === 'approach-console'
        && play.presentation.getActiveMotion('drawplayer-mark-i-core-1', 'transient')?.clip.id === 'drawplayer-maintenance-approach-core'
        && play.presentation.getActiveMotion('drawplayer-mark-i-core-1', 'ambient')?.clip.id === 'drawplayer-maintenance-approach-offset',
    'the first explicit route request uses v1 availability and Scene to start bounded gait plus travel expression');

    const authoredCoreX = play.world.getEntity('drawplayer-mark-i-core-1').position.x;
    const authoredTargetX = play.world.getEntity('maintenance-console-1--status').position.x;
    const middleNow = setSlotTime(play, bodyIds, 'ambient', 640);
    setSlotTime(play, ['drawplayer-mark-i-core-1'], 'transient', 640);
    const middleState = play.presentation.getState(play.world.getEntity('drawplayer-mark-i-core-1'), middleNow);
    check(middleState.offsetX > 22 && middleState.offsetX < 27
        && play.world.getEntity('drawplayer-mark-i-core-1').position.x === authoredCoreX
        && play.world.getEntity('maintenance-console-1--status').position.x === authoredTargetX,
    'Mark II visibly travels relative to a stationary target while authored World positions remain untouched');
    const sceneBeforeEarlyReach = sceneCount(play, 'drawplayer.reach');
    const earlyReach = network.requestMove('reach');
    check(network.currentPhase === 'active' && !earlyReach.accepted
        && earlyReach.reason === 'invalid-during-active'
        && sceneCount(play, 'drawplayer.reach') === sceneBeforeEarlyReach,
    'phase-aware availability rejects REACH before the authored interaction position and never bypasses Scene');

    setSlotTime(play, bodyIds, 'ambient', 1320);
    setSlotTime(play, ['drawplayer-mark-i-core-1'], 'transient', 1320);
    const arrivedState = play.presentation.getState(play.world.getEntity('drawplayer-mark-i-core-1'), performance.now());
    check(network.currentMoveId === 'approach-console' && network.currentPhase === 'complete'
        && closeEnough(arrivedState.offsetX, DRAWPLAYER_APPROACH_DISTANCE),
    'the bounded approach completes at the authored interaction offset and holds there without a second playhead');

    const routeStopAtConsole = network.requestNextRouteMove();
    setSlotTime(play, bodyIds, 'transient', 700);
    const routeTurn = network.requestNextRouteMove();
    setSlotTime(play, bodyIds, 'transient', 840);
    const routeReach = network.requestNextRouteMove();
    check(routeStopAtConsole.accepted && routeTurn.accepted && routeReach.accepted
        && routeReach.sceneEvent === 'drawplayer.reach',
    'manual route traversal performs STOP → TURN → REACH only through accepted network links');

    const reachNow = setSlotTime(play, bodyIds, 'transient', 610);
    const hand = play.world.getEntity('drawplayer-mark-i-right-hand-1');
    const handState = play.presentation.getState(hand, reachNow);
    const status = play.world.getEntity('maintenance-console-1--status');
    check(closeEnough(hand.position.x + handState.offsetX, status.position.x, 1.5)
        && closeEnough(hand.position.y + handState.offsetY, status.position.y, 1.5),
    'at REACH action peak, the real hand presentation meets the console status control in world view');

    play.scene.update(performance.now());
    const operation = play.scene.triggerEvent(DRAWPLAYER_OPERATE_EVENT, {
        targetId: 'maintenance-console-1--status', cause: 'maintenance-route-v1',
    });
    const impulse = play.manaic.getLastImpulse();
    check(operation.fired && operation.dispatched.length === 1
        && impulse?.impulse.kind === 'machine-operation'
        && impulse.impulse.origin.x === status.position.x && impulse.impulse.origin.y === status.position.y,
    'one explicit operate event becomes one truthful target-positioned Manaic Impulse');
    check(impulse.receivers.some((receiver) => receiver.accepted && receiver.domain === 'light'
        && receiver.receiverId === 'maintenance-console-1--status')
        && impulse.receivers.some((receiver) => receiver.accepted && receiver.domain === 'surface'
        && receiver.receiverId === 'maintenance-console-1--body'),
    'the target answers through its independent existing Light and Surface response owners');
    const lightTrace = play.light.getManaicResponseProvenance('maintenance-console-1--status');
    const surfaceTrace = play.reflection.getSurfaceResponseProvenance('maintenance-console-1--body');
    check(lightTrace?.sourceEvent?.event === DRAWPLAYER_OPERATE_EVENT
        && surfaceTrace?.sourceEvent?.event === DRAWPLAYER_OPERATE_EVENT
        && play.manaic.getResponseProvenance(impulse.impulse.id).every((entry) => entry.path.includes(DRAWPLAYER_OPERATE_EVENT)),
    'provenance retains operate → Impulse → target receiver → Light/Surface winning response');

    const routeStopAfterReach = network.requestNextRouteMove();
    setSlotTime(play, bodyIds, 'transient', 700);
    const routeTurnHome = network.requestNextRouteMove();
    setSlotTime(play, bodyIds, 'transient', 840);
    const routeReturn = network.requestNextRouteMove();
    setSlotTime(play, bodyIds, 'ambient', 640);
    setSlotTime(play, ['drawplayer-mark-i-core-1'], 'transient', 640);
    const returnMiddle = play.presentation.getState(play.world.getEntity('drawplayer-mark-i-core-1'), performance.now());
    check(routeStopAfterReach.accepted && routeTurnHome.accepted && routeReturn.accepted
        && returnMiddle.offsetX > 21 && returnMiddle.offsetX < 27,
    'after operation, the manually requested TURN → RETURN visibly carries Mark II back across the same space');
    setSlotTime(play, bodyIds, 'ambient', 1320);
    setSlotTime(play, ['drawplayer-mark-i-core-1'], 'transient', 1320);
    const returnStop = network.requestNextRouteMove();
    const returnIdle = network.requestNextRouteMove();
    const settled = play.presentation.getState(play.world.getEntity('drawplayer-mark-i-core-1'), performance.now());
    check(returnStop.accepted && returnIdle.accepted && network.routeState.complete
        && network.currentMoveId === 'idle' && closeEnough(settled.offsetX, 0),
    'the explicit saved route completes at home IDLE; no scheduler advances any step');
    check(bodyIds.every((id) => {
        const current = play.world.getEntity(id).position;
        const saved = vignette.entities.find((entity) => entity.id === id).position;
        return current.x === saved.x && current.y === saved.y;
    }), 'the complete visible round trip never masquerades as persistent World locomotion');

    // Interruption stress uses fresh Play sessions so each observation starts
    // from the exact same authored state and no test hides another's result.
    stopPlay(doc); await frame(win); startPlay(doc); await frame(win);
    play = api.playMode; network = play.moveNetwork;
    network.requestMove('approach-console');
    setSlotTime(play, bodyIds, 'ambient', 520);
    setSlotTime(play, ['drawplayer-mark-i-core-1'], 'transient', 520);
    const attention = network.requestMove('attention');
    setSlotTime(play, bodyIds, 'transient', 1080);
    const resume = network.requestMove('walk-forward');
    check(attention.accepted && resume.accepted && resume.quality === 'workable'
        && network.currentMoveId === 'walk-forward',
    'WALK → ATTENTION → explicit resume stays available and deterministic through the existing network');

    stopPlay(doc); await frame(win); startPlay(doc); await frame(win);
    play = api.playMode; network = play.moveNetwork;
    network.requestMove('approach-console');
    setSlotTime(play, bodyIds, 'ambient', 380);
    setSlotTime(play, ['drawplayer-mark-i-core-1'], 'transient', 380);
    const earlyStop = network.requestMove('stop');
    setSlotTime(play, bodyIds, 'ambient', 1320);
    const afterEarlyStop = play.presentation.getState(play.world.getEntity('drawplayer-mark-i-core-1'), performance.now());
    check(earlyStop.accepted && network.currentMoveId === 'stop'
        && closeEnough(afterEarlyStop.offsetX, DRAWPLAYER_APPROACH_DISTANCE),
    'early STOP replaces gait but exposes the honest remaining pressure: the independent travel carrier still finishes');

    stopPlay(doc); await frame(win); startPlay(doc); await frame(win);
    play = api.playMode; network = play.moveNetwork;
    network.requestMove('turn-right');
    setSlotTime(play, bodyIds, 'transient', 400);
    const reverseDuringTurn = network.requestMove('turn-left');
    setSlotTime(play, bodyIds, 'transient', 840);
    const reverseAfterTurn = network.requestMove('turn-left');
    check(!reverseDuringTurn.accepted && reverseDuringTurn.reason === 'invalid-during-active'
        && reverseAfterTurn.accepted && reverseAfterTurn.quality === 'workable',
    'TURN reversal is withheld mid-pivot and becomes explicitly available after the authored exit');

    stopPlay(doc); await frame(win); startPlay(doc); await frame(win);
    play = api.playMode; network = play.moveNetwork;
    network.requestMove('approach-console');
    setSlotTime(play, bodyIds, 'ambient', 500);
    setSlotTime(play, ['drawplayer-mark-i-core-1'], 'transient', 500);
    const prematureReach = network.requestMove('reach');
    const midStepCrouch = network.requestMove('crouch');
    check(!prematureReach.accepted && midStepCrouch.accepted && midStepCrouch.quality === 'rough'
        && play.presentation.getActiveMotion('drawplayer-mark-i-left-upper-leg-1', 'transient')?.clip.id === 'drawplayer-mark-i-crouch-left-upper',
    'REACH-before-ready is rejected while CROUCH-mid-step remains an honest ROUGH latest-request replacement');

    stopPlay(doc); await frame(win); startPlay(doc); await frame(win);
    play = api.playMode; network = play.moveNetwork;
    network.requestMove('approach-console');
    setSlotTime(play, bodyIds, 'ambient', 1320);
    setSlotTime(play, ['drawplayer-mark-i-core-1'], 'transient', 1320);
    network.requestMove('stop');
    setSlotTime(play, bodyIds, 'transient', 700);
    network.requestMove('turn-right');
    setSlotTime(play, bodyIds, 'transient', 840);
    network.requestMove('reach');
    setSlotTime(play, bodyIds, 'transient', 300);
    const interruptedReach = network.requestMove('stop');
    const operationCountBeforeResume = sceneCount(play, DRAWPLAYER_OPERATE_EVENT);
    setSlotTime(play, bodyIds, 'transient', 700);
    const resumedReach = network.requestMove('reach');
    setSlotTime(play, bodyIds, 'transient', 610);
    play.scene.update(performance.now());
    const resumedOperation = play.scene.triggerEvent(DRAWPLAYER_OPERATE_EVENT, { cause: 'resume-test' });
    check(interruptedReach.accepted && operationCountBeforeResume === 0
        && resumedReach.accepted && resumedOperation.fired,
    'interrupting REACH commits no operation; an explicit STOP → REACH → operate resume completes cleanly');
    check([...play.presentation._motion.values()].every((slots) => Object.keys(slots).length <= 2)
        && network.getRecent(99).length <= 24 && play.scene.getRecentEvents(99).length <= 24
        && play.manaic.getRecentImpulses(99).length <= 24,
    'rapid replacement stays bounded to ambient/transient slots and bounded owner histories');

    check(!beforePlay.includes('currentMoveId') && !beforePlay.includes('currentPhase')
        && !beforePlay.includes('routeState') && !beforePlay.includes('sourceEvent')
        && !beforePlay.includes('activePropagation'),
    'route cursor, phase, interruption and target-response runtime never enter authored MapData');
    const oldNetwork = network;
    const oldScene = play.scene;
    const oldManaic = play.manaic;
    stopPlay(doc);
    await frame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
        'STOP restores byte-identical authored vignette truth after traversal, interruption and operation');
    check(oldNetwork.getRecent().length === 0 && oldScene.getRecentEvents().length === 0
        && oldManaic.getRecentImpulses().length === 0,
    'STOP discards every retained movement, Scene and Manaic runtime trace');
    startPlay(doc);
    await frame(win);
    check(api.playMode.moveNetwork.currentMoveId === 'idle'
        && api.playMode.moveNetwork.routeState === null
        && api.playMode.manaic.getRecentImpulses().length === 0,
    'fresh PLAY restarts at authored IDLE with no stale route, operation or interruption state');
    stopPlay(doc);
    await frame(win);

    if (persist) {
        api.loadMap(structuredClone(vignette));
        api.saveToLocalStorage();
        api.select('maintenance-console-1--status');
        window.__drawplayerMaintenanceVignette = { map: vignette, frame: iframe };
    } else {
        api.loadMap(original);
        iframe.remove();
    }
}

run().catch((error) => {
    failures++;
    lines.push(`[FAIL] ${error.stack ?? error.message}`);
}).finally(() => {
    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
});
