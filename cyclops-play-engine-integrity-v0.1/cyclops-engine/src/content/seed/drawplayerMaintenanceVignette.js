// DrawPlayer Mark II maintenance vignette — creation content, not a system.
//
// This recipe evolves the canonical Mark II MapData into one real spatial
// task. Mark II travels through two authored Motion performances, the existing
// Move Network decides which movement requests are available, Scene conducts
// one operation semantic, and ordinary Manaic/Light/Surface owners make the
// console answer. The recipe deliberately does not add routing, scheduling,
// conditions, locomotion truth, orientation truth, blending, or AI.

export const DRAWPLAYER_MAINTENANCE_VIGNETTE_ID = 'drawplayer-maintenance-vignette-v1';
export const DRAWPLAYER_MAINTENANCE_TARGET_ID = 'maintenance-console-1';
export const DRAWPLAYER_MAINTENANCE_ROUTE_ID = 'maintenance-console-round-trip';
export const DRAWPLAYER_OPERATE_EVENT = 'drawplayer.operate';
export const DRAWPLAYER_APPROACH_DISTANCE = 48;

const bodyIds = [
    'drawplayer-mark-i-core-1',
    'drawplayer-mark-i-chest-1',
    'drawplayer-mark-i-pelvis-1',
    'drawplayer-mark-i-head-1',
    'drawplayer-mark-i-face-1',
    'drawplayer-mark-i-left-upper-arm-1',
    'drawplayer-mark-i-left-lower-arm-1',
    'drawplayer-mark-i-left-hand-1',
    'drawplayer-mark-i-right-upper-arm-1',
    'drawplayer-mark-i-right-lower-arm-1',
    'drawplayer-mark-i-right-hand-1',
    'drawplayer-mark-i-left-upper-leg-1',
    'drawplayer-mark-i-left-lower-leg-1',
    'drawplayer-mark-i-left-foot-1',
    'drawplayer-mark-i-right-upper-leg-1',
    'drawplayer-mark-i-right-lower-leg-1',
    'drawplayer-mark-i-right-foot-1',
    'drawplayer-mark-i-heart-light-1',
];

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const boundedGait = (id, direction = 1) => ({
    id,
    label: direction > 0 ? 'Maintenance Approach — Body Rhythm' : 'Maintenance Return — Body Rhythm',
    duration: 1280,
    loop: false,
    tracks: [
        track('offsetY', [k(0, 0), k(320, -3), k(640, 0), k(960, -3), k(1280, 0)]),
        track('rotation', [k(0, 0), k(320, -0.022 * direction), k(640, 0), k(960, 0.022 * direction), k(1280, 0)]),
        track('scale', [k(0, 1), k(320, 1.007), k(640, 1), k(960, 1.007), k(1280, 1)]),
    ],
});

const translationClip = (id, values, label) => ({
    id,
    label,
    duration: 1280,
    loop: false,
    tracks: [track('offsetX', [
        k(0, values[0]),
        k(260, values[1]),
        k(640, values[2]),
        k(1000, values[3]),
        k(1280, values[4]),
    ])],
});

const motion = (targetTag, motionClip, options = {}) => ({
    system: 'motion', targetTag, motionClip, ...options,
});

const approachResponses = [
    motion('drawplayer-mark-i-part', 'drawplayer-maintenance-approach-offset', { slot: 'ambient', hold: true }),
    motion('drawplayer-mark-i-core-line', 'drawplayer-maintenance-approach-core'),
    motion('drawplayer-mark-i-left-leg', 'drawplayer-mark-ii-walk-forward-left-leg'),
    motion('drawplayer-mark-i-right-leg', 'drawplayer-mark-ii-walk-forward-right-leg'),
    motion('drawplayer-mark-i-left-arm', 'drawplayer-mark-ii-walk-forward-left-arm'),
    motion('drawplayer-mark-i-right-arm', 'drawplayer-mark-ii-walk-forward-right-arm'),
];

const returnResponses = [
    motion('drawplayer-mark-i-part', 'drawplayer-maintenance-return-offset', { slot: 'ambient', hold: true }),
    motion('drawplayer-mark-i-core-line', 'drawplayer-maintenance-return-core'),
    motion('drawplayer-mark-i-left-leg', 'drawplayer-mark-ii-walk-backward-left-leg'),
    motion('drawplayer-mark-i-right-leg', 'drawplayer-mark-ii-walk-backward-right-leg'),
    motion('drawplayer-mark-i-left-arm', 'drawplayer-mark-ii-walk-backward-left-arm'),
    motion('drawplayer-mark-i-right-arm', 'drawplayer-mark-ii-walk-backward-right-arm'),
];

const consoleChildren = [
    {
        key: 'body', definition: 'surface-polished-metal', offset: { x: 0, y: 0 }, initialState: 'ON',
        params: {
            definitionId: 'polished-metal', width: 54, height: 84,
            reflectivity: 0.3, roughness: 0.24, reflectionOpacity: null,
            distortionAmplitude: null, imageReflection: false, planarReflection: false, depth: 0,
            manaicSurfaceResponse: {
                id: 'maintenance-console-1--body:machine-operation-surface-v1',
                enabled: true, kinds: ['machine-operation'], property: 'reflectivity',
                peakContribution: 0.18, durationMs: 720,
            },
        },
    },
    {
        key: 'status', definition: 'light', offset: { x: 0, y: -42 }, initialState: 'ON',
        params: {
            lightType: 'point', colorInfluence: 'daylight', intensity: 0.2,
            range: 118, depthReach: null, flicker: false,
            manaicLightResponse: {
                id: 'maintenance-console-1--status:machine-operation-light-v1',
                enabled: true, kinds: ['machine-operation'], intensityScale: 0.62,
                durationMs: 440, colorInfluence: 'daylight',
            },
        },
    },
    {
        key: 'plinth', definition: 'surface-hearth-stone', offset: { x: 0, y: 119 }, initialState: 'ON',
        params: {
            definitionId: 'hearth-stone', width: 104, height: 38,
            reflectivity: 0.12, roughness: 0.8, reflectionOpacity: null,
            distortionAmplitude: null, imageReflection: false, planarReflection: false, depth: 0,
            manaicSurfaceResponse: {
                id: 'maintenance-console-1--plinth:machine-operation-surface-v1',
                enabled: false, kinds: ['machine-operation'], property: 'reflectivity',
                peakContribution: 0.08, durationMs: 900,
            },
        },
    },
];

const consoleEntities = consoleChildren.map((child) => ({
    definition: child.definition,
    id: `${DRAWPLAYER_MAINTENANCE_TARGET_ID}--${child.key}`,
    position: { x: 530 + child.offset.x, y: 220 + child.offset.y },
    initialState: child.initialState,
    params: structuredClone(child.params),
}));

const contextualMoves = [
    {
        id: 'approach-console', label: 'Approach Console', kind: 'bounded',
        performance: { sceneEvent: 'drawplayer.approach-console' },
        entry: 'home-standing-facing-route', exit: 'console-reach-position',
        phaseSource: {
            entityId: 'drawplayer-mark-i-core-1', slot: 'transient',
            motionClipId: 'drawplayer-maintenance-approach-core',
        },
        phaseWindow: { entryEnd: 0.18, exitStart: 0.82 },
    },
    {
        id: 'return-home', label: 'Return Home', kind: 'bounded',
        performance: { sceneEvent: 'drawplayer.return-home' },
        entry: 'console-standing-facing-route', exit: 'home-standing-settled',
        phaseSource: {
            entityId: 'drawplayer-mark-i-core-1', slot: 'transient',
            motionClipId: 'drawplayer-maintenance-return-core',
        },
        phaseWindow: { entryEnd: 0.18, exitStart: 0.82 },
    },
];

const contextualLinks = [
    { from: 'idle', to: 'approach-console', compatibility: 'clean' },
    { from: 'stop', to: 'approach-console', compatibility: 'clean' },
    {
        from: 'approach-console', to: 'reach', compatibility: 'clean',
        phaseCompatibility: { entering: 'invalid', active: 'invalid', exiting: 'rough', complete: 'clean' },
    },
    { from: 'approach-console', to: 'stop', compatibility: 'workable' },
    { from: 'approach-console', to: 'attention', compatibility: 'workable' },
    {
        from: 'approach-console', to: 'crouch', compatibility: 'workable',
        phaseCompatibility: { entering: 'rough', active: 'rough', exiting: 'workable', complete: 'workable' },
    },
    {
        from: 'approach-console', to: 'turn-right', compatibility: 'clean',
        phaseCompatibility: { entering: 'invalid', active: 'invalid', exiting: 'rough', complete: 'clean' },
    },
    { from: 'attention', to: 'approach-console', compatibility: 'workable' },
    { from: 'crouch', to: 'stop', compatibility: 'workable' },
    {
        from: 'turn-right', to: 'turn-left', compatibility: 'workable',
        phaseCompatibility: { entering: 'invalid', active: 'invalid', exiting: 'rough', complete: 'workable' },
    },
    {
        from: 'turn-left', to: 'turn-right', compatibility: 'workable',
        phaseCompatibility: { entering: 'invalid', active: 'invalid', exiting: 'rough', complete: 'workable' },
    },
    {
        from: 'turn-left', to: 'return-home', compatibility: 'clean',
        phaseCompatibility: { entering: 'invalid', active: 'invalid', exiting: 'rough', complete: 'clean' },
    },
    { from: 'stop', to: 'return-home', compatibility: 'clean' },
    { from: 'return-home', to: 'stop', compatibility: 'workable' },
    { from: 'return-home', to: 'attention', compatibility: 'workable' },
    { from: 'return-home', to: 'crouch', compatibility: 'rough' },
    {
        from: 'return-home', to: 'idle', compatibility: 'clean',
        phaseCompatibility: { entering: 'invalid', active: 'invalid', exiting: 'workable', complete: 'clean' },
    },
];

function upsertLinks(baseLinks, additions) {
    const links = baseLinks.map((link) => structuredClone(link));
    for (const addition of additions) {
        const index = links.findIndex((link) => link.from === addition.from && link.to === addition.to);
        if (index >= 0) links[index] = structuredClone(addition);
        else links.push(structuredClone(addition));
    }
    return links;
}

/** Build the standalone, serializable vignette MapData from canonical Mark II. */
export function createDrawPlayerMaintenanceVignetteMapData(markIIMapData) {
    if (!markIIMapData?.moveNetworkDefinition || !markIIMapData?.sceneDefinition) {
        throw new Error('Maintenance vignette needs the canonical DrawPlayer Mark II MapData');
    }
    const map = structuredClone(markIIMapData);
    map.sceneId = DRAWPLAYER_MAINTENANCE_VIGNETTE_ID;

    // Retire the small Mark-I/II campfire test stage from this one creation;
    // the maintenance console is the single visible task target.
    const retiredStageIds = new Set(['surface-hearth-stone-1', 'light-1', 'emitter-campfire-1']);
    map.entities = map.entities.filter((entity) => !retiredStageIds.has(entity.id));
    map.entities.push(...structuredClone(consoleEntities));

    map.compoundDefinitions = [
        ...map.compoundDefinitions.filter((definition) => definition.id !== 'drawplayer-maintenance-console'),
        {
            id: 'drawplayer-maintenance-console',
            label: 'DrawPlayer Maintenance Console',
            children: structuredClone(consoleChildren),
        },
    ];
    map.compounds = [
        ...map.compounds.filter((instance) => instance.id !== DRAWPLAYER_MAINTENANCE_TARGET_ID),
        {
            id: DRAWPLAYER_MAINTENANCE_TARGET_ID,
            definitionId: 'drawplayer-maintenance-console',
            anchor: { x: 530, y: 220 },
            childIds: consoleEntities.map((entity) => entity.id),
        },
    ];

    map.motionClips = [
        ...map.motionClips.filter((clip) => !clip.id.startsWith('drawplayer-maintenance-')),
        boundedGait('drawplayer-maintenance-approach-core', 1),
        boundedGait('drawplayer-maintenance-return-core', -1),
        translationClip(
            'drawplayer-maintenance-approach-offset', [0, 8, 24, 40, DRAWPLAYER_APPROACH_DISTANCE],
            'Maintenance Approach — World-relative Visual Offset',
        ),
        translationClip(
            'drawplayer-maintenance-return-offset', [DRAWPLAYER_APPROACH_DISTANCE, 40, 24, 8, 0],
            'Maintenance Return — World-relative Visual Offset',
        ),
    ];

    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: DRAWPLAYER_MAINTENANCE_VIGNETTE_ID,
        label: 'DrawPlayer Mark II — Maintenance Vignette v1',
        map: DRAWPLAYER_MAINTENANCE_VIGNETTE_ID,
        bindings: [
            ...map.sceneDefinition.bindings.filter((binding) => ![
                'drawplayer.approach-console', 'drawplayer.return-home', DRAWPLAYER_OPERATE_EVENT,
            ].includes(binding.event)),
            { event: 'drawplayer.approach-console', cooldownMs: 0, responses: structuredClone(approachResponses) },
            { event: 'drawplayer.return-home', cooldownMs: 0, responses: structuredClone(returnResponses) },
            {
                event: DRAWPLAYER_OPERATE_EVENT,
                cooldownMs: 0,
                responses: [{
                    system: 'manaic',
                    effect: 'drawplayer-console-operation-v1',
                    positionEntity: 'maintenance-console-1--status',
                    params: { magnitude: 0.78, direction: { x: 0, y: 1 } },
                }],
            },
        ],
    };

    map.manaicDefinition = map.manaicDefinition ?? { bindings: [], impulseProfiles: [], particleResponses: [] };
    map.manaicDefinition.impulseProfiles = [
        ...(map.manaicDefinition.impulseProfiles ?? []).filter((profile) => profile.id !== 'drawplayer-console-operation-v1'),
        {
            id: 'drawplayer-console-operation-v1', kind: 'machine-operation',
            magnitudeScale: 1, radius: 118, deliveryMode: 'instant',
        },
    ];

    map.moveNetworkDefinition = {
        ...map.moveNetworkDefinition,
        id: 'drawplayer-maintenance-move-network-v1',
        label: 'DrawPlayer Mark II — Maintenance Vocabulary',
        moves: [
            ...map.moveNetworkDefinition.moves.filter((move) => !contextualMoves.some((candidate) => candidate.id === move.id)),
            ...structuredClone(contextualMoves),
        ],
        links: upsertLinks(map.moveNetworkDefinition.links, contextualLinks),
        routes: [{
            id: DRAWPLAYER_MAINTENANCE_ROUTE_ID,
            label: 'Home → Console → Operate → Home',
            moveIds: [
                'idle', 'approach-console', 'stop', 'turn-right', 'reach',
                'stop', 'turn-left', 'return-home', 'stop', 'idle',
            ],
        }],
    };

    return map;
}

export function getDrawPlayerMaintenanceBodyIds() {
    return bodyIds.slice();
}
