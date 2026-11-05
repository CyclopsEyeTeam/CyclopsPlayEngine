// AgentView — the screen as a person sees it, written down. Pure.
//
// Lists only what the camera shows (engine/sight.js): units and scenery
// that project inside the view with a clear line of sight. Positions are
// screen pixels from the view's top-left — never world coordinates —
// so an agent reading this knows exactly what a player looking at the
// same frame knows, and nothing more.

import { seenAt, worldToScreen, onScreen, lineOfSightClear } from './sight.js';
import { solidMaxTop } from './geometry.js';

const round = (v) => Math.round(v);

/**
 * @param {object} o
 * @param {object} o.world
 * @param {object} o.camera
 * @param {object} o.target     the framed point (camera look-at)
 * @param {object} o.rect       view rect {left, top, width, height}
 * @param {string[]} o.selection selected unit ids
 * @param {(id: string) => string} [o.nameOf] display name for a unit id
 * @param {(entity: object) => object} [o.extra] more fields for each listed
 *        entity (units and entity scenery; not authored solids), merged under
 *        the item's own screen fields (x, y, size, selected, moving win), so
 *        it can add facts or a name but never move a pixel.
 * @returns {{ view, units, scenery, selected, selectedCount }}
 */
export function describeView({ world, camera, target, rect, selection = [], nameOf = (id) => id, extra = null }) {
    const local = (p) => ({ x: round(p.x - rect.left), y: round(p.y - rect.top) });
    const units = [];
    for (const u of world.entitiesWithComponent('actor')) {
        const at = seenAt(world, camera, target, rect, u);
        if (!at) continue;
        units.push({
            name: nameOf(u.id),
            ...(extra ? extra(u) : {}),
            ...local(at),
            size: Math.max(1, round(at.radius * 2)),
            selected: selection.includes(u.id),
            moving: !!u.components.movement?.target,
        });
    }
    const scenery = [];
    for (const s of world.authoredSolids) {
        const p = s.transform.position;
        const top = { x: p.x, y: solidMaxTop(s), z: p.z };
        const px = worldToScreen(camera, target, rect, top);
        if (!onScreen(rect, px) || !lineOfSightClear(world, camera.position, { ...top, y: top.y + 0.01 })) continue;
        scenery.push({ name: s.id, ...local(px) });
    }
    for (const e of world.allEntities()) {
        if (e.components.actor || !e.components.renderable) continue;
        const at = seenAt(world, camera, target, rect, e);
        if (at) scenery.push({ name: e.type, ...(extra ? extra(e) : {}), ...local(at) });
    }
    return {
        view: { width: round(rect.width), height: round(rect.height) },
        units,
        scenery,
        selected: units.filter((u) => u.selected).map((u) => u.name),
        // The HUD count: selected units, seen or not (a person reads it).
        selectedCount: selection.length,
    };
}
