const CACHE = 'ri-v23';
const FILES = ['./', 'index.html', 'css/style.css', 'js/core.js', 'js/observations.js', 'js/report.js', 'js/export-docx.js', 'js/preview.js', 'js/app.js', 'js/tc-config.js', 'js/tc-core.js', 'js/tc-docx.js', 'js/tc-app.js', 'js/ecoles-core.js', 'js/ecoles-export.js', 'js/annuaire-stat.js', 'js/ecoles.js', 'js/nav.js', 'js/years.js', 'js/android.js', 'js/xlsx-lite.js', 'js/contacts-core.js', 'js/contacts.js', 'js/pers-core.js', 'js/pers-export.js', 'js/pers.js', 'vendor/docx.iife.js', 'manifest.json', 'icon.svg', 'icons/icon-64.png', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/logo-home.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(ch => ch.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
