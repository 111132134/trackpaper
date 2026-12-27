'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('./core.js');
const at = (lon, ele = null, lat = 0) => ({ lat, lon, ele });
const close = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, a + ' ≠ ' + b);
const pair = () => T.measure([[at(0, 0), at(.01, 100)], [at(.2, 400), at(.21, 300)]]);

test('short arc and local scale across the antimeridian', () => {
  const crossing = T.measure([[at(179.99), at(-179.99)]]);
  close(crossing.total, 2223.902);
  const [a, b] = T.project(crossing).parts[0];
  close(b.x - a.x, crossing.total);
  close(b.y, a.y);
  const middle = T.crop(crossing, crossing.total / 4, crossing.total * .75).parts[0];
  close(middle[0].lon, 179.995, 1e-7);
  close(middle[1].lon, -179.995, 1e-7);
});

test('regional polar tracks remain finite and east-facing', () => {
  const route = T.project(T.measure([[at(-1,0,89.9),at(1,0,89.9)]]));
  const [a,b] = route.parts[0];
  assert.ok(Number.isFinite(a.y) && b.x > a.x);
  close(route.total,b.x - a.x);
});

test('a gap contributes neither distance nor elevation change', () => {
  const route = pair();
  close(route.total, 2223.902);
  close(route.parts[1][0].d, route.parts[0][1].d);
  const stats = T.summary(route);
  assert.equal(stats.gain, 100);
  assert.equal(stats.loss, 100);
});

test('crop interpolates both ends and keeps breaks at equal cumulative distances', () => {
  const route = pair();
  const result = T.crop(route, route.total / 4, route.total * .75);
  assert.equal(result.parts.length, 2);
  const [[a,b],[c,d]] = result.parts;
  close(a.ele, 50);
  close(d.ele, 350);
  close(a.d, 0);
  close(d.d, result.total);
  assert.equal(c.d, b.d);
  assert.equal(T.crop(route, 0, route.parts[0][1].d).parts.length, 1);
  assert.equal(T.crop(route, route.parts[1][0].d, route.total).parts.length, 1);
  assert.equal(route.parts[0][0].ele, 0);
});

test('cursor finds actual legs, never the line through the gap', () => {
  const route = T.project(pair());
  const [a, b] = route.parts[0];
  const point = T.nearest(route, (a.x + b.x) / 2, 8);
  close(point.ele, 50);
  close(T.at(route, point.d).x, point.x);
  const middle = T.nearest(route,0,0);
  assert.ok(Math.abs(middle.x) > 9000);
});

test('missing elevations survive interpolation and never imply sea level', () => {
  const route = T.measure([[at(0,-13), at(.01), at(.02,800)]]);
  const stats = T.summary(route);
  assert.equal(stats.low, -13);
  assert.equal(stats.gain, null);
  assert.equal(stats.loss, null);
  assert.equal(stats.missing, true);
  assert.equal(T.at(T.project(route), 400).ele, null);
  assert.equal(T.crop(route, 30, 50).parts[0][0].ele, null);
});

test('coordinates, GPX numeric fields, degenerate tracks and oversized regions', () => {
  const point = (lat,lon,ele) => ({ getAttribute: key => key === 'lat' ? lat : lon,
    children: ele === null ? [] : [{ localName: 'ele', textContent: ele }] });
  assert.deepEqual(T.readPoint(point('2.00', '179.5', '-3.0')), at(179.5, -3, 2));
  for (const values of [['91','0',null], ['-11','181',null], ['', '80', null], ['3','4','NaN']])
    assert.throws(() => T.readPoint(point(...values)), /invalid/);
  assert.throws(() => T.measure([[at(0), at(0)]]), /short/);
  assert.throws(() => T.crop(pair(), 25, 12), /range/);
  assert.throws(() => T.project(T.measure([[at(0),at(55)]])), /wide/);
  assert.throws(() => T.parse('<!DOCTYPE gpx><gpx/>'), /invalid/);
});
