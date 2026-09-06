// TrackPanel — Cyclops Motion's timeline (spec Part B: "small, readable —
// time ruler, tracks, keyframes, playhead; not a professional video editor
// imitation"). One canvas, drawn plainly: a ruler, one lane per track,
// diamond keyframe markers, a playhead line. No curve rendering (spec:
// "do NOT build a full curve editor") — a keyframe's `ease` is shown as a
// small letter badge (L/E), not a drawn curve.
//
// Responsiveness discipline (Part H, same pattern ArtCanvas/ColorPanel
// already establish): dragging a keyframe live-updates its time via
// `onKeyframeDrag` (no history entry) and commits ONE undo step via
// `onKeyframeDragCommitted` only on release. Scrubbing the playhead is
// pure UI state (`onScrub`) — Motion doesn't need undo for "where you
// looked," only for what you actually authored.
const LABEL_WIDTH = 130;
const ROW_HEIGHT = 28;
const RULER_HEIGHT = 24;
const KEYFRAME_HIT_RADIUS = 7;

export class TrackPanel {
    /**
     * @param {HTMLCanvasElement} canvas
     * @param {{
     *   getClip():object, getPlayheadMs():number, getSelectedKeyframe():{property:string,id:string}|null,
     *   getPixelsPerMs():number,
     *   onScrub(timeMs:number):void,
     *   onAddKeyframe(property:string, timeMs:number):void,
     *   onSelectKeyframe(property:string, id:string):void,
     *   onKeyframeDrag(property:string, id:string, timeMs:number):void,
     *   onKeyframeDragCommitted(property:string, id:string, fromT:number, toT:number):void,
     * }} options
     */
    constructor(canvas, options) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.options = options;
        this._dragging = null; // { property, id, fromT }
        this._scrubbing = false;

        canvas.addEventListener('pointerdown', (e) => this._onPointerDown(e));
        canvas.addEventListener('pointermove', (e) => this._onPointerMove(e));
        window.addEventListener('pointerup', () => this._onPointerUp());
    }

    _timeAtX(x) {
        const pxPerMs = this.options.getPixelsPerMs();
        return Math.max(0, (x - LABEL_WIDTH) / pxPerMs);
    }

    _xAtTime(t) {
        return LABEL_WIDTH + t * this.options.getPixelsPerMs();
    }

    _localPoint(evt) {
        const rect = this.canvas.getBoundingClientRect();
        // The timeline lives in a flexible authoring layout. Map CSS pixels
        // back to the canvas's authored coordinate space so a keyframe lands
        // on the time/track the author actually clicked even if the browser
        // has stretched the element.
        return {
            x: (evt.clientX - rect.left) * this.canvas.width / rect.width,
            y: (evt.clientY - rect.top) * this.canvas.height / rect.height,
        };
    }

    _rowAtY(y) {
        if (y < RULER_HEIGHT) return -1;
        return Math.floor((y - RULER_HEIGHT) / ROW_HEIGHT);
    }

    _onPointerDown(evt) {
        const { x, y } = this._localPoint(evt);
        const clip = this.options.getClip();

        if (y < RULER_HEIGHT) {
            this._scrubbing = true;
            this.options.onScrub(this._timeAtX(x));
            return;
        }

        const rowIndex = this._rowAtY(y);
        const track = clip.tracks[rowIndex];
        if (!track) return;

        const t = this._timeAtX(x);
        // Hit-test existing keyframes first (drag/select), else add a new one.
        for (const kf of track.keyframes) {
            const kx = this._xAtTime(kf.t);
            if (Math.abs(kx - x) <= KEYFRAME_HIT_RADIUS) {
                this._dragging = { property: track.property, id: kf.id, fromT: kf.t };
                this.options.onSelectKeyframe(track.property, kf.id);
                return;
            }
        }
        this.options.onAddKeyframe(track.property, Math.round(t));
    }

    _onPointerMove(evt) {
        const { x, y } = this._localPoint(evt);
        if (this._scrubbing) {
            this.options.onScrub(this._timeAtX(x));
            return;
        }
        if (this._dragging) {
            const t = Math.max(0, Math.round(this._timeAtX(x)));
            this.options.onKeyframeDrag(this._dragging.property, this._dragging.id, t);
        }
    }

    _onPointerUp() {
        if (this._dragging) {
            const clip = this.options.getClip();
            const track = clip.tracks.find((t) => t.property === this._dragging.property);
            const kf = track?.keyframes.find((k) => k.id === this._dragging.id);
            if (kf && kf.t !== this._dragging.fromT) {
                this.options.onKeyframeDragCommitted(this._dragging.property, this._dragging.id, this._dragging.fromT, kf.t);
            }
        }
        this._dragging = null;
        this._scrubbing = false;
    }

    render() {
        const clip = this.options.getClip();
        const pxPerMs = this.options.getPixelsPerMs();
        const selected = this.options.getSelectedKeyframe();
        const width = LABEL_WIDTH + Math.max(200, clip.duration * pxPerMs) + 20;
        const height = RULER_HEIGHT + Math.max(1, clip.tracks.length) * ROW_HEIGHT;
        this.canvas.width = width;
        this.canvas.height = height;
        const ctx = this.ctx;

        ctx.fillStyle = '#14181d';
        ctx.fillRect(0, 0, width, height);

        // Ruler
        ctx.fillStyle = '#181c22';
        ctx.fillRect(LABEL_WIDTH, 0, width - LABEL_WIDTH, RULER_HEIGHT);
        ctx.strokeStyle = '#3a4552';
        ctx.fillStyle = '#7f8a97';
        ctx.font = '10px monospace';
        const tickStep = pxPerMs > 0.5 ? 100 : 500;
        for (let t = 0; t <= clip.duration + tickStep; t += tickStep) {
            const x = this._xAtTime(t);
            ctx.beginPath();
            ctx.moveTo(x, RULER_HEIGHT - 6);
            ctx.lineTo(x, RULER_HEIGHT);
            ctx.stroke();
            ctx.fillText(`${t}ms`, x + 2, 10);
        }
        // Duration marker
        const durX = this._xAtTime(clip.duration);
        ctx.strokeStyle = '#5a6472';
        ctx.beginPath();
        ctx.moveTo(durX, 0);
        ctx.lineTo(durX, height);
        ctx.stroke();

        // Track lanes
        clip.tracks.forEach((track, i) => {
            const rowY = RULER_HEIGHT + i * ROW_HEIGHT;
            ctx.fillStyle = i % 2 === 0 ? '#181c22' : '#14181d';
            ctx.fillRect(0, rowY, width, ROW_HEIGHT);

            ctx.fillStyle = '#e4e7eb';
            ctx.font = '11px sans-serif';
            ctx.fillText(track.property, 6, rowY + ROW_HEIGHT / 2 + 4);

            ctx.strokeStyle = '#2c333b';
            ctx.beginPath();
            ctx.moveTo(LABEL_WIDTH, rowY + ROW_HEIGHT / 2);
            ctx.lineTo(width, rowY + ROW_HEIGHT / 2);
            ctx.stroke();

            for (const kf of track.keyframes) {
                const x = this._xAtTime(kf.t);
                const y = rowY + ROW_HEIGHT / 2;
                const isSelected = selected && selected.property === track.property && selected.id === kf.id;
                ctx.fillStyle = isSelected ? '#29b6f6' : '#66bb6a';
                ctx.beginPath();
                ctx.moveTo(x, y - 6);
                ctx.lineTo(x + 6, y);
                ctx.lineTo(x, y + 6);
                ctx.lineTo(x - 6, y);
                ctx.closePath();
                ctx.fill();
                if (kf.ease === 'easeInOut') {
                    ctx.fillStyle = '#0f1216';
                    ctx.font = '8px monospace';
                    ctx.fillText('E', x - 2, y + 3);
                }
            }
        });

        // Playhead
        const playX = this._xAtTime(this.options.getPlayheadMs());
        ctx.strokeStyle = '#ffd54f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(playX, 0);
        ctx.lineTo(playX, height);
        ctx.stroke();
        ctx.lineWidth = 1;
    }
}
