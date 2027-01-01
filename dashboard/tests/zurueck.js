// Test (v41): Aus der Zeichen-App zurück landet man im Ordner, aus dem man kam. Mit Zurück-Taste und Knopf. Start: node tests/zurueck.js
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const DASH = path.join(__dirname, '..'), APP = [path.join(DASH, '../aufmass_app'), path.join(DASH, '..')].find(p => fs.existsSync(path.join(p, 'js/attika.js')));
const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };

(async () => {
  const server = http.createServer((q, a) => {
    const u = new URL(q.url, 'http://x'), pfad = decodeURIComponent(u.pathname);
    // Die Zeichen-App kennt die Vorschau nicht: zurück ins Dashboard immer mit Beispieldaten
    if (pfad === '/dashboard/' && !u.searchParams.has('demo')) { a.writeHead(302, { location: '/dashboard/?demo=1' }).end(); return; }
    const f = (pfad.startsWith('/dashboard/') ? DASH + pfad.slice(10) : APP + pfad).replace(/\/$/, '/index.html');
    if (!fs.existsSync(f)) { a.writeHead(404).end(); return; }
    a.writeHead(200, { 'content-type': TYP[path.extname(f)] || 'application/octet-stream' }).end(fs.readFileSync(f));
  }).listen(0);
  const b = await chromium.launch(), fehler = [];
  try {
    for (const art of ['Taste', 'Knopf']) {
      const c = await b.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' }), p = await c.newPage();
      p.setDefaultTimeout(12000); p.on('pageerror', e => fehler.push(e.message));
      const ordner = p.locator('#aktionen button', { hasText: 'Aufmaßblatt' });
      await p.goto(`http://localhost:${server.address().port}/dashboard/?demo=1`);
      await p.getByRole('button', { name: /Laufende Projekte/ }).first().click();
      await p.locator('#listeBaustellen button', { hasText: 'Beispiel Bv. Muster' }).first().click();
      await p.getByText('04 Aufmaß').first().click();
      await (art === 'Taste' ? ordner : p.locator('#aktionen button', { hasText: 'Dachfläche' })).click();
      await p.waitForFunction(() => window.aufmassApp && !location.pathname.startsWith('/dashboard'));
      if (art === 'Taste') { await p.waitForTimeout(300); await p.mouse.click(700, 500); await p.goBack(); }
      else { await p.locator('dialog[open]').first().waitFor(); await p.keyboard.press('Escape'); await p.click('#btnDashboard'); }
      await p.waitForURL(/dashboard/); await ordner.waitFor();
      // noch ein Schritt zurück: Baustelle ohne Ordner. Neu geladen bleibt es dabei
      await p.mouse.click(5, 795); await p.waitForTimeout(150); await p.goBack(); await ordner.waitFor({ state: 'hidden' });
      assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('dashboard-zustand')).baustelle), 'Beispiel Bv. Muster', art);
      await p.reload(); await p.getByText('04 Aufmaß').first().waitFor(); assert.equal(await ordner.count(), 0, 'gilt nur einmal');
      await c.close();
    }
    assert.deepEqual(fehler, []);
    console.log('ok Zurück aus der Zeichen-App');
  } catch (e) { console.error(e, fehler); process.exitCode = 1; } finally { await b.close(); server.close(); }
})();
