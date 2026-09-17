// Move Network authored data.
//
// A Move names an existing Scene event and identifies one existing Motion
// slot to observe for phase. It never contains keyframes, a playhead, or an
// automatic transition rule. Links are authored availability statements:
// "from A, B is a legitimate request with this qualitative compatibility."

export const MOVE_COMPATIBILITIES = Object.freeze(['clean', 'workable', 'rough', 'invalid']);
export const MOVE_PHASES = Object.freeze(['entering', 'active', 'exiting', 'complete']);
export const MOVE_KINDS = Object.freeze(['bounded', 'looping']);

const compatibility = (value, fallback = 'workable') => (
    MOVE_COMPATIBILITIES.includes(value) ? value : fallback
);

const finiteFraction = (value, fallback) => (
    Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback
);

function normalizeMove(move) {
    const id = typeof move?.id === 'string' ? move.id.trim() : '';
    if (!id) return null;
    const entryEnd = finiteFraction(move.phaseWindow?.entryEnd, 0.18);
    const exitStart = Math.max(entryEnd, finiteFraction(move.phaseWindow?.exitStart, 0.82));
    return {
        id,
        label: (typeof move.label === 'string' && move.label.trim()) ? move.label.trim() : id,
        kind: MOVE_KINDS.includes(move.kind) ? move.kind : 'bounded',
        performance: {
            sceneEvent: typeof move.performance?.sceneEvent === 'string'
                ? move.performance.sceneEvent.trim()
                : '',
        },
        entry: (typeof move.entry === 'string' && move.entry.trim()) ? move.entry.trim() : 'unspecified',
        exit: (typeof move.exit === 'string' && move.exit.trim()) ? move.exit.trim() : 'unspecified',
        phaseSource: {
            entityId: typeof move.phaseSource?.entityId === 'string' ? move.phaseSource.entityId.trim() : '',
            slot: (typeof move.phaseSource?.slot === 'string' && move.phaseSource.slot.trim())
                ? move.phaseSource.slot.trim()
                : 'transient',
            motionClipId: typeof move.phaseSource?.motionClipId === 'string'
                ? move.phaseSource.motionClipId.trim()
                : '',
        },
        phaseWindow: { entryEnd, exitStart },
    };
}

function normalizeLink(link, moveIds) {
    const from = typeof link?.from === 'string' ? link.from.trim() : '';
    const to = typeof link?.to === 'string' ? link.to.trim() : '';
    if (!moveIds.has(from) || !moveIds.has(to)) return null;
    const phaseCompatibility = {};
    for (const phase of MOVE_PHASES) {
        const value = link.phaseCompatibility?.[phase];
        if (MOVE_COMPATIBILITIES.includes(value)) phaseCompatibility[phase] = value;
    }
    // Persistent World Transformation v1 earned one deliberately narrow
    // availability receptor: a link may require ordinary entities to occupy
    // authored World positions. This is not a predicate language. It has one
    // meaning, reads only World truth, and deliberately knows nothing about
    // history, flags, routes, collision, ownership or progression.
    const requiresEntityPositions = (link.requiresEntityPositions ?? [])
        .map((requirement) => {
            const entityId = typeof requirement?.entityId === 'string'
                ? requirement.entityId.trim()
                : '';
            const x = Number(requirement?.position?.x);
            const y = Number(requirement?.position?.y);
            const tolerance = Number(requirement?.tolerance);
            if (!entityId || !Number.isFinite(x) || !Number.isFinite(y)) return null;
            return {
                entityId,
                position: { x, y },
                tolerance: Number.isFinite(tolerance) ? Math.max(0, tolerance) : 0.5,
            };
        })
        .filter(Boolean);
    // True Inclined Service Ramp v1 earned the position receptor's narrow
    // planar sibling. This is not a predicate language: it compares finite
    // authored entity angles with current World truth and nothing else.
    const requiresEntityOrientations = (link.requiresEntityOrientations ?? [])
        .map((requirement) => {
            const entityId = typeof requirement?.entityId === 'string'
                ? requirement.entityId.trim()
                : '';
            const orientation = Number(requirement?.orientation);
            const tolerance = Number(requirement?.tolerance);
            if (!entityId || !Number.isFinite(orientation)) return null;
            return {
                entityId,
                orientation,
                tolerance: Number.isFinite(tolerance) ? Math.max(0, tolerance) : 0.01,
            };
        })
        .filter(Boolean);
    return {
        from,
        to,
        compatibility: compatibility(link.compatibility),
        ...(Object.keys(phaseCompatibility).length > 0 ? { phaseCompatibility } : {}),
        ...(requiresEntityPositions.length > 0 ? { requiresEntityPositions } : {}),
        ...(requiresEntityOrientations.length > 0 ? { requiresEntityOrientations } : {}),
    };
}

function normalizeRoute(route, moveIds) {
    const id = typeof route?.id === 'string' ? route.id.trim() : '';
    if (!id) return null;
    const moveIdsInRoute = (route.moveIds ?? []).filter((moveId) => moveIds.has(moveId));
    if (moveIdsInRoute.length === 0) return null;
    return {
        id,
        label: (typeof route.label === 'string' && route.label.trim()) ? route.label.trim() : id,
        moveIds: moveIdsInRoute,
    };
}

function normalizeDirectControlRole(role, moveIds) {
    const id = typeof role?.id === 'string' ? role.id.trim() : '';
    const targetTags = [...new Set((role?.targetTags ?? [])
        .filter((tag) => typeof tag === 'string' && tag.trim())
        .map((tag) => tag.trim()))];
    const roleMoveIds = [...new Set((role?.moveIds ?? [])
        .filter((moveId) => moveIds.has(moveId)))];
    if (!id || targetTags.length === 0 || roleMoveIds.length === 0) return null;
    const focusTags = [...new Set((role?.focusTags ?? targetTags)
        .filter((tag) => typeof tag === 'string' && tag.trim())
        .map((tag) => tag.trim()))];
    return {
        id,
        label: (typeof role.label === 'string' && role.label.trim()) ? role.label.trim() : id,
        targetTags,
        focusTags: focusTags.length > 0 ? focusTags : targetTags.slice(),
        moveIds: roleMoveIds,
    };
}

export function normalizeMoveNetworkDefinition(definition) {
    if (!definition || typeof definition !== 'object') return null;
    const id = typeof definition.id === 'string' ? definition.id.trim() : '';
    if (!id) return null;

    const moves = [];
    const seenMoves = new Set();
    for (const candidate of definition.moves ?? []) {
        const move = normalizeMove(candidate);
        if (!move || seenMoves.has(move.id)) continue;
        seenMoves.add(move.id);
        moves.push(move);
    }

    const links = [];
    const seenLinks = new Set();
    for (const candidate of definition.links ?? []) {
        const link = normalizeLink(candidate, seenMoves);
        const key = link ? `${link.from}\u0000${link.to}` : '';
        if (!link || seenLinks.has(key)) continue;
        seenLinks.add(key);
        links.push(link);
    }

    const routes = [];
    const seenRoutes = new Set();
    for (const candidate of definition.routes ?? []) {
        const route = normalizeRoute(candidate, seenMoves);
        if (!route || seenRoutes.has(route.id)) continue;
        seenRoutes.add(route.id);
        routes.push(route);
    }

    // Optional authored bridge from ordinary world targets to this
    // network's existing Moves. It names no input device and contains no
    // transition logic: Interaction chooses a role, Move Network remains
    // the sole owner of relationship/availability, and Scene still owns
    // every resulting performance.
    const directControlRoles = [];
    const seenDirectControlRoles = new Set();
    for (const candidate of definition.directControl?.roles ?? []) {
        const role = normalizeDirectControlRole(candidate, seenMoves);
        if (!role || seenDirectControlRoles.has(role.id)) continue;
        seenDirectControlRoles.add(role.id);
        directControlRoles.push(role);
    }

    return {
        id,
        label: (typeof definition.label === 'string' && definition.label.trim())
            ? definition.label.trim()
            : id,
        subject: {
            compoundId: typeof definition.subject?.compoundId === 'string'
                ? definition.subject.compoundId.trim()
                : '',
        },
        initialMoveId: seenMoves.has(definition.initialMoveId)
            ? definition.initialMoveId
            : (moves[0]?.id ?? null),
        moves,
        links,
        ...(routes.length > 0 ? { routes } : {}),
        ...(directControlRoles.length > 0 ? { directControl: { roles: directControlRoles } } : {}),
    };
}

export function isValidMoveNetworkDefinition(definition) {
    const normalized = normalizeMoveNetworkDefinition(definition);
    if (!normalized || normalized.moves.length === 0) return false;
    return normalized.moves.every((move) => move.performance.sceneEvent
        && move.phaseSource.entityId && move.phaseSource.motionClipId);
}

export function compatibilityForPhase(link, phase) {
    return compatibility(link?.phaseCompatibility?.[phase], compatibility(link?.compatibility));
}
