# ZiloDance V1 — the first Cyclops language for authored movement

Branch `zilodance-v1`, from `aab234e` (Orientation Generality v1). Not
committed or tagged; this note exists so the milestone can be folded into
`CYCLOPS-HANDOFF.md` and the capability matrix when it is.

## What ZiloDance is

The choreography **authoring** system. It constructs, inspects, edits,
combines, saves and replays movement as reusable data. It does not own the
character, does not animate anything itself, and adds no runtime that the
Play Engine did not already have.

The goal was never "make a character dance". A hand-authored dance already
existed before this milestone: `src/content/drawplayerMarkI.js` contains six
literal MotionClips plus a Scene binding listing which tag gets which clip,
and adding "dip" meant writing more clips and more bindings by hand. The
capability matrix already recorded that pressure as *"multi-part pose
authoring, action-timed semantic beats… remain observed pressures."*
ZiloDance is the answer to that recorded pressure: a vocabulary an author
composes in, rather than one more individual hard-coded animation.

## Ownership boundary

| Owner | Responsibility |
| --- | --- |
| **ZiloDance** | Move and Dance definitions, part channels, sequencing, authored time, the editor, save/reload |
| **Cyclops Motion** | still the clip format and the sampler — ZiloDance *emits* MotionClips and never samples one itself |
| **Presentation** | motion slots, live playheads, all live expressive state |
| **Spatial Commit** | the only path from expression to authoritative World truth |
| **Play Engine / World** | spatial truth, interaction truth, collision and availability |
| **DrawPlayer / ZiloPlayer** | performance |
| **Sound systems** | sound and music truth — unreferenced in V1 |

Nothing in `src/dance/` writes `entity.position`, `entity.orientation`, or a
Presentation slot's internals. There is no second sampler, no second
playback path, no skeleton, no hierarchy, no parenting and no parallel
position system.

## Data model

A **Move** is the smallest reusable unit of authored movement.

```js
{
  kind: 'zilodance.move', id, label, performer,
  durationPulses, holdPulses,
  travel: 'in-place' | 'world',        // authored INTENT only
  channels: [{
    target: { all } | { group } | { role } | { entityId },
    slot: 'ambient' | 'transient',
    states: [{ atPulses, values: { offsetX, rotation, … }, ease }],
  }],
  commits: [{ atPulses, target, slot, includeOrientation, label }],
}
```

A **state is a pose of a whole channel at one moment**, not one property's
keyframe. Every property the channel mentions anywhere receives a keyframe at
every state: a state that does not restate a property carries the previous
authored value forward, and a property not yet authored sits at its rest
value. That is what separates multi-part pose authoring from hand-writing
tracks again.

`values` keys are generic Presentation property paths — the same vocabulary
`PresentationState.computeState()` already combines. ZiloDance invents no
property.

A **Dance** arranges Moves:

```js
{
  kind: 'zilodance.dance', id, label, performer,
  tempo: { pulseMs, pulsesPerBar },
  loop,
  steps: [{ moveId, atPulses, label }],
}
```

Every step carries its own start pulse. Sequencing is two steps at different
pulses; simultaneity is two steps at the same pulse. One authored field
expresses both, so composition needs no second mechanism.

## Travel intent and commit points are separate authored facts

`travel` says what the author meant. `commits` says where that becomes World
truth, explicitly, as data. A Move boundary is **not** a World boundary:
`travel: 'world'` never implies a commit, and a Dance can contain

```
step → commit → rotate expressively → step → commit → settle
```

because each commit is its own authored moment. A `world` Move with no
commits is structurally valid — an intent that has not yet been given a
commit point — and inspection reports exactly that rather than inventing one.

## Authored time

Choreography is authored in **pulses**, a tempo-free beat unit. A tempo
(`pulseMs`, `pulsesPerBar`) resolves pulses to milliseconds exactly once, at
compile time. Re-resolving the same authored Move against a different tempo
produces a different MotionClip and identical choreography. When a Sound
Engine later supplies a real BPM it supplies a tempo, and nothing authored
changes. V1 references no sound system, has no beat detection, no tempo map
and no sync.

## Execution path

```
authored Move  ──compileMove──▶  ordinary MotionClips + commit requests
authored Dance ──compileDance─▶  one flat, sorted CUE LIST
                                        │
                DancePerformance dispatches cues
                       │                        │
      presentationSystem.playMotion    spatialCommitSystem.commitPresented*
                       │                        │
              expression in a slot        authoritative World truth
```

The compiler is pure: no World, no clock, no playhead. Compile the same Move
twice and the output is byte-identical. The runtime is a dumb cue
dispatcher — every difference between two dances lives in their cue lists.

## Slot convention (a convention, not a rule)

- **ambient** — the performer root: one translation/rotation shared by every
  part, addressed as `{ all: true }`. This is what a world-travel commit
  addresses.
- **transient** — per-group articulation: gait, lean, reach, head. Not
  committed, because a swinging leg is expression, not relocation.

`{ all: true }` exists because DrawPlayer Mark I declares no tag covering the
whole body — `attention-body` is 16 of 18 parts, excluding head and face — and
root travel has to mean all of it. The performer profile already defines what
"every part" means, so the target addresses that rather than guessing a tag.
Nothing enforces the convention; the editor shows exactly what was authored.

## The performer

ZiloDance reads ordinary World entities. A profile names which component
carries the role (`drawplayer`) and which tag prefix marks the group
vocabulary (`drawplayer-mark-i-`). Roles and groups come from what the
creation already declares. Nothing in `src/dance/` knows what a leg is.

## Persistence

The save format **is** the authored document (`DanceLibrary.toDocument()`).
No export step, no second schema, so a reloaded library is comparable to the
saved one byte for byte. Generated ids are positional, never random, for the
same reason. A playhead, transport state, compiled clip, cue list, resolved
performer or committed position is never in the document.

STOP restores the World baseline captured at PLAY, clears exactly the slots
this performance started, and returns the playhead to zero. Authored data is
untouched because STOP never wrote to it.

## Scrub determinism

Seeking to `t` restores the baseline and replays every cue up to `t`,
back-dating each clip so the presented frame and the committed World truth
both match live playback at the same `t`. Seeking to the same `t` twice
produces identical World truth and an identical presented frame.

## Proof

Two dances, same compiler, same runtime, data only.

- **First Figure** — Neutral → Lean → Step → Rotate → Return → Settle.
  Sequential, 520ms pulse in four, three commit points at three different
  authored moments. Between the step's commit and the turn's commit the
  performer rotates expressively before that rotation is allowed to become
  World orientation.
- **Mechanical Pulse** — 330ms pulse in three, looping, overlapping (Bounce
  runs on the ambient root while Head Turn and Reach run on transient
  articulation at the same pulses), and almost entirely expressive: one
  commit in the whole dance.

The validation suite asserts directly that neither `DanceCompiler.js` nor
`DancePerformance.js` names a single Move or Dance id.

## Validation at preservation

Real browser, run by the author before preservation.

- **ZiloDance focused suite (`validation/zilodance-v1.html`): 111 / 111,
  zero failures.** This is what ZiloDance was preserved on.
- **Complete automated validation (`validation/all.html`): 2723 checks,
  3 failures.**

**The complete repository gate is NOT green, and this milestone does not
claim it is.** Three failures were outstanding at preservation, all outside
the ZiloDance domain. They are recorded here rather than worked around,
because the alternative — editing unrelated systems or relaxing their
assertions to obtain a green number — would corrupt exactly the evidence a
gate exists to provide.

| Suite | Failure | Domain |
| --- | --- | --- |
| `perceptable-showcase-v0.html` | 1 render-legibility failure | Presentation / readability |
| `reflection-v0.html` | 1 reflection/occlusion failure | Reflection / Surface |
| `ziloplayer-integration.html` | timed out after 30000ms | ZiloPlayer integration / runner deadline |

None of the three imports, references or exercises anything under
`src/dance/`, and all three predate this branch: they are reachable from
`aab234e` with every ZiloDance file removed. ZiloDance's own changes to the
gate are one line registering its suite in `validation/all.js` and a cache
token in `validation/all.html`; no existing suite was added to, removed,
reordered or weakened.

These three are inherited work for whichever creation next touches
Presentation readability, Reflection, and the ZiloPlayer gate's runner
deadline. They are not ZiloDance's to fix and were deliberately left alone.

## Not built, deliberately

Blending and a layer stack; facing-relative travel (Return re-authors its own
counter-rotation rather than stepping "backwards" relative to a turned
facing); hierarchy, sockets, parenting and inverse kinematics; a curve
editor; mirroring; nested or parameterised Moves; conflict arbitration
(collisions are reported, last cue wins, exactly as PresentationSystem
documents); per-step tempo; any Sound Engine coupling.

## Files

New: `dance.html`, `dance-style.css`, `src/dance/{DanceTime,DanceDefinition,
DancePerformer,DanceCompiler,DancePerformance,DanceLibrary,DanceStorage,
danceSeed,main}.js`, `src/dance/ui/{DanceStage,DanceTimeline,DancePanels}.js`,
`validation/zilodance-v1.{html,js}`, this note.

Modified: `validation/all.js` (one line registering the suite) and
`validation/all.html` (cache token).
