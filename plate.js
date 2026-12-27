'use strict';

const Plate = (() => {
  const width = 1024, height = 854;
  const paper = '#fcf9ef', ink = '#193d35', pale = '#b9c9b9', rust = '#c74928';
  const mono = 'Menlo, Consolas, monospace';
  const serif = "Georgia, 'Songti SC', serif";
  const left = 56, right = 968, top = 150, bottom = 554;
  const chartLeft = 140, base = 782, ceiling = 658;
  const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const n = value => Number(value.toFixed(2));
  const distance = m => m < 1000 ? n(m) + ' m' : n(m / 1000) + ' km';
  const heightText = m => m === null ? '—' : Math.round(m) + ' m';
  function nice(x) {
    const scale = 10 ** Math.floor(Math.log10(x));
    return scale * [1, 2, 5, 10].find(v => v * scale >= x);
  }
  function text(x, y, value, size = 17, anchor = 'start', extra = '') {
    return '<text x="' + n(x) + '" y="' + n(y) + '" font-size="' + size +
      '" text-anchor="' + anchor + '" ' + extra + '>' + escape(String(value)) + '</text>';
  }
  function line(x, y, x2, y2, stroke = ink, sw = 1, extra = '') {
    return '<path d="M' + n(x) + ' ' + n(y) + 'L' + n(x2) + ' ' + n(y2) +
      '" stroke="' + stroke + '" stroke-width="' + sw + '" ' + extra + '/>';
  }
  function circle(x, y, r, fill, stroke, sw) {
    return '<circle cx="' + n(x) + '" cy="' + n(y) + '" r="' + r + '" fill="' + fill +
      '" stroke="' + stroke + '" stroke-width="' + sw + '"/>';
  }

  function render(route, title, fictional, lang) {
    const t = (en, zh) => lang ? zh : en;
    const stats = Track.summary(route);
    const { west, east, north, south } = route.bounds;
    const scale = Math.min((right - left - 84) / (east - west), (bottom - top - 76) / (north - south));
    const cx = (right + left - (east + west) * scale) / 2;
    const cy = (top + bottom + (south + north) * scale) / 2;
    const X = p => cx + p.x * scale;
    const Y = p => cy - p.y * scale;
    const U = d => chartLeft + d / route.total * (right - chartLeft);
    const has = Number.isFinite(stats.low);
    const span = has ? Math.max(2, stats.high - stats.low) : 0;
    const low = has ? Math.floor(stats.low - span * 0.09) : 0;
    const high = has ? Math.ceil(stats.high + span * 0.09) : 1;
    const V = ele => base - (ele - low) / (high - low) * (base - ceiling);
    const elements = [
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height +
        '" viewBox="0 0 ' + width + ' ' + height + '" font-family="' + mono + '" fill="' + ink + '">',
      '<title>' + escape(title) + '</title>',
      '<rect width="100%" height="100%" fill="' + paper + '"/>',
      '<path d="M56 43l10-15 10 15zM80 43l10-15 10 15z" fill="' + rust + '"/>',
    ];
    const put = (...parts) => elements.push(...parts);
    const subtitle = fictional ? t('FICTIONAL SAMPLE', '虚构示例') : t('WALKING ROUTE', '步行路线');
    const count = route.parts.length;
    put(text(116, 43, subtitle + '   /   ' + count + t(count === 1 ? ' SEGMENT' : ' SEGMENTS', ' 段'),
      16, 'start', 'letter-spacing="1.5"'));
    const measure = document.createElement('canvas').getContext('2d');
    measure.font = (lang ? '' : 'italic ') + 'bold 55px ' + serif;
    const titleSize = Math.min(55, Math.floor(55 * 423 / Math.max(measure.measureText(title).width, 1)));
    put(text(left, 109, title, titleSize, 'start', 'font-family="' + serif + '" font-weight="bold" font-style="' +
      (lang ? 'normal' : 'italic') + '"'));
    const measures = [
      [642, t('Distance', '里程'), distance(route.total)],
      [803, t('Ascent', '累计爬升'), heightText(stats.gain)],
      [right, t('Descent', '累计下降'), heightText(stats.loss)],
    ];
    const metricSize = Math.min(32, Math.floor(248 / Math.max(...measures.map(row => row[2].length))));
    for (const [x, label, value] of measures) {
      put(text(x, 50, label, 17, 'end'));
      put(text(x, 104, value, metricSize, 'end',
        'font-family="' + serif + '" font-weight="bold"'));
    }

    // Grid spacing and the ruler share the projection scale. Offset the grid
    // around the drawing's midpoint so no absolute coordinates are printed.
    const unit = nice(78 / scale);
    const step = unit * scale;
    const gridX = [], gridY = [];
    for (let x = 512 % step; x < right; x += step) if (x > left) gridX.push(x);
    for (let y = 352 % step; y < bottom; y += step) if (y > top) gridY.push(y);
    put('<rect x="56" y="150" width="912" height="404" fill="#f5f4e9" stroke="' + pale + '"/>');
    for (const x of gridX) {
      put(line(x, top, x, bottom, '#d8dfd0'), line(x, top - 5, x, top + 5), line(x, bottom - 5, x, bottom + 5));
    }
    for (const y of gridY) {
      put(line(left, y, right, y, '#d8dfd0'), line(left - 5, y, left + 5, y), line(right - 5, y, right + 5, y));
      for (const x of gridX) put(line(x-4,y,x+4,y,pale), line(x,y-4,x,y+4,pale));
    }
    put(text(28, 170, 'N', 18, 'middle'), '<path d="M28 180l-11 42 11-9 11 9z"/>',
      '<path d="M28 187v24l8 7z" fill="' + paper + '"/>');
    const routePaths = route.parts.map(segment =>
      'M' + segment.map(p => n(X(p)) + ',' + n(Y(p))).join(' ')).join('');
    for (const [color, size] of [[paper, 11], [rust, 5]]) {
      put('<path d="' + routePaths + '" stroke="' + color + '" stroke-width="' + size +
        '" fill="none" stroke-linecap="round" stroke-linejoin="round"/>');
    }
    const begin = route.parts[0][0], end = route.parts.at(-1).at(-1);
    const tick = nice(route.total / 8);
    const occupied = [begin, end];
    for (let d = tick; d < route.total - tick * 0.25; d += tick) {
      const p = Track.at(route, d);
      const x = X(p), y = Y(p);
      if (occupied.some(q => Math.abs(X(q) - x) < 48 && Math.abs(Y(q) - y) < 40)) continue;
      occupied.push(p);
      put(circle(x, y, 5, ink, paper, 2));
      const km = route.total >= 1000;
      put(text(x, y - 14, n(km ? d / 1000 : d), 16, 'middle',
        'font-weight="bold" stroke="' + paper + '" stroke-width="5" paint-order="stroke"'));
    }
    for (const part of route.parts) {
      for (const p of [part[0], part.at(-1)]) put(circle(X(p), Y(p), 6, paper, rust, 3));
    }
    const loop = Math.hypot(X(begin) - X(end), Y(begin) - Y(end)) < 12;
    put(circle(X(begin), Y(begin), loop ? 17 : 11, ink, paper, 3), circle(X(begin), Y(begin), 4, paper, ink, 1));
    const finish = '<path d="M-9 -9H9V9H-9Z" stroke="' + paper + '" stroke-width="3"/>';
    put('<g transform="translate(' + n(X(end)) + ' ' + n(Y(end)) + ')">' + finish + '</g>');
    put(circle(65, 591, 7, ink, ink, 1), circle(65,591,3,paper,paper,1),
      text(83, 597, t('Start', '起点'), 16),
      '<rect x="163" y="584" width="14" height="14"/>', text(188,597,t('Finish','终点'),16));
    put(text(307,597,t('Grid ', '网格 ') + distance(unit),16));
    const ruler = nice(110 / scale), len = ruler * scale;
    put(line(right-len,592,right,592,ink,6), line(right-len/2,592,right-2,592,paper,3),
      line(right-len,584,right-len,598,ink,2),line(right,584,right,598,ink,2),
      text(right-len-15,597,distance(ruler),16,'end'));

    put(text(left,636,t('ELEVATION', '海拔剖面'),18,'start','font-weight="bold" letter-spacing="1.5"'));
    if (has) {
      if (stats.missing) put(text(right,636,t('Gaps in elevation data','部分海拔缺失'),16,'end','fill="' + rust + '"'));
      for (const e of [low, Math.round((low + high) / 2), high]) {
        put(line(chartLeft,V(e),right,V(e),pale,1,'stroke-dasharray="4 5"'),
          text(chartLeft-14,V(e)+5,e+' m',15,'end'));
      }
      function drawRun(run) {
        if (!run.length) return;
        if (run.length === 1) {
          put(circle(U(run[0].d),V(run[0].ele),3,ink,ink,1));
          return;
        }
        const path = 'M' + run.map(p => n(U(p.d)) + ',' + n(V(p.ele))).join(' ');
        put('<path d="' + path + 'V' + base + 'H' + n(U(run[0].d)) + 'Z" fill="#a7c1a9"/>',
          '<path d="' + path + '" fill="none" stroke="' + ink + '" stroke-width="2.7" stroke-linejoin="round"/>');
      }
      for (const part of route.parts) {
        let run = [];
        for (const p of part) {
          if (p.ele === null) { drawRun(run); run = []; }
          else run.push(p);
        }
        drawRun(run);
      }
    } else {
      put(text(512,730,t('No recorded elevations','未记录海拔'),22,'middle'));
    }
    for (const part of route.parts.slice(1)) {
      const x = U(part[0].d);
      put(line(x,ceiling,x,base,paper,5), line(x,ceiling,x,base,ink,1,'stroke-dasharray="4 5"'));
    }
    put(line(chartLeft,base,right,base), text(chartLeft,813,'0',16,'middle'));
    for (let d = tick; d < route.total * 0.86; d += tick) {
      put(line(U(d),base,U(d),base+6),text(U(d),813,n(route.total >= 1000 ? d/1000 : d),16,'middle'));
    }
    put(text(right,813,distance(route.total),16,'end'), '</svg>');
    return { svg: elements.join(''), X, Y, U, V, scale, cx, cy };
  }
  return { width, height, left, right, top, bottom, chartLeft, base, ceiling, distance, heightText, render };
})();
