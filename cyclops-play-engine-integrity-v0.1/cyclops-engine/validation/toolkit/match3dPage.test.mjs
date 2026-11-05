// Task 11: match3d.html's pure parts (DOM-free). URL parsing (loopback host
// only), the /watch payload as draw entries (one per body, health bars),
// canvas pixels into the seat camera's 960 x 600 frame, HUD rows, /look
// pixel markers, and the room world the page keeps its bodies in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ENGINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FIXTURE = join(ENGINE, 'validation', 'toolkit', 'fixtures', 'arena-mini');
const page = await import(join(ENGINE, 'src', 'match', 'match3dPage.js'));
const { parseMatchParams, drawEntries, toSeatPixel, hudRows, lookMarkers, buildRoomWorld, placeBodies, SEAT_FRAME } = page;

const W = 'a1b2c3d4e5f60718';
const S = '0123456789abcdef';

test('parses host and seat params; refuses non-loopback host', () => {
    const seat = parseMatchParams(`?host=http://127.0.0.1:4567&seat=${S}`);
    assert.equal(seat.ok, true, seat.error);
    assert.equal(seat.host, 'http://127.0.0.1:4567');
    assert.equal(seat.seat, S);
    assert.equal(seat.watch, null);
    assert.equal(seat.mode, 'seat');

    const watch = parseMatchParams(`?host=${encodeURIComponent('http://localhost:9000/')}&watch=${W}`);
    assert.equal(watch.ok, true, watch.error);
    assert.equal(watch.host, 'http://localhost:9000');
    assert.equal(watch.mode, 'watch');
    assert.equal(watch.seat, null);

    // a seat page may also carry the watch token: the 3D room is drawn under the seat's pixel view
    const both = parseMatchParams(`?host=127.0.0.1:4567&seat=${S}&watch=${W}&unit=guard&name=Ada`);
    assert.equal(both.ok, true, both.error);
    assert.equal(both.host, 'http://127.0.0.1:4567', 'a bare host:port means http');
    assert.equal(both.mode, 'seat');
    assert.equal(both.watch, W);
    assert.equal(both.unit, 'guard');
    assert.equal(both.name, 'Ada');

    for (const host of ['http://example.com:4567', 'http://10.0.0.2:4567', 'http://127.0.0.2:4567', 'https://127.0.0.1:4567',
        'http://[::1]:4567', 'http://user@127.0.0.1:4567', 'http://127.0.0.1.evil.test:4567', 'http://127.0.0.1:4567/watch', 'javascript:alert(1)']) {
        const r = parseMatchParams(`?host=${encodeURIComponent(host)}&watch=${W}`);
        assert.equal(r.ok, false, `${host} is refused`);
        assert.match(r.error, /host/);
    }
    assert.match(parseMatchParams(`?watch=${W}`).error, /host/);
    assert.match(parseMatchParams('?host=http://127.0.0.1:4567').error, /watch|seat/);
    assert.match(parseMatchParams('?host=http://127.0.0.1:4567&seat=XYZ').error, /seat/);
    assert.match(parseMatchParams('?host=http://127.0.0.1:4567&watch=1234').error, /watch/);
    assert.match(parseMatchParams(`?host=http://127.0.0.1:4567&seat=${S}&unit=Bad Unit`).error, /unit/);
});

const map = JSON.parse(readFileSync(join(FIXTURE, 'game.json'), 'utf8'));
const payload = {
    ok: true, map,
    bodies: [
        { id: 'beacon', name: 'Beacon', kind: 'beacon', position: { x: 5, y: 5, z: 0 }, size3d: { w: 1, d: 1, h: 2 }, health: 0.75, state: 'LIT' },
        { id: 'pad-1', name: 'Seat pad', kind: 'pad', position: { x: 3, y: 4, z: 0 }, size3d: { w: 0.6, d: 0.6, h: 0.2 }, health: null, state: null },
        { id: 'unit-1', name: 'Ada', kind: 'runner', position: { x: 2, y: 7, z: 0.5 }, size3d: { w: 0.5, d: 0.5, h: 1.6 }, health: 1, state: 'READY', seat: 1 },
        { id: 'odd', name: 'odd', kind: 'mystery', position: { x: 1, y: 1, z: 0 }, size3d: null, health: 0.2, state: 'X' },
    ],
    hud: [{ label: 'Beacon', value: 15, max: 20 }, { label: 'wave', value: 2 }, { label: 'score', value: 3 }],
    result: null, ended: false, now: 12.5,
};

test('watch payload maps to one draw entry per body with health bars', () => {
    const entries = drawEntries(payload);
    assert.equal(entries.length, payload.bodies.length, 'one draw entry per body');
    assert.deepEqual(entries.map((e) => e.id), ['beacon', 'pad-1', 'unit-1', 'odd']);
    const [beacon, pad, unit, odd] = entries;
    // metres in: x and ground y; z is feet height. The internal 3D frame is x, y up, z = ground y.
    assert.deepEqual(beacon.size, { x: 1, y: 2, z: 1 });
    assert.deepEqual(beacon.centre, { x: 5, y: 1, z: 5 });
    assert.deepEqual(unit.centre, { x: 2, y: 0.5 + 0.8, z: 7 });
    assert.deepEqual(beacon.color, [1, 0xcc / 255, 0x33 / 255], 'colour by state from the kit');
    assert.deepEqual(pad.color, [0x44 / 255, 0x66 / 255, 0x88 / 255], 'a kind colour without states');
    assert.equal(beacon.bar.fraction, 0.75);
    assert.equal(pad.bar, null, 'a thing without health has no bar');
    assert.equal(unit.bar.fraction, 1);
    assert.equal(unit.seat, 1);
    assert.equal(unit.label, 'Ada · seat 1');
    assert.ok(odd.size.x > 0 && odd.size.y > 0, 'a body without size3d still gets a box');
    assert.equal(odd.bar.fraction, 0.2);
    assert.notDeepEqual(odd.bar.color, unit.bar.color, 'a low bar changes colour');
    // health clamps to [0, 1]
    const clamped = drawEntries({ ...payload, bodies: [{ ...payload.bodies[0], health: 1.7 }, { ...payload.bodies[0], id: 'b2', health: -1 }] });
    assert.deepEqual(clamped.map((e) => e.bar.fraction), [1, 0]);
    assert.deepEqual(drawEntries({ ok: true, bodies: [] }), []);
    assert.deepEqual(drawEntries(null), []);
});

test('HUD items become text rows and bars', () => {
    const rows = hudRows(payload.hud);
    assert.deepEqual(rows, [
        { label: 'Beacon', text: '15 / 20', fraction: 0.75 },
        { label: 'wave', text: '2', fraction: null },
        { label: 'score', text: '3', fraction: null },
    ]);
    assert.deepEqual(hudRows(undefined), []);
    assert.equal(hudRows([{ label: 'x', value: 30, max: 20 }])[0].fraction, 1);
});

test('canvas pixels map into the seat camera frame', () => {
    assert.deepEqual(SEAT_FRAME, { width: 960, height: 600 });
    const rect = { left: 100, top: 50, width: 480, height: 300 }; // the canvas drawn at half size
    assert.deepEqual(toSeatPixel(100, 50, rect), { x: 0, y: 0 });
    assert.deepEqual(toSeatPixel(340, 200, rect), { x: 480, y: 300 });
    assert.deepEqual(toSeatPixel(579.9, 349.9, rect), { x: 959, y: 599 });
    assert.equal(toSeatPixel(580, 200, rect), null, 'the right edge is outside');
    assert.equal(toSeatPixel(99, 200, rect), null);
    assert.equal(toSeatPixel(200, 40, rect), null);
    assert.deepEqual(toSeatPixel(10, 10, { left: 0, top: 0, width: 960, height: 600 }), { x: 10, y: 10 });
    assert.equal(toSeatPixel(10, 10, { left: 0, top: 0, width: 0, height: 0 }), null);
});

test('look view becomes pixel markers for the seat', () => {
    const look = {
        view: { width: 960, height: 600 }, you: 'unit-1',
        units: [
            { name: 'walker-2', label: 'Walker', health: 0.5, verb: 'strike', available: true, reason: null, x: 900, y: 400, size: 38, moving: true },
            { name: 'unit-1', label: 'Guard', seat: 1, health: 1, verb: null, x: 480, y: 282, size: 40, selected: true },
        ],
        scenery: [{ name: 'beacon', label: 'Beacon', health: 1, verb: 'mend', available: false, reason: 'health 20, not below 10', x: 364, y: 222 }, { name: 'wall-1', x: 10, y: 10 }],
    };
    const marks = lookMarkers(look);
    assert.equal(marks.length, 3, 'authored solids without a label are not marked');
    assert.deepEqual(marks.map((m) => m.name), ['walker-2', 'unit-1', 'beacon']);
    assert.equal(marks[0].text, 'Walker · strike');
    assert.equal(marks[1].own, true);
    assert.equal(marks[2].text, 'Beacon · mend (health 20, not below 10)');
    assert.equal(marks[0].bar.fraction, 0.5);
    assert.deepEqual(lookMarkers(null), []);
});

test('the room world holds one box per body, updated and removed each poll', () => {
    const world = buildRoomWorld(map);
    const base = [...world.allEntities()].length;
    assert.equal(base, 0, 'the room has no bodies of its own (no map player)');
    assert.ok(world.allSolids().length >= 0);
    placeBodies(world, drawEntries(payload));
    assert.equal([...world.allEntities()].length, 4);
    const beacon = world.getEntity('beacon');
    assert.deepEqual(beacon.transform.position, { x: 5, y: 1, z: 5 });
    assert.deepEqual(beacon.components.renderable.size, { x: 1, y: 2, z: 1 });
    const moved = { ...payload, bodies: [{ ...payload.bodies[0], position: { x: 6, y: 5, z: 0 }, state: 'DESTROYED' }] };
    placeBodies(world, drawEntries(moved));
    assert.equal([...world.allEntities()].length, 1, 'bodies gone from the payload are removed');
    assert.equal(world.getEntity('beacon').transform.position.x, 6);
    assert.deepEqual(world.getEntity('beacon').components.matchAppearance.color, [0x33 / 255, 0x33 / 255, 0x33 / 255]);
});

test('item 8: a real-clock act reply shows "queued", and the next look supplies its lastClick', () => {
    const { actReplyText, queuedClickText } = page;
    const click = { do: 'click', x: 10, y: 20 };
    // Stepped: the reply carries lastClick.
    assert.deepEqual(actReplyText(click, { ok: true, lastClick: 'moved', duration: 200 }), { text: 'click (10, 20) → moved', queued: false });
    assert.deepEqual(actReplyText(click, { ok: true, lastClick: 'refused', reason: 'cooling down' }), { text: 'click (10, 20) → refused: cooling down', queued: false });
    // Real: the reply has no lastClick, only queued.
    const real = actReplyText(click, { ok: true, queued: true, duration: 200 });
    assert.deepEqual(real, { text: 'click (10, 20) → queued', queued: true });
    assert.ok(!real.text.includes('undefined'));
    assert.deepEqual(actReplyText({ do: 'wait', ms: 150 }, { ok: true, queued: true }), { text: 'wait ok', queued: false });
    // The next look fills in what the queued click did.
    assert.equal(queuedClickText(click, { lastClick: 'acted' }), 'click (10, 20) → acted');
    assert.equal(queuedClickText(click, { lastClick: null }), null, 'no lastClick yet: keep waiting');
});

test('addendum A: the seat panel lists news and the last few events as text', () => {
    const { feedLines } = page;
    const view = {
        news: [{ t: 0, text: 'Wave 1' }, { t: 30, text: 'Wave 2' }],
        events: [
            { t: 1.5, what: 'hit', who: 'you', whom: 'walker-1', amount: 1 },
            { t: 2, what: 'hit', who: 'tower-1', whom: 'walker-2', amount: 2, by: 'you' },
            { t: 2.1, what: 'hit', whom: 'you', amount: 3 },
            { t: 2.2, what: 'healed', whom: 'you', amount: 1 },
            { t: 3, what: 'destroyed', whom: 'walker-1' },
            { t: 4, what: 'spawned', whom: 'tower-2' },
            { t: 5, what: 'down' },
            { t: 10, what: 'back' },
            { t: 11, what: 'stock', whom: 'Gold', amount: -5 },
        ],
    };
    assert.deepEqual(feedLines(view), {
        news: ['0.0 s · Wave 1', '30.0 s · Wave 2'],
        events: [
            '1.5 s · you hit walker-1 (-1)',
            '2.0 s · tower-1 (yours) hit walker-2 (-2)',
            '2.1 s · you were hit (-3)',
            '2.2 s · you were healed (+1)',
            '3.0 s · walker-1 destroyed',
            '4.0 s · tower-2 appeared',
            '5.0 s · your unit is down',
            '10.0 s · your unit is back',
            '11.0 s · Gold -5',
        ],
    });
    assert.deepEqual(feedLines({}), { news: [], events: [] }, 'an older host without news/events');
    assert.deepEqual(feedLines({ events: [{ t: 1, what: 'hit', whom: 'walker-1', amount: 1 }] }).events, ['1.0 s · walker-1 was hit (-1)']);
});
