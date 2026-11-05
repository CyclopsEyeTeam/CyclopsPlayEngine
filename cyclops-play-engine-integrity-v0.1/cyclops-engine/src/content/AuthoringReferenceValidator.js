// Read-only checks for references in the Scene/Move/world-moment language already authored
// in MapData. Run on raw data before runtime normalization can drop a broken
// link or receptor. Diagnostics never repair content or affect PLAY authority.

import { worldMomentDefinitionIssues, WORLD_MOMENT_SUBJECT } from '../world-moment/WorldMomentDefinition.js';

const entries = (value) => Array.isArray(value) ? value : [];
const finiteNumber = (value) => value !== null && value !== '' && Number.isFinite(Number(value));

export function validateAuthoredMapData(mapData, { knownMotionClipIds } = {}) {
    const issues = [];
    const report = (code, path, id = null) => issues.push({ code, path, id });
    if (!mapData || typeof mapData !== 'object') {
        report('invalid-map-data', '');
        return issues;
    }

    // `space` selects how the map is walked. Only tiles (absent) and geometry
    // exist. A geometry room is authored in the positive quadrant so the tile
    // grid covers it and px and metres share one origin.
    if (mapData.space != null) {
        if (mapData.space.kind !== 'geometry') {
            report('unknown-space-kind', 'space.kind');
        } else {
            const footprint = mapData.space.room?.space?.footprint;
            if (!Array.isArray(footprint) || footprint.length < 3) {
                report('space-room-missing', 'space.room.space.footprint');
            } else if (Array.isArray(footprint) && footprint.some((p) => !(p?.[0] >= 0) || !(p?.[1] >= 0))) {
                report('space-outside-tiles', 'space.room.space.footprint');
            }
        }
    }

    // The Player is reconstructed from playerSpawn rather than listed among
    // authored entities. Every other named World entity must be explicit.
    const entityIds = new Set(['player', ...entries(mapData.entities).map((entity) => entity?.id)]);
    const clipIds = new Set([
        ...entries(mapData.motionClips).map((clip) => clip?.id),
        ...entries(knownMotionClipIds),
    ]);
    const hasClipCatalog = entries(mapData.motionClips).length > 0 || knownMotionClipIds !== undefined;
    const checkEntity = (id, path) => {
        if (typeof id !== 'string' || !entityIds.has(id)) report('missing-entity', path, id);
    };
    const checkClip = (id, path) => {
        if (typeof id !== 'string' || !id || (hasClipCatalog && !clipIds.has(id))) {
            report('missing-motion-clip', path, id);
        }
    };

    const scene = mapData.sceneDefinition;
    const bindings = entries(scene?.bindings);
    const sceneEvents = new Set(bindings.map((binding) => binding?.event));
    for (const [bindingIndex, binding] of bindings.entries()) {
        for (const [responseIndex, response] of entries(binding?.responses).entries()) {
            const path = `sceneDefinition.bindings[${bindingIndex}].responses[${responseIndex}]`;
            if (response?.targetId != null) checkEntity(response.targetId, `${path}.targetId`);
            if (response?.positionEntity != null) checkEntity(response.positionEntity, `${path}.positionEntity`);
            if (response?.carrierId != null) checkEntity(response.carrierId, `${path}.carrierId`);
            if (response?.system === 'motion' && response.motionClip != null) {
                checkClip(response.motionClip, `${path}.motionClip`);
            }
        }
    }

    // R3 world-moment definitions: their own structure and authored
    // references. Arming from code-registered interactions is checked at
    // runtime, where a rejection is recorded and reported.
    const momentDefinitions = mapData.worldMomentDefinitions;
    if (momentDefinitions != null) {
        if (!Array.isArray(momentDefinitions)) {
            report('invalid-world-moment-definitions', 'worldMomentDefinitions');
        } else {
            const definedMoments = new Set(momentDefinitions.map((definition) => definition?.id).filter((id) => typeof id === 'string'));
            const seenMoments = new Set();
            for (const [index, definition] of momentDefinitions.entries()) {
                const path = `worldMomentDefinitions[${index}]`;
                if (typeof definition?.id === 'string') {
                    if (seenMoments.has(definition.id)) report('duplicate-world-moment-id', `${path}.id`, definition.id);
                    seenMoments.add(definition.id);
                }
                for (const issue of worldMomentDefinitionIssues(definition)) report(issue.code, `${path}${issue.path}`);
                if (typeof definition?.check?.other === 'string' && definition.check.other !== WORLD_MOMENT_SUBJECT) {
                    checkEntity(definition.check.other, `${path}.check.other`);
                }
                for (const branch of ['met', 'unmet']) {
                    for (const [effectIndex, effect] of entries(definition?.[branch]).entries()) {
                        const effectPath = `${path}.${branch}[${effectIndex}]`;
                        for (const field of ['targetId', 'subjectId']) {
                            if (typeof effect?.[field] === 'string' && effect[field] !== WORLD_MOMENT_SUBJECT) {
                                checkEntity(effect[field], `${effectPath}.${field}`);
                            }
                        }
                        if (effect?.type === 'armWorldMoment' && typeof effect.momentId === 'string' && !definedMoments.has(effect.momentId)) {
                            report('missing-world-moment', `${effectPath}.momentId`, effect.momentId);
                        }
                    }
                }
            }
        }
    }

    const network = mapData.moveNetworkDefinition;
    if (!network) return issues;
    const moves = entries(network.moves);
    const moveIds = new Set(moves.map((move) => move?.id));
    const checkMove = (id, path) => {
        if (typeof id !== 'string' || !moveIds.has(id)) report('missing-move', path, id);
    };
    if (network.initialMoveId != null) checkMove(network.initialMoveId, 'moveNetworkDefinition.initialMoveId');
    for (const [moveIndex, move] of moves.entries()) {
        const path = `moveNetworkDefinition.moves[${moveIndex}]`;
        if (scene && !sceneEvents.has(move?.performance?.sceneEvent)) {
            report('missing-scene-event', `${path}.performance.sceneEvent`, move?.performance?.sceneEvent);
        }
        checkEntity(move?.phaseSource?.entityId, `${path}.phaseSource.entityId`);
        checkClip(move?.phaseSource?.motionClipId, `${path}.phaseSource.motionClipId`);
    }
    for (const [linkIndex, link] of entries(network.links).entries()) {
        const path = `moveNetworkDefinition.links[${linkIndex}]`;
        checkMove(link?.from, `${path}.from`);
        checkMove(link?.to, `${path}.to`);
        for (const [kind, code] of [
            ['requiresEntityPositions', 'invalid-position-receptor'],
            ['requiresEntityOrientations', 'invalid-orientation-receptor'],
        ]) {
            const receptors = link?.[kind];
            if (receptors == null) continue;
            if (!Array.isArray(receptors)) {
                report(code, `${path}.${kind}`);
                continue;
            }
            for (const [index, receptor] of receptors.entries()) {
                const receptorPath = `${path}.${kind}[${index}]`;
                checkEntity(receptor?.entityId, `${receptorPath}.entityId`);
                const finiteValue = kind === 'requiresEntityPositions'
                    ? finiteNumber(receptor?.position?.x) && finiteNumber(receptor?.position?.y)
                    : finiteNumber(receptor?.orientation);
                const tolerance = receptor?.tolerance;
                if (!finiteValue || (tolerance != null && (!finiteNumber(tolerance) || Number(tolerance) < 0))) {
                    report(code, receptorPath);
                }
            }
        }
    }
    for (const [routeIndex, route] of entries(network.routes).entries()) {
        entries(route?.moveIds).forEach((id, index) =>
            checkMove(id, `moveNetworkDefinition.routes[${routeIndex}].moveIds[${index}]`));
    }
    for (const [roleIndex, role] of entries(network.directControl?.roles).entries()) {
        entries(role?.moveIds).forEach((id, index) =>
            checkMove(id, `moveNetworkDefinition.directControl.roles[${roleIndex}].moveIds[${index}]`));
    }
    return issues;
}
