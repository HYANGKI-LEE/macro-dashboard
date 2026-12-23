// 차트 도구모음: PNG 저장 · 영역 확대 · 이동 · 확대/축소 · 오토스케일 · 처음 화면 · 이미지 복사
// (fisis 대시보드의 Plotly 도구모음과 같은 구성을 ECharts 위에 만든 것)
// 사용: ChartTools.attach(chart, el, title) 는 차트를 만들 때 한 번, ChartTools.reset(chart) 는 새로 그린 뒤마다.
const ChartTools = (() => {
  // 복사 그림: 가로 8cm x 세로 6cm, 글씨 7pt, 300dpi (화면 px 는 96dpi 기준)
  const COPY = { w: Math.round((8 / 2.54) * 96), h: Math.round((6 / 2.54) * 96), font: (7 * 96) / 72, dpi: 300 };
  const YEAR = 365 * 864e5;
  const states = new Map(); // chart -> { mode, home, title }

  const ICONS = {
    png: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    zoom: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/>',
    pan: '<path d="M12 3v18M3 12h18M12 3l-2.5 2.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5M3 12l2.5-2.5M3 12l2.5 2.5M21 12l-2.5-2.5M21 12l-2.5 2.5"/>',
    in: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M12 8v8M8 12h8"/>',
    out: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 12h8"/>',
    auto: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5M12 8v8M12 8l-2 2M12 8l2 2M12 16l-2-2M12 16l2-2"/>',
    home: '<path d="M4 11l8-7 8 7M6 10v10h12V10"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="1.5"/><path d="M16 8V4H4v12h4"/>',
  };
  const BUTTONS = [
    ['png', 'PNG로 저장'],
    ['zoom', '영역 확대 (드래그, 더블클릭하면 처음 화면)'],
    ['pan', '이동 (드래그)'],
    ['in', '확대'],
    ['out', '축소'],
    ['auto', '오토스케일 (보이는 기간에 세로축 맞춤)'],
    ['home', '처음 화면으로'],
    ['copy', '이미지 복사 (가로 8cm × 세로 6cm, 글씨 7pt)'],
  ];

  function toast(msg, bad) {
    let t = document.getElementById('chart-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'chart-toast';
      t.setAttribute('role', 'status');
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.toggle('bad', !!bad);
    t.classList.add('on');
    clearTimeout(t.timer);
    t.timer = setTimeout(() => t.classList.remove('on'), 2600);
  }

  // ===== 축 범위 =====
  const axisOf = (chart, dim, i) => chart.getModel().getComponent(`${dim}Axis`, i).axis;
  const extentOf = (chart, dim, i = 0) => axisOf(chart, dim, i).scale.getExtent().slice();
  const isTime = (chart) => axisOf(chart, 'x', 0).type === 'time';
  const usedY = (chart) => [...new Set(chart.getOption().series.map((s) => s.yAxisIndex || 0))];

  // x: [min, max], ys: { 축 번호: [min, max, 눈금 간격?] }. 주지 않은 축은 그대로 둔다.
  function setRange(chart, x, ys) {
    const opt = {};
    if (x && isTime(chart)) {
      const axis = { min: x[0], max: x[1] };
      // 짧게 확대하면 월·일 라벨도 보이게 (한 해만 보는 화면은 원래 월 라벨이라 그대로)
      if (typeof states.get(chart).home.xLabel !== 'string') {
        const span = x[1] - x[0];
        axis.axisLabel = { formatter: { year: '{yyyy}', month: span < 2 * YEAR ? '{M}월' : '', day: span < YEAR / 4 ? '{M}/{d}' : '', hour: '', minute: '', second: '', millisecond: '', none: '' } };
      }
      opt.xAxis = [axis];
    }
    if (ys) {
      opt.yAxis = chart.getOption().yAxis.map((_, i) => {
        if (!ys[i]) return {};
        const [min, max, interval = null] = ys[i];
        // 끝값이 3.2741 처럼 어중간하면 라벨을 숨긴다
        return { min, max, interval, axisLabel: { showMinLabel: interval ? null : false, showMaxLabel: interval ? null : false } };
      });
    }
    chart.setOption(opt);
  }

  // 새로 그린 직후: 처음 화면 상태를 기억
  // title: 데이터에 따라 제목이 바뀌는 차트만 넘긴다
  function reset(chart, title) {
    if (title) states.get(chart).title = title;
    const o = chart.getOption();
    states.get(chart).home = { x: [o.xAxis[0].min, o.xAxis[0].max], xLabel: o.xAxis[0].axisLabel.formatter, xExtent: extentOf(chart, 'x') };
  }

  function goHome(chart) {
    const { home } = states.get(chart);
    chart.setOption({
      xAxis: [{ min: home.x[0] ?? null, max: home.x[1] ?? null, axisLabel: { formatter: home.xLabel ?? null } }],
      yAxis: chart.getOption().yAxis.map(() => ({ min: null, max: null, interval: null, axisLabel: { showMinLabel: null, showMaxLabel: null } })),
    });
  }

  function scaleBy(chart, k) {
    const around = ([a, b]) => { const c = (a + b) / 2; const h = ((b - a) / 2) * k; return [c - h, c + h]; };
    const { xExtent } = states.get(chart).home;
    let x = around(extentOf(chart, 'x'));
    if (k > 1) x = [Math.max(x[0], xExtent[0]), Math.min(x[1], xExtent[1])]; // 데이터가 없는 기간까지 넓히지 않음
    setRange(chart, x, Object.fromEntries(usedY(chart).map((i) => [i, around(extentOf(chart, 'y', i))])));
  }

  const niceStep = (span) => {
    const raw = span / 5;
    const p = 10 ** Math.floor(Math.log10(raw));
    return [1, 2, 2.5, 5, 10].find((m) => m * p >= raw) * p;
  };

  // 지금 보이는 기간의 (범례에서 켜져 있는) 값에 세로축을 맞춘다
  function autoscale(chart) {
    const o = chart.getOption();
    const on = o.legend?.[0]?.selected || {};
    const time = isTime(chart);
    const [from, to] = extentOf(chart, 'x');
    const ys = {};
    usedY(chart).forEach((i) => {
      const vals = [];
      const stacks = new Map(); // 누적 막대는 양수·음수를 따로 쌓는다
      let bar = false;
      o.series.filter((s) => (s.yAxisIndex || 0) === i && on[s.name] !== false).forEach((s) => {
        if (s.type === 'bar') bar = true;
        s.data.forEach((d, n) => {
          const [t, v] = Array.isArray(d) ? d : [n, d];
          if (v === null || v === undefined || !Number.isFinite(v)) return;
          if (time && (+t < from || +t > to)) return;
          if (!s.stack) { vals.push(v); return; }
          const key = `${t}|${v >= 0}`;
          stacks.set(key, (stacks.get(key) || 0) + v);
        });
      });
      vals.push(...stacks.values());
      if (!vals.length) return;
      if (bar) vals.push(0);
      let lo = Infinity;
      let hi = -Infinity;
      vals.forEach((v) => { lo = Math.min(lo, v); hi = Math.max(hi, v); });
      const step = niceStep(hi - lo || Math.abs(hi) || 1);
      const a = Math.floor(lo / step + 1e-9);
      let b = Math.ceil(hi / step - 1e-9);
      if (a === b) b += 1;
      const r = (n) => Number((n * step).toPrecision(12));
      ys[i] = [r(a), r(b), step];
    });
    setRange(chart, null, ys);
  }

  // ===== 드래그: 영역 확대 / 이동 =====
  function bindDrag(chart, el) {
    const at = (e) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const inGrid = (p) => chart.containPixel({ gridIndex: 0 }, p);

    el.addEventListener('pointerdown', (e) => {
      // 손가락 터치는 화면 스크롤에 쓰이므로 건드리지 않는다
      if (e.button !== 0 || e.pointerType === 'touch' || e.target.closest('.chart-tools')) return;
      const p0 = at(e);
      if (!inGrid(p0)) return;
      e.preventDefault();
      const { mode } = states.get(chart);
      const g = chart.getModel().getComponent('grid', 0).coordinateSystem.getRect();
      const x0 = extentOf(chart, 'x');
      const y0 = usedY(chart).map((i) => [i, extentOf(chart, 'y', i)]);
      const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
      const value = ([a, b], f) => a + (b - a) * f;
      let box = null;
      let moved = false;
      let sel = null;

      const move = (ev) => {
        const p = at(ev);
        const dx = p[0] - p0[0];
        const dy = p[1] - p0[1];
        if (!moved) {
          if (Math.hypot(dx, dy) < 6) return;
          moved = true;
          chart.setOption({ tooltip: { show: false } });
          chart.dispatchAction({ type: 'hideTip' });
        }
        if (mode === 'pan') {
          const sx = (-dx / g.width) * (x0[1] - x0[0]);
          setRange(chart, [x0[0] + sx, x0[1] + sx], Object.fromEntries(y0.map(([i, r]) => {
            const s = (dy / g.height) * (r[1] - r[0]);
            return [i, [r[0] + s, r[1] + s]];
          })));
          return;
        }
        // 거의 가로로만 끌면 기간만, 세로로만 끌면 세로축만 확대
        const onlyX = Math.abs(dy) < 20 || !isFinite(dy);
        const onlyY = !onlyX && Math.abs(dx) < 20;
        const full = !isTime(chart);
        const qx = clamp(p[0], g.x, g.x + g.width);
        const qy = clamp(p[1], g.y, g.y + g.height);
        sel = {
          x: onlyY || full ? [g.x, g.x + g.width] : [Math.min(p0[0], qx), Math.max(p0[0], qx)],
          y: onlyX ? [g.y, g.y + g.height] : [Math.min(p0[1], qy), Math.max(p0[1], qy)],
          onlyX, onlyY,
        };
        if (!box) { box = document.createElement('div'); box.className = 'zoom-box'; el.appendChild(box); }
        Object.assign(box.style, { left: `${sel.x[0]}px`, width: `${sel.x[1] - sel.x[0]}px`, top: `${sel.y[0]}px`, height: `${sel.y[1] - sel.y[0]}px` });
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        box?.remove();
        if (!moved) return;
        chart.setOption({ tooltip: { show: true } });
        if (mode === 'pan' || !sel) return;
        const x = sel.onlyY ? null : sel.x.map((px) => value(x0, (px - g.x) / g.width));
        const ys = sel.onlyX ? null : Object.fromEntries(y0.map(([i, r]) => [i, [value(r, 1 - (sel.y[1] - g.y) / g.height), value(r, 1 - (sel.y[0] - g.y) / g.height)]]));
        setRange(chart, x, ys);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    });
    el.addEventListener('dblclick', (e) => { if (!e.target.closest('.chart-tools') && inGrid(at(e))) goHome(chart); });
  }

  // ===== 그림 만들기 =====
  // 지금 화면 상태(확대·범례 선택 포함)를 제목을 넣어 화면 밖에 다시 그린다
  function render(chart, { w, h, font, ratio }) {
    const { title } = states.get(chart);
    const o = chart.getOption();
    const small = font < 11;
    const holder = document.createElement('div');
    holder.style.cssText = `position:fixed;left:-10000px;top:0;width:${w}px;height:${h}px`;
    document.body.appendChild(holder);
    const tmp = echarts.init(holder, null, { devicePixelRatio: ratio });
    try {
      // 꺼 둔 시리즈는 그림의 범례에서도 뺀다
      const on = o.legend?.[0]?.selected || {};
      const names = o.series.map((s) => s.name).filter((n) => on[n] !== false);
      const legendOn = o.legend?.[0]?.show !== false && o.series.length > 1;
      const widthOf = (s) => [...s].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? font : font * 0.58), 0);
      const key = font * 1.4;
      let rows = legendOn ? 1 : 0;
      let cur = 0;
      if (legendOn) names.forEach((n) => {
        const len = widthOf(n) + key + 5 + font;
        if (cur && cur + len > w - 12) { rows += 1; cur = 0; }
        cur += len;
      });
      const titleH = font * 2;
      const legendH = rows * font * 1.6;
      const unitH = o.yAxis.some((a) => a.name) ? font * 1.7 : font * 0.6;
      const label = { fontSize: font, color: '#333' };
      o.animation = false;
      o.backgroundColor = '#fff';
      o.textStyle = { ...o.textStyle, fontFamily: '"Malgun Gothic", Pretendard, sans-serif', fontSize: font };
      o.title = [{ text: title, left: 4, top: font * 0.4, padding: 0, textStyle: { fontSize: font * (small ? 1.1 : 1.2), fontWeight: 'bold', color: '#111' } }];
      o.legend = [{ show: legendOn, type: 'plain', data: names, selected: on, left: 4, top: titleH, padding: 0, itemGap: font * 0.8, icon: 'roundRect', itemWidth: key, itemHeight: Math.max(2, font * 0.3), itemStyle: { borderWidth: 0 }, textStyle: { fontSize: font, color: '#222', lineHeight: font * 1.4 } }];
      o.grid = [{ left: 6, right: 10, top: titleH + legendH + unitH + 4, bottom: 4, containLabel: true }];
      o.tooltip = [{ show: false }];
      // 항목 축은 이름이 빠지지 않게 줄을 바꿔 모두 표시
      o.xAxis.forEach((a) => {
        // 세로로 쓴 이름(함수 formatter)은 이미 줄이 나뉘어 있어 칸 너비에 글씨 크기만 맞춘다
        const cell = a.type === 'category' ? (w - 50) / a.data.length : 0;
        const upright = cell && typeof a.axisLabel.formatter === 'function';
        const fit = upright ? { interval: 0, fontSize: Math.min(font, cell * 0.95), lineHeight: Math.min(font, cell * 0.95) * 1.1 } : a.type === 'category' ? { interval: 0, width: ((w - 50) / a.data.length) * 0.95, overflow: 'break' } : { hideOverlap: true };
        a.axisLabel = { ...a.axisLabel, ...label, ...fit };
      });
      o.yAxis.forEach((a) => { a.axisLabel = { ...a.axisLabel, ...label }; a.nameTextStyle = { ...a.nameTextStyle, ...label }; a.nameGap = font * 0.7; });
      if (small) o.series.forEach((s) => {
        if (s.lineStyle) s.lineStyle = { ...s.lineStyle, width: 1.2 };
        if (s.type === 'line') { s.symbolSize = 4; s.itemStyle = { ...s.itemStyle, borderWidth: 0.5 }; }
        if (s.label?.show) s.label = { ...s.label, fontSize: font * 0.9 };
      });
      tmp.setOption(o);
      const src = tmp.getRenderedCanvas({ pixelRatio: ratio, backgroundColor: '#fff' });
      return new Promise((ok, no) => { src.toBlob((b) => (b ? ok(b) : no(new Error('toBlob'))), 'image/png'); });
    } finally {
      tmp.dispose();
      holder.remove();
    }
  }

  // PNG 에 300dpi 정보(pHYs)를 넣어 붙여 넣을 때 8x6cm 로 읽히게 한다
  function crc32(buf) {
    let crc = 0xffffffff;
    for (const b of buf) {
      crc ^= b;
      for (let k = 0; k < 8; k += 1) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
    return (crc ^ 0xffffffff) >>> 0;
  }
  async function withDpi(blob, dpi) {
    const src = new Uint8Array(await blob.arrayBuffer());
    const ppm = Math.round(dpi / 0.0254);
    const chunk = new Uint8Array(21); // 길이(4) + 'pHYs'(4) + 데이터(9) + CRC(4)
    const dv = new DataView(chunk.buffer);
    dv.setUint32(0, 9);
    chunk.set([0x70, 0x48, 0x59, 0x73], 4);
    dv.setUint32(8, ppm);
    dv.setUint32(12, ppm);
    chunk[16] = 1;
    dv.setUint32(17, crc32(chunk.subarray(4, 17)));
    return new Blob([src.subarray(0, 33), chunk, src.subarray(33)], { type: 'image/png' }); // 33 = 서명(8) + IHDR(25)
  }
  const copyBlob = (chart) => render(chart, { ...COPY, ratio: COPY.dpi / 96 }).then((b) => withDpi(b, COPY.dpi));

  function save(chart, blob) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${states.get(chart).title.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim()}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  async function savePng(chart) {
    try {
      save(chart, await render(chart, { w: chart.getWidth(), h: chart.getHeight() + 28, font: 12, ratio: 2 }));
      toast('PNG로 저장했어요');
    } catch { toast('이미지를 만들지 못했어요', true); }
  }
  async function copyImage(chart) {
    let blob;
    try { blob = await copyBlob(chart); } catch { toast('이미지를 만들지 못했어요', true); return; }
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      toast('이미지를 복사했어요 (8cm × 6cm, 글씨 7pt)');
    } catch {
      save(chart, blob); // 클립보드를 못 쓰면 파일로
      toast('클립보드를 쓸 수 없어서 PNG 파일로 저장했어요', true);
    }
  }

  function attach(chart, el, title) {
    states.set(chart, { mode: 'zoom', home: null, title });
    const bar = document.createElement('div');
    bar.className = 'chart-tools';
    bar.innerHTML = BUTTONS.map(([k, t]) => `<button type="button" data-tool="${k}" title="${t}" aria-label="${t}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg></button>`).join('');
    const setMode = (m) => {
      states.get(chart).mode = m;
      bar.querySelectorAll('[data-tool=zoom],[data-tool=pan]').forEach((b) => {
        b.classList.toggle('active', b.dataset.tool === m);
        b.setAttribute('aria-pressed', b.dataset.tool === m);
      });
      el.classList.toggle('pan', m === 'pan');
    };
    const run = {
      png: () => savePng(chart), copy: () => copyImage(chart), zoom: () => setMode('zoom'), pan: () => setMode('pan'),
      in: () => scaleBy(chart, 0.5), out: () => scaleBy(chart, 2), auto: () => autoscale(chart), home: () => goHome(chart),
    };
    bar.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) run[b.dataset.tool](); });
    el.appendChild(bar);
    setMode('zoom');
    bindDrag(chart, el);
  }

  return { attach, reset, render, copyBlob };
})();
