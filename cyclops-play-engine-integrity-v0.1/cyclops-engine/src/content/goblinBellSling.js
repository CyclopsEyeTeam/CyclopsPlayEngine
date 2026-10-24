// Goblin Bell sling — the sling's bands, and the player's live held pull against them.
//
// Two relationships, both Goblin Bell content (no forces exist in the World,
// and nothing acts on the stone after release):
//
// resolveSling — the bands at a given pouch position:
//   each band       — from the pouch to its fork: its length, its extension
//                     past its resting length, its tension (proportional to
//                     extension) and the force it puts on the pouch
//   the resultant   — the two band forces added: the way the sling pulls
//   the stored pull — the elastic energy in both bands
//   the release     — the stone thrown along the resultant, as fast as that
//                     energy can drive the stone's mass; it lands where that
//                     speed carries it in the stone's flight time
//
// advanceHold — the held pull over time, through three places that are kept
// apart, each an offset from the sling's centre in World pixels:
//   the pointer request — where the player's pointer asks the hand to go
//   the reachable hand  — where the player's hand actually is, holding the
//                         pouch, at the end of an arm attached to the player's
//                         body
//   the resolved pouch  — where the pouch actually is, held by that hand's
//                         grip against the bands
//
// Before anything resists, the hold asks whether it can exist at all
// (holdPossibility). A held relationship is one of:
//   VALID       — possible as requested: it resolves normally
//   CONSTRAINED — the exact request is impossible, but the hold goes on at the
//                 boundary of what is possible: the pointer asks beyond the
//                 arm's reach, or for the arm to pass through the sling's
//                 frame, or the bands are stretched as far as they go
//   BROKEN      — the grip itself can no longer exist: the body has moved so
//                 that the hand is out of its reach, or so that the arm would
//                 pass through the sling's frame. The hold ends there.
// Only the body moving can break a hold (it is never stopped, dragged or
// moved by it); the pointer can only ever be constrained.
//
// Inside what is possible, each step:
//   the arm's strength — all of the hand's strength drawing in towards the
//                        body; reaching out away from it, less the further out
//                        the hand already is, none at the arm's full reach
//   the arm's pull     — towards the request, harder the further the request
//                        leads the hand, measured in the arm's own length:
//                        half the arm's strength when it leads by one reach,
//                        all of it only as the request runs far ahead
//   the hand moves     — with the arm's pull and the pouch's pull (felt through
//                        the grip) added, at the hand's speed scaled by that
//                        net pull against the hand's strength (a linear
//                        force–velocity relation): quick near rest, slower as
//                        the bands load it, quicker relaxing with them
//   along and across   — once the hand carries a load, its pull is taken along
//                        the line the sling pulls on it and across that line.
//                        Along it (drawing and relaxing) the hand moves exactly
//                        as above; the arm holds there with its strength along
//                        that line, so a request off to one side never pulls
//                        harder along it than one straight behind with the same
//                        lead. Loaded, the draw is read from how far the
//                        pointer is from the sling, as if it pointed along that
//                        line, so swinging it round behind the sling does not
//                        let the bands take the draw back (the less the sling
//                        yields, the more this decides; where the hand settles
//                        both readings agree). Across it (turning the loaded
//                        sling) the hand
//                        moves only by the turn's yield: the share of the arm's
//                        strength not already spent holding the sling, times
//                        the share of the bands' full energy they do not already
//                        hold (holdTurning). Unloaded it turns freely; drawn
//                        hard it turns slowly; at the bands' limit not at all
//                        until some of the draw is let go. Nothing is authored
//                        for it: the yield is read, each step, from the arm,
//                        the grip's load and the bands where they are
//   its boundaries     — the arm never passes through the sling's frame (the
//                        hand stops against it, or against the line past a
//                        fork end), and never reaches further than it reaches
//   the pouch          — rests where the grip's pull (stiffer the further the
//                        hand is ahead of it) and the bands' pull balance, no
//                        band stretched past bandMaxStretch times its resting
//                        length (bandLimit)
// So the more the sling is drawn, the less of each further pointer movement
// reaches the pouch: the bands pull harder, the arm has to lead further to
// match them, and the further out it reaches the less it has to give. The
// more it is drawn, the more slowly it turns too: a quick sweep of the pointer
// runs ahead of a loaded sling, which follows it round over time, and a sling
// relaxed first turns quickly again. The
// pointer may go anywhere; the hand cannot leave the body's reach or pass
// through the sling; the bands cannot stretch past their limit, so where the
// player stands can never add to a throw what the bands do not hold, and
// sweeping the pointer round never draws the sling harder than holding it
// still would.
//
// resolveSling remembers nothing. advanceHold's only memory is the held state
// it is given (the hand, the pouch, and leftover time below one step), so a
// hold is reproducible from its starting state, the requests, where the body
// stood and the elapsed time.

/** Development build identity, shown by the page so a reviewer can see which build a tab is running. */
export const GOBLIN_BELL_BUILD = 'loaded-turn-1';

// Geometry the sling's frame already has (Goblin Bell's sling is drawn 14 × 30
// with its long side vertical): the forks sit just inside the frame's ends,
// and each band reaches the frame's centre exactly at rest.
const FORK_INSET = 1;
/** The held pull is resolved in fixed steps, so it does not depend on the frame rate. */
export const HOLD_STEP = 1 / 240;

const length = (v) => Math.hypot(v.x, v.y);

/** The sling's two forks (offsets from its centre) and its bands' resting length. */
export function slingFrame(sling) {
    const half = (sling.components?.renderable?.height ?? 30) / 2 - FORK_INSET;
    return { forks: [{ x: 0, y: -half }, { x: 0, y: half }], restLength: half, halfLength: half + FORK_INSET };
}

/**
 * How far the sling's bands can stretch, from their resting length and the
 * authored bandMaxStretch (a band's longest length over its resting length):
 * { length, extension, draw } — the longest a band can be, its most extension
 * past rest, and how far straight back from the frame the pouch is with both
 * bands that long (World px).
 */
export function bandLimit(sling, properties) {
    const { restLength } = slingFrame(sling);
    const longest = properties.bandMaxStretch * restLength;
    return { length: longest, extension: longest - restLength, draw: Math.sqrt(Math.max(0, longest ** 2 - restLength ** 2)) };
}

function bandsAt(pouch, forks, restLength, bandStiffness) {
    return forks.map((fork) => {
        const toFork = { x: fork.x - pouch.x, y: fork.y - pouch.y };
        const bandLength = length(toFork);
        const extension = Math.max(0, bandLength - restLength);
        const tension = bandStiffness * extension;
        const force = bandLength > 0 ? { x: (toFork.x / bandLength) * tension, y: (toFork.y / bandLength) * tension } : { x: 0, y: 0 };
        return { fork, length: bandLength, extension, tension, force };
    });
}

/**
 * Resolve the sling with its pouch at `pouch` (an offset from the sling's
 * centre). `properties` are the sling's authored properties:
 * { bandStiffness, stoneMass, stoneRadius, flightSeconds, handStrength }.
 * Returns plain numbers only (offsets from the sling's centre, plus the world
 * landing point), so any held state can be inspected and explained.
 */
export function resolveSling(sling, pouch, properties) {
    const { bandStiffness, stoneMass, stoneRadius, flightSeconds, handStrength } = properties;
    const { forks, restLength, halfLength } = slingFrame(sling);
    const at = { x: pouch.x, y: pouch.y };
    const bands = bandsAt(at, forks, restLength, bandStiffness);
    const resultant = { x: bands[0].force.x + bands[1].force.x, y: bands[0].force.y + bands[1].force.y };
    const pullStrength = length(resultant);
    const energy = bands.reduce((sum, band) => sum + 0.5 * bandStiffness * band.extension ** 2, 0);
    const speed = Math.sqrt((2 * energy) / stoneMass);
    const distance = speed * flightSeconds;
    const direction = pullStrength > 0 ? { x: resultant.x / pullStrength, y: resultant.y / pullStrength } : { x: 0, y: 0 };
    const reach = { x: direction.x * distance, y: direction.y * distance };
    // A release must at least carry the stone clear of the sling's own frame.
    const clearance = halfLength + stoneRadius;
    return {
        pouch: at,
        bands: bands.map((band) => ({ ...band, effort: band.tension / handStrength })),
        resultant,
        pullStrength,
        effort: pullStrength / handStrength,       // how much of the hand's strength the bands take now
        energy,
        speed,
        distance,
        direction,
        reach,
        landing: { x: sling.position.x + reach.x, y: sling.position.y + reach.y },
        clearance,
        releasable: pullStrength > 0 && distance >= clearance,
    };
}

const resultantOf = (bands) => ({ x: bands[0].force.x + bands[1].force.x, y: bands[0].force.y + bands[1].force.y });

/**
 * How hard the arm can pull with the hand at `hand`, in `direction` (a unit
 * vector), the body at `body`: all of the hand's strength drawing in towards
 * the body or across it; reaching out away from it, less in proportion to how
 * far out the hand already is, none at the arm's full reach.
 */
export function armStrength(hand, body, direction, properties) {
    const arm = { x: hand.x - body.x, y: hand.y - body.y };
    const reach = length(arm);
    const outward = reach > 0 ? Math.max(0, (direction.x * arm.x + direction.y * arm.y) / reach) : 0;
    return properties.handStrength * Math.max(0, 1 - (reach / properties.armReach) * outward);
}

/** What a held relationship can be (see the header). */
export const HOLD_STATUS = Object.freeze({ VALID: 'VALID', CONSTRAINED: 'CONSTRAINED', BROKEN: 'BROKEN' });
// Distances below this are taken as touching (floating-point noise, not geometry).
const EDGE = 1e-9;

// The sling's frame as a line between its ends: the pouch rests in it, the arm
// may come up to it, but never pass through it.
function frameLine(frame) {
    const [a, b] = frame.forks;
    const span = length({ x: b.x - a.x, y: b.y - a.y });
    const along = { x: (b.x - a.x) / span, y: (b.y - a.y) / span };
    return { centre: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, along, normal: { x: along.y, y: -along.x }, half: frame.halfLength };
}
const acrossOf = (line, p) => (p.x - line.centre.x) * line.normal.x + (p.y - line.centre.y) * line.normal.y;
const alongOf = (line, p) => (p.x - line.centre.x) * line.along.x + (p.y - line.centre.y) * line.along.y;

// Whether the arm from `body` to `hand` passes through the frame: from one side
// of it to the other, between its ends. A hand on the frame (the pouch at
// rest) or an arm passing beyond a fork end does not.
function armThroughFrame(line, body, hand) {
    const fromBody = acrossOf(line, body);
    const fromHand = acrossOf(line, hand);
    if (!(fromBody * fromHand < 0) || Math.abs(fromBody) <= EDGE || Math.abs(fromHand) <= EDGE) return false;
    const t = fromBody / (fromBody - fromHand);
    return Math.abs(alongOf(line, { x: body.x + (hand.x - body.x) * t, y: body.y + (hand.y - body.y) * t })) < line.half - EDGE;
}

// The nearest place to `hand` the arm can reach without passing through the
// frame: against the frame itself, or on the line from the body past one of
// its ends.
function clearOfFrame(line, body, hand) {
    const fromHand = acrossOf(line, hand);
    const onFrame = Math.max(-line.half, Math.min(line.half, alongOf(line, { x: hand.x - line.normal.x * fromHand, y: hand.y - line.normal.y * fromHand })));
    const candidates = [{ x: line.centre.x + line.along.x * onFrame, y: line.centre.y + line.along.y * onFrame }];
    for (const side of [-1, 1]) {
        const end = { x: line.centre.x + line.along.x * line.half * side, y: line.centre.y + line.along.y * line.half * side };
        const away = { x: end.x - body.x, y: end.y - body.y };
        const span = length(away);
        if (span === 0) continue;
        const s = Math.max(0, ((hand.x - end.x) * away.x + (hand.y - end.y) * away.y) / span);
        candidates.push({ x: end.x + (away.x / span) * s, y: end.y + (away.y / span) * s });
    }
    let best = candidates[0];
    for (const c of candidates) if (length({ x: c.x - hand.x, y: c.y - hand.y }) < length({ x: best.x - hand.x, y: best.y - hand.y })) best = c;
    return best;
}

/**
 * Whether a held state can exist with the player's body at `body` (offsets
 * from the sling's centre): { status: VALID | BROKEN, reason }. The grip is
 * lost when the hand is out of the arm's reach of the body, or when the arm
 * from the body to the hand would pass through the sling's frame. Read-only.
 */
export function holdPossibility(sling, held, body, properties) {
    if (length({ x: held.hand.x - body.x, y: held.hand.y - body.y }) > properties.armReach + EDGE) return { status: HOLD_STATUS.BROKEN, reason: 'out of reach' };
    if (armThroughFrame(frameLine(slingFrame(sling)), body, held.hand)) return { status: HOLD_STATUS.BROKEN, reason: 'through the frame' };
    return { status: HOLD_STATUS.VALID, reason: null };
}

// The grip's and the bands' stored energy with the pouch at `pouch`.
function heldEnergy(hand, pouch, frame, properties) {
    const grip = 0.5 * properties.gripStiffness * ((hand.x - pouch.x) ** 2 + (hand.y - pouch.y) ** 2);
    return bandsAt(pouch, frame.forks, frame.restLength, properties.bandStiffness).reduce((sum, band) => sum + 0.5 * properties.bandStiffness * band.extension ** 2, grip);
}

// Where the pouch rests with the hand at `hand`: the grip's pull and the bands'
// pull balance there, no band stretched past its limit. Their stored energy has
// exactly one minimum within that limit: Newton's method finds it when no band
// is at its limit; otherwise it lies on the limit of one band (searched along
// that band's reach, within the other's) or of both (where their reaches meet).
function gripPouch(hand, from, frame, properties) {
    const { gripStiffness, bandStiffness } = properties;
    let pouch = from;
    for (let i = 0; i < 40; i++) {
        const bands = bandsAt(pouch, frame.forks, frame.restLength, bandStiffness);
        const net = resultantOf(bands);
        net.x += gripStiffness * (hand.x - pouch.x);
        net.y += gripStiffness * (hand.y - pouch.y);
        // How much more the grip and the bands pull back for each px the pouch moves.
        let xx = gripStiffness;
        let xy = 0;
        let yy = gripStiffness;
        for (const band of bands) {
            if (band.extension <= 0) continue;
            const ux = (band.fork.x - pouch.x) / band.length;
            const uy = (band.fork.y - pouch.y) / band.length;
            const along = frame.restLength / band.length;
            xx += bandStiffness * (1 - along + along * ux * ux);
            xy += bandStiffness * along * ux * uy;
            yy += bandStiffness * (1 - along + along * uy * uy);
        }
        const det = xx * yy - xy * xy;
        const dx = (yy * net.x - xy * net.y) / det;
        const dy = (xx * net.y - xy * net.x) / det;
        pouch = { x: pouch.x + dx, y: pouch.y + dy };
        if (Math.abs(dx) < 1e-11 && Math.abs(dy) < 1e-11) break;
    }
    const reach = properties.bandMaxStretch * frame.restLength;     // how far from its fork each band can hold the pouch
    const [a, b] = frame.forks;
    const within = (p) => length({ x: p.x - a.x, y: p.y - a.y }) <= reach + EDGE && length({ x: p.x - b.x, y: p.y - b.y }) <= reach + EDGE;
    if (within(pouch)) return pouch;
    // Along each band's limit, between the two places where both bands are at it.
    const energy = (p) => heldEnergy(hand, p, frame, properties);
    let best = null;
    for (const [fork, other] of [[a, b], [b, a]]) {
        const towards = Math.atan2(other.y - fork.y, other.x - fork.x);
        const spread = Math.acos(Math.min(1, length({ x: other.x - fork.x, y: other.y - fork.y }) / 2 / reach));
        const at = (angle) => ({ x: fork.x + reach * Math.cos(angle), y: fork.y + reach * Math.sin(angle) });
        // A coarse look along the arc, then a golden-section search around its lowest point.
        const SAMPLES = 64;
        let lowest = 0;
        for (let k = 1; k <= SAMPLES; k++) if (energy(at(towards - spread + (2 * spread * k) / SAMPLES)) < energy(at(towards - spread + (2 * spread * lowest) / SAMPLES))) lowest = k;
        let lo = towards - spread + (2 * spread * Math.max(0, lowest - 1)) / SAMPLES;
        let hi = towards - spread + (2 * spread * Math.min(SAMPLES, lowest + 1)) / SAMPLES;
        const golden = (Math.sqrt(5) - 1) / 2;
        for (let k = 0; k < 80; k++) {
            const m1 = hi - golden * (hi - lo);
            const m2 = lo + golden * (hi - lo);
            if (energy(at(m1)) <= energy(at(m2))) hi = m2; else lo = m1;
        }
        const candidate = at((lo + hi) / 2);
        if (!best || energy(candidate) < energy(best)) best = candidate;
    }
    return best;
}

// How freely a loaded hold turns, from where it is: the line the sling pulls
// the hand along, and the share of the arm's strength and of the bands' full
// energy still to spare.
function turningAt(hand, pouch, body, frame, properties) {
    const load = { x: properties.gripStiffness * (pouch.x - hand.x), y: properties.gripStiffness * (pouch.y - hand.y) };
    const pulling = length(load);
    if (pulling === 0) return { along: null, load: 0, armSpare: 1, bandSpare: 1, yield: 1 };
    // The way the arm has to pull to hold the sling where it is.
    const along = { x: -load.x / pulling, y: -load.y / pulling };
    const strength = armStrength(hand, body, along, properties);
    const armSpare = strength > 0 ? Math.max(0, 1 - pulling / strength) : 0;
    // The bands' energy now against their full energy (both stretched to their limit): Σ e² over 2 × the most e².
    const most = (properties.bandMaxStretch - 1) * frame.restLength;
    const stretched = bandsAt(pouch, frame.forks, frame.restLength, properties.bandStiffness).reduce((sum, band) => sum + band.extension ** 2, 0);
    const bandSpare = Math.max(0, 1 - stretched / (2 * most ** 2));
    return { along, load: pulling, armSpare, bandSpare, yield: armSpare * bandSpare };
}

/**
 * How freely the held sling turns where it is now (read-only): across the line
 * the sling pulls the hand along (`along`, the way the arm pulls to hold it),
 * the hand moves only `yield` (0–1) as far as it would unloaded — the share of
 * the arm's strength not already spent holding the sling (`armSpare`), times
 * the share of the bands' full energy they do not already hold (`bandSpare`).
 * `load` is how hard the sling pulls on the hand. Unloaded, it turns freely
 * ({ along: null, yield: 1 }). This is the yield each step of the hold uses.
 */
export function holdTurning(sling, held, body, properties) {
    return turningAt(held.hand, held.pouch, body, slingFrame(sling), properties);
}

/** Which way `offset` (from the sling's centre) lies, in degrees around the sling: 0 straight back from the frame, positive towards +y. */
export function aroundSling(offset) {
    return (Math.atan2(offset.y, -offset.x) * 180) / Math.PI;
}

// One step of the held pull: the hand moves with the arm's pull and the pouch's
// pull through the grip — along the line the sling pulls on it as ever, across
// it only as far as the loaded sling yields — stopped at the boundaries of what
// the arm can do; the pouch rests where the grip holds it.
function holdStep({ hand, pouch }, request, body, dt, frame, line, properties) {
    const load = { x: properties.gripStiffness * (pouch.x - hand.x), y: properties.gripStiffness * (pouch.y - hand.y) };
    const lead = { x: request.x - hand.x, y: request.y - hand.y };
    const gap = length(lead);
    const toward = gap > 0 ? { x: lead.x / gap, y: lead.y / gap } : { x: 0, y: 0 };
    // The request is measured in the arm's own length: one reach ahead of the hand, it pulls with half its strength.
    const pull = armStrength(hand, body, toward, properties) * (gap / (gap + properties.armReach));
    const rate = (properties.handSpeed * dt) / properties.handStrength;
    let move = { x: toward.x * pull + load.x, y: toward.y * pull + load.y };
    const turning = turningAt(hand, pouch, body, frame, properties);
    if (turning.along) {
        const { along } = turning;
        // The arm's pull along that line for a request `ahead` px beyond the hand along it (negative: short of it).
        const pulledBy = (ahead) => armStrength(hand, body, ahead >= 0 ? along : { x: -along.x, y: -along.y }, properties) * (ahead / (Math.abs(ahead) + properties.armReach));
        // Along the line the sling pulls — drawing and relaxing — by the same resistance as ever, the arm holding
        // with its strength along that line: a request off to one side never pulls harder along it than one
        // straight behind with the same lead.
        const drawing = pull * (toward.x * along.x + toward.y * along.y);
        let radial = Math.sign(drawing) * Math.min(Math.abs(drawing), Math.abs(pulledBy(lead.x * along.x + lead.y * along.y)));
        // Loaded, the draw is read from how far the pointer is from the sling, as if it pointed along the sling's
        // line: swinging it round behind the sling does not let the bands take the draw back. The less the sling
        // yields, the more this decides (unloaded, the hand simply goes where it is asked); a pointer at or past
        // the frame asks for no draw. Where the hand settles — the pointer on the sling's line — both agree.
        const onLine = hand.x * along.x + hand.y * along.y;
        const offLine = Math.max(0, hand.x * hand.x + hand.y * hand.y - onLine * onLine);
        const drawn = Math.sqrt(Math.max(0, request.x * request.x + request.y * request.y - offLine)) - onLine;
        const behind = acrossOf(line, request) * Math.sign(acrossOf(line, body));
        radial += Math.min(1, Math.max(0, behind / properties.armReach)) * (1 - turning.yield) * (pulledBy(drawn) - radial);
        // Across it: turning the loaded sling, as far as it yields.
        const across = { x: toward.x * pull - along.x * drawing, y: toward.y * pull - along.y * drawing };
        move = { x: along.x * (radial - turning.load) + across.x * turning.yield, y: along.y * (radial - turning.load) + across.y * turning.yield };
    }
    let next = { x: hand.x + move.x * rate, y: hand.y + move.y * rate };
    // The arm never passes through the sling's frame: the hand stops against it.
    if (armThroughFrame(line, body, next)) next = clearOfFrame(line, body, next);
    // Nor reaches further than it reaches.
    const arm = { x: next.x - body.x, y: next.y - body.y };
    const reach = length(arm);
    if (reach > properties.armReach) next = { x: body.x + (arm.x / reach) * properties.armReach, y: body.y + (arm.y / reach) * properties.armReach };
    return { hand: next, pouch: gripPouch(next, pouch, frame, properties) };
}

// Whether, and why, the exact request is impossible for a hold that exists.
function constraintsOn(held, request, body, frame, line, properties) {
    const reasons = [];
    if (armThroughFrame(line, body, request)) reasons.push('through the frame');
    const limit = (properties.bandMaxStretch - 1) * frame.restLength;
    if (bandsAt(held.pouch, frame.forks, frame.restLength, properties.bandStiffness).some((band) => band.extension >= limit - EDGE)) reasons.push('fully stretched');
    if (length({ x: request.x - body.x, y: request.y - body.y }) > properties.armReach) reasons.push('beyond reach');
    return reasons.length ? { status: HOLD_STATUS.CONSTRAINED, reason: reasons.join(', ') } : { status: HOLD_STATUS.VALID, reason: null };
}

/** A hold just taken: the hand on the pouch, the pouch at rest, no time carried. */
export const restingHold = () => ({ hand: { x: 0, y: 0 }, pouch: { x: 0, y: 0 }, carry: 0 });

/**
 * Advance a held pull by `dt` seconds with the pointer requesting `request`
 * and the player's body at `body` (offsets from the sling's centre). Pure:
 * returns the new held state, with its status (VALID, CONSTRAINED or BROKEN)
 * and the reason. A BROKEN hold is returned as it was: it no longer exists.
 */
export function advanceHold(sling, state, request, body, dt, properties) {
    const frame = slingFrame(sling);
    const line = frameLine(frame);
    const possible = holdPossibility(sling, state, body, properties);
    if (possible.status === HOLD_STATUS.BROKEN) return { hand: state.hand, pouch: state.pouch, carry: state.carry, ...possible };
    const time = state.carry + Math.max(0, dt);
    // Whole steps only (counted, not subtracted, so a 1/60 s frame is always exactly four steps).
    const steps = Math.floor(time / HOLD_STEP + 1e-9);
    let held = { hand: state.hand, pouch: state.pouch };
    for (let i = 0; i < steps; i++) held = holdStep(held, request, body, HOLD_STEP, frame, line, properties);
    return { hand: held.hand, pouch: held.pouch, carry: Math.max(0, time - steps * HOLD_STEP), ...constraintsOn(held, request, body, frame, line, properties) };
}

/**
 * Where a hold from rest settles if the pointer keeps requesting `request`
 * with the body at `body`: the same held pull, run until the hand stops
 * moving. The body standing behind the sling holds it this way, drawing the
 * pouch in towards itself.
 */
export function settleHold(sling, request, body, properties) {
    const frame = slingFrame(sling);
    const line = frameLine(frame);
    let held = { hand: { x: 0, y: 0 }, pouch: { x: 0, y: 0 } };
    const possible = holdPossibility(sling, held, body, properties);
    if (possible.status === HOLD_STATUS.BROKEN) return { ...held, ...possible };
    for (let i = 0; i < 30 / HOLD_STEP; i++) {
        const next = holdStep(held, request, body, HOLD_STEP, frame, line, properties);
        const still = Math.abs(next.hand.x - held.hand.x) < 1e-12 && Math.abs(next.hand.y - held.hand.y) < 1e-12;
        held = next;
        if (still) break;
    }
    return { ...held, ...constraintsOn(held, request, body, frame, line, properties) };
}

/**
 * How hard a hold is working: the share of the arm's strength it spends
 * holding the sling where the hand is now (0 at rest; towards 1 where the arm
 * can draw it no further). That is the pouch's pull on the hand (through the
 * grip) against what the arm can pull back with — but never more than the arm
 * is pulling towards `request` (when given): where the hand rests against the
 * sling's frame, the frame takes the rest. Read-only, for presentation.
 */
export function holdStrain(sling, held, body, properties, request = null) {
    const load = { x: properties.gripStiffness * (held.pouch.x - held.hand.x), y: properties.gripStiffness * (held.pouch.y - held.hand.y) };
    const pulling = length(load);
    if (pulling === 0) return 0;
    const strength = armStrength(held.hand, body, { x: -load.x / pulling, y: -load.y / pulling }, properties);
    const holding = strength > 0 ? pulling / strength : Infinity;
    if (!request) return holding;
    const lead = length({ x: request.x - held.hand.x, y: request.y - held.hand.y });
    return Math.min(holding, lead / (lead + properties.armReach));
}
