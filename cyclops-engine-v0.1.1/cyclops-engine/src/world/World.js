// World — authoritative simulation state.
//
// Owns the tile grid, all entities, and a simple timer list (used for
// things like "this tree becomes available again in 6 seconds" without
// resorting to disconnected setTimeout chains — the sim loop advances
// these timers itself, deterministically, alongside everything else).
//
// The World has no idea Canvas exists. It could be driven headlessly
// (e.g. by tests, or later by a server) with zero changes.

import { hasTag, distanceBetween } from './Entity.js';

export const TILE_SIZE = 32;

export class World {
    /**
     * @param {number} widthTiles
     * @param {number} heightTiles
     * @param {number[][]} [blockedGrid] rows of 0 (walkable) / 1 (blocked)
     */
    constructor(widthTiles, heightTiles, blockedGrid = null) {
        this.widthTiles = widthTiles;
        this.heightTiles = heightTiles;
        this.tileBlocked = blockedGrid ?? World.emptyGrid(widthTiles, heightTiles);

        /** @type {Map<string, object>} */
        this.entities = new Map();

        /** @type {{time:number, callback:Function}[]} */
        this._timers = [];
    }

    static emptyGrid(w, h) {
        return Array.from({ length: h }, () => new Array(w).fill(0));
    }

    // ---- entity lifecycle -------------------------------------------------

    spawnEntity(entity) {
        this.entities.set(entity.id, entity);
        return entity;
    }

    removeEntity(idOrEntity) {
        const id = typeof idOrEntity === 'string' ? idOrEntity : idOrEntity.id;
        return this.entities.delete(id);
    }

    getEntity(id) {
        return this.entities.get(id);
    }

    allEntities() {
        return this.entities.values();
    }

    entitiesWithTag(tag) {
        const result = [];
        for (const e of this.entities.values()) {
            if (hasTag(e, tag)) result.push(e);
        }
        return result;
    }

    entitiesWithComponent(componentName) {
        const result = [];
        for (const e of this.entities.values()) {
            if (Object.prototype.hasOwnProperty.call(e.components, componentName)) result.push(e);
        }
        return result;
    }

    /** Entities within `radius` world units of `position`, optionally excluding one entity. */
    entitiesNear(position, radius, excludeId = null) {
        const result = [];
        for (const e of this.entities.values()) {
            if (e.id === excludeId) continue;
            const dx = e.position.x - position.x;
            const dy = e.position.y - position.y;
            if (Math.sqrt(dx * dx + dy * dy) <= radius) result.push(e);
        }
        return result;
    }

    distance(entityA, entityB) {
        return distanceBetween(entityA, entityB);
    }

    // ---- tiles / collision -------------------------------------------------

    tileAt(worldX, worldY) {
        return {
            tx: Math.floor(worldX / TILE_SIZE),
            ty: Math.floor(worldY / TILE_SIZE),
        };
    }

    isTileInBounds(tx, ty) {
        return tx >= 0 && ty >= 0 && tx < this.widthTiles && ty < this.heightTiles;
    }

    isTileBlockedByTerrain(tx, ty) {
        if (!this.isTileInBounds(tx, ty)) return true;
        return this.tileBlocked[ty][tx] === 1;
    }

    /**
     * A world position is walkable if its tile isn't terrain-blocked and no
     * entity with a blocking collision component currently occupies that tile
     * (other than `ignoreEntityId`, so an actor doesn't collide with itself).
     */
    isWalkable(worldX, worldY, ignoreEntityId = null) {
        const { tx, ty } = this.tileAt(worldX, worldY);
        if (this.isTileBlockedByTerrain(tx, ty)) return false;

        for (const e of this.entities.values()) {
            if (e.id === ignoreEntityId) continue;
            const collision = e.components.collision;
            if (!collision || !collision.blocksMovement) continue;
            const et = this.tileAt(e.position.x, e.position.y);
            if (et.tx === tx && et.ty === ty) return false;
        }
        return true;
    }

    // ---- timers -------------------------------------------------------------

    /** Schedule `callback` to run after `delaySeconds` of simulated time. */
    scheduleAfter(delaySeconds, callback) {
        this._timers.push({ time: delaySeconds, callback });
    }

    _updateTimers(dt) {
        if (this._timers.length === 0) return;
        const ready = [];
        this._timers = this._timers.filter((timer) => {
            timer.time -= dt;
            if (timer.time <= 0) {
                ready.push(timer.callback);
                return false;
            }
            return true;
        });
        for (const cb of ready) cb();
    }

    /** Advance world-owned timers. Entity behaviour is driven by other systems. */
    update(dt) {
        this._updateTimers(dt);
    }
}
