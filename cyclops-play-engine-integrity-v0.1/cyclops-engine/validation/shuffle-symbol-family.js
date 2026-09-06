import { buildWorldFromMapData } from '../src/content/MapSerializer.js';

const resultEl = document.getElementById('result');
const lines = [];
let failures = 0;
function check(condition, message) {
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
}

async function load(path) {
    const data = await fetch(path).then((response) => response.json());
    return { data, world: buildWorldFromMapData(data).world };
}

async function run() {
    const eye = await load('../src/content/seed/mechanical-eye-v1.map.json');
    const fair = await load('../src/content/seed/fair-infinity-v1.map.json');
    const random = await load('../src/content/seed/random-spiral-v1.map.json');
    const worlds = [eye.world, fair.world, random.world];
    const authored = worlds.map((world) => [...world.allEntities()].filter((entity) => entity.type !== 'player' && entity.type !== 'light'));

    check(eye.data.sceneId === 'mechanical-eye-performance'
        && fair.data.sceneId === 'fair-infinity-performance'
        && random.data.sceneId === 'random-spiral-performance',
        'Eye, FAIR, and RANDOM each carry an independent Scene-conducted performance set');
    check(authored.every((parts) => parts.every((part) => ['circle', 'rect'].includes(part.components.renderable?.shape))),
        'all three silhouettes use the same engine-native primitive vocabulary');
    check(authored.every((parts) => parts.every((part) => !part.components.renderable?.assetId)),
        'the family has no font glyph, raster asset, or special icon renderer dependency');
    check(authored.every((parts) => parts.every((part) => typeof part.components.renderable?.color === 'object')),
        'the family shares structured Infinite Colour authorship');
    check(worlds.every((world) => world.allEntities().some((entity) => entity.components.light?.type === 'point')),
        'each mechanism composes an ordinary Point Light');
    check(worlds.every((world) => world.allEntities().some((entity) => entity.components.surface)),
        'each mechanism composes an ordinary ReflectionSystem Surface receiver');
    check(fair.world.allEntities().filter((entity) => entity.components.cyclopsSymbol)
        .every((entity) => entity.components.cyclopsSymbol.family === 'cyclops-shuffle-symbols-v1')
        && random.world.allEntities().filter((entity) => entity.components.cyclopsSymbol)
            .every((entity) => entity.components.cyclopsSymbol.family === 'cyclops-shuffle-symbols-v1'),
        'FAIR and RANDOM explicitly identify the shared production family without runtime behavior');
    const colorBases = new Set(authored.flatMap((parts) => parts.map((part) => part.components.renderable.color.base)));
    check(colorBases.has('gray') && colorBases.has('cyan') && colorBases.has('violet') && colorBases.has('black'),
        `siblings share machined neutrals while retaining distinct restrained accent identities (${[...colorBases].join(', ')})`);
    check(!worlds.some((world) => world.allEntities().some((entity) => /(?:eye|fair|random|shuffle)-system/.test(entity.type))),
        'coherence requires no Eye/Fair/Random/Shuffle subsystem');
    check(eye.data.compounds?.[0]?.childIds.length === 9
        && fair.data.compounds?.[0]?.childIds.length === 26
        && random.data.compounds?.[0]?.childIds.length === 30,
        'all three saved maps migrate their ordinary entries into one named reusable composition');
    check(fair.data.entities.some((entry) => entry.definition === 'fair-infinity-core' && entry.position.y !== 240)
        && random.data.entities.some((entry) => entry.definition === 'random-spiral-core' && entry.position.y !== 240),
        'both new assets record the small explicit Y-order workaround instead of hiding the layer limitation');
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
