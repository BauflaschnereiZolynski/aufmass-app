// Test der Formulare (Abnahme, Regiebericht) in der Vorschau mit Beispieldaten. Start: node tests/formulare.js
// AUSGABE=<Ordner> legt PDFs und Bildschirmfotos ab.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const WURZEL = path.join(__dirname, '..'), AUSGABE = process.env.AUSGABE;
const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/json', '.woff2': 'font/woff2' };

(async () => {
  const server = http.createServer((q, a) => {
    const f = path.join(WURZEL, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
    if (!f.startsWith(WURZEL) || !fs.existsSync(f)) { a.writeHead(404).end(); return; }
    a.writeHead(200, { 'content-type': TYP[path.extname(f)] || 'application/octet-stream' }).end(fs.readFileSync(f));
  }).listen(0);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 800 }, hasTouch: true });
  const fehler = [];
  p.on('pageerror', e => fehler.push(e.message));
  p.on('dialog', d => d.accept());
  const bild = (n) => AUSGABE && p.screenshot({ path: `${AUSGABE}/${n}.png` });
  try {
    await p.goto(`http://localhost:${server.address().port}/?demo=1`);
    await p.getByRole('button', { name: /Laufende Projekte/ }).first().click();
    await p.locator('#listeBaustellen button', { hasText: 'Beispiel Bv. Muster' }).first().click();
    await p.locator('#kacheln button', { hasText: 'Abnahme' }).click();
    await bild('ordner');
    const dlg = p.locator('#dlgFormular'), sp = dlg.locator('[data-speichern]'), meldung = dlg.locator('.fehler');
    const unterschreiben = async (wer) => {
      const c = dlg.locator(`[data-wer=${wer}] canvas`);
      await c.scrollIntoViewIfNeeded();
      const r = await c.boundingBox();
      await p.mouse.move(r.x + r.width * .15, r.y + r.height * .6); await p.mouse.down();
      for (const [x, y] of [[.25, .2], [.3, .75], [.4, .35], [.5, .7], [.7, .4], [.85, .65]]) await p.mouse.move(r.x + r.width * x, r.y + r.height * y, { steps: 5 });
      await p.mouse.up();
    };
    const pdfHolen = async (anfang) => {
      await p.waitForFunction(() => !document.getElementById('dlgFormular'));
      const [name, daten] = await p.evaluate(async (a) => {
        const l = (await (await import('./js/demo.js')).inhalt('04_Baustellen/Laufende Projekte/Beispiel Bv. Muster/08 Abnahme & Mängel')).filter(d => d.name.startsWith(a)).pop();
        return [l.name, [...new Uint8Array(await (await fetch(l.url)).arrayBuffer())]];
      }, anfang);
      const pdf = Buffer.from(daten);
      if (AUSGABE) fs.writeFileSync(`${AUSGABE}/${anfang}.pdf`, pdf);
      assert(pdf.toString('latin1').startsWith('%PDF'));
      return { name, seiten: (pdf.toString('latin1').match(/\/Type \/Page /g) || []).length };
    };

    // Regiebericht
    await p.getByRole('button', { name: 'Regiebericht' }).click();
    assert.deepEqual(await dlg.evaluate(d => ['kunde', 'baustelle', 'adresse', 'projektNr'].map(n => d.querySelector(`[name=${n}]`).value)),
      ['Beispiel', 'Beispiel Bv. Muster', 'Marktplatz 1, 73525 Schwäbisch Gmünd', '204998'], 'vorausgefüllt');
    await bild('regie');
    await sp.click(); assert.match(await meldung.textContent(), /Arbeiten/);
    await dlg.locator('[name=arbeiten]').fill('Traufblech am Bestand angepasst.\nFallrohr versetzt und neu befestigt.');
    await dlg.locator('[data-f=name]').fill('Marvin Beispiel');
    await dlg.locator('[data-f=stunden]').fill('viel');
    await sp.click(); assert.match(await meldung.textContent(), /Stunden/);
    await dlg.locator('[data-f=stunden]').fill('2,5');
    await dlg.locator('[data-neu=stunde]').click();
    await dlg.locator('[data-f=name]').nth(1).fill('Kai Beispiel'); await dlg.locator('[data-f=stunden]').nth(1).fill('3');
    await dlg.locator('[data-f=menge]').fill('6 m'); await dlg.locator('[data-f=text]').fill('Fallrohr Titanzink DN 100');
    await dlg.locator('[name=kundeName]').fill('Max Beispiel'); await dlg.locator('[name=monteurName]').fill('Marvin Beispiel');
    await sp.click(); assert.match(await meldung.textContent(), /Unterschrift des Kunden fehlt/);
    await unterschreiben('kunde');
    // Zurück-Taste oder "Später weiter": Eingaben und Unterschrift bleiben
    await dlg.locator('[data-zu]').click();
    await p.getByRole('button', { name: 'Regiebericht' }).click();
    assert.equal(await dlg.locator('[data-f=stunden]').first().inputValue(), '2,5');
    await unterschreiben('monteur');
    await bild('regie_unten');
    await sp.click();
    let r = await pdfHolen('Regiebericht');
    assert.match(r.name, /^Regiebericht Beispiel Bv\. Muster \d{4} \d{4}-\d{2}-\d{2}\.pdf$/); assert.equal(r.seiten, 1);

    // Abnahme mit Mängeln und Fotos, Kunde unterschreibt nicht
    await p.getByRole('button', { name: 'Abnahme', exact: true }).click();
    await dlg.locator('[name=leistung]').fill('Blechdach Nebengebäude mit Traufe und Ortgang');
    await sp.click(); assert.match(await meldung.textContent(), /Ergebnis/);
    await dlg.locator('[value=maengel]').check();
    await dlg.locator('[data-liste=mangel] textarea').fill('Kratzer an der Traufe Nordseite, Blech austauschen und den Anschluss an die bestehende Rinne nacharbeiten');
    await dlg.locator('[data-f=frist]').fill('2027-01-15');
    const foto = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 2400; c.height = 1600; const k = c.getContext('2d'); k.fillStyle = '#7d8794'; k.fillRect(0, 0, 2400, 1600); k.fillStyle = '#b8693a'; k.fillRect(300, 300, 900, 700); return c.toDataURL('image/jpeg').split(',')[1]; });
    const datei = { name: 'f.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(foto, 'base64') };
    await dlg.locator('.mangel input[multiple]').setInputFiles([datei, datei, datei, datei, datei]);
    await dlg.locator('.fbild').nth(4).waitFor();
    await dlg.locator('[name=ohneKunde]').check();
    await dlg.locator('[name=monteurName]').fill('Marvin Beispiel');
    await unterschreiben('monteur');
    await bild('abnahme');
    await dlg.locator('[value=maengel]').scrollIntoViewIfNeeded(); await bild('abnahme_oben');
    await sp.click();
    r = await pdfHolen('Abnahmeprotokoll');
    assert.equal(r.seiten, 3, 'eine Seite Text, fünf Fotos auf zwei Seiten');

    // Langer Text läuft auf weitere Seiten, überlange Wörter werden geteilt
    const lang = await p.evaluate(async () => {
      const m = await import('./js/formularpdf.js');
      const blob = await m.formularPdf({ art: 'regie', kunde: 'K', baustelle: 'B', datum: '2026-12-24', arbeiten: 'Wort '.repeat(1500) + 'x'.repeat(400), stunden: [], material: Array.from({ length: 40 }, (_, i) => ({ menge: '1', text: 'Teil ' + i })), monteurUnterschrift: { name: 'M', daten: { striche: [[[0, 0], [1, 1]]], verhaeltnis: 3 } } });
      return [...new Uint8Array(await blob.arrayBuffer())];
    });
    if (AUSGABE) fs.writeFileSync(`${AUSGABE}/Lang.pdf`, Buffer.from(lang));
    assert.deepEqual(fehler, []);
    console.log('Formulare: alles bestanden.');
  } catch (e) { await bild('fehler'); console.error('FEHLER', e.message, fehler); process.exitCode = 1; } finally { await b.close(); server.close(); }
})();
