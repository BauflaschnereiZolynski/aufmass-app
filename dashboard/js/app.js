// Baustellen-Dashboard: Bereiche, Baustellen, Ordner wie in MemoMeister. Ablage in SharePoint.
// Teststufe: Die App legt selbst nichts an. Ein Ordner entsteht erst, wenn der Benutzer etwas speichert.

import { CONFIG } from './config.js';
import * as graph from './graph.js';
import * as demo from './demo.js';
import * as warten from './warteschlange.js';

const DEMO = new URLSearchParams(location.search).has('demo');
const sp = DEMO ? demo : graph;
const $ = (id) => document.getElementById(id);

function el(tag, eigenschaften = {}, ...kinder) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(eigenschaften)) {
    if (k === 'class') e.className = v;
    else if (k === 'onclick') e.onclick = v;
    else if (v !== null && v !== undefined) e.setAttribute(k, v);
  }
  for (const k of kinder) if (k !== null && k !== undefined) e.append(k);
  return e;
}

// ---------- Hilfen ----------
const zwei = (n) => String(n).padStart(2, '0');
const datumHeute = (d = new Date()) => `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
const uhrzeit = (d = new Date()) => `${zwei(d.getHours())}${zwei(d.getMinutes())}${zwei(d.getSeconds())}`;
const datumDe = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('de-DE'); };

/** Name so, wie SharePoint ihn als Ordner- oder Dateiname annimmt */
export function sauber(name) {
  return String(name).replace(/["*:<>?/\\|#%]/g, '_').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '').slice(0, 120);
}

/** Projekt-Nr. aus dem Namen der Baustelle (Streit: sechsstellig, beginnt mit 20) */
export function projektNr(name) {
  const m = String(name).match(/(?:^|\D)(20\d{4})(?:\D|$)/);
  return m ? m[1] : '';
}

/** Suchbegriff für die Ansichten: Projekt-Nr., sonst die tragenden Wörter des Namens */
export function suchbegriff(name) {
  const nr = projektNr(name);
  if (nr) return { begriff: nr, sicher: true };
  const fuell = new Set(['bv', 'gmbh', 'und', 'der', 'die', 'das']);
  const worte = String(name).split(/[^A-Za-zÄÖÜäöüß]+/).filter(w => w.length >= 3 && !fuell.has(w.toLowerCase()));
  return { begriff: worte.slice(0, 3).join(' '), sicher: false };
}

let meldungUhr = 0;
function melden(text, dauer = 4000) {
  const m = $('meldung');
  m.textContent = text;
  m.hidden = false;
  clearTimeout(meldungUhr);
  meldungUhr = setTimeout(() => { m.hidden = true; }, dauer);
}

// ---------- Zustand ----------
let bereiche = [];      // [{name, baustellen: [{name, seit}]}]
let buero = false;      // darf Belege sehen
const zustand = { bereich: null, baustelle: null, ordner: null, filter: '' };

const merkeZustand = () => localStorage.setItem('dashboard-zustand', JSON.stringify({ bereich: zustand.bereich, baustelle: zustand.baustelle }));
const sicht = (s) => { document.body.dataset.sicht = s; };

const aktBereich = () => bereiche.find(b => b.name === zustand.bereich) || null;
const ordnerPfad = (ordnerName) => `${CONFIG.wurzel}/${sauber(zustand.bereich)}/${sauber(zustand.baustelle)}/${ordnerName}`;

// ---------- Daten laden ----------
async function datenLaden() {
  const karte = new Map(); // Bereich -> Map(Baustelle -> {name, seit})
  const dazu = (bereich, name, seit) => {
    if (!karte.has(bereich)) karte.set(bereich, new Map());
    const m = karte.get(bereich);
    if (!m.has(name)) m.set(name, { name, seit: seit || '' });
  };

  const liste = await sp.eigeneJson(CONFIG.listeDatei);
  for (const p of liste?.projekte || []) dazu(p.bereich, p.projekt, p.seit);
  for (const n of liste?.abgeschlossen || []) dazu('Abgeschlossene Projekte', n, '');

  // Ordner, die es in SharePoint schon gibt (für Benutzer ohne Zugriff auf die Liste, z. B. Monteure)
  if (!DEMO) {
    await Promise.all(CONFIG.bereiche.map(async (b) => {
      try {
        for (const o of await sp.inhalt(`${CONFIG.wurzel}/${sauber(b)}`)) if (o.ordner) dazu(b, o.name, '');
      } catch (e) {
        if (!sp.gesperrt(e)) console.warn('Bereich nicht lesbar', b, e);
      }
    }));
  }

  const reihenfolge = [...CONFIG.bereiche, ...[...karte.keys()].filter(b => !CONFIG.bereiche.includes(b))];
  bereiche = reihenfolge.filter(b => karte.has(b)).map(b => ({
    name: b,
    baustellen: [...karte.get(b).values()].sort((x, y) => x.name.localeCompare(y.name, 'de')),
  }));
  buero = await sp.darfLesen(CONFIG.belegOrdner[CONFIG.belegOrdner.length - 1]);
}

// ---------- Zeichnen ----------
function bereicheZeichnen() {
  const liste = $('listeBereiche');
  liste.replaceChildren();
  for (const b of bereiche) {
    liste.append(el('button', {
      type: 'button', 'aria-current': b.name === zustand.bereich ? 'true' : null,
      onclick: () => { zustand.bereich = b.name; zustand.baustelle = null; zustand.ordner = null; merkeZustand(); allesZeichnen(); sicht('baustellen'); },
    }, el('span', { class: 'name' }, b.name), el('span', { class: 'grau' }, String(b.baustellen.length))));
  }
  if (!bereiche.length) liste.append(el('p', { class: 'hinweis' }, 'Keine Baustellen gefunden.'));
}

function baustellenZeichnen() {
  const liste = $('listeBaustellen');
  liste.replaceChildren();
  const f = zustand.filter.toLowerCase();
  let treffer;
  if (f) {
    // Suche geht über alle Bereiche
    treffer = bereiche.flatMap(b => b.baustellen.filter(p => p.name.toLowerCase().includes(f)).map(p => ({ ...p, bereich: b.name })));
    $('bereichName').textContent = 'Suche';
  } else {
    const b = aktBereich();
    treffer = (b?.baustellen || []).map(p => ({ ...p, bereich: b.name }));
    $('bereichName').textContent = b?.name || '';
  }
  $('bereichAnzahl').textContent = `${treffer.length} ${treffer.length === 1 ? 'Mappe' : 'Mappen'}`;
  for (const p of treffer) {
    const unter = f ? p.bereich : (p.seit ? 'seit ' + datumDe(p.seit) : '');
    liste.append(el('button', {
      type: 'button', 'aria-current': p.name === zustand.baustelle && p.bereich === zustand.bereich ? 'true' : null,
      onclick: () => { zustand.bereich = p.bereich; zustand.baustelle = p.name; zustand.ordner = null; merkeZustand(); allesZeichnen(); sicht('ordner'); },
    }, el('span', { class: 'name' }, p.name), unter ? el('span', { class: 'grau' }, unter) : null));
  }
  if (!treffer.length) liste.append(el('p', { class: 'hinweis' }, f ? 'Keine Baustelle passt.' : 'Keine Baustellen in diesem Bereich.'));
}

function ordnerSymbol() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 30 24');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', 'M2 5a2 2 0 0 1 2-2h7l3 3h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z');
  svg.append(p);
  return svg;
}

function baustelleZeichnen() {
  const da = !!zustand.baustelle;
  $('leer').hidden = da;
  $('baustelle').hidden = !da;
  if (!da) return;
  $('pfadBereich').textContent = zustand.bereich;
  $('baustelleName').textContent = zustand.baustelle;
  const nr = projektNr(zustand.baustelle);
  $('baustelleInfo').textContent = nr ? `Projekt-Nr. ${nr}` : 'Projekt-Nr. steht nicht im Namen';
  const kacheln = $('kacheln');
  kacheln.replaceChildren();
  for (const o of CONFIG.ordner) {
    if (o.nurBuero && !buero) continue; // für Monteure gar nicht vorhanden
    const ansicht = o.art !== 'ordner';
    kacheln.append(el('button', {
      type: 'button', class: ansicht ? 'ansicht' : '', 'aria-current': o.name === zustand.ordner ? 'true' : null,
      onclick: () => { zustand.ordner = o.name; baustelleZeichnen(); ordnerZeichnen(); },
    }, ordnerSymbol(), el('span', {}, o.name), ansicht ? el('span', { class: 'marke' }, o.nurBuero ? 'NUR BÜRO' : 'ANSICHT') : null));
  }
  $('ordnerFeld').hidden = !zustand.ordner;
}

let ordnerLauf = 0; // nur die jüngste Anfrage darf die Dateiliste füllen

async function ordnerZeichnen() {
  const o = CONFIG.ordner.find(x => x.name === zustand.ordner);
  if (!o || !zustand.baustelle) { $('ordnerFeld').hidden = true; return; }
  const lauf = ++ordnerLauf;
  $('ordnerFeld').hidden = false;
  $('ordnerName').textContent = o.name;
  $('ordnerText').textContent = o.text;
  const hinweis = $('ordnerHinweis');
  hinweis.hidden = true;
  const dateien = $('dateien');
  dateien.replaceChildren(el('p', { class: 'grau' }, 'Lade …'));
  aktionenZeichnen(o);

  let liste = [];
  try {
    if (o.art === 'ordner') {
      $('ordnerPfad').textContent = ordnerPfad(o.name);
      liste = (await sp.inhalt(ordnerPfad(o.name))).filter(d => !d.ordner);
      if (!liste.length) { hinweis.textContent = 'Noch leer. Der Ordner entsteht in SharePoint, sobald du hier etwas speicherst.'; hinweis.hidden = false; }
    } else {
      const { begriff, sicher } = suchbegriff(zustand.baustelle);
      const quellen = o.art === 'auftrag' ? [CONFIG.auftragOrdner] : CONFIG.belegOrdner;
      $('ordnerPfad').textContent = quellen.join(', ');
      if (!begriff) {
        hinweis.textContent = 'Aus dem Namen lässt sich kein Suchbegriff bilden.';
      } else {
        // Jede Quelle für sich: Ein gesperrter Ordner darf die Treffer der lesbaren nicht verdecken
        const antworten = await Promise.allSettled(quellen.map(q => sp.suchen(q, begriff)));
        const gut = antworten.filter(a => a.status === 'fulfilled');
        if (!gut.length) throw antworten[0].reason;
        liste = gut.flatMap(a => a.value);
        hinweis.textContent = sicher
          ? `Treffer zur Projekt-Nr. ${begriff}.`
          : `Suchtreffer zu "${begriff}", nicht sicher zugeordnet. Die feste Zuordnung über die Projekt-Nr. folgt mit der Datendatei je Baustelle.`;
      }
      hinweis.hidden = false;
    }
  } catch (e) {
    if (lauf !== ordnerLauf) return;
    dateien.replaceChildren();
    hinweis.textContent = sp.gesperrt(e) ? 'Kein Zugriff auf diesen Ordner.' : (navigator.onLine ? `Fehler: ${e.message}` : 'Kein Netz. Der Inhalt wird angezeigt, sobald wieder Netz da ist.');
    hinweis.hidden = false;
    return;
  }
  if (lauf !== ordnerLauf) return;
  liste.sort((a, b) => String(b.geaendert).localeCompare(String(a.geaendert)));
  dateien.replaceChildren();
  for (const d of liste) {
    const endung = (d.name.split('.').pop() || '').toUpperCase().slice(0, 4);
    const bild = d.bild
      ? el('img', { class: 'bild', src: d.bild, alt: '', loading: 'lazy' })
      : el('span', { class: 'bild' }, endung);
    dateien.append(el('a', { href: d.url, target: '_blank', rel: 'noopener' }, bild, el('span', {}, d.name), el('span', { class: 'grau' }, datumDe(d.geaendert))));
  }
}

function aktionenZeichnen(o) {
  const feld = $('aktionen');
  feld.replaceChildren();
  const knopf = (text, fn, haupt) => feld.append(el('button', { type: 'button', class: haupt ? 'haupt' : '', onclick: fn }, text));
  const a = o.aktionen || [];
  if (a.includes('aufmass')) knopf('Neues Aufmaß', aufmassOeffnen, true);
  if (a.includes('foto')) knopf('Foto aufnehmen', () => $('wahlFoto').click(), !a.includes('aufmass'));
  if (a.includes('galerie')) knopf('Aus Galerie', () => $('wahlGalerie').click());
  if (a.includes('notiz')) knopf('Neue Notiz', notizDialog, true);
  if (a.includes('datei')) knopf('Datei hinzufügen', () => $('wahlDatei').click(), a.length === 1);
}

function allesZeichnen() {
  bereicheZeichnen();
  baustellenZeichnen();
  baustelleZeichnen();
  ordnerZeichnen();
}

// ---------- Speichern ----------
const ohneNetz = (e) => !navigator.onLine || e instanceof TypeError;
// Wem gehört ein gemerkter Upload? Auf einem geteilten Tablet lädt nur das Konto hoch, das ihn angelegt hat.
const kontoId = () => (DEMO ? 'demo' : graph.angemeldet()?.homeAccountId || graph.angemeldet()?.username || '');
const meine = (liste) => liste.filter(a => a.konto === kontoId());

/** Lädt hoch; ohne Netz kommt die Datei in die Warteschlange auf dem Gerät. */
async function speichern(pfad, name, blob) {
  try {
    await sp.hochladen(pfad, name, blob);
    return 'gespeichert';
  } catch (e) {
    if (!ohneNetz(e)) throw e;
    await warten.merken({ pfad, name, blob, konto: kontoId() });
    return 'gemerkt';
  }
}

async function dateienSpeichern(dateien, namen) {
  if (!zustand.ordner || !dateien.length) return;
  const pfad = ordnerPfad(zustand.ordner);
  let gespeichert = 0, gemerkt = 0;
  try {
    for (let i = 0; i < dateien.length; i++) {
      const art = await speichern(pfad, sauber(namen ? namen(dateien[i], i) : dateien[i].name), dateien[i]);
      if (art === 'gespeichert') gespeichert++; else gemerkt++;
    }
  } catch (e) {
    melden(sp.gesperrt(e) ? 'Kein Schreibrecht in diesem Ordner.' : `Speichern fehlgeschlagen: ${e.message}`, 7000);
    return;
  } finally {
    wartenZeigen();
  }
  melden(gemerkt ? `${gemerkt} ohne Netz gemerkt, wird später hochgeladen.` : `${gespeichert} gespeichert.`);
  ordnerZeichnen();
}

function fotoName(datei, i) {
  const endung = (datei.name.split('.').pop() || 'jpg').toLowerCase();
  const d = new Date();
  // Datum steht am Ende des Namens
  return `Foto ${zustand.baustelle} ${uhrzeit(d)}${i ? '-' + i : ''} ${datumHeute(d)}.${endung}`;
}

$('wahlFoto').onchange = (e) => { dateienSpeichern([...e.target.files], fotoName); e.target.value = ''; };
$('wahlGalerie').onchange = (e) => { dateienSpeichern([...e.target.files]); e.target.value = ''; };
$('wahlDatei').onchange = (e) => { dateienSpeichern([...e.target.files]); e.target.value = ''; };

function notizDialog() {
  $('notizText').value = '';
  $('notizZiel').textContent = `${zustand.baustelle}, ${zustand.ordner}`;
  $('dlgNotiz').showModal();
}
$('dlgNotiz').addEventListener('close', () => {
  const text = $('notizText').value.trim();
  if ($('dlgNotiz').returnValue !== 'ok' || !text) return;
  const d = new Date();
  const kopf = `Notiz ${zustand.baustelle}\n${d.toLocaleString('de-DE')}${graph.angemeldet()?.name ? ', ' + graph.angemeldet().name : ''}\n\n`;
  const blob = new Blob([kopf + text + '\n'], { type: 'text/plain;charset=utf-8' });
  dateienSpeichern([blob], () => `Notiz ${zustand.baustelle} ${uhrzeit(d).slice(0, 4)} ${datumHeute(d)}.txt`);
});

async function aufmassOeffnen() {
  const ziel = new URL(CONFIG.aufmassUrl, location.href);
  try {
    // Zeigt die Adresse auf das Dashboard selbst (Test am PC), gibt es dort keine Aufmaß-App
    if (ziel.pathname === new URL('./', location.href).pathname) throw new Error('eigene Adresse');
    const r = await fetch(new URL('index.html', ziel), { method: 'HEAD', cache: 'no-store' });
    if (!r.ok) throw new Error(String(r.status));
  } catch {
    melden('Die Aufmaß-App liegt noch nicht neben dem Dashboard. Die Verknüpfung folgt mit der Veröffentlichung.', 7000);
    return;
  }
  ziel.searchParams.set('ordner', ordnerPfad(zustand.ordner));
  ziel.searchParams.set('baustelle', zustand.baustelle);
  const nr = projektNr(zustand.baustelle);
  if (nr) ziel.searchParams.set('projektNr', nr);
  location.href = ziel.href;
}

// ---------- Warteschlange ----------
let laeuft = false;
async function wartenZeigen() {
  const alle = await warten.alle();
  const n = meine(alle).length, fremd = alle.length - n;
  $('btnWarten').hidden = !alle.length;
  $('btnWarten').textContent = n ? `${n} ${n === 1 ? 'Upload wartet' : 'Uploads warten'}` : `${fremd} von anderem Konto`;
  $('btnWarten').title = fremd ? `${fremd} gemerkte ${fremd === 1 ? 'Datei gehört' : 'Dateien gehören'} zu einem anderen Konto und ${fremd === 1 ? 'wird' : 'werden'} erst hochgeladen, wenn es sich wieder anmeldet.` : '';
}

async function wartendeHochladen() {
  if (laeuft || DEMO || !graph.angemeldet() || !navigator.onLine) return;
  laeuft = true;
  let fertig = 0;
  try {
    for (const a of meine(await warten.alle())) {
      try {
        // Kam die Datei beim ersten Versuch doch an (nur die Antwort ging verloren), nicht doppelt hochladen
        if (!(await sp.schonDa(a.pfad, a.name, a.blob, a.seit))) await sp.hochladen(a.pfad, a.name, a.blob);
        await warten.entfernen(a.id);
        fertig++;
      } catch (e) {
        if (ohneNetz(e)) break;
        console.warn('Upload aus der Warteschlange fehlgeschlagen', a.name, e);
      }
    }
  } finally {
    laeuft = false;
    await wartenZeigen();
  }
  if (fertig) { melden(`${fertig} gemerkte ${fertig === 1 ? 'Datei' : 'Dateien'} hochgeladen.`); ordnerZeichnen(); }
}
window.addEventListener('online', wartendeHochladen);
$('btnWarten').onclick = () => {
  if ($('btnWarten').title) melden($('btnWarten').title, 7000);
  if (!navigator.onLine) melden('Noch kein Netz. Die Dateien bleiben auf dem Gerät gemerkt.');
  else wartendeHochladen();
};

// ---------- Bedienung ----------
$('suche').addEventListener('input', (e) => {
  zustand.filter = e.target.value.trim();
  baustellenZeichnen();
  if (zustand.filter) sicht('baustellen');
});
$('btnZurueck').onclick = () => sicht(document.body.dataset.sicht === 'ordner' ? 'baustellen' : 'bereiche');
$('btnKonto').onclick = () => { if (!DEMO && confirm('Abmelden?')) graph.abmelden(); };
$('btnAnmelden').onclick = () => graph.anmelden().catch(e => { $('anmeldeFehler').textContent = e.message; $('anmeldeFehler').hidden = false; });

// ---------- Start ----------
async function start() {
  if ('serviceWorker' in navigator && !DEMO) navigator.serviceWorker.register('sw.js').catch(() => {});
  let konto = null;
  if (!DEMO) {
    try {
      konto = await graph.anmeldungStarten();
    } catch (e) {
      $('anmeldeFehler').textContent = `Anmeldung nicht möglich: ${e.message}`;
      $('anmeldeFehler').hidden = false;
    }
    if (!konto) { $('anmeldung').hidden = false; return; }
  }
  const name = DEMO ? 'Vorschau' : (konto.name || konto.username || '');
  $('btnKonto').textContent = name.split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase();
  $('btnKonto').title = DEMO ? 'Vorschau mit Beispieldaten' : `${name}, antippen zum Abmelden`;
  if (DEMO) $('untertitel').textContent = 'Vorschau mit Beispieldaten, nichts wird gespeichert';
  $('app').hidden = false;

  try {
    await datenLaden();
    localStorage.setItem('dashboard-liste', JSON.stringify({ bereiche, buero }));
  } catch (e) {
    // ohne Netz: letzte bekannte Liste vom Gerät
    try { const alt = JSON.parse(localStorage.getItem('dashboard-liste') || 'null'); if (alt) { bereiche = alt.bereiche; buero = alt.buero; } } catch { /* leer */ }
    if (!bereiche.length) melden(navigator.onLine ? `Baustellen konnten nicht geladen werden: ${e.message}` : 'Kein Netz. Baustellen werden geladen, sobald Netz da ist.', 8000);
  }
  try {
    const alt = JSON.parse(localStorage.getItem('dashboard-zustand') || 'null');
    const b = bereiche.find(x => x.name === alt?.bereich);
    if (b) { zustand.bereich = b.name; if (b.baustellen.some(p => p.name === alt.baustelle)) zustand.baustelle = alt.baustelle; }
  } catch { /* alter Stand unlesbar */ }
  if (!zustand.bereich && bereiche.length) zustand.bereich = bereiche[0].name;
  allesZeichnen();
  sicht(zustand.baustelle ? 'ordner' : zustand.bereich ? 'baustellen' : 'bereiche');
  await wartenZeigen();
  wartendeHochladen();
}

start();
