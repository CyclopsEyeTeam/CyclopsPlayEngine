// Headless Play Engine: the real PlayMode, the real content and the real
// World, run in Node with no browser. The engine already keeps rendering,
// input and audio at its edges; this file supplies the few browser globals
// those edges touch (a canvas that draws nothing, a document that holds
// nothing, a window that hears nothing) and owns the clock.
//
// Time is the lounge's: `performance.now()` advances only when a session
// steps the simulation, so an agent plays turn by turn and every outcome is
// reproducible. Nothing in cyclops-engine/ is changed to make this possible.
import { pathToFileURL } from 'node:url';

let installed = null;

function element(tag = 'div') {
    const el = {
        tagName: tag.toUpperCase(),
        children: [],
        style: {},
        dataset: {},
        hidden: false,
        className: '',
        textContent: '',
        innerHTML: '',
        width: 768,
        height: 480,
        parentNode: null,
        appendChild(child) { child.parentNode = el; el.children.push(child); return child; },
        append(...nodes) { for (const node of nodes) el.appendChild(node); },
        removeChild(child) { el.children = el.children.filter((c) => c !== child); return child; },
        remove() { if (el.parentNode) el.parentNode.removeChild(el); },
        addEventListener() {},
        removeEventListener() {},
        dispatchEvent() { return true; },
        querySelector() { return null; },
        querySelectorAll() { return []; },
        getBoundingClientRect() { return { left: 0, top: 0, right: el.width, bottom: el.height, width: el.width, height: el.height }; },
        setAttribute(name, value) { el[name] = value; },
        getAttribute(name) { return el[name] ?? null; },
        focus() {},
        blur() {},
        get ownerDocument() { return globalThis.document; },
    };
    if (tag === 'canvas') {
        // A 2D context that accepts every call and every property, draws nothing and measures nothing.
        const context = new Proxy({}, {
            get: (target, key) => {
                if (key in target) return target[key];
                if (key === 'canvas') return el;
                if (key === 'measureText') return () => ({ width: 0 });
                if (key === 'getImageData' || key === 'createImageData') return (w = 1, h = 1) => ({ data: new Uint8ClampedArray(4 * Math.max(1, w | 0) * Math.max(1, h | 0)), width: w, height: h });
                if (key === 'createLinearGradient' || key === 'createRadialGradient' || key === 'createPattern') return () => ({ addColorStop() {} });
                return () => undefined;
            },
            set: (target, key, value) => { target[key] = value; return true; },
        });
        el.getContext = () => context;
        el.toDataURL = () => 'data:,';
    }
    return el;
}

/**
 * Install the browser globals once, and return the lounge's clock. Safe to call
 * more than once; the same clock comes back.
 */
export function installHeadless({ stderr = process.stderr } = {}) {
    if (installed) return installed;
    const clock = {
        nowMs: 0,
        advance(ms) { this.nowMs += ms; return this.nowMs; },
    };
    // The engine's one clock. Own property on the instance: the Performance prototype is untouched.
    performance.now = () => clock.nowMs;
    const listeners = () => {};
    globalThis.window = globalThis;
    globalThis.addEventListener = listeners;
    globalThis.removeEventListener = listeners;
    globalThis.requestAnimationFrame = () => 1;
    globalThis.cancelAnimationFrame = () => {};
    globalThis.document = {
        createElement: element,
        body: element('body'),
        documentElement: element('html'),
        getElementById: () => null,
        querySelector: () => null,
        querySelectorAll: () => [],
        addEventListener: listeners,
        removeEventListener: listeners,
        get defaultView() { return globalThis; },
    };
    // stdout belongs to the agent protocol; engine diagnostics (Audio unavailable, moment rejections) go to stderr.
    for (const level of ['log', 'info', 'warn', 'debug']) {
        console[level] = (...args) => { try { stderr.write(`${args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')}\n`); } catch {} };
    }
    installed = { clock, element };
    return installed;
}

export const STEP_SECONDS = 1 / 60;

/** Import an engine module by the same specifier its page uses, so module instances line up as they do in the browser. */
export function engineImport(engineRoot, specifier) {
    const [path, query = ''] = specifier.split('?');
    const url = pathToFileURL(`${engineRoot}/${path}`);
    return import(query ? `${url.href}?${query}` : url.href);
}

/**
 * Open the real PlayMode over an authored World. Returns the PlayMode plus a
 * `step()` that advances exactly one fixed simulation step the way the Map's
 * PLAY loop does (simulation, then the systems the pages tick each frame),
 * without drawing.
 */
export async function openPlay({ engineRoot, authoredWorld, playSpecifier = 'src/map/PlayMode.js?v=space-seam-2' }) {
    const { clock, element } = installHeadless();
    const [{ PlayMode }, { CanvasRenderer }, { ObservationSystem }] = await Promise.all([
        engineImport(engineRoot, playSpecifier),
        engineImport(engineRoot, 'src/rendering/CanvasRenderer.js'),
        engineImport(engineRoot, 'src/observation/ObservationSystem.js'),
    ]);
    const canvas = element('canvas');
    const host = element('div');
    host.appendChild(canvas);
    const play = new PlayMode({ canvas, renderer: new CanvasRenderer(canvas), hostElement: host, getEditorWorld: () => authoredWorld, editorObservation: new ObservationSystem() });
    const step = () => {
        if (!play.active) return;
        const nowMs = clock.advance(1000 * STEP_SECONDS);
        play.engine.update(STEP_SECONDS);
        play.camera.follow(play.player.position, STEP_SECONDS);
        play.eye?.update(nowMs);
        play.spatial?.update(nowMs);
        play.presentation.update(nowMs);
        play.moveNetwork?.update(nowMs);
        play.moveInteraction?.update();
        play.depth?.update();
        play.manaic?.update(nowMs);
        play.scene?.update(nowMs);
    };
    return { play, step, clock, canvas, host };
}
