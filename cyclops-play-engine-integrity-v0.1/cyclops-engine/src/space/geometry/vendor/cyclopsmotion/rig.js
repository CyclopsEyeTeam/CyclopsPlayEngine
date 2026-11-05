// Vendored from CyclopsImage cyclopsmotion/player/rig.mjs at 9ca806d (the engine is a static site and cannot reach that repo). Change it there and copy it here.
// CyclopsMotion rig player — the rig: a CyclopsMotion material (the same one compose.py films) plus a small rig sidecar
// that says which parts move together and where they turn. Plain data in, plain data out; no DOM.
//
// Material (material.schema.json): canvas pixels, origin top-left, y down; rotations in degrees clockwise about a pivot;
// parts are { svg | raster, pivot?, z }. A rig sidecar adds:
//   anchor: [x, y]            the ground contact point (between the feet); the engine places the character by it
//   split: { part: { newPart: { svg|raster, z } } }   cut one drawn part into several (one legs drawing → two legs)
//   nodes: { name: { parent?, pivot: [x, y], parts?: [...] } }   the bones; a part belongs to one node
//   swaps: { group: [part, ...] }   parts of which exactly one shows (eyes, mouths); the first is the default
//   roles: what the player drives — { stride, legLength (px), legs: [left, right], arms: [left, right], torso, head,
//          look: { head, face }, trail: [nodes that hang back on a spring], blink: { open, closed } }
// Without a sidecar every part hangs off one root node, still animatable as a whole.

export function buildRig(material, spec = {}) {
  if (!material || typeof material !== 'object' || !material.parts) throw new Error('a rig needs a CyclopsMotion material with parts');
  const size = material.size ?? [400, 400];
  const parts = {};
  for (const [name, part] of Object.entries(material.parts)) parts[name] = { name, svg: part.svg ?? null, raster: part.raster ?? null, z: part.z ?? 0 };
  for (const [whole, pieces] of Object.entries(spec.split ?? {})) {
    if (!parts[whole]) throw new Error(`split names no part "${whole}"`);
    const z = parts[whole].z;
    delete parts[whole];
    for (const [name, piece] of Object.entries(pieces)) parts[name] = { name, svg: piece.svg ?? null, raster: piece.raster ?? null, z: piece.z ?? z };
  }
  const anchor = spec.anchor ?? material.anchor ?? [size[0] / 2, size[1]];
  const nodes = { root: { name: 'root', parent: null, pivot: anchor, parts: [] } };
  for (const [name, node] of Object.entries(spec.nodes ?? {})) {
    if (name === 'root') { Object.assign(nodes.root, { pivot: node.pivot ?? anchor, parts: [...(node.parts ?? [])] }); continue; }
    nodes[name] = { name, parent: node.parent ?? 'root', pivot: node.pivot ?? material.parts[node.parts?.[0]]?.pivot ?? anchor, parts: [...(node.parts ?? [])] };
  }
  for (const node of Object.values(nodes)) {
    if (node.parent && !nodes[node.parent]) throw new Error(`node "${node.name}" names no parent "${node.parent}"`);
    for (const part of node.parts) if (!parts[part]) throw new Error(`node "${node.name}" names no part "${part}"`);
  }
  // A part no node claims hangs off the root.
  const claimed = new Set(Object.values(nodes).flatMap(n => n.parts));
  for (const name of Object.keys(parts)) if (!claimed.has(name)) nodes.root.parts.push(name);
  // Parents before children, so world transforms compose in one pass.
  const order = [], seen = new Set();
  const visit = (name, path = []) => {
    if (seen.has(name)) return;
    if (path.includes(name)) throw new Error(`nodes loop: ${[...path, name].join(' → ')}`);
    const parent = nodes[name].parent;
    if (parent) visit(parent, [...path, name]);
    seen.add(name); order.push(name);
  };
  Object.keys(nodes).forEach(name => visit(name));
  const swaps = {};
  for (const [group, list] of Object.entries(spec.swaps ?? {})) {
    for (const part of list) if (!parts[part]) throw new Error(`swap group "${group}" names no part "${part}"`);
    swaps[group] = [...list];
  }
  const variants = material.variants ?? {};
  return { id: material.id, size, anchor, style: material.style ?? {}, parts, nodes, order, swaps, partNode: Object.fromEntries(Object.values(nodes).flatMap(n => n.parts.map(p => [p, n.name]))),
    expressions: variants.expressions ?? {}, poses: variants.poses ?? {}, visemes: variants.visemes ?? {}, roles: spec.roles ?? null };
}

// ── Pose maths: a node's local pose is { x, y, rot (degrees, clockwise), sx, sy }; 2D affine matrices [a, b, c, d, e, f]
// as SVG's matrix() takes them. ──
export const REST = Object.freeze({ x: 0, y: 0, rot: 0, sx: 1, sy: 1 });
export const restPose = rig => Object.fromEntries(rig.order.map(name => [name, { ...REST }]));
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const translate = (x, y) => [1, 0, 0, 1, x, y];
export function localMatrix([px, py], { x = 0, y = 0, rot = 0, sx = 1, sy = 1 }) {
  const r = rot * Math.PI / 180, cos = Math.cos(r), sin = Math.sin(r);
  // T(pivot + offset) · R · S · T(−pivot): turn and scale about the pivot, then move.
  return mul(mul(translate(px + x, py + y), [cos * sx, sin * sx, -sin * sy, cos * sy, 0, 0]), translate(-px, -py));
}
/** Every node's world matrix for a pose: { node: [a, b, c, d, e, f] }. */
export function worldMatrices(rig, pose) {
  const world = {};
  for (const name of rig.order) {
    const node = rig.nodes[name], local = localMatrix(node.pivot, pose[name] ?? REST);
    world[name] = node.parent ? mul(world[node.parent], local) : local;
  }
  return world;
}
export const apply = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

/** a·(1−w) + b·w per channel. */
export function blendPose(a, b, w) {
  if (w <= 0) return a;
  if (w >= 1) return b;
  const out = {};
  for (const name of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const p = a[name] ?? REST, q = b[name] ?? REST;
    out[name] = { x: p.x + (q.x - p.x) * w, y: p.y + (q.y - p.y) * w, rot: p.rot + (q.rot - p.rot) * w, sx: p.sx + (q.sx - p.sx) * w, sy: p.sy + (q.sy - p.sy) * w };
  }
  return out;
}
/** Layer `add` on top of `base`: offsets and turns add, scales multiply. */
export function addPose(base, add) {
  const out = { ...base };
  for (const [name, q] of Object.entries(add)) {
    const p = out[name] ?? REST;
    out[name] = { x: p.x + (q.x ?? 0), y: p.y + (q.y ?? 0), rot: p.rot + (q.rot ?? 0), sx: p.sx * (q.sx ?? 1), sy: p.sy * (q.sy ?? 1) };
  }
  return out;
}

// ── Clips: keyframe tracks on node channels, seconds, CyclopsMotion's five easings (compose.py EASINGS). ──
//   { id, duration, loop, tracks: [{ target: 'arm_r.rot', keys: [{ t, v, ease }] }], events: [{ t, name }] }
// A key's ease shapes the segment leading INTO it, as compose.py's tween ease shapes its own duration.
export const EASINGS = {
  linear: u => u,
  easeIn: u => u * u,
  easeOut: u => 1 - (1 - u) ** 2,
  easeInOut: u => (u < 0.5 ? 2 * u * u : 1 - ((-2 * u + 2) ** 2) / 2),
  step: u => (u < 1 ? 0 : 1),
};
export function validateClip(clip) {
  if (!clip?.id || !Array.isArray(clip.tracks)) throw new Error('a clip needs an id and tracks');
  for (const track of clip.tracks) {
    if (!/^[\w-]+\.(x|y|rot|sx|sy)$/.test(track.target ?? '')) throw new Error(`clip ${clip.id}: a track targets node.x|y|rot|sx|sy, not "${track.target}"`);
    if (!Array.isArray(track.keys) || !track.keys.length) throw new Error(`clip ${clip.id}: track ${track.target} has no keys`);
    for (let i = 1; i < track.keys.length; i++) if (!(track.keys[i].t >= track.keys[i - 1].t)) throw new Error(`clip ${clip.id}: ${track.target} keys go back in time`);
    for (const key of track.keys) if (key.ease && !EASINGS[key.ease]) throw new Error(`clip ${clip.id}: unknown easing ${key.ease}`);
  }
  return clip;
}
export const clipDuration = clip => clip.duration ?? Math.max(0, ...clip.tracks.flatMap(t => t.keys.map(k => k.t)), ...(clip.events ?? []).map(e => e.t));
/** The clip's pose at time t (looped clips wrap): { node: { channel: value } } — only what it animates. */
export function sampleClip(clip, t) {
  const duration = clipDuration(clip), time = clip.loop && duration > 0 ? ((t % duration) + duration) % duration : Math.min(Math.max(t, 0), duration);
  const pose = {};
  for (const { target, keys } of clip.tracks) {
    const [node, channel] = target.split('.');
    let value;
    if (time <= keys[0].t) value = keys[0].v;
    else if (time >= keys.at(-1).t) value = keys.at(-1).v;
    else {
      const i = keys.findIndex(k => k.t > time), a = keys[i - 1], b = keys[i];
      value = a.v + (b.v - a.v) * EASINGS[b.ease ?? 'linear']((time - a.t) / (b.t - a.t));
    }
    (pose[node] ??= {})[channel] = value;
  }
  return pose;
}
/** Absolute clip channels as an additive layer (scales are factors already; offsets and turns add). */
export const clipLayer = sample => Object.fromEntries(Object.entries(sample).map(([node, c]) => [node, { x: c.x ?? 0, y: c.y ?? 0, rot: c.rot ?? 0, sx: c.sx ?? 1, sy: c.sy ?? 1 }]));
/** Events whose time falls in (from, to], wrapping for a looped clip. */
export function clipEvents(clip, from, to) {
  const duration = clipDuration(clip), events = clip.events ?? [];
  if (!events.length || to <= from) return [];
  if (!clip.loop || duration <= 0) return events.filter(e => e.t > from && e.t <= to).map(e => e.name);
  const out = [];
  for (let lap = Math.floor(from / duration); lap * duration < to; lap++) {
    for (const e of events) { const at = lap * duration + e.t; if (at > from && at <= to) out.push(e.name); }
  }
  return out;
}
