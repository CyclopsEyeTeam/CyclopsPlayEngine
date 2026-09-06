// ParticlePanel — the smallest real ParticleDefinition authoring seam.
// It edits JSON-safe authored data, commits through Map's normal history,
// and asks ParticleSystem's public burst API to preview. It performs no
// particle simulation, colour resolution, rendering, or budget math.

import { BASE_COLORS } from '../../color/InfiniteColor.js';
import { normalizeEmitterDefinition } from '../../particles/EmitterDefinition.js?v=particle-authoring-3';
import { SetParticleDefinitionsCommand } from '../commands.js?v=particle-authoring-3';

const FIELDS = [
    { path: 'emission.burstCount', label: 'Burst count', min: 1, max: 500, step: 1 },
    { path: 'lifetimeMs.0', label: 'Life min ms', min: 16, max: 30000, step: 10 },
    { path: 'lifetimeMs.1', label: 'Life max ms', min: 16, max: 30000, step: 10 },
    { path: 'speed.0', label: 'Speed min', min: -2000, max: 2000, step: 1 },
    { path: 'speed.1', label: 'Speed max', min: -2000, max: 2000, step: 1 },
    { path: 'angleDeg.0', label: 'Angle min', min: -720, max: 720, step: 1 },
    { path: 'angleDeg.1', label: 'Angle max', min: -720, max: 720, step: 1 },
    { path: 'size.0', label: 'Size min', min: 0.25, max: 200, step: 0.25 },
    { path: 'size.1', label: 'Size max', min: 0.25, max: 200, step: 0.25 },
    { path: 'previewSeed', label: 'Preview seed', min: 0, max: 4294967295, step: 1 },
];

function getPath(object, path) {
    return path.split('.').reduce((value, key) => value?.[key], object);
}

function setPath(object, path, value) {
    const keys = path.split('.');
    let target = object;
    for (let i = 0; i < keys.length - 1; i++) target = target[keys[i]];
    target[keys.at(-1)] = value;
}

export class ParticlePanel {
    constructor(hostElement, { getWorld, history, onWorldChanged, onPreview }) {
        this.getWorld = getWorld;
        this.history = history;
        this.onWorldChanged = onWorldChanged;
        this.onPreview = onPreview;
        this.selectedId = null;
        this.enabled = true;

        this.el = document.createElement('div');
        this.el.className = 'cyclops-map-palette__section cyclops-map-particle-panel';
        hostElement.appendChild(this.el);
        this.render();
    }

    _definitions() {
        return this.getWorld()?.particleDefinitions ?? [];
    }

    createDefinition() {
        const definitions = this._definitions();
        let n = 1;
        while (definitions.some((definition) => definition.id === `authored-particle-${n}`)) n++;
        const definition = normalizeEmitterDefinition({
            id: `authored-particle-${n}`,
            label: `Authored Particle ${n}`,
            space: 'world',
            shape: 'point',
            emission: { mode: 'burst', burstCount: 16 },
            maxParticles: 64,
            lifetimeMs: [420, 900],
            speed: [45, 120],
            angleDeg: [-155, -25],
            size: [2, 4],
            gravity: { x: 0, y: 140 },
            color: { base: 'cyan', influence: { lightness: 0.04 } },
            opacityStops: [{ t: 0, value: 1 }, { t: 1, value: 0 }],
            scaleStops: [{ t: 0, value: 1 }, { t: 1, value: 0.65 }],
            previewSeed: 1,
        });
        this._commit([...definitions, definition]);
        this.selectedId = definition.id;
        this.render();
        return definition;
    }

    commitField(path, value) {
        const definitions = structuredClone(this._definitions());
        const definition = definitions.find((candidate) => candidate.id === this.selectedId);
        if (!definition) return false;
        const previous = getPath(definition, path);
        if (previous === value) return false;
        setPath(definition, path, value);
        const normalized = normalizeEmitterDefinition(definition);
        definitions.splice(definitions.indexOf(definition), 1, normalized);
        this._commit(definitions);
        this.render();
        return true;
    }

    preview() {
        const definition = this._definitions().find((candidate) => candidate.id === this.selectedId);
        if (!definition) return null;
        const result = this.onPreview(definition);
        if (this._status) this._status.textContent = result ? `Previewing ${definition.label} · seed ${definition.previewSeed ?? 'runtime'}` : 'Preview could not start.';
        return result;
    }

    _commit(to) {
        const world = this.getWorld();
        if (!world) return;
        this.history.execute(new SetParticleDefinitionsCommand({ world, from: world.particleDefinitions, to }));
        this.onWorldChanged();
    }

    render() {
        if (!this.el) return;
        const definitions = this._definitions();
        if (!definitions.some((definition) => definition.id === this.selectedId)) this.selectedId = definitions[0]?.id ?? null;
        this.el.innerHTML = '<strong>Particle definitions</strong>';

        const create = document.createElement('button');
        create.type = 'button';
        create.className = 'cyclops-map-btn';
        create.dataset.particleAction = 'create';
        create.textContent = 'New burst definition';
        create.addEventListener('click', () => this.createDefinition());
        this.el.appendChild(create);

        if (definitions.length === 0) {
            const empty = document.createElement('p');
            empty.className = 'cyclops-map-particle-panel__status';
            empty.textContent = 'No map-authored particle definitions yet.';
            this.el.appendChild(empty);
            this.setEnabled(this.enabled);
            return;
        }

        const select = document.createElement('select');
        select.dataset.particleField = 'definition';
        for (const definition of definitions) {
            const option = document.createElement('option');
            option.value = definition.id;
            option.textContent = definition.label;
            select.appendChild(option);
        }
        select.value = this.selectedId;
        select.addEventListener('change', () => { this.selectedId = select.value; this.render(); });
        this.el.appendChild(select);

        const definition = definitions.find((candidate) => candidate.id === this.selectedId);
        const label = document.createElement('input');
        label.type = 'text';
        label.value = definition.label;
        label.dataset.particleField = 'label';
        label.setAttribute('aria-label', 'Particle definition label');
        label.addEventListener('change', () => this.commitField('label', label.value.trim() || definition.id));
        this.el.appendChild(label);

        for (const field of FIELDS) this.el.appendChild(this._numberField(definition, field));

        const color = document.createElement('select');
        color.dataset.particleField = 'color.base';
        for (const name of Object.keys(BASE_COLORS)) {
            const option = document.createElement('option');
            option.value = name;
            option.textContent = name;
            color.appendChild(option);
        }
        color.value = typeof definition.color?.base === 'string' && Object.hasOwn(BASE_COLORS, definition.color.base) ? definition.color.base : 'white';
        color.addEventListener('change', () => this.commitField('color.base', color.value));
        this.el.appendChild(color);

        const preview = document.createElement('button');
        preview.type = 'button';
        preview.className = 'cyclops-map-btn';
        preview.dataset.particleAction = 'preview';
        preview.textContent = 'Preview burst';
        preview.addEventListener('click', () => this.preview());
        this.el.appendChild(preview);

        this._status = document.createElement('p');
        this._status.className = 'cyclops-map-particle-panel__status';
        this._status.textContent = `${definition.id} · point burst · saved with this map`;
        this.el.appendChild(this._status);
        this.setEnabled(this.enabled);
    }

    _numberField(definition, field) {
        const label = document.createElement('label');
        label.className = 'cyclops-map-particle-panel__field';
        label.textContent = field.label;
        const input = document.createElement('input');
        input.type = 'number';
        input.min = String(field.min);
        input.max = String(field.max);
        input.step = String(field.step);
        input.value = String(getPath(definition, field.path) ?? '');
        input.dataset.particleField = field.path;
        input.addEventListener('change', () => {
            const value = Number(input.value);
            if (Number.isFinite(value)) this.commitField(field.path, value);
        });
        label.appendChild(input);
        return label;
    }

    flushPendingEdits() {
        if (this.el.contains(document.activeElement)) document.activeElement.blur();
    }

    setEnabled(enabled) {
        this.enabled = enabled;
        this.el.querySelectorAll('button, input, select').forEach((control) => { control.disabled = !enabled; });
    }
}
