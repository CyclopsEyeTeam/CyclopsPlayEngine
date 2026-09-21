// Two-Machine Service Station v1 — ordinary downstream workshop mechanisms.
//
// These definitions own only inspectable appearance. Their current World
// position/orientation is the physical consequence; the service-station
// composition adds no workflow, station, completion or selected-machine state.

import { createEntity } from '../world/Entity.js';
import { registerEntityDefinition } from './ContentRegistry.js';

export const SERVICE_MACHINE_A_FRAME_TAG = 'two-machine-service-a-frame';
export const SERVICE_MACHINE_A_LIFT_TAG = 'two-machine-service-a-lift';
export const SERVICE_MACHINE_B_FRAME_TAG = 'two-machine-service-b-frame';
export const SERVICE_MACHINE_B_FIXTURE_TAG = 'two-machine-service-b-fixture';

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
    id: 'two-machine-service-a-frame',
    label: 'Service Machine A — Lift Frame',
    tag: SERVICE_MACHINE_A_FRAME_TAG,
    shape: 'rect',
    width: 68,
    height: 92,
    color: { base: 'cyan', influence: { coolness: 0.18, lightness: -0.32, saturation: -0.28 } },
    depth: 4,
});

registerPart({
    id: 'two-machine-service-a-lift',
    label: 'Service Machine A — Lift Component',
    tag: SERVICE_MACHINE_A_LIFT_TAG,
    shape: 'rect',
    width: 50,
    height: 16,
    color: { base: 'yellow', influence: { warmth: 0.08, lightness: -0.08, saturation: -0.16 } },
    depth: 9,
});

registerPart({
    id: 'two-machine-service-b-frame',
    label: 'Service Machine B — Rotary Frame',
    tag: SERVICE_MACHINE_B_FRAME_TAG,
    shape: 'circle',
    radius: 41,
    color: { base: 'magenta', influence: { warmth: 0.08, lightness: -0.34, saturation: -0.3 } },
    depth: 4,
});

registerPart({
    id: 'two-machine-service-b-fixture',
    label: 'Service Machine B — Rotary Fixture',
    tag: SERVICE_MACHINE_B_FIXTURE_TAG,
    shape: 'rect',
    width: 66,
    height: 13,
    color: { base: 'orange', influence: { warmth: 0.15, lightness: -0.08, saturation: -0.12 } },
    depth: 9,
});
