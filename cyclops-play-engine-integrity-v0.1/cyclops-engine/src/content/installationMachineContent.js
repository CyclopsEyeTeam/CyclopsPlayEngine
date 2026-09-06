// Processed Cargo Installation / Machine Activation v1 — ordinary geometry.
//
// These definitions describe only a destination controller and its workshop
// access barrier. They do not know what cargo is, whether anything is
// installed, or why the barrier moves. Scene conducts authored causes while
// Motion, Manaic, Light, Surface, Reflection and Particles retain ownership.

import { createEntity } from '../world/Entity.js';
import { registerEntityDefinition } from './ContentRegistry.js';

export const INSTALLATION_MACHINE_TAG = 'processed-cargo-destination-machine';
export const INSTALLATION_ACTUATOR_TAG = 'processed-cargo-machine-actuator';
export const INSTALLATION_GATE_TAG = 'processed-cargo-machine-gate';

function createMachinePart(position, id, spec) {
    return createEntity({
        id,
        type: spec.id,
        position,
        state: 'ON',
        tags: ['inspectable', INSTALLATION_MACHINE_TAG, ...(spec.tags ?? [])],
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
                        semantic: { meaning: 'processed-cargo-machine-part-state-changed' },
                    },
                },
            },
        },
    });
}

const PARTS = [
    { id: 'installation-machine-base', label: 'Installation Machine — Base', shape: 'rect', width: 132, height: 18, color: '#46545a', depth: 2 },
    { id: 'installation-machine-post', label: 'Installation Machine — Frame Post', shape: 'rect', width: 12, height: 94, color: '#718087', depth: 5 },
    { id: 'installation-machine-lintel', label: 'Installation Machine — Lintel', shape: 'rect', width: 126, height: 12, color: '#88979c', depth: 5 },
    { id: 'installation-machine-dock', label: 'Installation Machine — Docking Collar', shape: 'circle', radius: 28, color: '#26383d', depth: 1 },
    { id: 'installation-machine-rotor', label: 'Installation Machine — Drive Rotor', tags: [INSTALLATION_ACTUATOR_TAG], shape: 'circle', radius: 15, color: '#a18b59', depth: 7 },
    { id: 'installation-machine-actuator', label: 'Installation Machine — Actuator', tags: [INSTALLATION_ACTUATOR_TAG], shape: 'rect', width: 30, height: 12, color: '#b6a36f', depth: 7 },
    { id: 'installation-machine-status', label: 'Installation Machine — Status Lens', shape: 'circle', radius: 7, color: { base: 'cyan', influence: { coolness: 0.08, saturation: -0.35, lightness: -0.04 } }, depth: 8 },
    { id: 'installation-machine-conduit', label: 'Installation Machine — Gate Conduit', shape: 'rect', width: 106, height: 7, color: '#52676a', depth: 3 },
    { id: 'installation-gate-post', label: 'Installation Machine — Gate Post', shape: 'rect', width: 12, height: 138, color: '#65747a', depth: 4 },
    { id: 'installation-gate-cap', label: 'Installation Machine — Gate Cap', shape: 'rect', width: 130, height: 12, color: '#849399', depth: 5 },
    { id: 'installation-gate-shutter', label: 'Installation Machine — Moving Gate Shutter', tags: [INSTALLATION_GATE_TAG], shape: 'rect', width: 94, height: 17, color: '#59686d', depth: 6 },
    { id: 'installation-gate-window', label: 'Installation Machine — Gate Window', tags: [INSTALLATION_GATE_TAG], shape: 'rect', width: 68, height: 7, color: '#a9b6b8', depth: 7 },
];

for (const spec of PARTS) {
    registerEntityDefinition({
        id: spec.id,
        label: spec.label,
        category: 'entity',
        create: (position, id) => createMachinePart(position, id, spec),
    });
}
