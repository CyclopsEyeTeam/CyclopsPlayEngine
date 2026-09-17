// DancePerformer — resolving an authored target to ordinary World entities.
//
// ZiloDance does not own the character. It never creates, parents, sockets
// or hierarchies a performer, and it holds no skeleton. A "performer" here
// is nothing but a READING of ordinary entities that are already in the
// World: their ids, the role each one already declares, and the tags they
// already carry.
//
// The DrawPlayer Mark I creation happens to express exactly this shape —
// every part entity carries `components.drawplayer = {assetId, assemblyId,
// role}` plus group tags like `drawplayer-mark-i-arms`. Rather than
// hard-coding that, a PROFILE names WHICH component carries the role and
// WHICH tag prefix marks the group vocabulary. Any future performer built
// the same ordinary way is addressable with no change here, and nothing in
// this file knows what a "leg" is.
//
// The resolved view is DISPOSABLE. It is rebuilt from the live World
// whenever the World is rebuilt, and holds no authored truth whatsoever.

export const DRAWPLAYER_MARK_I_PROFILE = Object.freeze({
    id: 'drawplayer-mark-i',
    label: 'DrawPlayer Mark I',
    roleComponent: 'drawplayer',
    tagPrefix: 'drawplayer-mark-i-',
    assemblyId: 'drawplayer-mark-i-1',
});

const PROFILES = new Map([[DRAWPLAYER_MARK_I_PROFILE.id, DRAWPLAYER_MARK_I_PROFILE]]);

export function registerPerformerProfile(profile) {
    if (!profile?.id) return;
    PROFILES.set(profile.id, Object.freeze({ ...profile }));
}

export function getPerformerProfile(id) {
    return PROFILES.get(id) ?? null;
}

export function listPerformerProfiles() {
    return [...PROFILES.values()];
}

/**
 * Read the live World through one profile. Returns a plain, disposable
 * description of the parts and the group vocabulary currently available to
 * an author — never a live entity reference an authored Move could capture.
 */
export function resolvePerformer(world, profileOrId) {
    const profile = typeof profileOrId === 'string' ? getPerformerProfile(profileOrId) : profileOrId;
    if (!world || !profile) return { profileId: profile?.id ?? null, parts: [], roles: [], groups: [], present: false };

    const parts = [];
    for (const entity of world.allEntities()) {
        const identity = entity.components?.[profile.roleComponent];
        if (!identity) continue;
        if (profile.assemblyId && identity.assemblyId && identity.assemblyId !== profile.assemblyId) continue;
        parts.push({
            entityId: entity.id,
            role: identity.role ?? null,
            tags: [...entity.tags].filter((tag) => !profile.tagPrefix || tag.startsWith(profile.tagPrefix)),
        });
    }
    parts.sort((a, b) => String(a.entityId).localeCompare(String(b.entityId)));

    const roles = [...new Set(parts.map((p) => p.role).filter(Boolean))];
    // A GROUP is any tag more than one part shares, or any tag that is not
    // simply that part's own role restated. The author picks from what the
    // creation actually declares; ZiloDance names nothing itself.
    const counts = new Map();
    for (const part of parts) for (const tag of part.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    const roleTags = new Set(roles.map((role) => `${profile.tagPrefix}${role}`));
    const groups = [...counts.entries()]
        .filter(([tag, count]) => count > 1 || !roleTags.has(tag))
        .map(([tag, count]) => ({ tag, count }))
        .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));

    return { profileId: profile.id, profile, parts, roles, groups, present: parts.length > 0 };
}

/**
 * Resolve one authored target to concrete entity ids against a resolved
 * performer. Returns [] when the target names something this World does not
 * currently contain — a missing part is never an error, it is simply a
 * channel that expresses nothing this performance.
 */
export function resolveTarget(resolved, target) {
    if (!resolved || !target) return [];
    if (target.all) return resolved.parts.map((p) => p.entityId);
    if (target.entityId) return resolved.parts.some((p) => p.entityId === target.entityId) ? [target.entityId] : [];
    if (target.role) return resolved.parts.filter((p) => p.role === target.role).map((p) => p.entityId);
    if (target.group) return resolved.parts.filter((p) => p.tags.includes(target.group)).map((p) => p.entityId);
    return [];
}
