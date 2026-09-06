// EyePerformancePanel — a small structured authoring surface for the
// optional semantic layer above the existing Mechanical Eye Motion clips.
// It edits only JSON-safe rules; EyePerformanceSystem owns evaluation and
// PresentationSystem/Motion own expression.

import { listMotionClips } from '../../motion/MotionClipRegistry.js?v=production-authoring-1';
import {
    EYE_PERFORMANCE_CHANNELS,
    createDefaultEyePerformanceDefinition,
    normalizeEyePerformanceDefinition,
    validateEyePerformanceDefinition,
} from '../../eye/EyePerformanceDefinition.js?v=eye-semantic-v0-2';
import { SetEyePerformanceDefinitionCommand } from '../commands.js?v=eye-semantic-v0-2';

const TARGET_FOR_CHANNEL = Object.freeze({
    look: 'mechanical-eye-focus',
    blink: 'mechanical-eye-aperture',
    pupil: 'mechanical-eye-pupil',
});

export class EyePerformancePanel {
    constructor(hostElement, options) {
        this.options = options;
        this.enabled = true;
        this.selectedEntity = null;
        this._activeStatePreviews = new Set();
        this.el = document.createElement('div');
        this.el.className = 'cyclops-map-palette__section cyclops-map-particle-panel cyclops-map-eye-panel';
        hostElement.appendChild(this.el);
        this.render();
    }

    _world() { return this.options.getWorld?.() ?? null; }
    _definition() { return this._world()?.eyePerformanceDefinition ?? null; }
    _runtime() { return this.options.isPlaying?.() ? this.options.getPlayEye?.() : this.options.getEditorEye?.(); }

    setSelection(entity) {
        const next = entity?.components?.mechanicalEye ? entity : null;
        if (this.selectedEntity?.id !== next?.id) this._clearStatePreviews();
        this.selectedEntity = next;
        this.render();
    }

    enableDefault() {
        this._commit(createDefaultEyePerformanceDefinition());
    }

    _commit(next) {
        const world = this._world();
        if (!world) return;
        this._clearStatePreviews();
        const normalized = normalizeEyePerformanceDefinition(next);
        this.options.history.execute(new SetEyePerformanceDefinitionCommand({ world, from: world.eyePerformanceDefinition, to: normalized }));
        this.options.onDefinitionChanged?.(world.eyePerformanceDefinition);
        this.options.onWorldChanged?.();
        this.render();
    }

    _edit(mutator) {
        const next = structuredClone(this._definition());
        if (!next) return;
        mutator(next);
        this._commit(next);
    }

    addPerformance() {
        this._edit((next) => {
            let n = next.performances.length + 1;
            while (next.performances.some((entry) => entry.id === `eye-performance-${n}`)) n++;
            const performanceId = `eye-performance-${n}`;
            next.performances.push({
                id: performanceId,
                label: `Eye Performance ${n}`,
                durationMs: 520,
                contributions: [{ channel: 'look', priority: 0, motionClip: 'mechanical-eye-focus-centre', targetTag: TARGET_FOR_CHANNEL.look }],
            });
            next.bindings.push({ id: `eye-binding-${n}`, input: `semantic.event.${n}`, kind: 'event', performanceId, enabled: true });
        });
    }

    addContribution(performanceIndex) {
        this._edit((next) => next.performances[performanceIndex]?.contributions.push({
            channel: 'look', priority: 0, motionClip: 'mechanical-eye-focus-centre', targetTag: TARGET_FOR_CHANNEL.look,
        }));
    }

    removeContribution(performanceIndex, contributionIndex) {
        this._edit((next) => next.performances[performanceIndex]?.contributions.splice(contributionIndex, 1));
    }

    preview(binding) {
        const runtime = this._runtime();
        if (!runtime) return null;
        let result;
        if (binding.kind === 'state') {
            const active = !this._activeStatePreviews.has(binding.id);
            if (active) this._activeStatePreviews.add(binding.id);
            else this._activeStatePreviews.delete(binding.id);
            result = runtime.setSemanticState(binding.input, active, { id: `author-preview:${binding.id}` }, { sourceKind: 'authoring-preview' });
        } else {
            result = runtime.triggerSemantic(binding.input, { id: `author-preview:${binding.id}` }, { sourceKind: 'authoring-preview' });
        }
        this.updateInspection(runtime.getInspection());
        return result;
    }

    render() {
        this.el.innerHTML = '<strong>Eye semantic performance</strong>';
        this.el.hidden = !this.selectedEntity;
        if (!this.selectedEntity) return;
        const definition = this._definition();
        if (!definition) {
            const button = this._button('Enable semantic Eye', () => this.enableDefault());
            button.dataset.eyeAction = 'enable';
            this.el.appendChild(button);
            this.el.appendChild(this._note('Optional: bind current meaning to existing Eye Motion. Legacy Scene performances remain unchanged.'));
            this._applyEnabled();
            return;
        }

        const diagnostics = validateEyePerformanceDefinition(definition);
        if (diagnostics.length) {
            const warning = this._note(diagnostics.map((entry) => entry.message).join(' '));
            warning.dataset.eyeValidation = 'errors';
            this.el.appendChild(warning);
        }

        definition.performances.forEach((performance, performanceIndex) => {
            const binding = definition.bindings.find((entry) => entry.performanceId === performance.id);
            const card = document.createElement('div');
            card.className = 'cyclops-map-eye-panel__performance';
            const title = document.createElement('strong');
            title.textContent = performance.label;
            card.appendChild(title);
            if (binding) {
                card.appendChild(this._textField('Semantic input', binding.input, (value) => this._edit((next) => { next.bindings.find((entry) => entry.id === binding.id).input = value; }), { bindingId: binding.id, field: 'input' }));
                card.appendChild(this._selectField('Lifetime', [['event', 'Event'], ['state', 'State']], binding.kind, (value) => this._edit((next) => {
                    next.bindings.find((entry) => entry.id === binding.id).kind = value;
                    if (value === 'event' && next.performances[performanceIndex].durationMs == null) next.performances[performanceIndex].durationMs = 520;
                }), { bindingId: binding.id, field: 'kind' }));
                if (binding.kind === 'event') card.appendChild(this._numberField('Duration ms', performance.durationMs ?? 520, (value) => this._edit((next) => { next.performances[performanceIndex].durationMs = value; }), { performanceId: performance.id, field: 'durationMs' }));
            }
            performance.contributions.forEach((contribution, contributionIndex) => {
                const row = document.createElement('div');
                row.className = 'cyclops-map-eye-panel__contribution';
                row.appendChild(this._selectField('Channel', EYE_PERFORMANCE_CHANNELS.map((value) => [value, value.toUpperCase()]), contribution.channel, (value) => this._edit((next) => {
                    const target = next.performances[performanceIndex].contributions[contributionIndex];
                    target.channel = value;
                    target.targetTag = TARGET_FOR_CHANNEL[value];
                }), { performanceId: performance.id, contributionIndex, field: 'channel' }));
                row.appendChild(this._selectField('Motion', listMotionClips().map((clip) => [clip.id, clip.id]), contribution.motionClip, (value) => this._edit((next) => { next.performances[performanceIndex].contributions[contributionIndex].motionClip = value; }), { performanceId: performance.id, contributionIndex, field: 'motionClip' }));
                row.appendChild(this._numberField('Priority', contribution.priority, (value) => this._edit((next) => { next.performances[performanceIndex].contributions[contributionIndex].priority = value; }), { performanceId: performance.id, contributionIndex, field: 'priority' }));
                const remove = this._button('Remove channel', () => this.removeContribution(performanceIndex, contributionIndex));
                remove.dataset.eyeAction = 'remove-channel';
                row.appendChild(remove);
                card.appendChild(row);
            });
            const add = this._button('Add channel', () => this.addContribution(performanceIndex));
            add.dataset.eyeAction = 'add-channel';
            card.appendChild(add);
            if (binding) {
                const preview = this._button(binding.kind === 'state' ? 'Preview state on/off' : 'Preview event', () => this.preview(binding));
                preview.dataset.eyePreview = binding.id;
                card.appendChild(preview);
            }
            this.el.appendChild(card);
        });

        const addPerformance = this._button('Add performance', () => this.addPerformance());
        addPerformance.dataset.eyeAction = 'add-performance';
        this.el.appendChild(addPerformance);
        this._status = this._note('No semantic Eye performance is present.');
        this._status.dataset.eyeTrace = 'summary';
        this.el.appendChild(this._status);
        this._applyEnabled();
    }

    updateInspection(inspection) {
        if (!this._status || !inspection) return;
        const active = inspection.instances.length;
        const winners = inspection.channels.filter((entry) => entry.winner);
        this._status.textContent = active === 0
            ? 'No semantic Eye performance is present.'
            : winners.map((entry) => `${entry.channel.toUpperCase()} ← ${entry.winner.performanceId} ← ${entry.winner.semanticInput} (${entry.winner.motionClip})`).join(' · ');
    }

    _note(text) {
        const node = document.createElement('p');
        node.className = 'cyclops-map-particle-panel__status';
        node.textContent = text;
        return node;
    }

    _button(text, handler) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'cyclops-map-btn';
        button.textContent = text;
        button.addEventListener('click', handler);
        return button;
    }

    _field(labelText, control) {
        const label = document.createElement('label');
        label.className = 'cyclops-map-particle-panel__field';
        label.append(labelText, control);
        return label;
    }

    _textField(label, value, onChange, data) {
        const input = document.createElement('input');
        input.type = 'text';
        input.value = value;
        Object.assign(input.dataset, { eyeField: data.field, eyeBindingId: data.bindingId });
        input.addEventListener('change', () => onChange(input.value.trim()));
        return this._field(label, input);
    }

    _numberField(label, value, onChange, data) {
        const input = document.createElement('input');
        input.type = 'number';
        input.value = String(value);
        Object.assign(input.dataset, { eyeField: data.field, eyePerformanceId: data.performanceId, eyeContributionIndex: data.contributionIndex ?? '' });
        input.addEventListener('change', () => { const next = Number(input.value); if (Number.isFinite(next)) onChange(next); });
        return this._field(label, input);
    }

    _selectField(label, options, value, onChange, data) {
        const select = document.createElement('select');
        for (const [optionValue, text] of options) {
            const option = document.createElement('option');
            option.value = optionValue;
            option.textContent = text;
            select.appendChild(option);
        }
        select.value = value;
        Object.assign(select.dataset, { eyeField: data.field, eyeBindingId: data.bindingId ?? '', eyePerformanceId: data.performanceId ?? '', eyeContributionIndex: data.contributionIndex ?? '' });
        select.addEventListener('change', () => onChange(select.value));
        return this._field(label, select);
    }

    flushPendingEdits() { if (this.el.contains(document.activeElement)) document.activeElement.blur(); }
    setEnabled(enabled) {
        if (!enabled) this._clearStatePreviews();
        this.enabled = enabled;
        this._applyEnabled();
    }
    _clearStatePreviews() {
        const runtime = this._runtime();
        const definition = this._definition();
        for (const bindingId of this._activeStatePreviews) {
            const binding = definition?.bindings.find((entry) => entry.id === bindingId && entry.kind === 'state');
            if (binding) runtime?.setSemanticState(binding.input, false, { id: `author-preview:${binding.id}` }, { sourceKind: 'authoring-preview' });
        }
        this._activeStatePreviews.clear();
    }
    _applyEnabled() {
        this.el.querySelectorAll('input, select, button').forEach((control) => { if (!control.dataset.eyePreview) control.disabled = !this.enabled; });
    }
}
