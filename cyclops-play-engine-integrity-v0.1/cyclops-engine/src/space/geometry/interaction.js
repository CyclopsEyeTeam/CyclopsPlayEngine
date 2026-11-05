// InteractionSystem — "what can actor A currently do to entity B?"
//
// Holds content-authored InteractionDefinitions, matched by target tags.
// Engine code never names a content type.
//
// Definition shape:
//   { id, label, targetTags: [], requirements: [], range,
//     effects: [ { op: 'setState', state } ] }

import { evaluateAll } from './requirements.js';

export class InteractionSystem {
    constructor() {
        /** @type {Map<string, object>} */
        this.definitions = new Map();
    }

    register(definition) {
        this.definitions.set(definition.id, definition);
    }

    getDefinition(id) {
        return this.definitions.get(id);
    }

    /**
     * Every interaction that could apply to `target` for `actor`, tagged
     * with current validity (range excluded — range is resolved by
     * move-to-interact, not by hiding the option).
     */
    discover(actor, target, world) {
        const results = [];
        for (const def of this.definitions.values()) {
            if (!def.targetTags.every((tag) => target.tags.includes(tag))) continue;
            const ctx = { actor, target, world, interaction: def };
            const { ok, failures } = evaluateAll(def.requirements, ctx, { excludeKinds: ['inRange'] });
            results.push({ id: def.id, label: def.label, available: ok, reasons: failures, definition: def });
        }
        return results;
    }

    /** First currently-available discovered interaction, else null. */
    getDefaultInteraction(actor, target, world) {
        return this.discover(actor, target, world).find((d) => d.available) ?? null;
    }

    /** Full check (including range) right before an action starts. */
    checkFullyValid(definition, actor, target, world) {
        return evaluateAll(definition.requirements, { actor, target, world, interaction: definition }, {});
    }

    isWithinRange(definition, actor, target) {
        const a = actor.transform.position, b = target.transform.position;
        const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
        return Math.sqrt(dx * dx + dy * dy + dz * dz) <= definition.range;
    }
}
