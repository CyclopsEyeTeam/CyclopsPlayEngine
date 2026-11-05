const AGENT_HOLD_MAX_MS = 3000;
// Agent pacing: at least this long between two agent actions (ms) —
// about 400 actions a minute at most, a fast human, never a machine gun.
export const AGENT_MIN_GAP_MS = 150;

// Agent controls: player standard, by limitation. An AI plays exactly as a
// person does, through the screen: it sees only what the camera shows and
// acts only through the same DOM events a mouse and keyboard send, at a human
// pace. Shared by units-page.js and world3dPage.js.
//
//   makeAgent({ canvas, render, describe, lastClick })
//     canvas     the game canvas (events are dispatched on it / the window)
//     render     () => void, draws one frame (look() refreshes the view first)
//     describe   (rect) => view, the screen description for that canvas rect
//                (an agentView.describeView result for the page's world)
//     lastClick  () => string|null, what the last left click did
export function makeAgent({ canvas, render, describe, lastClick }) {
    let last = 0;
    // Reserve the next slot BEFORE waiting, so actions fired together
    // (Promise.all) still go out one gap apart.
    const pace = async () => {
        const now = performance.now();
        const at = Math.max(now, last + AGENT_MIN_GAP_MS);
        last = at;
        if (at > now) await new Promise((r) => setTimeout(r, at - now));
    };
    // One drawn frame, or 50 ms when the page is not drawing (hidden tab).
    const frame = () => new Promise((r) => { requestAnimationFrame(() => r()); setTimeout(r, 50); });
    const rect = () => canvas.getBoundingClientRect();
    const inView = (x, y) => {
        const r = rect();
        return Number.isFinite(x) && Number.isFinite(y) && x >= 0 && y >= 0 && x < r.width && y < r.height;
    };
    const refuse = (reason) => ({ ok: false, reason });
    const mouse = (type, target, x, y, button, mods = {}) => {
        const r = rect();
        target.dispatchEvent(new MouseEvent(type, {
            bubbles: true, cancelable: true, button, buttons: type === 'mouseup' ? 0 : (button === 2 ? 2 : 1),
            clientX: r.left + x, clientY: r.top + y, shiftKey: !!mods.shift, ctrlKey: !!mods.ctrl,
        }));
    };
    const key = (type, code, mods = {}) => window.dispatchEvent(new KeyboardEvent(type, {
        bubbles: true, cancelable: true, code, shiftKey: !!mods.shift, ctrlKey: !!mods.ctrl,
    }));
    const done = async () => { await frame(); return { ok: true, lastClick: lastClick() }; };

    return {
        /**
         * What a person sees right now. Screen pixels only (origin at the
         * view's top-left). { image: true } adds a PNG data URL of the frame.
         */
        look({ image = false } = {}) {
            render();
            const view = describe(rect());
            view.lastClick = lastClick();
            if (image) view.image = canvas.toDataURL('image/png');
            return view;
        },
        /** Left click at view pixel (x, y). { shift } adds/removes a unit. */
        async click(x, y, { shift = false } = {}) {
            if (!inView(x, y)) return refuse('outside the view');
            await pace();
            mouse('mousedown', canvas, x, y, 0, { shift });
            mouse('mouseup', window, x, y, 0, { shift });
            return done();
        },
        /** Left drag from (x0, y0) to (x1, y1): box select. */
        async drag(x0, y0, x1, y1, { shift = false } = {}) {
            if (!inView(x0, y0) || !inView(x1, y1)) return refuse('outside the view');
            await pace();
            mouse('mousedown', canvas, x0, y0, 0, { shift });
            for (let k = 1; k <= 8; k++) {
                mouse('mousemove', window, x0 + ((x1 - x0) * k) / 8, y0 + ((y1 - y0) * k) / 8, 0);
                await frame();
            }
            mouse('mouseup', window, x1, y1, 0, { shift });
            return done();
        },
        /** Right drag by (dx, dy) pixels from the view centre: orbit / tilt. */
        async orbit(dx, dy = 0) {
            const r = rect(), cx = r.width / 2, cy = r.height / 2;
            if (!inView(cx + dx, cy + dy)) return refuse('outside the view');
            await pace();
            mouse('mousedown', canvas, cx, cy, 2);
            mouse('mousemove', window, cx + dx, cy + dy, 2);
            mouse('mouseup', window, cx + dx, cy + dy, 2);
            return done();
        },
        /** Mouse wheel notches: positive zooms out, negative zooms in. */
        async zoom(notches) {
            if (!Number.isFinite(notches)) return refuse('not a number');
            const r = rect();
            for (let i = 0; i < Math.min(10, Math.abs(Math.round(notches))); i++) {
                await pace();
                canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: notches > 0 ? 100 : -100, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
            }
            return done();
        },
        /** Press and release one key (KeyboardEvent.code), e.g. 'KeyH', 'Digit1'. */
        async press(code, { shift = false, ctrl = false } = {}) {
            if (typeof code !== 'string') return refuse('not a key code');
            await pace();
            key('keydown', code, { shift, ctrl });
            key('keyup', code, { shift, ctrl });
            return done();
        },
        /** Hold a key for `ms` (max 3 s), e.g. 'KeyW' to pan the view. */
        async hold(code, ms) {
            if (typeof code !== 'string' || !(ms > 0)) return refuse('need a key code and a duration');
            await pace();
            key('keydown', code);
            await new Promise((r) => setTimeout(r, Math.min(ms, AGENT_HOLD_MAX_MS)));
            key('keyup', code);
            return done();
        },
        /** Let time pass (ms, max 10 s), as a person watches. */
        async wait(ms) {
            await new Promise((r) => setTimeout(r, Math.min(Math.max(0, ms), 10000)));
            return done();
        },
        help() {
            return document.getElementById('hud-help').textContent
                + ' — agent: look() / click(x,y) / drag(x0,y0,x1,y1) / orbit(dx,dy) / zoom(n) / press(code) / hold(code,ms) / wait(ms); pixels from the view\'s top-left.';
        },
    };
}
