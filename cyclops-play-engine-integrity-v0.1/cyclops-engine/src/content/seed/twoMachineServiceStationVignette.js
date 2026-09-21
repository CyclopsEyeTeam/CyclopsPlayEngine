// Physical Consequence Chaining v1 — Two-Machine Service Station.
//
// The proven rotary diverter remains the upstream selector. Its carrier's
// committed World position becomes the sole downstream service authority:
// arrival A permits an ordinary lift; arrival B permits a different ordinary
// rotary operation. No workflow or station state exists.

import {
    createRotaryWorkshopDiverterMapData,
    ROTARY_DIVERTER_ARM_ID,
    ROTARY_DIVERTER_ANGLE_A,
    ROTARY_DIVERTER_ANGLE_B,
    ROTARY_DIVERTER_TOLERANCE,
    ROTARY_DIVERTER_CARRIER_ID,
    ROTARY_DIVERTER_MOVE_IDS,
    ROTARY_DIVERTER_POSITIONS,
} from './rotaryWorkshopDiverterVignette.js?v=rotary-workshop-diverter-v1-1';
import {
    SERVICE_MACHINE_A_FRAME_TAG,
    SERVICE_MACHINE_A_LIFT_TAG,
    SERVICE_MACHINE_B_FRAME_TAG,
    SERVICE_MACHINE_B_FIXTURE_TAG,
} from '../twoMachineServiceStationContent.js?v=two-machine-service-station-v1-1';

export const TWO_MACHINE_SCENE_ID = 'cyclops-two-machine-service-station-v1';
export const TWO_MACHINE_NETWORK_ID = 'cyclops-two-machine-service-station-v1';

export const SERVICE_MACHINE_A_FRAME_ID = 'two-machine-service-a-frame-1';
export const SERVICE_MACHINE_A_LIFT_ID = 'two-machine-service-a-lift-1';
export const SERVICE_MACHINE_B_FRAME_ID = 'two-machine-service-b-frame-1';
export const SERVICE_MACHINE_B_FIXTURE_ID = 'two-machine-service-b-fixture-1';

export const TWO_MACHINE_POSITION_TOLERANCE = 0.5;
export const TWO_MACHINE_ORIENTATION_TOLERANCE = 0.01;

export const TWO_MACHINE_POSITIONS = Object.freeze({
    machineAFrame: Object.freeze({ x: 770, y: 190 }),
    machineALift: Object.freeze({ x: 748, y: 218 }),
    machineALiftRaised: Object.freeze({ x: 748, y: 158 }),
    machineBFrame: Object.freeze({ x: 770, y: 350 }),
    machineBFixture: Object.freeze({ x: 748, y: 350 }),
});

export const TWO_MACHINE_EVENTS = Object.freeze({
    serviceA: 'two-machine-service.a-lift',
    serviceAInterrupt: 'two-machine-service.a-lift-interrupt',
    serviceAResume: 'two-machine-service.a-lift-resume',
    serviceACommit: 'two-machine-service.a-lift-commit',
    serviceB: 'two-machine-service.b-rotate',
    serviceBInterrupt: 'two-machine-service.b-rotate-interrupt',
    serviceBResume: 'two-machine-service.b-rotate-resume',
    serviceBCommit: 'two-machine-service.b-rotate-commit',
});

export const TWO_MACHINE_MOVE_IDS = Object.freeze({
    serviceA: 'two-machine-service-a-lift',
    serviceAInterrupt: 'two-machine-service-a-lift-interrupt',
    serviceAResume: 'two-machine-service-a-lift-resume',
    serviceACommit: 'two-machine-service-a-lift-commit',
    serviceB: 'two-machine-service-b-rotate',
    serviceBInterrupt: 'two-machine-service-b-rotate-interrupt',
    serviceBResume: 'two-machine-service-b-rotate-resume',
    serviceBCommit: 'two-machine-service-b-rotate-commit',
});

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const machineALiftClip = Object.freeze({
    id: 'two-machine-service-a-lift-motion',
    label: 'Service Machine A — Raise Component',
    duration: 1180,
    loop: false,
    tracks: [track('offsetY', [k(0, 0), k(260, -6), k(760, -38), k(1180, -60)])],
});
const machineBRotateClip = Object.freeze({
    id: 'two-machine-service-b-rotate-motion',
    label: 'Service Machine B — Rotate Fixture',
    duration: 1240,
    loop: false,
    tracks: [track('rotation', [k(0, 0), k(300, 0.18), k(780, 0.92), k(1240, Math.PI / 2)])],
});

export const TWO_MACHINE_CLIPS = Object.freeze({
    serviceA: machineALiftClip,
    serviceB: machineBRotateClip,
});

const motion = (targetId, motionClip, options = {}) => ({
    system: 'motion', targetId, motionClip, slot: 'transient', hold: true, resume: false, ...options,
});
const commitTranslation = (targetTag) => ({
    system: 'spatial', effect: 'commit-motion-translation', targetTag, slot: 'transient',
});
const commitOrientation = (targetTag) => ({
    system: 'spatial', effect: 'commit-motion-spatial', targetTag, slot: 'transient',
});
const binding = (event, responses) => ({ event, cooldownMs: 0, responses });

const serviceBindings = () => [
    binding(TWO_MACHINE_EVENTS.serviceA, [motion(SERVICE_MACHINE_A_LIFT_ID, machineALiftClip.id)]),
    binding(TWO_MACHINE_EVENTS.serviceAInterrupt, [commitTranslation(SERVICE_MACHINE_A_LIFT_TAG)]),
    binding(TWO_MACHINE_EVENTS.serviceAResume, [motion(SERVICE_MACHINE_A_LIFT_ID, machineALiftClip.id, { resume: true })]),
    binding(TWO_MACHINE_EVENTS.serviceACommit, [commitTranslation(SERVICE_MACHINE_A_LIFT_TAG)]),
    binding(TWO_MACHINE_EVENTS.serviceB, [motion(SERVICE_MACHINE_B_FIXTURE_ID, machineBRotateClip.id)]),
    binding(TWO_MACHINE_EVENTS.serviceBInterrupt, [commitOrientation(SERVICE_MACHINE_B_FIXTURE_TAG)]),
    binding(TWO_MACHINE_EVENTS.serviceBResume, [motion(SERVICE_MACHINE_B_FIXTURE_ID, machineBRotateClip.id, { resume: true })]),
    binding(TWO_MACHINE_EVENTS.serviceBCommit, [commitOrientation(SERVICE_MACHINE_B_FIXTURE_TAG)]),
];

const completeOnly = Object.freeze({ entering: 'invalid', active: 'invalid', exiting: 'invalid', complete: 'clean' });
const activeOnly = Object.freeze({ entering: 'workable', active: 'workable', exiting: 'workable', complete: 'invalid' });
const completeLink = (from, to, extra = {}) => ({
    from, to, compatibility: 'clean', phaseCompatibility: { ...completeOnly }, ...extra,
});
const interruptLink = (from, to) => ({
    from, to, compatibility: 'workable', phaseCompatibility: { ...activeOnly },
});

export const serviceCarrierRequirement = (position) => ({
    requiresEntityPositions: [{
        entityId: ROTARY_DIVERTER_CARRIER_ID,
        position: { ...position },
        tolerance: TWO_MACHINE_POSITION_TOLERANCE,
    }],
});
const liftAtStartRequirement = () => ({
    requiresEntityPositions: [{
        entityId: SERVICE_MACHINE_A_LIFT_ID,
        position: { ...TWO_MACHINE_POSITIONS.machineALift },
        tolerance: TWO_MACHINE_POSITION_TOLERANCE,
    }],
});
const fixtureAtStartRequirement = () => ({
    requiresEntityOrientations: [{
        entityId: SERVICE_MACHINE_B_FIXTURE_ID,
        orientation: 0,
        tolerance: TWO_MACHINE_ORIENTATION_TOLERANCE,
    }],
});
const angleRequirement = (orientation) => ({
    requiresEntityOrientations: [{
        entityId: ROTARY_DIVERTER_ARM_ID,
        orientation,
        tolerance: ROTARY_DIVERTER_TOLERANCE,
    }],
});
export const machineAServiceRequirement = () => ({
    requiresEntityPositions: [
        ...serviceCarrierRequirement(ROTARY_DIVERTER_POSITIONS.receiverA).requiresEntityPositions,
        ...liftAtStartRequirement().requiresEntityPositions,
    ],
});
export const machineBServiceRequirement = () => ({
    ...serviceCarrierRequirement(ROTARY_DIVERTER_POSITIONS.receiverB),
    ...fixtureAtStartRequirement(),
});

const move = (id, label, event, entityId, clip, entry, exit) => ({
    id,
    label,
    kind: 'bounded',
    performance: { sceneEvent: event },
    entry,
    exit,
    phaseSource: { entityId, slot: 'transient', motionClipId: clip.id },
    phaseWindow: { entryEnd: 0.2, exitStart: 0.84 },
});

const serviceMoves = () => {
    const id = TWO_MACHINE_MOVE_IDS;
    const e = TWO_MACHINE_EVENTS;
    return [
        move(id.serviceA, 'Operate Machine A Lift', e.serviceA, SERVICE_MACHINE_A_LIFT_ID, machineALiftClip,
            'carrier physically at A; lift at authored position', 'lift presented raised'),
        move(id.serviceAInterrupt, 'Interrupt Machine A Lift', e.serviceAInterrupt, SERVICE_MACHINE_A_LIFT_ID, machineALiftClip,
            'lift operation active', 'partial lift position committed and paused'),
        move(id.serviceAResume, 'Resume Machine A Lift', e.serviceAResume, SERVICE_MACHINE_A_LIFT_ID, machineALiftClip,
            'lift operation paused', 'same playhead reaches raised presentation'),
        move(id.serviceACommit, 'Commit Machine A Lift', e.serviceACommit, SERVICE_MACHINE_A_LIFT_ID, machineALiftClip,
            'raised pixels; prior World position', 'raised lift position is World truth'),
        move(id.serviceB, 'Operate Machine B Rotary Fixture', e.serviceB, SERVICE_MACHINE_B_FIXTURE_ID, machineBRotateClip,
            'carrier physically at B; fixture at authored angle', 'fixture presented rotated'),
        move(id.serviceBInterrupt, 'Interrupt Machine B Fixture', e.serviceBInterrupt, SERVICE_MACHINE_B_FIXTURE_ID, machineBRotateClip,
            'rotary operation active', 'partial fixture angle committed and paused'),
        move(id.serviceBResume, 'Resume Machine B Fixture', e.serviceBResume, SERVICE_MACHINE_B_FIXTURE_ID, machineBRotateClip,
            'rotary operation paused', 'same playhead reaches rotated presentation'),
        move(id.serviceBCommit, 'Commit Machine B Fixture', e.serviceBCommit, SERVICE_MACHINE_B_FIXTURE_ID, machineBRotateClip,
            'rotated pixels; prior World angle', 'fixture angle is World truth'),
    ];
};

const serviceLinks = () => {
    const base = ROTARY_DIVERTER_MOVE_IDS;
    const id = TWO_MACHINE_MOVE_IDS;
    const atA = machineAServiceRequirement();
    const atB = machineBServiceRequirement();
    const carrierA = serviceCarrierRequirement(ROTARY_DIVERTER_POSITIONS.receiverA);
    const carrierB = serviceCarrierRequirement(ROTARY_DIVERTER_POSITIONS.receiverB);
    const angleA = angleRequirement(ROTARY_DIVERTER_ANGLE_A);
    const angleB = angleRequirement(ROTARY_DIVERTER_ANGLE_B);
    return [
        // Initial links are intentional: after loading any persisted World,
        // availability is reconstructed from current physical facts.
        completeLink(base.idle, id.serviceA, atA),
        completeLink(base.idle, id.serviceB, atB),

        completeLink(base.routeACommit, id.serviceA, atA),
        completeLink(base.rotateBCommit, id.serviceA, atA),
        interruptLink(id.serviceA, id.serviceAInterrupt),
        completeLink(id.serviceA, id.serviceACommit),
        completeLink(id.serviceAInterrupt, id.serviceAResume),
        interruptLink(id.serviceAResume, id.serviceAInterrupt),
        completeLink(id.serviceAResume, id.serviceACommit),
        completeLink(id.serviceACommit, base.returnA, carrierA),
        completeLink(id.serviceACommit, base.rotateB, { ...carrierA, ...angleA }),
        completeLink(id.serviceACommit, base.rotateA, { ...carrierA, ...angleB }),

        completeLink(base.routeBCommit, id.serviceB, atB),
        completeLink(base.rotateACommit, id.serviceB, atB),
        interruptLink(id.serviceB, id.serviceBInterrupt),
        completeLink(id.serviceB, id.serviceBCommit),
        completeLink(id.serviceBInterrupt, id.serviceBResume),
        interruptLink(id.serviceBResume, id.serviceBInterrupt),
        completeLink(id.serviceBResume, id.serviceBCommit),
        completeLink(id.serviceBCommit, base.returnB, carrierB),
        completeLink(id.serviceBCommit, base.rotateB, { ...carrierB, ...angleA }),
        completeLink(id.serviceBCommit, base.rotateA, { ...carrierB, ...angleB }),
    ];
};

export function createTwoMachineServiceStationMapData(markIIMapData) {
    const map = createRotaryWorkshopDiverterMapData(markIIMapData);
    const id = TWO_MACHINE_MOVE_IDS;
    map.sceneId = TWO_MACHINE_SCENE_ID;
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: TWO_MACHINE_SCENE_ID,
        label: 'Cyclops Two-Machine Service Station v1 — Physical Consequence Chaining',
        map: TWO_MACHINE_SCENE_ID,
        bindings: [...map.sceneDefinition.bindings, ...serviceBindings()],
    };
    map.entities.push(
        { definition: 'two-machine-service-a-frame', id: SERVICE_MACHINE_A_FRAME_ID, position: { ...TWO_MACHINE_POSITIONS.machineAFrame }, initialState: 'ON' },
        { definition: 'two-machine-service-a-lift', id: SERVICE_MACHINE_A_LIFT_ID, position: { ...TWO_MACHINE_POSITIONS.machineALift }, initialState: 'ON' },
        { definition: 'two-machine-service-b-frame', id: SERVICE_MACHINE_B_FRAME_ID, position: { ...TWO_MACHINE_POSITIONS.machineBFrame }, initialState: 'ON' },
        { definition: 'two-machine-service-b-fixture', id: SERVICE_MACHINE_B_FIXTURE_ID, position: { ...TWO_MACHINE_POSITIONS.machineBFixture }, initialState: 'ON' },
    );
    map.motionClips.push(structuredClone(machineALiftClip), structuredClone(machineBRotateClip));
    map.moveNetworkDefinition = {
        ...map.moveNetworkDefinition,
        id: TWO_MACHINE_NETWORK_ID,
        label: 'Two-Machine Service Station v1 — Arrival Selects Local Physical Function',
        moves: [...map.moveNetworkDefinition.moves, ...serviceMoves()],
        links: [...map.moveNetworkDefinition.links, ...serviceLinks()],
        routes: map.moveNetworkDefinition.routes.map((route) => ({
            ...route,
            moveIds: route.id.includes('receiver-a')
                ? [...route.moveIds, id.serviceA, id.serviceAInterrupt, id.serviceAResume, id.serviceACommit]
                : [...route.moveIds, id.serviceB, id.serviceBInterrupt, id.serviceBResume, id.serviceBCommit],
        })),
        directControl: {
            ...map.moveNetworkDefinition.directControl,
            roles: [
                ...map.moveNetworkDefinition.directControl.roles,
                {
                    id: 'two-machine-service-a', label: 'Mark Operates Machine A Lift',
                    targetTags: [SERVICE_MACHINE_A_FRAME_TAG], focusTags: [SERVICE_MACHINE_A_LIFT_TAG],
                    moveIds: [id.serviceA, id.serviceAInterrupt, id.serviceAResume, id.serviceACommit],
                },
                {
                    id: 'two-machine-service-b', label: 'Mark Operates Machine B Fixture',
                    targetTags: [SERVICE_MACHINE_B_FRAME_TAG], focusTags: [SERVICE_MACHINE_B_FIXTURE_TAG],
                    moveIds: [id.serviceB, id.serviceBInterrupt, id.serviceBResume, id.serviceBCommit],
                },
            ],
        },
    };
    return map;
}

export const TWO_MACHINE_PRESSURE = Object.freeze({
    physicalConsequenceChaining: 'PROVEN — COMMITTED ARRIVAL AUTHORIZES A DIFFERENT LOCAL PHYSICAL MOVE',
    physicalArrivalAuthority: 'PROVEN — CARRIER WORLD POSITION IS THE SOLE LOCAL SERVICE AUTHORITY',
    upstreamIndependence: 'PROVEN — LOCAL SERVICE FOLLOWS ARRIVAL AFTER DIVERTER ORIENTATION CHANGES',
    finiteCausalDepth: 'SUFFICIENT — EXISTING MOVES, POSITION/ORIENTATION REQUIREMENTS AND SPATIAL COMMIT EXPRESS THE CHAIN',
    workflowProgressionState: 'NOT EARNED',
    stationState: 'NOT EARNED',
    generalizedPredicates: 'NOT EARNED',
    arbitraryConditions: 'NOT EARNED',
    eventBusExpansion: 'NOT EARNED',
    triggerSystem: 'NOT EARNED',
    dependencyGraph: 'NOT EARNED',
    dynamicRouting: 'NOT EARNED',
    reservations: 'NOT EARNED',
    locks: 'NOT EARNED',
    transactions: 'NOT EARNED',
    occupancy: 'NOT EARNED',
    capabilitySystem: 'NOT EARNED',
});

export const TWO_MACHINE_AUTHORING_DELTA = Object.freeze({
    entities: 4,
    compounds: 0,
    clips: 2,
    sceneBindings: 8,
    sceneEvents: 8,
    moves: 8,
    links: 22,
    routes: 0,
    roles: 2,
});
