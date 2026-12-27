'use strict';

const Track = (() => {
  const R = 6371008.8;
  const rad = Math.PI / 180;
  const size = { bytes: 8 * 1024 * 1024, points: 50000 };
  const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
  function numeric(value) {
    if (typeof value !== 'string' || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value.trim()))
      throw Error('invalid');
    const n = Number(value);
    if (!Number.isFinite(n)) throw Error('invalid');
    return n;
  }
  function readPoint(pt) {
    const lat = numeric(pt.getAttribute('lat'));
    const lon = numeric(pt.getAttribute('lon'));
    const tag = Array.from(pt.children).find(el => el.localName === 'ele');
    const ele = tag ? numeric(tag.textContent) : null;
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180 || Math.abs(ele) > 100000) throw Error('invalid');
    return { lat, lon, ele };
  }
  function parse(text) {
    if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw Error('invalid');
    const xml = new DOMParser().parseFromString(text, 'application/xml');
    if (xml.documentElement.localName !== 'gpx' || xml.getElementsByTagName('parsererror').length)
      throw Error('invalid');
    const segments = [];
    let count = 0;
    function take(group, name) {
      const points = [];
      for (const pt of group.children) {
        if (pt.localName !== name) continue;
        if (++count > size.points) throw Error('large');
        points.push(readPoint(pt));
      }
      if (points.length) segments.push(points);
    }
    for (const item of xml.documentElement.children) {
      if (item.localName === 'trk') {
        for (const segment of item.children)
          if (segment.localName === 'trkseg') take(segment, 'trkpt');
      } else if (item.localName === 'rte') take(item, 'rtept');
    }
    return measure(segments);
  }

  function distance(a, b) {
    const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2 + Math.cos(a.lat * rad) *
      Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(clamp(h, 0, 1)));
  }

  function measure(segments) {
    let total = 0;
    const parts = [];
    for (const segment of segments) {
      const points = [];
      for (const p of segment) {
        const last = points.at(-1);
        if (last) {
          const length = distance(last, p);
          if (length < 0.001) continue;
          total += length;
        }
        points.push({ ...p, d: total });
      }
      if (points.length > 1) parts.push(points);
    }
    if (total < 1) throw Error('short');
    return { parts, total };
  }

  function xyz(p) {
    const lat = p.lat * rad;
    const lon = p.lon * rad;
    return [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
  }

  function interpolate(a, b, d) {
    if (d <= a.d) return a;
    if (d >= b.d) return b;
    const t = (d - a.d) / (b.d - a.d);
    const angle = (b.d - a.d) / R;
    const u = Math.sin((1 - t) * angle), v = Math.sin(t * angle);
    const end = xyz(b);
    const [x, y, z] = xyz(a).map((n, i) => u * n + v * end[i]);
    return {
      d,
      lat: Math.atan2(z, Math.hypot(x, y)) / rad,
      lon: Math.atan2(y, x) / rad,
      ele: a.ele === null || b.ele === null ? null : a.ele + t * (b.ele - a.ele),
    };
  }

  function crop(route, from, to) {
    if (!(from >= 0 && to <= route.total && from < to)) throw Error('range');
    const parts = [];
    for (const segment of route.parts) {
      if (segment.at(-1).d <= from || segment[0].d >= to) continue;
      const points = [];
      for (let i = 0; i < segment.length; i++) {
        const p = segment[i], prev = segment[i - 1];
        if (prev && prev.d < from && p.d > from) points.push(interpolate(prev, p, from));
        if (p.d > to) {
          if (prev.d < to) points.push(interpolate(prev, p, to));
          break;
        }
        if (p.d >= from) points.push(p);
      }
      parts.push(points.map(p => ({ ...p, d: p.d - from })));
    }
    return { parts, total: to - from };
  }

  // Center on the sphere, then use an azimuthal equidistant map. This keeps
  // nearby points on opposite sides of 180° in the same neighborhood.
  function project(route) {
    const sum = [0, 0, 0];
    for (const segment of route.parts) {
      for (const point of segment) xyz(point).forEach((v, i) => sum[i] += v);
    }
    const phi = Math.atan2(sum[2], Math.hypot(sum[0], sum[1]));
    const lambda = Math.atan2(sum[1], sum[0]);
    const sin = Math.sin(phi), cos = Math.cos(phi);
    const bounds = { west: Infinity, east: -Infinity, south: Infinity, north: -Infinity };
    const parts = route.parts.map(segment => segment.map(p => {
      const a = p.lat * rad, b = p.lon * rad - lambda;
      const angle = Math.acos(clamp(sin * Math.sin(a) + cos * Math.cos(a) * Math.cos(b), -1, 1));
      if (angle * R > 1000000) throw Error('wide');
      const k = angle > 1e-8 ? R * angle / Math.sin(angle) : R;
      const x = k * Math.cos(a) * Math.sin(b);
      const y = k * (cos * Math.sin(a) - sin * Math.cos(a) * Math.cos(b));
      bounds.west = Math.min(bounds.west, x);
      bounds.east = Math.max(bounds.east, x);
      bounds.south = Math.min(bounds.south, y);
      bounds.north = Math.max(bounds.north, y);
      return { ...p, x, y };
    }));
    return { ...route, parts, bounds };
  }

  function summary(route) {
    let gain = 0, loss = 0, known = 0, missing = false;
    let low = Infinity, high = -Infinity;
    for (const segment of route.parts) {
      let last = null;
      for (const { ele } of segment) {
        if (ele === null) missing = true;
        else {
          low = Math.min(low, ele);
          high = Math.max(high, ele);
          if (last !== null) {
            known++;
            gain += Math.max(0, ele - last);
            loss += Math.max(0, last - ele);
          }
        }
        last = ele;
      }
    }
    return { gain: known ? gain : null, loss: known ? loss : null, low, high, missing };
  }

  function position(a, b, t) {
    const mix = (key) => a[key] + t * (b[key] - a[key]);
    const ele = t === 0 ? a.ele : t === 1 ? b.ele :
      a.ele === null || b.ele === null ? null : mix('ele');
    return { x: mix('x'), y: mix('y'), d: mix('d'), ele };
  }
  function at(route, distance) {
    const d = clamp(distance, 0, route.total);
    const part = route.parts.find(points => points.at(-1).d >= d) || route.parts.at(-1);
    let i = 0, j = part.length - 1;
    while (j > i + 1) {
      const mid = (i + j) >> 1;
      if (part[mid].d < d) i = mid;
      else j = mid;
    }
    return position(part[i], part[j], clamp((d - part[i].d) / (part[j].d - part[i].d), 0, 1));
  }
  function nearest(route, x, y) {
    let best = Infinity, hit;
    for (const part of route.parts) {
      for (let i = 1; i < part.length; i++) {
        const a = part[i - 1], b = part[i];
        const dx = b.x - a.x, dy = b.y - a.y;
        const t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy), 0, 1);
        const error = (x - a.x - t * dx) ** 2 + (y - a.y - t * dy) ** 2;
        if (error < best) {
          best = error;
          hit = position(a, b, t);
        }
      }
    }
    return hit;
  }

  return { size, readPoint, parse, measure, distance, crop, project, summary, at, nearest };
})();

if (typeof module !== 'undefined') module.exports = Track;
