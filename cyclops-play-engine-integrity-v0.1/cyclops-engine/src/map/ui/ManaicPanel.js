// ManaicPanel — a deliberately small authoring/preview harness for the one
// earned V0 paths: world:impact or movement:committed -> spatial Impulse ->
// Particle + opted-in Light/Surface.
// It edits plain rules and calls ManaicSystem.previewImpulse; it contains no
// attenuation, particle, light, or rendering calculations.

import { listEmitterDefinitions } from '../../particles/EmitterRegistry.js?v=particle-authoring-3';
import { createImpactManaicDefinition, normalizeManaicDefinition } from '../../manaic/ManaicDefinition.js';
import { SetManaicDefinitionCommand } from '../commands.js?v=manaic-v0-1';

export class ManaicPanel {
    constructor(hostElement, { getWorld, history, onWorldChanged, onDefinitionChanged, onPreview }) {
        this.getWorld = getWorld;
        this.history = history;
        this.onWorldChanged = onWorldChanged;
        this.onDefinitionChanged = onDefinitionChanged;
        this.onPreview = onPreview;
        this.previewMagnitude = 0.6;
        this.enabled = true;
        this.el = document.createElement('div');
        this.el.className = 'cyclops-map-palette__section cyclops-map-particle-panel cyclops-map-manaic-panel';
        hostElement.appendChild(this.el);
        this.render();
    }

    _definition() { return this.getWorld()?.manaicDefinition ?? null; }

    enableImpact() {
        this._commit(createImpactManaicDefinition());
        return this._definition();
    }

    commitField(field, value) {
        const definition = structuredClone(this._definition());
        if (!definition) return false;
        if (field === 'radius') definition.impulseProfiles[0].radius = value;
        if (field === 'magnitudeScale') definition.impulseProfiles[0].magnitudeScale = value;
        if (field === 'deliveryMode') {
            definition.impulseProfiles[0].deliveryMode = value === 'propagating' ? 'propagating' : 'instant';
            if (value === 'propagating' && !Number.isFinite(definition.impulseProfiles[0].propagationSpeed)) {
                definition.impulseProfiles[0].propagationSpeed = 240;
            }
        }
        if (field === 'propagationSpeed') definition.impulseProfiles[0].propagationSpeed = value;
        if (field === 'sourceEvent') definition.bindings[0].event = value === 'movement:committed' ? value : 'world:impact';
        if (field === 'definitionId') definition.particleResponses[0].definitionId = value;
        if (field === 'speedScale') definition.particleResponses[0].speedScale = value;
        this._commit(normalizeManaicDefinition(definition));
        return true;
    }

    preview() {
        const definition = this._definition();
        if (!definition) return null;
        const result = this.onPreview({ profileId: definition.impulseProfiles[0]?.id, magnitude: this.previewMagnitude });
        if (this._status) {
            const accepted = result?.receivers?.filter((receiver) => receiver.accepted).length ?? 0;
            this._status.textContent = result ? `${result.impulse.id} · ${accepted} responses · preview only` : 'Preview could not start.';
        }
        return result;
    }

    _commit(to) {
        const world = this.getWorld();
        if (!world) return;
        this.history.execute(new SetManaicDefinitionCommand({ world, from: world.manaicDefinition, to }));
        this.onDefinitionChanged?.(world.manaicDefinition);
        this.onWorldChanged();
        this.render();
    }

    render() {
        const definition = this._definition();
        this.el.innerHTML = '<strong>Manaic V0</strong>';
        if (!definition) {
            const enable = document.createElement('button');
            enable.type = 'button';
            enable.className = 'cyclops-map-btn';
            enable.dataset.manaicAction = 'enable-impact';
            enable.textContent = 'Enable environmental orchestration';
            enable.addEventListener('click', () => this.enableImpact());
            this.el.appendChild(enable);
            const note = document.createElement('p');
            note.className = 'cyclops-map-particle-panel__status';
            note.textContent = 'Optional: real world impact → spatial Impulse.';
            this.el.appendChild(note);
            this.setEnabled(this.enabled);
            return;
        }

        const profile = definition.impulseProfiles[0];
        const response = definition.particleResponses[0];
        const sourceLabel = document.createElement('label');
        sourceLabel.className = 'cyclops-map-particle-panel__field';
        sourceLabel.textContent = 'Source event';
        const source = document.createElement('select');
        source.dataset.manaicSourceField = 'sourceEvent';
        for (const [value, label] of [['world:impact', 'World impact'], ['movement:committed', 'Direct movement commit']]) {
            const option = document.createElement('option');
            option.value = value;
            option.textContent = label;
            source.appendChild(option);
        }
        source.value = definition.bindings[0]?.event ?? 'world:impact';
        source.addEventListener('change', () => this.commitField('sourceEvent', source.value));
        sourceLabel.appendChild(source);
        this.el.appendChild(sourceLabel);
        this.el.appendChild(this._numberField('Radius', 'radius', profile?.radius ?? 180, 1, 4000, 10));
        this.el.appendChild(this._numberField('Magnitude scale', 'magnitudeScale', profile?.magnitudeScale ?? 1, 0, 8, 0.05));

        const deliveryLabel = document.createElement('label');
        deliveryLabel.className = 'cyclops-map-particle-panel__field';
        deliveryLabel.textContent = 'Delivery';
        const delivery = document.createElement('select');
        delivery.dataset.manaicPropagationField = 'deliveryMode';
        for (const [value, label] of [['instant', 'Instant'], ['propagating', 'Propagating']]) {
            const option = document.createElement('option');
            option.value = value;
            option.textContent = label;
            delivery.appendChild(option);
        }
        delivery.value = profile?.deliveryMode ?? 'instant';
        delivery.addEventListener('change', () => this.commitField('deliveryMode', delivery.value));
        deliveryLabel.appendChild(delivery);
        this.el.appendChild(deliveryLabel);
        if (profile?.deliveryMode === 'propagating') {
            const speed = this._numberField('Propagation speed', 'propagationSpeed', profile.propagationSpeed ?? 240, 1, 10000, 10);
            speed.querySelector('input').removeAttribute('data-manaic-field');
            speed.querySelector('input').dataset.manaicPropagationField = 'propagationSpeed';
            this.el.appendChild(speed);
        }

        const particleLabel = document.createElement('label');
        particleLabel.className = 'cyclops-map-particle-panel__field';
        particleLabel.textContent = 'Particle response';
        const particle = document.createElement('select');
        particle.dataset.manaicField = 'definitionId';
        for (const definitionEntry of listEmitterDefinitions().filter((entry) => entry.emission.mode === 'burst')) {
            const option = document.createElement('option');
            option.value = definitionEntry.id;
            option.textContent = definitionEntry.label;
            particle.appendChild(option);
        }
        particle.value = response?.definitionId ?? '';
        particle.addEventListener('change', () => this.commitField('definitionId', particle.value));
        particleLabel.appendChild(particle);
        this.el.appendChild(particleLabel);
        this.el.appendChild(this._numberField('Speed response', 'speedScale', response?.speedScale ?? 0, -1, 8, 0.05));
        this.el.appendChild(this._numberField('Preview magnitude', 'previewMagnitude', this.previewMagnitude, 0, 1, 0.05, false));

        const preview = document.createElement('button');
        preview.type = 'button';
        preview.className = 'cyclops-map-btn';
        preview.dataset.manaicAction = 'preview';
        preview.textContent = 'Preview at selection / view centre';
        preview.addEventListener('click', () => this.preview());
        this.el.appendChild(preview);
        this._status = document.createElement('p');
        this._status.className = 'cyclops-map-particle-panel__status';
        this._status.textContent = `${definition.bindings[0]?.event ?? 'unbound'} · authored rules saved with map`;
        this.el.appendChild(this._status);
        this.setEnabled(this.enabled);
    }

    _numberField(labelText, field, value, min, max, step, authored = true) {
        const label = document.createElement('label');
        label.className = 'cyclops-map-particle-panel__field';
        label.textContent = labelText;
        const input = document.createElement('input');
        input.type = 'number';
        input.min = String(min);
        input.max = String(max);
        input.step = String(step);
        input.value = String(value);
        input.dataset.manaicField = field;
        input.addEventListener('change', () => {
            const next = Math.max(min, Math.min(max, Number(input.value)));
            if (!Number.isFinite(next)) return;
            if (authored) this.commitField(field, next);
            else this.previewMagnitude = next;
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

    updatePropagationInspection(state) {
        if (!this._status || !state) return;
        const wave = state.active?.[0];
        if (wave) {
            this._status.textContent = `${wave.impulseId} · wave ${wave.currentRadius.toFixed(1)}/${wave.maxRadius.toFixed(1)} · ${wave.deliveredCount}/${wave.receiverCount} arrived`;
        } else {
            const definition = this._definition();
            this._status.textContent = `${definition?.bindings?.[0]?.event ?? 'unbound'} · no active wave · ${state.droppedCount ?? 0} dropped`;
        }
    }
}
