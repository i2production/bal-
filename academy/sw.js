/* Academy: офлайн-режим.
   Стратегия: сначала сеть (чтобы всегда были свежие уроки), а если сети нет или она очень медленная,
   берём сохранённую копию. Всё, что вы открывали, сохраняется автоматически. */
var CACHE = 'academy-v4';
var SHELL = ['./', 'index.html', 'css/style.css', 'js/app.js', 'js/visuals.js', 'js/labs.js', 'manifest.json',
  'icons/icon-180.png', 'icons/icon-512.png', 'data/courses.json'];

function keyOf(url) { var u = new URL(url, self.location.href); u.search = ''; u.hash = ''; return u.toString(); }

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) {
      return fetch(u, { cache: 'no-cache' }).then(function (r) { if (r && r.ok) return c.put(keyOf(u), r); }).catch(function () {});
    }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET') return;
  var u = new URL(r.url);
  if (u.origin !== self.location.origin) return;
  e.respondWith(networkFirst(r));
});

function networkFirst(r) {
  var k = keyOf(r.url);
  var net = fetch(r.url, { cache: 'no-cache', credentials: 'same-origin' }).then(function (res) {
    if (res && res.ok && res.type === 'basic') {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(k, copy); });
    }
    return res;
  });
  return caches.match(k).then(function (hit) {
    if (!hit) {
      return net.catch(function () {
        if (r.mode === 'navigate') return caches.match(keyOf('index.html'));
        return Response.error();
      });
    }
    return new Promise(function (resolve) {
      var done = false;
      var timer = setTimeout(function () { if (!done) { done = true; resolve(hit); } }, 3500);
      net.then(function (res) { if (!done) { done = true; clearTimeout(timer); resolve(res); } },
               function () { if (!done) { done = true; clearTimeout(timer); resolve(hit); } });
    });
  });
}
