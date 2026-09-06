// Product-facing content proof. This authors a tiny toy-scale room through
// normal Cyclops Map controls, then runs the saved MapData through Play and
// ZiloPlayer. It adds no Perceptable runtime, renderer, response domain, or
// product-specific engine rule.

import { serializeWorld } from '../src/content/MapSerializer.js?v=reactive-compound-v0-1';
import { getSurfaceDefinition } from '../src/surface/SurfaceRegistry.js?v=reflection-v0-6';
import { ZiloCyclopsDisplay, ZILO_LOGICAL_DISPLAY } from '../src/zilo/ZiloCyclopsDisplay.js?v=reactive-compound-v0-1';

const resultEl = document.getElementById('result');
const stageEl = document.getElementById('stage');
const lines = [];
let checks = 0;
let failures = 0;
const check = (condition, message) => {
    checks++;
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
};

function firstDifference(expected, actual, path = 'MapData') {
    if (Object.is(expected, actual)) return null;
    if (typeof expected !== typeof actual || expected === null || actual === null) {
        return `${path}: expected ${JSON.stringify(expected)}, received ${JSON.stringify(actual)}`;
    }
    if (Array.isArray(expected) || Array.isArray(actual)) {
        if (!Array.isArray(expected) || !Array.isArray(actual)) return `${path}: array/object shape differs`;
        if (expected.length !== actual.length) return `${path}.length: expected ${expected.length}, received ${actual.length}`;
        for (let index = 0; index < expected.length; index++) {
            const difference = firstDifference(expected[index], actual[index], `${path}[${index}]`);
            if (difference) return difference;
        }
        return null;
    }
    if (typeof expected === 'object') {
        const expectedKeys = Object.keys(expected);
        const actualKeys = Object.keys(actual);
        if (expectedKeys.join('|') !== actualKeys.join('|')) {
            return `${path} keys: expected ${expectedKeys.join(', ')}, received ${actualKeys.join(', ')}`;
        }
        for (const key of expectedKeys) {
            const difference = firstDifference(expected[key], actual[key], `${path}.${key}`);
            if (difference) return difference;
        }
        return null;
    }
    return `${path}: expected ${JSON.stringify(expected)}, received ${JSON.stringify(actual)}`;
}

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

function paintStroke(win, doc, api, kind, cells) {
    if (cells.length === 0) return;
    api.setTool('paint');
    api.setPaintKind(kind);
    const canvas = doc.getElementById('map-canvas');
    const rect = canvas.getBoundingClientRect();
    const dispatch = (type, cell) => {
        const screen = api.camera.worldToScreen(cell.x * api.TILE_SIZE + api.TILE_SIZE / 2, cell.y * api.TILE_SIZE + api.TILE_SIZE / 2);
        canvas.dispatchEvent(new win.MouseEvent(type, {
            clientX: rect.left + screen.x,
            clientY: rect.top + screen.y,
            button: 0,
            bubbles: true,
        }));
    };
    dispatch('mousedown', cells[0]);
    for (const cell of cells.slice(1)) dispatch('mousemove', cell);
    win.dispatchEvent(new win.MouseEvent('mouseup', { button: 0, bubbles: true }));
}

function setLight(doc, api, id, { intensity, range, colour, strength, durationMs }) {
    api.select(id);
    change(doc, '[data-light-field="intensity"]', intensity);
    change(doc, '[data-light-field="range"]', range);
    change(doc, '[data-light-field="colorInfluence"]', colour);
    toggle(doc, '[data-manaic-light-field="enabled"]', true);
    change(doc, '[data-manaic-light-field="intensityScale"]', strength);
    change(doc, '[data-manaic-light-field="durationMs"]', durationMs);
}

function setSurface(doc, api, id, { reflectivity, strength, durationMs }) {
    api.select(id);
    change(doc, '[data-surface-field="reflectivity"]', reflectivity);
    toggle(doc, '[data-manaic-surface-field="enabled"]', true);
    change(doc, '[data-manaic-surface-field="peakContribution"]', strength);
    change(doc, '[data-manaic-surface-field="durationMs"]', durationMs);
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
    let steps = 0;
    for (; steps < maxSteps; steps++) {
        runtime.engine.update(1 / 60);
        if (!runtime.engine.movementSystem.isMoving(runtime.player)) break;
    }
    return { commit: runtime.engine.movementSystem.getLastCommit(), steps };
}

function tickShowcase(runtime, nowMs, render = false) {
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

function captureRegion(canvas, camera, position, width, height) {
    const point = camera.worldToScreen(position.x, position.y);
    const x = Math.max(0, Math.min(canvas.width - 1, Math.floor(point.x - width / 2)));
    const y = Math.max(0, Math.min(canvas.height - 1, Math.floor(point.y - height / 2)));
    const w = Math.max(1, Math.min(canvas.width - x, Math.floor(width)));
    const h = Math.max(1, Math.min(canvas.height - y, Math.floor(height)));
    return canvas.getContext('2d').getImageData(x, y, w, h).data.slice();
}

function pixelDifference(before, after) {
    let total = 0;
    let changed = 0;
    const length = Math.min(before.length, after.length);
    for (let i = 0; i < length; i += 4) {
        const delta = Math.abs(before[i] - after[i])
            + Math.abs(before[i + 1] - after[i + 1])
            + Math.abs(before[i + 2] - after[i + 2]);
        total += delta;
        if (delta >= 12) changed++;
    }
    return { total, changed };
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
    frame.src = '../map.html?validation=perceptable-showcase-v0';
    stageEl.appendChild(frame);
    await waitForLoad(frame);
    let win = frame.contentWindow;
    let doc = frame.contentDocument;
    let api = win.__cyclopsMap;

    // Start from the already-proven ordinary authoring result, then make the
    // product-facing content choices through the real Map palette/panels.
    const foundationMap = await fetch('../src/content/seed/reactive-world-compound-v0.map.json').then((response) => response.json());
    api.loadMap(foundationMap);
    api.setSnap(false);
    const exterior = [];
    const roomBorder = [];
    for (let y = 0; y < 15; y++) {
        for (let x = 0; x < 20; x++) {
            if (x < 2 || x > 17 || y < 2 || y > 12) exterior.push({ x, y });
            else if (x === 2 || x === 17 || y === 2 || y === 12) roomBorder.push({ x, y });
        }
    }
    paintStroke(win, doc, api, 'grass', exterior);
    paintStroke(win, doc, api, 'wall', roomBorder);
    placeAtWorld(win, doc, api, 'surface-water', { x: 250, y: 188 });
    await waitFrames(win, 2);
    // Make the source-backed authored coordinate explicit through the real
    // Inspector. The growing Palette can change sub-pixel canvas centring,
    // so a synthetic pointer alone is not a stable source of exact saved
    // bytes even though the visible placement is unchanged.
    api.select('surface-water-1');
    const positionInputs = [...doc.querySelectorAll('.cyclops-map-inspector__row input[type="number"]')].slice(0, 2);
    positionInputs[0].value = '250';
    positionInputs[0].dispatchEvent(new Event('change', { bubbles: true }));
    positionInputs[0].blur();
    positionInputs[1].value = '187.375';
    positionInputs[1].dispatchEvent(new Event('change', { bubbles: true }));
    positionInputs[1].blur();

    setLight(doc, api, 'light-1', { intensity: 0.24, range: 150, colour: 'daylight', strength: 0.52, durationMs: 1350 });
    setLight(doc, api, 'light-2', { intensity: 0.16, range: 170, colour: 'night', strength: 0.34, durationMs: 1650 });
    setSurface(doc, api, 'surface-water-1', { reflectivity: 0.48, strength: 0.28, durationMs: 1500 });
    setSurface(doc, api, 'surface-polished-metal-1', { reflectivity: 0.26, strength: 0.5, durationMs: 1050 });
    setSurface(doc, api, 'surface-hearth-stone-1', { reflectivity: 0.18, strength: 0.24, durationMs: 1750 });

    change(doc, '[data-particle-field="label"]', 'Perceptable Energy Flecks');
    change(doc, '[data-particle-field="emission.burstCount"]', 22);
    change(doc, '[data-particle-field="lifetimeMs.0"]', 280);
    change(doc, '[data-particle-field="lifetimeMs.1"]', 620);
    change(doc, '[data-particle-field="speed.0"]', 65);
    change(doc, '[data-particle-field="speed.1"]', 135);
    change(doc, '[data-particle-field="size.0"]', 2);
    change(doc, '[data-particle-field="size.1"]', 4);
    change(doc, '[data-particle-field="color.base"]', 'cyan');
    change(doc, '[data-manaic-field="radius"]', 230);
    change(doc, '[data-manaic-field="magnitudeScale"]', 0.78);
    change(doc, '[data-manaic-propagation-field="propagationSpeed"]', 145);
    change(doc, '[data-manaic-field="speedScale"]', 0.7);

    const world = api.getWorld();
    const eye = world.compounds.find((entry) => entry.definitionId === 'mechanical-eye-v1');
    check(world.tileKinds[0][0] === 'grass'
        && world.tileKinds[2][2] === 'wall'
        && world.tileKinds[7][7] === 'stone',
        'normal Map paint strokes give the tiny room an intentional exterior, boundary, and calm floor');
    check(world.getEntity('surface-water-1')?.components.surface.definitionId === 'water'
        && eye?.childIds.length === 9,
        'normal Map placement adds one soft receiver style beside the existing Eye composition');
    check(world.getEntity('surface-water-1').components.manaicSurfaceResponse.enabled
        && world.getEntity('surface-polished-metal-1').components.manaicSurfaceResponse.enabled
        && world.getEntity('surface-hearth-stone-1').components.manaicSurfaceResponse.enabled,
        'normal Surface Inspector authoring opts three ordinary environmental receivers into the same Impulse');
    check(getSurfaceDefinition('water').roughness !== getSurfaceDefinition('polished-metal').roughness
        && world.getEntity('surface-water-1').components.manaicSurfaceResponse.peakContribution
            !== world.getEntity('surface-polished-metal-1').components.manaicSurfaceResponse.peakContribution,
        'material identity plus authored response strength gives soft water and sharp metal different character');
    check(world.manaicDefinition.bindings[0].event === 'movement:committed'
        && world.manaicDefinition.impulseProfiles[0].radius === 230
        && world.manaicDefinition.impulseProfiles[0].propagationSpeed === 145,
        'the product content keeps one local bounded movement profile with explicit time-of-flight');
    check(world.particleDefinitions[0].emission.burstCount === 22
        && world.particleDefinitions[0].lifetimeMs[1] === 620,
        'the normal Particle panel authors a short restrained energy-fleck response');
    check(!doc.querySelector('[data-perceptable-system]')
        && !doc.querySelector('[data-camera-response-field]')
        && !doc.querySelector('[data-manaic-audio-field]'),
        'the showcase adds no Perceptable system, camera response, or new audio-response domain');

    const undo = [...doc.querySelectorAll('#map-header button')].find((button) => button.textContent === 'Undo');
    const redo = [...doc.querySelectorAll('#map-header button')].find((button) => button.textContent === 'Redo');
    undo.click();
    check(api.getWorld().manaicDefinition.particleResponses[0].speedScale !== 0.7,
        'normal Map undo removes the final showcase content edit');
    redo.click();
    check(api.getWorld().manaicDefinition.particleResponses[0].speedScale === 0.7,
        'normal Map redo restores the final showcase content edit');

    const authored = api.serializeCurrent();
    const authoredJson = JSON.stringify(authored);
    resultEl.dataset.authoredMap = authoredJson;
    const checkedInShowcase = await fetch('../src/content/seed/perceptable-reactive-world-showcase-v0.map.json?v=production-authoring-1')
        .then((response) => {
            if (!response.ok) throw new Error(`Could not load checked-in showcase (${response.status})`);
            return response.json();
        });
    // Compare the same JSON interchange values Map actually saves. Runtime
    // Infinity is intentionally serialized as null by the established v1
    // format and is therefore not an authored mismatch.
    const showcaseDifference = firstDifference(
        JSON.parse(JSON.stringify(checkedInShowcase)),
        JSON.parse(authoredJson),
    );
    check(!showcaseDifference,
        `the checked-in showcase is exactly the result of normal Play Engine authoring${showcaseDifference ? ` (${showcaseDifference})` : ''}`);
    check(!authoredJson.includes('movement-commit-')
        && !authoredJson.includes('manaic-impulse-')
        && !authoredJson.includes('deliveredAt'),
        'showcase MapData saves authored capability and no past reactive moment');

    api.saveToLocalStorage();
    frame.contentWindow.location.reload();
    await waitForLoad(frame);
    win = frame.contentWindow;
    doc = frame.contentDocument;
    api = win.__cyclopsMap;
    check(JSON.stringify(api.serializeCurrent()) === authoredJson,
        'save → reload reconstructs byte-identical showcase authoring');

    doc.querySelector('.cyclops-map-btn--play').click();
    await waitFrames(win, 2);
    const play = api.playMode;
    play.loop.stop();
    play.camera.follow(play.player.position, 1 / 60);
    const runtimeEye = play.world.compounds.find((entry) => entry.definitionId === 'mechanical-eye-v1');
    const runtimeAperture = runtimeEye.childIds.map((id) => play.world.getEntity(id)).find((entity) => entity.tags.has('mechanical-eye-aperture'));
    check(play.presentation.getActiveMotion(runtimeAperture.id, 'ambient')?.clip.id === 'mechanical-eye-neutral',
        'the Mechanical Eye stays quietly alive through its existing ambient performance');

    const startPosition = { ...play.player.position };
    const target = { x: 176, y: 240 };
    clickWorld(win, doc, play, target);
    const { commit, steps } = advanceMovement(play);
    const record = play.manaic.getLastImpulse();
    check(commit?.semanticEvent === 'movement:committed'
        && play.player.position.x !== startPosition.x
        && steps < 120,
        'one real direct move commits at normal Movement timing without waiting for world expression');
    check(record?.impulse.sourceEvent.id === commit.id
        && record.impulse.radius > 0
        && record.impulse.radius <= play.world.manaicDefinition.impulseProfiles[0].radius
        && record.receivers.filter((receiver) => receiver.receiverId).every((receiver) => !receiver.delivered),
        'the optional local Manaic tail begins after movement truth while every world receiver still waits');

    const startedAt = record.impulse.createdAt;
    tickShowcase(play, startedAt + 60, true);
    const canvas = doc.getElementById('map-canvas');
    const metalBefore = captureRegion(canvas, play.camera, { x: 254, y: 240 }, 54, 64);
    const hearthBefore = captureRegion(canvas, play.camera, { x: 350, y: 240 }, 164, 104);
    check(play.particles.getBudget().activeParticles > 0
        && !play.light.getManaicResponseProvenance('light-1', startedAt + 60),
        'small particles reinforce the action at source before the travelling environmental response arrives');

    tickShowcase(play, startedAt + 700, true);
    if (new URLSearchParams(location.search).has('visual-hold')) {
        resultEl.textContent = 'Visual audit hold: near response rendered through the normal Play view…';
        await new Promise((resolve) => setTimeout(resolve, 8000));
    }
    const metalAfter = captureRegion(canvas, play.camera, { x: 254, y: 240 }, 54, 64);
    const metalPixels = pixelDifference(metalBefore, metalAfter);
    check(play.light.getManaicResponseProvenance('light-1', startedAt + 700)
        && play.reflection.getSurfaceResponseProvenance('surface-water-1', startedAt + 700)
        && play.reflection.getSurfaceResponseProvenance('surface-polished-metal-1', startedAt + 700)
        && !play.light.getManaicResponseProvenance('light-2', startedAt + 700),
        'near soft-water, sharp-metal, and daylight response arrive before the far night context');
    check(metalPixels.changed > 12 && metalPixels.total > 400,
        'the near response changes ordinary canvas pixels without a HUD or debug overlay');
    const waterInfluence = play.reflection.getSurfaceInfluenceInspection('surface-water-1', startedAt + 700);
    const metalInfluence = play.reflection.getSurfaceInfluenceInspection('surface-polished-metal-1', startedAt + 700);
    check(waterInfluence.genericResolvedValue !== metalInfluence.genericResolvedValue
        && waterInfluence.authoredBase === 0.48
        && metalInfluence.authoredBase === 0.26,
        'the same Impulse reads differently through two authored material identities over live bases');

    tickShowcase(play, startedAt + 1450, true);
    const hearthAfter = captureRegion(canvas, play.camera, { x: 350, y: 240 }, 164, 104);
    const hearthPixels = pixelDifference(hearthBefore, hearthAfter);
    check(play.light.getManaicResponseProvenance('light-2', startedAt + 1450)
        && play.reflection.getSurfaceResponseProvenance('surface-hearth-stone-1', startedAt + 1450),
        'the same local wave reaches the far night Light and restrained stone Surface later');
    check(hearthPixels.changed > 20 && hearthPixels.total > 600,
        'the later far response is also legible in the normal world render');
    const lightInfluence = play.light.getInfluenceInspection('light-2', startedAt + 1450);
    const hearthInfluence = play.reflection.getSurfaceInfluenceInspection('surface-hearth-stone-1', startedAt + 1450);
    check(lightInfluence.authoredBase === 0.16
        && lightInfluence.genericResolvedValue < 1
        && hearthInfluence.authoredBase === 0.18
        && hearthInfluence.expressedValue < 1,
        'Light stays readable and Surface stays identifiable while shared Influence remains non-destructive');
    const reflectionTrace = play.reflection.getReflectionProvenance('surface-dark-mirror-1')[0];
    check(reflectionTrace?.active
        && reflectionTrace.worldIdentity === 'current-world-reference'
        && reflectionTrace.target?.rendered,
        'the restrained mirror shows the current styled world through normal Reflection ownership');
    check(!doc.querySelector('.cyclops-debug-overlay:not([hidden])')
        && metalPixels.changed > 0 && hearthPixels.changed > 0,
        'the reactive moment communicates in the clean product view without debug UI');
    const movementDebug = play.engine.movementSystem.getDebugState();
    const manaicTrace = play.manaic.getResponseProvenance(record.impulse.id);
    check(movementDebug.lastCommit.id === commit.id
        && manaicTrace.length >= 3
        && manaicTrace.every((entry) => entry.sourceEvent.id === commit.id),
        'structured debug inspection explains Movement commit → profile → Impulse → receiver provenance');

    play.manaic.reset();
    play.light.reset();
    play.reflection.reset();
    play.particles.reset();
    const broken = structuredClone(play.world.manaicDefinition);
    broken.particleResponses[0].definitionId = 'missing-showcase-particles';
    play.manaic.setDefinition(broken);
    play.engine.intentSystem.setIntent(play.player.id, { type: 'move', position: { x: 192, y: 240 } });
    const failureMove = advanceMovement(play).commit;
    const failureRecord = play.manaic.getLastImpulse();
    tickShowcase(play, failureRecord.impulse.createdAt + 700, true);
    check(failureMove?.id
        && failureRecord.receivers.some((receiver) => receiver.domain === 'particles' && !receiver.accepted)
        && failureRecord.receivers.some((receiver) => receiver.domain === 'light' && receiver.accepted)
        && failureRecord.receivers.some((receiver) => receiver.domain === 'surface' && receiver.accepted),
        'one optional Particle failure degrades locally while control and the room continue');

    const oldManaic = play.manaic;
    const oldParticles = play.particles;
    const oldLight = play.light;
    const oldReflection = play.reflection;
    doc.querySelector('.cyclops-map-btn--stop').click();
    await waitFrames(win, 2);
    check(!api.playMode.active
        && oldManaic.getPropagationInspection().activeCount === 0
        && oldParticles.getBudget().activeParticles === 0
        && oldLight.getInfluenceMetrics().activeContributionCount === 0
        && oldReflection.getBudget().visibleSurfaces === 0,
        'STOP removes every transient tail through normal domain cleanup');
    check(JSON.stringify(api.serializeCurrent()) === authoredJson,
        'Play STOP returns to byte-identical authored showcase truth');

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
    zilo.requestMove(target);
    const ziloMove = advanceMovement(zilo).commit;
    const ziloRecord = zilo.manaic.getLastImpulse();
    tickShowcase(zilo, ziloRecord.impulse.createdAt + 700, true);
    check(ziloMove?.movementId === commit.movementId
        && ziloRecord.impulse.profileId === record.impulse.profileId
        && deliveredIds(ziloRecord, ziloRecord.impulse.createdAt + 700).join('|')
            === deliveredIds(record, startedAt + 700).join('|'),
        'ZiloPlayer runs the same authored movement, profile, and near-receiver ordering');
    check(zilo.reflection.getReflectionProvenance('surface-dark-mirror-1')[0]?.active
        && ziloCanvas.width === 987 && ziloCanvas.height === 610,
        'ZiloPlayer observes the same current-world Reflection at its established logical display');
    zilo.stop();
    check(JSON.stringify(serializeWorld(zilo.world)) === ziloAuthored
        && !zilo.manaic.getLastImpulse()
        && zilo.engine.movementSystem.getLastCommit() === null,
        'Zilo Stop rebuilds byte-identical authored content with no ghost response');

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
