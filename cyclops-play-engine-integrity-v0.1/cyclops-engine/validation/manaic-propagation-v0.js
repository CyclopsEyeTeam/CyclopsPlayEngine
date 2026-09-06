import { normalizeManaicDefinition } from '../src/manaic/ManaicDefinition.js?v=propagation-validation-1';
import { serializeWorld } from '../src/content/MapSerializer.js?v=propagation-validation-1';
import { ZiloCyclopsDisplay, ZILO_LOGICAL_DISPLAY } from '../src/zilo/ZiloCyclopsDisplay.js?v=propagation-validation-1';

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

function emitImpact(runtime, id, origin = { x: 240, y: 144 }) {
    runtime.engine?.eventBus?.emit('world:impact', {
        id, type: 'impact', position: { ...origin }, direction: { x: 1, y: 0 },
        magnitude: 1, sourceId: 'propagation-proof', targetId: 'rock-1',
    });
    if (!runtime.engine) runtime.bus.emit('world:impact', {
        id, type: 'impact', position: { ...origin }, direction: { x: 1, y: 0 },
        magnitude: 1, sourceId: 'propagation-proof', targetId: 'rock-1',
    });
    return runtime.manaic.getLastImpulse();
}

function tick(runtime, nowMs) {
    runtime.presentation.update(nowMs);
    runtime.manaic.update(nowMs);
    runtime.light.update(nowMs);
    runtime.particles.update(nowMs);
    runtime.reflection.update(nowMs);
}

function deliveredWorld(record) {
    return record.receivers
        .filter((receiver) => receiver.delivered && receiver.receiverId)
        .map((receiver) => `${receiver.domain}:${receiver.receiverId}`);
}

async function run() {
    const legacy = normalizeManaicDefinition({
        bindings: [{ id: 'b', event: 'world:impact', profileId: 'p' }],
        impulseProfiles: [{ id: 'p', kind: 'impact', radius: 200, magnitudeScale: 1 }],
        particleResponses: [],
    });
    check(legacy.impulseProfiles[0].deliveryMode === 'instant'
        && !Object.hasOwn(legacy.impulseProfiles[0], 'propagationSpeed'),
    'legacy profiles without propagation data remain explicitly instant');

    const priorStorage = localStorage.getItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_KEY);
    const frame = document.createElement('iframe');
    frame.src = '../map.html?validation=manaic-propagation-v0';
    document.body.appendChild(frame);
    await waitForLoad(frame);
    let win = frame.contentWindow;
    let doc = frame.contentDocument;
    let api = win.__cyclopsMap;

    doc.querySelector('[data-manaic-action="enable-impact"]').click();
    change(doc, '[data-manaic-field="radius"]', 260);
    change(doc, '[data-manaic-propagation-field="deliveryMode"]', 'propagating');
    change(doc, '[data-manaic-propagation-field="propagationSpeed"]', 100);
    let profile = api.getWorld().manaicDefinition.impulseProfiles[0];
    check(profile.deliveryMode === 'propagating' && profile.propagationSpeed === 100 && profile.radius === 260,
        'Play Engine extends the existing Manaic profile with real delivery mode and speed authoring');

    const undo = [...doc.querySelectorAll('#map-header button')].find((button) => button.textContent === 'Undo');
    const redo = [...doc.querySelectorAll('#map-header button')].find((button) => button.textContent === 'Redo');
    undo.click();
    check(api.getWorld().manaicDefinition.impulseProfiles[0].propagationSpeed !== 100,
        'normal Map undo restores the prior propagation speed');
    redo.click();
    check(api.getWorld().manaicDefinition.impulseProfiles[0].propagationSpeed === 100,
        'normal Map redo restores authored propagation speed');
    check(doc.querySelectorAll('[data-manaic-propagation-field]').length === 2
        && !doc.querySelector('[data-propagation-asset]') && !doc.querySelector('[data-wave-physics]'),
    'authoring adds delivery timing only, not a second propagation asset or simulator');

    api.setSnap(false);
    placeAtWorld(win, doc, api, 'light', { x: 270, y: 144 });
    placeAtWorld(win, doc, api, 'light', { x: 360, y: 144 });
    placeAtWorld(win, doc, api, 'surface-hearth-stone', { x: 300, y: 144 });
    placeAtWorld(win, doc, api, 'surface-hearth-stone', { x: 400, y: 144 });
    await waitFrames(win);
    enableLight(doc, api, 'light-1');
    enableLight(doc, api, 'light-2');
    enableSurface(doc, api, 'surface-hearth-stone-1', true);
    enableSurface(doc, api, 'surface-hearth-stone-2');
    check(['light-1', 'light-2', 'surface-hearth-stone-1', 'surface-hearth-stone-2']
        .every((id) => api.getWorld().getEntity(id)),
    'ordinary placed entities provide static near/far Light and Surface receivers');

    const saved = api.serializeCurrent();
    check(saved.manaicDefinition.impulseProfiles[0].deliveryMode === 'propagating'
        && saved.manaicDefinition.impulseProfiles[0].propagationSpeed === 100,
    'MapData preserves authored propagation meaning');
    check(!JSON.stringify(saved).includes('currentRadius')
        && !JSON.stringify(saved).includes('deliveredAt')
        && !JSON.stringify(saved).includes('manaic-impulse-'),
    'MapData excludes active wavefront and receiver-delivery runtime state');

    api.saveToLocalStorage();
    frame.contentWindow.location.reload();
    await waitForLoad(frame);
    win = frame.contentWindow;
    doc = frame.contentDocument;
    api = win.__cyclopsMap;
    profile = api.getWorld().manaicDefinition.impulseProfiles[0];
    check(profile.deliveryMode === 'propagating' && profile.propagationSpeed === 100
        && api.manaic.getPropagationInspection().activeCount === 0,
    'save → reload restores the profile but never resumes an authored wavefront');

    let debugFrames = 0;
    const drawDebug = api.renderer.renderManaicDebugOverlay.bind(api.renderer);
    api.renderer.renderManaicDebugOverlay = (state, camera) => {
        if (state?.activeCount > 0) debugFrames++;
        return drawDebug(state, camera);
    };
    api.select('rock-1');
    doc.querySelector('[data-manaic-action="preview"]').click();
    await waitFrames(win, 3);
    check(debugFrames > 0 && /wave/.test(doc.querySelector('.cyclops-map-manaic-panel .cyclops-map-particle-panel__status').textContent),
        'Play Engine debug rendering and inspection expose the invisible wavefront without authored content');
    api.manaic.reset();

    const authoredBeforePlay = JSON.stringify(api.serializeCurrent());
    doc.querySelector('.cyclops-map-btn--play').click();
    await waitFrames(win, 2);
    const play = api.playMode;
    play.loop.stop();
    let sourceEvents = 0;
    play.engine.eventBus.on('world:impact', () => { sourceEvents++; });
    const record = emitImpact(play, 'propagation-source-1');
    const start = record.impulse.createdAt;
    let inspection = play.manaic.getPropagationInspection(start);
    check(sourceEvents === 1 && record.propagating && inspection.activeCount === 1
        && record.impulse.sourceEvent.id === 'propagation-source-1',
    'the source event remains immediate while it creates one long-lived propagating Impulse');
    check(record.receivers.find((receiver) => receiver.domain === 'particles')?.delivered
        && record.receivers.filter((receiver) => receiver.receiverId).every((receiver) => !receiver.delivered),
    'the distance-zero Particle receiver arrives immediately while world receivers remain pending');
    check(inspection.active[0].currentRadius === 0
        && inspection.active[0].pendingCount === 4
        && inspection.active[0].receivers.every((receiver) => Number.isFinite(receiver.distance)),
    'structured inspection exposes current wavefront, pending receivers, and snapshotted arrival distance');

    const deliveredBeforeReflection = record.receivers.filter((receiver) => receiver.delivered).length;
    play.reflection.update(start + 1000);
    check(record.receivers.filter((receiver) => receiver.delivered).length === deliveredBeforeReflection,
        'Reflection observes current world state without advancing or replaying propagation');

    tick(play, start + 299);
    check(!play.light.getManaicResponseProvenance('light-1', start + 299),
        'a receiver does not become Present before its deterministic arrival time');
    tick(play, start + 300);
    check(play.light.getManaicResponseProvenance('light-1', start + 300)
        && !play.reflection.getSurfaceResponseProvenance('surface-hearth-stone-1', start + 300),
    'the near Light arrives before the more distant Surface and far receivers');
    tick(play, start + 650);
    const nearSurface = play.reflection.getSurfaceResponseProvenance('surface-hearth-stone-1', start + 650);
    check(nearSurface && !play.light.getManaicResponseProvenance('light-2', start + 650),
        'ordered arrival makes the near Surface Present while the far Light remains pending');
    const deliveredAfterNear = record.receivers.filter((receiver) => receiver.delivered).length;
    tick(play, start + 700);
    check(record.receivers.filter((receiver) => receiver.delivered).length === deliveredAfterNear
        && play.light.getInfluenceInspection('light-1', start + 700).contributions.length === 1,
    'each receiver is delivered at most once for one propagating Impulse');
    const nearLightReceiver = record.receivers.find((receiver) => receiver.receiverId === 'light-1');
    const nearSurfaceReceiver = record.receivers.find((receiver) => receiver.receiverId === 'surface-hearth-stone-1');
    check(Math.abs(nearLightReceiver.localStrength - (1 - 30 / 260)) < 0.0001
        && Math.abs(nearSurfaceReceiver.localStrength - (1 - 60 / 260)) < 0.0001,
    'delivered strength retains Manaic V0 linear distance falloff independently of arrival time');

    play.world.removeEntity('light-2');
    play.world.getEntity('surface-hearth-stone-2').components.manaicSurfaceResponse.peakContribution = 0.1;
    tick(play, start + 1700);
    const missingLight = record.receivers.find((receiver) => receiver.receiverId === 'light-2');
    const liveSurface = record.receivers.find((receiver) => receiver.receiverId === 'surface-hearth-stone-2');
    check(missingLight.delivered && !missingLight.accepted && missingLight.reason === 'receiver-missing-at-arrival',
        'a snapshotted receiver deleted before arrival is skipped safely');
    check(liveSurface.accepted
        && play.reflection.getSurfaceResponseProvenance('surface-hearth-stone-2', start + 1700)?.responses[0].peakContribution === 0.1,
    'response meaning is resolved from the receiver’s current valid configuration at arrival');
    check(play.reflection.getReflectionProvenance('surface-hearth-stone-1').length > 0,
        'Reflection shows the current ordered Surface result through its existing render descriptor');

    // Independent travelling Impulses use independent contribution identities;
    // the receiver domains, not Manaic, resolve the overlap.
    play.manaic.reset();
    play.light.reset();
    play.reflection.reset();
    play.particles.reset();
    const waveA = emitImpact(play, 'overlap-a');
    const waveB = emitImpact(play, 'overlap-b');
    const overlapAt = Math.max(waveA.impulse.createdAt, waveB.impulse.createdAt) + 700;
    tick(play, overlapAt);
    const lightOverlap = play.light.getInfluenceInspection('light-1', overlapAt);
    const surfaceOverlap = play.reflection.getSurfaceInfluenceInspection('surface-hearth-stone-1', overlapAt);
    check(play.manaic.getPropagationInspection(overlapAt).activeCount === 2
        && waveA.impulse.id !== waveB.impulse.id,
    'multiple propagating Impulses coexist as bounded independent runtime instances');
    check(lightOverlap.contributions.length === 2 && surfaceOverlap.contributions.length === 2,
        'overlapping Light and Surface responses resolve through Influence inside their owning domains');
    const particleBudget = play.particles.getBudget();
    check(particleBudget.activeEmitters >= 2 && particleBudget.activeParticles <= particleBudget.capacity,
        'overlapping Particle responses remain inside the existing Particle-owned budget');

    // Speed changes arrival only: two otherwise identical waves deliver the
    // same strength once each is advanced to the same receiver distance.
    play.manaic.reset();
    play.light.reset();
    const slowDefinition = structuredClone(play.world.manaicDefinition);
    slowDefinition.impulseProfiles[0].propagationSpeed = 50;
    play.manaic.setDefinition(slowDefinition);
    const slow = emitImpact(play, 'speed-slow');
    const fastDefinition = structuredClone(slowDefinition);
    fastDefinition.impulseProfiles[0].propagationSpeed = 200;
    play.manaic.setDefinition(fastDefinition);
    const fast = emitImpact(play, 'speed-fast');
    play.manaic.update(slow.impulse.createdAt + 601);
    play.manaic.update(fast.impulse.createdAt + 151);
    const slowStrength = slow.receivers.find((receiver) => receiver.receiverId === 'light-1').localStrength;
    const fastStrength = fast.receivers.find((receiver) => receiver.receiverId === 'light-1').localStrength;
    check(slowStrength === fastStrength && slowStrength > 0,
        'propagation speed changes arrival timing without changing delivered strength');

    play.manaic.setDefinition(play.world.manaicDefinition);
    play.manaic.reset();
    let overflowSourceCount = 0;
    play.engine.eventBus.on('world:impact', () => { overflowSourceCount++; });
    let dropped = null;
    for (let i = 0; i < 17; i++) dropped = emitImpact(play, `overflow-${i}`);
    const budget = play.manaic.getPropagationInspection();
    check(budget.activeCount === 16 && budget.maxActive === 16 && budget.droppedCount === 1
        && dropped.dropped && dropped.reason === 'active-propagation-budget',
    'the global active-wave bound uses deterministic drop-new degradation');
    check(overflowSourceCount === 17,
        'propagation overflow does not alter the truth or delivery of source events');
    const latestStart = play.manaic.getRecentImpulses().filter((entry) => entry.propagating).at(-1)?.impulse.createdAt ?? performance.now();
    play.manaic.update(latestStart + 3000);
    check(play.manaic.getPropagationInspection(latestStart + 3000).activeCount === 0,
        'completed wavefronts and their reached state are removed at maximum radius');

    emitImpact(play, 'pending-at-stop');
    const stoppedManaic = play.manaic;
    const stoppedLight = play.light;
    doc.querySelector('.cyclops-map-btn--stop').click();
    await waitFrames(win, 2);
    stoppedManaic.update(performance.now() + 10000);
    check(stoppedManaic.getPropagationInspection().activeCount === 0
        && !stoppedLight.getManaicResponseProvenance('light-1')
        && JSON.stringify(api.serializeCurrent()) === authoredBeforePlay,
    'STOP destroys pending waves, prevents late arrivals, and preserves byte-identical authored state');

    // Same serialized profile and receiver geometry through both shipping
    // paths must produce the same ordered arrival set.
    doc.querySelector('.cyclops-map-btn--play').click();
    await waitFrames(win, 2);
    const playParity = api.playMode;
    playParity.loop.stop();
    const playRecord = emitImpact(playParity, 'play-parity');
    tick(playParity, playRecord.impulse.createdAt + 700);

    const ziloCanvas = document.createElement('canvas');
    ziloCanvas.width = ZILO_LOGICAL_DISPLAY.width;
    ziloCanvas.height = ZILO_LOGICAL_DISPLAY.height;
    document.body.appendChild(ziloCanvas);
    const zilo = new ZiloCyclopsDisplay(ziloCanvas);
    zilo.loadAuthoredMapData(saved);
    zilo.start();
    zilo.loop.stop();
    const ziloRecord = emitImpact(zilo, 'zilo-parity');
    tick(zilo, ziloRecord.impulse.createdAt + 700);
    check(ziloRecord.impulse.deliveryMode === playRecord.impulse.deliveryMode
        && ziloRecord.impulse.propagationSpeed === playRecord.impulse.propagationSpeed
        && deliveredWorld(ziloRecord).join('|') === deliveredWorld(playRecord).join('|'),
    'Play Engine and ZiloPlayer derive matching arrival ordering from the same MapData');
    check(ziloCanvas.width === 987 && ziloCanvas.height === 610
        && !JSON.stringify(serializeWorld(zilo.world)).includes('currentRadius'),
    'Zilo keeps its authored logical display and carries no debug/runtime wave state in interchange');
    zilo.stop();
    doc.querySelector('.cyclops-map-btn--stop').click();
    check(zilo.manaic.getPropagationInspection().activeCount === 0
        && JSON.stringify(api.serializeCurrent()) === authoredBeforePlay,
    'both playback paths cleanly stop without modifying authored propagation rules');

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
