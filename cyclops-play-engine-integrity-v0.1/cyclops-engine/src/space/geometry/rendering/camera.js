// Camera — world framing. Presentation, never truth.
//
// V0: a follow camera with a fixed offset above/behind its target and a
// fixed perspective. `smoothing <= 0` snaps (zero control latency, the
// reference's Rule Zero default). Produces view + projection matrices
// via pure mat4 functions — headless-testable, no GL needed.

import { lookAt, perspective } from './mat4.js';

// Elevation limits (radians above the target plane), shared by the
// relationship and its tests. With the default offset (7 up, 8 back):
// MIN keeps the camera ~2m above the floor looking slightly downward —
// never level (projection goes imprecise), never under the world;
// MAX stops ~13° short of straight-down — steep, but the look-at keeps
// a healthy horizontal component, never degenerate, never flipping.
export const ORBIT_PITCH_MIN = 0.12;
export const ORBIT_PITCH_MAX = 1.35;

// Canonical home yaw: 0 frames the authored offset exactly (default: from
// +z, looking north, so held-W walks up-screen away from the viewer).
// Restart, load, and Return Camera all restore home yaw + home pitch.
export const CAMERA_HOME_YAW = 0;

// Zoom limits: eye-to-target distance (m). Default framing is ~10.6 m.
export const ZOOM_MIN = 4;
export const ZOOM_MAX = 22;

export class Camera {
    constructor({ fovY = (60 * Math.PI) / 180, near = 0.1, far = 100, offset = { x: 0, y: 7, z: 8 }, smoothing = 0 } = {}) {
        this.fovY = fovY;
        this.near = near;
        this.far = far;
        this.offset = { ...offset };
        this.smoothing = smoothing;
        this.position = { x: 0, y: 7, z: 8 };
        this.viewportWidth = 1;
        this.viewportHeight = 1;
        // View relationship only: yaw around the framed target and pitch
        // (elevation of the offset above the target plane). Defaults
        // reproduce the exact legacy framing. Both retained on release —
        // the camera never snaps back behind the actor.
        this.orbitYaw = CAMERA_HOME_YAW;
        const radial = Math.sqrt(offset.x * offset.x + offset.y * offset.y + offset.z * offset.z);
        this.orbitDist = radial;
        this.orbitPitch = radial > 1e-9 ? Math.asin(offset.y / radial) : 0;
        this.orbitPitchHome = this.orbitPitch;
    }

    // Return Camera: restore the canonical home relationship around
    // whatever the camera frames next. Presentation state only — no
    // intent, no observation, no collision consequence, nothing
    // serialized. Immediate and deterministic: follow() re-seats the
    // position on the next render, so no animation system is needed.
    returnHome() {
        this.orbitYaw = CAMERA_HOME_YAW;
        this.orbitPitch = this.orbitPitchHome;
    }

    // View intent: rotate the camera relationship around its framed target
    // (yaw; positive swings the camera from +z toward +x) and change its
    // elevation (pitch, positive = higher). The GESTURE mapping lives in
    // InputSystem; this stays pure relationship math. Pitch is clamped so
    // the camera can neither flip, dive under the world, nor reach a
    // degenerate look-at. Emits no actor intent and no World observation.
    orbit(dYaw, dPitch = 0) {
        // Fail closed: a non-finite delta (malformed event, NaN drag)
        // changes nothing instead of poisoning the relationship.
        if (Number.isFinite(dYaw)) this.orbitYaw += dYaw;
        if (Number.isFinite(dPitch)) {
            this.orbitPitch = Math.min(
                ORBIT_PITCH_MAX,
                Math.max(ORBIT_PITCH_MIN, this.orbitPitch + dPitch),
            );
        }
    }

    // View intent: scale the eye-to-target distance by `factor` (< 1 is
    // closer), clamped to [ZOOM_MIN, ZOOM_MAX]. Yaw and pitch are kept;
    // offset and distance scale together, so the framing only grows or
    // shrinks. Non-finite or non-positive factors change nothing.
    zoom(factor) {
        if (!Number.isFinite(factor) || factor <= 0 || !(this.orbitDist > 1e-9)) return;
        const next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, this.orbitDist * factor));
        const k = next / this.orbitDist;
        this.offset = { x: this.offset.x * k, y: this.offset.y * k, z: this.offset.z * k };
        this.orbitDist = next;
    }

    // Base offset rotated about +Y by the orbit yaw and elevated by the
    // orbit pitch (home yaw/pitch = legacy framing, bit-exact: the home
    // ratios divide a value by itself). The authored XZ direction is
    // preserved; only yaw and elevation vary — never arbitrary XYZ.
    framedOffset() {
        const c = Math.cos(this.orbitYaw);
        const s = Math.sin(this.orbitYaw);
        const homeCos = Math.cos(this.orbitPitchHome);
        const scale = homeCos > 1e-9 ? Math.cos(this.orbitPitch) / homeCos : 0;
        return {
            x: (this.offset.x * c + this.offset.z * s) * scale,
            y: this.offset.y + this.orbitDist * (Math.sin(this.orbitPitch) - Math.sin(this.orbitPitchHome)),
            z: (-this.offset.x * s + this.offset.z * c) * scale,
        };
    }

    setViewport(width, height) {
        this.viewportWidth = width;
        this.viewportHeight = height;
    }

    /** Frame the target's position, optionally smoothing over `dt`. */
    follow(targetPosition, dt = 1 / 60) {
        const framed = this.framedOffset();
        const goal = {
            x: targetPosition.x + framed.x,
            y: targetPosition.y + framed.y,
            z: targetPosition.z + framed.z,
        };
        if (this.smoothing <= 0) {
            this.position = goal;
            return;
        }
        const t = 1 - Math.pow(1 - this.smoothing, dt * 60);
        this.position = {
            x: this.position.x + (goal.x - this.position.x) * t,
            y: this.position.y + (goal.y - this.position.y) * t,
            z: this.position.z + (goal.z - this.position.z) * t,
        };
    }

    viewMatrix(targetPosition) {
        return lookAt(this.position, targetPosition);
    }

    projectionMatrix() {
        return perspective(this.fovY, this.viewportWidth / this.viewportHeight, this.near, this.far);
    }
}
