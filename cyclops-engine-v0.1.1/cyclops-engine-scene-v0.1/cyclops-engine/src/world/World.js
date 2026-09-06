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

// A tiny, named catalog of ground kinds — enough for Cyclops Map's one
// ground-painting tool (spec section 5) without building a real tileset
// system. `blocks` is the single source of truth for whether a kind
// obstructs movement; `tileBlocked` (below) is always DERIVED from it, so
// there is never a "kind says grass but blocked says wall" desync to reason
// about. Adding a fifth kind later means adding one more entry here, not
// touching World/MovementSystem/CanvasRenderer.
export const TILE_KINDS = {
    grass: { id: 'grass', label: 'Grass', blocks: false, color: '#2b3a2e' },
    stone: { id: 'stone', label: 'Stone', blocks: false, color: '#55564f' },
    water: { id: 'water', label: 'Water', blocks: true, color: '#25405c' },
    wall: { id: 'wall', label: 'Wall', blocks: true, color: '#33393f' },
};

export const DEFAULT_TILE_KIND = 'grass';

export class World {
    /**
     * @param {number} widthTiles
     * @param {number} heightTiles
     * @param {number[][]} [blockedGrid] rows of 0 (walkable) / 1 (blocked) —
     *   legacy/simple form, still supported so existing content (testWorld.js)
     *   doesn't need to change. When `tileKinds` isn't given, kinds are
     *   derived from this grid (0 -> 'grass', 1 -> 'wall').
     * @param {string[][]} [tileKinds] rows of TILE_KINDS ids — the richer
     *   form Cyclops Map authors and saves. When given, `tileBlocked` is
     *   derived FROM this instead of `blockedGrid`.
     */
    constructor(widthTiles, heightTiles, blockedGrid = null, tileKinds = null) {
        this.widthTiles = widthTiles;
        this.heightTiles = heightTiles;

        if (tileKinds) {
            this.tileKinds = tileKinds;
            this.tileBlocked = tileKinds.map((row) => row.map((kind) => (TILE_KINDS[kind]?.blocks ? 1 : 0)));
        } else {
            this.tileBlocked = blockedGrid ?? World.emptyGrid(widthTiles, heightTiles);
            this.tileKinds = this.tileBlocked.map((row) => row.map((v) => (v === 1 ? 'wall' : DEFAULT_TILE_KIND)));
        }

        /** @type {Map<string, object>} */
        this.entities = new Map();

        /** @type {{time:number, callback:Function}[]} */
        this._timers = [];

        // Cyclops Scene (this milestone): an OPTIONAL, plain reference to
        // which registered SceneDefinition (if any) this World is meant to
        // run alongside — set by MapSerializer.buildWorldFromMapData when a
        // saved map names one, read by Cyclops Map's PlayMode to decide
        // whether to auto-enter a Scene on PLAY. World has no idea what a
        // "Scene" is beyond carrying this one string; it never affects
        // simulation, collision, or anything else in this file.
        this.sceneId = null;
    }

    static emptyGrid(w, h) {
        return Array.from({ length: h }, () => new Array(w).fill(0));
    }

    /** Repaint one tile's ground kind — this is the ONLY place `tileKinds`
     * and `tileBlocked` change together, so they can never drift apart. */
    setTileKind(tx, ty, kind) {
        if (!this.isTileInBounds(tx, ty) || !TILE_KINDS[kind]) return false;
        this.tileKinds[ty][tx] = kind;
        this.tileBlocked[ty][tx] = TILE_KINDS[kind].blocks ? 1 : 0;
        return true;
    }

    getTileKind(tx, ty) {
        return this.isTileInBounds(tx, ty) ? this.tileKinds[ty][tx] : null;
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
