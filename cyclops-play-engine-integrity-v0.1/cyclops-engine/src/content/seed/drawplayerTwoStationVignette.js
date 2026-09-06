// DrawPlayer Mark II — Two-Station Spatial Continuity v1.
//
// This is creation content. Stations are ordinary Compound instances, travel
// is ordinary Motion conducted by Scene, and Move Network still says only
// which explicit movement request is available. The one newly earned bridge
// is authored as a Scene response: commit the translation already presented
// by Motion into the disposable Play World's ordinary entity positions.

export const DRAWPLAYER_TWO_STATION_ID = 'drawplayer-two-station-vignette-v1';
export const DRAWPLAYER_TWO_STATION_ROUTE_ID = 'two-station-maintenance-handoff';
export const DRAWPLAYER_STATION_A_ID = 'maintenance-station-a';
export const DRAWPLAYER_STATION_B_ID = 'maintenance-station-b';
export const DRAWPLAYER_OPERATE_A_EVENT = 'drawplayer.operate-station-a';
export const DRAWPLAYER_OPERATE_B_EVENT = 'drawplayer.operate-station-b';
export const ORIGIN_TO_A_DISTANCE = 48;
export const A_TO_B_DISTANCE = -96;
export const B_TO_SETTLE_DISTANCE = 48;

const BODY_IDS = Object.freeze([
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
]);

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const motion = (targetTag, motionClip, options = {}) => ({ system: 'motion', targetTag, motionClip, ...options });
const commitBodyTranslation = () => ({
    system: 'spatial',
    effect: 'commit-motion-translation',
    targetTag: 'drawplayer-mark-i-part',
    slot: 'ambient',
});

function travelClip(id, distance, duration, label) {
    return {
        id,
        label,
        duration,
        loop: false,
        tracks: [track('offsetX', [
            k(0, 0),
            k(duration * 0.2, distance * 0.12),
            k(duration * 0.5, distance * 0.5),
            k(duration * 0.8, distance * 0.88),
            k(duration, distance),
        ])],
    };
}

const LEFT_REACH_CLIPS = Object.freeze([
    {
        id: 'drawplayer-two-station-reach-left-core', label: 'Station B — Left Reach Core', duration: 1050, loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(220, -2), k(610, -5), k(1050, 0)]),
            track('rotation', [k(0, 0), k(220, 0.02), k(610, 0.055), k(1050, 0)]),
        ],
    },
    {
        id: 'drawplayer-two-station-reach-left-right-arm', label: 'Station B — Counterbalance Arm', duration: 1050, loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(220, 1), k(610, 3), k(1050, 0)]),
            track('rotation', [k(0, 0), k(220, -0.03), k(610, -0.08), k(1050, 0)]),
        ],
    },
    {
        id: 'drawplayer-two-station-reach-left-upper', label: 'Station B — Left Upper Arm', duration: 1050, loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(220, -5), k(610, -13), k(1050, 0)]),
            track('offsetY', [k(0, 0), k(220, -7), k(610, -18), k(1050, 0)]),
            track('rotation', [k(0, 0), k(220, 0.42), k(610, 1.22), k(1050, 0)]),
        ],
    },
    {
        id: 'drawplayer-two-station-reach-left-lower', label: 'Station B — Left Lower Arm', duration: 1050, loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(220, -16), k(610, -43), k(1050, 0)]),
            track('offsetY', [k(0, 0), k(220, -19), k(610, -50), k(1050, 0)]),
            track('rotation', [k(0, 0), k(220, 0.48), k(610, 1.38), k(1050, 0)]),
        ],
    },
    {
        id: 'drawplayer-two-station-reach-left-hand', label: 'Station B — Left Hand', duration: 1050, loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(220, -25), k(610, -67), k(1050, 0)]),
            track('offsetY', [k(0, 0), k(220, -27), k(610, -72), k(1050, 0)]),
            track('scale', [k(0, 1), k(220, 1.04), k(610, 1.13), k(1050, 1)]),
        ],
    },
]);

const TRAVEL_CORE_CLIP = Object.freeze({
    id: 'drawplayer-two-station-travel-rhythm',
    label: 'Two-Station Travel — Core Rhythm',
    duration: 960,
    loop: true,
    tracks: [
        track('offsetY', [k(0, 0), k(240, -3), k(480, 0), k(720, -3), k(960, 0)]),
        track('rotation', [k(0, 0), k(240, -0.022), k(480, 0), k(720, 0.022), k(960, 0)]),
        track('scale', [k(0, 1), k(240, 1.007), k(480, 1), k(720, 1.007), k(960, 1)]),
    ],
});

function stationChildren(stationId, colorInfluence, surfaceDefinition, roughness, reflectivity) {
    return [
        {
            key: 'body', definition: surfaceDefinition, offset: { x: 0, y: 0 }, initialState: 'ON',
            params: {
                definitionId: surfaceDefinition.replace('surface-', ''), width: 54, height: 84,
                reflectivity, roughness, reflectionOpacity: null, distortionAmplitude: null,
                imageReflection: false, planarReflection: false, depth: 0,
                manaicSurfaceResponse: {
                    id: `${stationId}--body:machine-operation-surface-v1`, enabled: true,
                    kinds: ['machine-operation'], property: 'reflectivity',
                    peakContribution: 0.16, durationMs: 700,
                },
            },
        },
        {
            key: 'status', definition: 'light', offset: { x: 0, y: -42 }, initialState: 'ON',
            params: {
                lightType: 'point', colorInfluence, intensity: 0.18, range: 104,
                depthReach: null, flicker: false,
                manaicLightResponse: {
                    id: `${stationId}--status:machine-operation-light-v1`, enabled: true,
                    kinds: ['machine-operation'], intensityScale: 0.56,
                    durationMs: 420, colorInfluence,
                },
            },
        },
        {
            key: 'plinth', definition: 'surface-hearth-stone', offset: { x: 0, y: 119 }, initialState: 'ON',
            params: {
                definitionId: 'hearth-stone', width: 104, height: 38,
                reflectivity: 0.1, roughness: 0.82, reflectionOpacity: null,
                distortionAmplitude: null, imageReflection: false, planarReflection: false, depth: 0,
                manaicSurfaceResponse: {
                    id: `${stationId}--plinth:machine-operation-surface-v1`, enabled: false,
                    kinds: ['machine-operation'], property: 'reflectivity',
                    peakContribution: 0.06, durationMs: 840,
                },
            },
        },
    ];
}

const STATIONS = Object.freeze([
    {
        id: DRAWPLAYER_STATION_A_ID,
        definitionId: 'drawplayer-maintenance-station-a',
        label: 'Station A — Daylight Service Console',
        anchor: { x: 530, y: 220 },
        children: stationChildren(DRAWPLAYER_STATION_A_ID, 'daylight', 'surface-polished-metal', 0.24, 0.3),
    },
    {
        id: DRAWPLAYER_STATION_B_ID,
        definitionId: 'drawplayer-maintenance-station-b',
        label: 'Station B — Ember Service Console',
        anchor: { x: 210, y: 220 },
        children: stationChildren(DRAWPLAYER_STATION_B_ID, 'ember', 'surface-dark-mirror', 0.48, 0.22),
    },
]);

function stationEntities(station) {
    return station.children.map((child) => ({
        definition: child.definition,
        id: `${station.id}--${child.key}`,
        position: { x: station.anchor.x + child.offset.x, y: station.anchor.y + child.offset.y },
        initialState: child.initialState,
        params: structuredClone(child.params),
    }));
}

const travelResponses = (clipId, direction) => [
    // If another carrier is active, settle it into World first. On resume of
    // this same clip, the operation is a zero-delta rebase followed by the
    // same paused playhead — no reset and no second clock.
    commitBodyTranslation(),
    motion('drawplayer-mark-i-part', clipId, { slot: 'ambient', hold: true, resume: true }),
    // This rhythm deliberately is not any Move's phase source. It replaces
    // IDLE on the core line while Move Network continues to observe the
    // one authoritative travel carrier in the ambient slot.
    motion('drawplayer-mark-i-core-line', TRAVEL_CORE_CLIP.id),
    motion('drawplayer-mark-i-left-leg', direction > 0 ? 'drawplayer-mark-ii-walk-forward-left-leg' : 'drawplayer-mark-ii-walk-backward-left-leg'),
    motion('drawplayer-mark-i-right-leg', direction > 0 ? 'drawplayer-mark-ii-walk-forward-right-leg' : 'drawplayer-mark-ii-walk-backward-right-leg'),
    motion('drawplayer-mark-i-left-arm', direction > 0 ? 'drawplayer-mark-ii-walk-forward-left-arm' : 'drawplayer-mark-ii-walk-backward-left-arm'),
    motion('drawplayer-mark-i-right-arm', direction > 0 ? 'drawplayer-mark-ii-walk-forward-right-arm' : 'drawplayer-mark-ii-walk-backward-right-arm'),
];

const CONTEXTUAL_MOVES = Object.freeze([
    {
        id: 'travel-origin-a', label: 'Travel Origin → Station A', kind: 'bounded',
        performance: { sceneEvent: 'drawplayer.travel-origin-a' },
        entry: 'origin-facing-a', exit: 'station-a-approach',
        phaseSource: { entityId: 'drawplayer-mark-i-core-1', slot: 'ambient', motionClipId: 'drawplayer-two-station-origin-a' },
        phaseWindow: { entryEnd: 0.18, exitStart: 0.82 },
    },
    {
        id: 'travel-a-b', label: 'Travel Station A → Station B', kind: 'bounded',
        performance: { sceneEvent: 'drawplayer.travel-a-b' },
        entry: 'station-a-facing-b', exit: 'station-b-approach',
        phaseSource: { entityId: 'drawplayer-mark-i-core-1', slot: 'ambient', motionClipId: 'drawplayer-two-station-a-b' },
        phaseWindow: { entryEnd: 0.16, exitStart: 0.84 },
    },
    {
        id: 'reach-left', label: 'Reach Left / Operate Station B', kind: 'bounded',
        performance: { sceneEvent: 'drawplayer.reach-left' },
        entry: 'station-b-standing-facing-left', exit: 'station-b-contact-left',
        phaseSource: { entityId: 'drawplayer-mark-i-core-1', slot: 'transient', motionClipId: 'drawplayer-two-station-reach-left-core' },
        phaseWindow: { entryEnd: 0.18, exitStart: 0.82 },
    },
    {
        id: 'travel-b-settle', label: 'Travel Station B → Centre Settle', kind: 'bounded',
        performance: { sceneEvent: 'drawplayer.travel-b-settle' },
        entry: 'station-b-withdrawn', exit: 'centre-settled',
        phaseSource: { entityId: 'drawplayer-mark-i-core-1', slot: 'ambient', motionClipId: 'drawplayer-two-station-b-settle' },
        phaseWindow: { entryEnd: 0.18, exitStart: 0.82 },
    },
]);

const CONTEXTUAL_LINKS = Object.freeze([
    { from: 'idle', to: 'travel-origin-a', compatibility: 'clean' },
    { from: 'stop', to: 'travel-origin-a', compatibility: 'clean' },
    { from: 'travel-origin-a', to: 'stop', compatibility: 'workable' },
    { from: 'travel-origin-a', to: 'attention', compatibility: 'workable' },
    { from: 'attention', to: 'travel-origin-a', compatibility: 'workable' },
    { from: 'travel-origin-a', to: 'turn-right', compatibility: 'clean', phaseCompatibility: { entering: 'invalid', active: 'invalid', exiting: 'rough', complete: 'clean' } },
    { from: 'stop', to: 'turn-right', compatibility: 'clean' },
    { from: 'turn-right', to: 'reach', compatibility: 'clean', phaseCompatibility: { entering: 'invalid', active: 'invalid', exiting: 'rough', complete: 'clean' } },
    { from: 'reach', to: 'stop', compatibility: 'workable' },
    { from: 'reach', to: 'travel-a-b', compatibility: 'invalid' },
    { from: 'stop', to: 'turn-left', compatibility: 'clean' },
    { from: 'turn-left', to: 'travel-a-b', compatibility: 'clean', phaseCompatibility: { entering: 'invalid', active: 'invalid', exiting: 'rough', complete: 'clean' } },
    { from: 'stop', to: 'travel-a-b', compatibility: 'clean' },
    { from: 'travel-a-b', to: 'stop', compatibility: 'workable' },
    { from: 'travel-a-b', to: 'attention', compatibility: 'workable' },
    { from: 'attention', to: 'travel-a-b', compatibility: 'workable' },
    { from: 'travel-a-b', to: 'travel-origin-a', compatibility: 'rough', phaseCompatibility: { entering: 'invalid', active: 'invalid', exiting: 'rough', complete: 'rough' } },
    { from: 'travel-a-b', to: 'turn-left', compatibility: 'clean', phaseCompatibility: { entering: 'invalid', active: 'invalid', exiting: 'rough', complete: 'clean' } },
    { from: 'stop', to: 'reach-left', compatibility: 'clean' },
    { from: 'turn-left', to: 'reach-left', compatibility: 'clean', phaseCompatibility: { entering: 'invalid', active: 'invalid', exiting: 'rough', complete: 'clean' } },
    { from: 'reach-left', to: 'stop', compatibility: 'workable' },
    { from: 'reach-left', to: 'travel-b-settle', compatibility: 'invalid' },
    { from: 'stop', to: 'travel-b-settle', compatibility: 'clean' },
    { from: 'travel-b-settle', to: 'stop', compatibility: 'workable' },
    { from: 'travel-b-settle', to: 'attention', compatibility: 'workable' },
    { from: 'attention', to: 'travel-b-settle', compatibility: 'workable' },
    { from: 'travel-b-settle', to: 'idle', compatibility: 'clean', phaseCompatibility: { entering: 'invalid', active: 'invalid', exiting: 'rough', complete: 'clean' } },
    { from: 'stop', to: 'idle', compatibility: 'clean' },
]);

function upsertLinks(baseLinks, additions) {
    const links = baseLinks.map((link) => structuredClone(link));
    for (const addition of additions) {
        const index = links.findIndex((link) => link.from === addition.from && link.to === addition.to);
        if (index >= 0) links[index] = structuredClone(addition);
        else links.push(structuredClone(addition));
    }
    return links;
}

function replaceBinding(bindings, event, responses) {
    return [
        ...bindings.filter((binding) => binding.event !== event),
        { event, cooldownMs: 0, responses: structuredClone(responses) },
    ];
}

/** Build one portable authored MapData document from canonical Mark II. */
export function createDrawPlayerTwoStationVignetteMapData(markIIMapData) {
    if (!markIIMapData?.moveNetworkDefinition || !markIIMapData?.sceneDefinition) {
        throw new Error('Two-station vignette needs canonical DrawPlayer Mark II MapData');
    }
    const map = structuredClone(markIIMapData);
    map.sceneId = DRAWPLAYER_TWO_STATION_ID;

    const retiredStage = new Set(['surface-hearth-stone-1', 'light-1', 'emitter-campfire-1']);
    map.entities = map.entities.filter((entity) => !retiredStage.has(entity.id));
    for (const station of STATIONS) map.entities.push(...stationEntities(station));

    map.compoundDefinitions = [
        ...map.compoundDefinitions.filter((definition) => !STATIONS.some((station) => station.definitionId === definition.id)),
        ...STATIONS.map((station) => ({ id: station.definitionId, label: station.label, children: structuredClone(station.children) })),
    ];
    map.compounds = [
        ...map.compounds.filter((instance) => !STATIONS.some((station) => station.id === instance.id)),
        ...STATIONS.map((station) => ({
            id: station.id,
            definitionId: station.definitionId,
            anchor: { ...station.anchor },
            childIds: station.children.map((child) => `${station.id}--${child.key}`),
        })),
    ];

    const twoStationClipIds = new Set([
        'drawplayer-two-station-origin-a', 'drawplayer-two-station-a-b',
        'drawplayer-two-station-b-settle', ...LEFT_REACH_CLIPS.map((clip) => clip.id),
        TRAVEL_CORE_CLIP.id,
    ]);
    map.motionClips = [
        ...map.motionClips.filter((clip) => !twoStationClipIds.has(clip.id)),
        travelClip('drawplayer-two-station-origin-a', ORIGIN_TO_A_DISTANCE, 1280, 'Origin → Station A — Current-space Travel'),
        travelClip('drawplayer-two-station-a-b', A_TO_B_DISTANCE, 2200, 'Station A → Station B — Current-space Travel'),
        travelClip('drawplayer-two-station-b-settle', B_TO_SETTLE_DISTANCE, 1280, 'Station B → Centre — Current-space Travel'),
        structuredClone(TRAVEL_CORE_CLIP),
        ...structuredClone(LEFT_REACH_CLIPS),
    ];

    let bindings = map.sceneDefinition.bindings;
    bindings = replaceBinding(bindings, 'drawplayer.stop', [
        commitBodyTranslation(),
        motion('drawplayer-mark-i-part', 'drawplayer-mark-ii-stop'),
    ]);
    const attention = bindings.find((binding) => binding.event === 'drawplayer.attention');
    bindings = replaceBinding(bindings, 'drawplayer.attention', [
        commitBodyTranslation(),
        ...structuredClone(attention?.responses ?? []),
    ]);
    bindings = replaceBinding(bindings, 'drawplayer.travel-origin-a', travelResponses('drawplayer-two-station-origin-a', 1));
    bindings = replaceBinding(bindings, 'drawplayer.travel-a-b', travelResponses('drawplayer-two-station-a-b', -1));
    bindings = replaceBinding(bindings, 'drawplayer.travel-b-settle', travelResponses('drawplayer-two-station-b-settle', 1));
    bindings = replaceBinding(bindings, 'drawplayer.reach-left', [
        motion('drawplayer-mark-i-core-line', 'drawplayer-two-station-reach-left-core'),
        motion('drawplayer-mark-i-right-arm', 'drawplayer-two-station-reach-left-right-arm'),
        motion('drawplayer-mark-i-left-upper-arm', 'drawplayer-two-station-reach-left-upper'),
        motion('drawplayer-mark-i-left-lower-arm', 'drawplayer-two-station-reach-left-lower'),
        motion('drawplayer-mark-i-left-hand', 'drawplayer-two-station-reach-left-hand'),
    ]);
    bindings = replaceBinding(bindings, DRAWPLAYER_OPERATE_A_EVENT, [{
        system: 'manaic', effect: 'drawplayer-station-operation-v1',
        positionEntity: `${DRAWPLAYER_STATION_A_ID}--status`,
        params: { magnitude: 0.74, direction: { x: 0, y: 1 } },
    }]);
    bindings = replaceBinding(bindings, DRAWPLAYER_OPERATE_B_EVENT, [{
        system: 'manaic', effect: 'drawplayer-station-operation-v1',
        positionEntity: `${DRAWPLAYER_STATION_B_ID}--status`,
        params: { magnitude: 0.74, direction: { x: 0, y: 1 } },
    }]);
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: DRAWPLAYER_TWO_STATION_ID,
        label: 'DrawPlayer Mark II — Two-Station Spatial Continuity v1',
        map: DRAWPLAYER_TWO_STATION_ID,
        bindings,
    };

    map.manaicDefinition = map.manaicDefinition ?? { bindings: [], impulseProfiles: [], particleResponses: [] };
    map.manaicDefinition.impulseProfiles = [
        ...(map.manaicDefinition.impulseProfiles ?? []).filter((profile) => profile.id !== 'drawplayer-station-operation-v1'),
        { id: 'drawplayer-station-operation-v1', kind: 'machine-operation', magnitudeScale: 1, radius: 104, deliveryMode: 'instant' },
    ];

    const contextualIds = new Set(CONTEXTUAL_MOVES.map((move) => move.id));
    map.moveNetworkDefinition = {
        ...map.moveNetworkDefinition,
        id: 'drawplayer-two-station-move-network-v1',
        label: 'DrawPlayer Mark II — Two-Station Movement Availability',
        moves: [
            ...map.moveNetworkDefinition.moves.filter((move) => !contextualIds.has(move.id)),
            ...structuredClone(CONTEXTUAL_MOVES),
        ],
        links: upsertLinks(map.moveNetworkDefinition.links, CONTEXTUAL_LINKS),
        routes: [{
            id: DRAWPLAYER_TWO_STATION_ROUTE_ID,
            label: 'Origin → A → B → Centre Settle',
            moveIds: [
                'idle', 'travel-origin-a', 'stop', 'turn-right', 'reach',
                'stop', 'turn-left', 'travel-a-b', 'stop', 'turn-left', 'reach-left',
                'stop', 'travel-b-settle', 'stop', 'idle',
            ],
        }],
    };

    return map;
}

export function getDrawPlayerTwoStationBodyIds() {
    return BODY_IDS.slice();
}
