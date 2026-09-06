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
// linear-decay envelope from full strength at the instant they start to
// zero at `durationMs` — enough to read as a "pulse" without needing a
// keyframe/curve library (Cyclops Motion, not this milestone, owns that).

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
    selected: { sustained: true, visual: { outline: true, outlineColor: '#29b6f6', outlineWidth: 3 } },
    placed: { sustained: false, durationMs: 220, visual: { scale: 1.25, tintColor: '#66bb6a', tintAlpha: 0.5 }, semantic: { meaning: 'placed' } },
    removed: { sustained: false, durationMs: 220, visual: { tintColor: '#e57373', tintAlpha: 0.6, shake: 3 }, semantic: { meaning: 'removed' } },
    invalid: { sustained: false, durationMs: 260, visual: { tintColor: '#e53935', tintAlpha: 0.55, shake: 4 }, semantic: { meaning: 'invalid' } },
};

/** Merge one entity's content-declared response (if any) over the engine default for `name`. */
export function resolveResponseDefinition(entity, name) {
    const base = PRESENTATION_DEFAULTS[name];
    if (!base) return null;
    const override = entity?.components?.presentation?.responses?.[name];
    if (!override) return base;
    return {
        sustained: override.sustained ?? base.sustained,
        durationMs: override.durationMs ?? base.durationMs,
        visual: { ...base.visual, ...override.visual },
        semantic: { ...base.semantic, ...override.semantic },
    };
}

function envelope(entry, nowMs) {
    if (entry.sustained) return 1;
    const elapsed = nowMs - entry.startedAt;
    return Math.max(0, 1 - elapsed / entry.durationMs);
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
    let tint = null;
    const outlines = [];
    let visible = true;

    for (const entry of activeEntries) {
        const v = entry.definition.visual ?? {};
        const e = envelope(entry, nowMs);
        if (e <= 0) continue;

        if (v.scale != null) scale *= 1 + (v.scale - 1) * e;
        if (v.rotation != null) rotation += v.rotation * e;
        if (v.opacity != null) opacity *= 1 + (v.opacity - 1) * e;
        if (v.brightness != null) brightness *= 1 + (v.brightness - 1) * e;
        if (v.visible === false) visible = false;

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

    return { scale, rotation, opacity, brightness, offsetX, offsetY, tint, outlines, visible, layer: merged.layer };
}
