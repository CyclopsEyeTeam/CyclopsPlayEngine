// Inspector — the right-side panel exposing whatever Entity is selected
// (spec sections 10, 11, 12).
//
// This is deliberately generic: it reads `entity.id/type/position/state/
// tags/components` the same way for a Tree, a Door, or the Player — there
// is no per-content-type inspector class here, and there never should be
// (that hand-written-per-type UI is exactly what spec section 10 rules
// out). Only position and state are editable, because those are the two
// properties safe to change without understanding a component's internal
// shape; components are shown so you can SEE what composes an entity
// (section 11 — this is also a preview of the boundary Cyclops Entity will
// eventually own: definitions, not instances, are what actually decide a
// component's shape).

import { listAudioDefinitions } from '../../audio/AudioRegistry.js';
import { NAMED_INFLUENCES } from '../../color/InfiniteColor.js';
import { listEmitterDefinitions } from '../../particles/EmitterRegistry.js?v=particle-authoring-3';
import { getSurfaceDefinition } from '../../surface/SurfaceRegistry.js?v=reflection-v0-6';

export class Inspector {
    /**
     * @param {HTMLElement} hostElement
     * @param {{ onPositionCommit(entityId, position): void,
     *           onStateCommit(entityId, state): void }} options
     */
    constructor(hostElement, options) {
        this.options = options;
        this.el = hostElement;
        this.el.className = 'cyclops-map-inspector';
        this.entity = null;
        this._renderEmpty();
    }

    /** Cyclops Surface fields, in the order shown (spec section 59: "Inspector may expose: Surface definition, reflectivity, roughness, reflection opacity, distortion, enabled"). */
    static SURFACE_FIELDS = [
        { key: 'reflectivity', label: 'Reflectivity', min: 0, max: 1, step: 0.05 },
        { key: 'roughness', label: 'Roughness', min: 0, max: 1, step: 0.05 },
        { key: 'reflectionOpacity', label: 'Reflection opacity', min: 0, max: 1, step: 0.05 },
        { key: 'distortionAmplitude', label: 'Distortion amplitude', min: 0, max: 20, step: 0.5 },
    ];

    /** Cyclops Integrity: a Light's instance-level authoring surface — deliberately as small as Surface's own (two number fields), fixing the documented round-trip gap by giving an author an actual UI path to a non-default value in the first place (see entities.js's `light` extractParams for the full fidelity fix). */
    static LIGHT_FIELDS = [
        { key: 'intensity', label: 'Intensity', min: 0, max: 5, step: 0.05 },
        { key: 'range', label: 'Range', min: 0, max: 1000, step: 10 },
    ];

    _renderEmpty() {
        this.entity = null;
        this.el.innerHTML = '<p class="cyclops-map-inspector__empty">Nothing selected. Click an entity to inspect it.</p>';
    }

    show(entity, compound = null) {
        this.entity = entity;
        this.el.innerHTML = '';

        const title = document.createElement('h3');
        title.textContent = entity.type;
        this.el.appendChild(title);

        this.el.appendChild(this._field('ID', entity.id));
        if (compound) {
            this.el.appendChild(this._field('Composition', `${compound.definitionId} (${compound.childIds.length} children)`));
        }

        const posRow = document.createElement('div');
        posRow.className = 'cyclops-map-inspector__row';
        posRow.appendChild(this._label('Position'));
        this._xInput = this._numberInput(entity.position.x, () => this._commitPosition());
        this._yInput = this._numberInput(entity.position.y, () => this._commitPosition());
        posRow.appendChild(this._xInput);
        posRow.appendChild(this._yInput);
        this.el.appendChild(posRow);

        const stateRow = document.createElement('div');
        stateRow.className = 'cyclops-map-inspector__row';
        stateRow.appendChild(this._label('State'));
        this._stateInput = document.createElement('input');
        this._stateInput.type = 'text';
        this._stateInput.value = entity.state;
        this._stateInput.addEventListener('change', () => {
            const value = this._stateInput.value.trim();
            if (value && value !== entity.state) this.options.onStateCommit(entity.id, value);
        });
        stateRow.appendChild(this._stateInput);
        this.el.appendChild(stateRow);

        this.el.appendChild(this._field('Tags', [...entity.tags].join(', ') || '(none)'));

        // Cyclops Surface / Reflection (this milestone), spec sections
        // 59/60: a SMALL, generic authoring surface — number inputs that
        // commit IMMEDIATELY (no Apply button), each an instance-level
        // OVERRIDE of the shared SurfaceDefinition (never mutating the
        // registered definition itself — see ReflectionSystem._resolveDefinition
        // and createSurface's `surface` component shape). Only entities
        // that actually carry a `surface` component show this section —
        // every other entity type is completely unaffected.
        if (entity.components.surface) this._renderSurfaceSection(entity);
        if (entity.components.light) this._renderLightSection(entity);
        if (entity.components.audioSource) this._renderAudioSourceSection(entity);
        if (entity.components.emitter) this._renderEmitterSection(entity);

        const componentsHeading = document.createElement('strong');
        componentsHeading.textContent = 'Components';
        this.el.appendChild(componentsHeading);

        const list = document.createElement('div');
        list.className = 'cyclops-map-inspector__components';
        for (const [name, value] of Object.entries(entity.components)) {
            const row = document.createElement('div');
            row.className = 'cyclops-map-inspector__component';
            const nameEl = document.createElement('div');
            nameEl.className = 'cyclops-map-inspector__component-name';
            nameEl.textContent = name;
            const valueEl = document.createElement('pre');
            valueEl.textContent = safePreview(value);
            row.appendChild(nameEl);
            row.appendChild(valueEl);
            list.appendChild(row);
        }
        this.el.appendChild(list);
    }

    _renderSurfaceSection(entity) {
        const surface = entity.components.surface;
        const heading = document.createElement('strong');
        heading.textContent = `Surface (${surface.definitionId ?? 'unassigned'})`;
        this.el.appendChild(heading);

        for (const field of Inspector.SURFACE_FIELDS) {
            const row = document.createElement('div');
            row.className = 'cyclops-map-inspector__row';
            row.appendChild(this._label(field.label));
            const input = document.createElement('input');
            input.type = 'number';
            input.min = field.min;
            input.max = field.max;
            input.step = field.step;
            input.value = surface[field.key] ?? '';
            input.placeholder = '(definition default)';
            input.dataset.surfaceField = field.key;
            input.addEventListener('change', () => {
                const raw = input.value.trim();
                const value = raw === '' ? null : parseFloat(raw);
                this.options.onSurfacePropertyCommit(entity.id, field.key, Number.isFinite(value) ? value : null);
            });
            row.appendChild(input);
            this.el.appendChild(row);
        }

        const imgRow = document.createElement('div');
        imgRow.className = 'cyclops-map-inspector__row';
        imgRow.appendChild(this._label('Local image reflection'));
        const imgCheckbox = document.createElement('input');
        imgCheckbox.type = 'checkbox';
        imgCheckbox.dataset.surfaceField = 'imageReflection';
        imgCheckbox.checked = !!surface.imageReflection;
        imgCheckbox.addEventListener('change', () => {
            this.options.onSurfacePropertyCommit(entity.id, 'imageReflection', imgCheckbox.checked);
        });
        imgRow.appendChild(imgCheckbox);
        this.el.appendChild(imgRow);

        const planarRow = document.createElement('div');
        planarRow.className = 'cyclops-map-inspector__row';
        planarRow.appendChild(this._label('Planar world reflection'));
        const planarCheckbox = document.createElement('input');
        planarCheckbox.type = 'checkbox';
        planarCheckbox.dataset.surfaceField = 'planarReflection';
        planarCheckbox.checked = !!surface.planarReflection;
        planarCheckbox.addEventListener('change', () => {
            this.options.onSurfacePropertyCommit(entity.id, 'planarReflection', planarCheckbox.checked);
        });
        planarRow.appendChild(planarCheckbox);
        this.el.appendChild(planarRow);

        if (surface.planarReflection) {
            const path = document.createElement('small');
            path.className = 'cyclops-map-inspector__note';
            path.dataset.reflectionPath = 'planar';
            path.textContent = 'Surface transform → horizontal plane → derived camera → transient target → material contribution. V0 renders one active planar Surface.';
            this.el.appendChild(path);
        }

        const response = entity.components.manaicSurfaceResponse;
        if (!response) return;
        const responseHeading = document.createElement('strong');
        responseHeading.textContent = 'Manaic Surface response';
        this.el.appendChild(responseHeading);
        this.el.appendChild(this._field('Property', 'Reflectivity (current supported material scalar)'));

        const enabledRow = document.createElement('div');
        enabledRow.className = 'cyclops-map-inspector__row';
        enabledRow.appendChild(this._label('Impact enabled'));
        const enabled = document.createElement('input');
        enabled.type = 'checkbox';
        enabled.checked = !!response.enabled;
        enabled.dataset.manaicSurfaceField = 'enabled';
        enabled.addEventListener('change', () => this.options.onManaicSurfaceResponsePropertyCommit(entity.id, 'enabled', enabled.checked));
        enabledRow.appendChild(enabled);
        this.el.appendChild(enabledRow);

        for (const field of [
            { key: 'peakContribution', label: 'Peak contribution', min: 0, max: 1, step: 0.05 },
            { key: 'durationMs', label: 'Duration ms', min: 16, max: 5000, step: 10 },
        ]) {
            const row = document.createElement('div');
            row.className = 'cyclops-map-inspector__row';
            row.appendChild(this._label(field.label));
            const input = document.createElement('input');
            input.type = 'number';
            input.min = field.min;
            input.max = field.max;
            input.step = field.step;
            input.value = response[field.key];
            input.dataset.manaicSurfaceField = field.key;
            input.addEventListener('change', () => {
                const parsed = parseFloat(input.value);
                if (Number.isFinite(parsed)) this.options.onManaicSurfaceResponsePropertyCommit(entity.id, field.key, Math.max(field.min, Math.min(field.max, parsed)));
            });
            row.appendChild(input);
            this.el.appendChild(row);
        }

        const trace = document.createElement('small');
        trace.className = 'cyclops-map-inspector__note';
        trace.dataset.surfaceResponseTrace = entity.id;
        trace.innerHTML = 'Base <span data-surface-response="base"></span> + temporary <span data-surface-response="contribution"></span> = generic <span data-surface-response="generic"></span> → Surface <span data-surface-response="expressed"></span> · contributions <span data-surface-response="count"></span> · remaining <span data-surface-response="remaining"></span>';
        this.el.appendChild(trace);
        this.updateSurfaceResponseInspection(entity.id, null);
    }

    /** Update only read-only runtime provenance; never rebuild focused author controls. */
    updateSurfaceResponseInspection(entityId, provenance) {
        if (this.entity?.id !== entityId) return;
        const surface = this.entity.components.surface;
        if (!surface) return;
        const definition = getSurfaceDefinition(surface.definitionId);
        const base = provenance?.authoredBase ?? surface.reflectivity ?? definition?.reflectivity ?? 0;
        const contribution = provenance?.contribution ?? provenance?.contributionTotal ?? 0;
        const generic = provenance?.genericResolvedValue ?? (base + contribution);
        const expressed = provenance?.domainValue ?? provenance?.expressedValue ?? generic;
        const contributionCount = provenance?.contributions?.length ?? 0;
        const remaining = provenance?.remainingMs > 0 ? `${Math.max(0, provenance.remainingMs).toFixed(0)} ms` : 'inactive';
        const set = (field, value) => {
            const target = this.el.querySelector(`[data-surface-response="${field}"]`);
            if (target) target.textContent = value;
        };
        set('base', Number(base).toFixed(3));
        set('contribution', `${contribution >= 0 ? '+' : ''}${Number(contribution).toFixed(3)}`);
        set('generic', Number(generic).toFixed(3));
        set('expressed', Number(expressed).toFixed(3));
        set('count', String(contributionCount));
        set('remaining', remaining);
    }

    /** Cyclops Integrity: a small, generic Light instance-override section, the exact same "number inputs commit immediately" discipline `_renderSurfaceSection` already established. */
    _renderLightSection(entity) {
        const light = entity.components.light;
        const heading = document.createElement('strong');
        heading.textContent = 'Point Light';
        this.el.appendChild(heading);

        const colourRow = document.createElement('div');
        colourRow.className = 'cyclops-map-inspector__row';
        colourRow.appendChild(this._label('Colour influence'));
        const colour = document.createElement('select');
        colour.dataset.lightField = 'colorInfluence';
        const current = typeof light.colorInfluence === 'string' ? light.colorInfluence : '__custom__';
        if (current === '__custom__' || !Object.hasOwn(NAMED_INFLUENCES, current)) {
            const existing = document.createElement('option');
            existing.value = current;
            existing.textContent = current === '__custom__'
                ? 'Custom structured influence (existing)'
                : `${current} (⚠ not found)`;
            colour.appendChild(existing);
        }
        for (const name of Object.keys(NAMED_INFLUENCES)) {
            const option = document.createElement('option');
            option.value = name;
            option.textContent = name[0].toUpperCase() + name.slice(1);
            colour.appendChild(option);
        }
        colour.value = current;
        colour.addEventListener('change', () => {
            if (colour.value !== '__custom__') this.options.onLightPropertyCommit(entity.id, 'colorInfluence', colour.value);
        });
        colourRow.appendChild(colour);
        this.el.appendChild(colourRow);

        for (const field of Inspector.LIGHT_FIELDS) {
            const row = document.createElement('div');
            row.className = 'cyclops-map-inspector__row';
            row.appendChild(this._label(field.label));
            const input = document.createElement('input');
            input.type = 'number';
            input.min = field.min;
            input.max = field.max;
            input.step = field.step;
            input.value = light[field.key] ?? '';
            input.dataset.lightField = field.key;
            input.addEventListener('change', () => {
                const raw = input.value.trim();
                const value = raw === '' ? null : parseFloat(raw);
                this.options.onLightPropertyCommit(entity.id, field.key, Number.isFinite(value) ? value : light[field.key]);
            });
            row.appendChild(input);
            this.el.appendChild(row);
        }

        const manaic = entity.components.manaicLightResponse;
        if (!manaic) return;
        const responseHeading = document.createElement('strong');
        responseHeading.textContent = 'Manaic Light response';
        this.el.appendChild(responseHeading);

        const enabledRow = document.createElement('div');
        enabledRow.className = 'cyclops-map-inspector__row';
        enabledRow.appendChild(this._label('Impact enabled'));
        const enabled = document.createElement('input');
        enabled.type = 'checkbox';
        enabled.checked = !!manaic.enabled;
        enabled.dataset.manaicLightField = 'enabled';
        enabled.addEventListener('change', () => this.options.onManaicLightResponsePropertyCommit(entity.id, 'enabled', enabled.checked));
        enabledRow.appendChild(enabled);
        this.el.appendChild(enabledRow);

        for (const field of [
            { key: 'intensityScale', label: 'Pulse strength', min: 0, max: 5, step: 0.05 },
            { key: 'durationMs', label: 'Pulse duration ms', min: 16, max: 5000, step: 10 },
        ]) {
            const row = document.createElement('div');
            row.className = 'cyclops-map-inspector__row';
            row.appendChild(this._label(field.label));
            const input = document.createElement('input');
            input.type = 'number';
            input.min = field.min;
            input.max = field.max;
            input.step = field.step;
            input.value = manaic[field.key];
            input.dataset.manaicLightField = field.key;
            input.addEventListener('change', () => {
                const parsed = parseFloat(input.value);
                if (Number.isFinite(parsed)) this.options.onManaicLightResponsePropertyCommit(entity.id, field.key, Math.max(field.min, Math.min(field.max, parsed)));
            });
            row.appendChild(input);
            this.el.appendChild(row);
        }

        const trace = document.createElement('small');
        trace.className = 'cyclops-map-inspector__note';
        trace.dataset.lightInfluenceTrace = entity.id;
        trace.innerHTML = 'Base <span data-light-influence="base"></span> + contributions <span data-light-influence="contribution"></span> = generic <span data-light-influence="generic"></span> → Light <span data-light-influence="domain"></span> · active <span data-light-influence="count"></span> · remaining <span data-light-influence="remaining"></span>';
        this.el.appendChild(trace);
        this.updateLightInfluenceInspection(entity.id, null);
    }

    /** Update only the Light's read-only shared-resolver/domain trace. */
    updateLightInfluenceInspection(entityId, provenance) {
        if (this.entity?.id !== entityId) return;
        const light = this.entity.components.light;
        if (!light) return;
        const base = provenance?.authoredBase ?? light.intensity ?? 1;
        const contribution = provenance?.contributionTotal ?? 0;
        const generic = provenance?.genericResolvedValue ?? (base + contribution);
        const domain = provenance?.domainValue ?? generic;
        const count = provenance?.contributions?.length ?? 0;
        const remaining = provenance?.remainingMs > 0 ? `${Math.max(0, provenance.remainingMs).toFixed(0)} ms` : 'inactive';
        const set = (field, value) => {
            const target = this.el.querySelector(`[data-light-influence="${field}"]`);
            if (target) target.textContent = value;
        };
        set('base', Number(base).toFixed(3));
        set('contribution', `${contribution >= 0 ? '+' : ''}${Number(contribution).toFixed(3)}`);
        set('generic', Number(generic).toFixed(3));
        set('domain', Number(domain).toFixed(3));
        set('count', String(count));
        set('remaining', remaining);
    }

    _renderAudioSourceSection(entity) {
        const source = entity.components.audioSource;
        const heading = document.createElement('strong');
        heading.textContent = 'Audio Source';
        this.el.appendChild(heading);

        const definitionRow = document.createElement('div');
        definitionRow.className = 'cyclops-map-inspector__row';
        definitionRow.appendChild(this._label('Loop'));
        const select = document.createElement('select');
        select.dataset.audioSourceField = 'definitionId';
        const definitions = listAudioDefinitions().filter((definition) => definition.loop);
        if (!definitions.some((definition) => definition.id === source.definitionId)) {
            const missing = document.createElement('option');
            missing.value = source.definitionId;
            missing.textContent = `${source.definitionId} (⚠ not found or not a loop)`;
            select.appendChild(missing);
        }
        for (const definition of definitions) {
            const option = document.createElement('option');
            option.value = definition.id;
            option.textContent = `${definition.label} — ${definition.space}/${definition.bus}`;
            select.appendChild(option);
        }
        select.value = source.definitionId;
        select.addEventListener('change', () => {
            this.options.onAudioSourcePropertyCommit(entity.id, 'definitionId', select.value);
        });
        definitionRow.appendChild(select);
        this.el.appendChild(definitionRow);

        const gainRow = document.createElement('div');
        gainRow.className = 'cyclops-map-inspector__row';
        gainRow.appendChild(this._label('Gain'));
        const gain = document.createElement('input');
        gain.type = 'number';
        gain.min = '0';
        gain.max = '2';
        gain.step = '0.05';
        gain.value = source.gain ?? 1;
        gain.dataset.audioSourceField = 'gain';
        gain.addEventListener('change', () => {
            const value = parseFloat(gain.value);
            this.options.onAudioSourcePropertyCommit(entity.id, 'gain', Number.isFinite(value) ? Math.min(2, Math.max(0, value)) : source.gain);
        });
        gainRow.appendChild(gain);
        this.el.appendChild(gainRow);
    }

    _renderEmitterSection(entity) {
        const emitter = entity.components.emitter;
        const heading = document.createElement('strong');
        heading.textContent = 'Particle Emitter';
        this.el.appendChild(heading);

        const row = document.createElement('div');
        row.className = 'cyclops-map-inspector__row';
        row.appendChild(this._label('Definition'));
        const select = document.createElement('select');
        select.dataset.emitterField = 'definitionId';
        const definitions = listEmitterDefinitions();
        if (!definitions.some((definition) => definition.id === emitter.definitionId)) {
            const missing = document.createElement('option');
            missing.value = emitter.definitionId;
            missing.textContent = `${emitter.definitionId} (⚠ missing)`;
            select.appendChild(missing);
        }
        for (const definition of definitions) {
            const option = document.createElement('option');
            option.value = definition.id;
            option.textContent = definition.label;
            select.appendChild(option);
        }
        select.value = emitter.definitionId;
        select.addEventListener('change', () => {
            this.options.onEmitterPropertyCommit(entity.id, 'definitionId', select.value);
        });
        row.appendChild(select);
        this.el.appendChild(row);
    }

    /** Cheap per-frame refresh (e.g. while dragging) — updates values without rebuilding the DOM (spec section 27). */
    updateLiveFields(entity) {
        if (!this.entity || this.entity.id !== entity.id) return;
        if (this._xInput && document.activeElement !== this._xInput) this._xInput.value = round(entity.position.x);
        if (this._yInput && document.activeElement !== this._yInput) this._yInput.value = round(entity.position.y);
    }

    clear() {
        this._renderEmpty();
    }

    /**
     * Cyclops Integrity finding: call this BEFORE any external mutation
     * (undo/redo) that might rebuild this panel out from under a focused
     * field. A text/number input fires the BROWSER'S OWN native `change`
     * event when it loses focus and its displayed value still differs from
     * its focus-time snapshot — this fires even after a synthetic
     * `dispatchEvent('change')` already committed that same value (that's
     * exactly what Cyclops Map's own commit-on-change fields, and this
     * project's own Playwright tests, do). Rebuilding the Inspector DOM
     * (see `show()`, called from onWorldChanged's `selectionMayBeStale`
     * branch) implicitly blurs whatever field was focused; if that rebuild
     * happens AFTER an undo/redo has already mutated the model, the
     * resulting native `change` reads the ALREADY-mutated value as stale
     * and spuriously re-commits the pre-undo value right back (a real,
     * reproduced bug: undoing two back-to-back Inspector edits on the same
     * entity silently un-did only one of them). Blurring HERE, before the
     * mutation, means that native `change` (if the browser fires one at
     * all) sees the CURRENT, not-yet-mutated value as `from` — so the
     * onXPropertyCommit handlers' existing `if (from === value) return;`
     * guard correctly treats it as a no-op instead of a new edit.
     */
    flushPendingEdits() {
        if (this.el.contains(document.activeElement)) document.activeElement.blur();
    }

    /** Disable editing while Play mode owns the world (spec section 28). */
    setEnabled(enabled) {
        this.el.querySelectorAll('input, select').forEach((el) => (el.disabled = !enabled));
    }

    _commitPosition() {
        if (!this.entity) return;
        const x = parseFloat(this._xInput.value);
        const y = parseFloat(this._yInput.value);
        if (Number.isFinite(x) && Number.isFinite(y)) this.options.onPositionCommit(this.entity.id, { x, y });
    }

    _label(text) {
        const label = document.createElement('span');
        label.className = 'cyclops-map-inspector__label';
        label.textContent = text;
        return label;
    }

    _field(label, value) {
        const row = document.createElement('div');
        row.className = 'cyclops-map-inspector__row';
        row.appendChild(this._label(label));
        const span = document.createElement('span');
        span.textContent = value;
        row.appendChild(span);
        return row;
    }

    _numberInput(value, onCommit) {
        const input = document.createElement('input');
        input.type = 'number';
        input.value = round(value);
        input.addEventListener('change', onCommit);
        return input;
    }
}

function round(n) {
    return Math.round(n * 10) / 10;
}

/** Turns a component's value into a short, safe-to-render preview without a full reflection system. */
function safePreview(value) {
    try {
        if (value instanceof Set) return JSON.stringify([...value]);
        if (value instanceof Map) return JSON.stringify(Object.fromEntries(value));
        if (value && typeof value.entries === 'function') return JSON.stringify(Object.fromEntries(value.entries()));
        return JSON.stringify(value);
    } catch {
        return String(value);
    }
}
