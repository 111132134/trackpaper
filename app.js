'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const ui = {
    sampleGPX: ['Sample GPX ↓', '示例 GPX ↓'],
    open: ['Open GPX', '打开 GPX'], route: ['Route', '路线'],
    short: ['Sample · Short walk', '虚构短线 · 灯湾'], long: ['Sample · Ridge hike', '虚构长线 · 纸杉岭'],
    local: ['Local GPX', '本地 GPX'], sampleSave: ['Download fictional GPX', '下载虚构 GPX'],
    ridge: ['Paper Fir Ridge', '纸杉岭'], inlet: ['Lantern Inlet', '灯湾小径'],
    untitled: ['My walk', '我的步行路线'], title: ['Map title', '图名'],
    crop: ['Distance range', '截取里程'], from: ['Start', '起点'], to: ['Finish', '终点'],
    reset: ['Full route', '恢复全程'], inspect: ['Trace route', '沿线查看'],
    cropNote: ['Move either end to trim the map and profile. Breaks add no distance.',
      '拖动起点或终点，地图与剖面同步裁剪。断点之间不计里程。'],
    output: ['Print & export', '打印与导出'], print: ['Print map', '打印路线图'],
    privacy: ['Files stay in this tab. Exports omit GPS coordinates and timestamps. The route shape can still reveal a location.',
      '文件只在当前页面处理。导出图不含原始坐标和时间，路线形状仍可能暴露位置。'],
    missing: ['No elevation recorded', '没有海拔记录'], dismiss: ['Dismiss', '关闭'],
    invalid: ['Check the GPX structure, coordinates and elevations.', '请检查 GPX 结构、坐标和海拔。'],
    shortError: ['Include a track or route with at least one metre of travel.', '至少需要一米长的轨迹或路线。'],
    wide: ['Choose a regional route within 1,000 km of its projection centre.', '请选择距投影中心不超过 1000 公里的局部路线。'],
    large: ['Maximum 8 MiB and 50,000 points per file.', '单个文件最多 8 MiB、50,000 个点。'],
    failed: ['Could not create the image. Try SVG instead.', '图片生成失败，请尝试导出 SVG。'],
    reading: ['Reading…', '读取中…'], change: ['Replace the current route and edits?', '替换当前路线和编辑内容？'],
  };
  let zh = navigator.language.toLowerCase().startsWith('zh');
  const t = key => ui[key][zh ? 1 : 0];
  let original, route, plate, origin, editedTitle, sourceXML, acceptedRange;
  let notice;
  function report(key) {
    notice = key;
    $('warning').hidden = !key;
    $('warning').querySelector('span').textContent = key ? t(key) : '';
  }
  $('warning').querySelector('button').onclick = () => report();
  function translate() {
    document.documentElement.lang = zh ? 'zh-CN' : 'en';
    document.querySelectorAll('[data-t]').forEach(el => el.textContent = t(el.dataset.t));
    document.querySelectorAll('[data-tip]').forEach(el => {
      el.title = t(el.dataset.tip);
      el.setAttribute('aria-label', el.title);
    });
    $('language').textContent = zh ? 'EN' : '中文';
    report(notice);
  }
  function defaultTitle() {
    return t(origin === 'long' ? 'ridge' : origin === 'short' ? 'inlet' : 'untitled');
  }

  function trace(point) {
    const place = (id, x, y) => {
      $(id).setAttribute('cx', x);
      $(id).setAttribute('cy', y);
    };
    place('locator', plate.X(point), plate.Y(point));
    place('pin', plate.X(point), plate.Y(point));
    const x = plate.U(point.d);
    $('hair').setAttribute('d', 'M' + x + ' ' + Plate.ceiling + 'V' + Plate.base);
    $('dot').setAttribute('visibility', point.ele === null ? 'hidden' : 'visible');
    if (point.ele !== null) place('dot', x, plate.V(point.ele));
    $('cursor').value = Math.round(point.d / route.total * 10000);
    $('reading').textContent = Plate.distance(point.d) + '  /  ' + Plate.heightText(point.ele);
    $('cursor').setAttribute('aria-valuetext', $('reading').textContent);
  }
  function traceSlider() {
    trace(Track.at(route, route.total * ($('cursor').value / 10000)));
  }
  $('cursor').oninput = traceSlider;
  function locate(e) {
    const rect = $('paper').getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width * Plate.width;
    const y = (e.clientY - rect.top) / rect.height * Plate.height;
    if (x >= Plate.left && x <= Plate.right && y >= Plate.top && y <= Plate.bottom) {
      trace(Track.nearest(route, (x - plate.cx) / plate.scale, (plate.cy - y) / plate.scale));
    } else if (x >= Plate.chartLeft && x <= Plate.right && y >= Plate.ceiling - 20 && y <= Plate.base + 30) {
      trace(Track.at(route, (x - Plate.chartLeft) / (Plate.right - Plate.chartLeft) * route.total));
    }
  }
  $('paper').onpointerdown = $('paper').onpointermove = locate;

  function draw() {
    const heading = $('title').value.trim() || defaultTitle();
    plate = Plate.render(route, heading, origin !== 'local', zh);
    $('art').innerHTML = plate.svg;
    const points = route.parts.reduce((count, part) => count + part.length, 0);
    $('detail').textContent = zh
      ? points + ' 个点 · ' + route.parts.length + ' 段 · 等距方位投影'
      : points + ' points · ' + route.parts.length + ' segment' + (route.parts.length === 1 ? '' : 's') + ' · Azimuthal equidistant';
    traceSlider();
  }

  function applyRange() {
    const start = $('start'), end = $('end');
    const from = original.total * (start.value / start.max);
    const to = original.total * (end.value / end.max);
    try {
      route = Track.project(Track.crop(original, from, to));
    } catch (error) {
      if (error.message !== 'wide' || !acceptedRange) throw error;
      [start.value, end.value] = acceptedRange;
      report('wide');
      return;
    }
    acceptedRange = [start.value, end.value];
    if (notice === 'wide') report();
    for (const [input, d] of [[start, from], [end, to]]) {
      $(input.id + 'Read').textContent = Plate.distance(d);
      input.setAttribute('aria-valuetext', Plate.distance(d));
    }
    draw();
  }
  function reset() {
    const max = Math.min(10000, Math.floor(original.total));
    $('start').max = $('end').max = max;
    $('start').value = 0;
    $('end').value = max;
    applyRange();
  }
  $('start').oninput = () => {
    $('start').value = Math.min(+$('start').value, +$('end').value - 1);
    applyRange();
  };
  $('end').oninput = () => {
    $('end').value = Math.max(+$('end').value, +$('start').value + 1);
    applyRange();
  };
  $('reset').onclick = reset;
  $('title').oninput = () => { editedTitle = true; draw(); };
  $('language').onclick = () => {
    zh = !zh;
    translate();
    if (!editedTitle) $('title').value = defaultTitle();
    draw();
  };

  function load(xml, kind) {
    const next = Track.parse(xml);
    Track.project(next); // Check the geographic extent before replacing the map.
    const changed = original && (origin === 'local' || editedTitle || +$('start').value || $('end').value !== $('end').max);
    if (changed && !confirm(t('change'))) return;
    report();
    original = next;
    origin = kind;
    sourceXML = kind === 'local' ? null : xml;
    $('gpx').hidden = !sourceXML;
    $('local').hidden = kind !== 'local';
    $('samples').value = origin;
    editedTitle = false;
    $('title').value = defaultTitle();
    $('cursor').value = 3300;
    reset();
  }
  $('samples').onchange = () => {
    const choice = $('samples').value;
    $('samples').value = origin;
    load(sampleGPX(choice === 'short'), choice);
  };
  $('open').onclick = () => $('file').click();
  $('file').onchange = async () => {
    const file = $('file').files[0];
    $('file').value = '';
    if (!file) return;
    $('open').disabled = $('samples').disabled = true;
    $('open').querySelector('span').textContent = t('reading');
    try {
      if (file.size > Track.size.bytes) throw Error('large');
      const xml = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
      load(xml, 'local');
    } catch (error) {
      const key = error.message;
      report(key === 'short' ? 'shortError' : ['wide','large'].includes(key) ? key : 'invalid');
    } finally {
      $('open').disabled = $('samples').disabled = false;
      $('open').querySelector('span').textContent = t('open');
    }
  };

  function save(blob, file) {
    if (!blob) return report('failed');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = file;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  const svgFile = () => new Blob([plate.svg], { type: 'image/svg+xml;charset=utf-8' });
  $('svg').onclick = () => save(svgFile(), 'trackpaper.svg');
  $('gpx').onclick = () => save(new Blob([sourceXML], { type: 'application/gpx+xml' }), 'fictional-' + origin + '.gpx');
  $('png').onclick = async () => {
    $('png').disabled = true;
    const url = URL.createObjectURL(svgFile());
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = Plate.width * 3;
      canvas.height = Plate.height * 3;
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      save(blob, 'trackpaper.png');
    } catch {
      report('failed');
    } finally {
      URL.revokeObjectURL(url);
      $('png').disabled = false;
    }
  };
  $('print').onclick = () => window.print();
  translate();
  load(sampleGPX(false), 'long');
})();
