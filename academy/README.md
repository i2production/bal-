# Academy

A university course platform that runs as a static website (GitHub Pages). Plain HTML, CSS and JavaScript (ES5, works on older iPhones). All course content is in JSON files, so new courses and lessons are added without touching the code.

## Folders

```
index.html            app shell
css/style.css         design
js/app.js             all app logic
data/courses.json     which courses appear on the home page + "coming soon" list
data/<course>/course.json            syllabus: Year > Semester > Module > Lesson
data/<course>/lessons/<lesson>.json  one file per written lesson
data/<course>/tests/<module>.json    optional 10-question module test
```

Progress (completed lessons, quiz answers, reflections, bookmarks, scores, review schedule) is saved in the browser's `localStorage`. Use Settings > Download backup to keep a copy.

## Add a new course

1. Create `data/<id>/course.json` (copy an existing one and change it).
2. Add `<id>` to the `courses` list in `data/courses.json`.

## Add a lesson

1. Save the lesson as `data/<course>/lessons/<lesson-id>.json`.
2. In `course.json`, set that lesson's `"file"` to `"lessons/<lesson-id>.json"` (it is `null` while the lesson is "Coming soon").

## Add a module test (optional)

Save `data/<course>/tests/m1.json` as `{ "questions": [ ...10 questions in the quiz format... ] }` and add `"test": "tests/m1.json"` to the module in `course.json`. Without a test file, the module test is built automatically from the quizzes of the lessons already written in that module.

## Lesson format

```json
{
  "id": "crim-1-1",
  "course": "criminology",
  "module": 1,
  "title": "Lesson title",
  "minutes": 25,
  "objectives": ["three", "learning", "objectives"],
  "sections": [
    { "heading": "Section heading", "paragraphs": ["Paragraph text. **bold** and *italic* are allowed."] }
  ],
  "keyTerms": [
    { "term": "Mens rea", "ru": "виновный умысел", "definition": "Simple definition." }
  ],
  "caseStudy": {
    "title": "Case title",
    "paragraphs": ["..."],
    "question": "A question to think about."
  },
  "quiz": [
    {
      "q": "Question text?",
      "options": [
        { "text": "Option A", "why": "Why this is right or wrong." },
        { "text": "Option B", "why": "..." },
        { "text": "Option C", "why": "..." },
        { "text": "Option D", "why": "..." }
      ],
      "answer": 1
    }
  ],
  "reflection": ["Open question 1", "Open question 2"],
  "summary": ["five", "summary", "bullets", "go", "here"],
  "reading": [
    { "author": "Author", "year": "2023", "title": "Book title", "note": "Why read it." }
  ],
  "sources": [
    { "label": "Source name", "url": "https://..." }
  ]
}
```

`answer` is the index of the correct option, starting from 0. Every option needs a `why`.

## Content rules

- Academic, accurate and neutral. No invented studies, quotes, statistics or books.
- Say when a theory is outdated or disputed.
- Criminology is for understanding only.
- Simple English first (B2), then the academic term. Key terms also in Russian.

## Схемы и анимации в уроках

В любом разделе урока (`sections`) можно добавить поле `visual`. Оно рисует интерактивную схему после абзаца с номером `at` (по умолчанию в конце раздела).

```json
{ "heading": "...", "paragraphs": ["..."], "visual": { "type": "ppf", "at": 2, "title": "Заголовок", "caption": "Подпись" } }
```

Типы: `limit` (предел при x → 1), `epsdelta` (ε и δ), `ppf` (кривая производственных возможностей), `accuracy` (точность и прецизионность), `sampling` (случайная и удобная выборка), `decay` (распад углерода-14), `venn3` (три круга: `items` по 3 штуки с `label` и `text`, плюс `center`), `timeline` (лента времени: `items` с `year`, `title`, `text`), `strata` (слои раскопа: `layers` с `label`, `age`, `text`), `secant` (секущая и касательная к y = x² в точке x = 3), `histogram` (гистограмма и ширина интервала), `market` (спрос, предложение, равновесие), `riemann` (суммы Римана для x² на [0; 3]). Новые типы добавляются в `js/visuals.js` (ES5, без библиотек); цвета берутся из CSS-переменных, поэтому тёмная тема работает сама.

## Практика с кодом

`js/labs.js` добавляет ещё четыре типа `visual`: `sql` (настоящий SQLite на базе учебного кафе), `python` (Skulpt), `flow` (шаги процесса с пояснениями) и `baseline` (начало оси у столбцов). Для `sql` и `python` нужны `task`, `start`, `solution`, `hint`; ответ ученика сравнивается с результатом `solution`. Для SQL поле `ordered: true` требует и правильного порядка строк. Движки лежат в `js/vendor` и загружаются только при первом запуске кода.

В тексте урока `` `код` `` выделяется моноширинным шрифтом, а абзац, который начинается с трёх обратных кавычек, показывается блоком кода.

## Офлайн-режим

`sw.js` сохраняет уроки на устройстве: всё, что вы открывали, остаётся доступным без интернета, а в «Настройках» есть кнопка «Скачать для офлайн» для всех готовых уроков. Когда сеть есть, всегда загружается свежая версия. При изменении файлов оболочки (`index.html`, `css`, `js`) поднимайте номер в `CACHE` в `sw.js` и `?v=` в `index.html`.

## Проверка уроков

```
python3 academy/tools/validate.py          # структура: поля, 4 варианта, answer, why, id и файлы
python3 academy/tools/validate.py --links  # плюс проверка, что все ссылки открываются
```

Проверка запускается и на GitHub (`.github/workflows/academy-check.yml`): структура на каждый push, ссылки раз в неделю. Шаблон для автора урока (человека или агента): `tools/skill-academy-lesson/SKILL.md`.

## Урок дня

Отдельный раздел (`#/d`): одна короткая тема по ML и данным в день, тест в конце, архив оценок (`#/d/archive`).

```
data/daily/index.json              опубликованные уроки по порядку (последний показан на главной)
data/daily/plan.json               план тем; "lesson" = id урока, когда тема написана
data/daily/lessons/day-NNN.json    урок
```

Как писать урок: `tools/skill-daily-lesson/SKILL.md`. Оценки лежат в `scores` общего прогресса (`course: "daily"`).
