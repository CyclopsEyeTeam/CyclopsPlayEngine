// True Inclined Service Ramp / Authoritative Orientation Pressure v1.
//
// This evolves the proven three-part reusable plank without changing its
// identity or giving it a mode. Motion rotates the same ordinary entities;
// Spatial Commit makes the sampled planar angles World truth; finite Move
// links read position + orientation to decide whether the physical use is
// currently legitimate.

import {
    createBrokenWalkwayRemovalReuseMapData,
    BROKEN_WALKWAY_REUSE_SCENE_ID,
    BROKEN_WALKWAY_REUSE_ROUTE_ID,
    BROKEN_WALKWAY_REUSE_MOVE_IDS,
    BROKEN_WALKWAY_REUSE_EVENTS,
    BROKEN_WALKWAY_REUSE_CLIPS,
    SERVICE_RAMP_PLANK_BODY_POSITION,
    SERVICE_RAMP_PLANK_LEFT_POSITION,
} from './brokenWalkwayRemovalReuseVignette.js?v=true-inclined-service-ramp-v1-1';
import {
    WALKWAY_INSTALLED_POSITION,
    getWalkwayPlankPartIds,
} from './persistentWorldTransformationVignette.js?v=true-inclined-service-ramp-v1-1';
import { WALKWAY_PLANK_PART_TAG } from '../brokenWalkwayContent.js?v=true-inclined-service-ramp-v1-1';

export const TRUE_INCLINED_RAMP_SCENE_ID = 'cyclops-true-inclined-service-ramp-v1';
export const TRUE_INCLINED_RAMP_NETWORK_ID = 'cyclops-true-inclined-service-ramp-v1';
export const TRUE_INCLINED_RAMP_ROUTE_ID = 'true-inclined-service-ramp-v1';

const [PLANK_BODY_ID, PLANK_LEFT_ID, PLANK_RIGHT_ID] = getWalkwayPlankPartIds();

// The body spans the two support positions below: 120 px right and 70 px up.
// Canvas and Motion already use radians, so World uses that same smallest
// truthful convention rather than inventing another angular unit.
export const TRUE_INCLINED_RAMP_ANGLE = -Math.atan2(70, 120);
export const ORIENTATION_TOLERANCE = 0.015;
export const TRUE_INCLINED_RAMP_POSITIONS = Object.freeze({
    [PLANK_BODY_ID]: Object.freeze({ ...SERVICE_RAMP_PLANK_BODY_POSITION }),
    [PLANK_LEFT_ID]: Object.freeze({ ...SERVICE_RAMP_PLANK_LEFT_POSITION }),
    [PLANK_RIGHT_ID]: Object.freeze({ x: 1020, y: 275 }),
});

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const rotationTrack = (duration, to) => track('rotation', [
    k(0, 0),
    k(duration * 0.28, to * 0.16),
    k(duration * 0.68, to * 0.78),
    k(duration, to),
]);
const inclineClip = (id, label, duration, offsetY = 0) => ({
    id, label, duration, loop: false,
    tracks: [
        ...(offsetY === 0 ? [] : [track('offsetY', [
            k(0, 0), k(duration * 0.32, offsetY * 0.2),
            k(duration * 0.74, offsetY * 0.82), k(duration, offsetY),
        ])]),
        rotationTrack(duration, TRUE_INCLINED_RAMP_ANGLE),
    ],
});
const levelClip = (id, label, duration, offsetY = 0) => ({
    id, label, duration, loop: false,
    tracks: [
        ...(offsetY === 0 ? [] : [track('offsetY', [
            k(0, 0), k(duration * 0.32, offsetY * 0.2),
            k(duration * 0.74, offsetY * 0.82), k(duration, offsetY),
        ])]),
        rotationTrack(duration, -TRUE_INCLINED_RAMP_ANGLE),
    ],
});

export const TRUE_INCLINED_RAMP_CLIPS = Object.freeze({
    bodyIncline: inclineClip('true-inclined-ramp-body-incline', 'True Incline — Rotate Plank Body', 920),
    rightIncline: inclineClip('true-inclined-ramp-right-incline', 'True Incline — Raise Far Brace', 920, -35),
    bodyLevel: levelClip('true-inclined-ramp-body-level', 'True Incline — Return Plank Body Level', 900),
    rightLevel: levelClip('true-inclined-ramp-right-level', 'True Incline — Lower Far Brace', 900, 35),
});

const leftInclineClip = () => inclineClip(
    BROKEN_WALKWAY_REUSE_CLIPS.braceRaise.id,
    'True Incline — Lower Near Brace',
    920,
    35,
);
const leftLevelClip = () => levelClip(
    BROKEN_WALKWAY_REUSE_CLIPS.braceLower.id,
    'True Incline — Restore Near Brace',
    900,
    -35,
);
export const inclinedRampPositionRequirements = () => getWalkwayPlankPartIds().map((entityId) => ({
    entityId,
    position: { ...TRUE_INCLINED_RAMP_POSITIONS[entityId] },
    tolerance: 0.75,
}));

export const inclinedRampOrientationRequirements = () => getWalkwayPlankPartIds().map((entityId) => ({
    entityId,
    orientation: TRUE_INCLINED_RAMP_ANGLE,
    tolerance: ORIENTATION_TOLERANCE,
}));

export const walkwayOrientationRequirements = () => getWalkwayPlankPartIds().map((entityId) => ({
    entityId,
    orientation: 0,
    tolerance: ORIENTATION_TOLERANCE,
}));

const samePoint = (a, b) => Math.abs(a.x - b.x) < 0.001 && Math.abs(a.y - b.y) < 0.001;
const requirementKind = (link) => {
    const body = link.requiresEntityPositions?.find((entry) => entry.entityId === PLANK_BODY_ID);
    if (!body) return null;
    if (samePoint(body.position, SERVICE_RAMP_PLANK_BODY_POSITION)) return 'ramp';
    if (samePoint(body.position, WALKWAY_INSTALLED_POSITION)) return 'walkway';
    return null;
};

const motion = (targetId, motionClip, resume = false) => ({
    system: 'motion', targetId, motionClip, slot: 'ambient', hold: true, resume,
});

function evolveBinding(binding) {
    const next = structuredClone(binding);
    const replacePlankCommit = () => {
        next.responses = next.responses.map((response) => (
            response.system === 'spatial'
            && response.effect === 'commit-motion-translation'
            && response.targetTag === WALKWAY_PLANK_PART_TAG
                ? { ...response, effect: 'commit-motion-spatial' }
                : response
        ));
    };
    if (next.event === BROKEN_WALKWAY_REUSE_EVENTS.rampAlign
        || next.event === BROKEN_WALKWAY_REUSE_EVENTS.rampAlignResume) {
        const resume = next.event === BROKEN_WALKWAY_REUSE_EVENTS.rampAlignResume;
        next.responses = next.responses.filter((response) => !(
            response.system === 'motion'
            && [PLANK_LEFT_ID, PLANK_RIGHT_ID].includes(response.targetId)
            && response.motionClip === BROKEN_WALKWAY_REUSE_CLIPS.braceRaise.id
        ));
        next.responses.push(
            motion(PLANK_LEFT_ID, BROKEN_WALKWAY_REUSE_CLIPS.braceRaise.id, resume),
            motion(PLANK_RIGHT_ID, TRUE_INCLINED_RAMP_CLIPS.rightIncline.id, resume),
            motion(PLANK_BODY_ID, TRUE_INCLINED_RAMP_CLIPS.bodyIncline.id, resume),
        );
    }
    if (next.event === BROKEN_WALKWAY_REUSE_EVENTS.returnAlign) {
        next.responses = next.responses.filter((response) => !(
            response.system === 'motion'
            && [PLANK_LEFT_ID, PLANK_RIGHT_ID].includes(response.targetId)
            && response.motionClip === BROKEN_WALKWAY_REUSE_CLIPS.braceLower.id
        ));
        next.responses.push(
            motion(PLANK_LEFT_ID, BROKEN_WALKWAY_REUSE_CLIPS.braceLower.id),
            motion(PLANK_RIGHT_ID, TRUE_INCLINED_RAMP_CLIPS.rightLevel.id),
            motion(PLANK_BODY_ID, TRUE_INCLINED_RAMP_CLIPS.bodyLevel.id),
        );
    }
    if (next.event === BROKEN_WALKWAY_REUSE_EVENTS.rampSeat
        || next.event === BROKEN_WALKWAY_REUSE_EVENTS.returnSeat) {
        next.responses = next.responses.map((response) => (
            response.system === 'motion' && response.targetId === PLANK_BODY_ID
                ? { ...response, slot: 'transient' }
                : response
        ));
    }
    if ([
        BROKEN_WALKWAY_REUSE_EVENTS.rampAlignInterrupt,
        BROKEN_WALKWAY_REUSE_EVENTS.rampRelease,
        BROKEN_WALKWAY_REUSE_EVENTS.returnRelease,
    ].includes(next.event)) replacePlankCommit();
    return next;
}

export function createTrueInclinedServiceRampMapData(markIIMapData) {
    const map = createBrokenWalkwayRemovalReuseMapData(markIIMapData);
    map.sceneId = TRUE_INCLINED_RAMP_SCENE_ID;
    map.motionClips = map.motionClips
        .map((clip) => {
            if (clip.id === BROKEN_WALKWAY_REUSE_CLIPS.braceRaise.id) return leftInclineClip();
            if (clip.id === BROKEN_WALKWAY_REUSE_CLIPS.braceLower.id) return leftLevelClip();
            return structuredClone(clip);
        })
        .concat(Object.values(TRUE_INCLINED_RAMP_CLIPS).map((clip) => structuredClone(clip)));
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: TRUE_INCLINED_RAMP_SCENE_ID,
        label: 'Cyclops True Inclined Service Ramp v1',
        map: TRUE_INCLINED_RAMP_SCENE_ID,
        bindings: map.sceneDefinition.bindings.map(evolveBinding),
    };
    map.moveNetworkDefinition = {
        ...map.moveNetworkDefinition,
        id: TRUE_INCLINED_RAMP_NETWORK_ID,
        label: 'True Inclined Service Ramp v1 — Authoritative Orientation',
        moves: map.moveNetworkDefinition.moves.map((moveDefinition) => (
            [BROKEN_WALKWAY_REUSE_MOVE_IDS.rampSeat, BROKEN_WALKWAY_REUSE_MOVE_IDS.returnSeat].includes(moveDefinition.id)
                ? {
                    ...structuredClone(moveDefinition),
                    phaseSource: {
                        ...moveDefinition.phaseSource,
                        slot: 'transient',
                    },
                }
                : structuredClone(moveDefinition)
        )),
        links: map.moveNetworkDefinition.links.map((link) => {
            const next = structuredClone(link);
            const kind = requirementKind(next);
            if (kind === 'ramp') {
                next.requiresEntityPositions = inclinedRampPositionRequirements();
                next.requiresEntityOrientations = inclinedRampOrientationRequirements();
            } else if (kind === 'walkway') {
                next.requiresEntityOrientations = walkwayOrientationRequirements();
            }
            return next;
        }),
        routes: map.moveNetworkDefinition.routes.map((route) => (
            route.id === BROKEN_WALKWAY_REUSE_ROUTE_ID
                ? { ...structuredClone(route), id: TRUE_INCLINED_RAMP_ROUTE_ID, label: 'Same plank: walkway → true incline → restored walkway' }
                : structuredClone(route)
        )),
    };
    return map;
}

export const TRUE_INCLINED_RAMP_PRESSURE = Object.freeze({
    authoritativePlanarOrientation: 'EARNED — WORLD OWNS ONE 2D ANGLE BESIDE POSITION',
    orientationAvailability: 'EARNED — FINITE MOVE LINKS READ CURRENT WORLD ANGLES',
    generalizedTransform: 'NOT EARNED',
    transformHierarchy: 'NOT EARNED',
    matrices: 'NOT EARNED',
    quaternions: 'NOT EARNED',
    compoundLocalTransforms: 'PRESSURE ONLY — THREE EXPLICIT WORLD ANGLES REMAIN TRUTHFUL',
    rigidBody: 'NOT EARNED',
    generalizedSpatialPredicates: 'NOT EARNED',
    arbitraryConditions: 'NOT EARNED',
    physics: 'NOT EARNED',
    collision: 'NOT EARNED',
    attachmentHierarchy: 'NOT EARNED — TRANSLATION FOLLOW REMAINS TRANSLATION ONLY',
    constructionSystem: 'NOT EARNED',
    dynamicRoles: 'NOT EARNED',
    reusableObjectCapabilities: 'NOT EARNED',
    authoringRepetition: 'PRESSURE ONLY — ONE ANGLE IS DECLARED FOR THREE ORDINARY ENTITIES',
});

export const TRUE_INCLINED_RAMP_PARENT_SCENE_ID = BROKEN_WALKWAY_REUSE_SCENE_ID;
