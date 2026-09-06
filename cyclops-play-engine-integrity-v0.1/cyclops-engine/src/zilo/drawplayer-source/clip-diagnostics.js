/**
 * Pure geometry for the temporary clipping diagnostic scene.
 *
 * This module deliberately knows nothing about Canvas, CSS or live Zilo state.
 * Its records therefore describe the same 987 × 610 world in browser and Node
 * tests, and can be compared with what the renderer actually projects.
 */

import { LOGICAL_CLIP, LOGICAL_CLIP_OWNERSHIP, LOGICAL_DEPTH, LOGICAL_SPACE } from './logical-display.js';

const EPSILON = 1e-7;
const freezePoint = point => Object.freeze({ x: point.x, y: point.y });
const freezePolygon = polygon => Object.freeze(polygon.map(freezePoint));
const round = value => Math.round(value * 1000) / 1000;

export function polygonBounds(polygons) {
  const points = polygons.flat();
  if (!points.length) return null;
  const bounds = points.reduce((box, point) => ({
    left: Math.min(box.left, point.x),
    top: Math.min(box.top, point.y),
    right: Math.max(box.right, point.x),
    bottom: Math.max(box.bottom, point.y)
  }), { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity });
  return Object.freeze({
    left: round(bounds.left),
    top: round(bounds.top),
    right: round(bounds.right),
    bottom: round(bounds.bottom),
    width: round(bounds.right - bounds.left),
    height: round(bounds.bottom - bounds.top)
  });
}

function signedArea(polygon) {
  let area = 0;
  for (let index = 0; index < polygon.length; index++) {
    const current = polygon[index], next = polygon[(index + 1) % polygon.length];
    area += current.x * next.y - next.x * current.y;
  }
  return area * 0.5;
}

function lineIntersection(start, end, clipStart, clipEnd) {
  const dx = end.x - start.x, dy = end.y - start.y;
  const clipDx = clipEnd.x - clipStart.x, clipDy = clipEnd.y - clipStart.y;
  const denominator = dx * clipDy - dy * clipDx;
  if (Math.abs(denominator) < EPSILON) return freezePoint(end);
  const amount = ((clipStart.x - start.x) * clipDy - (clipStart.y - start.y) * clipDx) / denominator;
  return freezePoint({ x: start.x + amount * dx, y: start.y + amount * dy });
}

/** Sutherland–Hodgman clipping. Structural clip polygons are convex planes. */
export function clipPolygonToConvex(subjectPolygon, clipPolygon) {
  if (!subjectPolygon.length || clipPolygon.length < 3) return Object.freeze([]);
  const orientation = Math.sign(signedArea(clipPolygon)) || 1;
  let output = subjectPolygon.map(freezePoint);
  const inside = (point, start, end) => orientation * ((end.x - start.x) * (point.y - start.y) - (end.y - start.y) * (point.x - start.x)) >= -EPSILON;
  for (let edge = 0; edge < clipPolygon.length; edge++) {
    const clipStart = clipPolygon[edge], clipEnd = clipPolygon[(edge + 1) % clipPolygon.length];
    const input = output;
    output = [];
    if (!input.length) break;
    let start = input[input.length - 1];
    for (const end of input) {
      const startInside = inside(start, clipStart, clipEnd), endInside = inside(end, clipStart, clipEnd);
      if (endInside) {
        if (!startInside) output.push(lineIntersection(start, end, clipStart, clipEnd));
        output.push(freezePoint(end));
      } else if (startInside) output.push(lineIntersection(start, end, clipStart, clipEnd));
      start = end;
    }
  }
  return freezePolygon(output);
}

export function clipPolygonsToRegion(subjectPolygons, regionPolygons) {
  const clipped = [];
  for (const subject of subjectPolygons) {
    for (const region of regionPolygons) {
      const polygon = clipPolygonToConvex(subject, region);
      if (polygon.length >= 3 && Math.abs(signedArea(polygon)) > EPSILON) clipped.push(polygon);
    }
  }
  return Object.freeze(clipped);
}

function circlePolygon(centre, radius, segments = 32) {
  return freezePolygon(Array.from({ length: segments }, (_, index) => {
    const angle = index / segments * Math.PI * 2;
    return { x: centre.x + Math.cos(angle) * radius, y: centre.y + Math.sin(angle) * radius };
  }));
}

function regularPolygon(centre, radius, sides, rotation = -Math.PI / 2) {
  return freezePolygon(Array.from({ length: sides }, (_, index) => {
    const angle = rotation + index / sides * Math.PI * 2;
    return { x: centre.x + Math.cos(angle) * radius, y: centre.y + Math.sin(angle) * radius };
  }));
}

function strokePolygons(points, width) {
  const half = width * 0.5;
  return Object.freeze(points.slice(0, -1).map((start, index) => {
    const end = points[index + 1], dx = end.x - start.x, dy = end.y - start.y;
    const length = Math.max(EPSILON, Math.hypot(dx, dy)), nx = -dy / length * half, ny = dx / length * half;
    return freezePolygon([
      { x: start.x + nx, y: start.y + ny },
      { x: end.x + nx, y: end.y + ny },
      { x: end.x - nx, y: end.y - ny },
      { x: start.x - nx, y: start.y - ny }
    ]);
  }));
}

function screenBounds(polygons, logicalDisplay, viewport) {
  return polygonBounds(polygons.map(polygon => polygon.map(point => logicalDisplay.logicalToScreen(point, viewport))));
}

function depthCategory(depth) {
  if (depth >= LOGICAL_DEPTH.DEBUG) return 'DEBUG';
  if (depth >= LOGICAL_DEPTH.INTENTIONAL_FOREGROUND) return 'INTENTIONAL_FOREGROUND';
  if (depth >= LOGICAL_DEPTH.WORLD_CONTENT) return 'WORLD_CONTENT';
  if (depth >= LOGICAL_DEPTH.SURFACE_CONTENT) return 'SURFACE_CONTENT';
  if (depth >= LOGICAL_DEPTH.ENVIRONMENT) return 'ENVIRONMENT';
  return 'BACKGROUND';
}

function createObject(spec, logicalDisplay, frame, viewport) {
  const clipPolygons = frame.regions[spec.clip];
  if (!clipPolygons) throw new Error(`Diagnostic object ${spec.id} names unknown clip ${spec.clip}`);
  const ownership = LOGICAL_CLIP_OWNERSHIP[spec.clip];
  if (!ownership) throw new Error(`Diagnostic object ${spec.id} names a clip without an owner`);
  const clippedPolygons = clipPolygonsToRegion(spec.sourcePolygons, clipPolygons);
  const worldPosition = logicalDisplay.logicalToWorld(spec.logicalPosition);
  const renderedScreenPosition = logicalDisplay.logicalToScreen(spec.logicalPosition, viewport);
  return Object.freeze({
    ...spec,
    sourcePolygons: Object.freeze(spec.sourcePolygons),
    clippedPolygons,
    logicalPosition: freezePoint(spec.logicalPosition),
    surfaceLocalPosition: spec.surfaceLocalPosition ? Object.freeze({ ...spec.surfaceLocalPosition }) : null,
    worldPosition: freezePoint(worldPosition),
    renderedScreenPosition: freezePoint(renderedScreenPosition),
    sourceBounds: polygonBounds(spec.sourcePolygons),
    expectedBounds: polygonBounds(clipPolygons),
    actualBounds: polygonBounds(clippedPolygons),
    renderedBounds: screenBounds(clippedPolygons, logicalDisplay, viewport),
    depthCategory: depthCategory(spec.depth),
    clipOwner: ownership.owner,
    clipPurpose: ownership.purpose
  });
}

export function createClipDiagnosticScene(logicalDisplay, frame, viewport) {
  const display = logicalDisplay.logicalDisplay, centre = display.origin;
  const leftLightLocal = Object.freeze({ surface: 'leftReflectiveSide', u: 1, v: 0.62 });
  const leftLightPosition = logicalDisplay.surfaceToLogical(leftLightLocal.surface, leftLightLocal.u, leftLightLocal.v);
  const boundaryCentre = { x: frame.anchors.floor.backLeft.x, y: frame.anchors.floor.backLeft.y + 18 };
  const floorFormLocal = Object.freeze({ surface: 'bpmFloor', u: 0.08, v: 0.42 });
  const floorFormPosition = logicalDisplay.surfaceToLogical(floorFormLocal.surface, floorFormLocal.u, floorFormLocal.v);
  const sideFormLocal = Object.freeze({ surface: 'rightReflectiveSide', u: 0.98, v: 0.48 });
  const sideFormPosition = logicalDisplay.surfaceToLogical(sideFormLocal.surface, sideFormLocal.u, sideFormLocal.v);
  const drawPlayerPoints = Object.freeze([
    freezePoint({ x: 55, y: 144 }),
    freezePoint({ x: 233, y: 260 }),
    freezePoint({ x: 610, y: 210 }),
    freezePoint({ x: 932, y: 420 })
  ]);
  const specs = [
    {
      id: 'HORIZONTAL_TEST_LINE', kind: 'polyline', colour: '#ffea00',
      points: Object.freeze([freezePoint({ x: -55, y: 377 }), freezePoint({ x: 1042, y: 377 })]),
      width: 6, sourcePolygons: strokePolygons([{ x: -55, y: 377 }, { x: 1042, y: 377 }], 6),
      logicalPosition: { x: centre.x, y: 377 }, surfaceLocalPosition: null,
      clip: LOGICAL_CLIP.WORLD_CONTENT, space: LOGICAL_SPACE.LOGICAL_DISPLAY, depth: LOGICAL_DEPTH.WORLD_CONTENT + 80
    },
    {
      id: 'VERTICAL_TEST_LINE', kind: 'polyline', colour: '#00ecff',
      points: Object.freeze([freezePoint({ x: centre.x, y: -34 }), freezePoint({ x: centre.x, y: 644 })]),
      width: 6, sourcePolygons: strokePolygons([{ x: centre.x, y: -34 }, { x: centre.x, y: 644 }], 6),
      logicalPosition: { x: centre.x, y: centre.y }, surfaceLocalPosition: null,
      clip: LOGICAL_CLIP.WORLD_CONTENT, space: LOGICAL_SPACE.LOGICAL_DISPLAY, depth: LOGICAL_DEPTH.WORLD_CONTENT + 100
    },
    {
      id: 'WORLD_FORM', kind: 'polygon', colour: '#ffffff',
      points: regularPolygon(boundaryCentre, 65, 7), sourcePolygons: Object.freeze([regularPolygon(boundaryCentre, 65, 7)]),
      logicalPosition: boundaryCentre, surfaceLocalPosition: null,
      clip: LOGICAL_CLIP.WORLD_CONTENT, space: LOGICAL_SPACE.LOGICAL_DISPLAY, depth: LOGICAL_DEPTH.WORLD_CONTENT + 200
    },
    {
      id: 'BPM_FLOOR_FORM', kind: 'polygon', colour: '#d8ff42',
      points: regularPolygon(floorFormPosition, 72, 6), sourcePolygons: Object.freeze([regularPolygon(floorFormPosition, 72, 6)]),
      logicalPosition: floorFormPosition, surfaceLocalPosition: floorFormLocal,
      clip: LOGICAL_CLIP.BPM_FLOOR, space: LOGICAL_SPACE.SURFACE_LOCAL, depth: LOGICAL_DEPTH.SURFACE_CONTENT + 110
    },
    {
      id: 'REFLECTIVE_SIDE_FORM', kind: 'polygon', colour: '#ff8a30',
      points: regularPolygon(sideFormPosition, 72, 5), sourcePolygons: Object.freeze([regularPolygon(sideFormPosition, 72, 5)]),
      logicalPosition: sideFormPosition, surfaceLocalPosition: sideFormLocal,
      clip: LOGICAL_CLIP.RIGHT_REFLECTIVE_SIDE, space: LOGICAL_SPACE.SURFACE_LOCAL, depth: LOGICAL_DEPTH.SURFACE_CONTENT + 120
    },
    {
      id: 'EMBEDDED_LIGHT', kind: 'circle', colour: '#ff37d4', radius: 24,
      sourcePolygons: Object.freeze([circlePolygon(leftLightPosition, 24)]), logicalPosition: leftLightPosition,
      surfaceLocalPosition: leftLightLocal, clip: LOGICAL_CLIP.LEFT_REFLECTIVE_SIDE,
      space: LOGICAL_SPACE.SURFACE_LOCAL, depth: LOGICAL_DEPTH.SURFACE_CONTENT + 200
    },
    {
      id: 'SITUATED_POINT', kind: 'circle', colour: '#8dff5f', radius: 11,
      sourcePolygons: Object.freeze([circlePolygon({ x: 377, y: 144 }, 11)]), logicalPosition: { x: 377, y: 144 },
      surfaceLocalPosition: null, clip: LOGICAL_CLIP.WORLD_CONTENT,
      space: LOGICAL_SPACE.LOGICAL_DISPLAY, depth: LOGICAL_DEPTH.WORLD_CONTENT + 300
    },
    {
      id: 'FREE_DRAW_LINE', kind: 'polyline', colour: '#ff5c76', points: drawPlayerPoints, width: 9,
      sourcePolygons: strokePolygons(drawPlayerPoints, 9), logicalPosition: drawPlayerPoints[1], surfaceLocalPosition: null,
      clip: LOGICAL_CLIP.WORLD_CONTENT, space: LOGICAL_SPACE.LOGICAL_DISPLAY, depth: LOGICAL_DEPTH.INTENTIONAL_FOREGROUND
    }
  ];
  const objects = Object.freeze(specs.map(spec => createObject(spec, logicalDisplay, frame, viewport)));
  const regions = Object.freeze(Object.entries(frame.regions).map(([id, polygons]) => Object.freeze({
    id,
    polygons,
    bounds: polygonBounds(polygons),
    vertices: Object.freeze(polygons.map((polygon, polygonIndex) => Object.freeze(polygon.map((point, vertexIndex) => Object.freeze({ polygonIndex, vertexIndex, x: point.x, y: point.y })))))
  })));
  return Object.freeze({
    frozen: true,
    logicalDisplay: Object.freeze({ width: display.width, height: display.height, origin: display.origin }),
    viewport,
    clippingOwnership: LOGICAL_CLIP_OWNERSHIP,
    regions,
    objects
  });
}

export function formatDiagnosticObject(record) {
  const point = value => value ? `(${round(value.x)}, ${round(value.y)})` : 'n/a';
  const bounds = value => value ? `[${value.left}, ${value.top}] → [${value.right}, ${value.bottom}]` : 'empty';
  const local = record.surfaceLocalPosition;
  return Object.freeze({
    object: record.id,
    logicalPosition: point(record.logicalPosition),
    surfaceLocalPosition: local ? `${local.surface} (u ${round(local.u)}, v ${round(local.v)})` : 'n/a',
    worldPosition: point(record.worldPosition),
    renderedScreenPosition: point(record.renderedScreenPosition),
    clipRegion: record.clip,
    clipOwner: record.clipOwner,
    clipPurpose: record.clipPurpose,
    expectedBounds: bounds(record.expectedBounds),
    actualBounds: bounds(record.actualBounds),
    renderedBounds: bounds(record.renderedBounds),
    depthCategory: `${record.depthCategory} (${record.depth})`
  });
}
