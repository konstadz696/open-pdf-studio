// Align by points: a similarity transform from two pairs of corresponding
// points (old page A1 -> new page B1, old page A2 -> new page B2).
//
//   scale    = |B2 - B1| / |A2 - A1|
//   rotation = angle(B2 - B1) - angle(A2 - A1)
//   A1 maps onto B1 after the scale and the rotation.
//
// All points are in page points (top-left origin, pdf.js viewport at scale 1),
// the same space as alignment.js. The matrix is composed with the helpers of
// alignment.js and converted to the {dx, dy, rotation, scale} of an alignment
// by matrixToAlignment, so there is one definition of the transform.
//
// Pure module. Unit tested in compare-point-align.test.mjs.

import { multiply, applyPoint, matrixToAlignment, normalizeAlignment } from './alignment.js';

/** Points closer together than this (in page points) give no usable direction. */
export const MIN_POINT_DISTANCE = 1;
/** A rotation beyond this many degrees means the points are probably swapped. */
export const ROTATION_WARN_DEG = 90;
/** The order of the clicks: old, new, old, new. */
export const PICK_SIDES = Object.freeze(['old', 'new', 'old', 'new']);

const isPoint = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const translation = (x, y) => [1, 0, 0, 1, x, y];

/** Which pane the next click belongs to, or null when all four points exist. */
export function nextPickSide(points) {
  const n = Array.isArray(points) ? points.length : 0;
  return n >= PICK_SIDES.length ? null : PICK_SIDES[n];
}

/** Named pairs from the picked list [A1, B1, A2, B2]. */
export function pairsFromPoints(points) {
  if (!Array.isArray(points) || points.length < 4) return null;
  const [a1, b1, a2, b2] = points;
  return { a1, b1, a2, b2 };
}

/**
 * Similarity transform from two point pairs.
 * @param {{a1,b1,a2,b2}} pts each {x, y}; a* on the old page, b* on the new page
 * @param {{width:number,height:number}} oldSize page points
 * @param {{width:number,height:number}} newSize page points
 * @returns {{ok:true, matrix:number[], alignment:object, scale:number, rotation:number, warnings:string[]}
 *   | {ok:false, reason:string, message:string}}
 */
export function alignmentFromPoints(pts, oldSize, newSize) {
  const { a1, b1, a2, b2 } = pts || {};
  if (![a1, b1, a2, b2].every(isPoint)) {
    return { ok: false, reason: 'incomplete', message: 'Pick two points on each page.' };
  }
  const ax = a2.x - a1.x;
  const ay = a2.y - a1.y;
  const bx = b2.x - b1.x;
  const by = b2.y - b1.y;
  const lenA = Math.hypot(ax, ay);
  const lenB = Math.hypot(bx, by);
  if (!(lenA >= MIN_POINT_DISTANCE) || !(lenB >= MIN_POINT_DISTANCE)) {
    return {
      ok: false,
      reason: 'coincident',
      message: 'The two points are too close together (under 1 pt). Pick points further apart.',
    };
  }
  const scale = lenB / lenA;
  const theta = Math.atan2(by, bx) - Math.atan2(ay, ax);
  const c = scale * Math.cos(theta);
  const s = scale * Math.sin(theta);
  // p_new = B1 + S·R·(p_old - A1)
  const matrix = multiply(translation(b1.x, b1.y), multiply([c, s, -s, c, 0, 0], translation(-a1.x, -a1.y)));
  if (!matrix.every(Number.isFinite)) {
    return { ok: false, reason: 'degenerate', message: 'These points do not give a valid alignment.' };
  }
  const alignment = normalizeAlignment(matrixToAlignment(matrix, oldSize, newSize));
  const rotation = alignment.rotation;
  const warnings = [];
  if (Math.abs(rotation) > ROTATION_WARN_DEG) {
    warnings.push(`Rotation is ${rotation.toFixed(1)}°: the points are probably swapped.`);
  }
  return { ok: true, matrix, alignment, scale, rotation, warnings };
}

/** Where the old point lands on the new page; used to check A1 -> B1. */
export function mapOldPoint(matrix, p) {
  return applyPoint(matrix, p.x, p.y);
}
