// Unterweisungs-App: Bedienung.
// Ablauf: Name wählen + Passwort, Themen lesen, Verständnisfragen, Rückfragen, Unterschrift Mitarbeiter,
// Abschluss und Unterschrift durch den Unterweisenden, PDF in den SharePoint-Ordner des Mitarbeiters.

import { CONFIG } from './config.js';
import { MODULE, GRUPPEN, modulNach, standVon } from './inhalte.js';
import * as sp from './graph.js';
import { Unterschrift } from './unterschrift.js';
import { nachweisPdf, datumText } from './nachweis.js';
import { DEMO_PERSONEN, DEMO_NACHWEISE } from './demo.js';

const $ = (id) => document.getElementById(id);
const DEMO = new URLSearchParams(location.search).has('demo');
const PFAD_PERSONEN = CONFIG.datenOrdner + '/mitarbeiter.json';
const PFAD_NACHWEISE = CONFIG.datenOrdner + '/nachweise.json';
const WARTEN = 'unterweisung-warten';

let personen = [];          // aus mitarbeiter.json
let nachweise = [];         // aus nachweise.json (eintraege)
let person = null;          // angemeldete Person
let sitzung = null;         // laufende Unterweisung
let padMa = null, padUw = null;

// ------------------------------------------------------------------ Hilfen
const el = (tag, attr = {}, ...kinder) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attr)) {
    if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const k of kinder.flat()) if (k != null) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
};
const SEITEN = ['sMs', 'sStart', 'sBereich', 'sModul', 'sFrage', 'sUnterschrift', 'sUw', 'sFertig', 'sVerwaltung'];
function zeige(id) {
  for (const s of SEITEN) $(s).hidden = s !== id;
  const inSitzung = ['sModul', 'sFrage', 'sUnterschrift'].includes(id);
  $('btnFrage').hidden = !inSitzung;
  $('btnAbmelden').hidden = !person || id === 'sStart';
  $('wer').hidden = !person; $('wer').textContent = person?.name || '';
  window.scrollTo(0, 0);
}
let meldungZeit = null;
function meldung(t, ms = 3500) {
  $('meldung').textContent = t; $('meldung').hidden = false;
  clearTimeout(meldungZeit); meldungZeit = setTimeout(() => { $('meldung').hidden = true; }, ms);
}
const gross = (t) => String(t || '').trim().toUpperCase();
async function hash(salz, pw) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salz + ':' + gross(pw)));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}
const neuesSalz = () => [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');
async function passwortStimmt(p, pw) { return !!p.pwHash && await hash(p.salz, pw) === p.pwHash; }
const iso = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const ordnerAusName = (n) => n.trim().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ß/g, 'ss').replace(/[^A-Za-z0-9-]+/g, '_');
const kuerzelAusName = (n) => n.trim().split(/\s+/).map(w => w[0] || '').join('').toUpperCase().slice(0, 4);
const istUw = (p) => p?.rolle === 'unterweisender';

// ------------------------------------------------------------------ Fälligkeit
function plusMonate(d, m) { const x = new Date(d); x.setMonth(x.getMonth() + m); return x; }
/** Stand eines Themas für eine Person: {farbe, text, art} */
function faelligkeit(p, m) {
  const eigene = nachweise.filter(n => n.personId === p.id).sort((a, b) => b.datum.localeCompare(a.datum));
  const treffer = (n) => n.module.find(x => x.id === m.id && x.bestaetigt !== false);
  const irgendeins = eigene.find(treffer);
  if (!irgendeins) return { farbe: 'rot', text: 'noch nie', art: 'Erstunterweisung' };
  const aktuell = eigene.find(n => { const x = treffer(n); return x && x.stand === standVon(m); });
  if (!aktuell) return { farbe: 'rot', text: 'neue Fassung', art: 'Änderung der Gefährdungsbeurteilung' };
  const bis = plusMonate(aktuell.datum, p.unter18 ? CONFIG.intervallMonateUnter18 : CONFIG.intervallMonate);
  const tage = (bis - Date.now()) / 864e5;
  if (tage <= 0) return { farbe: 'rot', text: `fällig seit ${datumText(bis)}`, art: 'Wiederholung' };
  if (tage <= CONFIG.vorlaufTage) return { farbe: 'gelb', text: `fällig am ${datumText(bis)}`, art: 'Wiederholung' };
  return { farbe: 'gruen', text: `bis ${datumText(bis)}`, art: 'Wiederholung' };
}
const modulePerson = (p) => MODULE.filter(m => (p.module || []).includes(m.id));

// ------------------------------------------------------------------ Daten laden und speichern
async function datenLaden() {
  if (DEMO) { personen = structuredClone(DEMO_PERSONEN); nachweise = structuredClone(DEMO_NACHWEISE); return; }
  try {
    const p = await sp.jsonLesen(PFAD_PERSONEN);
    if (!p) throw new Error(`Die Liste der Mitarbeiter fehlt (SharePoint ${PFAD_PERSONEN}).`);
    personen = p.personen || [];
    nachweise = (await sp.jsonLesen(PFAD_NACHWEISE))?.eintraege || [];
    localStorage.setItem('unterweisung-kopie', JSON.stringify({ personen, nachweise }));
  } catch (e) {
    // Ohne Netz: letzter Stand vom Tablet, damit die Unterweisung trotzdem laufen kann
    const kopie = JSON.parse(localStorage.getItem('unterweisung-kopie') || 'null');
    if (!kopie || e instanceof sp.SpFehler) throw e;
    personen = kopie.personen; nachweise = kopie.nachweise;
    meldung('Kein Netz: Es gilt der zuletzt geladene Stand. Nachweise werden später hochgeladen.', 6000);
  }
}
async function personenSpeichern() {
  if (DEMO) return;
  await sp.jsonSchreiben(PFAD_PERSONEN, { hinweis: 'Gepflegt von der Unterweisungs-App. Passwörter nur verschlüsselt.', personen });
}
/** Eintrag ins Register: frisch lesen, anhängen, schreiben */
async function nachweisEintragen(eintrag) {
  if (DEMO) { nachweise.push(eintrag); return; }
  const frisch = (await sp.jsonLesen(PFAD_NACHWEISE)) || { hinweis: 'Register aller Unterweisungen. Gepflegt von der Unterweisungs-App, nicht von Hand ändern.', eintraege: [] };
  if (!frisch.eintraege.some(e => e.id === eintrag.id)) frisch.eintraege.push(eintrag);
  await sp.jsonSchreiben(PFAD_NACHWEISE, frisch);
  nachweise = frisch.eintraege;
}

// Warteschlange: Nachweise, die ohne Netz entstanden sind, bleiben auf dem Tablet, bis sie oben sind.
const wartende = () => { try { return JSON.parse(localStorage.getItem(WARTEN) || '[]'); } catch { return []; } };
const wartendeSetzen = (l) => localStorage.setItem(WARTEN, JSON.stringify(l));
async function blobZuText(b) { return new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); }); }
async function textZuBlob(t) { return (await fetch(t)).blob(); }

let laeuft = false;
async function wartendeHochladen() {
  if (DEMO || laeuft || !sp.angemeldet()) return;
  laeuft = true;
  try {
    for (const w of wartende()) {
      try {
        if (!w.pdfOben) {
          await sp.hochladen(w.ordner, w.dateiname, await textZuBlob(w.pdf));
          wartendeSetzen(wartende().map(x => x.eintrag.id === w.eintrag.id ? { ...x, pdfOben: true } : x));
        }
        await nachweisEintragen(w.eintrag);
        wartendeSetzen(wartende().filter(x => x.eintrag.id !== w.eintrag.id));
      } catch (e) { console.warn('Hochladen später', e); break; }
    }
  } finally { laeuft = false; }
}

// ------------------------------------------------------------------ Start: Name und Passwort
function startZeigen() {
  person = null; sitzung = null;
  const sel = $('selName'); sel.replaceChildren(el('option', { value: '' }, 'Bitte Namen wählen'));
  for (const p of personen.filter(p => p.aktiv !== false).sort((a, b) => a.name.localeCompare(b.name, 'de'))) sel.append(el('option', { value: p.id }, p.name));
  $('pwStart').value = ''; $('startFehler').hidden = true;
  const w = wartende().length;
  $('startHinweis').textContent = (DEMO ? 'Vorschau mit Beispieldaten: Passwort ist das Kürzel (z. B. MM). Nichts wird gespeichert. ' : '') +
    (w ? `${w} Nachweis(e) warten auf Netz und werden automatisch hochgeladen.` : '');
  zeige('sStart');
}
async function anmelden() {
  const p = personen.find(x => x.id === $('selName').value);
  const fehler = (t) => { $('startFehler').textContent = t; $('startFehler').hidden = false; };
  if (!p) return fehler('Bitte zuerst deinen Namen wählen.');
  if (!(await passwortStimmt(p, $('pwStart').value))) return fehler('Das Passwort stimmt nicht.');
  person = p;
  if (istUw(p)) verwaltungZeigen(); else bereichZeigen();
}

// ------------------------------------------------------------------ Bereich des Mitarbeiters
function bereichZeigen() {
  $('bereichTitel').textContent = `Hallo ${person.name.split(' ')[0]}`;
  const liste = $('modulListe'); liste.replaceChildren();
  const meine = modulePerson(person);
  if (!meine.length) liste.append(el('p', { class: 'grau' }, 'Für dich sind noch keine Themen eingestellt. Bitte Stefan Bescheid geben.'));
  let faellig = 0;
  for (const g of GRUPPEN) {
    const inGruppe = meine.filter(m => m.gruppe === g);
    if (!inGruppe.length) continue;
    liste.append(el('h3', {}, g));
    for (const m of inGruppe) {
      const f = faelligkeit(person, m);
      if (f.farbe !== 'gruen') faellig++;
      liste.append(el('label', { class: 'modul' },
        el('input', { type: 'checkbox', value: m.id, checked: f.farbe !== 'gruen', onchange: losKnopf }),
        el('span', { class: 'titel' }, m.titel, el('small', {}, `Gefährdungsbeurteilung ${m.gb}`)),
        el('span', { class: 'ampel ' + f.farbe }, f.text)));
    }
  }
  $('bereichStand').textContent = faellig ? `${faellig} von ${meine.length} Themen fällig` : 'Alles erledigt';
  losKnopf();
  nachweisListe($('meineNachweise'), nachweise.filter(n => n.personId === person.id));
  zeige('sBereich');
}
function losKnopf() {
  const n = $('modulListe').querySelectorAll('input:checked').length;
  $('btnLos').disabled = !n;
  $('btnLos').textContent = n ? `Unterweisung starten (${n} ${n === 1 ? 'Thema' : 'Themen'})` : 'Kein Thema gewählt';
}
function nachweisListe(ziel, liste) {
  ziel.replaceChildren();
  const sortiert = [...liste].sort((a, b) => b.datum.localeCompare(a.datum)).slice(0, 40);
  if (!sortiert.length) { ziel.append(el('p', { class: 'grau' }, 'Noch keine Nachweise.')); return; }
  for (const n of sortiert) {
    ziel.append(el('a', { href: '#', onclick: (e) => { e.preventDefault(); nachweisOeffnen(n); } },
      el('span', {}, `${datumText(n.datum)}  ${n.name}`),
      el('span', { class: 'grau' }, `${n.module.length} Themen, ${n.unterweisender}`)));
  }
}
async function nachweisOeffnen(n) {
  if (DEMO) return meldung('In der Vorschau gibt es keine gespeicherten PDFs.');
  const url = await sp.webAdresse(n.pdf);
  if (url) window.open(url, '_blank', 'noopener'); else meldung('Die PDF-Datei ist in SharePoint nicht (mehr) zu finden: ' + n.pdf, 6000);
}

// ------------------------------------------------------------------ Unterweisung
function sitzungStarten() {
  const ids = [...$('modulListe').querySelectorAll('input:checked')].map(i => i.value);
  if (!ids.length) return;
  sitzung = { start: new Date().toISOString(), module: ids, i: 0, ergebnisse: {}, rueckfragen: [], warteschlange: [], fragenGesamt: 0 };
  modulZeigen();
}
function modulZeigen() {
  const m = modulNach(sitzung.module[sitzung.i]);
  $('modulFortschritt').textContent = `Thema ${sitzung.i + 1} von ${sitzung.module.length}`;
  $('modulTitel').textContent = m.titel;
  $('modulGb').textContent = `Aus der Gefährdungsbeurteilung, Zeile ${m.gb}`;
  $('modulPunkte').replaceChildren(...m.punkte.map(p => el('li', {}, p)));
  zeige('sModul');
}
function fragenStarten() {
  const m = modulNach(sitzung.module[sitzung.i]);
  sitzung.warteschlange = m.fragen.map((_, k) => k);
  sitzung.ergebnisse[m.id] = { fehler: 0, fragen: m.fragen.length };
  frageZeigen();
}
function frageZeigen() {
  const m = modulNach(sitzung.module[sitzung.i]);
  const k = sitzung.warteschlange[0];
  const f = m.fragen[k];
  const offen = sitzung.warteschlange.length;
  $('frageFortschritt').textContent = `${m.titel}: noch ${offen} ${offen === 1 ? 'Frage' : 'Fragen'}`;
  $('frageText').textContent = f.f;
  $('frageRueck').hidden = true; $('btnFrageWeiter').hidden = true;
  // Reihenfolge der Antworten mischen, damit man nicht nach Position lernt
  const reihenfolge = f.a.map((_, j) => j).sort(() => Math.random() - 0.5);
  $('antworten').replaceChildren(...reihenfolge.map(j => el('button', { type: 'button', 'data-j': j, onclick: () => antworten(j) }, f.a[j])));
  zeige('sFrage');
}
function antworten(j) {
  const m = modulNach(sitzung.module[sitzung.i]);
  const k = sitzung.warteschlange[0];
  const f = m.fragen[k];
  const richtig = j === f.r;
  for (const b of $('antworten').children) {
    b.disabled = true;
    const bj = +b.dataset.j;
    if (bj === f.r && richtig) b.classList.add('richtig');
    if (bj === j && !richtig) b.classList.add('falsch');
  }
  const r = $('frageRueck');
  r.className = 'rueck ' + (richtig ? 'richtig' : 'falsch');
  r.textContent = richtig ? 'Richtig. ' + f.e : 'Leider falsch. ' + f.e + ' Die Frage kommt gleich noch einmal.';
  r.hidden = false;
  sitzung.warteschlange.shift();
  if (!richtig) { sitzung.ergebnisse[m.id].fehler++; sitzung.warteschlange.push(k); }
  $('btnFrageWeiter').hidden = false;
  $('btnFrageWeiter').focus();
}
function frageWeiter() {
  if (sitzung.warteschlange.length) return frageZeigen();
  sitzung.i++;
  if (sitzung.i < sitzung.module.length) return modulZeigen();
  unterschriftZeigen();
}

function unterschriftZeigen() {
  $('zusammenfassung').replaceChildren(...sitzung.module.map(id => {
    const m = modulNach(id), e = sitzung.ergebnisse[id];
    return el('div', {}, el('span', {}, m.titel), el('span', { class: 'grau' }, `${e.fragen} von ${e.fragen} richtig`));
  }));
  zeige('sUnterschrift');
  padMa.leeren();
}

function uwZeigen() {
  sitzung.unterschriftMa = padMa.daten();
  const sel = $('selUw'); sel.replaceChildren(el('option', { value: '' }, 'Bitte wählen'));
  for (const p of personen.filter(p => istUw(p) && p.aktiv !== false)) sel.append(el('option', { value: p.id }, p.name));
  if (sel.options.length === 2) sel.selectedIndex = 1;
  $('pwUw').value = ''; $('uwFehler').hidden = true;
  const rf = $('uwRueckfragen'); rf.replaceChildren();
  if (sitzung.rueckfragen.length) {
    rf.append(el('h2', {}, 'Rückfragen beantworten'));
    sitzung.rueckfragen.forEach((r, i) => {
      const ta = el('textarea', { rows: 2, 'data-i': i, oninput: uwPruefen });
      rf.append(el('label', { for: 'rf' + i }, `Frage: ${r.frage}`), Object.assign(ta, { id: 'rf' + i }),
        el('button', { type: 'button', class: 'knopf', onclick: () => { ta.value = 'Mündlich besprochen.'; uwPruefen(); } }, 'Mündlich besprochen'));
    });
  }
  const pe = $('uwPersoenlich'); pe.replaceChildren();
  const persoenlich = sitzung.module.map(modulNach).filter(m => m.persoenlich);
  if (persoenlich.length) {
    pe.append(el('h2', {}, 'Persönlich erledigt'),
      el('p', { class: 'grau' }, 'Nur anhaken, was wirklich erledigt ist. Nicht angehakte Themen zählen nicht als unterwiesen und bleiben fällig.'));
    for (const m of persoenlich) pe.append(el('label', { class: 'modul' }, el('input', { type: 'checkbox', value: m.id }), el('span', { class: 'titel' }, m.persoenlich, el('small', {}, m.titel))));
  }
  zeige('sUw');
  padUw.leeren();
}
function uwPruefen() {
  const antwortenDa = [...$('uwRueckfragen').querySelectorAll('textarea')].every(t => t.value.trim());
  $('btnUwFertig').disabled = !(padUw.gueltig() && antwortenDa);
}

async function abschliessen() {
  const uw = personen.find(p => p.id === $('selUw').value);
  const fehler = (t) => { $('uwFehler').textContent = t; $('uwFehler').hidden = false; };
  if (!uw) return fehler('Bitte den Unterweisenden wählen.');
  if (!(await passwortStimmt(uw, $('pwUw').value))) return fehler('Das Passwort des Unterweisenden stimmt nicht.');
  $('btnUwFertig').disabled = true;
  try {
    const bestaetigt = new Set([...$('uwPersoenlich').querySelectorAll('input:checked')].map(i => i.value));
    [...$('uwRueckfragen').querySelectorAll('textarea')].forEach(t => { sitzung.rueckfragen[+t.dataset.i].antwort = t.value.trim(); });
    const datum = new Date();
    const module = sitzung.module.map(id => {
      const m = modulNach(id), e = sitzung.ergebnisse[id];
      return { id, titel: m.titel, gb: m.gb, stand: standVon(m), punkte: m.punkte, fragenAnzahl: e.fragen, fehler: e.fehler,
        art: faelligkeit(person, m).art, persoenlich: m.persoenlich || null, bestaetigt: m.persoenlich ? bestaetigt.has(id) : true };
    });
    const pdf = await nachweisPdf({ person, datum, module, rueckfragen: sitzung.rueckfragen, unterschriftMa: sitzung.unterschriftMa,
      unterweisender: uw, unterschriftUw: padUw.daten() });
    const uhr = `${String(datum.getHours()).padStart(2, '0')}${String(datum.getMinutes()).padStart(2, '0')}`;
    const dateiname = `Unterweisung ${person.name} ${uhr} ${iso(datum)}.pdf`;
    const ordner = `${CONFIG.personalOrdner}/${person.ordner}/${CONFIG.nachweisUnterordner}`;
    const eintrag = { id: crypto.randomUUID(), personId: person.id, name: person.name, datum: datum.toISOString(), unterweisender: uw.name,
      dauerMinuten: Math.round((datum - new Date(sitzung.start)) / 60000), pdf: `${ordner}/${dateiname}`,
      module: module.map(m => ({ id: m.id, stand: m.stand, fehler: m.fehler, fragen: m.fragenAnzahl, bestaetigt: m.bestaetigt })),
      rueckfragen: sitzung.rueckfragen };

    if (DEMO) {
      await nachweisEintragen(eintrag);
      const a = el('a', { href: URL.createObjectURL(pdf), download: dateiname }); document.body.append(a); a.click(); a.remove();
      return fertig('Vorschau: PDF heruntergeladen', `In der echten App läge es jetzt in SharePoint unter ${ordner}.`);
    }
    // Erst auf dem Tablet merken, dann hochladen: so geht nichts verloren, wenn das Netz wegbricht
    wartendeSetzen([...wartende(), { ordner, dateiname, pdf: await blobZuText(pdf), eintrag, pdfOben: false }]);
    await wartendeHochladen();
    const nochDa = wartende().some(w => w.eintrag.id === eintrag.id);
    if (nochDa) fertig('Auf dem Tablet gespeichert', 'Gerade kein Netz oder kein Zugriff auf SharePoint. Der Nachweis bleibt auf dem Tablet und wird automatisch hochgeladen, sobald es wieder geht.');
    else fertig('Gespeichert', `Der Nachweis liegt in SharePoint unter ${ordner} als "${dateiname}".`);
  } catch (e) {
    console.error(e);
    fehler('Speichern ging nicht: ' + e.message);
    $('btnUwFertig').disabled = false;
  }
}
function fertig(titel, text) {
  $('fertigTitel').textContent = titel; $('fertigText').textContent = text;
  sitzung = null;
  zeige('sFertig');
}

// ------------------------------------------------------------------ Verwaltung
function verwaltungZeigen() {
  const aktive = personen.filter(p => p.aktiv !== false && (p.module || []).length);
  const benutzt = MODULE.filter(m => aktive.some(p => p.module.includes(m.id)));
  const t = $('matrix'); t.replaceChildren();
  t.append(el('tr', {}, el('th', {}, 'Thema'), ...personen.filter(p => p.aktiv !== false).map(p => el('th', {}, p.kuerzel || p.name))));
  for (const m of MODULE) {
    t.append(el('tr', {}, el('td', {}, m.titel.length > 46 ? m.titel.slice(0, 44) + '…' : m.titel),
      ...personen.filter(p => p.aktiv !== false).map(p => {
        if (!(p.module || []).includes(m.id)) return el('td', { class: 'punkt' }, el('span', { class: 'p leer', title: 'nicht zugeteilt' }));
        const f = faelligkeit(p, m);
        return el('td', { class: 'punkt' }, el('span', { class: 'p ' + f.farbe, title: f.text }));
      })));
  }
  t.append(el('tr', {}, el('td', {}, ''), ...personen.filter(p => p.aktiv !== false).map(p => el('td', { class: 'punkt' },
    el('button', { type: 'button', onclick: () => personBearbeiten(p) }, 'Bearbeiten')))));
  const inaktiv = personen.filter(p => p.aktiv === false);
  if (inaktiv.length) t.append(el('tr', {}, el('td', { colspan: 99, class: 'grau' }, 'Nicht mehr aktiv: ',
    ...inaktiv.map(p => el('button', { type: 'button', onclick: () => personBearbeiten(p) }, p.name)))));
  let rot = 0; for (const p of aktive) for (const m of modulePerson(p)) if (faelligkeit(p, m).farbe === 'rot') rot++;
  $('verwStand').textContent = `${aktive.length} Personen, ${benutzt.length} Themen im Einsatz, ${rot} fällig`;
  const w = wartende();
  $('verwWarten').hidden = !w.length;
  $('verwWarten').replaceChildren(el('span', {}, `${w.length} Nachweis(e) liegen nur auf dem Tablet und warten auf das Hochladen.`),
    el('button', { type: 'button', class: 'knopf', onclick: async () => { await wartendeHochladen(); verwaltungZeigen(); } }, 'Jetzt hochladen'));
  nachweisListe($('alleNachweise'), nachweise);
  zeige('sVerwaltung');
}

let bearbeitet = null;
function personBearbeiten(p) {
  bearbeitet = p;
  $('personTitel').textContent = p ? p.name : 'Person anlegen';
  $('pName').value = p?.name || ''; $('pKuerzel').value = p?.kuerzel || ''; $('pOrdner').value = p?.ordner || '';
  $('pPasswort').value = ''; $('pUnter18').checked = !!p?.unter18; $('pUw').checked = istUw(p); $('pAktiv').checked = p ? p.aktiv !== false : true;
  $('personFehler').hidden = true;
  const box = $('pModule'); box.replaceChildren();
  const gewaehlt = new Set(p ? p.module || [] : MODULE.filter(m => m.fuerAlle).map(m => m.id));
  for (const g of GRUPPEN) {
    box.append(el('strong', { style: 'grid-column: 1 / -1; margin-top: 6px' }, g));
    for (const m of MODULE.filter(x => x.gruppe === g)) box.append(el('label', {}, el('input', { type: 'checkbox', value: m.id, checked: gewaehlt.has(m.id) }), m.titel));
  }
  $('dlgPerson').showModal();
}
async function personSpeichern(e) {
  e.preventDefault();
  const fehler = (t) => { $('personFehler').textContent = t; $('personFehler').hidden = false; };
  const name = $('pName').value.trim();
  if (!name) return fehler('Bitte einen Namen eintragen.');
  const pw = $('pPasswort').value.trim();
  if (!bearbeitet && !pw) return fehler('Für eine neue Person bitte ein Passwort vergeben.');
  const p = bearbeitet || { id: crypto.randomUUID().slice(0, 8) };
  p.name = name;
  p.kuerzel = gross($('pKuerzel').value) || kuerzelAusName(name);
  p.ordner = $('pOrdner').value.trim() || ordnerAusName(name);
  p.unter18 = $('pUnter18').checked;
  p.rolle = $('pUw').checked ? 'unterweisender' : 'mitarbeiter';
  p.aktiv = $('pAktiv').checked;
  p.module = [...$('pModule').querySelectorAll('input:checked')].map(i => i.value);
  if (pw) { p.salz = neuesSalz(); p.pwHash = await hash(p.salz, pw); }
  if (person && p.id === person.id && p.rolle !== 'unterweisender') return fehler('Du kannst dir nicht selbst die Rolle Unterweisender nehmen.');
  if (!bearbeitet) personen.push(p);
  try {
    await personenSpeichern();
    $('dlgPerson').close();
    meldung('Gespeichert.');
    verwaltungZeigen();
  } catch (err) { fehler('Speichern ging nicht: ' + err.message); }
}

// ------------------------------------------------------------------ Frage an Stefan
function frageDialog() { $('txtFrage').value = ''; $('dlgFrage').showModal(); setTimeout(() => $('txtFrage').focus(), 50); }
$('dlgFrage').addEventListener('close', () => {
  const t = $('txtFrage').value.trim();
  if ($('dlgFrage').returnValue === 'ok' && t && sitzung) {
    const m = modulNach(sitzung.module[Math.min(sitzung.i, sitzung.module.length - 1)]);
    sitzung.rueckfragen.push({ frage: t, thema: m?.titel || '', antwort: '' });
    meldung('Frage gemerkt. Stefan beantwortet sie vor dem Abschluss.');
  }
});

// ------------------------------------------------------------------ Sperre bei Untätigkeit
let ruhe = null;
function ruheNeu() {
  clearTimeout(ruhe);
  ruhe = setTimeout(() => {
    if (!person) return;
    document.querySelectorAll('dialog[open]').forEach(d => d.close());
    meldung('Wegen Untätigkeit abgemeldet.' + (sitzung ? ' Die angefangene Unterweisung wurde nicht gespeichert.' : ''), 6000);
    startZeigen();
  }, CONFIG.sperreNachSekunden * 1000);
}
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, ruheNeu, { passive: true }));

// ------------------------------------------------------------------ Knöpfe
$('btnStart').addEventListener('click', anmelden);
$('pwStart').addEventListener('keydown', (e) => { if (e.key === 'Enter') anmelden(); });
$('btnLos').addEventListener('click', sitzungStarten);
$('btnZuFragen').addEventListener('click', fragenStarten);
$('btnFrageWeiter').addEventListener('click', frageWeiter);
$('btnMaFertig').addEventListener('click', uwZeigen);
$('btnPadMaLeeren').addEventListener('click', () => padMa.leeren());
$('btnPadUwLeeren').addEventListener('click', () => padUw.leeren());
$('btnUwFertig').addEventListener('click', abschliessen);
$('btnFertig').addEventListener('click', startZeigen);
$('btnFrage').addEventListener('click', frageDialog);
$('btnNeuePerson').addEventListener('click', () => personBearbeiten(null));
$('formPerson').addEventListener('submit', personSpeichern);
$('formPerson').querySelector('button[value=abbrechen]').addEventListener('click', (e) => { e.preventDefault(); $('dlgPerson').close(); });
$('pName').addEventListener('input', () => { if (!bearbeitet) { $('pKuerzel').value = kuerzelAusName($('pName').value); $('pOrdner').value = ordnerAusName($('pName').value); } });
$('btnAbmelden').addEventListener('click', () => {
  if (sitzung && !confirmAbbruch()) return;
  startZeigen();
});
function confirmAbbruch() { return window.confirm('Unterweisung abbrechen? Das Angefangene wird nicht gespeichert.'); }
$('btnMs').addEventListener('click', () => sp.anmelden());
window.addEventListener('online', () => wartendeHochladen());

// ------------------------------------------------------------------ Start
async function start() {
  padMa = new Unterschrift($('padMa')); padMa.beiAenderung = () => { $('btnMaFertig').disabled = !padMa.gueltig(); };
  padUw = new Unterschrift($('padUw')); padUw.beiAenderung = uwPruefen;
  if (DEMO) { $('untertitel').textContent = 'Vorschau mit Beispieldaten'; await datenLaden(); return startZeigen(); }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  try {
    const konto = await sp.anmeldungStarten();
    if (!konto) return zeige('sMs');
    await datenLaden();
    await wartendeHochladen();
    startZeigen();
  } catch (e) {
    console.error(e);
    $('msFehler').textContent = e.message; $('msFehler').hidden = false;
    zeige('sMs');
  }
}
start();

// Für Tests
window.unterweisung = { get sitzung() { return sitzung; }, get nachweise() { return nachweise; }, MODULE };
