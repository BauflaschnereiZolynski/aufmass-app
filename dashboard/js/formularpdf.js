// Abnahmeprotokoll und Regiebericht als PDF (A4 hoch, Vektor, Text suchbar), Aufbau wie die Briefvorlage.
// Blatteinheiten 0,1 mm: Breite 2100, Höhe 2970.

import { pdfVektor, PdfKontext } from './pdf.js';
import { unterschriftZeichnen } from './unterschrift.js';

const FIRMA = 'Zolynski Bauflaschnerei GmbH';
// Fußzeile wie Briefvorlage, ohne Bankverbindung: Diese Datei liegt öffentlich im Netz, und die Formulare fordern kein Geld an.
const FUSS = [
  [FIRMA, 'Auf der Höhe 45', '73529 Schwäbisch Gmünd-Straßdorf'],
  ['Geschäftsführer Stefan Zolynski', 'Amtsgericht Ulm HRB 701471', 'USt-IdNr. DE174358738'],
  ['Tel. 07171 44125 · Fax 07171 44170', 'info@bauflaschnerei-zolynski.de', 'www.bauflaschnerei-zolynski.de'],
];
const RAND_L = 200, RAND_R = 1900, BREITE = RAND_R - RAND_L, OBEN = 150, UNTEN = 2680;
const BLAU = '#303F70', GRAU = '#52606d', SCHWARZ = '#1f2933';

export const ERGEBNIS = {
  ohne: 'Die Leistung wird ohne Mängel abgenommen.',
  maengel: 'Die Leistung wird unter Vorbehalt der unten aufgeführten Mängel abgenommen.',
  verweigert: 'Die Abnahme wird verweigert.',
};

let logoBild = null;
async function logoLaden() {
  if (logoBild) return logoBild;
  const img = new Image();
  img.src = new URL('../icons/logo.svg', import.meta.url).href;
  try { await img.decode(); } catch { return null; }
  const c = document.createElement('canvas');
  c.width = 2000; c.height = Math.round(2000 * (img.naturalHeight || 121) / (img.naturalWidth || 619));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  logoBild = c;
  return c;
}

export const datumDe = (iso) => String(iso || '').split('-').reverse().join('.');
export const zahlDe = (n) => String(Math.round(n * 100) / 100).replace('.', ',');

/** Zeilenumbruch nach Breite; überlange Wörter werden geteilt */
export function umbrechen(k, text, breite) {
  const passt = (t) => k.measureText(t).width <= breite;
  const zeilen = [];
  for (const absatz of String(text).split('\n')) {
    let zeile = '';
    for (let wort of absatz.split(/\s+/).filter(Boolean)) {
      if (zeile && passt(zeile + ' ' + wort)) { zeile += ' ' + wort; continue; }
      if (zeile) { zeilen.push(zeile); zeile = ''; }
      while (!passt(wort)) {
        let n = wort.length - 1;
        while (n > 1 && !passt(wort.slice(0, n))) n--;
        if (n < 1) break;
        zeilen.push(wort.slice(0, n));
        wort = wort.slice(n);
        if (wort.length < 2) break;
      }
      zeile = wort;
    }
    zeilen.push(zeile);
  }
  return zeilen;
}

/**
 * @param {object} f {art: 'abnahme'|'regie', baustelle, projektNr, kunde, adresse, datum (JJJJ-MM-TT), bemerkung,
 *   abnahme: leistung, ergebnis, grund, maengel: [{text, frist, fotos: [Bild]}],
 *   regie: arbeiten, stunden: [{name, stunden}], material: [{menge, text}],
 *   kundeUnterschrift: {name, daten} | null, monteurUnterschrift: {name, daten}}
 * @returns {Promise<Blob>}
 */
export async function formularPdf(f) {
  const logo = await logoLaden();
  const mess = new PdfKontext(() => null);
  const seiten = [[]];
  let y = OBEN;
  const cmd = (fn) => seiten[seiten.length - 1].push(fn);
  const neueSeite = () => { seiten.push([]); y = OBEN + 60; };
  const platz = (h) => { if (y + h > UNTEN) neueSeite(); };
  const schrift = (groesse, fett) => `${fett ? 'bold ' : ''}${groesse}px Helvetica`;

  const text = (t, { groesse = 34, fett = false, farbe = SCHWARZ, x = RAND_L, breite = RAND_R - x } = {}) => {
    mess.font = schrift(groesse, fett);
    for (const zeile of umbrechen(mess, t, breite)) {
      platz(groesse * 1.35);
      const yy = y + groesse;
      cmd((k) => { k.font = schrift(groesse, fett); k.fillStyle = farbe; k.textAlign = 'left'; k.fillText(zeile, x, yy); });
      y += groesse * 1.35;
    }
  };
  const linie = (farbe = '#c9ced6') => { const yy = y; cmd((k) => { k.strokeStyle = farbe; k.lineWidth = 3; k.beginPath(); k.moveTo(RAND_L, yy); k.lineTo(RAND_R, yy); k.stroke(); }); };
  const titel = (t) => { platz(170); y += 34; text(t, { groesse: 38, fett: true, farbe: BLAU }); y += 8; };
  /** Tabellenzeile: Spalten [{t, x, b, rechts}]; eine Zeile bleibt beisammen, sehr lange laufen auf die nächste Seite */
  const zeile = (spalten, { fett = false, farbe = SCHWARZ } = {}) => {
    mess.font = schrift(32, fett);
    const teile = spalten.map(s => umbrechen(mess, s.t, s.b));
    const hoehe = Math.max(...teile.map(t => t.length)) * 43;
    platz(Math.min(hoehe, 900) + 20);
    for (let i = 0; i < hoehe / 43; i++) {
      platz(63);
      const yy = y + 36;
      spalten.forEach((s, n) => {
        const t = teile[n][i];
        if (t) cmd((k) => { k.font = schrift(32, fett); k.fillStyle = farbe; k.textAlign = s.rechts ? 'right' : 'left'; k.fillText(t, s.rechts ? s.x + s.b : s.x, yy); });
      });
      y += 43;
    }
    y += 10; linie(); y += 10;
  };

  // ---- Kopf: Logo oben rechts, 95 mm breit
  if (logo) {
    const lw = 950, lh = lw * logo.height / logo.width;
    cmd((k) => k.drawImage(logo, RAND_R - lw, OBEN, lw, lh));
    y = OBEN + lh + 80;
  }
  const name = f.art === 'abnahme' ? 'Abnahmeprotokoll' : 'Regiebericht';
  text(name, { groesse: 56, fett: true, farbe: BLAU });
  y += 24;
  for (const [a, b] of [['Auftraggeber', f.kunde], ['Bauvorhaben', f.baustelle], ['Ort', f.adresse], ['Projekt-Nr.', f.projektNr],
    ['Datum', datumDe(f.datum)], ['Auftragnehmer', FIRMA]]) {
    if (!b) continue;
    platz(46);
    const yy = y + 32;
    cmd((k) => { k.font = schrift(32, true); k.fillStyle = GRAU; k.textAlign = 'left'; k.fillText(a, RAND_L, yy); });
    text(b, { groesse: 32, x: RAND_L + 380 });
  }
  y += 24; linie(BLAU);

  const fotos = [];
  if (f.art === 'abnahme') {
    titel('Abgenommene Leistung');
    text(f.leistung);
    titel('Ergebnis');
    text(ERGEBNIS[f.ergebnis], { fett: true });
    if (f.ergebnis === 'verweigert') text(`Grund: ${f.grund}`);
    if (f.maengel?.length) {
      titel('Mängel');
      zeile([{ t: 'Nr.', x: RAND_L, b: 80 }, { t: 'Mangel', x: RAND_L + 100, b: 1000 }, { t: 'Beseitigen bis', x: RAND_L + 1140, b: 260 }, { t: 'Fotos', x: RAND_L + 1430, b: 270 }], { fett: true, farbe: GRAU });
      f.maengel.forEach((m, i) => {
        const nummern = (m.fotos || []).map((bild) => { fotos.push({ bild, text: `Bild ${fotos.length + 1}, Mangel ${i + 1}: ${m.text}` }); return fotos.length; });
        zeile([{ t: String(i + 1), x: RAND_L, b: 80 }, { t: m.text, x: RAND_L + 100, b: 1000 }, { t: datumDe(m.frist), x: RAND_L + 1140, b: 260 },
          { t: nummern.length ? `Bild ${nummern.join(', ')}` : '', x: RAND_L + 1430, b: 270 }]);
      });
    }
  } else {
    titel('Ausgeführte Arbeiten');
    text(f.arbeiten);
    if (f.stunden.length) {
      titel('Arbeitsstunden');
      const spalten = (a, b) => [{ t: a, x: RAND_L, b: 1300 }, { t: b, x: RAND_R - 300, b: 300, rechts: true }];
      zeile(spalten('Mitarbeiter', 'Stunden'), { fett: true, farbe: GRAU });
      for (const s of f.stunden) zeile(spalten(s.name, zahlDe(s.stunden)));
      zeile(spalten('Summe', zahlDe(f.stunden.reduce((a, s) => a + s.stunden, 0))), { fett: true });
    }
    if (f.material.length) {
      titel('Material');
      const spalten = (a, b) => [{ t: a, x: RAND_L, b: 300 }, { t: b, x: RAND_L + 340, b: 1360 }];
      zeile(spalten('Menge', 'Bezeichnung'), { fett: true, farbe: GRAU });
      for (const m of f.material) zeile(spalten(m.menge, m.text));
    }
  }
  if (f.bemerkung) { titel('Bemerkungen'); text(f.bemerkung); }

  // ---- Unterschriften nebeneinander, bleiben zusammen auf einer Seite
  platz(470);
  y += 40;
  const erklaerung = f.art === 'abnahme' ? 'Mit den Angaben in diesem Protokoll einverstanden:' : 'Arbeiten, Stunden und Material bestätigt:';
  cmd(((yy) => (k) => { k.font = schrift(30); k.fillStyle = SCHWARZ; k.textAlign = 'left'; k.fillText(erklaerung, RAND_L, yy); })(y + 30));
  y += 60;
  const spalte = (x, kopf, u) => {
    const y0 = y, b = 800, h = 220;
    cmd((k) => {
      k.font = schrift(30, true); k.fillStyle = BLAU; k.textAlign = 'left'; k.fillText(kopf, x, y0 + 30);
      if (u) {
        const v = u.daten.verhaeltnis || 3, w = Math.min(b, h * v);
        unterschriftZeichnen(k, u.daten, x, y0 + 50 + h - w / v, w, w / v, '#14213d', 5);
      } else { k.font = schrift(30); k.fillStyle = SCHWARZ; k.fillText('Hat nicht unterschrieben.', x, y0 + 200); }
      k.strokeStyle = '#9aa5b1'; k.lineWidth = 3; k.beginPath(); k.moveTo(x, y0 + 280); k.lineTo(x + b, y0 + 280); k.stroke();
      if (u) { k.font = schrift(28); k.fillStyle = GRAU; k.fillText(`${u.name}, ${datumDe(f.datum)}`, x, y0 + 320); }
    });
  };
  spalte(RAND_L, 'Auftraggeber', f.kundeUnterschrift);
  spalte(RAND_L + 900, `Für ${FIRMA}`, f.monteurUnterschrift);

  // ---- Fotos: vier je Seite, zweispaltig, Beschriftung darunter
  fotos.forEach((o, i) => {
    if (i % 4 === 0) { neueSeite(); text('Fotos zu den Mängeln', { groesse: 38, fett: true, farbe: BLAU }); y += 20; }
    const x = RAND_L + (i % 2) * 870, y0 = y + (i % 4 > 1 ? 1130 : 0), b = 830, h = 960;
    const s = Math.min(b / o.bild.width, h / o.bild.height), w = o.bild.width * s, hh = o.bild.height * s;
    mess.font = schrift(28);
    const zeilen = umbrechen(mess, o.text, b);
    if (zeilen.length > 3) { zeilen.length = 3; zeilen[2] = zeilen[2].slice(0, -3) + '…'; }
    cmd((k) => {
      k.drawImage(o.bild, x, y0, w, hh);
      k.font = schrift(28); k.fillStyle = SCHWARZ; k.textAlign = 'left';
      zeilen.forEach((z, n) => k.fillText(z, x, y0 + hh + 40 + n * 36));
    });
  });

  // ---- Fußzeile je Seite
  const kennung = `${name} ${f.baustelle}, ${datumDe(f.datum)}`;
  return pdfVektor(seiten.length, (k, i) => {
    for (const fn of seiten[i]) fn(k);
    k.strokeStyle = '#c9ced6'; k.lineWidth = 2; k.beginPath(); k.moveTo(RAND_L, 2770); k.lineTo(RAND_R, 2770); k.stroke();
    k.font = schrift(22); k.fillStyle = GRAU; k.textAlign = 'left';
    FUSS.forEach((sp, n) => sp.forEach((t, m) => k.fillText(t, RAND_L + n * 600, 2805 + m * 30)));
    if (i) k.fillText(kennung, RAND_L, OBEN);
    k.textAlign = 'right'; k.fillText(`Seite ${i + 1} von ${seiten.length}`, RAND_R, i ? OBEN : 2745);
  }, { titel: kennung, autor: FIRMA });
}
