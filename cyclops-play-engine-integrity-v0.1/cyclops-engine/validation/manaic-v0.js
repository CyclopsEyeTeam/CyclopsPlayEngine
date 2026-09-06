import { ZiloCyclopsDisplay, ZILO_LOGICAL_DISPLAY } from '../src/zilo/ZiloCyclopsDisplay.js?v=influence-validation-4';
import { serializeWorld } from '../src/content/MapSerializer.js?v=surface-response-v0-1';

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
    for (let i = 0; i < count; i++) await new Promise((resolve) => {
        let settled = false;
        const finish = () => { if (!settled) { settled = true; resolve(); } };
        win.requestAnimationFrame(finish);
        win.setTimeout(finish, 50);
    });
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
    canvas.dispatchEvent(new win.MouseEvent('mousedown', {
        clientX: rect.left + screen.x,
        clientY: rect.top + screen.y,
        button: 0,
        bubbles: true,
    }));
    win.dispatchEvent(new win.MouseEvent('mouseup', {
        clientX: rect.left + screen.x,
        clientY: rect.top + screen.y,
        button: 0,
        bubbles: true,
    }));
}

function enableLightResponse(doc, api, entityId, { strength = null, durationMs = null } = {}) {
    api.select(entityId);
    toggle(doc, '[data-manaic-light-field="enabled"]', true);
    if (strength != null) change(doc, '[data-manaic-light-field="intensityScale"]', strength);
    if (durationMs != null) change(doc, '[data-manaic-light-field="durationMs"]', durationMs);
}

function triggerMine(play) {
    const rock = play.world.getEntity('rock-1');
    rock.state = 'AVAILABLE';
    play.player.position.x = rock.position.x - 30;
    play.player.position.y = rock.position.y;
    play.engine.intentSystem.setIntent(play.player.id, {
        type: 'interact',
        targetId: rock.id,
        interactionId: 'mine',
    });
    play.engine.update(3);
    return rock;
}

function renderRuntime(runtime, nowMs) {
    runtime.presentation.update(nowMs);
    runtime.light.update(nowMs);
    runtime.particles.update(nowMs);
    runtime.reflection.update(nowMs);
    runtime.scene?.update(nowMs);
    runtime.renderer.renderFrame({
        world: runtime.world,
        camera: runtime.camera,
        activeTarget: null,
        presentationSystem: runtime.presentation,
        lightSystem: runtime.light,
        particleSystem: runtime.particles,
        reflectionSystem: runtime.reflection,
        nowMs,
    });
}

async function run() {
    const priorStorage = localStorage.getItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_KEY);

    const mapFrame = document.createElement('iframe');
    mapFrame.src = '../map.html?validation=manaic-v0';
    document.body.appendChild(mapFrame);
    await waitForLoad(mapFrame);

    let win = mapFrame.contentWindow;
    let doc = mapFrame.contentDocument;
    let api = win.__cyclopsMap;
    const original = api.serializeCurrent();

    doc.querySelector('[data-manaic-action="enable-impact"]').click();
    let definition = api.getWorld().manaicDefinition;
    check(definition?.bindings[0]?.event === 'world:impact'
        && definition.impulseProfiles[0]?.kind === 'impact'
        && definition.particleResponses[0]?.definitionId === 'spell-discharge',
    'Play Engine authors one optional impact binding, one Impulse profile, and one Particle response');

    change(doc, '[data-manaic-field="radius"]', 260);
    change(doc, '[data-manaic-field="magnitudeScale"]', 1);
    change(doc, '[data-manaic-field="speedScale"]', 1.25);
    definition = api.getWorld().manaicDefinition;
    check(definition.impulseProfiles[0].radius === 260
        && definition.impulseProfiles[0].magnitudeScale === 1
        && definition.particleResponses[0].speedScale === 1.25,
    'the small authoring surface commits only real profile and Particle response semantics');
    check(doc.querySelectorAll('[data-manaic-field]').length === 5
        && !doc.querySelector('[data-manaic-field="duration"]')
        && !doc.querySelector('[data-manaic-field="reflection"]'),
    'the authoring panel does not invent Impulse duration or a Manaic-to-Reflection control');

    const undo = [...doc.querySelectorAll('#map-header button')].find((button) => button.textContent === 'Undo');
    const redo = [...doc.querySelectorAll('#map-header button')].find((button) => button.textContent === 'Redo');
    undo.click();
    check(api.getWorld().manaicDefinition.particleResponses[0].speedScale !== 1.25,
        'normal Map undo restores the previous Manaic rule document');
    redo.click();
    check(api.getWorld().manaicDefinition.particleResponses[0].speedScale === 1.25,
        'normal Map redo restores the authored Manaic rule document');

    api.setSnap(false);
    placeAtWorld(win, doc, api, 'light', { x: 272, y: 144 });
    placeAtWorld(win, doc, api, 'light', { x: 304, y: 176 });
    placeAtWorld(win, doc, api, 'light', { x: 520, y: 280 });
    placeAtWorld(win, doc, api, 'light', { x: 272, y: 176 });
    await waitFrames(win);
    check(['light-1', 'light-2', 'light-3', 'light-4'].every((id) => api.getWorld().getEntity(id)?.components.light),
        'Point Lights are placed through the ordinary Map entity path');

    enableLightResponse(doc, api, 'light-1', { strength: 0.8, durationMs: 600 });
    undo.click();
    check(api.getWorld().getEntity('light-1').components.manaicLightResponse.durationMs !== 600,
        'normal Map undo applies to a Light-owned response property');
    redo.click();
    check(api.getWorld().getEntity('light-1').components.manaicLightResponse.durationMs === 600,
        'normal Map redo restores the Light-owned response property');
    enableLightResponse(doc, api, 'light-2', { strength: 0.55, durationMs: 600 });
    enableLightResponse(doc, api, 'light-3');
    api.select('light-4');
    check(api.getWorld().getEntity('light-4').components.manaicLightResponse.enabled === false
        && doc.querySelectorAll('[data-manaic-light-field]').length === 3,
    'Light response participation is explicit and exposes only enable, strength, and lifetime');

    placeAtWorld(win, doc, api, 'surface-dark-mirror', { x: 240, y: 260 });
    await waitFrames(win);
    api.select('surface-dark-mirror-1');
    toggle(doc, '[data-surface-field="planarReflection"]', true);
    check(api.getWorld().getEntity('surface-dark-mirror-1')?.components.surface.planarReflection === true,
        'an ordinary authored Surface is present to observe the current-world result');

    const saved = api.serializeCurrent();
    const savedLight = saved.entities.find((entry) => entry.id === 'light-1');
    check(saved.manaicDefinition.impulseProfiles[0].radius === 260
        && savedLight.params.manaicLightResponse.enabled === true
        && savedLight.params.manaicLightResponse.durationMs === 600,
    'MapData saves authored Manaic rules and explicit Light response capability');
    check(!JSON.stringify(saved).includes('manaic-impulse-')
        && !JSON.stringify(saved).includes('runtimeSpeedMultiplier')
        && !JSON.stringify(saved).includes('startedAt'),
    'MapData excludes Impulses, Particle runtime modulation, and active Light response state');

    api.saveToLocalStorage();
    mapFrame.contentWindow.location.reload();
    await waitForLoad(mapFrame);
    win = mapFrame.contentWindow;
    doc = mapFrame.contentDocument;
    api = win.__cyclopsMap;
    check(api.getWorld().manaicDefinition?.particleResponses[0]?.speedScale === 1.25
        && api.getWorld().getEntity('light-1')?.components.manaicLightResponse.durationMs === 600
        && api.getWorld().getEntity('surface-dark-mirror-1')?.components.surface.planarReflection === true,
    'save → page reload restores orchestration, response capability, and independent Surface state');

    api.select('rock-1');
    doc.querySelector('[data-manaic-action="preview"]').click();
    const preview = api.manaic.getLastImpulse();
    const previewLights = preview.receivers.filter((receiver) => receiver.domain === 'light' && receiver.accepted);
    check(preview.impulse.preview === true
        && preview.impulse.sourceEvent.event === 'manaic:preview'
        && api.observation.getRecent(4).some((entry) => entry.type === 'manaic.preview'),
    'authoring preview creates a labelled preview Impulse without faking a world ImpactEvent');
    check(preview.receivers.some((receiver) => receiver.domain === 'particles' && receiver.accepted)
        && previewLights.some((receiver) => receiver.receiverId === 'light-1')
        && previewLights.some((receiver) => receiver.receiverId === 'light-2'),
    'preview routes one Impulse to independent Particle and opted-in Light owners');
    check(!previewLights.some((receiver) => receiver.receiverId === 'light-3')
        && !previewLights.some((receiver) => receiver.receiverId === 'light-4'),
    'the real World radius query excludes a far enabled Light and a nearby non-participant');
    check(previewLights.find((receiver) => receiver.receiverId === 'light-1').localStrength
        > previewLights.find((receiver) => receiver.receiverId === 'light-2').localStrength,
    'receiver provenance exposes the specified linear distance attenuation');

    const authoredBeforePlay = JSON.stringify(api.serializeCurrent());
    doc.querySelector('.cyclops-map-btn--play').click();
    await waitFrames(win, 2);
    const play = api.playMode;
    play.loop.stop();
    let worldImpactCount = 0;
    let lastWorldImpact = null;
    play.engine.eventBus.on('world:impact', (event) => { worldImpactCount++; lastWorldImpact = event; });
    triggerMine(play);
    const record = play.manaic.getLastImpulse();
    check(worldImpactCount === 1 && lastWorldImpact?.interactionId === 'mine'
        && lastWorldImpact.position.x === play.world.getEntity('rock-1').position.x,
    'the real Mine action emits one semantic world ImpactEvent independently of Manaic');
    check(record?.impulse.kind === 'impact'
        && record.impulse.sourceEvent.sourceId === play.player.id
        && record.impulse.sourceEvent.targetId === 'rock-1'
        && Math.abs(Math.hypot(record.impulse.direction.x, record.impulse.direction.y) - 1) < 0.0001
        && record.impulse.magnitude === 0.7
        && record.impulse.radius === 182,
    'Manaic derives the complete small Impulse state from that real event and authored profile');

    const lightReceivers = record.receivers.filter((receiver) => receiver.domain === 'light' && receiver.accepted);
    const particleReceiver = record.receivers.find((receiver) => receiver.domain === 'particles');
    check(particleReceiver?.accepted && lightReceivers.length === 2
        && !record.receivers.some((receiver) => receiver.domain === 'reflection'),
    'one Impulse drives two independent response domains with no direct Manaic→Reflection path');
    check(lightReceivers[0].localStrength > lightReceivers[1].localStrength
        && record.candidateCount > lightReceivers.length
        && record.queryMs >= 0,
    'routing uses current World relationships and reports receiver strength and query cost');

    const particleProvenance = play.particles.getEmitterProvenance()
        .find((entry) => entry.manaicProvenance?.impulse?.id === record.impulse.id);
    const expectedMultiplier = 1 + record.impulse.magnitude * 1.25;
    check(particleProvenance?.manaicProvenance.authoredDefinitionId === 'spell-discharge'
        && Math.abs(particleProvenance.manaicProvenance.runtimeSpeedMultiplier - expectedMultiplier) < 0.0001
        && particleProvenance.definition.speed[0] === 90 * expectedMultiplier,
    'ParticleSystem applies supported speed modulation only to the temporary runtime instance');
    check(Math.abs(particleProvenance.manaicProvenance.runtimeDirectionDeg) < 0.0001
        && Math.abs((particleProvenance.definition.angleDeg[0] + particleProvenance.definition.angleDeg[1]) / 2) < 0.0001,
    'ParticleSystem preserves authored spread while aligning its runtime centre to Impulse direction');

    // The Play runtime lives in the embedded Map document. Use its monotonic
    // clock: a parent validation page and iframe may have different time
    // origins, and background tabs may be frame-throttled.
    const nowMs = win.performance.now();
    play.camera.follow(play.player.position, 1 / 60);
    renderRuntime(play, nowMs);
    const lightProvenance = play.light.getManaicResponseProvenance('light-1', nowMs);
    check(lightProvenance?.impulseId === record.impulse.id
        && lightProvenance.authoredBaseIntensity === savedLight.params.intensity
        && lightProvenance.effectiveIntensity > lightProvenance.authoredBaseIntensity
        && play.world.getEntity('light-1').components.light.intensity === savedLight.params.intensity,
    'LightSystem owns a temporary decaying overlay while authored base intensity stays unchanged');
    check(play.reflection.getReflectionProvenance('surface-dark-mirror-1')[0]?.target?.rendered
        && play.reflection.getBudget().planarViews === 1
        && play.particles.getBudget().activeParticles > 0,
    'ReflectionSystem naturally renders the current Particle + Light result through its existing world view');
    check(play.manaic.getResponseProvenance(record.impulse.id).every((entry) => entry.path.includes('world:impact')),
        'structured provenance traces each response back through Impulse to its source world event');

    await waitFrames(win, 1);
    triggerMine(play);
    const retriggered = play.manaic.getLastImpulse();
    check(play.light.getManaicResponseProvenance('light-1')?.impulseId === retriggered.impulse.id
        && retriggered.impulse.id !== record.impulse.id,
    'retriggering replaces the active Light response instead of accumulating unbounded energy');

    const missingParticleDefinition = structuredClone(play.world.manaicDefinition);
    missingParticleDefinition.particleResponses[0].definitionId = 'missing-response-asset';
    play.manaic.setDefinition(missingParticleDefinition);
    await waitFrames(win, 1);
    triggerMine(play);
    const particleFailure = play.manaic.getLastImpulse();
    check(particleFailure.receivers.some((receiver) => receiver.domain === 'particles' && !receiver.accepted)
        && particleFailure.receivers.some((receiver) => receiver.domain === 'light' && receiver.accepted),
    'a missing Particle response asset does not prevent independent Light responses');

    play.manaic.setDefinition(play.world.manaicDefinition);
    const originalLightResponse = play.light.respondToManaicImpulse.bind(play.light);
    play.light.respondToManaicImpulse = () => { throw new Error('isolated light failure'); };
    await waitFrames(win, 1);
    triggerMine(play);
    const lightFailure = play.manaic.getLastImpulse();
    play.light.respondToManaicImpulse = originalLightResponse;
    check(lightFailure.receivers.some((receiver) => receiver.domain === 'light' && !receiver.accepted)
        && lightFailure.receivers.some((receiver) => receiver.domain === 'particles' && receiver.accepted),
    'one Light response failure is isolated and does not prevent Particle expression');

    doc.querySelector('.cyclops-map-btn--stop').click();
    await waitFrames(win);
    check(!api.playMode.active && !api.playMode.manaic && !api.playMode.light
        && JSON.stringify(api.serializeCurrent()) === authoredBeforePlay,
    'STOP destroys all temporary Manaic/response state and restores byte-identical authored MapData');

    const ziloCanvas = document.createElement('canvas');
    ziloCanvas.width = ZILO_LOGICAL_DISPLAY.width;
    ziloCanvas.height = ZILO_LOGICAL_DISPLAY.height;
    document.body.appendChild(ziloCanvas);
    const zilo = new ZiloCyclopsDisplay(ziloCanvas);
    zilo.loadAuthoredMapData(saved);
    zilo.start();
    zilo.loop.stop();
    const ziloBeforeStop = JSON.stringify(serializeWorld(zilo.world));
    zilo.bus.emit('world:impact', {
        id: 'zilo-playback-impact-1',
        type: 'impact',
        position: { x: 240, y: 144 },
        direction: { x: 1, y: 0 },
        magnitude: 0.7,
        sourceId: 'zilo-source',
        targetId: 'rock-1',
    });
    const ziloRecord = zilo.manaic.getLastImpulse();
    renderRuntime(zilo, performance.now());
    check(ziloRecord?.impulse.magnitude === record.impulse.magnitude
        && ziloRecord.impulse.radius === record.impulse.radius
        && ziloRecord.receivers.filter((receiver) => receiver.accepted && receiver.domain === 'light').length === 2
        && ziloRecord.receivers.some((receiver) => receiver.accepted && receiver.domain === 'particles'),
    'ZiloPlayer consumes the same authored definition and executes matching Manaic/Particle/Light meaning');
    check(zilo.manaic.constructor.name === 'ManaicSystem'
        && zilo.particles.constructor.name === 'ParticleSystem'
        && zilo.light.constructor.name === 'LightSystem'
        && ziloCanvas.width === 987 && ziloCanvas.height === 610,
    'Play Engine and ZiloPlayer share the same system contracts without changing Zilo logical resolution');
    zilo.stop();
    check(!zilo.manaic.getLastImpulse()
        && zilo.particles.getBudget().activeParticles === 0
        && !zilo.light.getManaicResponseProvenance('light-1')
        && JSON.stringify(serializeWorld(zilo.world)) === ziloBeforeStop,
    'Zilo stop clears runtime expression while preserving byte-identical authored world data');

    const legacy = structuredClone(original);
    delete legacy.manaicDefinition;
    api.loadMap(legacy);
    doc.querySelector('.cyclops-map-btn--play').click();
    await waitFrames(win, 1);
    const legacyPlay = api.playMode;
    legacyPlay.loop.stop();
    let legacyImpactCount = 0;
    legacyPlay.engine.eventBus.on('world:impact', () => { legacyImpactCount++; });
    triggerMine(legacyPlay);
    check(legacyImpactCount === 1 && !legacyPlay.manaic.getLastImpulse(),
        'legacy content remains valid: the real ImpactEvent occurs while absent Manaic rules stay inert');
    doc.querySelector('.cyclops-map-btn--stop').click();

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
