// Units-mode harness and checks (engine/units.js, engine/sight.js,
// engine/agentView.js). Shared by the gate (validation/run.mjs) and
// validation/units.test.mjs. Headless: a fixed 960x600 view, the
// production camera, and clicks given as screen pixels exactly as the
// browser adapter forwards them.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resetEntityIds } from '../../src/space/geometry/entity.js';
import { ContentRegistry } from '../../src/space/geometry/content.js';
import { Engine } from '../../src/space/geometry/engine.js';
import { World } from '../../src/space/geometry/world.js';
import { Camera } from '../../src/space/geometry/rendering/camera.js';
import { buildWorldFromMapData } from '../../src/space/geometry/serializer.js';
import { screenRay } from '../../src/space/geometry/input.js';
import { UnitControls, standable, createUnitMover, UNITS_CAMERA_OFFSET } from '../../src/space/geometry/units.js';
import { worldToScreen, onScreen } from '../../src/space/geometry/sight.js';
import { describeView } from '../../src/space/geometry/agentView.js';
import { registerGameContent, createPlayer, makeSurfaceRegistry } from '../../src/space/geometry/content/content.js';
import { registerGameInteractions } from '../../src/space/geometry/content/interactions.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const UNITS_ROOM = JSON.parse(readFileSync(join(ROOT, 'src', 'space', 'geometry', 'rooms', 'room-units.json'), 'utf8'));
export const RECT = { left: 0, top: 0, width: 960, height: 600 };

export function freshUnits(doc = UNITS_ROOM) {
    resetEntityIds();
    const reg = new ContentRegistry(); registerGameContent(reg);
    const { world } = buildWorldFromMapData(JSON.parse(JSON.stringify(doc)), { entities: reg, surfaces: makeSurfaceRegistry() }, createPlayer);
    const engine = new Engine(world); registerGameInteractions(engine.interactionSystem);
    const camera = new Camera({ smoothing: 0, offset: UNITS_CAMERA_OFFSET }); camera.setViewport(RECT.width, RECT.height);
    const controls = new UnitControls({ world, engine, camera, getRect: () => RECT });
    const ctx = { world, engine, camera, controls, clipTicks: 0 };
    ctx.frame = () => camera.follow(controls.focus);
    ctx.tick = (n = 1) => {
        for (let i = 0; i < n; i++) {
            controls.update(1 / 60); engine.update(1 / 60); ctx.frame();
            for (const u of controls.units()) if (!world.isPoseFree(u, u.transform.position)) ctx.clipTicks++;
        }
    };
    ctx.settle = (max = 900) => {
        for (let i = 0; i < max; i++) {
            ctx.tick();
            if (controls.units().every((u) => !u.components.movement?.target)) return i;
        }
        return max;
    };
    ctx.pixelOf = (p) => { ctx.frame(); return worldToScreen(camera, controls.focus, RECT, p); };
    ctx.unitPixel = (id) => ctx.controls.visibleUnits().find((v) => v.unit.id === id)?.at ?? null;
    ctx.clickPx = (px, opts) => { ctx.frame(); controls.pointerDown(px.x, px.y, opts); controls.pointerUp(px.x, px.y, opts); };
    ctx.clickWorld = (p, opts) => ctx.clickPx(ctx.pixelOf({ x: p.x, y: p.y ?? 0, z: p.z }), opts);
    ctx.place = (id, x, z) => {
        const u = world.getEntity(id);
        const s = world.resolveSupport(x, z, 0.01);
        u.transform.position = { x, y: (s ? s.topY : 0) + World.entityHalfHeight(u), z };
    };
    ctx.frame();
    return ctx;
}

const ids = (c) => c.controls.selection.slice().sort();
const fmt = (v) => JSON.stringify(v);

/** Each check returns { ok, extra }. Names read as the law they pin. */
export const UNIT_CHECKS = {
    'sight: a seen pixel and the click ray through it agree (worldToScreen inverts screenRay)'() {
        const c = freshUnits();
        let worst = 0;
        for (const p of [{ x: 0, y: 0, z: -2 }, { x: 3, y: 0.5, z: 1 }, { x: -4, y: 1.2, z: -6 }]) {
            const px = c.pixelOf(p);
            const ray = screenRay(c.camera, c.controls.focus, RECT, px.x, px.y);
            const v = { x: p.x - ray.origin.x, y: p.y - ray.origin.y, z: p.z - ray.origin.z };
            const t = v.x * ray.direction.x + v.y * ray.direction.y + v.z * ray.direction.z;
            worst = Math.max(worst, Math.hypot(v.x - ray.direction.x * t, v.y - ray.direction.y * t, v.z - ray.direction.z * t));
        }
        return { ok: worst < 1e-6, extra: `miss=${worst}` };
    },
    'select: click a unit selects only it; shift-click adds then removes; Esc clears'() {
        const c = freshUnits();
        c.clickPx(c.unitPixel('unit-3'));
        const a = ids(c);
        c.clickPx(c.unitPixel('unit-5'), { shift: true });
        const b = ids(c);
        c.clickPx(c.unitPixel('unit-3'), { shift: true });
        const d = ids(c);
        c.controls.keyDown('Escape');
        const e = ids(c);
        return {
            ok: fmt(a) === fmt(['unit-3']) && fmt(b) === fmt(['unit-3', 'unit-5']) && fmt(d) === fmt(['unit-5']) && e.length === 0,
            extra: fmt({ a, b, d, e }),
        };
    },
    'select: a box selects exactly the units seen inside it'() {
        const c = freshUnits();
        const seen = c.controls.visibleUnits();
        const xs = seen.map((v) => v.at.x).sort((p, q) => p - q);
        // Split the view between the two left-most distinct columns.
        const gap = xs.findIndex((x, i) => i > 0 && x - xs[i - 1] > 10);
        const mid = (xs[gap - 1] + xs[gap]) / 2;
        const want = seen.filter((v) => v.at.x < mid).map((v) => v.unit.id).sort();
        c.controls.pointerDown(0, 0); c.controls.pointerMove(mid, RECT.height - 1); c.controls.pointerUp(mid, RECT.height - 1);
        return { ok: want.length >= 1 && want.length < seen.length && fmt(ids(c)) === fmt(want), extra: fmt({ want, got: ids(c) }) };
    },
    'player standard: a unit hidden behind a solid cannot be seen, boxed, Ctrl+A-ed or clicked'() {
        const c = freshUnits();
        c.place('unit-6', -1, 2.6);
        c.controls.focus = { x: -1, y: 0.85, z: 1 };
        c.camera.orbit(0, -0.5);
        c.frame();
        const hiddenPx = c.pixelOf(c.world.getEntity('unit-6').transform.position);
        const listed = describeView({ world: c.world, camera: c.camera, target: c.controls.focus, rect: RECT }).units.map((u) => u.name);
        c.controls.keyDown('KeyA', { ctrl: true });
        const all = ids(c);
        c.controls.keyDown('Escape');
        c.controls.pointerDown(hiddenPx.x - 40, hiddenPx.y - 40); c.controls.pointerMove(hiddenPx.x + 40, hiddenPx.y + 40); c.controls.pointerUp(hiddenPx.x + 40, hiddenPx.y + 40);
        const boxed = ids(c);
        c.clickPx(hiddenPx);
        const clicked = ids(c);
        return {
            ok: onScreen(RECT, hiddenPx) && !listed.includes('unit-6') && !all.includes('unit-6') && !boxed.includes('unit-6') && !clicked.includes('unit-6') && all.length > 0,
            extra: fmt({ listed, all, boxed, clicked }),
        };
    },
    'player standard: a unit outside the view is not seen and Ctrl+A leaves it out'() {
        const c = freshUnits();
        // The first standable spot (on a 1 m grid) the camera cannot see.
        const u6 = c.world.getEntity('unit-6');
        let spot = null;
        for (let x = -9; x <= 9 && !spot; x++) {
            for (let z = -7; z <= 7 && !spot; z++) {
                if (standable(c.world, u6, x, z) && !onScreen(RECT, c.pixelOf({ x, y: 0.85, z }))) spot = { x, z };
            }
        }
        if (!spot) return { ok: false, extra: 'no off-screen spot' };
        c.place('unit-6', spot.x, spot.z);
        const listed = describeView({ world: c.world, camera: c.camera, target: c.controls.focus, rect: RECT }).units.map((u) => u.name);
        c.controls.keyDown('KeyA', { ctrl: true });
        const off = !onScreen(RECT, c.pixelOf(c.world.getEntity('unit-6').transform.position));
        return { ok: off && !listed.includes('unit-6') && !ids(c).includes('unit-6') && ids(c).length === 5, extra: fmt({ listed, sel: ids(c) }) };
    },
    'agent view: screen pixels and names only, never world coordinates'() {
        const c = freshUnits();
        c.controls.keyDown('KeyA', { ctrl: true });
        const v = describeView({ world: c.world, camera: c.camera, target: c.controls.focus, rect: RECT, selection: c.controls.selection });
        const unitKeys = new Set(v.units.flatMap(Object.keys));
        const sceneKeys = new Set(v.scenery.flatMap(Object.keys));
        const okKeys = [...unitKeys].every((k) => ['name', 'x', 'y', 'size', 'selected', 'moving'].includes(k))
            && [...sceneKeys].every((k) => ['name', 'x', 'y'].includes(k))
            && fmt(Object.keys(v).sort()) === fmt(['scenery', 'selected', 'selectedCount', 'units', 'view']);
        return { ok: okKeys && v.units.length === 6 && v.selectedCount === 6, extra: fmt([...unitKeys, ...sceneKeys]) };
    },
    'move: one selected unit walks exactly as a plain click-freely click would'() {
        const goal = { x: 2.5, z: -2 };
        const run = (viaControls) => {
            const c = freshUnits();
            c.frame();
            const px = c.pixelOf({ x: goal.x, y: 0, z: goal.z });
            if (viaControls) {
                c.clickPx(c.unitPixel('unit-3'));
                c.clickPx(px);
            } else {
                // The plain click path: one mover, the same ray, no controls.
                const m = createUnitMover({ world: c.world, engine: c.engine, unitId: 'unit-3' });
                m._resolveClick(screenRay(c.camera, c.controls.focus, RECT, px.x, px.y), px.x, px.y, RECT);
                c.controls._movers.set('unit-3', m);
            }
            c.settle();
            return { ...c.world.getEntity('unit-3').transform.position, clip: c.clipTicks };
        };
        const a = run(true), b = run(false);
        const d = Math.hypot(a.x - b.x, a.z - b.z);
        return { ok: d < 1e-9 && Math.hypot(a.x - goal.x, a.z - goal.z) <= 0.15 && a.clip === 0, extra: `delta=${d} end=(${a.x.toFixed(2)}, ${a.z.toFixed(2)}) clip=${a.clip}` };
    },
    "move: the nearest unit's own refusal does not refuse the group"() {
        const c = freshUnits();
        // unit-2 pressed against the north wall; a click beyond that wall
        // collapses for it, but unit-3, further back, can still walk there.
        c.place('unit-2', 0, -7.62);
        c.controls.focus = { x: 0, y: 0.85, z: -4 };
        c.frame();
        c.controls.setSelection(['unit-2', 'unit-3']);
        const before = { ...c.world.getEntity('unit-3').transform.position };
        const px = c.pixelOf({ x: 1, y: 0, z: -9.5 });
        if (!onScreen(RECT, px)) return { ok: false, extra: 'beyond-wall pixel off screen' };
        c.clickPx(px);
        const refused2 = c.controls.mover('unit-2').lastResolvedDestination === null;
        c.tick(60);
        const after = c.world.getEntity('unit-3').transform.position;
        return { ok: refused2 && c.controls.lastClick === 'moved' && Math.hypot(after.x - before.x, after.z - before.z) > 0.5, extra: `refused2=${refused2} last=${c.controls.lastClick}` };
    },
    'move: a selection whose units are gone moves nobody and does not throw'() {
        const c = freshUnits();
        c.controls.selection = ['gone-unit'];
        c.clickWorld({ x: 2, z: -2 });
        return { ok: c.controls.lastClick === 'nothing', extra: c.controls.lastClick };
    },
    'move: a group spreads into separate formation slots around the click, no clip'() {
        const c = freshUnits();
        c.controls.keyDown('KeyA', { ctrl: true });
        const goal = { x: 1, z: -1 };
        c.clickWorld(goal);
        c.settle();
        const ps = c.controls.units().map((u) => u.transform.position);
        let minSep = Infinity, far = 0;
        for (let i = 0; i < ps.length; i++) {
            far = Math.max(far, Math.hypot(ps[i].x - goal.x, ps[i].z - goal.z));
            for (let j = i + 1; j < ps.length; j++) minSep = Math.min(minSep, Math.hypot(ps[i].x - ps[j].x, ps[i].z - ps[j].z));
        }
        return { ok: c.clipTicks === 0 && minSep >= 0.8 && far <= 2.2, extra: `minSep=${minSep.toFixed(2)} far=${far.toFixed(2)} clip=${c.clipTicks}` };
    },
    'move: a group sent past the angled ledge shuffles round it, no clip'() {
        const c = freshUnits();
        c.controls.focus = { x: -4, y: 0.85, z: -2 };
        for (const [k, id] of ['unit-2', 'unit-3', 'unit-4'].entries()) c.place(id, -6 + k, -4);
        c.frame();
        c.clickPx(c.unitPixel('unit-2')); c.clickPx(c.unitPixel('unit-3'), { shift: true }); c.clickPx(c.unitPixel('unit-4'), { shift: true });
        const goal = { x: -3.5, z: 1.5 };
        const okGoal = standable(c.world, c.world.getEntity('unit-2'), goal.x, goal.z);
        c.clickWorld(goal);
        c.settle(1500);
        const far = Math.max(...['unit-2', 'unit-3', 'unit-4'].map((id) => { const p = c.world.getEntity(id).transform.position; return Math.hypot(p.x - goal.x, p.z - goal.z); }));
        return { ok: okGoal && ids(c).length === 3 && c.clipTicks === 0 && far <= 1.6, extra: `far=${far.toFixed(2)} clip=${c.clipTicks}` };
    },
    'move: clicking the ground with nothing selected moves nobody'() {
        const c = freshUnits();
        const before = c.controls.units().map((u) => ({ ...u.transform.position }));
        c.clickWorld({ x: 2, z: -2 });
        c.tick(120);
        const moved = c.controls.units().some((u, i) => Math.hypot(u.transform.position.x - before[i].x, u.transform.position.z - before[i].z) > 1e-9);
        return { ok: !moved && c.controls.lastClick === 'nothing', extra: c.controls.lastClick };
    },
    'commands: H stops the selected units where they are'() {
        const c = freshUnits();
        c.controls.keyDown('KeyA', { ctrl: true });
        c.clickWorld({ x: 1, z: 2 });
        c.tick(40);
        c.controls.keyDown('KeyH');
        c.tick(2);
        const at = c.controls.units().map((u) => ({ ...u.transform.position }));
        c.tick(120);
        const still = c.controls.units().every((u, i) => Math.hypot(u.transform.position.x - at[i].x, u.transform.position.z - at[i].z) < 1e-9);
        return { ok: still && c.controls.units().every((u) => !u.components.movement?.target), extra: '' };
    },
    'commands: Shift+digit stores a group, the digit recalls it'() {
        const c = freshUnits();
        c.clickPx(c.unitPixel('unit-2')); c.clickPx(c.unitPixel('unit-4'), { shift: true });
        c.controls.keyDown('Digit2', { shift: true });
        c.controls.keyDown('Escape');
        c.controls.keyDown('Digit2');
        const got = ids(c);
        c.controls.keyDown('Digit7');
        return { ok: fmt(got) === fmt(['unit-2', 'unit-4']) && fmt(ids(c)) === fmt(got), extra: fmt(got) };
    },
    'view: held W pans screen-up and the view stays over the room'() {
        const c = freshUnits();
        const z0 = c.controls.focus.z;
        c.controls.keyDown('KeyW'); c.tick(20);
        const z1 = c.controls.focus.z;
        c.tick(600); c.controls.keyUp('KeyW');
        const zEnd = c.controls.focus.z;
        const minZ = Math.min(...c.world.space.footprint.map(([, z]) => z));
        return { ok: z1 < z0 - 2 && Math.abs(zEnd - minZ) < 1e-9, extra: `z0=${z0} z1=${z1.toFixed(2)} end=${zEnd}` };
    },
    'view: zoom stays within its limits'() {
        const c = freshUnits();
        for (let i = 0; i < 40; i++) c.camera.zoom(1.1);
        const out = c.camera.orbitDist;
        for (let i = 0; i < 80; i++) c.camera.zoom(1 / 1.1);
        const inn = c.camera.orbitDist;
        c.camera.zoom(NaN); c.camera.zoom(-2);
        return { ok: out === 22 && inn === 4 && c.camera.orbitDist === 4, extra: `out=${out} in=${inn}` };
    },
};
