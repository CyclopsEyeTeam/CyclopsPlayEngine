// RigSprite — a CyclopsMotion character drawn on an upright billboard in
// place of an entity's box. PRESENTATION ONLY: the rig player reads the
// entity's canonical Transform (position, as it changes) and is told
// nothing else; collision, support and movement never read the sprite.
//
// Each frame the bridge measures the ground the entity actually covered
// (so the walk cycle is timed to real travel and a planted foot does not
// skate), which way that motion runs across the screen (the character
// faces it), and its vertical speed on slopes. The rig player
// (vendor/cyclopsmotion) turns that into a pose; its Canvas view draws
// the pose into an offscreen canvas, which is uploaded as a texture and
// drawn on a quad that turns about the vertical axis to face the camera
// (a cylindrical billboard: it never tilts, so it stands on the floor).
//
// The pure parts (motion from positions, screen facing, quad corners)
// are exported for validation; the GL parts need a browser.

import { RigPlayer } from '../vendor/cyclopsmotion/player.js';
import { CanvasRigView } from '../vendor/cyclopsmotion/render.js';

/** Speed along the ground (m/s), horizontal velocity and vertical speed
 * from two successive positions `dt` seconds apart. */
export function motionFromPositions(prev, next, dt) {
    if (!prev || !(dt > 0)) return { speed: 0, vx: 0, vz: 0, vy: 0 };
    const vx = (next.x - prev.x) / dt, vz = (next.z - prev.z) / dt, vy = (next.y - prev.y) / dt;
    return { speed: Math.hypot(vx, vz), vx, vz, vy };
}

/** The camera's right-hand direction on the ground plane (unit x/z),
 * for an eye looking at a target. */
export function cameraRight(eye, target) {
    const fx = target.x - eye.x, fz = target.z - eye.z, len = Math.hypot(fx, fz) || 1;
    return { x: -fz / len, z: fx / len };
}

/** −1 when the motion runs left across the screen, 1 when right, 0 when
 * it runs mostly toward or away from the camera (keep the old facing). */
export function screenFacing(vx, vz, right, threshold = 0.25) {
    const speed = Math.hypot(vx, vz);
    if (speed < 1e-6) return 0;
    const across = (vx * right.x + vz * right.z) / speed;
    return Math.abs(across) < threshold ? 0 : Math.sign(across);
}

/** The billboard's four world corners (bottom-left, bottom-right,
 * top-right, top-left) for a quad `width` × `height` metres whose point
 * (u, v) — 0..1 across, 0..1 down — sits on `feet`. */
export function billboardCorners(feet, right, width, height, u, v) {
    const left = -u * width, rightEdge = (1 - u) * width, bottom = -(1 - v) * height, top = v * height;
    const at = (h, y) => [feet.x + right.x * h, feet.y + y, feet.z + right.z * h];
    return [at(left, bottom), at(rightEdge, bottom), at(rightEdge, top), at(left, top)];
}

const VERTEX = `
attribute vec3 aPosition;
attribute vec2 aUV;
uniform mat4 uVP;
varying vec2 vUV;
void main() { vUV = aUV; gl_Position = uVP * vec4(aPosition, 1.0); }`;
// Unlit, straight alpha; nearly transparent texels are dropped so they
// write no depth (the floor and solids still show through the gaps).
const FRAGMENT = `
precision mediump float;
uniform sampler2D uTexture;
uniform float uLight;
varying vec2 vUV;
void main() {
    vec4 c = texture2D(uTexture, vUV);
    if (c.a < 0.08) discard;
    gl_FragColor = vec4(c.rgb * uLight, c.a);
}`;

function compile(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`[RigSprite] shader: ${gl.getShaderInfoLog(shader)}`);
    return shader;
}

export class RigSprite {
    /**
     * `material`, `spec`: a CyclopsMotion material and its rig sidecar.
     * `metresTall`: the entity's height; `topPx`: the drawing's top in
     * material pixels (anchor y − topPx spans that height).
     * `motion`: rig-player motion settings in METRES (walkSpeed,
     * runSpeed, stride) — converted to material pixels here.
     */
    constructor({ material, spec, metresTall, topPx, motion = {}, seed = 7, pad = 60, texturePx = 512 }) {
        const anchor = spec.anchor ?? material.anchor;
        this.pxPerMetre = (anchor[1] - topPx) / metresTall;
        const ppm = this.pxPerMetre, roles = { ...spec.roles };
        if (motion.stride) roles.stride = motion.stride * ppm;
        this.player = new RigPlayer(material, { ...spec, roles }, {
            seed,
            motion: {
                ...(motion.walkSpeed ? { walkSpeed: motion.walkSpeed * ppm } : {}),
                ...(motion.runSpeed ? { runSpeed: motion.runSpeed * ppm } : {}),
            },
            life: { look: false },
        });
        // The texture covers the material plus `pad` px all round, so a
        // lean, a swing or a wide arm is never cut at the quad's edge.
        const [w, h] = this.player.rig.size;
        this.areaPx = [w + pad * 2, h + pad * 2];
        this.scale = texturePx / Math.max(...this.areaPx);
        this.anchorUV = [(anchor[0] + pad) / this.areaPx[0], (anchor[1] + pad) / this.areaPx[1]];
        this.sizeMetres = [this.areaPx[0] / ppm, this.areaPx[1] / ppm];
        this.pad = pad;
        this.view = new CanvasRigView(this.player.rig, { resolution: this.scale * 1.5 });
        this.ready = false;
        this.facing = 1;
        this.prev = null;
        this.lastMs = null;
        this.frame = null;
    }

    async prepare() {
        await this.view.prepare();
        this.canvas = document.createElement('canvas');
        this.canvas.width = Math.round(this.areaPx[0] * this.scale);
        this.canvas.height = Math.round(this.areaPx[1] * this.scale);
        this.ctx = this.canvas.getContext('2d');
        this.ready = true;
        return this;
    }

    /** Advance the rig from the entity's position at `nowMs`. */
    track(position, nowMs, right) {
        const dt = this.lastMs === null ? 0 : Math.min(0.1, (nowMs - this.lastMs) / 1000);
        const m = motionFromPositions(this.prev, position, dt);
        const turn = screenFacing(m.vx, m.vz, right);
        if (turn) this.facing = turn;
        this.frame = this.player.update(dt, {
            speed: m.speed * this.pxPerMetre,
            dirX: turn,
            grounded: true,
            vy: -m.vy * this.pxPerMetre,
        });
        this.prev = { x: position.x, y: position.y, z: position.z };
        this.lastMs = nowMs;
        return this.frame;
    }

    _glSetup(gl) {
        if (this.gl === gl) return;
        this.gl = gl;
        const program = gl.createProgram();
        gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
        gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`[RigSprite] link: ${gl.getProgramInfoLog(program)}`);
        this.program = program;
        this.loc = {
            pos: gl.getAttribLocation(program, 'aPosition'),
            uv: gl.getAttribLocation(program, 'aUV'),
            vp: gl.getUniformLocation(program, 'uVP'),
            tex: gl.getUniformLocation(program, 'uTexture'),
            light: gl.getUniformLocation(program, 'uLight'),
        };
        this.texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        this.positions = gl.createBuffer();
        this.uvs = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.uvs);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]), gl.STATIC_DRAW);
        this.indices = gl.createBuffer();
    }

    /**
     * Draw the current frame standing on `feet` (world point), facing the
     * camera. `restore()` hands the GL state back to the main renderer
     * (its program and attribute arrays; both may share locations).
     */
    draw(gl, vp, feet, right, restore, light = 1) {
        if (!this.ready || !this.frame) return;
        this._glSetup(gl);
        const ctx = this.ctx, s = this.scale;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        const anchor = this.player.rig.anchor;
        this.view.draw(ctx, this.frame, { x: (anchor[0] + this.pad) * s, y: (anchor[1] + this.pad) * s, scale: s });

        gl.useProgram(this.program);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.canvas);
        gl.uniform1i(this.loc.tex, 0);
        gl.uniform1f(this.loc.light, light);
        gl.uniformMatrix4fv(this.loc.vp, false, new Float32Array(vp));

        const corners = billboardCorners(feet, right, this.sizeMetres[0], this.sizeMetres[1], this.anchorUV[0], this.anchorUV[1]);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.positions);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners.flat()), gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(this.loc.pos);
        gl.vertexAttribPointer(this.loc.pos, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.uvs);
        gl.enableVertexAttribArray(this.loc.uv);
        gl.vertexAttribPointer(this.loc.uv, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indices);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), gl.DYNAMIC_DRAW);

        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
        gl.disable(gl.BLEND);
        restore();
    }
}
