// One authored world, one real movement commit, many independent expression
// owners. This is an integration proof, not a special runtime or a game.

import { serializeWorld } from '../src/content/MapSerializer.js?v=reactive-compound-validation-1';
import { getSurfaceDefinition } from '../src/surface/SurfaceRegistry.js?v=reflection-v0-6';
import { ZiloCyclopsDisplay, ZILO_LOGICAL_DISPLAY } from '../src/zilo/ZiloCyclopsDisplay.js?v=reactive-compound-validation-1';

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

function setLight(doc, api, id, { intensity, range, colour, strength }) {
    api.select(id);
    change(doc, '[data-light-field="intensity"]', intensity);
    change(doc, '[data-light-field="range"]', range);
    change(doc, '[data-light-field="colorInfluence"]', colour);
    toggle(doc, '[data-manaic-light-field="enabled"]', true);
    change(doc, '[data-manaic-light-field="intensityScale"]', strength);
    change(doc, '[data-manaic-light-field="durationMs"]', 1800);
}

function setSurface(doc, api, id, { reflectivity, strength = 0, responsive = false, planar = false }) {
    api.select(id);
    change(doc, '[data-surface-field="reflectivity"]', reflectivity);
    if (planar) {
        toggle(doc, '[data-surface-field="imageReflection"]', true);
        toggle(doc, '[data-surface-field="planarReflection"]', true);
    }
    toggle(doc, '[data-manaic-surface-field="enabled"]', responsive);
    if (responsive) {
        change(doc, '[data-manaic-surface-field="peakContribution"]', strength);
        change(doc, '[data-manaic-surface-field="durationMs"]', 1800);
    }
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

function tickCompound(runtime, nowMs, render = false) {
    runtime.camera?.follow?.(runtime.player?.position ?? { x: 0, y: 0 }, 1 / 60);
    runtime.presentation.update(nowMs);
    runtime.depth?.update?.();
    runtime.manaic.update(nowMs);
    runtime.light.update(nowMs);
    runtime.particles.update(nowMs);
    runtime.reflection.update(nowMs);
    runtime.scene?.update(nowMs);
    if (render) {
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
}

function deliveredIds(record, nowMs) {
    return record.receivers
        .filter((receiver) => receiver.receiverId && receiver.deliveredAt <= nowMs)
        .map((receiver) => `${receiver.domain}:${receiver.receiverId}`);
}

async function run() {
    const priorStorage = localStorage.getItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_KEY);
    const frame = document.createElement('iframe');
    frame.src = '../map.html?validation=reactive-world-compound-v0';
    document.body.appendChild(frame);
    await waitForLoad(frame);
    let win = frame.contentWindow;
    let doc = frame.contentDocument;
    let api = win.__cyclopsMap;

    // Begin with an ordinary empty MapData document, then build every proof
    // object through the real Map placement and Inspector controls.
    const blank = api.serializeCurrent();
    blank.tiles = blank.tiles.map((row) => row.map(() => 'stone'));
    blank.playerSpawn = { x: 144, y: 240 };
    blank.entities = [];
    blank.compounds = [];
    blank.sceneId = null;
    blank.sceneDefinition = null;
    blank.particleDefinitions = [];
    blank.manaicDefinition = null;
    api.loadMap(blank);
    api.setSnap(false);

    placeAtWorld(win, doc, api, 'mechanical-eye-v1', { x: 420, y: 160 });
    placeAtWorld(win, doc, api, 'light', { x: 222, y: 240 });
    placeAtWorld(win, doc, api, 'light', { x: 318, y: 240 });
    placeAtWorld(win, doc, api, 'surface-polished-metal', { x: 254, y: 240 });
    placeAtWorld(win, doc, api, 'surface-polished-metal', { x: 254, y: 294 });
    placeAtWorld(win, doc, api, 'surface-hearth-stone', { x: 350, y: 240 });
    placeAtWorld(win, doc, api, 'surface-dark-mirror', { x: 420, y: 326 });
    await waitFrames(win, 2);

    setLight(doc, api, 'light-1', { intensity: 0.22, range: 150, colour: 'daylight', strength: 0.5 });
    setLight(doc, api, 'light-2', { intensity: 0.16, range: 165, colour: 'night', strength: 0.38 });
    setSurface(doc, api, 'surface-polished-metal-1', { reflectivity: 0.24, responsive: true, strength: 0.44 });
    setSurface(doc, api, 'surface-polished-metal-2', { reflectivity: 0.24, responsive: false });
    setSurface(doc, api, 'surface-hearth-stone-1', { reflectivity: 0.2, responsive: true, strength: 0.26 });
    setSurface(doc, api, 'surface-dark-mirror-1', { reflectivity: 0.64, planar: true });

    doc.querySelector('[data-particle-action="create"]').click();
    change(doc, '[data-particle-field="label"]', 'Reactive Proof Sparks');
    change(doc, '[data-particle-field="emission.burstCount"]', 18);
    change(doc, '[data-particle-field="lifetimeMs.0"]', 320);
    change(doc, '[data-particle-field="lifetimeMs.1"]', 680);
    change(doc, '[data-particle-field="speed.0"]', 70);
    change(doc, '[data-particle-field="speed.1"]', 150);
    change(doc, '[data-particle-field="color.base"]', 'cyan');

    doc.querySelector('[data-manaic-action="enable-impact"]').click();
    change(doc, '[data-manaic-source-field="sourceEvent"]', 'movement:committed');
    change(doc, '[data-manaic-field="radius"]', 260);
    change(doc, '[data-manaic-field="magnitudeScale"]', 0.72);
    change(doc, '[data-manaic-propagation-field="deliveryMode"]', 'propagating');
    change(doc, '[data-manaic-propagation-field="propagationSpeed"]', 120);
    change(doc, '[data-manaic-field="definitionId"]', 'authored-particle-1');

    const sceneSelect = doc.querySelector('#map-scene-panel select');
    sceneSelect.value = 'mechanical-eye-performance';
    sceneSelect.dispatchEvent(new Event('change', { bubbles: true }));
    sceneSelect.blur();

    const world = api.getWorld();
    const eye = world.compounds.find((entry) => entry.definitionId === 'mechanical-eye-v1');
    check(eye?.childIds.length === 9 && eye.childIds.every((id) => world.getEntity(id)),
        'normal Map placement creates one live Mechanical Eye composition from nine ordinary entities');
    check(world.getEntity('light-1')?.components.manaicLightResponse.enabled
        && world.getEntity('light-2')?.components.manaicLightResponse.enabled
        && world.getEntity('surface-polished-metal-1')?.components.manaicSurfaceResponse.enabled
        && world.getEntity('surface-hearth-stone-1')?.components.manaicSurfaceResponse.enabled,
        'normal Inspector authoring opts independent near/far Light and Surface entities into response');
    check(world.getEntity('surface-polished-metal-1').components.surface.definitionId
        === world.getEntity('surface-polished-metal-2').components.surface.definitionId
        && !world.getEntity('surface-polished-metal-2').components.manaicSurfaceResponse.enabled,
        'two instances share one material definition while only one instance is responsive');
    check(world.getEntity('surface-dark-mirror-1').components.surface.planarReflection === true
        && world.sceneId === 'mechanical-eye-performance',
        'the proof authors one planar Surface and selects the existing Eye performance Scene');
    check(world.particleDefinitions[0]?.id === 'authored-particle-1'
        && world.manaicDefinition.particleResponses[0].definitionId === 'authored-particle-1',
        'a Map-authored ParticleDefinition is selected by the ordinary Manaic response profile');
    check(world.manaicDefinition.bindings[0].event === 'movement:committed'
        && world.manaicDefinition.impulseProfiles[0].deliveryMode === 'propagating'
        && world.manaicDefinition.impulseProfiles[0].propagationSpeed === 120,
        'normal Manaic authoring binds real movement commit to one bounded propagating profile');
    check(!doc.querySelector('[data-compound-integration-script]')
        && !doc.querySelector('[data-movement-particle-field]')
        && !doc.querySelector('[data-movement-light-field]'),
        'the authored scene adds no integration script or movement-owned presentation controls');

    const undo = [...doc.querySelectorAll('#map-header button')].find((button) => button.textContent === 'Undo');
    const redo = [...doc.querySelectorAll('#map-header button')].find((button) => button.textContent === 'Redo');
    undo.click();
    check(api.getWorld().sceneId !== 'mechanical-eye-performance',
        'normal Map undo removes the final proof-scene authoring commit');
    redo.click();
    check(api.getWorld().sceneId === 'mechanical-eye-performance',
        'normal Map redo restores the final proof-scene authoring commit');

    const authored = api.serializeCurrent();
    window.__reactiveProofMapData = structuredClone(authored);
    const authoredJson = JSON.stringify(authored);
    resultEl.dataset.authoredMap = authoredJson;
    const checkedInProofMap = await fetch('../src/content/seed/reactive-world-compound-v0.map.json')
        .then((response) => {
            if (!response.ok) {
                throw new Error(`Could not load checked-in proof map (${response.status})`);
            }
            return response.json();
        });
    check(JSON.stringify(checkedInProofMap) === authoredJson,
        'the checked-in proof map is exactly the result of the normal authoring path');
    check(!authoredJson.includes('movement-commit-')
        && !authoredJson.includes('manaic-impulse-')
        && !authoredJson.includes('deliveredAt')
        && !authoredJson.includes('currentRadius'),
        'serialization preserves capability but excludes every past compound runtime moment');

    api.saveToLocalStorage();
    frame.contentWindow.location.reload();
    await waitForLoad(frame);
    win = frame.contentWindow;
    doc = frame.contentDocument;
    api = win.__cyclopsMap;
    const reloaded = api.serializeCurrent();
    check(JSON.stringify(reloaded) === authoredJson,
        'save → reload reconstructs the byte-identical authored compound capability');
    check(reloaded.compounds.length === 1
        && reloaded.particleDefinitions.length === 1
        && reloaded.manaicDefinition.bindings[0].event === 'movement:committed',
        'reload retains Eye arrangement, Particle definition, and movement→Manaic binding');

    doc.querySelector('.cyclops-map-btn--play').click();
    await waitFrames(win, 2);
    const play = api.playMode;
    play.loop.stop();
    play.camera.follow(play.player.position, 1 / 60);
    const runtimeEye = play.world.compounds.find((entry) => entry.definitionId === 'mechanical-eye-v1');
    const runtimePupil = runtimeEye.childIds.map((id) => play.world.getEntity(id)).find((entity) => entity.components.mechanicalEye?.role === 'pupil');
    const runtimeAperture = runtimeEye.childIds.map((id) => play.world.getEntity(id)).find((entity) => entity.tags.has('mechanical-eye-aperture'));
    const eyeEvent = play.scene.triggerEvent('eye.open');
    check(eyeEvent.fired
        && play.presentation.getActiveMotion(runtimePupil.id, 'transient')?.clip.id === 'mechanical-eye-open',
        'the live Eye begins its own Scene-conducted performance independently of Manaic');

    const target = { x: 176, y: 240 };
    clickWorld(win, doc, play, target);
    const commit = advanceMovement(play);
    const record = play.manaic.getLastImpulse();
    check(commit?.semanticEvent === 'movement:committed'
        && record?.impulse.sourceEvent.id === commit.id
        && record.impulse.profileId === 'impact-v0',
        'real Play input commits Movement truth and enters the authored semantic→Manaic chain once');
    check(play.engine.movementSystem.getDebugState().lastCommit.id === commit.id
        && play.manaic.getResponseProvenance(record.impulse.id).every((entry) => entry.sourceEvent.id === commit.id),
        'structured inspection traces the visible result back to the real movement commit');
    check(record.receivers.find((receiver) => receiver.domain === 'particles')?.accepted
        && record.receivers.filter((receiver) => receiver.receiverId).every((receiver) => !receiver.delivered),
        'the authored Particle response is present at source while world receivers await arrival');

    const startedAt = record.impulse.createdAt;
    tickCompound(play, startedAt + 100, true);
    const earlyParticleBudget = play.particles.getBudget();
    const earlyReflectionBudget = play.reflection.getBudget();
    check(earlyParticleBudget.activeParticles > 0
        && earlyReflectionBudget.planarViews === 1
        && !earlyReflectionBudget.planarFailure,
        'one real render shows live particles inside the bounded planar current-world view');
    const positionBeforeReflectionRead = { ...play.player.position };
    const commitCountBeforeReflectionRead = play.engine.movementSystem.getRecentCommits().length;
    play.reflection.update(startedAt + 101);
    check(play.player.position.x === positionBeforeReflectionRead.x
        && play.player.position.y === positionBeforeReflectionRead.y
        && play.engine.movementSystem.getRecentCommits().length === commitCountBeforeReflectionRead,
        'Reflection observes current compound state without advancing simulation or movement');

    tickCompound(play, startedAt + 750, true);
    check(play.light.getManaicResponseProvenance('light-1', startedAt + 750)
        && play.reflection.getSurfaceResponseProvenance('surface-polished-metal-1', startedAt + 750)
        && !play.light.getManaicResponseProvenance('light-2', startedAt + 750),
        'ordered presentation makes near Light and Surface answer before the far receivers');
    check(play.presentation.getActiveMotion(runtimeAperture.id, 'ambient')?.clip.id === 'mechanical-eye-neutral'
        && play.scene.getRecentEvents().some((entry) => entry.event === 'eye.open' && entry.outcome === 'dispatched'),
        'Eye ambient performance and its own semantic trace remain independent while world response progresses');
    check(!play.reflection.getSurfaceResponseProvenance('surface-polished-metal-2', startedAt + 750)
        && play.world.getEntity('surface-polished-metal-2').components.surface.reflectivity === 0.24
        && getSurfaceDefinition('polished-metal').reflectivity === 0.6,
        'temporary response neither leaks to a shared-material sibling nor mutates the shared definition');

    tickCompound(play, startedAt + 1650, true);
    check(play.light.getManaicResponseProvenance('light-2', startedAt + 1650)
        && play.reflection.getSurfaceResponseProvenance('surface-hearth-stone-1', startedAt + 1650),
        'the same Impulse later reaches the differently authored far Light and Surface');
    const lightInfluence = play.light.getInfluenceInspection('light-1', startedAt + 1650);
    const surfaceInfluence = play.reflection.getSurfaceInfluenceInspection('surface-polished-metal-1', startedAt + 1650);
    check(lightInfluence.authoredBase === 0.22
        && lightInfluence.genericResolvedValue > lightInfluence.authoredBase
        && surfaceInfluence.authoredBase === 0.24
        && surfaceInfluence.genericResolvedValue > surfaceInfluence.authoredBase,
        'shared Influence resolves temporary Light/Surface expression over untouched authored bases');
    const reflectionTrace = play.reflection.getReflectionProvenance('surface-dark-mirror-1')[0];
    check(reflectionTrace?.active
        && reflectionTrace.worldIdentity === 'current-world-reference'
        && reflectionTrace.recursionDepth === 1
        && reflectionTrace.target?.rendered,
        'planar Reflection provenance identifies the one current-world derived view and transient target');
    const responseDomains = new Set(record.receivers.filter((receiver) => receiver.accepted).map((receiver) => receiver.domain));
    check(responseDomains.has('particles') && responseDomains.has('light') && responseDomains.has('surface')
        && play.world.getEntity('light-1').components.light.intensity === 0.22
        && play.world.getEntity('surface-polished-metal-1').components.surface.reflectivity === 0.24,
        'one source reads differently through three independent domains without writing authored World state');

    const metrics = {
        particles: play.particles.getBudget(),
        propagation: play.manaic.getPropagationInspection(startedAt + 1650),
        lightInfluence: play.light.getInfluenceMetrics(),
        surfaceInfluence: play.reflection.getInfluenceMetrics(),
        reflection: play.reflection.getBudget(),
    };
    window.__reactiveProofMetrics = metrics;
    check(metrics.particles.activeParticles <= metrics.particles.capacity
        && metrics.propagation.activeCount <= metrics.propagation.maxActive
        && Number.isFinite(metrics.reflection.updateTimeMs)
        && Number.isFinite(metrics.reflection.planarRenderTimeMs),
        'existing bounded metrics record Particle, propagation, Influence, and Reflection integration cost');

    // Break one presentation receptor only. Movement truth and the other
    // response owners must remain valid without a compound rescue path.
    play.manaic.reset();
    play.light.reset();
    play.reflection.reset();
    play.particles.reset();
    const broken = structuredClone(play.world.manaicDefinition);
    broken.particleResponses[0].definitionId = 'missing-reactive-proof-particles';
    play.manaic.setDefinition(broken);
    play.engine.intentSystem.setIntent(play.player.id, { type: 'move', position: { x: 192, y: 240 } });
    const failureCommit = advanceMovement(play);
    const failureRecord = play.manaic.getLastImpulse();
    tickCompound(play, failureRecord.impulse.createdAt + 700, true);
    check(failureCommit?.id
        && failureRecord.receivers.some((receiver) => receiver.domain === 'particles' && !receiver.accepted)
        && failureRecord.receivers.some((receiver) => receiver.domain === 'light' && receiver.accepted)
        && failureRecord.receivers.some((receiver) => receiver.domain === 'surface' && receiver.accepted),
        'one broken Particle asset degrades locally while Movement, Light, and Surface remain valid');

    const oldManaic = play.manaic;
    const oldParticles = play.particles;
    const oldReflection = play.reflection;
    const oldLight = play.light;
    const pendingBeforeStop = failureRecord.receivers.filter((receiver) => !receiver.delivered).length;
    doc.querySelector('.cyclops-map-btn--stop').click();
    await waitFrames(win, 2);
    check(pendingBeforeStop > 0
        && !api.playMode.active
        && oldManaic.getPropagationInspection().activeCount === 0
        && oldParticles.getBudget().activeParticles === 0
        && oldLight.getInfluenceMetrics().activeContributionCount === 0
        && oldReflection.getBudget().visibleSurfaces === 0,
        'STOP invokes normal domain cleanup: no late wave, particle, influence, or reflection survives');
    check(JSON.stringify(api.serializeCurrent()) === authoredJson,
        'Play STOP returns to byte-identical authored scene truth without a restore write');

    // Shipping parity: the exact MapData document crosses the existing
    // interchange boundary; Zilo contributes no feature-specific rebuild.
    const ziloCanvas = document.createElement('canvas');
    ziloCanvas.width = ZILO_LOGICAL_DISPLAY.width;
    ziloCanvas.height = ZILO_LOGICAL_DISPLAY.height;
    document.body.appendChild(ziloCanvas);
    const zilo = new ZiloCyclopsDisplay(ziloCanvas);
    zilo.loadAuthoredMapData(structuredClone(authored));
    const ziloAuthored = JSON.stringify(serializeWorld(zilo.world));
    zilo.start();
    zilo.loop.stop();
    zilo.camera.follow(zilo.player.position, 1 / 60);
    const ziloEye = zilo.world.compounds.find((entry) => entry.definitionId === 'mechanical-eye-v1');
    const ziloPupil = ziloEye.childIds.map((id) => zilo.world.getEntity(id)).find((entity) => entity.components.mechanicalEye?.role === 'pupil');
    const ziloAperture = ziloEye.childIds.map((id) => zilo.world.getEntity(id)).find((entity) => entity.tags.has('mechanical-eye-aperture'));
    zilo.scene.triggerEvent('eye.open');
    zilo.requestMove(target);
    const ziloCommit = advanceMovement(zilo);
    const ziloRecord = zilo.manaic.getLastImpulse();
    const parityAt = ziloRecord.impulse.createdAt + 750;
    tickCompound(zilo, parityAt, true);
    check(ziloCommit?.movementId === commit.movementId
        && ziloRecord.impulse.profileId === record.impulse.profileId
        && deliveredIds(ziloRecord, parityAt).join('|') === deliveredIds(record, startedAt + 750).join('|'),
        'Zilo produces matching movement meaning, Manaic profile, and receiver arrival order from the same MapData');
    check(zilo.presentation.getActiveMotion(ziloAperture.id, 'ambient')?.clip.id === 'mechanical-eye-neutral'
        && zilo.scene.getRecentEvents().some((entry) => entry.event === 'eye.open' && entry.outcome === 'dispatched')
        && zilo.reflection.getReflectionProvenance('surface-dark-mirror-1')[0]?.active
        && zilo.reflection.getBudget().planarViews === 1,
        'Zilo keeps the Eye independent and observes the same live compound world through planar Reflection');
    check(ziloCanvas.width === 987 && ziloCanvas.height === 610,
        'compound playback preserves ZiloPlayer’s established 987×610 logical display contract');
    zilo.stop();
    check(JSON.stringify(serializeWorld(zilo.world)) === ziloAuthored
        && !zilo.manaic.getLastImpulse()
        && zilo.engine.movementSystem.getLastCommit() === null,
        'Zilo Stop rebuilds byte-identical authored truth with no ghost movement or Impulse');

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
