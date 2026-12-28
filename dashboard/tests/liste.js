// Test der Mappenliste (v39) in der Vorschau mit Beispieldaten: Mappen wandern, während das Dashboard offen ist. Start: node tests/liste.js
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const WURZEL = path.join(__dirname, '..');
const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/json', '.woff2': 'font/woff2' };
const LAUFEND = 'Laufende Projekte', FERTIG = 'Abgeschlossene Projekte', MAPPE = 'Beispiel Bv. Muster', ZWEITE = 'Musterkunde Dachrinne 204999';

(async () => {
  const server = http.createServer((q, a) => {
    const f = path.join(WURZEL, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
    if (!f.startsWith(WURZEL) || !fs.existsSync(f)) { a.writeHead(404).end(); return; }
    a.writeHead(200, { 'content-type': TYP[path.extname(f)] || 'application/octet-stream' }).end(fs.readFileSync(f));
  }).listen(0);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  const fehler = [];
  p.on('pageerror', e => fehler.push(e.message));
  // Verschieben am Dashboard vorbei, wie es der PC nach einer Rechnung tut
  const wandern = (name, von, nach) => p.evaluate(async ([n, v, z]) => (await import('./js/demo.js')).mappeVerschieben(`04_Baustellen/${v}/${n}`, `04_Baustellen/${z}`), [name, von, nach]);
  const nachVorn = () => p.evaluate(() => dispatchEvent(new Event('focus')));
  const meldung = async (muster) => { await p.locator('#meldung', { hasText: muster }).waitFor({ timeout: 5000 }); };
  const zustand = () => p.evaluate(() => JSON.parse(localStorage.getItem('dashboard-zustand')));
  const wechseln = async (ziel) => {
    await p.getByRole('button', { name: 'Bereich wechseln' }).click();
    await p.locator('#dlgBereich .bereichwahl button', { hasText: ziel }).click();
  };
  const liste = p.locator('#listeBaustellen');
  try {
    await p.clock.install();
    await p.goto(`http://localhost:${server.address().port}/?demo=1`);
    await p.getByRole('button', { name: /Laufende Projekte/ }).first().click();

    // Eine andere Mappe wandert: erst nach der Wartezeit lädt die Liste nach
    await liste.locator('button', { hasText: ZWEITE }).first().waitFor();
    await wandern(ZWEITE, LAUFEND, FERTIG);
    await nachVorn(); await p.waitForTimeout(100);
    assert(await liste.getByText(ZWEITE).count(), 'innerhalb von 30 Sekunden kein neues Laden');
    await p.clock.fastForward(31000); await nachVorn();
    await liste.getByText(ZWEITE).first().waitFor({ state: 'detached' });

    // Die offene Mappe wandert: solange ein Fenster offen ist bleibt alles, danach geht das Dashboard mit
    await liste.locator('button', { hasText: MAPPE }).first().click();
    await wandern(MAPPE, LAUFEND, FERTIG);
    await p.getByRole('button', { name: 'Bereich wechseln' }).click();
    await p.clock.fastForward(31000); await nachVorn(); await p.waitForTimeout(100);
    assert.equal((await zustand()).bereich, LAUFEND, 'Fenster offen: nichts ändern');
    await p.keyboard.press('Escape');
    await nachVorn();
    await meldung(/liegt jetzt in .*Abgeschlossene Projekte/);
    assert.deepEqual(await zustand(), { bereich: FERTIG, baustelle: MAPPE });

    // Ohne Berührung: der Takt von 5 Minuten holt die Änderung
    await wandern(MAPPE, FERTIG, LAUFEND);
    await p.clock.runFor(361000);
    await p.waitForFunction((x) => JSON.parse(localStorage.getItem('dashboard-zustand')).bereich === x, LAUFEND);

    // "Bereich wechseln" mit alter Liste: Mappe liegt schon im Ziel
    await wandern(MAPPE, LAUFEND, FERTIG);
    await wechseln(FERTIG);
    await meldung(/liegt schon in .*Abgeschlossene Projekte/);
    assert.deepEqual(await zustand(), { bereich: FERTIG, baustelle: MAPPE });

    // ... oder in einem dritten Bereich
    await wandern(MAPPE, FERTIG, 'Abrechnen');
    await wechseln(LAUFEND);
    await meldung(/wurde schon verschoben und liegt in .*Abrechnen/);
    await wechseln(LAUFEND);
    await meldung(/liegt jetzt in .*Laufende Projekte/);

    // Mappe ganz weg: klare Meldung statt Verschieben
    await p.evaluate(async (n) => { const l = await (await import('./js/demo.js')).eigeneJson(); l.projekte.splice(l.projekte.findIndex(x => x.projekt === n), 1); }, MAPPE);
    await wechseln(FERTIG);
    await meldung(/kein Ordner gefunden/);
    await p.clock.fastForward(31000); await nachVorn();
    await meldung(/liegt nicht mehr in/);
    assert.equal((await zustand()).baustelle, null);

    assert.deepEqual(fehler, []);
    console.log('ok Mappenliste');
  } catch (e) { console.error(e, fehler); process.exitCode = 1; } finally { await b.close(); server.close(); }
})();
