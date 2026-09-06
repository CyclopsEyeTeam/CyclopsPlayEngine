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
