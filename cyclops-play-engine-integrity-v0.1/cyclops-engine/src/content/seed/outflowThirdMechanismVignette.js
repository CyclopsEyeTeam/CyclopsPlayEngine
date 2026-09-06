// Outflow Pickup / Third-Mechanism Transfer v1.
//
// Continues the exact original processed cargo after recipient release and
// outflow. A visually distinct ordinary sled approaches, explicitly
// establishes Spatial Commit's existing transient translation-follow, carries
// the same entities, interrupts/resumes, explicitly releases them, then moves
// independently away. No lifecycle memory or ownership model participates.

import {
    createRecipientReleaseOutflowMapData,
    OUTFLOW_DESTINATION_POSITION,
} from './recipientReleaseOutflowVignette.js?v=recipient-release-outflow-v1-1';
import { CARGO_HANDOFF_PART_TAG } from '../cargoHandoffContent.js';
import { OUTFLOW_TRANSFER_SLED_TAG } from '../outflowTransferSledContent.js';

export const OUTFLOW_THIRD_MECHANISM_SCENE_ID = 'outflow-third-mechanism-transfer-v1';
export const OUTFLOW_TRANSFER_SLED_ID = 'outflow-transfer-sled';
export const OUTFLOW_TRANSFER_SLED_DEFINITION_ID = 'outflow-transfer-sled-v1';
export const OUTFLOW_TRANSFER_SLED_CARRIER_ID = `${OUTFLOW_TRANSFER_SLED_ID}--deck`;

export const THIRD_APPROACH_EVENT = 'outflow.sled.approach';
export const THIRD_APPROACH_ARRIVE_EVENT = 'outflow.sled.approach-arrive';
export const THIRD_PICKUP_EVENT = 'outflow.sled.pickup';
export const THIRD_CARRY_EVENT = 'outflow.sled.carry';
export const THIRD_INTERRUPT_EVENT = 'outflow.sled.interrupt';
export const THIRD_ARRIVE_EVENT = 'outflow.sled.arrive';
export const THIRD_RELEASE_EVENT = 'outflow.sled.release';

export const THIRD_APPROACH_CLIP = 'outflow-sled-approach';
export const THIRD_CARRY_CLIP = 'outflow-sled-carry';
export const THIRD_DEPART_CLIP = 'outflow-sled-depart-empty';

export const THIRD_SLED_START = Object.freeze({ x: 410, y: 248 });
export const THIRD_PICKUP_POSITION = Object.freeze({ ...OUTFLOW_DESTINATION_POSITION });
export const THIRD_DESTINATION_POSITION = Object.freeze({ x: 280, y: 420 });
export const THIRD_APPROACH_TRAVEL = Object.freeze({
    x: THIRD_PICKUP_POSITION.x - THIRD_SLED_START.x,
    y: THIRD_PICKUP_POSITION.y - THIRD_SLED_START.y,
});
export const THIRD_CARRY_TRAVEL = Object.freeze({
    x: THIRD_DESTINATION_POSITION.x - THIRD_PICKUP_POSITION.x,
    y: THIRD_DESTINATION_POSITION.y - THIRD_PICKUP_POSITION.y,
});
export const THIRD_DESTINATION_SURFACE_ID = 'outflow-third-destination--surface';
export const THIRD_DESTINATION_LIGHT_ID = 'outflow-third-destination--status';

const SLED_CHILDREN = Object.freeze([
    { key: 'deck', definition: 'outflow-sled-deck', offset: { x: 0, y: 20 }, initialState: 'ON' },
    { key: 'spine', definition: 'outflow-sled-spine', offset: { x: 0, y: 8 }, initialState: 'ON' },
    { key: 'wheel-left', definition: 'outflow-sled-wheel', offset: { x: -34, y: 34 }, initialState: 'ON' },
    { key: 'wheel-right', definition: 'outflow-sled-wheel', offset: { x: 34, y: 34 }, initialState: 'ON' },
    { key: 'clamp-left', definition: 'outflow-sled-clamp', offset: { x: -47, y: -2 }, initialState: 'ON' },
    { key: 'clamp-right', definition: 'outflow-sled-clamp', offset: { x: 47, y: -2 }, initialState: 'ON' },
    { key: 'status', definition: 'outflow-sled-status', offset: { x: 0, y: 20 }, initialState: 'ON' },
]);

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const THIRD_MECHANISM_CLIPS = Object.freeze([
    {
        id: THIRD_APPROACH_CLIP, label: 'Outflow Sled — Approach', duration: 1400, loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(350, 26), k(700, 92), k(1120, 166), k(1400, THIRD_APPROACH_TRAVEL.x)]),
            track('offsetY', [k(0, 0), k(350, -2), k(700, 1), k(1050, -1), k(1400, THIRD_APPROACH_TRAVEL.y)]),
        ],
    },
    {
        id: THIRD_CARRY_CLIP, label: 'Outflow Sled — Carry', duration: 1900, loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(380, -34), k(950, -165), k(1520, -292), k(1900, THIRD_CARRY_TRAVEL.x)]),
            track('offsetY', [k(0, 0), k(380, 14), k(950, 78), k(1520, 148), k(1900, THIRD_CARRY_TRAVEL.y)]),
        ],
    },
    {
        id: THIRD_DEPART_CLIP, label: 'Outflow Sled — Depart Empty', duration: 900, loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(900, 104)]),
            track('offsetY', [k(0, 0), k(900, -48)]),
            track('brightness', [k(0, 1), k(900, 0.88)]),
        ],
    },
]);

const sledEntities = () => SLED_CHILDREN.map((child) => ({
    definition: child.definition,
    id: `${OUTFLOW_TRANSFER_SLED_ID}--${child.key}`,
    position: { x: THIRD_SLED_START.x + child.offset.x, y: THIRD_SLED_START.y + child.offset.y },
    initialState: child.initialState,
}));

const sledDefinition = () => ({
    id: OUTFLOW_TRANSFER_SLED_DEFINITION_ID,
    label: 'Outflow Transfer Sled',
    children: structuredClone(SLED_CHILDREN),
});

const sledInstance = () => ({
    id: OUTFLOW_TRANSFER_SLED_ID,
    definitionId: OUTFLOW_TRANSFER_SLED_DEFINITION_ID,
    anchor: { ...THIRD_SLED_START },
    childIds: SLED_CHILDREN.map((child) => `${OUTFLOW_TRANSFER_SLED_ID}--${child.key}`),
});

const sledMotion = (motionClip, { hold = true, resume = true } = {}) => ({
    system: 'motion', targetTag: OUTFLOW_TRANSFER_SLED_TAG,
    motionClip, slot: 'ambient', hold, resume,
});
const sledCommit = () => ({
    system: 'spatial', effect: 'commit-motion-translation',
    targetTag: OUTFLOW_TRANSFER_SLED_TAG, slot: 'ambient',
});
const establishPickup = () => ({
    system: 'spatial', effect: 'establish-translation-follow',
    targetTag: CARGO_HANDOFF_PART_TAG,
    carrierId: OUTFLOW_TRANSFER_SLED_CARRIER_ID,
    slot: 'ambient',
});
const releasePickup = () => ({
    system: 'spatial', effect: 'release-translation-follow',
    targetTag: CARGO_HANDOFF_PART_TAG,
});
function thirdMechanismBindings() {
    return [
        { event: THIRD_APPROACH_EVENT, cooldownMs: 0, responses: [sledMotion(THIRD_APPROACH_CLIP)] },
        { event: THIRD_APPROACH_ARRIVE_EVENT, cooldownMs: 0, responses: [sledCommit()] },
        {
            event: THIRD_PICKUP_EVENT, cooldownMs: 0,
            responses: [establishPickup()],
        },
        { event: THIRD_CARRY_EVENT, cooldownMs: 0, responses: [sledMotion(THIRD_CARRY_CLIP)] },
        { event: THIRD_INTERRUPT_EVENT, cooldownMs: 0, responses: [sledCommit()] },
        { event: THIRD_ARRIVE_EVENT, cooldownMs: 0, responses: [sledCommit()] },
        {
            event: THIRD_RELEASE_EVENT, cooldownMs: 0,
            responses: [releasePickup(), sledMotion(THIRD_DEPART_CLIP, { hold: true, resume: false })],
        },
    ];
}

export function createOutflowThirdMechanismMapData() {
    const map = createRecipientReleaseOutflowMapData();
    map.sceneId = OUTFLOW_THIRD_MECHANISM_SCENE_ID;
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: OUTFLOW_THIRD_MECHANISM_SCENE_ID,
        label: 'Outflow Pickup / Third-Mechanism Transfer v1',
        map: OUTFLOW_THIRD_MECHANISM_SCENE_ID,
        bindings: [...map.sceneDefinition.bindings, ...thirdMechanismBindings()],
    };

    map.entities.push(
        {
            definition: 'surface-polished-metal', id: THIRD_DESTINATION_SURFACE_ID,
            position: { x: THIRD_DESTINATION_POSITION.x, y: THIRD_DESTINATION_POSITION.y + 34 }, initialState: 'ON',
            params: {
                definitionId: 'polished-metal', width: 122, height: 28,
                reflectivity: 0.17, roughness: 0.74, reflectionOpacity: null,
                distortionAmplitude: null, imageReflection: false,
                planarReflection: false, depth: 1,
                manaicSurfaceResponse: {
                    id: `${THIRD_DESTINATION_SURFACE_ID}:handoff-v1`, enabled: true,
                    kinds: ['workshop-handoff'], property: 'reflectivity',
                    peakContribution: 0.08, durationMs: 460,
                },
            },
        },
        {
            definition: 'light', id: THIRD_DESTINATION_LIGHT_ID,
            position: { x: THIRD_DESTINATION_POSITION.x, y: THIRD_DESTINATION_POSITION.y - 34 }, initialState: 'ON',
            params: {
                lightType: 'point',
                colorInfluence: { coolness: -0.04, lightness: 0.015, saturation: -0.08 },
                intensity: 0.11, range: 92, depthReach: null, flicker: false,
                manaicLightResponse: {
                    id: `${THIRD_DESTINATION_LIGHT_ID}:handoff-v1`, enabled: true,
                    kinds: ['workshop-handoff'], intensityScale: 0.44,
                    durationMs: 340,
                    colorInfluence: { coolness: -0.04, lightness: 0.015, saturation: -0.08 },
                },
            },
        },
        ...sledEntities(),
    );
    map.compoundDefinitions.push(sledDefinition());
    map.compounds.push(sledInstance());
    map.motionClips.push(...structuredClone(THIRD_MECHANISM_CLIPS));
    return map;
}

export const getOutflowTransferSledPartIds = () =>
    SLED_CHILDREN.map((child) => `${OUTFLOW_TRANSFER_SLED_ID}--${child.key}`);
