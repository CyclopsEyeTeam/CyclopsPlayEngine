import { ScalarInfluenceTarget } from '../src/influence/ScalarInfluenceTarget.js?v=influence-validation-1';
import { ZiloCyclopsDisplay, ZILO_LOGICAL_DISPLAY } from '../src/zilo/ZiloCyclopsDisplay.js?v=influence-validation-3';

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

function triggerMine(runtime) {
    const rock = runtime.world.getEntity('rock-1');
    rock.state = 'AVAILABLE';
    runtime.player.position.x = rock.position.x - 30;
    runtime.player.position.y = rock.position.y;
    runtime.engine.intentSystem.setIntent(runtime.player.id, { type: 'interact', targetId: rock.id, interactionId: 'mine' });
    runtime.engine.update(3);
}

function tickExpression(runtime, nowMs) {
    runtime.presentation.update(nowMs);
    runtime.light.update(nowMs);
    runtime.particles.update(nowMs);
    runtime.reflection.update(nowMs);
}

async function run() {
    // Generic mechanism first: it is deliberately useful without knowing a
    // single Light/Surface property or timeline.
    const target = new ScalarInfluenceTarget({ id: 'proof:scalar' });
    let resolved = target.resolve(2);
    check(resolved.genericResolvedValue === 2 && resolved.contributions.length === 0,
        'zero contributions resolves the current authored base');

    target.setContribution('source-b', 0.4, { source: 'B' });
    resolved = target.resolve(2);
    check(resolved.genericResolvedValue === 2.4 && resolved.contributions[0].id === 'source-b',
        'one identifiable contribution resolves as base plus contribution');

    target.setContribution('source-a', 0.3, { source: 'A' });
    const firstOrder = target.resolve(2);
    const reversed = new ScalarInfluenceTarget({ id: 'proof:reversed' });
    reversed.setContribution('source-a', 0.3);
    reversed.setContribution('source-b', 0.4);
    const secondOrder = reversed.resolve(2);
    check(firstOrder.genericResolvedValue === 2.7
        && secondOrder.genericResolvedValue === firstOrder.genericResolvedValue
        && firstOrder.contributions.map((entry) => entry.id).join(',') === 'source-a,source-b',
    'two contributions combine deterministically independent of insertion order');

    target.removeContribution('source-a');
    check(target.resolve(2).genericResolvedValue === 2.4,
        'removing one contribution preserves every other contribution');
    check(target.resolve(5).genericResolvedValue === 5.4,
        'changing authored base while active immediately changes the result');
    target.removeContribution('source-b');
    check(target.resolve(7).genericResolvedValue === 7,
        'removing the final contribution reveals the current base without a restore write');

    target.setContribution('valid', 0.5);
    const invalidAccepted = target.setContribution('invalid', Number.NaN);
    check(invalidAccepted === false && target.resolve(1).genericResolvedValue === 1.5,
        'an invalid contribution is rejected without corrupting base or valid contributions');
    target.setContribution('signed', -0.25);
    check(target.resolve(1).genericResolvedValue === 1.25,
        'the generic scalar mechanism supports signed values without owning domain constraints');
    const metrics = target.getMetrics();
    check(metrics.activeContributionCount === 2 && metrics.rejectedContributionCount === 1 && metrics.resolutionCount > 0,
        'Influence exposes cheap active/rejected/resolution metrics without caching machinery');

    const source = await fetch('../src/influence/ScalarInfluenceTarget.js').then((response) => response.text());
    check(!/LightIntensity|reflectivity|SurfaceResponse|ManaicPulse/.test(source),
        'the shared resolver contains no Light, Surface, or Manaic property meaning');

    const priorStorage = localStorage.getItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_KEY);
    const frame = document.createElement('iframe');
    frame.src = '../map.html?validation=influence-v0';
    document.body.appendChild(frame);
    await waitForLoad(frame);
    const win = frame.contentWindow;
    const doc = frame.contentDocument;
    const api = win.__cyclopsMap;

    doc.querySelector('[data-manaic-action="enable-impact"]').click();
    change(doc, '[data-manaic-field="radius"]', 260);
    change(doc, '[data-manaic-field="magnitudeScale"]', 1);
    api.setSnap(false);
    placeAtWorld(win, doc, api, 'light', { x: 272, y: 144 });
    placeAtWorld(win, doc, api, 'surface-hearth-stone', { x: 240, y: 200 });
    await waitFrames(win);

    api.select('light-1');
    change(doc, '[data-light-field="intensity"]', 1.2);
    toggle(doc, '[data-manaic-light-field="enabled"]', true);
    change(doc, '[data-manaic-light-field="intensityScale"]', 0.8);
    change(doc, '[data-manaic-light-field="durationMs"]', 900);
    api.select('surface-hearth-stone-1');
    change(doc, '[data-surface-field="reflectivity"]', 0.8);
    toggle(doc, '[data-surface-field="planarReflection"]', true);
    toggle(doc, '[data-manaic-surface-field="enabled"]', true);
    change(doc, '[data-manaic-surface-field="peakContribution"]', 0.8);
    change(doc, '[data-manaic-surface-field="durationMs"]', 900);

    const authoredBeforePlay = JSON.stringify(api.serializeCurrent());
    api.select('rock-1');
    doc.querySelector('[data-manaic-action="preview"]').click();
    await waitFrames(win, 2);

    let lightInspection = api.light.getInfluenceInspection('light-1');
    let surfaceInspection = api.reflection.getSurfaceInfluenceInspection('surface-hearth-stone-1');
    check(lightInspection.contributions.length === 1
        && lightInspection.genericResolvedValue > lightInspection.authoredBase
        && lightInspection.domainValue === lightInspection.genericResolvedValue,
    'Light maps its promoted response into the shared resolver before applying Light-owned interpretation');
    check(surfaceInspection.contributions.length === 1
        && surfaceInspection.genericResolvedValue > 1
        && surfaceInspection.domainValue === 1,
    'Surface maps its promoted response into the same resolver before applying Surface-owned clamping');
    check(lightInspection.targetId.endsWith(':light-intensity')
        && surfaceInspection.targetId.endsWith(':surface-reflectivity')
        && lightInspection.targetId !== surfaceInspection.targetId,
    'Light and Surface share value resolution without sharing target state or domain meaning');

    api.select('light-1');
    await waitFrames(win, 2);
    const lightTrace = ['base', 'contribution', 'generic', 'domain', 'count', 'remaining']
        .map((field) => doc.querySelector(`[data-light-influence="${field}"]`)?.textContent);
    api.select('surface-hearth-stone-1');
    await waitFrames(win, 2);
    const surfaceTrace = ['base', 'contribution', 'generic', 'expressed', 'count', 'remaining']
        .map((field) => doc.querySelector(`[data-surface-response="${field}"]`)?.textContent);
    check(lightTrace.every(Boolean) && lightTrace[4] === '1' && lightTrace[5].endsWith('ms')
        && surfaceTrace.every(Boolean) && surfaceTrace[4] === '1' && surfaceTrace[5].endsWith('ms'),
    'Inspector shows base, active contribution, generic result, domain result, count, and remaining lifetime');
    check(!doc.querySelector('[data-influence-field]'),
        'Influence V0 adds shared inspectability but no speculative general authoring editor');

    // Live-base behaviour remains owned by the domains after extraction.
    api.select('light-1');
    change(doc, '[data-light-field="intensity"]', 1.5);
    lightInspection = api.light.getInfluenceInspection('light-1');
    check(lightInspection.authoredBase === 1.5
        && lightInspection.genericResolvedValue === lightInspection.authoredBase + lightInspection.contributionTotal,
    'Light re-resolves from its current authored base rather than a captured restore value');
    // The Surface authoring path itself is already covered by the promoted
    // 25-check gate; here we isolate the resolver's live-base contract.
    api.getWorld().getEntity('surface-hearth-stone-1').components.surface.reflectivity = 0.6;
    surfaceInspection = api.reflection.getSurfaceInfluenceInspection('surface-hearth-stone-1');
    check(surfaceInspection.authoredBase === 0.6
        && surfaceInspection.genericResolvedValue === surfaceInspection.authoredBase + surfaceInspection.contributionTotal,
    'Surface re-resolves from its current authored base rather than a captured restore value');

    const saved = api.serializeCurrent();
    check(!JSON.stringify(saved).includes('genericResolvedValue')
        && !JSON.stringify(saved).includes('contributionTotal')
        && !JSON.stringify(saved).includes('startedAt'),
    'runtime Influence targets and contributions never become authored MapData');

    doc.querySelector('.cyclops-map-btn--play').click();
    await waitFrames(win, 3);
    const play = api.playMode;
    play.loop.stop();
    triggerMine(play);
    const playNow = win.performance.now();
    tickExpression(play, playNow);
    const playLight = play.light.getInfluenceInspection('light-1', playNow);
    const playSurface = play.reflection.getSurfaceInfluenceInspection('surface-hearth-stone-1', playNow);
    check(playLight.contributions.length === 1 && playSurface.contributions.length === 1
        && play.light.getManaicResponseProvenance('light-1', playNow)?.genericResolvedIntensity === playLight.genericResolvedValue
        && play.reflection.getSurfaceResponseProvenance('surface-hearth-stone-1', playNow)?.genericResolvedValue === playSurface.genericResolvedValue,
    'real Play runtime preserves promoted Light and Surface response behaviour through the shared resolver');

    const ziloCanvas = document.createElement('canvas');
    ziloCanvas.width = ZILO_LOGICAL_DISPLAY.width;
    ziloCanvas.height = ZILO_LOGICAL_DISPLAY.height;
    document.body.appendChild(ziloCanvas);
    const zilo = new ZiloCyclopsDisplay(ziloCanvas);
    zilo.loadAuthoredMapData(saved);
    zilo.start();
    zilo.loop.stop();
    zilo.bus.emit('world:impact', {
        id: 'zilo-influence-proof',
        type: 'impact',
        position: { x: 240, y: 144 },
        direction: { x: 1, y: 0 },
        magnitude: 0.7,
        sourceId: 'zilo-source',
        targetId: 'rock-1',
    });
    const ziloNow = performance.now();
    tickExpression(zilo, ziloNow);
    const ziloLight = zilo.light.getInfluenceInspection('light-1', ziloNow);
    const ziloSurface = zilo.reflection.getSurfaceInfluenceInspection('surface-hearth-stone-1', ziloNow);
    check(ziloLight.contributions.length === 1 && ziloSurface.contributions.length === 1
        && ziloLight.property === playLight.property && ziloSurface.property === playSurface.property,
    'ZiloPlayer executes the same Influence/Light/Surface contracts through normal MapData interchange');

    doc.querySelector('.cyclops-map-btn--stop').click();
    await waitFrames(win, 2);
    check(!api.playMode.active && !api.playMode.light && !api.playMode.reflection
        && JSON.stringify(api.serializeCurrent()) === JSON.stringify(saved),
    'STOP discards transient domain/Influence targets and leaves authored data byte-identical');
    zilo.stop();
    check(zilo.light.getInfluenceMetrics().activeContributionCount === 0
        && zilo.reflection.getInfluenceMetrics().activeContributionCount === 0
        && JSON.stringify(saved) === JSON.stringify(api.serializeCurrent()),
    'Zilo STOP clears all runtime contributions without a property restore write');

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
