// WebGLRenderer — the V0 minimal backend: one unit box, one light.
//
// Hand-rolled WebGL1 per docs/backend-evaluation.md. Owns no scene state:
// every per-frame value (MVP matrices, colours) derives from the
// FrameState it is given. Entities render in id order with a fixed clear
// colour, so the same World always produces the same frame.
//
// Drawn per entity with a `renderable` component:
//   renderable: { kind: 'box', size: {x, y, z} }   — origin at box CENTRE
//   renderable: { kind: 'disc', size: {x: r, y: h, z: r} } — unit cylinder
//     radius 1, height 1, origin at centre (diagnostic lab orbs: the drawn
//     radius IS the blocking sphere radius)
//   renderable: { kind: 'floor', size: {x, z} }    — top surface at y = 0
// Entities without `renderable` are skipped (logic-only, e.g. TestHook).
// Appearance (colour/emissive) comes from `frameState.presentation`.

import { Renderer } from './renderer.js';
import { modelOf, multiply, translation, scaling } from './mat4.js';
import { triangulate, expandedBoundaryLoop, circleEnvelopeLoop } from '../geometry.js';
import { pulseRadius, refusedPulseRadius, pulseGlow } from '../clickResponse.js';
import { cameraRight } from './rigSprite.js';

// DEBUG-ONLY collision overlay (?debug=collision): mirrors the default
// actor radius World.isPoseFree enforces. Gameplay never reads this.
const COLLISION_DEBUG_MARGIN = 0.35;
const COLLISION_DEBUG_WIDTH = 0.035;

// Flat up-facing ribbon around an ordered XZ loop: the drawn expanded
// boundary. Outward push runs centroid-away (loops here are convex
// rounded rectangles, so this matches the true normal to well under a
// millimetre at debug ribbon width). y is the actor's clearance plane.
function boundaryRibbonMesh(loop, y, width) {
    let cx = 0, cz = 0;
    for (const [x, z] of loop) { cx += x; cz += z; }
    cx /= loop.length; cz /= loop.length;
    const positions = [], normals = [], indices = [];
    const n = loop.length;
    for (let i = 0; i < n; i++) {
        const [x, z] = loop[i];
        let ox = x - cx, oz = z - cz;
        const len = Math.sqrt(ox * ox + oz * oz) || 1;
        ox /= len; oz /= len;
        positions.push(x, y, z, x + ox * width, y, z + oz * width);
        normals.push(0, 1, 0, 0, 1, 0);
        const a = i * 2, b = ((i + 1) % n) * 2;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
    return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint16Array(indices) };
}

const VERTEX_SHADER = `
attribute vec3 aPosition;
attribute vec3 aNormal;
uniform mat4 uMVP;
uniform mat4 uModel;
varying vec3 vNormal;
void main() {
    vNormal = mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * aNormal;
    gl_Position = uMVP * vec4(aPosition, 1.0);
}`;

const FRAGMENT_SHADER = `
precision mediump float;
uniform vec3 uColor;
uniform float uEmissive;
uniform vec3 uLightDir;
varying vec3 vNormal;
void main() {
    float lambert = max(dot(normalize(vNormal), normalize(uLightDir)), 0.0);
    vec3 lit = uColor * (0.35 + 0.65 * lambert) + uColor * uEmissive;
    gl_FragColor = vec4(lit, 1.0);
}`;

// Wedge prism in author units (scale baked into vertices; the model
// matrix then carries translation + yaw only). Top face is the authored
// slope plane — depiction and support read the same numbers. Faces are
// quads with outward normals like the box mesh; a zero-height end face
// (ramp rising from the ground) is skipped, never drawn degenerate.
function wedgeMesh(solid) {
    const s = solid.transform.scale;
    const hx = (solid.size.x / 2) * s, hy = (solid.size.y / 2) * s, hz = (solid.size.z / 2) * s;
    const lo = solid.slope.lowTop * s, hi = solid.slope.highTop * s;
    const quads = [];
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const quad = (corners) => {
        // Outward by construction: the lower-half centre is strictly
        // inside the prism, so a normal pointing back toward it is
        // flipped, whatever the corner order. (Winding is irrelevant:
        // face culling stays disabled, as for boxes.)
        const e1 = sub(corners[1], corners[0]), e2 = sub(corners[3], corners[0]);
        let n = cross(e1, e2);
        const l = Math.sqrt(dot(n, n)) || 1;
        n = [n[0] / l, n[1] / l, n[2] / l];
        // Strictly interior reference: below the top plane everywhere
        // yet above the bottom whenever the wedge has any volume.
        const yIn = -hy + Math.min(Math.max(lo, hi) / 2, hy / 2);
        const centre = [
            (corners[0][0] + corners[1][0] + corners[2][0] + corners[3][0]) / 4,
            (corners[0][1] + corners[1][1] + corners[2][1] + corners[3][1]) / 4 - yIn,
            (corners[0][2] + corners[1][2] + corners[2][2] + corners[3][2]) / 4,
        ];
        if (dot(n, centre) < 0) n = [-n[0], -n[1], -n[2]];
        quads.push({ n, corners });
    };
    if (solid.slope.axis === 'x') {
        const yL = -hy + lo, yH = -hy + hi;
        // Bottom, sloped top, low/high ends, two long sides.
        quad([[-hx, -hy, hz], [-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz]]);
        quad([[-hx, yL, -hz], [hx, yH, -hz], [hx, yH, hz], [-hx, yL, hz]]);
        if (lo > 1e-9) quad([[-hx, -hy, hz], [-hx, -hy, -hz], [-hx, yL, -hz], [-hx, yL, hz]]);
        quad([[hx, -hy, -hz], [hx, -hy, hz], [hx, yH, hz], [hx, yH, -hz]]);
        quad([[-hx, -hy, hz], [-hx, yL, hz], [hx, yH, hz], [hx, -hy, hz]]);
        quad([[hx, -hy, -hz], [hx, yH, -hz], [-hx, yL, -hz], [-hx, -hy, -hz]]);
    } else {
        const yL = -hy + lo, yH = -hy + hi;
        quad([[-hx, -hy, hz], [-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz]]);
        quad([[-hx, yL, -hz], [-hx, yL, hz], [hx, yH, hz], [hx, yH, -hz]]);
        if (lo > 1e-9) quad([[-hx, -hy, -hz], [hx, -hy, -hz], [hx, yL, -hz], [-hx, yL, -hz]]);
        quad([[hx, yH, hz], [hx, -hy, hz], [-hx, -hy, hz], [-hx, yH, hz]]);
        quad([[-hx, yL, -hz], [-hx, -hy, -hz], [-hx, -hy, hz], [-hx, yL, hz]]);
        quad([[hx, -hy, hz], [hx, -hy, -hz], [hx, yH, -hz], [hx, yH, hz]]);
    }
    const positions = [], normals = [], indices = [];
    quads.forEach((face, f) => {
        face.corners.forEach((corner) => {
            positions.push(...corner);
            normals.push(...face.n);
        });
        const base = f * 4;
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    });
    return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint16Array(indices) };
}

// Upright cylinder solid in author units (scale baked into vertices,
// like wedgeMesh; the model matrix carries translation + yaw only):
// 24 side quads with radial normals, plus top and bottom fans with
// flat normals. Depiction and collision read the same radius/height.
function cylinderSolidMesh(solid) {
    const segments = 24;
    const s = solid.transform.scale;
    const r = (solid.size.x / 2) * s, hy = (solid.size.y / 2) * s;
    const positions = [], normals = [], indices = [];
    const vert = (p, n) => { positions.push(...p); normals.push(...n); return positions.length / 3 - 1; };
    for (let i = 0; i < segments; i++) {
        const a0 = (2 * Math.PI * i) / segments, a1 = (2 * Math.PI * (i + 1)) / segments;
        const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
        const b = vert([r * c0, -hy, r * s0], [c0, 0, s0]);
        vert([r * c1, -hy, r * s1], [c1, 0, s1]);
        vert([r * c1, hy, r * s1], [c1, 0, s1]);
        vert([r * c0, hy, r * s0], [c0, 0, s0]);
        indices.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    for (const [y, ny] of [[hy, 1], [-hy, -1]]) {
        const centre = vert([0, y, 0], [0, ny, 0]);
        for (let i = 0; i < segments; i++) {
            const a0 = (2 * Math.PI * i) / segments, a1 = (2 * Math.PI * (i + 1)) / segments;
            const p0 = vert([r * Math.cos(a0), y, r * Math.sin(a0)], [0, ny, 0]);
            const p1 = vert([r * Math.cos(a1), y, r * Math.sin(a1)], [0, ny, 0]);
            indices.push(centre, p0, p1);
        }
    }
    return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint16Array(indices) };
}

// Flat unit ring in the XZ plane (inner 0.78, outer 1.0, up-facing):
// the click-pulse mesh. One shared buffer; each pulse scales it by its
// current radius and sits it exactly on its canonical hit position.
function unitRingMesh() {
    const segments = 24;
    const positions = [], normals = [], indices = [];
    for (let i = 0; i < segments; i++) {
        const a0 = (i / segments) * Math.PI * 2;
        const a1 = ((i + 1) / segments) * Math.PI * 2;
        positions.push(0.78 * Math.cos(a0), 0, 0.78 * Math.sin(a0));
        positions.push(Math.cos(a0), 0, Math.sin(a0));
        positions.push(Math.cos(a1), 0, Math.sin(a1));
        positions.push(0.78 * Math.cos(a1), 0, 0.78 * Math.sin(a1));
        for (let k = 0; k < 4; k++) normals.push(0, 1, 0);
        const base = i * 4;
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint16Array(indices) };
}

// Unit cylinder centred on origin (radius 1, height 1, XZ plane, 24
// sides): side quads with radial normals plus flat caps. One shared
// buffer; each disc scales it by (radius, height, radius).
function unitCylinderMesh() {
    const segments = 24;
    const positions = [], normals = [], indices = [];
    for (let i = 0; i < segments; i++) {
        const a0 = (i / segments) * Math.PI * 2;
        const a1 = ((i + 1) / segments) * Math.PI * 2;
        const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
        const base = positions.length / 3;
        positions.push(c0, -0.5, s0, c1, -0.5, s1, c1, 0.5, s1, c0, 0.5, s0);
        normals.push(c0, 0, s0, c1, 0, s1, c1, 0, s1, c0, 0, s0);
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    const cap = (y, up) => {
        const base = positions.length / 3;
        positions.push(0, y, 0);
        normals.push(0, up, 0);
        for (let i = 0; i < segments; i++) {
            const a0 = (i / segments) * Math.PI * 2;
            const a1 = ((i + 1) / segments) * Math.PI * 2;
            positions.push(Math.cos(a0), y, Math.sin(a0));
            normals.push(0, up, 0);
            positions.push(Math.cos(a1), y, Math.sin(a1));
            normals.push(0, up, 0);
            const b = base + 1 + i * 2;
            if (up > 0) indices.push(base, b, b + 1);
            else indices.push(base, b + 1, b);
        }
    };
    cap(0.5, 1);
    cap(-0.5, -1);
    return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint16Array(indices) };
}

// Unit box centred on origin: 24 verts (4 per face), with face normals.
function unitBoxMesh() {
    const faces = [
        { n: [1, 0, 0], corners: [[.5, -.5, -.5], [.5, .5, -.5], [.5, .5, .5], [.5, -.5, .5]] },
        { n: [-1, 0, 0], corners: [[-.5, -.5, .5], [-.5, .5, .5], [-.5, .5, -.5], [-.5, -.5, -.5]] },
        { n: [0, 1, 0], corners: [[-.5, .5, -.5], [-.5, .5, .5], [.5, .5, .5], [.5, .5, -.5]] },
        { n: [0, -1, 0], corners: [[-.5, -.5, .5], [-.5, -.5, -.5], [.5, -.5, -.5], [.5, -.5, .5]] },
        { n: [0, 0, 1], corners: [[-.5, -.5, .5], [.5, -.5, .5], [.5, .5, .5], [-.5, .5, .5]] },
        { n: [0, 0, -1], corners: [[.5, -.5, -.5], [-.5, -.5, -.5], [-.5, .5, -.5], [.5, .5, -.5]] },
    ];
    const positions = [], normals = [], indices = [];
    faces.forEach((face, f) => {
        face.corners.forEach((corner) => {
            positions.push(...corner);
            normals.push(...face.n);
        });
        const base = f * 4;
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    });
    return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint16Array(indices) };
}

function compile(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(`[WebGLRenderer] shader compile failed: ${gl.getShaderInfoLog(shader)}`);
    }
    return shader;
}

export class WebGLRenderer extends Renderer {
    constructor(canvas) {
        super();
        this.canvas = canvas;
        const gl = canvas.getContext('webgl', { antialias: true });
        if (!gl) throw new Error('[WebGLRenderer] WebGL unavailable in this browser');
        this.gl = gl;

        const program = gl.createProgram();
        gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER));
        gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER));
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            throw new Error(`[WebGLRenderer] program link failed: ${gl.getProgramInfoLog(program)}`);
        }
        gl.useProgram(program);
        this.program = program;

        const mesh = unitBoxMesh();
        this._boxPositions = mesh.positions;
        this._boxNormals = mesh.normals;
        this._boxIndices = mesh.indices;
        const ring = unitRingMesh();
        this._ringPositions = ring.positions;
        this._ringNormals = ring.normals;
        this._ringIndices = ring.indices;
        const cyl = unitCylinderMesh();
        this._cylPositions = cyl.positions;
        this._cylNormals = cyl.normals;
        this._cylIndices = cyl.indices;
        this._floorCache = null;
        this._boundIndexCount = mesh.indices.length;
        // entity id → RigSprite (rigSprite.js): an entity listed here is
        // drawn as its animated character instead of its box.
        this.rigSprites = new Map();

        this._posLoc = gl.getAttribLocation(program, 'aPosition');
        gl.enableVertexAttribArray(this._posLoc);
        this._normLoc = gl.getAttribLocation(program, 'aNormal');
        gl.enableVertexAttribArray(this._normLoc);

        this.loc = {
            mvp: gl.getUniformLocation(program, 'uMVP'),
            model: gl.getUniformLocation(program, 'uModel'),
            color: gl.getUniformLocation(program, 'uColor'),
            emissive: gl.getUniformLocation(program, 'uEmissive'),
            lightDir: gl.getUniformLocation(program, 'uLightDir'),
        };
        this.indexCount = mesh.indices.length;

        gl.enable(gl.DEPTH_TEST);
        gl.clearColor(0.05, 0.06, 0.09, 1.0);
    }

    /** Local-to-world for a box: unit box scaled to size, yawed and
     * placed by the canonical Transform. Yaw here is the same yaw
     * collision honours — depiction and constraint agree by construction. */
    modelForBox(transform, size) {
        const base = modelOf(transform);
        return multiply(base, [
            size.x, 0, 0, 0,
            0, size.y, 0, 0,
            0, 0, size.z, 0,
            0, 0, 0, 1,
        ]);
    }

    /** Local-to-world for an entity box renderable. */
    modelFor(entity) {
        const r = entity.components.renderable;
        return this.modelForBox(entity.transform, r.size ?? { x: 1, y: 1, z: 1 });
    }

    /** Local-to-world for an authored or derived solid. */
    modelForSolid(solid) {
        // Wedge meshes bake size into vertices (the slope varies per
        // solid), so the model carries translation + yaw only.
        if (solid.kind === 'wedge' || solid.kind === 'cylinder') return modelOf(solid.transform);
        const s = solid.transform.scale;
        return this.modelForBox(solid.transform, {
            x: solid.size.x * s,
            y: solid.size.y * s,
            z: solid.size.z * s,
        });
    }

    /** Prism mesh per wedge solid, cached by id (solids are immutable). */
    _wedgeBuffers(solid) {
        if (!this._wedgeCache) this._wedgeCache = new Map();
        let entry = this._wedgeCache.get(solid.id);
        if (!entry) {
            const mesh = wedgeMesh(solid);
            entry = {
                positions: mesh.positions,
                normals: mesh.normals,
                indices: mesh.indices,
                count: mesh.indices.length,
            };
            this._wedgeCache.set(solid.id, entry);
        }
        return entry;
    }

    /** 24-segment cylinder mesh per cylinder solid, cached by id (solids are immutable). */
    _cylinderBuffers(solid) {
        if (!this._cylinderCache) this._cylinderCache = new Map();
        let entry = this._cylinderCache.get(solid.id);
        if (!entry) {
            const mesh = cylinderSolidMesh(solid);
            entry = {
                positions: mesh.positions,
                normals: mesh.normals,
                indices: mesh.indices,
                count: mesh.indices.length,
            };
            this._cylinderCache.set(solid.id, entry);
        }
        return entry;
    }

    _bindMesh(positions, normals, indices) {
        const gl = this.gl;
        const buffer = (data, target) => {
            const b = gl.createBuffer();
            gl.bindBuffer(target, b);
            gl.bufferData(target, data, gl.STATIC_DRAW);
        };
        buffer(positions, gl.ARRAY_BUFFER);
        gl.vertexAttribPointer(this._posLoc, 3, gl.FLOAT, false, 0, 0);
        buffer(normals, gl.ARRAY_BUFFER);
        gl.vertexAttribPointer(this._normLoc, 3, gl.FLOAT, false, 0, 0);
        buffer(indices, gl.ELEMENT_ARRAY_BUFFER);
    }

    _draw(model, appearance, vp) {
        const gl = this.gl;
        gl.uniformMatrix4fv(this.loc.mvp, false, new Float32Array(multiply(vp, model)));
        gl.uniformMatrix4fv(this.loc.model, false, new Float32Array(model));
        gl.uniform3fv(this.loc.color, new Float32Array(appearance.color));
        gl.uniform1f(this.loc.emissive, appearance.emissive ?? 0);
        gl.drawElements(gl.TRIANGLES, this._boundIndexCount, gl.UNSIGNED_SHORT, 0);
    }

    /** Floor mesh buffers for one world, derived from its footprint. */
    _floorBuffers(world) {
        if (this._floorCache?.world === world) return this._floorCache;
        const triangles = triangulate(world.space.footprint);
        const positions = [];
        const normals = [];
        for (const [x, z] of world.space.footprint) {
            positions.push(x, 0, z);
            normals.push(0, 1, 0);
        }
        const entry = {
            world,
            positions: new Float32Array(positions),
            normals: new Float32Array(normals),
            indices: new Uint16Array(triangles.flat()),
            count: triangles.length * 3,
        };
        this._floorCache = entry;
        return entry;
    }

    renderFrame(frameState) {
        const gl = this.gl;
        const { world, camera, cameraTarget, presentation } = frameState;
        gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

        const view = camera.viewMatrix(cameraTarget);
        const projection = camera.projectionMatrix();
        const vp = multiply(projection, view);

        gl.uniform3f(this.loc.lightDir, 0.4, 0.8, 0.35);

        // Fixed draw order: floor (from the footprint — the same truth
        // containment uses), then solids by id, then entities by id.
        // The same World always produces the same frame.
        const floor = this._floorBuffers(world);
        this._bindMesh(floor.positions, floor.normals, floor.indices);
        this._boundIndexCount = floor.count;
        this._draw([
            1, 0, 0, 0,
            0, 1, 0, 0,
            0, 0, 1, 0,
            0, 0, 0, 1,
        ], presentation.appearanceForSpace(world.space), vp);

        for (const solid of world.allSolids()) {
            if (solid.kind === 'wedge' || solid.kind === 'cylinder') {
                const mesh = solid.kind === 'wedge' ? this._wedgeBuffers(solid) : this._cylinderBuffers(solid);
                this._bindMesh(mesh.positions, mesh.normals, mesh.indices);
                this._boundIndexCount = mesh.count;
            } else {
                this._bindMesh(this._boxPositions, this._boxNormals, this._boxIndices);
                this._boundIndexCount = this.indexCount;
            }
            this._draw(this.modelForSolid(solid), presentation.appearanceForSolid(solid), vp);
        }

        for (const entity of world.orderedEntities()) {
            const r = entity.components.renderable;
            if (!r || this.rigSprites.has(entity.id)) continue;
            if (r.kind === 'disc') {
                this._bindMesh(this._cylPositions, this._cylNormals, this._cylIndices);
                this._boundIndexCount = this._cylIndices.length;
            } else {
                this._bindMesh(this._boxPositions, this._boxNormals, this._boxIndices);
                this._boundIndexCount = this.indexCount;
            }
            this._draw(this.modelFor(entity), presentation.appearanceFor(entity), vp);
        }

        // Rigged characters after the solids (depth-tested, so walls in
        // front still hide them), standing on the entity's feet and
        // turned to face the camera. Presentation only.
        if (this.rigSprites.size > 0) {
            const right = cameraRight(camera.position, cameraTarget);
            for (const [id, sprite] of this.rigSprites) {
                const entity = world.getEntity(id);
                if (!entity) continue;
                const p = entity.transform.position;
                const halfH = entity.components.collision?.halfExtents?.y ?? (entity.components.renderable?.size?.y ?? 0) / 2;
                sprite.track(p, frameState.nowMs ?? performance.now(), right);
                sprite.draw(gl, vp, { x: p.x, y: p.y - halfH, z: p.z }, right, () => {
                    gl.useProgram(this.program);
                    gl.enableVertexAttribArray(this._posLoc);
                    gl.enableVertexAttribArray(this._normLoc);
                });
            }
        }

        // Click pulses last: each is projected from its stored WORLD hit
        // every frame (orbiting re-projects; the origin never moves), with
        // depth testing off so the transient ring reads instantly against
        // any surface. Absent frameState.pulses draws nothing — older
        // callers are unaffected.
        const pulses = frameState.pulses ?? [];
        if (pulses.length > 0) {
            this._bindMesh(this._ringPositions, this._ringNormals, this._ringIndices);
            this._boundIndexCount = this._ringIndices.length;
            gl.disable(gl.DEPTH_TEST);
            for (const pulse of pulses) {
                const at = pulse.hit.position;
                const model = multiply(
                    translation(at.x, at.y + 0.02, at.z),
                    scaling(pulse.refused ? refusedPulseRadius(pulse.age) : pulseRadius(pulse.age)),
                );
                this._draw(model, { color: pulse.refused ? [1.0, 0.25, 0.12] : [1.0, 0.88, 0.66], emissive: 1.5 * pulseGlow(pulse.age) }, vp);
            }
            gl.enable(gl.DEPTH_TEST);
        }

        // Persistent ground rings (units mode: the selection). Each is
        // { position: {x, y, z}, radius, color }, drawn like a pulse at
        // full glow. Absent frameState.rings draws nothing.
        const rings = frameState.rings ?? [];
        if (rings.length > 0) {
            this._bindMesh(this._ringPositions, this._ringNormals, this._ringIndices);
            this._boundIndexCount = this._ringIndices.length;
            gl.disable(gl.DEPTH_TEST);
            for (const ring of rings) {
                const at = ring.position;
                const model = multiply(translation(at.x, at.y + 0.02, at.z), scaling(ring.radius));
                this._draw(model, { color: ring.color, emissive: 1.2 }, vp);
            }
            gl.enable(gl.DEPTH_TEST);
        }

        // DEBUG ONLY (?debug=collision): expanded obstacle boundaries
        // (amber ribbons at the actor's clearance plane, one per box
        // solid) plus the actor's own margin ring (cyan). Depth testing
        // stays off so rings read through geometry. Absent
        // frameState.collisionDebug draws nothing — gameplay rendering
        // is byte-identical with the flag off.
        if (frameState.collisionDebug) {
            const actor = frameState.debugActor ?? null;
            const sliceY = (actor ? actor.feetY : 0) + 0.02;
            gl.disable(gl.DEPTH_TEST);
            for (const solid of world.allSolids()) {
                if (solid.kind !== 'box' && solid.kind !== 'cylinder') continue; // wedges: slope makes one XZ loop dishonest
                const s = solid.transform.scale;
                const loop = solid.kind === 'cylinder'
                    ? circleEnvelopeLoop(solid.transform.position.x, solid.transform.position.z,
                        (solid.size.x / 2) * s + COLLISION_DEBUG_MARGIN)
                    : expandedBoundaryLoop(
                        solid.transform.position.x, solid.transform.position.z,
                        (solid.size.x / 2) * s, (solid.size.z / 2) * s,
                        solid.transform.yaw, COLLISION_DEBUG_MARGIN);
                const ribbon = boundaryRibbonMesh(loop, sliceY, COLLISION_DEBUG_WIDTH);
                this._bindMesh(ribbon.positions, ribbon.normals, ribbon.indices);
                this._boundIndexCount = ribbon.indices.length;
                this._draw([
                    1, 0, 0, 0,
                    0, 1, 0, 0,
                    0, 0, 1, 0,
                    0, 0, 0, 1,
                ], { color: [1.0, 0.72, 0.2], emissive: 0.9 }, vp);
            }
            if (actor) {
                this._bindMesh(this._ringPositions, this._ringNormals, this._ringIndices);
                this._boundIndexCount = this._ringIndices.length;
                const model = multiply(
                    translation(actor.x, sliceY, actor.z),
                    scaling(COLLISION_DEBUG_MARGIN),
                );
                this._draw(model, { color: [0.3, 0.85, 1.0], emissive: 0.9 }, vp);
            }
            // DEBUG ONLY: movement vectors — desired white, flow amber
            // (only when Flow is active), awareness-shaped green — plus
            // the surface normal (red tick) and tangent (blue tick) Flow
            // decomposed against, the awareness-radius ring, and the
            // nearest-point dot. Same flag, same depth-off pass; absent
            // debugAwareness draws nothing beyond the collision rings.
            const aware = frameState.debugAwareness ?? null;
            if (aware && actor) {
                const seg = (x1, z1, x2, z2, hw) => {
                    const dx = x2 - x1, dz = z2 - z1;
                    const len = Math.sqrt(dx * dx + dz * dz) || 1;
                    const px = -dz / len * hw, pz = dx / len * hw;
                    return {
                        positions: new Float32Array([x1 + px, sliceY, z1 + pz, x1 - px, sliceY, z1 - pz, x2 + px, sliceY, z2 + pz, x2 - px, sliceY, z2 - pz]),
                        normals: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]),
                        indices: new Uint16Array([0, 1, 2, 1, 3, 2]),
                    };
                };
                const L = 0.9;
                const dw = seg(aware.px, aware.pz, aware.px + aware.dx * L, aware.pz + aware.dz * L, 0.02);
                this._bindMesh(dw.positions, dw.normals, dw.indices);
                this._boundIndexCount = dw.indices.length;
                this._draw([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], { color: [1, 1, 1], emissive: 0.9 }, vp);
                const sw = seg(aware.px, aware.pz, aware.px + aware.sx * L, aware.pz + aware.sz * L, 0.03);
                this._bindMesh(sw.positions, sw.normals, sw.indices);
                this._boundIndexCount = sw.indices.length;
                this._draw([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], { color: [0.32, 0.88, 0.48], emissive: 0.9 }, vp);
                const drawSeg = (x2, z2, hw, color) => {
                    const w = seg(aware.px, aware.pz, x2, z2, hw);
                    this._bindMesh(w.positions, w.normals, w.indices);
                    this._boundIndexCount = w.indices.length;
                    this._draw([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], { color, emissive: 0.9 }, vp);
                };
                // Flow vector (amber) only when Flow actively reshaped.
                if (aware.fActive) {
                    drawSeg(aware.px + aware.fx * L, aware.pz + aware.fz * L, 0.025, [1.0, 0.7, 0.15]);
                }
                // Decomposition ticks, half length: normal red, tangent blue.
                if (aware.fnx !== null && aware.fnx !== undefined) {
                    drawSeg(aware.px + aware.fnx * L * 0.5, aware.pz + aware.fnz * L * 0.5, 0.015, [1.0, 0.3, 0.25]);
                    drawSeg(aware.px + aware.ftx * L * 0.5, aware.pz + aware.ftz * L * 0.5, 0.015, [0.3, 0.5, 1.0]);
                }
                this._bindMesh(this._ringPositions, this._ringNormals, this._ringIndices);
                this._boundIndexCount = this._ringIndices.length;
                this._draw(multiply(translation(aware.px, sliceY, aware.pz), scaling(aware.radius)), { color: [0.4, 0.55, 0.8], emissive: 0.4 }, vp);
                if (aware.nearest) {
                    this._draw(multiply(translation(aware.nearest.qx, sliceY, aware.nearest.qz), scaling(0.06)), { color: [1.0, 0.35, 0.3], emissive: 0.9 }, vp);
                }
            }
            gl.enable(gl.DEPTH_TEST);
        }

        // LAB ONLY (?destination=<M>[<mm]>): requested-click marker (white
        // ring) plus the forgiveness-circle ring (dim white, radius =
        // actor radius under the circle law, budget radius on the legacy
        // path) plus resolved-edge marker (teal ring) with a connector
        // segment when resolution moved the point. RAW LEGAL draws one
        // white ring (requested == resolved); non-resolved outcomes draw
        // the white request ring only. Absent frameState.debugDestination
        // draws nothing — gameplay rendering is identical with it off.
        {
            const dd = frameState.debugDestination ?? null;
            const req = dd?.requested ?? null;
            const res = dd?.resolution?.status === 'RESOLVED LOCAL' ? dd.resolution.resolved : null;
            if (req) {
                const actor = frameState.debugActor ?? null;
                const sliceY = (actor ? actor.feetY : 0) + 0.02;
                gl.disable(gl.DEPTH_TEST);
                this._bindMesh(this._ringPositions, this._ringNormals, this._ringIndices);
                this._boundIndexCount = this._ringIndices.length;
                this._draw(multiply(translation(req.x, sliceY, req.z), scaling(0.09)),
                    { color: [1.0, 1.0, 1.0], emissive: 0.9 }, vp);
                if (dd?.radius > 0) {
                    this._draw(multiply(translation(req.x, sliceY, req.z), scaling(dd.radius)),
                        { color: [0.75, 0.75, 0.75], emissive: 0.25 }, vp);
                }
                if (res) {
                    this._draw(multiply(translation(res.x, sliceY, res.z), scaling(0.09)),
                        { color: [0.25, 0.85, 0.75], emissive: 0.9 }, vp);
                    const dx = res.x - req.x, dz = res.z - req.z;
                    const len = Math.sqrt(dx * dx + dz * dz) || 1;
                    const hw = 0.015;
                    const px = -dz / len * hw, pz = dx / len * hw;
                    this._bindMesh(
                        new Float32Array([req.x + px, sliceY, req.z + pz, req.x - px, sliceY, req.z - pz, res.x + px, sliceY, res.z + pz, res.x - px, sliceY, res.z - pz]),
                        new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]),
                        new Uint16Array([0, 1, 2, 1, 3, 2]));
                    this._boundIndexCount = 6;
                    this._draw([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
                        { color: [0.25, 0.85, 0.75], emissive: 0.9 }, vp);
                }
                gl.enable(gl.DEPTH_TEST);
            }
        }

        // LAB ONLY (?capture=movement): latest captured click — raw hit
        // ring WHITE at the hit surface height, resolved-target ring
        // GREEN (accepted) or RED (refused) at the selected support
        // height, with a connector segment when resolution moved the
        // point. Answers "I clicked there, but the engine resolved it
        // here" at a glance. Absent frameState.debugCapture draws
        // nothing — gameplay rendering is identical with it off.
        {
            const mc = frameState.debugCapture ?? null;
            const hit = mc?.hit?.position ?? null;
            if (mc && hit) {
                const res = mc.resolved ?? null;
                const ok = mc.accepted === true;
                const hitY = hit.y + 0.02;
                const resY = (mc.support?.topY ?? hit.y) + 0.02;
                const col = ok ? [0.3, 0.9, 0.4] : [0.95, 0.3, 0.25];
                gl.disable(gl.DEPTH_TEST);
                this._bindMesh(this._ringPositions, this._ringNormals, this._ringIndices);
                this._boundIndexCount = this._ringIndices.length;
                this._draw(multiply(translation(hit.x, hitY, hit.z), scaling(0.09)),
                    { color: [1.0, 1.0, 1.0], emissive: 0.9 }, vp);
                if (res) {
                    this._draw(multiply(translation(res.x, resY, res.z), scaling(0.09)),
                        { color: col, emissive: 0.9 }, vp);
                    const dx = res.x - hit.x, dz = res.z - hit.z;
                    const len = Math.sqrt(dx * dx + dz * dz);
                    if (len > 1e-6) {
                        const hw = 0.015;
                        const px = -dz / len * hw, pz = dx / len * hw;
                        this._bindMesh(
                            new Float32Array([hit.x + px, hitY, hit.z + pz, hit.x - px, hitY, hit.z - pz, res.x + px, resY, res.z + pz, res.x - px, resY, res.z - pz]),
                            new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]),
                            new Uint16Array([0, 1, 2, 1, 3, 2]));
                        this._boundIndexCount = 6;
                        this._draw([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
                            { color: col, emissive: 0.9 }, vp);
                    }
                } else {
                    // Refused with no resolution (collapsed/unreachable):
                    // red ring at the hit PLUS a small red ring at the
                    // actor's own footing — the collapsed resolution
                    // would have commanded self — with a connector, so
                    // the "resolved here (you)" reads without the log.
                    // Actor height assumes player scale (lab-only).
                    this._draw(multiply(translation(hit.x, hitY, hit.z), scaling(0.14)),
                        { color: col, emissive: 0.9 }, vp);
                    const ma = mc.actor ?? null;
                    if (ma) {
                        const ay = ma.y - 0.85 + 0.02;
                        this._draw(multiply(translation(ma.x, ay, ma.z), scaling(0.07)),
                            { color: col, emissive: 0.9 }, vp);
                        const dx = ma.x - hit.x, dz = ma.z - hit.z;
                        const len = Math.sqrt(dx * dx + dz * dz);
                        if (len > 1e-6) {
                            const hw = 0.015;
                            const px = -dz / len * hw, pz = dx / len * hw;
                            this._bindMesh(
                                new Float32Array([hit.x + px, hitY, hit.z + pz, hit.x - px, hitY, hit.z - pz, ma.x + px, ay, ma.z + pz, ma.x - px, ay, ma.z - pz]),
                                new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]),
                                new Uint16Array([0, 1, 2, 1, 3, 2]));
                            this._boundIndexCount = 6;
                            this._draw([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
                                { color: col, emissive: 0.9 }, vp);
                        }
                    }
                }
                // LAB ONLY (?capture=movement): collapse-boundary geometry —
                // march-head ring AMBER at the production march boundary,
                // arrival circle CYAN around the actor's feet (radius =
                // the live arrival law value, never a guess). Collapsed
                // reads as amber-inside-cyan; a 1mm accept reads as amber
                // just outside cyan. Absent debugCollapse draws nothing.
                {
                    const dc = frameState.debugCollapse ?? null;
                    const ma = mc.actor ?? null;
                    if (dc && ma && Number.isFinite(mc.feet)) {
                        const ay = mc.feet + 0.02;
                        if (dc.arrivalR > 0) {
                            this._draw(multiply(translation(ma.x, ay, ma.z), scaling(dc.arrivalR)),
                                { color: [0.3, 0.85, 0.95], emissive: 0.35 }, vp);
                        }
                        if (dc.marchHead) {
                            this._draw(multiply(translation(dc.marchHead.x, ay, dc.marchHead.z), scaling(0.07)),
                                { color: [1.0, 0.65, 0.15], emissive: 0.9 }, vp);
                        }
                    }
                }
                gl.enable(gl.DEPTH_TEST);
            }
        }

        // LAB ONLY (?projection=slide with ?debug=collision): contact-slide
        // vectors at the last projection tick — desired WHITE, accepted
        // slide CYAN (full stride), contact normal(s) YELLOW, removed
        // blocked component RED. Absent frameState.debugProjection draws
        // nothing.
        {
            const pj = frameState.debugProjection ?? null;
            const actor = frameState.debugActor ?? null;
            if (pj && actor && frameState.collisionDebug) {
                const sliceY = actor.feetY + 0.02;
                gl.disable(gl.DEPTH_TEST);
                const drawVec = (vx, vz, len, hw, color) => {
                    const x2 = pj.at[0] + vx * len, z2 = pj.at[1] + vz * len;
                    const dx = x2 - pj.at[0], dz = z2 - pj.at[1];
                    const l = Math.sqrt(dx * dx + dz * dz) || 1;
                    const px = -dz / l * hw, pz = dx / l * hw;
                    this._bindMesh(
                        new Float32Array([pj.at[0] + px, sliceY, pj.at[1] + pz, pj.at[0] - px, sliceY, pj.at[1] - pz, x2 + px, sliceY, z2 + pz, x2 - px, sliceY, z2 - pz]),
                        new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]),
                        new Uint16Array([0, 1, 2, 1, 3, 2]));
                    this._boundIndexCount = 6;
                    this._draw([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
                        { color, emissive: 0.9 }, vp);
                };
                // Desired WHITE (0.9m), accepted slide CYAN, normals
                // YELLOW (0.45m), removed blocked component RED.
                drawVec(pj.des[0], pj.des[1], 0.9, 0.02, [1.0, 1.0, 1.0]);
                if (pj.slide) drawVec(pj.slide[0], pj.slide[1], 0.9 * pj.slide[2], 0.025, [0.25, 0.85, 0.85]);
                for (const n of pj.normals ?? []) drawVec(n[0], n[1], 0.45, 0.015, [1.0, 0.85, 0.2]);
                if (pj.blocked) {
                    const bl = Math.hypot(pj.blocked[0], pj.blocked[1]);
                    if (bl > 1e-6) drawVec(pj.blocked[0] / bl, pj.blocked[1] / bl, 0.9 * bl, 0.015, [1.0, 0.3, 0.25]);
                }
                gl.enable(gl.DEPTH_TEST);
            }
        }

        // LAB ONLY (?intent=pulse with ?debug=collision): current-intent
        // direction tick in MAGENTA (0.6m) at the actor. Draws only while
        // a live intent exists — one tick, no clutter.
        {
            const iv = frameState.debugIntent ?? null;
            const actor = frameState.debugActor ?? null;
            if (iv && actor && frameState.collisionDebug) {
                const sliceY = actor.feetY + 0.02;
                gl.disable(gl.DEPTH_TEST);
                const x2 = actor.x + iv.x * 0.6, z2 = actor.z + iv.z * 0.6;
                const dx = x2 - actor.x, dz = z2 - actor.z;
                const l = Math.sqrt(dx * dx + dz * dz) || 1;
                const hw = 0.02, px = -dz / l * hw, pz = dx / l * hw;
                this._bindMesh(
                    new Float32Array([actor.x + px, sliceY, actor.z + pz, actor.x - px, sliceY, actor.z - pz, x2 + px, sliceY, z2 + pz, x2 - px, sliceY, z2 - pz]),
                    new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]),
                    new Uint16Array([0, 1, 2, 1, 3, 2]));
                this._boundIndexCount = 6;
                this._draw([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
                    { color: [0.9, 0.4, 0.9], emissive: 0.9 }, vp);
                gl.enable(gl.DEPTH_TEST);
            }
        }

        // DEBUG ONLY (?debug=flow): the quiet movement-shape overlay. Actor
        // collision circle, desired (white) / Flow (amber, when active) /
        // final Awareness-shaped (green) vectors, surface normal (red tick),
        // tangent (blue tick), nearest-point dot. Deliberately NO room
        // envelopes, NO awareness-radius ring. Absent frameState.flowDebug
        // draws nothing — gameplay rendering is identical with it off.
        if (frameState.flowDebug) {
            const actor = frameState.debugActor ?? null;
            const aware = frameState.debugAwareness ?? null;
            const sliceY = (actor ? actor.feetY : 0) + 0.02;
            gl.disable(gl.DEPTH_TEST);
            if (actor) {
                this._bindMesh(this._ringPositions, this._ringNormals, this._ringIndices);
                this._boundIndexCount = this._ringIndices.length;
                this._draw(multiply(translation(actor.x, sliceY, actor.z), scaling(COLLISION_DEBUG_MARGIN)),
                    { color: [0.3, 0.85, 1.0], emissive: 0.9 }, vp);
            }
            if (aware && actor) {
                const seg = (x1, z1, x2, z2, hw) => {
                    const dx = x2 - x1, dz = z2 - z1;
                    const len = Math.sqrt(dx * dx + dz * dz) || 1;
                    const px = -dz / len * hw, pz = dx / len * hw;
                    return {
                        positions: new Float32Array([x1 + px, sliceY, z1 + pz, x1 - px, sliceY, z1 - pz, x2 + px, sliceY, z2 + pz, x2 - px, sliceY, z2 - pz]),
                        normals: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]),
                        indices: new Uint16Array([0, 1, 2, 1, 3, 2]),
                    };
                };
                const L = 0.9;
                const drawSeg = (x2, z2, hw, color) => {
                    const w = seg(aware.px, aware.pz, x2, z2, hw);
                    this._bindMesh(w.positions, w.normals, w.indices);
                    this._boundIndexCount = w.indices.length;
                    this._draw([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], { color, emissive: 0.9 }, vp);
                };
                drawSeg(aware.px + aware.dx * L, aware.pz + aware.dz * L, 0.02, [1, 1, 1]);
                if (aware.fActive) {
                    drawSeg(aware.px + aware.fx * L, aware.pz + aware.fz * L, 0.025, [1.0, 0.7, 0.15]);
                }
                drawSeg(aware.px + aware.sx * L, aware.pz + aware.sz * L, 0.03, [0.32, 0.88, 0.48]);
                if (aware.fnx !== null && aware.fnx !== undefined) {
                    drawSeg(aware.px + aware.fnx * L * 0.5, aware.pz + aware.fnz * L * 0.5, 0.015, [1.0, 0.3, 0.25]);
                    drawSeg(aware.px + aware.ftx * L * 0.5, aware.pz + aware.ftz * L * 0.5, 0.015, [0.3, 0.5, 1.0]);
                }
                // LAB ONLY: recovery vector (magenta) when a recovery step
                // moved this tick; absent debugRecovery draws nothing.
                const rec = frameState.debugRecovery ?? null;
                if (rec && rec.moved) {
                    drawSeg(aware.px + rec.dx * L, aware.pz + rec.dz * L, 0.02, [0.9, 0.3, 0.9]);
                }
                // LAB ONLY: correction evidence (cyan accepted vector, red
                // refused-step dot, white budget ring). Absent
                // debugCorrection draws nothing.
                const kc = frameState.debugCorrection ?? null;
                if (kc && kc.mode) {
                    if (kc.budget > 0) {
                        this._bindMesh(this._ringPositions, this._ringNormals, this._ringIndices);
                        this._boundIndexCount = this._ringIndices.length;
                        this._draw(multiply(translation(aware.px, sliceY, aware.pz), scaling(Math.max(0.02, kc.budget))),
                            { color: [1.0, 1.0, 1.0], emissive: 0.25 }, vp);
                    }
                    if (kc.rx !== null && kc.rx !== undefined && !kc.accepted) {
                        this._bindMesh(this._ringPositions, this._ringNormals, this._ringIndices);
                        this._boundIndexCount = this._ringIndices.length;
                        this._draw(multiply(translation(kc.rx, sliceY, kc.rz), scaling(0.05)),
                            { color: [1.0, 0.2, 0.2], emissive: 0.9 }, vp);
                    }
                    if (kc.accepted && kc.x !== null && kc.x !== undefined) {
                        const w = seg(aware.px, aware.pz, kc.x, kc.z, 0.012);
                        this._bindMesh(w.positions, w.normals, w.indices);
                        this._boundIndexCount = w.indices.length;
                        this._draw([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], { color: [0.2, 1.0, 1.0], emissive: 0.9 }, vp);
                    }
                }
                if (aware.nearest) {
                    this._bindMesh(this._ringPositions, this._ringNormals, this._ringIndices);
                    this._boundIndexCount = this._ringIndices.length;
                    this._draw(multiply(translation(aware.nearest.qx, sliceY, aware.nearest.qz), scaling(0.06)),
                        { color: [1.0, 0.35, 0.3], emissive: 0.9 }, vp);
                }
            }
            gl.enable(gl.DEPTH_TEST);
        }
    }
}
