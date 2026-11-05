// Requirements — small generic predicates over an {actor, target, world,
// interaction} context. Interaction definitions compose these; engine code
// never branches on content types.
//
// Supported requirement shapes in V0:
//   { kind: 'inRange' }              — actor within interaction.range of target
//   { kind: 'targetState', is: 'X' } — target.state === 'X'
//   { kind: 'actorTag', tag: 'T' }   — actor carries tag T

import { distanceBetween } from './entity.js';

export function evaluateRequirement(requirement, ctx) {
    switch (requirement.kind) {
        case 'inRange': {
            const d = distanceBetween(ctx.actor, ctx.target);
            if (d <= ctx.interaction.range) return { ok: true };
            return { ok: false, reason: `out of range (${d.toFixed(1)}m > ${ctx.interaction.range}m)` };
        }
        case 'targetState': {
            if (ctx.target.state === requirement.is) return { ok: true };
            return { ok: false, reason: `requires state ${requirement.is}, is ${ctx.target.state}` };
        }
        case 'actorTag': {
            if (ctx.actor.tags.includes(requirement.tag)) return { ok: true };
            return { ok: false, reason: `actor lacks tag ${requirement.tag}` };
        }
        default:
            return { ok: false, reason: `unknown requirement kind: ${requirement.kind}` };
    }
}

export function evaluateAll(requirements, ctx, { excludeKinds = [] } = {}) {
    const failures = [];
    for (const req of requirements ?? []) {
        if (excludeKinds.includes(req.kind)) continue;
        const result = evaluateRequirement(req, ctx);
        if (!result.ok) failures.push(result.reason);
    }
    return { ok: failures.length === 0, failures };
}
