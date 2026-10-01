// World-moment definitions — the authored half of R3 World-Timed Resolution.
//
// A definition is JSON-safe data that says, for one kind of world moment:
// which single fact about the moment's own subject to read when the moment
// resolves, and which existing effects to apply when that read is met or
// unmet. It carries no callbacks, no predicate language and no templating
// beyond the one `@subject` reference in effect id fields. Runtime pending
// moments, timers and resolution history never live here.
//
// The structural rules below are the single source of truth for both runtime
// normalization (an invalid definition is dropped as a whole, visibly) and
// AuthoringReferenceValidator (which reports the same faults before PLAY).

export const WORLD_MOMENT_SUBJECT = '@subject';
export const WORLD_MOMENT_CHECK_KINDS = Object.freeze(['withinDistance', 'stateIn']);
// Only the existing effects the scheduled, movement-reached and recurring
// creations actually demonstrated. Outcome arming is scheduled (`after`) only.
export const WORLD_MOMENT_OUTCOME_EFFECTS = Object.freeze(['changeEntityState', 'removeEntity', 'armWorldMoment']);

const nonEmptyString = (value) => typeof value === 'string' && value.trim().length > 0;
const isPlainObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);

function checkIssues(check) {
    if (check == null) return [];
    if (!isPlainObject(check)) return [{ code: 'invalid-world-moment-check', path: '.check' }];
    if (check.kind === 'withinDistance') {
        const otherValid = nonEmptyString(check.other) && check.other !== WORLD_MOMENT_SUBJECT;
        const distanceValid = typeof check.distance === 'number' && Number.isFinite(check.distance) && check.distance >= 0;
        return otherValid && distanceValid ? [] : [{ code: 'invalid-world-moment-check', path: '.check' }];
    }
    if (check.kind === 'stateIn') {
        const statesValid = Array.isArray(check.states) && check.states.length > 0 && check.states.every(nonEmptyString);
        return statesValid ? [] : [{ code: 'invalid-world-moment-check', path: '.check' }];
    }
    return [{ code: 'invalid-world-moment-check', path: '.check' }];
}

function effectIsValid(effect) {
    if (!isPlainObject(effect) || !WORLD_MOMENT_OUTCOME_EFFECTS.includes(effect.type)) return false;
    if (effect.type === 'changeEntityState') return nonEmptyString(effect.targetId) && nonEmptyString(effect.state);
    if (effect.type === 'removeEntity') return nonEmptyString(effect.targetId);
    // armWorldMoment inside an outcome: a later scheduled moment only.
    return nonEmptyString(effect.momentId)
        && nonEmptyString(effect.subjectId)
        && effect.on === undefined
        && typeof effect.after === 'number' && Number.isFinite(effect.after) && effect.after > 0;
}

/** Structural issues for one raw definition; paths are relative to it. */
export function worldMomentDefinitionIssues(definition) {
    if (!isPlainObject(definition) || !nonEmptyString(definition.id)) {
        return [{ code: 'invalid-world-moment-definitions', path: '.id' }];
    }
    const issues = [...checkIssues(definition.check)];
    for (const branch of ['met', 'unmet']) {
        const effects = definition[branch] ?? [];
        if (!Array.isArray(effects)) {
            issues.push({ code: 'invalid-world-moment-effect', path: `.${branch}` });
            continue;
        }
        effects.forEach((effect, index) => {
            if (!effectIsValid(effect)) issues.push({ code: 'invalid-world-moment-effect', path: `.${branch}[${index}]` });
        });
    }
    return issues;
}

function normalizeEffect(effect) {
    if (effect.type === 'changeEntityState') return { type: effect.type, targetId: effect.targetId, state: effect.state };
    if (effect.type === 'removeEntity') return { type: effect.type, targetId: effect.targetId };
    return { type: effect.type, momentId: effect.momentId, subjectId: effect.subjectId, after: effect.after };
}

function normalizeCheck(check) {
    if (check == null) return null;
    if (check.kind === 'withinDistance') return { kind: check.kind, other: check.other, distance: check.distance };
    return { kind: check.kind, states: check.states.slice() };
}

/**
 * Normalize authored definitions. A definition with any structural fault is
 * dropped as a whole and reported; it is never partially kept. Returns null
 * when nothing valid remains, so legacy MapData keeps its exact byte shape.
 */
export function normalizeWorldMomentDefinitions(raw) {
    if (raw == null) return null;
    if (!Array.isArray(raw)) {
        console.warn('[WorldMoment] worldMomentDefinitions is not an array; ignoring it');
        return null;
    }
    const seen = new Set();
    const definitions = [];
    raw.forEach((definition, index) => {
        const issues = worldMomentDefinitionIssues(definition);
        const id = isPlainObject(definition) ? definition.id : undefined;
        if (issues.length > 0 || seen.has(id)) {
            const reason = issues.length > 0 ? issues.map((issue) => `${issue.code}${issue.path}`).join(', ') : 'duplicate-world-moment-id';
            console.warn(`[WorldMoment] dropping definition ${JSON.stringify(id ?? `#${index}`)}: ${reason}`);
            return;
        }
        seen.add(id);
        definitions.push({
            id,
            check: normalizeCheck(definition.check),
            met: (definition.met ?? []).map(normalizeEffect),
            unmet: (definition.unmet ?? []).map(normalizeEffect),
        });
    });
    return definitions.length > 0 ? definitions : null;
}
