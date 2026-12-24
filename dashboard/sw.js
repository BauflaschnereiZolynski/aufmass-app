// Service Worker: hält das Dashboard ohne Netz startbar.
// Bei jeder neuen Version VERSION hochzählen.
const VERSION = 'dashboard-v38';
const DATEIEN = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/graph.js', 'js/config.js', 'js/warteschlange.js', 'js/demo.js',
  'js/formulare.js', 'js/formularpdf.js', 'js/unterschrift.js', 'js/pdf.js',
  'lib/msal-browser.min.js', 'lib/pdf.min.mjs', 'lib/pdf.worker.min.mjs', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/logo.svg',
  'fonts/barlow-latin-400-normal.woff2', 'fonts/barlow-latin-500-normal.woff2', 'fonts/barlow-latin-600-normal.woff2',
  'fonts/barlow-semi-condensed-latin-600-normal.woff2', 'fonts/barlow-semi-condensed-latin-700-normal.woff2'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(DATEIEN.map(d => new Request(d, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('dashboard-') && n !== VERSION).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // Anmeldung und SharePoint nie anfassen. Die Aufmaß-App liegt außerhalb dieses Ordners
  // und hat ihren eigenen Service Worker.
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    // 'no-cache': immer beim Server nachfragen, statt bis zu 10 Minuten alte Dateien des Browsers zu nehmen.
    // Unveränderte Dateien kommen dabei nicht neu, der Server bestätigt sie nur.
    fetch(e.request, { cache: 'no-cache' }).then((r) => {
      const kopie = r.clone();
      caches.open(VERSION).then(c => c.put(e.request, kopie));
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
