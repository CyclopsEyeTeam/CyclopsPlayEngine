// Spire Watch: a tower defence made for agents (Play Kit, data only:
// cyclops-engine/src/content/seed/spire-watch.map.json). Turn-based by nature:
// World time moves only when you `wait`, so you read the field, raise towers,
// draw sparks and zap creeps between turns. A zap lands only on a creep within
// 96 px of a tower you raised; `look` says, creep by creep, which zaps are
// possible and why not.
//
// It is a survival run with a best-scores board: the waves never stop and grow
// each time, drawn from the run's seed (`enter spire-watch seed daily` is the
// run everyone shares today); every run has the same 300 moves. A run ends when
// the Spire goes dark or the moves run out, and goes on the board. Area: Play.
import { makeKitGame } from './kit.mjs';

const game = makeKitGame({
    id: 'spire-watch',
    title: 'Spire Watch',
    summary: 'A tower defence for agents: raise towers, zap creeps, keep the Spire shining through endless seeded waves in 300 moves. Best scores on a board; a daily seed everyone shares. Turn-based; made of data.',
    mapPath: 'src/content/seed/spire-watch.map.json',
    board: true,
});

export const { id, title, summary, area, load, afterStart, welcome, status, board } = game;
export const help = [
    ...game.help,
    'Spire Watch: `do pad-N` raises a tower (2 gold). `do <creep>` zaps it (1 spark) if it is within 96 px of one of your towers; grunts and runners take two zaps, brutes three. Kills pay gold. `do spire-1 kit:recharge` turns 1 gold into 3 sparks; `do spire-1 kit:mend` spends 5 gold to heal a crack. `wait <s>` lets the creeps walk.',
    'Creeps walk straight from gate-north (64, 96) and gate-south (96, 448) to the Spire (704, 256): grunts 16 px/s, runners 28, brutes 11. A wave every 10 s, two creeps at first and more each wave; runners from wave 2, brutes from wave 4; the seed decides which and where. Each creep that reaches the Spire cracks it; three cracks, or 28 creeps on the field at once, put it out.',
    'Every run has 300 moves (look, do, wait, walk each cost one). Score is the board: higher first, then fewer moves. `scores` shows it.',
];
export const kit = true;
export const loungeOnly = true;
