// Nachweis der Unterweisung als PDF (A4 hoch, Vektor, Text suchbar).
// Blatteinheiten 0,1 mm: Breite 2100, Höhe 2970.

import { pdfVektor, PdfKontext } from './pdf.js';
import { unterschriftZeichnen } from './unterschrift.js';
import { CONFIG } from './config.js';

const RAND_L = 200, RAND_R = 1900, OBEN = 150, UNTEN = 2700;
const BLAU = '#303F70', GRAU = '#52606d', SCHWARZ = '#1f2933';

let logoBild = null;
/** Logo einmal in hoher Auflösung auf ein Canvas bringen (aus der SVG-Vorlage) */
async function logoLaden() {
  if (logoBild) return logoBild;
  const img = new Image();
  img.src = new URL('../icons/logo.svg', import.meta.url).href;
  try { await img.decode(); } catch { return null; }
  const c = document.createElement('canvas');
  const breite = 2000;
  c.width = breite; c.height = Math.round(breite * (img.naturalHeight || 121) / (img.naturalWidth || 619));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  logoBild = c;
  return c;
}

export const datumText = (d) => new Date(d).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
const zeitText = (d) => new Date(d).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

/** Zeilenumbruch nach Breite (Blatteinheiten) */
function umbrechen(k, text, breite) {
  const zeilen = [];
  for (const absatz of String(text).split('\n')) {
    let zeile = '';
    for (const wort of absatz.split(/\s+/).filter(Boolean)) {
      const probe = zeile ? zeile + ' ' + wort : wort;
      if (k.measureText(probe).width > breite && zeile) { zeilen.push(zeile); zeile = wort; } else zeile = probe;
    }
    zeilen.push(zeile);
  }
  return zeilen;
}

/**
 * Baut den Nachweis.
 * @param {object} n {person, datum, module:[{titel, gb, stand, punkte, fragenAnzahl, fehler, persoenlich, bestaetigt, art}],
 *   rueckfragen:[{frage, antwort}], unterschriftMa, unterweisender:{name}, unterschriftUw}
 * @returns {Promise<Blob>}
 */
export async function nachweisPdf(n) {
  const logo = await logoLaden();
  const mess = new PdfKontext(() => null);
  // Seiten als Liste von Zeichenbefehlen aufbauen, damit "Seite x von y" stimmt
  const seiten = [[]];
  let y = 0;
  const neueSeite = () => { seiten.push([]); y = OBEN + 120; };
  const cmd = (f) => seiten[seiten.length - 1].push(f);
  const platz = (h) => { if (y + h > UNTEN) neueSeite(); };

  const text = (t, { groesse = 34, fett = false, farbe = SCHWARZ, x = RAND_L, breite = RAND_R - RAND_L, abstand = 1.35, einzug = 0 } = {}) => {
    mess.font = `${fett ? 'bold ' : ''}${groesse}px Helvetica`;
    const zeilen = umbrechen(mess, t, breite - einzug);
    for (const z of zeilen) {
      platz(groesse * abstand);
      const yy = y + groesse;
      cmd((k) => { k.font = `${fett ? 'bold ' : ''}${groesse}px Helvetica`; k.fillStyle = farbe; k.textBaseline = 'alphabetic'; k.textAlign = 'left'; k.fillText(z, x + einzug, yy); });
      y += groesse * abstand;
    }
  };
  const punkt = (t) => {
    mess.font = '30px Helvetica';
    const zeilen = umbrechen(mess, t, RAND_R - RAND_L - 50);
    zeilen.forEach((z, i) => {
      platz(30 * 1.35);
      const yy = y + 30;
      cmd((k) => { k.font = '30px Helvetica'; k.fillStyle = SCHWARZ; k.textAlign = 'left'; if (!i) k.fillText('•', RAND_L + 10, yy); k.fillText(z, RAND_L + 50, yy); });
      y += 30 * 1.35;
    });
  };
  const linie = (farbe = '#c9ced6') => { const yy = y; cmd((k) => { k.strokeStyle = farbe; k.lineWidth = 3; k.beginPath(); k.moveTo(RAND_L, yy); k.lineTo(RAND_R, yy); k.stroke(); }); };

  // ---- Kopf erste Seite: Logo oben rechts 95 mm breit
  y = OBEN;
  if (logo) {
    const lw = 950, lh = lw * logo.height / logo.width;
    cmd((k) => k.drawImage(logo, RAND_R - lw, OBEN, lw, lh));
    y = OBEN + lh + 80;
  }
  text('Nachweis über die Unterweisung im Arbeitsschutz', { groesse: 52, fett: true, farbe: BLAU });
  text('nach § 12 Arbeitsschutzgesetz und § 4 DGUV Vorschrift 1', { groesse: 30, farbe: GRAU });
  y += 30;

  // ---- Angaben
  const angaben = [
    ['Betrieb', `${CONFIG.firma}, ${CONFIG.anschrift}`],
    ['Unterwiesene Person', n.person.name],
    ['Datum und Uhrzeit', `${datumText(n.datum)}, ${zeitText(n.datum)} Uhr`],
    ['Unterwiesen durch', n.unterweisender.name],
    ['Grundlage', `Gefährdungsbeurteilung (${[...new Set(n.module.map(m => m.stand))].join(', ')}), Betriebsanweisungen`],
    ['Form', 'Unterweisung am Tablet mit Verständnisprüfung, Rückfragen und persönlichem Abschlussgespräch'],
  ];
  for (const [a, b] of angaben) {
    const y0 = y;
    cmd((k) => { k.font = 'bold 30px Helvetica'; k.fillStyle = GRAU; k.textAlign = 'left'; k.fillText(a, RAND_L, y0 + 30); });
    text(b, { groesse: 30, x: RAND_L + 470, breite: RAND_R - RAND_L - 470 });
  }
  y += 25; linie(BLAU); y += 35;

  // ---- Module
  text(`Inhalte (${n.module.length} ${n.module.length === 1 ? 'Thema' : 'Themen'})`, { groesse: 38, fett: true, farbe: BLAU });
  y += 10;
  n.module.forEach((m, i) => {
    platz(200);
    text(`${i + 1}. ${m.titel}`, { groesse: 34, fett: true });
    text(`Gefährdungsbeurteilung Zeile ${m.gb}. Anlass: ${m.art}.`, { groesse: 26, farbe: GRAU });
    y += 6;
    for (const p of m.punkte) punkt(p);
    const fehlerText = m.fehler ? `, ${m.fehler} ${m.fehler === 1 ? 'Antwort' : 'Antworten'} zunächst falsch, nach Erklärung richtig beantwortet` : ', alle beim ersten Mal richtig';
    text(`Verständnisprüfung: ${m.fragenAnzahl} von ${m.fragenAnzahl} Fragen richtig beantwortet${fehlerText}.`, { groesse: 28, farbe: BLAU, einzug: 50 });
    if (m.persoenlich) text(`${m.bestaetigt ? '[x]' : '[ ]'} Vom Unterweisenden bestätigt: ${m.persoenlich}.`, { groesse: 28, farbe: BLAU, einzug: 50 });
    y += 22;
  });

  // ---- Rückfragen
  platz(160); linie(); y += 30;
  text('Rückfragen', { groesse: 38, fett: true, farbe: BLAU });
  if (!n.rueckfragen.length) text('Keine Rückfragen gestellt. Die Möglichkeit dazu bestand während der gesamten Unterweisung.', { groesse: 30 });
  for (const r of n.rueckfragen) {
    text(`Frage: ${r.frage}`, { groesse: 30, fett: true });
    text(`Antwort: ${r.antwort}`, { groesse: 30, einzug: 50 });
    y += 10;
  }

  // ---- Unterschriften nebeneinander: links unterwiesene Person, rechts Unterweisender
  const spalte = (x, titel, erklaerung, name, daten, y0) => {
    const breite = 800;
    mess.font = '26px Helvetica';
    const zeilen = umbrechen(mess, erklaerung, breite);
    cmd((k) => {
      k.font = 'bold 30px Helvetica'; k.fillStyle = BLAU; k.textAlign = 'left'; k.fillText(titel, x, y0 + 30);
      k.font = '26px Helvetica'; k.fillStyle = SCHWARZ;
      zeilen.forEach((z, i) => k.fillText(z, x, y0 + 80 + i * 35));
      const yu = y0 + 100 + 4 * 35, h = 200, w = Math.min(breite, h * (daten?.verhaeltnis || 3));
      unterschriftZeichnen(k, daten, x, yu, w, h, '#14213d', 5);
      k.strokeStyle = '#9aa5b1'; k.lineWidth = 3; k.beginPath(); k.moveTo(x, yu + h + 6); k.lineTo(x + breite, yu + h + 6); k.stroke();
      k.font = '26px Helvetica'; k.fillStyle = GRAU;
      k.fillText(`${name}, ${datumText(n.datum)}`, x, yu + h + 44);
    });
  };
  platz(560);
  y += 30;
  const yS = y;
  spalte(RAND_L, 'Unterwiesene Person',
    'Ich habe die oben genannten Inhalte gelesen und verstanden, die Verständnisfragen beantwortet und hatte Gelegenheit, Fragen zu stellen. Ich werde die Schutzmaßnahmen einhalten.',
    n.person.name, n.unterschriftMa, yS);
  spalte(RAND_L + 900, 'Unterweisender',
    'Ich habe die Unterweisung durchgeführt, die Rückfragen beantwortet und die oben bestätigten Punkte persönlich besprochen.',
    n.unterweisender.name, n.unterschriftUw, yS);
  y = yS + 530;

  // ---- Fußzeile je Seite
  const anzahl = seiten.length;
  return pdfVektor(anzahl, (k, i) => {
    for (const f of seiten[i]) f(k);
    k.font = '22px Helvetica'; k.fillStyle = GRAU; k.textAlign = 'left';
    k.strokeStyle = '#c9ced6'; k.lineWidth = 2; k.beginPath(); k.moveTo(RAND_L, 2800); k.lineTo(RAND_R, 2800); k.stroke();
    k.fillText(`${CONFIG.firma}  ·  ${CONFIG.anschrift}`, RAND_L, 2840);
    k.fillText(`Unterweisung ${n.person.name}, ${datumText(n.datum)}`, RAND_L, 2875);
    k.textAlign = 'right';
    k.fillText(`Seite ${i + 1} von ${anzahl}`, RAND_R, 2840);
  }, { titel: `Unterweisung ${n.person.name} ${datumText(n.datum)}`, autor: CONFIG.firma });
}
