/* Academy — university course platform.
   Plain ES5 for older iOS Safari: no arrow functions, no let/const, no template strings,
   no optional chaining. All course content is read from JSON files in /data. */
(function () {
  'use strict';

  var VERSION = '1';               // bump to make phones download fresh JSON
  var STORE_KEY = 'academy.v1';
  var DAY = 86400000;
  var REVIEW_STEPS = [1, 3, 7];    // days until a wrong question comes back

  var view = document.getElementById('view');
  var COURSES = {}, COURSE_IDS = [], COMING = [];
  var LESSONS = {};                 // lessonId -> { courseId, module, meta, index }
  var ORDER = {};                   // courseId -> [lessonId, ...]
  var MODULES = {};                 // courseId + '/' + moduleId -> module
  var cache = {};
  var S = null;                     // saved progress
  var quiz = null;                  // current quiz/test attempt (in memory)
  var reviewSession = null;
  var openModules = {};
  var scrollTimer = null, searchTimer = null;

  /* ---------------- helpers ---------------- */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  // **bold** and *italic* inside lesson text
  function fmt(s) {
    return esc(s).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>');
  }
  function plain(s) { return String(s == null ? '' : s).replace(/\*/g, ''); }
  function pct(a, b) { return b ? Math.round(a / b * 100) : 0; }
  function today() { var d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function dateStr(t) {
    var d = new Date(t);
    var m = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    return d.getDate() + ' ' + m[d.getMonth()] + ' ' + d.getFullYear();
  }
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
      x.open('GET', url + (url.indexOf('?') < 0 ? '?' : '&') + 'v=' + VERSION, true);
      x.onreadystatechange = function () {
        if (x.readyState !== 4) return;
        if ((x.status >= 200 && x.status < 300) || (x.status === 0 && x.responseText)) {
          try { var d = JSON.parse(x.responseText); cache[url] = d; resolve(d); }
          catch (e) { reject(new Error('The file ' + url + ' has a JSON error.')); }
        } else { reject(new Error('Could not load ' + url + ' (status ' + x.status + ').')); }
      };
      x.send();
    });
  }

  /* ---------------- saved progress ---------------- */
  function defaultState() {
    return { completed: {}, bookmarks: {}, reflections: {}, quiz: {}, scores: [], review: {}, last: null,
             settings: { theme: 'auto', size: 'm' } };
  }
  function loadState() {
    var d = defaultState();
    try { S = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch (e) { S = null; }
    if (!S || typeof S !== 'object') S = d;
    for (var k in d) if (d.hasOwnProperty(k) && !(k in S)) S[k] = d[k];
    if (!S.settings.theme) S.settings.theme = 'auto';
    if (!S.settings.size) S.settings.size = 'm';
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); }
    catch (e) { toast('Could not save progress on this device.'); }
    updateBadge();
  }
  function applySettings() {
    var root = document.documentElement;
    root.setAttribute('data-theme', S.settings.theme);
    root.className = root.className.replace(/\bsize-\w+/g, '') + (S.settings.size !== 'm' ? ' size-' + S.settings.size : '');
  }

  /* ---------------- data ---------------- */
  function indexCourse(id, c) {
    c.id = id; COURSES[id] = c; ORDER[id] = [];
    c.years.forEach(function (y) {
      y.semesters.forEach(function (s) {
        s.modules.forEach(function (m) {
          MODULES[id + '/' + m.id] = m;
          m.lessons.forEach(function (l) {
            LESSONS[l.id] = { courseId: id, module: m, meta: l, index: ORDER[id].length };
            ORDER[id].push(l.id);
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
  function courseStats(courseId) {
    var ids = ORDER[courseId], done = 0, avail = 0;
    ids.forEach(function (id) { if (S.completed[id]) done++; if (LESSONS[id].meta.file) avail++; });
    return { done: done, total: ids.length, avail: avail };
  }
  function moduleStats(m) {
    var done = 0;
    m.lessons.forEach(function (l) { if (S.completed[l.id]) done++; });
    return { done: done, total: m.lessons.length };
  }
  function moduleNumber(m) { return m.number || m.id; }
  function nextLessonFor(courseId) {
    var ids = ORDER[courseId];
    for (var i = 0; i < ids.length; i++) if (LESSONS[ids[i]].meta.file && !S.completed[ids[i]]) return ids[i];
    return null;
  }

  /* ---------------- review (spaced repetition) ---------------- */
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

  /* ---------------- router ---------------- */
  function setTab(page) {
    var map = { '': 'home', c: 'home', l: 'home', t: 'home', g: 'home', scores: 'home', search: 'search', review: 'review', saved: 'saved', settings: 'settings' };
    var tab = map[page] || 'home';
    var links = document.querySelectorAll('#tabbar a');
    for (var i = 0; i < links.length; i++) links[i].className = links[i].getAttribute('data-tab') === tab ? 'active' : '';
  }
  function route() {
    var h = location.hash.replace(/^#\/?/, '');
    var p = h.split('/');
    var page = p[0] || '';
    window.onscroll = null;
    document.getElementById('toast').className = 'toast';
    setTab(page);
    try {
      if (page === '') renderHome();
      else if (page === 'c' && COURSES[p[1]]) renderCourse(p[1]);
      else if (page === 'l' && LESSONS[p[1]]) renderLesson(p[1], p[2] === 'resume');
      else if (page === 't' && MODULES[p[1] + '/' + p[2]]) renderTest(p[1], p[2]);
      else if (page === 'g' && COURSES[p[1]]) renderGlossary(p[1]);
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
    view.style.setProperty('--accent', accent || '');
    if (!accent) view.style.removeProperty('--accent');
    window.scrollTo(0, 0);
  }
  function showError(e) {
    render('<div class="error"><b>Something went wrong.</b><br>' + esc(e && e.message ? e.message : e) +
      '</div><p class="btn-row"><a class="btn" href="#/">Back to home</a></p>');
  }
  function crumbs(parts) {
    return '<div class="crumbs">' + parts.map(function (p) {
      return p[1] ? '<a href="' + p[1] + '">' + esc(p[0]) + '</a>' : esc(p[0]);
    }).join(' &rsaquo; ') + '</div>';
  }

  /* ---------------- home ---------------- */
  function renderHome() {
    var h = '<header class="page-head"><p class="eyebrow">Your university</p><h1>What will you study today?</h1>' +
      '<p class="lead">Choose a course and study it like a real degree.</p></header>';

    if (S.last && LESSONS[S.last.lesson]) {
      var L = LESSONS[S.last.lesson], c = COURSES[L.courseId];
      h += '<a class="card continue-card" style="--accent:' + c.color + '" href="#/l/' + S.last.lesson + '/resume">' +
        '<p class="eyebrow">Continue where you stopped</p><h3>' + esc(L.meta.title) + '</h3>' +
        '<p class="muted small" style="margin:0">' + esc(c.title) + ' &middot; Module ' + esc(moduleNumber(L.module)) + '</p></a>';
    }
    var due = dueItems().length;
    if (due) {
      h += '<a class="card review-card" href="#/review"><p class="eyebrow" style="color:var(--bad)">Review</p>' +
        '<h3>' + due + ' question' + (due > 1 ? 's' : '') + ' to review today</h3>' +
        '<p class="muted small" style="margin:0">Questions you got wrong come back after 1, 3 and 7 days.</p></a>';
    }

    h += '<h2 class="section-title">Courses</h2><div class="course-grid">';
    COURSE_IDS.forEach(function (id) {
      var c = COURSES[id], st = courseStats(id), mods = 0;
      c.years.forEach(function (y) { y.semesters.forEach(function (s) { mods += s.modules.length; }); });
      h += '<a class="card course-card" style="--accent:' + c.color + '" href="#/c/' + id + '">' +
        '<div class="cc-top"><span class="cc-code">' + esc(c.code) + '</span><span class="cc-mark">' + esc(c.mark) + '</span></div>' +
        '<h3>' + esc(c.title) + '</h3><p>' + esc(c.subtitle) + '</p>' +
        '<div class="progress"><span style="width:' + pct(st.done, st.total) + '%"></span></div>' +
        '<p class="cc-meta">' + st.done + ' of ' + st.total + ' lessons done &middot; ' + mods + ' modules</p></a>';
    });
    h += '<div class="card soon-card"><h3>More courses coming soon</h3><div class="chips">' +
      COMING.map(function (t) { return '<span class="chip">' + esc(t) + '</span>'; }).join('') + '</div></div></div>';

    h += '<p class="btn-row"><a class="btn" href="#/scores">Score history</a><a class="btn" href="#/saved">Saved lessons</a></p>';
    render(h);
  }

  /* ---------------- course ---------------- */
  function renderCourse(id) {
    var c = COURSES[id], st = courseStats(id), next = nextLessonFor(id);
    var h = crumbs([['Home', '#/'], [c.title]]);
    h += '<header class="course-hero"><p class="eyebrow">' + esc(c.code) + ' &middot; ' + esc(c.level || 'Undergraduate') + '</p>' +
      '<h1>' + esc(c.title) + '</h1><p class="desc">' + esc(c.description) + '</p>' +
      '<div class="progress"><span style="width:' + pct(st.done, st.total) + '%"></span></div>' +
      '<p class="muted small">' + st.done + ' of ' + st.total + ' lessons done &middot; ' + st.avail + ' written so far</p>' +
      '<div class="btn-row">' +
      (next ? '<a class="btn btn-primary" href="#/l/' + next + '">' + (st.done ? 'Next lesson' : 'Start course') + '</a>' : '') +
      '<a class="btn" href="#/g/' + id + '">Glossary</a><a class="btn" href="#/scores/' + id + '">Scores</a></div></header>';

    var first = true;
    c.years.forEach(function (y) {
      h += '<h2 class="year-title">' + esc(y.title) + '</h2>';
      y.semesters.forEach(function (s) {
        h += '<h3 class="sem-title">' + esc(s.title) + '</h3>';
        s.modules.forEach(function (m) {
          var key = id + '/' + m.id, ms = moduleStats(m);
          if (!(key in openModules)) openModules[key] = first;
          first = false;
          h += '<section class="module' + (openModules[key] ? ' open' : '') + '" data-key="' + key + '">' +
            '<button class="module-head" data-action="toggle-module" data-key="' + key + '">' +
            '<span class="m-num">Module ' + esc(moduleNumber(m)) + '</span><span class="m-title">' + esc(m.title) + '</span>' +
            '<span class="m-prog">' + ms.done + '/' + ms.total + '</span></button>' +
            '<div class="module-body"><p class="m-desc">' + esc(m.description || '') + '</p><ol class="lesson-list">';
          m.lessons.forEach(function (l, i) {
            var done = !!S.completed[l.id], avail = !!l.file;
            var cls = done ? 'done' : (avail ? 'avail' : 'soon');
            var inner = '<span class="l-status">' + (done ? '&#10003;' : (i + 1)) + '</span>' + esc(l.title) +
              (avail ? '' : '<span class="l-tag">Coming soon</span>');
            h += '<li>' + (avail ? '<a class="lesson-row ' + cls + '" href="#/l/' + l.id + '">' + inner + '</a>'
                                 : '<div class="lesson-row soon">' + inner + '</div>') + '</li>';
          });
          var hasAny = m.lessons.some(function (l) { return !!l.file; });
          h += '</ol>' + (hasAny || m.test ? '<a class="btn" href="#/t/' + id + '/' + m.id + '">Module test</a>' : '') + '</div></section>';
        });
      });
    });
    render(h, c.color);
  }

  /* ---------------- lesson ---------------- */
  function renderLesson(id, resume) {
    var L = LESSONS[id], c = COURSES[L.courseId];
    if (!L.meta.file) { render(crumbs([['Home', '#/'], [c.title, '#/c/' + c.id]]) + '<p class="empty">This lesson is coming soon.</p>', c.color); return; }
    render('<div class="loading">Loading lesson…</div>', c.color);
    loadLesson(id).then(function (d) {
      if (location.hash.indexOf('#/l/' + id) !== 0) return; // user left
      var savedScroll = (resume && S.last && S.last.lesson === id) ? (S.last.scroll || 0) : 0;
      S.last = { lesson: id, scroll: savedScroll, at: Date.now() }; save();

      var m = L.module, pos = m.lessons.map(function (l) { return l.id; }).indexOf(id) + 1;
      var h = crumbs([['Home', '#/'], [c.title, '#/c/' + c.id], ['Module ' + moduleNumber(m)]]);
      h += '<article class="lesson"><p class="eyebrow">Module ' + esc(moduleNumber(m)) + ' &middot; Lesson ' + pos + '</p>' +
        '<h1>' + esc(d.title) + '</h1>' +
        '<div class="lesson-tools"><span>About ' + esc(d.minutes || 20) + ' minutes</span>' +
        '<button class="btn' + (S.bookmarks[id] ? ' on' : '') + '" data-action="bookmark" data-id="' + id + '">' +
        (S.bookmarks[id] ? '&#9733; Saved' : '&#9734; Save') + '</button></div>';

      h += '<div class="box objectives"><h2>Learning objectives</h2><p class="muted small">By the end of this lesson you will be able to:</p><ul>' +
        (d.objectives || []).map(function (o) { return '<li>' + fmt(o) + '</li>'; }).join('') + '</ul></div>';

      (d.sections || []).forEach(function (s) {
        h += '<section class="text-sec"><h2>' + esc(s.heading) + '</h2>' +
          s.paragraphs.map(function (p) { return '<p>' + fmt(p) + '</p>'; }).join('') + '</section>';
      });

      if (d.keyTerms && d.keyTerms.length) {
        h += '<div class="box terms"><h2>Key terms</h2><dl>' + d.keyTerms.map(function (t) {
          return '<div class="term"><dt>' + esc(t.term) + ' <span class="ru">&middot; ' + esc(t.ru) + '</span></dt><dd>' + fmt(t.definition) + '</dd></div>';
        }).join('') + '</dl></div>';
      }

      if (d.caseStudy) {
        h += '<div class="box case"><p class="box-label">Case study</p><h2>' + esc(d.caseStudy.title) + '</h2>' +
          d.caseStudy.paragraphs.map(function (p) { return '<p>' + fmt(p) + '</p>'; }).join('') +
          (d.caseStudy.question ? '<p class="case-q">Think about it: ' + fmt(d.caseStudy.question) + '</p>' : '') + '</div>';
      }

      h += '<section class="quiz-wrap"><h2>Check your understanding</h2>';
      var last = S.quiz[id];
      h += '<p class="muted small">' + (last ? 'Last score: ' + last.score + '/' + last.total + ' (' + dateStr(last.date) + '). ' : '') +
        'Tap an answer to see the explanation. Wrong answers go to Review.</p><div id="quiz-box"></div></section>';

      if (d.reflection && d.reflection.length) {
        var saved = S.reflections[id] || [];
        h += '<section class="reflect"><h2>Reflection</h2><p class="muted small">There is no right answer. Write a few sentences in English.</p>' +
          d.reflection.map(function (q, i) {
            return '<label for="rf' + i + '">' + (i + 1) + '. ' + fmt(q) + '</label><textarea id="rf' + i + '" data-reflect="' + i +
              '" data-id="' + id + '" placeholder="Write your answer…">' + esc(saved[i] || '') + '</textarea>';
          }).join('') + '<p class="saved-note" id="rf-note">Your answers are saved automatically on this device.</p></section>';
      }

      if (d.summary && d.summary.length) {
        h += '<div class="box summary"><h2>Summary</h2><ul>' + d.summary.map(function (s) { return '<li>' + fmt(s) + '</li>'; }).join('') + '</ul></div>';
      }
      if (d.reading && d.reading.length) {
        h += '<section class="reading"><h2>Go deeper</h2><ul>' + d.reading.map(function (r) {
          return '<li><b>' + esc(r.author) + '</b>' + (r.year ? ' (' + esc(r.year) + ')' : '') + '. <em>' + esc(r.title) + '</em>.' +
            (r.note ? ' <span class="muted">' + fmt(r.note) + '</span>' : '') + '</li>';
        }).join('') + '</ul></section>';
      }

      if (d.sources && d.sources.length) {
        h += '<section class="reading sources"><h2>Sources used in this lesson</h2><ul>' + d.sources.map(function (s) {
          return '<li class="small">' + (s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.label) + '</a>' : esc(s.label)) + '</li>';
        }).join('') + '</ul></section>';
      }

      h += '<div class="complete-bar" id="complete-bar"></div>' + pager(id) + '</article>';
      render(h, c.color);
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
  function drawComplete(id) {
    var bar = document.getElementById('complete-bar'); if (!bar) return;
    if (S.completed[id]) {
      bar.innerHTML = '<p class="done-note">&#10003; Lesson completed on ' + dateStr(S.completed[id]) + '</p>' +
        '<button class="btn" data-action="uncomplete" data-id="' + id + '">Mark as not completed</button>';
    } else {
      bar.innerHTML = '<button class="btn btn-primary btn-block" data-action="complete" data-id="' + id + '">Mark lesson complete</button>';
    }
  }
  function pager(id) {
    var L = LESSONS[id], ids = ORDER[L.courseId], i = L.index, h = '<nav class="pager">';
    if (i > 0) { var p = LESSONS[ids[i - 1]]; h += p.meta.file ? '<a class="prev" href="#/l/' + ids[i - 1] + '"><small>&larr; Previous</small>' + esc(p.meta.title) + '</a>' : '<span class="prev"><small>&larr; Previous</small>' + esc(p.meta.title) + '</span>'; }
    if (i < ids.length - 1) { var n = LESSONS[ids[i + 1]]; h += n.meta.file ? '<a class="next" href="#/l/' + ids[i + 1] + '"><small>Next &rarr;</small>' + esc(n.meta.title) + '</a>' : '<span class="next"><small>Next (coming soon)</small>' + esc(n.meta.title) + '</span>'; }
    return h + '</nav>';
  }

  /* ---------------- quizzes & tests ---------------- */
  // mode 'lesson': instant feedback per question. mode 'test': pick all, then submit.
  function startQuiz(id, courseId, questions, mode, extra) {
    quiz = { id: id, courseId: courseId, questions: questions, mode: mode, answers: [], extra: extra || {} };
    drawQuiz();
  }
  function qid(i) {
    var q = quiz.questions[i];
    if (q._qid) return q._qid;
    return quiz.id + '#' + i;
  }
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
        h += '<div class="q-feedback"><p class="' + (ok ? 'fb-good' : 'fb-bad') + '">' + (ok ? 'Correct.' : 'Not quite.') + '</p>' +
          '<p>' + fmt(q.options[a].why || '') + '</p>' +
          (ok ? '' : '<p><b>Correct answer:</b> ' + fmt(q.options[q.answer].text) + ' &mdash; ' + fmt(stripCorrect(q.options[q.answer].why)) + '</p>') +
          (q._from ? '<p class="muted small">From: ' + esc(q._from) + '</p>' : '') + '</div>';
      }
      h += '</div>';
    });
    var n = countAnswered();
    if (quiz.mode === 'test' && !quiz.submitted) {
      h += '<button class="btn btn-primary btn-block" data-action="submit-test"' + (n < quiz.questions.length ? ' disabled' : '') + '>' +
        (n < quiz.questions.length ? 'Answer all questions (' + n + '/' + quiz.questions.length + ')' : 'Submit test') + '</button>';
    }
    if (graded && n === quiz.questions.length && quiz.questions.length) {
      var sc = score();
      h += '<div class="result"><p class="eyebrow">Your score</p><strong>' + sc + ' / ' + quiz.questions.length + '</strong> &nbsp;' +
        '<span class="muted">' + pct(sc, quiz.questions.length) + '%</span>' +
        '<p class="muted small" style="margin:6px 0 0">' + (sc === quiz.questions.length ? 'Excellent — full marks.' : 'Wrong answers were added to Review.') + '</p>' +
        '<div class="btn-row"><button class="btn" data-action="retry">Try again</button></div></div>';
    }
    box.innerHTML = h;
  }
  function stripCorrect(s) { return String(s || '').replace(/^Correct[.!]\s*/, ''); }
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
    }
    save();
  }

  function renderTest(courseId, moduleId) {
    var c = COURSES[courseId], m = MODULES[courseId + '/' + moduleId];
    var title = 'Module ' + moduleNumber(m) + ' test: ' + m.title;
    render('<div class="loading">Preparing test…</div>', c.color);
    var getQuestions;
    if (m.test) {
      getQuestions = getJSON('data/' + courseId + '/' + m.test).then(function (t) {
        return (t.questions || []).map(function (q, i) { var x = copyQ(q); x._qid = courseId + '/' + moduleId + '#t' + i; return x; });
      });
    } else {
      // No test file yet: build one from the quizzes of the lessons already written in this module.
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
      var h = crumbs([['Home', '#/'], [c.title, '#/c/' + courseId], ['Module ' + moduleNumber(m) + ' test']]);
      h += '<header class="page-head"><p class="eyebrow">End-of-module test</p><h1>' + esc(m.title) + '</h1>' +
        '<p class="lead">Answer every question, then submit to see your score and explanations.</p>' +
        (!m.test && qs.length < 10 ? '<p class="muted small">This module is still being written, so the test has ' + qs.length +
          ' questions from the lessons you can already study. It grows to 10 as lessons are added.</p>' : '') + '</header>';
      if (!qs.length) { render(h + '<p class="empty">No questions yet.</p>', c.color); return; }
      render(h + '<div id="quiz-box"></div>', c.color);
      startQuiz(courseId + '/' + moduleId, courseId, qs, 'test', { moduleId: moduleId, title: title });
    }, showError);
  }
  function copyQ(q) { return { q: q.q, options: q.options, answer: q.answer }; }

  /* ---------------- review ---------------- */
  function renderReview() {
    var due = shuffle(dueItems());
    reviewSession = { items: due, i: 0, right: 0, answered: null };
    drawReview();
  }
  function drawReview() {
    var rs = reviewSession, h = '<header class="page-head"><p class="eyebrow">Spaced review</p><h1>Review</h1>' +
      '<p class="lead">Questions you got wrong come back after 1 day, then 3 days, then 7 days. Answer right three times and they are mastered.</p></header>';
    var total = reviewCount();
    if (!rs.items.length) {
      h += '<div class="card"><h3>Nothing to review today</h3><p class="muted" style="margin:0">' +
        (total ? total + ' question' + (total > 1 ? 's are' : ' is') + ' scheduled for later days.' : 'When you get a quiz question wrong, it will appear here.') + '</p></div>';
      render(h); return;
    }
    if (rs.i >= rs.items.length) {
      h += '<div class="result"><p class="eyebrow">Done for today</p><strong>' + rs.right + ' / ' + rs.items.length + '</strong> correct' +
        '<p class="muted small" style="margin:6px 0 0">' + reviewCount() + ' question(s) still in your review schedule.</p></div><a class="btn" href="#/">Back to home</a>';
      render(h); return;
    }
    var key = rs.items[rs.i], it = S.review[key], q = it.q, c = COURSES[it.course];
    h += '<p class="muted small">Question ' + (rs.i + 1) + ' of ' + rs.items.length + (c ? ' &middot; ' + esc(c.title) : '') + '</p>';
    h += '<div class="q" style="--accent:' + (c ? c.color : '') + '"><p class="q-text">' + fmt(q.q) + '</p>';
    q.options.forEach(function (o, oi) {
      var cls = 'opt';
      if (rs.answered != null) { cls += ' locked'; if (oi === q.answer) cls += ' correct'; else if (oi === rs.answered) cls += ' wrong'; }
      h += '<button class="' + cls + '" data-action="review-answer" data-oi="' + oi + '">' + fmt(o.text) + '</button>';
    });
    if (rs.answered != null) {
      var ok = rs.answered === q.answer;
      h += '<div class="q-feedback"><p class="' + (ok ? 'fb-good' : 'fb-bad') + '">' + (ok ? 'Correct.' : 'Not quite.') + '</p>' +
        '<p>' + fmt(q.options[q.answer].why || '') + '</p>' +
        (it.lesson && LESSONS[it.lesson] ? '<p><a href="#/l/' + it.lesson + '">Open the lesson: ' + esc(LESSONS[it.lesson].meta.title) + '</a></p>' : '') + '</div>';
    }
    h += '</div>';
    if (rs.answered != null) h += '<button class="btn btn-primary btn-block" data-action="review-next">Next</button>';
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

  /* ---------------- glossary ---------------- */
  function renderGlossary(courseId) {
    var c = COURSES[courseId];
    render('<div class="loading">Loading glossary…</div>', c.color);
    loadCourseLessons(courseId).then(function (list) {
      var terms = [];
      list.forEach(function (x) { (x.data.keyTerms || []).forEach(function (t) { terms.push({ t: t, id: x.id, title: x.data.title }); }); });
      terms.sort(function (a, b) { return a.t.term.toLowerCase() < b.t.term.toLowerCase() ? -1 : 1; });
      var h = crumbs([['Home', '#/'], [c.title, '#/c/' + courseId], ['Glossary']]);
      h += '<header class="page-head"><p class="eyebrow">' + esc(c.code) + '</p><h1>Glossary</h1><p class="lead">' + terms.length +
        ' key terms from the lessons written so far, with Russian translations.</p></header>' +
        '<input type="search" id="g-filter" placeholder="Filter terms…" autocomplete="off"><div id="g-list">';
      var letter = '';
      terms.forEach(function (x) {
        var L0 = x.t.term.charAt(0).toUpperCase();
        if (L0 !== letter) { letter = L0; h += '<h3 class="letter" data-letter="' + esc(L0) + '">' + esc(L0) + '</h3>'; }
        h += '<div class="g-term" data-text="' + esc((x.t.term + ' ' + x.t.ru + ' ' + plain(x.t.definition)).toLowerCase()) + '">' +
          '<b>' + esc(x.t.term) + '</b> <span class="ru">&middot; ' + esc(x.t.ru) + '</span><p>' + fmt(x.t.definition) + '</p>' +
          '<a href="#/l/' + x.id + '">' + esc(x.title) + '</a></div>';
      });
      h += '</div>';
      if (!terms.length) h += '<p class="empty">No terms yet.</p>';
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

  /* ---------------- search ---------------- */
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
          (d.keyTerms || []).forEach(function (t) { parts.push(t.term + ' (' + t.ru + '): ' + t.definition); });
          if (d.caseStudy) { parts.push(d.caseStudy.title); d.caseStudy.paragraphs.forEach(function (p) { parts.push(p); }); }
          (d.summary || []).forEach(function (s) { parts.push(s); });
          searchDocs.push({ id: x.id, course: COURSE_IDS[ci], title: d.title, text: plain(parts.join(' • ')) });
        });
      });
      return searchDocs;
    });
  }
  function renderSearch(q) {
    render('<header class="page-head"><p class="eyebrow">All courses</p><h1>Search</h1></header>' +
      '<input type="search" id="search-input" placeholder="Search lessons, terms, thinkers…" autocomplete="off" value="' + esc(q) + '">' +
      '<div id="search-results" style="margin-top:12px"></div>');
    var inp = document.getElementById('search-input');
    if (!q) setTimeout(function () { try { inp.focus(); } catch (e) {} }, 50);
    doSearch(q);
  }
  function doSearch(q) {
    var out = document.getElementById('search-results'); if (!out) return;
    q = (q || '').replace(/^\s+|\s+$/g, '');
    if (q.length < 2) { out.innerHTML = '<p class="muted small">Type at least 2 letters. Search covers lesson text, key terms, case studies and summaries.</p>'; return; }
    out.innerHTML = '<p class="muted small">Searching…</p>';
    buildSearchIndex().then(function (docs) {
      var words = q.toLowerCase().split(/\s+/), res = [];
      docs.forEach(function (d) {
        var low = d.text.toLowerCase(), ok = true, scoreN = 0;
        for (var i = 0; i < words.length; i++) {
          var k = low.indexOf(words[i]); if (k < 0) { ok = false; break; }
          scoreN += (d.title.toLowerCase().indexOf(words[i]) >= 0 ? 10 : 0) + low.split(words[i]).length;
        }
        if (ok) res.push({ d: d, s: scoreN, pos: low.indexOf(words[0]) });
      });
      res.sort(function (a, b) { return b.s - a.s; });
      if (!res.length) { out.innerHTML = '<p class="empty">No results for &ldquo;' + esc(q) + '&rdquo;.</p>'; return; }
      out.innerHTML = '<p class="muted small">' + res.length + ' result' + (res.length > 1 ? 's' : '') + '</p>' + res.slice(0, 30).map(function (r) {
        var c = COURSES[r.d.course], start = Math.max(0, r.pos - 70), snip = r.d.text.substr(start, 180);
        var html = esc((start ? '…' : '') + snip + '…');
        words.forEach(function (w) { if (w.length > 1) html = html.replace(new RegExp('(' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'), '<mark>$1</mark>'); });
        return '<a class="list-item" href="#/l/' + r.d.id + '"><span class="dot" style="background:' + c.color + '"></span><b>' + esc(r.d.title) +
          '</b> <span class="tag">' + esc(c.title) + '</span><p class="snippet">' + html + '</p></a>';
      }).join('');
    }, function (e) { out.innerHTML = '<div class="error">' + esc(e.message) + '</div>'; });
  }

  /* ---------------- saved, scores ---------------- */
  function renderSaved() {
    var ids = [];
    for (var k in S.bookmarks) if (S.bookmarks.hasOwnProperty(k) && LESSONS[k]) ids.push(k);
    var h = '<header class="page-head"><p class="eyebrow">Bookmarks</p><h1>Saved lessons</h1></header>';
    if (!ids.length) h += '<p class="empty">Tap &#9734; Save on any lesson to keep it here.</p>';
    ids.sort(function (a, b) { return S.bookmarks[b] - S.bookmarks[a]; });
    h += ids.map(function (id) {
      var L = LESSONS[id], c = COURSES[L.courseId];
      return '<a class="list-item" href="#/l/' + id + '"><span class="dot" style="background:' + c.color + '"></span><b>' + esc(L.meta.title) +
        '</b><p class="snippet">' + esc(c.title) + ' &middot; Module ' + esc(moduleNumber(L.module)) + ': ' + esc(L.module.title) + '</p></a>';
    }).join('');
    render(h);
  }
  function renderScores(courseId) {
    var c = courseId ? COURSES[courseId] : null;
    var list = S.scores.filter(function (s) { return !c || s.course === courseId; }).slice().reverse();
    var h = (c ? crumbs([['Home', '#/'], [c.title, '#/c/' + courseId], ['Scores']]) : '') +
      '<header class="page-head"><p class="eyebrow">' + (c ? esc(c.code) : 'All courses') + '</p><h1>Score history</h1>';
    if (list.length) {
      var sum = 0, tot = 0, tests = 0;
      list.forEach(function (s) { sum += s.score; tot += s.total; if (s.type === 'test') tests++; });
      h += '<p class="lead">' + list.length + ' attempts &middot; average ' + pct(sum, tot) + '% &middot; ' + tests + ' module test' + (tests === 1 ? '' : 's') + '</p>';
    }
    h += '</header>';
    if (!list.length) h += '<p class="empty">Finish a lesson quiz or a module test to see your scores here.</p>';
    h += list.map(function (s) {
      var cc = COURSES[s.course] || { color: '', title: s.course };
      return '<div class="list-item score-row"><span class="pct">' + pct(s.score, s.total) + '%</span><span class="dot" style="background:' + cc.color + '"></span><b>' +
        esc(s.title) + '</b><span class="tag">' + (s.type === 'test' ? 'Module test' : 'Lesson quiz') + '</span><p class="snippet">' +
        s.score + '/' + s.total + ' &middot; ' + esc(cc.title) + ' &middot; ' + dateStr(s.date) + '</p></div>';
    }).join('');
    render(h, c ? c.color : '');
  }

  /* ---------------- settings ---------------- */
  function seg(name, current, opts) {
    return '<div class="seg">' + opts.map(function (o) {
      return '<button class="' + (o[0] === current ? 'on' : '') + '" data-action="setting" data-name="' + name + '" data-value="' + o[0] + '">' + o[1] + '</button>';
    }).join('') + '</div>';
  }
  function renderSettings() {
    var done = 0; for (var k in S.completed) if (S.completed.hasOwnProperty(k)) done++;
    var h = '<header class="page-head"><p class="eyebrow">Preferences</p><h1>Settings</h1></header>' +
      '<div class="card"><h3>Appearance</h3>' + seg('theme', S.settings.theme, [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']]) +
      '<h3 style="margin-top:18px">Text size</h3>' + seg('size', S.settings.size, [['s', 'Small'], ['m', 'Medium'], ['l', 'Large'], ['xl', 'XL']]) + '</div>' +
      '<div class="card"><h3>Your progress</h3><p class="muted">' + done + ' lessons completed, ' + S.scores.length + ' scores, ' + reviewCount() +
      ' questions in review. Progress is stored only on this device, so export a backup from time to time.</p>' +
      '<button class="btn btn-primary" data-action="export">Download backup</button><button class="btn" data-action="show-export">Copy as text</button>' +
      '<textarea id="export-box" hidden readonly></textarea></div>' +
      '<div class="card"><h3>Restore a backup</h3><p class="muted">Choose a backup file, or paste the backup text and tap Import.</p>' +
      '<input type="file" id="import-file" accept=".json,application/json,text/plain" style="margin-bottom:12px">' +
      '<textarea id="import-box" placeholder="Paste backup text here…"></textarea>' +
      '<div class="btn-row"><button class="btn btn-primary" data-action="import">Import</button></div></div>' +
      '<div class="card"><h3>Reset</h3><p class="muted">Delete all progress, answers and scores on this device.</p>' +
      '<button class="btn danger" data-action="reset">Reset all progress</button></div>' +
      '<p class="muted small">Academy &middot; data version ' + VERSION + '</p>';
    render(h);
  }
  function exportText() { return JSON.stringify({ app: 'academy', version: 1, exported: new Date().toISOString(), progress: S }, null, 1); }
  function importText(txt) {
    var d;
    try { d = JSON.parse(txt); } catch (e) { toast('This is not a valid backup.'); return; }
    var p = d && d.progress ? d.progress : d;
    if (!p || typeof p !== 'object' || !p.completed) { toast('This is not an Academy backup.'); return; }
    S = p; loadStateFix(); save(); applySettings(); toast('Backup restored.'); location.hash = '#/';
  }
  function loadStateFix() { var d = defaultState(); for (var k in d) if (d.hasOwnProperty(k) && !(k in S)) S[k] = d[k]; }

  /* ---------------- events ---------------- */
  document.addEventListener('click', function (e) {
    var el = e.target;
    while (el && el !== document && !el.getAttribute('data-action')) el = el.parentNode;
    if (!el || el === document) return;
    var a = el.getAttribute('data-action'), id = el.getAttribute('data-id');
    if (a === 'toggle-module') {
      var key = el.getAttribute('data-key'), sec = el.parentNode;
      openModules[key] = !openModules[key];
      sec.className = 'module' + (openModules[key] ? ' open' : '');
    } else if (a === 'bookmark') {
      if (S.bookmarks[id]) { delete S.bookmarks[id]; toast('Removed from saved'); } else { S.bookmarks[id] = Date.now(); toast('Saved'); }
      save();
      el.className = 'btn' + (S.bookmarks[id] ? ' on' : '');
      el.innerHTML = S.bookmarks[id] ? '&#9733; Saved' : '&#9734; Save';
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
      S.completed[id] = Date.now(); save(); drawComplete(id); toast('Lesson completed');
    } else if (a === 'uncomplete') {
      delete S.completed[id]; save(); drawComplete(id);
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
      } catch (err) { toast('Download not supported here. Use “Copy as text”.'); }
    } else if (a === 'show-export') {
      var box = document.getElementById('export-box');
      box.hidden = false; box.value = exportText(); box.focus(); box.select();
      try { if (document.execCommand('copy')) toast('Copied to clipboard'); } catch (err2) {}
    } else if (a === 'import') {
      var f = document.getElementById('import-file'), t = document.getElementById('import-box');
      if (f && f.files && f.files[0]) {
        var rd = new FileReader(); rd.onload = function () { importText(rd.result); }; rd.readAsText(f.files[0]);
      } else if (t && t.value) importText(t.value);
      else toast('Choose a file or paste the backup text first.');
    } else if (a === 'reset') {
      if (el.getAttribute('data-sure') !== '1') { el.setAttribute('data-sure', '1'); el.textContent = 'Tap again to delete everything'; return; }
      S = defaultState(); save(); applySettings(); toast('Progress reset.'); renderSettings();
    }
  });
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.getAttribute && t.getAttribute('data-reflect') != null) {
      var id = t.getAttribute('data-id'), i = +t.getAttribute('data-reflect');
      if (!S.reflections[id]) S.reflections[id] = [];
      S.reflections[id][i] = t.value;
      clearTimeout(t._timer);
      t._timer = setTimeout(function () { save(); var n = document.getElementById('rf-note'); if (n) n.textContent = 'Saved.'; }, 400);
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

  /* ---------------- start ---------------- */
  function init() {
    loadState(); applySettings(); updateBadge();
    getJSON('data/courses.json').then(function (list) {
      COURSE_IDS = list.courses || []; COMING = list.comingSoon || [];
      return Promise.all(COURSE_IDS.map(function (id) {
        return getJSON('data/' + id + '/course.json').then(function (c) { indexCourse(id, c); });
      }));
    }).then(function () {
      window.addEventListener('hashchange', route);
      route(); updateBadge();
    }, function (e) {
      showError(e.message + (location.protocol === 'file:' ? ' Open the site from GitHub Pages (or a local server), not as a file.' : ''));
    });
  }
  init();
})();
