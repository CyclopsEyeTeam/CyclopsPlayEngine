// Workshop Hoist Handoff v1 — ordinary mechanical parts only.
//
// These definitions provide two visually distinct reusable mechanisms. They
// do not know pickup, cargo, travel, handoff or destinations. Their authored
// tags merely let Scene address each ordinary mechanism as a group while
// Motion, Spatial Commit, Light, Surface and CanvasRenderer retain ownership.

import { createEntity } from '../world/Entity.js';
import { registerEntityDefinition } from './ContentRegistry.js';

export const HOIST_A_TAG = 'workshop-hoist-a-moving';
export const HOIST_B_TAG = 'workshop-hoist-b-moving';

function createHoistPart(position, id, spec) {
    return createEntity({
        id,
        type: spec.id,
        position,
        state: 'ON',
        tags: ['inspectable', spec.mechanismTag, ...(spec.tags ?? [])],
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
                        visual: { scale: 1.025, brightness: 0.08, durationMs: 180 },
                        semantic: { meaning: 'mechanism-state-changed' },
                    },
                },
            },
        },
    });
}

const PARTS = [
    { id: 'workshop-hoist-a-carriage', label: 'Workshop Hoist A — Carriage', mechanismTag: HOIST_A_TAG, tags: ['workshop-hoist-a-carrier'], shape: 'rect', width: 92, height: 24, color: '#68747d', depth: 5 },
    { id: 'workshop-hoist-a-wheel', label: 'Workshop Hoist A — Wheel', mechanismTag: HOIST_A_TAG, shape: 'circle', radius: 13, color: '#303940', depth: 6 },
    { id: 'workshop-hoist-a-cable', label: 'Workshop Hoist A — Cable', mechanismTag: HOIST_A_TAG, shape: 'rect', width: 7, height: 50, color: '#49545b', depth: 4 },
    { id: 'workshop-hoist-a-grab', label: 'Workshop Hoist A — Grab', mechanismTag: HOIST_A_TAG, shape: 'rect', width: 52, height: 10, color: '#c39a4a', depth: 6 },
    { id: 'workshop-hoist-b-lift', label: 'Workshop Hoist B — Lift Body', mechanismTag: HOIST_B_TAG, tags: ['workshop-hoist-b-carrier'], shape: 'rect', width: 30, height: 72, color: '#526b78', depth: 5 },
    { id: 'workshop-hoist-b-roller', label: 'Workshop Hoist B — Roller', mechanismTag: HOIST_B_TAG, shape: 'circle', radius: 11, color: '#26343c', depth: 6 },
    { id: 'workshop-hoist-b-arm', label: 'Workshop Hoist B — Transfer Arm', mechanismTag: HOIST_B_TAG, shape: 'rect', width: 52, height: 8, color: '#8aa2aa', depth: 5 },
    { id: 'workshop-hoist-b-grip', label: 'Workshop Hoist B — Grip', mechanismTag: HOIST_B_TAG, shape: 'rect', width: 10, height: 34, color: '#c39a4a', depth: 6 },
];

for (const spec of PARTS) {
    registerEntityDefinition({
        id: spec.id,
        label: spec.label,
        category: 'entity',
        create: (position, id) => createHoistPart(position, id, spec),
    });
}
