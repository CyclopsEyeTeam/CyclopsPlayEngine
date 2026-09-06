// The one product-side receptor for Cyclops's resolved living-display glow.
//
// Cyclops supplies a presentation-ready descriptor. This class only applies
// that result to the existing DrawPlayer edge variables while AMBIENT is the
// selected product mode. It never reads World, audio, entities, Infinite
// Colour definitions, LightSystem state, or renderer details.

export const ZILO_AMBIENT_SURROUND_SCHEMA = 'CYCLOPS_AMBIENT_SURROUND_V1';

const PRESENTATIONS = new Set(['clean', 'depth', 'ambient']);
const HISTORY_LIMIT = 16;
const CSS_KEYS = Object.freeze([
    '--edge-ceiling-hue',
    '--edge-floor-hue',
    '--edge-accent-hue',
    '--edge-energy',
]);

function clamp(value, minimum, maximum, fallback = minimum) {
    const number = Number(value);
    return Math.max(minimum, Math.min(maximum, Number.isFinite(number) ? number : fallback));
}

function validDescriptor(descriptor) {
    return descriptor?.schema === ZILO_AMBIENT_SURROUND_SCHEMA
        && Number.isFinite(descriptor.ceilingHue)
        && Number.isFinite(descriptor.floorHue)
        && Number.isFinite(descriptor.accentHue)
        && Number.isFinite(descriptor.presence);
}

export class ZiloAmbientSurroundReceptor {
    constructor(element) {
        if (!element?.style) throw new Error('ZiloAmbientSurroundReceptor needs the existing display element');
        this.element = element;
        this.presentation = 'clean';
        this.enabled = true;
        this.latest = null;
        this.applied = null;
        this.history = [];
        this.rejected = 0;
        this._isolate('initial');
    }

    setPresentation(name) {
        if (!PRESENTATIONS.has(name)) return false;
        this.presentation = name;
        if (name === 'ambient' && this.enabled && this.latest?.active) this._apply(this.latest, 'presentation');
        else this._isolate(`presentation:${name}`);
        return true;
    }

    setEnabled(enabled) {
        this.enabled = Boolean(enabled);
        if (this.enabled && this.presentation === 'ambient' && this.latest?.active) this._apply(this.latest, 'enabled');
        else this._isolate(this.enabled ? 'enabled-without-active-world' : 'display-disabled');
        return this.enabled;
    }

    receive(descriptor) {
        if (!validDescriptor(descriptor)) {
            this.rejected++;
            return false;
        }
        this.latest = structuredClone(descriptor);
        if (this.presentation === 'ambient' && this.enabled && descriptor.active) {
            this._apply(this.latest, 'cyclops-presentation');
        } else {
            this._isolate(!descriptor.active ? 'cyclops-settled' : `presentation:${this.presentation}`);
        }
        return true;
    }

    reset({ clearHistory = true } = {}) {
        this.latest = null;
        this._isolate('reset');
        if (clearHistory) this.history = [];
    }

    _apply(descriptor, cause) {
        const applied = {
            sequence: descriptor.sequence,
            ceilingHue: clamp(descriptor.ceilingHue, 0, 360),
            floorHue: clamp(descriptor.floorHue, 0, 360),
            accentHue: clamp(descriptor.accentHue, 0, 360),
            // The CSS alpha remains intentionally lower than the historical
            // direct edge drive. A settled room is almost neutral; resolved
            // light/presence can add only a restrained amount.
            edgeEnergy: 0.018 + clamp(descriptor.presence, 0, 1) * 0.112,
            sourceAt: descriptor.generatedAt,
            cause,
        };
        if (this.applied
            && this.applied.sequence === applied.sequence
            && this.element.dataset.ambientReception === 'active') return false;

        this.element.style.setProperty('--edge-ceiling-hue', applied.ceilingHue.toFixed(1));
        this.element.style.setProperty('--edge-floor-hue', applied.floorHue.toFixed(1));
        this.element.style.setProperty('--edge-accent-hue', applied.accentHue.toFixed(1));
        this.element.style.setProperty('--edge-energy', applied.edgeEnergy.toFixed(3));
        this.element.dataset.ambientReception = 'active';
        this.applied = applied;
        this._record('applied', applied);
        return true;
    }

    _isolate(cause) {
        const hadApplied = this.applied != null || this.element.dataset.ambientReception === 'active';
        for (const key of CSS_KEYS) this.element.style.removeProperty(key);
        this.element.dataset.ambientReception = 'isolated';
        this.applied = null;
        if (hadApplied) this._record('isolated', { cause });
    }

    _record(type, detail) {
        this.history.push({ type, at: performance.now(), ...structuredClone(detail) });
        if (this.history.length > HISTORY_LIMIT) this.history.shift();
    }

    getInspection() {
        return {
            schema: 'ZILO_AMBIENT_SURROUND_RECEPTOR_V1',
            presentation: this.presentation,
            enabled: this.enabled,
            receiving: this.presentation === 'ambient' && this.enabled && Boolean(this.applied),
            latestDescriptor: this.latest ? structuredClone(this.latest) : null,
            applied: this.applied ? structuredClone(this.applied) : null,
            history: structuredClone(this.history),
            rejected: this.rejected,
            ownership: 'resolved Cyclops presentation -> read-only descriptor -> Zilo AMBIENT chrome',
            isolation: 'CLEAN and DEPTH remove every dynamic receptor variable',
            persistence: 'transient product presentation only; never durable memory or authored MapData',
            limits: { history: HISTORY_LIMIT, cssVariables: CSS_KEYS.length },
        };
    }
}
