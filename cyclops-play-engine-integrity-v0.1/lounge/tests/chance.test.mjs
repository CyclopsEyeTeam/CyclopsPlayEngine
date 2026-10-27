// Games worth replaying: seeded chance, routines that go on, reactions, counts, and best-scores boards.
// Every check is the Play Kit's own; a seed makes a run repeatable; a board is append-only and names are claims.
//
//   node --test lounge/tests/chance.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { LoungeSession, actorFrom } from '../session.mjs';
import { baseTemplate, saveCreation } from '../saved.mjs';
import { boardPath, readBoard, recordRun, standings } from '../boards.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ENGINE = join(HERE, '..', '..', 'cyclops-engine');
const scratch = (name = 'chance-test-') => mkdtempSync(join(process.env.CYCLOPS_LOUNGE_TEST_TMP ?? tmpdir(), name));
const STORE = scratch('chance-store-');
process.env.CYCLOPS_PLAY_SAVED_DIR = STORE;
const { checkKit, compileEffects, dailySeed, makeRng } = await import(pathToFileURL(join(ENGINE, 'src/content/playKit.js')).href);

const KINDS = { home: { states: { SAFE: '#00ff00', HIT: '#ffff00', DOWN: '#000000' } }, raider: { tags: ['raider'], states: { COMING: '#ff0000', REACHED: '#ffffff' }, speed: 40 } };
const VERBS = [{ id: 'poke', on: 'home', do: [{ say: 'poke' }] }];
const ids = { mapEntityIds: ['home-1'], momentIds: ['reach'] };

test('routines, reactions, repeat, pick, if and things are checked like every other part of a kit', () => {
    const good = { kinds: KINDS, items: { hit: 'a hit' }, verbs: VERBS,
        start: [{ run: 'wave' }],
        routines: {
            wave: [{ repeat: { base: 1, perRun: 1, max: 5 }, every: 1, do: [{ pick: [{ weight: 2, do: [{ say: 'left' }] }, { weight: 0, perRun: 1, from: 2, do: [{ say: 'right' }] }] }] }, { after: 5, do: [{ run: 'wave' }] }],
            hit: [{ remove: '@target' }, { give: 'hit' }, { if: [{ has: 'hit', count: 2 }], do: [{ set: 'home-1', state: 'DOWN' }], else: [{ set: 'home-1', state: 'HIT' }] }],
        },
        when: [{ tag: 'raider', state: 'REACHED', run: 'hit' }], counters: ['wave'], board: true, moves: 50,
        goal: { text: 'hold', lose: [{ id: 'home-1', state: 'DOWN' }] } };
    const ok = checkKit(good, ids);
    assert.deepEqual(ok.issues, []);
    assert.equal(ok.kit.random, true, 'a pick anywhere means the game plays from a seed');
    assert.deepEqual([ok.kit.board, ok.kit.moves, ok.kit.counters], [true, 50, ['wave']]);
    const refuse = (patch, pattern) => assert.match(checkKit({ ...good, ...patch }, ids).issues.join('\n'), pattern);
    refuse({ routines: { ...good.routines, wave: [{ run: 'wave' }] } }, /inside a routine, `run` must sit in an `after`/);
    refuse({ start: [{ run: 'nowhere' }] }, /"nowhere" is not one of kit\.routines/);
    refuse({ routines: { ...good.routines, wave: [{ pick: [{ do: [{ say: 'only one' }] }] }, { after: 5, do: [{ run: 'wave' }] }] } }, /pick: 2 to 8 options/);
    refuse({ routines: { ...good.routines, wave: [{ repeat: 99, do: [{ say: 'x' }] }] } }, /repeat: 1 to 50/);
    refuse({ when: [{ tag: 'dragon', state: 'REACHED', run: 'hit' }] }, /no kind carries the tag "dragon"/);
    refuse({ counters: ['nope'] }, /kit\.counters: "nope"/);
    refuse({ moves: 3 }, /kit\.moves: a whole number of moves per run, 10 to 10000/);
    refuse({ board: 'yes' }, /kit\.board: true or false/);
    refuse({ verbs: [{ id: 'poke', on: 'home', if: [{ things: { tag: 'raider' } }], do: [{ say: 'x' }] }] }, /things: \{tag, state\?, atLeast\?, atMost\?\}/);
    assert.equal(checkKit({ kinds: KINDS, verbs: VERBS }, ids).kit.random, false, 'no pick, no chance');
});

test('a seed decides every pick: the same seed draws the same, another draws differently, and the daily seed is the day\'s', () => {
    const { kit } = checkKit({ kinds: KINDS, verbs: VERBS, routines: { r: [{ repeat: 12, do: [{ pick: [{ do: [{ say: 'north' }] }, { do: [{ say: 'south' }] }, { do: [{ say: 'both' }] }] }] }] } }, ids);
    const draw = (seed) => compileEffects(kit.routines.r, { kit, actor: null, world: null, run: 1, rng: makeRng(seed, 'r#1') }).map((e) => e.payload.text).join(' ');
    assert.equal(draw(42), draw(42));
    assert.notEqual(draw(42), draw(43));
    assert.equal(dailySeed('2026-10-27'), dailySeed('2026-10-27'));
    assert.notEqual(dailySeed('2026-10-27'), dailySeed('2026-10-28'));
    const rng = makeRng(7, 's');
    for (let i = 0; i < 1000; i++) { const x = rng(); assert.ok(x >= 0 && x < 1); }
});

// Two raiders set off together, the same distance from home: they arrive in the same step.
function sameStep() {
    const map = structuredClone(baseTemplate(ENGINE, 'kit').map);
    map.entities = [{ definition: 'kit:home', id: 'home-1', position: { x: 480, y: 240 } }];
    map.playerSpawn = { x: 480, y: 400 };
    map.worldMomentDefinitions = [{ id: 'reach', check: { kind: 'withinDistance', other: 'home-1', distance: 24 }, met: [{ type: 'changeEntityState', targetId: '@subject', state: 'REACHED' }], unmet: [{ type: 'removeEntity', targetId: '@subject' }] }];
    map.kit = { title: 'Same Step', kinds: KINDS, items: { hit: 'a hit' }, verbs: VERBS,
        start: [{ spawn: 'raider', at: { x: 160, y: 200 }, towards: 'home-1', onArrive: 'reach' }, { spawn: 'raider', at: { x: 160, y: 280 }, towards: 'home-1', onArrive: 'reach' }],
        routines: { hit: [{ remove: '@target' }, { give: 'hit' }, { if: [{ has: 'hit', count: 2 }], do: [{ set: 'home-1', state: 'DOWN' }], else: [{ set: 'home-1', state: 'HIT' }] }] },
        when: [{ tag: 'raider', state: 'REACHED', run: 'hit' }],
        goal: { text: 'Hold home.', lose: [{ id: 'home-1', state: 'DOWN' }] } };
    return map;
}

test('two arrivals in the same step are two hits: a reaction runs for each, and `if` is judged in order', async () => {
    const saved = await saveCreation(ENGINE, { id: 'same-step', title: 'Same Step', summary: 'Two raiders, one step.', base: 'kit', map: sameStep(), creator: actorFrom({ label: 'agent' }) });
    assert.equal(saved.ok, true, JSON.stringify(saved));
    const s = new LoungeSession({ dir: scratch(), engineRoot: ENGINE, actor: actorFrom({ label: 'agent' }), heartbeat: false });
    assert.equal((await s.enter('same-step', { name: 'Hold' })).ok, true);
    const reached = [];
    s.play.engine.eventBus.on('entity:stateChanged', ({ entityId, next }) => { if (next === 'REACHED') reached.push([entityId, s.ticks]); });
    await s.command('wait', ['10']);
    assert.equal(reached.length, 2);
    assert.equal(reached[0][1], reached[1][1], 'both arrived in the same step');
    assert.equal(s.play.player.components.inventory.count('hit'), 2);
    assert.equal(s.play.world.getEntity('home-1').state, 'DOWN', 'the second hit saw the first one\'s item');
    const status = await s.command('status');
    assert.match(status.status, /Run over: home-1 down\./, 'a goal of lose states only is a survival run');
    s.end('left');
});

test('a board ranks by score, then fewer moves, then first; keeps one set of rules; and is append-only', () => {
    const dir = scratch();
    const run = (label, score, moves, at, extra = {}) => recordRun(dir, 'spire-watch', { rules: 'r1', at, seed: 9, daily: null, score, moves, sim: 10, counters: { wave: 3 }, ended: 'Run over.', by: { label, tier: 'single' }, sessionId: `s-${label}`, ...extra });
    run('Ash', 40, 200, '2026-10-27T10:00:00.000Z');
    run('Bee', 40, 150, '2026-10-27T11:00:00.000Z');
    run('Cob', 55, 300, '2026-10-27T12:00:00.000Z', { daily: '2026-10-27' });
    run('Dun', 40, 150, '2026-10-27T13:00:00.000Z');
    run('Old', 999, 10, '2026-10-26T09:00:00.000Z', { rules: 'r0' });
    appendFileSync(boardPath(dir, 'spire-watch'), 'not json\n');
    const b = standings(dir, 'spire-watch', { rules: 'r1', today: '2026-10-27', sessionId: 's-Dun' });
    assert.deepEqual(b.allTime.map((e) => e.by.label), ['Cob', 'Bee', 'Dun', 'Ash']);
    assert.deepEqual(b.daily.map((e) => e.by.label), ['Cob'], 'only daily-seed runs are on the daily board');
    assert.deepEqual([b.runs, b.otherRules, b.placed.allTime], [4, 1, 3]);
    assert.equal(b.allTime[0].by.authenticated, false);
    assert.match(b.issues.join(), /board line 6 is unreadable/);
    assert.equal(readBoard(dir, 'spire-watch').entries.length, 5);
    assert.equal(readFileSync(boardPath(dir, 'spire-watch'), 'utf8').trim().split('\n').length, 6, 'nothing is rewritten');
    assert.deepEqual(readBoard(dir, '../etc').issues, ['"../etc" is not a game id']);
});
