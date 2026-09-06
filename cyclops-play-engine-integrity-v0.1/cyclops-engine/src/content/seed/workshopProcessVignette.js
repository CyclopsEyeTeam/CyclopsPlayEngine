// Ordinary Workshop Process v1.
//
// Extends the proven two-hoist workshop with one reusable calibration scanner.
// The same cargo is delivered to the existing destination bed, scanned, and
// given a restrained held Presentation result for the remainder of PLAY.
// Scene conducts; existing domain owners perform. No process runtime exists.

import {
    createWorkshopHoistMapData,
    WORKSHOP_CARGO_ID,
    WORKSHOP_DESTINATION_POSITION,
} from './workshopHoistVignette.js?v=workshop-hoist-v1-1';
import { CARGO_HANDOFF_PART_TAG } from '../cargoHandoffContent.js';
import { CALIBRATION_MECHANISM_TAG } from '../workshopProcessContent.js';

export const WORKSHOP_PROCESS_SCENE_ID = 'workshop-process-v1';
export const CALIBRATION_SCANNER_ID = 'workshop-calibration-scanner';
export const CALIBRATION_SCANNER_DEFINITION_ID = 'workshop-calibration-scanner-v1';
export const CALIBRATION_LIGHT_ID = 'workshop-calibration-light';
export const CALIBRATION_BED_ID = 'workshop-destination--surface';

export const PROCESS_BEGIN_EVENT = 'workshop.process.begin';
export const PROCESS_APPLY_EVENT = 'workshop.process.apply';
export const PROCESS_INTERRUPT_EVENT = 'workshop.process.interrupt';
export const PROCESS_COMPLETE_EVENT = 'workshop.process.complete';
export const PROCESS_RELEASE_EVENT = 'workshop.process.release';

export const CALIBRATION_ENGAGE_CLIP = 'workshop-calibration-engage';
export const CALIBRATION_SCAN_CLIP = 'workshop-calibration-scan';
export const CALIBRATION_RETURN_CLIP = 'workshop-calibration-return';
export const CALIBRATION_NEUTRAL_CLIP = 'workshop-calibration-neutral';
export const CARGO_CALIBRATED_CLIP = 'workshop-cargo-calibrated';

export const CALIBRATION_SCANNER_START = Object.freeze({ x: 350, y: 355 });
export const CALIBRATION_ENGAGE_TRAVEL = 20;
export const CALIBRATION_SCAN_TRAVEL = 140;

const SCANNER_CHILDREN = Object.freeze([
    { key: 'carriage', definition: 'workshop-calibration-carriage', offset: { x: 0, y: 0 }, initialState: 'ON' },
    { key: 'wheel-left', definition: 'workshop-calibration-wheel', offset: { x: -13, y: -12 }, initialState: 'ON' },
    { key: 'wheel-right', definition: 'workshop-calibration-wheel', offset: { x: 13, y: -12 }, initialState: 'ON' },
    { key: 'probe', definition: 'workshop-calibration-probe', offset: { x: 0, y: 31 }, initialState: 'ON' },
    { key: 'lens', definition: 'workshop-calibration-lens', offset: { x: 0, y: 59 }, initialState: 'ON' },
]);

const k = (t, value) => ({ t, value, ease: 'easeInOut' });
const track = (property, keyframes) => ({ property, keyframes });
const PROCESS_MOTION_CLIPS = Object.freeze([
    {
        id: CALIBRATION_ENGAGE_CLIP, label: 'Calibration Scanner — Engage', duration: 520, loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(520, CALIBRATION_ENGAGE_TRAVEL)]),
            track('brightness', [k(0, 1), k(260, 1.16), k(520, 1)]),
        ],
    },
    {
        id: CALIBRATION_SCAN_CLIP, label: 'Calibration Scanner — Scan', duration: 1800, loop: false,
        tracks: [
            track('offsetX', [k(0, 0), k(420, 32), k(900, 70), k(1380, 108), k(1800, CALIBRATION_SCAN_TRAVEL)]),
            track('offsetY', [k(0, 0), k(450, 4), k(900, 0), k(1350, -4), k(1800, 0)]),
            track('brightness', [k(0, 1), k(320, 1.12), k(900, 1.04), k(1480, 1.14), k(1800, 1)]),
        ],
    },
    {
        id: CALIBRATION_RETURN_CLIP, label: 'Calibration Scanner — Return', duration: 1000, loop: false,
        tracks: [track('offsetX', [k(0, 0), k(1000, -(CALIBRATION_ENGAGE_TRAVEL + CALIBRATION_SCAN_TRAVEL))])],
    },
    {
        id: CALIBRATION_NEUTRAL_CLIP, label: 'Calibration Scanner — Neutral', duration: 1, loop: false,
        tracks: [track('offsetX', [k(0, 0), k(1, 0)])],
    },
    {
        id: CARGO_CALIBRATED_CLIP, label: 'Cargo — Calibrated Response', duration: 720, loop: false,
        tracks: [
            track('brightness', [k(0, 1), k(330, 1.46), k(720, 1.14)]),
            track('scale', [k(0, 1), k(330, 1.055), k(720, 1.018)]),
            track('colorInfluence.coolness', [k(0, 0), k(330, 0.48), k(720, 0.16)]),
            track('colorInfluence.lightness', [k(0, 0), k(330, 0.18), k(720, 0.045)]),
            track('colorInfluence.saturation', [k(0, 0), k(330, 0.08), k(720, 0.025)]),
        ],
    },
]);

const scannerEntities = () => SCANNER_CHILDREN.map((child) => ({
    definition: child.definition,
    id: `${CALIBRATION_SCANNER_ID}--${child.key}`,
    position: {
        x: CALIBRATION_SCANNER_START.x + child.offset.x,
        y: CALIBRATION_SCANNER_START.y + child.offset.y,
    },
    initialState: child.initialState,
}));

const scannerDefinition = () => ({
    id: CALIBRATION_SCANNER_DEFINITION_ID,
    label: 'Workshop Calibration Scanner',
    children: structuredClone(SCANNER_CHILDREN),
});

const scannerInstance = () => ({
    id: CALIBRATION_SCANNER_ID,
    definitionId: CALIBRATION_SCANNER_DEFINITION_ID,
    anchor: { ...CALIBRATION_SCANNER_START },
    childIds: SCANNER_CHILDREN.map((child) => `${CALIBRATION_SCANNER_ID}--${child.key}`),
});

const move = (targetTag, motionClip, { hold = true, resume = true } = {}) => ({
    system: 'motion', targetTag, motionClip, slot: 'ambient', hold, resume,
});
const commit = () => ({
    system: 'spatial', effect: 'commit-motion-translation',
    targetTag: CALIBRATION_MECHANISM_TAG, slot: 'ambient',
});
const impulse = (magnitude) => ({
    system: 'manaic', effect: 'workshop-calibration-v1',
    positionEntity: `${WORKSHOP_CARGO_ID}--core`,
    params: { magnitude, direction: { x: 1, y: 0 } },
});

function processBindings() {
    return [
        {
            event: PROCESS_BEGIN_EVENT, cooldownMs: 0,
            responses: [move(CALIBRATION_MECHANISM_TAG, CALIBRATION_ENGAGE_CLIP), impulse(0.38)],
        },
        {
            event: PROCESS_APPLY_EVENT, cooldownMs: 0,
            responses: [commit(), move(CALIBRATION_MECHANISM_TAG, CALIBRATION_SCAN_CLIP), impulse(0.68)],
        },
        {
            event: PROCESS_INTERRUPT_EVENT, cooldownMs: 0,
            responses: [commit()],
        },
        {
            event: PROCESS_COMPLETE_EVENT, cooldownMs: 0,
            responses: [
                commit(),
                move(CARGO_HANDOFF_PART_TAG, CARGO_CALIBRATED_CLIP, { hold: true, resume: false }),
                move(CALIBRATION_MECHANISM_TAG, CALIBRATION_RETURN_CLIP, { hold: true, resume: false }),
                impulse(0.82),
            ],
        },
        {
            event: PROCESS_RELEASE_EVENT, cooldownMs: 0,
            responses: [
                commit(),
                move(CALIBRATION_MECHANISM_TAG, CALIBRATION_NEUTRAL_CLIP, { hold: true, resume: false }),
                impulse(0.34),
            ],
        },
    ];
}

export function createWorkshopProcessMapData() {
    const map = createWorkshopHoistMapData();
    map.sceneId = WORKSHOP_PROCESS_SCENE_ID;
    map.sceneDefinition = {
        ...map.sceneDefinition,
        id: WORKSHOP_PROCESS_SCENE_ID,
        label: 'Ordinary Workshop Process v1 — Cargo Calibration',
        map: WORKSHOP_PROCESS_SCENE_ID,
        bindings: [...map.sceneDefinition.bindings, ...processBindings()],
    };

    const destinationBed = map.entities.find((entry) => entry.id === CALIBRATION_BED_ID);
    destinationBed.params.manaicSurfaceResponse = {
        ...destinationBed.params.manaicSurfaceResponse,
        id: `${CALIBRATION_BED_ID}:calibration-v1`,
        enabled: true,
        kinds: ['workshop-handoff', 'workshop-calibration'],
        peakContribution: 0.12,
        durationMs: 620,
    };

    map.entities.push(
        {
            definition: 'surface-polished-metal', id: 'workshop-calibration-rail',
            position: { x: WORKSHOP_DESTINATION_POSITION.x, y: 326 }, initialState: 'ON',
            params: {
                definitionId: 'polished-metal', width: 250, height: 14,
                reflectivity: 0.2, roughness: 0.72, reflectionOpacity: null,
                distortionAmplitude: null, imageReflection: false,
                planarReflection: false, depth: 2,
                manaicSurfaceResponse: {
                    id: 'workshop-calibration-rail:calibration-v1', enabled: false,
                    kinds: ['workshop-calibration'], property: 'reflectivity',
                    peakContribution: 0.1, durationMs: 620,
                },
            },
        },
        {
            definition: 'light', id: CALIBRATION_LIGHT_ID,
            position: { x: WORKSHOP_DESTINATION_POSITION.x, y: 374 }, initialState: 'ON',
            params: {
                lightType: 'point',
                colorInfluence: { coolness: 0.08, lightness: 0.015, saturation: -0.035 },
                intensity: 0.09, range: 118, depthReach: null, flicker: false,
                manaicLightResponse: {
                    id: `${CALIBRATION_LIGHT_ID}:calibration-v1`, enabled: true,
                    kinds: ['workshop-calibration'], intensityScale: 0.86,
                    durationMs: 520,
                    colorInfluence: { coolness: 0.24, lightness: 0.07, saturation: -0.02 },
                },
            },
        },
        ...scannerEntities(),
    );

    map.compoundDefinitions.push(scannerDefinition());
    map.compounds.push(scannerInstance());
    map.motionClips.push(...structuredClone(PROCESS_MOTION_CLIPS));
    map.particleDefinitions.push({
        id: 'workshop-calibration-sparks', label: 'Calibration — restrained trace sparks',
        space: 'world', shape: 'point', shapeSize: { width: 0, height: 0 },
        screenArea: { x: 0, y: 0, width: 1, height: 0.05 },
        emission: { mode: 'burst', rate: 10, burstCount: 4 }, previewSeed: null,
        maxParticles: 4, lifetimeMs: [160, 300], speed: [18, 42], angleDeg: [-110, -70],
        size: [1, 1.8], gravity: { x: 0, y: 42 }, visualDepth: 3, depthJitter: 0,
        color: { base: 'cyan', influence: { saturation: -0.28, lightness: 0.05 } },
        opacityStops: [{ t: 0, value: 0.62 }, { t: 1, value: 0 }],
        scaleStops: [{ t: 0, value: 1 }, { t: 1, value: 0.45 }],
        emissive: true, blend: 'additive', renderShape: 'circle', assetId: null,
    });
    map.manaicDefinition.impulseProfiles.push({
        id: 'workshop-calibration-v1', kind: 'workshop-calibration',
        magnitudeScale: 1, radius: 112, deliveryMode: 'instant',
    });
    map.manaicDefinition.particleResponses.push({
        id: 'workshop-calibration-particles-v1', kind: 'workshop-calibration',
        definitionId: 'workshop-calibration-sparks', speedScale: 0.1, enabled: true,
    });
    return map;
}

export const getCalibrationScannerPartIds = () =>
    SCANNER_CHILDREN.map((child) => `${CALIBRATION_SCANNER_ID}--${child.key}`);
