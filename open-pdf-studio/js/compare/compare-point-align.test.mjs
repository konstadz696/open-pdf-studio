// Align by points: two point pairs give the expected similarity transform.

import test from 'node:test';
import assert from 'node:assert/strict';
import { alignmentFromPoints, nextPickSide, mapOldPoint } from './point-align.js';
import { alignmentMatrix, applyPoint } from './alignment.js';
import { PT_PER_MM } from './detect-plan.js';

const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg}: ${a} vs ${b}`);
const SIZE = { width: 600, height: 400 };
const P = (x, y) => ({ x, y });

test('pure translation: A1 -> B1, scale 1, rotation 0', () => {
  const r = alignmentFromPoints({ a1: P(100, 100), a2: P(300, 100), b1: P(140, 90), b2: P(340, 90) }, SIZE, SIZE);
  assert.ok(r.ok);
  near(r.scale, 1, 1e-12, 'scale');
  near(r.rotation, 0, 1e-12, 'rotation');
  assert.deepEqual(r.matrix.slice(0, 4).map((v) => Math.round(v * 1e9) / 1e9), [1, 0, 0, 1]);
  near(r.matrix[4], 40, 1e-9, 'e');
  near(r.matrix[5], -10, 1e-9, 'f');
  near(r.alignment.dx, 40 / PT_PER_MM, 1e-9, 'dx mm');
  near(r.alignment.dy, -10 / PT_PER_MM, 1e-9, 'dy mm');
  assert.equal(r.warnings.length, 0);
});

test('90 degree rotation about A1', () => {
  // Old direction (+x) becomes new direction (+y).
  const r = alignmentFromPoints({ a1: P(100, 100), a2: P(200, 100), b1: P(50, 50), b2: P(50, 150) }, SIZE, SIZE);
  assert.ok(r.ok);
  near(r.scale, 1, 1e-12, 'scale');
  near(r.rotation, 90, 1e-9, 'rotation');
  const [x1, y1] = mapOldPoint(r.matrix, P(100, 100));
  const [x2, y2] = mapOldPoint(r.matrix, P(200, 100));
  near(x1, 50, 1e-9, 'A1 x'); near(y1, 50, 1e-9, 'A1 y');
  near(x2, 50, 1e-9, 'A2 x'); near(y2, 150, 1e-9, 'A2 y');
  assert.equal(r.warnings.length, 0, '90 is not beyond 90');
});

test('2x scale', () => {
  const r = alignmentFromPoints({ a1: P(10, 20), a2: P(110, 20), b1: P(30, 40), b2: P(230, 40) }, SIZE, SIZE);
  assert.ok(r.ok);
  near(r.scale, 2, 1e-12, 'scale');
  near(r.alignment.scale, 2, 1e-12, 'alignment scale');
  near(r.rotation, 0, 1e-12, 'rotation');
  const [x, y] = mapOldPoint(r.matrix, P(10, 20));
  near(x, 30, 1e-9, 'A1 x'); near(y, 40, 1e-9, 'A1 y');
});

test('the alignment reproduces the matrix through alignmentMatrix', () => {
  const small = { width: 500, height: 300 };
  const big = { width: 800, height: 600 };
  const r = alignmentFromPoints({ a1: P(40, 50), a2: P(240, 90), b1: P(100, 120), b2: P(480, 230) }, small, big);
  assert.ok(r.ok);
  const m = alignmentMatrix(r.alignment, small, big);
  for (let i = 0; i < 6; i++) near(m[i], r.matrix[i], 1e-9, `m[${i}]`);
  for (const [p, q] of [[P(40, 50), P(100, 120)], [P(240, 90), P(480, 230)]]) {
    const [x, y] = applyPoint(m, p.x, p.y);
    near(x, q.x, 1e-9, 'x'); near(y, q.y, 1e-9, 'y');
  }
});

test('coincident or too close points are refused, never NaN', () => {
  for (const pts of [
    { a1: P(5, 5), a2: P(5, 5), b1: P(1, 1), b2: P(50, 50) },
    { a1: P(5, 5), a2: P(80, 5), b1: P(1, 1), b2: P(1, 1) },
    { a1: P(5, 5), a2: P(5.5, 5), b1: P(1, 1), b2: P(50, 50) },
    { a1: P(5, 5), a2: P(80, 5), b1: P(1, 1), b2: P(1, 1.9) },
  ]) {
    const r = alignmentFromPoints(pts, SIZE, SIZE);
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'coincident');
    assert.ok(r.message);
  }
  assert.equal(alignmentFromPoints({ a1: P(NaN, 0), a2: P(1, 1), b1: P(0, 0), b2: P(5, 5) }, SIZE, SIZE).ok, false);
  assert.equal(alignmentFromPoints({ a1: P(0, 0) }, SIZE, SIZE).ok, false);
});

test('rotation beyond 90 degrees warns but still applies', () => {
  const r = alignmentFromPoints({ a1: P(100, 100), a2: P(200, 100), b1: P(300, 100), b2: P(200, 100) }, SIZE, SIZE);
  assert.ok(r.ok);
  near(Math.abs(r.rotation), 180, 1e-9, 'rotation');
  assert.equal(r.warnings.length, 1);
  assert.ok(Object.values(r.alignment).every(Number.isFinite));
});

test('click order is old, new, old, new', () => {
  assert.equal(nextPickSide([]), 'old');
  assert.equal(nextPickSide([1]), 'new');
  assert.equal(nextPickSide([1, 2]), 'old');
  assert.equal(nextPickSide([1, 2, 3]), 'new');
  assert.equal(nextPickSide([1, 2, 3, 4]), null);
});
