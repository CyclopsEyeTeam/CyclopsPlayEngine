// Zilo-readiness validation, not a Zilo implementation.
// Drives Living Scene 01 and verifies that existing expression systems
// expose their real authored/World provenance without pixel or audio
// analysis, duplicate entities, or identity-bearing particle Entities.

const resultEl = document.getElementById('result');
const lines = [];
let failures = 0;

function check(condition, message) {
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
}

function nextFrame(win) {
    return new Promise((resolve) => {
        let settled = false;
        const finish = () => {
            if (settled) return;
            settled = true;
            resolve();
        };
        win.requestAnimationFrame(finish);
        win.setTimeout(finish, 50);
    });
}

async function waitForSession(win) {
    for (let i = 0; i < 120; i++) {
        if (win.__cyclopsScene) return win.__cyclopsScene;
        await nextFrame(win);
    }
    throw new Error('Living Scene 01 did not expose its session');
}

async function run() {
    const frame = document.createElement('iframe');
    frame.src = '../scene.html?validation=provenance-readiness-v1';
    document.body.appendChild(frame);
    await new Promise((resolve, reject) => {
        frame.addEventListener('load', resolve, { once: true });
        setTimeout(() => reject(new Error('scene.html did not load')), 5000);
    });

    const win = frame.contentWindow;
    const session = await waitForSession(win);
    await nextFrame(win);
    await nextFrame(win);

    const { world, presentationSystem, particleSystem, reflectionSystem, audioSystem, observationSystem } = session;
    const willow = world.getEntity('willow-1');
    const nowMs = win.performance.now();

    // Hidden validation frames may have their render clock throttled. Tick
    // the real runtime system once so this proof does not depend on browser
    // visibility policy; the calculation and ownership stay unchanged.
    reflectionSystem.update(nowMs);

    check(!!presentationSystem.getState(willow, nowMs) && world.getEntity(willow.id) === willow,
        'ordinary presentation resolves from the real World entity');

    const reflections = reflectionSystem.getRenderReflections();
    const reflectedSources = reflections.flatMap((surface) => surface.sources);
    check(reflectedSources.length > 0 && reflectedSources.every((source) => world.getEntity(source.entity.id) === source.entity),
        'reflection sources retain direct references to real World entities');

    particleSystem.triggerBurst('tree-leaf-burst', {
        position: { x: willow.position.x, y: willow.position.y },
        sourceEntityId: willow.id,
        cause: 'provenance-readiness',
    });
    await nextFrame(win);

    const particleBudgetBefore = particleSystem.getBudget();
    const emitterProvenance = particleSystem.getEmitterProvenance();
    const particleRenderState = particleSystem.getRenderParticles(win.performance.now());
    const particleBudgetAfter = particleSystem.getBudget();
    const willowBurst = emitterProvenance.find((record) => record.sourceEntityId === willow.id);
    const willowParticle = particleRenderState.world.find((particle) => particle.sourceEntityId === willow.id);

    check(willowBurst?.sourceEntity === willow && willowBurst.definitionId === 'tree-leaf-burst',
        'particle expression traces to its source Entity and authored definition');
    check(willowParticle?.emitterDefinitionId === 'tree-leaf-burst' && willowParticle.cause === 'provenance-readiness',
        'renderer-ready particles retain source, definition, and cause provenance');
    check(!('id' in (willowParticle ?? {})),
        'particles remain cheap expressions without gameplay identity');
    check(particleBudgetBefore.activeParticles === particleBudgetAfter.activeParticles,
        'reading particle provenance does not mutate particle runtime state');

    const audioCountBefore = audioSystem.getDebugState().activeVoices;
    const voiceProvenance = audioSystem.getVoiceProvenance();
    const audioCountAfter = audioSystem.getDebugState().activeVoices;
    const campfireVoice = voiceProvenance.find((voice) => voice.definitionId === 'campfire-crackle');

    check(campfireVoice?.positionEntity === world.getEntity('campfire-light-1'),
        'audio expression traces to its authored definition and real position Entity');
    check(voiceProvenance.every((voice) => !('source' in voice) && !('voiceGain' in voice) && !('pannerNode' in voice)),
        'audio provenance exposes no Web Audio implementation nodes');
    check(audioCountBefore === audioCountAfter,
        'reading audio provenance does not change voice ownership or count');

    let received = null;
    const unsubscribe = observationSystem.subscribe('*', (record) => { received = record; });
    const semanticRecord = { category: 'validation', type: 'provenance.readiness', timestamp: win.performance.now() };
    observationSystem.emit(semanticRecord);
    unsubscribe();
    check(received === semanticRecord,
        'Observation forwards the same structured semantic record without translation');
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
