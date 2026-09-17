// ScenePanel — Cyclops Integrity v0.1's ONE mandated authoring improvement:
// a real Scene binding authoring surface inside Cyclops Map.
//
// WHAT THIS IS NOT (spec's own explicit boundary): not a node graph, not
// Blueprint, not a scripting IDE, not a general-purpose event system editor.
// It is a small, structured FORM over the exact same plain data shape
// SceneDefinition.js already normalizes and SceneSystem.js already
// dispatches (`{event, cooldownMs, responses:[{system, ...}]}`) — this file
// never invents a new binding shape, a new dispatch mechanism, or a second
// way to describe a Scene. Every dropdown here is populated from a REAL
// registry (EmitterRegistry/MotionClipRegistry/AudioRegistry) or from
// SceneSystem's own exported `RESPONSE_SYSTEMS` list — never a hand-typed
// UI array that could silently drift from what the engine can actually do.
//
// ONE BIG COMMAND, NOT MANY SMALL ONES (see commands.js's
// SetSceneDefinitionCommand doc comment for why): every finished edit here
// — a field, an add, a remove — produces one whole-SceneDefinition snapshot
// command through Cyclops Map's OWN existing CommandHistory. There is no
// separate "Scene undo stack."
//
// LIVE PREVIEW: editing happens in Edit mode (Play mode disables this
// panel's inputs, the same discipline Inspector.setEnabled already
// established); PlayMode.js always rebuilds its World fresh from the
// CURRENT (possibly unsaved) editor state on every PLAY (see
// PlayMode.js#start -> serializeWorld -> buildWorldFromMapData), so a
// binding edited here is already live the very next time PLAY is pressed —
// no source edit, no manual rebuild, no page reload. The "Trigger" button
// below fires the event against the REAL, currently-running SceneSystem
// (see PlayMode.js's own `this.scene`) for instant feedback while playing.

import { getSceneDefinition, listSceneDefinitions, registerSceneDefinition } from '../../scene/SceneRegistry.js';
import { normalizeSceneDefinition } from '../../scene/SceneDefinition.js';
import { RESPONSE_SYSTEMS } from '../../scene/SceneSystem.js?v=workshop-hoist-v1-1';
import { listEmitterDefinitions } from '../../particles/EmitterRegistry.js?v=particle-authoring-3';
import { listMotionClips } from '../../motion/MotionClipRegistry.js?v=production-authoring-1';
import { listAudioTargets } from '../../audio/AudioRegistry.js';
import { SetWorldSceneIdCommand, SetSceneDefinitionCommand } from '../commands.js';

const NEW_EVENT_SENTINEL = '__new_event__';

export class ScenePanel {
    /**
     * @param {HTMLElement} hostElement
     * @param {{ getWorld():object, history:object, onWorldChanged():void,
     *           isPlaying():boolean, getPlayScene():object|null }} options
     */
    constructor(hostElement, options) {
        this.el = hostElement;
        this.el.className = 'cyclops-map-scene-panel';
        this.options = options;
        this._editingEvent = null; // which binding's event is currently open in the form
        this._newEventDraft = '';
        this._lastTriggerResult = null;
        this._editingEnabled = true;
        this.render();
    }

    /**
     * Cyclops Integrity finding (see Inspector.js's own `flushPendingEdits`
     * for the full mechanism): call this BEFORE undo/redo, for the exact
     * same reason — a focused text/number field in this panel can still
     * have a browser-native `change` pending even after a synthetic commit,
     * and an undo/redo-triggered re-render would otherwise resurrect it.
     */
    flushPendingEdits() {
        if (this.el.contains(document.activeElement)) document.activeElement.blur();
    }

    setEnabled(enabled) {
        this._editingEnabled = enabled;
        this._applyEnabledState();
    }

    _applyEnabledState() {
        this.el.querySelectorAll('input, select, button').forEach((el) => {
            // PLAY keeps the real SceneSystem's live preview available, but
            // every control that changes authored truth remains Edit-only.
            if (!el.dataset.sceneTrigger && !el.dataset.scenePreviewControl) el.disabled = !this._editingEnabled;
        });
    }

    /** Call whenever the world/selection/play-state might have changed. */
    render() {
        this.el.innerHTML = '';
        const world = this.options.getWorld();
        if (!world) return;

        const heading = document.createElement('h3');
        heading.textContent = 'Scene';
        this.el.appendChild(heading);

        this.el.appendChild(this._sceneSelectorRow(world));

        if (!world.sceneId) {
            const empty = document.createElement('p');
            empty.className = 'cyclops-map-scene-panel__empty';
            empty.textContent = 'No Scene selected for this map — pick one above to author its event bindings.';
            this.el.appendChild(empty);
            this._applyEnabledState();
            return;
        }

        const definition = this._currentDefinition(world);
        const referenceWarnings = this._mapReferenceWarnings(world, definition);
        if (referenceWarnings.length > 0) {
            this.el.appendChild(this._referenceWarningBlock(referenceWarnings));
        }
        this.el.appendChild(this._eventSelectorRow(world, definition));

        if (this._editingEvent === NEW_EVENT_SENTINEL) {
            this.el.appendChild(this._newEventRow(world, definition));
            this._applyEnabledState();
            return;
        }

        const binding = definition.bindings.find((b) => b.event === this._editingEvent);
        if (!binding) {
            this._applyEnabledState();
            return;
        }
        this.el.appendChild(this._bindingEditor(world, definition, binding));
        this._applyEnabledState();
    }

    // A Scene only names existing World entities/tags; it never creates
    // them. Surface those provenance breaks while authoring, before PLAY
    // has to fail safely and explain them through console warnings.
    _mapReferenceWarnings(world, definition) {
        const warnings = [];
        const environment = definition.environment ?? {};

        if (environment.ambientLightEntityId && !world.getEntity(environment.ambientLightEntityId)) {
            warnings.push(`Environment light “${environment.ambientLightEntityId}” is not in this map.`);
        }
        for (const entityId of environment.continuousEmitterEntityIds ?? []) {
            if (!world.getEntity(entityId)) warnings.push(`Environment emitter “${entityId}” is not in this map.`);
        }
        for (const ambient of environment.ambientAudio ?? []) {
            if (ambient.positionEntityId && !world.getEntity(ambient.positionEntityId)) {
                warnings.push(`Ambient audio “${ambient.definitionId}” position “${ambient.positionEntityId}” is not in this map.`);
            }
        }

        for (const binding of definition.bindings ?? []) {
            for (const response of binding.responses ?? []) {
                if (response.targetId && !world.getEntity(response.targetId)) {
                    warnings.push(`${binding.event}: ${response.system} target “${response.targetId}” is not in this map.`);
                }
                if (response.targetTag && world.entitiesWithTag(response.targetTag).length === 0) {
                    warnings.push(`${binding.event}: ${response.system} target tag “${response.targetTag}” matches nothing in this map.`);
                }
                if (response.positionEntity && !world.getEntity(response.positionEntity)) {
                    warnings.push(`${binding.event}: ${response.system} position “${response.positionEntity}” is not in this map.`);
                }
                if (response.carrierId && !world.getEntity(response.carrierId)) {
                    warnings.push(`${binding.event}: ${response.system} carrier “${response.carrierId}” is not in this map.`);
                }
            }
        }
        return warnings;
    }

    _referenceWarningBlock(warnings) {
        const block = document.createElement('section');
        block.className = 'cyclops-map-scene-panel__reference-warnings';

        const heading = document.createElement('strong');
        heading.textContent = `Map reference warnings (${warnings.length})`;
        block.appendChild(heading);

        const list = document.createElement('ul');
        for (const warning of warnings) {
            const item = document.createElement('li');
            item.textContent = warning;
            list.appendChild(item);
        }
        block.appendChild(list);
        return block;
    }

    // ---- scene / event selection --------------------------------------------

    _sceneSelectorRow(world) {
        const row = document.createElement('div');
        row.className = 'cyclops-map-scene-panel__row';
        const label = document.createElement('span');
        label.className = 'cyclops-map-inspector__label';
        label.textContent = 'Scene';
        row.appendChild(label);

        const select = document.createElement('select');
        const noneOpt = document.createElement('option');
        noneOpt.value = '';
        noneOpt.textContent = '(none)';
        select.appendChild(noneOpt);
        for (const def of listSceneDefinitions()) {
            const opt = document.createElement('option');
            opt.value = def.id;
            opt.textContent = `${def.label} (${def.id})`;
            select.appendChild(opt);
        }
        select.value = world.sceneId ?? '';
        select.addEventListener('change', () => {
            const to = select.value || null;
            if (to === (world.sceneId ?? null)) return;
            this.options.history.execute(new SetWorldSceneIdCommand({ world, from: world.sceneId ?? null, to }));
            this._editingEvent = null;
            this.options.onWorldChanged();
            this.render();
        });
        row.appendChild(select);
        return row;
    }

    _eventSelectorRow(world, definition) {
        const row = document.createElement('div');
        row.className = 'cyclops-map-scene-panel__row';
        const label = document.createElement('span');
        label.className = 'cyclops-map-inspector__label';
        label.textContent = 'Event';
        row.appendChild(label);

        const select = document.createElement('select');
        for (const binding of definition.bindings) {
            const opt = document.createElement('option');
            opt.value = binding.event;
            opt.textContent = binding.event;
            select.appendChild(opt);
        }
        const newOpt = document.createElement('option');
        newOpt.value = NEW_EVENT_SENTINEL;
        newOpt.textContent = '+ New event…';
        select.appendChild(newOpt);

        const editingKnownBinding = definition.bindings.some((b) => b.event === this._editingEvent);
        if (!editingKnownBinding && this._editingEvent !== NEW_EVENT_SENTINEL) {
            this._editingEvent = definition.bindings[0]?.event ?? NEW_EVENT_SENTINEL;
        }
        select.value = this._editingEvent;
        // Which binding the author is looking at is editor preview state,
        // not Scene/World truth. Keep this chooser live in PLAY so several
        // genuine events can be performed in sequence without stopping and
        // rebuilding the runtime between every beat.
        select.dataset.scenePreviewControl = 'true';
        select.addEventListener('change', () => {
            this._editingEvent = select.value;
            this._newEventDraft = '';
            this.render();
        });
        row.appendChild(select);
        return row;
    }

    _newEventRow(world, definition) {
        const wrap = document.createElement('div');

        const row = document.createElement('div');
        row.className = 'cyclops-map-scene-panel__row';
        const label = document.createElement('span');
        label.className = 'cyclops-map-inspector__label';
        label.textContent = 'New event';
        row.appendChild(label);

        // A controlled text field, not an arbitrary free-for-all: trimmed,
        // required non-empty, and refused if it collides with a binding
        // that already exists (spec: "a controlled text field for custom
        // names" — the control is this validation, not a closed vocabulary,
        // since an author must be able to name a genuinely new occurrence).
        const input = document.createElement('input');
        input.type = 'text';
        input.placeholder = 'e.g. environment.thunder';
        input.value = this._newEventDraft;
        input.addEventListener('input', () => { this._newEventDraft = input.value; });
        row.appendChild(input);

        const createBtn = document.createElement('button');
        createBtn.className = 'cyclops-map-btn';
        createBtn.textContent = 'Create';
        createBtn.addEventListener('click', () => {
            const name = this._newEventDraft.trim();
            if (!name) { window.alert('Enter an event name first.'); return; }
            if (definition.bindings.some((b) => b.event === name)) { window.alert(`"${name}" already has a binding — select it from the Event dropdown instead.`); return; }
            const next = this._clone(definition);
            next.bindings.push({ event: name, cooldownMs: 0, responses: [] });
            this._editingEvent = name;
            this._commit(world, next);
        });
        row.appendChild(createBtn);
        wrap.appendChild(row);

        const hint = document.createElement('p');
        hint.className = 'cyclops-map-scene-panel__empty';
        hint.textContent = 'A new event has no responses yet — add some below once created.';
        wrap.appendChild(hint);
        return wrap;
    }

    // ---- one binding's editor (event already chosen) -------------------------

    _bindingEditor(world, definition, binding) {
        const wrap = document.createElement('div');

        const cooldownRow = document.createElement('div');
        cooldownRow.className = 'cyclops-map-scene-panel__row';
        cooldownRow.appendChild(this._label('Cooldown (ms)'));
        const cooldownInput = document.createElement('input');
        cooldownInput.type = 'number';
        cooldownInput.min = 0;
        cooldownInput.step = 50;
        cooldownInput.value = binding.cooldownMs;
        cooldownInput.addEventListener('change', () => {
            const value = Math.max(0, parseFloat(cooldownInput.value) || 0);
            const next = this._clone(definition);
            const b = next.bindings.find((x) => x.event === binding.event);
            b.cooldownMs = value;
            this._commit(world, next);
        });
        cooldownRow.appendChild(cooldownInput);

        const deleteBindingBtn = document.createElement('button');
        deleteBindingBtn.className = 'cyclops-map-btn';
        deleteBindingBtn.textContent = 'Delete event';
        deleteBindingBtn.title = 'Remove this event binding entirely';
        deleteBindingBtn.addEventListener('click', () => {
            const next = this._clone(definition);
            next.bindings = next.bindings.filter((x) => x.event !== binding.event);
            this._editingEvent = null;
            this._commit(world, next);
        });
        cooldownRow.appendChild(deleteBindingBtn);
        wrap.appendChild(cooldownRow);

        const responsesHeading = document.createElement('strong');
        responsesHeading.textContent = `Responses (${binding.responses.length})`;
        wrap.appendChild(responsesHeading);

        binding.responses.forEach((response, index) => {
            wrap.appendChild(this._responseRow(world, definition, binding, response, index));
        });

        const addBtn = document.createElement('button');
        addBtn.className = 'cyclops-map-btn';
        addBtn.textContent = '+ Add Response';
        addBtn.addEventListener('click', () => {
            const next = this._clone(definition);
            const b = next.bindings.find((x) => x.event === binding.event);
            b.responses.push({ system: 'light', effect: 'lightning-flash', params: {} });
            this._commit(world, next);
        });
        wrap.appendChild(addBtn);

        wrap.appendChild(this._triggerSection(world, binding));
        return wrap;
    }

    _responseRow(world, definition, binding, response, index) {
        const row = document.createElement('div');
        row.className = 'cyclops-map-scene-panel__response';

        const updateResponse = (mutate) => {
            const next = this._clone(definition);
            const b = next.bindings.find((x) => x.event === binding.event);
            const r = b.responses[index];
            mutate(r);
            this._commit(world, next);
        };

        const line1 = document.createElement('div');
        line1.className = 'cyclops-map-scene-panel__row';

        const systemSelect = document.createElement('select');
        for (const sys of RESPONSE_SYSTEMS) {
            const opt = document.createElement('option');
            opt.value = sys.id;
            opt.textContent = sys.label;
            systemSelect.appendChild(opt);
        }
        systemSelect.value = response.system;
        systemSelect.addEventListener('change', () => {
            if (systemSelect.value === response.system) return; // a re-selection of the same system is a no-op, never a destructive reset
            updateResponse((r) => {
                r.system = systemSelect.value;
                // Switching systems invalidates the old system-specific
                // fields (an effect id from one registry means nothing to
                // another) — start that part clean rather than carrying
                // stale, silently-wrong fields across the switch.
                delete r.effect; delete r.motionClip; delete r.targetId; delete r.targetTag; delete r.positionEntity; delete r.carrierId;
                delete r.slot; delete r.hold; delete r.resume; delete r.pause;
                r.params = {};
            });
        });
        line1.appendChild(systemSelect);

        line1.appendChild(this._effectControl(response, updateResponse));

        const removeBtn = document.createElement('button');
        removeBtn.className = 'cyclops-map-btn';
        removeBtn.textContent = 'Remove';
        removeBtn.addEventListener('click', () => {
            const next = this._clone(definition);
            const b = next.bindings.find((x) => x.event === binding.event);
            b.responses.splice(index, 1);
            this._commit(world, next);
        });
        line1.appendChild(removeBtn);
        row.appendChild(line1);

        const line2 = document.createElement('div');
        line2.className = 'cyclops-map-scene-panel__row';
        for (const field of this._targetFields(response.system)) {
            line2.appendChild(this._smallTextField(field.label, response[field.key] ?? '', (value) => {
                updateResponse((r) => { if (value) r[field.key] = value; else delete r[field.key]; });
            }));
        }
        if (response.system === 'spatial' && response.effect === 'establish-translation-follow') {
            const carrierField = this._smallTextField('Carrier ID', response.carrierId ?? '', (value) => {
                updateResponse((r) => { if (value) r.carrierId = value; else delete r.carrierId; });
            });
            carrierField.querySelector('input').dataset.spatialCarrier = 'true';
            line2.appendChild(carrierField);
        }
        for (const field of this._paramFields(response.system)) {
            line2.appendChild(this._smallNumberField(field.label, response.params?.[field.key] ?? '', (value) => {
                updateResponse((r) => {
                    r.params = r.params ?? {};
                    if (value === null) delete r.params[field.key]; else r.params[field.key] = value;
                });
            }));
        }
        if (response.system === 'motion') {
            const slotField = document.createElement('label');
            slotField.className = 'cyclops-map-scene-panel__field';
            slotField.textContent = 'Slot: ';
            const slotSelect = document.createElement('select');
            slotSelect.dataset.motionSlot = 'true';
            for (const slot of ['transient', 'ambient']) {
                const option = document.createElement('option');
                option.value = slot;
                option.textContent = slot;
                slotSelect.appendChild(option);
            }
            slotSelect.value = response.slot ?? 'transient';
            slotSelect.addEventListener('change', () => {
                updateResponse((r) => {
                    if (slotSelect.value === 'transient') delete r.slot;
                    else r.slot = slotSelect.value;
                });
            });
            slotField.appendChild(slotSelect);
            line2.appendChild(slotField);

            const holdField = document.createElement('label');
            holdField.className = 'cyclops-map-scene-panel__field';
            holdField.textContent = 'Hold final sample: ';
            const holdInput = document.createElement('input');
            holdInput.type = 'checkbox';
            holdInput.dataset.motionHold = 'true';
            holdInput.checked = response.hold === true;
            holdInput.addEventListener('change', () => {
                updateResponse((r) => {
                    if (holdInput.checked) r.hold = true;
                    else delete r.hold;
                });
            });
            holdField.appendChild(holdInput);
            line2.appendChild(holdField);

            const resumeField = document.createElement('label');
            resumeField.className = 'cyclops-map-scene-panel__field';
            resumeField.textContent = 'Resume paused clip: ';
            const resumeInput = document.createElement('input');
            resumeInput.type = 'checkbox';
            resumeInput.dataset.motionResume = 'true';
            resumeInput.checked = response.resume === true;
            resumeInput.addEventListener('change', () => {
                updateResponse((r) => {
                    if (resumeInput.checked) r.resume = true;
                    else delete r.resume;
                });
            });
            resumeField.appendChild(resumeInput);
            line2.appendChild(resumeField);
        }
        if (response.system === 'spatial' && response.effect !== 'release-translation-follow') {
            const slotField = document.createElement('label');
            slotField.className = 'cyclops-map-scene-panel__field';
            slotField.textContent = 'Motion slot: ';
            const slotSelect = document.createElement('select');
            slotSelect.dataset.spatialSlot = 'true';
            for (const slot of ['ambient', 'transient']) {
                const option = document.createElement('option');
                option.value = slot;
                option.textContent = slot;
                slotSelect.appendChild(option);
            }
            slotSelect.value = response.slot ?? 'ambient';
            slotSelect.addEventListener('change', () => {
                updateResponse((r) => {
                    if (slotSelect.value === 'ambient') delete r.slot;
                    else r.slot = slotSelect.value;
                });
            });
            slotField.appendChild(slotSelect);
            line2.appendChild(slotField);
        }
        row.appendChild(line2);

        return row;
    }

    /** The registry-discovered "what" dropdown — never a hardcoded UI list (spec's central requirement for this panel). Shows a clear, selected "missing" option rather than silently falling back to some other real entry when the authored value doesn't match anything currently registered. */
    _effectControl(response, updateResponse) {
        const wrap = document.createElement('span');
        if (response.system === 'surface') return wrap; // Surface responses (a disturbance) have no "effect" id — target + params only

        const field = response.system === 'motion' ? 'motionClip' : 'effect';
        const current = response[field] ?? '';
        const options = this._registryOptionsFor(response.system);

        const select = document.createElement('select');
        select.dataset.sceneResponseEffect = 'true';
        for (const opt of options) {
            const el = document.createElement('option');
            el.value = opt.id;
            el.textContent = opt.label;
            select.appendChild(el);
        }
        const known = options.some((o) => o.id === current);
        if (current && !known) {
            const missing = document.createElement('option');
            missing.value = current;
            missing.textContent = `⚠ ${current} (not found)`;
            select.insertBefore(missing, select.firstChild);
        }
        select.value = current;
        select.addEventListener('change', () => {
            updateResponse((r) => {
                r[field] = select.value;
                if (response.system === 'spatial' && select.value !== 'establish-translation-follow') delete r.carrierId;
            });
        });
        wrap.appendChild(select);
        if (current && !known) {
            const warn = document.createElement('span');
            warn.className = 'cyclops-map-scene-panel__warning';
            warn.textContent = 'missing reference';
            wrap.appendChild(warn);
        }
        return wrap;
    }

    _registryOptionsFor(system) {
        switch (system) {
            case 'light':
                // Light's dispatch (_dispatchLight in SceneSystem.js) only
                // ever recognizes ONE effect id in v0.1 — no LightEffect
                // registry exists to discover more from, so this genuinely
                // IS the complete list (not a stand-in hardcode).
                return [{ id: 'lightning-flash', label: 'Lightning flash' }];
            case 'particles':
                return listEmitterDefinitions().map((d) => ({ id: d.id, label: d.label ?? d.id }));
            case 'motion':
                return listMotionClips().map((c) => ({ id: c.id, label: c.label ?? c.id }));
            case 'manaic':
                return (this.options.getWorld()?.manaicDefinition?.impulseProfiles ?? [])
                    .map((profile) => ({ id: profile.id, label: `${profile.id} (${profile.kind})` }));
            case 'audio':
                return listAudioTargets().map((t) => ({ id: t.id, label: `${t.label ?? t.id} (${t.kind})` }));
            case 'spatial':
                // This is the complete deliberately-small public semantic
                // surface of SpatialCommitSystem: explicit translation,
                // the creation-earned translation + planar-orientation commit,
                // commit plus the one creation-earned temporary translation
                // relationship. No destinations, hierarchy, sockets,
                // routing, controller or physics vocabulary.
                return [
                    { id: 'commit-motion-translation', label: 'Commit presented translation' },
                    { id: 'commit-motion-spatial', label: 'Commit translation + orientation' },
                    { id: 'establish-translation-follow', label: 'Establish translation follow' },
                    { id: 'release-translation-follow', label: 'Release translation follow' },
                ];
            default:
                return [];
        }
    }

    _targetFields(system) {
        switch (system) {
            case 'motion':
            case 'surface':
            case 'spatial':
                return [{ key: 'targetId', label: 'Target ID' }, { key: 'targetTag', label: 'Target tag' }];
            case 'particles':
            case 'audio':
            case 'manaic':
                return [{ key: 'positionEntity', label: 'Position entity' }];
            default:
                return [];
        }
    }

    _paramFields(system) {
        switch (system) {
            case 'light':
                return [{ key: 'intensity', label: 'Intensity' }, { key: 'durationMs', label: 'Duration (ms)' }];
            case 'particles':
                return [{ key: 'depth', label: 'Depth' }];
            case 'surface':
                return [{ key: 'radius', label: 'Radius' }, { key: 'strength', label: 'Strength' }];
            case 'manaic':
                return [{ key: 'magnitude', label: 'Magnitude' }];
            default:
                return [];
        }
    }

    _triggerSection(world, binding) {
        const wrap = document.createElement('div');
        wrap.className = 'cyclops-map-scene-panel__trigger';

        const scene = this.options.getPlayScene?.();
        const canTrigger = this.options.isPlaying?.() && scene && scene.instance && scene.instance.definition.id === world.sceneId;

        const btn = document.createElement('button');
        btn.className = 'cyclops-map-btn';
        btn.textContent = `Trigger "${binding.event}" now`;
        btn.dataset.sceneTrigger = 'true';
        btn.disabled = !canTrigger;
        btn.addEventListener('click', () => {
            const result = scene.triggerEvent(binding.event, { intensity: 1 });
            this._lastTriggerResult = result;
            this.render();
        });
        wrap.appendChild(btn);

        if (!canTrigger) {
            const hint = document.createElement('span');
            hint.className = 'cyclops-map-scene-panel__empty';
            hint.textContent = ' (enter Play mode to preview live)';
            wrap.appendChild(hint);
        }

        if (this._lastTriggerResult) {
            const out = document.createElement('pre');
            out.className = 'cyclops-map-scene-panel__result';
            out.textContent = JSON.stringify(this._lastTriggerResult, null, 0);
            wrap.appendChild(out);
        }
        return wrap;
    }

    // ---- shared small field builders -----------------------------------------

    _label(text) {
        const label = document.createElement('span');
        label.className = 'cyclops-map-inspector__label';
        label.textContent = text;
        return label;
    }

    _smallTextField(label, value, onCommit) {
        const wrap = document.createElement('label');
        wrap.className = 'cyclops-map-scene-panel__field';
        wrap.textContent = `${label}: `;
        const input = document.createElement('input');
        input.type = 'text';
        input.value = value;
        input.addEventListener('change', () => onCommit(input.value.trim()));
        wrap.appendChild(input);
        return wrap;
    }

    _smallNumberField(label, value, onCommit) {
        const wrap = document.createElement('label');
        wrap.className = 'cyclops-map-scene-panel__field';
        wrap.textContent = `${label}: `;
        const input = document.createElement('input');
        input.type = 'number';
        input.value = value;
        input.addEventListener('change', () => {
            const raw = input.value.trim();
            onCommit(raw === '' ? null : parseFloat(raw));
        });
        wrap.appendChild(input);
        return wrap;
    }

    // ---- data plumbing ---------------------------------------------------------

    /** The definition currently being displayed/edited — this Map's own saved override if it matches the selected sceneId, otherwise a read-only clone of whatever SceneRegistry has for it (never mutated until the first real edit commits). */
    _currentDefinition(world) {
        if (world.sceneDefinition && world.sceneDefinition.id === world.sceneId) return world.sceneDefinition;
        const registered = getSceneDefinition(world.sceneId);
        return normalizeSceneDefinition(registered ?? { id: world.sceneId, bindings: [] });
    }

    _clone(definition) {
        return JSON.parse(JSON.stringify(definition));
    }

    _commit(world, newDraft) {
        const from = world.sceneDefinition && world.sceneDefinition.id === world.sceneId ? world.sceneDefinition : null;
        const to = normalizeSceneDefinition(newDraft);
        let pristine = null;
        if (from === null) {
            const registered = getSceneDefinition(to.id);
            pristine = normalizeSceneDefinition(registered ?? { id: to.id, bindings: [] });
        }
        this.options.history.execute(new SetSceneDefinitionCommand({ world, from, to, pristine }));
        this.options.onWorldChanged();
        this.render();
    }
}
