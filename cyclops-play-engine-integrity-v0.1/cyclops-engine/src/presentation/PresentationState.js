// PresentationState — pure, stateless resolution of "how should this
// entity look RIGHT NOW", given its base look plus whatever presentation
// responses are currently active.
//
// This is the concrete embodiment of Rule One: EVERY VISIBLE PROPERTY IS
// LIVE. Nothing here is entity-type-specific — it only knows about the
// generic vocabulary of visible properties (scale, rotation, opacity,
// brightness, a shake offset, a tint, and any number of outlines) and how
// to combine several simultaneously-active responses into one final
// value per property. CanvasRenderer consumes the result and does not
// reimplement any of this combination logic itself.
//
// A "response" here is plain data:
//   { name, visual, semantic, sustained, startedAt, durationMs, direction }
// `sustained` responses (hover, targeted, actionActive) contribute at
// full strength for as long as they're active. Transient responses (press,
// actionStarted, actionCompleted, ...) contribute through a simple
// envelope from an entry's `envelopeShape` (default `'decay'`: full
// strength at the instant they start, fading linearly to zero at
// `durationMs` — enough to read as a "pulse"; or `'arc'`: zero at the
// start, rising to full strength at the midpoint, and back to zero at the
// end — a rise-then-fall shape a plain decay can't produce, needed for
// things like a visual jump). No keyframe/curve library either way
// (Cyclops Motion, not this milestone, owns that).
//
// Cyclops Depth (see src/presentation/DepthSystem.js) adds exactly two
// more generic visible properties to this same vocabulary: `elevation`
// (apparent height above the entity's ground anchor) and `depth`
// (apparent position toward/away from the viewer). Both are resolved
// here, the same way scale/rotation/tint already are — from whatever
// responses are currently active — and both are PRESENTATION ONLY: they
// never read or write `entity.position`, and nothing here ever adds a
// gameplay Z coordinate. "2D truth, dimensional expression."
//
// Cyclops Art/Motion/Infinite Colour (this milestone) add one more:
// `colorInfluence`, a composed Infinite-Colour influence fragment
// (warmth/coolness/lightness/saturation — see src/color/InfiniteColor.js)
// contributed by any active response's `visual.colorInfluence` AND by
// whatever Motion clip is currently playing (see PresentationSystem's
// `_activeEntries`, which folds sampled Motion values in as ordinary
// entries before this function ever sees them — this file still has no
// idea Motion exists as a separate concept). Rule One again: colour
// influence is resolved live, every frame, from currently-active sources
// — never baked once into the entity's authored colour definition. The
// AUTHORED colour (an entity's `renderable.color` Infinite Colour
// definition) is combined with this result only by the renderer, at draw
// time (`resolveInfiniteColor(colorDef, state.colorInfluence)`) — this
// file never touches an entity's actual colour definition, exactly like
// it never touches `entity.position`.

import { composeInfluences } from '../color/InfiniteColor.js';

export const DEFAULT_BASE = Object.freeze({ scale: 1, rotation: 0, opacity: 1, brightness: 1, layer: 0 });

// Engine-level fallback for any response an entity's content doesn't
// override. `sustained: true` responses have no durationMs — they last
// exactly as long as PresentationSystem keeps them "on".
export const PRESENTATION_DEFAULTS = {
    hover: { sustained: true, visual: { scale: 1.02, brightness: 1.08, outline: true, outlineColor: '#ffffff', outlineWidth: 2 } },
    press: { sustained: false, durationMs: 90, visual: { scale: 0.95 }, semantic: { meaning: 'press' } },
    acknowledge: { sustained: false, durationMs: 180, visual: { outline: true, outlineColor: '#ffffff', outlineWidth: 2, expandBy: 14 }, semantic: { meaning: 'acknowledge' } },
    targeted: { sustained: true, visual: { outline: true, outlineColor: '#cfd8dc', outlineWidth: 2 } },
    actionActive: { sustained: true, visual: { outline: true, outlineColor: '#ffd54f', outlineWidth: 2 } },
    actionStarted: { sustained: false, durationMs: 160, visual: { rotation: 0.05 }, semantic: { meaning: 'actionStarted' } },
    actionCompleted: { sustained: false, durationMs: 350, visual: { tintColor: '#81c784', tintAlpha: 0.6 }, semantic: { meaning: 'actionCompleted' } },
    actionCancelled: { sustained: false, durationMs: 150, visual: { tintColor: '#b0bec5', tintAlpha: 0.4 }, semantic: { meaning: 'actionCancelled' } },
    actionFailed: { sustained: false, durationMs: 400, visual: { tintColor: '#e57373', tintAlpha: 0.55 }, semantic: { meaning: 'actionFailed' } },
    stateChanged: { sustained: false, durationMs: 250, visual: { tintColor: '#90a4ae', tintAlpha: 0.45 }, semantic: { meaning: 'stateChanged' } },
    actionBarMoving: { sustained: true, visual: { barColor: '#90a4ae' } },
    actionBarActive: { sustained: true, visual: { barColor: '#66bb6a' } },

    // Generic, not editor-specific — these just happen to be exercised
    // first by Cyclops Map (spec section 20: "use the Reactive Presentation
    // foundation where appropriate"), via PresentationSystem's public
    // setResponseActive/fireResponse/firePositionalResponse API rather than
    // a second, tool-only presentation system. Any future runtime content
    // is free to trigger these the same way.
    availableAction: { sustained: true, visual: { brightness: 1.035, outline: true, outlineColor: '#8fb8bd', outlineWidth: 1 } },
    selected: { sustained: true, visual: { outline: true, outlineColor: '#29b6f6', outlineWidth: 3 } },
    // Presence allocation — earned by the first real ZiloPlayer living
    // display. A mechanism may remain available in the authored World while
    // the product deliberately withholds it from this composition. This is a
    // generic presentation response: World truth, subsystem ownership and
    // serialization remain untouched, while Renderer, Light and Particles all
    // already respect the resolved `visible` value.
    withheld: { sustained: true, visual: { visible: false } },
    placed: { sustained: false, durationMs: 220, visual: { scale: 1.25, tintColor: '#66bb6a', tintAlpha: 0.5 }, semantic: { meaning: 'placed' } },
    removed: { sustained: false, durationMs: 220, visual: { tintColor: '#e57373', tintAlpha: 0.6, shake: 3 }, semantic: { meaning: 'removed' } },
    invalid: { sustained: false, durationMs: 260, visual: { tintColor: '#e53935', tintAlpha: 0.55, shake: 4 }, semantic: { meaning: 'invalid' } },

    // Cyclops Depth (src/presentation/DepthSystem.js). Two responses, both
    // driving the new generic `elevation`/`depth` properties below rather
    // than anything type-specific — a future response (a knock-up, a
    // spell float, a bouncing loot pop) would look exactly like these,
    // just with different numbers.
    //
    // `visualJump` uses the 'arc' envelope (0 -> peak -> 0) so a single
    // trigger reads as a rise-and-fall, not a snap-and-fade. It's fired by
    // a plain keypress (see main.js) purely to prove and validate the
    // elevation mechanism — it is not a real gameplay action, has no
    // duration/cooldown gameplay logic, and never touches position.
    visualJump: { sustained: false, durationMs: 500, envelopeShape: 'arc', visual: { elevation: 30 }, semantic: { meaning: 'visual-jump' } },

    // `occlusionFade` is sustained — DepthSystem turns it on/off every
    // frame based on world geometry (spec sections 8/9), not once as a
    // pulse. It only ever dims the WHOLE occluding entity (Cyclops has no
    // multi-layer sprites yet to fade just a "front canopy" layer — see
    // README "Cyclops Depth" for that simplification), enough to keep
    // whatever's behind it readable without claiming the entity became
    // transparent in authoritative world state.
    occlusionFade: { sustained: true, visual: { opacity: 0.45 }, semantic: { meaning: 'occlusion-fade' } },

    // Cyclops Light (src/presentation/LightSystem.js): the ONE new generic
    // response Light needed from Depth's existing authoring surface.
    // Before Light, nothing ever gave `depth` (see the property itself,
    // above) a STATIC authored value — only the transient `visualJump`
    // response ever touched the sibling `elevation` property. Light's
    // depth-based layering (spec: "affects BACK/MID/FRONT layers
    // differently") needs SOME way for content to place an entity at a
    // non-zero presentation depth permanently, not just pulse through one.
    // This is not a new depth model — it's the exact same live `depth`
    // property and combine loop above, just a second (sustained, content-
    // declared) way to populate it, turned on once at world-start by
    // src/presentation/depthPlacement.js (the same generic, call-once
    // bridge pattern as ambientMotion.js).
    depthPlacement: { sustained: true, visual: { depth: 0 }, semantic: { meaning: 'depth-placement' } },

    // Cyclops Particles (this milestone), test effect 5 ("Light + Particle
    // Event"): ONE trigger producing BOTH a particle burst and an existing
    // Light pulse, from one authored response — `visual.particles` and
    // `visual.lightFlash` are read directly by PresentationSystem's
    // `_triggerTimed`/`_emitPresentationTwin` (see that file), never by
    // this file's own `computeState()` combine loop (same treatment
    // `motionClip` already gets: an orchestration instruction, not a
    // renderable numeric property). Fired by a plain keypress (see
    // main.js's KeyK) purely to prove and validate the round trip — not a
    // real gameplay spell, no cooldown/resource logic of its own.
    spellImpact: {
        sustained: false,
        durationMs: 200,
        visual: {
            particles: 'spell-discharge',
            lightFlash: { colorInfluence: 'toxic', base: 'violet', intensity: 1.5, durationMs: 260, envelopeShape: 'decay' },
        },
        semantic: { meaning: 'spell-impact' },
    },
};

/** Merge one entity's content-declared response (if any) over the engine default for `name`. */
/**
 * An active entry's `visual.colorInfluence` fragment, scaled by the
 * entry's current envelope strength `e` — the same treatment `elevation`/
 * `depth` already get above. Named-tag fragments (a bare string like
 * `'toxic'`) are all-or-nothing (a tag doesn't have a fractional
 * "amount"); numeric fragments and an explicit `hueShift.amount` scale
 * continuously, so a fading response's colour push fades out with it
 * rather than snapping off.
 *
 * Exported (Cyclops Light): LightSystem.js reuses this EXACT function to
 * scale a light's own colour influence by its combined depth/spatial/
 * intensity strength before handing it to PresentationSystem — the same
 * "one composition machinery" InfiniteColor.composeInfluences() already
 * gives every other influence source, never a second scaling model.
 */
export function scaleColorInfluence(fragment, e) {
    if (!fragment) return null;
    if (typeof fragment === 'string') return e >= 0.5 ? fragment : null;
    const scaled = { ...fragment };
    if (scaled.warmth != null) scaled.warmth *= e;
    if (scaled.coolness != null) scaled.coolness *= e;
    if (scaled.lightness != null) scaled.lightness *= e;
    if (scaled.saturation != null) scaled.saturation *= e;
    if (scaled.hueShift) scaled.hueShift = { ...scaled.hueShift, amount: scaled.hueShift.amount * e };
    return scaled;
}

export function resolveResponseDefinition(entity, name) {
    const base = PRESENTATION_DEFAULTS[name];
    const override = entity?.components?.presentation?.responses?.[name];
    if (!base && !override) return null;
    // Content can name a local presentation response without first promoting
    // that product/content vocabulary into the engine-wide defaults table.
    // The same generic PresentationState resolver still owns every property.
    if (!base) return {
        sustained: override.sustained ?? true,
        durationMs: override.durationMs,
        envelopeShape: override.envelopeShape,
        visual: { ...(override.visual ?? {}) },
        semantic: { ...(override.semantic ?? {}) },
    };
    if (!override) return base;
    return {
        sustained: override.sustained ?? base.sustained,
        durationMs: override.durationMs ?? base.durationMs,
        envelopeShape: override.envelopeShape ?? base.envelopeShape,
        visual: { ...base.visual, ...override.visual },
        semantic: { ...base.semantic, ...override.semantic },
    };
}

function envelope(entry, nowMs) {
    if (entry.sustained) return 1;
    const elapsed = nowMs - entry.startedAt;
    const progress = Math.min(1, Math.max(0, elapsed / entry.durationMs));
    if (entry.definition.envelopeShape === 'arc') {
        // Rise then fall: 0 at the start, 1 at the midpoint, 0 at the end.
        // Only entries expiring while still visible ever reach here (see
        // PresentationSystem.update's filtering), so `progress` never
        // exceeds 1 and this never goes negative.
        return Math.sin(Math.PI * progress);
    }
    return 1 - progress; // default: full strength immediately, linear fade to zero
}

/**
 * Combine an entity's base presentation config with a list of active
 * response entries into one final, renderer-ready state.
 * @param {object} base entity.components.presentation?.base, or DEFAULT_BASE
 * @param {{definition:object, startedAt:number, direction:number}[]} activeEntries
 * @param {number} nowMs
 */
export function computeState(base, activeEntries, nowMs) {
    const merged = { ...DEFAULT_BASE, ...base };
    let scale = merged.scale;
    let rotation = merged.rotation;
    let opacity = merged.opacity;
    let brightness = 1;
    let offsetX = 0;
    let offsetY = 0;
    let elevation = 0;
    let depth = 0;
    let tint = null;
    const outlines = [];
    let visible = true;
    const colorInfluenceFragments = [];

    for (const entry of activeEntries) {
        const v = entry.definition.visual ?? {};
        const e = envelope(entry, nowMs);
        if (e <= 0) continue;

        if (v.scale != null) scale *= 1 + (v.scale - 1) * e;
        if (v.rotation != null) rotation += v.rotation * e;
        if (v.opacity != null) opacity *= 1 + (v.opacity - 1) * e;
        if (v.brightness != null) brightness *= 1 + (v.brightness - 1) * e;
        if (v.visible === false) visible = false;

        // Cyclops Depth: presentation-only, additive like rotation — several
        // simultaneously active responses (a jump plus an impact, say)
        // simply stack rather than one silently overriding the other.
        if (v.elevation != null) elevation += v.elevation * e;
        if (v.depth != null) depth += v.depth * e;

        // Cyclops Motion drives offsetX/offsetY directly as ordinary
        // presentation properties (a swing's sideways nudge, a bob) —
        // additive, same treatment as rotation/elevation, and separate
        // from the `shake` mechanic below (a fixed procedural wiggle
        // pattern, not an authored curve).
        if (v.offsetX != null) offsetX += v.offsetX * e;
        if (v.offsetY != null) offsetY += v.offsetY * e;

        // Infinite Colour: a response (or a currently-playing Motion clip,
        // folded in by PresentationSystem as an ordinary full-strength
        // entry) may push a colour influence fragment. Several can be
        // active at once — Part O: "multiple influences CAN coexist" —
        // composed below, not overridden.
        if (v.colorInfluence) {
            const scaled = scaleColorInfluence(v.colorInfluence, e);
            if (scaled) colorInfluenceFragments.push(scaled);
        }

        if (v.shake) {
            const amplitude = v.shake * e;
            const elapsedMs = entry.sustained ? 0 : nowMs - entry.startedAt;
            const cycles = elapsedMs / (entry.durationMs || 1);
            offsetX += entry.direction * amplitude * Math.sin(cycles * 6 * Math.PI);
        }

        if (v.tintColor) {
            const alpha = (v.tintAlpha ?? 0.5) * e;
            if (!tint || alpha > tint.alpha) tint = { color: v.tintColor, alpha };
        }

        if (v.outline) {
            // Radius grows from 0 to expandBy as a transient pulse fades
            // (e: 1 -> 0), giving an expanding-ring acknowledgement "for
            // free" from the same generic envelope every other property
            // uses — no special case for acknowledge vs. a plain ring.
            const radiusExtra = (v.expandBy ?? 0) * (1 - e);
            outlines.push({ color: v.outlineColor ?? '#ffffff', width: v.outlineWidth ?? 2, order: outlines.length, radiusExtra, alpha: e });
        }
    }

    // Always a composed (possibly all-zero/neutral) fragment, never
    // undefined — so a renderer can unconditionally pass
    // `state.colorInfluence` as `resolveInfiniteColor`'s extra influence
    // argument whether or not anything is currently pushing colour.
    const colorInfluence = composeInfluences(...colorInfluenceFragments);

    return { scale, rotation, opacity, brightness, offsetX, offsetY, elevation, depth, tint, outlines, visible, layer: merged.layer, colorInfluence };
}
