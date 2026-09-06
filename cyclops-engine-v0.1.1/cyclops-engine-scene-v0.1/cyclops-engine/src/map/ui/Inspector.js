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

    _renderEmpty() {
        this.entity = null;
        this.el.innerHTML = '<p class="cyclops-map-inspector__empty">Nothing selected. Click an entity to inspect it.</p>';
    }

    show(entity) {
        this.entity = entity;
        this.el.innerHTML = '';

        const title = document.createElement('h3');
        title.textContent = entity.type;
        this.el.appendChild(title);

        this.el.appendChild(this._field('ID', entity.id));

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
        imgRow.appendChild(this._label('Image reflection'));
        const imgCheckbox = document.createElement('input');
        imgCheckbox.type = 'checkbox';
        imgCheckbox.checked = !!surface.imageReflection;
        imgCheckbox.addEventListener('change', () => {
            this.options.onSurfacePropertyCommit(entity.id, 'imageReflection', imgCheckbox.checked);
        });
        imgRow.appendChild(imgCheckbox);
        this.el.appendChild(imgRow);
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

    /** Disable editing while Play mode owns the world (spec section 28). */
    setEnabled(enabled) {
        this.el.querySelectorAll('input').forEach((el) => (el.disabled = !enabled));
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
