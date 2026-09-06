// Focused real-Map lifecycle validation shared by FAIR and RANDOM.
const resultEl = document.getElementById('result');
const kind = document.body.dataset.symbol;
const configs = {
    fair: {
        label: 'FAIR Infinity', map: '../src/content/seed/fair-infinity-v1.map.json',
        assetId: 'fair-infinity-v1', assemblyId: 'fair-infinity-1', coreId: 'fair-infinity-core-1',
        segmentPrefix: 'fair-infinity-segment', sceneId: 'fair-infinity-performance', count: 25,
        events: [
            ['fair.neutral', 'shuffle-symbol-neutral'],
            ['fair.flow', 'fair-infinity-flow-0'],
            ['fair.pulse', 'fair-infinity-pulse'],
            ['fair.reset', 'fair-infinity-reset'],
        ],
        reflectivity: 0.33,
        silhouette(parts) {
            const segments = parts.filter((part) => part.components.cyclopsSymbol.role === 'segment');
            const xs = segments.map((part) => part.position.x), ys = segments.map((part) => part.position.y);
            const centreCrossings = segments.filter((part) => Math.abs(part.position.x - 336) <= 1 && Math.abs(part.position.y - 240) <= 1).length;
            return Math.max(...xs) - Math.min(...xs) > 100 && Math.max(...ys) - Math.min(...ys) >= 60 && centreCrossings >= 2;
        },
    },
    random: {
        label: 'RANDOM Spiral', map: '../src/content/seed/random-spiral-v1.map.json',
        assetId: 'random-spiral-v1', assemblyId: 'random-spiral-1', coreId: 'random-spiral-core-1',
        segmentPrefix: 'random-spiral-segment', sceneId: 'random-spiral-performance', count: 29,
        events: [
            ['random.neutral', 'shuffle-symbol-neutral'],
            ['random.turn', 'random-spiral-turn-0'],
            ['random.reform', 'random-spiral-reform'],
            ['random.reset', 'random-spiral-reset'],
        ],
        reflectivity: 0.31,
        silhouette(parts) {
            const segments = parts.filter((part) => part.components.cyclopsSymbol.role === 'segment')
                .sort((a, b) => a.components.cyclopsSymbol.index - b.components.cyclopsSymbol.index);
            const radius = (part) => Math.hypot(part.position.x - 336, part.position.y - 240);
            return segments.length === 28 && radius(segments[0]) < 8 && radius(segments.at(-1)) > 58
                && segments.at(-1).position.x > 390;
        },
    },
};
const config = configs[kind];
const lines = [];
let failures = 0;
function check(condition, message) {
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
}
const frame = (win) => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    win.requestAnimationFrame(finish);
    win.setTimeout(finish, 50);
});
const delay = (win, ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
function change(control, value) {
    control.value = value;
    control.dispatchEvent(new Event('change', { bubbles: true }));
    control.blur();
}

async function run() {
    const iframe = document.createElement('iframe');
    iframe.src = `../map.html?validation=${kind}-symbol-production-v1`;
    document.body.appendChild(iframe);
    await new Promise((resolve, reject) => {
        iframe.addEventListener('load', resolve, { once: true });
        setTimeout(() => reject(new Error('map.html did not load')), 5000);
    });
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    const api = win.__cyclopsMap;
    const original = api.serializeCurrent();
    const authored = await fetch(config.map).then((response) => response.json());
    api.loadMap(JSON.parse(JSON.stringify(authored)));

    const world = api.getWorld();
    const parts = [...world.allEntities()].filter((entity) => entity.components.cyclopsSymbol);
    const core = world.getEntity(config.coreId);
    const light = world.getEntity('light-1');
    check(parts.length === config.count, `${config.label} is a saved composition of ${config.count} ordinary authored parts (found ${parts.length})`);
    check(parts.every((part) => part.components.cyclopsSymbol.assetId === config.assetId
        && part.components.cyclopsSymbol.assemblyId === config.assemblyId),
        'every part retains stable reusable asset and assembly identity');
    check(parts.every((part) => ['circle', 'rect'].includes(part.components.renderable?.shape) && !part.components.renderable?.assetId),
        'construction uses engine-native primitive geometry with no font glyph or raster asset');
    check(config.silhouette(parts), `${config.label} has a deliberate, recognisable authored silhouette`);
    check(parts.every((part) => typeof part.components.renderable.color === 'object'),
        'all authored colour remains structured Infinite Colour data');
    check(!!core.components.surface && !!light.components.light && !core.components.light,
        'Surface and Point Light remain independent existing-system tracks');

    api.select(core.id);
    const field = doc.querySelector('[data-surface-field="reflectivity"]');
    change(field, String(config.reflectivity));
    check(core.components.surface.reflectivity === config.reflectivity,
        'the existing Surface Inspector edits the symbol without asset-specific UI');
    check(api.history.undo() && core.components.surface.reflectivity !== config.reflectivity,
        'the edit uses existing undo ownership');
    check(api.history.redo() && core.components.surface.reflectivity === config.reflectivity,
        'the edit uses existing redo ownership');

    const saved = api.serializeCurrent();
    check(saved.sceneId === config.sceneId && saved.entities.filter((entry) => entry.params?.assemblyId === config.assemblyId).length === config.count,
        'save preserves composition, Scene, and assembly identity');
    api.loadMap(JSON.parse(JSON.stringify(saved)));
    check(api.getWorld().getEntity(config.coreId).components.surface.reflectivity === config.reflectivity,
        'JSON reload preserves the non-default authored Surface value');

    const beforePlay = JSON.stringify(api.serializeCurrent());
    doc.querySelector('#map-header .cyclops-map-btn--play').click();
    await frame(win);
    const play = api.playMode;
    const runtimeSegment = play.world.allEntities().find((entity) => entity.id.startsWith(config.segmentPrefix)
        && entity.components.cyclopsSymbol?.phase === 0);
    const runtimePhaseOne = play.world.allEntities().find((entity) => entity.id.startsWith(config.segmentPrefix)
        && entity.components.cyclopsSymbol?.phase === 1);
    const runtimeCore = play.world.getEntity(config.coreId);
    check(play.active && play.scene.instance?.definition.id === config.sceneId,
        'PLAY enters the real authored performance Scene');
    check(play.presentation.getActiveMotion(runtimeSegment.id, 'ambient')?.clip.id === 'shuffle-symbol-neutral',
        'NEUTRAL runs through the existing ambient Motion slot');

    for (const [eventName, expectedClip] of config.events) {
        const result = play.scene.triggerEvent(eventName);
        const active = play.presentation.getActiveMotion(runtimeSegment.id, 'transient')?.clip.id;
        check(result.fired && active === expectedClip, `${eventName} conducts the registered ${expectedClip} Motion`);
    }
    // Re-fire the travelling performance and sample a real, live phase.
    play.scene.triggerEvent(config.events[1][0]);
    const phaseMotion = play.presentation.getActiveMotion(runtimePhaseOne.id, 'transient');
    const liveState = play.presentation.getState(runtimePhaseOne, win.performance.now() + (320 - phaseMotion.timeMs));
    check(liveState.brightness > 1.08 || liveState.scale > 1.04,
        'the primary performance visibly changes live PresentationState');

    const nowMs = win.performance.now();
    play.light.update(nowMs);
    play.reflection.update(nowMs);
    const descriptor = play.reflection.getRenderReflections().find((entry) => entry.surfaceEntityId === runtimeCore.id);
    const lightSample = play.light.sampleAt(runtimeCore.position, nowMs);
    check(Object.values(lightSample).some((value) => typeof value === 'number' && Math.abs(value) > 0.001)
        || !!lightSample.hueShift,
        'the independent Point Light supplies restrained internal illumination');
    check(descriptor?.highlight?.amount > 0 && descriptor.entity === runtimeCore,
        'the existing ReflectionSystem supplies the restrained Surface response');
    check(typeof runtimeCore.components.renderable.color === 'object' && typeof descriptor.baseFillColor === 'string',
        'runtime pixels resolve without flattening authored Infinite Colour identity');
    check(!play.world.allEntities().some((entity) => /(?:fair|random|shuffle)-system/.test(entity.type) || entity.id.startsWith('reflection-')),
        'no dedicated symbol subsystem, reflected Entity, or duplicate renderer ownership exists');

    doc.querySelector('#map-header .cyclops-map-btn--stop').click();
    await frame(win);
    check(!play.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
        'STOP discards runtime performance state and restores byte-identical authored truth');
    api.loadMap(original);
}

run().catch((error) => {
    failures++;
    lines.push(`[FAIL] ${error.stack ?? error.message}`);
}).finally(() => {
    lines.push(`Failures: ${failures}`);
    resultEl.textContent = lines.join('\n');
    resultEl.className = failures === 0 ? 'pass' : 'fail';
    document.documentElement.dataset.failures = String(failures);
});
