// testWorld.js — the ONE small test environment for v0.1 (spec section 16).
//
// This is where content decides what the world looks like. Nothing in
// here is engine machinery: it builds a World, carves a simple layout,
// and spawns content entities into it. main.js/Engine.js don't know or
// care that "tree" or "door" exist — they only deal in Entity/Interaction/
// Action/Effect.

import { World, TILE_SIZE } from '../world/World.js';
import { createPlayer, createTree, createRock, createDoor, createChest, createGroundItem } from './entities.js?v=production-authoring-1';

const WIDTH_TILES = 20;
const HEIGHT_TILES = 15;
const DOOR_ROW = 7;
const DIVIDER_COLUMN = 10;

function tileCenter(tx, ty) {
    return { x: tx * TILE_SIZE + TILE_SIZE / 2, y: ty * TILE_SIZE + TILE_SIZE / 2 };
}

function buildLayout() {
    const grid = World.emptyGrid(WIDTH_TILES, HEIGHT_TILES);

    // Border walls.
    for (let tx = 0; tx < WIDTH_TILES; tx++) {
        grid[0][tx] = 1;
        grid[HEIGHT_TILES - 1][tx] = 1;
    }
    for (let ty = 0; ty < HEIGHT_TILES; ty++) {
        grid[ty][0] = 1;
        grid[ty][WIDTH_TILES - 1] = 1;
    }

    // A dividing wall with a single gap at DOOR_ROW — the Door entity
    // supplies the actual (togglable) collision at that gap; the terrain
    // tile there is left walkable so the door is the only thing blocking it.
    for (let ty = 1; ty < HEIGHT_TILES - 1; ty++) {
        if (ty === DOOR_ROW) continue;
        grid[ty][DIVIDER_COLUMN] = 1;
    }

    return grid;
}

export function createTestWorld() {
    const world = new World(WIDTH_TILES, HEIGHT_TILES, buildLayout());

    const player = createPlayer(tileCenter(3, DOOR_ROW));
    world.spawnEntity(player);

    world.spawnEntity(createTree(tileCenter(4, 3), 'tree-1'));
    world.spawnEntity(createTree(tileCenter(6, 11), 'tree-2'));
    world.spawnEntity(createTree(tileCenter(3, 11), 'tree-3'));

    world.spawnEntity(createRock(tileCenter(7, 4), 'rock-1'));
    world.spawnEntity(createRock(tileCenter(6, 6), 'rock-2'));

    world.spawnEntity(createGroundItem(tileCenter(2, 9), 'log', 1, 'ground-log-1'));

    world.spawnEntity(createDoor(tileCenter(DIVIDER_COLUMN, DOOR_ROW), 'door-1'));
    world.spawnEntity(createChest(tileCenter(14, 7), 'chest-1'));

    return { world, player };
}
