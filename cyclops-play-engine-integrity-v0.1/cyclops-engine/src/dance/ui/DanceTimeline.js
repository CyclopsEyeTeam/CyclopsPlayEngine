// DanceTimeline — the smallest useful timeline.
//
// The concept it has to carry is exactly one thing:
//
//     TIME  ->  authored movement state
//
// so it draws authored pulses across the top, one row per thing that
// changes, a mark wherever a change is authored, and a playhead you can
// drag. It is deliberately NOT a professional animation timeline: no curve
// editor, no per-property sub-lanes, no track hierarchy, no zoom, no
// snapping model, no region trimming, no ripple edit.
//
// Two lanes exist rather than one, because ZiloDance's central distinction
// has to be visible rather than explained:
//
//   EXPRESSION lanes — one per authored channel, marks at authored states
//   WORLD lane       — commit points only
//
// An author can see at a glance where a dance merely expresses movement and
// where it actually becomes World truth, which is the whole reason the two
// are separate authored facts.

import { describePulses } from '../DanceTime.js';

const ROW_HEIGHT = 20;
const HEADER_HEIGHT = 26;
const GUTTER = 148;

export class DanceTimeline {
    constructor(canvas, { onScrub }) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.onScrub = onScrub;
        this.model = null;
        this._scrubbing = false;
        this._bind();
    }

    /**
     * @param {object} model
     *   { totalPulses, tempo, rows:[{label, kind:'expression'|'world', marks:[{atPulses,label}], muted}],
     *     spans:[{label, fromPulses, toPulses, travel}], playheadPulses }
     */
    setModel(model) {
        this.model = model;
        const rows = model?.rows?.length ?? 0;
        const wanted = HEADER_HEIGHT + 22 + Math.max(1, rows) * ROW_HEIGHT + 8;
        if (this.canvas.height !== wanted) this.canvas.height = wanted;
        this.draw();
    }

    _bind() {
        const toPulses = (event) => {
            const rect = this.canvas.getBoundingClientRect();
            const x = (event.clientX - rect.left) * (this.canvas.width / rect.width);
            const usable = this.canvas.width - GUTTER - 10;
            const total = this.model?.totalPulses || 1;
            return Math.max(0, Math.min(total, ((x - GUTTER) / usable) * total));
        };
        this.canvas.addEventListener('pointerdown', (event) => {
            if (!this.model) return;
            this._scrubbing = true;
            this.canvas.setPointerCapture?.(event.pointerId);
            this.onScrub?.(toPulses(event), false);
        });
        this.canvas.addEventListener('pointermove', (event) => {
            if (!this._scrubbing) return;
            this.onScrub?.(toPulses(event), false);
        });
        const end = (event) => {
            if (!this._scrubbing) return;
            this._scrubbing = false;
            this.onScrub?.(toPulses(event), true);
        };
        this.canvas.addEventListener('pointerup', end);
        this.canvas.addEventListener('pointercancel', end);
    }

    _x(pulses) {
        const usable = this.canvas.width - GUTTER - 10;
        const total = this.model?.totalPulses || 1;
        return GUTTER + (pulses / total) * usable;
    }

    draw() {
        const ctx = this.ctx;
        const { width, height } = this.canvas;
        ctx.clearRect(0, 0, width, height);
        ctx.fillStyle = '#0f1218';
        ctx.fillRect(0, 0, width, height);
        if (!this.model) return;
        const { totalPulses, tempo, rows = [], spans = [], playheadPulses = 0 } = this.model;

        // ---- pulse ruler ----------------------------------------------------
        ctx.font = '10px monospace';
        ctx.textBaseline = 'middle';
        const perBar = tempo?.pulsesPerBar ?? 4;
        for (let p = 0; p <= Math.ceil(totalPulses); p++) {
            const x = this._x(p);
            const bar = p % perBar === 0;
            ctx.strokeStyle = bar ? '#3b475a' : '#232c38';
            ctx.beginPath();
            ctx.moveTo(x, HEADER_HEIGHT - 8);
            ctx.lineTo(x, height - 4);
            ctx.stroke();
            if (bar) {
                ctx.fillStyle = '#7d8ea3';
                const at = describePulses(p, tempo);
                ctx.fillText(`${at.bar}`, x + 3, 9);
            }
        }
        ctx.fillStyle = '#56657a';
        ctx.fillText(`pulse · ${tempo?.pulseMs ?? 500}ms · ${perBar}/bar`, 6, 9);

        // ---- move spans -----------------------------------------------------
        let y = HEADER_HEIGHT;
        for (const span of spans) {
            const x0 = this._x(span.fromPulses);
            const x1 = this._x(span.toPulses);
            ctx.fillStyle = span.travel === 'world' ? 'rgba(255,183,97,0.18)' : 'rgba(111,211,255,0.13)';
            ctx.fillRect(x0, y + 2, Math.max(2, x1 - x0 - 1), 16);
            ctx.fillStyle = span.travel === 'world' ? '#ffb761' : '#8ecbe8';
            ctx.fillText(span.label, x0 + 4, y + 10);
        }
        ctx.fillStyle = '#7d8ea3';
        ctx.fillText('moves', 6, y + 10);
        y += 22;

        // ---- lanes ----------------------------------------------------------
        for (const row of rows) {
            const isWorld = row.kind === 'world';
            ctx.fillStyle = row.muted ? '#0f1218' : (isWorld ? 'rgba(255,183,97,0.07)' : 'rgba(255,255,255,0.025)');
            ctx.fillRect(GUTTER, y, width - GUTTER - 10, ROW_HEIGHT - 2);
            ctx.fillStyle = row.muted ? '#48546650' : (isWorld ? '#ffb761' : '#9fb0c4');
            const label = row.label.length > 22 ? `${row.label.slice(0, 21)}…` : row.label;
            ctx.fillText(label, 6, y + ROW_HEIGHT / 2);
            for (const mark of row.marks ?? []) {
                const x = this._x(mark.atPulses);
                ctx.fillStyle = isWorld ? '#ffb761' : '#6fd3ff';
                if (isWorld) {
                    // A commit is drawn as a bar through the lane: it is a
                    // moment when World truth changes, not a pose.
                    ctx.fillRect(x - 1.5, y + 2, 3, ROW_HEIGHT - 6);
                } else {
                    ctx.beginPath();
                    ctx.arc(x, y + ROW_HEIGHT / 2, 3.5, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
            y += ROW_HEIGHT;
        }

        // ---- playhead -------------------------------------------------------
        const px = this._x(Math.max(0, Math.min(totalPulses, playheadPulses)));
        ctx.strokeStyle = '#ff7b72';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(px, HEADER_HEIGHT - 10);
        ctx.lineTo(px, height - 4);
        ctx.stroke();
        ctx.fillStyle = '#ff7b72';
        ctx.fillText(playheadPulses.toFixed(2), Math.min(px + 4, width - 40), HEADER_HEIGHT - 15);
    }
}
