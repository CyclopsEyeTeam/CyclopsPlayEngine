# Play Engine Authoring Capability Matrix

Repository reality after Rotary Workshop Diverter v1.
“Runtime” means Cyclops can execute the capability. “Authorable” means a user
can make or edit the relevant truth through the shipped Play Engine UI without
editing source or JSON. Seeded content is evidence only; it is not counted as
UI authoring.

## Playable World v1 — human capability split

| Capability area | AUTHORING CAPABILITY | PLAY CAPABILITY | RUNTIME WORLD CAPABILITY | Status / evidence |
|---|---|---|---|---|
| Ordinary world construction | Map UI places, selects, edits and composes the unchanged 61-entry workshop; Motion, Scene and Choreography Web author existing world behaviour | Player encounters the authored body, beam, fixture, machine, trolley and relay through the world | World owns ordinary entity truth; domain systems retain their entities and interpretation | **PROVEN** by the existing workshop chain |
| Direct target roles | Definition schema saves/loads named role, target/focus tags and finite Move ids; current production roles are source-authored because no general Map role editor exists | Pointer or context selection requests the role's currently relevant action | Disposable adapter maps Interaction → Intent → Action to a Move request; Move Network alone decides availability | **PARTIAL AUTHORING / PROVEN PLAY+RUNTIME**; `validation/direct-control-workshop.html` 49/49 |
| Discovery and rejection | Authors supply action labels and ordinary target groupings | Legitimate targets receive a restrained world cue; context states `UNAVAILABLE`; invalid requests visibly answer and explain why | Presentation owns cues/focus; Action owns failure; histories are bounded and runtime-only | **PROVEN MINIMUM**, not a quest/objective UI |
| Finite free choice | Three choices are ordinary source-authored Moves/links/Scene/Motion content; every ordering is explicit and inspectable | At PLAY start, the player may observe the fixture, exercise the trolley, ping the relay, or begin the full workshop; active choices can be replaced | Existing qualitative links, Scene conduction and latest-accepted transient Motion resolve deterministically | **PROVEN**; `validation/playable-world.html` 36/36 |
| Spatial participant choice | Four participant/destination choices and five bounded routes are source-authored; general direct-role/route editing remains pressure | Mark III or trolley may service either spatial target; a mid-journey switch preserves both positions and later returns to the paused actor | Move Network owns finite availability; Spatial Commit owns current-position transfer; per-entity Motion owns pause/resume; no participant owner exists | **PROVEN PLAY+RUNTIME / PARTIAL AUTHORING**; `validation/two-zone-field-service.html` 68/68 |
| Reciprocal world consequence | Eight roles, 17 Moves, 20 links and six routes are source-authored; existing Motion/Scene/Move forms can inspect/edit underlying definitions but no generalized causal-route editor exists | Successful service at either zone visibly changes the other zone and requires a materially different actor/path; invalid stale choices reject and recover | Completed finite Move/outgoing links own availability; Scene causes ordinary held Motion; Spatial Commit and domain systems retain their truths; no predicate/capability/task owner | **PROVEN PLAY+RUNTIME / PARTIAL AUTHORING**; `validation/reciprocal-two-zone-consequence.html` 60/60 |
| Reciprocal physical object handling | 27 Moves, 32 links, six routes and 12 roles are source-authored; existing Compound/entity, Motion, Scene, Spatial Commit and translation-follow forms express all behaviour | The same three-part probe releases, is explicitly picked up, follows Mark III or trolley, survives interruption/switch/resume, is explicitly used and released | Move links own finite availability; World retains entity identity; Spatial Commit owns current position/translation relation; no item/inventory/capability/ownership owner exists | **PROVEN PLAY+RUNTIME / PARTIAL AUTHORING**; `validation/reciprocal-tool-service.html` 59/59 |
| Sequential participant handoff | 25 Moves, 31 links, three routes and six roles are source-authored; existing Scene establish/release, Motion and finite Move forms express both directions | Mark and trolley rendezvous independently; old carrier releases to stable World truth; new carrier explicitly accepts; trolley uses/returns; Mark releases finally | Spatial Commit alone owns the one-carrier relation/current position; Move owns finite availability; no transaction/offer/inventory/ownership/cooperation owner exists | **PROVEN PLAY+RUNTIME / PARTIAL AUTHORING**; `validation/mark-trolley-probe-handoff.html` 71/71 |
| Finite cooperative readiness | 22 Moves, 24 links, four routes, seven direct roles and six new Scene events are source-authored; existing forms express the full result | Mark seats the same probe, trolley settles a different remote regulator, either may act first, both interruptions resume, and final press input is both-only | Completed Move identity owns four bounded situations; Spatial Commit owns fixture relation; existing press/domain owners perform result; no condition/task/cooperation owner | **PROVEN PLAY+RUNTIME / PARTIAL AUTHORING**; `validation/cooperative-calibration.html` 62/62 |
| Cooperative consequence use | Eight reused Moves, ten links, four extended routes and three roles are source-authored; no entity, clip or event is added | After both contributions and explicit press, the same trolley crosses, commits, approaches and explicitly calibrates the existing relay; both orders and two interruption sites recover | Existing owners retain every stage; Move observation now ignores completed held history while still discovering live external Motion | **PROVEN PLAY+RUNTIME / PARTIAL AUTHORING**; `validation/cooperative-consequence-use.html` 53/53 |
| Finite cooperative access reversal | Eleven Moves, sixteen links, four replaced routes, four roles, ten events and one return clip are source-authored; no entity/system is added | Same probe withdrawal physically closes access around the far-side trolley; local work remains valid; restore + explicit press reopens; interruption-safe return commits home | Move identity owns reversible availability; Spatial Commit owns probe relation/trolley position; Scene/Motion/domain owners retain meaning; no access/zone/task state | **PROVEN PLAY+RUNTIME / PARTIAL AUTHORING**; `validation/cooperative-access-reversal.html` 64/64 |
| Separated-side cooperative recovery | Twelve Moves, sixteen links, five replacement routes, four roles and five events are source-authored; all 64 entries and all Motion clips are reused | Mark repairs the exact near-side probe while trolley services the far-side relay; either order and both interruptions recover; both-ready exposes a separate explicit press and physical return | Current Move identity owns bounded readiness; each participant changes only local ordinary truth; Scene/domain owners perform; no predicate/synchronization/task/remote-action state | **PROVEN PLAY+RUNTIME / PARTIAL AUTHORING**; `validation/separated-side-cooperative-recovery.html` 60/60 |
| Reversible separated readiness | Five Moves, ten links, four routes, two roles, five events and one unlatch clip extend the source-authored graph; no entity/system is added | From genuine both-ready, Mark may interrupt preparation, withdraw the exact probe, receive stale-press rejection, restore through interruption and repeat; trolley truth is preserved | Current Move identity removes/restores bounded availability; Spatial Commit owns the probe relation; no readiness/predicate/dependency/cooperative/rollback state | **PROVEN PLAY+RUNTIME / PARTIAL AUTHORING**; `validation/separated-side-readiness-withdrawal.html` 45/45 |
| Unused open-route cancellation | Three Moves, ten links, five routes and two roles extend the source-authored graph; no entity/clip/event/system is added | A displayed but unused return disappears when the exact probe is withdrawn; stale input rejects; restore plus fresh press is required | Interaction/Action revalidate current Move availability; no promise, opportunity, reservation, access or rollback state exists | **PROVEN PLAY+RUNTIME / PARTIAL AUTHORING**; `validation/open-route-cancellation.html` 47/47 |
| Accepted mid-route cause withdrawal | Eight contextual Moves, eleven links and one route preserve the parent graph while reusing roles and every physical performance | Early/middle/exiting return commits and pauses before real probe withdrawal; barrier closes; restore + fresh press exposes same-playhead resume and one arrival | Accepted Move/Motion remain authoritative until existing interruption; Spatial Commit owns in-route truth; no cancellation/occupancy/transaction/access owner | **PROVEN PLAY+RUNTIME / PARTIAL AUTHORING**; `validation/mid-traversal-route-withdrawal.html` 40/40 |
| Full systemic task | Existing authored sequence remains unchanged; no saved route is auto-executed | Human can acquire/align/seat beam, operate machine, open access, cross, remove/close, approach relay and perform work | Spatial Commit, translation-follow, Manaic, Light, Surface/Reflection and Particles keep their established ownership | **PROVEN** by manual canvas-only playthrough and full suite |
| Runtime isolation | MapData retains authored definitions and committed entity truth; live Move/playhead/follow snapshots are not supported | STOP returns to a clean PLAY-ready creation | Focus, registrations, readiness, access, current Move, playheads, runtime positions, consequences, object relationships and history are discarded | **PROVEN**; four removal/reuse arrangements reload byte-identically; authored STOP/restart is exact; complete suite 2766/2766 |

| Capability | Runtime | Authorable in Play Engine | Inspectable | Serializable | Production proof |
|---|---:|---:|---:|---:|---|
| Map tiles / current-map editing | ✅ | ✅ paint/erase; no separate blank-map wizard | ✅ | ✅ | Reactive World + Perceptable maps |
| Ordinary entity placement / select / move / delete | ✅ | ✅ | ✅ | ✅ | Eye, FAIR, RANDOM, workshop environment |
| Entity state and supported instance properties | ✅ | ✅ Inspector | ✅ | ✅ | Complete Map-backed suites |
| Structured Infinite Colour | ✅ | ◐ choose registered influences/structured content; no arbitrary recipe builder | ✅ component/provenance | ✅ preserved structurally | Eye, symbols, Light/Surface proofs |
| Point Light | ✅ | ✅ position, state, influence, intensity, range | ✅ resolved influence | ✅ | Workshop environment + campfire |
| Surface / Reflection | ✅ | ✅ supported scalar/eligibility fields | ✅ source/receiver/derived-view provenance | ✅ | Workshop hearth + reflection suites |
| Particles | ✅ | ✅ placed emitters and Map-authored burst definitions | ✅ bounded metrics/provenance | ✅ definitions only | Workshop embers + Reactive World |
| Spatial Audio Source | ✅ | ✅ loop, gain, state, position | ✅ | ✅ source config only | Workshop campfire + audio suite |
| MotionClip | ✅ | ✅ in Cyclops Motion; saved clips can now be adopted into Map | ✅ tracks/playback | ✅ full adopted clip | `authoring-mechanism-arrive` |
| Scene semantic bindings | ✅ | ✅ event, cooldown, receiver, registered effect/clip, Motion slot/hold/resume, explicit spatial commit and establish/release translation-follow | ✅ trigger result/provenance | ✅ | `authoring.mechanism-arrive` → Eye focus; two-station commit/resume; workshop transfer |
| Compound placement | ✅ | ✅ registered and Map-authored definitions | ✅ anchor/children/owner | ✅ definition + instance | Workshop Eye/FAIR/RANDOM |
| Create reusable composition from ordinary entities | ✅ | ✅ collect selections → name → create reusable | ✅ children stay ordinary | ✅ local offsets/params | Workshop Eye/FAIR/RANDOM |
| Compound nesting / overrides / rotation / scale | — | — intentionally unsupported | — | — | Rejected as unearned |
| Manaic source/profile and receiver opt-in | ✅ | ✅ source/profile panel plus Light/Surface receiver fields | ✅ event → Impulse → receivers → influence | ✅ authored rules only | Workshop hearth + light; focused multi-receiver gate |
| Eye semantic LOOK / BLINK / PUPIL | ✅ | ✅ optional Eye panel using registered Motion | ✅ winners/suppression/source | ✅ rules only | Mechanical Eye + semantic suite |
| DrawPlayer Mark I mechanical character | ✅ ordinary 18-part reusable composition + 22 portable Motion clips + 8 Scene events | ✅ whole-character placement/move and genuine child Inspector editing | ✅ event → Scene → clip/part; footfall → Impulse → receiver | ✅ complete saved MapData | `validation/drawplayer-mark-i.html` 52/52; complete suite 841/841 |
| DrawPlayer Mark II locomotion/interruption | ✅ evolves the same body with 18 Motion-authored clips (40 total), 14 Scene events, repeated forward/backward gait, pivots, stop and aggressive interruption | ✅ clips created in Motion, adopted in Map, bound in Scene; leg/torso/arm remain ordinary Inspector targets | ✅ event → grouped clips/current winner; alternating footfall → Impulse → receiver | ✅ `drawplayer-mark-ii.map.json`; no pose/playhead/interruption runtime | `validation/drawplayer-mark-ii.html` 49/49; complete suite 890/890 |
| Move Network v1 linked availability | ✅ observes one existing Motion clip's phase and requests existing Scene events; no second playhead, scheduler, blending or movement owner | ✅ compact Choreography Web authors named moves, links, qualitative phase overrides and manually advanced saved routes | ✅ request → phase/compatibility → accepted/rejected → Scene event; bounded 24-entry history | ✅ authored definition only; current move/phase/route cursor/history remain transient | `validation/move-network-v1.html` 45/45; complete suite 935/935 |
| Mark II Maintenance / Interaction Vignette v1 | ✅ visual approach → stop/turn/reach → one operation → return/settle against an ordinary three-part console | ✅ existing Motion adoption, Scene form (including existing slot/hold), Choreography Web, Compound and Inspector controls; canonical composition recipe is content, not a new tool | ✅ Move/phase/link → request → Scene/Motion → `drawplayer.operate` → Manaic → Light/Surface | ✅ one MapData document; no route cursor, sampled travel, operation or receiver runtime | `validation/drawplayer-maintenance-vignette.html` 43/43; complete suite 978/978 |
| Two-Station Spatial Continuity v1 | ✅ cumulative origin → A → B → settle, STOP/ATTENTION commit + same-playhead resume, opposite-side operations | ✅ existing Motion/Scene/Choreography controls plus one spatial-commit response and Motion resume checkbox | ✅ authored/current/presented position; commit cause/entity delta; Move request/phase; operation → Impulse → local receivers | ✅ authored stations/clips/Scene/network only; current positions, paused carriers, commit/route histories stay transient | `validation/drawplayer-two-station-vignette.html` 51/51; complete suite 1029/1029 |
| Ordinary Cargo Handoff v1 | ✅ one non-character Compound travels SOURCE → CHECKPOINT → DESTINATION across horizontal and vertical legs with two interrupted same-playhead resumes | ✅ ordinary entity/Compound, Motion and Scene controls; no cargo UI or Move Network | ✅ authored/current/presented positions; Scene → sample → commit → World and handoff → Impulse → local receivers | ✅ cargo/stations/clips/Scene only; committed positions, paused playheads and histories stay transient | `validation/cargo-handoff-v1.html` 40/40; complete suite 1069/1069 |
| Workshop Hoist Handoff v1 | ✅ one cargo identity moves with independent horizontal Hoist A, transfers explicitly, moves with vertical Hoist B, then remains placed while both carriers move independently | ✅ ordinary Entity/Compound/Motion plus Scene establish/release/commit controls and carrier id; no hoist/cargo UI | ✅ carrier Motion → inherited translation → commit → cargo World; establish/release/transfer and Manaic receiver provenance | ✅ authored mechanisms/cargo/clips/Scene only; active relationships, inherited offsets, commits and histories stay transient | `validation/workshop-hoist-v1.html` 55/55; complete suite 1124/1124 |
| Ordinary Workshop Process v1 | ✅ released cargo is engaged, scanned, interrupted/resumed, completed and released by an independent ordinary mechanism; same entity ids and World position survive | ✅ ordinary Compound/Inspector plus existing Motion adoption and Scene motion/spatial/Manaic responses; no process UI | ✅ begin/apply/interrupt/complete/release → mechanism Motion/commit → Impulse/receivers → held cargo Presentation result | ✅ mechanism, clips, receiver rules and Scene only; result, playheads, impulses and process history remain transient | `validation/workshop-process-v1.html` 46/46; complete suite 1170/1170 |
| Downstream Delivery v1 | ✅ same calibrated cargo moves again, interrupts/resumes, arrives quietly and is explicitly accepted by one ordinary recipient | ✅ ordinary Compound/Inspector plus existing ambient/transient Motion, Scene spatial commit and Manaic response controls; no recipient UI | ✅ cargo identity + ambient result → transient travel → commit/arrival → explicit accept → recipient Motion/Light/Surface | ✅ recipient, clips, receiver rules and Scene only; calibration, current position, acceptance and history remain transient | `validation/downstream-delivery-v1.html` 45/45; complete suite 1215/1215 |
| Recipient Release / Outflow v1 | ✅ same accepted cargo is explicitly released, moves independently again, interrupts/resumes and arrives at an ordinary staging pad | ✅ existing Motion adoption and Scene motion/spatial response controls; no release/outflow/holder UI | ✅ accept → release → recipient settle; cargo Motion → commit → new World position; identity/result/relationship inspection remains separate | ✅ clips, Scene and ordinary destination only; release, result, playheads, positions and histories remain transient | `validation/recipient-release-outflow-v1.html` 47/47; complete suite 1262/1262 |
| Outflow Pickup / Third-Mechanism Transfer v1 | ✅ one new independent sled approaches, explicitly picks up the same cargo, carries/interrupts/resumes, releases and departs alone | ✅ ordinary Compound/Inspector plus existing Motion adoption and Scene follow/carrier-id controls; no carrier/pickup UI | ✅ approach commit → pickup/follow → carrier Motion → carrier+cargo commit → release; cargo identity/result remain separate | ✅ sled/destination/clips/Scene only; relationship, current positions, playheads and lifecycle history remain transient | `validation/outflow-third-mechanism-v1.html` 60/60; complete suite 1322/1322 |
| Processed Cargo Installation / Machine Activation v1 | ✅ same cargo explicitly docks, installs, activates an ordinary machine and opens an independent access gate; interruption/removal/reinstall are deterministic | ✅ existing Compound/Inspector/Scene/Choreography Web controls; no machine/install/socket/power UI | ✅ request/phase rejection → Scene cause → Motion/Spatial Commit + Manaic → domain receivers → gate consequence | ✅ machine/gate/clips/Scene/network only; installation, current moves/playheads/receivers/history remain transient | `validation/processed-cargo-installation-v1.html` 68/68; complete suite 1390/1390 |
| Open Gate Traversal v1 | ✅ independent traveller is blocked by the closed gate, crosses only after the real cargo install opens it, remains far-side after closure, and can return after reinstall/reopen | ✅ ordinary Compound/Inspector plus existing Scene/Choreography Web/Motion/Spatial Commit controls; no gate-condition, collision or navigation UI | ✅ rejected/accepted request → current Move/link → Scene cause → Motion sample → Spatial Commit → current World position | ✅ traveller/clips/Scene/network only; gate phase, current move, positions, playheads and histories remain transient | `validation/open-gate-traversal-v1.html` 59/59; complete suite 1449/1449 |
| Far-Side Maintenance / Delivery v1 | ✅ real cargo opens real gate; trolley crosses, approaches from committed far-side World position, explicitly calibrates an ordinary relay, is blocked from return after closure, then returns after reinstall/reopen | ✅ ordinary Compound/Inspector plus existing Scene/Choreography Web/Motion/Spatial Commit/Manaic controls; no task, capability, condition, area or navigation UI | ✅ install → open → cross → approach → explicit work → Motion/Manaic → Light/Surface/Reflection/Particles; close → blocked return → reopen → return | ✅ target/clips/Scene/network/receiver definitions only; task result, access, current positions, playheads and histories remain transient | `validation/far-side-maintenance-v1.html` 63/63; complete suite 1512/1512 |
| Calibrated Sample Return v1 | ✅ relay work releases one pre-authored sample; the existing trolley picks it up, carries it through the reopened gate and explicitly hands it to the existing receiver | ✅ ordinary Compound/Inspector plus existing Scene/Choreography Web/Motion/Spatial Commit/translation-follow/Manaic controls; no spawning, inventory or ownership UI | ✅ work completion → reveal → pickup/follow → interrupted carry/commit → release/handoff → receiver domains | ✅ one sample identity and authored rules only; visibility, relation, current position, playheads and histories remain transient | `validation/calibrated-sample-return-v1.html` 60/60; complete suite 1572/1572 |
| DrawPlayer Mark III — Systemic World Participation v1 | ✅ unchanged 18-part Mark II body uses the real cargo/controller/gate/relay/sample/receiver task chain: approach, open, cross, service, acquire, carry, return, handoff, release and settle | ✅ existing Compound/Inspector/Motion/Scene/Choreography Web/Spatial Commit/translation-follow/Manaic controls; genuine hand/arm/sample/target remain ordinary selectable entities | ✅ Move request/phase → Scene → Motion sample → Spatial Commit; sample follows the real right-hand entity; explicit work/handoff → Manaic/domain receivers | ✅ body/world/clips/Scene/network definitions only; relation, visibility, positions, playheads, route and provenance remain transient | `validation/drawplayer-mark-iii-systemic-world.html` 81/81; complete 38-page suite 1653/1653 |
| Cyclops Two-Zone Field Service v1 | ✅ same 61 entries, two ordinary targets and two ordinary participants; no participant/task/navigation runtime | ◐ existing Move/Scene/Motion/Spatial Commit/Manaic UI vocabulary; eight role mappings and finite route variants remain source-authored | ✅ input/role/Move/Scene/spatial/Manaic receiver provenance | ✅ definitions only; current positions, selected participant, service results and playheads remain transient | `validation/two-zone-field-service.html` 68/68; complete 45-page suite 2067/2067 |
| Cyclops Reciprocal Two-Zone Consequence v1 | ✅ same 61 entries; explicit service at either zone changes legitimate handling at the other through existing Move/Scene/Motion/Spatial Commit/Manaic/domain systems | ◐ existing authoring vocabulary; reciprocal direct roles and finite route variants remain source-authored | ✅ exact service cause → Scene → held consequence Motion; input rejection, Move, spatial and receiver histories remain distinct and bounded | ✅ definitions only; guide/cradle expression, availability, current positions and histories remain transient | `validation/reciprocal-two-zone-consequence.html` 60/60; complete 46-page suite 2127/2127 |
| Cyclops Reciprocal Tool / Component Service v1 | ✅ exact reciprocal place plus one ordinary three-part probe; A-first Mark III and B-first trolley routes use existing Motion/Scene/Spatial Commit/translation-follow/Manaic/domain systems | ◐ existing authoring vocabulary; 27 Moves, 32 links, six routes and 12 roles remain source-authored | ✅ human request → successful service → release → pickup/follow → Motion/commit → explicit use/release → domain response; histories bounded | ✅ definitions only; availability, carrier relationship, current position, current Move, playheads and consequences remain transient | `validation/reciprocal-tool-service.html` 59/59; complete 47-page suite 2186/2186 |
| Cyclops Mark III ↔ Trolley Probe Handoff v1 | ✅ exact 64-entry reciprocal place; same probe, Mark and trolley; sequential release/accept in both directions through existing systems | ◐ existing authoring vocabulary; 25 Moves, 31 links, three routes and six roles remain source-authored | ✅ input → participant → acquire/travel → release → stable World truth → accept → carry/use/return → reverse handoff → release; histories bounded | ✅ definitions only; relationship, transfer interval, positions, current Move, playheads, focus and consequences remain transient | `validation/mark-trolley-probe-handoff.html` 71/71; complete 48-page suite 2257/2257 |
| Cyclops Cooperative Calibration v1 | ✅ exact 64-entry handoff place; same probe, Mark, trolley, zones, press and barrier; no new entity/system | ◐ existing authoring vocabulary; 22 Moves, 24 links, four routes, seven roles and six events remain source-authored | ✅ independent input → participant → local contribution → ordinary world truth; both-ready Move → explicit final input → existing press/domain response | ✅ definitions only; readiness, fixture relation, current positions, playheads, focus, consequence and histories remain transient | `validation/cooperative-calibration.html` 62/62; complete 49-page suite 2319/2319 |
| Cyclops Cooperative Consequence Use v1 | ✅ exact cooperative place; same trolley, barrier and relay; no new entity/clip/event/system | ◐ existing authoring vocabulary; eight reused Moves, ten links, four routes and three roles extend the graph in source | ✅ shared press → open barrier → trolley traversal/commit → approach → explicit relay calibration; both orders and interruptions recover | ✅ definitions only; readiness, access, position, Move identity, receiver response and histories remain transient | `validation/cooperative-consequence-use.html` 53/53; complete 50-page suite 2372/2372 |
| Cyclops Cooperative Return / Access Reversal v1 | ✅ exact 64-entry cooperative place; same probe, trolley, press, barrier and relay; one authored return clip, no new system | ◐ existing authoring vocabulary; eleven Moves, sixteen links, four replaced routes, four roles and ten events remain source-authored | ✅ probe withdrawal → physical closure → blocked return + local work → interrupted restore → explicit press/reopen → interrupted return/commit home | ✅ definitions only; access, relation, positions, Move/playhead state and histories remain transient | `validation/cooperative-access-reversal.html` 64/64; complete 51-page suite 2436/2436 |
| Cyclops Separated-Side Cooperative Recovery v1 | ✅ exact 64-entry reversal place; same probe, fixture, trolley, relay, press and barrier; zero new clips/systems | ◐ existing authoring vocabulary; twelve Moves, sixteen links, five replacement routes, four roles and five events remain source-authored | ✅ independent near/far contribution branches → both-ready → explicit press → existing open response → interrupted physical return; five interaction runs | ✅ definitions only; readiness, positions, relations, Move/playhead state, receiver response and histories remain transient | `validation/separated-side-cooperative-recovery.html` 60/60; complete 52-page suite 2496/2496 |
| Cyclops Separated-Side Readiness Withdrawal v1 | ✅ exact 64-entry recovery place; same probe, fixture, trolley and relay; one authored unlatch clip, zero new systems | ◐ existing authoring vocabulary; five Moves, ten links, four routes, two roles and five events extend the source-authored graph | ✅ both genuine readiness orders → interruptible preparation → physical withdrawal → stale press rejection → interrupted restoration → repeated readiness return | ✅ definitions only; contribution/readiness, relationship, Move/playhead state and histories remain transient | `validation/separated-side-readiness-withdrawal.html` 45/45; complete 53-page suite 2541/2541 |
| Cyclops Open-Route Cancellation Before Traversal v1 | ✅ exact 64-entry readiness place; same probe, press, barrier and trolley; zero new clips/events/systems | ◐ existing authoring vocabulary; three Moves, ten links, five routes and two roles extend the source-authored graph | ✅ explicit open → unused/discovered crossing → physical withdrawal/closure → stale action rejection → restore → fresh press → interrupted return | ✅ definitions only; access expression, discovery, relationship, Move/playhead state and histories remain transient | `validation/open-route-cancellation.html` 47/47; complete 54-page suite 2588/2588 |
| Cyclops Mid-Traversal Route Withdrawal v1 | ✅ exact 64-entry open-route place; same probe, press, barrier, trolley and physical performances; zero new entities/clips/events/systems | ◐ existing authoring vocabulary; eight contextual Moves, eleven links and one route preserve every parent path while distinguishing accepted traversal through restore/reopen; roles reused | ✅ accepted return → live playhead → interruption/Spatial Commit → real withdrawal/closure → restore → fresh press → same-playhead resume → one arrival | ✅ definitions only; accepted/current position, pause, access expression, relationships and all provenance remain transient | `validation/mid-traversal-route-withdrawal.html` 40/40; complete 55-page suite 2628/2628 |
| Cyclops Persistent World Transformation v1 | ✅ one real three-part plank moves from storage to a committed installed walkway; current coordinates expose crossing, leave/return and reuse | ◐ existing Compound/Motion/Scene/Spatial controls; 28 Moves, 42 links, one route and five roles remain source-authored; narrow link position requirements are portable data | ✅ Interaction/Move → Scene/Motion → transient right-hand follow → Spatial Commit/release → World position → request-time Move revalidation; bounded provenance separates history from current truth | ✅ installed committed World reloads at 343,404 bytes; no duplicate, Motion or relation; in-flight playhead/relation save honestly unsupported | `validation/persistent-world-transformation.html` 64/64; complete 56-page suite 2692/2692 |
| Broken Walkway Removal & Reuse v1 | ✅ the same ordinary three-part plank is removed from one installed function, travels with neither function, becomes a raised service-access bed for the existing trolley, and is fully restored as the walkway | ◐ existing Compound/Motion/Scene/Spatial controls; 30 Moves, 48 links, one route and four roles are source-authored; no new editor or runtime system | ✅ current entity coordinates alone select walkway/service availability; request-time revalidation rejects both cached stale uses; Motion/Scene/Spatial Commit retain ownership and bounded provenance | ✅ walkway, transit, service and restored arrangements reload byte-identically; live relationship/Move/playhead remain honestly transient | `validation/broken-walkway-removal-reuse.html` 74/74; complete 57-page suite 2766/2766 |
| True Inclined Service Ramp v1 | ✅ the same plank visibly rotates into a real 30.26° incline; correct coordinates with a wrong angle cannot authorize use | ◐ four source-authored Motion clips plus existing Scene/Move data; MapData accepts an entity angle, but no general Inspector angle control or compound rotation tool was earned | ✅ World owns planar radians; Presentation adds relative Motion; Spatial Commit samples translation+angle; Move Network revalidates finite position+orientation requirements | ✅ stored, walkway, transit, partial rotation, inclined and returned states preserve their own bytes; transient playheads remain absent | `validation/true-inclined-service-ramp.html` 80/80 |
| Mechanical Valve / Orientation Generality v1 | ✅ one ordinary handle stays at one position while its committed angle alone enables or withholds an independent downstream mechanism | ◐ ordinary entity definitions plus source-authored Motion/Scene/Move data; no valve-state or general rotation editor was needed | ✅ Interaction → Move → Scene → Motion/Presentation → Spatial Commit → World angle → finite request-time revalidation; provenance remains bounded | ✅ closed, partial, open and reclosed snapshots preserve their own bytes; STOP/restart returns exactly to authored closed truth | `validation/mechanical-valve.html` 61/61; complete 59-page suite 2907/2907 |
| Rotary Workshop Diverter v1 | ✅ one fixed arm angle selects one of two mutually exclusive physical carrier routes; a committed intermediate angle selects neither | ◐ five ordinary definitions plus source-authored Motion/Scene/Move data; no diverter, mode, route-selection or general routing editor was needed | ✅ Interaction → finite Move topology → Scene → Motion → Spatial Commit → current World orientation/position; cached branches revalidate and live conflicting operation is withheld until commit | ✅ angle A, intermediate, angle B and carrier-at-A/B states preserve their own bytes; repeated cycles and STOP/restart are exact | `validation/rotary-workshop-diverter.html` 94/94; complete 60-page suite 3001/3001 |
| Two-Machine Service Station v1 | ✅ diverter orientation routes one carrier; committed arrival A/B independently authorizes a lift-position or fixture-orientation consequence | ◐ four ordinary definitions plus source-authored Motion/Scene/Move extensions; no workflow, station, condition or dependency editor/system | ✅ route selection reads arm orientation; local service reads carrier position; Motion/Spatial Commit produce distinct physical results; cached service revalidates on departure | ✅ ten authored/runtime World snapshots preserve their own bytes and re-derive authority; STOP/restart is exact | `validation/two-machine-service-station.html` 92/92; complete 61-page suite 3093/3093 |
| Service-Result Handoff / Reuse v1 | ✅ one ordinary coupler is physically rotated at A, carried by Mark, qualified by current position+orientation at B, used, removed, returned and reused without replacement | ◐ one ordinary definition plus source-authored Motion/Scene/Move data; no item, crafting, workflow, inventory or predicate editor/system | ✅ Machine A Motion → orientation Spatial Commit → right-hand translation-follow → carrier commit/release → finite position+orientation revalidation → Machine B consequence | ✅ twelve committed physical snapshots preserve their own bytes; one ID survives; transient follow/playheads stay absent; STOP/restart is exact | `validation/service-result-handoff.html` 94/94; complete 62-page suite 3187/3187 |
| World-Timed Resolution (R3) V1 | ✅ scheduled moments, opted-in autonomous Movement ARRIVED/BLOCKED moments and consequence-armed recurring moments read current World truth about their subject on the simulation clock and apply authored existing effects; Intent, Actions and ordinary Movement untouched | ◐ `worldMomentDefinitions` are MapData/source-authored and checked by AuthoringReferenceValidator; arming comes from code-registered authoritative effects or outcomes; no Map UI | ✅ frozen read-only `inspectPending`/`getDiagnostics` (bounded 24); one `world.moment.resolved` Observation per resolution | ✅ definitions only; pending moments, timers and recurrence position never serialize; legacy maps keep their byte shape; STOP ends all pending moments | `validation/r3-gate-a`…`r3-gate-d` 24/24, 15/15, 11/11, 16/16; frozen Movement golden; complete 68-page suite 2996 checks, only PRE-EXISTING Zilo aggregate timeout |
| PLAY / STOP isolation | ✅ | ✅ | ✅ live owner traces | ✅ authored truth only | All production creations; byte-identical gates |
| General geometry/path construction | ◐ ordinary circle/rect recipes; no path authoring language | ◐ registered parts can be arranged, but arbitrary geometry parameters require content definitions | ✅ | ✅ existing recipes | Sufficient for current mechanisms; future creation must earn more |

## Earned seams in the Mark I pass

1. **Scene → Manaic semantic response.** Scene can now conduct one authored
   performance beat through `ManaicSystem.triggerImpulse`. Scene supplies the
   truthful cause and position; Manaic still owns profile interpretation,
   spatial propagation, independent receiver delivery, lifetime and
   provenance. No character-specific environmental code was added.
2. **Live chained-event preview.** The currently viewed Scene event is editor
   preview state, so its chooser remains available during PLAY. Every field
   that mutates authored Scene truth remains disabled. This makes real movement
   chains watchable without creating a sequencer or animation graph.

Mark I did **not** earn a parent transform, skeleton, IK, Move Network, blend
stack, character controller or character-specific editor. Mark II still adds
none of those systems: it uses ordinary Motion loops and Scene replacement.
Its second, materially different workload does earn a future narrow Move
Network v1 experiment because move availability, exit conditions, manual
transition management and contextual duplication now recur. It does not earn
implementation during Mark II. See `DRAWPLAYER-CREATION-PRESSURE-LEDGER.md`
for the compatibility evidence and exact boundary.

## Earned seam in the Move Network v1 pass

**Linked availability above Motion and before Scene execution.** A Move points
to an existing Scene event and observes an existing Motion clip for qualitative
ENTERING/ACTIVE/EXITING/COMPLETE availability. A Link stores only
CLEAN/WORKABLE/ROUGH/INVALID meaning, optionally by phase. The Play Engine can
author, undo/redo, save/reload and manually traverse those relationships. Scene
still conducts the accepted semantic event; Motion still owns clip timing and
performance. There is no second playhead, scheduler, pose solver, auto route,
numeric score, blend stack or character controller.

## Earned seam in the Maintenance Vignette pass

**Author the two bounded Presentation options Scene already conducts.** The
real spatial task needs a long-lived visual travel carrier in `ambient` while
ordinary gait/turn/reach requests continue replacing `transient`. Scene now
forwards the existing `hold` flag to `PresentationSystem.playMotion`, and its
small form exposes only the two already-supported base slots plus final-sample
hold. This adds no slot, playhead, sampler, blend rule or World transform.
Presentation remains the owner of sampling/hold; Scene remains the conductor;
authored World position remains unchanged.

## Earned seam in the Two-Station Spatial Continuity pass

**Explicitly commit one presented Motion translation into current runtime World
position.** Production creation proved that Presentation-only hold could not
honestly compose multiple destinations or early STOP/resume. Scene can now
author one `commit-motion-translation` response. `SpatialCommitSystem` asks
Presentation to sample/rebase one existing slot, adds only that delta to the
ordinary entities in the disposable Play World, updates a matching Compound
anchor when every child moved together, and records bounded provenance.

Motion retains the single playhead and may resume the matching paused clip;
Presentation retains sampling; World retains current spatial truth. There is
no independent clock, destination, speed, controller, path, navigation, physics,
facing, second World or second clock. Authored starting positions remain
serializable and STOP discards all committed runtime state byte-identically.

Ordinary Cargo Handoff v1 then used this seam unchanged on a three-part
non-character Compound across two differently directed legs and two
interrupt/resume cycles. Its shared entity tag is authored content, not a
runtime owner. No additional seam was promoted; this is the independent
generality evidence the original DrawPlayer task could not provide alone.

## Earned seam in the Workshop Hoist Handoff pass

**Temporary translation follow between ordinary entities.** Creation proved
that a separately owned cargo could not travel with a carrier's existing live
Motion without duplicating the carrier's displacement tracks onto cargo.
`SpatialCommitSystem` now owns an explicit transient relationship from follower
to carrier plus one existing Motion slot. Establishment samples a baseline so
pickup cannot teleport. Each render update publishes only the current relative
translation into Presentation. Carrier commit advances the follower's runtime
World position once and rebases both offsets; release commits any remaining
visible delta before removing the old carrier. A follower must be explicitly
released before a different carrier can accept it.

Motion ownership never moves to cargo. Presentation only composes the resolved
named offset. World remains current-position truth. Compound remains authored
arrangement. Scene's structured form authors only effect, target and carrier
identity through the existing whole-definition undo stack. Runtime relations
and bounded provenance never serialize and Stop clears them.

The production result earns temporary moves-with and translation inheritance
only. Rotation inheritance, scale inheritance, persistent hierarchy,
skeletons, sockets/grips, inventory, physics joints and constraints remain
unearned.

## Ordinary Workshop Process creation result

The released cargo could be acted upon without another semantic owner. A
five-part scanner uses existing Motion and explicit scanner-only Spatial
Commit; Scene names the operation stages; Manaic supplies the causal impulse;
Light, Surface/Reflection and Particles receive it; a held Motion clip supplies
the same cargo's bounded structured-colour/brightness/scale result for the
remainder of PLAY. Interruption is an ordinary commit/pause followed by the
existing same-clip resume path. Release returns the scanner independently.

No temporary translation follow is needed during processing, so that seam does
not expand. The result remains disposable Presentation rather than invented
authored or durable process state. This creation therefore earns no Process
System, constraint, rotation/scale inheritance, crafting model, or generic
object-capability abstraction.

## Downstream Delivery creation result

The held process result and a second journey compose through the two existing
bounded Motion slots: calibration remains `ambient`, while downstream
translation occupies `transient`. Spatial Commit samples/rebases only the
named travel slot, so partial commit and same-playhead resume preserve the
independent brightness/scale/structured-colour result without inventing a
state blob or blend stack.

Arrival commits current World position and deliberately does nothing else.
Only `downstream.recipient.accept` performs the ordinary cradle Motion and
routes a Manaic cause to local Light and Surface owners. The cargo is neither
consumed nor contained. No capability, inventory, recipient, attachment,
persistence or moves-with seam is earned.

## Processed Cargo Installation / Machine Activation creation result

The exact calibrated cargo positions at an ordinary machine through one
existing Move Network definition. Availability, rather than proximity or a new
type system, rejects install before positioning completes. Explicit Scene
meaning then conducts actuator/gate Motion and one Manaic impulse; existing
Light, Surface and Particle owners supply local response. Opening the separate
access gate is the machine's useful world consequence.

Removal closes the gate and moves the same independent cargo back; reinstall
repeats cleanly. No translation-follow is used, and no installation, machine,
socket, containment, ownership, object-state, power/resource or capability
owner is promoted. The result is content expressed through existing language.

## Open Gate Traversal creation result

The same access gate now has one independent ordinary consumer. The authored
Move Network has no crossing link while its current Move expresses the closed
situation. Completing the real cargo install moves the finite progression to
the state from which crossing is available. This is direct authored
availability for one production creation, not a general predicate engine.

Scene names crossing/interruption/arrival, Motion owns the trolley performance,
and Spatial Commit advances its disposable current World position. Removal
closes the gate without moving the far-side trolley; reposition/reinstall
reopens it and permits the authored return. No condition language, collision,
navigation/pathfinding, capability semantics or persistent gate state is
earned.

## Far-Side Maintenance / Delivery creation result

The existing useful gate consequence now permits useful work rather than only
movement. One ordinary nine-part calibration relay waits beyond the real gate.
The same cargo/controller opens access, the same trolley crosses, and its next
Motion begins from the World position already committed on the far side.
Approach and explicit work are separate Moves: arrival changes nothing, while
`far-side.service` conducts an `ambient` target Motion and one Manaic impulse
received by ordinary Light, Surface/Reflection and Particle owners.

Approach and work can each be interrupted and resumed through current phase,
slot and Spatial Commit semantics. Closing the gate after crossing does not
invalidate local work, but it does leave the return Move unavailable. The same
cargo must be repositioned and reinstalled before the existing return link is
available. No task result, access state, position, playhead or provenance enters
MapData, and STOP restores authored bytes exactly.

This concrete causal progression remains finite authored content. It earns no
capability semantics, general world-condition predicates, navigation/pathfinding,
collision, quest/objective semantics, area/zone semantics or persistent World
state beyond PLAY.

## Calibrated Sample Return creation result

One ordinary sample Compound is authored exactly once. Its three ordinary
entities begin PLAY under a looping `visible:false` ambient Motion, so World
identity and current Presentation availability remain distinct. Successful
relay completion replaces that Motion with a bounded reveal; interrupted work
does not. Repeated completion can repeat expression but cannot duplicate the
one authored identity.

Explicit pickup uses the promoted translation-follow seam. Spatial Commit
keeps the sample coherent with the existing trolley through return
interruption/resume, and current Move links require the genuine cargo/
controller gate-reopen cause. Receiver arrival is not acceptance. Explicit
handoff releases the relation, retains the sample and routes ordinary Motion
and Manaic to the existing receiver's Light and Surface owners. Runtime
position, follow state, visibility, Move history and response provenance never
enter MapData; STOP restores authored bytes exactly.

No new authoring or runtime seam was earned. Runtime spawning, general
presence/availability, exactly-once production machinery, inventory, crafting,
capability semantics, ownership and persistent object state beyond PLAY remain
pressure points only.

## DrawPlayer Mark III — Systemic World Participation result

Mark III evolves the exact Mark II identity: the same 18 ordinary child
entities, Compound definition, authored movement vocabulary and Move Network
remain intact. The body is placed in the existing 107-entity systemic workshop
and completes one coherent route:

```text
idle → approach / open access → cross → far-side service
  → acquire the existing sample → carry / return
  → explicit handoff / release → walk away → settle
```

Every world capability uses the same general path already proven by ordinary
objects. Travel is grouped Motion conducted by Scene; interruption and arrival
sample the named transient clips through Spatial Commit; closed/open gate
availability is expressed by finite Move links; relay use is an explicit Scene
cause; Manaic and the ordinary receiver domains own environmental response;
handoff explicitly releases the existing translation-follow relationship.
There is no character-specific renderer, clock, World mutation, commit path,
gate bypass, pickup owner, inventory or interaction subsystem.

The body-part carrier experiment succeeds with existing language. The real
right-hand entity is the carrier. Mark III's authored travel clips give every
body group the same transient translation while preserving group-specific gait
rotation, so the hand's current Presentation sample carries the sample without
drift. Pickup interruption, carry interruption/resume, STOP, attention, turn,
crouch, return interruption and release remain deterministic. Spatial Commit
commits both carrier and follower once and rebases the transient relationship;
the sample remains one ordinary identity and is independent after release.

No engine or authoring seam was earned. Pressure decisions: body-part carrier
relationship is **EARNED AS A REAL USE OF THE EXISTING GENERAL RELATIONSHIP**;
local-offset moves-with, rotation inheritance, grip/socket semantics,
contextual Move availability while carrying, blending, persistent facing,
inventory/equipment, capability semantics and Influencer are **NOT EARNED**.
Focused validation is **81/81**; the complete 38-page suite is **1653/1653**,
zero failures. Save/reload and Edit→PLAY→STOP restore authored bytes exactly.

## Earned seams in the Production Authoring pass

1. **Author-created reusable compositions.** The user collects existing placed
   ordinary entities, names their local arrangement, and immediately receives a
   reusable Palette entry. The composition owns arrangement only. V1 still
   forbids nesting, inheritance, variants, rotation, scale, and overrides.
2. **Portable Motion adoption.** Cyclops Motion remains the animation authoring
   tool. A saved clip can be adopted into the current Map so Scene can discover
   it and the complete definition travels through save, reload, PLAY, and Zilo
   interchange. Runtime playheads never enter MapData.
3. **Intrinsic timeline pointing.** Motion timeline pointer coordinates now map
   CSS display pixels back to the canvas’s intrinsic authored time/track plane.

## Remaining pressure, not roadmap

- Dense compositions still make manual child selection and repeated placement
  slower than ideal. Reusable collection resolves the blocking part; box/multi-
  selection is convenience pressure only.
- Infinite Colour and arbitrary geometry are runtime/data-capable beyond what
  their current authoring controls expose. A real creation must specify the
  smallest missing operation before either seam expands.
- Same-anchor ordering, nested compositions, prefab overrides, and a general
  animation blend stack remain deliberately unearned.
- Mark I/II prove mechanical character performance without a new character
  runtime. Move Network v1 now resolves explicit linked availability, but
  multi-part pose authoring, action-timed semantic beats, dense child selection,
  phase-continuous replacement, visual snapping and retained orientation remain
  observed pressures—not roadmap permission.
- The maintenance vignette proves a manual route and one explicit operation are
  enough for a coherent task. Persistent World locomotion, retained orientation
  and cancelling an independently-held travel carrier are now concrete pressure,
  but scoring, blending, scheduling and generalized interaction conditions are
  still unearned.
- Mark III proves an articulated body part can act as an ordinary transient
  translation carrier when the authored locomotion shares a coherent root
  translation. Rotation/local-offset inheritance, sockets, equipment-aware Move
  predicates and blending remain visible future pressure only; this creation is
  coherent without them.
