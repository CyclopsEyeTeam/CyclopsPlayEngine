# Changelog

## Engine capability — 2026-10-01

### Added — World-Timed Resolution (R3) v1

- Earned by game creation. A five-game run (Lantern Keeper, Tilt Marble,
  Dodge Dojo, top-down Artillery, Aquarium Keeper) recorded R1–R4 and P1.
  R3 recurred in three independent findings: scheduled (Dodge Dojo),
  movement-reached (Artillery) and recurring closed-loop (Aquarium Keeper).
  The creation reports, findings review, review brief, proposal (Revision 2)
  and gated plan are preserved as written.
- Added `src/world-moment/WorldMomentDefinition.js` (authored definitions and
  their single set of structural rules) and
  `src/world-moment/WorldMomentResolver.js`, the final phase of each simulation
  step. Ownership: the moment source owns WHEN; World Resolution owns WHAT IS
  TRUE NOW; existing authoritative effects own WHAT CHANGES; Observation
  records THAT IT HAPPENED, once, after the consequences.
- Routes: a scheduled moment (`after`); an opted-in autonomous body's Movement
  `ARRIVED` or `BLOCKED` (`on`); and a consequence arming a later scheduled
  moment, which gives closed-loop recurrence by composition. Gate C needed no
  engine code for recurrence.
- `MovementSystem` records ARRIVED/BLOCKED only for bodies with
  `movement.announcesOutcome === true` and owns no consequence. Ordinary
  Movement is byte-identical to the frozen golden reference
  (`validation/r3-movement-reference.golden.json`).
- MapData gains optional `worldMomentDefinitions` (absent when empty, so legacy
  maps keep their byte shape). Pending moments never serialize. STOP ends
  every pending moment without consequence. Pending moments bind to runtime
  entity instances, so reused ids never inherit them.
  `AuthoringReferenceValidator` gains five R3 codes.
- Accepted V1 boundaries: pending limit 32; triggers `time | ARRIVED |
  BLOCKED`; outcomes `met | unmet`; one `world.moment.resolved` Observation;
  read-only diagnostics; no public cancellation; existing range semantics; the
  P1 usage boundary is validation-only; `dueSimTime` is non-authoritative.
- Not provided: R1, R2, R4, P1, AI, physics, general scheduling, public
  cancellation, predicates/scripting, autonomous destination selection,
  general spawning promotion. Gate D reproduced the original R1/R2/R4/P1
  failure shapes with R3 active; all still fail as required.
- Validation: Gate A 24/24, Gate B 15/15, Gate C 11/11, Gate D 16/16. The
  complete 68-page battery runs 2996 checks; its only failure is the
  PRE-EXISTING `ziloplayer-integration` aggregate timeout. Known risks and V1
  limits are recorded in `CYCLOPS-HANDOFF.md`.

## Creation audit — 2026-09-21

### Added — Service-Result Handoff / Reuse v1

- Added one ordinary Rotary Service Coupler at Machine A. It begins at
  `(720,190)` with World orientation `0`; Machine A rotates that same entity to
  `π/2`, and Spatial Commit makes the physical result authoritative. No
  processed-item, quality, crafting, workflow or completion state exists.
- Mark III explicitly acquires the qualified coupler through the existing
  right-hand translation-follow relationship, carries it from A to B, commits
  arrival at `(720,350)` and releases it. Translation follow changes position
  only, so the coupler's authoritative `π/2` orientation survives transport.
- Machine B requires the conjunction of current coupler position and current
  coupler orientation, plus its own ready fixture angle. All four position ×
  orientation cases are proven. Historical Machine-A success with a currently
  invalid angle rejects; conversely, correct physical facts qualify without
  process history.
- Cached Machine-B interactions revalidate and reject independently after
  position or orientation changes. Machine A, acquisition, carry, placement
  and Machine B all interrupt/resume through existing Motion, Presentation and
  Spatial Commit semantics.
- Machine B rotates its existing fixture to `π/2` as a genuine second World
  consequence. Mark then removes the same coupler, returns it to A, releases
  it and may acquire it again. The entity is neither replaced nor consumed.
- Twelve physical snapshots reload byte-identically to themselves, including
  raw, partial/complete A processing, acquired, mid-carry, both invalid B
  conjunction cases, valid B, partial/complete B consequence and post-use
  return. Transient relationships/playheads remain correctly absent after
  reload. STOP/restart restores the authored raw beginning exactly.
- Authoring delta: one entity, zero Compounds, six clips, 25 Scene
  bindings/events, 25 Moves, 41 links, one route and three roles. Runtime
  semantic delta: **zero**; the only runtime-path edit is content registration.
- Focused validation is **94/94**. Complete validation is **3187/3187**, zero
  failures across 62 pages; isolated ZiloPlayer remains **295/295** and tears
  down with zero resources/iframes.
- Semantic verdict: **AN ORDINARY OBJECT'S CURRENT PHYSICAL STATE CAN CARRY
  CONSEQUENCE BETWEEN STATIONS — EXISTING LANGUAGE SUFFICIENT.**

### Added — Physical Consequence Chaining v1 / Two-Machine Service Station

- Extended the proven Rotary Workshop Diverter with two ordinary downstream
  machines. Machine A raises one lift component by committed World position;
  Machine B rotates one service fixture by committed World orientation. The
  unchanged Mark III body, diverter and carrier remain ordinary participants.
- Diverter orientation still owns route selection only. Machine-A service is
  available only while the carrier's committed World position is receiver A;
  Machine-B service is available only at receiver B. Selecting a destination,
  moving pixels toward it or merely finishing Motion cannot skip the explicit
  carrier Spatial Commit.
- Arrival A exposes only A service; arrival B exposes only B service. Changing
  the upstream diverter after arrival does not revoke the legitimate local
  function because downstream authority follows current carrier position, not
  historical selection. Leaving either station withdraws its local authority.
- Cached A and B service interactions both revalidate and reject after carrier
  departure. Routing, lift and rotary service each interrupt, commit truthful
  partial physical state and resume the real Motion playhead. Conflicting
  upstream changes during accepted service reject through existing finite Move
  topology without locks or reservations.
- Ten diagnostic states reload byte-identically to themselves: authored start,
  angle A selected, carrier mid-A, arrived A, service A partial/complete, angle
  B selected, arrived B and service B partial/complete. Availability is freshly
  derived from the reloaded World configuration; STOP/restart restores the
  authored beginning exactly.
- Authoring delta over the Diverter: four entities, zero Compounds, two clips,
  eight Scene bindings/events, eight Moves, twenty-two links, zero routes and
  two roles. The complete station contains 27 entities, one Compound, twelve
  clips, 31 bindings, 31 Moves, 92 links, two routes and six roles. Runtime
  semantic delta: **zero**.
- Focused validation is **92/92**. Complete validation is **3093/3093**, zero
  failures across 61 pages; isolated ZiloPlayer remains **295/295** and tears
  down with zero resources/iframes.
- Semantic verdict: **PHYSICAL CONSEQUENCE CHAINING AND ARRIVAL AUTHORITY —
  EXISTING FINITE WORLD/MOVE/SPATIAL LANGUAGE SUFFICIENT.**

## Creation audit — 2026-09-17

### Added — Rotary Workshop Diverter v1 / Physical Orientation Selects Consequence

- Added one fixed diverter body, one ordinary same-position rotatable arm, two
  receivers and one ordinary movable carrier beside the unchanged 18-part Mark
  III body. No diverter mode, route-selection state or special mechanism owner
  exists.
- The arm stays at `(470,270)`. Its committed World angle alone selects one
  finite carrier consequence: `0` exposes receiver A, `π/2` exposes receiver B,
  and a committed intermediate angle exposes neither. The two branch
  opportunities are mutually exclusive and request-time revalidated.
- Cached A and B interactions both reject after the physical arm leaves their
  required angle. A correctly aligned branch carries the same ordinary carrier
  to its corresponding receiver; the wrong branch rejects without beginning an
  Action.
- Early, halfway and near-final arm interruptions commit honest intermediate
  World angles with invariant position, then resume the same Motion playhead.
  Carrier travel on both branches also interrupts and resumes without drift.
- A live accepted carrier traversal deliberately withholds arm-operation Moves
  until its commit boundary. Cached/direct attempts to change the diverter
  reject and do not disturb carrier Motion. Existing finite Move topology was
  sufficient; no reservation, occupancy, route lock, transaction or dynamic
  routing seam was earned.
- Angle-A, intermediate, angle-B, carrier-at-A and carrier-at-B snapshots each
  reload byte-identically to themselves at 54,234 / 54,267 / 54,267 / 54,234 /
  54,267 bytes. Repeated A → B → A → B → A cycles return exactly with no angle
  or position drift. STOP/restart restores the authored beginning exactly.
- Authoring delta: five entities, zero new Compounds (the existing Mark III
  Compound is reused), ten clips, twenty-three Scene bindings/events,
  twenty-three Moves, seventy links, two routes and four roles. Runtime-system
  delta: **zero**.
- Focused validation is **94/94**. Complete validation is **3001/3001**, zero
  failures across 60 pages; isolated ZiloPlayer remains **295/295**.
- Semantic verdict: **PHYSICAL ORIENTATION SELECTS CONSEQUENCE — EXISTING
  ORIENTATION AND FINITE MOVE LANGUAGE SUFFICIENT.**

### Added — Mechanical Valve v1 / Orientation Generality

- Added a standalone fluid-control station containing the unchanged 18-part
  Mark III body, one fixed valve body, one ordinary rotatable handle and one
  downstream mechanical indicator. It imports no plank content and adds no
  carrier, construction or installation semantics.
- The handle remains at authoritative World position `(470,250)` throughout.
  Its zero-radian closed orientation rejects downstream use; its committed
  `π/2` open orientation accepts the same finite Move through the existing
  `requiresEntityOrientations` receptor. No `valveOpen`, switch state,
  mechanism component, capability flag or historical permission exists.
- Motion presents early, halfway, near-final and finished angles while World
  retains the last committed sample. Existing Spatial Commit rebases and
  pauses the real playhead, resumes it without discontinuity, and commits
  orientation with exactly zero position delta.
- A downstream interaction discovered while open revalidates and rejects
  after the same handle is physically reclosed. Three additional open/close
  cycles return exactly to zero with no drift, stale availability, duplicate
  Motion or corrupted provenance.
- Closed, partial, open and reclosed snapshots reload byte-identically to
  themselves at 28,189 / 28,222 / 28,222 / 28,189 bytes. Partial reload
  preserves committed World angle and honestly omits the transient Motion
  playhead. STOP/restart restores the original closed authored map exactly.
- Authoring delta: three entities, zero Compounds, seven Motion clips, twelve
  Scene bindings/events, twelve Moves, twenty links, one route and three
  roles. Orientation-runtime delta: **zero**; the only existing runtime-path
  edit is content registration in `entities.js`.
- Focused validation is **61/61**. Complete validation is **2907/2907**, zero
  failures across 59 pages; isolated ZiloPlayer is **295/295**.
- Semantic verdict: **ORIENTATION GENERALITY — PROVEN. ORIENTATION ALONE CAN
  AUTHORIZE LEGITIMATE WORLD FUNCTION WITHOUT DUPLICATED MECHANISM STATE.**

## Creation audit — 2026-09-16

### Added — True Inclined Service Ramp / Authoritative Orientation Pressure v1

- Evolved the same three ordinary plank entities into a genuine 30.26° service
  incline. The near support remains at `(900,345)`, the far support rises to
  `(1020,275)`, and the body keeps its existing centre at `(960,310)` while
  Motion visibly rotates all three parts.
- Promoted the smallest truthful World seam: every Entity now has one planar
  `orientation` angle in radians beside position. Presentation combines that
  World angle with relative Motion; it does not own the physical result.
  Non-zero angles serialize, reload and render directly. Legacy zero-angle
  content retains its previous serialized shape.
- Spatial Commit gained one opt-in `commit-motion-spatial` operation. It
  samples and rebases one Motion slot's translation and rotation at the same
  explicit boundary, commits both to disposable World truth, records bounded
  before/after provenance and leaves all translation-only callers unchanged.
- Move links gained one finite sibling to `requiresEntityPositions`:
  `requiresEntityOrientations`. Current World angles are compared modulo one
  turn with an authored tolerance during both discovery and request. Correct
  coordinates with a wrong angle reject; a cached valid action also rejects
  after one angle changes.
- Walkway traversal now requires the same three parts to be horizontal. Trolley
  ascent requires the three inclined positions and three inclined angles.
  Function still emerges from current configuration; no plank mode, role,
  capability, Transform, hierarchy, rigid body, predicate, physics or collision
  owner exists.
- The full stored → walkway → transit → partial rotation → inclined ramp →
  trolley service → transit → restored walkway cycle is interruption-safe.
  Each of five saved configurations reloads byte-identically to itself, and
  STOP/restart restores the canonical beginning exactly.
- Authoring delta over the parent creation: zero entities, zero Compounds, four
  Motion clips, zero Scene bindings/events, zero Moves, zero links, zero routes
  and zero roles. Runtime systems added: **zero**.
- Focused validation is **80/80**. Complete validation is **2846/2846**, zero
  failures across 58 pages; ZiloPlayer remains **295/295**.

### Added — Broken Walkway Removal & Reuse v1

- Extended the source-backed Broken Walkway from the preserved
  `cyclops-persistent-world-transformation-v1` milestone. Mark installs and
  uses the original walkway, then physically removes the exact same three
  plank entities, carries them through a genuine null-function interval and
  installs them as a raised service-access bed for the existing inspection
  trolley.
- The two uses are mutually exclusive and are derived only from current World
  positions. Walkway coordinates expose Mark traversal; the different
  three-part service configuration exposes trolley ascent and raised service
  work. No plank mode, role mutation, installed flag, inventory conversion,
  object capability or historical completion authority exists.
- Full reversibility is proven: after trolley service, Mark reacquires and
  removes the same plank, returns it to the original three-part walkway
  configuration, releases it, and immediately recovers only the walkway
  function. Cached interactions for both uses revalidate and reject after
  their physical cause is withdrawn.
- Added two ordinary service-place surfaces, 16 authored Motion clips, 30
  Scene bindings/events, 30 finite Moves, 48 links, one route and four direct
  roles. The complete graph is now 127 Moves, 186 links, 21 routes and 31
  roles. Runtime systems added: **zero**.
- Byte-identical save/reload is proven for walkway installed, plank in
  transit, service access installed and returned walkway. In-transit saves
  retain committed positions while honestly omitting the transient carrier,
  current Move and Motion playhead. STOP/restart restores the authored stored
  plank with neither contextual use present.
- A truly inclined ramp would require authoritative committed orientation;
  current World/serialization/Spatial Commit own translation only. The
  production creation therefore uses an honest horizontal raised access bed
  and records orientation as pressure rather than faking it with held
  Presentation rotation or promoting a speculative transform framework.
- Focused validation is **74/74**. Complete validation is **2766/2766**, zero
  failures across 57 pages; ZiloPlayer remains **295/295**.
- Semantic verdict: **CONTEXTUAL PHYSICAL FUNCTION — EXISTING WORLD TRUTH
  SUFFICIENT.** Reusable-object, capability, dynamic-role, generalized
  predicate, construction, inventory, ownership, carry, attachment,
  configuration, dynamic-route, rollback, transaction and occupancy systems
  remain unearned.

### Added — Cyclops Persistent World Transformation v1

- Added the Broken Walkway: one ordinary three-part plank begins in storage,
  follows Mark III's existing right-hand carrier through interruptible physical
  transport, commits once at the gap, releases, and then remains ordinary
  World position truth while Mark crosses, leaves, returns and crosses again.
- Traversal is unavailable before installation, during transport and at a
  near-complete alignment sample. The explicit release is the installation
  boundary; no `bridgeInstalled`, repair flag, inventory, construction state or
  generated route exists.
- Promoted one narrow general Move-link receptor:
  `requiresEntityPositions`. Move Network normalizes and evaluates authored
  entity id/position/tolerance requirements from current World truth both when
  discovering links and when accepting a request. It is not a generalized
  predicate or condition language.
- The creation adds seven entity instances, one Compound, ten Motion clips,
  28 Scene bindings/events, 28 Moves, 42 links, one route and five direct
  roles. The complete graph is 97 Moves, 138 links, 20 routes and 27 roles.
- The installed MapData reload is byte-identical at **343,404 bytes** and
  derives crossing availability from the exact three plank-part positions.
  In-flight snapshots honestly remain unsupported: committed World positions
  serialize, while current Move, Motion playhead and transient follow
  relationship do not enter MapData.
- Focused validation is **64/64**. Complete validation is **2692/2692**, zero
  failures across 56 pages; ZiloPlayer remains **295/295**. Repeated STOP and
  restart restore the authored 343,525-byte broken-world beginning exactly.
- Semantic verdict: **PERSISTENT PHYSICAL WORLD TRANSFORMATION — CURRENT WORLD
  TRUTH PLUS ONE NARROW SPATIAL AVAILABILITY RECEPTOR SUFFICIENT.** Generalized
  transformation, ownership, inventory, carry, attachment, construction,
  predicate, condition, dynamic-route, rollback, transaction and progression
  systems remain unearned.

## Creation audit — 2026-09-15

### Added — Cyclops Mid-Traversal Route Withdrawal v1

- Began the existing legitimate trolley return through ordinary direct
  interaction, advanced its real Motion without a destination commit, then
  requested removal of the exact seated probe at early, middle and exiting
  playheads.
- The initial composition experiment proved an important failure boundary:
  replacing the accepted return Move directly with probe preparation lets the
  old Motion continue without its arrival link. Pixels can reach home while
  World truth correctly stays at departure. That composition was rejected;
  no runtime behaviour was changed to hide it.
- Reused the existing return-interruption event, Motion pause and Spatial
  Commit before beginning the existing probe preparation/withdrawal. The
  trolley therefore commits its real in-route position, remains visibly and
  semantically stationary while the barrier closes, and retains the same
  paused playhead.
- Restoring the exact probe restores readiness only. One fresh contextual
  shared-press Move physically reopens the route, after which the same paused
  trolley Motion explicitly resumes and reaches one final arrival commit.
- Added eight contextual Move identities, eleven links and one route while
  reusing the existing 22 direct roles. Keeping the accepted-traversal branch
  distinct preserves every parent cancellation route without hidden context.
  No entities, clips, Scene events, bindings or runtime systems were added.
  The complete finite graph is 69 Moves, 96 links,
  19 routes and 22 roles.
- Focused validation covers genuine accepted Action/Move/Motion truth, early/
  middle/near-complete interruption, withdrawal and barrier-response input,
  restoration interruption, same-playhead resume, repeated traversal
  interruption, one arrival, bounded provenance, save/reload and lifecycle.
  `validation/mid-traversal-route-withdrawal.html` is **40/40**.
- Complete validation is **2628/2628**, zero failures across 55 assertion
  pages; ZiloPlayer remains **295/295**. Save/reload is byte-identical at
  **305,068 bytes**, and repeated PLAY/STOP plus restart is exact.
- Semantic verdict: **ACCEPTED TRAVERSAL MUST COMMIT AND PAUSE BEFORE ROUTE
  CAUSE WITHDRAWAL — EXISTING LANGUAGE SUFFICIENT.** No accepted-action,
  cancellation, occupancy, deferred-closure, predicate, reservation,
  rollback, transactional-movement, access-state or dynamic-constraint seam
  was earned.

### Added — Cyclops Open-Route Cancellation Before Traversal v1

- Continued from genuine separated both-ready truth, required explicit human
  operation to open the real barrier, and exposed the trolley return as a
  legitimate but deliberately unused action.
- Reused the exact probe withdrawal, machine reset, barrier close, probe
  restoration, press/opening and trolley return performances. Preparation may
  be interrupted while the route stays open; the first physical withdrawal
  removes the route and leaves the trolley at unchanged World coordinates.
- Deliberately cached the real crossing interaction while open, completed the
  physical cancellation, then requested that same interaction id. Action and
  Interaction revalidated current Move availability and rejected it without
  Motion, displacement or hidden permission.
- Restoration of the exact probe returns both-ready truth but not access. A
  fresh human press is required before return is available again.
- Added three Moves, ten links, five routes and two direct roles while adding
  zero entities, clips, Scene events, bindings or runtime systems. The complete
  finite graph is 61 Moves, 85 links, 18 routes and 22 roles.
- Five real browser runs cover both contribution orders, stale displayed input,
  interruption of initial cooperation/withdrawal/restoration/final traversal,
  and two rapid cancellation cycles before a successful interrupted return.
- Added `src/content/seed/openRouteCancellationVignette.js` and
  `validation/open-route-cancellation.html`: **47/47** focused checks. Complete
  validation is **2588/2588**, zero failures across 54 assertion pages;
  ZiloPlayer remains **295/295**.
- Save/reload is byte-identical at **296,519 bytes** and repeated PLAY/STOP plus
  restart removes all route, relation, position, Move/playhead and provenance
  runtime truth. No opportunity/reservation, access state, predicate,
  world-condition, rollback or cancellation seam was earned.

## Creation audit — 2026-09-14

### Added — Cyclops Separated-Side Readiness Withdrawal v1

- Continued from the genuinely recovered separated world and reached
  both-ready through the real Mark-first and trolley-first sequences; no ready
  fixture or hidden cooperative state was seeded.
- Added one restrained 720 ms probe-unlatch Motion so withdrawal preparation
  can be interrupted without changing physical truth. Only the following
  explicit withdrawal releases the fixture relationship, follows Mark's right
  hand and removes the shared-press path.
- The exact seated probe is withdrawn and restored through existing Scene,
  Motion and Spatial Commit ownership. The trolley remains far-side, its relay
  response remains live, stale press requests reject, and restoration returns
  both-ready availability without auto-operating the machine.
- Added five Moves, ten links, four routes, two direct roles, five Scene events
  and one clip while reusing all 64 world entries and every existing domain
  owner. The resulting graph is 58 Moves, 75 links, 13 routes and 20 roles.
- Five real browser runs prove both completion orders, interrupted withdrawal
  preparation, interrupted restoration, two rapid reversal cycles and the
  honest absence of a trolley-side inverse. The relay has no authored reset
  cause or inverse performance, so no fake symmetry was introduced.
- Added `src/content/seed/separatedSideReadinessWithdrawalVignette.js` and
  `validation/separated-side-readiness-withdrawal.html`: **45/45** focused
  checks. Complete validation is **2541/2541**, zero failures across 53
  assertion pages; ZiloPlayer remains **295/295**.
- Save/reload is byte-identical at **284,943 bytes** and repeated PLAY/STOP plus
  restart removes all readiness, relationship, playhead and provenance runtime
  truth. No predicate, dependency graph, readiness/task state, synchronization
  or rollback seam was earned.

### Added — Cyclops Separated-Side Cooperative Recovery v1

- Continued from the preserved Cooperative Access Reversal world and reached
  the recovery situation through its genuine sequence: the trolley remains at
  committed far-side coordinates, the barrier is closed, Mark III is near-side
  with the exact removed probe, and return is unavailable.
- Reused the same 64 world entries, compounds, probe, fixture, trolley, relay,
  press, barrier and 164 Motion clips. No entity, compound, Motion clip, runtime
  system, hidden readiness value or authored MapData transient was added.
- Mark restores the same probe locally through existing interrupted/resumed
  Motion and Spatial Commit. The trolley independently approaches and completes
  real far-side relay work through existing Motion, Manaic, Light, Surface,
  Reflection and Particle ownership. Either contribution may complete first;
  neither alone exposes the shared press or return.
- Once both ordinary contributions are complete, existing central-ready
  expression makes the shared press available. Access still stays closed until
  a human explicitly requests that press; the existing machine/barrier response
  then opens the route and the trolley physically returns to `(530,390)`.
- Added twelve finite Moves, sixteen links, five complete recovery routes in
  place of four older reversal routes, four direct roles and five branch-specific
  Scene events. The inherited closed-state event now settles the old ready
  presentation with an existing neutral clip so readability follows current
  world truth rather than historical completion.
- Five real browser runs prove Mark-first, trolley-first, interrupted Mark work,
  interrupted trolley work, repeated switching, premature request rejection,
  same-playhead resume, explicit operation and interrupted physical return.
- Added `src/content/seed/separatedSideCooperativeRecoveryVignette.js` and
  `validation/separated-side-cooperative-recovery.html`: **60/60** focused
  checks. Complete validation is **2496/2496**, zero failures across 52
  assertion pages; ZiloPlayer remains **295/295**.
- Save/reload is byte-identical at **271,996 bytes** and repeated PLAY/STOP plus
  restart restores authored truth exactly. Finite composition remains
  sufficient; no condition, predicate, synchronization, task, remote-action,
  zone, navigation or persistent-runtime seam was earned.

### Added — Cyclops Cooperative Return / Access Reversal v1

- Reused the exact Cooperative Consequence Use place, both ordinary
  participants, the same three-part probe, press, barrier and far-side relay.
  No entity or runtime system was added.
- After genuine cooperation and crossing, Mark III withdraws the same seated
  probe through its real Spatial Commit relationship. Existing machine-reset
  and barrier-close Motion removes access while the trolley remains at its
  committed far-side World coordinates.
- The closed route rejects return without Motion or displacement, but the
  trolley may still approach and operate the existing far-side relay. Local
  work and access are therefore independent world facts, not zone permission.
- Mark restores that same probe, including interruption/resume at truthful
  hand/probe position. A separate shared-press input reuses the existing
  machine-opening performance before one authored return clip carries the
  same trolley home and Spatial Commit restores `(530,390)`.
- The first historical downstream bypass was retired. Eleven Moves, sixteen
  new links, four replaced full routes, four direct roles and ten Scene events
  express availability appearing, disappearing and appearing again. Only the
  source-backed return Motion is new authored expression.
- A trolley-regulator reset was deliberately not invented for symmetry: the
  probe is the only contribution with an existing reversible physical
  relationship. Four real browser runs cover both preparation orders,
  interrupted preparation, crossing, restoration and return, stale return
  attempts, closed-side local work and deterministic recovery.
- Added `src/content/seed/cooperativeAccessReversalVignette.js` and
  `validation/cooperative-access-reversal.html`: **64/64** focused checks.
  Complete validation is **2436/2436**, zero failures across 51 assertion
  pages; ZiloPlayer remains **295/295**.
- Save/reload is byte-identical at **256,981 bytes** and repeated PLAY/STOP
  restores authored truth exactly. Finite reversible composition remains
  sufficient; no access/zone state, predicates, task, navigation, capability,
  persistence or runtime architecture was earned.

### Added — Cyclops Cooperative Consequence Use v1

- Reused the exact Cooperative Calibration workshop, Mark III, trolley,
  three-part probe, both preparation zones, central press, barrier and
  far-side relay without adding an entity, Motion clip, Scene event or
  runtime system.
- The two independent contributions and explicit shared press now expose one
  finite continuation: the ordinary trolley physically crosses the opened
  barrier, commits its World position, approaches the existing relay and
  explicitly performs useful calibration through its established
  Motion/Manaic/Light/Surface/Reflection/Particle owners.
- Neither-ready, Mark-only, trolley-only and both-ready-before-press all reject
  downstream traversal. Both contribution orders, interrupted contribution,
  interrupted traversal, participant switching and complete recovery were
  exercised through the real canvas/context interaction path.
- Added eight reused Moves, ten links, four extended routes and three direct
  roles, for a 30-Move/34-link/eight-route/ten-role map. All eight downstream
  events and all 163 Motion clips already existed.
- Creation exposed and closed one narrow Move observation defect: after an
  explicit Spatial Commit paused the accepted Move's source, unrelated
  completed held Motion could steal current semantic identity. Move Network
  now discovers genuinely live external Motion while ignoring historical
  completed holds; it gains no clock, scheduler or new owner.
- Added `src/content/seed/cooperativeConsequenceUseVignette.js` and
  `validation/cooperative-consequence-use.html`: **53/53** focused checks.
  Complete validation is **2372/2372**, zero failures across 50 assertion
  pages; ZiloPlayer remains **295/295**.
- Save/reload is byte-identical at **240,209 bytes** and repeated PLAY/STOP
  restores authored truth exactly. No condition/predicate, co-op task,
  objective, capability, navigation, persistent PLAY state or authoring seam
  was earned.

## Creation audit — 2026-09-07

### Added — Cyclops Cooperative Calibration v1

- Reused the exact Mark III ↔ Trolley Probe Handoff workshop, both ordinary
  participants, the same three-part probe, both service zones, the existing
  calibration press and its barrier without adding an entity or runtime owner.
- Mark III explicitly prepares Zone A, acquires the exact probe, and seats it
  into an ordinary fixture translation relationship. The trolley independently
  travels to Zone B and explicitly settles its remote regulator. Either
  contribution may complete first; arrival, interruption and control focus do
  not count as completion.
- The finite Move graph represents neither, Mark-only, trolley-only and both-
  ready through completed Move identity. Only the two both-ready paths expose a
  separate human-requested press operation; neither single contribution can
  operate the machine.
- Added `src/content/seed/cooperativeCalibrationVignette.js` and
  `validation/cooperative-calibration.html`: **62/62** focused checks. Complete
  validation is **2319/2319**, zero failures across 49 assertion pages;
  ZiloPlayer remains **295/295**.
- Save/reload is byte-identical at **230,162 bytes** and repeated PLAY/STOP
  restores authored truth exactly. No cooperation state, condition/predicate,
  task graph, objective, capability, inventory/ownership, synchronization,
  navigation or AI seam was earned.

### Added — Cyclops Mark III ↔ Trolley Probe Handoff v1

- Reused the exact Reciprocal Tool Service place, Mark III, ordinary trolley
  and three-part probe without adding an entity or runtime system. Mark III
  acquires that same probe, both participants travel independently to a shared
  rendezvous, and two explicit inputs release the old carrier then establish
  the new one.
- The trolley carries the probe to the existing Zone B target, explicitly uses
  it through the existing Scene/Manaic/domain response, returns to Mark III,
  releases it, and waits for a separate Mark acceptance. Mark III can then
  carry it away, release it into the World, and move independently while the
  trolley also departs.
- Transfer interruption leaves a stable, uncarried probe that can be accepted
  by the trolley or reacquired/re-released by Mark III. Approach and trolley
  carry interruption reuse Motion hold/resume and Spatial Commit; invalid and
  stale transfer/use requests reject without changing carrier truth.
- Spatial Commit remains the sole relationship owner and continues refusing a
  second carrier. Whole-body Mark selection exposes the right-hand action
  because layered ordinary body parts make the small hand a poor exclusive hit
  target; the real right-hand entity still carries and performs the handoff.
- Added `src/content/seed/markTrolleyProbeHandoffVignette.js` and
  `validation/mark-trolley-probe-handoff.html`: **71/71** focused checks.
  Complete validation is **2257/2257**, zero failures across 48 assertion
  pages; ZiloPlayer remains **295/295**.
- Save/reload is byte-identical at **223,229 bytes** and repeated PLAY/STOP
  restores authored truth exactly. No transfer transaction, offer state,
  inventory, ownership, capability, cooperation, socket, task or AI seam was
  earned.

### Added — Cyclops Reciprocal Tool / Component Service v1

- Extended the preserved Reciprocal Two-Zone place with one ordinary,
  three-part reusable service probe. It is visible but unavailable in a
  central dock until an exact successful first-zone service releases and
  routes that same identity.
- A-first makes Mark III the legitimate handler: explicit pickup attaches all
  three parts to the real right hand through the existing translation-follow
  relationship, authored travel carries them to Zone B, and explicit use
  releases the probe. B-first gives the same physical path to the ordinary
  trolley toward Zone A. No symmetry-only capability semantics were added.
- Pickup and carry may both be interrupted. Existing Motion hold/resume,
  Spatial Commit, participant switching and finite Move links preserve the
  probe, participant position and playhead; the unrelated participant can be
  inspected before the original path resumes.
- Invalid pickup before release, use before arrival, wrong-participant
  handling and a stale route after reciprocal change all reject visibly and
  recover through the newly legitimate finite path.
- Added `src/content/seed/reciprocalToolServiceVignette.js` and
  `validation/reciprocal-tool-service.html`: **59/59** focused checks.
  Complete validation is **2186/2186**, zero failures across 47 assertion
  pages; ZiloPlayer remains **295/295**.
- Save/reload is byte-identical at **196,661 bytes** and repeated PLAY/STOP
  restores authored truth exactly. One identity, 27 Moves, 32 links, six
  routes and 12 direct roles remain explicit and inspectable; no new runtime
  or authoring seam was earned.

## Migration audit — 2026-09-06

### Added — Cyclops Reciprocal Two-Zone Consequence v1

- Extended the exact Two-Zone Field Service world without adding an entity or
  runtime system. Successful service at Zone A now deploys a visible manual
  guide at Zone B; successful service at Zone B releases a visible sensor
  cradle at Zone A.
- The remote change materially alters the second service. An A-first path must
  be finished manually by Mark III at B, while a B-first path must be finished
  by the trolley through the released sensor cradle at A. Arrival, proximity
  and partial travel never trigger either consequence.
- Reused finite Move links and routes, ordinary Scene events, existing Motion,
  Spatial Commit, Manaic and rendering-domain receivers. The world change is
  represented by the exact successful service Move and its authored Scene
  consequence; no predicate, capability, objective, navigation, participant,
  task or persistent-state owner was added.
- Four manual canvas playthroughs covered A-first, B-first, alternate
  participant pairing, and interruption/recovery. The interrupted run switched
  from Mark III to the trolley, visibly rejected the now-stale Mark III route,
  then completed the newly legitimate trolley return.
- Added `src/content/seed/reciprocalTwoZoneConsequenceVignette.js` and
  `validation/reciprocal-two-zone-consequence.html`: **60/60** focused checks.
  Complete validation is **2127/2127**, zero failures across 46 assertion
  pages; ZiloPlayer remains **295/295**.
- Save/reload is byte-identical at **169,812 bytes** and repeated PLAY/STOP
  restores authored truth exactly. Existing first-leg travel clips were
  content-retimed for readable human interruption; no runtime seam was earned.

### Added — Cyclops Two-Zone Field Service v1

- Reused the exact 61-entry Playable World and its ordinary Mark III body,
  inspection trolley, alignment fixture and far-side relay. The fixture and
  relay now form two visibly separated service zones; no entity or runtime
  system was added.
- PLAY begins with four explicit participant/destination choices. Mark III and
  the trolley can each service either zone through distinct manual/sensor
  performances, while the targets remain ordinary Motion, Light, Surface and
  Manaic receivers.
- Added one bounded abandonment route: Mark III may begin travelling to Zone A,
  the player may switch to the trolley and complete Zone B, then return to the
  same paused Mark III playhead and finish the original service. Spatial Commit
  preserves both participants' accumulated runtime World positions.
- Four manual visible-player runs covered both primary orderings, mid-journey
  abandonment/return, invalid requests, repeated switching and recovery using
  only the shipping canvas interaction surface. No debug or authoring trigger
  was used.
- Added `src/content/seed/twoZoneFieldServiceVignette.js` and
  `validation/two-zone-field-service.html`: **68/68** focused checks. Complete
  validation is **2067/2067**, zero failures across 45 assertion pages;
  ZiloPlayer remains **295/295**.
- Save/reload is byte-identical at **157,635 bytes** and repeated PLAY/STOP
  restores authored truth exactly. No participant manager, task/objective
  system, generalized predicate, navigation/pathfinding, capability semantics,
  persistent PLAY state or animation blend stack was earned.

### Added — Cyclops Playable World v1

- Extended the exact 61-entry readable workshop without adding an entity or a
  runtime owner. Three independent authored opportunities now coexist at PLAY
  start: observe the alignment fixture, exercise the inspection trolley, and
  ping the far-side relay. The original workshop task remains simultaneously
  available.
- Each opportunity is ordinary finite Move/Scene/Motion content. Every ordering
  is valid, an active choice may be replaced deterministically by another, and
  none of the three claims objective completion, capability truth, navigation,
  AI intent, scoring, or persistent gameplay state.
- Improved the shared direct-control surface only where real play proved
  friction: the requestable authored role wins over generic Inspect, context
  labels state when a request is unavailable, actionable targets receive a
  restrained world cue, and failed requests visibly answer across the target
  group. All feedback is transient Presentation state.
- Three manual free-choice runs and a final full direct workshop playthrough
  used only the shipping canvas/context interaction surface. The final run also
  recovered from an interrupted machine operation and an invalid machine
  request without editor/debug controls.
- Added `src/content/seed/playableWorldVignette.js` and
  `validation/playable-world.html`: **36/36** focused checks. Direct-control
  validation is now **49/49**. Complete validation is **1999/1999**, zero
  failures across 44 assertion pages; ZiloPlayer remains **295/295**.
- Save/reload is byte-identical at **166,050 bytes** and repeated PLAY/STOP
  restores authored truth exactly. No world-conditioned predicate layer, Move
  Network v2, controller, navigation, objectives, Influencer, mood, AI intent,
  animation blend stack, or new Motion slot was earned.

### Added — Direct-Control Workshop Playthrough v1

- Kept the complete production-readable workshop and exposed six ordinary
  authored target roles through the existing Interaction → Intent → Action
  path: DrawPlayer, beam, fixture, machine, trolley and relay.
- Added a disposable PLAY-only adapter that requests existing finite Moves.
  Move Network still owns availability; Scene, Motion, Spatial Commit, Manaic
  and the rendering domains still own every resulting world consequence.
- Promoted five existing alignment arrival Scene meanings into explicit
  confirmation Moves so the complete task no longer depends on editor/debug
  dispatch. No saved route is executed automatically.
- Added contextual availability/rejection feedback, transient selection and
  presentation-aware pointer picking. These remain runtime-only and do not
  alter World truth or authored MapData.
- Three complete manual browser playthroughs are green. The second recovered
  from an unavailable machine request and interrupted approach, acquisition
  and trolley traversal; the third verified the refined availability and
  rejection presentation through the actual canvas. Focused validation is
  **49/49**; the phase gate is **1963/1963** across 43 pages, including
  ZiloPlayer **295/295**.
- No character controller, navigation, pathfinding, general predicate layer,
  route automation, quest/objective UI, autoplay or Influencer was earned.

### Added — Installed-Beam Access → Downstream Task v1

- Extended the exact remotely preserved Installed Beam → Machine Consequence
  world with one independent seven-part inspection trolley and one ordinary
  nine-part far-side calibration relay. Existing authored arrangements and
  entity definitions are reused; no DrawPlayer part becomes the downstream
  participant.
- Finite Move links reject passage and relay work at PLAY start. The genuine
  DrawPlayer beam alignment, explicit seat/release, calibration-press
  operation and real barrier travel are the only path that makes crossing
  legitimate.
- Crossing uses existing Motion and Spatial Commit, including a committed
  interruption and deterministic resume. After the trolley reaches the far
  side, removing the same beam closes the real barrier without revoking the
  trolley's truthful position; local approach and explicit relay calibration
  remain legitimate behind the closed access.
- Relay calibration uses ordinary Motion plus one Manaic cause reaching
  independent Light, Surface/Reflection and restrained Particle receivers.
  Arrival alone remains quiet and insufficient.
- Added `src/content/seed/installedBeamDownstreamTaskVignette.js` and
  `validation/installed-beam-downstream-task.html`: **91/91** focused checks.
  Complete validation is **1886/1886**, zero failures across 41 assertion
  pages; ZiloPlayer remains **295/295**.
- Existing language remained sufficient. General installed-state,
  world-condition/predicate, collision, navigation/pathfinding, capability,
  quest/objective and persistent-world-state semantics remain **NOT EARNED**.

### Added — Installed Beam → Machine Consequence v1

- Extended the exact Two-Hand Alignment creation without cloning or replacing
  its three-part Calibration Alignment Beam or four-part receiving fixture.
  The same beam identities are carried, explicitly seated, released, removed,
  reseated and reused.
- Added one ordinary eight-part calibration press and one ordinary six-part
  access barrier. Finite Move links reject operation before seating; the
  canonical `workshop.alignment.seat` cause and subsequent hand release make
  one explicit `workshop.machine.operate` request legitimate.
- Operation uses existing Scene, Motion and Spatial Commit semantics to lower
  the press ram and raise the separate barrier by 78 pixels. The same cause
  also reaches independent Light, Surface/Reflection and restrained Particle
  receivers through Manaic. DrawPlayer owns none of the machine response.
- Machine Motion can be interrupted, committed and resumed through the
  existing playhead contract. Removal reacquires the same beam with the one
  right-hand translation relationship, closes/resets the ordinary mechanism,
  rejects operation again, and permits explicit reseat/reoperate without a
  hidden one-shot.
- Added `src/content/installedBeamMachineContent.js`,
  `src/content/seed/installedBeamMachineConsequenceVignette.js`, and
  `validation/installed-beam-machine-consequence.html`: **75/75** focused
  checks. Complete validation is **1795/1795**, zero failures across 40
  assertion pages; ZiloPlayer remains **295/295**.
- Existing language remained sufficient. Installed-component, generalized
  predicate, socket/local-anchor, persistent machine-state, capability,
  power/resource and ownership/containment semantics remain **NOT EARNED**.
  Real route dogfood also kept optional interruption links outside the saved
  complete route so manual production playback cannot strand its route cursor.

### Added — DrawPlayer Mark III Two-Hand Workshop Alignment v1

- Reused the exact 18-part Mark II/III body in a standalone 29-entity workshop
  creation with one ordinary three-part calibration beam and one ordinary
  four-part receiving fixture.
- The genuine right hand owns the one temporary translation-follow relation.
  The genuine left hand braces and releases through ordinary authored Motion.
  A direct second-carrier probe is rejected deterministically, proving no
  double translation or fighting transform is hidden.
- Authored approach, acquire, brace, carry, interrupted/resumed alignment,
  left-first release, six-pixel final adjustment, explicit seat, right-second
  release and walk-away through existing Move Network, Scene, Motion and
  Spatial Commit language.
- Explicit seat conducts one ordinary Scene → Manaic consequence to the
  fixture's independent Light, Surface/Reflection and restrained Particle
  receivers. Position alone never completes the operation.
- Added `src/content/drawplayerAlignmentContent.js`,
  `src/content/seed/drawplayerTwoHandAlignmentVignette.js`, and
  `validation/drawplayer-two-hand-alignment.html`: **67/67** focused checks.
  Complete validation is **1720/1720**, zero failures across 39 assertion
  pages; ZiloPlayer remains **295/295**.
- Existing language was sufficient. Multiple carriers, local-offset follow,
  rotation inheritance, grip/socket semantics, generalized alignment,
  contextual predicates, IK, constraints and general blending remain
  **NOT EARNED**.

### Added — Calibrated Sample Return v1

- Extended the exact far-side maintenance world with one ordinary three-part
  calibrated sample Compound. The sample is authored once with a distinct
  structured Infinite Colour body, restrained polished Surface shell and
  small Point Light core; the Compound owns arrangement only.
- Before successful work, a looping authored Motion withholds all three parts
  from Presentation and therefore from Light contribution. Interrupted relay
  service leaves that same stable identity withheld. Only explicit successful
  completion replaces the withholding Motion with the bounded release
  performance; repeated completion can replay that presentation but cannot
  create another entity.
- Explicit pickup establishes the existing translation-only spatial relation
  from each ordinary sample part to the existing trolley. The same sample is
  carried to the closed gate, survives a partial return commit and same-
  playhead resume, and crosses only after the exact cargo/controller cause
  reopens the real gate.
- Near-side arrival remains distinct from acceptance. An explicit handoff
  releases the temporary relations, leaves the sample present and identifiable,
  and routes one Scene/Manaic cause to the existing workshop receiver's Light,
  Surface/Reflection and Motion responses.
- Added `src/content/calibratedSampleContent.js`,
  `src/content/seed/calibratedSampleReturnVignette.js`, and
  `validation/calibrated-sample-return-v1.html`: **60/60** focused checks.
  Complete validation is **1572/1572**, zero failures across 37 assertion
  pages; ZiloPlayer remains **295/295**.
- Existing language remained sufficient. Runtime spawning, general presence/
  availability, exactly-once production machinery, inventory, crafting,
  capability, ownership and persistent object state beyond PLAY remain
  **NOT EARNED**.

### Added — Far-Side Maintenance / Delivery v1

- Continued the exact processed-cargo/controller/gate/trolley world with one
  ordinary nine-part far-side calibration relay. The relay is a normal
  Compound containing ordinary renderable parts, a Surface and a Point Light;
  it owns no task, access, capability or traversal behaviour.
- The real cargo install opens the existing gate, the real trolley crosses and
  commits its far-side World position, and cargo removal closes the gate behind
  it. Only then can the trolley approach the relay from that committed position.
  Arrival remains distinct from intent: explicit `far-side.service` is required
  before the target responds.
- Scene conducts approach, interruption, service, departure and return causes.
  Motion and Spatial Commit own current position/performance; one Manaic impulse
  reaches the existing Light, Surface/Reflection and Particle owners. Interrupted
  service resumes its existing `ambient` playhead without firing a second
  impulse or inventing task state.
- Local service remains available with the gate closed, while return remains
  unavailable. Departing back to the closed gate, repositioning/reinstalling the
  same cargo and reopening the real gate makes the existing return traversal
  available again.
- Added `src/content/farSideServiceContent.js`,
  `src/content/seed/farSideMaintenanceVignette.js`, and
  `validation/far-side-maintenance-v1.html`: **63/63** focused checks. Complete
  validation is **1512/1512**, zero failures across 36 assertion pages;
  ZiloPlayer remains **295/295**. The full visible path was watched and returned
  to Edit/STOP.
- Existing language remained sufficient. Capability semantics, general world-
  condition predicates, navigation/pathfinding, collision, quest/objective,
  area/zone and persistent World state beyond PLAY remain **NOT EARNED**.

### Added — Open Gate Traversal v1

- Continued the exact installed-cargo/controller/access-gate chain with one
  independent seven-part inspection trolley. The trolley is ordinary
  Compound content: its children remain normal Cyclops entities and the
  composition owns arrangement only.
- The access gate begins closed. Existing Move Network links make the
  closed-gate wait truthful and reject traversal before installation; the
  completed cargo install is the only authored route to the crossing Move.
  No collision, navigation, capability or general predicate layer was added.
- Scene conducts the named wait/cross/interrupt/resume/arrive causes; Motion
  owns the performance and Spatial Commit owns the traveller's current World
  position. A halfway interruption commits once and resumes the same
  playhead. Final arrival leaves the trolley on the far side.
- Removing the cargo closes the gate and blocks a new traversal request while
  preserving the far-side World position. Repositioning and reinstalling the
  same cargo reopens the passage, after which the trolley can return through
  the same existing systems.
- Added `src/content/openGateTravellerContent.js`,
  `src/content/seed/openGateTraversalVignette.js`, and
  `validation/open-gate-traversal-v1.html`: **59/59** focused checks.
  Complete validation is **1449/1449**, zero failures across 35 assertion
  pages; ZiloPlayer remains **295/295**. The visible lifecycle was watched
  through close, reblock, reinstall, reopen, return and Edit/STOP.
- Existing language remained sufficient. World-conditioned move
  availability, a general condition/predicate layer, collision, navigation,
  capability semantics and persistent gate state beyond PLAY all remain
  **NOT EARNED**.

### Added — Processed Cargo Installation / Machine Activation v1

- Continued the exact calibrated cargo into one ordinary two-compound
  destination machine. Existing Move Network availability makes positioning
  explicit and rejects `machine.install` both before docking and while the
  docking move is incomplete; Scene remains the owner of the named cause.
- Explicit installation activates existing Motion, Manaic, Light, Surface,
  Reflection and Particle owners. The useful world result is an independently
  authored access gate opening, not merely a status lamp. Interruption commits
  the current actuator/gate presentation and resumes the same playheads.
- Explicit removal settles the actuator, closes the access gate and returns
  the same cargo to its preceding World position. Cargo remains an ordinary,
  independently selectable Compound and can be installed again without stale
  process state, containment, ownership or a translation-follow relationship.
- Added `src/content/installationMachineContent.js`,
  `src/content/seed/processedCargoInstallationVignette.js`, and
  `validation/processed-cargo-installation-v1.html`: **68/68** focused checks.
  Complete validation is **1390/1390**, zero failures across 34 assertion
  pages; the visible lifecycle was watched through remove/reinstall.
- Existing language remained sufficient. Object capability, installation,
  socket/local-anchor, containment, ownership-transfer, persistent
  process/object-state, power/resource and moves-with expansion semantics all
  remain **NOT EARNED**.

### Added — Outflow Pickup / Third-Mechanism Transfer v1

- Added one visually distinct seven-part low service sled as ordinary reusable
  Cyclops content. It approaches the already-staged original cargo, arrives
  without implying pickup, and establishes translation-follow only through
  explicit `outflow.sled.pickup`.
- The sled carries the same cargo body/band/core entities through a partial
  Spatial Commit, same-playhead interruption/resume and final arrival. Cargo
  inherits only resolved translation; its existing ambient calibration result
  survives and no carrier Motion is copied onto it.
- Explicit `outflow.sled.release` removes all three transient relationships
  before the empty sled begins its own departure. Cargo remains at its exact
  World position while every prior hoist and recipient remains irrelevant.
- Added `src/content/outflowTransferSledContent.js`,
  `src/content/seed/outflowThirdMechanismVignette.js`, and
  `validation/outflow-third-mechanism-v1.html`: **60/60** focused checks.
  Complete validation is **1322/1322**, zero failures across 33 assertion
  pages; the complete visible lifecycle was watched and returned to Edit/STOP.
- Existing language remained sufficient. Relationship re-entry, ownership
  history, containment, moves-with expansion, local-offset relationships,
  rotation inheritance and capability semantics remain **NOT EARNED**.

### Added — Recipient Release / Outflow v1

- Continued the exact accepted and calibrated cargo through explicit
  `downstream.recipient.release`, interrupted/resumed outflow, and arrival at
  one ordinary staging Surface/Point Light location. The original cargo
  Compound and all three child ids survive unchanged.
- Release performs only a short recipient Motion settle. It does not move,
  clone, parent, contain, own or otherwise influence cargo. The recipient can
  move in presentation while cargo remains stationary and no translation-
  follow relation exists.
- Outflow replaces only the cargo's completed `transient` travel clip. The
  existing held calibration result remains independently active in `ambient`;
  named-slot Spatial Commit preserves exact World position and same-playhead
  resume with no snap or double displacement.
- Added `src/content/seed/recipientReleaseOutflowVignette.js` and
  `validation/recipient-release-outflow-v1.html`: **47/47** focused checks.
  Complete validation is **1262/1262**, zero failures across 32 assertion
  pages; the entire visible hoist → process → recipient → release → outflow
  path was watched and returned to Edit/STOP.
- Existing language remained sufficient. Containment, ownership transfer,
  recipient-held relationships, moves-with expansion, persistent object state
  and capability semantics remain **NOT EARNED**.

### Added — Downstream Delivery v1

- Continued the exact processed workshop cargo into one ordinary six-part
  docking cradle. The same body/band/core entity ids move from the calibration
  bed to the recipient and remain present after explicit acceptance.
- Preserved the held calibration result in the existing `ambient` Motion slot
  while the existing `transient` slot owns downstream translation. Spatial
  Commit rebases only that transient translation, so interruption/resume and
  cumulative World position do not reset, duplicate or contaminate the
  independent process result.
- Authored `downstream.cargo.travel`, `.interrupt`, `.arrive`, and
  `downstream.recipient.accept`. Arrival has no acknowledgement side effect;
  only explicit acceptance performs the cradle Motion and routes a Manaic
  cause to its existing Point Light and Surface receivers.
- Added ordinary docking-cradle content, one Map-authored recipient
  composition, two Motion clips, and one local Manaic profile. No recipient,
  inventory, capability, containment, consumption, attachment or routing
  runtime was added.
- Added `validation/downstream-delivery-v1.html`: **45/45** focused checks.
  Complete validation is **1215/1215**, zero failures across 31 assertion
  pages. The real visible Map path was watched through the full hoist, process,
  interrupted downstream travel, arrival, explicit acceptance and STOP.
- All candidate pressure remains **NOT EARNED**: object capability semantics,
  inventory/containment, persistence beyond PLAY, moves-with expansion,
  attachments/sockets, and recipient-acceptance abstraction.

### Added — Ordinary Workshop Process v1

- Continued the released three-part cargo into one restrained calibration
  operation. A reusable five-part scanner engages, traverses the stationary
  cargo, can be interrupted and resumed from the same playhead, completes a
  held calibrated Presentation response, and returns to neutral.
- Authored explicit `workshop.process.begin`, `.apply`, `.interrupt`,
  `.complete`, and `.release` Scene events. Scene composes only existing
  Motion, Spatial Commit, and Manaic responses; Light, Surface/Reflection,
  Particles, Infinite Colour, and Presentation retain their domain ownership.
- The cargo keeps the same three entity ids and truthful runtime World
  position throughout. The completed brightness/scale/structured-colour result
  is disposable PLAY presentation, never authored MapData. STOP removes the
  result and all playheads/provenance byte-identically.
- Added ordinary scanner content and a Map-authored process vignette. The
  complete Map path covers compound placement, selection/move, undo/redo,
  Scene-form editing, serialization/reload, PLAY, interruption/recovery,
  completion/release, inspection, STOP, and clean restart.
- Added `validation/workshop-process-v1.html`: **46/46** focused checks.
  Complete validation is **1170/1170**, zero failures across 30 assertion
  pages.
- Existing language was sufficient. No Process/Crafting/Manufacturing system
  or new runtime state was added, and the translation-follow seam was not used
  or extended. Temporary moves-with expansion, rotation/scale inheritance,
  process-state abstraction, constraints, and object-capability semantics are
  all **NOT EARNED** by this creation.

### Added — Workshop Hoist Handoff v1

- Built two independent ordinary reusable mechanisms around the existing
  three-part cargo: Hoist A is a horizontal gantry and Hoist B is a vertical
  lift. One cargo identity is explicitly picked up, carried, released,
  accepted by the second mechanism, carried again, and placed.
- Creation first attempted existing Motion/Presentation/Spatial Commit. It
  proved the blocking gap precisely: without copying every carrier Motion
  track onto every cargo child, an independent cargo entity could not share a
  carrier's live displacement. Promoted only a transient translation-follow
  relationship inside `SpatialCommitSystem`.
- The relationship transfers no Motion/rendering ownership and creates no
  hierarchy. Establish/release are explicit Scene responses; carrier commits
  advance follower World positions and Compound anchors once; release commits
  the current inherited delta before removing the old carrier. Presentation
  consumes only a resolved named offset.
- Added the matching Scene authoring controls (effect plus carrier entity id),
  normal whole-Scene undo/redo, missing-carrier warnings, bounded spatial
  provenance, and render-clock sampling in Map, Scene and Zilo composition
  roots. Runtime relationships never enter MapData and Stop clears them.
- Added a restrained authored workshop environment using existing Surface,
  Reflection, Point Light, Infinite Colour, Manaic and a six-particle contact
  burst. There is no HoistSystem, CargoSystem, TransportSystem, parent,
  socket, inventory, physics, rotation or scale seam.
- Added `validation/workshop-hoist-v1.html`: 55 focused real-UI checks covering
  authoring, partial release, both interruption/resume cycles, explicit
  transfer, old/new carrier independence, cumulative World truth, no duplicate
  identity or displacement, provenance, save/reload, and byte-identical
  Stop/restart. Complete validation is **1124/1124**.
- Pressure decisions: temporary moves-with and translation inheritance
  **EARNED**; rotation inheritance, scale inheritance, persistent hierarchy,
  and sockets/grips **NOT EARNED**.

### Added — Ordinary Cargo Handoff v1

- Built one reusable three-part mechanical cargo Compound and three ordinary
  SOURCE / CHECKPOINT / DESTINATION station compositions. Two bounded Motion
  clips carry the object first horizontally and then vertically; every child
  remains an ordinary entity.
- Dogfooded the unchanged Spatial Commit seam outside character work. Early
  STOP on both legs commits the live presented sample to the disposable
  runtime World, pauses the one existing playhead, and resumes without snap,
  restart, origin reset or double displacement.
- Authored explicit source release, checkpoint handoff and destination
  placement Scene events. Manaic routes each cause only to its local existing
  Light and Surface receivers. No Move Network, CargoSystem, controller,
  destination, navigation, physics, rotation or scale seam was added.
- Added `validation/cargo-handoff-v1.html`: 40 focused real-UI authoring,
  save/reload, cumulative multi-axis travel, interruption/resume, provenance,
  DrawPlayer-independence and byte-identical STOP/restart checks. Complete
  validation is **1069/1069**.
- Spatial Commit is now evidenced as a general Cyclops runtime spatial
  primitive by both Mark II and ordinary cargo creation. Destination
  bookkeeping remains authored Scene/Motion content and no further seam was
  earned.

### Added — DrawPlayer Mark II Two-Station Spatial Continuity v1

- Built one cumulative real task from canonical Mark II: origin → Station A →
  operate A → Station B → operate B → centre settle. Both stations are
  independent ordinary three-child Compound compositions with distinct
  Surface and Point-Light identities.
- Creation proved Presentation-only travel insufficient: after one held
  displacement, a second destination and early STOP/resume could not share an
  honest current location. Promoted `SpatialCommitSystem`, a single explicit
  operation that samples one existing Motion slot, rebases its translation,
  and commits only that delta into the disposable runtime World's ordinary
  entity positions. It has no independent clock, destination, velocity, facing,
  route, controller, navigation or physics ownership.
- Scene now authors/conducts `commit-motion-translation`; Motion retains its
  original playhead and can resume a matching paused carrier. Move Network
  ignores paused carriers for current-move observation but remains the
  availability owner only. No second clock or double displacement was added.
- Dogfooded STOP halfway to A, resume, A operation interruption, early leave,
  STOP and ATTENTION during A → B, resume from both, rejected reverse/early
  operation, turn interruption, opposite-hand B operation, and a third
  relative travel to settle. Station responses remain Scene → Manaic → local
  Light/Surface owners.
- Added `validation/drawplayer-two-station-vignette.html`: 51 focused real-UI,
  cumulative-position, interruption, opposite-facing, route, provenance,
  ordinary-entity generality, save/reload and byte-identical STOP/restart
  checks. Complete validation is **1029/1029**.
- Pressure decisions: current spatial position **EARNED**; persistent facing,
  route context beyond Move IDs, general blending, numeric scoring and
  automatic routing **NOT EARNED**.

### Added — DrawPlayer Mark II Maintenance / Interaction Vignette v1

- Built one compact real task from canonical Mark II: approach a stationary
  ordinary console, stop/turn/reach, perform exactly one
  `drawplayer.operate`, then turn/return/settle.
- Replaced the old test-stage campfire only in this creation with a reusable
  three-child console made from an ordinary Surface body, Point Light status
  control and Surface plinth. The operation routes through Scene → Manaic →
  the existing Light/Surface response owners; no InteractionSystem was added.
- Extended the existing v1 network only with `approach-console` and
  `return-home` (13 Moves, 78 Links total) and one ten-step manually advanced
  Move-ID route. No pathfinding, scheduling, auto-routing, AI or movement
  controller was introduced.
- Preserved the authored/runtime boundary: the 48px approach and return are
  bounded Presentation offsets while all World positions remain unchanged.
  Scene now forwards Presentation's existing `hold` option, and its authoring
  form exposes only the already-supported ambient/transient slots plus final-
  sample hold. No animation stack or second playhead was created.
- Stress-tested ATTENTION/resume, early STOP, turn reversal, early REACH,
  mid-step CROUCH, interrupted operation and explicit resume. The pressure
  ledger records honest remaining World-position, orientation, carrier-
  cancellation and visual-continuity pressure.
- Added `validation/drawplayer-maintenance-vignette.html`: 43 focused real-UI,
  traversal, interaction, response, interruption, provenance, save/reload and
  byte-identical STOP/restart checks. Complete validation is **978/978**.
- Kept the post-creation decisions explicit: scoring **NO**, general blending
  **NO**, automatic scheduling **NO**, persistent orientation promotion **NO
  for now**, and generalized interaction conditions **NO**.

### Added — DrawPlayer Move Network v1 linked availability

- Promoted the smallest seam earned by Mark I/II: named semantic Moves and
  explicit CLEAN/WORKABLE/ROUGH/INVALID links, with optional phase-specific
  overrides. Moves reference existing Scene events and one existing Motion
  phase source; they contain no keyframes or independent playback state.
- Added a compact Map **Move Network · Choreography Web** for move/link/route
  authoring through existing undo/redo, save and reload. In PLAY it exposes the
  current Move/Motion phase, disables INVALID requests, and manually requests
  accepted moves through Scene.
- Authored the Mark II network with all eleven existing moves, 61 links and one
  five-step manually advanced route. Looping WALK remains current without
  re-triggering; routes do not auto-play and no timeline, routing, scoring,
  blending, controller, Influencer or mood system was added.
- Preserved ownership: Motion remains the sole timing/performance owner, Scene
  remains the semantic conductor, and Move Network owns only relationship and
  availability interpretation. Runtime phase/current-move/route cursor and its
  bounded 24-entry provenance history never serialize.
- Updated the pressure ledger: linked availability and durable qualitative
  compatibility are resolved, while visual snapping, phase continuity,
  retained orientation, multi-part keyframe cost and automatic choreography
  remain separate unpromoted pressure.
- Added `validation/move-network-v1.html`: 45 focused real-UI authoring,
  undo/redo, save/reload, phase availability, interruption, manual route,
  provenance and byte-identical STOP/restart checks. Complete validation is
  **935/935**.

### Added — DrawPlayer Mark II locomotion & interruption proof

- Evolved the existing 18-part Mark I creation rather than introducing another
  humanoid or character runtime. The durable result is
  `src/content/seed/drawplayer-mark-ii.map.json`.
- Authored 18 new portable clips through Cyclops Motion and adopted/bound them
  through Map/Scene: quiet IDLE, five-part forward/backward gait families,
  left/right mechanical pivots and a bounded STOP. The evolved map carries 40
  clips, 14 semantic Scene events and 398 total keyframes.
- Dogfooded repeated gait, forward/backward, lateral steps, turns, stop, reach
  and crouch from stationary/movement, rapid direction reversal, semantic
  attention interruption, and alternating Scene → Manaic footfalls.
- Promoted no runtime seam. Existing per-part Motion replacement remains
  bounded/deterministic and PLAY/STOP remains byte-identical. Visual review
  classifies mid-gait crouch and mid-turn reversal as rough rather than hiding
  them behind passing assertions.
- Updated the pressure ledger with Mark-I-only / Mark-II-only / recurring
  evidence, ten observed compatibility relationships, authoring cost and the
  evidence-based decision: **Move Network v1 is earned as a future narrow
  move-link/availability experiment, but is not implemented in this pass.**
- Added `validation/drawplayer-mark-ii.html`: 49 focused authoring, locomotion,
  interruption, Manaic, provenance and lifecycle checks. Complete validation
  is **890/890**.

### Added — DrawPlayer Mark I creation proof

- Built and visually dogfooded the first mechanical character through the real
  Play Engine path: 18 ordinary machined body parts collected as one reusable
  composition, with structured Infinite Colour, a restrained Surface core and
  ordinary heart Point Light. The finished creation is saved as
  `src/content/seed/drawplayer-mark-i.map.json`.
- Authored 22 portable existing-format Motion clips for NEUTRAL, ATTENTION,
  STEP LEFT, STEP RIGHT, REACH and CROUCH. Every action uses a visible
  entry/action/exit cadence and returns to authored neutral values.
- Performed and visually assessed Neutral → Step Left → Reach → Neutral and
  Neutral → Crouch → Step Right → Neutral in one real PLAY session. Existing
  per-entity transient Motion replacement was sufficient; no parent transform,
  skeleton, IK, blend tree, character controller or Move Network was added.
- Added the smallest creation-earned environmental seam:
  `SceneSystem` may ask `ManaicSystem.triggerImpulse` to route one truthful
  semantic cause. Manaic still owns the authored profile, spatial propagation,
  receiver delivery, lifetime and provenance. Mark I uses exactly one
  restrained footfall relationship across independent Particle, Light and
  Surface receivers.
- Kept the Scene event chooser live during PLAY as transient preview state so
  chained movements can be authored and watched. All controls that mutate
  authored Scene truth remain disabled.
- Added `DRAWPLAYER-CREATION-PRESSURE-LEDGER.md` and updated the authoring
  matrix/handoff with evidence, workarounds, severity, and explicit non-
  promotion decisions.
- Added `validation/drawplayer-mark-i.html`: 52 focused real Map/PLAY checks.
  Every prior gate remains green; complete validation is **841/841**.

### Added — Production Authoring Dogfood

- Audited what the real Map/Motion/Scene UI can author rather than inferring
  tooling from runtime classes. The maintained truth is now
  `PLAY-ENGINE-AUTHORING-CAPABILITY-MATRIX.md`.
- Added the smallest earned reusable-composition workflow: collect ordinary
  placed selections, name their local arrangement, and immediately place it
  again from the Palette. Children keep their existing system ownership.
- Added portable Motion adoption: clips saved in Cyclops Motion can be adopted
  into MapData, discovered by Scene, reloaded, played, and consumed by Zilo
  without serializing runtime playheads.
- Exposed FAIR/RANDOM core and segment definitions as ordinary placeable parts;
  the UI dogfood rebuilt Eye, FAIR, and RANDOM instead of relying on seeded
  compound placement.
- Authored a living workshop composition from independent Surface/Reflection,
  Point Light, Particles, spatial Audio, Manaic receivers, and a reusable Eye.
- Corrected Motion timeline pointer mapping on a CSS-sized canvas and preserved
  legacy MapData byte shape by omitting empty portable-asset fields.
- Added `validation/production-authoring.html`: 29 focused real-UI/lifecycle
  checks. Complete validation is **789/789**.

### Audited — DrawPlayer Display Migration Pass 8 frontier

- Reconciled the live shipping display, Pass-7 ledger and preserved DrawPlayer
  source without changing runtime code. Six responsibilities are Cyclops-owned
  and their six historical shipping owners are retired; 21 historical
  render-plan entries plus the main-expression/free-draw phase remain.
- Same-viewport live comparison preserves the DrawPlayer shell, 987 × 610
  stage, dark mechanical palette, ceiling/floor depth, central hierarchy and
  rich source foreground. Cyclops adds clearer authored room/mechanism
  structure without replacing that lineage.
- No next candidate passes isolation, current-language parity, exclusive A/B
  and meaningful bridge-reduction together. The current frontier is declared;
  background interleaving, side projection, timing meaning, projected trails
  and procedural form language must be earned by real creations.
- Preserved source tests remain **29/29** and the foreground complete suite is
  **760/760**. No Pass-9 candidate was selected.

## Foundation execution — 2026-09-05

### Audited — DrawPlayer Display Migration Pass 7 frontier

- Re-audited the Pass-6 ledger and attempted exactly the isolated historical
  `logicalRenderPlan.particles` → `drawParticleField` responsibility. It is
  still historical/overlapping and independently switchable, but it does not
  satisfy the remaining promotion gates with current Cyclops language.
- The source-backed field is not ordinary ambient decoration: its learned
  `zeroNode.lanes.field` participation, approach-camera projection,
  velocity-aligned point tails, formation spread, and per-particle measured
  size/colour response form one visual contract. Current authored emitters can
  provide bounded world or screen particles, structured Infinite Colour, and
  ordinary motion, but not that contract without new particle/projection and
  historical-composition bridging semantics.
- Replacing the field with the existing room motes or detail glints would make
  DrawPlayer visibly simpler, while still leaving the historical composition
  responsible for deciding when the field participates. It would therefore
  fail both visual parity and meaningful bridge-reduction requirements.
- No production owner, A/B route, renderer path, entity, test, or validation
  count changed. Historical `drawParticleField` remains the sole owner. The
  ledger records AUTHORING/CAPABILITY plus composition-coupling pressure, and
  Pass 7 declares the current migration frontier rather than adding a
  speculative trail/projection subsystem.
- The unchanged focused Zilo gate remains **295/295**; the complete executable
  baseline was rerun and remains **760/760**.

### Created — DrawPlayer Display Migration Pass 6

- Re-audited the post-Pass-5 ledger and selected exactly
  `logicalRenderPlan.passiveAtmosphere` → `drawPassiveMusicAtmosphere`. Earlier
  floor, edge, side, horizon, and ceiling-point migrations leave this passive
  enclosure contribution cleanly isolated; reflective sides, BPM/floor work,
  and ceiling expression remain coupled and source-owned.
- Shipping retires only the historical passive-atmosphere render entry. The
  already-authored `zilo-room-ambient-light` and bounded `zilo-room-motes`
  emitter now own the role through existing Presentation, Manaic, LightSystem,
  ParticleSystem, structured Infinite Colour, and CanvasRenderer behavior. No
  new entity, response language, analyser, renderer, or foundation system was
  added.
- `?drawplayerReference=passive-atmosphere` restores the preserved historical
  function while withholding exactly those two Cyclops entities. Shipping does
  the inverse, so there is one production owner and transient A/B state.
- Quiet and controlled measured-presence A/B comparison retained atmospheric
  enclosure, room hierarchy, mode legibility, and sparse motion with a slightly
  calmer Cyclops result. Real shipping-path dogfood used three stereo MP3s
  (Papa Gee 115:51, Shockin B 61:46, Nicky Blackmarket 77:36) plus the
  contrasting five-second PCM source. Direct changes, mid-track seeking,
  natural completion, FAIR/RANDOM/VIBE, windowed/AMBIENT fullscreen, pause
  settling, save/reload, provenance, and byte-identical Stop/restart are green.
- The replacement adds no runtime work: both entities were already shipping.
  Retiring the old function removes two full-canvas radial fills, 32 procedural
  nodes, two side gradients, and fourteen side strokes from every source frame.
- The opaque base backdrop was explicitly attempted through current
  composition and retained. The flattened Cyclops output is composited after
  historical foreground layers, so an opaque Cyclops backplane would overpaint
  them. That is proven COUPLING pressure, not permission for a speculative
  compositor seam.
- Six focused checks promote the slice: Zilo gate **295/295**; complete
  executable total **760/760**.

### Created — DrawPlayer Display Migration Pass 5

- Re-audited the Pass-4 ledger after the preceding ownership changes and
  selected exactly `logicalRenderPlan.ambient` → `drawAmbientSideHue`. Its
  broad side-colour role is now independently expressible because horizon,
  floor, edge, and ceiling-point responsibilities already have single owners.
- Shipping retires only the historical `ambient` render-plan output. Two
  existing side Surfaces plus two invisible authored upper-flank Point Lights
  now own the role through Presentation, structured Infinite Colour, Manaic,
  LightSystem, and CanvasRenderer; no gradient calculation or new system was
  copied from DrawPlayer.
- `?drawplayerReference=side-ambience` restores the preserved historical layer,
  disables the two Cyclops Surface responses, and withholds the two dedicated
  Light sources. Shipping does the inverse, so the A/B paths are visually
  mutually exclusive and comparison state remains transient.
- Quiet and controlled measured-presence A/B inspection retained the broad
  left/right colour relationship and room hierarchy with a slightly calmer
  Cyclops result. FAIR/RANDOM/VIBE, windowed presentation, AMBIENT fullscreen,
  save/reload, provenance, and byte-identical Stop/restart remain intact. The
  performance cost is bounded to two ordinary Surface responses and two Point
  Lights already handled by existing owners.
- Seven focused checks promote the slice: Zilo gate **289/289**; complete
  executable total **754/754**.

### Created — DrawPlayer Display Migration Pass 4

- Re-audited the Pass-3 ledger and selected exactly the isolated
  `edgeVibrance` render-plan responsibility. Shipping retires
  `drawEdgeVibrance`; four existing authored enclosure rails now preserve its
  boundary role through Presentation, structured Infinite Colour, restrained
  Point Lights, Manaic, LightSystem, and CanvasRenderer.
- `?drawplayerReference=edge-vibrance` restores only the historical field while
  withholding the four Cyclops owners. Shipping does the inverse, guaranteeing
  no duplicate contribution and keeping comparison state transient.
- The replacement accepts only the existing broad measured-presence meaning.
  Quiet/windowed and AMBIENT-fullscreen A/B inspection retained a coherent,
  restrained enclosure; FAIR/RANDOM/VIBE, transitions, save/reload, and clean
  Stop/restart remain intact.
- Real shipping-player dogfood used the 77:36 Nicky Blackmarket recording, the
  61:46 Shockin B recording, and the contrasting five-second sonification WAV.
  Smoothed overall ranged roughly 0.33–0.61 across sampled passages while the
  four edge owners stayed coherent; pause settled overall to ~0.023 with no
  live edge response, and natural completion plus FAIR/RANDOM/VIBE traversal
  remained responsive.
- Hardened `IntentSystem` stamps to remain strictly monotonic when several real
  inputs land within one browser clock quantum. This restores deterministic
  newest-intent replacement without adding a queue or changing movement truth.
- Seven focused checks promote the slice: Zilo gate **282/282**; complete
  executable total **747/747**.

### Created — DrawPlayer Display Migration Pass 3

- Selected exactly the historical ambient-floor colour field after verifying
  the Pass-2 ledger. Shipping retires `drawAmbientFloorHue`; existing authored
  floor and threshold entities plus two ordinary lower-flank Point Lights are
  now the single production owner through Presentation, Infinite Colour,
  Manaic, LightSystem, and CanvasRenderer.
- `?drawplayerReference=ambient-floor` restores only the preserved historical
  field while withholding the Cyclops response and sources. Shipping does the
  inverse, so comparison never doubles the contribution and remains transient.
- The replacement is calm at silence, responds selectively to measured overall
  presence, and receives the existing track HANDOFF/ARRIVE meanings. Its
  authored arrangement survives save/reload; Stop/restart restores one owner
  with byte-identical World truth.
- Seven focused checks promote the slice: Zilo gate **275/275**; complete
  executable total **740/740**.

### Created — DrawPlayer Display Migration Pass 2

- Re-audited the operational migration ledger and considered the reflective
  side canvas, ceiling expression, and horizon bridge. Selected exactly the
  floor/ceiling horizon bridge because it is an isolated render-plan
  responsibility that materially establishes the room seam and already
  overlaps the authored Cyclops enclosure.
- Shipping now retires `drawHorizonBridge` and promotes the existing authored
  `horizon-bridge` into the sole production owner. It remains an ordinary
  Surface/renderable with structured Infinite Colour, one very restrained
  Point Light, and selective measured-structure plus transition response
  through existing Presentation, Manaic, LightSystem, and CanvasRenderer
  ownership. No bridge renderer, new system, analyser, or foundation seam was
  added.
- `?drawplayerReference=horizon-bridge` restores only the historical bridge
  while withholding the Cyclops fixture and its light response. Shipping does
  the inverse, so the A/B harness cannot render two horizon owners. The query
  is transient and cannot enter MapData or durable product memory.
- Direct A/B inspection found the same 987 × 610 horizon placement, enclosure
  silhouette, floor/ceiling depth relation, and restrained colour role. The
  Cyclops result is deliberately calmer under quiet audio and remains coherent
  through AMBIENT and contain-fit fullscreen.
- Seven focused checks promote the slice: Zilo gate **268/268**; complete
  executable total **733/733**.

### Created — DrawPlayer display → Cyclops Migration Proof v1

- Audited the recovered centre-display render plan as visual responsibilities
  instead of treating it as one renderer-shaped rewrite. The resulting ledger
  distinguishes already Cyclops-owned, historical-only, overlapping,
  intentionally retained, and obsolete work.
- Selected exactly one overlapping responsibility: the embedded ceiling
  star/point-light field. The historical renderer's 52 procedural points are
  now inactive in the shipping path; four existing ordinary `ceiling-point`
  room fixtures own the restrained replacement.
- Each point keeps an authored position/depth, structured Infinite Colour
  identity, and a tiny ordinary Point Light. Fine audio detail reaches only
  selected central points through the existing semantic event → Manaic →
  Influence/Light path. No analyser, star system, display-specific renderer,
  or duplicated colour/light calculation was added.
- A source-backed A/B route remains available with
  `?drawplayerReference=ceiling-stars`: it restores the historical ceiling
  field and withholds the four Cyclops points, guaranteeing one active owner in
  either comparison mode. Shipping uses the Cyclops owner only.
- Direct visual comparison found the same ceiling-depth and fine-detail role,
  with a calmer sparse result that stays subordinate to the room and selected
  mechanism. The authoritative 987 × 610 composition, contain-fit fullscreen
  projection, source shell, and all unmigrated display responsibilities remain
  unchanged.
- Seven focused checks promote the slice: Zilo gate **261/261**; complete
  executable total **726/726**.

### Created — Zilo AMBIENT Surround Reception v1

- Replaced the shipping DrawPlayer display's historical direct writes to
  `--edge-ceiling-hue`, `--edge-floor-hue`, `--edge-accent-hue`, and
  `--edge-energy` with one tiny read-only Zilo product receptor. The preserved
  surround CSS remains; only the source of its dynamic AMBIENT values changed.
- `ZiloCyclopsDisplay` now publishes a bounded presentation-ready descriptor:
  three already-resolved hues, one presence scalar, settled/active state, and
  concise Track Identity / Environmental Memory / presented-mechanism
  provenance. It exposes no World, entity/compound list, receiver array, raw
  audio, raw Infinite Colour structure, or renderer implementation detail.
- Cyclops Presentation, Infinite Colour, Light, Surface, Reflection, Motion,
  Scene, and the living display remain authoritative. Zilo owns only the
  CLEAN/DEPTH/AMBIENT preference, outer chrome, fullscreen, and the mechanical
  application of the resolved descriptor. No AmbientSystem, colour interpreter,
  lighting pass, world-to-UI framework, or reactive CSS engine was added.
- Publication is capped to a 180 ms cadence, material-change thresholds suppress
  CSS churn, and both producer/receptor histories are capped at 16. The maximum
  edge contribution remains deliberately faint. CLEAN and DEPTH remove all four
  variables; Stop publishes zero, clears history, and isolates the receptor.
- Track Identity and the one existing Environmental Memory trace reach the edge
  only through their resolved Cyclops presentation. SETTLE/HANDOFF/ARRIVE needs
  no surround timeline. Quiet audio decays through the existing signal path and
  leaves only the room's restrained settled plateau.
- Fullscreen adds a subtle resolved-colour surround behind the unchanged 987 ×
  610 logical display. Contain-fit projection remains unchanged across physical
  viewport shapes. Historical source/reference files remain present; only the
  one obsolete dynamic-edge responsibility was retired from the shipping path.
- Visual promotion used the four existing real stereo MP3s (62–120 minutes),
  FAIR/RANDOM/VIBE, real direct/Next transitions, measured Track Identity,
  Environmental Memory, pause/silence, CLEAN/DEPTH/AMBIENT, windowed and
  fullscreen. Compared with the historical ~0.229 direct edge energy, resolved
  reception stayed near 0.030–0.041 and read as embedded room light rather than
  an unrelated neon border.
- Twelve focused checks promote the slice: Zilo gate **254/254**; complete
  executable total **719/719**.

### Created — Zilo Track Identity v1

- Added a small product-owned `ZiloTrackIdentity` composition. An exact stable
  local track key deterministically selects left/right placement among authored
  alternatives; eight genuine measured samples allow the existing factual
  low/mid/high balance (or close balance) to select one authored response
  family. Unheard tracks remain in the neutral Zilo room.
- Authored eight restrained sustained response names across the existing Living
  Display v2 room. They use structured Infinite Colour fragments and small
  brightness relationships only. Presentation, Light, Surface, Reflection, and
  CanvasRenderer retain all interpretation/rendering ownership; mode mechanisms
  remain track-independent.
- Track-transition SETTLE clears the outgoing identity and ARRIVE commits the
  prepared incoming identity. If measured evidence becomes sufficient during
  the handoff, the pending identity refines without presenting early. Rapid
  replacement and display Stop/restart leave no stale response.
- Reused Durable Memory & Resume v1 evidence without extending its schema.
  Stable seed, authored choice, receivers, and presentation winners remain
  transient. Exact path/name + size + modified-time re-import recomputes a known
  identity; similar-name collisions stay neutral and unrelated.
- The sole general seam earned was permitting content-authored sustained
  Presentation responses even when their names do not exist in the engine-wide
  default vocabulary. This keeps Zilo product names out of Cyclops defaults and
  adds no TrackIdentitySystem, theme engine, analyser, or colour owner.
- Real dogfood used four stereo MP3s between 62 and 120 minutes, sampled at nine
  spaced playback positions each. All four related radio sets measured honestly
  low-dominant; two left/right spatial alternatives were observed, and no fake
  mid/high variety was manufactured. The variation remained subtle across rapid
  transitions in the same room.
- Eleven focused checks promote the slice: Zilo gate **233/233**; complete
  executable total **698/698**.

### Created — ZiloPlayer Durable Memory & Resume v1

- Audited all existing browser persistence before implementation. The former
  `ziloplayer.preferences.v2` key held mode/presentation/volume/display;
  `drawplayer.zilo.v1` (plus its v6/v7 fallbacks) remains the recovered
  display's separate source-owned visual cache. Library `File` objects and
  revocable `blob:` URLs were already runtime-only.
- Added one small Zilo-owned `ZILO_DURABLE_PRODUCT_MEMORY_V1` JSON record with
  explicit version 1 and bounded data. It holds explicit preferences, track
  descriptors, likes, genuine playback outcomes, FAIR counts keyed by track
  identity, and factual VIBE starts/completions/skips/transitions/four-band
  summaries. It is not a Cyclops serializer and never enters World/MapData.
- Local-track reconnection reuses the existing path/name + byte size + modified
  time identity. Title alone never reconnects evidence. Re-importing an exact
  file restores likes, FAIR balance, and VIBE evidence; a same-named file with
  different size remains a new track.
- Restart always opens with an empty playable Library and no media source. The
  dormant player may name the remembered last track and asks for local music to
  be re-added; a match receives a fresh object URL and loads ready without
  autoplay. No file handle, object URL, path permission, or playback position
  is claimed durable.
- Active playback is saved only as the factual `INTERRUPTED` history outcome.
  Audio magnitude, media-element state, transition/arrival state, VIBE winners,
  Eye/pointer attention, Manaic/Particle/Light response, and runtime presentation
  are deliberately excluded. Missing, malformed, and unsupported-version data
  fail safely to defaults; the old preference record is adopted without a
  generalized migration framework.
- Real dogfood used the 115-minute local MP3 `Papa Gee - Kool London -
  2nd August 2015.mp3`: import → VIBE → like → genuine play → reload produced a
  truthful unavailable/dormant state, then exact re-import restored the like
  and listening relationship without autoplay.
- Sixteen focused checks promote the slice: Zilo gate **222/222**; complete
  executable total **687/687**. No database, filesystem-permission service,
  cloud/account layer, playlist, service worker, or Cyclops system was added.

### Created — Zilo Direct Presence v1

- Reused the recovered DrawPlayer display's existing pointer listener and
  contain-fit Logical Display Unit conversion. Each physical event is resolved
  against the current canvas rectangle into the authoritative 987 × 610
  logical space, then passed through the existing Cyclops Camera for world
  position; window, responsive, presentation, and fullscreen pixels never
  become World truth.
- Added one thin source-display callback into Zilo's existing semantic Eye
  boundary. No `InputSystem 2`, Zilo interaction owner, gaze engine, picking,
  camera path, click behavior, or foundation system was introduced.
- VIBE alone may acknowledge presence with the existing left/centre/right LOOK
  clips. Entry waits 240 ms, movement must cross 92 logical pixels, reacquisition
  is capped to 720 ms, and the response settles after 760 ms (or 180 ms after
  leave). The pointer stays visually absent.
- Direct presence has LOOK priority 46: above calm idle/listening attention,
  below CONSIDERING/FOUND/UNCERTAIN product meaning. Track-transition phases
  immediately clear it and hold reacquisition for a short bounded settle, after
  which a still-present pointer may be noticed again.
- FAIR and RANDOM receive no new pointer response. No Manaic impulse, local
  light, Surface/Reflection change, particles, or audio alteration was added;
  measured music continues independently through its existing owners.
- Bounded inspection preserves display-local physical sample → logical point →
  Camera world point → semantic input → Eye winner. Pointer state/history is
  transient, capped at 24 entries, cleared by Stop, and absent from authored
  MapData. Responsive and fullscreen projection, jitter, stationary settling,
  leave, priority, transitions, mode isolation, lifecycle, and byte-identical
  World truth are covered.
- Thirteen focused checks promote the product slice: Zilo gate **206/206**;
  complete executable total **671/671**. Visual dogfood in VIBE fullscreen
  confirmed a brief “noticed” movement that returns to rest rather than cursor
  control. No environmental response was needed for v1.

### Created — Library Presence & Track Arrival v1

- Connected the preserved DrawPlayer Library, Now Playing area, and existing
  living display with one Zilo-owned, session-local arrival record. Genuine
  phases are AVAILABLE, SELECTED, LOADED, PLAYING, PAUSED, COMPLETED, and
  SKIPPED; a rapid pre-play replacement is recorded truthfully as REPLACED
  rather than as a skip.
- Selection provenance remains DIRECT, PREVIOUS, NEXT, or natural FAIR/RANDOM/
  VIBE. A VIBE decision id is carried only when VIBE actually chose the track.
  Loading still creates no play count, history entry, measured signature, or
  VIBE listening evidence.
- The source-backed display receives distinct `track:selected`, `track:loaded`,
  and genuine `playback:playing` signals. Original shell styling is preserved;
  a restrained state accent now relates the current Library row, Now Playing,
  and the physical display edge without duplicating metadata in the canvas.
- Genuine playing emits one authored `zilo:track-arrival.playing` impulse.
  Existing Manaic, ambient Light, floor Surface, and Reflection ownership
  produce the small room acknowledgement. Selection/loading remain quiet
  product acknowledgements and do not fabricate audio activity or particles.
- Prior starts and measured sample count expose only `known-through-listening`
  versus `insufficient-evidence` in bounded inspection. No visual ranking,
  hash colour, generated theme, metadata lookup, or musical inference was
  introduced.
- Import, folder intake, drop, duplicate handling, and search leave a loaded or
  playing arrival untouched. New items become merely AVAILABLE; an empty
  library stays dormant with the original add-music guidance.
- Arrival history is capped at 24 records and 16 phases per record. It links
  track key, selection cause, media state, measured-path snapshot, session
  history id, listening outcome, and VIBE evidence while remaining outside
  World/MapData. Stop clears active Cyclops receiver impulses; reload starts an
  empty product session.
- Ten focused checks cover the new product behavior. Focused Zilo gate:
  **193/193**; complete executable total: **658/658**. No LibrarySystem,
  metadata service, persistence layer, media database, or Cyclops foundation
  seam was earned.

### Created — Zilo Presence Choreography v1

- Authored three related homes inside the existing Living Display v2 room:
  FAIR rests slightly left in a balance cradle, RANDOM slightly right in a
  turning cradle, and VIBE occupies the central observer cradle. The offsets
  are ordinary compound placement, not another spatial or layer system.
- Mode changes now use a restrained, bounded presence handoff. The outgoing
  mechanism settles, the incoming mechanism is withheld for 90 ms, both share
  the room briefly, and the outgoing mechanism is withheld at 260 ms. Product
  mode and Scene authority still change immediately; playback is never delayed.
- Reused the generic `withheld` Presentation response as the only eligibility
  seam. LightSystem and ReflectionSystem continue to consume resolved
  presentation state, so a withheld mechanism and its light/reflection output
  cannot compete visually while its ordinary entities remain in the World.
- VIBE can acknowledge FAIR or RANDOM with the existing Eye LOOK vocabulary:
  focus-left toward FAIR or focus-right toward RANDOM before withdrawal. No
  generalized gaze target, mechanism messaging, choreography owner, timeline,
  or animation blend stack was added.
- Added two replaceable presentation timers and an explicit generation token.
  Rapid FAIR/RANDOM/VIBE changes cancel an unfinished arrival, label it
  withheld, and allow only the latest product choice to become Present. Track
  Transition Performance remains a separate semantic performance.
- Presence inspection is bounded to 24 entries and records request, decision,
  home, state, cause, and generation. It is transient product presentation;
  STOP clears timers/history and authored World/MapData remains byte-identical.
- Dogfooded six varied real MP3/M4A tracks through pause, Next, direct selection,
  rapid mode replacement, and VIBE AMBIENT fullscreen. The room stayed one
  continuous place and repeated handoffs remained short enough not to dominate
  the listening session.
- Fifteen focused checks cover all six handoff directions, authored homes,
  resting/focal/withheld state, brief overlap, Eye acknowledgement, Light and
  Reflection staging, audio eligibility, interruption, track-transition
  coexistence, provenance, STOP/restart, and World/MapData separation. Focused
  Zilo gate: **183/183**; complete executable total: **648/648**. No new Cyclops
  foundation seam was earned.

### Created — Zilo Session Flow v1

- Added a compact Recent / Now / Possible Next view to the preserved DrawPlayer
  right panel. It describes the current listening session without turning the
  product into a queue manager or a debug log.
- Playback history now records genuine browser outcomes and frozen selection
  provenance: PLAYING, PAUSED, COMPLETED, or SKIPPED together with DIRECT,
  PREVIOUS, NEXT, FAIR, RANDOM, or VIBE. Loading a file still has no play
  meaning, resume does not create a second play, and a later mode change cannot
  rewrite how an earlier track was selected.
- Added read-only traversal previews. FAIR may show the least-played eligible
  track or truthful eligible count; RANDOM explicitly stays unknown until
  traversal; VIBE shows a candidate only when already-observed session evidence
  distinguishes one. Preview never commits a choice or trains VIBE.
- Kept session state product-owned, bounded to 30 history entries, and
  runtime-only. At the product layer only mode, presentation, volume, and
  display preference remain durable; the recovered display's separate bounded
  visual cache is unchanged. Local file handles, object URLs, likes, history,
  VIBE evidence, and every transient expression remain session-local and never
  enter MapData.
- Real-player dogfood covered first playback, sustained listening, pause/resume,
  seeking, natural completion, rapid Next/Next/Previous, direct selection, all
  three modes, search, and adding music while playback continued. Session truth
  and the living display stayed coherent through each interruption.
- Extended listening exposed one creation-level fatigue issue: the existing
  four-second decorative mechanism pulse was too repetitive. Its authored
  cadence is now 20 seconds; audio measurement, traversal, and Cyclops system
  architecture are unchanged.
- Seventeen focused checks cover truthful outcomes, future uncertainty, mode
  boundaries, interruption, runtime/persistence separation, bounded provenance,
  and quiet startup. Focused Zilo gate: **168/168**; complete executable total:
  **633/633**. No SessionSystem or new Cyclops foundation seam was earned.

### Created — Zilo Living Display v2

- Promoted the already-authored Zilo room through the existing transparent
  Cyclops composition receptor. The visible product now receives ordinary
  room Surfaces, fixtures, Lights, reflections, motes, and the selected
  mechanism in one resolved frame; no new renderer or room system was added.
- Re-authored the 987×610 room as three intentional spatial regions: a quiet
  backplane/enclosure, a recessed central mechanism mount, and a rough floor/
  threshold with sparse foreground perspective marks. Tiny Y offsets preserve
  the established same-anchor discipline.
- Added one steady focal Point Light beside two restrained side lights and the
  existing ambient source. Only the ambient source accepts broad measured
  presence; mechanism Lights keep their existing structure response.
- Floor and threshold retain low-opacity rough image reflection. Vertical side
  materials deliberately opt out of the Reflection V0 horizontal flip rather
  than presenting a false side-plane reflection.
- Reduced continuous ambient motes to 1.8/sec with a 20-particle cap. The
  existing measured high-frequency detail burst remains unchanged.
- The existing source-display receptor now uses source-over composition so
  dark authored Surfaces can form a physical recess. It still performs no
  Light, Surface, Reflection, colour, particle, Motion, or mechanism math.
- Dogfooded five varied real MP3/M4A tracks across FAIR, RANDOM, VIBE, quiet and
  dense passages, transitions, and the preserved 987×610 frame. The result is
  calmer, more physically legible, and keeps the three modes in one room.
- Seven focused checks cover spatial regions, room presence, bounded lights/
  particles, reflection restraint, and exact MapData save/reload. Focused Zilo
  gate: **151/151**; complete executable total: **616/616**. Rapid navigation
  also treats a superseded browser play request as bounded cancellation rather
  than reporting a false playback failure. Expression deduplication now uses
  authoritative signal-path plus sequence identity, so replacing a signal
  source cannot suppress a genuine first measurement with a reused sequence.

### Created — ZiloPlayer VIBE Attention Performance v1

- Authored a restrained Mechanical Eye language for genuine VIBE activity:
  IDLE, LISTENING, CONSIDERING, FOUND, UNCERTAIN, and HANDOFF.
- Reused only the existing neutral/open/close/focus MotionClips and the promoted
  LOOK/BLINK/PUPIL resolver. IDLE settles centrally, genuine `playing` holds a
  calm listening posture, candidate evaluation briefly looks left, observed
  continuity looks right, and honest fallback re-centres.
- The existing Track Transition Performance supplies the close/open handoff.
  Playback and metadata never wait for Eye animation, and measured audio keeps
  its independent, restrained pupil channel.
- Direct/Previous replacement, rapid VIBE skips, pause, mode change, and Stop
  deterministically clear unfinished cues with existing reset/retrigger
  behavior. No animation queue or general blend stack was added.
- Bounded Observation now exposes product cause → Eye semantic request →
  winning channel/Motion. All attention remains runtime-only and leaves World/
  MapData byte-identical. FAIR and RANDOM behavior is unchanged.
- Dogfooded six real MP3/AAC tracks through the shipping player, including
  repeated VIBE skips, pause during consideration, and VIBE→RANDOM replacement;
  the live player reported no browser errors.
- Focused Zilo gate: **143/143**. All 465 non-Zilo checks remain unchanged;
  current executable total: **608/608**.

### Created — ZiloPlayer VIBE Continuity Memory v1

- Added one bounded, session-local ZiloPlayer memory for the narrow product
  question “which available track is most likely to continue this listening
  session coherently?” It is product state, not a Cyclops system and not AI.
- Evidence is limited to genuine browser `playing` starts, completed plays,
  interrupted departures, session likes, successful previous→next playback,
  recent path, and bounded averages of the existing measured overall/low/mid/
  high channels. No mood, genre, BPM, key, emotion, or energy label exists.
- VIBE scores candidates with a small inspectable rule: repeated successful
  continuity, completed-versus-skipped outcomes, a modest like contribution,
  and measured four-band distance only when both tracks have real samples.
  Fixed evidence produces a deterministic decision.
- Insufficient or non-discriminating evidence is admitted explicitly and
  falls back to forward library order. The current track is never eligible;
  one or two recent distinct tracks are withheld according to library size,
  and forward-order tie-breaking keeps neutral candidates reachable.
- Candidate provenance is capped at 16 entries, decision history at 12,
  playback history at 30, transition history at 24, and each track signature
  at a rolling 256 samples. The normal engine card shows one concise reason.
- The existing Eye LOOK state represents VIBE attention, while its existing
  BLINK/PUPIL transition language acknowledges selection and genuine arrival.
  Confidence remains truthful in provenance; no cognition animation was added.
- VIBE evidence follows the winner into Track Transition Performance. A late
  browser `playing` event can no longer override a newer pause intent; a real
  play request is required to resume the transition's playing state.
- Memory survives display Stop/start within the local session but is not saved.
  Reload begins empty; no recommendation/evidence state enters World or MapData.
  FAIR and RANDOM traversal code is unchanged.
- Dogfooded six real stereo MP3/AAC tracks. First use reported LEARNING and
  followed order; a skip lowered preference, a completion improved it, recent
  choices were withheld, and a like helped without overpowering a skip.
- Focused Zilo gate: **128/128**. All 465 non-Zilo checks remain unchanged;
  current executable total: **593/593**.

### Created — ZiloPlayer Track Transition Performance v1

- Added one small product-owned composition for the genuine track-change
  event: SETTLE immediately, HANDOFF after 90 ms, and ARRIVE from 360 ms.
  Metadata and playback never wait for the performance.
- All selection routes use the same request boundary while retaining their
  truthful reason: natural completion records the active FAIR/RANDOM/VIBE
  selector; direct selection, Next, and Previous remain explicit controls.
- FAIR uses its existing neutral/flow language, RANDOM neutral/reform/turn,
  and VIBE the existing Eye performer with authored BLINK/PUPIL handoff and
  arrival inputs. EventBus/Manaic produces restrained Light and Surface
  acknowledgement; existing domain owners retain interpretation.
- Interruption uses two replaceable timers plus the existing Motion-slot and
  Manaic-pulse replacement rules. Rapid Next→Next and Next→Previous cancel the
  prior arrival deterministically; mode changes, pause, seek, and errors
  resolve without an animation queue or blend stack.
- Autoplay arrival waits for a genuine browser `playing` event when necessary,
  bounded by 1.2 seconds and resolved immediately by pause/error. It never
  fabricates audio values or delays media playback. Real MP3 and AAC dogfood
  proved the slower AAC path arriving after a measured 746 ms wait.
- Transition traces retain only twelve requests and eight interactions per
  request. Stop clears the trace/timers, and no transition state enters MapData.
  The focused Zilo gate is **114/114**; all 465 non-Zilo checks remain
  unchanged; current executable total: **579/579**.

### Created — ZiloPlayer Expression Composition v1

- Promoted no new engine system. The first production music-expression
  composition uses the existing measured signal, EventBus/Manaic, Influence,
  Light, Surface/Reflection, Particles, Scene/Motion, Infinite Colour, Eye,
  and compound-presence owners.
- The four truthful channels now have deliberately different roles: overall
  gives restrained ambient presence; low adds bounded reflective weight; mid
  gives the selected mechanism structural expression; high permits a sparse
  three-particle accent. Independent thresholds and cadences keep presence and
  expression selective.
- FAIR reuses its calm pulse, RANDOM its reform, and VIBE a short low-priority
  pupil focus beneath its persistent LOOK state. Playback actions remain the
  BLINK/PUPIL success cue; traversal is unchanged.
- Dogfooded the shipping local-media path with six stereo sources spanning
  vocal pop, bass-heavy rap, a quieter mix, dense drum-and-bass, a 32-minute
  house/garage mix, and AAC-in-M4A. Pause settled to neutral; fullscreen kept
  the logical display and restrained surround.
- The focused Zilo gate was then 92/92. All 465 non-Zilo checks remained
  unchanged; then-current executable total: **557/557**.

### Created — genuine measured-audio expression

- Dogfooding proved that the recovered DrawPlayer renderer already owned the
  authoritative media-element Web Audio graph and genuine frequency samples;
  the missing seam was read-only access from the authored Cyclops world, not a
  second analyser or a larger analysis architecture.
- Added one cached `CYCLOPS_MEASURED_AUDIO_SIGNAL_V1` snapshot containing only
  bounded overall, low, mid, and high measurements. Explicit 90 ms attack / 520
  ms release smoothing lets silence settle to neutral and makes no BPM, mood,
  genre, key, emotion, or other inferred claim.
- Added a creation-local Zilo expression bridge. Authored cadence records turn
  measured body/detail changes into existing EventBus/Manaic meaning; existing
  Influence/Light and Particle owners perform the response. FAIR and RANDOM
  reuse their Scene/Motion events, while VIBE gives the Eye pupil a restrained,
  low-priority focus response rather than a beat-driven blink.
- The bridge retains only twelve provenance records and adds no audio node,
  render path, World mutation, or serialized runtime state. Real playback of
  the available five-second PCM source proved non-zero measured values and
  receiver traces, followed by a clean neutral state.
- Expanded `validation/ziloplayer-integration.html` from 71 to 86 checks. All
  465 non-Zilo checks remained unchanged; then-current executable total:
  **551/551**.

### Created — real-playback living-display pass

- Dogfooded the actual ZiloPlayer with a real local 44.1 kHz PCM track through
  its file intake, media element, seek, volume, traversal, presentation, and
  fullscreen paths. The recovered DrawPlayer display already supplied genuine
  Web Audio frequency/waveform input, so no new audio-analysis system was
  created.
- Promoted one creation-earned renderer seam: `CanvasRenderer` can optionally
  produce a transparent, tile-free frame while its normal world-render defaults
  remain unchanged. `ZiloCyclopsDisplay` uses that output only as a composition
  receptor and withholds its duplicate room picture through existing
  Presentation presence state.
- The source-backed logical display now composites the selected real Cyclops
  compound inside `WORLD_CONTENT`. FAIR flow/pulse, RANDOM turn/reform, and
  VIBE Eye open/close plus semantic blink/pupil remain owned by their existing
  Compound, Scene, Motion, Eye, Light, Surface, Reflection, Particle, and
  Infinite Colour paths. Product code supplies only genuine mode/media events.
- Expanded `validation/ziloplayer-integration.html` from 66 to 71 checks for
  transparent authored output, non-opaque composition, visible media-state/
  analyser provenance, seeking, and VIBE pause. All 465 non-Zilo checks remain
  unchanged; current executable total: **536/536**.

### Corrected — confirmed richer DrawPlayer centre display now ships in ZiloPlayer

- Stopped the historical search after the user identified
  `/home/tom/Documents/Codex/2026-08-26/make-a-mp3-player-with-multiple` as
  the authoritative DrawPlayer source content. The confirmed `app.js` hash is
  `c3151460585c624d4c1e995b427a3da20310f2c945c384aaecce6b52bc54d398`.
- Replaced the simplified visible Cyclops room with the actual source-backed
  DrawPlayer centre display. Its logical room, reflective sides, lighting,
  live geometry, colour, movement, source phrases, pointer response, audio
  analysis, and FIELD / DEPTH / GEOMETRY + input-focus controls now render on
  ZiloPlayer's existing `#visualCanvas`; no screenshot or raster recreation is
  involved.
- Omitted only the old monolithic player head. `ZiloLibrary`, `ZiloShuffle`,
  and `src/zilo/main.js` still own the one product UI, one media element,
  transport, files, FAIR / RANDOM / VIBE, history, preferences, presentation,
  and fullscreen. A thin adapter passes track identity and display lifecycle
  into the source display.
- Retained `ZiloCyclopsDisplay` as the non-visible semantic donor for current
  Compound/Scene/Motion/Eye/Light/Surface/Reflection/Particle/MapData proofs.
  This is an explicit incremental-migration bridge, not a claim that the large
  historical renderer has already been rewritten into Cyclops.
- The confirmed source is 29/29, the expanded Zilo product gate is 66/66, and
  all 465 non-Zilo checks remain green: **531/531** current total.

### Earlier correction — original DrawPlayer shell is the ZiloPlayer baseline

- Replaced the reconstructed Zilo shell with the original working DrawPlayer
  document structure and stylesheet as the shipping implementation baseline.
  The three-column Library / Player / Shuffle Engine layout, exact matte/acid
  language, thin rules, recessed display object, control placement, responsive
  breakpoints, and original interaction IDs now come from the source itself,
  not from a visual approximation.
- Kept the original archive untouched. Its 29 source checks were green before
  migration. The shipping `zilo.html` applies only required product changes:
  ZiloPlayer naming, RANDOM in place of PURE, honest non-inferential VIBE,
  aspect-preserving 987 × 610 presentation, and restrained fullscreen /
  CLEAN / DEPTH / AMBIENT controls inside the original ellipsis interaction.
- Migrated product behavior behind those original selectors into the existing
  `ZiloLibrary`, `ZiloShuffle`, and `main.js` boundary. File/folder/drop
  intake, duplicates, search, track list, transport, direct volume, likes,
  history, display on/off, and useful mode explanations retain the original
  interaction surface. A browser `playing` occurrence—not file loading—owns
  traversal/history meaning.
- At this checkpoint `ZiloCyclopsDisplay` still supplied the visible room and
  the richer original renderer had not yet been migrated. The source-display
  correction above supersedes that temporary visual result.
- Added `validation/all.html`, a sequential runner for all assertion-bearing
  browser suites. The source-baseline Zilo product proof is **62/62** and all
  465 non-Zilo checks remain green: **527/527** current total. Light, Particle,
  Surface/Reflection, and Willow visual harnesses also boot and render without
  console errors.

### Added — Eye Semantic Performance V0

- Added one optional authored semantic definition for the existing Mechanical
  Eye. Real EventBus occurrences and explicitly labelled states create
  session-only performance instances over three bounded channels: LOOK,
  BLINK, and PUPIL.
- `EyePerformanceSystem` owns only performance lifetime, deterministic channel
  conflict, retrigger replacement, safe invalid-data fallback, and structured
  inspection. Existing MotionClip/Presentation owns animation; World,
  rendering, Scene, and product ownership remain unchanged.
- Added a small selection-scoped Cyclops Map panel using registered Motion
  references and normal undo/redo/serialization. Runtime instances never enter
  MapData; Stop clears them; legacy Eye content remains valid.
- Play Engine and ZiloPlayer resolve the same MapData and semantic input through
  the same system. `validation/eye-semantic-performance-v0.html` adds 26/26
  checks, bringing the then-current foundation suite to **497/497**.

### Added — Perceptable Reactive-World Showcase V0

- Added one checked-in toy-scale Map authored through normal Play Engine
  paint, placement, Inspector, Particle, Manaic, and Scene controls. Soft
  Water, sharp Polished Metal, restrained Hearth Stone, daylight/night Point
  Lights, a small cyan Particle burst, Dark Mirror, and the existing
  Mechanical Eye remain ordinary independent content and owners.
- One real movement commit creates a local response tail with near/far arrival
  contrast. Canvas-region assertions prove the moment is readable without
  debug UI; structured inspection explains the same moment when enabled.
- Added `validation/perceptable-showcase-v0.html`: 31/31 checks, including
  normal authoring, exact checked-in output, save/reload, non-destructive
  Influence, optional-domain failure, explicit Stop cleanup, and ZiloPlayer
  parity. All prior 440 checks remain green: **471/471** total.

### Added — Reactive World Compound Proof V0

- Added a normally authored checked-in integration Map proving one Movement
  commit can drive one bounded propagating Impulse through independent
  Particle, Light, Surface/Influence, and planar Reflection owners while the
  Mechanical Eye's Scene/Motion performance remains independent.
- Extended F3 inspection to begin at the Movement commit and show the real
  event/profile/Impulse route. Play Stop now explicitly calls existing
  Particle, Reflection, and Presentation resets before discarding the runtime
  clone, alongside existing Manaic and Light cleanup.
- Added `validation/reactive-world-compound-v0.html`: 34/34 checks. All prior
  406 checks remain green: **440/440** total.

### Added — Movement Source V0

- The existing MovementSystem now owns one optional `movement:committed`
  occurrence emitted only after a successful direct semantic move actually
  changes position and reaches its target. Raw input, Intent, interaction
  approach, blocked, cancelled, and zero-distance movement remain silent.
- Existing Manaic authoring can bind the source-independent commit to the
  ordinary profile. Provenance retains the movement, binding, profile, and
  Impulse chain; no movement-owned presentation fields or effects were added.
- Added `validation/movement-source-v0.html`: 24/24 checks. All prior 382
  checks remain green: **406/406** total.

### Added — Manaic Propagation V0

- Extended existing Manaic profiles with backward-compatible `instant` or
  `propagating` delivery and positive finite propagation speed. Propagating
  Impulses are bounded long-lived radial arrival records; they do not delay or
  redefine their source EventBus occurrence.
- Static V0 receiver geometry is snapshotted once, while live response
  capability/configuration is resolved safely at arrival. Deleted or failing
  receivers are isolated. Distance falloff remains unchanged and independent
  of speed.
- Added up to 16 concurrent waves with deterministic drop-new degradation.
  Separate arriving waves overlap through existing Light/Surface Influence
  targets and the Particle-owned budget; Manaic gains no response simulation.
- Added delivery authoring/undo/redo, structured wave/receiver inspection,
  and a CanvasRenderer-owned editor-only debug overlay. MapData saves rules,
  never wave state; Stop prevents late arrivals; Play and ZiloPlayer share the
  same update and arrival path.
- Added `validation/manaic-propagation-v0.html`: 33/33 checks. All prior 349
  checks remain green, for **382/382** checked behaviours total; the four
  canvas-only visual harnesses load with zero browser errors.

### Added — Influence V0

- Added one domain-neutral runtime scalar target resolving current authored
  base plus identified temporary contributions in deterministic id order.
  Invalid contributions are isolated; signed values, independent removal,
  live-base evaluation, and cheap metrics are supported.
- Migrated the already-promoted Light and Surface response paths onto the
  shared mechanism without changing their semantics. Their systems still own
  property meaning, contribution timing/retriggering, clamps, and expression.
- Added generic-versus-domain inspection for both Map traces. No general
  authoring editor, clock, persistence, caching, or non-scalar value type was
  introduced.
- Added `validation/influence-v0.html`: 22/22 checks. All prior 327 checks
  remain green, for **349/349** checked behaviours total.

### Added — Surface Response V0

- Added an optional, disabled-by-default impact response to ordinary Surface
  entities using the existing real `reflectivity` material scalar. The
  repository has no scalar emission model, so no placeholder emission feature
  or control was invented.
- Reused ReflectionSystem as the existing combined Surface/material runtime
  owner. Manaic delivers only Impulse strength; ReflectionSystem owns the
  per-entity temporary contribution, lifetime, retriggering, validation,
  material result, and provenance; CanvasRenderer continues to own pixels.
- Map now exposes only enabled, peak contribution, and duration plus a live
  `base + temporary = expressed` inspection trace. Shared definitions remain
  isolated, authored base stays live, and runtime response state never enters
  MapData.
- Added real preview, undo/redo, reload, Play/Stop, current planar Reflection,
  failure-isolation, legacy, and ZiloPlayer parity proof. Also corrected the
  Reflection V0 harness to use the owning iframe's render clock and to
  distinguish Play target cleanup from the newly active editor preview target.
- Added `validation/surface-response-v0.html`: 25/25 checks. The prior
  302/302 remain green, for **327/327** checked behaviours total.

### Added — Manaic V0 and minimal Light Response V0

- Added one optional, authored `world:impact` → bounded spatial Impulse rule.
  The existing Mine action produces the real source event independently of
  Manaic; Rock keeps only its direct local shake/tint response.
- Added `ManaicSystem` as a translation/routing owner only. It uses the real
  World radius query and linear attenuation, then calls explicit Particle and
  Light response APIs. It does not render, simulate responses, mutate authored
  truth, or bind Reflection.
- ParticleSystem applies speed/direction only to a temporary burst instance.
  LightSystem owns a retriggerable decaying overlay over an unchanged authored
  Point Light base. Response-domain failures are isolated.
- Added compact Map rule/preview authoring, explicit Point Light response
  authoring, existing undo/redo and MapData round trip, debug/provenance, Play
  lifecycle, and shared standalone/Living Scene/ZiloPlayer wiring.
- Added `validation/manaic-v0.html`: 34/34 checks. Particle V0 remains 21/21,
  Reflection V0 remains 24/24, and the prior 223/223 packaged regression
  remains green, for **302/302** checked behaviours total.

### Added — Reflection System V0 planar current-world path

- Promoted the existing `ReflectionSystem` rather than replacing it. An
  ordinary Surface may now opt into one bounded, one-sided planar reflection
  whose plane follows the Surface's current transform.
- `Camera` derives a transient reflected view and `CanvasRenderer` reuses its
  normal world path to render the same current World and presentation moment
  into a renderer-owned target. No second World, simulation/update, reflected
  Entity, or recursive render path exists.
- Current Motion, Light, structured Surface colour, depth/occlusion, and the
  same live Particle pool reach the derived view through their existing
  owners. Target failure drops only decoration and retains the base Surface.
- Added Map capability authoring with existing undo/redo and serialization,
  structured provenance and budget metrics, deterministic one-view bounds,
  Stop-time target release, and matching ZiloPlayer consumption without
  changing its 987×610 logical display.
- Added `validation/reflection-v0.html`: 24/24 checks. Particle V0 remains
  21/21 and the prior packaged regression remains 223/223, for **268/268**
  checked behaviours total.

### Added — Particle System V0 authoring and product parity

- Audited the real repository before implementation; the executable packaged
  baseline was 223/223. Added `CYCLOPS-FOUNDATION-EXECUTION.md` as the compact
  dependency-ordered recovery record.
- Added a small Particle Definition panel to Cyclops Map for bounded point
  bursts, using the existing normalized `EmitterDefinition` and real
  `ParticleSystem` preview rather than a second preview renderer.
- MapData now carries optional authored `particleDefinitions`; an ordinary
  placed emitter references one by id. Undo/redo, localStorage, JSON reload,
  Play/Stop, missing-reference safety, and legacy maps without this field are
  preserved.
- Added opt-in controlled seeds for repeatable previews and semantic parity
  checks. Ordinary runtime randomness is unchanged. Capacity overflow remains
  decoration-only and now exposes dropped-spawn pressure through budgets and
  provenance.
- ZiloPlayer consumes the same authored Particle definitions through the same
  ParticleSystem contract. `validation/particle-authoring.html` proves the
  complete path with 21/21 checks; the existing 223/223 regression remains
  green, for **244/244** checked behaviours total.

**Project renamed: Cyclops Engine → Cyclops Play Engine**, effective as of
the Cyclops Particles milestone below. Every entry prior to this one was
written under the "Cyclops Engine" name; nothing about the engine's
identity or architecture changed beyond the name itself.

## Post-freeze creation pass — 2026-09-04

Creation-first use of Living Scene 01 and Cyclops Map exposed small
authoring-integrity gaps and identified Audio's already-documented placed-
instance gap as the next earned extension; no foundational system was added.

### Added — first ZiloPlayer vertical slice

- Added `zilo.html` and a restrained ZiloPlayer shell with a stable 987 × 610
  logical display, local-file library, play/pause/previous/next/seek/volume,
  FAIR/RANDOM/VIBE selection, and CLEAN/DEPTH/AMBIENT presentation levels.
- Added one deliberately thin `ZiloCyclopsDisplay` adapter. It places the
  existing Mechanical Eye, FAIR Infinity, and RANDOM Spiral compound
  definitions and composes the existing World, CanvasRenderer, Scene, Motion,
  Infinite Colour, LightSystem, ReflectionSystem, and Presentation owners.
  There is no Zilo renderer, flattened icon, duplicated system, or child-count
  knowledge in player behavior.
- Added honest first-pass traversal semantics: FAIR chooses among least-played
  tracks, RANDOM makes an ordinary random choice without immediate repetition,
  and VIBE preserves local sequence as a lightweight continuity cue. VIBE does
  no inference, analysis, AI, or Manaic work.
- Mode and transport events conduct existing authored performances (`fair.flow`
  / `pulse` / `reset`, `random.turn` / `reform` / `reset`, and the Eye's open /
  close / focus motions). The authored mechanisms retain their structured
  Infinite Colour, Light, Surface, and Reflection behavior.
- Added `validation/ziloplayer-integration.html`: 32/32 checks. The unchanged
  Play Engine baseline remains 191/191, for **223/223** packaged checks total.

### Added — compound composition / reusable group placement

- Added the deliberately small `CompoundRegistry`: definitions name ordinary
  entity definitions and local offsets from an anchor; placed instances carry
  only `{id, definitionId, anchor, childIds}` authored metadata on `World`.
- Cyclops Map now discovers reusable compositions in its palette, places all
  ordinary children in one command, selects/highlights a composition through
  any child, translates or deletes it as one undoable action, and still exposes
  the real selected child to the existing Inspector.
- Added serialization/reload and PLAY-clone support for arrangement metadata.
  Scene, Motion, LightSystem, ReflectionSystem, Surface/Infinite Colour, and
  CanvasRenderer remain unaware of compounds and continue to own each child's
  behavior. V1 deliberately omits nesting, inheritance, variants, overrides,
  rotation, and scale.
- Migrated Mechanical Eye, FAIR Infinity, and RANDOM Spiral saved Maps to one
  named compound instance each without changing appearance, parts, motions,
  lighting, reflection, or authored Y-order offsets.
- Added `validation/compound-composition.html`: 50/50 checks across all three
  mechanisms. The previous 141/141 packaged baseline also remains green, for
  **191/191** total.

### Added — FAIR Infinity and RANDOM Spiral production assets

- Added `shuffleSymbolSeed.js` plus reusable `fair-infinity-v1.map.json`
  and `random-spiral-v1.map.json`. FAIR is a 24-segment balanced lemniscate
  around a reflective core; RANDOM is a 28-segment expanding mechanical
  spiral. Both use only ordinary circle geometry, structured Infinite Colour,
  one existing Surface receiver, and one ordinary Point Light. No font glyph,
  raster asset, Fair/Random/Shuffle system, icon renderer, or ZiloPlayer code
  was added.
- Added four restrained Scene-conducted performances per asset: FAIR
  `neutral/flow/pulse/reset`; RANDOM `neutral/turn/reform/reset`. Travelling
  motion is four phase-offset instances of the existing Motion vocabulary,
  not a new clock or group-animation implementation.
- Added focused real-Map validations with 23 checks each and an 11-check
  three-asset family validation. Together with the existing 84 checks, all
  packaged runnable validation is green at 141/141.
- Repeated production use now provides concrete evidence that grouped
  composition placement is materially painful: FAIR and RANDOM require 26
  and 30 saved entity entries, and the Eye requires ten world entries. A
  small, general compound composition/prefab placement seam is now an earned
  recommendation for a future milestone, but was not implemented here.
  Same-anchor Surface/entity ordering also recurred, but tiny authored
  offsets remain sufficient; it is not yet an earned renderer change.

### Added — first Cyclops-native production asset: Mechanical Eye

- Added `src/content/mechanicalEyeSeed.js`: eight ordinary, registry-backed
  geometry parts with structured Infinite Colour identities, one existing
  SurfaceDefinition for the lens, six existing MotionClip performances
  (`NEUTRAL`, `OPEN`, `CLOSE`, `FOCUS LEFT/RIGHT/CENTRE`), and one
  SceneDefinition that conducts them. A normal placeable Point Light supplies
  restrained internal illumination. No EyeSystem, ZiloPlayer code, special
  renderer, animation clock, or reflection path was introduced.
- Added `src/content/seed/mechanical-eye-v1.map.json`, the reusable v1
  composition. Its machined housing, translucent lens, four rotated aperture
  blades, iris, pupil, and independent light remain separate authored
  Entities with stable asset/assembly/role identity.
- Visual dogfooding exposed a real current limitation: Map has no compound
  prefab/group placement and same-anchor Surface/entity ordering has no
  explicit authored layer control. V1 stays honest by using the existing Map
  as its reusable composition format and tiny authored Y offsets for the
  saved draw order. No speculative prefab or layering subsystem was added.
- Added `validation/mechanical-eye-production.html`. Its 25 passing checks
  drive the real Map through place/edit/undo/redo/save/reload/PLAY, exercise
  every Eye performance through Scene + Motion, verify real LightSystem and
  ReflectionSystem response, preserve structured colour and ownership, and
  prove byte-identical STOP restoration. All five packaged prior regressions
  also remain green: 84/84 runnable checks total.

### Fixed

- ScenePanel now preserves its Edit/PLAY enabled state across every
  re-render. During PLAY, controls that mutate authored Scene truth stay
  disabled while the real runtime-only “Trigger now” preview remains
  available.
- Selecting a Scene whose environment or response targets do not resolve
  in the current map now produces an immediate visible warning list in
  ScenePanel. Missing entity IDs, position entities, and zero-match target
  tags are shown before PLAY instead of being discoverable only through
  runtime console warnings.

### Validation

- Added `validation/integrity-scene-panel.html`, a dependency-free harness
  over the real `map.html`. It verifies unresolved reference sightability,
  the PLAY authoring lock, live Scene triggering, and clean STOP restoration
  with eight passing checks.
- Added `validation/provenance-readiness.html`, a dependency-free harness
  over the real Living Scene 01. Its ten passing checks verify that ordinary
  presentation, Reflection, Particle, Audio, and Observation preserve their
  real source relationships without duplicate truth or inspection side
  effects.
- Corrected `CYCLOPS-HANDOFF.md` to distinguish the producing workspace's
  historical Playwright results from scripts actually shipped in this
  extracted package.

### Added — receptor-ready provenance (no new foundational system)

- `ParticleSystem.getEmitterProvenance()` exposes an opt-in, read-only view
  of each emitter expression's authored Definition, source Entity, cause,
  space, and current position. Renderer-ready particles retain their
  definition/source/cause keys but still have no gameplay identity.
- `AudioSystem.getVoiceProvenance()` exposes authored Definition/effect,
  cause, bus/space, resolved position, and the real position Entity while
  deliberately withholding Web Audio nodes and mutable voice internals.
- Scene- and Presentation-triggered transient particle bursts now preserve
  their source Entity id. These seams prepare existing clean tracks for a
  future Zilo/Bind receptor without building that receptor, a second World,
  or a second calculation path.

### Added — Cyclops Map Audio Source authoring

- Added a placeable, ordinary `audio-source-campfire` Entity. Its
  `audioSource` component stores only authored loop Definition identity and
  instance gain; position/state remain ordinary World truth.
- Added a registry-backed Audio Source Inspector section. Loop choices come
  from real looping `AudioDefinition`s, missing references remain visibly
  missing, and gain/definition edits reuse the existing undoable generic
  component command.
- Added `startAuthoredAudioSources()`, a thin PLAY composition bridge over
  `AudioSystem.startLoop()`. Audio still owns Voices and spatial playback;
  the helper performs no audio calculation and writes no World state.
- Added `validation/audio-map-authoring.html`. Eight passing checks cover
  registry discovery, Inspector authoring, non-default gain serialization,
  JSON reload, real positioned playback, authored gain, and byte-identical
  STOP restoration.

### Added — Point Light authoring completion and campfire dogfood

- Audited the requested Map Lighting milestone against the real engine and
  kept its already-earned scope: Point Light only. Position, ON/OFF state,
  intensity, range, serialization, PLAY ownership, spatial falloff, Depth,
  and flicker already existed; no duplicate Light implementation was added.
- Added the one missing useful field to the existing Point Light Inspector:
  a named Infinite Colour influence selector sourced directly from
  `NAMED_INFLUENCES`. Existing structured influences remain preserved and
  visible rather than being silently replaced. No fictional Kelvin control,
  Spot Light, or Directional Light was introduced.
- Added `validation/campfire-map-composition.html`. Its ten passing checks
  create a campfire from three ordinary, independently placed Entities
  (Campfire Embers/world visual + Audio Source + Point Light), exercise
  Light editing/undo/redo/save/reload, verify real LightSystem falloff plus
  simultaneous Audio/Particles in PLAY, and prove clean STOP restoration.
  There is no `CampfireSystem` and no compound source of truth.

### Added — Surface authoring audit and emitter-to-surface dogfood

- Audited Map Surface/Material authoring before extending it. The existing
  SurfaceDefinition/SurfaceInstance split, registry presets, Inspector
  overrides, undo/redo, serialization, ReflectionSystem interpretation,
  LightSystem sampling, and CanvasRenderer drawing already form the small,
  genuine authoring seam requested. No second material system, node editor,
  placeholder slider, or editor-owned rendering calculation was added.
- Added `hearth-stone` / `surface-hearth-stone` as reusable content through
  that existing seam. It is a restrained stone floor with structured
  Infinite Colour base data and the renderer's existing light/environment
  response; it defaults to highlight-only response and contains no
  campfire-specific runtime logic.
- Expanded `validation/campfire-map-composition.html` to fifteen passing
  checks over four independently placed Entities: Hearth Stone Surface +
  Campfire Embers + Campfire Audio Source + Point Light. The real Map UI
  authors non-default Surface and Light values, undo/redo and JSON reload
  preserve them, PLAY proves Point Light → Surface response beside Audio +
  Particles, and STOP restores byte-identical authored truth.
- Made the four packaged browser validations deterministic when browsers
  throttle animation frames in hidden test iframes. Their frame wait now
  has a short timer fallback; the provenance proof explicitly advances the
  real ReflectionSystem once before inspecting its output. Production
  clocks and engine behavior are unchanged.

### Added — Map Reflection authoring completion

- Audited ReflectionSystem, Surface state, Map Inspector, serialization,
  PLAY, and CanvasRenderer. The author-facing controls already existed and
  were genuine: enabled state, reflectivity, roughness, reflection opacity,
  distortion amplitude, and image-reflection eligibility. No new reflection
  subsystem, PBR vocabulary, quality setting, or editor-side calculation was
  added.
- Closed the one real content seam: Hearth Stone's existing image-reflection
  checkbox previously led to a definition capped at zero reflected sources.
  The definition now allows at most two nearby World sources while remaining
  image-reflection-off by default, rough, low-reflectivity, and faint. An
  author can deliberately enable a restrained reflection without turning the
  floor into chrome.
- ReflectionSystem now resolves a Surface's structured Infinite Colour base
  into its pixel-ready descriptor for the image path. The authored object is
  preserved on the Entity; CanvasRenderer receives a resolved colour and
  continues to own only Canvas drawing.
- Added `validation/reflection-map-authoring.html`. Its eighteen passing
  checks cover placement and spatial relation, clean component tracks,
  Inspector edits, undo/redo, serialization/reload, real PLAY activation,
  a bounded direct-reference ReflectionSystem source, structured colour,
  restrained response, Light/Audio/Particles coexistence, no reflected
  Entity duplication, and byte-identical STOP restoration.

## Cyclops Integrity v0.1 — Foundation Consolidation & Work Handoff

Not a new expression system — a repair and handoff pass over everything
built so far, closing the "Integrity Pass handoff" debt named at the end
of the Audio milestone below. **The smallest clean repairs, never
speculative new foundations.** Full detail lives in the two new top-level
docs this milestone adds: `CYCLOPS-ARCHITECTURE.md` (as-built architecture,
restated invariants, ownership matrix, final round-trip matrix) and
`CYCLOPS-HANDOFF.md` (repo structure, exact test commands, honest test
status, categorized debt register, Foundation Freeze decision — **Freeze
is declared** for this milestone; see that document's own criteria
walkthrough).

### Fixed

- **Cyclops Light's Map round-trip bug** (`src/content/entities.js`): the
  `light` ContentRegistry registration never threaded `params` through to
  `create()` and had no `extractParams` hook, so a placed Light's
  authored `colorInfluence`/`intensity`/`range`/`depthReach`/`flicker`
  silently reverted to definition defaults on every SAVE → RELOAD, while
  position/state happened to survive (handled generically, outside
  `params`). Fixed by adding a real `extractParams` and threading `params`
  through `create`. Verified with a real Playwright round trip using a
  NON-DEFAULT authored value, a real JSON stringify/parse pass, and a
  repeated-round-trip drift check (`test_integrity_roundtrip.js`). The
  `Infinity` ⇄ `null` `JSON.stringify` edge case in `depthReach` was
  audited and found already handled correctly by the existing `??`
  pattern — verified, not re-fixed.
- **A real Inspector/undo ordering bug**: undoing two back-to-back field
  edits on the same entity only reverted one of them. Root cause: a
  focused number/text input retains the BROWSER'S OWN pending native
  `change` tracking even after a synthetic `dispatchEvent('change')`
  already committed that value; rebuilding the Inspector DOM on undo (to
  refresh displayed values) implicitly blurs the field, firing the
  browser's delayed native `change` AFTER the model was already reverted,
  silently re-committing the just-undone value. Fixed with a
  `flushPendingEdits()` method (`Inspector.js`, and the new `ScenePanel.js`)
  that blurs any focused field BEFORE an undo/redo mutation runs, not
  after (`main.js`'s `doUndo`/`doRedo`). Covered by
  `test_integrity_roundtrip.js`.
- **A stale test assertion** in `test_light_integration.js` (TEST 12) was
  itself asserting the OLD, buggy, lossy round-trip behavior
  (`rebuiltColorInfluence === 'ember'`, the definition default) — updated
  to assert the correct post-fix value (`'daylight'`, the actually
  authored value), with a note explaining the history so a future reader
  doesn't mistake the correction for a new regression.
- **A CSS layout regression found while building the Scene panel** (not a
  pre-existing bug — introduced and caught within this same milestone):
  adding the new Scene panel as a `flex-direction: column` sibling let
  `#map-body` shrink below `#map-canvas`'s real fixed pixel size on a
  modest window height, causing the canvas to overflow its container and
  get partially clipped/hit-test-blocked by `overflow: hidden` — a click
  near the canvas's nominal top-left landed on the header behind it
  instead. Fixed with `#map-body { min-height: 500px; }` and
  `.cyclops-map-scene-panel { flex: 0 1 auto; max-height: 220px; }` (the
  panel yields space under pressure; the canvas never does). Found and
  verified via `getBoundingClientRect()`/`elementFromPoint()` diagnostics,
  not guesswork; confirmed fixed by re-running the two suites it broke
  (`test_scene_integration.js`, `test_audio_integration.js`).

### Added — Cyclops Scene binding authoring (Cyclops Map)

- **`src/map/ui/ScenePanel.js`**: a small, structured, registry-driven
  authoring form for Scene event bindings — deliberately not a node
  graph/scripting IDE. Edits the exact `{event, cooldownMs, responses[]}`
  shape `SceneDefinition`/`SceneSystem` already use; every dropdown
  (system, effect/definition) is sourced from a real registry
  (`SceneSystem.RESPONSE_SYSTEMS`, `listEmitterDefinitions()`,
  `listMotionClips()`, `listAudioTargets()` — the latter no longer an
  inert seam), never hand-typed; a missing/stale authored reference shows
  as a visible "⚠ not found" option, never silently swapped for something
  else; a "Trigger" button fires the binding against the real running
  `SceneSystem` during PLAY for instant feedback.
- **`World.sceneDefinition`** (`src/world/World.js`): an optional,
  plain, JSON-safe per-map override of a registered Scene's bindings,
  saved/reloaded by `MapSerializer` exactly like every other authored
  field and re-registered into `SceneRegistry` on load.
- **`commands.js`'s `SetSceneDefinitionCommand`**: one whole-
  `SceneDefinition`-snapshot undo/redo command per finished edit — reused
  for every ScenePanel edit rather than decomposing into per-field
  commands, and run through Cyclops Map's existing `CommandHistory`
  (no parallel undo mechanism).
- Two real interaction bugs found and fixed while building the panel: a
  destructive field-reset when re-selecting the same dropdown value
  (Playwright's `selectOption()`, and some real re-selection flows, fire
  `change` even when the value is unchanged) and a new-event sentinel
  being incorrectly overwritten by a "fall back to first known binding"
  guard.

### Added — whole-engine integrity verification (no new systems)

- `test_integrity_stress.js`: combined-load and ownership tests run
  against Living Scene 01 itself (per this milestone's explicit "do not
  build a separate benchmark scene" instruction) — a semantic-count proof
  (10 triggers of the same cause produce exactly 10 Observations, never
  more, never fewer), a bounded-Observation-buffer proof under 500 rapid
  emits, an event-storm/per-frame-budget proof (40 triggers in one tick
  respect `EVENT_BUDGET_PER_FRAME`), and cross-system ownership
  cancellation (Scene exit correctly cancels a layered Audio effect's
  not-yet-started scheduled layers).
- A documented measurement-methodology finding, not a bug: a zero-delay
  repeated-Scene-reset stress loop showed apparent monotonic Audio
  voice-count growth; this was an artifact of not giving Web Audio's
  async fade-then-`onended` voice release any real wall-clock time
  between iterations, not a leak — confirmed clean (bounded,
  non-growing) once the loop was given ~80ms of real spacing. Recorded in
  `CYCLOPS-ARCHITECTURE.md`'s Ownership Matrix so a future test author
  doesn't misdiagnose the same artifact.
- **Presentation provenance** — documentation and light source
  verification only, explicitly NOT a new system: confirmed (by reading
  real source, not by assumption) that Reflection's source references,
  Particles' `sourceEntityId`, and Audio's `definitionId`/
  `positionEntityId` all already preserve real source-identity
  relationships, satisfying this milestone's explicit "document and
  verify, do not build Bind/Zilo" constraint. See
  `CYCLOPS-ARCHITECTURE.md`'s "Presentation provenance" section.

### Not built (explicitly out of scope this milestone)

Any Map instance-authoring surface for Audio (still none — a documented
scope limitation, not new debt), Scene environment authoring through the
Map UI (the panel authors event bindings, not environment membership),
a universal/reflection-based serialization framework for `MapSerializer`
(the small per-definition `extractParams` hook pattern was judged
sufficient), any Cyclops Bind/Zilo observer system, and a project-wide
response-field naming normalization. See `CYCLOPS-HANDOFF.md`'s debt
register for the complete, categorized list, including what's
intentional scope vs. a real tracked gap.

### Test coverage

`test_integrity_roundtrip.js` (13 assertions), `test_scene_binding_authoring.js`
(20 assertions), `test_integrity_stress.js` (parts A-G). Every
pre-existing suite re-run as regression with zero regressions: `test_map.js`,
`test_map_surface.js`, `test_depth.js`, `test_art.js`, `test_motion.js`,
`test_ring_color.js`, `test_ripple.js`, `test_completed_flash.js`,
`test_feedback.js`, `test_willow_integration.js`, `test_light_integration.js`
(12 assertions, one corrected per "Fixed" above), `test_particle_integration.js`,
`test_surface_integration.js`, `test_scene_integration.js`,
`test_audio_integration.js`. All green, 0 console errors, 0 page errors,
as of this entry.

## Cyclops Audio v0.1 — Responsive, Layered, Semantic Sound Expression

Cyclops Play Engine's first sound. **SOUND EXPRESSES AN OCCURRENCE. IT
DOES NOT CREATE THE OCCURRENCE.** Another expression track beside Motion/
Infinite Colour/Depth/Light/Particles/Surface/Reflection — never gameplay
authority, never in the rendering critical path, and Rule Zero holds:
Audio never delays input, and a missing/broken Web Audio API degrades
every public `AudioSystem` method to a safe no-op rather than a crash or
a blocked Scene event. **Audio may fail. Play may not.**

### Added — Cyclops Audio

- **`src/audio/AudioAsset.js` / `AudioDefinition.js` / `AudioEffect.js` /
  `AudioRegistry.js`**: the same DEFINITION/INSTANCE split every prior
  milestone established, with ASSET (raw sound data) kept strictly
  separate from DEFINITION (how Cyclops uses it — bus/space/volume/pitch/
  priority/maxVoices/retriggerMs/distance/depthInfluence) and EFFECT
  (several Definitions layered with authored per-layer delays into one
  occurrence). This repository ships no binary audio files — every v0.1
  Asset is a SYNTHETIC, deterministically-generated `AudioBuffer` (plain
  per-sample math: decaying noise bursts, frequency-sweep clicks), the
  same buffer type a real decoded file would produce, so nothing
  downstream (Definition, AudioSystem, Scene, Presentation, Observation)
  knows or cares how a sound was made. Centralized seeded randomness
  (`createSeededRandom`, a small mulberry32 PRNG) is the ONE source for
  every variant/pitch roll — never scattered `Math.random()` — proven
  repeatable under a fixed seed.
- **`src/audio/AudioSystem.js`**: the runtime. One shared `AudioContext`
  and small bus graph (`source → per-voice gain[/filter][/pan] →
  category bus (sfx/ambient/music) → master → destination`); a
  non-blocking first-gesture unlock (`pointerdown`/`keydown`/`touchstart`,
  capture phase, never `preventDefault`s or delays the same gesture's own
  handling); World-space spatialization (two-radius linear distance
  attenuation + stereo pan, both from the SAME injected
  `getListenerPosition`) versus Screen-space (direct, centred, never
  affected by Player/Camera movement — the honest model for an
  environment-wide event like Thunder, which has no single World
  position); an OPTIONAL, hard-bounded (<=35% gain reduction, lowpass
  floor >=900Hz) secondary Depth influence that always COMBINES with
  World distance and never replaces or is derived from it —
  `visualDepth` never "magically" becomes a filter cutoff on its own; a
  fully deterministic voice budget (global ceiling 24, plus each
  Definition's own `maxVoices`) that steals the lowest-priority
  (ties: oldest) voice with a short fade rather than an audible pop,
  proven directly against both the per-Definition and global ceilings;
  AudioContext-time layered scheduling
  (`source.start(ctx.currentTime + delayMs/1000)`, never a `setTimeout`
  forest); ownership-tagged voices so `stopAllForOwner` can cancel every
  voice a Scene instance ever started — including a layered effect's
  not-yet-started delayed layers — the instant that Scene exits; and
  `dispose()`, which fully releases an old instance's AudioContext so
  repeated full-World resets / repeated Play sessions never accumulate
  orphaned, still-open contexts.
- **Scene integration, the SAME dispatch table**:
  `SceneSystem._dispatchResponse`'s existing `switch` gained one more
  case, `'audio'` — the identical fail-safe pattern every other case
  already has. Living Scene 01's `environment.lightning` binding — 2
  direct responses before this milestone — now fires 3: Light, Motion,
  and Audio's new `thunder` effect (crack immediate, body +260ms, tail
  +820ms), still exactly ONE semantic `scene.event` Observation
  (`responsesDispatched: 3`). Scene's `environment` concept gained
  `ambientAudio: [{definitionId, positionEntityId}]` — Living Scene 01's
  campfire loop starts, world-positioned, exactly once at ENTER
  (idempotent under `reset()`) and stops via the same `stopAllForOwner`
  every other cleanup path already uses.
- **Local (non-Scene) triggering**: a Presentation response may declare
  `visual.audio: 'id'` — read directly by `PresentationSystem
  ._triggerTimed`/`_emitPresentationTwin` (never a second Observation)
  the same way `particles`/`motionClip` already are. Tree's chop impact
  (a 3-variant set), Door's open/close toggle (one shared sound, a
  documented v0.1 scope choice), and Water's splash (fired alongside the
  Surface's own existing ripple disturbance on the same `press` response)
  all use this path. Proven directly: the Observation still names WHICH
  sound expressed a cause even when `AudioSystem` itself throttles/fails
  to actually play it — **Audio quality may fall. Meaning may not.**
- **`src/content/audioSeed.js`**: every hand-authored AudioAsset/
  AudioDefinition/AudioEffect for Living Scene 01 — `campfire-crackle`
  (ambient loop), `tree-impact` (3-variant sfx), `door-toggle`,
  `water-splash`, and `thunder` (the 3-layer screen-space effect).
- **F3 debug panel**: `DebugOverlay` gained a Cyclops Audio section —
  context state, active voices against the global ceiling, a per-bus
  breakdown, started/rejected this frame, active loop count, decoded-
  buffer cache size, last dispatch time, plus a bounded technical trace —
  optional and quiet whenever no `AudioSystem` is passed in.
  `AudioRegistry.listAudioTargets()` exposes every registered id/label/
  bus/space for a future authoring dropdown (nothing consumes it yet —
  see "Cyclops Integrity Pass" below).
- **`src/map/PlayMode.js`**: wired an `AudioSystem` per Play session
  (constructed before Scene, disposed on Stop — the same leak fix as
  `src/scene/main.js`'s own full-World reset), a `KeyM` mute-toggle debug
  key, and — while wiring Audio in — fixed a pre-existing gap where Play
  mode never called `SceneSystem.update()` at all (meaning Scene's
  per-frame event budget never reset in Play mode specifically; harmless
  in practice since nothing in v0.1 content fires events fast enough to
  hit that budget in Play, but a real gap now closed).

### Not built (explicitly out of scope this milestone)

Real audio files (every asset ships synthetic), true 3D/HRTF
spatialization or reverb/environmental acoustic modelling (World-space is
a simple two-radius linear falloff plus stereo pan), a dynamic/adaptive
music system (the `music` bus exists; nothing authors on it), NPC
hearing/AI sound-awareness, and any Cyclops Map authoring UI for Audio at
all (no placed-instance override surface exists for Audio the way one
does for Light/Particles/Surface — see "Cyclops Integrity Pass" below).

### Integrity Pass handoff (not implemented this milestone)

A dedicated, code-verified accounting of cross-cutting debt — round-trip
fidelity (Cyclops Map cannot author a single new sound today), Scene/Map
authoring debt (`listAudioTargets()` is an inert seam; Door's shared
toggle sound), a registry naming inconsistency (`positionEntity` vs.
`positionEntityId` across Scene response data and AudioSystem's own API),
a performance/observability gap (the steal-fade's transient voice-count
overshoot isn't separately reported; no dedicated Hard-Invariant-17-style
perf regression test exists for Audio the way one does for Scene), a
documentation-staleness note (Scene's own README section still named
Audio as future work until this pass corrected it), concrete test gaps
(`available:false`/no-Web-Audio path, non-master bus volume,
`stopAllForEntity`), and one named ownership compromise (local one-shots
are never auto-stopped if their entity is removed mid-playback) — written
to prepare a future, dedicated "Cyclops Integrity Pass" milestone. See
README "Cyclops Integrity Pass" for the complete list.

### Test coverage

`test_audio_integration.js` (16 checks, driving the real, running
`scene.html` and `map.html` through Playwright — real AudioSystem/
SceneSystem/PresentationSystem, nothing mocked). Covers: unlock +
environment loop idempotency; the mandatory Thunder integration test
(all 3 layers dispatch through Scene's existing table as ONE semantic
Observation, and every layer completes/releases with zero leaked
voices); World-vs-Screen's structural distinction; Depth influence's
exact bounded curve; the deterministic voice-budget/stealing policy at
both the per-Definition and global ceilings; `retriggerMs` hygiene; the
local-trigger "meaning may not fall" proof; the mandatory ownership-
cleanup proof (Scene exit cancels a Thunder's not-yet-started layers);
malformed data safety; mute/volume isolation from authored volumes;
seeded-randomness reproducibility; the AudioContext-leak fix across
repeated full-World resets; and, in `PlayMode`, AudioSystem construction,
the `KeyM` mute toggle, the same leak fix across repeated PLAY/STOP
cycles, and a Scene-less map still constructing a clean, silent
AudioSystem. Zero regressions across all 14 prior suites — including
`test_scene_integration.js`, whose three hardcoded "2 responses"
assertions were updated to 3 to track Living Scene 01's lightning binding
now dispatching Light+Motion+Audio, a content-shape change tracked in the
test, never a dispatch-mechanism regression.

## Cyclops Scene v0.1 — Living Composition Foundation

Cyclops Play Engine's first composition layer. Not another graphical
effect, not a renderer, not a Map replacement, not a gameplay scripting
language, and not a mega-system absorbing World/Presentation/Motion/
Colour/Depth/Light/Particles/Surface/Reflection — **SCENE CONDUCTS. THE
SYSTEMS PERFORM.** Every call SceneSystem makes is a call the engine
already exposed (`lightSystem.fireLightning`, `particleSystem.triggerBurst`,
`presentationSystem.fireResponse`/`playMotion`,
`reflectionSystem.triggerDisturbance`); Scene never calculates light, never
updates a particle, never animates, never calculates reflection, never
recolours art directly, and never duplicates Presentation's own
immediate-expression role.

### Added — Cyclops Scene

- **`src/scene/SceneDefinition.js` / `SceneRegistry.js`**: the same
  DEFINITION/INSTANCE split Surface/Particles/Motion/Art already
  established. A `SceneDefinition` is plain, normalized, JSON-safe
  authored data (`{id, label, map, environment, bindings, entry}`) —
  `normalizeSceneDefinition()` drops a malformed binding (missing `event`,
  empty `responses`) rather than crashing, the same fail-safe discipline
  `normalizeSurfaceDefinition`/`normalizeEmitterDefinition` already apply.
  `map` is a documentation-only string reference — Scene never embeds or
  duplicates a Map's tile/entity data; the World a Scene enters is always
  handed to it already-built by the real composition root (`src/main.js`,
  `src/scene/main.js`, or `src/map/PlayMode.js`), exactly like
  DepthSystem/LightSystem/ParticleSystem/ReflectionSystem never build
  their own World either.
- **`src/scene/SceneSystem.js`**: the runtime. `enter()`/`exit()`/`reset()`
  lifecycle; bindings indexed by event name at enter time; `triggerEvent
  (eventName, payload)` looks up every binding for that cause and
  dispatches each authored response through the relevant existing
  system's own real API — never scripting, never a `switch (scene.id)`.
  A response is opaque data (`{system, ...fields}`); `_dispatchResponse`
  is the one place a `system` name (`light`/`particles`/`motion`/
  `surface`) is interpreted, and every branch fails safely (skips + logs,
  never throws) on an unknown system, a missing optional collaborator, or
  an unresolvable target/position — proven directly by a suite of
  deliberately malformed Scene definitions. A per-frame event budget (16)
  and a re-entrancy guard bound event-storm/feedback-loop risk
  deterministically; every skip (no-binding, cooldown, budget,
  re-entrant) is recorded into a small bounded debug trace
  (`getRecentEvents`) distinct from semantic Observation. Exactly ONE
  compact `scene.event` Observation is emitted per CAUSE, however many
  responses it dispatched — never one per response, never one per
  downstream frame.
- **Environment (deliberately small, v0.1)**: `{ambientLightEntityId,
  continuousEmitterEntityIds}` — Scene turns already-placed, already-
  authored Light/Emitter entities ON at ENTER using the exact same
  generic `entity.state` ('ON'/'OFF') convention Door/Light/Emitter/
  Surface already have. Never Atmosphere, never Weather, never a new
  environment-simulation mechanism.
- **`BIND THE CAUSE AS HIGH AS NECESSARY`, demonstrated concretely**:
  Living Scene 01's `environment.lightning` binding fires exactly TWO
  direct responses (Light, Motion). It deliberately does **not** bind
  Surface/Reflection — Water's own `reflectionTint` response to the Light
  flash already happens for free through `ReflectionSystem`'s existing
  `lightSystem.sampleAt` seam (the same mechanism the Surface/Reflection
  milestone's own "TEST F: Lightning + Water" already proved). Proven
  live end-to-end: triggering the Scene's lightning event visibly shifts
  Water's tint during the flash and settles it back after, with zero
  Surface-specific Scene code.
- **`scene.html` / `src/scene/main.js`**: a dedicated composition root
  (mirroring `src/main.js`'s structure exactly, per Rule Zero — never
  touching the already-regression-tested shared runtime demo) that plays
  **Living Scene 01**: a small forest clearing (Player, a Rock, four
  Trees behind a Door, a Willow, a small Water Surface, a campfire Light
  + ember Emitter authored OFF until Scene ENTER, an always-on cool
  ambient Light) with one authored `environment.lightning` event. `G`
  triggers it; `R` resets by rebuilding the World fresh from authored
  content and re-entering the same Scene (the WORLD-level half of reset —
  see below); `F3` shows the new Scene debug panel.
- **`src/content/sceneSeed.js`**: Living Scene 01's authored content and
  its `living-scene-01` SceneDefinition — built from nothing but existing
  entity factories (`createPlayer`/`createTree`/`createRock`/`createDoor`/
  `createLight`/`createEmitter`/`createSurface`/`createWillow`). Adds one
  new, narrowly-scoped content definition, `tree-reacts-to-wind` (a Tree
  tagged `reactsToWind`, the target Living Scene 01's Motion binding fans
  its wind-gust `willow-impact` MotionClip out to via `targetTag`) — its
  own registered definition, not a runtime-only tag mutation, specifically
  so the tag survives Cyclops Map's save/reload round trip (see the
  ContentRegistry id↔type fix below).
- **Cyclops Map integration**: `World.sceneId` (plain, optional, default
  `null`) names which registered SceneDefinition a map runs alongside;
  `MapSerializer` threads it through save/reload untouched. `PlayMode`
  constructs a `SceneSystem` on every PLAY (cheap; harmless when no
  `sceneId` is set) and auto-`enter()`s the named Scene; `STOP` `exit()`s
  it — the authored Map/Scene data is never touched by PLAY/STOP, proven
  directly (trigger the Scene's event during Play, then verify the
  authored editor World is byte-for-byte unchanged after Stop). A new
  `KeyG` debug trigger (same spirit as the existing KeyL/KeyK/KeyT) fires
  the current map's Scene event, if any. `window.__cyclopsMap.setSceneId`/
  `getSceneId` are v0.1's entire Scene-authoring surface — deliberately as
  small as Light/Emitter/Surface's own Map-authoring surface (an on/off
  flip) was; no dedicated visual binding-editor panel is built this
  milestone (see "Not built" below).
- **F3 debug panel + Event Response Inspector**: `DebugOverlay` gained a
  Scene section (id/state/environment/active binding count/events this
  frame/last dispatch time, plus the bounded event trace) — optional and
  quiet when no `SceneSystem` is passed in, so Cyclops Map's own editor
  loop (which never constructs one) is unaffected.
  `sceneSystem.inspectBinding(eventName)` reports what an event is bound
  to without firing it.

### Fixed

- **A placed Emitter's `entity.type` never matched any registered
  ContentRegistry id** (`createEmitter` always set the bare literal
  `'emitter'`, but only the specific presets — `emitter-campfire`/
  `emitter-screen-snow`/`emitter-snow-*` — were ever registered) — the
  same class of bug already fixed once for Surface. Every placed Emitter
  has been **silently dropped on every Cyclops Map save/reload** since
  the Particles milestone shipped (`getEntityDefinition('emitter')` was
  always `undefined`). Fixed by threading each preset's own registry id
  through as `params.contentId`, so a rebuilt instance's `type` always
  matches the exact definition that placed it — discovered and fixed
  while building Living Scene 01's round-trip test, and confirmed to
  affect only newly-authored data going forward (nothing in the engine
  ever branched on `entity.type === 'emitter'`).

### Not built (explicitly out of scope this milestone)

Audio (a `Lightning → Thunder` seam is not precluded, but nothing plays
one), Atmosphere (fog/haze/rain/wind/environment colour), Weather (a
system that would generate `environment.lightning` on its own — v0.1's
lightning is always manually triggered, by design), a graphical Scene
binding-editor UI in Cyclops Map (bindings stay authored DATA, the same
discipline Surface/Light/Particle definitions already have), a general
cycle-graph/dependency solver for cause→expression chains (the one
required guard — re-entrancy — is structural, not a graph search),
persistent worlds, multiplayer (Scene assumes neither a single Actor nor
a single observer — nothing here branches on "the human"), Zilo/any
non-human-observer implementation (Scene's `scene.entered`/`scene.event`
Observations are structured data a future observer *could* consume, but
none exists), Cyclops Etheral, Cyclops Entity.

### Test coverage

`test_scene_integration.js` (17 checks) drives the real, running
`scene.html` and `map.html` through Playwright — real Engine/World/
Presentation/Light/Particles/Reflection/SceneSystem, nothing mocked.
Covers: environment activation on ENTER; the master Lightning
integration test (Light + Motion fire directly, Water's reflection
reacts as a downstream expression, exactly one semantic Observation);
cooldown and per-frame event-budget safety; unbound-event and malformed-
binding-data safety (unknown response system, unresolvable target/
position/particle-effect, missing event name, empty responses, unknown
scene id); a re-entrancy/feedback-loop guard; 50-cycle enter/exit leak
safety; `reset()`; Scene's own marginal per-call cost (median dispatch
time, not wall-clock rAF cadence, which this sandbox's own documented
periodic stall can inflate for reasons unrelated to Scene); Cyclops
Map's save/reload round trip (sceneId + the `reactsToWind` tag both
survive); the mandatory PLAY → trigger → STOP → PLAY-again Map
discipline proof; a no-`sceneId` map playing with zero regression; and
the two mandatory composability proofs — disabling one binding via pure
data changes what fires, and a second SceneDefinition ("Author Once")
composes the *same* authored content into a deliberately quiet
alternative. Zero regressions across every prior suite (v0.1.0/v0.1.1/
Map/Depth/Art/Motion/willow/Light/Particles/Surface).

## Cyclops Surface / Reflection v0.1 — Re-expressing Presentation, Never Reconstructing It

Cyclops Play Engine's first reflective-surface system. Not a new light
source, not a second World, not a reason to duplicate Light/Depth/Colour/
Particle ownership — **REFLECTION RE-EXPRESSES ALREADY-RESOLVED
PRESENTATION, IT NEVER RECONSTRUCTS WORLD STATE, AND IT STRUCTURALLY CANNOT
BECOME A NEW REFLECTION SOURCE.** Every Surface reads the exact same
`presentationSystem.getState(entity, nowMs)` every other system already
reads; nothing anywhere treats a drawn reflection as a readable entity, by
construction, not by a recursion-depth guard.

### Added — Cyclops Surface

- **`src/surface/SurfaceDefinition.js` / `SurfaceRegistry.js`**: the same
  DEFINITION/INSTANCE split Art/Motion/Particles/Light already established.
  `normalizeSurfaceDefinition()` clamps/repairs every numeric field
  (reflectivity/roughness to `[0,1]`, non-negative light/environment
  response and distortion, safe Depth range, non-negative integer source/
  particle caps, minimum `bounds`) so a malformed or hand-edited definition
  (`Infinity`/`NaN`/negative fields) can never push an unsafe value into the
  render loop — proven directly by a deliberately broken test definition.
- **`createSurface()`** in `src/content/surfaceSeed.js`: a placed
  SurfaceInstance entity, following the exact `createLight`/`createEmitter`
  pattern — authoritative position (Map places/drags/undoes/redoes it),
  `state: 'ON'|'OFF'`, Depth authored through Cyclops Depth's own existing
  `depthPlacement` response (never a new Surface-only depth field). Its
  `entity.type` is `surface-${definitionId}` (e.g. `surface-water`), not a
  bare `'surface'` literal — matching ContentRegistry's own id↔type
  contract exactly, so Cyclops Map's save/rebuild round trip finds the
  right definition again from nothing but the live entity, never a
  Surface-specific serialization path.
- **Three required test Surfaces, one shared machinery, never
  `if surface === 'water'` anywhere in the runtime**: **Water** (image
  reflection, moderate roughness/wobble, cool tint, gentle continuous
  ripple, Depth-selective — skips far background/near foreground); **Polished
  Metal** (reflective via Light-response ONLY — `imageReflection:false` —
  proving "reflective" never means "duplicates an image"); **Dark Mirror**
  (crisper/near-zero-roughness image reflection, muted dark tint, no
  ripple, reflects every Depth — proving Depth-selectivity is authored
  data, not hard-coded per Surface).

### Added — Cyclops Reflection

- **`src/presentation/ReflectionSystem.js`**: sits on the render clock
  beside Presentation/Depth/Light/Particles. Per Surface per tick: calls
  `LightSystem.sampleAt(point, nowMs)` exactly once (Particles' existing
  seam, unchanged) for Light/environment response; reads
  `ParticleSystem.getRenderParticles(nowMs).world` only — screen-space
  particles are structurally unreachable, never even queried, satisfying
  the mandatory "screen particles are never reflected" invariant by
  construction; reuses Infinite Colour's `composeInfluences`/
  `resolveInfiniteColor`/`scaleColorInfluence` unchanged for tint/highlight
  composition; reuses `DepthSystem`'s existing Y-sort draw order both for
  Depth-selective targeting (`reflectDepthMin/Max`) and for occlusion — a
  Surface is merged into the SAME painter's-algorithm draw list as every
  entity/particle, so something standing in front of a pond simply draws
  over it, no second occlusion system.
- **Deterministic, budgeted source/particle collection**: candidates are
  culled by Depth range, proximity, and group membership, sorted
  nearest-first with entity-id tie-breaking, THEN capped to
  `maxReflectedSources`/`maxReflectedParticles` — never iteration-order or
  frame-to-frame flicker, and provably bounded/stable across hundreds of
  frames even with two Surfaces facing each other (Test P).
- **Ripple / disturbance primitive**: bounded per Surface
  (`MAX_RIPPLES_PER_SURFACE = 8`, oldest dropped), self-aging on the render
  clock, contributing a temporary distortion boost; `triggerDisturbance()`
  emits AT MOST one semantic observation per call, mirroring
  `LightSystem.fireLightning()`'s exact opt-in-`observationSystem` pattern.
  Wired into `PresentationSystem._triggerTimed()` via a new
  `visual.surfaceDisturbance` response field, and into a `KeyT` demo
  keybinding in both the runtime and Cyclops Map's Play mode.
- **Canvas2D-only reflection transform**: a plain flip (`translate/scale(1,-1)/
  translate`) around the Surface's own top edge, clipped to its authored
  `bounds`, with a cheap oscillating horizontal distortion (roughness +
  active-ripple boost) — no offscreen canvas, no `getImageData`/
  `putImageData`, no 3D projection.
- **`CanvasRenderer` refactor, behaviour-preserving**: `_drawEntity`/
  `_drawAssetEntity` split into an outer "shadow + outline" method and a
  reusable `_drawShapeBody`/`_drawAssetBody` inner method (the base picture
  only), so a reflected copy of any entity — shape or Cyclops-Art asset
  alike — reuses the EXACT SAME "how do I paint this entity's material"
  code, dimmed by a scaled copy of its state/opacity, never mutating the
  real shared `PresentationState`. Confirmed behaviour-identical to the
  pre-refactor draw path via a full regression rerun.
- **`PresentationSystem` gained an optional `reflectionSystem` collaborator**
  (same nullable-collaborator discipline as `particleSystem`/`lightSystem`)
  and a `_drawSurfaceItem` Canvas path that owns a Surface's entire
  presentation (base fill, reflection, highlight) exclusively — the
  generic entity draw path filters Surface-bearing entities out, so nothing
  is ever drawn twice.
- **Cyclops Map integration**: a small, generic Inspector section (4
  number fields — reflectivity/roughness/reflection opacity/distortion
  amplitude — plus an image-reflection checkbox) committing immediately
  through a new undo/redo-compatible `SetSurfacePropertyCommand`, writing
  only to the placed instance's own overrides, never the shared
  SurfaceDefinition; Play/Stop builds and discards a fresh ReflectionSystem
  exactly like Depth/Light/Particles already do (zero runtime/ripple state
  ever leaks back into authored data, and a second Play session starts
  with zero stale ripples); the F3 debug overlay gained a reflection
  budget panel (visible Surfaces/active sources/reflected particles/update
  time).
- **Validated end-to-end by two real-browser Playwright suites**:
  `validation/surface-integration.html` covers image reflection + World-
  truth-unchanged + clipping (Test A), visual elevation carried into a
  reflection (Test C), Polished Metal's highlight-only response + Light
  toggle (Tests E/T), lightning's ambient pulse reaching Water with exactly
  one observation (Test F), World-particle reflection + screen-particle
  exclusion (Tests G/I), per-Surface Depth-selectivity (Tests J/O), a
  source's Depth change updating eligibility live (Test U), occlusion via
  the existing Y-sort (Test L), the SAME source appearing in TWO Surfaces
  at once (Test Q), 200-frame recursion/feedback-safety with bounded,
  stable source counts (Test P), a removed/re-presented source updating
  promptly with no stale cache (Tests R/S), bounded ripple lifecycle +
  overflow (Tests M/N), malformed-definition safety, input-responsiveness/
  performance/high-refresh, and a Map-serialization round trip; a second
  suite drives `map.html` directly (Play/Particles/Light/Surface preview
  only runs in Play mode) for real palette placement, live Inspector
  editing with undo/redo, Play/Stop runtime-state discipline, and a real
  Save→reload→localStorage round trip of authored Surface data. Zero
  regressions across every prior suite (v0.1.0/v0.1.1/Map/Depth/Art/
  Motion/willow/Light/Particles).

### Explicitly not built — Cyclops Surface / Reflection

Ray-traced or physically-based reflection/refraction, an offscreen render
target or per-pixel image compositing, a 3D camera or projection of any
kind, recursive multi-bounce reflections, a dedicated Surface-authoring
tool (definitions are still hand-authored data, same as Light/Particles in
v0.1 — Map only edits a PLACED instance's overrides), refraction/caustics,
water physics or buoyancy, an Atmosphere system, AI perception, Zilo.

## Cyclops Particles v0.1 — Layered, Depth-Aware, Light-Aware Transient Expression

Cyclops Play Engine's first particle system. Not a fluid/physics engine,
not GPU compute, not a reason to rebuild Colour/Light/Depth/Motion —
particles are a lightweight, presentation-domain form of transient visual
expression built entirely on top of the existing architecture. **PARTICLES
ARE TRANSIENT EXPRESSION, NOT ENTITIES.**

### Added — Cyclops Particles

- **`src/particles/EmitterDefinition.js` / `EmitterRegistry.js`**: the same
  DEFINITION/INSTANCE split Cyclops Art/Motion already established. Every
  numeric field is normalized (`normalizeEmitterDefinition`) — backwards
  `[min,max]` ranges reordered, `NaN`/`Infinity`/negative inputs replaced
  with safe defaults — so a malformed or hand-edited definition can never
  push a `NaN`/negative/infinite value into the render loop.
- **`src/presentation/ParticleSystem.js`**: sits beside `PresentationSystem`/
  `DepthSystem`/`LightSystem` on the render clock (never the fixed sim
  step). Each emitter runtime owns one pre-allocated, fixed-length particle
  pool with O(1) free-slot reuse — no per-spawn allocation. A per-emitter
  `maxParticles` plus a single global `globalMaxParticles` (default 1000)
  bound growth; once at capacity, new spawns are simply skipped (never
  evicts the oldest, never crashes). `getBudget()` reports active count/
  capacity/active emitters/spawned-expired-this-frame/update time, surfaced
  in the F3 debug overlay.
- **Reuse, not replacement, everywhere it matters**: colour is a real
  Infinite Colour `{base,influence,expression}` definition, resolved fresh
  each frame; `depth` is Cyclops Depth's own real `visualDepth` number
  (never a `ParticleDepth`); `LightSystem.sampleAt(point, nowMs)` is a new
  public query, called exactly once per emitter per tick (never per
  particle, never spawns a Light) so a campfire's hundreds of embers still
  correspond to exactly one real, placed Light entity; an emitter's own
  ambient `MotionClip` (started through the existing `ambientMotion.js`
  bridge) drives spawn rate/spread/colour by reusing PresentationState's
  existing `brightness`/`scale`/`colorInfluence` channels — zero new
  Motion plumbing.
- **`DepthSystem.depthParallaxScreenPosition(camera, worldX, worldY, depth)`**:
  Depth's first real parallax calculation, used only by the new particle
  draw path (existing entity rendering is untouched) — algebraically
  identical to plain `camera.worldToScreen()` at `depth = 0`.
- **World and Screen space in one system**: `EmitterDefinition.space`
  chooses between world particles (merged into `CanvasRenderer`'s existing
  Y-sorted draw order for free occlusion, projected through the new
  parallax function) and screen particles (spawned/drawn in raw viewport
  pixels, immune to camera pan/zoom — proven directly in the validation
  suite).
- **`createEmitter()`** in `src/content/entities.js`: a placeable
  EmitterInstance entity, following the exact `createLight` pattern
  (authoritative position, `state: 'ON'|'OFF'`, authored Depth via the
  existing `depthPlacement` response) — Cyclops Map's existing palette/
  Inspector/undo-redo machinery needed zero new code to support it.
- **`src/content/particleSeed.js`**: hand-authored `EmitterDefinition`s for
  all five mandatory test effects (`campfire-embers`, `tree-leaf-burst`,
  `screen-snow`, `snow-far`/`snow-mid`/`snow-near`, `spell-discharge`) — no
  dedicated Particle authoring tool exists in v0.1 (see README "Cyclops
  Particles" → Authoring).
- **Presentation orchestration**: `PresentationSystem` gained optional
  `particleSystem`/`lightSystem` collaborator references; `_triggerTimed()`
  reads a response's `visual.particles`/`visual.lightFlash` (Tree's
  existing `actionCompleted` response, and the new `spellImpact` engine
  default fired by `KeyK`) and `_emitPresentationTwin()` emits exactly ONE
  semantic observation naming both, never a second observation for the
  light half.
- **Five mandatory test effects**, all real running content, validated
  end-to-end by a Playwright suite driving `validation/particle-integration.html`
  in a real browser: Campfire Embers, Tree Impact, Screen Particles, Depth
  Storm (+ a real pixel-level occlusion check), and Light + Particle Event
  — plus capacity/overflow, randomness/validation, an observation-stress
  test (100 triggers → exactly 100 observations, never one per particle),
  Motion-drives-emitter, input-responsiveness, performance, and a
  240Hz-equivalent smoothness check. Zero regressions across every prior
  suite (v0.1.0/v0.1.1/Map/Depth/Art/Motion/willow/Light).

### Explicitly not built — Cyclops Particles

Fluid simulation, a particle physics/collision engine, GPU compute
particles, 3D particle volumes, a complex trail renderer, recursive
sub-emitter graphs, a professional VFX node editor, weather gameplay, an
Atmosphere system, a Reflection system, AI perception, Zilo. `gravity` is
a cheap constant per-second acceleration only, never auto-connected to
World physics.

## Cyclops Light v0.1 — Layered, Depth-Aware, Reactive 2D Illumination

Cyclops Engine's first illumination system. Not a 3D lighting engine, not
physically-based rendering, not a reason to introduce gameplay Z or to
rebuild/replace any existing system — light is a live, layerable,
depth-aware form of expression built entirely on top of the existing
Presentation/Depth/Infinite Colour/Motion/Map architecture. **LIGHT
CHANGES PERCEPTION. IT DOES NOT CHANGE WHAT EXISTS.**

### Added — Cyclops Light

- **`src/presentation/LightSystem.js`**: sits beside `PresentationSystem`
  exactly where `DepthSystem` already does — reads World read-only every
  rendered frame, writes only into `PresentationSystem`'s new
  light-influence store, never touches `entity.position`/`entity.state`
  on anything but the light itself. For every receiver entity, each
  enabled light contributes its own Infinite Colour influence fragment
  (`composeInfluences(light.colorInfluence)`), scaled by combined 2D
  spatial falloff × Depth falloff × the light's own live intensity
  (`scaleColorInfluence`, now exported from `PresentationState.js` for
  exactly this reuse). Multiple overlapping lights **compose** — summed
  through the exact same `colorInfluenceFragments` loop hover/Motion/
  damage-flash already share — never last-light-wins.
- **A placeable `light` Entity** (`createLight()` in
  `src/content/entities.js`, registered with `ContentRegistry` like
  Tree/Rock/Door/Chest/willow): `{type: 'ambient'|'point',
  colorInfluence, intensity, range, depthReach}`. Authoritative position
  (place/drag/undo/redo/save/load/Play through the exact same generic
  Map machinery every other entity uses — zero Light-specific authoring
  UI needed), on/off via the same `state: 'ON'|'OFF'` convention Door
  already uses, editable through Cyclops Map's existing generic Inspector
  "State" field.
- **Depth-aware layering, reusing Depth's own `depth` property**: a
  light's `depthReach` attenuates its reach by `|receiverDepth -
  lightDepth|`, both read from the exact same live `depth` property
  `PresentationState.computeState()` already resolves. One small, generic
  addition was needed to make this provable: nothing before now ever gave
  an entity a *static* authored `depth` (only the transient `visualJump`
  touched its sibling `elevation`) — a new `depthPlacement` sustained
  response in `PresentationState.js`'s `PRESENTATION_DEFAULTS`, turned on
  once at world-start by the new `src/presentation/depthPlacement.js`
  (the same generic, call-once bridge pattern `ambientMotion.js` already
  established). Not a new depth model — the same combine logic, a second
  way to populate it.
- **2D spatial falloff** for `point` lights: `max(0, 1 - distance/range)
  ** 2` — a cheap, smooth curve chosen for the actual renderer (Canvas
  2D), not a physically-accurate inverse-square falloff. `ambient` lights
  skip it entirely (a uniform mood influence).
- **Motion drives a light's own `brightness` with zero new plumbing**: a
  light's live intensity is just its resolved `brightness` — the same
  generic property `willow-impact` already animates transiently.
  `renderable.ambientMotion: 'torch-flicker'` (the same field willow's
  sway uses) makes any light flicker with no Light-specific animation
  code anywhere.
- **The lightning/flash event** — `LightSystem.fireLightning({
  colorInfluence, base, intensity, durationMs, envelopeShape,
  worldInfluence, cause, observationSystem })`: one call produces a
  front/overlay screen-space flash (`CanvasRenderer` draws a full-
  viewport translucent rect, last, resolved through the real
  `resolveInfiniteColor` — never a second display-colour path) **and** a
  temporary world colour pulse felt through the exact same per-light
  falloff machinery, from one authored definition. Emits **exactly one**
  `presentation.response` observation (`response: 'light-flash'`) per
  trigger, never per-frame narration of its own fade. Wired to **L** in
  both `src/main.js` and Cyclops Map's `PlayMode.js`, the same way
  **Space** already fires `visualJump`.
- **`CanvasRenderer`**: `renderFrame()` accepts an optional `lightSystem`
  and draws its screen-space flash overlay last, after every entity this
  frame.
- **Shadow/occlusion ownership boundary held**: `DepthSystem.computeShadow()`
  is completely untouched — Light never computes, approximates, or
  informs a shadow. Light also does not cast rays or check line-of-sight
  between itself and a receiver (see "Explicitly not implemented" below).

### Added — seed content ("torch-flicker") and a real, pre-existing bug fix

- **`src/content/seed/lightMotion.js`**: `torch-flicker`, a looping,
  ambient `brightness`-only Motion clip — **genuinely authored** by a
  Playwright script driving the real, running `motion.html` UI (a real
  New-clip form fill, a real "Add Track" selection, five real timeline
  keyframe clicks), not hand-typed JSON, the same discipline
  `willowMotion.js` established. `src/content/lightSeed.js` registers it;
  every `light` entity gets it by default.
- **`DepthSystem._isOccluding`/`update()`** (`src/presentation/DepthSystem.js`):
  a real, pre-existing bug this milestone's mandatory "inspect before
  implementing" pass surfaced — occlusion reach used the same
  `renderable.radius ?? Math.max(renderable.width, renderable.height) /
  2` pattern `InputSystem` used before the willow milestone fixed it
  there. For any asset-based renderable (no radius/width/height — every
  Cyclops Art asset entity, including "willow", which already ships with
  `occludes: true`) this was `NaN`, silently making the occlusion check
  always false. **An asset-based occluder has never actually been able to
  occlude anything since Cyclops Depth shipped.** Fixed with a shared
  `visualReach()` helper, falling back to the registered Art asset's own
  pixel footprint, the same fallback `InputSystem`/the collision-overlay
  debug view already use.
- **`validation/light-integration.html`**: a minimal composition root
  (Player, willow, three Depth-differentiated markers, two lights) used
  to validate the full round trip without touching the shared test world.
  Not part of the playable game.

### Validation

`validation/light-integration.html`'s Playwright suite (12 checks, all
passing): content/Motion registration; the **mandatory layered-light
test** (a Point Light with a finite `depthReach` lights a same-Depth
marker and leaves ±60-Depth markers dark) run twice — once showing who it
reaches, once showing that moving the light's own Depth re-differentiates
who it reaches, live; multi-light colour **composition** (an ember light
+ a night light on the same receiver both contribute, neither overwrites
the other); a live `range` edit taking effect on the very next tick; the
genuinely-authored `torch-flicker` clip's brightness change reaching the
actual composed influence (Motion → Light → Colour, zero special-cased
plumbing); the **mandatory lightning test** — one `fireLightning()` call
produces a real, sampled screen-pixel change AND a world colour pulse AND
exactly one semantic observation, then fully fades and clears itself; a
responsiveness check (300 rapid live property edits in well under a
frame budget); a stress test (25 overlapping lights × dozens of
receivers, 60 frames, lit-entity count flat tick over tick — no runaway
accumulation); a real pixel-level check that Light's influence reaches
"willow"'s actually-drawn Cyclops Art pixels, not just numeric
`PresentationState`; confirmation `DepthSystem.computeShadow` is
untouched; and a full Cyclops Map serialize/rebuild round trip for a
placed light. Re-ran the full v0.1.0/v0.1.1/Cyclops Map/Cyclops Depth/
Cyclops Art/Cyclops Motion/willow-integration suites before and after
every change — zero regressions, zero console/page errors, throughout.

### Explicitly not implemented

No true directional light type (a meaningful per-entity directional bias
needs normal-map-style surface data Cyclops Art doesn't produce — Ambient
+ Point only). No line-of-sight occlusion or shadow-casting for light
itself — a wall between a light and a receiver has no effect; this is on
the explicit "do not build" list alongside ray tracing and a masking
system. No Light-specific interaction/toggle capability — a light's
on/off state is authored/editor-time only, not wired into
`InteractionSystem`/`ActionSystem`. No `extractParams` for placed
lights — a saved instance preserves position/state only, the same
documented limitation Tree/Rock/Door/Chest already have. No 3D lighting,
PBR, GPU shader framework, weather system, day/night gameplay, stealth
system, AI vision, full material editor, volumetric fog, or advanced
particle system — none were attempted. No AI, no networking, and no
`if (observer === 'zilo')` anywhere — visual darkness is never machine
blindness, and this is not Zilo.

---

## Cyclops Art, Cyclops Motion & Cyclops Infinite Colour v0.1 — Creative Foundation

Cyclops Engine's first drawing, animation, and generative-colour tools.
Extends the existing engine exactly the way Cyclops Map did: no rebuild,
no separate editor-only format, no export/convert step. Content can now
be *drawn* (Cyclops Art), *animated* (Cyclops Motion), and given a
*generative, composable colour identity* (Cyclops Infinite Colour) —
all real, working tools producing real data the actual runtime renders,
not design documents or mockups. Run Cyclops Art at `art.html` and
Cyclops Motion at `motion.html`, alongside the existing `index.html`/
`map.html`.

### Added — Cyclops Infinite Colour

- **`src/color/InfiniteColor.js`**: a generative BASE → INFLUENCE →
  EXPRESSION colour model, resolved internally through OKLCH (not raw
  RGB math) via `resolveInfiniteColor(colorDef, ...extraInfluence)`.
  BASE is a named hue from a small library (`BASE_COLORS`) or an
  explicit `{l,c,h}`/hex; INFLUENCE (`warmth`/`coolness`/`lightness`/
  `saturation`, a named environment tag from `NAMED_INFLUENCES`, or an
  explicit hue push) composes — multiple simultaneously-active
  influences sum via `composeInfluences()`, never override each other;
  EXPRESSION applies final lightness/saturation multipliers and opacity.
  `relationships.*` (lighter/darker/warmer/cooler/muted/vivid/
  complementary/nearbyHue) and `COLOR_RECIPES`/`withRecipe()`
  (moonlight/firelight/poison/selected/damaged/ghost) are small, reusable
  presets built from the same primitives.
- **The authored colour identity is never mutated**: `resolveInfiniteColor`
  always returns a brand-new resolved value; any extra influence passed
  in (a live Presentation response, a Motion clip's sampled
  `colorInfluence.*`) is composed on top without ever touching
  `colorDef` itself.
- **`PresentationState.computeState()`** gained `state.colorInfluence` —
  every active response's/playing Motion clip's `colorInfluence`
  fragment, scaled by its own envelope strength and summed
  (`scaleColorInfluence()`, `composeInfluences()`), always a real
  all-zero-when-idle object, never `undefined`.
- **`CanvasRenderer`**: a `renderable.color`/`colorByState` entry may now
  be either a plain hex string (100% backward compatible — every existing
  v0.1.0/v0.1.1 entity keeps rendering identically) or a structured
  Infinite Colour definition, resolved fresh every frame with
  `resolveInfiniteColor(colorSource, state.colorInfluence)`.

### Added — Cyclops Art

- **`src/art/AssetModel.js`**: the one shared visual asset data format —
  `{id, name, width, height, layers: [{id,name,visible,pixels}],
  palette: {[key]: InfiniteColorDefinition}, anchor: {x,y}, depth: null |
  {groundAnchor,occludes}}`. Pixels store a palette **key**, never a raw
  hex ("COLOUR IS DATA"). `depth` maps 1:1 onto the real, already-shipped
  `DepthSystem.js` flag rather than inventing a richer model the renderer
  can't act on. Pure functions only (`addLayer`/`setPixel`/
  `setPaletteEntry`/`setAnchor`/`setDepthMeta`/`compositeAsset`/
  `isValidAsset`/`toJSON`/`fromJSON`, ...) — no canvas, no DOM.
- **`AssetRegistry.js`** / **`AssetStorage.js`**: runtime catalog
  (mirrors `ContentRegistry`) and save/load (mirrors `MapStorage.js` —
  `localStorage` + JSON download/upload, save format *is* the asset
  object, no editor-only state ever enters it). `getCompositedPixels(id)`
  caches the resolved pixel buffer, recomputed only on re-registration —
  never per rendered frame (Part P).
- **`art.html` / `src/art/main.js`**: the editor itself. Tools: Pencil,
  Eraser, Fill, Line, Rect, Circle (filled shapes, live drag preview,
  nothing committed to asset data until release), Set Anchor. Layers
  (add/remove/reorder/rename/show-hide), a full Infinite Colour palette
  editor (BASE select, INFLUENCE sliders, named-environment select,
  relationship buttons, EXPRESSION sliders, recipe buttons — all live,
  no Apply button), a Depth "Occludes" checkbox. A whole stroke/shape-
  drag/slider-drag commits as exactly **one** undo step
  (`AssetEditCommand`; `CommandHistory.js` reused verbatim from Cyclops
  Map). F3 debug overlay + `window.__cyclopsArt` debugging hook, same
  spirit as the runtime's own.
- **`src/rendering/AssetRenderer.js`**: `drawAssetAt()` — the one
  function that draws a composited Cyclops Art asset onto any 2D canvas
  context, shared verbatim by `CanvasRenderer` (runtime entities,
  `renderable.assetId`) and Cyclops Motion's own preview panel.

### Added — Cyclops Motion

- **`src/motion/MotionClip.js`**: `{id, duration, loop, previewAssetId,
  tracks: [{property, keyframes: [{id,t,value,ease?}]}]}` — a generic
  PROPERTY PATH per track (matching `PresentationState`'s existing
  vocabulary: `rotation`/`scale`/`offsetX`/`offsetY`/`opacity`/
  `brightness`/`elevation`/`depth`/`colorInfluence.*`), not a hardcoded
  enum. `sampleMotionClip()`/`sampledToVisual()` are pure and DOM-free.
  `ease: 'easeInOut'` is one built-in smoothstep curve, deliberately not
  a bezier/curve-editor system. Pure editing helpers
  (`createClip`/`addTrack`/`addKeyframe`/`moveKeyframe`/
  `setKeyframeValue`/`setKeyframeEase`/...) mirror `AssetModel.js`'s style.
- **`PresentationSystem`**: two motion slots per entity — `ambient`
  (continuous/looping, started once via `playMotion(entityId, clipId,
  {slot:'ambient'})`, replaces on restart, never accumulates) and
  `transient` (one-shot, normally started by a response's own
  `visual.motionClip` field, automatically cleaned up once finished).
  Both slots can be active simultaneously; each contributes an ordinary
  `visual` fragment into `computeState()`'s existing combine logic — no
  separate code path for a Motion-driven frame vs. a plain response.
- **`src/presentation/ambientMotion.js`**: `startAmbientMotion(world,
  presentationSystem)` — a small, generic bridge that starts any
  content-authored `renderable.ambientMotion` clip once at world-start.
  Called by both `src/main.js` and Cyclops Map's `PlayMode.js`. Reads one
  plain component field; mentions no specific entity type.
- **Semantic twins**: a response naming `visual.motionClip` carries that
  clip's id as one `motion` field on its single semantic twin — never a
  per-keyframe stream.
- **`motion.html` / `src/motion/main.js`**: the editor itself. A canvas
  timeline (ruler, one lane per track, diamond keyframes, playhead) —
  click empty space to add a keyframe, click/drag a diamond to
  select/move it (one undo step per whole drag, not per pointermove). An
  inline keyframe inspector (time/value/ease). A preview panel sampling
  the clip and drawing it via `AssetRenderer.drawAssetAt()`, referencing
  a Cyclops Art asset by id rather than copying its pixels. Play/Pause/
  Stop/Loop run on the tool's own render-clock `requestAnimationFrame`
  loop, never gameplay's fixed step. F3 debug overlay +
  `window.__cyclopsMotion`, same spirit as Cyclops Art's.

### Added — seed content ("willow") and one integration fix

- **`src/content/seed/willowAsset.js`** / **`willowMotion.js`**: a
  willow tree Art asset (three Infinite Colour palette entries, a
  filled-circle canopy, a shading patch, a rect trunk, pencil-drawn
  drooping strands) plus `willow-sway` (looping ambient
  rotation+offsetX) and `willow-impact` (one-shot transient
  scale+brightness punch) Motion clips — **genuinely authored** by a
  Playwright script driving the real, running `art.html`/`motion.html`
  UI (real form fills, real palette/slider/tool interactions, real
  pointer drags and timeline clicks), not hand-typed JSON.
  `src/content/willowSeed.js` registers both into the shared runtime
  registries; `createWillow()`/its `ContentRegistry` registration (in
  `src/content/entities.js`) make it placeable from Cyclops Map's
  palette. Deliberately **not** added to `testWorld.js`/`defaultMap.js`'s
  shared default world, to keep every existing regression check's
  hard-coded entity counts/positions undisturbed.
- **`InputSystem._pickReach()`** (`src/input/InputSystem.js`): a real
  bug found while validating willow's runtime integration — click
  hit-testing only knew `renderable.radius` or `.width`/`.height`; an
  asset-based entity with neither (`Math.max(undefined, undefined)` is
  `NaN`) was silently unclickable. Now falls back generically to the
  referenced Cyclops Art asset's own dimensions, the same fallback
  `CanvasRenderer`'s collision-overlay debug view already used.
- **`validation/willow-integration.html`**: a minimal composition root
  (one Player, one willow) used to validate the full round trip
  (rendering, ambient auto-start, transient triggering + two-slot
  coexistence, auto-cleanup, colour-identity immutability) without
  touching the shared test world. Not part of the playable game.

### Validation

Pure-Node suites for every pure module (`InfiniteColor.js`: 26
assertions; `MotionClip.js`+`PresentationState.js`+`PresentationSystem.js`
motion integration: 27; `AssetModel.js`+`AssetRegistry.js`: 29) — all
passing. Playwright suites driving the real, running `art.html` (asset
create/palette/slider-drag/pencil-stroke/layers/anchor/depth/undo-redo/
save-reload, ~18 assertions) and `motion.html` (clip create/track/
keyframe add-edit-drag/scrub/Art-asset preview reference/play-pause-stop/
undo-redo/save-reload, ~20 assertions) — all passing after fixing two
real bugs found this way: an author-origin `display:flex` CSS rule
unconditionally beating the `[hidden]` attribute in both tools' "New"
forms (form stayed visible and intercepted clicks), and a Motion debug
hook's undo command reading its "before" value live instead of capturing
it eagerly (a silent no-op undo). A dedicated 7-part integration suite
(via `validation/willow-integration.html`) confirms the full willow round
trip end-to-end, including the `InputSystem` fix above. Re-ran the full
v0.1.0/v0.1.1/Cyclops Map/Cyclops Depth suites after every runtime change
in this milestone — zero regressions, zero console/page errors, across
every suite, every time.

### Explicitly not implemented

No colour eyedropper/arbitrary-hex entry in Cyclops Art's colour panel,
no perceptual "closest base" search. No onion-skinning, symmetry brush,
external raster import, or multi-project support in Cyclops Art. No
curve editor beyond one built-in `easeInOut` shape, no cross-fade between
clips in the same Motion slot, no more than the two fixed slots per
entity, and no skeletal/bone rigging in Cyclops Motion — it animates
whole-asset Presentation properties, never individual layers or bones.
Colour-influenced asset rendering approximates the influence with a
`ctx.filter` string (hue-rotate/saturate/brightness) rather than
re-resolving every pixel's OKLCH definition per frame — a deliberate
Part-P performance tradeoff (see README "Rendering boundary"), not an
oversight; it is a close, plausible match, not a pixel-identical one.
No Cyclops World/Entity tool yet, and no depth-layer/parallax authoring
surface — unchanged from Cyclops Depth's own "not implemented" list
below.

---

## Cyclops Depth v0.1 — 2D Truth, Dimensional Expression

Cyclops Engine's first presentation-only depth system. Core principle:
**2D truth, dimensional expression** — authoritative gameplay never
gains a Z coordinate; everything below lives in the presentation/
rendering domain, reading World read-only and never mutating it. This is
a small first slice (roughly steps 1-4 of the design document's own
9-step "implementation order"), not the full design — see "Explicitly
not implemented" below for what's deliberately left for later.

### Added

- **`visualElevation` / `visualDepth`** (`src/presentation/PresentationState.js`):
  two new generic, combinable visible properties, resolved by
  `computeState()` from active responses exactly like `scale`/`rotation`
  already are — purely additive across simultaneously active responses,
  never touching `entity.position`.
- **Per-response `envelopeShape`**: responses can now declare `'decay'`
  (existing default — full strength immediately, linear fade to zero) or
  `'arc'` (zero → full strength at the midpoint → zero), the shape needed
  for a rise-and-fall like a jump that a plain decay envelope can't
  produce. Fully backward compatible — every existing response keeps its
  original decay behavior unchanged.
- **`visualJump`** response: a presentation-only rise-and-fall of
  `visualElevation` (0 → 30 → 0 over 500ms, `'arc'` envelope), fired by
  pressing **Space** in both the runtime demo (`src/main.js`) and Cyclops
  Map's Play mode (`src/map/PlayMode.js`). Never touches Intent,
  `ActionSystem`, or position — it can't interrupt or be interrupted by
  gameplay.
- **`occlusionFade`** response: a sustained opacity reduction, turned
  on/off every frame by the new `DepthSystem` (below) rather than by a
  discrete gameplay event.
- **`DepthSystem`** (`src/presentation/DepthSystem.js`) — the new module,
  sitting beside `PresentationSystem` in the presentation domain:
  - `sortEntitiesForDrawOrder(world)`: a plain y-sort painter's algorithm
    over each entity's ground-anchor Y (already-authoritative world
    truth, not a new coordinate) — this alone is what makes standing in
    front of / behind another entity draw correctly.
  - `computeShadow(elevation)`: a pure function deriving a grounded
    shadow's scale/opacity from elevation — shrinks and fades slightly as
    elevation rises, never vanishes entirely.
  - `DepthSystem` class: reactive occlusion. Every render frame, checks
    whether any entity whose content opts in (`renderable.occludes:
    true`) is currently in front of and visually overlapping the one
    focus actor (the Player), and turns its `occlusionFade` response
    on/off accordingly.
- **`PresentationSystem.setReactiveResponse(entityId, name, active,
  {cause})`**: a new public method (additive — the existing
  `setResponseActive` is untouched, still silent, still used as-is by
  Cyclops Map's hover/selection) for a caller that re-decides its on/off
  state every frame from world geometry. Emits the semantic twin exactly
  once, on the transition into "on" — never while merely held, never on
  the transition back off.
- **`CanvasRenderer` changes**: draws entities via
  `sortEntitiesForDrawOrder` instead of raw iteration order; offsets each
  entity's drawn screen position by `-state.elevation` (a purely visual
  world-space offset, exactly like the existing shake offset); draws a
  grounded shadow at the entity's true ground anchor before drawing the
  entity itself. `CanvasRenderer` still has no idea what "occlusion" or
  "a jump" means — it only ever asks `PresentationState` for numbers and
  draws them, same as before.
- **Content**: Tree's `renderable` gained `occludes: true` — the one flag
  needed to make it participate in reactive occlusion, read generically
  by `DepthSystem`, never by a `type === 'tree'` check anywhere in engine
  code.
- **Debug overlay (F3)**: the hovered-entity panel now shows
  `visualElevation`/`visualDepth` as their own fields, separate from
  (never merged into) authoritative `position` — direct, literal proof
  that elevation is presentation, not gameplay.
- **Semantic twins**: a jump's observation carries its own `peakElevation`
  (derived generically from the response definition's declared
  `elevation`, the same way existing `intensity` is derived from
  shake/tint); occlusion's observation fires exactly once per transition,
  never per frame.
- **Validation**: a dedicated small Playwright suite (Player + tree-1
  only, per the design document's own "do not begin by converting the
  whole test world" instruction) confirming: draw order flips correctly
  as the player crosses in front of/behind the Tree (checked by sampling
  actual rendered pixels at the overlap point, not just entity data);
  reactive occlusion turns on/off correctly and emits exactly one
  semantic observation for the whole time it's held, not one per frame;
  a visual jump elevates the sprite (checked by pixel-sampling the ground
  anchor, which shows the grounded shadow instead of the body at the
  jump's peak) while `entity.position` provably never changes; the jump's
  semantic twin carries its peak elevation and is emitted exactly once;
  and a burst of rapid jumps/occlusion-flips completes quickly with
  bounded active-response counts. Re-ran the full v0.1.0/v0.1.1/Cyclops
  Map suites alongside it — zero regressions, zero console/page errors
  across all four suites.

### Explicitly not implemented

Depth layers / internal parallax (a single 2D asset internally
containing multiple depth layers like `trunk-back`/`leaves-front` that
drift slightly differently under camera movement) — needs multi-layer
sprite assets Cyclops doesn't have. Optional depth maps (a grayscale
image describing relative depth within a sprite) — explicitly deferred
by the design document until a renderer/performance case justifies it;
this design avoids preventing it, nothing more. A perspective or
cursor-reactivity vector. Motion integration — there is no **Cyclops
Motion** yet, though `visualElevation`/`visualDepth` are already
generic properties a future Motion system could drive for free. Any
**Cyclops Art**/**Motion**/**Map** authoring surface for depth — no
editor lets you paint a depth map, author depth layers, or mark
occluder/parallax regions; Cyclops Map's Inspector shows
`renderable.occludes` like any other component data (generically, as it
already does for everything), with no dedicated depth-authoring UI.
Reactive occlusion also has a stated simplification: it fades the
*whole* occluding entity, not just a front canopy layer, since there are
no depth layers yet to fade selectively.

---

## Cyclops Map v0.1 — First Creation Tool

Cyclops Engine's first visual editor. Extends the existing engine rather
than rebuilding or wrapping it: Cyclops Map opens, edits, and saves the
actual `World` Cyclops Engine runs, using the same `Camera`,
`CanvasRenderer`, `PresentationSystem`, and `ObservationSystem` classes
runtime gameplay uses. No editor-only world format, no exporter, no
manual conversion step between editing and playing. Run it at
`map.html` alongside the existing `index.html` runtime demo.

### Added

- **`ContentRegistry`** (`src/content/ContentRegistry.js`): a small
  catalog of placeable content definitions
  (`registerEntityDefinition`/`getEntityDefinition`/
  `listEntityDefinitions`), populated as a module-load side effect at
  the bottom of `src/content/entities.js`. Cyclops Map's entity palette
  is driven entirely by this registry — no entity name (Tree/Rock/Door/
  Chest) is hard-coded anywhere under `src/map/`, so a future game with
  hundreds of definitions needs zero Cyclops Map changes, only more
  registration calls in its own content files.
- **`MapSerializer`** (`src/content/MapSerializer.js`): the single
  bidirectional bridge between a live `World` and a plain, versioned
  JSON snapshot (`formatVersion: 1`) — `serializeWorld(world)` and
  `buildWorldFromMapData(mapData)`. Used identically for Save, Load,
  *and* to build Play mode's runtime clone, so there is exactly one code
  path that turns map data into a live world. Serializes only authored
  truth (tile kinds, player spawn, and each entity's definition/id/
  position/initialState/params) — never Actions, hover/selection,
  in-flight presentation responses, or timers.
- **World tile kinds** (`src/world/World.js`): a small named catalog
  (`grass`/`stone`/`water`/`wall`, each declaring `blocks` and `color`)
  replacing the old bare blocked/unblocked grid as the richer single
  source of truth `tileBlocked` is derived from. Fully backward
  compatible — the old `(width, height, blockedGrid)` constructor shape
  still works unchanged.
- **Camera zoom** (`src/rendering/Camera.js`, `CanvasRenderer.js`): a
  `zoom` factor (default `1`, mathematically identical to pre-zoom
  behavior) folded into `worldToScreen`/`screenToWorld`/`follow` and
  every draw call, letting the same `Camera`/`CanvasRenderer` pair serve
  both the runtime (always zoom 1) and the editor viewport (0.35×–3×).
- **Two new `CanvasRenderer` overlays**: `renderGridOverlay` (tile grid
  lines) and `renderCollisionOverlay` (tints every tile/entity bound
  `World` currently considers blocked) — both read the exact data
  runtime movement already trusts; there is no second, editor-only
  collision model.
- **`PresentationSystem` public trigger API**: `setResponseActive`,
  `fireResponse`, `firePositionalResponse`, and `reset()`, opened up so
  any caller — not only internal gameplay-event handlers — can drive the
  same reactive presentation responses. Cyclops Map uses this directly
  for hover/select/place/delete/invalid-placement feedback through its
  own dedicated `PresentationSystem`/`ObservationSystem` pair (Edit mode
  runs no gameplay simulation, so there's no gameplay event bus to
  listen to instead). New response names (`selected`, `placed`,
  `removed`, `invalid`) were added alongside the existing ones.
- **`src/map/main.js`** — the editor's composition root: a second,
  independent wiring of `World`/`Camera`/`CanvasRenderer`/
  `PresentationSystem`/`ObservationSystem`, owning only genuinely
  editor-side state (selected entity, active tool, grid/snap/collision-
  view toggles, dirty flag, undo/redo history, editor camera) and
  running its own lightweight, presentation-only render loop — no
  gameplay simulation runs while editing.
- **`EditorInput`** (`src/map/EditorInput.js`): Edit mode's own pointer/
  keyboard controller, deliberately separate from the runtime
  `InputSystem` so the two modes never fight over input. Handles
  select/drag-to-move, click-to-place, paint/erase strokes, middle-drag
  pan, wheel zoom (anchored under the cursor), and keyboard shortcuts
  (Escape, Delete/Backspace, F-to-focus, Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z or
  Ctrl/Cmd+Y).
- **Undo/redo** (`src/map/CommandHistory.js`, `commands.js`): a small
  generic command-history backing `PlaceEntityCommand`,
  `DeleteEntityCommand`, `MoveEntityCommand`, `SetEntityStateCommand`,
  and `PaintStrokeCommand`. Drags and paint strokes are accumulated in
  memory and committed as exactly one command on pointer release, never
  a per-frame world snapshot.
- **`PlayMode`** (`src/map/PlayMode.js`) — the defining feature.
  Pressing PLAY serializes the currently authored World (the same
  function Save uses) and immediately builds a completely independent
  `Engine`/`Camera`/`InputSystem`/`PresentationSystem`/
  `ObservationSystem`/`GameLoop` from that snapshot — real gameplay, no
  save-to-disk, compile, or page-reload step. Because Play always runs
  against its own fresh World clone, STOP needs no restoration logic:
  the authored editor World was never touched, so it's exactly as it
  was before Play the instant Play mode is discarded.
- **Save/Load** (`src/map/MapStorage.js`): `localStorage` persistence
  (namespaced like a future `games/<game>/maps/<map>` layout, even
  though v0.1 only ever has one map) plus JSON file download/upload —
  no backend required. Supports the full create → save → reload page →
  load → continue-editing cycle.
- **Editor UI** (`src/map/ui/`): `Palette.js` (tool selection, ground
  swatches, content-registry-driven entity palette, grid/snap/collision
  toggles), `Inspector.js` (generic id/type/position/state/tags/
  components view — editable position and state, every other component
  shown but not hand-specialized per entity type), and `Chrome.js`
  (header with title/dirty-indicator/Undo/Redo/Save/Download/Load/
  PLAY-STOP, and a status bar showing tool/cursor coordinates/entity
  count).
- **Semantic observability**: every committed editor action emits
  exactly one structured observation (`editor.entityPlaced/Moved/
  Deleted/Selected`, `editor.tilePainted`, `editor.playStarted/Stopped`)
  through the same `ObservationSystem` class runtime presentation uses —
  a 20-pointer-move drag or a multi-tile paint stroke still emits only
  one `editor.entityMoved`/`editor.tilePainted` observation, on commit.
- **Initial test map**: Cyclops Map loads the existing v0.1.0/v0.1.1
  test world (via `src/map/defaultMap.js`, built once from
  `createTestWorld()` and serialized) as its default map, and falls back
  to any map already saved in `localStorage` on subsequent loads.
- **Validation**: a dedicated Playwright suite (TEST A–H) covering
  placement+undo/redo, drag-move+undo, save/reload/load round-trip
  fidelity (byte-for-byte JSON comparison), a full authored-edit →
  PLAY → real chop-for-a-Log gameplay → STOP → authored-state-restored
  cycle, a moved Door opened and walked through in Play mode with the
  editor's Door remaining authored-closed afterward, pixel-level
  confirmation (`getImageData`) that the collision overlay tints exactly
  the tiles `World` actually considers blocked, a rapid-fire mixed-
  operation stress sequence (select/drag/paint/undo/redo/pan/zoom)
  completing in ~1.7s with bounded entity/response counts, and
  confirmation that placing/moving/deleting an entity each emit exactly
  one semantic observation rather than one per rendered pointer frame —
  alongside the original v0.1.0/v0.1.1 regression suites, which still
  pass unmodified. Zero console/page errors across all suites.

### Explicitly not implemented

Terrain sculpting or brushes beyond one fixed-size paint/erase tool,
procedural generation, multi-map/project management, animation/art/
particle/quest/NPC-AI/scripting editors, multiplayer editing, 3D, and
depth/elevation painting. No **Cyclops Entity**, **Cyclops Art**,
**Cyclops Motion**, **Cyclops World**, or **Cyclops Depth** tool exists —
Cyclops Map previews the ownership boundary a future Cyclops Entity tool
would occupy (it can *show* every component on an entity, including
ones it can't edit) but does not implement that tool or any of the
others. No "Zilo" or other non-human observer exists; `ObservationSystem`
usage here is the same seam-not-feature architecture described in the
v0.1.1 entry below, extended with editor-specific event types.

---

## Cyclops Engine v0.1.1 — Reactive Presentation Foundation

Builds directly on v0.1.0's foundation without reverting, replacing, or
simplifying any of it. Generalizes the same-milestone `FeedbackSystem`
follow-up (see below) into the full "every visible property is live"
architecture, and adds the machine-readable "semantic twin" of every
meaningful visual response. No new gameplay: same test content, same six
interactions, same interaction-first machinery — this milestone is about
*how things react and are observed*, not what you can do to them.

### Added

- **`ObservationSystem`** (`src/observation/ObservationSystem.js`): a
  small, category-based (`world`/`interaction`/`action`/`presentation`/
  `input`, plus a wildcard `'*'`) pub/sub for structured "semantic twin"
  events. Cheap when unsubscribed (one ring-buffer push per event, no
  serialization ever happens on its own), bounded 24-entry recent-events
  buffer for the F3 overlay. Never emitted from a per-frame `update()` —
  only from event handlers, so one meaningful occurrence produces exactly
  one observation, never one per rendered frame.
- **`PresentationState`** (`src/presentation/PresentationState.js`): pure
  combine logic. Resolves content overrides against engine-default
  response definitions (`resolveResponseDefinition`) and combines any
  number of simultaneously active responses into one renderer-ready state
  (`scale`, `rotation`, `opacity`, `brightness`, shake offset, `tint`, a
  list of `outlines`) via a simple linear "envelope" for transient pulses
  — no keyframe/animation-curve library. Outline radii stagger
  automatically by index, so concurrently active rings always nest
  visibly instead of one silently overdrawing another.
- **`PresentationSystem`** (`src/presentation/PresentationSystem.js`):
  the evolution of `FeedbackSystem` — same guarantees (external to
  `Engine`/`World`, ticks on the render clock, bounded per-entity
  response lists), generalized to 10 named response triggers (`hover`,
  `press`, `acknowledge`, `targeted`, `actionActive`, `actionStarted`,
  `actionCompleted`, `actionCancelled`, `actionFailed`, `stateChanged`),
  each with a content-overridable visual *and* semantic meaning. Every
  trigger also emits its semantic twin through `ObservationSystem` from
  the same code path that updates the visual — not a second, independently
  maintained path that could drift out of sync.
- **Press-before-intent**: `InputSystem` now emits `input:pressed` the
  instant a mousedown hits an entity, before it decides whether that
  press produces any intent at all — and `input:hover` the same way for
  hover changes. A `press` reaction appears on whatever you clicked
  regardless of whether the interaction is valid, in range, or ever
  completes, satisfying "immediate visual acknowledgement must not wait
  for gameplay resolution" as literally as possible.
- **Content-authored `presentation.responses`** (`src/content/entities.js`):
  Tree and Rock both react to `actionCompleted` with a shake + tint,
  self-labeled `"impact"`, but with different color/magnitude/duration —
  same engine trigger, visually distinct, per content. Door reacts to
  `stateChanged` with a rotation ("swing"); Chest reacts to the same
  trigger with a scale bounce ("pop") — three different visible
  properties driven by the same generic trigger name, all decided in
  content, none of it in engine code.
- **`CanvasRenderer`** now consumes a single fully-resolved
  `PresentationState` per entity (`presentationSystem.getState(entity,
  nowMs)`) instead of taking a separate `hoveredEntityId` and
  hand-rolling hover as a special case — hover is now just another
  response, resolved the same way as everything else.
- **`Camera.setPresentationOffset(x, y)`**: a forward-compatible hook so
  a future screen-shake-style effect could nudge the camera without
  `World` ever knowing. Not called by anything in this milestone.
- **F3 debug overlay**: new "Presentation update time" stat; a new
  section showing active presentation response count, observations
  emitted this frame, and observation subscriber count; the hovered-
  entity panel now includes its resolved presentation state and active
  response names; and a new rolling "Recent observations" list, rendered
  from `ObservationSystem`'s structured records at display time only.
- **Validation**: a new 14-point Playwright suite (immediate hover/press
  acknowledgement checked synchronously before gameplay resolves;
  chop/deplete/respawn lifecycle with an assertion that exactly one
  semantic `"impact"` observation is recorded per chop, not one per
  frame; presentation cleanup on interruption; the Door's `"swing"`
  semantic twin proving content's own label — not a generic default — is
  what's reported; F3's new panels actually populated; and a response-
  count-stays-bounded check under 40 iterations of hover/press spam)
  confirms the checklist above, alongside the original v0.1.0 21-point
  suite, which still passes unmodified against all of this — zero
  regressions, zero console/page errors in either suite.

### Explicitly not implemented

`ObservationSystem` and the semantic-twin events are architecture built
for a future non-human observer (informally "Zilo" in design
discussion — an AI companion, accessibility tooling, automated test
tooling) to eventually subscribe to. **No such observer exists in this
milestone.** There is no networking, no AI, no accessibility narration,
and no code anywhere that branches on who or what is watching — the goal
was only that the seam exists and costs nothing when unused.

---

## Cyclops Engine v0.1.0 — Foundation

First runnable milestone. Proves interaction-first world design and
extreme responsiveness on a small, hand-built test world. No build
tooling required — plain ES modules served by any static file server.

### Added

- **World** (`src/world/`): tile grid with walkable/blocked terrain,
  entity storage, spatial queries, dynamic collision from entities
  (e.g. a closed Door), and a simulation-owned timer list for delayed
  effects (e.g. resource respawns) — no `setTimeout` chains.
- **Entity model** (`src/world/Entity.js`, `src/content/entities.js`):
  plain composed entities (`id`, `type`, `position`, `state`, `tags`,
  `components`) with no inheritance hierarchy. Player, Tree, Rock, Door,
  Chest, and GroundItem are all built from the same factory.
- **Interaction discovery** (`src/interaction/`): a generic
  `InteractionSystem` that answers "what can this actor do to this
  target right now" from data — target tags plus pluggable, typed
  requirements (`actorHasCapability`, `targetHasTag`, `targetStateIn`,
  `inRange`). No entity-type branching anywhere in engine code.
- **Capabilities**: a plain `Set<string>` component, not a skill/level
  system. Six starter capabilities on the Player (`move`, `inspect`,
  `take`, `chop`, `mine`, `open`).
- **Intent pipeline** (`src/intent/IntentSystem.js`): mouse/keyboard
  input produces Intent; it never calls gameplay code directly. The
  newest intent for an actor always replaces the previous one.
- **Actions** (`src/action/`): `ActionInstance` separates "what an
  interaction could do" from "what's happening right now"
  (`PENDING → MOVING → ACTIVE → COMPLETED`, or `CANCELLED`/`FAILED`).
  Progress is advanced by the fixed-step simulation loop.
- **Move-to-interact**: selecting an out-of-range interaction walks the
  actor into range and then starts automatically — implemented once,
  generically, for every interaction. Includes a stall/timeout guard
  (`ActionSystem.MAX_APPROACH_SECONDS`) so an unreachable target fails
  cleanly instead of leaving the action stuck in `MOVING` forever.
- **Interruption**: starting a new intent while mid-action (moving or
  active) cancels the old action immediately — this falls directly out
  of "the newest intent always wins," with no separate cancel path to
  maintain.
- **Effects** (`src/effects/EffectSystem.js`): `giveItem`, `removeItem`,
  `changeEntityState`, `changeCollision`, `spawnEntity`, `removeEntity`,
  `scheduleAfter`, `emitEvent` — the only boundary through which
  completed interactions touch world/actor state.
- **Events** (`src/events/EventBus.js`): a small pub/sub used for
  meaningful, decoupled observations (`action:started/completed/
  cancelled/failed`, `entity:stateChanged/spawned/removed`,
  `inventory:changed`, `interaction:inspected`, `intent:changed`).
- **Movement** (`src/movement/MovementSystem.js`): simple direct-line
  movement toward a point with minimal axis-sliding. Not pathfinding —
  see README "Known simplifications."
- **Camera** (`src/rendering/Camera.js`): follows the player with zero
  smoothing by default (instant, no added control latency); smoothing is
  supported but off by default.
- **Rendering boundary** (`src/rendering/Renderer.js`,
  `CanvasRenderer.js`): an abstract one-method renderer contract; Canvas
  2D is the only implementation, and the only file touching a 2D
  context. Gameplay code never draws directly.
- **Input** (`src/input/InputSystem.js`): mouse hover/click and
  WASD/arrow-key movement, all routed through Intent. Left click =
  move-or-default-interact; right click = context menu.
- **UI** (`src/ui/`): a context menu generated entirely from interaction
  discovery (no per-entity-type templates), a debug overlay (F3), a
  minimal inventory readout, and a transient toast (used for Inspect
  results and failure feedback).
- **Inventory** (`src/inventory/Inventory.js`): tiny `add/remove/count/
  has` item bag — no slots, no stacking rules, no full RPG UI.
- **Debug overlay / performance instrumentation**: FPS, frame time, sim
  time, render time, and four internal pipeline timestamps (input,
  intent, sim, frame) — explicitly documented as internal-pipeline
  instrumentation, not physical input-to-photon latency. Also shows live
  hovered-entity inspection and the actor's current intent/action/
  progress.
- **Test content** (`src/content/testWorld.js`): one small world — three
  Trees, two Rocks, one Door dividing two rooms, one Chest, one
  Ground Log, and the Player. Nothing more was added to make the demo
  look bigger.

### Added (same-milestone follow-up: presentation/feedback layer)

- **`FeedbackSystem`** (`src/presentation/FeedbackSystem.js`): transient
  visual feedback — hover rings, click/interact acknowledgement pulses,
  a sustained ring while an action is active, completion/failure
  flashes, and a pulse on `entity:stateChanged` — as its own state,
  explicitly separate from `World`. Instantiated in `main.js`, not
  `Engine`; ticks on the render clock (`performance.now()` passed in
  from `GameLoop`'s render callback), not the fixed simulation step.
- `CanvasRenderer` no longer decides what hover/active/completion
  feedback looks like — it asks `FeedbackSystem` what's active and
  draws whatever style comes back. All previously-hardcoded feedback
  colors (`'#ffffff'`, `'#ffd54f'`, `'#66bb6a'`/`'#90a4ae'` for the
  progress bar) moved into `FeedbackSystem`'s default style table.
- Entities can now optionally carry a `feedback` component overriding
  any named style; `src/content/entities.js` demonstrates this with a
  leaf-green completion flash on Tree and a pale-gold one on Rock,
  while every other entity relies on the engine defaults.
- New, genuinely measured debug-overlay field: **Intent→acknowledged**
  — real milliseconds from `IntentSystem.setIntent()` to the first
  rendered frame carrying that intent's acknowledgement feedback.
- Bug caught during verification (by sampling actual rendered pixels
  with `getImageData`, not just eyeballing screenshots): hovering an
  entity you were actively acting on drew two rings at an identical
  radius, so the later one silently overdrew the earlier one. Fixed by
  giving each ring style its own default `padding` so concurrent rings
  nest as visible concentric circles instead of hiding one another.

### Explicitly out of scope for this milestone

Multiplayer, networking, accounts, a server/database, quests, skill
progression, crafting, an economy, advanced combat, procedural world
generation, complex AI, animation, large maps, an asset pipeline, a map
editor, a scripting language, and any visual creation tools (Cyclops Map/
Entity/Art/Motion/World). See README "Known simplifications" for the
smaller, in-milestone simplifications (movement is not pathfinding, one
human actor, fixed canvas size, and so on).
