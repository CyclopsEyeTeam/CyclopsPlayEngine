// Presentation — derived appearance, observing truth, owning none.
//
// `appearanceFor(entity)` answers "what does this look like right now"
// purely from World truth (entity state + its content definition's
// appearance map). The renderer draws exactly that. Responses are never
// cached as "how it used to look"; nothing here mutates World.

export class Presentation {
    /**
     * @param {ContentRegistry} contentRegistry entity definitions
     * @param {Function} surfaceAppearance (surfaceId) => { color } —
     *   game-side paint for authored surfaces. Capabilities
     *   (roughness/reflectivity) stay out of depiction for now; the
     *   binding (which surface a solid carries) is what V1 proves.
     */
    constructor(contentRegistry, surfaceAppearance = null) {
        this.registry = contentRegistry;
        this.surfaceAppearance = surfaceAppearance ?? (() => ({ color: [0.45, 0.44, 0.5], emissive: 0 }));
    }

    appearanceFor(entity) {
        const definition = this.registry.get(entity.type);
        const base = { color: [0.7, 0.7, 0.7], emissive: 0 };
        if (!definition?.appearance) return base;
        return { ...base, ...definition.appearance(entity.state) };
    }

    appearanceForSolid(solid) {
        const base = { color: [0.45, 0.44, 0.5], emissive: 0 };
        if (!solid?.surfaceId) return base;
        return { ...base, ...this.surfaceAppearance(solid.surfaceId) };
    }

    appearanceForSpace(space) {
        const base = { color: [0.14, 0.15, 0.2], emissive: 0 };
        if (!space?.floorSurface) return base;
        return { ...base, ...this.surfaceAppearance(space.floorSurface) };
    }
}
