// InfiniteColor — Cyclops's generative colour system ("COLOUR PRINCIPLE:
// COLOUR IS IDENTITY + INFLUENCE + EXPRESSION").
//
// This is NOT a 24-bit colour picker, and it does not claim to produce
// mathematically infinite physical display colours. "Infinite" describes
// the GENERATIVE space: a small authored vocabulary (a handful of base
// hues, a handful of composable influences, a small expression model)
// that can produce a practically unlimited family of coherent variations,
// the way "warmer" or "muted" means something different applied to every
// base colour but always reads as coherent.
//
// THREE-LAYER MODEL:
//   BASE       — fundamental colour identity (a named hue, or an explicit
//                {l, c, h} in OKLCH). Authored once, rarely changes.
//   INFLUENCE  — composable shifts/relationships applied to that identity
//                (warmth, coolness, lightness, saturation, a named
//                environment/state tag, or an explicit hue push). Several
//                influences can be summed together (Part O: "the final
//                display colour may be produced from all currently active
//                influences" — moonlight + hover + damage all at once).
//   EXPRESSION — final contextual multipliers/overrides (lightness,
//                saturation, opacity) applied last.
//
// Internally this resolves through OKLCH (a perceptually-uniform colour
// space — see Björn Ottosson's OKLab) rather than raw RGB arithmetic,
// because "lighter"/"warmer"/"more saturated" behave coherently there in
// a way plain RGB channel math does not (RGB "brighten by adding 20 to
// each channel" shifts hue and looks different on every base colour).
// Display colour (sRGB hex) is only ever the LAST step — see "COLOUR IS
// DATA" below: the structured {base, influence, expression} is what
// Cyclops content and Presentation actually store and manipulate; hex is
// resolved fresh whenever something needs to actually draw a pixel.
//
// PERFORMANCE (Part P): resolving ONE structured colour definition into a
// display colour is cheap scalar math (a handful of multiplies, one cbrt,
// one sin/cos) — safe to do once per entity per rendered frame. This file
// never touches a raster image; per-pixel image processing (compositing a
// multi-layer sprite) is Cyclops Art's job (see src/art/AssetModel.js),
// done once when the art changes, not every frame — see that file's own
// header for why.

// ---- OKLab/OKLCH <-> sRGB --------------------------------------------------
// Standard Björn Ottosson OKLab matrices (https://bottosson.github.io/posts/oklab/).

function srgbToLinear(c) {
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgb(c) {
    const clamped = Math.max(0, Math.min(1, c));
    return clamped <= 0.0031308 ? clamped * 12.92 : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
}

/** Linear sRGB (0..1 each) -> OKLab {L, a, b}. */
function linearSrgbToOklab(r, g, b) {
    const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
    const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
    const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;
    const l_ = Math.cbrt(l), m_ = Math.cbrt(m), s_ = Math.cbrt(s);
    return {
        L: 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
        a: 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
        b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_,
    };
}

/** OKLab -> linear sRGB (0..1 each, unclamped — caller clamps at gamma-encode time). */
function oklabToLinearSrgb(L, a, b) {
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
    const l = l_ * l_ * l_, m = m_ * m_ * m_, s = s_ * s_ * s_;
    return {
        r: +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        g: -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        b: -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
    };
}

/** {l, c, h(deg)} OKLCH -> "#rrggbb". */
export function oklchToHex(l, c, h) {
    const hRad = (h * Math.PI) / 180;
    const { r, g, b } = oklabToLinearSrgb(l, c * Math.cos(hRad), c * Math.sin(hRad));
    const to255 = (v) => Math.round(linearToSrgb(v) * 255);
    return `#${[to255(r), to255(g), to255(b)].map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('')}`;
}

/** "#rrggbb" -> {l, c, h(deg)} OKLCH — used so a hand-picked hex can still enter the system as a BASE. */
export function hexToOklch(hex) {
    const clean = hex.replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    const { L, a, b: bOk } = linearSrgbToOklab(srgbToLinear(r), srgbToLinear(g), srgbToLinear(b));
    const c = Math.sqrt(a * a + bOk * bOk);
    let h = (Math.atan2(bOk, a) * 180) / Math.PI;
    if (h < 0) h += 360;
    return { l: L, c, h };
}

// ---- base colour library -----------------------------------------------
//
// Deliberately small (spec: "do NOT create hundreds of named colours...
// the system should create variation through influence/expression rather
// than requiring 5,000 palette entries"). Values are OKLCH, chosen to
// read as clearly-that-hue at moderate lightness/chroma.

export const BASE_COLORS = {
    red: { l: 0.63, c: 0.22, h: 27 },
    orange: { l: 0.75, c: 0.17, h: 55 },
    yellow: { l: 0.92, c: 0.17, h: 100 },
    green: { l: 0.72, c: 0.18, h: 145 },
    cyan: { l: 0.85, c: 0.12, h: 200 },
    blue: { l: 0.55, c: 0.19, h: 260 },
    violet: { l: 0.55, c: 0.21, h: 300 },
    magenta: { l: 0.65, c: 0.23, h: 340 },
    white: { l: 0.98, c: 0.0, h: 0 },
    gray: { l: 0.65, c: 0.0, h: 0 },
    black: { l: 0.12, c: 0.0, h: 0 },
};

function resolveBase(base) {
    if (typeof base === 'string') return BASE_COLORS[base] ?? BASE_COLORS.gray;
    if (base && typeof base === 'object' && 'l' in base) return base;
    if (typeof base === 'string' && base.startsWith('#')) return hexToOklch(base);
    return BASE_COLORS.gray;
}

// ---- influence ------------------------------------------------------------
//
// Numeric fields compose by SUMMING (Part O — "multiple influences CAN
// coexist": moonlight + hover + damage all contribute at once). `warmth`/
// `coolness` are a convenience axis (push the hue toward a warm or cool
// anchor) rather than a raw hue number, because "warmer" should mean
// something coherent regardless of the base hue. `hueShift` is the
// general escape hatch for a recipe that needs an arbitrary push (e.g.
// "poison" pushing any base toward sickly green).

const WARM_HUE = 40; // orange/red
const COOL_HUE = 230; // blue

// A handful of named, reusable influence fragments (spec: "environment
// influenced", "state influenced" relationships) — plain data, not
// hardcoded gameplay concepts. Environment/state NAMES here are just
// convenient authoring shorthand for a numeric fragment; nothing reads
// entity.type or gameplay state to pick one automatically.
export const NAMED_INFLUENCES = {
    dusk: { coolness: 0.18, lightness: -0.08 },
    night: { coolness: 0.3, lightness: -0.22 },
    daylight: { warmth: 0.05, lightness: 0.06 },
    toxic: { hueShift: { target: 130, amount: 0.4 }, saturation: 0.08 },
    ember: { hueShift: { target: 25, amount: 0.35 }, lightness: 0.05 },
};

function rotateHueToward(h, target, amount) {
    // Shortest-arc interpolation on the hue circle (0..360 wraps).
    let delta = ((target - h + 540) % 360) - 180;
    return (h + delta * Math.max(0, Math.min(1, amount)) + 360) % 360;
}

/** Sum any number of influence fragments (objects, or a named-influence string) into one plain numeric fragment. */
export function composeInfluences(...fragments) {
    const out = { warmth: 0, coolness: 0, lightness: 0, saturation: 0, hueShift: null };
    for (const raw of fragments) {
        if (!raw) continue;
        const fragment = typeof raw === 'string' ? NAMED_INFLUENCES[raw] : raw;
        if (!fragment) continue;
        if (fragment.environment) Object.assign(out, mergeNumeric(out, NAMED_INFLUENCES[fragment.environment]));
        if (fragment.state) Object.assign(out, mergeNumeric(out, NAMED_INFLUENCES[fragment.state]));
        out.warmth += fragment.warmth ?? 0;
        out.coolness += fragment.coolness ?? 0;
        out.lightness += fragment.lightness ?? 0;
        out.saturation += fragment.saturation ?? 0;
        if (fragment.hueShift) out.hueShift = fragment.hueShift; // last one wins — a rare, explicit override, not summed
    }
    return out;
}

function mergeNumeric(acc, fragment) {
    if (!fragment) return acc;
    return {
        ...acc,
        warmth: acc.warmth + (fragment.warmth ?? 0),
        coolness: acc.coolness + (fragment.coolness ?? 0),
        lightness: acc.lightness + (fragment.lightness ?? 0),
        saturation: acc.saturation + (fragment.saturation ?? 0),
        hueShift: fragment.hueShift ?? acc.hueShift,
    };
}

function applyInfluence(base, influence) {
    let { l, c, h } = base;
    l = Math.max(0, Math.min(1, l + influence.lightness));
    c = Math.max(0, c + influence.saturation);
    if (influence.warmth) h = rotateHueToward(h, WARM_HUE, influence.warmth);
    if (influence.coolness) h = rotateHueToward(h, COOL_HUE, influence.coolness);
    if (influence.hueShift) h = rotateHueToward(h, influence.hueShift.target, influence.hueShift.amount);
    return { l, c, h };
}

// ---- relationship helpers (Part "COLOUR RELATIONSHIPS") -------------------
//
// A clean, useful SUBSET, not a colour-science research project: each just
// returns an influence fragment, so they compose with everything else the
// normal way.

export const relationships = {
    lighter: (amount = 0.12) => ({ lightness: amount }),
    darker: (amount = 0.12) => ({ lightness: -amount }),
    warmer: (amount = 0.2) => ({ warmth: amount }),
    cooler: (amount = 0.2) => ({ coolness: amount }),
    muted: (amount = 0.1) => ({ saturation: -amount }),
    vivid: (amount = 0.1) => ({ saturation: amount }),
    complementary: () => ({ hueShift: { target: null, amount: 1 } }), // resolved relative to the base hue itself, see resolve()
    nearbyHue: (degrees = 20) => ({ hueShift: { target: null, amount: degrees / 180 } }), // small push, not a full rotation
};

// ---- reusable presentation recipes (Part "COLOUR RECIPES") ----------------
//
// Generic, reusable variation presets — NOT hard-coded gameplay concepts.
// Any content can reference one by name from a response's `colorInfluence`.
export const COLOR_RECIPES = {
    moonlight: { influence: { coolness: 0.25, lightness: -0.05 }, expression: { saturation: 0.7 } },
    firelight: { influence: { warmth: 0.3, lightness: 0.05 }, expression: { saturation: 1.15 } },
    poison: { influence: { environment: 'toxic' }, expression: { saturation: 1.1 } },
    selected: { influence: { lightness: 0.1 }, expression: { saturation: 1.2 } },
    damaged: { influence: { warmth: 0.25, lightness: 0.05 } },
    ghost: { influence: { lightness: 0.2, saturation: -0.5 }, expression: { opacity: 0.6 } },
};

/**
 * Resolve a structured colour definition into a final display colour.
 * @param {{base: string|{l,c,h}, influence?: object|string, expression?: {lightness?:number,saturation?:number,opacity?:number}}} colorDef
 * @param {...(object|string|null|undefined)} extraInfluence additional influence fragments to compose on top
 *   of colorDef's own (e.g. Presentation's currently-active colorInfluence, or a recipe name) — never
 *   mutates or replaces colorDef.influence; the authored identity is untouched (spec: "when the temporary
 *   response ends, the original colour relationship remains intact").
 * @returns {{hex: string, alpha: number, oklch: {l:number,c:number,h:number}}}
 */
export function resolveInfiniteColor(colorDef, ...extraInfluence) {
    const base = resolveBase(colorDef.base);
    const influence = composeInfluences(colorDef.influence, ...extraInfluence);
    // `complementary`/`nearbyHue` resolve relative to the BASE's own hue —
    // fill in the null target here, once we actually know it.
    if (influence.hueShift && influence.hueShift.target === null) {
        influence.hueShift = { target: (base.h + 180) % 360, amount: influence.hueShift.amount };
    }
    const { l, c, h } = applyInfluence(base, influence);
    const expression = colorDef.expression ?? {};
    const finalL = Math.max(0, Math.min(1, l * (expression.lightness ?? 1)));
    const finalC = Math.max(0, c * (expression.saturation ?? 1));
    const alpha = expression.opacity ?? 1;
    return { hex: oklchToHex(finalL, finalC, h), alpha, oklch: { l: finalL, c: finalC, h } };
}

/** Build a colour definition from a recipe name (or object), merged onto an existing base. */
export function withRecipe(base, recipeNameOrDef) {
    const recipe = typeof recipeNameOrDef === 'string' ? COLOR_RECIPES[recipeNameOrDef] : recipeNameOrDef;
    return { base, influence: recipe?.influence, expression: recipe?.expression };
}
