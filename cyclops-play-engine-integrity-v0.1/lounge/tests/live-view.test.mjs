// The live view: on a person's real terminal, a board redraws in place instead of stacking a fresh copy
// per move. Presentation only — pipes, agents, --json and MCP keep the plain append-only text exactly.
//
//   node --test lounge/tests/live-view.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LoungeSession, actorFrom } from '../session.mjs';
import { paneRedrawPrefix, runLineSession } from '../cyclops-play-lounge.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ENGINE = join(HERE, '..', '..', 'cyclops-engine');
const scratch = () => mkdtempSync(join(process.env.CYCLOPS_LOUNGE_TEST_TMP ?? tmpdir(), 'live-test-'));

test('the redraw prefix: cursor up over the last pane, clear below; never while typing, never past the screen', () => {
    assert.equal(paneRedrawPrefix(12, { atPrompt: false, rows: 40, typing: '' }), '\x1b[12A\r\x1b[J');
    assert.equal(paneRedrawPrefix(12, { atPrompt: true, rows: 40, typing: '' }), '\x1b[11A\r\x1b[J', 'at the prompt the cursor sits on the prompt line itself');
    assert.equal(paneRedrawPrefix(12, { atPrompt: true, rows: 40, typing: 'dro' }), '', 'a half-typed command is never wiped');
    assert.equal(paneRedrawPrefix(60, { atPrompt: false, rows: 40, typing: '' }), '', 'a pane taller than the screen is left alone');
    assert.equal(paneRedrawPrefix(0, { atPrompt: false, rows: 40, typing: '' }), '');
});

async function lineSessionOutput({ tty }) {
    const input = new PassThrough();
    const output = new PassThrough();
    if (tty) { input.isTTY = true; output.isTTY = true; output.rows = 40; output.columns = 100; if (process.env.TERM === 'dumb') process.env.TERM = 'xterm-256color'; }
    let text = '';
    output.on('data', (chunk) => { text += chunk; });
    const session = new LoungeSession({ dir: scratch(), engineRoot: ENGINE, actor: actorFrom({ label: 'Viewer' }), heartbeat: false });
    const running = runLineSession(session, { input, output });
    input.write('enter connect-four\n');
    input.write('drop 4\n');
    input.write('drop 5\n');
    input.write('status\n');
    input.write('drop 4\n');
    input.end();
    await running;
    return text;
}

test('a terminal sees the board redraw over itself; a pipe gets plain stacked text, byte for byte the old way', async () => {
    const live = await lineSessionOutput({ tty: true });
    assert.match(live, /\x1b\[\d+A\r\x1b\[J/, 'the second board replaces the first');
    const third = live.split(/\x1b\[\d+A\r\x1b\[J/).length;
    assert.ok(third >= 2);
    const plain = await lineSessionOutput({ tty: false });
    assert.doesNotMatch(plain, /\x1b\[\d+A/, 'no cursor movement for a program');
    assert.equal((plain.match(/\+-------\+/g) ?? []).length >= 4, true, 'every board is printed in full');
});
