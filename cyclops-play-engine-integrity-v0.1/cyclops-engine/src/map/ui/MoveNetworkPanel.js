// Choreography Web v1 — a deliberately small form/list over one authored
// Move Network. It edits relationships only; Scene events and Motion clips
// remain separately authored and authoritative.

import {
    MOVE_COMPATIBILITIES,
    MOVE_PHASES,
    MOVE_KINDS,
    normalizeMoveNetworkDefinition,
} from '../../move-network/MoveNetworkDefinition.js?v=move-network-v1-1';
import { SetMoveNetworkDefinitionCommand } from '../commands.js?v=move-network-v1-1';

const option = (value, label = value) => {
    const el = document.createElement('option');
    el.value = value;
    el.textContent = label;
    return el;
};

const button = (label, action, className = 'cyclops-map-btn') => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = className;
    el.textContent = label;
    el.addEventListener('click', action);
    return el;
};

export class MoveNetworkPanel {
    constructor(hostElement, options) {
        this.el = hostElement;
        this.el.className = 'cyclops-map-move-network-panel';
        this.options = options;
        this._editingEnabled = true;
        this._selectedMoveId = null;
        this._selectedEntityId = null;
        this._showMoveDraft = false;
        this._lastResult = null;
        this._inspectionKey = '';
        this.render();
    }

    flushPendingEdits() {
        if (this.el.contains(document.activeElement)) document.activeElement.blur();
    }

    setEnabled(enabled) {
        this._editingEnabled = enabled;
        this._applyEnabledState();
    }

    setSelection(entity) {
        this._selectedEntityId = entity?.id ?? null;
        this.render();
    }

    updateInspection() {
        if (!this.options.isPlaying()) return;
        const inspection = this.options.getPlayMoveNetwork()?.getInspection() ?? null;
        const key = inspection
            ? `${inspection.currentMoveId}|${inspection.currentPhase}|${inspection.route?.nextIndex ?? '-'}|${inspection.recent.at(-1)?.type ?? '-'}`
            : 'none';
        if (key !== this._inspectionKey) {
            this._inspectionKey = key;
            this.render();
        }
    }

    render() {
        this.el.innerHTML = '';
        const world = this.options.getWorld();
        if (!world) return;
        const definition = normalizeMoveNetworkDefinition(world.moveNetworkDefinition);

        const heading = document.createElement('h3');
        heading.textContent = 'Move Network · Choreography Web';
        this.el.appendChild(heading);

        const law = document.createElement('p');
        law.className = 'cyclops-map-move-network-panel__hint';
        law.textContent = 'Links expose what may be requested next. They never choose or autoplay a move.';
        this.el.appendChild(law);

        if (!definition) {
            const empty = document.createElement('p');
            empty.className = 'cyclops-map-move-network-panel__empty';
            empty.textContent = 'No authored Move Network in this Map.';
            this.el.appendChild(empty);
            const create = button('Create Move Network', () => {
                const compoundId = this._selectedCompoundId(world) ?? world.compounds[0]?.id ?? '';
                this._commit(world, {
                    id: 'move-network-1',
                    label: 'Move Network',
                    subject: { compoundId },
                    initialMoveId: null,
                    moves: [],
                    links: [],
                });
            });
            create.dataset.moveNetworkAction = 'create';
            create.dataset.moveEdit = 'true';
            this.el.appendChild(create);
            this._applyEnabledState();
            return;
        }

        this.el.appendChild(this._identity(world, definition));
        this.el.appendChild(this._selectionNote(world, definition));
        if (this.options.isPlaying()) this.el.appendChild(this._playView(definition));
        else this.el.appendChild(this._editView(world, definition));
        this._applyEnabledState();
    }

    _identity(world, definition) {
        const row = this._row();
        const labelInput = document.createElement('input');
        labelInput.type = 'text';
        labelInput.value = definition.label;
        labelInput.dataset.moveNetworkLabel = 'true';
        labelInput.dataset.moveEdit = 'true';
        labelInput.addEventListener('change', () => {
            const next = structuredClone(definition);
            next.label = labelInput.value.trim() || definition.label;
            this._commit(world, next);
        });
        row.append(this._label('Network'), labelInput);

        const subject = document.createElement('select');
        subject.dataset.moveNetworkSubject = 'true';
        subject.dataset.moveEdit = 'true';
        for (const compound of world.compounds) subject.appendChild(option(compound.id));
        subject.value = definition.subject.compoundId;
        subject.addEventListener('change', () => {
            const next = structuredClone(definition);
            next.subject.compoundId = subject.value;
            this._commit(world, next);
        });
        row.append(this._label('Subject'), subject);
        return row;
    }

    _selectionNote(world, definition) {
        const note = document.createElement('p');
        note.className = 'cyclops-map-move-network-panel__selection';
        const compound = world.compounds.find((entry) => entry.id === definition.subject.compoundId);
        if (this._selectedEntityId && compound?.childIds.includes(this._selectedEntityId)) {
            note.textContent = `Character-as-editor: ${this._selectedEntityId} is a part of ${compound.id}.`;
            note.dataset.moveNetworkSelection = this._selectedEntityId;
        } else {
            note.textContent = `Subject: ${definition.subject.compoundId || '(unassigned)'} · select one of its parts to inspect authoring context.`;
        }
        return note;
    }

    _editView(world, definition) {
        const wrap = document.createElement('div');
        if (definition.moves.length === 0) {
            const empty = document.createElement('p');
            empty.className = 'cyclops-map-move-network-panel__empty';
            empty.textContent = 'Add the first Move. A Move references a Scene event and a Motion phase source.';
            wrap.appendChild(empty);
        }

        if (!definition.moves.some((move) => move.id === this._selectedMoveId)) {
            this._selectedMoveId = definition.initialMoveId ?? definition.moves[0]?.id ?? null;
        }

        const chooseRow = this._row();
        const choose = document.createElement('select');
        choose.dataset.moveNetworkMoveSelect = 'true';
        choose.dataset.moveEdit = 'true';
        for (const move of definition.moves) choose.appendChild(option(move.id, move.label));
        choose.value = this._selectedMoveId ?? '';
        choose.addEventListener('change', () => { this._selectedMoveId = choose.value; this.render(); });
        chooseRow.append(this._label('Move'), choose);
        const add = button('+ Add Move', () => { this._showMoveDraft = !this._showMoveDraft; this.render(); });
        add.dataset.moveNetworkAction = 'add-move';
        add.dataset.moveEdit = 'true';
        chooseRow.appendChild(add);
        wrap.appendChild(chooseRow);

        if (this._showMoveDraft) wrap.appendChild(this._moveDraft(world, definition));

        const initialRow = this._row();
        const initial = document.createElement('select');
        initial.dataset.moveNetworkInitial = 'true';
        initial.dataset.moveEdit = 'true';
        for (const move of definition.moves) initial.appendChild(option(move.id, move.label));
        initial.value = definition.initialMoveId ?? '';
        initial.addEventListener('change', () => {
            const next = structuredClone(definition);
            next.initialMoveId = initial.value;
            this._commit(world, next);
        });
        initialRow.append(this._label('Initial'), initial);
        if (definition.moves.length > 0) wrap.appendChild(initialRow);

        const move = definition.moves.find((candidate) => candidate.id === this._selectedMoveId);
        if (move) {
            wrap.appendChild(this._moveEditor(world, definition, move));
            wrap.appendChild(this._linksEditor(world, definition, move));
        }
        wrap.appendChild(this._routesEditor(world, definition));
        return wrap;
    }

    _moveDraft(world, definition) {
        const box = document.createElement('section');
        box.className = 'cyclops-map-move-network-panel__box';
        const id = document.createElement('input');
        id.type = 'text';
        id.placeholder = 'move-id';
        id.dataset.moveDraftId = 'true';
        id.dataset.moveEdit = 'true';
        const name = document.createElement('input');
        name.type = 'text';
        name.placeholder = 'Move name';
        name.dataset.moveDraftLabel = 'true';
        name.dataset.moveEdit = 'true';
        const create = button('Create Move', () => {
            const moveId = id.value.trim();
            if (!moveId || definition.moves.some((move) => move.id === moveId)) return;
            const event = world.sceneDefinition?.bindings?.[0]?.event ?? '';
            const entityId = this._selectedEntityId ?? this._subjectEntityIds(world, definition)[0] ?? '';
            const motionClipId = world.motionClips[0]?.id ?? '';
            const next = structuredClone(definition);
            next.moves.push({
                id: moveId,
                label: name.value.trim() || moveId,
                kind: 'bounded',
                performance: { sceneEvent: event },
                entry: 'unspecified',
                exit: 'unspecified',
                phaseSource: { entityId, slot: 'transient', motionClipId },
                phaseWindow: { entryEnd: 0.18, exitStart: 0.82 },
            });
            if (!next.initialMoveId) next.initialMoveId = moveId;
            this._selectedMoveId = moveId;
            this._showMoveDraft = false;
            this._commit(world, next);
        });
        create.dataset.moveNetworkAction = 'create-move';
        create.dataset.moveEdit = 'true';
        box.append(id, name, create);
        return box;
    }

    _moveEditor(world, definition, move) {
        const box = document.createElement('section');
        box.className = 'cyclops-map-move-network-panel__box';
        const title = document.createElement('strong');
        title.textContent = `${move.label} · ${move.kind}`;
        box.appendChild(title);

        box.appendChild(this._textEdit('Name', move.label, 'move-name', (value) => {
            this._editMove(world, definition, move.id, (next) => { next.label = value || move.id; });
        }));
        box.appendChild(this._selectEdit('Scene event', move.performance.sceneEvent,
            (world.sceneDefinition?.bindings ?? []).map((binding) => [binding.event, binding.event]),
            'move-event', (value) => {
                this._editMove(world, definition, move.id, (next) => { next.performance.sceneEvent = value; });
            }));
        box.appendChild(this._selectEdit('Kind', move.kind, MOVE_KINDS.map((value) => [value, value]),
            'move-kind', (value) => {
                this._editMove(world, definition, move.id, (next) => { next.kind = value; });
            }));
        box.appendChild(this._textEdit('Entry', move.entry, 'move-entry', (value) => {
            this._editMove(world, definition, move.id, (next) => { next.entry = value || 'unspecified'; });
        }));
        box.appendChild(this._textEdit('Exit', move.exit, 'move-exit', (value) => {
            this._editMove(world, definition, move.id, (next) => { next.exit = value || 'unspecified'; });
        }));
        box.appendChild(this._selectEdit('Phase entity', move.phaseSource.entityId,
            this._subjectEntityIds(world, definition).map((id) => [id, id]), 'move-phase-entity', (value) => {
                this._editMove(world, definition, move.id, (next) => { next.phaseSource.entityId = value; });
            }));
        box.appendChild(this._selectEdit('Motion clip', move.phaseSource.motionClipId,
            world.motionClips.map((clip) => [clip.id, clip.id]), 'move-phase-clip', (value) => {
                this._editMove(world, definition, move.id, (next) => { next.phaseSource.motionClipId = value; });
            }));

        const remove = button('Delete Move', () => {
            const next = structuredClone(definition);
            next.moves = next.moves.filter((candidate) => candidate.id !== move.id);
            next.links = next.links.filter((link) => link.from !== move.id && link.to !== move.id);
            next.routes = (next.routes ?? []).map((route) => ({
                ...route,
                moveIds: route.moveIds.filter((moveId) => moveId !== move.id),
            })).filter((route) => route.moveIds.length > 0);
            if (next.initialMoveId === move.id) next.initialMoveId = next.moves[0]?.id ?? null;
            this._selectedMoveId = next.initialMoveId;
            this._commit(world, next);
        });
        remove.dataset.moveNetworkAction = 'delete-move';
        remove.dataset.moveEdit = 'true';
        box.appendChild(remove);
        return box;
    }

    _linksEditor(world, definition, move) {
        const box = document.createElement('section');
        box.className = 'cyclops-map-move-network-panel__box';
        const title = document.createElement('strong');
        title.textContent = `Available after ${move.label}`;
        box.appendChild(title);

        for (const link of definition.links.filter((candidate) => candidate.from === move.id)) {
            const row = document.createElement('div');
            row.className = 'cyclops-map-move-network-panel__link';
            row.dataset.moveLink = `${link.from}:${link.to}`;
            const destination = definition.moves.find((candidate) => candidate.id === link.to);
            const name = document.createElement('span');
            name.className = 'cyclops-map-move-network-panel__destination';
            name.textContent = `→ ${destination?.label ?? link.to}`;
            row.appendChild(name);

            const base = this._qualitySelect(link.compatibility, false);
            base.dataset.moveLinkQuality = 'base';
            base.dataset.moveEdit = 'true';
            base.title = 'default compatibility';
            base.addEventListener('change', () => {
                this._editLink(world, definition, link.from, link.to, (next) => { next.compatibility = base.value; });
            });
            row.appendChild(base);

            for (const phase of MOVE_PHASES) {
                const phaseWrap = document.createElement('label');
                phaseWrap.className = 'cyclops-map-move-network-panel__phase';
                phaseWrap.textContent = phase[0].toUpperCase();
                const phaseSelect = this._qualitySelect(link.phaseCompatibility?.[phase] ?? '', true);
                phaseSelect.dataset.moveLinkPhase = phase;
                phaseSelect.dataset.moveEdit = 'true';
                phaseSelect.title = `${phase} override`;
                phaseSelect.addEventListener('change', () => {
                    this._editLink(world, definition, link.from, link.to, (next) => {
                        next.phaseCompatibility = next.phaseCompatibility ?? {};
                        if (phaseSelect.value) next.phaseCompatibility[phase] = phaseSelect.value;
                        else delete next.phaseCompatibility[phase];
                        if (Object.keys(next.phaseCompatibility).length === 0) delete next.phaseCompatibility;
                    });
                });
                phaseWrap.appendChild(phaseSelect);
                row.appendChild(phaseWrap);
            }

            const remove = button('Remove', () => {
                const next = structuredClone(definition);
                next.links = next.links.filter((candidate) => !(candidate.from === link.from && candidate.to === link.to));
                this._commit(world, next);
            });
            remove.dataset.moveLinkRemove = link.to;
            remove.dataset.moveEdit = 'true';
            row.appendChild(remove);
            box.appendChild(row);
        }

        const addRow = this._row();
        const target = document.createElement('select');
        target.dataset.moveLinkTarget = 'true';
        target.dataset.moveEdit = 'true';
        const linkedIds = new Set(definition.links.filter((link) => link.from === move.id).map((link) => link.to));
        for (const candidate of definition.moves.filter((candidate) => !linkedIds.has(candidate.id))) {
            target.appendChild(option(candidate.id, candidate.label));
        }
        const quality = this._qualitySelect('workable', false);
        quality.dataset.moveLinkNewQuality = 'true';
        quality.dataset.moveEdit = 'true';
        const add = button('Add Link', () => {
            if (!target.value) return;
            const next = structuredClone(definition);
            next.links.push({ from: move.id, to: target.value, compatibility: quality.value });
            this._commit(world, next);
        });
        add.dataset.moveNetworkAction = 'add-link';
        add.dataset.moveEdit = 'true';
        add.disabled = !target.value;
        addRow.append(target, quality, add);
        box.appendChild(addRow);
        return box;
    }

    _routesEditor(world, definition) {
        const box = document.createElement('section');
        box.className = 'cyclops-map-move-network-panel__box';
        const title = document.createElement('strong');
        title.textContent = 'Saved manual routes';
        box.appendChild(title);
        const routes = definition.routes ?? [];
        for (const route of routes) {
            const row = this._row();
            const label = document.createElement('input');
            label.type = 'text';
            label.value = route.label;
            label.dataset.moveRouteLabel = route.id;
            label.dataset.moveEdit = 'true';
            label.addEventListener('change', () => {
                const next = structuredClone(definition);
                next.routes.find((candidate) => candidate.id === route.id).label = label.value.trim() || route.id;
                this._commit(world, next);
            });
            const sequence = document.createElement('input');
            sequence.type = 'text';
            sequence.value = route.moveIds.join(' → ');
            sequence.dataset.moveRouteSequence = route.id;
            sequence.dataset.moveEdit = 'true';
            sequence.addEventListener('change', () => {
                const valid = new Set(definition.moves.map((move) => move.id));
                const moveIds = sequence.value.split(/\s*(?:→|>|,)\s*|\s+/).filter((id) => valid.has(id));
                if (moveIds.length === 0) return;
                const next = structuredClone(definition);
                next.routes.find((candidate) => candidate.id === route.id).moveIds = moveIds;
                this._commit(world, next);
            });
            const remove = button('Remove', () => {
                const next = structuredClone(definition);
                next.routes = next.routes.filter((candidate) => candidate.id !== route.id);
                this._commit(world, next);
            });
            remove.dataset.moveRouteRemove = route.id;
            remove.dataset.moveEdit = 'true';
            row.append(label, sequence, remove);
            box.appendChild(row);
        }
        const add = button('+ Add route', () => {
            const next = structuredClone(definition);
            next.routes = next.routes ?? [];
            let n = next.routes.length + 1;
            while (next.routes.some((route) => route.id === `route-${n}`)) n++;
            next.routes.push({
                id: `route-${n}`,
                label: `Route ${n}`,
                moveIds: [this._selectedMoveId ?? definition.initialMoveId].filter(Boolean),
            });
            this._commit(world, next);
        });
        add.dataset.moveNetworkAction = 'add-route';
        add.dataset.moveEdit = 'true';
        box.appendChild(add);
        return box;
    }

    _playView(definition) {
        const wrap = document.createElement('div');
        const system = this.options.getPlayMoveNetwork();
        if (!system) {
            const empty = document.createElement('p');
            empty.className = 'cyclops-map-move-network-panel__empty';
            empty.textContent = 'This Play session has no valid Move Network.';
            wrap.appendChild(empty);
            return wrap;
        }
        const inspection = system.getInspection();
        this._inspectionKey = `${inspection.currentMoveId}|${inspection.currentPhase}|${inspection.route?.nextIndex ?? '-'}|${inspection.recent.at(-1)?.type ?? '-'}`;
        const current = document.createElement('div');
        current.className = 'cyclops-map-move-network-panel__current';
        current.dataset.moveCurrent = inspection.currentMoveId ?? '';
        current.dataset.movePhase = inspection.currentPhase;
        current.textContent = `CURRENT · ${inspection.currentMoveLabel ?? '(none)'} · ${inspection.currentPhase.toUpperCase()} · entry ${inspection.entry ?? '—'} · exit ${inspection.exit ?? '—'}`;
        wrap.appendChild(current);

        const web = document.createElement('div');
        web.className = 'cyclops-map-move-network-panel__web';
        for (const outgoing of inspection.outgoing) {
            const request = button(`${outgoing.move?.label ?? outgoing.link.to} · ${outgoing.quality.toUpperCase()}`, () => {
                this._lastResult = system.requestMove(outgoing.link.to);
                this.render();
            }, `cyclops-map-btn cyclops-map-move-network-panel__request cyclops-map-move-network-panel__request--${outgoing.quality}`);
            request.dataset.moveRequest = outgoing.link.to;
            request.dataset.moveQuality = outgoing.quality;
            request.disabled = !outgoing.available;
            request.title = outgoing.available
                ? `${inspection.currentMoveId} → ${outgoing.link.to} is ${outgoing.quality}`
                : `${inspection.currentMoveId} → ${outgoing.link.to}: ${outgoing.reason}`;
            web.appendChild(request);
        }
        wrap.appendChild(web);

        if ((definition.routes ?? []).length > 0) {
            const routeRow = this._row();
            const routes = document.createElement('select');
            routes.dataset.moveRoutePreview = 'true';
            for (const route of definition.routes) routes.appendChild(option(route.id, route.label));
            const begin = button('Begin route', () => {
                this._lastResult = system.beginRoute(routes.value);
                this.render();
            });
            begin.dataset.moveRouteBegin = 'true';
            const next = button('Request next', () => {
                this._lastResult = system.requestNextRouteMove();
                this.render();
            });
            next.dataset.moveRouteNext = 'true';
            routeRow.append(routes, begin, next);
            if (inspection.route) {
                const status = document.createElement('span');
                status.dataset.moveRouteStatus = inspection.route.id;
                status.textContent = inspection.route.complete
                    ? 'route complete'
                    : `next: ${inspection.route.nextMoveId}`;
                routeRow.appendChild(status);
            }
            wrap.appendChild(routeRow);
        }

        const result = document.createElement('pre');
        result.className = 'cyclops-map-move-network-panel__result';
        result.dataset.moveNetworkResult = 'true';
        result.textContent = this._lastResult ? JSON.stringify(this._lastResult) : 'Select one authored outgoing move to traverse manually.';
        wrap.appendChild(result);
        return wrap;
    }

    _editMove(world, definition, moveId, mutate) {
        const next = structuredClone(definition);
        const move = next.moves.find((candidate) => candidate.id === moveId);
        if (!move) return;
        mutate(move);
        this._commit(world, next);
    }

    _editLink(world, definition, from, to, mutate) {
        const next = structuredClone(definition);
        const link = next.links.find((candidate) => candidate.from === from && candidate.to === to);
        if (!link) return;
        mutate(link);
        this._commit(world, next);
    }

    _commit(world, next) {
        const normalized = normalizeMoveNetworkDefinition(next);
        this.options.history.execute(new SetMoveNetworkDefinitionCommand({
            world,
            from: world.moveNetworkDefinition,
            to: normalized,
        }));
        this.options.onWorldChanged();
        this.render();
    }

    _textEdit(label, value, key, onChange) {
        const row = this._row();
        const input = document.createElement('input');
        input.type = 'text';
        input.value = value;
        input.dataset.moveEdit = 'true';
        input.setAttribute(`data-${key}`, 'true');
        input.addEventListener('change', () => onChange(input.value.trim()));
        row.append(this._label(label), input);
        return row;
    }

    _selectEdit(label, value, values, key, onChange) {
        const row = this._row();
        const select = document.createElement('select');
        select.dataset.moveEdit = 'true';
        select.setAttribute(`data-${key}`, 'true');
        for (const [id, text] of values) select.appendChild(option(id, text));
        select.value = value;
        select.addEventListener('change', () => onChange(select.value));
        row.append(this._label(label), select);
        return row;
    }

    _qualitySelect(value, allowInherit) {
        const select = document.createElement('select');
        if (allowInherit) select.appendChild(option('', 'inherit'));
        for (const quality of MOVE_COMPATIBILITIES) select.appendChild(option(quality, quality));
        select.value = value;
        return select;
    }

    _subjectEntityIds(world, definition) {
        const compound = world.compounds.find((entry) => entry.id === definition.subject.compoundId);
        return compound?.childIds.filter((id) => world.getEntity(id)) ?? [];
    }

    _selectedCompoundId(world) {
        return world.compounds.find((compound) => compound.childIds.includes(this._selectedEntityId))?.id ?? null;
    }

    _label(text) {
        const label = document.createElement('span');
        label.className = 'cyclops-map-inspector__label';
        label.textContent = text;
        return label;
    }

    _row() {
        const row = document.createElement('div');
        row.className = 'cyclops-map-move-network-panel__row';
        return row;
    }

    _applyEnabledState() {
        this.el.querySelectorAll('[data-move-edit]').forEach((control) => {
            control.disabled = !this._editingEnabled;
        });
    }
}
