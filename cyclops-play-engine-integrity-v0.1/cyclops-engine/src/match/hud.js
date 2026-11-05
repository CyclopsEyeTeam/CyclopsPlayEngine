// HUD hook (G9): the text and bars a toolkit game shows, such as the beacon's
// health or the wave count. A game registers items with
//   hud.add({ id, label, value: (ctx) => number | string, max? })
// An item with `max` (a number, or (ctx) => number) draws as a bar; one without
// draws as text. `values(ctx)` reads every item, in the order added, as
// [{ label, value, max? }]: the shape a seat's look() reports.
//
// HUD is presentation: an item reads the World (ctx.world, ctx.time, ctx.score,
// ctx.counters) and never changes it. The match hands it no rng, so reading the
// HUD can never move a seeded stream. No DOM here: the browser draws the same
// values the headless seat lists.

const ID = /^[a-z][a-z0-9-]{0,31}$/;
const LABEL_MAX = 40;
const TEXT_MAX = 40;
export const HUD_LIMIT = 16;

const clean = (value, max) => String(value ?? '').replace(/[\x00-\x1f\x7f-\x9f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

/** A HUD: `add(item)` checks and keeps one item; `values(ctx)` reads them all. `items` seeds it (a list of items). */
export function createHud(items = []) {
    const list = [];
    const hud = {
        add(item) {
            if (!item || typeof item !== 'object') throw new Error('hud.add: an item { id, label, value(ctx), max? }');
            if (!ID.test(item.id ?? '')) throw new Error(`hud.add: id "${clean(item.id, 32)}" is lower-case letters, digits and -`);
            if (list.some((i) => i.id === item.id)) throw new Error(`hud.add: id "${item.id}" is used twice`);
            if (list.length >= HUD_LIMIT) throw new Error(`hud.add: at most ${HUD_LIMIT} items`);
            const label = clean(item.label ?? item.id, LABEL_MAX);
            if (!label) throw new Error(`hud.add: item "${item.id}" needs a label`);
            if (typeof item.value !== 'function') throw new Error(`hud.add: item "${item.id}" needs a value(ctx) function`);
            if (item.max !== undefined && typeof item.max !== 'function' && !(Number.isFinite(item.max) && item.max > 0)) throw new Error(`hud.add: item "${item.id}" max is a number above 0 (or a function giving one)`);
            list.push({ id: item.id, label, value: item.value, ...(item.max !== undefined ? { max: item.max } : {}) });
            return hud;
        },
        /** Every item as { label, value, max? }: a number value stays a number, anything else is short text. */
        values(ctx) {
            return list.map((item) => {
                const raw = item.value(ctx);
                const value = typeof raw === 'number' && Number.isFinite(raw) ? raw : clean(raw, TEXT_MAX);
                if (item.max === undefined) return { label: item.label, value };
                const max = typeof item.max === 'function' ? item.max(ctx) : item.max;
                return { label: item.label, value, max: Number.isFinite(max) && max > 0 ? max : 1 };
            });
        },
        get size() { return list.length; },
    };
    for (const item of items) hud.add(item);
    return hud;
}
