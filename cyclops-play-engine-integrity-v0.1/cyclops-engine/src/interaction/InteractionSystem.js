// InteractionSystem — THE most important gameplay system in v0.1.
//
// This is the engine's answer to: "what can Actor A currently do to Entity B?"
//
// It holds a registry of InteractionDefinitions (content-authored, data-driven —
// see src/content/interactions.js). It never knows what a Tree or a Rock is;
// it only knows how to match an actor+target pair against definitions by tag
// and evaluate generic requirements. There is no `if (entity.type === 'tree')`
// anywhere in this file, or anywhere else in engine code.
//
// InteractionDefinition shape:
//   {
//     id: 'chop',
//     label: 'Chop',
//     targetTags: ['choppable'],       // which targets this could ever apply to
//     requirements: [...],             // generic requirements (see RequirementEvaluator)
//     range: 40,                       // world units
//     duration: 2.0,                   // seconds
//     worldEvent?: {type,magnitude},   // optional semantic event on completion
//     getEffects(ctx) => Effect[],     // effects to apply on completion
//   }

import { evaluateAll } from './RequirementEvaluator.js';

export class InteractionSystem {
    constructor() {
        /** @type {Map<string, object>} */
        this.definitions = new Map();
    }

    register(definition) {
        this.definitions.set(definition.id, definition);
    }

    unregister(id) {
        return this.definitions.delete(id);
    }

    getDefinition(id) {
        return this.definitions.get(id);
    }

    /**
     * Discover every interaction that could conceivably apply to `target`
     * for `actor` right now, tagged with whether it's currently valid
     * (ignoring range — range is resolved by move-to-interact, not by
     * hiding the option). This is what populates the right-click menu and
     * decides the left-click default action.
     *
     * Returns: [{ id, label, available, reasons, definition }]
     */
    discover(actor, target, world) {
        const results = [];
        for (const def of this.definitions.values()) {
            const appliesToTarget = def.targetTags.every((tag) => target.tags.has(tag));
            if (!appliesToTarget) continue;

            const ctx = { actor, target, world, interaction: def };
            const { ok: requirementsOk, failures } = evaluateAll(def.requirements, ctx, { excludeTypes: ['inRange'] });
            const contextual = def.getAvailability?.(ctx) ?? { ok: true, failures: [] };
            const contextualFailures = contextual.ok === false
                ? (contextual.failures?.length ? contextual.failures : [contextual.reason ?? 'currently unavailable'])
                : [];
            const available = requirementsOk && contextual.ok !== false;

            results.push({
                id: def.id,
                label: def.getLabel?.({ ...ctx, availability: contextual }) ?? def.label,
                available,
                // A verb this unit's kind may not use (`wrongUnit`) is never the click default.
                requestable: available || (!!def.requestableWhenUnavailable && !contextual.wrongUnit),
                reasons: [...failures, ...contextualFailures],
                priority: Number.isFinite(def.priority) ? def.priority : 0,
                definition: def,
            });
        }
        return results;
    }

    /**
     * Pick the default (left-click) interaction for a target. Authored
     * priority chooses the role; availability breaks equal-priority ties.
     * An explicitly requestable unavailable high-priority interaction may
     * therefore reach the ordinary Action rejection/feedback path instead
     * of silently falling through to a generic low-priority interaction.
     */
    getDefaultInteraction(actor, target, world) {
        const discovered = this.discover(actor, target, world);
        let best = null;
        for (const candidate of discovered) {
            if (!candidate.available && !candidate.requestable) continue;
            if (!best
                || candidate.priority > best.priority
                || (candidate.priority === best.priority && candidate.available && !best.available)) best = candidate;
        }
        return best;
    }

    /**
     * Full requirement check used right before an action actually starts,
     * including range. Called by ActionSystem once the actor is believed
     * to be close enough.
     */
    checkFullyValid(definition, actor, target, world) {
        const ctx = { actor, target, world, interaction: definition };
        const requirements = evaluateAll(definition.requirements, ctx, {});
        const contextual = definition.getAvailability?.(ctx) ?? { ok: true, failures: [] };
        if (requirements.ok && contextual.ok !== false) return requirements;
        const contextualFailures = contextual.ok === false
            ? (contextual.failures?.length ? contextual.failures : [contextual.reason ?? 'currently unavailable'])
            : [];
        return { ok: false, failures: [...requirements.failures, ...contextualFailures] };
    }

    isWithinRange(definition, actor, target) {
        const dx = actor.position.x - target.position.x;
        const dy = actor.position.y - target.position.y;
        return Math.sqrt(dx * dx + dy * dy) <= definition.range;
    }
}
