import { serializeWorld } from '../src/content/MapSerializer.js?v=movement-source-validation-1';
import { ZiloCyclopsDisplay, ZILO_LOGICAL_DISPLAY } from '../src/zilo/ZiloCyclopsDisplay.js?v=movement-source-validation-1';

const resultEl = document.getElementById('result');
const lines = [];
let checks = 0;
let failures = 0;
const check = (condition, message) => {
    checks++;
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
};

const STORAGE_KEY = 'cyclops:games/default/maps/main';
const waitForLoad = (frame) => new Promise((resolve, reject) => {
    frame.addEventListener('load', resolve, { once: true });
    setTimeout(() => reject(new Error(`${frame.src} did not load`)), 5000);
});
const waitFrames = async (win, count = 2) => {
    for (let i = 0; i < count; i++) await new Promise((resolve) => win.requestAnimationFrame(resolve));
};

function change(doc, selector, value) {
    const control = doc.querySelector(selector);
    if (!control) throw new Error(`Missing authoring control ${selector}`);
    control.value = String(value);
    control.dispatchEvent(new Event('change', { bubbles: true }));
    control.blur();
}

function toggle(doc, selector, checked) {
    const control = doc.querySelector(selector);
    if (!control) throw new Error(`Missing authoring control ${selector}`);
    control.checked = checked;
    control.dispatchEvent(new Event('change', { bubbles: true }));
    control.blur();
}

function placeAtWorld(win, doc, api, definitionId, position) {
    api.setTool('place');
    api.setPlaceDefinitionId(definitionId);
    const canvas = doc.getElementById('map-canvas');
    const screen = api.camera.worldToScreen(position.x, position.y);
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new win.MouseEvent('mousedown', { clientX: rect.left + screen.x, clientY: rect.top + screen.y, button: 0, bubbles: true }));
    win.dispatchEvent(new win.MouseEvent('mouseup', { clientX: rect.left + screen.x, clientY: rect.top + screen.y, button: 0, bubbles: true }));
}

function enableLight(doc, api, id) {
    api.select(id);
    toggle(doc, '[data-manaic-light-field="enabled"]', true);
    change(doc, '[data-manaic-light-field="intensityScale"]', 0.5);
    change(doc, '[data-manaic-light-field="durationMs"]', 5000);
}

function enableSurface(doc, api, id, planar = false) {
    api.select(id);
    change(doc, '[data-surface-field="reflectivity"]', 0.2);
    if (planar) toggle(doc, '[data-surface-field="planarReflection"]', true);
    toggle(doc, '[data-manaic-surface-field="enabled"]', true);
    change(doc, '[data-manaic-surface-field="peakContribution"]', 0.5);
    change(doc, '[data-manaic-surface-field="durationMs"]', 5000);
}

function clickWorld(win, doc, runtime, position) {
    const canvas = doc.getElementById('map-canvas');
    const screen = runtime.camera.worldToScreen(position.x, position.y);
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new win.MouseEvent('mousedown', {
        clientX: rect.left + screen.x,
        clientY: rect.top + screen.y,
        button: 0,
        bubbles: true,
    }));
}

function advanceMovement(runtime, maxSteps = 300) {
    for (let i = 0; i < maxSteps; i++) {
        runtime.engine.update(1 / 60);
        if (!runtime.engine.movementSystem.isMoving(runtime.player)) break;
    }
    return runtime.engine.movementSystem.getLastCommit();
}

function tickExpression(runtime, nowMs) {
    runtime.presentation.update(nowMs);
    runtime.manaic.update(nowMs);
    runtime.light.update(nowMs);
    runtime.particles.update(nowMs);
    runtime.reflection.update(nowMs);
}

async function run() {
    const priorStorage = localStorage.getItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_KEY);
    const frame = document.createElement('iframe');
    frame.src = '../map.html?validation=movement-source-v0';
    document.body.appendChild(frame);
    await waitForLoad(frame);
    let win = frame.contentWindow;
    let doc = frame.contentDocument;
    let api = win.__cyclopsMap;

    doc.querySelector('[data-manaic-action="enable-impact"]').click();
    change(doc, '[data-manaic-source-field="sourceEvent"]', 'movement:committed');
    change(doc, '[data-manaic-field="radius"]', 260);
    change(doc, '[data-manaic-field="magnitudeScale"]', 0.7);
    change(doc, '[data-manaic-propagation-field="deliveryMode"]', 'propagating');
    change(doc, '[data-manaic-propagation-field="propagationSpeed"]', 100);
    const definition = api.getWorld().manaicDefinition;
    check(definition.bindings[0].event === 'movement:committed'
        && definition.impulseProfiles[0].magnitudeScale === 0.7
        && definition.impulseProfiles[0].deliveryMode === 'propagating',
    'Map authors an optional movement-commit binding through the existing Manaic profile');
    check(doc.querySelectorAll('[data-manaic-source-field]').length === 1
        && !doc.querySelector('[data-movement-particle-field]')
        && !doc.querySelector('[data-movement-light-field]'),
    'movement authoring gains no Particle, Light, Surface, Audio, or camera effect fields');

    const undo = [...doc.querySelectorAll('#map-header button')].find((button) => button.textContent === 'Undo');
    const redo = [...doc.querySelectorAll('#map-header button')].find((button) => button.textContent === 'Redo');
    undo.click();
    check(api.getWorld().manaicDefinition.impulseProfiles[0].propagationSpeed !== 100,
        'normal Map undo restores the prior movement-bound profile speed');
    redo.click();
    check(api.getWorld().manaicDefinition.impulseProfiles[0].propagationSpeed === 100,
        'normal Map redo restores the movement-bound profile speed');

    const finalPosition = { x: 176, y: 240 };
    api.setSnap(false);
    placeAtWorld(win, doc, api, 'light', { x: 206, y: 240 });
    placeAtWorld(win, doc, api, 'light', { x: 296, y: 240 });
    placeAtWorld(win, doc, api, 'surface-polished-metal', { x: 236, y: 240 });
    placeAtWorld(win, doc, api, 'surface-polished-metal', { x: 304, y: 240 });
    await waitFrames(win, 2);
    enableLight(doc, api, 'light-1');
    enableLight(doc, api, 'light-2');
    enableSurface(doc, api, 'surface-polished-metal-1', true);
    enableSurface(doc, api, 'surface-polished-metal-2');

    const saved = api.serializeCurrent();
    check(saved.manaicDefinition.bindings[0].event === 'movement:committed'
        && saved.entities.filter((entry) => entry.params?.manaicLightResponse?.enabled).length === 2
        && saved.entities.filter((entry) => entry.params?.manaicSurfaceResponse?.enabled).length === 2,
    'MapData saves the source binding and independent receiver capabilities');
    check(!JSON.stringify(saved).includes('movement-commit-')
        && !JSON.stringify(saved).includes('manaic-impulse-')
        && !JSON.stringify(saved).includes('committedAt'),
    'MapData saves authoring but no past movement commit, Impulse, or runtime timestamp');

    api.saveToLocalStorage();
    frame.contentWindow.location.reload();
    await waitForLoad(frame);
    win = frame.contentWindow;
    doc = frame.contentDocument;
    api = win.__cyclopsMap;
    check(api.getWorld().manaicDefinition.bindings[0].event === 'movement:committed'
        && api.getWorld().manaicDefinition.impulseProfiles[0].propagationSpeed === 100,
    'save → reload preserves the real movement→event→Manaic profile relationship');

    const authoredBeforePlay = JSON.stringify(api.serializeCurrent());
    doc.querySelector('.cyclops-map-btn--play').click();
    await waitFrames(win, 2);
    const play = api.playMode;
    play.loop.stop();
    const startPosition = { ...play.player.position };

    // Movement truth remains useful with no matching Manaic source binding.
    const noMovementBinding = structuredClone(play.world.manaicDefinition);
    noMovementBinding.bindings[0].event = 'world:impact';
    play.manaic.setDefinition(noMovementBinding);
    play.engine.intentSystem.setIntent(play.player.id, { type: 'move', position: { x: 144, y: 240 } });
    const unboundCommit = advanceMovement(play);
    const unboundDistanceToTarget = Math.hypot(play.player.position.x - 144, play.player.position.y - 240);
    check(unboundCommit?.movementId === 'direct-move'
        && play.player.position.x > startPosition.x
        && unboundDistanceToTarget <= 2
        && !play.engine.movementSystem.isMoving(play.player)
        && !play.manaic.getLastImpulse(),
    'real direct movement commits normally when no Manaic binding consumes its event');

    play.manaic.setDefinition(play.world.manaicDefinition);
    play.manaic.reset();
    let commitEvents = 0;
    let committedPayload = null;
    play.engine.eventBus.on('movement:committed', (event) => { commitEvents++; committedPayload = event; });

    // A raw input may create Intent, but no semantic event/Impulse exists
    // until simulation establishes a successful movement commit.
    clickWorld(win, doc, play, finalPosition);
    check(play.engine.intentSystem.getIntent(play.player.id)?.type === 'move'
        && commitEvents === 0 && !play.manaic.getLastImpulse(),
    'raw player input and Intent alone do not create a false movement Impulse');
    play.engine.intentSystem.setIntent(play.player.id, { type: 'cancel' });
    play.engine.update(1 / 60);
    play.engine.intentSystem.setIntent(play.player.id, { type: 'move', position: { ...play.player.position } });
    play.engine.update(1 / 60);
    check(commitEvents === 0 && !play.manaic.getLastImpulse(),
        'zero-distance/uncommitted movement publishes no semantic commit');

    // Real Play input → Intent → Movement → commit → EventBus → Manaic.
    clickWorld(win, doc, play, finalPosition);
    const movementCommit = advanceMovement(play);
    const record = play.manaic.getLastImpulse();
    check(commitEvents === 1 && movementCommit?.id === committedPayload?.id
        && movementCommit.position.x === play.player.position.x
        && movementCommit.position.y === play.player.position.y,
    'successful direct movement publishes exactly one semantic commit at movement-owned completion');
    check(record?.impulse.sourceEvent.event === 'movement:committed'
        && record.impulse.sourceEvent.id === movementCommit.id
        && record.impulse.sourceEvent.movementId === 'direct-move'
        && record.impulse.sourceEvent.committedAt === movementCommit.committedAt,
    'the optional Manaic binding translates that real commit with complete source provenance');
    check(record.impulse.origin.x === play.player.position.x
        && record.impulse.origin.y === play.player.position.y,
    'Impulse origin is the moving actor’s current authoritative World position at commit');
    check(record.impulse.magnitude === 0.7 && committedPayload.magnitude === 1,
        'the bound authored profile supplies expressive strength without a velocity formula');
    check(record.receivers.find((receiver) => receiver.domain === 'particles')?.delivered
        && record.receivers.filter((receiver) => receiver.receiverId).every((receiver) => !receiver.delivered),
    'one movement commit begins a propagating response while world receivers remain pending');

    const start = record.impulse.createdAt;
    tickExpression(play, start + 650);
    check(play.light.getManaicResponseProvenance('light-1', start + 650)
        && play.reflection.getSurfaceResponseProvenance('surface-polished-metal-1', start + 650)
        && !play.light.getManaicResponseProvenance('light-2', start + 650),
    'the movement-driven wave reaches near independent Light/Surface receivers before far ones');
    tickExpression(play, start + 1400);
    check(play.light.getManaicResponseProvenance('light-2', start + 1400)
        && play.reflection.getSurfaceResponseProvenance('surface-polished-metal-2', start + 1400)
        && play.particles.getBudget().activeParticles > 0,
    'one real movement commit drives Particle, Light, and Surface owners without direct Move effects');
    check(play.reflection.getReflectionProvenance('surface-polished-metal-1').length > 0,
        'Reflection observes the live movement-driven world result with no movement-specific path');
    const responsePath = play.manaic.getResponseProvenance(record.impulse.id);
    check(responsePath.every((entry) => entry.sourceEvent.id === movementCommit.id
        && entry.sourceEvent.bindingId === play.world.manaicDefinition.bindings[0].id
        && entry.path.includes('movement:committed')),
    'response provenance traces through Impulse and binding to the real movement commit');

    // A broken response remains downstream of movement truth.
    play.manaic.reset();
    play.light.reset();
    const brokenParticle = structuredClone(play.world.manaicDefinition);
    brokenParticle.particleResponses[0].definitionId = 'missing-movement-response';
    play.manaic.setDefinition(brokenParticle);
    const nextPosition = { x: 192, y: 240 };
    play.engine.intentSystem.setIntent(play.player.id, { type: 'move', position: nextPosition });
    const secondCommit = advanceMovement(play);
    const failureRecord = play.manaic.getLastImpulse();
    tickExpression(play, failureRecord.impulse.createdAt + 350);
    check(secondCommit?.position.x === nextPosition.x
        && failureRecord.receivers.some((receiver) => receiver.domain === 'particles' && !receiver.accepted)
        && failureRecord.receivers.some((receiver) => receiver.domain === 'light' && receiver.accepted),
    'Particle failure cannot undo movement truth or block an independent Light response');

    const playPositionBeforeStop = { ...play.player.position };
    doc.querySelector('.cyclops-map-btn--stop').click();
    await waitFrames(win, 2);
    check(playPositionBeforeStop.x !== startPosition.x
        && !api.playMode.active
        && JSON.stringify(api.serializeCurrent()) === authoredBeforePlay,
    'Play STOP discards movement/propagation/response runtime through normal session ownership');

    const ziloCanvas = document.createElement('canvas');
    ziloCanvas.width = ZILO_LOGICAL_DISPLAY.width;
    ziloCanvas.height = ZILO_LOGICAL_DISPLAY.height;
    document.body.appendChild(ziloCanvas);
    const zilo = new ZiloCyclopsDisplay(ziloCanvas);
    zilo.loadAuthoredMapData(saved);
    const ziloAuthored = JSON.stringify(serializeWorld(zilo.world));
    zilo.start();
    zilo.loop.stop();
    zilo.requestMove(finalPosition);
    const ziloCommit = advanceMovement(zilo);
    const ziloRecord = zilo.manaic.getLastImpulse();
    tickExpression(zilo, ziloRecord.impulse.createdAt + 650);
    check(ziloCommit?.movementId === movementCommit.movementId
        && ziloRecord.impulse.magnitude === record.impulse.magnitude
        && ziloRecord.impulse.origin.x === record.impulse.origin.x
        && ziloRecord.receivers.filter((receiver) => receiver.delivered && receiver.receiverId).map((receiver) => receiver.receiverId).join('|')
            === record.receivers.filter((receiver) => receiver.deliveredAt <= start + 650 && receiver.receiverId).map((receiver) => receiver.receiverId).join('|'),
    'ZiloPlayer executes matching movement-driven Manaic arrival from the same authored content');
    check(ziloCanvas.width === 987 && ziloCanvas.height === 610 && zilo.engine?.movementSystem,
        'Zilo keeps its logical display and reuses the real Engine movement owner for authored Map playback');
    zilo.stop();
    check(JSON.stringify(serializeWorld(zilo.world)) === ziloAuthored
        && !zilo.manaic.getLastImpulse()
        && zilo.engine.movementSystem.getLastCommit() === null,
    'Zilo Stop rebuilds authored World truth and clears movement, propagation, and response state');

    if (priorStorage == null) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, priorStorage);
}

run().catch((error) => {
    failures++;
    lines.push(`[ERROR] ${error.stack ?? error.message}`);
}).finally(() => {
    lines.push(`Checks: ${checks}`);
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.checks = String(checks);
    document.documentElement.dataset.failures = String(failures);
});
