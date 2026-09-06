/**
 * Zilo Logical Display Unit.
 *
 * The physical canvas is only a viewport. Zilo composes one permanent
 * 987 × 610-unit world first, then projects that completed world to the
 * available screen without changing its geometry.
 */

export const FIBONACCI_SEQUENCE = Object.freeze([0, 1, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987]);
export const FIBONACCI_REFERENCE_UNITS = Object.freeze([0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987]);
export const LOGICAL_WIDTH = 987;
export const LOGICAL_HEIGHT = 610;

/**
 * The default Dance Floor is structural geometry, not expressive state.
 *
 * Its measurements deliberately use the Fibonacci lineage already carried by
 * the Logical Display Unit.  A Dance Floor may eventually supply a different
 * immutable structure, but live music and drawing code must never mutate this
 * one in place.
 */
export const DEFAULT_DANCE_FLOOR = Object.freeze({
  horizonY: 233,
  backHalfWidth: 34,
  frontInset: 34
});

const logicalOrigin = Object.freeze({ x: LOGICAL_WIDTH / 2, y: LOGICAL_HEIGHT / 2 });

export const LOGICAL_DISPLAY_UNIT = Object.freeze({
  name: 'LOGICAL DISPLAY UNIT',
  unit: 'ZILO_UNIT',
  width: LOGICAL_WIDTH,
  height: LOGICAL_HEIGHT,
  aspect: LOGICAL_WIDTH / LOGICAL_HEIGHT,
  origin: logicalOrigin,
  lineage: FIBONACCI_SEQUENCE,
  bounds: Object.freeze({ left: 0, top: 0, right: LOGICAL_WIDTH, bottom: LOGICAL_HEIGHT }),
  worldBounds: Object.freeze({
    minX: -logicalOrigin.x,
    maxX: logicalOrigin.x,
    minY: -logicalOrigin.y,
    maxY: logicalOrigin.y
  })
});

export const LOGICAL_DEPTH = Object.freeze({
  BACKGROUND: 0,
  ENVIRONMENT: 1000,
  SURFACE_CONTENT: 2000,
  WORLD_CONTENT: 3000,
  INTENTIONAL_FOREGROUND: 4000,
  DEBUG: 9000,
  UI_OVERLAY: 10000
});

export const LOGICAL_SPACE = Object.freeze({
  ZILO_WORLD: 'ziloWorld',
  LOGICAL_DISPLAY: 'logicalDisplay',
  SURFACE_LOCAL: 'surfaceLocal',
  SCREEN: 'screen',
  UI: 'ui'
});

export const LOGICAL_CLIP = Object.freeze({
  NONE: 'none',
  LOGICAL_DISPLAY: 'logicalDisplay',
  CEILING: 'ceiling',
  BPM_FLOOR: 'bpmFloor',
  LEFT_REFLECTIVE_SIDE: 'leftReflectiveSide',
  RIGHT_REFLECTIVE_SIDE: 'rightReflectiveSide',
  REFLECTIVE_SIDES: 'reflectiveSides',
  CEILING_AND_SIDES: 'ceilingAndSides',
  BOUNDED_ENVIRONMENT: 'boundedEnvironment',
  WORLD_CONTENT: 'worldContent'
});

const clipOwnership = (owner, kind, coordinateSpace, children, purpose) => Object.freeze({
  owner,
  kind,
  coordinateSpace,
  children: Object.freeze(children),
  purpose
});

/**
 * Clipping follows ownership, not screen-space overlap.
 *
 * WORLD_CONTENT intentionally owns the same outer polygon as the Logical
 * Display Unit. Surface clips are reserved for content authored on those
 * surfaces; they are never implicit occlusion masks for world-space content.
 */
export const LOGICAL_CLIP_OWNERSHIP = Object.freeze({
  [LOGICAL_CLIP.NONE]: clipOwnership('CALLER', 'none', null, [], 'No inherited structural clip.'),
  [LOGICAL_CLIP.LOGICAL_DISPLAY]: clipOwnership('LOGICAL_DISPLAY_UNIT', 'outer', LOGICAL_SPACE.LOGICAL_DISPLAY, ['background', 'world', 'surface composites'], 'Final 987 × 610 world boundary.'),
  [LOGICAL_CLIP.WORLD_CONTENT]: clipOwnership('LOGICAL_DISPLAY_UNIT', 'world', LOGICAL_SPACE.LOGICAL_DISPLAY, ['Free Draw', 'Forms', 'floating lines', 'situated world objects'], 'Outer world boundary only; surfaces do not crop world content.'),
  [LOGICAL_CLIP.CEILING]: clipOwnership('CEILING_SURFACE', 'surface', LOGICAL_SPACE.SURFACE_LOCAL, ['ceiling-local expression', 'ceiling lights', 'ceiling depth geometry'], 'Constrain content owned by the ceiling surface.'),
  [LOGICAL_CLIP.BPM_FLOOR]: clipOwnership('BPM_FLOOR_SURFACE', 'surface', LOGICAL_SPACE.SURFACE_LOCAL, ['floor-local drawing', 'floor reflections', 'floor lights', 'floor depth geometry'], 'Constrain content owned by the BPM Floor plane.'),
  [LOGICAL_CLIP.LEFT_REFLECTIVE_SIDE]: clipOwnership('LEFT_REFLECTIVE_SURFACE', 'surface', LOGICAL_SPACE.SURFACE_LOCAL, ['left embedded content', 'left reflections', 'left depth geometry'], 'Constrain content owned by the left reflective surface.'),
  [LOGICAL_CLIP.RIGHT_REFLECTIVE_SIDE]: clipOwnership('RIGHT_REFLECTIVE_SURFACE', 'surface', LOGICAL_SPACE.SURFACE_LOCAL, ['right embedded content', 'right reflections', 'right depth geometry'], 'Constrain content owned by the right reflective surface.'),
  [LOGICAL_CLIP.REFLECTIVE_SIDES]: clipOwnership('REFLECTIVE_SURFACES', 'surface-group', LOGICAL_SPACE.SURFACE_LOCAL, ['shared side-local expression'], 'Composite clip for content explicitly owned by both reflective sides.'),
  [LOGICAL_CLIP.CEILING_AND_SIDES]: clipOwnership('CEILING_AND_REFLECTIVE_SURFACES', 'surface-group', LOGICAL_SPACE.SURFACE_LOCAL, ['shared ceiling/side surface expression'], 'Composite clip for expression explicitly shared by ceiling and sides.'),
  [LOGICAL_CLIP.BOUNDED_ENVIRONMENT]: clipOwnership('FLOOR_AND_REFLECTIVE_SURFACES', 'surface-group', LOGICAL_SPACE.SURFACE_LOCAL, ['shared lower-environment expression'], 'Composite clip for expression explicitly shared by floor and sides.')
});

const clamp = (value, minimum = 0, maximum = 1) => Math.max(minimum, Math.min(maximum, value));
const lerp = (from, to, amount) => from + (to - from) * amount;
const clonePoint = point => ({ x: point.x, y: point.y });
const finiteOr = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;

function freezePolygon(points) {
  return Object.freeze(points.map(point => Object.freeze(clonePoint(point))));
}

function closestDepth(sampledEdges, point) {
  let closest = sampledEdges[0];
  let closestIndex = 0;
  let distance = Infinity;
  for (let index = 0; index < sampledEdges.length; index++) {
    const sample = sampledEdges[index];
    const centreX = (sample.left.x + sample.right.x) * 0.5;
    const centreY = (sample.left.y + sample.right.y) * 0.5;
    const candidate = Math.hypot(point.x - centreX, point.y - centreY);
    if (candidate < distance) {
      distance = candidate;
      closest = sample;
      closestIndex = index;
    }
  }
  return { sample: closest, index: closestIndex };
}

/**
 * Creates Zilo's authoritative display world.
 *
 * Zilo world coordinates are centred on (0, 0), with +X right and +Y up.
 * Logical display coordinates use the same Zilo Units but retain a top-left
 * render origin so existing Canvas drawing code can migrate without a rewrite.
 */
export function createLogicalDisplayUnit({
  samples = 40,
  danceFloor = DEFAULT_DANCE_FLOOR
} = {}) {
  // Resolution is identity, not configuration. Environments and Dance Floors
  // may change inside the world, but a caller cannot create a competing Zilo
  // display size by passing browser dimensions into this constructor.
  const width = LOGICAL_WIDTH;
  const height = LOGICAL_HEIGHT;
  const origin = Object.freeze({ x: width / 2, y: height / 2 });
  const logicalDisplay = Object.freeze({
    name: 'LOGICAL DISPLAY UNIT',
    unit: 'ZILO_UNIT',
    width,
    height,
    aspect: width / height,
    origin,
    lineage: FIBONACCI_SEQUENCE,
    bounds: Object.freeze({ left: 0, top: 0, right: width, bottom: height }),
    worldBounds: Object.freeze({ minX: -origin.x, maxX: origin.x, minY: -origin.y, maxY: origin.y })
  });
  const logicalToWorld = point => ({ x: point.x - origin.x, y: origin.y - point.y });
  const worldToLogical = point => ({ x: point.x + origin.x, y: origin.y - point.y });

  const horizonY = clamp(finiteOr(danceFloor?.horizonY, DEFAULT_DANCE_FLOOR.horizonY), 144, 377);
  const backHalfWidth = clamp(finiteOr(danceFloor?.backHalfWidth, DEFAULT_DANCE_FLOOR.backHalfWidth), 13, 144);
  const frontInset = clamp(finiteOr(danceFloor?.frontInset, DEFAULT_DANCE_FLOOR.frontInset), 0, 144);
  const floorBackLeft = Object.freeze({ x: origin.x - backHalfWidth, y: horizonY });
  const floorBackRight = Object.freeze({ x: origin.x + backHalfWidth, y: horizonY });
  const floorFrontLeft = Object.freeze({ x: frontInset, y: height });
  const floorFrontRight = Object.freeze({ x: width - frontInset, y: height });
  const sampledEdges = [];

  for (let index = 0; index <= samples; index++) {
    const depth = index / samples;
    sampledEdges.push(Object.freeze({
      depth,
      left: Object.freeze({
        x: lerp(floorBackLeft.x, floorFrontLeft.x, depth),
        y: lerp(horizonY, height, depth)
      }),
      right: Object.freeze({
        x: lerp(floorBackRight.x, floorFrontRight.x, depth),
        y: lerp(horizonY, height, depth)
      })
    }));
  }

  // These structural surfaces are planes, so their clipping boundaries are
  // the four authoritative corner anchors. The previous paths repeated 41
  // collinear samples along each edge; although visually equivalent, those
  // redundant vertices made clip inspection ambiguous and encouraged callers
  // to mistake expression samples for mutable structural geometry.
  const floor = freezePolygon([floorBackLeft, floorFrontLeft, floorFrontRight, floorBackRight]);
  const leftReflectiveSide = freezePolygon([{ x: 0, y: horizonY }, floorBackLeft, floorFrontLeft, { x: 0, y: height }]);
  const rightReflectiveSide = freezePolygon([floorBackRight, { x: width, y: horizonY }, { x: width, y: height }, floorFrontRight]);
  const ceiling = freezePolygon([{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: horizonY }, { x: 0, y: horizonY }]);
  const displayBounds = freezePolygon([{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }]);
  const anchors = Object.freeze({
    horizon: Object.freeze({ left: Object.freeze({ x: 0, y: horizonY }), centre: Object.freeze({ x: origin.x, y: horizonY }), right: Object.freeze({ x: width, y: horizonY }) }),
    floor: Object.freeze({ backLeft: floorBackLeft, backRight: floorBackRight, frontLeft: floorFrontLeft, frontRight: floorFrontRight }),
    leftReflectiveSide: Object.freeze({ floorBack: floorBackLeft, floorFront: floorFrontLeft, outerBack: Object.freeze({ x: 0, y: horizonY }), outerFront: Object.freeze({ x: 0, y: height }) }),
    rightReflectiveSide: Object.freeze({ floorBack: floorBackRight, floorFront: floorFrontRight, outerBack: Object.freeze({ x: width, y: horizonY }), outerFront: Object.freeze({ x: width, y: height }) })
  });
  const frame = Object.freeze({
    revision: 3,
    structural: true,
    logicalDisplay,
    horizonY,
    vanish: anchors.horizon.centre,
    origin,
    anchors,
    floorBottom: Object.freeze({ left: floorFrontLeft.x, right: floorFrontRight.x }),
    sampledEdges: Object.freeze(sampledEdges),
    regions: Object.freeze({
      logicalDisplay: Object.freeze([displayBounds]),
      ceiling: Object.freeze([ceiling]),
      bpmFloor: Object.freeze([floor]),
      leftReflectiveSide: Object.freeze([leftReflectiveSide]),
      rightReflectiveSide: Object.freeze([rightReflectiveSide]),
      reflectiveSides: Object.freeze([leftReflectiveSide, rightReflectiveSide]),
      ceilingAndSides: Object.freeze([ceiling, leftReflectiveSide, rightReflectiveSide]),
      boundedEnvironment: Object.freeze([floor, leftReflectiveSide, rightReflectiveSide]),
      // World content is bounded only by the Logical Display Unit. The former
      // ceiling + floor union excluded both reflective-side wedges and made the
      // floor edges behave like a global clipping mask.
      worldContent: Object.freeze([displayBounds])
    })
  });

  // Kept as a compatibility boundary for callers written during the migration.
  // Expressive arguments are intentionally ignored: structure is immutable.
  function update() {
    return frame;
  }

  function current() {
    return frame;
  }

  function boundary(side, depth) {
    const snapshot = current();
    const exact = clamp(depth) * samples;
    const lower = Math.floor(exact);
    const upper = Math.min(samples, lower + 1);
    const amount = exact - lower;
    const from = snapshot.sampledEdges[lower][side];
    const to = snapshot.sampledEdges[upper][side];
    return { x: lerp(from.x, to.x, amount), y: lerp(from.y, to.y, amount) };
  }

  function surfaceToLogical(surface, u, v) {
    const snapshot = current();
    const unitU = clamp(u);
    const unitV = clamp(v);
    const left = boundary('left', unitV);
    const right = boundary('right', unitV);
    if (surface === 'bpmFloor') {
      return { x: lerp(left.x, right.x, unitU), y: lerp(snapshot.horizonY, height, unitV) };
    }
    if (surface === 'leftReflectiveSide') return { x: lerp(0, left.x, unitU), y: left.y };
    if (surface === 'rightReflectiveSide') return { x: lerp(width, right.x, unitU), y: right.y };
    return { x: unitU * width, y: unitV * height };
  }

  const surfaceToWorld = (surface, u, v) => logicalToWorld(surfaceToLogical(surface, u, v));

  function logicalToSurface(surface, point) {
    const snapshot = current();
    const { sample, index } = closestDepth(snapshot.sampledEdges, point);
    const v = index / samples;
    if (surface === 'bpmFloor') return { u: clamp((point.x - sample.left.x) / Math.max(1e-6, sample.right.x - sample.left.x)), v };
    if (surface === 'leftReflectiveSide') return { u: clamp(point.x / Math.max(1e-6, sample.left.x)), v };
    if (surface === 'rightReflectiveSide') return { u: clamp((width - point.x) / Math.max(1e-6, width - sample.right.x)), v };
    return { u: clamp(point.x / width), v: clamp(point.y / height) };
  }

  const worldToSurface = (surface, point) => logicalToSurface(surface, worldToLogical(point));

  function viewportTransform(viewportWidth, viewportHeight) {
    const safeViewportWidth = Math.max(1, Number.isFinite(viewportWidth) ? viewportWidth : width);
    const safeViewportHeight = Math.max(1, Number.isFinite(viewportHeight) ? viewportHeight : height);
    const scaleX = safeViewportWidth / width;
    const scaleY = safeViewportHeight / height;
    const scale = Math.min(scaleX, scaleY);
    return Object.freeze({
      scale,
      offsetX: (safeViewportWidth - width * scale) * 0.5,
      offsetY: (safeViewportHeight - height * scale) * 0.5,
      viewportWidth: safeViewportWidth,
      viewportHeight: safeViewportHeight,
      fit: 'contain',
      logicalWidth: width,
      logicalHeight: height
    });
  }

  const logicalToScreen = (point, transform) => ({ x: point.x * transform.scale + transform.offsetX, y: point.y * transform.scale + transform.offsetY });
  const screenToLogical = (point, transform) => ({ x: (point.x - transform.offsetX) / transform.scale, y: (point.y - transform.offsetY) / transform.scale });
  const worldToScreen = (point, transform) => logicalToScreen(worldToLogical(point), transform);
  const screenToWorld = (point, transform) => logicalToWorld(screenToLogical(point, transform));

  function logicalViewportBounds(transform) {
    const topLeft = screenToLogical({ x: 0, y: 0 }, transform);
    const bottomRight = screenToLogical({ x: transform.viewportWidth, y: transform.viewportHeight }, transform);
    return Object.freeze({ left: topLeft.x, top: topLeft.y, right: bottomRight.x, bottom: bottomRight.y });
  }

  return Object.freeze({
    logicalDisplay,
    update,
    current,
    boundary,
    logicalToWorld,
    worldToLogical,
    surfaceToLogical,
    surfaceToWorld,
    logicalToSurface,
    worldToSurface,
    viewportTransform,
    logicalViewportBounds,
    logicalToScreen,
    screenToLogical,
    worldToScreen,
    screenToWorld
  });
}

/** Validates and freezes explicit render order without knowing the renderer. */
export function createLogicalRenderPlan(entries) {
  const identifiers = new Set();
  const plan = entries.map((entry, insertionIndex) => {
    if (!entry?.id || identifiers.has(entry.id)) throw new Error(`Invalid or duplicate logical layer: ${entry?.id || '<missing>'}`);
    identifiers.add(entry.id);
    if (!Number.isFinite(entry.depth)) throw new Error(`Logical layer ${entry.id} has no numeric depth`);
    if (!Object.values(LOGICAL_SPACE).includes(entry.space)) throw new Error(`Logical layer ${entry.id} has no valid coordinate space`);
    const clip = entry.clip || LOGICAL_CLIP.NONE;
    const ownership = LOGICAL_CLIP_OWNERSHIP[clip];
    if (!ownership) throw new Error(`Logical layer ${entry.id} has no valid clip owner`);
    if (entry.space !== LOGICAL_SPACE.SURFACE_LOCAL && (ownership.kind === 'surface' || ownership.kind === 'surface-group')) {
      throw new Error(`Logical layer ${entry.id} cannot inherit surface clip ${clip} from ${entry.space}`);
    }
    return Object.freeze({ ...entry, insertionIndex, clip, clipOwner: ownership.owner });
  }).sort((a, b) => a.depth - b.depth || a.insertionIndex - b.insertionIndex);
  return Object.freeze(plan);
}
