#!/usr/bin/env node
// A stand-in for the Cyclops CLI: the smallest program that walks through the
// door. CLI → Play Engine → World inspection → player action → engine
// resolution → CLI feedback, with nothing world-specific: it enters the named
// creation, looks, asks the nearest part for the first action the World
// offers, lets World time pass, and prints what the engine said happened.
//
//   node lounge/tools/door-demo.mjs <creation> [--actor LABEL] [--engine ROOT] [--lounge-dir DIR] [-- command ...]
//
// Commands after `--` replace the generic visit (each argument is one line to
// the engine, e.g. "aim 30 35" "release").
import { discoverEngine, openDoor } from '../door.mjs';

const argv = process.argv.slice(2);
const options = { actor: process.env.CYCLOPS_ACTOR ?? 'door-demo', root: null, loungeDir: null, creation: null, script: null };
for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--actor') options.actor = argv[++i];
    else if (arg === '--engine') options.root = argv[++i];
    else if (arg === '--lounge-dir') options.loungeDir = argv[++i];
    else if (arg === '--') { options.script = argv.slice(i + 1); break; }
    else if (!options.creation) options.creation = arg;
}
const say = (line) => process.stdout.write(`${line}\n`);
const fmt = (v) => (Number.isFinite(v) ? (Number.isInteger(v) ? String(v) : v.toFixed(1)) : String(v));

const found = discoverEngine({ root: options.root });
if (!found.ok) { say(`no door: ${found.error}`); process.exit(2); }
say(`door: ${found.manifest.contract} v${found.manifest.schemaVersion} · ${found.manifest.engine} at ${found.root} (found via ${found.source})`);
if (!options.creation) {
    const door = await openDoor({ root: found.root, actor: { label: options.actor, host: 'door-demo' }, loungeDir: options.loungeDir });
    const games = await door.send('games');
    for (const c of games.creations) say(`  ${c.id.padEnd(24)} ${c.title}${c.headless ? '' : ' (page only)'}${c.loungeOnly ? ' (lounge only)' : ''}`);
    await door.close();
    process.exit(0);
}

const door = await openDoor({ root: found.root, actor: { label: options.actor, host: 'door-demo' }, loungeDir: options.loungeDir, stderr: (text) => process.stderr.write(`  [engine] ${text}`) });
say(`hello: ${door.hello.lounge} · you are ${door.hello.actor.label} (claimed, authenticated: ${door.hello.actor.authenticated}) · records in ${door.hello.loungeDir}`);
const entered = await door.send('enter', [options.creation]);
if (!entered.ok) { say(`enter refused: ${entered.error ?? entered.refused}`); await door.close(); process.exit(1); }
say(`entered ${entered.creation.title} · session ${entered.sessionId}`);
say(`status: ${entered.status}`);
const help = await door.send('help');
say(`this world's own commands: ${help.creationCommands.length ? help.creationCommands.map((c) => c.usage).join(' · ') : 'none beyond the generic ones'}`);

const report = (reply) => {
    for (const h of reply.happened ?? []) say(`  ${fmt(h.sim)} s  ${h.event}${h.entityId ? ` ${h.entityId}` : ''}${h.interactionId ? ` ${h.interactionId}` : ''}${h.next ? ` → ${h.next}` : ''}${h.momentId ? ` ${h.momentId}:${h.outcome}` : ''}${h.reason ? ` (${h.reason})` : ''}`);
    if (reply.status) say(`status: ${reply.status}`);
};

if (options.script) {
    for (const line of options.script) {
        const [name, ...args] = line.split(/\s+/);
        const reply = await door.send(name, args);
        say(`> ${line}`);
        if (!reply.ok) say(`  refused: ${reply.error ?? reply.refused}`);
        if (reply.think) say(`  THINK strain ${reply.think.strainPercent}% · lands at (${reply.think.landing.x}, ${reply.think.landing.y})${reply.think.nearestBell ? ` · nearest ${reply.think.nearestBell.id} ${reply.think.nearestBell.distanceFromLanding} px off` : ''}`);
        if (reply.marked) say(`  marked ${reply.marked.place}: ${reply.marked.text}`);
        if (reply.about) say(`  about: ${JSON.stringify(reply.about)}`);
        report(reply);
    }
} else {
    let look = await door.send('look');
    say(`look: you at (${look.look.player.x}, ${look.look.player.y}); ${look.look.entities.length} parts; world time ${fmt(look.look.simSeconds)} s`);
    const offering = (l) => l.look.entities.find((e) => e.actions.some((a) => a.available && a.id !== 'inspect'));
    if (!offering(look)) {
        // Nothing but a look on offer yet: let the world settle by its own clock, then look again.
        const settled = await door.send('wait', ['1']);
        say(`> wait 1  (nothing beyond inspect was available; ${fmt(settled.waited.seconds)} s of world time passed)`);
        look = await door.send('look');
    }
    const target = offering(look) ?? look.look.entities.find((e) => e.actions.some((a) => a.available));
    if (!target) { say('nothing offers an action right now'); }
    else {
        const action = target.actions.find((a) => a.available && a.id !== 'inspect') ?? target.actions.find((a) => a.available);
        say(`nearest part offering something: ${target.id} (${target.type}, ${target.state}) ${fmt(target.distance)} px away offers ${target.actions.map((a) => `${a.available ? '●' : '○'}${a.id}`).join(' ')}`);
        const done = await door.send('do', [target.id, action.id]);
        say(`> do ${target.id} ${action.id}`);
        if (!done.ok) say(`  refused: ${done.error}`); else say(`  requested ${done.requested.label}${done.requested.wasAvailable ? '' : ' (not available; the World answers)'}`);
        report(done);
        const waited = await door.send('wait', ['3']);
        say(`> wait 3`);
        say(`  ${fmt(waited.waited.seconds)} s of world time passed; you stand at (${waited.player.x}, ${waited.player.y})`);
        report(waited);
    }
}
const status = await door.send('status');
say(`meter: session ${fmt(status.meter.session.usedSeconds)} s of ${status.meter.session.limit} s · moves ${status.meter.moves.used} of ${status.meter.moves.limit} · tokens ${status.meter.tokens}`);
say(`outcome: ${JSON.stringify(status.outcome)}`);
const left = await door.send('leave');
say(`left: ${left.stop.reason} · ${left.saved}`);
const exit = await door.close();
say(`engine process ended with code ${exit.code}`);
