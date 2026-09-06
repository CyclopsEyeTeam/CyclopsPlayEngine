// Installed Beam → Machine Consequence v1 — ordinary workshop geometry.
//
// These definitions describe a small calibration press and access barrier.
// They know nothing about installation, requirements, capability, power,
// DrawPlayer or the alignment beam. Scene supplies explicit causes; Motion,
// Spatial Commit, Light, Surface, Reflection and Particles retain ownership.

import { createEntity } from '../world/Entity.js';
import { registerEntityDefinition } from './ContentRegistry.js';

export const BEAM_MACHINE_PART_TAG = 'installed-beam-machine-part';
export const BEAM_MACHINE_ACTUATOR_TAG = 'installed-beam-machine-actuator';
export const BEAM_MACHINE_BARRIER_TAG = 'installed-beam-machine-barrier';

function createPart(position, id, spec) {
    return createEntity({
        id,
        type: spec.id,
        position,
        state: 'ON',
        tags: ['inspectable', BEAM_MACHINE_PART_TAG, ...(spec.tags ?? [])],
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
                        visual: { scale: 1.025, brightness: 1.08, durationMs: 180 },
                        semantic: { meaning: 'workshop-machine-part-state-changed' },
                    },
                },
            },
        },
    });
}

const PARTS = [
    { id: 'beam-machine-base', label: 'Beam Machine — Base', shape: 'rect', width: 132, height: 16, color: '#3f4d52', depth: 2 },
    { id: 'beam-machine-post', label: 'Beam Machine — Frame Post', shape: 'rect', width: 12, height: 92, color: '#64747a', depth: 4 },
    { id: 'beam-machine-lintel', label: 'Beam Machine — Lintel', shape: 'rect', width: 112, height: 12, color: '#809095', depth: 5 },
    { id: 'beam-machine-rotor', label: 'Beam Machine — Drive Rotor', shape: 'circle', radius: 15, color: '#a18b59', depth: 7 },
    { id: 'beam-machine-ram', label: 'Beam Machine — Calibration Ram', tags: [BEAM_MACHINE_ACTUATOR_TAG], shape: 'rect', width: 18, height: 42, color: '#b7a46d', depth: 7 },
    { id: 'beam-machine-conduit', label: 'Beam Machine — Beam Conduit', shape: 'rect', width: 112, height: 7, color: '#4b6267', depth: 3 },
    { id: 'beam-machine-status', label: 'Beam Machine — Status Lens', shape: 'circle', radius: 6, color: { base: 'cyan', influence: { coolness: 0.1, saturation: -0.3, lightness: -0.04 } }, depth: 8 },
    { id: 'beam-machine-barrier-post', label: 'Beam Machine — Barrier Post', shape: 'rect', width: 11, height: 134, color: '#5c6b70', depth: 4 },
    { id: 'beam-machine-barrier-cap', label: 'Beam Machine — Barrier Cap', shape: 'rect', width: 106, height: 11, color: '#7b898e', depth: 5 },
    { id: 'beam-machine-barrier-shutter', label: 'Beam Machine — Moving Barrier', tags: [BEAM_MACHINE_BARRIER_TAG], shape: 'rect', width: 78, height: 16, color: '#536267', depth: 6 },
    { id: 'beam-machine-barrier-window', label: 'Beam Machine — Barrier Window', tags: [BEAM_MACHINE_BARRIER_TAG], shape: 'rect', width: 58, height: 7, color: '#a3b2b4', depth: 7 },
];

for (const spec of PARTS) {
    registerEntityDefinition({
        id: spec.id,
        label: spec.label,
        category: 'entity',
        create: (position, id) => createPart(position, id, spec),
    });
}
