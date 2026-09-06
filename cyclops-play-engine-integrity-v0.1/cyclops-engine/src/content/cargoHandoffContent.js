// Cargo Handoff v1 — ordinary production content, not a CargoSystem.
//
// The three definitions below exist only so a reusable authored Compound can
// have a small mechanical visual identity and address all of its ordinary
// child entities through one existing Scene target tag. They own no travel,
// destination, handoff, timing or spatial truth.

import { createEntity } from '../world/Entity.js';
import { registerEntityDefinition } from './ContentRegistry.js';

export const CARGO_HANDOFF_PART_TAG = 'cargo-handoff-part';

function createCargoPart(position, id, {
    type,
    role,
    shape,
    width = null,
    height = null,
    radius = null,
    color,
    depth,
}) {
    return createEntity({
        id,
        type,
        position,
        state: 'ON',
        tags: ['inspectable', CARGO_HANDOFF_PART_TAG],
        components: {
            renderable: {
                shape,
                ...(shape === 'circle' ? { radius } : { width, height }),
                color,
                castsShadow: true,
                occludes: false,
            },
            presentation: {
                responses: {
                    depthPlacement: { visual: { depth } },
                    stateChanged: {
                        visual: { scale: 1.04, tintColor: '#e6edf3', tintAlpha: 0.24, durationMs: 180 },
                        semantic: { meaning: `${role}-state-changed` },
                    },
                },
            },
        },
    });
}

const DEFINITIONS = [
    {
        id: 'cargo-module-body',
        label: 'Cargo Module — Body',
        spec: { role: 'body', shape: 'rect', width: 72, height: 38, color: '#8b969f', depth: 2 },
    },
    {
        id: 'cargo-module-band',
        label: 'Cargo Module — Retaining Band',
        spec: { role: 'band', shape: 'rect', width: 20, height: 44, color: '#3f4850', depth: 3 },
    },
    {
        id: 'cargo-module-core',
        label: 'Cargo Module — Sealed Core',
        spec: { role: 'core', shape: 'circle', radius: 8, color: '#d7c48b', depth: 4 },
    },
];

for (const definition of DEFINITIONS) {
    registerEntityDefinition({
        id: definition.id,
        label: definition.label,
        category: 'entity',
        create: (position, id) => createCargoPart(position, id, {
            type: definition.id,
            ...definition.spec,
        }),
    });
}
