#!/usr/bin/env python3
"""Проверка курсов и уроков Academy. Без внешних библиотек.
Запуск:  python3 academy/tools/validate.py            (структура, быстро)
         python3 academy/tools/validate.py --links    (ещё и проверка ссылок в источниках, нужен интернет)
         python3 academy/tools/validate.py data/ai/lessons/ai-m2-1.json   (только указанные файлы)
Код выхода 1, если есть ошибки. Предупреждения (WARN) не ломают проверку."""
import json, os, re, sys, urllib.request, urllib.error
from urllib.parse import urlparse

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
DATA = os.path.join(ROOT, 'data')
VISUALS = {'limit', 'epsdelta', 'ppf', 'accuracy', 'sampling', 'decay', 'venn3', 'timeline', 'strata', 'secant', 'histogram', 'market', 'riemann', 'sql', 'python', 'flow', 'baseline'}
# Надёжные домены для источников. Всё остальное — предупреждение, чтобы человек посмотрел глазами.
TRUSTED = ('openstax.org', 'plato.stanford.edu', 'britannica.com', 'nasa.gov', 'esa.int', 'bipm.org', 'doi.org', 'apa.org',
           'americananthro.org', 'inferentialthinking.com', 'ocw.mit.edu', 'mit.edu', 'stanford.edu', 'harvard.edu', 'ox.ac.uk',
           'cam.ac.uk', 'berkeley.edu', 'who.int', 'nih.gov', 'ncbi.nlm.nih.gov', 'pressbooks.pub', 'github.io', 'easternstate.org',
           'iupac.org', 'nist.gov', 'jstor.org', 'sciencedirect.com', 'nature.com', 'science.org', 'oecd.org', 'worldbank.org',
           'imf.org', 'un.org', 'unodc.org', 'bjs.ojp.gov', 'justice.gov', 'ojp.gov', 'loc.gov', 'gutenberg.org', 'arxiv.org',
           'sqlite.org', 'postgresql.org', 'docs.python.org', 'developer.mozilla.org', 'owasp.org', 'anthropic.com', 'clauswilke.com',
           'developers.google.com', 'scikit-learn.org', 'pytorch.org', 'huggingface.co', 'acm.org', 'washington.edu', 'rochester.edu', 'd2l.ai')
errors, warns = [], []
seen_hosts = set()
def err(f, m): errors.append('ERROR %s: %s' % (f, m))
def warn(f, m): warns.append('WARN  %s: %s' % (f, m))

def load(path):
    try:
        with open(path, encoding='utf-8') as fh: return json.load(fh)
    except Exception as e:
        err(path, 'не читается как JSON: %s' % e); return None

def check_quiz(f, qs, where='quiz'):
    if not isinstance(qs, list) or len(qs) < 5: err(f, '%s: нужно не меньше 5 вопросов' % where); return
    for i, q in enumerate(qs, 1):
        opts = q.get('options')
        if not q.get('q'): err(f, '%s #%d: нет текста вопроса' % (where, i))
        if not isinstance(opts, list) or len(opts) != 4: err(f, '%s #%d: нужно ровно 4 варианта' % (where, i)); continue
        for j, o in enumerate(opts):
            if not o.get('text'): err(f, '%s #%d вариант %d: пустой текст' % (where, i, j))
            if not o.get('why'): err(f, '%s #%d вариант %d: нет объяснения why' % (where, i, j))
        a = q.get('answer')
        if not isinstance(a, int) or isinstance(a, bool) or not 0 <= a < len(opts): err(f, '%s #%d: answer вне диапазона' % (where, i))
    answers = [q.get('answer') for q in qs if isinstance(q.get('answer'), int)]
    if len(qs) >= 5 and len(set(answers)) == 1: warn(f, 'все правильные ответы имеют один и тот же номер (%s): перемешайте' % answers[0])

def check_visual(f, v, where):
    t = v.get('type')
    if t not in VISUALS: err(f, '%s: неизвестный тип визуализации %r' % (where, t)); return
    if t == 'venn3' and not (len(v.get('items', [])) == 3 and v.get('center')): err(f, '%s: venn3 нужны items (3 шт.) и center' % where)
    if t == 'timeline' and len(v.get('items', [])) < 3: err(f, '%s: timeline нужно не меньше 3 событий' % where)
    if t in ('sql', 'python'):
        for k in ('task', 'solution', 'hint'):
            if not v.get(k): err(f, '%s: %s без поля %s' % (where, t, k))
    if t == 'flow' and not all(i.get('kind') in ('trigger', 'rule', 'ai', 'human', 'action') and i.get('title') and i.get('text') for i in v.get('items', [{}])):
        err(f, '%s: у шага flow нужны kind, title и text' % where)
    if t == 'baseline' and not (v.get('a') and v.get('b') and v.get('min')): err(f, '%s: baseline нужны a, b и min' % where)
    if t == 'strata' and len(v.get('layers', [])) < 3: err(f, '%s: strata нужно не меньше 3 слоёв' % where)

def check_lesson(path, course, lid, links):
    f = os.path.relpath(path, ROOT)
    d = load(path)
    if d is None: return
    if d.get('id') != lid: err(f, 'id %r не совпадает с id в course.json %r' % (d.get('id'), lid))
    if os.path.splitext(os.path.basename(path))[0] != lid: err(f, 'имя файла не совпадает с id урока')
    if d.get('course') != course: err(f, 'course %r, а должно быть %r' % (d.get('course'), course))
    for k in ('title', 'minutes', 'objectives', 'sections', 'keyTerms', 'caseStudy', 'quiz', 'reflection', 'summary', 'reading', 'sources'):
        if not d.get(k): err(f, 'нет поля %s' % k)
    if len(d.get('objectives', [])) < 3: warn(f, 'меньше трёх целей урока')
    secs = d.get('sections', [])
    if len(secs) < 5: warn(f, 'меньше 5 разделов')
    for i, s in enumerate(secs):
        if not s.get('heading') or not s.get('paragraphs'): err(f, 'раздел %d без heading/paragraphs' % i)
        if 'visual' in s: check_visual(f, s['visual'], 'раздел %d' % i)
    for t in d.get('keyTerms', []):
        if not (t.get('term') and t.get('definition')): err(f, 'keyTerm без term/definition: %r' % t.get('term'))
        if not (t.get('ru') or t.get('en')): err(f, 'keyTerm без второго языка (ru или en): %r' % t.get('term'))
    if len(d.get('keyTerms', [])) < 6: warn(f, 'меньше 6 ключевых терминов')
    cs = d.get('caseStudy') or {}
    for k in ('title', 'paragraphs', 'question'):
        if not cs.get(k): err(f, 'caseStudy.%s пусто' % k)
    check_quiz(f, d.get('quiz'))
    if len(d.get('reflection', [])) < 2: warn(f, 'меньше двух вопросов на рефлексию')
    if len(d.get('summary', [])) != 5: warn(f, 'в итогах %d пунктов, по README нужно 5' % len(d.get('summary', [])))
    for r in d.get('reading', []):
        if not (r.get('author') and r.get('title')): err(f, 'reading без author/title')
    for s in d.get('sources', []):
        url = s.get('url', '')
        host = urlparse(url).hostname or ''
        if not url.startswith('https://'): err(f, 'источник без https-ссылки: %r' % s.get('label'))
        elif not any(host == t or host.endswith('.' + t) for t in TRUSTED) and (f, host) not in seen_hosts:
            seen_hosts.add((f, host)); warn(f, 'домен вне списка проверенных: %s' % host)
        if links and url.startswith('http'): check_link(f, url)
    size = os.path.getsize(path)
    if size > 40000: warn(f, 'файл %d КБ: длинноват для урока на 20-25 минут' % (size // 1024))
    text = json.dumps(d, ensure_ascii=False)
    letters = re.findall(r'[A-Za-zА-Яа-яЁё]', text)
    if letters and len(re.findall(r'[А-Яа-яЁё]', text)) / float(len(letters)) < 0.5: warn(f, 'мало русского текста: урок на русском?')
    if re.search(r'\b(TODO|lorem ipsum|XXX)\b', text, re.I): err(f, 'в тексте остался TODO/заглушка')

def check_link(f, url):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (Academy link check)'})
    try:
        with urllib.request.urlopen(req, timeout=25) as r:
            if r.status >= 400: err(f, 'ссылка отвечает %s: %s' % (r.status, url))
    except urllib.error.HTTPError as e:
        if e.code in (401, 403, 429): warn(f, 'ссылка отвечает %s (возможно, блокирует роботов): %s' % (e.code, url))
        else: err(f, 'ссылка отвечает %s: %s' % (e.code, url))
    except Exception as e:
        err(f, 'ссылка недоступна (%s): %s' % (type(e).__name__, url))

def check_daily(links, only):
    base = os.path.join(DATA, 'daily'); ip = os.path.join(base, 'index.json')
    idx = load(ip) or {}; plan = load(os.path.join(base, 'plan.json')) or {}
    ls = idx.get('lessons', []); ids = [l.get('id') for l in ls]; dates = [l.get('date', '') for l in ls]
    if ids != ['day-%03d' % (i + 1) for i in range(len(ls))]: err(ip, 'id должны идти подряд: day-001, day-002, ...')
    if dates != sorted(set(dates)) or not all(re.match(r'^\d{4}-\d\d-\d\d$', x) for x in dates): err(ip, 'даты должны быть ГГГГ-ММ-ДД, по возрастанию и без повторов')
    for t in plan.get('topics', []):
        if t.get('lesson') and t['lesson'] not in ids: err('daily/plan.json', 'тема %s ссылается на несуществующий урок %s' % (t.get('n'), t['lesson']))
    for l in ls:
        p = os.path.join(base, l.get('file') or '')
        if not os.path.isfile(p): err(ip, 'файл урока не найден: %s' % l.get('file')); continue
        if only and os.path.abspath(p) not in only: continue
        f = os.path.relpath(p, ROOT); d = load(p)
        if d is None: continue
        for k in ('id', 'date', 'title', 'area', 'minutes'):
            if not d.get(k) or d.get(k) != l.get(k): err(f, 'поле %s пусто или не совпадает с index.json' % k)
        for k in ('why', 'goal', 'steps', 'example', 'terms', 'remember', 'test', 'sources'):
            if not d.get(k): err(f, 'нет поля %s' % k)
        if not 4 <= len(d.get('steps', [])) <= 6: warn(f, 'шагов должно быть 4-6')
        for i, s in enumerate(d.get('steps', []), 1):
            if not s.get('heading') or not s.get('paragraphs'): err(f, 'шаг %d без heading/paragraphs' % i)
            if 'visual' in s: check_visual(f, s['visual'], 'шаг %d' % i)
            if 'think' in s and not (s['think'].get('q') and s['think'].get('a')): err(f, 'шаг %d: think нужны q и a' % i)
            if sum(len(x) for x in s.get('paragraphs', [])) > 900: warn(f, 'шаг %d длинный: сократите, это экран телефона' % i)
        ex = d.get('example') or {}
        if not (ex.get('title') and ex.get('paragraphs')): err(f, 'example без title/paragraphs')
        if len(d.get('remember', [])) != 3: warn(f, 'в remember нужно 3 пункта')
        for t in d.get('terms', []):
            if not (t.get('term') and t.get('en') and t.get('definition')): err(f, 'термину нужны term, en, definition')
        check_quiz(f, d.get('test'), 'test')
        for s in d.get('sources', []):
            if not s.get('label') or not s.get('url', '').startswith('https://'): err(f, 'источнику нужны label и https-ссылка')
            elif links: check_link(f, s['url'])
    return len(ls)

def walk(o, out):
    if isinstance(o, dict):
        if 'id' in o and 'file' in o: out.append(o)
        for v in o.values(): walk(v, out)
    elif isinstance(o, list):
        for v in o: walk(v, out)

def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    links = '--links' in sys.argv
    only = set(os.path.abspath(a) for a in args)
    cl = load(os.path.join(DATA, 'courses.json')) or {}
    stats = {}
    for course in cl.get('courses', []):
        cp = os.path.join(DATA, course, 'course.json'); c = load(cp)
        if c is None: continue
        ls = []; walk(c, ls); ids = [l['id'] for l in ls]
        if len(ids) != len(set(ids)): err(cp, 'повторяющиеся id уроков')
        written = 0
        for l in ls:
            if not l.get('file'): continue
            written += 1
            p = os.path.join(DATA, course, l['file'])
            if not os.path.exists(p): err(cp, 'файл урока не найден: %s' % l['file']); continue
            if only and os.path.abspath(p) not in only: continue
            check_lesson(p, course, l['id'], links)
        stats[course] = (written, len(ls))
        lessons_dir = os.path.join(DATA, course, 'lessons')
        if os.path.isdir(lessons_dir):
            used = set(os.path.basename(l['file']) for l in ls if l.get('file'))
            for fn in os.listdir(lessons_dir):
                if fn.endswith('.json') and fn not in used: warn(os.path.relpath(os.path.join(lessons_dir, fn), ROOT), 'файл есть, но не подключён в course.json')
    days = check_daily(links, only)
    for w in warns: print(w)
    for e in errors: print(e)
    print('\nНаписано уроков: ' + ', '.join('%s %d/%d' % (k, a, b) for k, (a, b) in stats.items()))
    print('Уроков дня: %d' % days)
    print('Ошибок: %d, предупреждений: %d' % (len(errors), len(warns)))
    sys.exit(1 if errors else 0)

main()
