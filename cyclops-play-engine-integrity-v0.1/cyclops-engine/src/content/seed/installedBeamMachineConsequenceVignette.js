// Installed Beam → Machine Consequence v1.
//
// This extends the exact Two-Hand Alignment MapData with one ordinary press
// and one ordinary access barrier. The finite Move links expose what may be
// requested next; they do not create installed-component truth. Explicit
// Scene causes conduct Motion, Spatial Commit and Manaic. No machine, power,
// requirement, capability, socket, inventory or ownership runtime exists.

import {
    ALIGNMENT_BEAM_ID,
    ALIGNMENT_BEAM_CORE_ID,
    ALIGNMENT_RELEASE_RIGHT_MOVE_ID,
    ALIGNMENT_SEAT_EVENT,
    ALIGNMENT_SEAT_MOVE_ID,
    TWO_HAND_ALIGNMENT_ROUTE_ID,
    createDrawPlayerTwoHandAlignmentMapData,
    getAlignmentBeamPartIds,
} from './drawplayerTwoHandAlignmentVignette.js?v=installed-beam-machine-v1-1';
import { ALIGNMENT_BEAM_PART_TAG } from '../drawplayerAlignmentContent.js?v=two-hand-alignment-v1-1';
import {
    DRAWPLAYER_COMPOUND_ID,
    DRAWPLAYER_PART_TAG,
    DRAWPLAYER_RIGHT_HAND_ID,
} from './drawplayerMarkIIIWorldVignette.js?v=9';
import {
    BEAM_MACHINE_ACTUATOR_TAG,
    BEAM_MACHINE_BARRIER_TAG,
} from '../installedBeamMachineContent.js?v=installed-beam-machine-v1-1';

export const INSTALLED_BEAM_MACHINE_SCENE_ID = 'installed-beam-machine-consequence-v1';
export const INSTALLED_BEAM_MACHINE_NETWORK_ID = 'installed-beam-machine-consequence-v1';
export const INSTALLED_BEAM_MACHINE_ROUTE_ID = 'installed-beam-machine-cycle-v1';

export const MACHINE_OPERATE_EVENT = 'workshop.machine.operate';
export const MACHINE_OPERATION_INTERRUPT_EVENT = 'workshop.machine.operation-interrupt';
export const MACHINE_OPERATION_RESUME_EVENT = 'workshop.machine.operation-resume';
export const MACHINE_OPERATION_ARRIVE_EVENT = 'workshop.machine.operation-arrive';
export const ALIGNMENT_REMOVE_EVENT = 'workshop.alignment.remove';
export const ALIGNMENT_REMOVE_ARRIVE_EVENT = 'workshop.alignment.remove-arrive';
export const ALIGNMENT_RESEAT_EVENT = 'workshop.alignment.reseat';
export const ALIGNMENT_RESEAT_ARRIVE_EVENT = 'workshop.alignment.reseat-arrive';

export const MACHINE_OPERATE_MOVE_ID = 'installed-beam-machine-operate';
export const MACHINE_OPERATION_INTERRUPT_MOVE_ID = 'installed-beam-machine-operation-interrupt';
export const MACHINE_OPERATION_RESUME_MOVE_ID = 'installed-beam-machine-operation-resume';
export const MACHINE_OPERATION_ARRIVE_MOVE_ID = 'installed-beam-machine-operation-arrive';
export const ALIGNMENT_REMOVE_MOVE_ID = 'installed-beam-remove';
export const ALIGNMENT_REMOVE_ARRIVE_MOVE_ID = 'installed-beam-remove-arrive';
export const ALIGNMENT_RESEAT_MOVE_ID = 'installed-beam-reseat';
export const ALIGNMENT_RESEAT_ARRIVE_MOVE_ID = 'installed-beam-reseat-arrive';

export const BEAM_MACHINE_ID = 'installed-beam-calibration-press-1';
export const BEAM_MACHINE_DEFINITION_ID = 'installed-beam-calibration-press-v1';
export const BEAM_MACHINE_ACTUATOR_ID = `${BEAM_MACHINE_ID}--ram`;
export const BEAM_MACHINE_BARRIER_ID = 'installed-beam-access-barrier-1';
export const BEAM_MACHINE_BARRIER_DEFINITION_ID = 'installed-beam-access-barrier-v1';
export const BEAM_MACHINE_LIGHT_ID = 'installed-beam-machine-work-light-1';
export const BEAM_MACHINE_SURFACE_ID = 'installed-beam-machine-floor-1';
export const MACHINE_OPERATION_PROFILE_ID = 'installed-beam-machine-operation-v1';
export const MACHINE_OPERATION_KIND = 'installed-beam-machine-operation';

export const BEAM_MACHINE_ANCHOR = Object.freeze({ x: 704, y: 276 });
export const BEAM_BARRIER_ANCHOR = Object.freeze({ x: 838, y: 294 });
export const MACHINE_RAM_TRAVEL = 34;
export const MACHINE_BARRIER_TRAVEL = -78;
export const BEAM_UNSEAT_TRAVEL = -36;

const MACHINE_CHILDREN = Object.freeze([
    { key: 'base', definition: 'beam-machine-base', offset: { x: 0, y: 66 }, initialState: 'ON' },
    { key: 'post-left', definition: 'beam-machine-post', offset: { x: -48, y: 18 }, initialState: 'ON' },
    { key: 'post-right', definition: 'beam-machine-post', offset: { x: 48, y: 18 }, initialState: 'ON' },
    { key: 'lintel', definition: 'beam-machine-lintel', offset: { x: 0, y: -34 }, initialState: 'ON' },
    { key: 'rotor', definition: 'beam-machine-rotor', offset: { x: -24, y: -7 }, initialState: 'ON' },
    { key: 'ram', definition: 'beam-machine-ram', offset: { x: 17, y: -3 }, initialState: 'ON' },
    { key: 'conduit', definition: 'beam-machine-conduit', offset: { x: -111, y: -18 }, initialState: 'ON' },
    { key: 'status', definition: 'beam-machine-status', offset: { x: 0, y: -34 }, initialState: 'ON' },
]);
const BARRIER_CHILDREN = Object.freeze([
    { key: 'post-left', definition: 'beam-machine-barrier-post', offset: { x: -45, y: 0 }, initialState: 'ON' },
    { key: 'post-right', definition: 'beam-machine-barrier-post', offset: { x: 45, y: 0 }, initialState: 'ON' },
    { key: 'cap', definition: 'beam-machine-barrier-cap', offset: { x: 0, y: -72 }, initialState: 'ON' },
    { key: 'shutter-top', definition: 'beam-machine-barrier-shutter', offset: { x: 0, y: -38 }, initialState: 'ON' },
    { key: 'window', definition: 'beam-machine-barrier-window', offset: { x: 0, y: -14 }, initialState: 'ON' },
    { key: 'shutter-bottom', definition: 'beam-machine-barrier-shutter', offset: { x: 0, y: 16 }, initialState: 'ON' },
]);

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const MACHINE_OPERATE_CLIP = Object.freeze({
    id: 'installed-beam-machine-ram-operate', label: 'Installed Beam Machine — Calibrate', duration: 1180, loop: false,
    tracks: [
        track('offsetY', [k(0, 0), k(360, 8), k(760, MACHINE_RAM_TRAVEL), k(1180, MACHINE_RAM_TRAVEL)]),
        track('brightness', [k(0, 1), k(420, 1.16), k(1180, 1.05)]),
    ],
});
const BARRIER_OPEN_CLIP = Object.freeze({
    id: 'installed-beam-machine-barrier-open', label: 'Installed Beam Machine — Open Useful Access', duration: 1180, loop: false,
    tracks: [
        track('offsetY', [k(0, 0), k(330, -6), k(760, -46), k(1180, MACHINE_BARRIER_TRAVEL)]),
        track('brightness', [k(0, 1), k(420, 1.08), k(1180, 1.02)]),
    ],
});
const MACHINE_RESET_CLIP = Object.freeze({
    id: 'installed-beam-machine-ram-reset', label: 'Installed Beam Machine — Reset', duration: 900, loop: false,
    tracks: [
        track('offsetY', [k(0, 0), k(900, -MACHINE_RAM_TRAVEL)]),
        track('brightness', [k(0, 1.05), k(900, 1)]),
    ],
});
const BARRIER_CLOSE_CLIP = Object.freeze({
    id: 'installed-beam-machine-barrier-close', label: 'Installed Beam Machine — Close Access', duration: 900, loop: false,
    tracks: [track('offsetY', [k(0, 0), k(320, 8), k(620, 46), k(900, -MACHINE_BARRIER_TRAVEL)])],
});
const BEAM_REMOVE_CLIP = Object.freeze({
    id: 'installed-beam-remove-right-arm', label: 'Installed Beam — Remove Same Beam', duration: 900, loop: false,
    tracks: [
        track('offsetX', [k(0, 0), k(320, -8), k(620, -25), k(900, BEAM_UNSEAT_TRAVEL)]),
        track('offsetY', [k(0, 0), k(360, -4), k(900, -6)]),
        track('rotation', [k(0, 0), k(420, -0.12), k(900, -0.08)]),
    ],
});
const BEAM_RESEAT_CLIP = Object.freeze({
    id: 'installed-beam-reseat-right-arm', label: 'Installed Beam — Return Same Beam', duration: 900, loop: false,
    tracks: [
        track('offsetX', [k(0, 0), k(320, 8), k(620, 25), k(900, -BEAM_UNSEAT_TRAVEL)]),
        track('offsetY', [k(0, 0), k(360, 4), k(900, 6)]),
        track('rotation', [k(0, 0), k(420, 0.12), k(900, 0.08)]),
    ],
});
const OPERATION_INTERRUPT_CONFIRM_CLIP = Object.freeze({
    id: 'installed-beam-operation-interrupted', label: 'Installed Beam Machine — Operation Interrupted', duration: 1, loop: false,
    tracks: [track('brightness', [k(0, 1), k(1, 1)])],
});
const OPERATION_ARRIVE_CONFIRM_CLIP = Object.freeze({
    id: 'installed-beam-operation-arrived', label: 'Installed Beam Machine — Useful Access Open', duration: 1, loop: false,
    tracks: [track('brightness', [k(0, 1), k(1, 1)])],
});
const REMOVE_ARRIVE_CONFIRM_CLIP = Object.freeze({
    id: 'installed-beam-remove-arrived', label: 'Installed Beam — Removal Complete', duration: 1, loop: false,
    tracks: [track('brightness', [k(0, 1), k(1, 1)])],
});
const RESEAT_ARRIVE_CONFIRM_CLIP = Object.freeze({
    id: 'installed-beam-reseat-arrived', label: 'Installed Beam — Returned for Explicit Seat', duration: 1, loop: false,
    tracks: [track('brightness', [k(0, 1), k(1, 1)])],
});

const compoundEntities = (id, anchor, children) => children.map((child) => ({
    definition: child.definition,
    id: `${id}--${child.key}`,
    position: { x: anchor.x + child.offset.x, y: anchor.y + child.offset.y },
    initialState: child.initialState,
}));
const compoundDefinition = (id, label, children) => ({ id, label, children: structuredClone(children) });
const compoundInstance = (id, definitionId, anchor, children) => ({
    id, definitionId, anchor: { ...anchor }, childIds: children.map((child) => `${id}--${child.key}`),
});
const motion = (targetTag, motionClip, options = {}) => ({
    system: 'motion', targetTag, motionClip, slot: 'ambient', hold: true, resume: true, ...options,
});
const motionId = (targetId, motionClip, options = {}) => ({
    system: 'motion', targetId, motionClip, slot: 'transient', hold: true, resume: true, ...options,
});
const commit = (targetTag, slot = 'ambient') => ({
    system: 'spatial', effect: 'commit-motion-translation', targetTag, slot,
});
const beamFollow = (effect) => ({
    system: 'spatial', effect, targetTag: ALIGNMENT_BEAM_PART_TAG,
    ...(effect === 'establish-translation-follow'
        ? { carrierId: DRAWPLAYER_RIGHT_HAND_ID, slot: 'transient' }
        : {}),
});
const operationImpulse = () => ({
    system: 'manaic', effect: MACHINE_OPERATION_PROFILE_ID, positionEntity: BEAM_MACHINE_LIGHT_ID,
    params: { magnitude: 0.72, direction: { x: 1, y: 0 } },
});
const completeOnly = Object.freeze({ entering: 'invalid', active: 'invalid', exiting: 'invalid', complete: 'clean' });
const completeLink = (from, to) => ({ from, to, compatibility: 'clean', phaseCompatibility: { ...completeOnly } });
const interruptLink = (from, to) => ({
    from, to, compatibility: 'workable',
    phaseCompatibility: { entering: 'workable', active: 'workable', exiting: 'workable', complete: 'invalid' },
});
const move = (id, label, sceneEvent, entityId, slot, clipId, entry, exit) => ({
    id, label, kind: 'bounded', performance: { sceneEvent }, entry, exit,
    phaseSource: { entityId, slot, motionClipId: clipId },
    phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
});

function machineMoves() {
    return [
        move(MACHINE_OPERATE_MOVE_ID, 'Operate Beam-Calibrated Machine', MACHINE_OPERATE_EVENT,
            `${BEAM_MACHINE_BARRIER_ID}--shutter-top`, 'ambient', BARRIER_OPEN_CLIP.id,
            'same beam explicitly seated and released', 'ordinary access barrier open'),
        move(MACHINE_OPERATION_RESUME_MOVE_ID, 'Resume Machine Operation', MACHINE_OPERATION_RESUME_EVENT,
            `${BEAM_MACHINE_BARRIER_ID}--shutter-top`, 'ambient', BARRIER_OPEN_CLIP.id,
            'machine operation paused', 'ordinary access barrier open'),
        move(MACHINE_OPERATION_INTERRUPT_MOVE_ID, 'Interrupt Machine Operation', MACHINE_OPERATION_INTERRUPT_EVENT,
            ALIGNMENT_BEAM_CORE_ID, 'transient', OPERATION_INTERRUPT_CONFIRM_CLIP.id,
            'machine operation active', 'current mechanism and barrier positions committed'),
        move(ALIGNMENT_REMOVE_MOVE_ID, 'Remove Seated Alignment Beam', ALIGNMENT_REMOVE_EVENT,
            DRAWPLAYER_RIGHT_HAND_ID, 'transient', BEAM_REMOVE_CLIP.id,
            'operation complete; same beam independent', 'beam unseated; machine reset and unavailable'),
        move(ALIGNMENT_RESEAT_MOVE_ID, 'Return Same Alignment Beam', ALIGNMENT_RESEAT_EVENT,
            DRAWPLAYER_RIGHT_HAND_ID, 'transient', BEAM_RESEAT_CLIP.id,
            'same beam unseated', 'beam returned to seat position; explicit seat still required'),
        move(ALIGNMENT_REMOVE_ARRIVE_MOVE_ID, 'Confirm Beam Removal', ALIGNMENT_REMOVE_ARRIVE_EVENT,
            ALIGNMENT_BEAM_CORE_ID, 'transient', REMOVE_ARRIVE_CONFIRM_CLIP.id,
            'beam removal complete', 'same beam independent; machine unavailable'),
        move(ALIGNMENT_RESEAT_ARRIVE_MOVE_ID, 'Confirm Beam Return', ALIGNMENT_RESEAT_ARRIVE_EVENT,
            ALIGNMENT_BEAM_CORE_ID, 'transient', RESEAT_ARRIVE_CONFIRM_CLIP.id,
            'beam return complete', 'explicit seating available'),
        move(MACHINE_OPERATION_ARRIVE_MOVE_ID, 'Confirm Useful Access', MACHINE_OPERATION_ARRIVE_EVENT,
            ALIGNMENT_BEAM_CORE_ID, 'transient', OPERATION_ARRIVE_CONFIRM_CLIP.id,
            'ram and barrier travel complete', 'ordinary access barrier open'),
    ];
}

function machineBindings() {
    return [
        {
            event: MACHINE_OPERATE_EVENT, cooldownMs: 0,
            responses: [
                motion(BEAM_MACHINE_ACTUATOR_TAG, MACHINE_OPERATE_CLIP.id, { resume: false }),
                motion(BEAM_MACHINE_BARRIER_TAG, BARRIER_OPEN_CLIP.id, { resume: false }),
                operationImpulse(),
            ],
        },
        {
            event: MACHINE_OPERATION_INTERRUPT_EVENT, cooldownMs: 0,
            responses: [
                commit(BEAM_MACHINE_ACTUATOR_TAG), commit(BEAM_MACHINE_BARRIER_TAG),
                motionId(ALIGNMENT_BEAM_CORE_ID, OPERATION_INTERRUPT_CONFIRM_CLIP.id, { hold: true, resume: false }),
            ],
        },
        {
            event: MACHINE_OPERATION_RESUME_EVENT, cooldownMs: 0,
            responses: [motion(BEAM_MACHINE_ACTUATOR_TAG, MACHINE_OPERATE_CLIP.id), motion(BEAM_MACHINE_BARRIER_TAG, BARRIER_OPEN_CLIP.id)],
        },
        {
            event: MACHINE_OPERATION_ARRIVE_EVENT, cooldownMs: 0,
            responses: [
                commit(BEAM_MACHINE_ACTUATOR_TAG), commit(BEAM_MACHINE_BARRIER_TAG),
                motionId(ALIGNMENT_BEAM_CORE_ID, OPERATION_ARRIVE_CONFIRM_CLIP.id, { hold: true, resume: false }),
            ],
        },
        {
            event: ALIGNMENT_REMOVE_EVENT, cooldownMs: 0,
            responses: [
                commit('drawplayer-mark-i-right-arm', 'transient'),
                beamFollow('establish-translation-follow'),
                motionId(DRAWPLAYER_RIGHT_HAND_ID, BEAM_REMOVE_CLIP.id, { resume: false }),
                motion(BEAM_MACHINE_ACTUATOR_TAG, MACHINE_RESET_CLIP.id, { resume: false }),
                motion(BEAM_MACHINE_BARRIER_TAG, BARRIER_CLOSE_CLIP.id, { resume: false }),
            ],
        },
        {
            event: ALIGNMENT_REMOVE_ARRIVE_EVENT, cooldownMs: 0,
            responses: [
                commit(DRAWPLAYER_PART_TAG, 'transient'), commit(BEAM_MACHINE_ACTUATOR_TAG),
                commit(BEAM_MACHINE_BARRIER_TAG), beamFollow('release-translation-follow'),
                motionId(ALIGNMENT_BEAM_CORE_ID, REMOVE_ARRIVE_CONFIRM_CLIP.id, { hold: true, resume: false }),
            ],
        },
        {
            event: ALIGNMENT_RESEAT_EVENT, cooldownMs: 0,
            responses: [beamFollow('establish-translation-follow'), motionId(DRAWPLAYER_RIGHT_HAND_ID, BEAM_RESEAT_CLIP.id, { resume: false })],
        },
        {
            event: ALIGNMENT_RESEAT_ARRIVE_EVENT, cooldownMs: 0,
            responses: [
                commit(DRAWPLAYER_PART_TAG, 'transient'),
                motionId(ALIGNMENT_BEAM_CORE_ID, RESEAT_ARRIVE_CONFIRM_CLIP.id, { hold: true, resume: false }),
            ],
        },
    ];
}

/** Build one portable creation while preserving the exact existing beam IDs. */
export function createInstalledBeamMachineConsequenceMapData(markIIMapData) {
    const map = createDrawPlayerTwoHandAlignmentMapData(markIIMapData);
    if (!getAlignmentBeamPartIds().every((id) => map.entities.some((entity) => entity.id === id))) {
        throw new Error('Installed-beam consequence requires the canonical alignment beam');
    }
    map.sceneId = INSTALLED_BEAM_MACHINE_SCENE_ID;
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: INSTALLED_BEAM_MACHINE_SCENE_ID,
        label: 'Installed Beam → Machine Consequence v1',
        map: INSTALLED_BEAM_MACHINE_SCENE_ID,
        bindings: [...map.sceneDefinition.bindings, ...machineBindings()],
    };

    map.entities.push(
        ...compoundEntities(BEAM_MACHINE_ID, BEAM_MACHINE_ANCHOR, MACHINE_CHILDREN),
        ...compoundEntities(BEAM_MACHINE_BARRIER_ID, BEAM_BARRIER_ANCHOR, BARRIER_CHILDREN),
        {
            definition: 'surface-polished-metal', id: BEAM_MACHINE_SURFACE_ID,
            position: { x: 778, y: 366 }, initialState: 'ON',
            params: {
                definitionId: 'polished-metal', width: 326, height: 22,
                reflectivity: 0.2, roughness: 0.7, reflectionOpacity: null,
                distortionAmplitude: null, imageReflection: false, planarReflection: false, depth: 1,
                manaicSurfaceResponse: {
                    id: `${BEAM_MACHINE_SURFACE_ID}:operation-v1`, enabled: true,
                    kinds: [MACHINE_OPERATION_KIND], property: 'reflectivity',
                    peakContribution: 0.11, durationMs: 720,
                },
            },
        },
        {
            definition: 'light', id: BEAM_MACHINE_LIGHT_ID,
            position: { x: BEAM_MACHINE_ANCHOR.x, y: BEAM_MACHINE_ANCHOR.y - 52 }, initialState: 'ON',
            params: {
                lightType: 'point',
                colorInfluence: { coolness: 0.08, lightness: 0, saturation: -0.12 },
                intensity: 0.09, range: 138, depthReach: null, flicker: false,
                manaicLightResponse: {
                    id: `${BEAM_MACHINE_LIGHT_ID}:operation-v1`, enabled: true,
                    kinds: [MACHINE_OPERATION_KIND], intensityScale: 0.88, durationMs: 640,
                    colorInfluence: { coolness: 0.2, lightness: 0.08, saturation: -0.08 },
                },
            },
        },
    );
    map.compoundDefinitions.push(
        compoundDefinition(BEAM_MACHINE_DEFINITION_ID, 'Beam-Calibrated Workshop Press', MACHINE_CHILDREN),
        compoundDefinition(BEAM_MACHINE_BARRIER_DEFINITION_ID, 'Beam-Calibrated Access Barrier', BARRIER_CHILDREN),
    );
    map.compounds.push(
        compoundInstance(BEAM_MACHINE_ID, BEAM_MACHINE_DEFINITION_ID, BEAM_MACHINE_ANCHOR, MACHINE_CHILDREN),
        compoundInstance(BEAM_MACHINE_BARRIER_ID, BEAM_MACHINE_BARRIER_DEFINITION_ID, BEAM_BARRIER_ANCHOR, BARRIER_CHILDREN),
    );
    map.motionClips.push(
        structuredClone(MACHINE_OPERATE_CLIP), structuredClone(BARRIER_OPEN_CLIP),
        structuredClone(MACHINE_RESET_CLIP), structuredClone(BARRIER_CLOSE_CLIP),
        structuredClone(BEAM_REMOVE_CLIP), structuredClone(BEAM_RESEAT_CLIP),
        structuredClone(OPERATION_INTERRUPT_CONFIRM_CLIP), structuredClone(OPERATION_ARRIVE_CONFIRM_CLIP),
        structuredClone(REMOVE_ARRIVE_CONFIRM_CLIP), structuredClone(RESEAT_ARRIVE_CONFIRM_CLIP),
    );
    map.particleDefinitions.push({
        id: 'installed-beam-machine-contact', label: 'Beam Machine — restrained operation contact',
        space: 'world', shape: 'point', shapeSize: { width: 0, height: 0 },
        screenArea: { x: 0, y: 0, width: 1, height: 0.05 },
        emission: { mode: 'burst', rate: 8, burstCount: 6 }, previewSeed: null,
        maxParticles: 6, lifetimeMs: [170, 330], speed: [18, 46], angleDeg: [-140, -40],
        size: [1.1, 2], gravity: { x: 0, y: 72 }, visualDepth: 5, depthJitter: 0,
        color: { base: 'cyan', influence: { saturation: -0.28, lightness: 0.04 } },
        opacityStops: [{ t: 0, value: 0.66 }, { t: 1, value: 0 }],
        scaleStops: [{ t: 0, value: 1 }, { t: 1, value: 0.4 }],
        emissive: true, blend: 'additive', renderShape: 'circle', assetId: null,
    });
    map.manaicDefinition.impulseProfiles.push({
        id: MACHINE_OPERATION_PROFILE_ID, kind: MACHINE_OPERATION_KIND,
        magnitudeScale: 1, radius: 250, deliveryMode: 'instant',
    });
    map.manaicDefinition.particleResponses.push({
        id: 'installed-beam-machine-particles-v1', kind: MACHINE_OPERATION_KIND,
        definitionId: 'installed-beam-machine-contact', speedScale: 0.12, enabled: true,
    });

    const machineMovesList = machineMoves();
    const existing = map.moveNetworkDefinition;
    const originalRoute = existing.routes.find((route) => route.id === TWO_HAND_ALIGNMENT_ROUTE_ID);
    const releaseIndex = originalRoute?.moveIds.indexOf(ALIGNMENT_RELEASE_RIGHT_MOVE_ID) ?? -1;
    const installationRoute = releaseIndex >= 0
        ? originalRoute.moveIds.slice(0, releaseIndex + 1)
            .filter((moveId) => !moveId.includes('-interrupt') && !moveId.includes('-resume'))
        : [ALIGNMENT_SEAT_MOVE_ID, ALIGNMENT_RELEASE_RIGHT_MOVE_ID];
    map.moveNetworkDefinition = {
        ...existing,
        id: INSTALLED_BEAM_MACHINE_NETWORK_ID,
        label: 'Installed Beam → Machine Consequence v1',
        moves: [...machineMovesList, ...existing.moves],
        links: [
            ...existing.links,
            completeLink(ALIGNMENT_RELEASE_RIGHT_MOVE_ID, MACHINE_OPERATE_MOVE_ID),
            interruptLink(MACHINE_OPERATE_MOVE_ID, MACHINE_OPERATION_INTERRUPT_MOVE_ID),
            completeLink(MACHINE_OPERATION_INTERRUPT_MOVE_ID, MACHINE_OPERATION_RESUME_MOVE_ID),
            interruptLink(MACHINE_OPERATION_RESUME_MOVE_ID, MACHINE_OPERATION_INTERRUPT_MOVE_ID),
            completeLink(MACHINE_OPERATE_MOVE_ID, MACHINE_OPERATION_ARRIVE_MOVE_ID),
            completeLink(MACHINE_OPERATION_RESUME_MOVE_ID, MACHINE_OPERATION_ARRIVE_MOVE_ID),
            completeLink(MACHINE_OPERATION_ARRIVE_MOVE_ID, ALIGNMENT_REMOVE_MOVE_ID),
            completeLink(ALIGNMENT_REMOVE_MOVE_ID, ALIGNMENT_REMOVE_ARRIVE_MOVE_ID),
            completeLink(ALIGNMENT_REMOVE_ARRIVE_MOVE_ID, ALIGNMENT_RESEAT_MOVE_ID),
            completeLink(ALIGNMENT_RESEAT_MOVE_ID, ALIGNMENT_RESEAT_ARRIVE_MOVE_ID),
            completeLink(ALIGNMENT_RESEAT_ARRIVE_MOVE_ID, ALIGNMENT_SEAT_MOVE_ID),
        ],
        routes: [{
            id: INSTALLED_BEAM_MACHINE_ROUTE_ID,
            label: 'Install same beam → operate → remove → reseat → reoperate',
            moveIds: [
                ...installationRoute,
                MACHINE_OPERATE_MOVE_ID, MACHINE_OPERATION_ARRIVE_MOVE_ID,
                ALIGNMENT_REMOVE_MOVE_ID, ALIGNMENT_REMOVE_ARRIVE_MOVE_ID,
                ALIGNMENT_RESEAT_MOVE_ID, ALIGNMENT_RESEAT_ARRIVE_MOVE_ID,
                ALIGNMENT_SEAT_MOVE_ID, ALIGNMENT_RELEASE_RIGHT_MOVE_ID,
                MACHINE_OPERATE_MOVE_ID, MACHINE_OPERATION_ARRIVE_MOVE_ID,
            ],
        }],
    };
    return map;
}

export const getBeamMachinePartIds = () => MACHINE_CHILDREN.map((child) => `${BEAM_MACHINE_ID}--${child.key}`);
export const getBeamBarrierPartIds = () => BARRIER_CHILDREN.map((child) => `${BEAM_MACHINE_BARRIER_ID}--${child.key}`);
export const getBeamBarrierMovingPartIds = () => BARRIER_CHILDREN
    .filter((child) => ['beam-machine-barrier-shutter', 'beam-machine-barrier-window'].includes(child.definition))
    .map((child) => `${BEAM_MACHINE_BARRIER_ID}--${child.key}`);

export const INSTALLED_BEAM_MACHINE_PRESSURE = Object.freeze({
    installedComponentSemantics: 'NOT EARNED',
    generalizedRequirementPredicates: 'NOT EARNED',
    socketLocalAnchorSemantics: 'NOT EARNED',
    persistentMachineState: 'NOT EARNED',
    capabilitySemantics: 'NOT EARNED',
    powerResourceSemantics: 'NOT EARNED',
    ownershipContainment: 'NOT EARNED',
});
