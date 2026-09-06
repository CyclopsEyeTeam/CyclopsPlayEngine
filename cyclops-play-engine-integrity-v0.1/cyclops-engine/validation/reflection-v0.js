import { ZiloCyclopsDisplay, ZILO_LOGICAL_DISPLAY } from '../src/zilo/ZiloCyclopsDisplay.js?v=influence-validation-4';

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

function place(win, api, canvas, definitionId, screenX, screenY) {
    api.setTool('place');
    api.setPlaceDefinitionId(definitionId);
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new win.MouseEvent('mousedown', { clientX: rect.left + screenX, clientY: rect.top + screenY, button: 0, bubbles: true }));
    win.dispatchEvent(new win.MouseEvent('mouseup', { clientX: rect.left + screenX, clientY: rect.top + screenY, button: 0, bubbles: true }));
}

function toggle(control, checked) {
    if (!control) throw new Error('Missing planar reflection authoring control');
    control.checked = checked;
    control.dispatchEvent(new Event('change', { bubbles: true }));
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

function regionDiff(a, b, width, bounds) {
    let changed = 0;
    let outside = 0;
    for (let i = 0; i < a.length; i += 4) {
        if (a[i] === b[i] && a[i + 1] === b[i + 1] && a[i + 2] === b[i + 2] && a[i + 3] === b[i + 3]) continue;
        changed++;
        const pixel = i / 4;
        const x = pixel % width;
        const y = Math.floor(pixel / width);
        if (x < bounds.left || x >= bounds.right || y < bounds.top || y >= bounds.bottom) outside++;
    }
    return { changed, outside };
}

async function run() {
    const priorStorage = localStorage.getItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_KEY);
    const mapFrame = document.createElement('iframe');
    mapFrame.src = '../map.html?validation=reflection-system-v0';
    document.body.appendChild(mapFrame);
    await waitForLoad(mapFrame);

    let win = mapFrame.contentWindow;
    let doc = mapFrame.contentDocument;
    let api = win.__cyclopsMap;
    const eyeMap = await fetch('../src/content/seed/mechanical-eye-v1.map.json').then((response) => response.json());
    api.loadMap(eyeMap);
    api.setSnap(false);
    let canvas = doc.getElementById('map-canvas');
    place(win, api, canvas, 'surface-dark-mirror', 336, 320);
    await waitFrames(win);

    let surface = api.getWorld().getEntity('surface-dark-mirror-1');
    api.select(surface.id);
    const planarControl = doc.querySelector('[data-surface-field="planarReflection"]');
    check(!!surface?.components.surface && !!planarControl,
        'Play Engine authors planar reflection as a capability of an ordinary Surface');

    toggle(planarControl, true);
    check(surface.components.surface.planarReflection === true
        && surface.components.surface.imageReflection == null,
        'the planar capability is authored state and does not replace or fake the legacy local reflection setting');

    const undo = [...doc.querySelectorAll('#map-header button')].find((button) => button.textContent === 'Undo');
    const redo = [...doc.querySelectorAll('#map-header button')].find((button) => button.textContent === 'Redo');
    undo.click();
    check(surface.components.surface.planarReflection == null,
        'normal Map undo restores the prior Surface capability state');
    redo.click();
    check(surface.components.surface.planarReflection === true,
        'normal Map redo restores planar participation');

    // Current transform movement remains ordinary entity authoring.
    const beforeMove = { ...surface.position };
    surface.position.y += 16;
    const authoredPlaneY = surface.position.y - 96 / 2;
    const savedBeforeReload = api.serializeCurrent();
    check(savedBeforeReload.entities.find((entry) => entry.id === surface.id)?.params.planarReflection === true
        && !JSON.stringify(savedBeforeReload).includes('derivedCamera')
        && !JSON.stringify(savedBeforeReload).includes('targetId'),
        'save data preserves authored reflection configuration but excludes derived camera/target resources');

    api.saveToLocalStorage();
    mapFrame.contentWindow.location.reload();
    await waitForLoad(mapFrame);
    win = mapFrame.contentWindow;
    doc = mapFrame.contentDocument;
    api = win.__cyclopsMap;
    canvas = doc.getElementById('map-canvas');
    surface = api.getWorld().getEntity('surface-dark-mirror-1');
    check(surface?.components.surface.planarReflection === true
        && surface.position.y === beforeMove.y + 16,
        'page reload restores planar capability and the Surface transform that defines its plane');
    if (!surface) {
        const stored = JSON.parse(win.localStorage.getItem(STORAGE_KEY) ?? 'null');
        throw new Error(`Surface missing after reload; stored=${JSON.stringify(stored?.entities?.find((entry) => entry.id === 'surface-dark-mirror-1') ?? null)} loadedIds=${JSON.stringify([...api.getWorld().allEntities()].map((entity) => entity.id))}`);
    }

    const authoredBeforePlay = JSON.stringify(api.serializeCurrent());
    doc.querySelector('.cyclops-map-btn--play').click();
    await waitFrames(win, 3);
    const play = api.playMode;
    play.loop.stop();
    const nowMs = performance.now();
    renderRuntime(play, nowMs);
    let provenance = play.reflection.getReflectionProvenance(surface.id)[0];
    check(provenance?.plane?.worldY === authoredPlaneY
        && provenance.plane.source === 'surface-current-transform-top-edge',
        'ReflectionSystem derives the horizontal plane from the Surface current transform');

    const planeScreenPrimary = play.camera.worldToScreen(0, provenance.plane.worldY).y;
    const derivedCamera = play.reflection.getPlanarReflectionViews()[0]?.planarView.derivedCamera;
    const planeScreenDerived = derivedCamera?.worldToScreen(0, provenance.plane.worldY).y;
    check(derivedCamera?.axisY === -1 && Math.abs(planeScreenPrimary - planeScreenDerived) < 0.0001,
        'the current primary Camera produces a derived reflected view sharing the plane projection');

    const oldPlane = provenance.plane.worldY;
    play.world.getEntity(surface.id).position.y += 12;
    play.camera.x += 24;
    renderRuntime(play, nowMs + 1);
    provenance = play.reflection.getReflectionProvenance(surface.id)[0];
    check(provenance.plane.worldY === oldPlane + 12
        && provenance.derivedCamera.x === play.camera.x,
        'moving the Surface or primary Camera updates the current plane and derived view without a synchronized authored camera');

    // Observe render calls: both views receive exactly the same World and
    // timestamp; the second view is render-only and bounded at depth one.
    const renderCalls = [];
    const originalRenderView = play.renderer._renderWorldView.bind(play.renderer);
    play.renderer._renderWorldView = (frameState, context) => {
        renderCalls.push({ world: frameState.world, nowMs: frameState.nowMs, axisY: frameState.camera.axisY, reflectionDepth: context.reflectionDepth });
        return originalRenderView(frameState, context);
    };
    let worldUpdates = 0;
    const originalWorldUpdate = play.world.update.bind(play.world);
    play.world.update = (...args) => { worldUpdates++; return originalWorldUpdate(...args); };
    renderRuntime(play, nowMs + 2);
    play.renderer._renderWorldView = originalRenderView;
    play.world.update = originalWorldUpdate;
    check(renderCalls.length === 2 && renderCalls.every((call) => call.world === play.world)
        && renderCalls[0].nowMs === renderCalls[1].nowMs,
        'primary and reflected views reuse the same current World and render moment rather than cloned objects');
    check(worldUpdates === 0 && renderCalls.some((call) => call.axisY === -1 && call.reflectionDepth === 1),
        'the additional reflected render does not advance World simulation and is bounded to one render-context level');

    play.scene.triggerEvent('eye.focus-right');
    const activeMotion = play.presentation.getActiveMotion('mechanical-eye-pupil-1', 'transient');
    // PresentationSystem lives in the Map iframe, so use that realm's clock.
    // Cross-document performance origins are allowed to differ.
    const sampleNow = win.performance.now() + (280 - (activeMotion?.timeMs ?? 0));
    const pupilState = play.presentation.getState(play.world.getEntity('mechanical-eye-pupil-1'), sampleNow);
    renderRuntime(play, sampleNow);
    const targetInfo = play.renderer.getReflectionTargetInfo(surface.id);
    check(!!activeMotion && pupilState.offsetX > 2 && !!targetInfo,
        'the reflected world pass reads the Eye current authored Motion state through normal Presentation semantics');

    const burstId = play.particles.triggerBurst('spell-discharge', {
        position: { x: 336, y: 250 }, seed: 917, cause: 'reflection-v0-proof',
    });
    play.particles.update(sampleNow + 16);
    const particleBeforeRender = JSON.stringify(play.particles.getParticleSample(`particle-burst:${burstId}`, 16));
    const particleViews = [];
    const originalParticleRead = play.particles.getRenderParticles.bind(play.particles);
    play.particles.getRenderParticles = (time, camera) => {
        const result = originalParticleRead(time, camera);
        particleViews.push({ camera, count: result.world.length });
        return result;
    };
    play.reflection.update(sampleNow + 16);
    play.renderer.renderFrame({ world: play.world, camera: play.camera, activeTarget: null, presentationSystem: play.presentation, lightSystem: play.light, particleSystem: play.particles, reflectionSystem: play.reflection, nowMs: sampleNow + 16 });
    play.particles.getRenderParticles = originalParticleRead;
    check(particleViews.some((entry) => entry.camera?.axisY === -1 && entry.count > 0)
        && JSON.stringify(play.particles.getParticleSample(`particle-burst:${burstId}`, 16)) === particleBeforeRender,
        'the reflected view projects the same live particle pool without spawning or updating a second simulation');

    const eye = play.world.getEntity('mechanical-eye-housing-1');
    const litState = play.presentation.getState(eye, sampleNow + 16);
    const lightInfluence = litState.colorInfluence;
    const hasLightInfluence = ['warmth', 'coolness', 'lightness', 'saturation']
        .some((key) => Math.abs(lightInfluence?.[key] ?? 0) > 0.0001)
        || Math.abs(lightInfluence?.hueShift?.amount ?? 0) > 0.0001;
    check(hasLightInfluence && typeof eye.components.renderable.color === 'object'
        && play.reflection.getReflectionProvenance(surface.id)[0].target.rendered,
        'current Light and structured material state reach the reflected view through the normal presentation path');

    // Pixel comparison at the exact same runtime moment: disabling the
    // target may change pixels only inside the normal depth-sorted Surface.
    play.renderer.reflectionTargetsEnabled = true;
    renderRuntime(play, sampleNow + 17);
    const withReflection = play.renderer.ctx.getImageData(0, 0, canvas.width, canvas.height).data.slice();
    const descriptor = play.reflection.getRenderReflections().find((entry) => entry.surfaceEntityId === surface.id);
    const topLeft = play.camera.worldToScreen(descriptor.anchor.x - descriptor.bounds.width / 2, descriptor.anchor.y - descriptor.bounds.height / 2);
    const bottomRight = play.camera.worldToScreen(descriptor.anchor.x + descriptor.bounds.width / 2, descriptor.anchor.y + descriptor.bounds.height / 2);
    play.renderer.reflectionTargetsEnabled = false;
    renderRuntime(play, sampleNow + 17);
    const withoutReflection = play.renderer.ctx.getImageData(0, 0, canvas.width, canvas.height).data.slice();
    const diff = regionDiff(withReflection, withoutReflection, canvas.width, {
        left: Math.floor(Math.min(topLeft.x, bottomRight.x)),
        right: Math.ceil(Math.max(topLeft.x, bottomRight.x)),
        top: Math.floor(Math.min(topLeft.y, bottomRight.y)),
        bottom: Math.ceil(Math.max(topLeft.y, bottomRight.y)),
    });
    check(diff.changed > 0 && diff.outside === 0,
        'planar reflection is clipped into the normal depth/occlusion Surface contribution rather than pasted over the screen');

    provenance = play.reflection.getReflectionProvenance(surface.id)[0];
    check(provenance.target?.rendered === false && provenance.target.error === 'reflection-target-disabled'
        && play.renderer.ctx.getImageData(Math.max(0, Math.floor(topLeft.x + 2)), Math.max(0, Math.floor(topLeft.y + 2)), 1, 1).data[3] > 0,
        'reflection target failure degrades to a valid base Surface presentation');

    play.renderer.reflectionTargetsEnabled = true;
    renderRuntime(play, sampleNow + 18);
    provenance = play.reflection.getReflectionProvenance(surface.id)[0];
    const budget = play.reflection.getBudget();
    check(provenance.worldIdentity === 'current-world-reference'
        && provenance.presentation === 'surface-material-contribution'
        && provenance.plane && provenance.derivedCamera && provenance.target?.targetId,
        'structured inspection exposes Surface → plane → derived view → target → presentation provenance');
    check(budget.planarViews === 1 && budget.planarTargetWidth <= 1024
        && budget.planarTargetHeight <= 768 && budget.planarRenderTimeMs >= 0,
        'Reflection V0 exposes its one-view, bounded-resolution, measured render cost');

    const primaryCenter = play.camera.screenToWorld(play.camera.viewportWidth / 2, play.camera.viewportHeight / 2);
    const savedCameraY = play.camera.y;
    play.camera.y += Math.max(500, provenance.plane.worldY - primaryCenter.y + 100);
    play.reflection.update(sampleNow + 19);
    check(play.reflection.getPlanarReflectionViews().length === 0
        && play.reflection.getReflectionProvenance(surface.id)[0].skipReason === 'primary-camera-on-non-reflective-side',
        'the non-reflective side of the one-sided V0 plane deterministically skips its view');
    play.camera.y = savedCameraY;

    const savedMap = JSON.parse(authoredBeforePlay);
    const ziloCanvas = document.createElement('canvas');
    ziloCanvas.width = ZILO_LOGICAL_DISPLAY.width;
    ziloCanvas.height = ZILO_LOGICAL_DISPLAY.height;
    document.body.appendChild(ziloCanvas);
    const zilo = new ZiloCyclopsDisplay(ziloCanvas);
    zilo.loadAuthoredMapData(savedMap);
    renderRuntime(zilo, sampleNow + 20);
    const ziloProvenance = zilo.reflection.getReflectionProvenance(surface.id)[0];
    check(ziloProvenance?.capability === 'planar-reflection'
        && ziloProvenance.plane.worldY === authoredPlaneY
        && ziloProvenance.target?.rendered,
        'ZiloPlayer loads the same authored Surface and executes matching ReflectionSystem meaning');
    check(ziloCanvas.width === 987 && ziloCanvas.height === 610
        && zilo.reflection.getBudget().planarViews === 1,
        'the internal reflected target leaves ZiloPlayer’s 987×610 logical display contract unchanged');

    // STOP must discard both ReflectionSystem state and renderer targets.
    const playTargetBeforeStop = api.playMode.renderer.getReflectionTargetInfo(surface.id);
    let releasedTargets = 0;
    const originalReleaseTargets = api.playMode.renderer.releaseReflectionTargets.bind(api.playMode.renderer);
    api.playMode.renderer.releaseReflectionTargets = () => {
        releasedTargets++;
        return originalReleaseTargets();
    };
    doc.querySelector('.cyclops-map-btn--stop').click();
    await waitFrames(win);
    api.playMode.renderer.releaseReflectionTargets = originalReleaseTargets;
    check(!api.playMode.reflection && !api.playMode.active
        && !!playTargetBeforeStop && releasedTargets === 1,
        'STOP destroys derived Reflection runtime resources');
    check(JSON.stringify(api.serializeCurrent()) === authoredBeforePlay,
        'STOP restores byte-identical authored MapData');

    // Existing content opt-in remains false by default; the original local
    // reflection suite provides its deeper regression proof.
    const legacy = structuredClone(savedMap);
    legacy.entities = legacy.entities.filter((entry) => entry.id !== surface.id);
    api.loadMap(legacy);
    check(!api.serializeCurrent().entities.some((entry) => entry.params?.planarReflection === true),
        'legacy content without the optional planar capability remains unchanged');

    zilo.reflection.reset();
    zilo.renderer.releaseReflectionTargets();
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
});
