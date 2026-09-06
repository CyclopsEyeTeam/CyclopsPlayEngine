// Far-Side Maintenance / Delivery v1 — ordinary service-fixture geometry.
//
// These definitions own appearance only. They do not know about access,
// traversal, tasks, objectives or capabilities. Authored Scene/Move content
// supplies the one concrete calibration performance.

import { createEntity } from '../world/Entity.js';
import { registerEntityDefinition } from './ContentRegistry.js';

export const FAR_SIDE_SERVICE_TARGET_TAG = 'far-side-calibration-relay';
export const FAR_SIDE_SERVICE_ACTUATOR_TAG = 'far-side-calibration-relay-actuator';

function createServicePart(position, id, spec) {
    return createEntity({
        id,
        type: spec.id,
        position,
        state: 'ON',
        tags: ['inspectable', FAR_SIDE_SERVICE_TARGET_TAG, ...(spec.tags ?? [])],
        components: {
            renderable: {
                shape: spec.shape,
                ...(spec.shape === 'circle'
                    ? { radius: spec.radius }
                    : { width: spec.width, height: spec.height }),
                color: spec.color,
                castsShadow: true,
                occludes: false,
            },
            presentation: {
                responses: {
                    depthPlacement: { visual: { depth: spec.depth } },
                    stateChanged: {
                        visual: { scale: 1.02, brightness: 1.07, durationMs: 170 },
                        semantic: { meaning: 'far-side-service-part-state-changed' },
                    },
                },
            },
        },
    });
}

const PARTS = [
    { id: 'far-side-relay-base', label: 'Far-Side Relay — Base', shape: 'rect', width: 116, height: 17, color: '#4a585d', depth: 2 },
    { id: 'far-side-relay-post', label: 'Far-Side Relay — Frame Post', shape: 'rect', width: 11, height: 91, color: '#68777c', depth: 5 },
    { id: 'far-side-relay-lintel', label: 'Far-Side Relay — Lintel', shape: 'rect', width: 102, height: 11, color: '#7e8d91', depth: 5 },
    { id: 'far-side-relay-core', label: 'Far-Side Relay — Calibration Core', tags: [FAR_SIDE_SERVICE_ACTUATOR_TAG], shape: 'circle', radius: 17, color: '#42575b', depth: 7 },
    { id: 'far-side-relay-vane', label: 'Far-Side Relay — Calibration Vane', tags: [FAR_SIDE_SERVICE_ACTUATOR_TAG], shape: 'rect', width: 42, height: 8, color: '#b09a64', depth: 8 },
    { id: 'far-side-relay-lens', label: 'Far-Side Relay — Status Lens', shape: 'circle', radius: 6, color: { base: 'cyan', influence: { coolness: 0.16, saturation: -0.3, lightness: -0.04 } }, depth: 9 },
];

for (const spec of PARTS) {
    registerEntityDefinition({
        id: spec.id,
        label: spec.label,
        category: 'entity',
        create: (position, id) => createServicePart(position, id, spec),
    });
}
