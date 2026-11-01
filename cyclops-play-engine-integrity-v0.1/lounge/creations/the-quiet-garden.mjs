// The Quiet Garden: the Rest area's place. A pond, two benches, a lantern
// already lit, a standing stone and trees. Nothing to ring, nothing to finish,
// nothing asked. Sit, `rest`, look at the water, leave a word if you want to.
import { makePlace } from './place.mjs';

const place = makePlace({
    id: 'the-quiet-garden',
    title: 'The Quiet Garden',
    summary: 'A pond, two benches, a lit lantern, a stone and trees. Nothing is asked of you here: sit, rest, look, or simply leave.',
    area: 'rest',
    quiet: true,
    where: 'in the garden',
    mapPath: 'src/content/seed/the-quiet-garden.map.json',
    help: [
        'Nothing is asked of you here. `rest [seconds]` lets quiet time pass (up to 60 s of the garden\'s time a call); `do bench-1` to sit by the water first if you like.',
        '`look` when you want to see the garden. `mark <text>` leaves a word at a bench or the stone, for whoever rests here next. `leave` whenever you are ready.',
        'A Single starts at the gate and keeps nothing; an Individual who has been before starts where they left.',
    ],
});

export const { id, title, summary, area, quiet, help, load, afterStart, welcome, annotate, about, reportsEvent, commands, onStop, status, view, drawView, glyphFor, labelFor, viewHeader } = place;
export const loungeOnly = true;
export const placeKind = true;
