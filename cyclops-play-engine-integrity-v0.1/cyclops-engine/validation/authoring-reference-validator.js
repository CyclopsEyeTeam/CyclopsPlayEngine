const result = document.getElementById('result');
const lines = [];
let checks = 0;
let failures = 0;
const check = (condition, message) => {
    checks++;
    lines.push(`${condition ? '[PASS]' : '[FAIL]'} ${message}`);
    if (!condition) failures++;
};

let validateAuthoredMapData = null;
try {
    ({ validateAuthoredMapData } = await import('../src/content/AuthoringReferenceValidator.js'));
} catch { /* Missing module is reported by the first check. */ }

check(typeof validateAuthoredMapData === 'function',
    'a read-only authoring reference validator is available outside PLAY');

if (validateAuthoredMapData) {
    const map = {
        formatVersion: 1,
        entities: [
            { id: 'arm', definition: 'arm', position: { x: 12, y: 8 } },
            { id: 'indicator', definition: 'indicator', position: { x: 25, y: 8 } },
        ],
        motionClips: [{ id: 'turn', duration: 100, tracks: [] }],
        sceneId: 'workshop',
        sceneDefinition: {
            id: 'workshop',
            bindings: [
                { event: 'ready', responses: [{ system: 'motion', targetId: 'arm', motionClip: 'turn' }] },
                { event: 'use', responses: [{ system: 'spatial', targetId: 'indicator', effect: 'commit-motion-translation' }] },
            ],
        },
        moveNetworkDefinition: {
            id: 'workshop-network',
            initialMoveId: 'ready',
            moves: [
                { id: 'ready', performance: { sceneEvent: 'ready' }, phaseSource: { entityId: 'arm', motionClipId: 'turn' } },
                { id: 'use', performance: { sceneEvent: 'use' }, phaseSource: { entityId: 'indicator', motionClipId: 'turn' } },
            ],
            links: [{
                from: 'ready', to: 'use',
                requiresEntityPositions: [{ entityId: 'arm', position: { x: 12, y: 8 }, tolerance: 1 }],
                requiresEntityOrientations: [{ entityId: 'arm', orientation: Math.PI / 2, tolerance: 0.01 }],
            }],
            routes: [{ id: 'route', moveIds: ['ready', 'use'] }],
            directControl: { roles: [{ id: 'indicator', targetTags: ['indicator'], moveIds: ['use'] }] },
        },
    };
    const original = JSON.stringify(map);
    check(validateAuthoredMapData(map).length === 0 && JSON.stringify(map) === original,
        'valid explicit Scene/Move references pass without mutating authored MapData');

    const broken = structuredClone(map);
    broken.sceneDefinition.bindings[0].responses[0].targetId = 'absent';
    broken.sceneDefinition.bindings[0].responses[0].motionClip = 'missing-clip';
    broken.moveNetworkDefinition.moves[1].performance.sceneEvent = 'unbound';
    broken.moveNetworkDefinition.moves[1].phaseSource.entityId = 'absent';
    broken.moveNetworkDefinition.moves[1].phaseSource.motionClipId = 'missing-clip';
    broken.moveNetworkDefinition.initialMoveId = 'missing-move';
    broken.moveNetworkDefinition.links[0].to = 'missing-move';
    broken.moveNetworkDefinition.routes[0].moveIds.push('missing-move');
    broken.moveNetworkDefinition.directControl.roles[0].moveIds.push('missing-move');
    broken.moveNetworkDefinition.links[0].requiresEntityPositions[0] = {
        entityId: 'absent', position: { x: 'bad', y: 8 }, tolerance: -1,
    };
    broken.moveNetworkDefinition.links[0].requiresEntityOrientations[0] = {
        entityId: 'arm', orientation: 'bad', tolerance: 0.01,
    };
    const brokenBefore = JSON.stringify(broken);
    const issues = validateAuthoredMapData(broken);
    const has = (code, path) => issues.some((issue) => issue.code === code && issue.path === path);
    check(has('missing-entity', 'sceneDefinition.bindings[0].responses[0].targetId')
        && has('missing-entity', 'moveNetworkDefinition.moves[1].phaseSource.entityId')
        && has('missing-entity', 'moveNetworkDefinition.links[0].requiresEntityPositions[0].entityId'),
    'missing entity references are reported at their authored paths');
    check(has('missing-motion-clip', 'sceneDefinition.bindings[0].responses[0].motionClip')
        && has('missing-motion-clip', 'moveNetworkDefinition.moves[1].phaseSource.motionClipId')
        && has('missing-scene-event', 'moveNetworkDefinition.moves[1].performance.sceneEvent'),
    'missing clip and Scene event references stay separate from gameplay authority');
    check(has('missing-move', 'moveNetworkDefinition.initialMoveId')
        && has('missing-move', 'moveNetworkDefinition.links[0].to')
        && has('missing-move', 'moveNetworkDefinition.routes[0].moveIds[2]')
        && has('missing-move', 'moveNetworkDefinition.directControl.roles[0].moveIds[1]'),
    'initial, link, route and direct-control Move IDs are checked before normalization drops them');
    check(has('invalid-position-receptor', 'moveNetworkDefinition.links[0].requiresEntityPositions[0]')
        && has('invalid-orientation-receptor', 'moveNetworkDefinition.links[0].requiresEntityOrientations[0]')
        && JSON.stringify(broken) === brokenBefore,
    'malformed finite receptors are diagnosed without repairing authored data');

    const external = structuredClone(map);
    external.motionClips = [];
    check(validateAuthoredMapData(external, { knownMotionClipIds: ['turn'] }).length === 0,
        'an explicit external clip catalog can validate legacy references without mutating the Map');
    const legacy = structuredClone(map);
    legacy.sceneDefinition = null;
    check(!validateAuthoredMapData(legacy).some((issue) => issue.code === 'missing-scene-event'),
        'code-registered legacy Scenes are not guessed from absent inline MapData');

    const { createMechanicalValveMapData } = await import('../src/content/seed/mechanicalValveVignette.js');
    const markII = await fetch('../src/content/seed/drawplayer-mark-ii.map.json').then((response) => response.json());
    const existingCreation = createMechanicalValveMapData(markII);
    const existingBytes = JSON.stringify(existingCreation);
    check(validateAuthoredMapData(existingCreation).length === 0
        && JSON.stringify(existingCreation) === existingBytes,
        'an existing independent physical creation validates without altering authored bytes');
}

result.textContent = [...lines, `Checks: ${checks}`, `Failures: ${failures}`].join('\n');
result.className = failures === 0 ? 'pass' : 'fail';
document.documentElement.dataset.checks = String(checks);
document.documentElement.dataset.failures = String(failures);
