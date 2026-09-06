// commands.js — the concrete undoable authoring actions Cyclops Map
// performs on the live editor World (spec section 22).
//
// Every command here is small, targeted, and mutates World the same way
// runtime code would (spawnEntity/removeEntity/entity.position/entity.state/
// world.setTileKind) — there's no separate "editor mutation API." Each one
// is created and `execute()`d through CommandHistory exactly once per
// finished user action; see EditorInput.js for where a drag or a paint
// stroke is accumulated and only turned into a command on release.

import { getEntityDefinition } from '../content/ContentRegistry.js';
import { createCompoundInstance, setAuthoredCompoundDefinitions } from '../content/CompoundRegistry.js?v=production-authoring-1';
// Cyclops Integrity (this milestone): the Scene binding authoring UI's own
// undo-worthy commands re-register the edited SceneDefinition into
// SceneRegistry as part of do()/undo() (see SetSceneDefinitionCommand below)
// — the exact same "the registry IS the live truth" discipline
// MapSerializer.buildWorldFromMapData already applies on load.
import { registerSceneDefinition } from '../scene/SceneRegistry.js';
import { setAuthoredEmitterDefinitions } from '../particles/EmitterRegistry.js?v=particle-authoring-3';
import { normalizeManaicDefinition } from '../manaic/ManaicDefinition.js';
import { normalizeEyePerformanceDefinition } from '../eye/EyePerformanceDefinition.js?v=eye-semantic-v0-2';
import { setAuthoredMotionClips } from '../motion/MotionClipRegistry.js?v=production-authoring-1';
import { normalizeMoveNetworkDefinition } from '../move-network/MoveNetworkDefinition.js?v=move-network-v1-1';

/** Places one new entity instance from a registered content definition. */
export class PlaceEntityCommand {
    constructor({ world, definitionId, id, position, params }) {
        this.world = world;
        this.definitionId = definitionId;
        this.id = id;
        this.position = position;
        this.params = params;
        this._entity = null; // built once on first do(); redo reuses the same instance
    }

    do() {
        if (!this._entity) {
            const definition = getEntityDefinition(this.definitionId);
            this._entity = definition.create(this.position, this.id, this.params);
        }
        this.world.spawnEntity(this._entity);
    }

    undo() {
        this.world.removeEntity(this.id);
    }
}

/** Places one reusable arrangement while spawning only ordinary entities. */
export class PlaceCompoundCommand {
    constructor({ world, definitionId, id, anchor }) {
        this.world = world;
        this.definitionId = definitionId;
        this.id = id;
        this.anchor = { ...anchor };
        this._created = null;
    }

    do() {
        if (!this._created) this._created = createCompoundInstance(this.definitionId, this.id, this.anchor);
        for (const entity of this._created.entities) this.world.spawnEntity(entity);
        if (!this.world.compounds.some((instance) => instance.id === this.id)) this.world.compounds.push(this._created.instance);
    }

    undo() {
        for (const entity of this._created.entities) this.world.removeEntity(entity.id);
        this.world.compounds = this.world.compounds.filter((instance) => instance.id !== this.id);
    }
}

/**
 * Promote existing ordinary entities into one author-created reusable
 * arrangement. Arrangement metadata is added; children are never replaced,
 * flattened, or re-created, so every subsystem keeps its existing owner.
 */
export class CreateAuthoredCompoundCommand {
    constructor({ world, definition, instance }) {
        this.world = world;
        this.definition = structuredClone(definition);
        this.instance = structuredClone(instance);
        this._definitionIndex = world.compoundDefinitions.length;
        this._instanceIndex = world.compounds.length;
    }

    _syncDefinitions() {
        setAuthoredCompoundDefinitions(this.world.compoundDefinitions);
    }

    do() {
        if (!this.world.compoundDefinitions.some((definition) => definition.id === this.definition.id)) {
            this.world.compoundDefinitions.splice(Math.min(this._definitionIndex, this.world.compoundDefinitions.length), 0, structuredClone(this.definition));
        }
        this._syncDefinitions();
        if (!this.world.compounds.some((instance) => instance.id === this.instance.id)) {
            this.world.compounds.splice(Math.min(this._instanceIndex, this.world.compounds.length), 0, structuredClone(this.instance));
        }
    }

    undo() {
        this.world.compounds = this.world.compounds.filter((instance) => instance.id !== this.instance.id);
        this.world.compoundDefinitions = this.world.compoundDefinitions.filter((definition) => definition.id !== this.definition.id);
        this._syncDefinitions();
    }
}

/** Removes one entity instance. Keeps the same object so undo restores it exactly, including anything edited before deletion. */
export class DeleteEntityCommand {
    constructor({ world, entityId }) {
        this.world = world;
        this.entityId = entityId;
        this._entity = null;
    }

    do() {
        this._entity = this.world.getEntity(this.entityId) ?? this._entity;
        this.world.removeEntity(this.entityId);
    }

    undo() {
        if (this._entity) this.world.spawnEntity(this._entity);
    }
}

/** Deletes/restores one arrangement and all of its still-ordinary children. */
export class DeleteCompoundCommand {
    constructor({ world, compoundId }) {
        this.world = world;
        this.compoundId = compoundId;
        this._instance = null;
        this._entities = [];
        this._index = -1;
    }

    do() {
        const index = this.world.compounds.findIndex((instance) => instance.id === this.compoundId);
        if (index >= 0) {
            this._index = index;
            this._instance = this.world.compounds[index];
            this._entities = this._instance.childIds.map((id) => this.world.getEntity(id)).filter(Boolean);
        }
        for (const entity of this._entities) this.world.removeEntity(entity.id);
        this.world.compounds = this.world.compounds.filter((instance) => instance.id !== this.compoundId);
    }

    undo() {
        if (!this._instance) return;
        for (const entity of this._entities) this.world.spawnEntity(entity);
        const index = Math.min(Math.max(this._index, 0), this.world.compounds.length);
        this.world.compounds.splice(index, 0, this._instance);
    }
}

/** Commits a finished drag (or an Inspector position edit) as one position change. */
export class MoveEntityCommand {
    constructor({ world, entityId, from, to }) {
        this.world = world;
        this.entityId = entityId;
        this.from = { x: from.x, y: from.y };
        this.to = { x: to.x, y: to.y };
    }

    do() {
        const entity = this.world.getEntity(this.entityId);
        if (entity) {
            entity.position.x = this.to.x;
            entity.position.y = this.to.y;
        }
    }

    undo() {
        const entity = this.world.getEntity(this.entityId);
        if (entity) {
            entity.position.x = this.from.x;
            entity.position.y = this.from.y;
        }
    }
}

/** One translation of an anchor and every child, committed as one command. */
export class MoveCompoundCommand {
    constructor({ world, compoundId, fromAnchor, toAnchor, fromPositions, toPositions }) {
        this.world = world;
        this.compoundId = compoundId;
        this.fromAnchor = { ...fromAnchor };
        this.toAnchor = { ...toAnchor };
        this.fromPositions = fromPositions.map((entry) => ({ id: entry.id, position: { ...entry.position } }));
        this.toPositions = toPositions.map((entry) => ({ id: entry.id, position: { ...entry.position } }));
    }

    _apply(anchor, positions) {
        const instance = this.world.compounds.find((candidate) => candidate.id === this.compoundId);
        if (instance) Object.assign(instance.anchor, anchor);
        for (const entry of positions) {
            const entity = this.world.getEntity(entry.id);
            if (entity) Object.assign(entity.position, entry.position);
        }
    }

    do() { this._apply(this.toAnchor, this.toPositions); }
    undo() { this._apply(this.fromAnchor, this.fromPositions); }
}

/** An Inspector edit to an entity's authored starting state. */
export class SetEntityStateCommand {
    constructor({ world, entityId, from, to }) {
        this.world = world;
        this.entityId = entityId;
        this.from = from;
        this.to = to;
    }

    do() {
        const entity = this.world.getEntity(this.entityId);
        if (entity) entity.state = this.to;
    }

    undo() {
        const entity = this.world.getEntity(this.entityId);
        if (entity) entity.state = this.from;
    }
}

/**
 * An Inspector edit to one Cyclops Surface instance-level property
 * (reflectivity/roughness/reflectionOpacity/distortionAmplitude/
 * imageReflection — spec sections 59/60). Writes only into the placed
 * entity's own `surface` component (an INSTANCE override — see
 * ReflectionSystem._resolveDefinition) — the shared, registered
 * SurfaceDefinition itself is never touched (spec section 8/63's
 * definition-vs-instance split).
 */
export class SetSurfacePropertyCommand {
    constructor({ world, entityId, key, from, to }) {
        this.world = world;
        this.entityId = entityId;
        this.key = key;
        this.from = from;
        this.to = to;
    }

    do() {
        const entity = this.world.getEntity(this.entityId);
        if (entity?.components.surface) entity.components.surface[this.key] = this.to;
    }

    undo() {
        const entity = this.world.getEntity(this.entityId);
        if (entity?.components.surface) entity.components.surface[this.key] = this.from;
    }
}

/**
 * A generic Inspector edit to one named component property on a placed
 * entity (Cyclops Integrity, spec section 5's duplication audit: this is
 * the same shape of operation `SetSurfacePropertyCommand` above already
 * performs for `surface`, generalized so a SECOND near-identical command
 * class isn't required every time another system gains its own small
 * Inspector section — Cyclops Light's intensity/range fields are the first
 * to reuse it). Writes only into the placed entity's own component (an
 * INSTANCE override) — never a shared, registered Definition. `component`
 * names which component object to write into (e.g. `'light'`); `key` is
 * the property on it. `SetSurfacePropertyCommand` is left exactly as it
 * was (Rule Zero: never touch already-tested, working code merely for
 * symmetry) — this is additive, not a replacement.
 */
export class SetComponentPropertyCommand {
    constructor({ world, entityId, component, key, from, to }) {
        this.world = world;
        this.entityId = entityId;
        this.component = component;
        this.key = key;
        this.from = from;
        this.to = to;
    }

    do() {
        const entity = this.world.getEntity(this.entityId);
        if (entity?.components[this.component]) entity.components[this.component][this.key] = this.to;
    }

    undo() {
        const entity = this.world.getEntity(this.entityId);
        if (entity?.components[this.component]) entity.components[this.component][this.key] = this.from;
    }
}

/**
 * Cyclops Integrity: which registered SceneDefinition (if any) this Map
 * names — an Inspector-level edit to `world.sceneId`, the same plain string
 * pointer MapSerializer already saves/reloads (see World.js's own field).
 */
export class SetWorldSceneIdCommand {
    constructor({ world, from, to }) {
        this.world = world;
        this.from = from;
        this.to = to;
    }

    do() {
        this.world.sceneId = this.to;
    }

    undo() {
        this.world.sceneId = this.from;
    }
}

/**
 * Cyclops Integrity (this milestone): the ONE undoable action behind
 * Cyclops Map's whole Scene binding authoring panel (see
 * src/map/ui/ScenePanel.js) — every field edit, add/remove response, and
 * add/remove binding the panel makes produces exactly one of these,
 * carrying a WHOLE, already-normalized SceneDefinition snapshot as `to`
 * (and the previous whole snapshot as `from`). A Scene's bindings are a
 * small, deeply-nested authored structure (bindings -> responses -> opaque
 * per-system fields) — snapshotting the whole document per finished edit is
 * the same "one committed command per finished user action" discipline
 * every other command in this file already follows (see this file's own
 * header), just applied to a structure too nested to cleanly decompose into
 * per-field commands the way position/state/a single component property
 * already are above.
 *
 * `pristine` is the SceneDefinition that was actually registered in
 * SceneRegistry the FIRST time this Map's Scene panel ever touched this
 * scene id — captured once, before any edit, purely so that UNDOING the
 * very first edit (where `from` is legitimately `null`, meaning "this map
 * had no authored override yet") has something real to hand back to
 * SceneRegistry, instead of leaving the shared registry stuck on this
 * command's now-undone `to`. It is never null once a command exists.
 */
export class SetSceneDefinitionCommand {
    constructor({ world, from, to, pristine }) {
        this.world = world;
        this.from = from;
        this.to = to;
        this.pristine = pristine;
    }

    do() {
        this.world.sceneDefinition = this.to;
        registerSceneDefinition(this.to);
    }

    undo() {
        this.world.sceneDefinition = this.from;
        registerSceneDefinition(this.from ?? this.pristine);
    }
}

/**
 * One committed edit to the Map's small authored ParticleDefinition list.
 * Runtime emitter/pool state never enters either snapshot. Re-registering
 * the resulting definitions keeps the existing ParticleSystem registry as
 * the one runtime catalog; the editor does not interpret particle values.
 */
export class SetParticleDefinitionsCommand {
    constructor({ world, from, to }) {
        this.world = world;
        this.from = structuredClone(from ?? []);
        this.to = structuredClone(to ?? []);
    }

    _apply(definitions) {
        this.world.particleDefinitions = structuredClone(definitions);
        setAuthoredEmitterDefinitions(this.world.particleDefinitions);
    }

    do() { this._apply(this.to); }
    undo() { this._apply(this.from); }
}

/** One whole edit to the small Map-level Manaic rule document. */
export class SetManaicDefinitionCommand {
    constructor({ world, from, to }) {
        this.world = world;
        this.from = from ? structuredClone(from) : null;
        this.to = to ? structuredClone(to) : null;
    }

    _apply(definition) {
        this.world.manaicDefinition = normalizeManaicDefinition(definition);
    }

    do() { this._apply(this.to); }
    undo() { this._apply(this.from); }
}

/** One whole edit to the optional Map-level Eye semantic performance rules. */
export class SetEyePerformanceDefinitionCommand {
    constructor({ world, from, to }) {
        this.world = world;
        this.from = from ? structuredClone(from) : null;
        this.to = to ? structuredClone(to) : null;
    }

    _apply(definition) {
        this.world.eyePerformanceDefinition = normalizeEyePerformanceDefinition(definition);
    }

    do() { this._apply(this.to); }
    undo() { this._apply(this.from); }
}

/** One whole edit to the Map's portable Motion asset list. */
export class SetMotionClipsCommand {
    constructor({ world, from, to }) {
        this.world = world;
        this.from = structuredClone(from ?? []);
        this.to = structuredClone(to ?? []);
    }

    _apply(clips) {
        this.world.motionClips = structuredClone(clips);
        setAuthoredMotionClips(this.world.motionClips);
    }

    do() { this._apply(this.to); }
    undo() { this._apply(this.from); }
}

/** One whole edit to the Map's optional Move Network definition. */
export class SetMoveNetworkDefinitionCommand {
    constructor({ world, from, to }) {
        this.world = world;
        this.from = from ? structuredClone(from) : null;
        this.to = to ? structuredClone(to) : null;
    }

    _apply(definition) {
        this.world.moveNetworkDefinition = normalizeMoveNetworkDefinition(definition);
    }

    do() { this._apply(this.to); }
    undo() { this._apply(this.from); }
}

/**
 * One whole ground-paint drag stroke, committed as a single undoable step.
 * `cells` is a deduplicated list of { tx, ty, from, to } — `from` is
 * whatever kind was there before the stroke touched that cell, `to` is
 * whatever kind the stroke left it on (repainting the same cell twice in
 * one stroke collapses to one entry, not two) — see EditorInput.js.
 */
export class PaintStrokeCommand {
    constructor({ world, cells }) {
        this.world = world;
        this.cells = cells;
    }

    do() {
        for (const cell of this.cells) this.world.setTileKind(cell.tx, cell.ty, cell.to);
    }

    undo() {
        for (const cell of this.cells) this.world.setTileKind(cell.tx, cell.ty, cell.from);
    }
}
