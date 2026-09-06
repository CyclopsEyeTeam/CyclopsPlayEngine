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
    canvas.dispatchEvent(new win.MouseEvent('mousedown', { clientX: rect.left + screen.x, clientY: rect.top + screen.y, button: 0, bubbles: true }));
    win.dispatchEvent(new win.MouseEvent('mouseup', { clientX: rect.left + screen.x, clientY: rect.top + screen.y, button: 0, bubbles: true }));
}

function enableSurfaceResponse(doc, api, id, { peak, durationMs, reflectivity = null, planar = false } = {}) {
    api.select(id);
    if (reflectivity != null) change(doc, '[data-surface-field="reflectivity"]', reflectivity);
    if (planar) toggle(doc, '[data-surface-field="planarReflection"]', true);
    toggle(doc, '[data-manaic-surface-field="enabled"]', true);
    if (peak != null) change(doc, '[data-manaic-surface-field="peakContribution"]', peak);
    if (durationMs != null) change(doc, '[data-manaic-surface-field="durationMs"]', durationMs);
}

function triggerMine(runtime) {
    const rock = runtime.world.getEntity('rock-1');
    rock.state = 'AVAILABLE';
    runtime.player.position.x = rock.position.x - 30;
    runtime.player.position.y = rock.position.y;
    runtime.engine.intentSystem.setIntent(runtime.player.id, { type: 'interact', targetId: rock.id, interactionId: 'mine' });
    runtime.engine.update(3);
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

    const frame = document.createElement('iframe');
    frame.src = '../map.html?validation=surface-response-v0';
    document.body.appendChild(frame);
    await waitForLoad(frame);

    let win = frame.contentWindow;
    let doc = frame.contentDocument;
    let api = win.__cyclopsMap;
    const original = api.serializeCurrent();
    doc.querySelector('[data-manaic-action="enable-impact"]').click();
    api.setSnap(false);
    placeAtWorld(win, doc, api, 'surface-hearth-stone', { x: 240, y: 200 });
    placeAtWorld(win, doc, api, 'surface-hearth-stone', { x: 300, y: 200 });
    placeAtWorld(win, doc, api, 'surface-hearth-stone', { x: 380, y: 200 });
    await waitFrames(win);

    const first = api.getWorld().getEntity('surface-hearth-stone-1');
    const second = api.getWorld().getEntity('surface-hearth-stone-2');
    const ordinary = api.getWorld().getEntity('surface-hearth-stone-3');
    check(first?.components.manaicSurfaceResponse?.enabled === false
        && second?.components.surface.definitionId === first.components.surface.definitionId,
    'ordinary existing Surfaces gain an optional disabled response capability while sharing normal material identity');

    enableSurfaceResponse(doc, api, first.id, { peak: 0.5, durationMs: 800, reflectivity: 0.3, planar: true });
    check(first.components.manaicSurfaceResponse.property === 'reflectivity'
        && first.components.manaicSurfaceResponse.peakContribution === 0.5
        && first.components.manaicSurfaceResponse.durationMs === 800,
    'the smallest authoring seam defines one real property, peak contribution, and response-owned duration');
    check(doc.querySelectorAll('[data-manaic-surface-field]').length === 3
        && !doc.querySelector('[data-manaic-surface-field="emission"]')
        && doc.querySelector('[data-surface-response-trace]'),
    'the Inspector exposes no fake emission model and includes base + temporary = expressed inspection');

    const undo = [...doc.querySelectorAll('#map-header button')].find((button) => button.textContent === 'Undo');
    const redo = [...doc.querySelectorAll('#map-header button')].find((button) => button.textContent === 'Redo');
    undo.click();
    check(first.components.manaicSurfaceResponse.durationMs !== 800,
        'normal Map undo restores the prior Surface response configuration');
    redo.click();
    check(first.components.manaicSurfaceResponse.durationMs === 800,
        'normal Map redo restores the authored Surface response configuration');

    api.select('rock-1');
    doc.querySelector('[data-manaic-action="preview"]').click();
    await waitFrames(win, 1);
    let firstProvenance = api.reflection.getSurfaceResponseProvenance(first.id);
    check(firstProvenance?.property === 'reflectivity'
        && firstProvenance.authoredBase === 0.3
        && firstProvenance.contribution > 0
        && firstProvenance.expressedValue > firstProvenance.authoredBase,
    'authoring preview uses the real Surface runtime contribution and current material evaluation path');
    check(!api.reflection.getSurfaceResponseProvenance(second.id)
        && !api.reflection.getSurfaceResponseProvenance(ordinary.id),
    'same-definition Surfaces without explicit participation remain isolated and unchanged');

    api.select(first.id);
    // Selection renders the Inspector immediately; allow the following editor
    // frame to publish live response provenance into its read-only trace.
    await waitFrames(win, 2);
    const traceValues = ['base', 'contribution', 'expressed', 'remaining']
        .map((field) => doc.querySelector(`[data-surface-response="${field}"]`)?.textContent);
    check(traceValues.every(Boolean) && traceValues[1].startsWith('+') && traceValues[3].endsWith('ms'),
        'Inspector explains the active authored base, temporary contribution, expressed result, and remaining lifetime');

    change(doc, '[data-surface-field="reflectivity"]', 0.4);
    await waitFrames(win, 1);
    firstProvenance = api.reflection.getSurfaceResponseProvenance(first.id);
    check(firstProvenance.authoredBase === 0.4
        && firstProvenance.expressedValue > 0.4
        && first.components.surface.reflectivity === 0.4,
    'editing authored base during preview immediately changes the expressed result without being overwritten');

    api.reflection.update(win.performance.now() + 1000);
    check(!api.reflection.getSurfaceResponseProvenance(first.id, win.performance.now() + 1000)
        && first.components.surface.reflectivity === 0.4,
    'response completion removes the temporary contribution without a restore write');

    enableSurfaceResponse(doc, api, second.id, { peak: 0.2, durationMs: 800 });
    api.select('rock-1');
    doc.querySelector('[data-manaic-action="preview"]').click();
    await waitFrames(win, 1);
    const firstAgain = api.reflection.getSurfaceResponseProvenance(first.id);
    const secondProvenance = api.reflection.getSurfaceResponseProvenance(second.id);
    check(firstAgain?.contribution > secondProvenance?.contribution
        && firstAgain.authoredBase === 0.4
        && secondProvenance.authoredBase === 0.22,
    'two Things sharing one definition retain independent base and runtime response state');
    check(firstAgain.localStrength > secondProvenance.localStrength,
        'Surface contribution scales deterministically from Manaic receiver strength');

    const priorImpulseId = firstAgain.impulseId;
    doc.querySelector('[data-manaic-action="preview"]').click();
    const replaced = api.reflection.getSurfaceResponseProvenance(first.id);
    check(replaced.impulseId !== priorImpulseId && replaced.contribution <= 0.5,
        'retrigger replaces the one V0 contribution instead of stacking it without bound');

    const authoredBeforeUnsupported = first.components.surface.reflectivity;
    api.reflection.reset();
    api.reflection.update(win.performance.now());
    const unsupported = api.reflection.respondToManaicImpulse(first.id, { id: 'unsupported-impulse', sourceEvent: {} }, {
        id: 'unsupported-surface-response', enabled: true, property: 'emissionIntensity', peakContribution: 1, durationMs: 400,
    }, 1);
    api.reflection.update(win.performance.now());
    check(unsupported === false && !api.reflection.getSurfaceResponseProvenance(first.id)
        && first.components.surface.reflectivity === authoredBeforeUnsupported
        && api.reflection.getRenderReflections().some((entry) => entry.surfaceEntityId === first.id),
    'unsupported material response fails locally while the valid authored base Surface keeps rendering');

    const saved = api.serializeCurrent();
    check(saved.entities.find((entry) => entry.id === first.id)?.params.manaicSurfaceResponse.peakContribution === 0.5
        && saved.entities.find((entry) => entry.id === ordinary.id)?.params.manaicSurfaceResponse.enabled === false,
    'MapData saves response rules/capabilities for each ordinary Surface instance');
    check(!JSON.stringify(saved).includes('unsupported-impulse')
        && !JSON.stringify(saved).includes('remainingMs')
        && !JSON.stringify(saved).includes('expressedValue'),
    'MapData excludes active contribution age and expressed runtime material values');

    api.saveToLocalStorage();
    frame.contentWindow.location.reload();
    await waitForLoad(frame);
    win = frame.contentWindow;
    doc = frame.contentDocument;
    api = win.__cyclopsMap;
    check(api.getWorld().getEntity(first.id)?.components.manaicSurfaceResponse.peakContribution === 0.5
        && api.getWorld().getEntity(first.id)?.components.surface.reflectivity === 0.4
        && !api.reflection.getSurfaceResponseProvenance(first.id),
    'save → reload preserves authored base/rules but starts with no past runtime contribution');

    const authoredBeforePlay = JSON.stringify(api.serializeCurrent());
    doc.querySelector('.cyclops-map-btn--play').click();
    await waitFrames(win, 2);
    const play = api.playMode;
    play.loop.stop();
    let surfaceResponseCalls = 0;
    const originalSurfaceResponse = play.reflection.respondToManaicImpulse.bind(play.reflection);
    play.reflection.respondToManaicImpulse = (...args) => { surfaceResponseCalls++; return originalSurfaceResponse(...args); };
    triggerMine(play);
    const runtimeRecord = play.manaic.getLastImpulse();
    const runtimeSurface = runtimeRecord.receivers.find((receiver) => receiver.domain === 'surface' && receiver.receiverId === first.id);
    check(runtimeSurface?.accepted && runtimeRecord.receivers.some((receiver) => receiver.domain === 'particles' && receiver.accepted),
        'a real Mine Impact produces independent Surface and Particle responses through Manaic');

    play.camera.follow(play.player.position, 1 / 60);
    // Runtime response timestamps are owned by the embedded Map document.
    // Use that document's monotonic clock: a validation parent and a freshly
    // reloaded iframe need not share the same Performance time origin.
    const nowMs = win.performance.now();
    renderRuntime(play, nowMs);
    renderRuntime(play, nowMs + 1);
    const runtimeProvenance = play.reflection.getSurfaceResponseProvenance(first.id, nowMs + 1);
    const descriptor = play.reflection.getRenderReflections().find((entry) => entry.surfaceEntityId === first.id);
    const reflectionProvenance = play.reflection.getReflectionProvenance(first.id)[0];
    check(runtimeProvenance?.authoredBase === 0.4
        && descriptor?.surfaceResponse?.expressedValue === runtimeProvenance.expressedValue
        && reflectionProvenance?.target?.rendered,
    `current expressed Surface state reaches normal planar Reflection rendering${
        runtimeProvenance?.authoredBase === 0.4
            && descriptor?.surfaceResponse?.expressedValue === runtimeProvenance.expressedValue
            && reflectionProvenance?.target?.rendered
            ? ''
            : ` (base=${runtimeProvenance?.authoredBase ?? 'missing'}, descriptor=${descriptor?.surfaceResponse?.expressedValue ?? 'missing'}, runtime=${runtimeProvenance?.expressedValue ?? 'missing'}, active=${reflectionProvenance?.active ?? 'missing'}, target=${reflectionProvenance?.target?.rendered ?? reflectionProvenance?.target?.error ?? 'missing'}, skip=${reflectionProvenance?.skipReason ?? 'none'})`
    }`);
    check(surfaceResponseCalls === 2,
        'two eligible Surface instances receive once each; extra reflected renders do not advance or duplicate response');

    const invalidRuntimeDefinition = structuredClone(play.world.getEntity(first.id).components.manaicSurfaceResponse);
    invalidRuntimeDefinition.property = 'unsupported-material-property';
    play.world.getEntity(first.id).components.manaicSurfaceResponse = invalidRuntimeDefinition;
    await waitFrames(win, 1);
    triggerMine(play);
    const failureRecord = play.manaic.getLastImpulse();
    check(failureRecord.receivers.some((receiver) => receiver.receiverId === first.id && receiver.domain === 'surface' && !receiver.accepted)
        && failureRecord.receivers.some((receiver) => receiver.domain === 'particles' && receiver.accepted),
    'invalid Surface response configuration fails locally without blocking sibling domains');

    doc.querySelector('.cyclops-map-btn--stop').click();
    await waitFrames(win);
    check(!api.playMode.active && !api.playMode.reflection
        && JSON.stringify(api.serializeCurrent()) === authoredBeforePlay,
    'STOP discards Surface runtime contributions and leaves authored MapData byte-identical');

    const ziloCanvas = document.createElement('canvas');
    ziloCanvas.width = ZILO_LOGICAL_DISPLAY.width;
    ziloCanvas.height = ZILO_LOGICAL_DISPLAY.height;
    document.body.appendChild(ziloCanvas);
    const zilo = new ZiloCyclopsDisplay(ziloCanvas);
    zilo.loadAuthoredMapData(saved);
    zilo.start();
    zilo.loop.stop();
    const ziloBefore = JSON.stringify(serializeWorld(zilo.world));
    zilo.bus.emit('world:impact', {
        id: 'zilo-surface-impact-1', position: { x: 240, y: 144 }, direction: { x: 1, y: 0 }, magnitude: 0.7, sourceId: 'source', targetId: 'rock-1',
    });
    const ziloSurface = zilo.reflection.getSurfaceResponseProvenance(first.id);
    renderRuntime(zilo, performance.now());
    check(ziloSurface?.authoredBase === 0.4
        && ziloSurface.expressedValue > ziloSurface.authoredBase
        && zilo.manaic.getLastImpulse().receivers.some((receiver) => receiver.domain === 'surface' && receiver.accepted),
    'ZiloPlayer evaluates the same authored Surface response semantics with the same owners');
    zilo.stop();
    check(!zilo.reflection.getSurfaceResponseProvenance(first.id)
        && JSON.stringify(serializeWorld(zilo.world)) === ziloBefore,
    'Zilo stop removes temporary Surface contribution without changing authored material truth');

    const legacy = structuredClone(original);
    delete legacy.manaicDefinition;
    api.loadMap(legacy);
    check(![...api.getWorld().allEntities()].some((entity) => entity.components.manaicSurfaceResponse?.enabled),
        'legacy content has no mandatory runtime Surface response participation');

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
