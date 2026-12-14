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
