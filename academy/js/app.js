/* Academy — платформа университетских курсов.
   Чистый ES5 для старых iPhone (Safari): без стрелочных функций, let/const, шаблонных строк и ?.
   Весь учебный контент лежит в JSON-файлах в папке /data. */
(function () {
  'use strict';

  var VERSION = '5';               // увеличьте, чтобы телефоны скачали свежие JSON
  var STORE_KEY = 'academy.v1';
  var DAY = 86400000;
  var REVIEW_STEPS = [1, 3, 7];    // через сколько дней возвращается вопрос с ошибкой

  var view = document.getElementById('view');
  var COURSES = {}, COURSE_IDS = [], COMING = [];
  var LESSONS = {};                 // lessonId -> { courseId, module, meta, index, level, year }
  var ORDER = {};                   // courseId -> [lessonId, ...]
  var MODULES = {};                 // courseId + '/' + moduleId -> module
  var LEGACY = {};                  // старый id урока -> новый id
  var cache = {};
  var S = null;                     // сохранённый прогресс
  var quiz = null;                  // текущий тест/квиз (в памяти)
  var reviewSession = null;
  var DAILY = { lessons: [], byId: {} };   // «Урок дня»: data/daily/index.json
  var DAILY_COURSE = { id: 'daily', title: 'Урок дня', color: '#c2571a' };
  var openState = {};
  var scrollTimer = null, searchTimer = null;

  /* ---------------- помощники ---------------- */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function fmt(s) {
    // `код` в обратных кавычках: звёздочки внутри (SELECT *) не превращаются в курсив
    return esc(s).split('`').map(function (part, i, all) {
      if (i % 2 && i < all.length - 1) return '<code>' + part + '</code>';
      return (i % 2 ? '`' : '') + part.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>');
    }).join('');
  }
  // Абзац, который начинается с ```, показывается как блок кода.
  function para(p) { return p.slice(0, 3) === '```' ? '<pre class="code">' + esc(p.replace(/^```\n?|\n?```$/g, '')) + '</pre>' : '<p>' + fmt(p) + '</p>'; }
  function plain(s) { return String(s == null ? '' : s).replace(/\*/g, ''); }
  function pct(a, b) { return b ? Math.round(a / b * 100) : 0; }
  function today() { var d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function dateStr(t) {
    var d = new Date(t);
    var m = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
    return d.getDate() + ' ' + m[d.getMonth()] + ' ' + d.getFullYear();
  }
  // plural(5, 'урок', 'урока', 'уроков') -> 'уроков'
  function plural(n, one, few, many) {
    var a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return many;
    if (b > 1 && b < 5) return few;
    if (b === 1) return one;
    return many;
  }
  function nWord(n, one, few, many) { return n + ' ' + plural(n, one, few, many); }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function toast(msg) {
    var t = document.getElementById('toast');
    t.textContent = msg; t.className = 'toast show';
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { t.className = 'toast'; }, 2200);
  }
  function getJSON(url) {
    if (cache[url]) return Promise.resolve(cache[url]);
    return new Promise(function (resolve, reject) {
      var x = new XMLHttpRequest();
      var fresh = /courses\.json$|course\.json$|daily\/(index|plan)\.json$/.test(url) ? '&t=' + Date.now() : '';
      x.open('GET', url + (url.indexOf('?') < 0 ? '?' : '&') + 'v=' + VERSION + fresh, true);
      x.onreadystatechange = function () {
        if (x.readyState !== 4) return;
        if ((x.status >= 200 && x.status < 300) || (x.status === 0 && x.responseText)) {
          try { var d = JSON.parse(x.responseText); cache[url] = d; resolve(d); }
          catch (e) { reject(new Error('Ошибка в файле ' + url + '.')); }
        } else { reject(new Error(navigator.onLine === false ? 'Нет интернета, а этот урок ещё не сохранён на устройстве. Откройте «Настройки» и нажмите «Скачать для офлайн», пока есть сеть.' : 'Не удалось загрузить ' + url + ' (код ' + x.status + ').')); }
      };
      x.send();
    });
  }

  /* ---------------- сохранённый прогресс ---------------- */
  function defaultState() {
    return { completed: {}, bookmarks: {}, reflections: {}, quiz: {}, scores: [], review: {}, last: null, placement: {}, daily: {},
             settings: { theme: 'auto', size: 'm' } };
  }
  function fixState() {
    var d = defaultState();
    for (var k in d) if (d.hasOwnProperty(k) && !(k in S)) S[k] = d[k];
    if (!S.settings.theme) S.settings.theme = 'auto';
    if (!S.settings.size) S.settings.size = 'm';
  }
  function loadState() {
    try { S = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch (e) { S = null; }
    if (!S || typeof S !== 'object') S = defaultState();
    fixState();
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); }
    catch (e) { toast('Не удалось сохранить прогресс на этом устройстве.'); }
    updateBadge();
  }
  function applySettings() {
    var root = document.documentElement;
    root.setAttribute('data-theme', S.settings.theme);
    root.className = root.className.replace(/\bsize-\w+/g, '') + (S.settings.size !== 'm' ? ' size-' + S.settings.size : '');
  }
  // Если урок получил новый id, переносим прогресс со старого id.
  function migrateLegacy() {
    var changed = false;
    ['completed', 'bookmarks', 'reflections', 'quiz'].forEach(function (k) {
      for (var old in LEGACY) if (LEGACY.hasOwnProperty(old) && S[k][old] != null && S[k][LEGACY[old]] == null) {
        S[k][LEGACY[old]] = S[k][old]; delete S[k][old]; changed = true;
      }
    });
    S.scores.forEach(function (s) { if (LEGACY[s.id]) { s.id = LEGACY[s.id]; changed = true; } });
    for (var q in S.review) if (S.review.hasOwnProperty(q)) {
      var it = S.review[q];
      if (it.lesson && LEGACY[it.lesson]) { it.lesson = LEGACY[it.lesson]; changed = true; }
    }
    if (S.last && LEGACY[S.last.lesson]) { S.last.lesson = LEGACY[S.last.lesson]; changed = true; }
    if (changed) save();
  }

  /* ---------------- данные ---------------- */
  function levelsOf(c) { return c.levels || [{ title: '', years: c.years }]; }
  function indexCourse(id, c) {
    c.id = id; COURSES[id] = c; ORDER[id] = [];
    levelsOf(c).forEach(function (lv) {
      lv.years.forEach(function (y) {
        y.semesters.forEach(function (s) {
          s.modules.forEach(function (m) {
            MODULES[id + '/' + m.id] = m;
            m.lessons.forEach(function (l) {
              LESSONS[l.id] = { courseId: id, module: m, meta: l, index: ORDER[id].length, level: lv, year: y };
              ORDER[id].push(l.id);
              if (l.legacy) LEGACY[l.legacy] = l.id;
            });
          });
        });
      });
    });
  }
  function lessonURL(id) { var L = LESSONS[id]; return 'data/' + L.courseId + '/' + L.meta.file; }
  function loadLesson(id) { return getJSON(lessonURL(id)); }
  function availableIds(courseId) {
    return ORDER[courseId].filter(function (id) { return !!LESSONS[id].meta.file; });
  }
  function loadCourseLessons(courseId) {
    var ids = availableIds(courseId);
    return Promise.all(ids.map(function (id) {
      return loadLesson(id).then(function (d) { return { id: id, data: d }; }, function () { return null; });
    })).then(function (list) { return list.filter(function (x) { return !!x; }); });
  }
  function statsOf(ids) {
    var done = 0, avail = 0;
    ids.forEach(function (id) { if (S.completed[id]) done++; if (LESSONS[id].meta.file) avail++; });
    return { done: done, total: ids.length, avail: avail };
  }
  function courseStats(courseId) { return statsOf(ORDER[courseId]); }
  function moduleIds(m) { return m.lessons.map(function (l) { return l.id; }); }
  function yearIds(y) {
    var ids = [];
    y.semesters.forEach(function (s) { s.modules.forEach(function (m) { ids = ids.concat(moduleIds(m)); }); });
    return ids;
  }
  function nextLessonFor(courseId) {
    var ids = ORDER[courseId];
    for (var i = 0; i < ids.length; i++) if (LESSONS[ids[i]].meta.file && !S.completed[ids[i]]) return ids[i];
    return null;
  }
  function moduleLabel(m) { return m.code ? m.code : 'Дисциплина ' + (m.number || m.id); }

  /* ---------------- повторение (интервальное) ---------------- */
  function addReview(qid, q, courseId, lessonId) {
    S.review[qid] = { q: { q: q.q, options: q.options, answer: q.answer }, course: courseId, lesson: lessonId || null,
                      stage: 0, due: today() + REVIEW_STEPS[0] * DAY };
  }
  function dueItems() {
    var now = Date.now(), out = [];
    for (var k in S.review) if (S.review.hasOwnProperty(k) && S.review[k].due <= now) out.push(k);
    return out;
  }
  function reviewCount() { var n = 0; for (var k in S.review) if (S.review.hasOwnProperty(k)) n++; return n; }
  function updateBadge() {
    var b = document.getElementById('review-badge'); if (!b || !S) return;
    var n = dueItems().length;
    b.textContent = n; b.hidden = n === 0;
  }

  /* ---------------- маршрутизация ---------------- */
  function setTab(page) {
    var map = { '': 'home', p: 'home', c: 'home', l: 'home', t: 'home', g: 'home', d: 'home', scores: 'home', search: 'search', review: 'review', saved: 'saved', settings: 'settings' };
    var tab = map[page] || 'home';
    var links = document.querySelectorAll('#tabbar a');
    for (var i = 0; i < links.length; i++) links[i].className = links[i].getAttribute('data-tab') === tab ? 'active' : '';
  }
  function route() {
    var h = location.hash.replace(/^#\/?/, '');
    var p = h.split('/');
    var page = p[0] || '';
    if (page === 'l' && !LESSONS[p[1]] && LEGACY[p[1]]) { location.replace('#/l/' + LEGACY[p[1]]); return; }
    window.onscroll = null;
    document.getElementById('toast').className = 'toast';
    setTab(page);
    try {
      if (page === '') renderHome();
      else if (page === 'c' && COURSES[p[1]]) renderCourse(p[1]);
      else if (page === 'p' && COURSES[p[1]]) renderPlacement(p[1]);
      else if (page === 'l' && LESSONS[p[1]]) renderLesson(p[1], p[2] === 'resume');
      else if (page === 't' && MODULES[p[1] + '/' + p[2]]) renderTest(p[1], p[2]);
      else if (page === 'g' && COURSES[p[1]]) renderGlossary(p[1]);
      else if (page === 'd' && p[1] === 'archive') renderDailyArchive();
      else if (page === 'd' && DAILY.byId[p[1]]) { if (p[2] === 'test') renderDailyTest(p[1]); else renderDailyLesson(p[1]); }
      else if (page === 'd') renderDaily();
      else if (page === 'scores') renderScores(p[1]);
      else if (page === 'search') renderSearch(decodeURIComponent(p[1] || ''));
      else if (page === 'review') renderReview();
      else if (page === 'saved') renderSaved();
      else if (page === 'settings') renderSettings();
      else renderHome();
    } catch (e) { showError(e); }
  }
  function render(html, accent) {
    view.innerHTML = html;
    if (accent) view.style.setProperty('--accent', accent); else view.style.removeProperty('--accent');
    window.scrollTo(0, 0);
  }
  function showError(e) {
    render('<div class="error"><b>Что-то пошло не так.</b><br>' + esc(e && e.message ? e.message : e) +
      '</div><p class="btn-row"><a class="btn" href="#/">На главную</a></p>');
  }
  function crumbs(parts) {
    return '<div class="crumbs">' + parts.map(function (p) {
      return p[1] ? '<a href="' + p[1] + '">' + esc(p[0]) + '</a>' : esc(p[0]);
    }).join(' &rsaquo; ') + '</div>';
  }

  /* ---------------- главная ---------------- */
  function renderHome() {
    var h = '<header class="page-head"><p class="eyebrow">Ваш университет</p><h1>Что изучаем сегодня?</h1>' +
      '<p class="lead">Выберите предмет и изучайте его как настоящую специальность: бакалавриат, магистратура и PhD.</p></header>' + dailyHomeCard();

    if (S.last && LESSONS[S.last.lesson]) {
      var L = LESSONS[S.last.lesson], c = COURSES[L.courseId];
      h += '<a class="card continue-card" style="--accent:' + c.color + '" href="#/l/' + S.last.lesson + '/resume">' +
        '<p class="eyebrow">Продолжить с места остановки</p><h3>' + esc(L.meta.title) + '</h3>' +
        '<p class="muted small" style="margin:0">' + esc(c.title) + ' &middot; ' + esc(L.module.title) + '</p></a>';
    }
    var due = dueItems().length;
    if (due) {
      h += '<a class="card review-card" href="#/review"><p class="eyebrow" style="color:var(--bad)">Повторение</p>' +
        '<h3>Сегодня на повторение: ' + nWord(due, 'вопрос', 'вопроса', 'вопросов') + '</h3>' +
        '<p class="muted small" style="margin:0">Вопросы с ошибками возвращаются через 1, 3 и 7 дней.</p></a>';
    }

    h += '<h2 class="section-title">Предметы</h2><div class="course-grid">';
    COURSE_IDS.forEach(function (id) {
      var c = COURSES[id], st = courseStats(id), mods = 0;
      levelsOf(c).forEach(function (lv) { lv.years.forEach(function (y) { y.semesters.forEach(function (s) { mods += s.modules.length; }); }); });
      h += '<a class="card course-card" style="--accent:' + c.color + '" href="#/c/' + id + '">' +
        '<div class="cc-top"><span class="cc-code">' + esc(c.code) + '</span><span class="cc-mark">' + esc(c.mark) + '</span></div>' +
        '<h3>' + esc(c.title) + '</h3><p>' + esc(c.subtitle) + '</p>' +
        '<div class="progress"><span style="width:' + pct(st.done, st.total) + '%"></span></div>' +
        '<p class="cc-meta">Пройдено ' + st.done + ' из ' + nWord(st.total, 'урока', 'уроков', 'уроков') + ' &middot; ' +
        nWord(mods, 'дисциплина', 'дисциплины', 'дисциплин') + '</p></a>';
    });
    if (COMING.length) {
      h += '<div class="card soon-card"><h3>Скоро новые предметы</h3><div class="chips">' +
        COMING.map(function (t) { return '<span class="chip">' + esc(t) + '</span>'; }).join('') + '</div></div>';
    }
    h += '</div><h2 class="section-title">Входные тесты</h2><p class="muted small">30 вопросов по всей программе: покажут сильные и слабые стороны и подскажут, с чего начать.</p><div class="chips">' +
      COURSE_IDS.map(function (id) { var c = COURSES[id], r = S.placement[id]; return '<a class="chip chip-link" style="--accent:' + c.color + '" href="#/p/' + id + '">' + esc(c.title) + (r ? ' · ' + pct(r.score, r.total) + '%' : '') + '</a>'; }).join('') + '</div>';
    h += '<p class="btn-row"><a class="btn" href="#/scores">История оценок</a><a class="btn" href="#/saved">Закладки</a></p>';
    render(h);
  }

  /* ---------------- страница предмета ---------------- */
  function renderCourse(id) {
    var c = COURSES[id], st = courseStats(id), next = nextLessonFor(id);
    var nextYear = next ? LESSONS[next].year : null;
    var h = crumbs([['Главная', '#/'], [c.title]]);
    h += '<header class="course-hero"><p class="eyebrow">' + esc(c.code) + ' &middot; ' + esc(c.level || '') + '</p>' +
      '<h1>' + esc(c.title) + '</h1><p class="desc">' + esc(c.description) + '</p>' +
      '<div class="progress"><span style="width:' + pct(st.done, st.total) + '%"></span></div>' +
      '<p class="muted small">Пройдено ' + st.done + ' из ' + nWord(st.total, 'урока', 'уроков', 'уроков') +
      ' &middot; уже написано: ' + st.avail + '</p>' +
      '<div class="btn-row">' +
      (next ? '<a class="btn btn-primary" href="#/l/' + next + '">' + (st.done ? 'Следующий урок' : 'Начать обучение') + '</a>' : '') +
      '<a class="btn" href="#/p/' + id + '">Входной тест</a><a class="btn" href="#/g/' + id + '">Глоссарий</a><a class="btn" href="#/scores/' + id + '">Оценки</a></div>' +
      (S.placement[id] ? '<p class="muted small" style="margin:4px 0 0">Входной тест: ' + pct(S.placement[id].score, S.placement[id].total) + '% (' + dateStr(S.placement[id].date) + ')</p>' : '') + '</header>';

    levelsOf(c).forEach(function (lv, li) {
      if (lv.title) {
        var lids = []; lv.years.forEach(function (y) { lids = lids.concat(yearIds(y)); });
        var ls = statsOf(lids);
        h += '<div class="level"><h2 class="level-title">' + esc(lv.title) + '</h2>' +
          (lv.description ? '<p class="muted small">' + esc(lv.description) + '</p>' : '') +
          '<p class="muted small">Пройдено ' + ls.done + ' из ' + nWord(ls.total, 'урока', 'уроков', 'уроков') + '</p></div>';
      }
      lv.years.forEach(function (y, yi) {
        var ykey = id + '/y' + li + '-' + yi, ys = statsOf(yearIds(y));
        if (!(ykey in openState)) openState[ykey] = nextYear ? (y === nextYear) : (li === 0 && yi === 0);
        h += '<section class="year' + (openState[ykey] ? ' open' : '') + '">' +
          '<button class="year-head" data-action="toggle" data-key="' + ykey + '"><span class="y-title">' + esc(y.title) + '</span>' +
          '<span class="m-prog">' + ys.done + '/' + ys.total + '</span></button><div class="year-body">';
        y.semesters.forEach(function (s) {
          if (s.title) h += '<h3 class="sem-title">' + esc(s.title) + '</h3>';
          s.modules.forEach(function (m) {
            var key = id + '/' + m.id, ms = statsOf(moduleIds(m));
            if (!(key in openState)) openState[key] = next ? LESSONS[next].module === m : false;
            h += '<section class="module' + (openState[key] ? ' open' : '') + '">' +
              '<button class="module-head" data-action="toggle" data-key="' + key + '">' +
              '<span class="m-num">' + esc(moduleLabel(m)) + (m.kind ? ' &middot; ' + esc(m.kind) : '') + '</span>' +
              '<span class="m-title">' + esc(m.title) + '</span>' +
              '<span class="m-prog">' + ms.done + '/' + ms.total + '</span></button>' +
              '<div class="module-body"><p class="m-desc">' + esc(m.description || '') + '</p>' +
              (m.basedOn ? '<p class="muted small">По программам: ' + esc(m.basedOn) + '</p>' : '') + '<ol class="lesson-list">';
            m.lessons.forEach(function (l, i) {
              var done = !!S.completed[l.id], avail = !!l.file;
              var cls = done ? 'done' : (avail ? 'avail' : 'soon');
              var inner = '<span class="l-status">' + (done ? '&#10003;' : (i + 1)) + '</span>' + esc(l.title) +
                (avail ? '' : '<span class="l-tag">Скоро</span>');
              h += '<li>' + (avail ? '<a class="lesson-row ' + cls + '" href="#/l/' + l.id + '">' + inner + '</a>'
                                   : '<div class="lesson-row soon">' + inner + '</div>') + '</li>';
            });
            var hasAny = m.lessons.some(function (l) { return !!l.file; });
            h += '</ol>' + (hasAny || m.test ? '<a class="btn" href="#/t/' + id + '/' + m.id + '">Итоговый тест</a>' : '') + '</div></section>';
          });
        });
        h += '</div></section>';
      });
    });
    render(h, c.color);
  }

  /* ---------------- урок ---------------- */
  function renderLesson(id, resume) {
    var L = LESSONS[id], c = COURSES[L.courseId], m = L.module;
    var cr = crumbs([['Главная', '#/'], [c.title, '#/c/' + c.id], [m.title]]);
    if (!L.meta.file) { render(cr + '<p class="empty">Этот урок скоро появится.</p>' + pager(id), c.color); return; }
    render('<div class="loading">Загружаем урок…</div>', c.color);
    loadLesson(id).then(function (d) {
      if (location.hash.indexOf('#/l/' + id) !== 0) return;
      var savedScroll = (resume && S.last && S.last.lesson === id) ? (S.last.scroll || 0) : 0;
      S.last = { lesson: id, scroll: savedScroll, at: Date.now() }; save();

      var pos = moduleIds(m).indexOf(id) + 1;
      var h = cr + '<article class="lesson"><p class="eyebrow">' + esc(L.level.title ? L.level.title + ' · ' : '') + esc(L.year.title) +
        ' &middot; Урок ' + pos + ' из ' + m.lessons.length + '</p><h1>' + esc(d.title) + '</h1>' +
        '<div class="lesson-tools"><span>Около ' + nWord(d.minutes || 20, 'минуты', 'минут', 'минут') + '</span>' +
        '<button class="btn' + (S.bookmarks[id] ? ' on' : '') + '" data-action="bookmark" data-id="' + id + '">' +
        (S.bookmarks[id] ? '&#9733; В закладках' : '&#9734; В закладки') + '</button></div>';

      h += '<div class="box objectives"><h2>Цели урока</h2><p class="muted small">После этого урока вы сможете:</p><ul>' +
        (d.objectives || []).map(function (o) { return '<li>' + fmt(o) + '</li>'; }).join('') + '</ul></div>';

      (d.sections || []).forEach(function (s, si) {
        var at = s.visual && typeof s.visual.at === 'number' ? Math.min(s.visual.at, s.paragraphs.length) : s.paragraphs.length;
        h += '<section class="text-sec"><h2>' + esc(s.heading) + '</h2>' +
          s.paragraphs.map(function (p, pi) { return (s.visual && pi === at ? '<figure class="vz-slot" data-vz-slot="' + si + '"></figure>' : '') + para(p); }).join('') +
          (s.visual && at >= s.paragraphs.length ? '<figure class="vz-slot" data-vz-slot="' + si + '"></figure>' : '') + '</section>';
      });

      if (d.keyTerms && d.keyTerms.length) {
        h += '<div class="box terms"><h2>Ключевые термины</h2><dl>' + d.keyTerms.map(function (t) {
          var second = t.en || t.ru;
          return '<div class="term"><dt>' + esc(t.term) + (second ? ' <span class="ru">&middot; ' + esc(second) + '</span>' : '') +
            '</dt><dd>' + fmt(t.definition) + '</dd></div>';
        }).join('') + '</dl></div>';
      }

      if (d.caseStudy) {
        h += '<div class="box case"><p class="box-label">Кейс</p><h2>' + esc(d.caseStudy.title) + '</h2>' +
          d.caseStudy.paragraphs.map(para).join('') +
          (d.caseStudy.question ? '<p class="case-q">Подумайте: ' + fmt(d.caseStudy.question) + '</p>' : '') + '</div>';
      }

      h += '<section class="quiz-wrap"><h2>Проверьте себя</h2>';
      var last = S.quiz[id];
      h += '<p class="muted small">' + (last ? 'Прошлый результат: ' + last.score + '/' + last.total + ' (' + dateStr(last.date) + '). ' : '') +
        'Нажмите на ответ, чтобы увидеть объяснение. Ошибки попадут в «Повтор».</p><div id="quiz-box"></div></section>';

      if (d.reflection && d.reflection.length) {
        var saved = S.reflections[id] || [];
        h += '<section class="reflect"><h2>Рефлексия</h2><p class="muted small">Здесь нет правильного ответа. Напишите несколько предложений.</p>' +
          d.reflection.map(function (q, i) {
            return '<label for="rf' + i + '">' + (i + 1) + '. ' + fmt(q) + '</label><textarea id="rf' + i + '" data-reflect="' + i +
              '" data-id="' + id + '" placeholder="Ваш ответ…">' + esc(saved[i] || '') + '</textarea>';
          }).join('') + '<p class="saved-note" id="rf-note">Ответы сохраняются автоматически на этом устройстве.</p></section>';
      }

      if (d.summary && d.summary.length) {
        h += '<div class="box summary"><h2>Итоги</h2><ul>' + d.summary.map(function (s) { return '<li>' + fmt(s) + '</li>'; }).join('') + '</ul></div>';
      }
      if (d.reading && d.reading.length) {
        h += '<section class="reading"><h2>Что почитать</h2><ul>' + d.reading.map(function (r) {
          return '<li><b>' + esc(r.author) + '</b>' + (r.year ? ' (' + esc(r.year) + ')' : '') + '. <em>' + esc(r.title) + '</em>.' +
            (r.note ? ' <span class="muted">' + fmt(r.note) + '</span>' : '') + '</li>';
        }).join('') + '</ul></section>';
      }
      if (d.sources && d.sources.length) {
        h += '<section class="reading sources"><h2>Источники урока</h2><ul>' + d.sources.map(function (s) {
          return '<li class="small">' + (s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.label) + '</a>' : esc(s.label)) + '</li>';
        }).join('') + '</ul></section>';
      }

      h += '<div class="complete-bar" id="complete-bar"></div>' + pager(id) + '</article>';
      render(h, c.color);
      drawVisuals(d);
      startQuiz(id, L.courseId, d.quiz || [], 'lesson');
      drawComplete(id);
      if (savedScroll) setTimeout(function () { window.scrollTo(0, savedScroll); }, 60);
      window.onscroll = function () {
        clearTimeout(scrollTimer);
        scrollTimer = setTimeout(function () {
          if (S.last && S.last.lesson === id) { S.last.scroll = window.pageYOffset || 0; save(); }
        }, 700);
      };
    }, showError);
  }
  function drawVisuals(d) {
    if (!window.AcademyVisuals) return;
    var slots = document.querySelectorAll('[data-vz-slot]'), i, sec;
    for (i = 0; i < slots.length; i++) {
      sec = (d.sections || [])[+slots[i].getAttribute('data-vz-slot')];
      if (sec && sec.visual) window.AcademyVisuals.render(slots[i], sec.visual);
    }
  }
  function drawComplete(id) {
    var bar = document.getElementById('complete-bar'); if (!bar) return;
    if (S.completed[id]) {
      bar.innerHTML = '<p class="done-note">&#10003; Урок пройден ' + dateStr(S.completed[id]) + '</p>' +
        '<button class="btn" data-action="uncomplete" data-id="' + id + '">Отметить как непройденный</button>';
    } else {
      bar.innerHTML = '<button class="btn btn-primary btn-block" data-action="complete" data-id="' + id + '">Урок пройден</button>';
    }
  }
  function pager(id) {
    var L = LESSONS[id], ids = ORDER[L.courseId], i = L.index, h = '<nav class="pager">';
    if (i > 0) { var p = LESSONS[ids[i - 1]]; h += p.meta.file ? '<a class="prev" href="#/l/' + ids[i - 1] + '"><small>&larr; Предыдущий</small>' + esc(p.meta.title) + '</a>' : '<span class="prev"><small>&larr; Предыдущий (скоро)</small>' + esc(p.meta.title) + '</span>'; }
    if (i < ids.length - 1) { var n = LESSONS[ids[i + 1]]; h += n.meta.file ? '<a class="next" href="#/l/' + ids[i + 1] + '"><small>Следующий &rarr;</small>' + esc(n.meta.title) + '</a>' : '<span class="next"><small>Следующий (скоро)</small>' + esc(n.meta.title) + '</span>'; }
    return h + '</nav>';
  }

  /* ---------------- квизы и тесты ---------------- */
  // 'lesson': ответ сразу с объяснением. 'test': выбрать всё, затем отправить.
  function startQuiz(id, courseId, questions, mode, extra) {
    quiz = { id: id, courseId: courseId, questions: questions, mode: mode, answers: [], extra: extra || {} };
    drawQuiz();
  }
  function qid(i) { var q = quiz.questions[i]; return q._qid ? q._qid : quiz.id + '#' + i; }
  function stripCorrect(s) { return String(s || '').replace(/^(Correct|Верно|Правильно)[.!]\s*/, ''); }
  function drawQuiz() {
    var box = document.getElementById('quiz-box'); if (!box || !quiz) return;
    var graded = quiz.mode === 'lesson' || quiz.submitted;
    var h = '';
    quiz.questions.forEach(function (q, i) {
      var a = quiz.answers[i], answered = a != null;
      h += '<div class="q"><p class="q-text"><span class="q-num">' + (i + 1) + '</span>' + fmt(q.q) + '</p>';
      q.options.forEach(function (o, oi) {
        var cls = 'opt';
        if (graded && answered) {
          cls += ' locked';
          if (oi === q.answer) cls += ' correct';
          else if (oi === a) cls += ' wrong';
        } else if (answered && oi === a) cls += ' picked';
        h += '<button class="' + cls + '" data-action="answer" data-qi="' + i + '" data-oi="' + oi + '">' + fmt(o.text) + '</button>';
      });
      if (graded && answered) {
        var ok = a === q.answer;
        h += '<div class="q-feedback"><p class="' + (ok ? 'fb-good' : 'fb-bad') + '">' + (ok ? 'Верно.' : 'Не совсем.') + '</p>' +
          '<p>' + fmt(ok ? stripCorrect(q.options[a].why) : (q.options[a].why || '')) + '</p>' +
          (ok ? '' : '<p><b>Правильный ответ:</b> ' + fmt(q.options[q.answer].text) + ' &mdash; ' + fmt(stripCorrect(q.options[q.answer].why)) + '</p>') +
          (q._from ? '<p class="muted small">Из урока: ' + esc(q._from) + '</p>' : '') + '</div>';
      }
      h += '</div>';
    });
    var n = countAnswered(), total = quiz.questions.length;
    if (quiz.mode === 'test' && !quiz.submitted) {
      h += '<button class="btn btn-primary btn-block" data-action="submit-test"' + (n < total ? ' disabled' : '') + '>' +
        (n < total ? 'Ответьте на все вопросы (' + n + '/' + total + ')' : 'Завершить тест') + '</button>';
    }
    if (graded && n === total && total) {
      var sc = score();
      h += '<div class="result"><p class="eyebrow">Ваш результат</p><strong>' + sc + ' / ' + total + '</strong> &nbsp;' +
        '<span class="muted">' + pct(sc, total) + '%</span>' +
        '<p class="muted small" style="margin:6px 0 0">' + (sc === total ? 'Отлично — все ответы верны.' : 'Вопросы с ошибками добавлены в «Повтор».') + '</p>' +
        '<div class="btn-row"><button class="btn" data-action="retry">Пройти ещё раз</button></div></div>';
    }
    if (quiz.extra.daily && quiz.submitted) h += '<div class="btn-row"><a class="btn btn-primary" href="#/d/archive">Открыть архив</a><a class="btn" href="#/d/' + quiz.extra.daily + '">Вернуться к уроку</a></div>';
    if (quiz.extra.placement && quiz.submitted) h = placementReport() + h;
    box.innerHTML = h;
  }
  function countAnswered() { var n = 0; for (var i = 0; i < quiz.questions.length; i++) if (quiz.answers[i] != null) n++; return n; }
  function score() { var s = 0; quiz.questions.forEach(function (q, i) { if (quiz.answers[i] === q.answer) s++; }); return s; }
  function onAnswer(qi, oi) {
    if (!quiz) return;
    var q = quiz.questions[qi];
    if (quiz.mode === 'lesson') {
      if (quiz.answers[qi] != null) return;
      quiz.answers[qi] = oi;
      if (oi !== q.answer) addReview(qid(qi), q, quiz.courseId, q._lesson || quiz.id);
      if (countAnswered() === quiz.questions.length) finishQuiz();
      else save();
    } else {
      if (quiz.submitted) return;
      quiz.answers[qi] = oi;
    }
    drawQuiz();
  }
  function finishQuiz() {
    var sc = score(), total = quiz.questions.length;
    if (quiz.mode === 'lesson') {
      S.quiz[quiz.id] = { score: sc, total: total, date: Date.now() };
      S.scores.push({ type: 'lesson', course: quiz.courseId, id: quiz.id, title: LESSONS[quiz.id].meta.title, score: sc, total: total, date: Date.now() });
    } else {
      quiz.questions.forEach(function (q, i) { if (quiz.answers[i] !== q.answer) addReview(qid(i), q, quiz.courseId, q._lesson || null); });
      S.scores.push({ type: 'test', course: quiz.courseId, id: quiz.extra.moduleId, title: quiz.extra.title, score: sc, total: total, date: Date.now() });
      if (quiz.extra.daily) { S.completed[quiz.extra.daily] = Date.now(); delete S.daily[quiz.extra.daily]; }
      if (quiz.extra.placement) S.placement[quiz.courseId] = { score: sc, total: total, date: Date.now(), areas: placementAreas() };
    }
    save();
  }
  function copyQ(q) { return { q: q.q, options: q.options, answer: q.answer, area: q.area, level: q.level }; }

  function renderTest(courseId, moduleId) {
    var c = COURSES[courseId], m = MODULES[courseId + '/' + moduleId];
    var title = 'Итоговый тест: ' + m.title;
    render('<div class="loading">Готовим тест…</div>', c.color);
    var getQuestions;
    if (m.test) {
      getQuestions = getJSON('data/' + courseId + '/' + m.test).then(function (t) {
        return (t.questions || []).map(function (q, i) { var x = copyQ(q); x._qid = courseId + '/' + moduleId + '#t' + i; return x; });
      });
    } else {
      var ids = m.lessons.filter(function (l) { return !!l.file; }).map(function (l) { return l.id; });
      getQuestions = Promise.all(ids.map(loadLesson)).then(function (list) {
        var pool = [];
        list.forEach(function (d, li) {
          (d.quiz || []).forEach(function (q, qi) {
            var x = copyQ(q); x._qid = ids[li] + '#' + qi; x._lesson = ids[li]; x._from = d.title; pool.push(x);
          });
        });
        return shuffle(pool).slice(0, 10);
      });
    }
    getQuestions.then(function (qs) {
      var h = crumbs([['Главная', '#/'], [c.title, '#/c/' + courseId], ['Итоговый тест']]);
      h += '<header class="page-head"><p class="eyebrow">Итоговый тест по дисциплине</p><h1>' + esc(m.title) + '</h1>' +
        '<p class="lead">Ответьте на все вопросы и нажмите «Завершить тест», чтобы увидеть результат и объяснения.</p>' +
        (!m.test && qs.length < 10 ? '<p class="muted small">Дисциплина ещё пишется, поэтому сейчас в тесте ' + nWord(qs.length, 'вопрос', 'вопроса', 'вопросов') +
          ' из уже готовых уроков. Когда уроков станет больше, тест вырастет до 10 вопросов.</p>' : '') + '</header>';
      if (!qs.length) { render(h + '<p class="empty">Вопросов пока нет.</p>', c.color); return; }
      render(h + '<div id="quiz-box"></div>', c.color);
      startQuiz(courseId + '/' + moduleId, courseId, qs, 'test', { moduleId: moduleId, title: title });
    }, showError);
  }

  /* ---------------- урок дня ---------------- */
  // Список: data/daily/index.json. Уроки: data/daily/lessons/day-NNN.json. План тем: data/daily/plan.json.
  function loadDailyIndex() {
    return getJSON('data/daily/index.json').then(function (d) {
      DAILY.lessons = d.lessons || []; DAILY.byId = {};
      DAILY.lessons.forEach(function (l, i) { l.n = i + 1; DAILY.byId[l.id] = l; });
    }, function () { DAILY.lessons = []; DAILY.byId = {}; });   // без «Урока дня» остальное приложение работает
  }
  function loadDaily(id) { return getJSON('data/daily/' + DAILY.byId[id].file); }
  function dayLabel(iso) {
    var p = iso.split('-'), t = new Date(+p[0], +p[1] - 1, +p[2]).getTime();
    return t === today() ? 'Сегодня' : dateStr(t);
  }
  function dailyAttempts(id) { return S.scores.filter(function (s) { return s.course === 'daily' && s.id === id; }); }
  function bestOf(list) {
    var b = null; list.forEach(function (s) { if (!b || pct(s.score, s.total) > pct(b.score, b.total)) b = s; }); return b;
  }
  function dailyCard(l, label) {
    var best = bestOf(dailyAttempts(l.id));
    return '<a class="card continue-card" style="--accent:' + DAILY_COURSE.color + '" href="#/d/' + l.id + '">' +
      '<p class="eyebrow">' + label + '</p><h3>' + esc(l.title) + '</h3><p class="muted small" style="margin:0">' + esc(l.area) + ' &middot; ' +
      (best ? '&#10003; лучший результат ' + best.score + '/' + best.total : nWord(l.minutes, 'минута', 'минуты', 'минут') + ' + короткий тест') + '</p></a>';
  }
  function dailyHomeCard() {
    if (!DAILY.lessons.length) return '';
    var l = DAILY.lessons[DAILY.lessons.length - 1];
    return dailyCard(l, 'Урок дня &middot; ' + dayLabel(l.date)) +
      '<p class="btn-row daily-links"><a class="btn" href="#/d">Все уроки дня</a><a class="btn" href="#/d/archive">Архив оценок</a></p>';
  }
  function dailyHead(title, lead) {
    return '<header class="page-head"><p class="eyebrow">Урок дня</p><h1>' + title + '</h1><p class="lead">' + lead + '</p></header>';
  }
  function renderDaily() {
    var ls = DAILY.lessons.slice().reverse(), h = crumbs([['Главная', '#/'], ['Урок дня']]) +
      dailyHead('Одна идея в день', 'Машинное обучение и данные простыми словами. Пропустили день — ничего страшного: урок вас подождёт.');
    if (!ls.length) { render(h + '<p class="empty">Первый урок скоро появится.</p>', DAILY_COURSE.color); return; }
    h += dailyCard(ls[0], dayLabel(ls[0].date));
    var missed = ls.slice(1).filter(function (l) { return !S.completed[l.id]; }), done = ls.slice(1).filter(function (l) { return S.completed[l.id]; });
    if (missed.length) h += '<h2 class="section-title">Ещё не пройдены</h2>' + missed.map(function (l) { return dailyCard(l, dayLabel(l.date)); }).join('');
    if (done.length) h += '<h2 class="section-title">Пройдены</h2>' + done.map(function (l) { return dailyCard(l, dayLabel(l.date)); }).join('');
    h += '<p class="btn-row"><a class="btn" href="#/d/archive">Архив оценок</a></p><div id="d-plan"></div>';
    render(h, DAILY_COURSE.color);
    getJSON('data/daily/plan.json').then(function (p) {
      var box = document.getElementById('d-plan'); if (!box) return;
      var next = (p.topics || []).filter(function (t) { return !t.lesson; }).slice(0, 5);
      if (next.length) box.innerHTML = '<div class="box"><h2>Что дальше</h2><ul>' + next.map(function (t) { return '<li>' + esc(t.title) + '</li>'; }).join('') +
        '</ul><p class="muted small" style="margin:10px 0 0">Каждый седьмой урок — свежая тема из интернета.</p></div>';
    }, function () {});
  }
  function renderDailyLesson(id) {
    var l = DAILY.byId[id];
    if (!cache['data/daily/' + l.file]) render('<div class="loading">Загружаем урок…</div>', DAILY_COURSE.color);
    loadDaily(id).then(function (d) {
      if (location.hash.replace(/^#\/?/, '') !== 'd/' + id) return;
      var total = d.steps.length + 3, step = Math.max(0, Math.min(S.daily[id] || 0, total - 1)), vis = null;
      var h = crumbs([['Главная', '#/'], ['Урок дня', '#/d'], ['Урок ' + l.n]]) +
        '<div class="progress"><span style="width:' + pct(step + 1, total) + '%"></span></div><p class="muted small">Шаг ' + (step + 1) + ' из ' + total + '</p><article class="lesson daily">';
      if (step === 0) {
        h += '<p class="eyebrow">' + dayLabel(d.date) + ' &middot; ' + esc(d.area) + '</p><h1>' + esc(d.title) + '</h1><p>' + fmt(d.why) + '</p>' +
          '<div class="box objectives"><p style="margin:0"><b>После урока вы сможете</b> ' + fmt(d.goal) + '.</p></div>' +
          '<p class="muted small">Около ' + nWord(d.minutes, 'минуты', 'минут', 'минут') + '. Можно остановиться в любой момент: место сохранится.</p>';
      } else if (step <= d.steps.length) {
        var s = d.steps[step - 1];
        h += '<h1>' + esc(s.heading) + '</h1>' + s.paragraphs.map(function (p) { return '<p>' + fmt(p) + '</p>'; }).join('');
        if (s.visual) { vis = s.visual; h += '<figure class="vz-slot" id="d-visual"></figure>'; }
        if (s.think) h += '<details class="box think"><summary>' + fmt(s.think.q) + '</summary><p>' + fmt(s.think.a) + '</p></details>';
      } else if (step === d.steps.length + 1) {
        h += '<p class="eyebrow">Пример</p><h1>' + esc(d.example.title) + '</h1>' + d.example.paragraphs.map(function (p) { return '<p>' + fmt(p) + '</p>'; }).join('');
      } else {
        h += '<h1>Запомнить</h1><div class="box summary"><ul>' + d.remember.map(function (x) { return '<li>' + fmt(x) + '</li>'; }).join('') + '</ul></div>' +
          '<div class="box terms"><h2>Слова урока</h2><dl>' + d.terms.map(function (t) {
            return '<div class="term"><dt>' + esc(t.term) + ' <span class="ru">&middot; ' + esc(t.en) + '</span></dt><dd>' + fmt(t.definition) + '</dd></div>'; }).join('') + '</dl></div>' +
          '<section class="reading sources"><h2>Источники</h2><ul>' + d.sources.map(function (x) {
            return '<li class="small"><a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.label) + '</a></li>'; }).join('') + '</ul></section>';
      }
      h += '</article><div class="complete-bar">' + (step === total - 1
        ? '<a class="btn btn-primary btn-block" href="#/d/' + id + '/test">Пройти тест: ' + nWord(d.test.length, 'вопрос', 'вопроса', 'вопросов') + '</a>'
        : '<button class="btn btn-primary btn-block" data-action="d-step" data-id="' + id + '" data-step="' + (step + 1) + '">Дальше</button>') +
        (step ? '<button class="btn btn-block d-back" data-action="d-step" data-id="' + id + '" data-step="' + (step - 1) + '">Назад</button>' : '') + '</div>';
      render(h, DAILY_COURSE.color);
      if (vis && window.AcademyVisuals) window.AcademyVisuals.render(document.getElementById('d-visual'), vis);
    }, showError);
  }
  function renderDailyTest(id) {
    var l = DAILY.byId[id];
    render('<div class="loading">Готовим тест…</div>', DAILY_COURSE.color);
    loadDaily(id).then(function (d) {
      if (location.hash.replace(/^#\/?/, '') !== 'd/' + id + '/test') return;
      var qs = d.test.map(function (q, i) { var x = copyQ(q); x._qid = 'daily/' + id + '#' + i; x._lesson = id; return x; });
      render(crumbs([['Главная', '#/'], ['Урок дня', '#/d'], ['Урок ' + l.n, '#/d/' + id], ['Тест']]) +
        '<header class="page-head"><p class="eyebrow">Итоговый тест урока</p><h1>' + esc(d.title) + '</h1>' +
        '<p class="lead">Времени сколько угодно, пройти можно ещё раз. Результат сохранится в архиве.</p></header><div id="quiz-box"></div>', DAILY_COURSE.color);
      startQuiz('daily/' + id, 'daily', qs, 'test', { moduleId: id, title: d.title, daily: id });
    }, showError);
  }
  function renderDailyArchive() {
    var all = S.scores.filter(function (s) { return s.course === 'daily'; }), done = 0, sum = 0;
    var rows = DAILY.lessons.slice().reverse().map(function (l) {
      var at = dailyAttempts(l.id), best = bestOf(at);
      if (!best) return '';
      done++; sum += pct(best.score, best.total);
      return '<div class="list-item score-row"><span class="pct">' + pct(best.score, best.total) + '%</span><a href="#/d/' + l.id + '"><b>' + esc(l.title) + '</b></a>' +
        '<p class="snippet">Урок ' + l.n + ' &middot; ' + esc(l.area) + '</p>' + at.slice().reverse().map(function (s) {
          return '<p class="snippet">' + dateStr(s.date) + ': ' + s.score + ' из ' + s.total + '</p>'; }).join('') + '</div>';
    }).join('');
    render(crumbs([['Главная', '#/'], ['Урок дня', '#/d'], ['Архив']]) + dailyHead('Архив оценок', done
      ? 'Пройдено ' + done + ' из ' + nWord(DAILY.lessons.length, 'урока', 'уроков', 'уроков') + ' &middot; средний лучший результат ' + Math.round(sum / done) + '% &middot; ' + nWord(all.length, 'попытка', 'попытки', 'попыток')
      : 'Здесь появится результат каждого теста.') + (rows || '<p class="empty">Пройдите первый тест, и оценка сохранится здесь.</p><a class="btn btn-primary" href="#/d">К урокам</a>'), DAILY_COURSE.color);
  }



  /* ---------------- входной тест ---------------- */
  function placementAreas() {
    var areas = {};
    quiz.questions.forEach(function (q, i) {
      var k = q.area || 'Общее';
      if (!areas[k]) areas[k] = { ok: 0, n: 0 };
      areas[k].n++; if (quiz.answers[i] === q.answer) areas[k].ok++;
    });
    return areas;
  }
  function placementReport() {
    var areas = placementAreas(), lv = { 1: [0, 0], 2: [0, 0], 3: [0, 0] };
    quiz.questions.forEach(function (q, i) { var l = lv[q.level || 1]; l[1]++; if (quiz.answers[i] === q.answer) l[0]++; });
    var p1 = pct(lv[1][0], lv[1][1]), p2 = pct(lv[2][0], lv[2][1]), p3 = pct(lv[3][0], lv[3][1]), rec;
    if (p1 < 60) rec = 'Начните с 1 курса бакалавриата: база пока не закреплена.';
    else if (p2 < 60) rec = 'Базу вы знаете. Повторите 1–2 курс быстро и уделите основное время 2–3 курсу.';
    else if (p3 < 60) rec = 'Сильный уровень бакалавриата. Можно переходить к старшим курсам и магистратуре.';
    else rec = 'Очень высокий уровень. Переходите к магистратуре и курсам PhD.';
    var keys = Object.keys(areas).sort(function (a, b) { return areas[a].ok / areas[a].n - areas[b].ok / areas[b].n; });
    return '<div class="result"><p class="eyebrow">Результат входного теста</p>' +
      '<p style="margin:4px 0">Базовый уровень: <b>' + p1 + '%</b> &middot; продвинутый: <b>' + p2 + '%</b> &middot; магистратура/PhD: <b>' + p3 + '%</b></p>' +
      '<p style="margin:8px 0 0"><b>Рекомендация:</b> ' + rec + '</p></div>' +
      '<div class="box"><h2>По областям</h2><p class="muted small">Сначала самые слабые — с них стоит начать.</p>' +
      keys.map(function (k) { var a = areas[k], v = pct(a.ok, a.n);
        return '<div style="margin:10px 0"><div class="score-row"><span class="pct" style="font-size:1rem">' + a.ok + '/' + a.n + '</span>' + esc(k) + '</div>' +
          '<div class="progress" style="margin-top:4px"><span style="width:' + v + '%;' + (v < 50 ? 'background:var(--bad)' : '') + '"></span></div></div>'; }).join('') + '</div>';
  }
  function renderPlacement(courseId) {
    var c = COURSES[courseId];
    render('<div class="loading">Готовим тест…</div>', c.color);
    getJSON('data/' + courseId + '/tests/placement.json').then(function (t) {
      var qs = (t.questions || []).map(function (q, i) { var x = copyQ(q); x._qid = courseId + '/placement#' + i; return x; });
      var last = S.placement[courseId];
      var h = crumbs([['Главная', '#/'], [c.title, '#/c/' + courseId], ['Входной тест']]) +
        '<header class="page-head"><p class="eyebrow">' + esc(c.code) + ' &middot; ' + nWord(qs.length, 'вопрос', 'вопроса', 'вопросов') + '</p><h1>' + esc(t.title || 'Входной тест') + '</h1>' +
        '<p class="lead">' + esc(t.intro || '') + '</p><p class="muted small">Ответьте на все вопросы, затем нажмите «Завершить тест». Если не знаете ответа — выберите наиболее вероятный, так результат будет честнее.' +
        (last ? ' Прошлый результат: ' + pct(last.score, last.total) + '% (' + dateStr(last.date) + ').' : '') + '</p></header>';
      render(h + '<div id="quiz-box"></div>', c.color);
      startQuiz(courseId + '/placement', courseId, qs, 'test', { moduleId: 'placement', title: t.title || 'Входной тест', placement: true });
    }, function () {
      render(crumbs([['Главная', '#/'], [c.title, '#/c/' + courseId], ['Входной тест']]) + '<p class="empty">Входной тест для этого предмета скоро появится.</p>', c.color);
    });
  }

  /* ---------------- повтор ---------------- */
  function renderReview() {
    reviewSession = { items: shuffle(dueItems()), i: 0, right: 0, answered: null };
    drawReview();
  }
  function drawReview() {
    var rs = reviewSession, h = '<header class="page-head"><p class="eyebrow">Интервальное повторение</p><h1>Повтор</h1>' +
      '<p class="lead">Вопросы с ошибками возвращаются через 1 день, потом через 3 дня, потом через 7 дней. Ответьте верно три раза — и вопрос усвоен.</p></header>';
    var total = reviewCount();
    if (!rs.items.length) {
      h += '<div class="card"><h3>Сегодня повторять нечего</h3><p class="muted" style="margin:0">' +
        (total ? 'В расписании на следующие дни: ' + nWord(total, 'вопрос', 'вопроса', 'вопросов') + '.' :
          'Когда вы ошибётесь в квизе, вопрос появится здесь.') + '</p></div>';
      render(h); return;
    }
    if (rs.i >= rs.items.length) {
      h += '<div class="result"><p class="eyebrow">На сегодня всё</p><strong>' + rs.right + ' / ' + rs.items.length + '</strong> верно' +
        '<p class="muted small" style="margin:6px 0 0">В расписании повторения: ' + nWord(reviewCount(), 'вопрос', 'вопроса', 'вопросов') + '.</p></div>' +
        '<a class="btn" href="#/">На главную</a>';
      render(h); return;
    }
    var key = rs.items[rs.i], it = S.review[key], q = it.q, c = it.course === 'daily' ? DAILY_COURSE : COURSES[it.course];
    h += '<p class="muted small">Вопрос ' + (rs.i + 1) + ' из ' + rs.items.length + (c ? ' &middot; ' + esc(c.title) : '') + '</p>';
    h += '<div class="q" style="--accent:' + (c ? c.color : '') + '"><p class="q-text">' + fmt(q.q) + '</p>';
    q.options.forEach(function (o, oi) {
      var cls = 'opt';
      if (rs.answered != null) { cls += ' locked'; if (oi === q.answer) cls += ' correct'; else if (oi === rs.answered) cls += ' wrong'; }
      h += '<button class="' + cls + '" data-action="review-answer" data-oi="' + oi + '">' + fmt(o.text) + '</button>';
    });
    if (rs.answered != null) {
      var ok = rs.answered === q.answer;
      h += '<div class="q-feedback"><p class="' + (ok ? 'fb-good' : 'fb-bad') + '">' + (ok ? 'Верно.' : 'Не совсем.') + '</p>' +
        '<p>' + fmt(stripCorrect(q.options[q.answer].why)) + '</p>' +
        (it.lesson && LESSONS[it.lesson] ? '<p><a href="#/l/' + it.lesson + '">Открыть урок: ' + esc(LESSONS[it.lesson].meta.title) + '</a></p>' : '') +
        (it.lesson && DAILY.byId[it.lesson] ? '<p><a href="#/d/' + it.lesson + '">Открыть урок дня: ' + esc(DAILY.byId[it.lesson].title) + '</a></p>' : '') + '</div>';
    }
    h += '</div>';
    if (rs.answered != null) h += '<button class="btn btn-primary btn-block" data-action="review-next">Дальше</button>';
    render(h);
  }
  function onReviewAnswer(oi) {
    var rs = reviewSession; if (!rs || rs.answered != null) return;
    var key = rs.items[rs.i], it = S.review[key];
    rs.answered = oi;
    if (oi === it.q.answer) {
      rs.right++; it.stage++;
      if (it.stage >= REVIEW_STEPS.length) delete S.review[key];
      else it.due = today() + REVIEW_STEPS[it.stage] * DAY;
    } else { it.stage = 0; it.due = today() + REVIEW_STEPS[0] * DAY; }
    save();
    var y = window.pageYOffset; drawReview(); window.scrollTo(0, y);
  }

  /* ---------------- глоссарий ---------------- */
  function renderGlossary(courseId) {
    var c = COURSES[courseId];
    render('<div class="loading">Загружаем глоссарий…</div>', c.color);
    loadCourseLessons(courseId).then(function (list) {
      var terms = [];
      list.forEach(function (x) { (x.data.keyTerms || []).forEach(function (t) { terms.push({ t: t, id: x.id, title: x.data.title }); }); });
      terms.sort(function (a, b) { return a.t.term.toLowerCase().localeCompare(b.t.term.toLowerCase(), 'ru'); });
      var h = crumbs([['Главная', '#/'], [c.title, '#/c/' + courseId], ['Глоссарий']]);
      h += '<header class="page-head"><p class="eyebrow">' + esc(c.code) + '</p><h1>Глоссарий</h1><p class="lead">' +
        nWord(terms.length, 'термин', 'термина', 'терминов') + ' из уже написанных уроков, с оригинальными названиями.</p></header>' +
        '<input type="search" id="g-filter" placeholder="Найти термин…" autocomplete="off"><div id="g-list">';
      var letter = '';
      terms.forEach(function (x) {
        var L0 = x.t.term.charAt(0).toUpperCase(), second = x.t.en || x.t.ru || '';
        if (L0 !== letter) { letter = L0; h += '<h3 class="letter">' + esc(L0) + '</h3>'; }
        h += '<div class="g-term" data-text="' + esc((x.t.term + ' ' + second + ' ' + plain(x.t.definition)).toLowerCase()) + '">' +
          '<b>' + esc(x.t.term) + '</b>' + (second ? ' <span class="ru">&middot; ' + esc(second) + '</span>' : '') + '<p>' + fmt(x.t.definition) + '</p>' +
          '<a href="#/l/' + x.id + '">' + esc(x.title) + '</a></div>';
      });
      h += '</div>';
      if (!terms.length) h += '<p class="empty">Терминов пока нет.</p>';
      render(h, c.color);
    }, showError);
  }
  function filterGlossary(q) {
    q = q.toLowerCase();
    var items = document.querySelectorAll('#g-list .g-term');
    for (var i = 0; i < items.length; i++) items[i].style.display = items[i].getAttribute('data-text').indexOf(q) >= 0 ? '' : 'none';
    var letters = document.querySelectorAll('#g-list .letter');
    for (var j = 0; j < letters.length; j++) {
      var el = letters[j].nextElementSibling, any = false;
      while (el && el.className !== 'letter') { if (el.style.display !== 'none') any = true; el = el.nextElementSibling; }
      letters[j].style.display = any ? '' : 'none';
    }
  }

  /* ---------------- поиск ---------------- */
  var searchDocs = null;
  function buildSearchIndex() {
    if (searchDocs) return Promise.resolve(searchDocs);
    return Promise.all(COURSE_IDS.map(loadCourseLessons)).then(function (all) {
      searchDocs = [];
      all.forEach(function (list, ci) {
        list.forEach(function (x) {
          var d = x.data, parts = [d.title];
          (d.objectives || []).forEach(function (o) { parts.push(o); });
          (d.sections || []).forEach(function (s) { parts.push(s.heading); s.paragraphs.forEach(function (p) { parts.push(p); }); });
          (d.keyTerms || []).forEach(function (t) { parts.push(t.term + ' (' + (t.en || t.ru || '') + '): ' + t.definition); });
          if (d.caseStudy) { parts.push(d.caseStudy.title); d.caseStudy.paragraphs.forEach(function (p) { parts.push(p); }); }
          (d.summary || []).forEach(function (s) { parts.push(s); });
          searchDocs.push({ id: x.id, course: COURSE_IDS[ci], title: d.title, text: plain(parts.join(' • ')) });
        });
      });
      return Promise.all(DAILY.lessons.map(function (l) { return loadDaily(l.id).then(null, function () { return null; }); }));
    }).then(function (days) {
      days.forEach(function (d) {
        if (!d) return;
        var parts = [d.title, d.why];
        d.steps.forEach(function (s) { parts.push(s.heading); parts = parts.concat(s.paragraphs); });
        d.terms.forEach(function (t) { parts.push(t.term + ' (' + t.en + '): ' + t.definition); });
        searchDocs.push({ id: d.id, course: 'daily', title: d.title, text: plain(parts.concat(d.remember).join(' • ')) });
      });
      return searchDocs;
    });
  }
  function renderSearch(q) {
    render('<header class="page-head"><p class="eyebrow">Все предметы</p><h1>Поиск</h1></header>' +
      '<input type="search" id="search-input" placeholder="Уроки, термины, учёные…" autocomplete="off" value="' + esc(q) + '">' +
      '<div id="search-results" style="margin-top:12px"></div>');
    var inp = document.getElementById('search-input');
    if (!q) setTimeout(function () { try { inp.focus(); } catch (e) {} }, 50);
    doSearch(q);
  }
  function doSearch(q) {
    var out = document.getElementById('search-results'); if (!out) return;
    q = (q || '').replace(/^\s+|\s+$/g, '');
    if (q.length < 2) { out.innerHTML = '<p class="muted small">Введите хотя бы 2 буквы. Поиск идёт по тексту уроков, терминам, кейсам и итогам.</p>'; return; }
    out.innerHTML = '<p class="muted small">Ищем…</p>';
    buildSearchIndex().then(function (docs) {
      var words = q.toLowerCase().split(/\s+/), res = [];
      docs.forEach(function (d) {
        var low = d.text.toLowerCase(), ok = true, sc = 0;
        for (var i = 0; i < words.length; i++) {
          if (low.indexOf(words[i]) < 0) { ok = false; break; }
          sc += (d.title.toLowerCase().indexOf(words[i]) >= 0 ? 10 : 0) + low.split(words[i]).length;
        }
        if (ok) res.push({ d: d, s: sc, pos: low.indexOf(words[0]) });
      });
      res.sort(function (a, b) { return b.s - a.s; });
      if (!res.length) { out.innerHTML = '<p class="empty">По запросу «' + esc(q) + '» ничего не найдено.</p>'; return; }
      out.innerHTML = '<p class="muted small">Найдено: ' + res.length + '</p>' + res.slice(0, 40).map(function (r) {
        var c = r.d.course === 'daily' ? DAILY_COURSE : COURSES[r.d.course], start = Math.max(0, r.pos - 70), snip = r.d.text.substr(start, 180);
        var html = esc((start ? '…' : '') + snip + '…');
        words.forEach(function (w) { if (w.length > 1) html = html.replace(new RegExp('(' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'), '<mark>$1</mark>'); });
        return '<a class="list-item" href="#/' + (r.d.course === 'daily' ? 'd/' : 'l/') + r.d.id + '"><span class="dot" style="background:' + c.color + '"></span><b>' + esc(r.d.title) +
          '</b> <span class="tag">' + esc(c.title) + '</span><p class="snippet">' + html + '</p></a>';
      }).join('');
    }, function (e) { out.innerHTML = '<div class="error">' + esc(e.message) + '</div>'; });
  }

  /* ---------------- закладки, оценки ---------------- */
  function renderSaved() {
    var ids = [];
    for (var k in S.bookmarks) if (S.bookmarks.hasOwnProperty(k) && LESSONS[k]) ids.push(k);
    var h = '<header class="page-head"><p class="eyebrow">Закладки</p><h1>Сохранённые уроки</h1></header>';
    if (!ids.length) h += '<p class="empty">Нажмите &#9734; «В закладки» в любом уроке, чтобы он появился здесь.</p>';
    ids.sort(function (a, b) { return S.bookmarks[b] - S.bookmarks[a]; });
    h += ids.map(function (id) {
      var L = LESSONS[id], c = COURSES[L.courseId];
      return '<a class="list-item" href="#/l/' + id + '"><span class="dot" style="background:' + c.color + '"></span><b>' + esc(L.meta.title) +
        '</b><p class="snippet">' + esc(c.title) + ' &middot; ' + esc(L.module.title) + '</p></a>';
    }).join('');
    render(h);
  }
  function renderScores(courseId) {
    var c = courseId ? COURSES[courseId] : null;
    var list = S.scores.filter(function (s) { return !c || s.course === courseId; }).slice().reverse();
    var h = (c ? crumbs([['Главная', '#/'], [c.title, '#/c/' + courseId], ['Оценки']]) : '') +
      '<header class="page-head"><p class="eyebrow">' + (c ? esc(c.code) : 'Все предметы') + '</p><h1>История оценок</h1>';
    if (list.length) {
      var sum = 0, tot = 0, tests = 0;
      list.forEach(function (s) { sum += s.score; tot += s.total; if (s.type === 'test') tests++; });
      h += '<p class="lead">' + nWord(list.length, 'попытка', 'попытки', 'попыток') + ' &middot; в среднем ' + pct(sum, tot) + '% &middot; итоговых тестов: ' + tests + '</p>';
    }
    h += '</header>';
    if (!list.length) h += '<p class="empty">Пройдите квиз в уроке или итоговый тест, и результаты появятся здесь.</p>';
    h += list.map(function (s) {
      var cc = s.course === 'daily' ? DAILY_COURSE : COURSES[s.course] || { color: '', title: s.course };
      var title = (s.type === 'lesson' && LESSONS[s.id]) ? LESSONS[s.id].meta.title : s.title;
      return '<div class="list-item score-row"><span class="pct">' + pct(s.score, s.total) + '%</span><span class="dot" style="background:' + cc.color + '"></span><b>' +
        esc(title) + '</b><span class="tag">' + (s.type === 'test' ? 'Итоговый тест' : 'Квиз урока') + '</span><p class="snippet">' +
        s.score + '/' + s.total + ' &middot; ' + esc(cc.title) + ' &middot; ' + dateStr(s.date) + '</p></div>';
    }).join('');
    render(h, c ? c.color : '');
  }

  /* ---------------- настройки ---------------- */
  function seg(name, current, opts) {
    return '<div class="seg">' + opts.map(function (o) {
      return '<button class="' + (o[0] === current ? 'on' : '') + '" data-action="setting" data-name="' + name + '" data-value="' + o[0] + '">' + o[1] + '</button>';
    }).join('') + '</div>';
  }
  function renderSettings() {
    var done = 0; for (var k in S.completed) if (S.completed.hasOwnProperty(k)) done++;
    var h = '<header class="page-head"><p class="eyebrow">Параметры</p><h1>Настройки</h1></header>' +
      '<div class="card"><h3>Оформление</h3>' + seg('theme', S.settings.theme, [['auto', 'Авто'], ['light', 'Светлая'], ['dark', 'Тёмная']]) +
      '<h3 style="margin-top:18px">Размер текста</h3>' + seg('size', S.settings.size, [['s', 'Мелкий'], ['m', 'Средний'], ['l', 'Крупный'], ['xl', 'XL']]) + '</div>' +
      '<div class="card"><h3>Без интернета</h3><p class="muted" id="off-status">Уроки, которые вы открывали, сохраняются сами. Чтобы читать всё без сети, скачайте все готовые уроки сейчас.</p>' +
      '<button class="btn btn-primary" data-action="offline">Скачать для офлайн</button></div>' +
      '<div class="card"><h3>Ваш прогресс</h3><p class="muted">Пройдено уроков: ' + done + ', оценок: ' + S.scores.length + ', вопросов в повторе: ' + reviewCount() +
      '. Прогресс хранится только на этом устройстве, поэтому иногда сохраняйте резервную копию.</p>' +
      '<button class="btn btn-primary" data-action="export">Скачать копию</button><button class="btn" data-action="show-export">Скопировать текстом</button>' +
      '<textarea id="export-box" hidden readonly></textarea></div>' +
      '<div class="card"><h3>Восстановить копию</h3><p class="muted">Выберите файл копии или вставьте её текст и нажмите «Восстановить».</p>' +
      '<input type="file" id="import-file" accept=".json,application/json,text/plain" style="margin-bottom:12px">' +
      '<textarea id="import-box" placeholder="Вставьте текст копии…"></textarea>' +
      '<div class="btn-row"><button class="btn btn-primary" data-action="import">Восстановить</button></div></div>' +
      '<div class="card"><h3>Сброс</h3><p class="muted">Удалить весь прогресс, ответы и оценки на этом устройстве.</p>' +
      '<button class="btn danger" data-action="reset">Сбросить весь прогресс</button></div>' +
      '<p class="muted small">Academy &middot; версия данных ' + VERSION + '</p>';
    render(h);
  }
  function downloadOffline(btn) {
    var st = document.getElementById('off-status');
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) {
      toast('Офлайн-режим включится после перезапуска приложения. Откройте его ещё раз и повторите.'); return;
    }
    if (navigator.onLine === false) { toast('Сейчас нет сети. Повторите, когда будет интернет.'); return; }
    var urls = [], i, k;
    for (i = 0; i < COURSE_IDS.length; i++) {
      var cid = COURSE_IDS[i]; urls.push('data/' + cid + '/course.json');
      for (k = 0; k < ORDER[cid].length; k++) { var L = LESSONS[ORDER[cid][k]]; if (L.meta.file) urls.push('data/' + cid + '/' + L.meta.file); }
    }
    if (window.AcademyLabs) urls = urls.concat(window.AcademyLabs.files);   // движки SQL и Python
    urls.push('data/daily/index.json', 'data/daily/plan.json');
    DAILY.lessons.forEach(function (l) { urls.push('data/daily/' + l.file); });
    var done = 0, failed = 0; btn.disabled = true;
    function step() {
      if (done + failed >= urls.length) {
        btn.disabled = false;
        if (st) st.textContent = failed ? 'Сохранено файлов: ' + done + ', не удалось: ' + failed + '. Повторите позже.' : 'Готово: ' + done + ' файлов доступны без интернета.';
        toast(failed ? 'Скачано не всё' : 'Всё сохранено для офлайн'); return;
      }
      var u = urls[done + failed];
      fetch(u, { cache: 'no-cache' }).then(function (r) { if (r.ok) done++; else failed++; }, function () { failed++; }).then(function () {
        if (st) st.textContent = 'Скачиваем… ' + (done + failed) + ' из ' + urls.length; step();
      });
    }
    step();
  }
  function exportText() { return JSON.stringify({ app: 'academy', version: 1, exported: new Date().toISOString(), progress: S }, null, 1); }
  function importText(txt) {
    var d;
    try { d = JSON.parse(txt); } catch (e) { toast('Это не похоже на копию.'); return; }
    var p = d && d.progress ? d.progress : d;
    if (!p || typeof p !== 'object' || !p.completed) { toast('Это не копия Academy.'); return; }
    S = p; fixState(); migrateLegacy(); save(); applySettings(); toast('Копия восстановлена.'); location.hash = '#/';
  }

  /* ---------------- события ---------------- */
  document.addEventListener('click', function (e) {
    var el = e.target;
    while (el && el !== document && !el.getAttribute('data-action')) el = el.parentNode;
    if (!el || el === document) return;
    var a = el.getAttribute('data-action'), id = el.getAttribute('data-id');
    if (a === 'toggle') {
      var key = el.getAttribute('data-key'), sec = el.parentNode;
      openState[key] = !openState[key];
      sec.className = sec.className.replace(/\s*\bopen\b/g, '') + (openState[key] ? ' open' : '');
    } else if (a === 'bookmark') {
      if (S.bookmarks[id]) { delete S.bookmarks[id]; toast('Убрано из закладок'); } else { S.bookmarks[id] = Date.now(); toast('Добавлено в закладки'); }
      save();
      el.className = 'btn' + (S.bookmarks[id] ? ' on' : '');
      el.innerHTML = S.bookmarks[id] ? '&#9733; В закладках' : '&#9734; В закладки';
    } else if (a === 'answer') {
      onAnswer(+el.getAttribute('data-qi'), +el.getAttribute('data-oi'));
    } else if (a === 'submit-test') {
      if (countAnswered() < quiz.questions.length) return;
      quiz.submitted = true; finishQuiz(); drawQuiz();
      var r = document.querySelector('.result'); if (r) r.scrollIntoView();
    } else if (a === 'retry') {
      quiz.answers = []; quiz.submitted = false;
      if (quiz.mode === 'test') quiz.questions = shuffle(quiz.questions);
      drawQuiz();
      var qb = document.getElementById('quiz-box'); if (qb) qb.scrollIntoView();
    } else if (a === 'complete') {
      S.completed[id] = Date.now(); save(); drawComplete(id); toast('Урок пройден');
    } else if (a === 'uncomplete') {
      delete S.completed[id]; save(); drawComplete(id);
    } else if (a === 'd-step') {
      S.daily[id] = +el.getAttribute('data-step'); save(); renderDailyLesson(id);
    } else if (a === 'review-answer') {
      onReviewAnswer(+el.getAttribute('data-oi'));
    } else if (a === 'review-next') {
      reviewSession.i++; reviewSession.answered = null; drawReview();
    } else if (a === 'setting') {
      S.settings[el.getAttribute('data-name')] = el.getAttribute('data-value'); save(); applySettings(); renderSettings();
    } else if (a === 'export') {
      try {
        var blob = new Blob([exportText()], { type: 'application/json' });
        var url = URL.createObjectURL(blob), link = document.createElement('a');
        link.href = url; link.download = 'academy-backup-' + new Date().toISOString().slice(0, 10) + '.json';
        document.body.appendChild(link); link.click(); document.body.removeChild(link);
        setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      } catch (err) { toast('Скачивание не поддерживается. Используйте «Скопировать текстом».'); }
    } else if (a === 'show-export') {
      var box = document.getElementById('export-box');
      box.hidden = false; box.value = exportText(); box.focus(); box.select();
      try { if (document.execCommand('copy')) toast('Скопировано'); } catch (err2) {}
    } else if (a === 'import') {
      var f = document.getElementById('import-file'), t = document.getElementById('import-box');
      if (f && f.files && f.files[0]) {
        var rd = new FileReader(); rd.onload = function () { importText(rd.result); }; rd.readAsText(f.files[0]);
      } else if (t && t.value) importText(t.value);
      else toast('Сначала выберите файл или вставьте текст копии.');
    } else if (a === 'offline') {
      downloadOffline(el);
    } else if (a === 'reset') {
      if (el.getAttribute('data-sure') !== '1') { el.setAttribute('data-sure', '1'); el.textContent = 'Нажмите ещё раз, чтобы удалить всё'; return; }
      S = defaultState(); save(); applySettings(); toast('Прогресс сброшен.'); renderSettings();
    }
  });
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.getAttribute && t.getAttribute('data-reflect') != null) {
      var id = t.getAttribute('data-id'), i = +t.getAttribute('data-reflect');
      if (!S.reflections[id]) S.reflections[id] = [];
      S.reflections[id][i] = t.value;
      clearTimeout(t._timer);
      t._timer = setTimeout(function () { save(); var n = document.getElementById('rf-note'); if (n) n.textContent = 'Сохранено.'; }, 400);
    } else if (t.id === 'search-input') {
      clearTimeout(searchTimer);
      var v = t.value;
      searchTimer = setTimeout(function () {
        doSearch(v);
        if (history.replaceState) history.replaceState(null, '', '#/search/' + encodeURIComponent(v));
      }, 250);
    } else if (t.id === 'g-filter') {
      filterGlossary(t.value);
    }
  });

  /* ---------------- запуск ---------------- */
  function init() {
    loadState(); applySettings(); updateBadge();
    getJSON('data/courses.json').then(function (list) {
      COURSE_IDS = list.courses || []; COMING = list.comingSoon || [];
      return Promise.all(COURSE_IDS.map(function (id) {
        return getJSON('data/' + id + '/course.json').then(function (c) { indexCourse(id, c); });
      }).concat([loadDailyIndex()]));
    }).then(function () {
      migrateLegacy();
      window.addEventListener('hashchange', route);
      route(); updateBadge();
      var sp = document.getElementById('splash'); if (sp) { sp.className = 'splash hide'; setTimeout(function () { if (sp.parentNode) sp.parentNode.removeChild(sp); }, 400); }
    }, function (e) {
      var sp2 = document.getElementById('splash'); if (sp2) sp2.parentNode.removeChild(sp2);
      showError(e.message + (location.protocol === 'file:' ? ' Откройте сайт через GitHub Pages, а не как файл.' : ''));
    });
  }
  init();
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
