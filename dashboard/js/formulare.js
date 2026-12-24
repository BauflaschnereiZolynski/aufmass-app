// Formulare im Ordner "08 Abnahme & Mängel" (v38, Stefan 24.12.2026): Abnahmeprotokoll und Regiebericht.
// Kunde und Monteur unterschreiben am Tablet, das PDF landet im Ordner der Baustelle (ohne Netz in der Warteschlange).
// Es wird nichts verschickt, und Preise kommen nicht vor.

import { Unterschrift } from './unterschrift.js';
import { formularPdf, ERGEBNIS } from './formularpdf.js';

const TITEL = { abnahme: 'Abnahmeprotokoll', regie: 'Regiebericht' };
let offen = null; // {schluessel, dialog}: angefangenes Formular bleibt bis zum Speichern oder Verwerfen erhalten

const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

/** "2,5" oder "2.5" als Zahl; null, wenn es keine Stundenzahl ist */
export function stundenLesen(t) {
  const m = String(t).trim().match(/^(\d{1,3})(?:[.,](\d{1,2}))?$/);
  const n = m ? Number(`${m[1]}.${m[2] || 0}`) : 0;
  return n > 0 ? n : null;
}

/** Foto verkleinert merken (lange Seite höchstens 1600 Pixel), damit das PDF auch ohne gutes Netz hochgeht */
async function fotoLesen(datei) {
  const url = URL.createObjectURL(datei);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const f = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * f)); c.height = Math.max(1, Math.round(img.naturalHeight * f));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(url); }
}

const FELDER = {
  abnahme: `
    <label class="breit">Abgenommene Leistung<textarea name="leistung" rows="3"></textarea></label>
    <fieldset class="breit"><legend>Ergebnis</legend>
      <label class="haken"><input type="radio" name="ergebnis" value="ohne"> Abnahme ohne Mängel</label>
      <label class="haken"><input type="radio" name="ergebnis" value="maengel"> Abnahme mit Mängeln</label>
      <label class="haken"><input type="radio" name="ergebnis" value="verweigert"> Abnahme verweigert</label>
    </fieldset>
    <label class="breit" data-bei="verweigert" hidden>Grund<textarea name="grund" rows="2"></textarea></label>
    <div class="breit" data-bei="maengel verweigert" hidden><h3>Mängel</h3><div data-liste="mangel"></div><button type="button" data-neu="mangel">Mangel hinzufügen</button></div>`,
  regie: `
    <label class="breit">Ausgeführte Arbeiten<textarea name="arbeiten" rows="4"></textarea></label>
    <div class="breit"><h3>Arbeitsstunden</h3><div data-liste="stunde"></div><button type="button" data-neu="stunde">Mitarbeiter hinzufügen</button></div>
    <div class="breit"><h3>Material</h3><div data-liste="material"></div><button type="button" data-neu="material">Material hinzufügen</button></div>`,
};
const ZEILEN = {
  mangel: `<div class="fzeile mangel"><textarea data-f="text" rows="2" aria-label="Mangel" placeholder="Was ist zu tun?"></textarea>
    <label class="frist">Beseitigen bis<input data-f="frist" type="date"></label>
    <label class="knopf">Foto<input type="file" accept="image/*" capture="environment"></label>
    <label class="knopf">Galerie<input type="file" accept="image/*" multiple></label>
    <button type="button" data-weg aria-label="Mangel entfernen">✕</button><div class="fbilder"></div></div>`,
  stunde: `<div class="fzeile"><input data-f="name" autocomplete="off" aria-label="Mitarbeiter" placeholder="Name">
    <input data-f="stunden" class="kurz" inputmode="decimal" autocomplete="off" aria-label="Stunden" placeholder="Std.">
    <button type="button" data-weg aria-label="Zeile entfernen">✕</button></div>`,
  material: `<div class="fzeile"><input data-f="menge" class="kurz" autocomplete="off" aria-label="Menge" placeholder="z. B. 3 m">
    <input data-f="text" autocomplete="off" aria-label="Material" placeholder="Bezeichnung">
    <button type="button" data-weg aria-label="Zeile entfernen">✕</button></div>`,
};

function bauen(art, d) {
  const dlg = h(`<dialog class="gross formular" id="dlgFormular"><form novalidate>
    <h2>${TITEL[art]}</h2>
    <div class="felder">
      <label>Kunde<input name="kunde" autocomplete="off"></label>
      <label>Datum<input name="datum" type="date"></label>
      <label class="breit">Bauvorhaben<input name="baustelle" autocomplete="off"></label>
      <label class="breit">Ort der Baustelle<input name="adresse" autocomplete="off"></label>
      <label>Projekt-Nr.<input name="projektNr" autocomplete="off"></label>
      ${FELDER[art]}
      <label class="breit">Bemerkungen (freiwillig)<textarea name="bemerkung" rows="2"></textarea></label>
    </div>
    <div class="sigpaar">
      <div class="sig" data-wer="kunde"><h3>Unterschrift Kunde</h3><input name="kundeName" autocomplete="off" aria-label="Name des Unterzeichners" placeholder="Name in Druckschrift">
        <canvas></canvas><button type="button" data-leeren>Neu unterschreiben</button>
        <label class="haken"><input type="checkbox" name="ohneKunde"> Kunde unterschreibt nicht</label></div>
      <div class="sig" data-wer="monteur"><h3>Unterschrift Monteur</h3><input name="monteurName" autocomplete="off" aria-label="Name des Monteurs" placeholder="Name">
        <canvas></canvas><button type="button" data-leeren>Neu unterschreiben</button></div>
    </div>
    <p class="fehler" hidden></p>
    <div class="aktionen rechts"><button type="button" data-verwerfen>Verwerfen</button><button type="button" data-zu>Später weiter</button>
      <button type="button" class="haupt" data-speichern>PDF im Ordner speichern</button></div>
  </form></dialog>`);
  document.body.append(dlg);
  const form = dlg.querySelector('form'), e = form.elements;
  const alle = (s) => [...form.querySelectorAll(s)];
  for (const [k, v] of Object.entries({ kunde: d.kunde, datum: d.datum, baustelle: d.baustelle, adresse: d.adresse, projektNr: d.projektNr, monteurName: d.monteur })) e[k].value = v || '';
  form.onsubmit = (ev) => ev.preventDefault(); // Eingabetaste schließt das Formular nicht

  const zeileNeu = (typ) => {
    const z = h(ZEILEN[typ]);
    z.fotos = [];
    z.querySelector('[data-weg]').onclick = () => z.remove();
    for (const wahl of z.querySelectorAll('input[type=file]')) wahl.onchange = async () => {
      const dateien = [...wahl.files];
      wahl.value = '';
      for (const datei of dateien) {
        let bild;
        try { bild = await fotoLesen(datei); } catch { fehler('Ein Foto lässt sich nicht lesen.'); continue; }
        z.fotos.push(bild);
        const mini = h('<button type="button" class="fbild" title="Foto entfernen" aria-label="Foto entfernen"></button>');
        const c = document.createElement('canvas');
        c.height = 72; c.width = Math.max(1, Math.round(72 * bild.width / bild.height));
        c.getContext('2d').drawImage(bild, 0, 0, c.width, c.height);
        mini.append(c, '✕');
        mini.onclick = () => { z.fotos.splice(z.fotos.indexOf(bild), 1); mini.remove(); };
        z.querySelector('.fbilder').append(mini);
      }
    };
    form.querySelector(`[data-liste="${typ}"]`).append(z);
    return z;
  };
  for (const k of alle('[data-neu]')) k.onclick = () => zeileNeu(k.dataset.neu).querySelector('textarea, input').focus();
  if (art === 'regie') { zeileNeu('stunde').querySelector('input').value = d.monteur || ''; zeileNeu('material'); }
  for (const r of alle('[name=ergebnis]')) r.onchange = () => {
    for (const b of alle('[data-bei]')) b.hidden = !b.dataset.bei.split(' ').includes(e.ergebnis.value);
    if (e.ergebnis.value === 'maengel' && !form.querySelector('.mangel')) zeileNeu('mangel');
  };

  const sig = {};
  for (const s of alle('.sig')) {
    sig[s.dataset.wer] = new Unterschrift(s.querySelector('canvas'));
    s.querySelector('[data-leeren]').onclick = () => sig[s.dataset.wer].leeren();
  }
  e.ohneKunde.onchange = () => { form.querySelector('[data-wer=kunde]').classList.toggle('aus', e.ohneKunde.checked); };

  const fehlerFeld = form.querySelector('.fehler');
  const fehler = (t) => { fehlerFeld.textContent = t; fehlerFeld.hidden = !t; if (t) fehlerFeld.scrollIntoView({ block: 'nearest' }); };
  const zeilen = (typ) => alle(`[data-liste="${typ}"] > *`).map(z => ({ ...Object.fromEntries([...z.querySelectorAll('[data-f]')].map(i => [i.dataset.f, i.value.trim()])), fotos: z.fotos }));

  /** Eingaben prüfen; wirft mit verständlichem Text */
  const lesen = () => {
    const w = (n) => e[n].value.trim();
    const f = { art, kunde: w('kunde'), datum: w('datum'), baustelle: w('baustelle'), adresse: w('adresse'), projektNr: w('projektNr'), bemerkung: w('bemerkung') };
    if (!f.kunde) throw new Error('Bitte den Kunden eintragen.');
    if (!f.datum) throw new Error('Bitte das Datum eintragen.');
    if (!f.baustelle) throw new Error('Bitte das Bauvorhaben eintragen.');
    if (art === 'abnahme') {
      Object.assign(f, { leistung: w('leistung'), ergebnis: e.ergebnis.value, grund: w('grund'), maengel: [] });
      if (!f.leistung) throw new Error('Bitte die abgenommene Leistung eintragen.');
      if (!ERGEBNIS[f.ergebnis]) throw new Error('Bitte das Ergebnis der Abnahme wählen.');
      if (f.ergebnis === 'verweigert' && !f.grund) throw new Error('Bitte den Grund der Verweigerung eintragen.');
      if (f.ergebnis !== 'ohne') {
        f.maengel = zeilen('mangel').filter(m => m.text || m.frist || m.fotos.length);
        if (f.maengel.some(m => !m.text)) throw new Error('Bei einem Mangel fehlt die Beschreibung.');
        if (f.ergebnis === 'maengel' && !f.maengel.length) throw new Error('Bitte mindestens einen Mangel eintragen.');
      }
    } else {
      f.arbeiten = w('arbeiten');
      if (!f.arbeiten) throw new Error('Bitte die ausgeführten Arbeiten eintragen.');
      f.stunden = zeilen('stunde').filter(s => s.stunden || s.name).map(s => ({ name: s.name, stunden: stundenLesen(s.stunden) }));
      if (f.stunden.some(s => !s.name || !s.stunden)) throw new Error('Bei den Arbeitsstunden bitte je Zeile Name und Stunden eintragen, z. B. 2,5.');
      f.material = zeilen('material').filter(m => m.menge || m.text);
      if (f.material.some(m => !m.text)) throw new Error('Beim Material fehlt eine Bezeichnung.');
      if (!f.stunden.length && !f.material.length) throw new Error('Bitte Stunden oder Material eintragen.');
    }
    const unterschrift = (wer, text) => {
      if (!w(`${wer}Name`)) throw new Error(`Bitte den Namen ${text} eintragen.`);
      if (!sig[wer].gueltig()) throw new Error(`Die Unterschrift ${text} fehlt.`);
      return { name: w(`${wer}Name`), daten: sig[wer].daten() };
    };
    f.kundeUnterschrift = e.ohneKunde.checked ? null : unterschrift('kunde', 'des Kunden');
    f.monteurUnterschrift = unterschrift('monteur', 'des Monteurs');
    return f;
  };

  const weg = () => { offen = null; dlg.close(); dlg.remove(); };
  form.querySelector('[data-zu]').onclick = () => dlg.close();
  form.querySelector('[data-verwerfen]').onclick = () => { if (confirm(`${TITEL[art]} verwerfen? Alle Eingaben gehen verloren.`)) weg(); };
  const knopf = form.querySelector('[data-speichern]');
  knopf.onclick = async () => {
    fehler('');
    knopf.disabled = true;
    try {
      const f = lesen();
      const blob = await formularPdf(f);
      if (await d.speichern(blob, TITEL[art], f.datum)) weg();
      else fehler('Speichern hat nicht geklappt. Die Eingaben bleiben hier stehen.');
    } catch (err) { fehler(err.message); } finally { knopf.disabled = false; }
  };
  return dlg;
}

/**
 * @param {'abnahme'|'regie'} art
 * @param {object} d {pfad, baustelle, projektNr, kunde, adresse, datum, monteur, speichern: async (blob, titel, datum) => boolean}
 */
export function formularOeffnen(art, d) {
  const schluessel = `${art} ${d.pfad}`;
  if (offen && offen.schluessel !== schluessel) {
    if (!confirm(`Es gibt noch ein angefangenes Formular (${offen.titel}). Verwerfen und neu anfangen?`)) return;
    offen.dialog.remove();
    offen = null;
  }
  if (!offen) offen = { schluessel, titel: `${TITEL[art]}, ${d.baustelle}`, dialog: bauen(art, d) };
  offen.dialog.showModal();
}
