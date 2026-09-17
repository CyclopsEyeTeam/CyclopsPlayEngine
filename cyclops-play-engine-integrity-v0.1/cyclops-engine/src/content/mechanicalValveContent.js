// Mechanical Valve v1 — ordinary workshop geometry only.
//
// The body, handle and downstream indicator carry appearance and inspectable
// identity. They know nothing about open/closed state, operation history,
// authorization or mechanism logic. The valve's only physical distinction is
// the handle Entity's ordinary World orientation.

import { createEntity } from '../world/Entity.js';
import { registerEntityDefinition } from './ContentRegistry.js';

export const MECHANICAL_VALVE_BODY_TAG = 'mechanical-valve-body';
export const MECHANICAL_VALVE_HANDLE_TAG = 'mechanical-valve-handle';
export const MECHANICAL_VALVE_DOWNSTREAM_TAG = 'mechanical-valve-downstream';

const presentation = (depth, meaning) => ({
    responses: {
        depthPlacement: { visual: { depth } },
        stateChanged: {
            visual: { brightness: 1.08, scale: 1.025, durationMs: 160 },
            semantic: { meaning },
        },
    },
});

function registerPart({ id, label, tag, shape, width, height, radius, color, depth }) {
    registerEntityDefinition({
        id,
        label,
        category: 'entity',
        create: (position, entityId) => createEntity({
            id: entityId,
            type: id,
            position,
            state: 'ON',
            tags: ['inspectable', tag],
            components: {
                renderable: {
                    shape,
                    ...(shape === 'circle' ? { radius } : { width, height }),
                    color,
                    castsShadow: true,
                    occludes: false,
                },
                presentation: presentation(depth, `${id}-state-changed`),
            },
        }),
    });
}

registerPart({
    id: 'mechanical-valve-body',
    label: 'Mechanical Valve — Fixed Body',
    tag: MECHANICAL_VALVE_BODY_TAG,
    shape: 'circle',
    radius: 34,
    color: { base: 'gray', influence: { coolness: 0.05, lightness: -0.2, saturation: -0.22 } },
    depth: 3,
});

registerPart({
    id: 'mechanical-valve-handle',
    label: 'Mechanical Valve — Rotatable Handle',
    tag: MECHANICAL_VALVE_HANDLE_TAG,
    shape: 'rect',
    width: 82,
    height: 12,
    color: { base: 'cyan', influence: { warmth: 0.05, lightness: -0.12, saturation: -0.18 } },
    depth: 7,
});

registerPart({
    id: 'mechanical-valve-downstream-indicator',
    label: 'Mechanical Valve — Downstream Indicator',
    tag: MECHANICAL_VALVE_DOWNSTREAM_TAG,
    shape: 'rect',
    width: 38,
    height: 76,
    color: { base: 'cyan', influence: { coolness: 0.14, lightness: -0.22, saturation: -0.24 } },
    depth: 5,
});
