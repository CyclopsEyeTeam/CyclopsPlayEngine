// Camera — world-to-screen framing.
//
// Cyclops Rule Zero says camera response should feel immediate. By default
// this camera snaps exactly to its follow target every frame (zero lag).
// A very small amount of smoothing can be enabled via `smoothing` (0 = no
// smoothing/instant, higher = softer), but the default is 0 specifically
// to avoid introducing unnecessary control latency.
//
// v0.1.1 note (spec section 17, "the camera is also presentation"): the
// camera carries its own `presentationOffset`, added on top of wherever
// `follow()` would otherwise put it. This is the seam a future reactive
// response (e.g. a world-level impact causing a brief camera shake) could
// use to nudge the camera WITHOUT touching authoritative world state —
// exactly the same principle as an entity's shake offset. Nothing in
// v0.1.1's test content actually drives this yet; it's here so adding
// that later doesn't require restructuring Camera.
//
// Cyclops Map note: `zoom` (default 1, meaning "exactly what runtime always
// looked like") is what lets the editor's viewport zoom in/out using this
// SAME Camera/CanvasRenderer pair (Rule One: the editor renders the actual
// rendering architecture, not an approximation of it) instead of a second,
// editor-only camera concept. `this.x/this.y` are always the world position
// at the viewport's top-left corner; `zoom` scales world distances down to
// screen pixels from there. Nothing in v0.1/v0.1.1 gameplay ever sets zoom
// away from 1, so runtime rendering is pixel-identical to before this existed.

export class Camera {
    constructor({ viewportWidth, viewportHeight, smoothing = 0, zoom = 1, axisY = 1 } = {}) {
        this.x = 0;
        this.y = 0;
        this.viewportWidth = viewportWidth;
        this.viewportHeight = viewportHeight;
        this.smoothing = smoothing; // 0..1 per-second convergence factor; 0 = snap instantly
        this.zoom = zoom;
        // Render-view orientation, not World state. Primary cameras use +1.
        // ReflectionSystem derives a transient -1 view across a horizontal
        // Surface plane; no authored second camera is kept in sync.
        this.axisY = axisY === -1 ? -1 : 1;
        this.presentationOffset = { x: 0, y: 0 };
    }

    /** A future presentation response could call this; not exercised by v0.1.1 content. */
    setPresentationOffset(x, y) {
        this.presentationOffset.x = x;
        this.presentationOffset.y = y;
    }

    /** Center the camera on `position`, optionally smoothing over `dt` seconds. */
    follow(position, dt) {
        const targetX = position.x - this.viewportWidth / this.zoom / 2 + this.presentationOffset.x;
        const targetY = position.y - this.viewportHeight / this.zoom / 2 + this.presentationOffset.y;

        if (this.smoothing <= 0) {
            this.x = targetX;
            this.y = targetY;
            return;
        }

        const t = 1 - Math.pow(1 - this.smoothing, dt * 60);
        this.x += (targetX - this.x) * t;
        this.y += (targetY - this.y) * t;
    }

    worldToScreen(worldX, worldY) {
        return {
            x: (worldX - this.x) * this.zoom,
            y: this.axisY === -1
                ? (this.y - worldY) * this.zoom
                : (worldY - this.y) * this.zoom,
        };
    }

    screenToWorld(screenX, screenY) {
        return {
            x: screenX / this.zoom + this.x,
            y: this.axisY === -1
                ? this.y - screenY / this.zoom
                : screenY / this.zoom + this.y,
        };
    }

    /** Current visible world bounds, independent of view orientation. */
    getVisibleWorldBounds() {
        const a = this.screenToWorld(0, 0);
        const b = this.screenToWorld(this.viewportWidth, this.viewportHeight);
        return {
            minX: Math.min(a.x, b.x),
            maxX: Math.max(a.x, b.x),
            minY: Math.min(a.y, b.y),
            maxY: Math.max(a.y, b.y),
        };
    }

    /**
     * Derive a reflected render view from this camera and one horizontal
     * world plane. The returned Camera is transient render context: it
     * shares no mutable state with the primary view and never updates World.
     */
    reflectedAcrossHorizontalPlane(worldY) {
        if (!Number.isFinite(worldY)) return null;
        const reflected = new Camera({
            viewportWidth: this.viewportWidth,
            viewportHeight: this.viewportHeight,
            smoothing: 0,
            zoom: this.zoom,
            axisY: this.axisY * -1,
        });
        reflected.x = this.x;
        reflected.y = 2 * worldY - this.y;
        reflected.presentationOffset = { ...this.presentationOffset };
        reflected.derivedFrom = Object.freeze({ kind: 'planar-reflection', planeY: worldY });
        return reflected;
    }
}
