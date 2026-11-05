// InputSystem — samples held keys and pointer input, turns them into Intent.
import { rayHitTop, containsPoint, solidTopAt } from './geometry.js';
import { World } from './world.js';
import { resolveDestination } from './destination.js';
import { decideBoundaryProjection, decideRouteContinuation, expandedFramesContaining } from './projection.js';
import { updatePulse, pulseAlive, PULSE_WINDOW, PULSE_CONT_COS } from './pulse.js';
//
// The embodiment of "input expresses intent": every ACTOR path here ends in
// `intentSystem.setIntent(...)` or an observation record — never a direct
// call into gameplay, movement, or presentation. The single exception is
// the view path: right-drag orbits the camera relationship directly (a
// presentation call, never an intent). View intent targets the camera, not
// an actor, so it must bypass the actor intent stream entirely — right-drag
// can never move the actor, and left-click can never orbit.
//
// Two movement producers, one intent stream:
//   - ORDINARY (game-facing): left-click on the ground resolves a
//     continuous world-space destination (same canonical 3D convention
//     as everything else) and emits one `moveTo` intent. No tiles, no
//     pathfinding, no second movement implementation — MovementSystem
//     stays authoritative for displacement, arrival, and
//     collision/sliding. Future hold-to-move and minimap requests plug
//     in here as alternative producers of this same intent.
//   - DEBUG/TEST ONLY: held keys (WASD/arrows) produce a fresh `move`
//     intent each `update()` while held (the Action system's
//     held-steering consumes one per step), plus a single `cancel` on
//     release. Deliberately world-fixed and NOT camera-relative: with a
//     freely orbitable camera it is unsuitable as a player interface,
//     and it is preserved solely for deterministic/manual engine
//     testing (collision/sliding probes, development). Camera orbit is
//     presentation-only and has no obligation to redefine it.
// Newest intent always wins, so debug keys replace a click destination
// and a second click replaces the first, through existing Action
// semantics.
//
// The interact key discovers the nearest AVAILABLE interaction
// generically — this file names no content. Session keys
// (restart/save/load) are enqueued and drained in `update()`; the engine
// never implements sessions. NOTE: S is backward movement — save lives
// on P (a temporary development binding) precisely so session tooling
// never takes a movement key.

/**
 * Resolve a canvas pixel to a view ray in canonical world space. Pure
 * and DOM-free: `rect` is a {left, top, width, height} box, (`pixelX`,
 * `pixelY`) the pointer location, `camera` the engine Camera, `target`
 * the framed world point. Returns { origin, direction } or null for a
 * degenerate view — callers must fail cleanly, never invent a ray.
 */
export function screenRay(camera, target, rect, pixelX, pixelY) {
    if (!camera || !target || !rect || rect.width <= 0 || rect.height <= 0) return null;
    const nx = ((pixelX - rect.left) / rect.width) * 2 - 1;
    const ny = 1 - ((pixelY - rect.top) / rect.height) * 2;
    const eye = camera.position;
    const fx = target.x - eye.x, fy = target.y - eye.y, fz = target.z - eye.z;
    const flen = Math.sqrt(fx * fx + fy * fy + fz * fz);
    if (flen < 1e-9) return null;
    const f = { x: fx / flen, y: fy / flen, z: fz / flen };
    // Camera-right from a world-up reference (V0 cameras never look
    // straight down, but degrade to +X rather than NaN if one ever does).
    let right = { x: -f.z, y: 0, z: f.x };
    const rlen = Math.sqrt(right.x * right.x + right.z * right.z);
    if (rlen < 1e-9) right = { x: 1, y: 0, z: 0 };
    else right = { x: right.x / rlen, y: 0, z: right.z / rlen };
    const up = {
        x: right.y * f.z - right.z * f.y,
        y: right.z * f.x - right.x * f.z,
        z: right.x * f.y - right.y * f.x,
    };
    const tanH = Math.tan(camera.fovY / 2);
    const aspect = camera.viewportWidth / camera.viewportHeight;
    const dx = right.x * nx * tanH * aspect + up.x * ny * tanH + f.x;
    const dy = right.y * nx * tanH * aspect + up.y * ny * tanH + f.y;
    const dz = right.z * nx * tanH * aspect + up.z * ny * tanH + f.z;
    const dlen = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    return { origin: { ...eye }, direction: { x: dx / dlen, y: dy / dlen, z: dz / dlen } };
}

/**
 * Resolve a canvas pixel to a continuous ground-plane (y = 0) destination
 * in canonical world space (same arguments as screenRay). Returns {x, z}
 * or null when the ray cannot meet the ground (skyward ray, degenerate
 * view) — callers must fail cleanly, never invent a destination.
 */
export function screenToGroundPlane(camera, target, rect, pixelX, pixelY) {
    const ray = screenRay(camera, target, rect, pixelX, pixelY);
    if (!ray) return null;
    const { origin: eye, direction: dir } = ray;
    if (dir.y >= -1e-9) return null; // skyward or parallel: no ground to meet
    const t = -eye.y / dir.y;
    if (!(t >= 0)) return null;
    return { x: eye.x + dir.x * t, z: eye.z + dir.z * t };
}

// Destination must keep the actor's whole sphere inside the room; this
// mirrors the margin World.tryMove enforces (default actor radius). It is
// also the circle-law forgiveness radius (engine/destination.js).
export const CLICK_MARGIN = 0.35;
// Input Capture (LAB ONLY, ?capture=movement): bounded per-click record
// for deterministic replay. NOT a movement change: records are written
// from diagnostics the click path already computes, and nothing reads
// them back into simulation.
export const CAPTURE_MAX = 256;
// Capture format versions:
//   1 — legacy (before provenance): no projection mode in the header,
//       no per-click `evaluated`. Provenance is decided from evidence
//       only (captureProjectionProvenance) — never assumed 'local'.
//   2 — provenance-aware: header.modes.project is REQUIRED ('local' |
//       'face' | 'off', stamped by exportCapture from the EFFECTIVE mode)
//       and every click carries `evaluated` (the point the march/collapse
//       law evaluated; null for a no-ground click).
// Any other version is refused. The projection mode is session-constant:
// the composition root arms it before the session's first click, and a
// capture never spans sessions (restart/load rebuild the InputSystem).
export const CAPTURE_VERSION = 2;
export const CAPTURE_SUPPORTED_VERSIONS = [1, 2];
export const CAPTURE_PROJECT_MODES = ['local', 'face', 'off'];

/** InputSystem.projectMode value -> capture/URL name (null -> 'off'). */
export function projectModeName(mode) {
    return mode ?? 'off';
}

/**
 * Projection provenance of a capture (pure; never guesses). The capture
 * format boundary: an unsupported version throws.
 *   version 2 -> { recorded: 'local'|'face'|'off', source: 'recorded' }.
 *     header.modes.project is required; missing or malformed throws —
 *     never reinterpreted.
 *   version 1 (legacy, recorded before provenance existed) — decided by
 *     evidence only; any header `project` value is not part of the v1
 *     contract and is ignored:
 *     - no click carries a `projection` record -> { recorded: 'off',
 *       source: 'legacy-disarmed' }. An armed click path writes that
 *       record for every click that reaches resolution, so its absence
 *       proves projection evaluated no captured click: the baseline path
 *       reproduces the session exactly.
 *     - some click carries one -> { recorded: null, source:
 *       'legacy-unknown' }: projection was armed, but 'local' vs 'face'
 *       went unrecorded. Never defaulted to either.
 */
export function captureProjectionProvenance(capture) {
    const version = capture?.version;
    if (!CAPTURE_SUPPORTED_VERSIONS.includes(version)) {
        throw new Error(`unsupported capture version ${JSON.stringify(version)}; supported: ${CAPTURE_SUPPORTED_VERSIONS.join(', ')}`);
    }
    if (version === 2) {
        const project = capture.header?.modes?.project;
        if (!CAPTURE_PROJECT_MODES.includes(project)) {
            throw new Error(`version 2 capture header.modes.project is ${JSON.stringify(project)}; expected one of ${CAPTURE_PROJECT_MODES.join('|')}`);
        }
        return { recorded: project, source: 'recorded' };
    }
    const armedEvidence = (capture.clicks ?? []).some((c) => c && c.projection);
    return armedEvidence
        ? { recorded: null, source: 'legacy-unknown' }
        : { recorded: 'off', source: 'legacy-disarmed' };
}

/**
 * The projection mode a replay must arm for a capture (pure).
 * `declared` is an explicit operator declaration ('local'|'face'|'off',
 * e.g. a --project= flag) or undefined. Returns { mode, name, source }
 * where mode is the InputSystem.projectMode value ('local'|'face'|null):
 *   - undeclared: the recorded or legacy-disarmed mode; legacy-unknown
 *     THROWS (a declaration is required — never assumed 'local' or 'off');
 *   - declared: used as given; source 'declared' when provenance was
 *     unknown, 'recorded' when it matches, 'override' when it contradicts
 *     the capture's own record (a deliberate comparison, never silent).
 */
export function replayProjectionMode(capture, declared = undefined) {
    const prov = captureProjectionProvenance(capture);
    let name = prov.recorded, source = prov.source;
    if (declared !== undefined) {
        if (!CAPTURE_PROJECT_MODES.includes(declared)) {
            throw new Error(`declared projection mode ${JSON.stringify(declared)}; expected one of ${CAPTURE_PROJECT_MODES.join('|')}`);
        }
        source = prov.recorded === null ? 'declared'
            : (declared === prov.recorded ? prov.source : 'override');
        name = declared;
    } else if (name === null) {
        throw new Error('legacy capture carries per-click projection records but no header.modes.project: '
            + "projection was armed but 'local' vs 'face' was not recorded — declare the mode explicitly");
    }
    return { mode: name === 'off' ? null : name, name, source };
}
// Continuous Intent v1 (LAB ONLY, ?chain=ahead): cross-click destination
// chaining. A live click-route is continuing intent; its head leg is the
// current destination. A new click while click-controlled motion is live
// is APPENDED as further legs when it reads as continuation, REPLACED
// (canonical retarget) when it reads as correction:
//   - ahead cone: new final within 45 degrees of the current heading
//     (actor -> head leg, else facing) chains;
//   - behind/aside: the player changed their mind -> retarget exactly;
//   - self-click (new final within SELF_EPS of the actor): replace, so
//     the stop gesture keeps its current meaning (moveTo self arrives).
// The chain is bounded (CHAIN_MAX_LEGS live legs); overflow replaces the
// whole route so the newest intent always takes effect and no runaway
// state can accumulate. Adjacent duplicate legs (<1mm) are dropped.
// Arrival still completes each head destination (movement.js untouched);
// _advanceRoute promotes the next leg the same frame (input runs before
// movement), so chained legs transition with zero stopped frames while
// the final leg still arrives and stops genuinely. No momentum, no speed
// change: every leg is an ordinary moveTo under unchanged collision and
// support law.
export const CHAIN_METHODS = ['ahead'];
export const CHAIN_COS = Math.SQRT1_2;
export const CHAIN_MAX_LEGS = 8;
// Boundary intent stability V1 (input-space, lab-only): microscopic
// pointer jitter around a collapse boundary can flip a verdict on
// millimetres of march head (seq51: 92.5mm collapse; seq52: 101mm
// accept). STABILITY_BAND is the head-distance zone each side of the
// arrival radius where the previous verdict holds; STABILITY_LOCALITY
// bounds how far the raw request may sit from the anchored request.
// Both are legibility scales, never movement law: the march, arrival
// radius, envelopes, and collapse rule evaluate unchanged.
export const STABILITY_BAND = 0.025;
export const STABILITY_LOCALITY = 0.5;

/**
 * DIAGNOSTIC EXPERIMENT (no movement law inside): decide whether a raw
 * requested point keeps its own evaluation or holds the previously
 * presented request. Pure: same inputs, same output, no state.
 *
 * Hold iff ALL hold: a previous anchor exists with verdict 'collapsed'
 * or 'accepted'; the raw march has no detour (a genuine alternative
 * route always releases); the raw request sits within locality of the
 * anchor; the raw march head sits microscopically across the boundary
 * from the anchored verdict (collapse side: just outside arrival;
 * accept side: just inside); and the raw request itself lies beyond
 * arrival (a stop gesture always passes through).
 * Everything else — band exit, detour, far jump, first click,
 * unreachable march — releases to the raw request. The caller
 * re-marches the held point and re-verifies the anchored verdict, so
 * a moved actor can never be trapped on a stale interpretation.
 */
export function interpretBoundaryStability({ prev, raw, direct, detour, actorPos, arrivalR, band = STABILITY_BAND, locality = STABILITY_LOCALITY }) {
    const fresh = { hold: false, presented: { x: raw.x, z: raw.z } };
    if (!prev || !prev.request || !direct) return fresh;
    if (detour) return fresh;
    if (Math.hypot(raw.x - prev.request.x, raw.z - prev.request.z) > locality) return fresh;
    const headDist = Math.hypot(direct.x - actorPos.x, direct.z - actorPos.z);
    const reqDist = Math.hypot(raw.x - actorPos.x, raw.z - actorPos.z);
    if (!(reqDist > arrivalR)) return fresh;
    if (prev.verdict === 'collapsed' && headDist > arrivalR && headDist <= arrivalR + band) {
        return { hold: true, presented: { x: prev.request.x, z: prev.request.z } };
    }
    if (prev.verdict === 'accepted' && headDist <= arrivalR && headDist > arrivalR - band) {
        return { hold: true, presented: { x: prev.request.x, z: prev.request.z } };
    }
    return fresh;
}
export const CHAIN_SELF_EPS = 0.002;
export const CHAIN_DEDUPE_EPS = 0.001;

/**
 * Pure chaining decision (no state, no side effects). Returns
 * { action: 'started'|'chained'|'retargeted', reason }.
 * 'started' = no live click-controlled motion: ordinary fresh command.
 */
export function decideChainCommand({ chainArmed, routeLive, moving, actorPos, headLeg, facingYaw, newFinal }) {
    if (!chainArmed || !routeLive || !moving) return { action: 'started', reason: 'no-live-route' };
    const ax = newFinal.x - actorPos.x, az = newFinal.z - actorPos.z;
    if (Math.hypot(ax, az) < CHAIN_SELF_EPS) return { action: 'retargeted', reason: 'self-click-stop' };
    let hx = headLeg.x - actorPos.x, hz = headLeg.z - actorPos.z;
    if (Math.hypot(hx, hz) < 1e-6) {
        hx = Math.sin(facingYaw ?? 0);
        hz = Math.cos(facingYaw ?? 0);
    }
    const hl = Math.hypot(hx, hz) || 1, al = Math.hypot(ax, az) || 1;
    const dot = (hx * ax + hz * az) / (hl * al);
    if (dot >= CHAIN_COS) return { action: 'chained', reason: `ahead-cone:${dot.toFixed(3)}` };
    return { action: 'retargeted', reason: `correction:${dot.toFixed(3)}` };
}
// Advancement radius for click-route legs: matches MovementSystem's
// default arrival radius, so reaching a waypoint (movement arrives,
// target clears) and advancing to the next leg agree on "there".
const ROUTE_ADVANCE_RADIUS = 0.1;
// Re-plans a click may make when movement stalls short of a destination
// its plan reaches (_replanOnStall). A bound, so a route the world keeps
// refusing ends instead of looping.
const ROUTE_REPLANS = 2;
// Clearance (metres) beyond the actor margin for the spot beside an
// unclimbable raised top (_besideRaisedTop): enough that the pose is free
// of that solid by more than rounding, small enough to stay "beside".
const BESIDE_CLEARANCE = 0.01;
// Per-click march allowance (CLICK_MARCH_BUDGET): EVERY march a click
// spends — the direct verdict marches, Projection V1's re-marches and
// routings, the local detour, the tangent graph and the raised-top
// candidates — is charged to one allowance, and no router starts a march
// past it. Sized to the longest lawful short-click route in the proving
// ground (about 300 marches for a 4.8 m click round the corridor walls)
// with headroom; see the click-cost check in validation/run.mjs.
export const CLICK_MARCH_BUDGET = 600;

// View control: radians of camera orbit per pixel of right-drag travel.
// A full turn takes ~1250px — deliberate across the whole view, fine
// within a drag, never twitchy.
const ORBIT_SENSITIVITY = 0.005;

/**
 * Resolve one pointer ray to one canonical world hit — the ONLY raycast
 * in the click path. Returns { position: {x, y, z}, source } where
 * position is the exact world-space surface point (an authored solid
 * top, or the Space floor at y = 0) and source is the solid id or
 * 'space'; null when the ray meets no room geometry (skyward ray, or a
 * ground point outside the footprint). Movement and ClickResponse both
 * consume THIS object — the response never raycasts on its own.
 */
export function resolveWorldHit(ray, world) {
    if (!ray || !world || ray.direction.y >= -1e-9) return null;
    // Nearest visible surface along the ray: a pierced AUTHORED solid
    // top wins over the ground plane behind/beneath it, so clicks land
    // where the eye says. Derived walls are deliberately excluded —
    // wall clicks keep their legacy ground resolution and reasons.
    const topHit = rayHitTop(ray.origin, ray.direction, world.authoredSolids);
    const tGround = -ray.origin.y / ray.direction.y;
    if (topHit && topHit.t < tGround) {
        return { position: { x: topHit.x, y: topHit.topY, z: topHit.z }, source: topHit.solidId };
    }
    if (!(tGround >= 0)) return null;
    const gx = ray.origin.x + ray.direction.x * tGround;
    const gz = ray.origin.z + ray.direction.z * tGround;
    if (!containsPoint(world.space.footprint, gx, gz)) return null;
    return { position: { x: gx, y: 0, z: gz }, source: 'space' };
}

/**
 * DIAGNOSTIC ONLY (collapse-boundary visualisation): recompute the
 * accept/collapsed boundary state for a requested destination through
 * the PRODUCTION march/detour law (same calls, same arguments as the
 * click path — never an approximation). Read-only: pure world queries,
 * no commands, no state. Mirrors _resolveClick's verdict exactly for
 * disarmed destinationMode (the lab overlay's case); when destination
 * resolution is armed the handler resolves first — pass the resolved
 * point as `requested` to diagnose that stage instead.
 */
export function collapseBoundaryDiag(world, player, requested, { actorRadius = CLICK_MARGIN, arrivalR = 0.1 } = {}) {
    const p = player.transform.position;
    const req = { x: requested.x, z: requested.z };
    const reqDist = Math.hypot(req.x - p.x, req.z - p.z);
    const direct = world.resolveFurthestReachable(player, req, { actorRadius });
    if (!direct) {
        return {
            requested: req, marchHead: null, headDist: null, reqDist, arrivalR,
            exact: false, detoured: false,
            verdict: reqDist > arrivalR ? 'unreachable' : 'stop-idle',
        };
    }
    const budget = { marches: CLICK_MARCH_BUDGET - 1 };
    const detour = world.resolveLocalDetour(player, req, direct, { actorRadius, budget })
        ?? ((!direct.exact)
            ? world.resolveTangentGraphFallback(player, req, direct, { actorRadius, budget })
            : null);
    const head = { x: direct.x, z: direct.z };
    const headDist = Math.hypot(head.x - p.x, head.z - p.z);
    const singleLeg = !detour;
    const collapsed = singleLeg && headDist <= arrivalR && reqDist > arrivalR;
    return {
        requested: req, marchHead: head, headDist, reqDist, arrivalR,
        exact: direct.exact, detoured: !singleLeg,
        verdict: collapsed ? 'collapsed' : (reqDist <= arrivalR ? 'stop-idle' : 'accept'),
    };
}

/**
 * DIAGNOSTIC ONLY: collapse-boundary diagnosis of a click's request
 * chain (InputSystem.lastRequestChain()). Diagnoses chain.evaluated —
 * the exact point the march/detour/collapse law evaluated, after lab
 * destination resolution, Contextual Projection and stability hold —
 * never the raw request, and returns the chain alongside so the raw
 * request and the projected point stay inspectable. Null for no chain.
 */
export function collapseChainDiag(world, player, chain, opts = {}) {
    if (!chain?.evaluated) return null;
    return {
        ...collapseBoundaryDiag(world, player, chain.evaluated, opts),
        chain: {
            requested: chain.requested ? { ...chain.requested } : null,
            projected: chain.projected ? { ...chain.projected } : null,
            evaluated: { ...chain.evaluated },
        },
    };
}

export class InputSystem {
    constructor({ getPlayer, world, intentSystem, interactionSystem, observation, interactKeys = ['KeyE'], commandKeys = ['KeyR', 'KeyP', 'KeyL'], homeKeys = ['KeyC'], onCommand = null, onWorldHit = null, onClickRefused = null, camera = null, canvas = null, getCameraTarget = null }) {
        this.getPlayer = getPlayer;
        this.world = world;
        this.intentSystem = intentSystem;
        this.interactionSystem = interactionSystem;
        this.observe = observation;
        // Presentation fan-out for the canonical hit: called synchronously
        // with the SAME hit object movement consumes (never a re-resolve).
        // Null stays valid — headless/tests may simply read lastWorldHit.
        this.onWorldHit = onWorldHit;
        this.onClickRefused = onClickRefused;
        this.interactKeys = new Set(interactKeys);
        this.commandKeys = new Set(commandKeys);
        // Return Camera view intents: handled like the orbit drag —
        // straight to the camera relationship, never the actor stream.
        this.homeKeys = new Set(homeKeys);
        this.onCommand = onCommand;
        this.camera = camera;
        this.canvas = canvas;
        this.getCameraTarget = getCameraTarget;
        this._held = new Set();
        this._hadDirection = false;
        // Session commands are ENQUEUED here and drained in update(), never
        // executed inline: executing them would rewire these very listeners
        // (attach/detach on restart) in the middle of the DOM dispatch that
        // called us — a re-entrant restart loop.
        this._pendingCommands = [];

        this._onKeyDown = this._onKeyDown.bind(this);
        this._onKeyUp = this._onKeyUp.bind(this);
        this._onMouseDown = this._onMouseDown.bind(this);
        this._onMouseMove = this._onMouseMove.bind(this);
        this._onMouseUp = this._onMouseUp.bind(this);
        this._onContextMenu = (event) => event.preventDefault();
        // Orbit-drag state. View only: no intent, no observation, and the
        // selected yaw/pitch is retained when the drag ends (never snaps
        // back). Horizontal drag orbits yaw (right = world follows right);
        // vertical drag tilts (up = view tilts up); diagonal combines both.
        this._orbiting = false;
        this._orbitLastX = 0;
        this._orbitLastY = 0;
        // Rejected-click diagnostics. Deliberately NOT observations: an
        // invalid click is developer/input information (most canvas pixels
        // in a small room resolve outside walkable ground), not a semantic
        // World occurrence. Counted quietly, inspectable, never flooding
        // the Observation stream.
        this.invalidClickCount = 0;
        this.lastInvalidClickReason = null;
        // The canonical hit of the most recent world click (null when the
        // last click met no geometry). Inspectable like the diagnostics —
        // never a semantic record.
        this.lastWorldHit = null;
        // The movement destination resolved from that hit: identical to
        // the hit for exact requests, a boundary point on the approach
        // for fallbacks, null when no command was issued. Diagnostics
        // only — movement owns its own target; nothing reads this back.
        this.lastResolvedDestination = null;
        // LAB ONLY (?destination=): destination-resolution R&D. Null =
        // disarmed (canonical click path exactly). When armed with
        // { method, budget }, a slightly-illegal raw click may resolve to
        // the immediate local legal edge BEFORE route construction.
        this.destinationMode = null;
        // Factual requested world point of the last click (never rewritten
        // by resolution) + the last resolution record
        // { status, requested, resolved, mag, reason } (null when disarmed
        // or when the click never reached resolution).
        this.lastRequestedDestination = null;
        this.lastDestinationResolution = null;
        // The exact point the march / detour / collapse law evaluated for
        // the last click (after lab destination resolution, Contextual
        // Projection and stability hold); null when the click met no
        // ground. Diagnostics only — written once per click, never read
        // back by the click path (see lastRequestChain).
        this.lastEvaluatedRequest = null;
        // The full resolved click-route when a local detour applies:
        // [waypoint, final] (V1 builds at most one intermediate point),
        // null for single-leg commands. Diagnostic copy — advancement
        // consumes the live _route below, never this record.
        this.lastRoute = null;
        // Live remainder of the current click-route. A new case-A click
        // replaces it outright (latest wins, never queued); direct
        // steering, interact, and their cancellation clear it (a route
        // belongs to click-to-move only — hold-to-move steers directly).
        this._route = null;
        this._clickSeq = 0;
        // R&D/debug-only movement observer (wired by the composition root
        // to the movement system's observer; null headless). Receives
        // staged click facts only — never movement authority.
        this.observer = null;
        // LAB ONLY (?arrival=<mm>): click-path arrival-radius override in
        // metres (null = canonical 0.1). Carried on the moveTo intent;
        // action.js already honours intent.arrivalRadius.
        this.arrivalRadiusOverride = null;
        // LAB ONLY (?intent=pulse): current-intent (pulse) state. Null
        // unless armed — canonical input never holds intent. movement is
        // the wired MovementSystem (composition root); intentWindow /
        // intentContCos are sweep overrides for the continuity law.
        this.intentMode = null;
        this.intent = null;
        this.movement = null;
        this.intentWindow = PULSE_WINDOW;
        this.intentContCos = PULSE_CONT_COS;
        this._tick = 0;
        // LAB ONLY (?chain=ahead): cross-click destination chaining
        // (Continuous Intent v1). Null = disarmed: every click replaces
        // the live route outright (canonical latest-wins exactly).
        // LAB ONLY (?stability=hold): Boundary Intent Stability V1 —
        // input-space hold around the collapse boundary (see
        // interpretBoundaryStability). Null = disarmed: the raw request
        // evaluates exactly (canonical click path bit-identical).
        this.stabilityMode = null;
        // Stability anchor: the last PRESENTED request + its outcome
        // verdict ('collapsed' | 'accepted' | 'other'). Bounded: one
        // record, overwritten per click — never accumulated, never
        // biased (the hold zone is symmetric about the arrival radius).
        this._stabPrev = null;
        // Last stability evaluation { raw, presented, held, verdict }
        // (null when disarmed). Diagnostic read-only like lastCapture.
        this._lastStability = null;
        // Contextual Projection V1 — approach-preserving face projection
        // (actor-radius circle) + ordinary-march verification (see
        // decideBoundaryProjection). 'local' additionally permits firing
        // only on route local continuation (see decideRouteContinuation);
        // it is the production default, armed by the composition root
        // (game/main.js resolves ?project, default 'local'). 'face' is
        // the un-gated comparison arm. Null = disarmed: the raw request
        // evaluates exactly (baseline click path bit-identical).
        this.projectMode = null;
        // Near-face resolution record of the last click ({raw, resolved,
        // mag} or null when the click was legal or unresolved).
        this.lastNearFace = null;
        // Raised-top retarget record of the last click ({raw, beside} or
        // null): the click landed on an unclimbable top and now walks to
        // the nearest clear spot beside it.
        this.lastBesideRaisedTop = null;
        // Last projection record { raw, projected, fired, status, reason,
        // mag } (null when disarmed) + the last circle-law resolution
        // (feeds the raw-vs-projected overlay; null when disarmed).
        this._lastProjection = null;
        this.lastProjectionResolution = null;
        this.chainMode = null;
        // Last chaining decision { action, reason, legs } (null before
        // the first click or when disarmed). Diagnostics only — movement
        // owns its own target; nothing reads this back.
        this.lastChainDecision = null;
        // LAB ONLY (?intent=responsive): responsive-intent ledger —
        // a read-only account of the intent/destination/locomotion
        // lifecycle that distinguishes "previous destination completed
        // or replaced" from "locomotion became idle". Entries:
        //   { k:'request', tick, dest, origin:'click'|'advance',
        //     superseded } — a commanded leg (advance = waypoint
        //     promotion, the already-continuous case);
        //   { k:'end', tick, at, reached } — the movement target
        //     vanished; reached = within arrival radius of the lost
        //     head (genuine arrival) else a neutral end (stall, cancel,
        //     interact takeover — the WHY lives in movement
        //     observations, linked by tick);
        //   { k:'resume', tick, idle } — a target appeared; idle =
        //     ticks since the last end (the human gap, when any).
        // Bounded (128, ring). Null unless armed. Polls movement
        // state and positions ONLY — never writes movement, intent,
        // route, or world, so armed kinematics are disarmed kinematics
        // by construction (pinned in validation §48).
        this.responsiveLedger = null;
        // LAB ONLY (?capture=movement): human input capture. Null mode =
        // disarmed (no records, no cost beyond one null check per click).
        // Records are diagnostics-only; replay consumes them headlessly.
        this.captureMode = null;
        this.captureSeq = 0;
        this.captureRecords = [];
        this._respPrevLive = false;
        this._respPrevHead = null;
        this._respPrevPos = null;
        this._respLastEndTick = null;
        this._respStoppedLive = 0;
        // Actors whose last E already reported "nothing in reach", with no
        // newer movement or interaction since. A repeated identical press
        // reports nothing further — no semantic change occurred. Any fresh
        // movement or interaction intent for the actor re-arms one report.
        this._emptyObserved = new Set();
    }

    /** Restrained debug view of rejected clicks; never a semantic record. */
    getDebugState() {
        return { invalidClickCount: this.invalidClickCount, lastInvalidClickReason: this.lastInvalidClickReason };
    }

    _noteInvalidClick(reason) {
        this.invalidClickCount++;
        this.lastInvalidClickReason = reason;
        // Silence is the failure: a refusal that has a hit gets a visible
        // reaction. Fired here so no refusal exit can forget it; a
        // 'no-ground' click has no hit (lastWorldHit is nulled) and is skipped.
        if (this.lastWorldHit) this.onClickRefused?.(this.lastWorldHit, reason);
    }

    attach() {
        window.addEventListener('keydown', this._onKeyDown);
        window.addEventListener('keyup', this._onKeyUp);
        // Orbit tracking lives on the window: a drag may leave the canvas
        // mid-gesture, and the gesture must still end cleanly on release.
        window.addEventListener('mousemove', this._onMouseMove);
        window.addEventListener('mouseup', this._onMouseUp);
        if (this.canvas) {
            this.canvas.addEventListener('mousedown', this._onMouseDown);
            this.canvas.addEventListener('contextmenu', this._onContextMenu);
        }
    }

    detach() {
        window.removeEventListener('keydown', this._onKeyDown);
        window.removeEventListener('keyup', this._onKeyUp);
        window.removeEventListener('mousemove', this._onMouseMove);
        window.removeEventListener('mouseup', this._onMouseUp);
        if (this.canvas) {
            this.canvas.removeEventListener('mousedown', this._onMouseDown);
            this.canvas.removeEventListener('contextmenu', this._onContextMenu);
        }
        this._orbiting = false;
    }

    _direction() {
        let x = 0, z = 0;
        if (this._held.has('KeyW') || this._held.has('ArrowUp')) z -= 1;
        if (this._held.has('KeyS') || this._held.has('ArrowDown')) z += 1;
        if (this._held.has('KeyA') || this._held.has('ArrowLeft')) x -= 1;
        if (this._held.has('KeyD') || this._held.has('ArrowRight')) x += 1;
        return { x, z };
    }

    /** Called once per sim step by the composition root. */
    update() {
        if (this._pendingCommands.length > 0) {
            const commands = this._pendingCommands;
            this._pendingCommands = [];
            for (const code of commands) this.onCommand?.(code);
        }
        const player = this.getPlayer();
        if (!player) return;
        this._tick++;
        // Responsive-intent lifecycle sampling (LAB ONLY): poll the live
        // target + pose every step, record transitions. Read-only.
        if (this.intentMode === 'responsive') this._sampleResponsive(player);
        const d = this._direction();
        if (d.x !== 0 || d.z !== 0) {
            // Direct steering takes over: a click-route must not fight
            // it nor resume afterwards (hold-to-move steers directly,
            // never auto-routes). Current intent dies with it: the human
            // is steering by hand now.
            this._route = null;
            this.intent = null;
            this.intentSystem.setIntent(player.id, { type: 'move', direction: d });
            this._emptyObserved.delete(player.id);
            this._hadDirection = true;
        } else if (this._hadDirection) {
            this._route = null;
            this.intentSystem.setIntent(player.id, { type: 'cancel' });
            this._emptyObserved.delete(player.id);
            this._hadDirection = false;
        } else {
            this._advanceRoute(player);
            this._replanOnStall(player);
        }
        // Current-intent expiry + push (LAB ONLY): no clicks within the
        // window releases the intent (no phantom movement); otherwise the
        // live direction is offered to movement as refused-step fallback
        // evidence. Null unless armed — movement never reads a field
        // that stays null.
        if (this.intent && !pulseAlive(this.intent, this._tick, this.intentWindow)) this.intent = null;
        if (this.movement && this.intentMode === 'pulse') {
            this.movement.intentDir = this.intent ? { ...this.intent.dir } : null;
        }
    }

    _onKeyDown(event) {
        if (event.repeat) return;
        // Return Camera: presentation only. No intent, no observation, no
        // movement — the actor stays exactly where it is.
        if (this.homeKeys.has(event.code)) {
            event.preventDefault();
            this.camera?.returnHome();
            return;
        }
        if (this.interactKeys.has(event.code)) {
            event.preventDefault();
            this._interactNearest();
            return;
        }
        if (this.commandKeys.has(event.code)) {
            this._pendingCommands.push(event.code);
            return;
        }
        this._held.add(event.code);
    }

    _onKeyUp(event) {
        this._held.delete(event.code);
    }

    _interactNearest() {
        const player = this.getPlayer();
        if (!player) return;
        let best = null; // { entity, interaction }
        let bestDist = Infinity;
        for (const entity of this.world.allEntities()) {
            if (entity.id === player.id) continue;
            const found = this.interactionSystem.getDefaultInteraction(player, entity, this.world);
            if (!found) continue;
            if (!this.interactionSystem.isWithinRange(found.definition, player, entity)) continue;
            const dist = this.world.distance(player, entity);
            if (dist < bestDist) {
                bestDist = dist;
                best = { entity, interaction: found };
            }
        }
        if (!best) {
            // First identical press reports; repeats stay silent until the
            // actor moves or interacts (the world, from this actor's point
            // of view, has not changed).
            if (!this._emptyObserved.has(player.id)) {
                this.observe?.({ category: 'input', type: 'interact-empty', actorId: player.id });
                this._emptyObserved.add(player.id);
            }
            return;
        }
        this._emptyObserved.delete(player.id);
        this.observe?.({ category: 'input', type: 'interact', actorId: player.id, targetId: best.entity.id, interactionId: best.interaction.id });
        // Interact takes over movement (move-to-interact steering), so a
        // pending click-route is dropped rather than resumed afterwards.
        this._route = null;
        this.intentSystem.setIntent(player.id, { type: 'interact', targetId: best.entity.id, interactionId: best.interaction.id });
    }

    // Right-drag orbits the camera relationship: view intent only, never
    // actor intent and never an observation. The gesture is determined by
    // its button at press — an ambiguous or button-less gesture does
    // nothing rather than guessing.
    //
    // Gesture convention (grab-the-world, consistent with look direction):
    // the point under the cursor follows the cursor. The default camera
    // sits at +z looking north with +x screen-right, so dragging right
    // must swing the camera toward -x (NEGATIVE yaw delta), and dragging
    // up must lower the camera (NEGATIVE pitch delta, the view tilts up).
    // The relationship math itself is untouched — only this mapping.
    _beginOrbit(event) {
        if (!this.camera) return;
        event.preventDefault();
        this._orbiting = true;
        this._orbitLastX = event.clientX;
        this._orbitLastY = event.clientY;
    }

    _onMouseMove(event) {
        if (!this._orbiting || !this.camera) return;
        const dx = event.clientX - this._orbitLastX;
        const dy = event.clientY - this._orbitLastY;
        this._orbitLastX = event.clientX;
        this._orbitLastY = event.clientY;
        // Pitch clamps inside the relationship — the gesture can push
        // against the limits forever without flipping or diving.
        if (dx !== 0 || dy !== 0) this.camera.orbit(-dx * ORBIT_SENSITIVITY, dy * ORBIT_SENSITIVITY);
    }

    _onMouseUp(event) {
        if (event.button === 2) this._orbiting = false;
    }

    _onMouseDown(event) {
        // Non-world clicks never reach this handler (it listens on the
        // canvas only). Right press begins an orbit drag, middle press
        // returns the camera home — both view intent, no actor intent, no
        // observation. Any further non-left button is silently ignored:
        // neither is a World occurrence of any kind, not even a diagnostic.
        if (!this.canvas || !this.camera) return;
        if (event.button === 2) {
            this._beginOrbit(event);
            return;
        }
        // Middle click: Return Camera around the CURRENT target. The actor
        // does not move back anywhere — only the relationship returns
        // home. preventDefault also suppresses middle-button autoscroll.
        if (event.button === 1) {
            event.preventDefault();
            this.camera.returnHome();
            return;
        }
        if (event.button !== 0) return;
        const player = this.getPlayer();
        if (!player) return;
        const target = this.getCameraTarget?.() ?? player.transform.position;
        const rect = this.canvas.getBoundingClientRect();
        const ray = screenRay(this.camera, target, rect, event.clientX, event.clientY);
        return this._resolveClick(ray, event.clientX, event.clientY, rect);
    }

    /**
     * Resolve one world click from an explicit view ray to a movement
     * command. Pure extraction of the former _onMouseDown tail: identical
     * statements, new method boundary. The DOM path calls this with the
     * live ray; deterministic replay calls it with a recorded ray (same
     * code, same outcome — camera-independent). clientX/clientY/rect are
     * recorded for the capture only; resolution reads the ray.
     */
    _resolveClick(ray, clientX, clientY, rect) {
        const player = this.getPlayer();
        if (!player) return;
        // Capture snapshot BEFORE processing: the actor/destination state
        // this click met (LAB ONLY; null unless armed).
        const cap = this.captureMode === 'movement' ? this._beginCapture(player, ray, clientX, clientY, rect) : null;
        // ONE pointer event, ONE canonical hit: the ray identifies
        // geometry exactly once here. Movement and presentation below
        // both consume this same object — nothing re-resolves it.
        // ONE pointer event, ONE canonical hit (see resolveWorldHit): the
        // ray identifies room geometry exactly once here. A downward ray
        // that misses the room still projects a meaningful ground-plane
        // direction (case A); only a skyward/degenerate ray is truly
        // targetless (case B: no hit, no pulse, no command).
        let hit = resolveWorldHit(ray, this.world);
        if (!hit) {
            if (ray && ray.direction.y < -1e-9) {
                const tGround = -ray.origin.y / ray.direction.y;
                if (tGround >= 0 && Number.isFinite(tGround)) {
                    hit = {
                        position: {
                            x: ray.origin.x + ray.direction.x * tGround,
                            y: 0,
                            z: ray.origin.z + ray.direction.z * tGround,
                        },
                        source: 'space',
                    };
                }
            }
            if (!hit) {
                this.lastWorldHit = null;
                this.lastResolvedDestination = null;
                this.lastEvaluatedRequest = null;
                this._noteInvalidClick('no-ground');
                this._finishCapture(cap, { accepted: false, reason: 'no-ground' });
                return;
            }
        }
        this.lastWorldHit = hit;
        // Immediate acknowledgement of the REQUESTED world position,
        // BEFORE movement's verdict: "I understood where you clicked" is
        // separate from "how far toward it I can go." The pulse never
        // moves to a fallback or waypoint — it stays where the user
        // clicked.
        this.onWorldHit?.(hit);
        // Reachable resolution: the furthest point ordinary movement can
        // actually occupy along the direct approach, under the same
        // collision/support/stride law real steps obey. Exact when the
        // requested point is itself continuously reachable; a boundary
        // point otherwise. When the direct line is obstructed but a
        // short envelope route reconnects, the command becomes that
        // route (tangent entry, envelope arc, tangent exit). Every
        // case-A click
        // commands movement — an unavailable exact pose approaches or
        // routes instead of refusing — and arrival/stall settle normally,
        // so the next click replaces cleanly. Latest wins; nothing queues.
        const dest = { x: hit.position.x, z: hit.position.z };
        // Factual request record: never rewritten by resolution below.
        this.lastRequestedDestination = { ...dest };
        // Current-intent evidence (LAB ONLY): this click refreshes,
        // bends, or replaces the held direction. Null unless armed.
        if (this.intentMode === 'pulse') {
            const p = player.transform.position;
            this.intent = updatePulse(this.intent, { x: p.x, z: p.z }, dest, this._tick, {
                window: this.intentWindow, contCos: this.intentContCos,
            });
        }
        // LAB ONLY: destination resolution BEFORE route construction.
        // Legal raw clicks pass through bit-identically; slightly-illegal
        // ones may resolve to the immediate local edge; anything else
        // keeps existing unreachable/routing law.
        let marchDest = dest;
        if (this.destinationMode) {
            const p = player.transform.position;
            const res = resolveDestination(this.world, player, { x: p.x, z: p.z }, dest, {
                budget: this.destinationMode.budget,
                method: this.destinationMode.method,
                actorRadius: CLICK_MARGIN,
            });
            this.lastDestinationResolution = res;
            if (res.status === 'RESOLVED LOCAL') marchDest = { ...res.resolved };
        } else {
            this.lastDestinationResolution = null;
        }
        // PROJECTION V1 (?project=face|local; 'local' is the production
        // default): bounded contextual projection BEFORE the unchanged
        // authoritative march.
        // The approach-preserving circle law proposes the nearest lawful
        // face point within actor-radius authority; the projection fires
        // only if that point re-marches lawfully with motion to gain
        // (decideBoundaryProjection — zero new constants). 'local'
        // additionally requires route local continuation: the projected
        // route must preserve the raw route's character and first
        // boundary (decideRouteContinuation — booleans and exact
        // containment only). 'face' records the continuation evidence
        // without enforcing it. Refusals keep the raw request untouched.
        // Disarmed: records stay null and marchDest is the raw object
        // itself (bit-identical path).
        // One march allowance per click (CLICK_MARCH_BUDGET), and one
        // memo: the same point is marched and routed at most once per
        // click, whichever stage asks first (Projection V1 routes the
        // projected and raw points; the click path below routes the
        // point it settles on, usually one of those). Every march is
        // charged before it runs; routers stop at the allowance.
        const clickBudget = { marches: CLICK_MARCH_BUDGET, reserve: 0 };
        const directMemo = new Map(), detourMemo = new Map();
        const keyOf = (d) => `${d.x},${d.z}`;
        const directFor = (d) => {
            const k = keyOf(d);
            if (directMemo.has(k)) return directMemo.get(k);
            clickBudget.marches -= 1;
            const r = this.world.resolveFurthestReachable(player, d, { actorRadius: CLICK_MARGIN });
            directMemo.set(k, r);
            return r;
        };
        // Route round a broken direct march: the local envelope router
        // first, then the tangent graph (joint-shadow fallback only; it
        // never replaces the local router and never steers).
        const detourFor = (d, direct) => {
            if (!direct || direct.exact) return null;
            const k = keyOf(d);
            if (detourMemo.has(k)) return detourMemo.get(k);
            const r = this.world.resolveLocalDetour(player, d, direct, { actorRadius: CLICK_MARGIN, budget: clickBudget })
                ?? this.world.resolveTangentGraphFallback(player, d, direct, { actorRadius: CLICK_MARGIN, budget: clickBudget });
            detourMemo.set(k, r);
            return r;
        };
        if (this.projectMode === 'face' || this.projectMode === 'local') {
            // Keep two marches back for the raw re-march and the click
            // path's own verdict march.
            clickBudget.reserve = 2;
            const ap = player.transform.position;
            const praw = { x: marchDest.x, z: marchDest.z };
            const pres = resolveDestination(this.world, player, { x: ap.x, z: ap.z }, marchDest, {
                budget: null, method: 'C', actorRadius: CLICK_MARGIN,
            });
            this.lastProjectionResolution = pres;
            if (pres.status === 'RESOLVED LOCAL') {
                const pd = directFor(pres.resolved);
                const pdet = detourFor(pres.resolved, pd);
                const dec = decideBoundaryProjection({
                    raw: praw, actorPos: { x: ap.x, z: ap.z },
                    arrivalR: this.arrivalRadiusOverride ?? 0.1, resolution: pres,
                    marchHead: pd ? { x: pd.x, z: pd.z } : null,
                    marchExact: !!pd?.exact, hasDetour: !!pdet,
                });
                // Route-consequence evidence: the unchanged authoritative
                // route for the raw request versus the projected one.
                // Computed only when V1 would fire (nothing to compare
                // otherwise); enforced only in 'local' mode.
                let route = null;
                if (dec.fire) {
                    const rd = directFor(praw);
                    const rdet = detourFor(praw, rd);
                    route = decideRouteContinuation({
                        rawExact: !!rd?.exact,
                        rawBlockedFrames: rd && !rd.exact && rd.blockedAt
                            ? expandedFramesContaining(this.world, rd.blockedAt, CLICK_MARGIN)
                            : [],
                        rawDetoured: !!rdet,
                        projDetoured: !!pdet,
                        rawFrames: expandedFramesContaining(this.world, praw, CLICK_MARGIN),
                    });
                }
                const wantFire = dec.fire && (this.projectMode === 'face' || (route?.local ?? false));
                if (wantFire) marchDest = { x: dec.projected.x, z: dec.projected.z };
                this._lastProjection = {
                    raw: praw, projected: wantFire ? { ...dec.projected } : { ...praw },
                    fired: wantFire,
                    status: pres.status,
                    reason: !dec.fire ? dec.reason : (wantFire ? dec.reason : `route:${route.reason}`),
                    mag: pres.mag === Infinity ? null : pres.mag,
                    route,
                };
            } else {
                this._lastProjection = {
                    raw: praw, projected: { ...praw }, fired: false,
                    status: pres.status,
                    reason: pres.status === 'RAW LEGAL' ? 'raw-legal' : pres.status.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
                    mag: pres.mag === Infinity ? null : pres.mag,
                    route: null,
                };
            }
            clickBudget.reserve = 0;
        } else {
            this.lastProjectionResolution = null;
            this._lastProjection = null;
        }
        this.lastBesideRaisedTop = null;
        // CLICK FREELY: near-face resolution is the click default (see
        // _nearFace): a click inside the actor margin of a face resolves
        // to the nearest clear point. Legal clicks pass through untouched.
        {
            const nf = this._nearFace(player, marchDest);
            this.lastNearFace = nf.status === 'RESOLVED LOCAL'
                ? { raw: { x: marchDest.x, z: marchDest.z }, resolved: { ...nf.resolved }, mag: nf.mag }
                : null;
            if (nf.status === 'RESOLVED LOCAL') marchDest = { ...nf.resolved };
        }
        let direct = directFor(marchDest);
        if (!direct) {
            this.lastEvaluatedRequest = { x: marchDest.x, z: marchDest.z };
            this.lastResolvedDestination = null;
            this.lastRoute = null;
            // Refusal preserves a live valid intention: a refused NEW
            // request ("I cannot honour this target") must not destroy
            // the previous valid destination the actor is still
            // executing. Only discard the route when no movement target
            // is live (idle, stalled, or already arrived).
            if (!player.components.movement?.target) this._route = null;
            this._noteInvalidClick('unreachable');
            // Stability anchor (input-space): an unreachable request
            // re-anchors without holding (no march head to compare).
            this._stabPrev = { request: { x: marchDest.x, z: marchDest.z }, verdict: 'other' };
            this._lastStability = this.stabilityMode === 'hold'
                ? {
                    raw: { x: marchDest.x, z: marchDest.z },
                    presented: { x: marchDest.x, z: marchDest.z },
                    held: false, verdict: 'unreachable', band: STABILITY_BAND, locality: STABILITY_LOCALITY,
                }
                : null;
            this._finishCapture(cap, { accepted: false, reason: 'unreachable' });
            return;
        }
        // CLICK FREELY (ruling R7): a click on a raised top no lawful step
        // reaches (World.reachableSurfaceIds: an unclimbable post) is not
        // a clear target, and no route can end on it, so the router is not
        // asked. The click walks to the best reachable clear spot beside
        // that solid instead of approaching along the ray or refusing;
        // when none is reachable within the allowance, the direct verdict
        // below stands. A reachable top (a mesa up a ramp) always routes
        // normally, so a router miss there is never masked.
        const unreachableTop = direct.exact ? null : this._unreachableRaisedTop(player, hit, marchDest);
        let detour = null;
        if (!unreachableTop) {
            detour = detourFor(marchDest, direct);
        } else {
            // Best spot beside the solid = least (walk to it + its distance
            // from the click), so the walk stays on the actor's side unless
            // the far side is genuinely nearer (finding 1, final review).
            // Candidates are tried cheapest lower bound first (straight
            // line to the spot + spot to click); a candidate whose lower
            // bound cannot beat the best found walk is never routed.
            const ap = player.transform.position;
            const cands = this._besideRaisedTop(player, unreachableTop, marchDest)
                .map((beside, i) => {
                    const toClick = Math.hypot(beside.x - marchDest.x, beside.z - marchDest.z);
                    return { beside, i, toClick, lb: Math.hypot(beside.x - ap.x, beside.z - ap.z) + toClick };
                })
                .sort((p, q) => p.lb - q.lb || p.i - q.i);
            let pick = null;
            for (const cnd of cands) {
                if (pick && cnd.lb >= pick.cost - 1e-9) break;
                if (clickBudget.marches <= 0) break;
                const bd = directFor(cnd.beside);
                if (!bd) continue;
                const bt = bd.exact ? null : detourFor(cnd.beside, bd);
                if (!bd.exact && !bt) continue;
                let walk = 0, px = ap.x, pz = ap.z;
                for (const w of [...(bt ?? []), cnd.beside]) { walk += Math.hypot(w.x - px, w.z - pz); px = w.x; pz = w.z; }
                const cost = walk + cnd.toClick;
                if (!pick || cost < pick.cost - 1e-9) pick = { ...cnd, bd, bt, cost };
            }
            if (pick) {
                this.lastBesideRaisedTop = { raw: { x: marchDest.x, z: marchDest.z }, beside: { ...pick.beside } };
                marchDest = pick.beside; direct = pick.bd; detour = pick.bt;
            }
        }
        // STABILITY V1 (lab-only ?stability=hold): input-space intent
        // hold around the collapse boundary. The movement law below is
        // untouched: this only selects which requested point the law
        // evaluates — the raw request, or the anchored previous request
        // while the raw march head sits microscopically across the
        // boundary from the anchored verdict. Disarmed: presented is the
        // raw object itself (bit-identical path).
        const stabArrivalR = this.arrivalRadiusOverride ?? 0.1;
        const stabRaw = { x: marchDest.x, z: marchDest.z };
        let presentedDest = marchDest, directEff = direct, detourEff = detour, stabHeld = false;
        if (this.stabilityMode === 'hold') {
            const ap = player.transform.position;
            const trial = interpretBoundaryStability({
                prev: this._stabPrev, raw: stabRaw, direct, detour,
                actorPos: { x: ap.x, z: ap.z }, arrivalR: stabArrivalR,
            });
            if (trial.hold) {
                presentedDest = trial.presented;
                const rd = directFor(presentedDest);
                const rt = detourFor(presentedDest, rd);
                const rHead = rd ? Math.hypot(rd.x - ap.x, rd.z - ap.z) : Infinity;
                const rReq = Math.hypot(presentedDest.x - ap.x, presentedDest.z - ap.z);
                const rCollapsed = !rt && rHead <= stabArrivalR && rReq > stabArrivalR;
                const rVerdict = !rd ? 'other' : (rCollapsed ? 'collapsed' : 'accepted');
                // Re-verify: the held interpretation must reproduce the
                // anchored verdict with a still-boundary-near head under
                // the UNCHANGED law — else release to the raw request,
                // so a moved actor can never trap on stale intent.
                if (rd && rVerdict === this._stabPrev.verdict && rHead <= stabArrivalR + STABILITY_BAND) {
                    directEff = rd; detourEff = rt; stabHeld = true;
                } else {
                    presentedDest = stabRaw;
                }
            }
        }
        // Diagnostic record of the point every exit below evaluates.
        this.lastEvaluatedRequest = { x: presentedDest.x, z: presentedDest.z };
        // Anchor writer: one bounded record per click (overwritten, never
        // accumulated). Runs at every click-path exit below.
        const anchorStab = (verdict) => {
            this._stabPrev = { request: { ...presentedDest }, verdict };
            this._lastStability = this.stabilityMode === 'hold'
                ? {
                    raw: { ...stabRaw }, presented: { ...presentedDest },
                    held: stabHeld, verdict, band: STABILITY_BAND, locality: STABILITY_LOCALITY,
                }
                : null;
        };
        // legs[0] drives movement now; the remainder advances in update()
        // as waypoints are reached. lastRoute keeps the full resolution
        // for diagnostics; lastResolvedDestination stays the FINAL point.
        // marchDest is the (possibly resolved) destination: raw clicks are
        // bit-identical here when resolution is disarmed or RAW LEGAL.
        const legs = detourEff
            ? [...detourEff.map((w) => ({ x: w.x, z: w.z })), { ...presentedDest }]
            : [{ x: directEff.x, z: directEff.z }];
        this.lastResolvedDestination = { ...legs[legs.length - 1] };
        // Correctness: refuse a collapsed resolution. When the single
        // commanded leg is already inside arrival range of the actor
        // while the (possibly resolved) requested destination lies
        // beyond it, commanding it would moveTo the actor's own footing
        // and instantly "arrive" — a silent fake arrival for a request
        // that goes nowhere (e.g. clicks inside actor-clearance margins
        // near blocking geometry). Refuse with a reason instead; the
        // stop gesture (request itself within arrival range) still
        // commands normally. Multi-leg routes are exempt: a head at the
        // actor promotes instantly via proximity, and motion follows.
        // Shared by all modes (A/B/C): this is lifecycle correctness,
        // not a feel experiment.
        {
            const p = player.transform.position;
            const arrivalR = this.arrivalRadiusOverride ?? 0.1;
            if (legs.length === 1
                && Math.hypot(legs[0].x - p.x, legs[0].z - p.z) <= arrivalR
                && Math.hypot(presentedDest.x - p.x, presentedDest.z - p.z) > arrivalR) {
                this.lastResolvedDestination = null;
                this.lastRoute = null;
                // Newest-VALID authority: the refused request loses, the
                // live valid destination keeps executing (see above).
                if (!player.components.movement?.target) this._route = null;
                this._noteInvalidClick('collapsed');
                anchorStab('collapsed');
                this._finishCapture(cap, { accepted: false, reason: 'collapsed' });
                return;
            }
        }
        // LAB ONLY (?chain=ahead): continuation appends the freshly
        // resolved legs to the live route; every other outcome replaces
        // it outright (canonical latest-wins, bit-identical when the
        // chain is disarmed or the decision is not 'chained').
        const live = this._route;
        const decision = decideChainCommand({
            chainArmed: this.chainMode === 'ahead',
            routeLive: !!live && live.legs.length > 0,
            moving: !!player.components.movement?.target,
            actorPos: player.transform.position,
            headLeg: live?.legs[0] ?? legs[0],
            facingYaw: player.transform.yaw,
            newFinal: legs[legs.length - 1],
        });
        if (decision.action === 'chained'
            && live.legs.length + legs.length <= CHAIN_MAX_LEGS) {
            for (const leg of legs) {
                const tail = live.legs[live.legs.length - 1];
                if (Math.hypot(leg.x - tail.x, leg.z - tail.z) < CHAIN_DEDUPE_EPS) continue;
                live.legs.push({ ...leg });
            }
            this.lastChainDecision = { ...decision, legs: live.legs.length };
            this.lastRoute = live.legs.map((leg) => ({ ...leg }));
            // No new command: the head destination is unchanged, so the
            // live moveTo stands and arrival will promote the tail.
            anchorStab('accepted');
            this._finishCapture(cap, { accepted: true, reason: null });
            return;
        }
        const merged = this._mergeChainLegs(player, legs, decision, detourEff);
        // A plan that reaches its destination (exact march, or a route)
        // re-plans if movement stalls short of it (see _replanOnStall).
        if (merged && (directEff.exact || detourEff)) this._route.replan = { left: ROUTE_REPLANS };
        anchorStab('accepted');
        this._finishCapture(cap, { accepted: true, reason: null });
        return merged;
    }

    /**
     * Near-face resolution (CLICK FREELY default): a click whose exact
     * pose is not free (inside the actor margin of a face) resolves to
     * the nearest clear point inside the actor-radius circle. Method C
     * first (keeps the approach relationship); when C finds nothing and
     * the click itself sits on open floor (inside the room, outside every
     * solid footprint), method A, whose nearest point is then on the
     * clicked side of the face — reached by routing round, never by
     * crossing. Clicks inside a solid keep C's verdict. Returns the
     * resolveDestination record (RAW LEGAL for legal clicks).
     */
    _nearFace(player, dest) {
        const ap = player.transform.position;
        const from = { x: ap.x, z: ap.z };
        const nf = resolveDestination(this.world, player, from, dest, {
            budget: null, method: 'C', actorRadius: CLICK_MARGIN,
        });
        if (nf.status === 'RAW LEGAL' || nf.status === 'RESOLVED LOCAL') return nf;
        if (!containsPoint(this.world.space.footprint, dest.x, dest.z)
            || this.world.authoredSolids.some((sd) => solidTopAt(sd, dest.x, dest.z) !== null)) return nf;
        return resolveDestination(this.world, player, from, dest, {
            budget: null, method: 'A', actorRadius: CLICK_MARGIN,
        });
    }

    /**
     * The solid whose top the click landed on when that top is raised
     * (more than one march step above the actor's feet, at the evaluated
     * point) and unreachable by lawful steps from the floor
     * (World.reachableSurfaceIds); null otherwise.
     */
    _unreachableRaisedTop(player, hit, dest) {
        if (!hit || hit.source === 'space') return null;
        const solid = this.world.authoredSolids.find((sd) => sd.id === hit.source);
        if (!solid) return null;
        const feet = player.transform.position.y - World.entityHalfHeight(player);
        const top = solidTopAt(solid, dest.x, dest.z);
        if (top === null || top - feet <= 0.05) return null;
        return this.world.reachableSurfaceIds().has(solid.id) ? null : solid;
    }

    /**
     * Clear spots beside an unreachable raised solid: the evaluated XZ
     * pushed out through each face of the solid's footprint, expanded by
     * the actor margin plus a small clearance (for a cylinder, radially
     * through the click and radially toward the actor), each made legal
     * by near-face resolution. The caller ranks them by walk length plus
     * distance to the click and keeps the best one it can reach.
     */
    _besideRaisedTop(player, solid, dest) {
        const m = CLICK_MARGIN + BESIDE_CLEARANCE;
        const f = World.solidFrame(solid);
        const raw = [];
        if (solid.kind === 'cylinder') {
            // Radially out through the click, and radially toward the
            // actor (the caller ranks them by walk + distance to click).
            const r = f.halfExtents.x + m;
            const ap = player.transform.position;
            for (const [ox, oz] of [[dest.x - f.center.x, dest.z - f.center.z], [ap.x - f.center.x, ap.z - f.center.z]]) {
                const d = Math.hypot(ox, oz);
                if (!(d > 1e-9)) continue;
                raw.push({ x: f.center.x + (ox / d) * r, z: f.center.z + (oz / d) * r });
            }
        } else {
            const c = Math.cos(f.yaw), sn = Math.sin(f.yaw);
            const ox = dest.x - f.center.x, oz = dest.z - f.center.z;
            const lx = c * ox - sn * oz, lz = sn * ox + c * oz;
            const ex = f.halfExtents.x + m, ez = f.halfExtents.z + m;
            const toWorld = (px, pz) => ({ x: f.center.x + c * px + sn * pz, z: f.center.z - sn * px + c * pz });
            const faces = [
                [ex - lx, ex, lz], [ex + lx, -ex, lz],
            ].map(([d, px, pz]) => ({ d, p: toWorld(px, pz) }))
                .concat([[ez - lz, ez], [ez + lz, -ez]].map(([d, pz]) => ({ d, p: toWorld(lx, pz) })));
            faces.sort((a, b) => a.d - b.d);
            for (const fc of faces) raw.push(fc.p);
        }
        const out = [];
        for (const pnt of raw) {
            const nf = this._nearFace(player, pnt);
            if (nf.status === 'RAW LEGAL') out.push(pnt);
            else if (nf.status === 'RESOLVED LOCAL') out.push({ ...nf.resolved });
        }
        return out;
    }

    /**
     * Begin one capture record (LAB ONLY): the actor/destination state
     * the click met, plus pointer + ray for deterministic replay.
     * Returns the partial record; _finishCapture completes it at each
     * click-path exit. Null unless armed (caller guards).
     */
    _beginCapture(player, ray, clientX, clientY, rect) {
        const p = player.transform.position;
        const movement = player.components.movement;
        const w = rect && rect.width > 0 ? rect.width : 1;
        const h = rect && rect.height > 0 ? rect.height : 1;
        return {
            seq: ++this.captureSeq,
            tick: this._tick,
            pointer: { x: clientX, y: clientY },
            rect: { width: rect?.width ?? null, height: rect?.height ?? null },
            frac: {
                x: (clientX - (rect?.left ?? 0)) / w,
                y: (clientY - (rect?.top ?? 0)) / h,
            },
            ray: ray ? { origin: { ...ray.origin }, direction: { ...ray.direction } } : null,
            actor: { x: p.x, y: p.y, z: p.z, yaw: player.transform.yaw },
            feet: p.y - World.entityHalfHeight(player),
            heading: { x: Math.sin(player.transform.yaw), z: Math.cos(player.transform.yaw) },
            currentDest: movement?.target ? { ...movement.target } : null,
            moving: !!movement?.target,
            contact: this.movement?.lastStepPathFor(player.id) ?? null,
        };
    }

    /** Complete one capture record from the click path's diagnostics. */
    _finishCapture(cap, { accepted, reason }) {
        if (!cap) return;
        const res = this.lastResolvedDestination ? { ...this.lastResolvedDestination } : null;
        let support = null;
        if (res) {
            const s = this.world.resolveSupport(res.x, res.z, cap.feet);
            support = s ? { topY: s.topY, sourceId: s.sourceId } : null;
        }
        cap.hit = this.lastWorldHit
            ? { position: { ...this.lastWorldHit.position }, source: this.lastWorldHit.source }
            : null;
        cap.requested = this.lastRequestedDestination ? { ...this.lastRequestedDestination } : null;
        // The point the march/collapse law actually evaluated (differs from
        // `requested` when projection fired, lab destination resolved, or
        // stability held); null for a no-ground click.
        cap.evaluated = this.lastEvaluatedRequest ? { ...this.lastEvaluatedRequest } : null;
        cap.resolved = res;
        cap.support = support;
        cap.legs = this._route ? this._route.legs.length : 0;
        cap.decision = this.lastChainDecision ? { ...this.lastChainDecision } : null;
        cap.accepted = accepted;
        cap.reason = reason;
        // Capture record (LAB, ?capture=movement): raw -> projected. Present
        // whenever projection is armed (production default 'local', or
        // ?project=face); only ?project=off captures stay byte-identical to
        // baseline.
        if (this._lastProjection) {
            cap.projection = {
                raw: { ...this._lastProjection.raw },
                projected: { ...this._lastProjection.projected },
                fired: this._lastProjection.fired,
                status: this._lastProjection.status,
                reason: this._lastProjection.reason,
                mag: this._lastProjection.mag,
                route: this._lastProjection.route ? { ...this._lastProjection.route } : null,
            };
        }
        this.captureRecords.push(cap);
        while (this.captureRecords.length > CAPTURE_MAX) this.captureRecords.shift();
    }

    /** Restrained capture view: count, sequence, and the latest record. */
    getCaptureState() {
        if (this.captureMode !== 'movement') return null;
        const last = this.captureRecords.length
            ? this.captureRecords[this.captureRecords.length - 1]
            : null;
        return {
            count: this.captureRecords.length, seq: this.captureSeq,
            last: last ? structuredClone(last) : null,
        };
    }

    /** Latest captured record by reference (renderer markers read-only). */
    lastCapture() {
        if (this.captureMode !== 'movement' || !this.captureRecords.length) return null;
        return this.captureRecords[this.captureRecords.length - 1];
    }

    /** Latest stability evaluation by reference (overlay read-only). */
    lastStability() {
        return this._lastStability;
    }

    /** Latest projection evaluation by reference (overlay read-only). */
    lastProjection() {
        return this._lastProjection;
    }

    /** Drop all captured records and restart sequencing. */
    clearCapture() {
        this.captureSeq = 0;
        this.captureRecords = [];
    }

    /**
     * Export the capture with a header (map, modes, actor start). The
     * effective projection mode is stamped by the input system itself
     * (header.modes.project, see CAPTURE_PROJECT_MODES) — callers cannot
     * omit or misreport it.
     */
    exportCapture(header = {}) {
        return {
            version: CAPTURE_VERSION, tickHz: 60,
            header: { ...header, modes: { ...(header.modes ?? {}), project: projectModeName(this.projectMode) } },
            clicks: structuredClone(this.captureRecords),
        };
    }

    /**
     * DIAGNOSTIC: the latest click's request chain (copies), or null when
     * that click met no ground. requested = the raw world hit; projected =
     * the Contextual Projection point when it fired, else null; evaluated
     * = the exact point the march / detour / collapse law evaluated.
     * Read-only: nothing in the click path reads this back.
     */
    lastRequestChain() {
        if (!this.lastEvaluatedRequest) return null;
        const pr = this._lastProjection;
        return {
            requested: this.lastRequestedDestination ? { ...this.lastRequestedDestination } : null,
            projected: pr?.fired ? { ...pr.projected } : null,
            evaluated: { ...this.lastEvaluatedRequest },
        };
    }

    /**
     * Merge freshly resolved legs into the live click-route (LAB ONLY
     * chaining law; disarmed callers always take the replace branch,
     * which is the canonical latest-wins path exactly). Returns the head
     * leg to command, or null when the live head stands (chained append:
     * arrival promotes the tail). Mutates _route/_clickSeq/lastRoute/
     * lastChainDecision only — never movement, never the world.
     */
    _mergeChainLegs(player, legs, decision, detour) {
        const live = this._route;
        if (decision.action === 'chained'
            && live.legs.length + legs.length <= CHAIN_MAX_LEGS) {
            for (const leg of legs) {
                const tail = live.legs[live.legs.length - 1];
                if (Math.hypot(leg.x - tail.x, leg.z - tail.z) < CHAIN_DEDUPE_EPS) continue;
                live.legs.push({ ...leg });
            }
            this.lastChainDecision = { ...decision, legs: live.legs.length };
            this.lastRoute = live.legs.map((leg) => ({ ...leg }));
            // No new command: the head destination is unchanged, so the
            // live moveTo stands and arrival will promote the tail.
            return null;
        }
        if (decision.action === 'chained') {
            decision.action = 'retargeted';
            decision.reason = `chain-overflow:${live.legs.length}+${legs.length}`;
        }
        this.lastChainDecision = this.chainMode === 'ahead' ? { ...decision, legs: legs.length } : null;
        this.lastRoute = detour ? legs.map((leg) => ({ ...leg })) : null;
        this._route = { legs: legs.map((leg) => ({ ...leg })), seq: ++this._clickSeq };
        this._commandLeg(player, legs[0]);
        return legs[0];
    }

    /**
     * Restrained debug view of the continuous-intent chain: live leg
     * count, last decision, and whether motion is click-controlled.
     * Null unless armed. Read-only — never influences simulation.
     */
    getChainState() {
        if (this.chainMode !== 'ahead') return null;
        const player = this.getPlayer?.();
        return {
            legs: this._route ? this._route.legs.map((leg) => ({ ...leg })) : [],
            moving: !!player?.components.movement?.target,
            lastDecision: this.lastChainDecision ? { ...this.lastChainDecision } : null,
        };
    }

    /**
     * Per-step lifecycle sampling for the responsive ledger (LAB ONLY).
     * Polls the live target + pose, records resume/end transitions and
     * zero-motion ticks while a target lives. Read-only: touches nothing
     * but this ledger. Runs before engine.update, so transitions surface
     * on the first input tick observing them (deterministic).
     */
    _sampleResponsive(player) {
        if (!this.responsiveLedger) this.responsiveLedger = [];
        const movement = player.components.movement;
        const target = movement?.target ?? null;
        const p = player.transform.position;
        const live = !!target;
        if (live && this._respPrevPos) {
            const dx = p.x - this._respPrevPos.x, dz = p.z - this._respPrevPos.z;
            if (Math.hypot(dx, dz) < 1e-9) this._respStoppedLive++;
        }
        if (live && !this._respPrevLive) {
            this._pushResponsive({
                k: 'resume', tick: this._tick,
                idle: this._respLastEndTick !== null ? this._tick - this._respLastEndTick : null,
            });
        } else if (!live && this._respPrevLive) {
            const head = this._respPrevHead;
            const radius = movement?.arrivalRadius ?? 0.1;
            const reached = head
                ? Math.hypot(p.x - head.x, p.z - head.z) <= radius + 1e-9
                : false;
            this._pushResponsive({ k: 'end', tick: this._tick, at: { x: p.x, z: p.z }, reached });
            this._respLastEndTick = this._tick;
        }
        this._respPrevLive = live;
        this._respPrevHead = live ? { x: target.x, z: target.z } : null;
        this._respPrevPos = { x: p.x, z: p.z };
    }

    _pushResponsive(entry) {
        this.responsiveLedger.push(entry);
        while (this.responsiveLedger.length > 128) this.responsiveLedger.shift();
    }

    /**
     * Restrained debug view of the responsive-intent lifecycle: whether
     * locomotion is live, zero-motion ticks while live, and the bounded
     * request/end/resume account. Null unless armed. Read-only copies —
     * never influences simulation.
     */
    getResponsiveState() {
        if (this.intentMode !== 'responsive') return null;
        return {
            live: this._respPrevLive,
            stoppedLive: this._respStoppedLive,
            entries: (this.responsiveLedger ?? []).map((e) => ({
                ...e,
                dest: e.dest ? { ...e.dest } : undefined,
                at: e.at ? { ...e.at } : undefined,
            })),
        };
    }

    /** Issue one route leg as an ordinary moveTo intent (observed). */
    _commandLeg(player, leg, origin = 'click') {
        this.observe?.({ category: 'input', type: 'move-to', actorId: player.id, position: { x: leg.x, z: leg.z } });
        this._emptyObserved.delete(player.id);
        // Responsive-ledger request record (LAB ONLY): which leg was
        // commanded, from a click or a waypoint promotion, and whether
        // a destination was live (superseded) or this starts fresh.
        if (this.intentMode === 'responsive') {
            if (!this.responsiveLedger) this.responsiveLedger = [];
            this._pushResponsive({
                k: 'request', tick: this._tick,
                dest: { x: leg.x, z: leg.z }, origin,
                superseded: !!player.components.movement?.target,
            });
        }
        // Stage click facts for the movement observer to consume with the
        // moveTo this intent becomes (re-staged per leg so waypoint legs
        // keep the click's attribution). Pure data, zero authority.
        const res = this.lastDestinationResolution;
        this.observer?.stageRequest({
            requested: this.lastRequestedDestination ? { ...this.lastRequestedDestination } : null,
            rawLegal: res ? res.status === 'RAW LEGAL' : null,
            resolved: res?.resolved ? { ...res.resolved } : (res?.status === 'RAW LEGAL' ? { ...this.lastRequestedDestination } : null),
            resolutionMag: res?.mag ?? null,
            route: this.lastRoute ? this.lastRoute.map((w) => ({ ...w })) : null,
            intent: this.intent ? { ...this.intent.dir } : null,
        });
        this.intentSystem.setIntent(player.id, {
            type: 'moveTo',
            position: { x: leg.x, y: player.transform.position.y, z: leg.z },
            ...(this.arrivalRadiusOverride !== null ? { arrivalRadius: this.arrivalRadiusOverride } : {}),
        });
    }

    /**
     * Advance a live click-route when its head waypoint is reached.
     * Runs in update() — the composition root already steps input every
     * frame — so waypoint following needs no new wiring and no movement
     * changes. Proximity (not movement internals) gates advancement, and
     * any newer command replaces _route first, so a stale leg can never
     * resurrect: only the newest route advances, and only forward.
     */
    _advanceRoute(player) {
        const route = this._route;
        if (!route || route.legs.length < 2) return;
        const head = route.legs[0];
        const p = player.transform.position;
        if (Math.hypot(p.x - head.x, p.z - head.z) > ROUTE_ADVANCE_RADIUS) return;
        route.legs.shift();
        this._commandLeg(player, route.legs[0], 'advance');
    }

    /**
     * Re-plan on stall. The router validates each leg from its waypoint
     * exactly, but movement starts a leg from wherever it arrived (within
     * the advance radius) and shapes its steps, so it can stall on a leg
     * the march accepted (finding 2, final review: a corner of a wedge's
     * low side). When movement has given up (no target) short of the head
     * leg of a plan that reaches its destination, route again from where
     * the actor stands to the same destination, under the same laws and
     * per-click march allowance, at most ROUTE_REPLANS times per click.
     * No route, or one that goes nowhere, ends the click as before.
     */
    _replanOnStall(player) {
        const route = this._route;
        if (!route?.replan) return;
        const mv = player.components.movement;
        if (mv?.target) { route.live = true; return; }
        // The command is applied on the next engine step: until movement
        // has taken it up, an empty target is not a stall.
        if (!route.live) return;
        const p = player.transform.position;
        const head = route.legs[0];
        const arrivalR = this.arrivalRadiusOverride ?? 0.1;
        if (Math.hypot(p.x - head.x, p.z - head.z) <= Math.max(arrivalR, ROUTE_ADVANCE_RADIUS)) return;
        if (route.replan.left <= 0) { route.replan = null; return; }
        const left = route.replan.left - 1;
        route.replan = null;
        const final = route.legs[route.legs.length - 1];
        const budget = { marches: CLICK_MARCH_BUDGET - 1 };
        const direct = this.world.resolveFurthestReachable(player, final, { actorRadius: CLICK_MARGIN });
        if (!direct) return;
        const detour = direct.exact ? null
            : (this.world.resolveLocalDetour(player, final, direct, { actorRadius: CLICK_MARGIN, budget })
                ?? this.world.resolveTangentGraphFallback(player, final, direct, { actorRadius: CLICK_MARGIN, budget }));
        if (!direct.exact && !detour) return;
        const legs = detour ? [...detour.map((w) => ({ x: w.x, z: w.z })), { x: final.x, z: final.z }] : [{ x: final.x, z: final.z }];
        this.lastReplan = { from: { x: p.x, z: p.z }, legs: legs.map((l) => ({ ...l })), tick: this._tick };
        this._route = { legs, seq: route.seq, replan: { left } };
        this._commandLeg(player, legs[0], 'replan');
    }
}
