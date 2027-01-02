// Service Worker: hält die App offline verfügbar (Baustelle ohne Netz).
// Start immer sofort aus dem Speicher. Im Hintergrund holt er die Dateien neu; hat sich etwas
// geändert, meldet er das der App ("Neue Version, neu laden"). VERSION bei größeren Umbauten hochzählen.
const VERSION = 'aufmass-v91';
const DATEIEN = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/editor.js', 'js/formen.js', 'js/details.js', 'js/zuschnitt.js', 'js/verschnitt.js', 'js/tafelbild.js', 'js/handschrift.js', 'js/profile.js', 'js/winkel.js', 'js/beschriftung.js', 'js/schraffur.js', 'js/kaminkeil.js', 'js/fensterbank.js', 'js/falze.js', 'js/einteilung.js', 'js/haften.js', 'js/windzonen.js', 'js/einteilungsbild.js', 'js/kaminblech.js', 'js/kaminblechbild.js', 'js/ziegelkamin.js', 'js/ziegelkaminbild.js', 'js/ziegelkamindialog.js', 'js/einteilungsdialog.js', 'js/attika.js', 'js/attikabild.js', 'js/attikadialog.js', 'js/attikazeichnen.js', 'js/flaechezeichnen.js', 'js/fassadendetails.js', 'js/standardmasse.js', 'js/eigenstandard.js', 'js/drei.js', 'js/kantpruefung.js', 'js/preis.js', 'js/ziffern.json', 'js/pdf.js', 'js/pdfvektor.js', 'js/graph.js', 'js/speicher.js', 'js/config.js',
  'lib/msal-browser.min.js', 'icons/icon.svg', 'icons/logo.png', 'icons/logo_sv.jpg', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  // am Browser-Zwischenspeicher vorbei laden, damit wirklich die neuen Dateien im Speicher landen
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(DATEIEN.map(d => new Request(d, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('aufmass-') && n !== VERSION).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});

const DASHBOARD = new URL('dashboard/', self.registration.scope).pathname;
const GUTACHTER = new URL('gutachter/', self.registration.scope).pathname;
let geaendertUm = 0; // wann zuletzt eine geänderte Datei geholt wurde
async function melden() {
  geaendertUm = Date.now();
  for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage({ typ: 'neueVersion' });
}
// Die Seite fragt nach dem Start nach, falls die Meldung kam, bevor sie zuhören konnte
self.addEventListener('message', (e) => {
  if (e.data?.typ === 'neuFrage' && geaendertUm > e.data.geladen) e.source?.postMessage({ typ: 'neueVersion' });
});

// Datei im Hintergrund neu holen und ablegen; true, wenn sie sich geändert hat
async function auffrischen(request, alt) {
  const r = await fetch(request.url, { cache: 'no-cache' }); // per Adresse: Seitenaufrufe lassen sich nicht als Request wiederholen
  if (!r || !r.ok) return false;
  const cache = await caches.open(VERSION);
  let anders = false;
  if (alt) {
    const [a, b] = await Promise.all([alt.arrayBuffer(), r.clone().arrayBuffer()]);
    anders = a.byteLength !== b.byteLength;
    if (!anders) { const x = new Uint8Array(a), y = new Uint8Array(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) { anders = true; break; } }
  }
  await cache.put(request, r.clone());
  return anders;
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Anmeldung und SharePoint nie zwischenspeichern
  if (url.pathname.startsWith(DASHBOARD) || url.pathname.startsWith(GUTACHTER)) return; // das Dashboard hat seinen eigenen Service Worker und Speicher
  e.respondWith((async () => {
    const alt = await caches.match(e.request, { ignoreSearch: true });
    if (alt) {
      // sofort aus dem Speicher, Neues im Hintergrund
      e.waitUntil(auffrischen(e.request, alt.clone()).then(anders => { if (anders) return melden(); }).catch(() => {}));
      return alt;
    }
    try {
      const r = await fetch(e.request);
      if (r.ok) { const kopie = r.clone(); caches.open(VERSION).then(c => c.put(e.request, kopie)); }
      return r;
    } catch {
      return new Response('Ohne Netz nicht verfügbar', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  })());
});
