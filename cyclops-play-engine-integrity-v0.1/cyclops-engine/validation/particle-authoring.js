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
const nextFrame = (win) => new Promise((resolve) => win.requestAnimationFrame(resolve));

function change(doc, selector, value) {
    const control = doc.querySelector(selector);
    if (!control) throw new Error(`Missing authoring control ${selector}`);
    control.value = String(value);
    control.dispatchEvent(new Event('change', { bubbles: true }));
    control.blur();
}

function place(win, api, canvas, definitionId, screenX, screenY) {
    api.setTool('place');
    api.setPlaceDefinitionId(definitionId);
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new win.MouseEvent('mousedown', { clientX: rect.left + screenX, clientY: rect.top + screenY, button: 0, bubbles: true }));
    win.dispatchEvent(new win.MouseEvent('mouseup', { clientX: rect.left + screenX, clientY: rect.top + screenY, button: 0, bubbles: true }));
}

function compactSample(sample) {
    return sample.map((particle) => Object.fromEntries(Object.entries(particle).map(([key, value]) => [key, Math.round(value * 1000000) / 1000000])));
}

async function run() {
    const priorStorage = localStorage.getItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_KEY);

    const mapFrame = document.createElement('iframe');
    mapFrame.src = '../map.html?validation=particle-authoring-v0';
    document.body.appendChild(mapFrame);
    await waitForLoad(mapFrame);

    let win = mapFrame.contentWindow;
    let doc = mapFrame.contentDocument;
    let api = win.__cyclopsMap;
    const original = api.serializeCurrent();
    const legacy = structuredClone(original);
    delete legacy.particleDefinitions;
    legacy.entities = [];
    legacy.compounds = [];
    legacy.sceneId = null;
    legacy.sceneDefinition = null;
    legacy.playerSpawn = { x: 48, y: 48 };
    api.loadMap(legacy);

    check(Array.isArray(api.getWorld().particleDefinitions) && api.getWorld().particleDefinitions.length === 0,
        'legacy MapData without particle assets loads unchanged');

    doc.querySelector('[data-particle-action="create"]').click();
    let definition = api.getWorld().particleDefinitions[0];
    check(definition?.id === 'authored-particle-1' && definition.emission.mode === 'burst' && definition.shape === 'point',
        'Play Engine creates one bounded point-burst ParticleDefinition');
    check(typeof definition.color === 'object' && typeof definition.color.influence === 'object',
        'new authored particle colour keeps structured Infinite Colour identity');
    check(doc.querySelectorAll('[data-particle-field]').length >= 12 && !doc.querySelector('[data-particle-field="collision"]'),
        'authoring exposes the small proven parameter set without speculative particle physics');

    change(doc, '[data-particle-field="label"]', 'Foundation Spark');
    change(doc, '[data-particle-field="emission.burstCount"]', 30);
    change(doc, '[data-particle-field="lifetimeMs.0"]', 500);
    change(doc, '[data-particle-field="lifetimeMs.1"]', 900);
    change(doc, '[data-particle-field="speed.0"]', 60);
    change(doc, '[data-particle-field="speed.1"]', 140);
    change(doc, '[data-particle-field="color.base"]', 'violet');
    change(doc, '[data-particle-field="previewSeed"]', 4242);
    definition = api.getWorld().particleDefinitions[0];
    check(definition.label === 'Foundation Spark' && definition.emission.burstCount === 30
        && definition.lifetimeMs[0] === 500 && definition.speed[1] === 140 && definition.previewSeed === 4242,
        'authoring controls commit normalized definition values immediately');
    check(definition.color.base === 'violet' && typeof definition.color.influence === 'object',
        'changing the base preserves the rest of the structured colour definition');

    const beforeUndo = definition.previewSeed;
    const undoButton = [...doc.querySelectorAll('#map-header button')].find((button) => button.textContent === 'Undo');
    const redoButton = [...doc.querySelectorAll('#map-header button')].find((button) => button.textContent === 'Redo');
    undoButton.click();
    check(api.getWorld().particleDefinitions[0].previewSeed !== beforeUndo,
        'normal Map undo restores the previous ParticleDefinition value');
    redoButton.click();
    check(api.getWorld().particleDefinitions[0].previewSeed === beforeUndo,
        'normal Map redo restores the authored ParticleDefinition value');

    doc.querySelector('[data-particle-action="preview"]').click();
    let provenance = api.particles.getEmitterProvenance();
    const firstExpression = provenance.find((entry) => entry.definitionId === definition.id)?.expressionId;
    const firstSample = compactSample(api.particles.getParticleSample(firstExpression, 8));
    doc.querySelector('[data-particle-action="preview"]').click();
    provenance = api.particles.getEmitterProvenance();
    const secondExpression = provenance.find((entry) => entry.definitionId === definition.id)?.expressionId;
    const secondSample = compactSample(api.particles.getParticleSample(secondExpression, 8));
    check(firstSample.length === 8 && JSON.stringify(firstSample) === JSON.stringify(secondSample),
        'Preview Burst uses the real ParticleSystem and is repeatable for the same controlled seed');
    check(provenance[0]?.cause === 'authoring-preview' && provenance[0]?.seed === 4242,
        'preview provenance exposes definition, source cause, and controlled seed');

    change(doc, '[data-particle-field="emission.burstCount"]', 90);
    doc.querySelector('[data-particle-action="preview"]').click();
    const bounded = api.particles.getBudget();
    const boundedSource = api.particles.getEmitterProvenance()[0];
    check(bounded.activeParticles === 64 && bounded.droppedSpawns === 26
        && boundedSource.capacity === 64 && boundedSource.droppedSpawns === 26,
        'per-emitter capacity drops excess presentation work and reports the pressure');

    const canvas = doc.getElementById('map-canvas');
    place(win, api, canvas, 'emitter-custom', 256, 224);
    await nextFrame(win);
    const emitter = api.getWorld().getEntity('emitter-custom-1');
    api.select(emitter.id);
    change(doc, '[data-emitter-field="definitionId"]', definition.id);
    check(emitter.components.emitter.definitionId === definition.id && !emitter.components.particle,
        'a normal placed Emitter references the authored definition while particles remain non-entities');

    const saved = api.serializeCurrent();
    const savedDefinition = saved.particleDefinitions[0];
    const savedEmitter = saved.entities.find((entry) => entry.id === emitter.id);
    check(savedDefinition.id === definition.id && savedDefinition.emission.burstCount === 90
        && savedEmitter.params.definitionId === definition.id,
        'the existing MapData format carries authored definition plus ordinary emitter reference');
    check(!JSON.stringify(savedDefinition).includes('activeCount') && !JSON.stringify(saved).includes('burstRuntimes'),
        'serialization excludes transient emitter and particle simulation state');

    api.saveToLocalStorage();
    mapFrame.contentWindow.location.reload();
    await waitForLoad(mapFrame);
    win = mapFrame.contentWindow;
    doc = mapFrame.contentDocument;
    api = win.__cyclopsMap;
    definition = api.getWorld().particleDefinitions[0];
    check(definition?.id === 'authored-particle-1' && definition.previewSeed === 4242
        && api.getWorld().getEntity('emitter-custom-1')?.components.emitter.definitionId === definition.id,
        'author → save → page reload restores particle asset and its world reference');

    const beforePlay = JSON.stringify(api.serializeCurrent());
    doc.querySelector('.cyclops-map-btn--play').click();
    const playParticleSystem = api.playMode.particles;
    playParticleSystem.reset();
    const playRuntimeId = playParticleSystem.triggerBurst(definition.id, { position: { x: 160, y: 160 }, seed: definition.previewSeed, cause: 'explicit-test-semantic' });
    const playSample = compactSample(playParticleSystem.getParticleSample(`particle-burst:${playRuntimeId}`, 8));
    check(playRuntimeId && playSample.length === 8 && api.playMode.world.particleDefinitions[0].id === definition.id,
        'PLAY consumes the saved definition through the real runtime burst path');
    check(playParticleSystem.triggerBurst('missing-particle-definition', { position: { x: 0, y: 0 } }) === null,
        'a missing particle asset safely drops only particle expression');

    const ziloFrame = document.createElement('iframe');
    ziloFrame.src = '../zilo.html?validation=particle-parity-v0';
    document.body.appendChild(ziloFrame);
    await waitForLoad(ziloFrame);
    const zilo = ziloFrame.contentWindow.__ziloPlayer;
    zilo.display.loadAuthoredParticleContent(saved);
    zilo.display.particles.reset();
    const ziloRuntimeId = zilo.display.previewParticle(definition.id, { position: { x: 160, y: 160 }, seed: definition.previewSeed });
    const ziloSample = compactSample(zilo.display.particles.getParticleSample(`particle-burst:${ziloRuntimeId}`, 8));
    check(zilo.display.world.particleDefinitions[0].id === definition.id,
        'ZiloPlayer consumes the same authored particle asset through MapData interchange');
    check(JSON.stringify(ziloSample) === JSON.stringify(playSample),
        'Play Engine and ZiloPlayer produce matching seeded particle simulation semantics');
    check(zilo.display.particles.constructor.name === 'ParticleSystem'
        && playParticleSystem.constructor.name === 'ParticleSystem'
        && typeof zilo.display.particles.getParticleSample === 'function'
        && typeof playParticleSystem.getParticleSample === 'function',
        'both products execute the same ParticleSystem contract');

    zilo.display.stop();
    doc.querySelector('.cyclops-map-btn--stop').click();
    await nextFrame(win);
    check(!api.playMode.active && JSON.stringify(api.serializeCurrent()) === beforePlay,
        'STOP destroys particle runtime state and leaves authored MapData byte-identical');

    api.loadMap(original);
    if (priorStorage == null) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, priorStorage);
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
