// Match events (addendum A) — the happenings a seat's look() reports, as names
// and numbers only. Pure and DOM-free; no node: imports.
//
// The match records every happening once, in order, into one shared log
// (createMatchEvents). Each seat keeps a cursor into it, the names it saw at its
// last look and its own last EVENTS_PER_SEAT events. At each look the seat reads
// the new happenings and keeps those it may know:
//
//   hit / healed  its own unit dealt it (who 'you') or took it (whom 'you'), or
//                 the target was in its view (at its last look or now);
//                 amount = health actually changed. who: the seat unit whose verb did
//                 it, a guard, or a routine / `when` reaction's subject (a walker
//                 striking the beacon). A guard's shot adds by: 'you' when this seat's
//                 unit built it, and a built guard's hits reach its builder even when
//                 the target is out of the builder's view.
//   destroyed     a thing in its view (last look or now), or its own unit.
//   spawned       a kit thing in its view now (never its own unit: that is 'back').
//   down / back   its own unit destroyed / respawned.
//   stock         every seat: { whom: stock label or name, amount: delta }.
//
// Names are entity ids (as the view's `name`). The log is written from the sim's
// events but nothing reads it back into the sim: looking changes no result.

export const EVENTS_PER_SEAT = 8;
/** Happenings kept in the shared log; a seat that looks less often than this misses the oldest. */
export const EVENT_LOG_MAX = 1024;

/** The shared log. `now()` is game seconds. */
export function createMatchEvents({ now }) {
    const log = [];
    let seq = 0;
    return {
        /** Record one happening; returns the stored entry (a hit's amount may be filled in after). */
        push(entry) {
            const stored = { seq: ++seq, t: Math.round(now() * 10) / 10, ...entry };
            log.push(stored);
            if (log.length > EVENT_LOG_MAX) log.shift();
            return stored;
        },
        get seq() { return seq; },
        /** Entries after `cursor`, oldest first. */
        since(cursor) { return log.filter((e) => e.seq > cursor); },
    };
}

/** A seat's own event state: start it when the seat joins, so a reused seat slot begins empty. */
export function createSeatEvents(shared) {
    return { cursor: shared.seq, seen: new Set(), list: [] };
}

/**
 * Bring a seat's events up to date at a look and return a copy of its last EVENTS_PER_SEAT.
 * @param {object} o
 * @param {object} o.shared   createMatchEvents()
 * @param {object} o.mine     createSeatEvents() for this seat
 * @param {object} o.seat     the seat record (identity compared)
 * @param {(id: string) => object|undefined} o.seatOf  the seat record that has had this unit id
 * @param {Set<string>} o.inView  names in the seat's view now
 */
export function seatEvents({ shared, mine, seat, seatOf, inView }) {
    const visible = (id) => mine.seen.has(id) || inView.has(id);
    const mineUnit = (id) => Boolean(id) && seatOf(id) === seat;
    const name = (id) => (mineUnit(id) ? 'you' : id);
    for (const e of shared.since(mine.cursor)) {
        const out = describe(e);
        if (out) { mine.list.push(out); if (mine.list.length > EVENTS_PER_SEAT) mine.list.shift(); }
    }
    mine.cursor = shared.seq;
    mine.seen = new Set(inView);
    return mine.list.map((e) => ({ ...e }));

    function describe(e) {
        switch (e.what) {
            case 'hit':
            case 'healed': {
                if (!(e.amount > 0)) return null;
                const source = e.from ?? e.by;
                if (!mineUnit(source) && !mineUnit(e.by) && !mineUnit(e.id) && !visible(e.id)) return null;
                return {
                    t: e.t, what: e.what,
                    ...(source ? { who: name(source) } : {}),
                    whom: name(e.id), amount: e.amount,
                    ...(e.from && mineUnit(e.by) ? { by: 'you' } : {}),
                };
            }
            case 'destroyed':
                return mineUnit(e.id) || visible(e.id) ? { t: e.t, what: 'destroyed', whom: name(e.id) } : null;
            case 'spawned':
                return !mineUnit(e.id) && inView.has(e.id) ? { t: e.t, what: 'spawned', whom: e.id } : null;
            case 'down':
            case 'back':
                return e.seat === seat ? { t: e.t, what: e.what } : null;
            case 'stock':
                return { t: e.t, what: 'stock', whom: e.name, amount: e.amount };
            default:
                return null;
        }
    }
}
