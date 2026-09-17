// danceSeed — ZiloDance V1's starting movement vocabulary and its two
// proof choreographies.
//
// Everything in this file is DATA. There is no behaviour here, no branch on
// a move id anywhere in the runtime, and nothing below is privileged over a
// Move an author writes in the editor five minutes from now. That is the
// claim V1 has to make good on, so the two dances at the bottom exist
// specifically to test it: they are deliberately unalike — different
// vocabulary, different tempo, different relationship to World truth, one
// looping and one not — and they are performed by the same compiler and the
// same DancePerformance with no special case between them.
//
// A CONVENTION, NOT A RULE
//
// The seed uses PresentationSystem's two base slots with a consistent
// meaning, because that is what lets whole-body travel and per-limb
// articulation coexist without fighting over one slot:
//
//   ambient    — the performer's ROOT: one translation/rotation shared by
//                EVERY part (addressed as `{ all: true }`, not as a tag —
//                Mark I declares no tag that covers the whole body). This is
//                what a world-travel commit addresses.
//   transient  — per-group ARTICULATION: gait, lean, reach, head. Never
//                committed, because a swinging leg is expression, not a
//                change in where the performer is.
//
// Nothing enforces this. An author may commit a transient slot or express a
// root on transient; the editor will show exactly what they authored. It is
// a convention that happens to make ordinary bodies work.
//
// The part and group names below are not ZiloDance's. They are the tags and
// roles the DrawPlayer Mark I creation already declares in
// src/content/drawplayerMarkI.js, read back out of the live World by
// DancePerformer. ZiloDance names no body part.

import { DanceLibrary } from './DanceLibrary.js';

const G = (name) => ({ group: `drawplayer-mark-i-${name}` });
const ALL = () => ({ all: true });
const R = (role) => ({ role });
const st = (id, atPulses, values, ease = 'easeInOut') => ({ id, atPulses, values, ease });
const ch = (id, target, slot, states) => ({ id, target, slot, states });

// ---------------------------------------------------------------------------
// The Move vocabulary. Small, distinct, and chosen to prove the
// representation is general rather than to look finished:
//   whole-body form ......... Neutral, Settle
//   group articulation ...... Lean, Dip, Bounce
//   named-part addressing ... Head Turn, Reach Right
//   root world travel ....... Step Right, Step Left, Turn, Return
// ---------------------------------------------------------------------------

export const SEED_MOVES = [
    {
        kind: 'zilodance.move',
        id: 'zd-neutral',
        label: 'Neutral',
        performer: 'drawplayer-mark-i',
        durationPulses: 2,
        travel: 'in-place',
        notes: 'Rest. A whole-body breath authored as form only — no translation anywhere, so nothing could reach World even if a commit were added.',
        channels: [
            ch('ch-body', G('attention-body'), 'transient', [
                st('st-0', 0, { scale: 1, brightness: 0.98 }),
                st('st-1', 1, { scale: 1.015, brightness: 1.05 }),
                st('st-2', 2, { scale: 1, brightness: 0.98 }),
            ]),
        ],
        commits: [],
    },
    {
        kind: 'zilodance.move',
        id: 'zd-lean',
        label: 'Lean',
        performer: 'drawplayer-mark-i',
        durationPulses: 2,
        travel: 'in-place',
        notes: 'The body tips and recovers. Expression only: the performer never leaves its authoritative World position.',
        channels: [
            ch('ch-core', G('core-line'), 'transient', [
                st('st-0', 0, { offsetX: 0, rotation: 0 }),
                st('st-1', 1, { offsetX: -9, rotation: -0.1 }),
                st('st-2', 2, { offsetX: 0, rotation: 0 }),
            ]),
            ch('ch-head', G('head-group'), 'transient', [
                st('st-0', 0, { offsetX: 0, rotation: 0 }),
                st('st-1', 1, { offsetX: -14, rotation: -0.16 }),
                st('st-2', 2, { offsetX: 0, rotation: 0 }),
            ]),
            ch('ch-arms', G('arms'), 'transient', [
                st('st-0', 0, { offsetX: 0, rotation: 0 }),
                st('st-1', 1, { offsetX: -6, rotation: 0.09 }),
                st('st-2', 2, { offsetX: 0, rotation: 0 }),
            ]),
        ],
        commits: [],
    },
    {
        kind: 'zilodance.move',
        id: 'zd-step-right',
        label: 'Step Right',
        performer: 'drawplayer-mark-i',
        durationPulses: 2,
        travel: 'world',
        notes: 'Root travel on ambient, gait on transient, one explicit commit where the step lands. The commit is authored data at pulse 2 — it is not implied by the travel intent and not implied by the Move ending.',
        channels: [
            ch('ch-root', ALL(), 'ambient', [
                st('st-0', 0, { offsetX: 0 }),
                st('st-1', 1, { offsetX: 15 }),
                st('st-2', 2, { offsetX: 30 }),
            ]),
            ch('ch-right-leg', G('right-leg'), 'transient', [
                st('st-0', 0, { rotation: 0, offsetX: 0 }),
                st('st-1', 1, { rotation: 0.34, offsetX: 12 }),
                st('st-2', 2, { rotation: 0, offsetX: 0 }),
            ]),
            ch('ch-left-leg', G('left-leg'), 'transient', [
                st('st-0', 0, { rotation: 0, offsetX: 0 }),
                st('st-1', 1, { rotation: -0.18, offsetX: -6 }),
                st('st-2', 2, { rotation: 0, offsetX: 0 }),
            ]),
            ch('ch-arms', G('arms'), 'transient', [
                st('st-0', 0, { rotation: 0 }),
                st('st-1', 1, { rotation: -0.13 }),
                st('st-2', 2, { rotation: 0 }),
            ]),
        ],
        commits: [
            { id: 'cm-land', atPulses: 2, target: ALL(), slot: 'ambient', includeOrientation: false, label: 'step lands' },
        ],
    },
    {
        kind: 'zilodance.move',
        id: 'zd-step-left',
        label: 'Step Left',
        performer: 'drawplayer-mark-i',
        durationPulses: 2,
        travel: 'world',
        notes: 'The mirror of Step Right. Authored entirely as data — no mirroring code exists anywhere.',
        channels: [
            ch('ch-root', ALL(), 'ambient', [
                st('st-0', 0, { offsetX: 0 }),
                st('st-1', 1, { offsetX: -15 }),
                st('st-2', 2, { offsetX: -30 }),
            ]),
            ch('ch-left-leg', G('left-leg'), 'transient', [
                st('st-0', 0, { rotation: 0, offsetX: 0 }),
                st('st-1', 1, { rotation: -0.34, offsetX: -12 }),
                st('st-2', 2, { rotation: 0, offsetX: 0 }),
            ]),
            ch('ch-right-leg', G('right-leg'), 'transient', [
                st('st-0', 0, { rotation: 0, offsetX: 0 }),
                st('st-1', 1, { rotation: 0.18, offsetX: 6 }),
                st('st-2', 2, { rotation: 0, offsetX: 0 }),
            ]),
            ch('ch-arms', G('arms'), 'transient', [
                st('st-0', 0, { rotation: 0 }),
                st('st-1', 1, { rotation: 0.13 }),
                st('st-2', 2, { rotation: 0 }),
            ]),
        ],
        commits: [
            { id: 'cm-land', atPulses: 2, target: ALL(), slot: 'ambient', includeOrientation: false, label: 'step lands' },
        ],
    },
    {
        kind: 'zilodance.move',
        id: 'zd-turn',
        label: 'Turn',
        performer: 'drawplayer-mark-i',
        durationPulses: 2,
        travel: 'world',
        notes: 'A rotation that becomes authoritative World orientation, because its commit sets includeOrientation. The same rotation without that flag would stay purely expressive.',
        channels: [
            ch('ch-root', ALL(), 'ambient', [
                st('st-0', 0, { rotation: 0 }),
                st('st-1', 1, { rotation: 0.26 }),
                st('st-2', 2, { rotation: 0.5 }),
            ]),
            ch('ch-arms', G('arms'), 'transient', [
                st('st-0', 0, { offsetY: 0 }),
                st('st-1', 1, { offsetY: -7 }),
                st('st-2', 2, { offsetY: 0 }),
            ]),
        ],
        commits: [
            { id: 'cm-face', atPulses: 2, target: ALL(), slot: 'ambient', includeOrientation: true, label: 'facing settles' },
        ],
    },
    {
        kind: 'zilodance.move',
        id: 'zd-return',
        label: 'Return',
        performer: 'drawplayer-mark-i',
        durationPulses: 2,
        travel: 'world',
        notes: 'Position and facing come back together under ONE commit, showing that a commit point is a single authored moment carrying whatever that slot expresses.',
        channels: [
            ch('ch-root', ALL(), 'ambient', [
                st('st-0', 0, { offsetX: 0, rotation: 0 }),
                st('st-1', 1, { offsetX: -15, rotation: -0.26 }),
                st('st-2', 2, { offsetX: -30, rotation: -0.5 }),
            ]),
            ch('ch-legs', G('legs'), 'transient', [
                st('st-0', 0, { rotation: 0 }),
                st('st-1', 1, { rotation: -0.22 }),
                st('st-2', 2, { rotation: 0 }),
            ]),
        ],
        commits: [
            { id: 'cm-home', atPulses: 2, target: ALL(), slot: 'ambient', includeOrientation: true, label: 'returns home' },
        ],
    },
    {
        kind: 'zilodance.move',
        id: 'zd-settle',
        label: 'Settle',
        performer: 'drawplayer-mark-i',
        durationPulses: 2,
        holdPulses: 1,
        travel: 'in-place',
        notes: 'Closes a figure and then holds the pose for one pulse. Hold is authored, not a runtime timeout.',
        channels: [
            ch('ch-body', G('attention-body'), 'transient', [
                st('st-0', 0, { scale: 1.02, brightness: 1.08, offsetY: -3 }),
                st('st-1', 1, { scale: 0.995, brightness: 0.96, offsetY: 2 }),
                st('st-2', 2, { scale: 1, brightness: 1, offsetY: 0 }),
            ]),
        ],
        commits: [],
    },
    {
        kind: 'zilodance.move',
        id: 'zd-dip',
        label: 'Dip',
        performer: 'drawplayer-mark-i',
        durationPulses: 2,
        travel: 'in-place',
        channels: [
            ch('ch-upper', G('upper-body'), 'transient', [
                st('st-0', 0, { offsetY: 0 }),
                st('st-1', 1, { offsetY: 17 }),
                st('st-2', 2, { offsetY: 0 }),
            ]),
            ch('ch-legs', G('legs'), 'transient', [
                st('st-0', 0, { offsetY: 0, rotation: 0 }),
                st('st-1', 1, { offsetY: 9, rotation: 0.2 }),
                st('st-2', 2, { offsetY: 0, rotation: 0 }),
            ]),
            ch('ch-feet', G('feet'), 'transient', [
                st('st-0', 0, { offsetY: 0, scale: 1 }),
                st('st-1', 1, { offsetY: 11, scale: 1.05 }),
                st('st-2', 2, { offsetY: 0, scale: 1 }),
            ]),
        ],
        commits: [],
    },
    {
        kind: 'zilodance.move',
        id: 'zd-bounce',
        label: 'Bounce',
        performer: 'drawplayer-mark-i',
        durationPulses: 1,
        travel: 'in-place',
        notes: 'One pulse long and authored on the ambient root slot with NO commit — the whole body visibly moves and World truth never changes. The clearest demonstration of expressive movement that is not World movement.',
        channels: [
            ch('ch-root', ALL(), 'ambient', [
                st('st-0', 0, { offsetY: 0 }, 'easeInOut'),
                st('st-1', 0.5, { offsetY: -13 }, 'easeInOut'),
                st('st-2', 1, { offsetY: 0 }, 'easeInOut'),
            ]),
        ],
        commits: [],
    },
    {
        kind: 'zilodance.move',
        id: 'zd-head-turn',
        label: 'Head Turn',
        performer: 'drawplayer-mark-i',
        durationPulses: 2,
        travel: 'in-place',
        notes: 'Addresses a named part by ROLE rather than a group, proving the two addressing modes share one mechanism.',
        channels: [
            ch('ch-head', R('head'), 'transient', [
                st('st-0', 0, { offsetX: 0, rotation: 0 }),
                st('st-1', 1, { offsetX: 11, rotation: 0.22 }),
                st('st-2', 2, { offsetX: 0, rotation: 0 }),
            ]),
            ch('ch-face', R('face'), 'transient', [
                st('st-0', 0, { offsetX: 0, brightness: 1 }),
                st('st-1', 1, { offsetX: 15, brightness: 1.3 }),
                st('st-2', 2, { offsetX: 0, brightness: 1 }),
            ]),
        ],
        commits: [],
    },
    {
        kind: 'zilodance.move',
        id: 'zd-reach-right',
        label: 'Reach Right',
        performer: 'drawplayer-mark-i',
        durationPulses: 2,
        travel: 'in-place',
        notes: 'An articulated chain authored one named part at a time. No hierarchy exists — each part carries its own authored offset, which is honest about what the DrawPlayer representation actually is.',
        channels: [
            ch('ch-upper', R('right-upper-arm'), 'transient', [
                st('st-0', 0, { offsetX: 0, offsetY: 0, rotation: 0 }),
                st('st-1', 1, { offsetX: 8, offsetY: -10, rotation: -0.62 }),
                st('st-2', 2, { offsetX: 0, offsetY: 0, rotation: 0 }),
            ]),
            ch('ch-lower', R('right-lower-arm'), 'transient', [
                st('st-0', 0, { offsetX: 0, offsetY: 0, rotation: 0 }),
                st('st-1', 1, { offsetX: 24, offsetY: -28, rotation: -0.7 }),
                st('st-2', 2, { offsetX: 0, offsetY: 0, rotation: 0 }),
            ]),
            ch('ch-hand', R('right-hand'), 'transient', [
                st('st-0', 0, { offsetX: 0, offsetY: 0, scale: 1 }),
                st('st-1', 1, { offsetX: 39, offsetY: -41, scale: 1.12 }),
                st('st-2', 2, { offsetX: 0, offsetY: 0, scale: 1 }),
            ]),
        ],
        commits: [],
    },
];

// ---------------------------------------------------------------------------
// PROOF ONE — "First Figure"
//
// The shape asked for: Neutral -> Lean -> Step -> Rotate -> Return -> Settle.
// Strictly sequential, one Move at a time, three commit points at three
// different authored moments. Between the Step's commit and the Turn's
// commit the performer rotates EXPRESSIVELY before that rotation is allowed
// to become World orientation — which is the whole reason commit points are
// separate data from travel intent.
// ---------------------------------------------------------------------------

export const FIRST_FIGURE = {
    kind: 'zilodance.dance',
    id: 'zd-first-figure',
    label: 'First Figure',
    performer: 'drawplayer-mark-i',
    tempo: { pulseMs: 520, pulsesPerBar: 4 },
    loop: false,
    notes: 'Sequential figure. Position commits at pulse 6 and pulse 12; orientation commits at pulse 8 and pulse 12.',
    steps: [
        { id: 'sp-0', moveId: 'zd-neutral', atPulses: 0, label: 'Neutral' },
        { id: 'sp-1', moveId: 'zd-lean', atPulses: 2, label: 'Lean' },
        { id: 'sp-2', moveId: 'zd-step-right', atPulses: 4, label: 'Step' },
        { id: 'sp-3', moveId: 'zd-turn', atPulses: 6, label: 'Rotate' },
        { id: 'sp-4', moveId: 'zd-return', atPulses: 8, label: 'Return' },
        { id: 'sp-5', moveId: 'zd-settle', atPulses: 10, label: 'Settle' },
    ],
};

// ---------------------------------------------------------------------------
// PROOF TWO — "Mechanical Pulse"
//
// Deliberately unlike the first in every dimension the representation is
// supposed to be general across:
//
//   tempo ......... faster, and in three, not four
//   structure ..... overlapping, not strictly sequential — Bounce runs on the
//                   ambient root while Head Turn and Reach run on transient
//                   articulation at the SAME pulses. Compatible composition,
//                   expressed purely as two steps sharing a start pulse.
//   World ......... almost none. Bounce moves the entire body and commits
//                   nothing; only the single Turn near the end reaches World.
//   playback ...... loops.
//
// It requires no runtime code that First Figure did not already need. If it
// ever did, the abstraction would not be ready.
// ---------------------------------------------------------------------------

export const MECHANICAL_PULSE = {
    kind: 'zilodance.dance',
    id: 'zd-mechanical-pulse',
    label: 'Mechanical Pulse',
    performer: 'drawplayer-mark-i',
    tempo: { pulseMs: 330, pulsesPerBar: 3 },
    loop: true,
    notes: 'Overlapping, looping, almost entirely expressive. One commit in the whole dance.',
    steps: [
        { id: 'sp-0', moveId: 'zd-bounce', atPulses: 0, label: 'Pulse' },
        { id: 'sp-1', moveId: 'zd-bounce', atPulses: 1, label: 'Pulse' },
        { id: 'sp-2', moveId: 'zd-head-turn', atPulses: 1, label: 'Look' },
        { id: 'sp-3', moveId: 'zd-bounce', atPulses: 2, label: 'Pulse' },
        { id: 'sp-4', moveId: 'zd-bounce', atPulses: 3, label: 'Pulse' },
        { id: 'sp-5', moveId: 'zd-reach-right', atPulses: 3, label: 'Reach' },
        { id: 'sp-6', moveId: 'zd-bounce', atPulses: 4, label: 'Pulse' },
        { id: 'sp-7', moveId: 'zd-dip', atPulses: 5, label: 'Dip' },
        { id: 'sp-8', moveId: 'zd-turn', atPulses: 7, label: 'Face Away' },
        { id: 'sp-9', moveId: 'zd-settle', atPulses: 9, label: 'Hold' },
    ],
};

export const SEED_DANCES = [FIRST_FIGURE, MECHANICAL_PULSE];

/** A fresh library holding V1's starting vocabulary. Nothing here is privileged over an authored Move. */
export function createSeedLibrary() {
    const library = new DanceLibrary();
    for (const move of SEED_MOVES) library.putMove(move);
    for (const dance of SEED_DANCES) library.putDance(dance);
    return library;
}
