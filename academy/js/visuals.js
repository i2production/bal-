/* Academy: интерактивные схемы и анимации внутри уроков (ES5, без библиотек).
   В уроке: "visual": { "type": "...", "title": "...", "caption": "...", ... } внутри раздела (section).
   Практика с кодом (sql, python, flow, baseline) лежит в js/labs.js.
   Типы: limit, epsdelta, ppf, accuracy, sampling, decay, venn3, timeline, strata, secant, histogram, market, riemann. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function num(x, d) { return Number(x).toFixed(d == null ? 2 : d).replace('.', ','); }
  function big(x) { return String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function q(root, sel) { return root.querySelector(sel); }
  function on(el, ev, fn) { if (el) el.addEventListener(ev, fn, false); }
  function onRange(el, fn) { on(el, 'input', fn); on(el, 'change', fn); }

  function Plot(W, H, pad, x0, x1, y0, y1) {
    this.W = W; this.H = H; this.pad = pad; this.x0 = x0; this.x1 = x1; this.y0 = y0; this.y1 = y1;
  }
  Plot.prototype.X = function (x) { var p = this.pad; return p.l + (x - this.x0) / (this.x1 - this.x0) * (this.W - p.l - p.r); };
  Plot.prototype.Y = function (y) { var p = this.pad; return this.H - p.b - (y - this.y0) / (this.y1 - this.y0) * (this.H - p.t - p.b); };
  Plot.prototype.axes = function (xt, yt, xlabel, ylabel, xfmt, yfmt) {
    var s = '', i, p = this.pad;
    for (i = 0; i < yt.length; i++) {
      s += '<line class="vz-grid" x1="' + p.l + '" x2="' + (this.W - p.r) + '" y1="' + this.Y(yt[i]) + '" y2="' + this.Y(yt[i]) + '"/>' +
        '<text class="vz-tick" x="' + (p.l - 8) + '" y="' + (this.Y(yt[i]) + 7) + '" text-anchor="end">' + (yfmt ? yfmt(yt[i]) : yt[i]) + '</text>';
    }
    for (i = 0; i < xt.length; i++) {
      s += '<line class="vz-grid" y1="' + p.t + '" y2="' + (this.H - p.b) + '" x1="' + this.X(xt[i]) + '" x2="' + this.X(xt[i]) + '"/>' +
        '<text class="vz-tick" x="' + this.X(xt[i]) + '" y="' + (this.H - p.b + 26) + '" text-anchor="middle">' + (xfmt ? xfmt(xt[i]) : xt[i]) + '</text>';
    }
    s += '<line class="vz-axis" x1="' + p.l + '" x2="' + (this.W - p.r) + '" y1="' + (this.H - p.b) + '" y2="' + (this.H - p.b) + '"/>' +
      '<line class="vz-axis" x1="' + p.l + '" x2="' + p.l + '" y1="' + p.t + '" y2="' + (this.H - p.b) + '"/>';
    if (xlabel) s += '<text class="vz-lab" x="' + (this.W - p.r) + '" y="' + (this.H - 6) + '" text-anchor="end">' + esc(xlabel) + '</text>';
    if (ylabel) s += '<text class="vz-lab" x="' + (p.l + 8) + '" y="' + (p.t - 8) + '">' + esc(ylabel) + '</text>';
    return s;
  };
  function path(plot, fn, a, b, n) {
    var d = '', i, x;
    for (i = 0; i <= n; i++) { x = a + (b - a) * i / n; d += (i ? 'L' : 'M') + plot.X(x).toFixed(1) + ' ' + plot.Y(fn(x)).toFixed(1); }
    return d;
  }
  function frame(root, v, stage, controls, note) {
    root.className = 'vz';
    root.innerHTML = (v.title ? '<div class="vz-title">' + esc(v.title) + '</div>' : '') +
      '<div class="vz-stage">' + stage + '</div>' + (controls ? '<div class="vz-controls">' + controls + '</div>' : '') +
      '<div class="vz-read" aria-live="polite"></div>' +
      (v.caption ? '<div class="vz-cap">' + esc(v.caption) + '</div>' : '') + (note || '');
  }
  function svgOpen(W, H, label) { return '<svg class="vz-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(label || '') + '" preserveAspectRatio="xMidYMid meet">'; }
  function setHTML(el, html) { if (el) el.innerHTML = html; }
  function btn(act, text, cls) { return '<button type="button" class="vz-btn' + (cls ? ' ' + cls : '') + '" data-vz="' + act + '">' + text + '</button>'; }
  function seeded(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

  /* ---------- 1. Предел: (x^2-1)/(x-1) при x -> 1 ---------- */
  function limit(root, v) {
    var W = 640, H = 340, P = new Plot(W, H, { l: 58, r: 16, t: 30, b: 46 }, -0.5, 3, 0, 4.5);
    var f = function (x) { return x + 1; };
    var base = svgOpen(W, H, 'График функции (x²−1)/(x−1) с выколотой точкой в x = 1') +
      P.axes([0, 1, 2, 3], [1, 2, 3, 4], 'x', 'f(x)') +
      '<line class="vz-dash" x1="' + P.X(-0.5) + '" x2="' + P.X(3) + '" y1="' + P.Y(2) + '" y2="' + P.Y(2) + '"/>' +
      '<text class="vz-lab vz-good" x="' + (P.X(3) - 4) + '" y="' + (P.Y(2) - 8) + '" text-anchor="end">предел L = 2</text>' +
      '<path class="vz-curve" d="' + path(P, f, -0.5, 3, 2) + '"/>' +
      '<circle class="vz-hole" cx="' + P.X(1) + '" cy="' + P.Y(2) + '" r="6"/>' +
      '<g id="vz-l-dyn"></g></svg>';
    frame(root, v, base,
      '<label class="vz-range">x = <b id="vz-l-x"></b><input type="range" min="0" max="2" step="0.001" value="0.3" aria-label="Значение x"></label>' +
      '<div class="vz-row">' + btn('left', '← ближе слева') + btn('right', 'ближе справа →') + btn('reset', 'сброс', 'ghost') + '</div>');
    var inp = q(root, 'input'), dyn = q(root, '#vz-l-dyn'), rd = q(root, '.vz-read'), xl = q(root, '#vz-l-x');
    var d = 0.7, side = -1;
    function draw(x) {
      var hole = Math.abs(x - 1) < 0.0005, y = f(x), s = '';
      s += '<line class="vz-drop" x1="' + P.X(x) + '" x2="' + P.X(x) + '" y1="' + P.Y(0) + '" y2="' + P.Y(y) + '"/>' +
        '<line class="vz-drop" x1="' + P.X(-0.5) + '" x2="' + P.X(x) + '" y1="' + P.Y(y) + '" y2="' + P.Y(y) + '"/>' +
        '<circle class="vz-pt" cx="' + P.X(x) + '" cy="' + P.Y(y) + '" r="' + (hole ? 0 : 7) + '"/>';
      dyn.innerHTML = s; xl.textContent = num(x, 3);
      rd.innerHTML = hole ? 'При x = 1 функция <b>не определена</b> (получается 0/0), но предел всё равно существует и равен 2.' :
        'x = <b>' + num(x, 3) + '</b> → f(x) = <b>' + num(y, 3) + '</b>. Расстояние до предела: |f(x) − 2| = <b>' + num(Math.abs(y - 2), 3) + '</b>.';
    }
    onRange(inp, function () { draw(+inp.value); });
    root.addEventListener('click', function (e) {
      var t = e.target, a = t && t.getAttribute && t.getAttribute('data-vz'); if (!a) return;
      if (a === 'reset') { d = 0.7; side = -1; inp.value = 0.3; draw(0.3); return; }
      side = a === 'left' ? -1 : 1; d = Math.max(0.001, d / 2); var x = 1 + side * d; inp.value = x; draw(x);
    }, false);
    draw(0.3);
  }

  /* ---------- 2. ε–δ для f(x)=2x+1 при x -> 3 ---------- */
  function epsdelta(root, v) {
    var W = 640, H = 340, P = new Plot(W, H, { l: 58, r: 16, t: 30, b: 46 }, 1, 5, 3, 11), f = function (x) { return 2 * x + 1; };
    frame(root, v, '<div id="vz-ed"></div>',
      '<label class="vz-range">ε = <b id="vz-ed-e"></b><input type="range" min="0.2" max="2" step="0.1" value="1" aria-label="Допуск ε"></label>');
    var inp = q(root, 'input'), host = q(root, '#vz-ed'), rd = q(root, '.vz-read'), el = q(root, '#vz-ed-e');
    function draw() {
      var e = +inp.value, dl = e / 2, a = 3, L = 7;
      var s = svgOpen(W, H, 'Определение предела: полоса по y шириной 2ε и соответствующая полоса по x шириной 2δ') +
        '<rect class="vz-band" x="' + P.X(1) + '" width="' + (P.X(5) - P.X(1)) + '" y="' + P.Y(L + e) + '" height="' + (P.Y(L - e) - P.Y(L + e)) + '"/>' +
        '<rect class="vz-band2" y="' + P.Y(11) + '" height="' + (P.Y(3) - P.Y(11)) + '" x="' + P.X(a - dl) + '" width="' + (P.X(a + dl) - P.X(a - dl)) + '"/>' +
        P.axes([1, 2, 3, 4, 5], [3, 5, 7, 9, 11], 'x', 'f(x)') +
        '<path class="vz-curve" d="' + path(P, f, 1, 5, 2) + '"/>' +
        '<path class="vz-curve vz-thick" d="' + path(P, f, a - dl, a + dl, 2) + '"/>' +
        '<circle class="vz-pt" cx="' + P.X(a) + '" cy="' + P.Y(L) + '" r="6"/>' +
        '<text class="vz-lab" x="' + (P.X(1) + 6) + '" y="' + (P.Y(L + e) - 5) + '">L + ε</text>' +
        '<text class="vz-lab" x="' + (P.X(1) + 6) + '" y="' + (P.Y(L - e) + 14) + '">L − ε</text></svg>';
      host.innerHTML = s; el.textContent = num(e, 1);
      rd.innerHTML = 'Если ε = <b>' + num(e, 1) + '</b>, то подходит δ = ε/2 = <b>' + num(dl, 2) + '</b>: при |x − 3| &lt; ' + num(dl, 2) +
        ' значение f(x) отличается от 7 меньше чем на ' + num(e, 1) + '. Чем меньше ε, тем меньше нужное δ.';
    }
    onRange(inp, draw); draw();
  }

  /* ---------- 3. Кривая производственных возможностей ---------- */
  function ppf(root, v) {
    var W = 640, H = 340, P = new Plot(W, H, { l: 58, r: 16, t: 30, b: 50 }, 0, 26, 0, 52), tech = false;
    frame(root, v, '<div id="vz-pp"></div>',
      '<label class="vz-range">Столов в неделю: <b id="vz-pp-t"></b><input type="range" min="0" max="20" step="1" value="8" aria-label="Число столов"></label>' +
      '<div class="vz-row">' + btn('tech', 'Новая технология: +20% ресурсов') + btn('reset', 'сброс', 'ghost') + '</div>');
    var inp = q(root, 'input'), host = q(root, '#vz-pp'), rd = q(root, '.vz-read'), tl = q(root, '#vz-pp-t');
    function draw() {
      var maxT = tech ? 24 : 20, maxC = tech ? 48 : 40;
      inp.max = maxT; var t = Math.min(+inp.value, maxT); inp.value = t;
      var c = maxC - 2 * t;
      var s = svgOpen(W, H, 'Кривая производственных возможностей: столы и стулья') +
        '<polygon class="vz-ok" points="' + P.X(0) + ',' + P.Y(0) + ' ' + P.X(0) + ',' + P.Y(maxC) + ' ' + P.X(maxT) + ',' + P.Y(0) + '"/>' +
        P.axes([0, 5, 10, 15, 20, 25], [0, 10, 20, 30, 40, 50], 'столы', 'стулья');
      if (tech) s += '<line class="vz-dash" x1="' + P.X(0) + '" y1="' + P.Y(40) + '" x2="' + P.X(20) + '" y2="' + P.Y(0) + '"/>';
      s += '<line class="vz-curve" x1="' + P.X(0) + '" y1="' + P.Y(maxC) + '" x2="' + P.X(maxT) + '" y2="' + P.Y(0) + '"/>' +
        '<text class="vz-lab" x="' + P.X(maxT * 0.12) + '" y="' + P.Y(maxC * 0.25) + '">неэффективно</text>' +
        '<text class="vz-lab vz-bad" x="' + P.X(maxT * 0.72) + '" y="' + P.Y(maxC * 0.9) + '">недостижимо</text>' +
        '<line class="vz-drop" x1="' + P.X(t) + '" x2="' + P.X(t) + '" y1="' + P.Y(0) + '" y2="' + P.Y(c) + '"/>' +
        '<line class="vz-drop" x1="' + P.X(0) + '" x2="' + P.X(t) + '" y1="' + P.Y(c) + '" y2="' + P.Y(c) + '"/>' +
        '<circle class="vz-pt" cx="' + P.X(t) + '" cy="' + P.Y(c) + '" r="7"/></svg>';
      host.innerHTML = s; tl.textContent = t;
      rd.innerHTML = 'Столов: <b>' + t + '</b>, стульев: <b>' + c + '</b>. Каждый лишний стол «стоит» <b>2 стула</b> (альтернативные издержки), а каждый лишний стул — 0,5 стола.' +
        (tech ? ' Новая технология сдвинула кривую вправо и вверх: теперь доступны сочетания, которые раньше были недостижимы.' : '');
    }
    onRange(inp, draw);
    root.addEventListener('click', function (e) {
      var a = e.target && e.target.getAttribute && e.target.getAttribute('data-vz'); if (!a) return;
      if (a === 'tech') { tech = !tech; e.target.className = 'vz-btn' + (tech ? ' on' : ''); }
      if (a === 'reset') { tech = false; inp.value = 8; var b = q(root, '[data-vz="tech"]'); if (b) b.className = 'vz-btn'; }
      draw();
    }, false);
    draw();
  }

  /* ---------- 4. Точность и прецизионность ---------- */
  function accuracy(root, v) {
    var W = 640, H = 340, R = 62;
    var cells = [
      { t: 'Точно и прецизионно', bx: 0, by: 0, s: 6 },
      { t: 'Прецизионно, неточно', bx: 30, by: -26, s: 6 },
      { t: 'Точно, не прецизионно', bx: 0, by: 0, s: 26 },
      { t: 'Ни то, ни другое', bx: -28, by: 24, s: 26 }
    ];
    frame(root, v, '<div id="vz-ac"></div>', btn('again', 'Выстрелить ещё раз'));
    var host = q(root, '#vz-ac');
    function gauss(r) { var u = 1 - r(), w = r(); return Math.sqrt(-2 * Math.log(u + 1e-9)) * Math.cos(2 * Math.PI * w); }
    function draw() {
      var s = svgOpen(W, H, 'Четыре мишени: сочетания точности и прецизионности'), i, j, cx, cy;
      for (i = 0; i < 4; i++) {
        cx = 90 + (i % 2) * 330 + 40 + 0; cy = 78 + Math.floor(i / 2) * 150;
        cx = (i % 2 === 0 ? 150 : 480);
        s += '<g>';
        for (j = 3; j >= 1; j--) s += '<circle class="vz-ring r' + j + '" cx="' + cx + '" cy="' + cy + '" r="' + (R * j / 3) + '"/>';
        s += '<circle class="vz-bull" cx="' + cx + '" cy="' + cy + '" r="3"/>';
        for (j = 0; j < 7; j++) {
          var dx = cells[i].bx + gauss(Math.random) * cells[i].s, dy = cells[i].by + gauss(Math.random) * cells[i].s;
          var m = Math.sqrt(dx * dx + dy * dy); if (m > R - 4) { dx *= (R - 4) / m; dy *= (R - 4) / m; }
          s += '<circle class="vz-dot" style="animation-delay:' + (j * 90) + 'ms" cx="' + (cx + dx).toFixed(1) + '" cy="' + (cy + dy).toFixed(1) + '" r="4.5"/>';
        }
        s += '<text class="vz-lab" x="' + cx + '" y="' + (cy + R + 26) + '" text-anchor="middle">' + cells[i].t + '</text></g>';
      }
      host.innerHTML = s + '</svg>';
    }
    root.addEventListener('click', function (e) { if (e.target && e.target.getAttribute && e.target.getAttribute('data-vz') === 'again') draw(); }, false);
    q(root, '.vz-read').innerHTML = 'Разброс точек — это <b>прецизионность</b>; смещение центра от «яблочка» — <b>точность</b> (систематическая ошибка).';
    draw();
  }

  /* ---------- 5. Выборка: случайная и удобная ---------- */
  function sampling(root, v) {
    var cols = 20, rows = 10, N = cols * rows, W = 640, H = 300, r = seeded(11), pop = [], i, c;
    for (i = 0; i < N; i++) { c = i % cols; pop.push({ left: c < 10, a: false }); }
    function fill(left, nA) {
      var idx = [], k; for (k = 0; k < N; k++) if (pop[k].left === left) idx.push(k);
      for (k = idx.length - 1; k > 0; k--) { var j = Math.floor(r() * (k + 1)), t = idx[k]; idx[k] = idx[j]; idx[j] = t; }
      for (k = 0; k < nA; k++) pop[idx[k]].a = true;
    }
    fill(true, 85); fill(false, 35);
    var hist = { random: [], convenient: [] }, chosen = {};
    frame(root, v, '<div id="vz-sm"></div>',
      '<div class="vz-row">' + btn('random', 'Случайная выборка (30)') + btn('conv', 'Удобная выборка: только левая половина') + btn('reset', 'сброс', 'ghost') + '</div>');
    var host = q(root, '#vz-sm'), rd = q(root, '.vz-read');
    function draw() {
      var s = svgOpen(W, H, 'Население из 200 точек и выбранная выборка'), k, x, y, cls;
      for (k = 0; k < N; k++) {
        x = 30 + (k % cols) * 29.5; y = 24 + Math.floor(k / cols) * 27;
        cls = 'vz-p ' + (pop[k].a ? 'pa' : 'pb') + (chosen[k] ? ' sel' : '');
        s += '<circle class="' + cls + '" cx="' + x + '" cy="' + y + '" r="' + (chosen[k] ? 9 : 7) + '"/>';
      }
      s += '<line class="vz-dash" x1="' + (30 + 9.5 * 29.5) + '" x2="' + (30 + 9.5 * 29.5) + '" y1="6" y2="' + (H - 20) + '"/>' +
        '<text class="vz-lab" x="30" y="' + (H - 4) + '">легко достать</text>' +
        '<text class="vz-lab" x="' + (W - 14) + '" y="' + (H - 2) + '" text-anchor="end">трудно достать</text></svg>';
      host.innerHTML = s;
    }
    function pick(mode) {
      var pool = [], k, picked = [];
      for (k = 0; k < N; k++) if (mode === 'random' || pop[k].left) pool.push(k);
      for (k = 0; k < 30; k++) { var j = k + Math.floor(Math.random() * (pool.length - k)), t = pool[k]; pool[k] = pool[j]; pool[j] = t; picked.push(pool[k]); }
      chosen = {}; var a = 0; for (k = 0; k < 30; k++) { chosen[picked[k]] = 1; if (pop[picked[k]].a) a++; }
      var p = Math.round(a / 30 * 100); hist[mode].push(p); if (hist[mode].length > 6) hist[mode].shift();
      draw();
      rd.innerHTML = 'Доля A в выборке: <b>' + p + '%</b>. Реальная доля A во всём населении: <b>60%</b>.<br>' +
        'Случайные: ' + (hist.random.length ? hist.random.join('%, ') + '%' : '—') + '<br>Удобные: ' + (hist.convenient.length ? hist.convenient.join('%, ') + '%' : '—');
    }
    root.addEventListener('click', function (e) {
      var a = e.target && e.target.getAttribute && e.target.getAttribute('data-vz'); if (!a) return;
      if (a === 'random') pick('random'); else if (a === 'conv') pick('convenient');
      else if (a === 'reset') { chosen = {}; hist = { random: [], convenient: [] }; draw(); rd.innerHTML = 'Нажмите на кнопки несколько раз и сравните результаты.'; }
    }, false);
    rd.innerHTML = 'Нажмите на кнопки несколько раз: случайная выборка колеблется вокруг 60%, а удобная устойчиво даёт завышенный результат.';
    draw();
  }

  /* ---------- 6. Радиоуглерод: распад C-14 ---------- */
  function decay(root, v) {
    var W = 640, H = 320, T = 5730, P = new Plot(W, H, { l: 66, r: 40, t: 30, b: 50 }, 0, 50000, 0, 1), f = function (t) { return Math.pow(0.5, t / T); };
    frame(root, v, '<div id="vz-dc"></div>',
      '<label class="vz-range">Возраст образца: <b id="vz-dc-t"></b> лет<input type="range" min="0" max="50000" step="50" value="11460" aria-label="Возраст образца"></label>');
    var inp = q(root, 'input'), host = q(root, '#vz-dc'), rd = q(root, '.vz-read'), tl = q(root, '#vz-dc-t');
    function draw() {
      var t = +inp.value, y = f(t), s = svgOpen(W, H, 'Распад углерода-14 со временем') +
        P.axes([0, 10000, 20000, 30000, 40000, 50000], [0, 0.25, 0.5, 0.75, 1], 'годы', 'доля C-14', function (x) { return x / 1000 + ' тыс.'; }, function (y) { return Math.round(y * 100) + '%'; });
      for (var k = 1; k <= 4; k++) s += '<line class="vz-dash" x1="' + P.X(T * k) + '" x2="' + P.X(T * k) + '" y1="' + P.Y(0) + '" y2="' + P.Y(f(T * k)) + '"/>' +
        '<text class="vz-lab" x="' + P.X(T * k) + '" y="' + (P.Y(f(T * k)) - 6) + '" text-anchor="middle">' + (k === 1 ? '½' : (k === 2 ? '¼' : (k === 3 ? '⅛' : '1/16'))) + '</text>';
      s += '<path class="vz-curve" d="' + path(P, f, 0, 50000, 100) + '"/>' +
        '<line class="vz-drop" x1="' + P.X(t) + '" x2="' + P.X(t) + '" y1="' + P.Y(0) + '" y2="' + P.Y(y) + '"/>' +
        '<circle class="vz-pt" cx="' + P.X(t) + '" cy="' + P.Y(y) + '" r="7"/></svg>';
      host.innerHTML = s; tl.textContent = big(t);
      rd.innerHTML = 'Через <b>' + big(t) + '</b> лет остаётся около <b>' + num(y * 100, y < 0.01 ? 2 : 1) + '%</b> исходного углерода-14. Каждые 5 730 лет (период полураспада) его становится вдвое меньше. Поэтому метод работает примерно до 50 тысяч лет: дальше его слишком мало для измерения.';
    }
    onRange(inp, draw); draw();
  }

  /* ---------- 7. Три круга (биопсихосоциальная модель) ---------- */
  function venn3(root, v) {
    var items = v.items || [], W = 640, H = 340;
    var pos = [[250, 140], [390, 140], [320, 240]], cls = ['va', 'vb', 'vc'], i, s = svgOpen(W, H, v.title || 'Три пересекающихся круга');
    for (i = 0; i < 3; i++) s += '<circle class="vz-circ ' + cls[i] + '" data-i="' + i + '" cx="' + pos[i][0] + '" cy="' + pos[i][1] + '" r="100"/>';
    s += '<text class="vz-lab vz-c" x="215" y="100" text-anchor="middle">' + esc(items[0] ? items[0].label : '') + '</text>' +
      '<text class="vz-lab vz-c" x="425" y="100" text-anchor="middle">' + esc(items[1] ? items[1].label : '') + '</text>' +
      '<text class="vz-lab vz-c" x="320" y="305" text-anchor="middle">' + esc(items[2] ? items[2].label : '') + '</text>' +
      '<g class="vz-cen" data-i="3"><circle cx="320" cy="173" r="36"/><text class="vz-lab" style="font-size:17px" x="320" y="179" text-anchor="middle">' + esc((v.center && v.center.label) || '') + '</text></g></svg>';
    var tabs = '';
    for (i = 0; i < items.length; i++) tabs += '<button type="button" class="vz-btn" data-i="' + i + '">' + esc(items[i].label) + '</button>';
    if (v.center) tabs += '<button type="button" class="vz-btn" data-i="3">' + esc(v.center.label) + '</button>';
    frame(root, v, s, '<div class="vz-row">' + tabs + '</div>');
    var rd = q(root, '.vz-read');
    function sel(i) {
      var all = root.querySelectorAll('[data-i]'), k, it = i === 3 ? v.center : items[i];
      for (k = 0; k < all.length; k++) {
        var on_ = all[k].getAttribute('data-i') === String(i);
        all[k].setAttribute('class', (all[k].getAttribute('class') || '').replace(/\s*\bsel\b/g, '') + (on_ ? ' sel' : ''));
      }
      rd.innerHTML = it ? '<b>' + esc(it.label) + '.</b> ' + esc(it.text) : '';
    }
    root.addEventListener('click', function (e) {
      var t = e.target; while (t && t !== root && !(t.getAttribute && t.getAttribute('data-i') != null)) t = t.parentNode;
      if (t && t !== root) sel(+t.getAttribute('data-i'));
    }, false);
    rd.innerHTML = 'Нажмите на круг или на кнопку, чтобы увидеть пример.';
  }

  /* ---------- 8. Лента времени ---------- */
  function timeline(root, v) {
    var items = v.items || [], s = '<div class="vz-tl" role="list">', i;
    for (i = 0; i < items.length; i++) s += '<button type="button" role="listitem" class="vz-tln' + (i === 0 ? ' sel' : '') + '" data-i="' + i + '"><span class="y">' + esc(items[i].year) + '</span><span class="vd"></span><span class="t">' + esc(items[i].title) + '</span></button>';
    s += '</div>';
    frame(root, v, s, '<div class="vz-row">' + btn('prev', '‹ раньше', 'ghost') + btn('next', 'позже ›', 'ghost') + '</div>');
    var rd = q(root, '.vz-read'), cur = 0, nodes = root.querySelectorAll('.vz-tln');
    function sel(k) {
      cur = Math.max(0, Math.min(items.length - 1, k));
      for (var j = 0; j < nodes.length; j++) nodes[j].className = 'vz-tln' + (j === cur ? ' sel' : '');
      rd.innerHTML = '<b>' + esc(items[cur].year) + ' · ' + esc(items[cur].title) + '.</b> ' + esc(items[cur].text || '');
      var n = nodes[cur], box = n.parentNode; if (box.scrollTo) box.scrollTo(n.offsetLeft - box.clientWidth / 2 + n.clientWidth / 2, 0); else box.scrollLeft = n.offsetLeft - box.clientWidth / 2 + n.clientWidth / 2;
    }
    root.addEventListener('click', function (e) {
      var t = e.target; while (t && t !== root && !(t.getAttribute && (t.getAttribute('data-i') != null || t.getAttribute('data-vz')))) t = t.parentNode;
      if (!t || t === root) return;
      var a = t.getAttribute('data-vz');
      if (a === 'prev') sel(cur - 1); else if (a === 'next') sel(cur + 1); else sel(+t.getAttribute('data-i'));
    }, false);
    sel(0);
  }

  /* ---------- 9. Слои раскопа (стратиграфия) ---------- */
  function strata(root, v) {
    var layers = v.layers || [], W = 640, H = 340, top = 46, lh = Math.min(62, (H - top - 20) / Math.max(1, layers.length)), pal = ['#b99a6a', '#a98458', '#8f6d46', '#74583a', '#5a4430'], pit = false;
    frame(root, v, '<div id="vz-st"></div>',
      '<label class="vz-range">Глубина раскопа: <b id="vz-st-d"></b><input type="range" min="0" max="' + layers.length + '" step="0.05" value="2.5" aria-label="Глубина раскопа"></label>' +
      '<div class="vz-row">' + btn('pit', 'Показать нарушение (яма)') + '</div>');
    var inp = q(root, 'input'), host = q(root, '#vz-st'), rd = q(root, '.vz-read'), dl = q(root, '#vz-st-d'), sel = -1;
    function draw() {
      var dep = +inp.value, s = svgOpen(W, H, 'Схема слоёв раскопа'), i, y, vis, h;
      s += '<rect class="vz-sky" x="0" y="0" width="' + W + '" height="' + top + '"/>';
      for (i = 0; i < layers.length; i++) {
        y = top + i * lh; vis = Math.max(0, Math.min(1, dep - i)); h = lh * vis;
        if (h <= 0) continue;
        s += '<rect class="vz-layer' + (sel === i ? ' sel' : '') + '" data-i="' + i + '" x="40" y="' + y + '" width="' + (W - 80) + '" height="' + h.toFixed(1) + '" style="fill:' + pal[i % pal.length] + '"/>';
        if (vis > 0.7) s += '<text class="vz-lab vz-on" x="56" y="' + (y + lh / 2 + 5) + '">' + esc(layers[i].label) + '</text>' +
          '<text class="vz-tick vz-on" x="' + (W - 56) + '" y="' + (y + lh / 2 + 5) + '" text-anchor="end">' + esc(layers[i].age || '') + '</text>';
      }
      if (pit) s += '<rect class="vz-pit" x="' + (W / 2 + 40) + '" y="' + (top - 8) + '" width="70" height="' + (Math.min(dep, layers.length) * lh * 0.78 + 8) + '"/><text class="vz-lab" x="' + (W / 2 + 75) + '" y="' + (top - 14) + '" text-anchor="middle">яма</text>';
      s += '<text class="vz-lab" x="40" y="' + (top - 12) + '">▲ моложе</text><text class="vz-lab" x="' + (W - 40) + '" y="' + (top + Math.min(dep, layers.length) * lh + 20) + '" text-anchor="end">▼ старше</text></svg>';
      host.innerHTML = s; dl.textContent = (dep < 0.05 ? 'поверхность' : 'слой ' + Math.min(layers.length, Math.ceil(dep)));
      if (pit) rd.innerHTML = 'Яма, нора или перекоп более позднего времени разрезает слои и <b>перемешивает находки</b>: предмет из ямы моложе слоя, в котором он лежит. Археологи ищут такие нарушения, прежде чем верить правилу «глубже — старше».';
      else if (sel >= 0 && layers[sel]) rd.innerHTML = '<b>' + esc(layers[sel].label) + '.</b> ' + esc(layers[sel].text || '');
      else rd.innerHTML = 'Двигайте ползунок, чтобы «копать» глубже. Нажмите на слой, чтобы прочитать о нём. В ненарушенных слоях нижние обычно древнее верхних.';
    }
    onRange(inp, draw);
    root.addEventListener('click', function (e) {
      var t = e.target, a = t.getAttribute && t.getAttribute('data-vz');
      if (a === 'pit') { pit = !pit; t.className = 'vz-btn' + (pit ? ' on' : ''); draw(); return; }
      var i = t.getAttribute && t.getAttribute('data-i');
      if (i != null && i !== '') { sel = +i; pit = false; var b = q(root, '[data-vz="pit"]'); if (b) b.className = 'vz-btn'; draw(); }
    }, false);
    draw();
  }

  /* ---------- 10. Секущая и касательная: f(x)=x^2 в точке a = 3 ---------- */
  function secant(root, v) {
    var W = 640, H = 340, P = new Plot(W, H, { l: 58, r: 16, t: 30, b: 46 }, 0, 5, 0, 25), a = 3, fa = 9;
    var f = function (x) { return x * x; };
    function line(m, cls, style) {
      var x0 = Math.max(0, a - fa / m), x1 = Math.min(5, a + (25 - fa) / m);
      return '<line class="' + cls + '"' + (style ? ' style="' + style + '"' : '') + ' x1="' + P.X(x0) + '" y1="' + P.Y(fa + m * (x0 - a)) + '" x2="' + P.X(x1) + '" y2="' + P.Y(fa + m * (x1 - a)) + '"/>';
    }
    frame(root, v, '<div id="vz-sc"></div>',
      '<label class="vz-range">h = <b id="vz-sc-h"></b><input type="range" min="-2" max="2" step="0.01" value="1.5" aria-label="Шаг h"></label>' +
      '<div class="vz-row">' + btn('half', 'h вдвое меньше') + btn('reset', 'сброс', 'ghost') + '</div>');
    var inp = q(root, 'input'), host = q(root, '#vz-sc'), rd = q(root, '.vz-read'), hl = q(root, '#vz-sc-h');
    function draw() {
      var h = +inp.value, zero = Math.abs(h) < 0.005, x = a + h;
      var s = svgOpen(W, H, 'Парабола y = x², секущая через две точки и касательная в точке x = 3') +
        P.axes([0, 1, 2, 3, 4, 5], [5, 10, 15, 20, 25], 'x', 'f(x)') +
        '<path class="vz-curve" d="' + path(P, f, 0, 5, 60) + '"/>' +
        line(6, 'vz-dash');
      if (!zero) s += line(6 + h, 'vz-curve', 'stroke-width:2') +
        '<circle class="vz-hole" cx="' + P.X(x) + '" cy="' + P.Y(f(x)) + '" r="6"/>';
      s += '<circle class="vz-pt" cx="' + P.X(a) + '" cy="' + P.Y(fa) + '" r="7"/></svg>';
      host.innerHTML = s; hl.textContent = num(h, 2);
      rd.innerHTML = zero ? 'При h = 0 двух разных точек нет, и формула даёт 0/0. Пунктир — <b>касательная</b> с наклоном <b>6</b>: это предел наклонов секущих.' :
        'h = <b>' + num(h, 2) + '</b>: наклон секущей (f(3 + h) − f(3)) / h = 6 + h = <b>' + num(6 + h, 2) + '</b>. Пунктир — касательная с наклоном 6.';
    }
    onRange(inp, draw);
    root.addEventListener('click', function (e) {
      var b = e.target && e.target.getAttribute && e.target.getAttribute('data-vz'); if (!b) return;
      if (b === 'half') { var h = +inp.value / 2; inp.value = Math.abs(h) < 0.01 ? (h < 0 ? -0.01 : 0.01) : h; }
      if (b === 'reset') inp.value = 1.5;
      draw();
    }, false);
    draw();
  }

  /* ---------- 11. Гистограмма: ширина интервала (учебные данные, два пика) ---------- */
  function histogram(root, v) {
    var W = 640, H = 340, N = 200, r = seeded(2024), data = [], i;
    function gauss() { var u = 1 - r(), w = r(); return Math.sqrt(-2 * Math.log(u + 1e-9)) * Math.cos(2 * Math.PI * w); }
    for (i = 0; i < N; i++) data.push(Math.max(1, Math.min(89, i < 120 ? 22 + 6 * gauss() : 55 + 8 * gauss())));
    var widths = [1, 2, 3, 5, 6, 10, 15, 30, 45];
    frame(root, v, '<div id="vz-hi"></div>',
      '<label class="vz-range">Ширина интервала: <b id="vz-hi-w"></b> мин<input type="range" min="0" max="' + (widths.length - 1) + '" step="1" value="3" aria-label="Ширина интервала в минутах"></label>');
    var inp = q(root, 'input'), host = q(root, '#vz-hi'), rd = q(root, '.vz-read'), wl = q(root, '#vz-hi-w');
    function draw() {
      var w = widths[+inp.value], n = Math.ceil(90 / w), c = [], k, max = 0;
      for (k = 0; k < n; k++) c.push(0);
      for (k = 0; k < N; k++) c[Math.min(n - 1, Math.floor(data[k] / w))]++;
      for (k = 0; k < n; k++) max = Math.max(max, c[k]);
      var step = max > 80 ? 40 : (max > 40 ? 20 : (max > 20 ? 10 : (max > 8 ? 5 : 2))), top = Math.ceil(max / step) * step, yt = [];
      for (k = step; k <= top; k += step) yt.push(k);
      var P = new Plot(W, H, { l: 58, r: 16, t: 34, b: 50 }, 0, 90, 0, top);
      var s = svgOpen(W, H, 'Гистограмма времени дороги 200 человек') + P.axes([0, 15, 30, 45, 60, 75, 90], yt, 'минуты', 'люди');
      for (k = 0; k < n; k++) if (c[k]) s += '<rect class="vz-bar" x="' + P.X(k * w).toFixed(1) + '" y="' + P.Y(c[k]).toFixed(1) + '" width="' + (P.X(Math.min(90, (k + 1) * w)) - P.X(k * w)).toFixed(1) + '" height="' + (P.Y(0) - P.Y(c[k])).toFixed(1) + '"/>';
      host.innerHTML = s + '</svg>'; wl.textContent = w;
      rd.innerHTML = 'Интервалов: <b>' + n + '</b>. ' + (w <= 2 ? 'Интервалы очень узкие: появляются случайные зубцы, общую форму видно хуже.' :
        (w >= 30 ? 'Интервалы очень широкие: два пика слились, и мы не видим, что в данных две группы.' : 'Хорошо видны два пика: возможно, в данных смешаны две разные группы людей.'));
    }
    onRange(inp, draw); draw();
  }

  /* ---------- 12. Рынок: спрос, предложение, равновесие (учебные числа) ---------- */
  function market(root, v) {
    var W = 640, H = 340, P = new Plot(W, H, { l: 58, r: 16, t: 34, b: 50 }, 0, 160, 0, 6), D = 0, S = 0;
    frame(root, v, '<div id="vz-mk"></div>',
      '<label class="vz-range">Цена на рынке: <b id="vz-mk-p"></b><input type="range" min="0" max="6" step="0.25" value="3" aria-label="Цена"></label>' +
      '<div class="vz-row">' + btn('d', 'Спрос +40') + btn('s', 'Предложение +40') + btn('reset', 'сброс', 'ghost') + '</div>');
    var inp = q(root, 'input'), host = q(root, '#vz-mk'), rd = q(root, '.vz-read'), pl = q(root, '#vz-mk-p');
    function qd(p) { return 120 - 20 * p + D; }
    function qs(p) { return 20 * p + S; }
    function ln(cls, style, x0, x1) { return '<line class="' + cls + '"' + (style ? ' style="' + style + '"' : '') + ' x1="' + P.X(x0) + '" y1="' + P.Y(0) + '" x2="' + P.X(x1) + '" y2="' + P.Y(6) + '"/>'; }
    function draw() {
      var p = +inp.value, pe = (120 + D - S) / 40, qe = qs(pe), a = qd(p), b = qs(p);
      var s = svgOpen(W, H, 'Графики спроса и предложения на рынке кофе') + P.axes([0, 40, 80, 120, 160], [1, 2, 3, 4, 5, 6], 'стаканчики', 'цена');
      if (D) s += ln('vz-drop', '', 120, 0);
      if (S) s += ln('vz-drop', '', 0, 120);
      s += ln('vz-curve', '', qd(0), qd(6)) + ln('vz-curve', 'stroke:var(--vz-b)', qs(0), qs(6)) +
        '<text class="vz-lab" x="' + (P.X(qd(6)) + 8) + '" y="' + (P.Y(6) + 18) + '">D</text>' +
        '<text class="vz-lab" x="' + (P.X(qs(6)) - 8) + '" y="' + (P.Y(6) + 18) + '" text-anchor="end">S</text>' +
        '<line class="vz-dash" x1="' + P.X(0) + '" x2="' + P.X(160) + '" y1="' + P.Y(p) + '" y2="' + P.Y(p) + '"/>' +
        '<circle class="vz-pt" cx="' + P.X(qe) + '" cy="' + P.Y(pe) + '" r="7"/>' +
        '<circle class="vz-hole" cx="' + P.X(a) + '" cy="' + P.Y(p) + '" r="5"/>' +
        '<circle class="vz-hole" style="stroke:var(--vz-b)" cx="' + P.X(b) + '" cy="' + P.Y(p) + '" r="5"/></svg>';
      host.innerHTML = s; pl.textContent = num(p, 2);
      rd.innerHTML = 'Величина спроса: <b>' + a + '</b>, величина предложения: <b>' + b + '</b>. ' +
        (a === b ? '<b>Равновесие</b>: рынок расчищается.' : (a > b ? '<b>Дефицит</b> ' + (a - b) + ': цена ниже равновесной.' : '<b>Избыток</b> ' + (b - a) + ': цена выше равновесной.')) +
        ' Равновесие сейчас: P = <b>' + num(pe, 2) + '</b>, Q = <b>' + qe + '</b>.';
    }
    onRange(inp, draw);
    root.addEventListener('click', function (e) {
      var t = e.target, a = t && t.getAttribute && t.getAttribute('data-vz'); if (!a) return;
      if (a === 'd') { D = D ? 0 : 40; t.className = 'vz-btn' + (D ? ' on' : ''); }
      if (a === 's') { S = S ? 0 : 40; t.className = 'vz-btn' + (S ? ' on' : ''); }
      if (a === 'reset') { D = 0; S = 0; inp.value = 3; var bs = root.querySelectorAll('[data-vz="d"], [data-vz="s"]'); for (var k = 0; k < bs.length; k++) bs[k].className = 'vz-btn'; }
      draw();
    }, false);
    draw();
  }

  /* ---------- 13. Суммы Римана: f(x) = x^2 на [0; 3], точная площадь 9 ---------- */
  function riemann(root, v) {
    var W = 640, H = 340, P = new Plot(W, H, { l: 58, r: 16, t: 30, b: 46 }, 0, 3.2, 0, 10), mode = 'm';
    var f = function (x) { return x * x; };
    frame(root, v, '<div id="vz-rm"></div>',
      '<label class="vz-range">Прямоугольников n = <b id="vz-rm-n"></b><input type="range" min="1" max="30" step="1" value="3" aria-label="Число прямоугольников"></label>' +
      '<div class="vz-row">' + btn('l', 'левый конец') + btn('m', 'середина', 'on') + btn('r', 'правый конец') + '</div>');
    var inp = q(root, 'input'), host = q(root, '#vz-rm'), rd = q(root, '.vz-read'), nl = q(root, '#vz-rm-n');
    function draw() {
      var n = +inp.value, w = 3 / n, i, x, h, sum = 0, s = svgOpen(W, H, 'Прямоугольники под параболой y = x² на отрезке от 0 до 3') + P.axes([0, 1, 2, 3], [2, 4, 6, 8, 10], 'x', 'f(x)');
      for (i = 0; i < n; i++) {
        x = mode === 'l' ? i * w : (mode === 'r' ? (i + 1) * w : (i + 0.5) * w); h = f(x); sum += h * w;
        s += '<rect class="vz-bar" x="' + P.X(i * w).toFixed(1) + '" y="' + P.Y(h).toFixed(1) + '" width="' + (P.X((i + 1) * w) - P.X(i * w)).toFixed(1) + '" height="' + (P.Y(0) - P.Y(h)).toFixed(1) + '"/>';
      }
      s += '<path class="vz-curve" d="' + path(P, f, 0, 3, 60) + '"/></svg>';
      host.innerHTML = s; nl.textContent = n;
      rd.innerHTML = 'Сумма площадей: <b>' + num(sum, 3) + '</b>. Точная площадь: <b>9</b>. Ошибка: <b>' + num(sum - 9, 3) + '</b>. ' +
        (mode === 'm' ? 'Середины дают небольшую ошибку: излишек и недостаток частично гасят друг друга.' : (mode === 'l' ? 'Функция растёт, поэтому левые концы дают недооценку.' : 'Функция растёт, поэтому правые концы дают переоценку.'));
    }
    onRange(inp, draw);
    root.addEventListener('click', function (e) {
      var t = e.target, a = t && t.getAttribute && t.getAttribute('data-vz'); if (!a) return;
      mode = a;
      var bs = root.querySelectorAll('[data-vz]'), k;
      for (k = 0; k < bs.length; k++) bs[k].className = 'vz-btn' + (bs[k].getAttribute('data-vz') === mode ? ' on' : '');
      draw();
    }, false);
    draw();
  }

  var TYPES = { limit: limit, epsdelta: epsdelta, ppf: ppf, accuracy: accuracy, sampling: sampling, decay: decay, venn3: venn3, timeline: timeline, strata: strata, secant: secant, histogram: histogram, market: market, riemann: riemann };
  window.AcademyVisuals = {
    render: function (el, v) {
      try { var f = v && (TYPES[v.type] || (window.AcademyLabs && window.AcademyLabs[v.type])); if (f) f(el, v); else el.style.display = 'none'; }
      catch (e) { el.style.display = 'none'; if (window.console) console.error('visual', e); }
    }
  };
})();
