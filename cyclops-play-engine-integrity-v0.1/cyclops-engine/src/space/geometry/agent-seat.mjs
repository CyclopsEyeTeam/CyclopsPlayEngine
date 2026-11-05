// Headless agent seat for units mode: play a room from Node with exactly
// the browser agent's verbs and limits (game/units.js window.game.agent),
// minus the DOM. The seat sees only describeView (screen pixels, names);
// it acts only by pixel clicks, drags, key presses and waiting. Time is
// simulated: wait(ms) steps the fixed 60 Hz sim, so a session is
// deterministic and runs as fast as the machine allows.
//
//     import { openSeat } from './lab/agent-seat.mjs';
//     const seat = openSeat();            // room-units by default
//     const view = seat.look();
//     seat.drag(300, 200, 700, 450);      // box select
//     seat.click(640, 120); seat.wait(5000);
//
// Run directly for a scripted demo session:  node lab/agent-seat.mjs

import { freshUnits, RECT } from '../../../validation/geometry/units.js';
import { describeView } from './agentView.js';

const name = (id) => (id === 'player' ? 'hero' : id);
// The browser agent's pace (game/units.js AGENT_MIN_GAP_MS = 150 ms):
// every action here takes at least this many 60 Hz ticks.
export const SEAT_ACTION_TICKS = Math.ceil((150 / 1000) * 60);

export function openSeat(doc) {
    const c = doc ? freshUnits(doc) : freshUnits();
    const inView = (x, y) => Number.isFinite(x) && Number.isFinite(y) && x >= 0 && y >= 0 && x < RECT.width && y < RECT.height;
    const result = (ok, reason) => (ok ? { ok: true, lastClick: c.controls.lastClick } : { ok: false, reason });
    return {
        look() {
            c.frame();
            const v = describeView({ world: c.world, camera: c.camera, target: c.controls.focus, rect: RECT, selection: c.controls.selection, nameOf: name });
            v.lastClick = c.controls.lastClick;
            return v;
        },
        click(x, y, { shift = false } = {}) {
            if (!inView(x, y)) return result(false, 'outside the view');
            c.clickPx({ x, y }, { shift });
            c.tick(SEAT_ACTION_TICKS);
            return result(true);
        },
        drag(x0, y0, x1, y1, { shift = false } = {}) {
            if (!inView(x0, y0) || !inView(x1, y1)) return result(false, 'outside the view');
            c.frame();
            c.controls.pointerDown(x0, y0, { shift });
            c.controls.pointerMove(x1, y1);
            c.controls.pointerUp(x1, y1, { shift });
            c.tick(SEAT_ACTION_TICKS);
            return result(true);
        },
        press(code, mods = {}) {
            if (typeof code !== 'string') return result(false, 'not a key code');
            c.controls.keyDown(code, mods); c.controls.keyUp(code); c.tick(SEAT_ACTION_TICKS);
            return result(true);
        },
        hold(code, ms) {
            if (typeof code !== 'string' || !(ms > 0)) return result(false, 'need a key code and a duration');
            c.controls.keyDown(code); c.tick(Math.max(SEAT_ACTION_TICKS, Math.round((Math.min(ms, 3000) / 1000) * 60))); c.controls.keyUp(code);
            return result(true);
        },
        wait(ms) {
            c.tick(Math.round((Math.min(Math.max(0, ms), 10000) / 1000) * 60));
            return result(true);
        },
        /** Referee only (never shown to the player): clip ticks so far. */
        referee() { return { clipTicks: c.clipTicks }; },
    };
}

if (import.meta.url === `file://${process.argv[1]}`) {
    const seat = openSeat();
    const say = (what, v) => console.log(what, JSON.stringify(v));
    let v = seat.look();
    say('see', v.units.map((u) => [u.name, u.x, u.y]));
    // Box everyone I can see.
    const xs = v.units.map((u) => u.x), ys = v.units.map((u) => u.y);
    seat.drag(Math.min(...xs) - 30, Math.min(...ys) - 30, Math.max(...xs) + 30, Math.max(...ys) + 30);
    say('selected', seat.look().selected);
    // Send them past the pillar (aim just beyond it on screen).
    const pillar = v.scenery.find((s) => s.name === 'pillar');
    say('order', seat.click(pillar.x, Math.max(5, pillar.y - 60)));
    seat.wait(8000);
    v = seat.look();
    say('see', v.units.map((u) => [u.name, u.x, u.y, u.moving]));
    // Split: just the hero goes to the far left ledge.
    const hero = v.units.find((u) => u.name === 'hero');
    if (hero) {
        seat.press('Escape');
        seat.click(hero.x, hero.y);
        const ledge = v.scenery.find((s) => s.name === 'ledge-angled');
        say('order hero', seat.click(ledge.x + 40, ledge.y + 30));
        seat.wait(8000);
    }
    v = seat.look();
    say('see', v.units.map((u) => [u.name, u.x, u.y, u.moving, u.selected]));
    say('referee', seat.referee());
}
