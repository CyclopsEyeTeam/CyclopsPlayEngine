// Workshop Process v1 — ordinary calibration-station geometry only.
//
// These parts have no knowledge of cargo, processing, completion or state
// transitions. Their shared authored tag lets Scene address the reusable
// mechanism while Motion, Spatial Commit and the renderer retain ownership.

import { createEntity } from '../world/Entity.js';
import { registerEntityDefinition } from './ContentRegistry.js';

export const CALIBRATION_MECHANISM_TAG = 'workshop-calibration-mechanism';

function createCalibrationPart(position, id, spec) {
    return createEntity({
        id,
        type: spec.id,
        position,
        state: 'ON',
        tags: ['inspectable', CALIBRATION_MECHANISM_TAG],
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
                        visual: { scale: 1.025, brightness: 1.08, durationMs: 160 },
                        semantic: { meaning: 'calibration-mechanism-state-changed' },
                    },
                },
            },
        },
    });
}

const PARTS = [
    { id: 'workshop-calibration-carriage', label: 'Calibration Scanner — Carriage', shape: 'rect', width: 42, height: 18, color: '#556670', depth: 5 },
    { id: 'workshop-calibration-wheel', label: 'Calibration Scanner — Wheel', shape: 'circle', radius: 9, color: '#26343c', depth: 6 },
    { id: 'workshop-calibration-probe', label: 'Calibration Scanner — Probe', shape: 'rect', width: 7, height: 48, color: '#87979e', depth: 5 },
    { id: 'workshop-calibration-lens', label: 'Calibration Scanner — Lens', shape: 'circle', radius: 11, color: { base: 'cyan', influence: { saturation: -0.32, lightness: -0.06 } }, depth: 7 },
];

for (const spec of PARTS) {
    registerEntityDefinition({
        id: spec.id,
        label: spec.label,
        category: 'entity',
        create: (position, id) => createCalibrationPart(position, id, spec),
    });
}
