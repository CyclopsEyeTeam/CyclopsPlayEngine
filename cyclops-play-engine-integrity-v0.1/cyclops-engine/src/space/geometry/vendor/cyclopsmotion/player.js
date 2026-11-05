// Vendored from CyclopsImage cyclopsmotion/player/player.mjs at 9ca806d (the engine is a static site and cannot reach that repo). Change it there and copy it here.
// CyclopsMotion rig player — brings a rigged material to life in a running game. compose.py films a scripted timeline; the
// player answers, frame by frame, to what the game says the character is doing (moving at this speed, facing this way, in
// the air, looking at that) and layers the motion that needs no keyframes: breathing, blinking, a slow sway, a walk timed to
// the ground actually covered (so feet do not skate), lean, squash and stretch, follow-through on a spring, and an optional
// hand-drawn "boil". The game owns position; the player only says how the drawing moves about it (events such as
// `launch` and `step:left` tell the game when). Deterministic for a seed and a sequence of dt: tests replay it exactly.
import { addPose, blendPose, buildRig, clipEvents, clipLayer, clipDuration, restPose, sampleClip, validateClip, worldMatrices } from './rig.js';

/** A small seeded random source (mulberry32): the same seed blinks and boils the same way. */
export function seeded(seed = 1) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash = (...n) => { let h = 2166136261; for (const v of n) { h ^= v; h = Math.imul(h, 16777619); } return ((h >>> 0) % 100000) / 100000; };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const approach = (v, target, rate, dt) => v + (target - v) * (1 - Math.exp(-rate * dt));
const frac = u => u - Math.floor(u);
// −1 at u = 0, +1 at u = 0.5: a leg sweeps back (its foot planted) while this rises.
const tri = u => 1 - 4 * Math.abs(frac(u) - 0.5);

export const DEFAULT_LIFE = {
  breathe: 0.018, breathePeriod: 3.4,   // torso scale swing and its period (s)
  sway: 0.7, swayPeriod: 4.8,           // whole-body turn (degrees) while still
  blink: true, blinkEvery: [2, 5.5], blinkFor: 0.11, doubleBlink: 0.2,
  boil: 0,                              // hand-drawn line boil (px), redrawn on twos at 12 fps; 0 is off
  look: true, lookTurn: 12, lookShift: [7, 5],
  trail: { stiffness: 90, damping: 8, gain: 0.05, max: 22 },
};
export const DEFAULT_MOTION = {
  walkSpeed: 120, runSpeed: 300,        // material px/s: a full walk at walkSpeed, a full run at runSpeed
  bob: 4, lean: 6, arms: 18, lift: 0.14, runStride: 1.35,
  turnTime: 0.12,                       // a facing change passes through a flat turn this long
  crouch: 0.1, crouchSquash: [1.1, 0.86], landSquash: [1.16, 0.8], landFor: 0.2, stretch: 0.0005,
};

export class RigPlayer {
  constructor(material, spec = {}, { seed = 1, life = {}, motion = {}, clips = [] } = {}) {
    this.rig = material?.order ? material : buildRig(material, spec);
    this.spec = spec;
    this.life = { ...DEFAULT_LIFE, ...(spec.life ?? {}), ...life, trail: { ...DEFAULT_LIFE.trail, ...(spec.life?.trail ?? {}), ...(life.trail ?? {}) } };
    this.motion = { ...DEFAULT_MOTION, ...(spec.motion ?? {}), ...motion };
    this.random = seeded(seed); this.seed = seed;
    this.clips = new Map();
    for (const [name, pose] of Object.entries(this.rig.poses)) this.addClip(poseClip(this.rig, name, pose));
    for (const clip of [...(spec.clips ?? []), ...clips]) this.addClip(clip);
    this.reset();
  }
  addClip(clip) { this.clips.set(validateClip(clip).id, clip); return this; }
  reset() {
    this.t = 0; this.phase = 0; this.walkWeight = 0; this.runWeight = 0; this.facing = 1; this.facingScale = 1;
    this.state = 'ground'; this.stateTime = 0; this.wasGrounded = true; this.jumpHeld = false;
    this.nextBlink = this.blinkGap(); this.blinkUntil = -1; this.look = { turn: 0, x: 0, y: 0 };
    this.trail = { angle: 0, velocity: 0 }; this.oneShots = [];
    this.expression = null; this.viseme = null;
  }
  blinkGap() { const [lo, hi] = this.life.blinkEvery; return lo + (hi - lo) * this.random(); }
  /** Play clip `id` once (or looped, until stop), added over everything else. */
  play(id, { fade = 0.08 } = {}) {
    const clip = this.clips.get(id);
    if (!clip) throw new Error(`no clip "${id}" (have: ${[...this.clips.keys()].join(', ') || 'none'})`);
    this.oneShots = this.oneShots.filter(s => s.clip.id !== id);
    this.oneShots.push({ clip, t: 0, fade, stopping: null });
    return this;
  }
  stop(id) { for (const s of this.oneShots) if (s.clip.id === id && s.stopping === null) s.stopping = 0; return this; }

  /**
   * Advance by dt seconds. `input`: { speed (material px/s along the facing, ≥ 0), dirX (−1 | 0 | 1: face that way),
   * grounded (default true), vy (px/s, negative is up), jump (true while held; its press starts the crouch), lookAt ([x, y]
   * in material coordinates or null), expression, viseme }. Returns { pose, world, visible, events, state }.
   */
  update(dt, input = {}) {
    dt = clamp(Number(dt) || 0, 0, 0.1);
    const m = this.motion, life = this.life, walk = this.rig.roles ?? {}, events = [];
    const speed = Math.max(0, Number(input.speed) || 0), grounded = input.grounded ?? true;
    this.t += dt; this.stateTime += dt;
    if (input.dirX) this.facing = input.dirX < 0 ? -1 : 1;
    this.facingScale = approach(this.facingScale, this.facing, 4.6 / Math.max(m.turnTime, 0.01), dt);
    if (input.expression !== undefined) this.expression = input.expression;
    if (input.viseme !== undefined) this.viseme = input.viseme;

    // ── states: ground → crouch (on a jump press) → air (once the game reports leaving the ground) → land → ground ──
    const pressed = Boolean(input.jump) && !this.jumpHeld; this.jumpHeld = Boolean(input.jump);
    const go = (state, event) => { this.state = state; this.stateTime = 0; if (event) events.push(event); };
    if (this.state === 'ground' && pressed && grounded) m.crouch > 0 ? go('crouch', 'jump:crouch') : go('crouch-done', 'launch');
    if (this.state === 'crouch' && this.stateTime >= m.crouch) go('crouch-done', 'launch');
    if (!grounded && this.state !== 'air') go('air', this.state === 'crouch-done' ? null : 'fall');
    if (this.state === 'crouch-done' && this.stateTime > 0.3) go('ground');   // the game never took off
    if (grounded && this.state === 'air') { go('land', 'land'); this.trail.velocity += 160 * Math.sign(this.trail.angle || 1); }
    if (this.state === 'land' && this.stateTime >= m.landFor) go('ground');

    // ── walk: phase follows the ground covered, so a planted foot stays put ──
    const stride = Math.max(1, walk.stride ?? 80), runTarget = clamp((speed - m.walkSpeed) / Math.max(1, m.runSpeed - m.walkSpeed), 0, 1);
    this.runWeight = approach(this.runWeight, runTarget, 8, dt);
    const strideNow = stride * (1 + (m.runStride - 1) * this.runWeight);
    const onGround = this.state !== 'air';
    this.walkWeight = approach(this.walkWeight, onGround ? clamp(speed / (m.walkSpeed * 0.5), 0, 1) : 0, 10, dt);
    const before = this.phase;
    if (onGround) this.phase += (speed * dt) / strideNow;
    if (this.walkWeight > 0.3) {
      if (Math.floor(this.phase) > Math.floor(before)) events.push('step:left');
      if (Math.floor(this.phase + 0.5) > Math.floor(before + 0.5)) events.push('step:right');
    }

    let pose = restPose(this.rig);
    const layer = {};
    const add = (node, ch) => { if (!node || !this.rig.nodes[node]) return; const p = (layer[node] ??= { x: 0, y: 0, rot: 0, sx: 1, sy: 1 }); p.x += ch.x ?? 0; p.y += ch.y ?? 0; p.rot += ch.rot ?? 0; p.sx *= ch.sx ?? 1; p.sy *= ch.sy ?? 1; };
    const w = this.walkWeight, r = this.runWeight, still = 1 - w;

    // Walk: legs swing (angle chosen so the foot's sweep matches half a stride), lift in the swing, arms against the legs.
    const [legL, legR] = walk.legs ?? [], [armL, armR] = walk.arms ?? [], legLength = walk.legLength ?? 50;
    const sweep = clamp(strideNow / 4 / legLength, 0, 0.95);
    const legAngle = u => (Math.asin(sweep * tri(u)) * 180) / Math.PI;
    const swing = u => (frac(u) >= 0.5 ? Math.sin(Math.PI * (frac(u) - 0.5) * 2) : 0);   // 0..1..0 over the swing half
    add(legL, { rot: w * legAngle(this.phase), sy: 1 - w * m.lift * swing(this.phase) });
    add(legR, { rot: w * legAngle(this.phase + 0.5), sy: 1 - w * m.lift * swing(this.phase + 0.5) });
    const armSwing = m.arms * (1 + r) * w;
    add(armL, { rot: armSwing * tri(this.phase) });
    add(armR, { rot: armSwing * tri(this.phase) });
    const bob = m.bob * (1 + 0.6 * r) * w * Math.cos(2 * Math.PI * 2 * (this.phase - 0.25)) ** 2;
    add('root', { y: -bob });
    add(walk.torso, { rot: m.lean * w * (0.6 + 0.8 * r) });
    add(walk.head, { rot: -m.lean * w * (0.6 + 0.8 * r) * 0.5 });

    // Idle life: breathing, a slow sway (both fade as the walk takes over).
    const breath = Math.sin((2 * Math.PI * this.t) / life.breathePeriod);
    add(walk.torso, { sy: 1 + life.breathe * breath * (1 - 0.7 * w), sx: 1 - life.breathe * 0.5 * breath * (1 - 0.7 * w) });
    add('root', { rot: life.sway * still * Math.sin((2 * Math.PI * this.t) / life.swayPeriod) });

    // Squash and stretch: crouch before the jump, stretch with the speed of rising or falling, squash on landing.
    if (this.state === 'crouch') { const u = clamp(this.stateTime / Math.max(m.crouch, 1e-3), 0, 1), e = Math.sin(Math.PI * 0.5 * u); add('root', { sx: 1 + (m.crouchSquash[0] - 1) * e, sy: 1 + (m.crouchSquash[1] - 1) * e }); }
    if (this.state === 'air') {
      const s = clamp(Math.abs(Number(input.vy) || 0) * m.stretch, 0, 0.18);
      add('root', { sy: 1 + s, sx: 1 / Math.sqrt(1 + s) });
      const tuck = clamp((Number(input.vy) || 0) < 0 ? 1 : 0.5, 0, 1);
      add(legL, { rot: -14 * tuck }); add(legR, { rot: 10 * tuck });
      add(armL, { rot: 28 }); add(armR, { rot: -28 });
    }
    if (this.state === 'land') { const u = clamp(this.stateTime / m.landFor, 0, 1), e = 1 - (1 - (1 - u) ** 2); add('root', { sx: 1 + (m.landSquash[0] - 1) * e, sy: 1 + (m.landSquash[1] - 1) * e }); }

    // Look: the head turns a little and the face slides toward the target; mirrored when facing left.
    const look = this.rig.roles?.look ?? {};
    if (life.look && input.lookAt && look.head) {
      const pivot = this.rig.nodes[look.head].pivot, dxRaw = input.lookAt[0] - pivot[0], dx = dxRaw * this.facing, dy = input.lookAt[1] - pivot[1];
      this.look.turn = approach(this.look.turn, clamp(dx / 25, -life.lookTurn, life.lookTurn), 9, dt);
      this.look.x = approach(this.look.x, clamp(dx * 0.04, -life.lookShift[0], life.lookShift[0]), 9, dt);
      this.look.y = approach(this.look.y, clamp(dy * 0.03, -life.lookShift[1], life.lookShift[1]), 9, dt);
    } else for (const k of ['turn', 'x', 'y']) this.look[k] = approach(this.look[k], 0, 5, dt);
    add(look.head, { rot: this.look.turn * 0.5 });
    add(look.face, { x: this.look.x, y: this.look.y });

    // Follow-through: trailing parts (an antenna, hair, a tail) hang back on a spring as the speed changes, and wobble on
    // after a stop or a landing.
    const trail = life.trail, target = -clamp(speed * trail.gain, 0, trail.max) + (this.state === 'air' ? clamp((Number(input.vy) || 0) * 0.02, -10, 10) : 0);
    for (let left = dt; left > 1e-9; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120), force = -trail.stiffness * (this.trail.angle - target) - trail.damping * this.trail.velocity;
      this.trail.velocity += force * h; this.trail.angle += this.trail.velocity * h;
    }
    for (const node of walk.trail ?? []) add(node, { rot: this.trail.angle });

    // Facing: the whole drawing mirrors about the anchor, passing through a flat turn.
    add('root', { sx: this.facingScale });

    // Clips played on top (poses, waves, one-off reactions), each faded in and out.
    for (const shot of this.oneShots) {
      const duration = clipDuration(shot.clip), from = shot.t; shot.t += dt;
      events.push(...clipEvents(shot.clip, from, shot.t));
      if (shot.stopping !== null) shot.stopping += dt;
      const fadeIn = clamp(shot.t / Math.max(shot.fade, 1e-3), 0, 1);
      const fadeOut = shot.stopping !== null ? 1 - clamp(shot.stopping / Math.max(shot.fade, 1e-3), 0, 1) : !shot.clip.loop ? clamp((duration - shot.t) / Math.max(shot.fade, 1e-3), 0, 1) : 1;
      const sample = clipLayer(sampleClip(shot.clip, shot.t)), weight = Math.min(fadeIn, fadeOut);
      for (const [node, ch] of Object.entries(sample)) add(node, blendPose({ n: { x: 0, y: 0, rot: 0, sx: 1, sy: 1 } }, { n: ch }, weight).n);
    }
    this.oneShots = this.oneShots.filter(s => (s.stopping !== null ? s.stopping < s.fade : s.clip.loop || s.t < clipDuration(s.clip)));

    // Boil: each bone shivers a fraction of a pixel, redrawn on twos (12 fps), as hand-drawn lines do.
    if (life.boil > 0) {
      const frame = Math.floor(this.t * 12);
      this.rig.order.forEach((node, i) => { if (node !== 'root') add(node, { x: (hash(this.seed, frame, i, 1) - 0.5) * 2 * life.boil, y: (hash(this.seed, frame, i, 2) - 0.5) * 2 * life.boil, rot: (hash(this.seed, frame, i, 3) - 0.5) * life.boil * 0.6 }); });
    }

    pose = addPose(pose, layer);
    return { pose, world: worldMatrices(this.rig, pose), visible: this.visibleParts(), events, state: this.state, facing: this.facing, phase: this.phase };
  }

  /** Which parts show: each swap group shows one (expression, viseme, blink), every other part shows. In z order. */
  visibleParts() {
    const rig = this.rig, chosen = {}, groupOf = {};
    for (const [group, list] of Object.entries(rig.swaps)) { chosen[group] = list[0]; for (const part of list) groupOf[part] = group; }
    const expression = rig.expressions[this.expression ?? 'neutral'] ?? {};
    for (const part of Object.values(expression)) if (groupOf[part]) chosen[groupOf[part]] = part;
    const mouth = this.viseme ? rig.visemes[this.viseme] : null;
    if (mouth && groupOf[mouth]) chosen[groupOf[mouth]] = mouth;
    // Blink: only open eyes blink (a happy squint already shows closed-looking eyes).
    const blink = this.rig.roles?.blink;
    if (this.life.blink && blink) {
      if (this.t >= this.nextBlink) {
        this.blinkUntil = this.t + this.life.blinkFor;
        this.nextBlink = this.random() < this.life.doubleBlink ? this.t + this.life.blinkFor * 2.2 : this.t + this.blinkGap();
      }
      if (this.t < this.blinkUntil && chosen[groupOf[blink.closed]] === blink.open) chosen[groupOf[blink.closed]] = blink.closed;
    }
    return Object.values(rig.parts).filter(p => !groupOf[p.name] || chosen[groupOf[p.name]] === p.name)
      .sort((a, b) => a.z - b.z).map(p => p.name);
  }
}

/** A material pose ({ part: { rotate } }) as a clip: ease in, hold, ease back. */
export function poseClip(rig, name, pose, { into = 0.25, hold = 0.6 } = {}) {
  const tracks = [];
  for (const [target, channels] of Object.entries(pose)) {
    const node = rig.nodes[target] ? target : rig.partNode[target];
    if (!node) continue;
    for (const [channel, v] of Object.entries(channels)) {
      const ch = { rotate: 'rot', rot: 'rot', x: 'x', y: 'y', sx: 'sx', sy: 'sy', scale: 'sx' }[channel];
      if (!ch) continue;
      const rest = ch === 'sx' || ch === 'sy' ? 1 : 0;
      tracks.push({ target: `${node}.${ch}`, keys: [{ t: 0, v: rest }, { t: into, v, ease: 'easeOut' }, { t: into + hold, v }, { t: into * 2 + hold, v: rest, ease: 'easeInOut' }] });
    }
  }
  return { id: `pose:${name}`, loop: false, tracks, events: [] };
}
