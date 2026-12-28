/* Academy: практика с кодом прямо в уроке (ES5).
   "visual": { "type": "sql",    "task": "...", "start": "...", "solution": "...", "hint": "...", "ordered": true }
   "visual": { "type": "python", "task": "...", "start": "...", "solution": "...", "hint": "..." }
   "visual": { "type": "flow",   "items": [{ "kind": "trigger|rule|ai|human|action", "title": "...", "text": "..." }] }
   "visual": { "type": "baseline", "a": ["Ноябрь", 480], "b": ["Декабрь", 510], "min": 450, "unit": "чеков" }
   SQL выполняет настоящий SQLite (sql.js), Python выполняет Skulpt. Оба лежат в js/vendor и загружаются
   только при первом запуске кода. Проверка: результат ученика сравнивается с результатом "solution". */
(function () {
  'use strict';
  var BASE = 'js/vendor/';
  var SAVE_KEY = 'academy.labs.v1';
  var TIME_LIMIT = 6000;
  var loaded = {}, sqlReady = null, pyReady = null;
  // Учебное кафе: все имена и числа вымышлены.
  var SEED = "CREATE TABLE staff(id INTEGER PRIMARY KEY,name TEXT,role TEXT);CREATE TABLE menu(id INTEGER PRIMARY KEY,name TEXT,category TEXT,price INTEGER);CREATE TABLE orders(id INTEGER PRIMARY KEY,day TEXT,hour INTEGER,staff_id INTEGER,guests INTEGER,tip INTEGER);CREATE TABLE order_items(order_id INTEGER,menu_id INTEGER,qty INTEGER);INSERT INTO staff VALUES (1,'Айдана','официант'),(2,'Тимур','официант'),(3,'Лаура','официант'),(4,'Олжас','стажёр');INSERT INTO menu VALUES (1,'Капучино','напитки',1400),(2,'Латте','напитки',1500),(3,'Чай с чабрецом','напитки',900),(4,'Лимонад','напитки',1200),(5,'Омлет','завтраки',2200),(6,'Сырники','завтраки',2400),(7,'Паста','горячее',3600),(8,'Бургер','горячее',3900),(9,'Чизкейк','десерты',2100),(10,'Медовик','десерты',1900),(11,'Суп дня','горячее',1800);INSERT INTO orders VALUES (1,'2026-12-01',19,3,3,500),(2,'2026-12-01',20,1,1,500),(3,'2026-12-01',21,1,4,500),(4,'2026-12-01',10,1,1,NULL),(5,'2026-12-01',19,3,2,700),(6,'2026-12-01',21,1,3,1000),(7,'2026-12-02',13,2,2,700),(8,'2026-12-02',10,2,1,1500),(9,'2026-12-02',9,1,2,NULL),(10,'2026-12-02',13,2,2,NULL),(11,'2026-12-02',12,1,5,NULL),(12,'2026-12-02',19,1,5,700),(13,'2026-12-03',12,2,5,500),(14,'2026-12-03',13,1,2,1500),(15,'2026-12-03',20,3,1,NULL),(16,'2026-12-03',20,2,2,500),(17,'2026-12-03',13,3,5,NULL),(18,'2026-12-03',14,3,3,NULL),(19,'2026-12-04',13,1,4,NULL),(20,'2026-12-04',18,2,4,NULL),(21,'2026-12-04',13,1,5,1000),(22,'2026-12-04',10,1,2,500),(23,'2026-12-04',13,1,1,300),(24,'2026-12-04',14,3,4,NULL),(25,'2026-12-05',19,2,5,1000),(26,'2026-12-05',14,2,1,NULL),(27,'2026-12-05',13,2,2,NULL),(28,'2026-12-05',14,1,5,1000),(29,'2026-12-05',19,1,3,1500),(30,'2026-12-05',9,3,5,500);INSERT INTO order_items VALUES (1,2,1),(1,8,2),(2,1,2),(2,2,2),(3,2,2),(3,9,1),(3,10,2),(4,1,1),(4,9,1),(5,4,1),(5,10,1),(6,6,1),(6,8,2),(7,1,2),(8,1,1),(8,6,2),(9,6,1),(9,9,2),(9,10,2),(10,1,1),(10,5,1),(11,1,1),(12,7,1),(12,8,2),(13,6,1),(14,1,1),(14,3,1),(15,3,1),(15,7,1),(16,1,1),(17,9,1),(18,2,1),(18,6,2),(18,9,1),(19,2,1),(19,8,2),(20,1,1),(20,9,2),(21,4,1),(21,6,2),(21,7,1),(22,4,1),(23,1,1),(23,3,1),(23,7,1),(24,5,1),(25,1,1),(25,9,1),(26,7,1),(27,7,2),(28,5,1),(28,10,2),(29,7,2),(30,1,1),(30,9,1);";
  var SCHEMA = [
    ['staff', 'сотрудники', 'id, name, role'],
    ['menu', 'меню', 'id, name, category, price'],
    ['orders', 'заказы', 'id, day, hour, staff_id, guests, tip'],
    ['order_items', 'позиции заказа', 'order_id, menu_id, qty']
  ];

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function rich(s) { return esc(s).replace(/`([^`]+)`/g, '<code>$1</code>'); }
  function q(root, sel) { return root.querySelector(sel); }
  function btn(act, text, cls) { return '<button type="button" class="vz-btn' + (cls ? ' ' + cls : '') + '" data-lab="' + act + '">' + text + '</button>'; }

  function script(src) {
    if (!loaded[src]) {
      loaded[src] = new Promise(function (ok, no) {
        var s = document.createElement('script');
        s.src = src; s.onload = ok;
        s.onerror = function () { loaded[src] = null; no(new Error('Не удалось загрузить движок. Для первого запуска нужен интернет.')); };
        document.head.appendChild(s);
      });
    }
    return loaded[src];
  }

  /* ---------- SQL ---------- */
  function sqlEngine() {
    if (!sqlReady) {
      sqlReady = script(BASE + 'sql-wasm.js').then(function () {
        return window.initSqlJs({ locateFile: function (f) { return BASE + f; } });
      });
      sqlReady.then(null, function () { sqlReady = null; });
    }
    return sqlReady;
  }
  function runSQL(code) {
    return sqlEngine().then(function (SQL) {
      var db = new SQL.Database();              // каждый запуск начинается с чистой копии базы
      try { db.run(SEED); var r = db.exec(code); return r.length ? r[r.length - 1] : { columns: [], values: [] }; }
      finally { db.close(); }
    });
  }
  function cell(v) { return typeof v === 'number' ? String(Math.round(v * 100) / 100) : (v === null ? 'NULL' : String(v)); }
  function sameRows(a, b, ordered) {
    if (a.values.length !== b.values.length) return 'Строк в вашем ответе: ' + a.values.length + ', а нужно: ' + b.values.length + '.';
    if (a.columns.length !== b.columns.length) return 'Столбцов в вашем ответе: ' + a.columns.length + ', а нужно: ' + b.columns.length + '.';
    var f = function (r) { return r.map(cell).join('\u0001'); };
    var x = a.values.map(f), y = b.values.map(f);
    if (x.join('\u0002') === y.join('\u0002')) return '';
    if (x.slice().sort().join('\u0002') === y.slice().sort().join('\u0002')) return ordered ? 'Строки верные, но порядок другой. Проверьте `ORDER BY`.' : '';
    return 'Размер таблицы верный, но значения (или порядок столбцов) отличаются.';
  }
  function tableHTML(r) {
    if (!r.columns.length) return '<p>Запрос выполнен, но ничего не вернул.</p>';
    var n = Math.min(r.values.length, 40);
    return '<div class="lab-table"><table><thead><tr>' + r.columns.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      r.values.slice(0, n).map(function (row) {
        return '<tr>' + row.map(function (v) { return '<td' + (typeof v === 'number' ? ' class="num"' : '') + '>' + (v === null ? '<i>NULL</i>' : esc(cell(v))) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div><p class="lab-count">Строк: ' + r.values.length + (r.values.length > n ? ' (показаны первые ' + n + ')' : '') + '</p>';
  }
  function sqlError(m) {
    var t = String(m), x;
    if ((x = /no such column: (\S+)/.exec(t))) return 'Нет столбца «' + x[1] + '». Проверьте название в списке таблиц. Текст пишите в одинарных кавычках: \'напитки\'.';
    if ((x = /no such table: (\S+)/.exec(t))) return 'Нет таблицы «' + x[1] + '». Есть только staff, menu, orders и order_items.';
    if ((x = /ambiguous column name: (\S+)/.exec(t))) return 'Столбец «' + x[1] + '» есть в нескольких таблицах. Укажите, из какой: например, m.' + x[1] + '.';
    if ((x = /near "([^"]*)"/.exec(t))) return 'Ошибка рядом с «' + x[1] + '». Частые причины: лишняя или пропущенная запятая, неверный порядок частей запроса.';
    if (/misuse of aggregate/.test(t)) return 'Агрегат (SUM, COUNT, AVG) нельзя писать в WHERE. Условие на группу пишут в HAVING.';
    if (/misuse of window/.test(t)) return 'Оконную функцию нельзя писать в WHERE. Оберните запрос в WITH и отфильтруйте снаружи.';
    if (/incomplete input/.test(t)) return 'Запрос не закончен. Проверьте скобки и кавычки.';
    return t;
  }

  /* ---------- Python ---------- */
  var JSON_MODULE = 'var $builtinmodule=function(){var m={};' +
    'm.loads=new Sk.builtin.func(function(s){var v;try{v=JSON.parse(Sk.ffi.remapToJs(s));}catch(e){throw new Sk.builtin.ValueError("not valid JSON");}return Sk.ffi.remapToPy(v);});' +
    'var d=function(o,ensure_ascii,indent){var n=indent===undefined?undefined:Sk.ffi.remapToJs(indent);return new Sk.builtin.str(JSON.stringify(Sk.ffi.remapToJs(o),null,n||undefined));};' +
    'd.co_varnames=["obj","ensure_ascii","indent"];d.$defaults=[Sk.builtin.bool.true$,Sk.builtin.none.none$];m.dumps=new Sk.builtin.func(d);' +
    'return m;};';
  function pyEngine() {
    if (!pyReady) {
      pyReady = script(BASE + 'skulpt.min.js').then(function () { return script(BASE + 'skulpt-stdlib.js'); });
      pyReady.then(null, function () { pyReady = null; });
    }
    return pyReady;
  }
  function runPython(code) {
    return pyEngine().then(function () {
      var Sk = window.Sk, out = [];
      Sk.configure({
        output: function (t) { out.push(t); if (out.length > 4000) throw new Error('Слишком много вывода. Похоже на бесконечный цикл.'); },
        read: function (f) {
          if (f === 'src/lib/json.js') return JSON_MODULE;
          if (!Sk.builtinFiles || Sk.builtinFiles.files[f] === undefined) throw new Error('Нет файла: ' + f);
          return Sk.builtinFiles.files[f];
        },
        __future__: Sk.python3, execLimit: TIME_LIMIT
      });
      return Sk.misceval.asyncToPromise(function () { return Sk.importMainWithBody('<stdin>', false, code, true); })
        .then(function () { return { out: out.join('') }; }, function (e) { return { out: out.join(''), error: e.toString() }; });
    });
  }
  function pyError(m) {
    var t = String(m), line = /on line (\d+)/.exec(t), tip = '';
    if (/^NameError/.test(t)) tip = 'Python не знает такого имени. Проверьте буквы и то, что переменная создана выше.';
    else if (/IndentationError|unindent|indent/i.test(t)) tip = 'Проблема с отступами. Внутри if, for и def строки сдвигают на 4 пробела.';
    else if (/^SyntaxError|bad input|bad token/i.test(t)) tip = 'Синтаксическая ошибка. Проверьте двоеточие, скобки и кавычки.';
    else if (/^TypeError/.test(t)) tip = 'Неподходящий тип данных. Возможно, число складывается с текстом: нужны int() или str().';
    else if (/^KeyError/.test(t)) tip = 'В словаре нет такого ключа. Безопасный вариант: d.get(ключ, 0).';
    else if (/^IndexError/.test(t)) tip = 'Нет элемента с таким номером. Нумерация начинается с 0.';
    else if (/^ZeroDivisionError/.test(t)) tip = 'Деление на ноль. Сначала проверьте, что список не пустой.';
    else if (/^ValueError/.test(t)) tip = 'Значение нельзя преобразовать. Например, int("abc").';
    else if (/^ImportError|ModuleNotFound/.test(t)) tip = 'Этой библиотеки нет в учебном Python. Доступны json, math, random, datetime, collections, re.';
    else if (/TimeLimit|time limit/i.test(t)) tip = 'Код работал слишком долго. Похоже на бесконечный цикл.';
    return (tip ? tip + ' ' : '') + '(' + t.replace(/ on line \d+/, '') + (line ? ', строка ' + line[1] : '') + ')';
  }
  function normOut(s) { return String(s).replace(/\r/g, '').split('\n').map(function (l) { return l.replace(/\s+$/, ''); }).join('\n').replace(/^\n+|\n+$/g, ''); }

  /* ---------- общий редактор ---------- */
  // iPhone сам ставит «умные» кавычки и длинное тире, а в коде они ошибка.
  function cleanCode(s) { return s.replace(/[\u201C\u201D\u201E]/g, '"').replace(/[\u2018\u2019\u201A]/g, "'").replace(/\u00A0/g, ' ').replace(/\u2014/g, '--').replace(/\u2026/g, '...'); }
  function store() { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function remember(k, code) { try { var s = store(); if (code == null) delete s[k]; else s[k] = code; localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { /* память недоступна */ } }
  function hash(s) { var h = 5381, i; for (i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); }

  function editor(root, v, lang) {
    var isSQL = lang === 'sql', key = lang + ':' + hash(v.task + v.solution), saved = store()[key];
    var keys = isSQL ? ['*', ',', "'", '(', ')', '=', '>', '<', '.', '_'] : ['⇥', ':', '(', ')', '[', ']', '{', '}', '"', '=', '_', '+'];
    root.className = 'vz lab';
    root.innerHTML = '<div class="lab-head"><span class="lab-tag">' + (isSQL ? 'SQL' : 'Python') + '</span><span class="vz-title">' + esc(v.title || 'Практика') + '</span></div>' +
      '<p class="lab-task">' + rich(v.task) + '</p>' +
      (isSQL ? '<details class="lab-schema"><summary>Таблицы учебного кафе</summary>' + SCHEMA.map(function (t) { return '<p><code>' + t[0] + '</code> ' + t[1] + ': ' + t[2] + '</p>'; }).join('') + '</details>' : '') +
      '<textarea class="lab-code" spellcheck="false" autocapitalize="off" autocorrect="off" autocomplete="off" aria-label="Редактор кода"></textarea>' +
      '<div class="lab-keys">' + keys.map(function (k) { return '<button type="button" data-key-ins="' + esc(k) + '" aria-label="' + (k === '⇥' ? 'Отступ' : 'Вставить ' + esc(k)) + '">' + esc(k) + '</button>'; }).join('') + '</div>' +
      '<div class="vz-row">' + btn('run', 'Запустить', 'on') + (v.hint ? btn('hint', 'Подсказка') : '') + btn('solution', 'Решение') + btn('reset', 'Сброс', 'ghost') + '</div>' +
      '<div class="vz-read lab-out" aria-live="polite">Нажмите «Запустить», чтобы увидеть результат.</div>';
    var ta = q(root, 'textarea'), out = q(root, '.lab-out'), busy = false;
    function fit() { ta.rows = Math.max(isSQL ? 4 : 6, ta.value.split('\n').length + 1); }
    ta.value = saved || v.start || ''; fit();
    ta.addEventListener('input', function () { fit(); remember(key, ta.value); }, false);

    function show(html, cls) { out.className = 'vz-read lab-out' + (cls ? ' ' + cls : ''); out.innerHTML = html; }
    function verdict(ok, why) { return ok ? '<p class="lab-ok">Верно! Результат совпал с решением.</p>' : '<p class="lab-no">Пока не совпало. ' + rich(why) + '</p>'; }
    function fail(e) { busy = false; show('<p class="lab-no">' + esc(isSQL ? sqlError(e && e.message ? e.message : e) : (e && e.message ? e.message : e)) + '</p>'); }
    function run() {
      if (busy) return;
      var code = cleanCode(ta.value); if (code !== ta.value) { ta.value = code; remember(key, code); }
      if (!code.replace(/\s/g, '')) { show('Сначала напишите код.'); return; }
      busy = true; show('Запускаем… Первый запуск может занять несколько секунд.');
      if (isSQL) {
        runSQL(code).then(function (mine) {
          return runSQL(v.solution).then(function (good) {
            var why = sameRows(mine, good, v.ordered); busy = false;
            show(verdict(!why, why) + tableHTML(mine));
          });
        }).then(null, fail);
      } else {
        runPython(code).then(function (mine) {
          if (mine.error) { busy = false; show((mine.out ? '<pre>' + esc(mine.out) + '</pre>' : '') + '<p class="lab-no">' + esc(pyError(mine.error)) + '</p>'); return; }
          return runPython(v.solution).then(function (good) {
            var ok = normOut(mine.out) === normOut(good.out); busy = false;
            show(verdict(ok, 'Нужный вывод показан ниже.') + '<pre>' + (esc(mine.out) || '(пустой вывод)') + '</pre>' + (ok ? '' : '<p class="lab-count">Ожидается:</p><pre>' + esc(good.out) + '</pre>'));
          });
        }).then(null, fail);
      }
    }
    root.addEventListener('click', function (e) {
      var t = e.target; if (!t || !t.getAttribute) return;
      var ins = t.getAttribute('data-key-ins'), act = t.getAttribute('data-lab');
      if (ins) {
        var s = ta.selectionStart, txt = ins === '⇥' ? '    ' : ins;
        ta.value = ta.value.slice(0, s) + txt + ta.value.slice(ta.selectionEnd);
        ta.focus(); ta.selectionStart = ta.selectionEnd = s + txt.length; fit(); remember(key, ta.value);
      } else if (act === 'run') run();
      else if (act === 'hint') show('<b>Подсказка.</b> ' + rich(v.hint));
      else if (act === 'solution') show('<p>Сначала попробуйте сами: так запоминается лучше. Возможное решение:</p><pre>' + esc(v.solution) + '</pre>' + btn('use', 'Вставить в редактор'));
      else if (act === 'use') { ta.value = v.solution; fit(); remember(key, ta.value); run(); }
      else if (act === 'reset') { ta.value = v.start || ''; fit(); remember(key, null); show('Редактор возвращён к началу.'); }
    }, false);
  }

  /* ---------- схема процесса ---------- */
  var KINDS = { trigger: 'Старт', rule: 'Правило', ai: 'ИИ', human: 'Человек', action: 'Действие' };
  function flow(root, v) {
    root.className = 'vz';
    root.innerHTML = '<div class="vz-title">' + esc(v.title || 'Схема процесса') + '</div><ol class="lab-flow">' + v.items.map(function (it, i) {
      return '<li><button type="button" class="k-' + it.kind + '" data-step="' + i + '"><span>' + KINDS[it.kind] + '</span>' + esc(it.title) + '</button></li>';
    }).join('') + '</ol><div class="vz-read" aria-live="polite">Нажмите на шаг, чтобы узнать, что в нём происходит.</div>' + (v.caption ? '<div class="vz-cap">' + esc(v.caption) + '</div>' : '');
    root.addEventListener('click', function (e) {
      var b = e.target; while (b && b !== root && !(b.getAttribute && b.getAttribute('data-step'))) b = b.parentNode;
      if (!b || b === root) return;
      var all = root.querySelectorAll('[data-step]'), i;
      for (i = 0; i < all.length; i++) all[i].className = all[i].className.replace(' sel', '');
      b.className += ' sel';
      var it = v.items[+b.getAttribute('data-step')];
      q(root, '.vz-read').innerHTML = '<b>' + esc(it.title) + '.</b> ' + rich(it.text);
    }, false);
  }

  /* ---------- начало оси ---------- */
  function baseline(root, v) {
    var a = v.a, b = v.b, top = Math.max(a[1], b[1]) * 1.04, W = 640, H = 300, base = 262, full = 220;
    root.className = 'vz';
    root.innerHTML = '<div class="vz-title">' + esc(v.title || 'Откуда начинается ось') + '</div><div class="vz-stage"></div>' +
      '<label class="vz-range">Ось начинается с <b class="bl-n"></b><input type="range" min="0" max="' + v.min + '" step="10" value="' + v.min + '" aria-label="Начало оси"></label><div class="vz-read" aria-live="polite"></div>';
    var inp = q(root, 'input');
    function draw() {
      var z = +inp.value, h = function (n) { return (n - z) / (top - z) * full; }, ha = h(a[1]), hb = h(b[1]);
      function bar(x, d, hh, cls) {
        return '<rect class="' + cls + '" x="' + x + '" width="150" y="' + (base - hh) + '" height="' + hh + '"/><text class="vz-lab" text-anchor="middle" x="' + (x + 75) + '" y="' + (base - hh - 10) + '">' + d[1] + '</text>' +
          '<text class="vz-tick" text-anchor="middle" x="' + (x + 75) + '" y="' + (base + 28) + '">' + esc(d[0]) + '</text>';
      }
      q(root, '.vz-stage').innerHTML = '<svg class="vz-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Два столбца, ось начинается с ' + z + '">' +
        '<line class="vz-axis" x1="70" x2="' + (W - 20) + '" y1="' + base + '" y2="' + base + '"/><text class="vz-tick" x="58" y="' + (base + 6) + '" text-anchor="end">' + z + '</text>' +
        bar(130, a, ha, 'vz-bar') + bar(370, b, hb, 'vz-bar') + '</svg>';
      q(root, '.bl-n').textContent = z;
      var real = (b[1] / a[1] - 1) * 100, seen = (hb / ha - 1) * 100;
      q(root, '.vz-read').innerHTML = 'На самом деле разница <b>' + Math.round(real) + '%</b>. По высоте столбцов кажется, что <b>' + Math.round(seen) + '%</b>. ' +
        (z === 0 ? 'Ось начинается с нуля, и картинка честная.' : 'Сдвиньте начало оси к нулю.');
    }
    inp.addEventListener('input', draw, false); inp.addEventListener('change', draw, false); draw();
  }

  window.AcademyLabs = {
    sql: function (r, v) { editor(r, v, 'sql'); }, python: function (r, v) { editor(r, v, 'python'); }, flow: flow, baseline: baseline,
    files: [BASE + 'sql-wasm.js', BASE + 'sql-wasm.wasm', BASE + 'skulpt.min.js', BASE + 'skulpt-stdlib.js'],
    _run: { sql: runSQL, python: runPython }
  };
})();
