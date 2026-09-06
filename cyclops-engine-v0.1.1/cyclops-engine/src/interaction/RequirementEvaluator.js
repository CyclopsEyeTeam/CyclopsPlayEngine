// RequirementEvaluator — generic, pluggable requirement checking.
//
// An InteractionDefinition lists requirements as plain data:
//   { type: 'actorHasCapability', capability: 'chop' }
//   { type: 'targetHasTag', tag: 'choppable' }
//   { type: 'targetStateIn', states: ['AVAILABLE'] }
//   { type: 'inRange' }
//
// This module knows how to evaluate each `type`. New requirement kinds
// (has item, skill threshold, world state, nearby entity, time of day...)
// can be added later by registering another handler — nothing about the
// InteractionSystem, ActionSystem, or content format has to change.
//
// ctx = { actor, target, world, interaction }

const handlers = new Map();

export function registerRequirement(type, handlerFn) {
    handlers.set(type, handlerFn);
}

/**
 * Evaluate one requirement, returning { ok, reason }.
 */
export function evaluateRequirement(requirement, ctx) {
    const handler = handlers.get(requirement.type);
    if (!handler) {
        return { ok: false, reason: `unknown requirement type "${requirement.type}"` };
    }
    return handler(requirement, ctx);
}

/**
 * Evaluate a list of requirements. By default all must pass.
 * `excludeTypes` lets a caller skip requirements that don't apply to the
 * question being asked (e.g. menu discovery skips 'inRange' — range doesn't
 * hide an option from the menu, it triggers move-to-interact instead).
 */
export function evaluateAll(requirements, ctx, { excludeTypes = [] } = {}) {
    const failures = [];
    for (const req of requirements) {
        if (excludeTypes.includes(req.type)) continue;
        const result = evaluateRequirement(req, ctx);
        if (!result.ok) failures.push(result.reason);
    }
    return { ok: failures.length === 0, failures };
}

// ---- built-in requirement handlers -----------------------------------------

registerRequirement('actorHasCapability', (req, ctx) => {
    const capabilities = ctx.actor.components.capabilities;
    const ok = !!capabilities && capabilities.has(req.capability);
    return { ok, reason: ok ? null : `actor lacks capability "${req.capability}"` };
});

registerRequirement('targetHasTag', (req, ctx) => {
    const ok = ctx.target.tags.has(req.tag);
    return { ok, reason: ok ? null : `target lacks tag "${req.tag}"` };
});

registerRequirement('targetStateIn', (req, ctx) => {
    const ok = req.states.includes(ctx.target.state);
    return { ok, reason: ok ? null : `target state "${ctx.target.state}" not in [${req.states.join(', ')}]` };
});

registerRequirement('inRange', (req, ctx) => {
    const range = req.range ?? ctx.interaction?.range ?? 0;
    const dx = ctx.actor.position.x - ctx.target.position.x;
    const dy = ctx.actor.position.y - ctx.target.position.y;
    const ok = Math.sqrt(dx * dx + dy * dy) <= range;
    return { ok, reason: ok ? null : 'target out of range' };
});
