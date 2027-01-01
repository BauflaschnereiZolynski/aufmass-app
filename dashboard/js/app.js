// Baustellen-Dashboard: Bereiche, Baustellen, Ordner wie in MemoMeister. Ablage in SharePoint.
// Teststufe: Die App legt selbst nichts an. Ein Ordner entsteht erst, wenn der Benutzer etwas speichert.

import { CONFIG } from './config.js';
import * as graph from './graph.js';
import * as demo from './demo.js';
import * as warten from './warteschlange.js';

const DEMO = new URLSearchParams(location.search).has('demo');
const sp = DEMO ? demo : graph;
const $ = (id) => document.getElementById(id);
// Dieselbe App läuft als Baustellen-Dashboard und als Gutachten-Dashboard (eigene config.js, eigene Bibliothek).
const GUT = CONFIG.modus === 'gutachter';
const SCHL = CONFIG.schluessel || 'dashboard'; // Vorsilbe für den Speicher auf dem Gerät
const W = CONFIG.wort || { eins: 'Baustelle', viele: 'Baustellen', mappe: 'Mappe', mappen: 'Mappen' };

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

/** Projekt-Nr. aus dem Text eines Streit-Belegs ("Projekt Nr.: 204999") */
export function projektNrAusText(text) {
  const m = String(text || '').match(/Projekt[\s-]*Nr\.?\s*:?\s*(20\d{4})(?!\d)/);
  return m ? m[1] : '';
}

/** Suchbegriff für die Ansichten: Projekt-Nr., sonst die tragenden Wörter des Namens */
export function suchbegriff(name, nummer = '') {
  const nr = nummer || projektNr(name);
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
const zustand = { bereich: null, baustelle: null, ordner: null, filter: '', naehe: null, lfilter: 'alle', sort: 'standard' };
try { zustand.sort = localStorage.getItem(`${SCHL}-sort`) === 'aenderung' ? 'aenderung' : 'standard'; } catch { /* ohne Speicher: Standard */ }
// Favoriten merkt sich das Gerät (Pfad der Mappe)
const FAV_KEY = `${SCHL}-favoriten`;
let favoriten = new Set();
try { favoriten = new Set(JSON.parse(localStorage.getItem(FAV_KEY) || '[]')); } catch { favoriten = new Set(); }
const STERN = 'M12 3l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9 6.6 19.8l1.1-6.1L3.2 9.4l6.1-.8z';

const merkeZustand = () => { localStorage.setItem(`${SCHL}-zustand`, JSON.stringify({ bereich: zustand.bereich, baustelle: zustand.baustelle })); hSync(); };
const sicht = (s) => { document.body.dataset.sicht = s; };

const aktBereich = () => bereiche.find(b => b.name === zustand.bereich) || null;
const eintragVon = (bereich, name) => bereiche.find(b => b.name === bereich)?.baustellen.find(p => p.name === name) || null;
// Ordner der Mappe: im Baustellen-Dashboard <wurzel>/<Bereich>/<Baustelle>; ein Eintrag kann seinen Pfad selbst mitbringen (Gutachten)
const mappePfad = (bereich, name) => eintragVon(bereich, name)?.pfad || `${CONFIG.wurzel}/${sauber(bereich)}/${sauber(name)}`;
const ordnerPfad = (ordnerName) => `${mappePfad(zustand.bereich, zustand.baustelle)}${ordnerName ? '/' + ordnerName : ''}`;
// Freie Bereiche (Fertigung usw.): echte Ordner aus SharePoint statt 01 bis 08. zustand.ordner ist dort der
// Weg unterhalb der Mappe ("UWE/Kantteile"), leer = die Mappe selbst.
const frei = () => !!CONFIG.alleFrei || (CONFIG.freieBereiche || []).includes(zustand.bereich);
const aktOrdner = () => (frei() ? zustand.ordner || '' : zustand.ordner);
const hatOrdner = () => !!zustand.baustelle && (frei() || !!zustand.ordner);
const ordnerDef = () => (frei()
  ? { name: (zustand.ordner || '').split('/').pop() || zustand.baustelle, art: 'ordner', frei: true, aktionen: CONFIG.freiAktionen || ['foto', 'datei'], text: '' }
  : CONFIG.ordner.find(x => x.name === zustand.ordner));
const freiOrdner = {}; // Pfad der Mappe -> Namen der Unterordner

// ---------- Datendatei je Baustelle (baustelle.json im Ordner der Baustelle) ----------
const DATEI = CONFIG.datei || 'baustelle.json';
const datenPfad = (bereich, name) => `${mappePfad(bereich, name)}/${DATEI}`;
// "seit": zuerst aus der Datendatei der Baustelle, sonst aus der alten Projektliste
const seitVon = (p) => String(daten[datenPfad(p.bereich, p.name)]?.seit || p.seit || '').slice(0, 10);
let daten = {}; // Pfad -> Inhalt der Datei oder null (gibt es nicht)
try { daten = JSON.parse(localStorage.getItem(`${SCHL}-daten`) || '{}') || {}; } catch { daten = {}; }
const datenMerken = () => { try { localStorage.setItem(`${SCHL}-daten`, JSON.stringify(daten)); } catch { /* Speicher voll */ } };
const frisch = new Set(); // in dieser Sitzung schon vom Server gelesen
const statusLaeuft = new Set(); // Datendateien, die für den Status in der Liste gerade oder schon angefragt sind

/** Daten einer Baustelle: einmal je Sitzung vom Server, sonst (auch ohne Netz) der Stand vom Gerät. */
async function datenVon(bereich, name) {
  const pfad = datenPfad(bereich, name);
  if (frisch.has(pfad)) return daten[pfad] || null;
  try {
    daten[pfad] = await sp.jsonLesen(pfad);
    frisch.add(pfad);
    datenMerken();
  } catch { /* ohne Netz: alter Stand */ }
  return daten[pfad] || null;
}
const aktDaten = () => (zustand.baustelle ? daten[datenPfad(zustand.bereich, zustand.baustelle)] || null : null);
const aktNr = () => aktDaten()?.projektNr || projektNr(zustand.baustelle || '');

export function adresseText(d) {
  const a = d?.adresse || {};
  const strasse = [a.strasse, a.hausnr].filter(Boolean).join(' ');
  const ort = [a.plz, a.ort].filter(Boolean).join(' ');
  return [strasse, ort].filter(Boolean).join(', ');
}

/** Luftlinie in km */
export function abstandKm(lat1, lon1, lat2, lon2) {
  const r = Math.PI / 180, dLat = (lat2 - lat1) * r, dLon = (lon2 - lon1) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

const standort = () => new Promise((ok, fehler) => {
  if (!navigator.geolocation) { fehler(new Error('Dieses Gerät liefert keinen Standort.')); return; }
  navigator.geolocation.getCurrentPosition(
    (p) => ok({ lat: p.coords.latitude, lon: p.coords.longitude }),
    (e) => fehler(new Error(e.code === 1 ? 'Standort ist für diese Seite nicht erlaubt.' : 'Standort nicht ermittelbar.')),
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
});

// ---------- Daten laden ----------
async function datenLaden() {
  if (GUT) { await gutachtenLaden(); return; }
  const neu = await listeHolen();
  bereiche = neu.bereiche; buero = neu.buero;
  listeStand = neu.ganz ? Date.now() : 0;
}
let listeStand = 0; // Zeitpunkt der letzten vollständig geladenen Liste
/** Liest Bereiche und Mappen. ganz = false, wenn ein Bereich nicht geladen werden konnte (Netz). Mappen mit Ordner in SharePoint tragen da: true. */
async function listeHolen() {
  let ganz = true;
  const karte = new Map(); // Bereich -> Map(Ordnername -> {name, seit, da})
  const dazu = (bereich, name, seit, da) => {
    if (!karte.has(bereich)) karte.set(bereich, new Map());
    const m = karte.get(bereich);
    // Schlüssel ist der Ordnername: "Krähmer: Dach" (Liste) und "Krähmer_ Dach" (Ordner) sind dieselbe Baustelle
    if (!m.has(sauber(name))) m.set(sauber(name), { name, seit: seit || '', ...(da ? { da } : {}) });
  };

  // Die Ordner in SharePoint führen (der Abgleich am PC legt sie an und benennt sie um).
  const ordnerDa = new Map(); // lesbarer Bereich -> Set der Ordnernamen
  if (!DEMO) {
    await Promise.all(CONFIG.bereiche.map(async (b) => {
      try {
        const namen = (await sp.inhalt(`${CONFIG.wurzel}/${sauber(b)}`)).filter(o => o.ordner).map(o => o.name);
        ordnerDa.set(b, new Set(namen.map(sauber)));
        for (const n of namen) dazu(b, n, '', true);
      } catch (e) {
        if (!sp.gesperrt(e)) { ganz = false; console.warn('Bereich nicht lesbar', b, e); }
      }
    }));
  }

  // Die Liste aus dem MemoMeister-Export liefert nur noch das Datum "seit" und die abgeschlossenen Projekte.
  // Eine Baustelle, die es nur dort gibt (z. B. unter altem Namen), erscheint nicht mehr.
  const liste = await sp.eigeneJson(CONFIG.listeDatei);
  for (const p of liste?.projekte || []) {
    const da = ordnerDa.get(p.bereich);
    if (!da || p.bereich === 'Abgeschlossene Projekte') { dazu(p.bereich, p.projekt, p.seit, DEMO); continue; }
    const e = da.has(sauber(p.projekt)) && karte.get(p.bereich)?.get(sauber(p.projekt));
    if (e && !e.seit) e.seit = p.seit || '';
  }
  for (const n of liste?.abgeschlossen || []) dazu('Abgeschlossene Projekte', n, '');

  const reihenfolge = [...CONFIG.bereiche, ...[...karte.keys()].filter(b => !CONFIG.bereiche.includes(b))];
  return {
    ganz,
    bereiche: reihenfolge.filter(b => karte.has(b)).map(b => ({
      name: b,
      baustellen: [...karte.get(b).values()].sort((x, y) => x.name.localeCompare(y.name, 'de')),
    })),
    buero: await sp.darfLesen(CONFIG.belegOrdner[CONFIG.belegOrdner.length - 1]),
  };
}

// ---------- v39 (Stefan, 28.12.2026): Liste aktuell halten ----------
// Mappen wandern auch ohne das Dashboard (nach einer Rechnung schiebt der PC sie nach "Abgeschlossene Projekte").
// Die Liste lädt deshalb nach, wenn das Dashboard wieder nach vorn kommt, und sonst alle 5 Minuten.
const LISTE_VORN = 30000, LISTE_TAKT = 300000;
/** Andere Bereiche, in denen es zu dieser Mappe wirklich einen Ordner gibt */
const mappeAnderswo = (liste, bereich, ordner) => liste.filter(b => b.name !== bereich && b.baustellen.some(p => p.da && sauber(p.name) === ordner)).map(b => b.name);
const fensterOffen = () => !!document.querySelector('dialog[open]');
let listeLaeuft = false;
async function listeAuffrischen(mindestAlter) {
  if (GUT || listeLaeuft || $('app').hidden || !bereiche.length || document.hidden || !navigator.onLine || fensterOffen() || Date.now() - listeStand < mindestAlter) return;
  listeLaeuft = true;
  try {
    const vorher = bereiche, neu = await listeHolen();
    // Teilweise geladen, inzwischen anders geladen oder ein Fenster offen: alte Liste behalten, beim nächsten Mal wieder
    if (!neu.ganz || bereiche !== vorher || fensterOffen()) return;
    listeUebernehmen(neu);
  } catch { /* ohne Netz: alte Liste behalten */ } finally { listeLaeuft = false; }
}
/** Neue Liste einsetzen und nur zeichnen, was sich geändert hat. Ist die offene Mappe gewandert, geht das Dashboard mit. */
function listeUebernehmen(neu) {
  const gleich = JSON.stringify(neu.bereiche) === JSON.stringify(bereiche) && neu.buero === buero;
  listeStand = Date.now();
  if (gleich) return;
  bereiche = neu.bereiche; buero = neu.buero;
  try { localStorage.setItem(`${SCHL}-liste`, JSON.stringify({ bereiche, buero })); } catch { /* Speicher voll */ }
  const b = zustand.bereich, n = zustand.baustelle;
  if (!n || eintragVon(b, n)) { bereicheZeichnen(); baustellenZeichnen(); return; }
  const wo = mappeAnderswo(bereiche, b, sauber(n));
  if (wo.length === 1) {
    zurMappe(wo[0], sauber(n));
    melden(`„${n}“ liegt jetzt in ${bereichLang(wo[0])}.`, 7000);
  } else {
    zustand.baustelle = null; zustand.ordner = null;
    merkeZustand(); linksZu(false); listeSchmal(false); allesZeichnen(); sicht('baustellen');
    melden(`„${n}“ liegt nicht mehr in ${bereichLang(b)}.`, 7000);
  }
}
/** Dieselbe Mappe in ihrem neuen Bereich zeigen; ein geöffneter Ordner bleibt offen */
function zurMappe(bereich, ordner) {
  zustand.bereich = bereich;
  zustand.baustelle = bereiche.find(x => x.name === bereich)?.baustellen.find(p => sauber(p.name) === ordner)?.name || null;
  merkeZustand(); allesZeichnen();
}
document.addEventListener('visibilitychange', () => listeAuffrischen(LISTE_VORN));
addEventListener('focus', () => listeAuffrischen(LISTE_VORN));
setInterval(() => listeAuffrischen(LISTE_TAKT), 60000);

/**
 * Gutachten: Die Fälle liegen als <wurzel>/<Art>/<Jahr>/<Fall> in der Bibliothek "Gutachter".
 * Abgeschlossen ist ein Fall, wenn es in seiner Datendatei steht; ohne Datendatei zählen Fälle aus früheren Jahren als abgeschlossen.
 */
async function gutachtenLaden() {
  const faelle = [];
  await Promise.all(CONFIG.arten.map(async (art) => {
    const oben = `${CONFIG.wurzel}/${art.ordner}`;
    const ebene = (await sp.inhalt(oben)).filter(o => o.ordner);
    await Promise.all(ebene.map(async (j) => {
      if (!/^\d{4}$/.test(j.name)) { faelle.push({ ordner: j.name, jahr: '', art: art.name, pfad: `${oben}/${j.name}` }); return; }
      for (const f of (await sp.inhalt(`${oben}/${j.name}`)).filter(o => o.ordner)) {
        faelle.push({ ordner: f.name, jahr: j.name, art: art.name, pfad: `${oben}/${j.name}/${f.name}` });
      }
    }));
  }));
  const offen = faelle.slice();
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let f = offen.pop(); f; f = offen.pop()) {
      const p = `${f.pfad}/${DATEI}`;
      daten[p] = await sp.jsonLesen(p);
      frisch.add(p);
      f.d = daten[p];
    }
  }));
  datenMerken();
  const heuer = new Date().getFullYear();
  const karte = new Map([...CONFIG.arten.map(a => [a.name, []]), [CONFIG.abgeschlossen, []]]);
  for (const f of faelle) {
    const zu = f.d ? f.d.status === 'abgeschlossen' : (!!f.jahr && Number(f.jahr) < heuer);
    karte.get(zu ? CONFIG.abgeschlossen : f.art).push(f);
  }
  bereiche = [...karte].map(([name, liste]) => ({
    name,
    baustellen: liste.sort((x, y) => y.jahr.localeCompare(x.jahr) || x.ordner.localeCompare(y.ordner, 'de')).map(f => ({
      // gleicher Name in zwei Jahren: Jahr an den Namen
      name: liste.filter(x => x.ordner === f.ordner).length > 1 ? `${f.ordner} (${f.jahr})` : f.ordner,
      seit: '', art: f.art, pfad: f.pfad,
      zusatz: [f.jahr, name === CONFIG.abgeschlossen ? f.art : ''].filter(Boolean).join(', '),
    })),
  }));
  buero = true;
}

// ---------- Zeichnen ----------
// Gruppen der linken Spalte (CONFIG.gruppen): Name eines Bereichs im Dashboard und seine Gruppe
const gruppeVon = (bereich) => (CONFIG.gruppen || []).find(g => g.teile.some(t => t.bereich === bereich)) || null;
const bereichTitel = (bereich) => gruppeVon(bereich)?.teile.find(t => t.bereich === bereich)?.titel || bereich || '';
const bereichLang = (bereich) => (gruppeVon(bereich) ? `${gruppeVon(bereich).name}: ${bereichTitel(bereich)}` : bereich || '');
function bereicheZeichnen() {
  const liste = $('listeBereiche');
  liste.replaceChildren();
  const gezeigt = new Set();
  for (const b of bereiche) {
    const g = gruppeVon(b.name);
    if (g && !gezeigt.has(g.name)) { gezeigt.add(g.name); liste.append(el('p', { class: 'gruppe' }, g.name)); }
    liste.append(el('button', {
      type: 'button', class: g ? 'unter' : null, 'aria-current': b.name === zustand.bereich ? 'true' : null,
      onclick: () => { zustand.bereich = b.name; zustand.baustelle = null; zustand.ordner = null; zustand.naehe = null; merkeZustand(); listeSchmal(false); allesZeichnen(); sicht('baustellen'); },
    }, el('span', { class: 'name' }, bereichTitel(b.name)), el('span', { class: 'grau' }, String(b.baustellen.length))));
  }
  if (!bereiche.length) liste.append(el('p', { class: 'hinweis' }, `Keine ${W.viele} gefunden.`));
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
    $('bereichName').textContent = bereichTitel(b?.name);
  }
  $('bereichAnzahl').textContent = `${treffer.length} ${treffer.length === 1 ? W.mappe : W.mappen}`;
  $('btnNaehe').setAttribute('aria-pressed', zustand.naehe ? 'true' : 'false');
  $('btnMappe').hidden = !mappeErlaubt();
  if (zustand.naehe) {
    for (const p of treffer) {
      const d = daten[datenPfad(p.bereich, p.name)];
      p.km = d?.lat && d?.lon ? abstandKm(zustand.naehe.lat, zustand.naehe.lon, d.lat, d.lon) : null;
    }
    treffer.sort((x, y) => (x.km ?? 1e9) - (y.km ?? 1e9));
  }
  // Filter (Favoriten, heute geändert) und Sortierung nach letzter Änderung
  const alleTreffer = treffer;
  const zuletzt = (p) => kartenInfo[mappePfad(p.bereich, p.name)]?.zuletzt || '';
  const brauchtStand = zustand.lfilter === 'heute' || (zustand.sort === 'aenderung' && !zustand.naehe);
  const statusVon = (p) => fertigungStatus(daten[datenPfad(p.bereich, p.name)]);
  // Freie Bereiche (Fertigung): Datendateien der wenigen Mappen einmal je Sitzung holen, damit der Status in der Liste steht
  if (!GUT && !f && CONFIG.freieBereiche.includes(zustand.bereich)) {
    const fehlt = alleTreffer.filter(p => !frisch.has(datenPfad(p.bereich, p.name)) && !statusLaeuft.has(datenPfad(p.bereich, p.name)));
    if (fehlt.length) {
      fehlt.forEach(p => statusLaeuft.add(datenPfad(p.bereich, p.name)));
      Promise.all(fehlt.map(p => datenVon(p.bereich, p.name))).then(() => { if (fehlt.some(statusVon)) baustellenZeichnen(); });
    }
  }
  const mitStatus = !GUT && alleTreffer.some(statusVon);
  if (zustand.lfilter === 'offen' && !mitStatus) zustand.lfilter = 'alle';
  if (zustand.lfilter === 'offen') treffer = treffer.filter(p => statusVon(p) === 'offen');
  if (zustand.lfilter === 'favoriten') treffer = treffer.filter(p => favoriten.has(mappePfad(p.bereich, p.name)));
  if (zustand.lfilter === 'heute') {
    const heute = new Date().toDateString();
    treffer = treffer.filter(p => zuletzt(p) && new Date(zuletzt(p)).toDateString() === heute);
  }
  if (zustand.sort === 'aenderung' && !zustand.naehe) treffer = [...treffer].sort((x, y) => zuletzt(y).localeCompare(zuletzt(x)));
  if (zustand.lfilter !== 'alle') $('bereichAnzahl').textContent = `${treffer.length} von ${alleTreffer.length}`;
  listeFilterZeichnen(mitStatus);
  const laedt = brauchtStand && kartenAlleLaden(alleTreffer);
  if (!treffer.length && zustand.lfilter !== 'alle') {
    liste.append(el('p', { class: 'hinweis' }, laedt ? 'Lade …'
      : zustand.lfilter === 'offen' ? 'Nichts offen. Alles ist als erledigt gemeldet.'
      : zustand.lfilter === 'favoriten' ? 'Noch keine Favoriten. Tippe auf den Stern einer Karte.' : 'Heute wurde hier noch nichts geändert.'));
  }
  for (const p of treffer) {
    const km = zustand.naehe ? (p.km === null ? 'ohne Standort' : `${p.km < 10 ? p.km.toFixed(1).replace('.', ',') : Math.round(p.km)} km`) : '';
    const unter = [km, f ? p.bereich : (!km && seitVon(p) ? 'seit ' + datumDe(seitVon(p)) : (!km && p.zusatz) || '')].filter(Boolean).join(', ');
    // Karte: Vorschaubild, Name, Ort und Projekt-Nr., Kurzinfo (Fotos, Aufmaße) wird nachgeladen
    const bild = el('span', { class: 'kbild' }, ordnerSymbol());
    const ortNr = el('span', { class: 'grau ortnr' }, karteOrtNr(p));
    const kurz = el('span', { class: 'kurz', hidden: '' });
    const zeile = el('button', {
      type: 'button', class: 'karte', title: p.name, 'aria-current': p.name === zustand.baustelle && p.bereich === zustand.bereich ? 'true' : null,
      onclick: () => { zustand.bereich = p.bereich; zustand.baustelle = p.name; zustand.ordner = null; merkeZustand(); linksZu(true); listeSchmal(true); allesZeichnen(); sicht('ordner'); },
    }, bild, el('span', { class: 'ktext' }, el('span', { class: 'name' }, p.name), ortNr, unter ? el('span', { class: 'grau' }, unter) : null,
      statusVon(p) ? el('span', { class: 'fstatus klein ' + statusVon(p) }, statusVon(p) === 'erledigt' ? 'Erledigt' : 'Offen') : null, kurz));
    const mp = mappePfad(p.bereich, p.name), fav = favoriten.has(mp);
    const stern = el('span', { class: 'stern' + (fav ? ' an' : ''), role: 'button', tabindex: '0', 'aria-pressed': fav ? 'true' : 'false',
      'aria-label': fav ? 'Favorit entfernen' : 'Als Favorit merken', title: fav ? 'Favorit entfernen' : 'Als Favorit merken' }, symbol(STERN));
    const sternTipp = (e) => {
      e.preventDefault(); e.stopPropagation();
      if (favoriten.has(mp)) favoriten.delete(mp); else favoriten.add(mp);
      try { localStorage.setItem(FAV_KEY, JSON.stringify([...favoriten])); } catch { /* Speicher voll: gilt nur für diese Sitzung */ }
      baustellenZeichnen();
    };
    stern.addEventListener('click', sternTipp);
    stern.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') sternTipp(e); });
    stern.addEventListener('pointerdown', (e) => e.stopPropagation()); // kein langes Drücken auf dem Stern
    zeile.append(stern);
    karteFuellen(p, { bild, ortNr, kurz });
    karteBeobachten(zeile, p, { bild, ortNr, kurz });
    if (buero) langDruck(zeile, () => mappeLoeschen(p)); // lange drücken: Mappe löschen (nur Büro)
    liste.append(zeile);
  }
  if (!treffer.length && zustand.lfilter === 'alle') liste.append(el('p', { class: 'hinweis' }, f ? `Kein Treffer.` : `Keine ${W.viele} in diesem Bereich.`));
}

// ---------- Karten der Baustellen: Vorschaubild und Kurzinfo ----------
// Je Baustelle: neuestes Foto aus "03 Baustellen Bilder", Zahl der Fotos und der Aufmaße.
// Geladen wird erst, wenn die Karte sichtbar ist, höchstens drei Abfragen gleichzeitig.
// Die Zahlen bleiben im Gerät gemerkt (localStorage), die Bildadresse gilt nur für diese Sitzung.
const KARTEN_KEY = (CONFIG.modus === 'gutachter' ? 'gutachter' : 'dashboard') + '-karten';
let kartenInfo = {};
try { kartenInfo = JSON.parse(localStorage.getItem(KARTEN_KEY) || '{}') || {}; } catch { kartenInfo = {}; }
const kartenBild = new Map();   // Mappenpfad -> Adresse des Vorschaubilds
const kartenFrisch = new Set(); // in dieser Sitzung schon geladen
const kartenVersucht = new Set(); // schon einmal versucht (auch ohne Erfolg): kein Dauerlauf ohne Netz
let kartenAlleLaeuft = false;
/** Stand aller Karten der Liste holen (für "Heute geändert" und die Sortierung). true, solange geladen wird. */
function kartenAlleLaden(liste) {
  const offen = liste.filter(p => !kartenVersucht.has(mappePfad(p.bereich, p.name)));
  if (kartenAlleLaeuft) return true;
  if (!offen.length) return false;
  kartenAlleLaeuft = true;
  let i = 0;
  Promise.all([0, 1, 2].map(async () => { while (i < offen.length) await karteLaden(offen[i++]); }))
    .finally(() => { kartenAlleLaeuft = false; baustellenZeichnen(); });
  return true;
}
function listeFilterZeichnen(mitStatus = false) {
  const feld = $('listeFilter');
  const chip = (wert, text) => el('button', { type: 'button', class: 'fchip', 'aria-pressed': zustand.lfilter === wert ? 'true' : 'false',
    onclick: () => { zustand.lfilter = wert; baustellenZeichnen(); } }, text);
  feld.replaceChildren(chip('alle', 'Alle'), ...(mitStatus ? [chip('offen', 'Offen')] : []), chip('favoriten', 'Favoriten'), chip('heute', 'Heute geändert'),
    el('button', { type: 'button', class: 'fsort', title: 'Sortierung wechseln', onclick: () => {
      zustand.sort = zustand.sort === 'aenderung' ? 'standard' : 'aenderung';
      try { localStorage.setItem(`${SCHL}-sort`, zustand.sort); } catch { /* nur für diese Sitzung */ }
      baustellenZeichnen();
    } }, zustand.sort === 'aenderung' ? 'Sortiert: letzte Änderung' : 'Sortiert: Standard'));
}
const kartenWarten = [];
let kartenLaeuft = 0;
const karteMitInfo = (p) => !GUT && !CONFIG.alleFrei && !(CONFIG.freieBereiche || []).includes(p.bereich);
function karteOrtNr(p) {
  if (GUT) return '';
  const d = daten[datenPfad(p.bereich, p.name)];
  const nr = d?.projektNr || projektNr(p.name);
  return [d?.adresse?.ort, nr && !p.name.includes(nr) ? nr : ''].filter(Boolean).join(' · ');
}
function karteFuellen(p, teile) {
  const pfad = mappePfad(p.bereich, p.name);
  teile.ortNr.textContent = karteOrtNr(p);
  teile.ortNr.hidden = !teile.ortNr.textContent;
  const url = kartenBild.get(pfad);
  if (url && !teile.bild.querySelector('img')) {
    const img = el('img', { src: url, alt: '', loading: 'lazy' });
    img.onerror = () => img.remove();
    teile.bild.append(img);
  }
  const i = kartenInfo[pfad];
  const text = i ? [i.fotos ? `${i.fotos} ${i.fotos === 1 ? 'Foto' : 'Fotos'}` : '', i.aufmass ? `${i.aufmass} ${i.aufmass === 1 ? 'Aufmaß' : 'Aufmaße'}` : ''].filter(Boolean).join(' · ') : '';
  teile.kurz.textContent = text;
  teile.kurz.hidden = !text;
}
const neuestes = (...listen) => listen.flat().reduce((m, d) => (String(d.geaendert || '') > m ? String(d.geaendert) : m), '');
async function karteLaden(p) {
  const pfad = mappePfad(p.bereich, p.name);
  if (kartenFrisch.has(pfad)) return;
  kartenFrisch.add(pfad);
  kartenVersucht.add(pfad);
  try {
    if (!karteMitInfo(p)) { // freie Bereiche und Gutachten: nur die letzte Änderung der obersten Ebene
      kartenInfo[pfad] = { zuletzt: neuestes(await sp.inhalt(pfad)) };
      try { localStorage.setItem(KARTEN_KEY, JSON.stringify(kartenInfo)); } catch { /* nur für diese Sitzung */ }
      return;
    }
    await datenVon(p.bereich, p.name);
    const bilder = (await sp.inhalt(`${pfad}/03 Baustellen Bilder`)).filter(d => !d.ordner && istBild(d));
    const neu = bilder.sort((a, b) => String(b.geaendert).localeCompare(String(a.geaendert)))[0];
    if (neu?.bild) kartenBild.set(pfad, neu.bild);
    const masse = (await sp.inhalt(`${pfad}/04 Aufmaß`)).filter(d => !d.ordner);
    const aufmass = masse.filter(d => /\.pdf$/i.test(d.name)).length;
    const notizen = (await sp.inhalt(`${pfad}/05 Notizen`)).filter(d => !d.ordner);
    // letzte Änderung: neueste Datei aus Fotos, Aufmaß und Notizen
    kartenInfo[pfad] = { fotos: bilder.length, aufmass, zuletzt: neuestes(bilder, masse, notizen) };
    try { localStorage.setItem(KARTEN_KEY, JSON.stringify(kartenInfo)); } catch { /* Speicher voll: nur für diese Sitzung */ }
  } catch { kartenFrisch.delete(pfad); /* ohne Netz oder ohne Recht: Karte bleibt, wie sie ist */ }
}
function kartenWeiter() {
  while (kartenLaeuft < 3 && kartenWarten.length) {
    const { p, teile } = kartenWarten.shift();
    kartenLaeuft++;
    karteLaden(p).then(() => { if (teile.kurz.isConnected) karteFuellen(p, teile); }).finally(() => { kartenLaeuft--; kartenWeiter(); });
  }
}
const kartenSicht = 'IntersectionObserver' in window ? new IntersectionObserver((treffer) => {
  for (const t of treffer) {
    if (!t.isIntersecting) continue;
    kartenSicht.unobserve(t.target);
    const k = t.target._karte;
    if (k) { kartenWarten.push(k); kartenWeiter(); }
  }
}, { rootMargin: '200px' }) : null;
function karteBeobachten(zeile, p, teile) {
  if (!karteMitInfo(p) || !kartenSicht || kartenFrisch.has(mappePfad(p.bereich, p.name))) return;
  zeile._karte = { p, teile };
  kartenSicht.observe(zeile);
}

// Farbe und Symbol je Ordner 01 bis 08 der Baustelle; alle anderen Ordner: Ordner-Symbol in Grau
const ORDNER_BILD = {
  '01': ['#303F70', 'M8 4h8l3 3v13H5V4zM9 11h6M9 15h6'],
  '02': ['#2F7A6B', 'M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14'],
  '03': ['#B8693A', 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM9 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM21 16l-5-5-8 8'],
  '04': ['#7A4E9A', 'M3 17 17 3l4 4L7 21zM14 6l2 2M11 9l2 2M8 12l2 2'],
  '05': ['#8A7A2F', 'M5 4h14v11l-5 5H5zM14 20v-5h5M8 9h8M8 12h5'],
  '06': ['#3B6FA8', 'M3 8l9-4 9 4-9 4zM3 8v8l9 4 9-4V8M12 12v8'],
  '07': ['#9A3D4E', 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6'],
  '08': ['#4F6B3A', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12l3 3 5-6'],
};
function kachelBild(name, fest) {
  const art = fest ? ORDNER_BILD[String(name).slice(0, 2)] : null;
  const s = el('span', { class: 'symbol' }, art ? symbol(art[1]) : ordnerSymbol());
  return { s, farbe: art ? art[0] : '#647089' };
}
function kachel(name, eigenschaften, fest, ...mehr) {
  const { s, farbe } = kachelBild(name, fest);
  const b = el('button', eigenschaften, s, el('span', {}, name), ...mehr);
  b.style.setProperty('--f', farbe);
  return b;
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
  $('pfadBereich').textContent = bereichLang(zustand.bereich);
  $('baustelleName').textContent = zustand.baustelle;
  infoZeichnen();
  const kacheln = $('kacheln');
  kacheln.replaceChildren();
  // Ist ein Ordner gewählt, werden die Kacheln zu einer schmalen Zeile, der Inhalt bekommt den Platz.
  // Tipp auf die gewählte Kachel schließt den Ordner, die Kacheln sind wieder groß.
  kacheln.classList.toggle('klein', !!zustand.ordner);
  if (frei()) {
    const mappe = ordnerPfad('');
    const namen = freiOrdner[mappe];
    if (!namen) {
      kacheln.append(el('p', { class: 'grau' }, 'Lade Ordner …'));
      sp.inhalt(mappe).then(async l => { const z = await zeichnungenVon(mappe, l); freiOrdner[mappe] = l.filter(d => d.ordner && !(z.versteckt && d.name === ZEICHNUNGEN)).map(d => d.name).sort((a, b) => a.localeCompare(b, 'de')); })
        .catch(() => { freiOrdner[mappe] = []; })
        .then(() => { if (frei() && ordnerPfad('') === mappe) baustelleZeichnen(); });
    } else {
      const oben = (zustand.ordner || '').split('/')[0];
      for (const n of namen) {
        kacheln.append(kachel(n, {
          type: 'button', 'aria-current': n === oben ? 'true' : null,
          onclick: () => { zustand.ordner = n === oben && zustand.ordner === n ? null : n; baustelleZeichnen(); ordnerZeichnen(); },
        }, false));
      }
      // Gutachten: Die vorgesehenen Ordner der Art (privat, Gericht) auf Knopfdruck anlegen
      const fehlend = sollOrdner().filter(n => !namen.includes(n));
      if (fehlend.length) {
        kacheln.append(kachel(namen.length ? `${fehlend.length} fehlende Ordner anlegen` : 'Ordner anlegen',
          { type: 'button', class: 'ansicht', onclick: () => ordnerAnlegen(fehlend) }, false));
      }
    }
    $('ordnerFeld').hidden = false;
    return;
  }
  for (const o of CONFIG.ordner) {
    if (o.nurBuero && !buero) continue; // für Monteure gar nicht vorhanden
    const ansicht = o.art === 'belege'; // 01 hat inzwischen einen echten Ordner und sieht aus wie die anderen
    kacheln.append(kachel(o.name, {
      type: 'button', class: ansicht ? 'ansicht' : '', 'aria-current': o.name === zustand.ordner ? 'true' : null,
      onclick: () => { zustand.ordner = o.name === zustand.ordner ? null : o.name; baustelleZeichnen(); ordnerZeichnen(); },
    }, true, ansicht ? el('span', { class: 'marke' }, o.nurBuero ? 'NUR BÜRO' : 'ANSICHT') : null));
  }
  $('ordnerFeld').hidden = !zustand.ordner;
}

const sollOrdner = () => (GUT && zustand.baustelle
  ? CONFIG.arten.find(a => a.name === eintragVon(zustand.bereich, zustand.baustelle)?.art)?.ordnerListe || [] : []);
async function ordnerAnlegen(namen) {
  const mappe = ordnerPfad('');
  try {
    for (const n of namen) await sp.ordnerSichern(`${mappe}/${n}`);
    melden(`${namen.length} Ordner angelegt.`);
  } catch (e) {
    melden(sp.gesperrt(e) ? 'Kein Schreibrecht in diesem Ordner.' : `Anlegen fehlgeschlagen: ${e.message}`, 7000);
  }
  delete freiOrdner[mappe];
  if (ordnerPfad('') === mappe) baustelleZeichnen();
}

// Symbole der Knöpfe (Linienzeichnung)
const KARTE = 'M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5L9 4zM9 4v13.5M15 6.5V20';
const PERSON = 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c0-3.3 3.6-5.5 8-5.5s8 2.2 8 5.5';
function symbol(pfad) {
  const ns = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(ns, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'path'); p.setAttribute('d', pfad); s.append(p);
  return s;
}

// ---------- Kontakt der Baustelle ----------
const KONTAKT = { datKName: 'name', datKTelefon: 'telefon', datKMobil: 'mobil', datKEmail: 'email', datKHinweis: 'hinweis' };
export const hatKontakt = (d) => !!d?.kontakt && ['name', 'telefon', 'mobil', 'email'].some(k => String(d.kontakt[k] || '').trim());
/** Nummer für den tel:-Link: nur Ziffern und führendes Plus */
export const telLink = (nr) => 'tel:' + String(nr).trim().replace(/(?!^\+)[^\d]/g, '');
function kontaktDialog() {
  const k = aktDaten()?.kontakt || {};
  $('kontaktZiel').textContent = zustand.baustelle;
  const feld = $('kontaktInhalt');
  feld.replaceChildren();
  if (k.name) feld.append(el('strong', {}, k.name));
  if (k.hinweis) feld.append(el('span', { class: 'grau' }, k.hinweis));
  if (k.telefon) feld.append(el('a', { href: telLink(k.telefon) }, el('span', {}, 'Telefon'), k.telefon));
  if (k.mobil) feld.append(el('a', { href: telLink(k.mobil) }, el('span', {}, 'Mobil'), k.mobil));
  if (k.email) feld.append(el('a', { href: 'mailto:' + encodeURIComponent(k.email).replace(/%40/g, '@') }, el('span', {}, 'E-Mail'), k.email));
  $('dlgKontakt').showModal();
}
$('kontaktZu').onclick = () => $('dlgKontakt').close();

/** Kopf der Baustelle: Projekt-Nr., Kunde, Adresse, Knöpfe Navigation und Bearbeiten */
function infoZeichnen() {
  const d = aktDaten();
  const nr = aktNr();
  const adr = adresseText(d);
  $('baustelleInfo').textContent = GUT
    ? ([d?.aktenzeichen ? `Az. ${d.aktenzeichen}` : '', d?.gericht, d?.auftraggeber ? `Auftraggeber: ${d.auftraggeber}` : '',
      d?.auftragsdatum ? `Auftrag vom ${datumDe(d.auftragsdatum)}` : '', adr].filter(Boolean).join(' · ') || 'Noch keine Daten zum Fall eingetragen.')
    : [nr ? `Projekt-Nr. ${nr}` : 'ohne Projekt-Nr.', d?.kunde, adr, buero && d?.anfrageOrdner ? `Unterlagen: ${d.anfrageOrdner}` : ''].filter(Boolean).join(' · ');
  if (GUT) fallZeichnen(d);
  const feld = $('baustelleKnoepfe');
  feld.replaceChildren();
  const ziel = d?.lat && d?.lon ? `${d.lat},${d.lon}` : adr;
  if (ziel) {
    feld.append(el('a', { class: 'knopf', target: '_blank', rel: 'noopener', href: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(ziel)}` }, symbol(KARTE), 'Navigation'));
  }
  if (hatKontakt(d)) feld.append(el('button', { type: 'button', class: 'knopf', onclick: kontaktDialog }, symbol(PERSON), 'Kontakt'));
  if (buero) feld.append(el('button', { type: 'button', class: 'knopf', onclick: datenDialog }, d ? 'Daten bearbeiten' : 'Daten eintragen'));
  if (buero && !GUT && WECHSEL.includes(zustand.bereich)) feld.append(el('button', { type: 'button', class: 'knopf', onclick: bereichDialog }, 'Bereich wechseln'));
  // Fertigung: Status Offen/Erledigt, sobald die Mappe einen trägt (baustelle.json, Feld fertigung)
  const st = !GUT && fertigungStatus(d);
  if (st) {
    const b = zustand.bereich, n = zustand.baustelle;
    const wann = st === 'erledigt' && d.fertigung.erledigtAm ? ` am ${datumDe(d.fertigung.erledigtAm.slice(0, 10))}` : '';
    const wer = st === 'erledigt' && d.fertigung.erledigtVon ? ` von ${d.fertigung.erledigtVon}` : '';
    feld.append(el('span', { class: 'fstatus ' + st }, st === 'erledigt' ? `Erledigt${wann}${wer}` : 'Offen'));
    feld.append(st === 'offen'
      ? el('button', { type: 'button', class: 'knopf fertig', onclick: () => { if (confirm(`„${n}“ als erledigt melden?`)) fertigungSetzen(b, n, 'erledigt'); } }, 'Erledigt melden')
      : el('button', { type: 'button', class: 'knopf', onclick: () => { if (confirm(`„${n}“ wieder auf offen setzen?`)) fertigungSetzen(b, n, 'offen'); } }, 'Wieder öffnen'));
  }
}
// ---------- Baustelle in einen anderen Bereich schieben (nur Büro, Stefan 16.12.2026) ----------
const WECHSEL = ['Laufende Projekte', 'Angebote abgegeben', 'Angebote Erstellen', 'Abrechnen', 'Abgeschlossene Projekte'];
function bereichDialog() {
  const b = zustand.bereich, n = zustand.baustelle;
  let dlg = $('dlgBereich');
  if (!dlg) { dlg = el('dialog', { id: 'dlgBereich' }); document.body.append(dlg); }
  const zu = () => dlg.close();
  dlg.replaceChildren(el('form', { method: 'dialog' },
    el('h2', {}, 'Bereich wechseln'),
    el('span', { class: 'grau' }, `„${n}“ liegt in ${bereichLang(b)}. Verschieben nach:`),
    el('div', { class: 'bereichwahl' }, ...WECHSEL.filter(x => x !== b).map(x =>
      el('button', { type: 'button', class: 'knopf', onclick: () => { zu(); bereichWechseln(b, n, x); } }, bereichLang(x)))),
    el('div', { class: 'aktionen rechts' }, el('button', { type: 'button', onclick: zu }, 'Abbrechen'))));
  dlg.showModal();
}
async function bereichWechseln(b, n, ziel) {
  const pfad = mappePfad(b, n), ordner = pfad.split('/').pop();
  try {
    await sp.mappeVerschieben(pfad, `${CONFIG.wurzel}/${sauber(ziel)}`);
    await datenLaden();
    const neu = bereiche.find(x => x.name === ziel)?.baustellen.find(p => sauber(p.name) === ordner);
    zustand.bereich = ziel; zustand.baustelle = neu ? neu.name : null; zustand.ordner = null;
    merkeZustand(); allesZeichnen();
    melden(`„${n}“ liegt jetzt in ${bereichLang(ziel)}.`);
  } catch (e) {
    if (e?.status === 404 && await mappeSuchen(b, n, ordner, ziel)) return;
    melden(e?.status === 409 ? `In ${ziel} gibt es schon eine Mappe mit diesem Namen.`
      : e?.status === 404 ? `Zu „${n}“ wurde in SharePoint kein Ordner gefunden. Vermutlich ein alter Eintrag aus MemoMeister.`
        : sp.gesperrt(e) ? 'Kein Schreibrecht in diesem Bereich.' : `Verschieben fehlgeschlagen: ${e.message}`, 7000);
  }
}

/** Der Ordner fehlt am alten Platz: Liste neu laden und zeigen, wo die Mappe jetzt liegt. false = nirgends gefunden */
async function mappeSuchen(b, n, ordner, ziel) {
  let neu;
  try { neu = await listeHolen(); } catch { return false; }
  const wo = mappeAnderswo(neu.bereiche, b, ordner);
  if (!neu.ganz || !wo.length) return false;
  bereiche = neu.bereiche; buero = neu.buero; listeStand = Date.now();
  const da = wo.includes(ziel) ? ziel : wo[0];
  zurMappe(da, ordner);
  melden(da === ziel ? `„${n}“ liegt schon in ${bereichLang(da)}.`
    : `„${n}“ wurde schon verschoben und liegt in ${bereichLang(da)}. Zum Verschieben noch einmal „Bereich wechseln“ antippen.`, 9000);
  return true;
}

/** 'offen' | 'erledigt' | '' (Mappe ohne Status) */
export function fertigungStatus(d) {
  const s = String(d?.fertigung?.status || '').toLowerCase();
  return s === 'offen' || s === 'erledigt' ? s : '';
}
async function fertigungSetzen(bereich, name, status) {
  const pfad = datenPfad(bereich, name), jetzt = new Date().toISOString().slice(0, 19);
  try {
    // frisch lesen, damit Felder von anderer Seite nicht verloren gehen
    const alt = (DEMO ? daten[pfad] : await sp.jsonLesen(pfad)) || daten[pfad];
    if (!alt || !fertigungStatus(alt)) { melden('Diese Mappe hat keinen Status.'); return; }
    const wer = DEMO ? 'Vorschau' : graph.angemeldet()?.name || graph.angemeldet()?.username || '';
    const f = { ...alt.fertigung, status };
    if (status === 'erledigt') { f.erledigtAm = jetzt; f.erledigtVon = wer; } else { delete f.erledigtAm; delete f.erledigtVon; f.wiederOffenAm = jetzt; }
    const neu = { ...alt, fertigung: f, geaendert: jetzt };
    await sp.jsonSchreiben(pfad, neu);
    daten[pfad] = neu; frisch.add(pfad); datenMerken();
    melden(status === 'erledigt' ? 'Als erledigt gemeldet.' : 'Wieder offen.');
  } catch (e) {
    melden(`Status nicht gespeichert: ${e.message || e}`, 7000);
  }
  if (bereich === zustand.bereich && name === zustand.baustelle) infoZeichnen();
  baustellenZeichnen();
}

/** Tage bis zu einem Datum (JJJJ-MM-TT), negativ = vorbei */
export function tageBis(iso, heute = new Date()) {
  const [j, m, t] = String(iso).split('-').map(Number);
  return Math.round((Date.UTC(j, m - 1, t) - Date.UTC(heute.getFullYear(), heute.getMonth(), heute.getDate())) / 86400000);
}
/** "15.01.2027 Gutachten abgeben" je Zeile -> [{datum: '2027-01-15', text}]; wirft bei einer unlesbaren Zeile */
export function fristenLesen(text) {
  const erg = [];
  for (const zeile of String(text).split('\n').map(z => z.trim()).filter(Boolean)) {
    const m = zeile.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})(?!\d)\s*(.*)$/);
    const jahr = m ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : 0;
    const d = m ? new Date(Date.UTC(jahr, Number(m[2]) - 1, Number(m[1]))) : null;
    if (!m || d.getUTCDate() !== Number(m[1]) || d.getUTCMonth() !== Number(m[2]) - 1) throw new Error(`Frist nicht lesbar: "${zeile}". Bitte als "15.01.2027 Text".`);
    erg.push({ datum: d.toISOString().slice(0, 10), text: m[4] });
  }
  return erg.sort((a, b) => a.datum.localeCompare(b.datum));
}
const fristText = (f) => `${f.datum.split('-').reverse().join('.')} ${f.text || ''}`.trim();

/** Gutachten: Fristen und Parteien oben im Fall */
function fallZeichnen(d) {
  const feld = $('fallInfo');
  if (!feld) return;
  feld.replaceChildren();
  for (const f of d?.fristen || []) {
    const t = tageBis(f.datum);
    const wann = t < 0 ? `seit ${-t} ${t === -1 ? 'Tag' : 'Tagen'} vorbei` : t === 0 ? 'heute' : `in ${t} ${t === 1 ? 'Tag' : 'Tagen'}`;
    feld.append(el('p', { class: 'frist' + (t < 0 ? ' vorbei' : t <= 7 ? ' eilig' : '') }, el('strong', {}, 'Frist '), `${fristText(f)} (${wann})`));
  }
  if (d?.parteien) feld.append(el('p', { class: 'parteien' }, el('strong', {}, 'Parteien '), d.parteien));
  feld.hidden = !feld.children.length;
}

/** Liest die Datendatei der gewählten Baustelle nach und zeichnet Kopf und Ansicht neu, wenn sie etwas ändert. */
async function aktDatenLaden() {
  if (!zustand.baustelle) return;
  const b = zustand.bereich, n = zustand.baustelle, vorher = JSON.stringify(aktDaten());
  const d = await datenVon(b, n);
  if (b !== zustand.bereich || n !== zustand.baustelle || JSON.stringify(d) === vorher) return;
  const nrAlt = JSON.parse(vorher)?.projektNr || '';
  infoZeichnen();
  const o = ordnerDef();
  if (o && o.art !== 'ordner' && (d?.projektNr || '') !== nrAlt) ordnerZeichnen();
}

// ---------- Projekt-Nr. aus dem Arbeitsauftrag ----------
// Eine Mappe ohne Projekt-Nr. (von Hand angelegt) bekommt sie aus dem Arbeitsauftrag in den Streit-Belegen:
// Nennen alle gefundenen Aufträge dieselbe Nummer, wird sie in die Datendatei eingetragen. Bei verschiedenen
// Nummern entscheidet das Büro über Knöpfe im Hinweis. Ohne Treffer bleibt alles, wie es ist.
const NR_BELEGE = 6; // so viele Arbeitsaufträge werden höchstens gelesen (neueste zuerst)
async function belegText(d) {
  if (typeof d.text === 'string') return d.text; // Beispieldaten
  const leser = await pdfLaden();
  const doc = await leser.getDocument({ url: await sp.bildOriginal(d.id) }).promise;
  try {
    let text = '';
    for (let s = 1; s <= Math.min(doc.numPages, 2); s++) text += ' ' + (await (await doc.getPage(s)).getTextContent()).items.map(i => i.str).join(' ');
    return text;
  } finally { doc.destroy(); }
}
/**
 * Nummern aus den Belegen: Map(Projekt-Nr. -> {beleg, sicher}). sicher: Der Beleg nennt jedes tragende Wort des
 * Mappennamens als ganzes Wort in gleicher Schreibweise ("Lang" passt nicht auf "lang"). Nur dann wird ohne Rückfrage eingetragen.
 */
export async function nummernAusBelegen(liste, worte = [], lesen = belegText) {
  const passt = (text) => worte.length > 0 && worte.every(w => new RegExp(`(^|[^A-Za-zÄÖÜäöüß])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^A-Za-zÄÖÜäöüß])`).test(text));
  const nummern = new Map();
  const pdfs = liste.filter(d => /^Arbeitsauftrag.*\.pdf$/i.test(d.name)).sort((a, b) => String(b.geaendert).localeCompare(String(a.geaendert))).slice(0, NR_BELEGE);
  for (const d of pdfs) {
    let nr = '', text = '';
    try { text = await lesen(d); nr = projektNrAusText(text); } catch { /* Beleg nicht lesbar: überspringen */ }
    if (nr && !nummern.has(nr)) nummern.set(nr, { beleg: d.name, sicher: passt(text) });
  }
  return nummern;
}
async function projektNrSetzen(bereich, name, nr, beleg) {
  const pfad = datenPfad(bereich, name), jetzt = new Date().toISOString().slice(0, 19);
  const alt = (DEMO ? daten[pfad] : await sp.jsonLesen(pfad)) || { version: 1, name, quelle: 'Dashboard', angelegt: jetzt };
  if (alt.projektNr) return; // inzwischen von anderer Seite eingetragen
  const neu = { ...alt, projektNr: nr, projektNrQuelle: beleg, geaendert: jetzt };
  await sp.jsonSchreiben(pfad, neu);
  daten[pfad] = neu; frisch.add(pfad); datenMerken();
  melden(`Projekt-Nr. ${nr} aus „${beleg}“ übernommen.`, 6000);
  if (bereich === zustand.bereich && name === zustand.baustelle) { infoZeichnen(); baustelleZeichnen(); ordnerZeichnen(); }
}
async function projektNrNachtragen(liste, bereich, name, lauf) {
  let nummern;
  try { nummern = await nummernAusBelegen(liste, suchbegriff(name).begriff.split(' ').filter(Boolean)); } catch { return; }
  if (lauf !== ordnerLauf || bereich !== zustand.bereich || name !== zustand.baustelle || !nummern.size) return;
  try {
    const [[nr, { beleg, sicher }]] = nummern;
    if (nummern.size === 1 && sicher) { await projektNrSetzen(bereich, name, nr, beleg); return; }
  } catch (e) { melden(sp.gesperrt(e) ? 'Projekt-Nr. gefunden, aber kein Schreibrecht für die Daten der Baustelle.' : `Projekt-Nr. nicht eingetragen: ${e.message}`, 6000); return; }
  // mehrere verschiedene Nummern oder Beleg passt nicht sicher zum Namen: Auswahl im Hinweis
  const hinweis = $('ordnerHinweis');
  hinweis.append(el('span', { class: 'nrwahl' }, nummern.size > 1 ? ' Die Arbeitsaufträge nennen verschiedene Projekt-Nummern. Welche gilt? ' : ' Ein Arbeitsauftrag nennt eine Projekt-Nr. Antippen übernimmt sie: ',
    ...[...nummern].map(([nr, { beleg }]) => el('button', { type: 'button', class: 'knopf klein', title: beleg,
      onclick: () => projektNrSetzen(bereich, name, nr, beleg).catch(e => melden(`Projekt-Nr. nicht eingetragen: ${e.message}`, 6000)) }, nr))));
}

let ordnerLauf = 0; // nur die jüngste Anfrage darf die Dateiliste füllen

// ---------- Unterordner "Zeichnungen" der Aufmaß-App: bearbeitbare Dateien, im Dashboard unsichtbar ----------
const ZEICHNUNGEN = 'Zeichnungen';
const ZEICHNUNG_ENDE = /\.aufmass$/i;
/**
 * Liest den Unterordner "Zeichnungen" eines Ordners. versteckt = true, wenn er nur Dateien der Aufmaß-App
 * enthält (ein gleichnamiger Ordner mit anderem Inhalt bleibt sichtbar). map: Name ohne Endung -> Datei.
 */
async function zeichnungenVon(pfad, alles) {
  const leer = { versteckt: false, map: new Map() };
  if (!alles.some(d => d.ordner && d.name === ZEICHNUNGEN)) return leer;
  try {
    const innen = await sp.inhalt(`${pfad}/${ZEICHNUNGEN}`);
    if (innen.some(d => d.ordner || !ZEICHNUNG_ENDE.test(d.name))) return leer;
    return { versteckt: true, map: new Map(innen.map(d => [d.name.replace(ZEICHNUNG_ENDE, ''), d])) };
  } catch { return leer; }
}
const istPdf = (d) => !d.ordner && /\.pdf$/i.test(d.name);
const istZeichnung = (d) => istPdf(d) && !!zeichnungZu(d);
const zeichnungZu = (d) => (d.ordner ? null : gezeigt.zeichnungen?.get(d.name.replace(/\.pdf$/i, '')) || null);

async function ordnerZeichnen() {
  hSync();
  const o = ordnerDef();
  if (!o || !hatOrdner()) { $('ordnerFeld').hidden = true; return; }
  const lauf = ++ordnerLauf;
  $('ordnerFeld').hidden = false;
  $('ordnerName').textContent = o.name;
  $('ordnerText').textContent = o.text;
  const hinweis = $('ordnerHinweis');
  hinweis.hidden = true;
  const dateien = $('dateien');
  dateien.replaceChildren(el('p', { class: 'grau' }, 'Lade …'));
  aktionenZeichnen(o);

  let liste = [], unter = [], zeichnungen = new Map();
  try {
    if (o.frei) {
      const weg = aktOrdner();
      $('ordnerPfad').textContent = ordnerPfad(weg);
      const alles = await sp.inhalt(ordnerPfad(weg));
      const z = await zeichnungenVon(ordnerPfad(weg), alles);
      zeichnungen = z.map;
      unter = alles.filter(d => d.ordner && !(z.versteckt && d.name === ZEICHNUNGEN)).sort((a, b) => a.name.localeCompare(b.name, 'de'));
      liste = alles.filter(d => !d.ordner && !(weg === '' && d.name === DATEI));
      if (!liste.length && !unter.length) { hinweis.textContent = 'Dieser Ordner ist leer.'; hinweis.hidden = false; }
    } else if (o.art === 'ordner') {
      $('ordnerPfad').textContent = ordnerPfad(o.name);
      const alles = await sp.inhalt(ordnerPfad(o.name));
      zeichnungen = (await zeichnungenVon(ordnerPfad(o.name), alles)).map;
      liste = alles.filter(d => !d.ordner);
      if (!liste.length) { hinweis.textContent = 'Noch leer. Der Ordner entsteht in SharePoint, sobald du hier etwas speicherst.'; hinweis.hidden = false; }
    } else {
      // Erst die Datendatei (Projekt-Nr.), damit nur einmal gesucht wird
      const eigeneLauf = o.art === 'auftrag' ? sp.inhalt(ordnerPfad(o.name)).catch(() => []) : Promise.resolve([]);
      await datenVon(zustand.bereich, zustand.baustelle);
      if (lauf !== ordnerLauf) return;
      const { begriff, sicher } = suchbegriff(zustand.baustelle, aktNr());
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
        if (o.art === 'auftrag') { // dazu, was im Ordner der Baustelle selbst liegt (Bestand aus MemoMeister)
          const eigene = (await eigeneLauf).filter(d => !d.ordner);
          const namen = new Set(eigene.map(d => d.name));
          liste = eigene.concat(liste.filter(d => !namen.has(d.name)));
        }
        hinweis.textContent = sicher
          ? `Treffer zur Projekt-Nr. ${begriff}.`
          : `Suchtreffer zu "${begriff}", nicht sicher zugeordnet. Trage die Projekt-Nr. in den Daten der Baustelle ein, dann stimmt die Zuordnung.`;
        // Mappe ohne Projekt-Nr.: Nummer aus den gefundenen Arbeitsaufträgen lesen (nur Büro, läuft nebenher)
        if (!sicher && o.art === 'auftrag' && buero && !GUT) projektNrNachtragen(liste, zustand.bereich, zustand.baustelle, lauf);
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
  // Wartende Uploads dieses Ordners (liegen noch auf dem Gerät)
  let wartend = [];
  if (o.frei || o.art === 'ordner') {
    try { wartend = (await warten.alle()).filter(a => a.pfad === ordnerPfad(aktOrdner())); } catch { wartend = []; }
    if (lauf !== ordnerLauf) return;
  }
  wartUrls.splice(0).forEach(u => URL.revokeObjectURL(u));
  dateien.replaceChildren();
  if (o.frei) {
    const weg = aktOrdner();
    const hin = (ziel) => { zustand.ordner = ziel; baustelleZeichnen(); ordnerZeichnen(); };
    if (weg) dateien.append(el('a', { href: '#', onclick: (e) => { e.preventDefault(); hin(weg.split('/').slice(0, -1).join('/')); } },
      el('span', { class: 'bild' }, '←'), el('span', {}, 'Zurück'), el('span', { class: 'grau' }, '')));
  }
  gezeigt = { liste, unter: o.frei ? unter : [], zeichnungen, pfad: o.art === 'ordner' ? ordnerPfad(aktOrdner()) : '', ordner: o };
  if (auswahl && auswahl.pfad !== gezeigt.pfad) auswahl = null;
  if (auswahl) auswahl.ids = new Set(gezeigt.unter.concat(liste).filter(d => auswahl.ids.has(d.id)).map(d => d.id));
  const haken = (d, zeile) => { // Auswählen: Antippen hakt an oder ab
    if (auswahl.ids.has(d.id)) auswahl.ids.delete(d.id); else auswahl.ids.add(d.id);
    zeile.classList.toggle('gewaehlt', auswahl.ids.has(d.id));
    aktionenZeichnen(o);
  };
  const lang = (d, zeile) => { // lange drücken: Auswahl beginnt mit diesem Eintrag
    if (o.art !== 'ordner') return;
    if (!auswahl) { auswahl = { pfad: gezeigt.pfad, ids: new Set([d.id]) }; ordnerZeichnen(); } else if (!auswahl.ids.has(d.id)) haken(d, zeile);
  };
  if (o.frei) {
    const weg = aktOrdner();
    const hin = (ziel) => { zustand.ordner = ziel; baustelleZeichnen(); ordnerZeichnen(); };
    for (const d of unter) {
      const zeile = el('a', { href: '#', class: auswahl?.ids.has(d.id) ? 'gewaehlt' : '' },
        el('span', { class: 'bild ordnerbild' }, ordnerSymbol()), el('span', {}, d.name),
        el('span', { class: 'grau' }, d.anzahl == null ? 'Ordner' : d.anzahl === 1 ? '1 Eintrag' : `${d.anzahl} Einträge`));
      zeile.addEventListener('click', (e) => { e.preventDefault(); if (auswahl) haken(d, zeile); else hin(weg ? weg + '/' + d.name : d.name); });
      langDruck(zeile, () => lang(d, zeile));
      dateien.append(zeile);
    }
  }
  // Bilderordner: Filter nach Kategorie, sobald es Fotos mit Kategorie gibt
  let zeigen = liste;
  const istFotoOrdner = !GUT && !o.frei && o.name === CONFIG.fotoOrdner;
  if (istFotoOrdner) {
    const vorhanden = FOTO_KAT.filter(k => liste.some(d => fotoKat(d.name)?.kat === k));
    const ohne = liste.some(d => !fotoKat(d.name));
    if (fotoFilter && fotoFilter !== 'ohne' && !vorhanden.includes(fotoFilter)) fotoFilter = '';
    if (vorhanden.length) {
      const chip = (wert, text) => el('button', { type: 'button', class: 'fchip', 'aria-pressed': fotoFilter === wert ? 'true' : 'false',
        onclick: () => { fotoFilter = wert; ordnerZeichnen(); } }, text);
      dateien.append(el('div', { class: 'katfilter' }, chip('', 'Alle'), ...vorhanden.map(k => chip(k, k)), ohne ? chip('ohne', 'Ohne Kategorie') : null));
      if (fotoFilter) zeigen = liste.filter(d => (fotoFilter === 'ohne' ? !fotoKat(d.name) : fotoKat(d.name)?.kat === fotoFilter));
    }
  }
  // Wartende und fehlgeschlagene Uploads zuerst
  for (const a of wartend) {
    const eigen = a.konto === kontoId();
    let bild = el('span', { class: 'bild' }, (a.name.split('.').pop() || '').toUpperCase().slice(0, 4));
    if (a.blob?.type?.startsWith('image/')) { const u = URL.createObjectURL(a.blob); wartUrls.push(u); bild = el('img', { class: 'bild', src: u, alt: '' }); }
    const stand = !eigen ? 'anderes Konto' : a.fehler ? 'Fehler' : 'wartet';
    const zeile = el('a', { class: 'wart' + (a.fehler && eigen ? ' fehler' : ''), title: a.fehler ? `Letzter Versuch: ${a.fehler}` : 'Liegt auf dem Gerät, noch nicht in SharePoint' },
      bild, el('span', {}, a.name), el('span', { class: 'stand' }, stand));
    if (eigen && !DEMO) zeile.append(el('button', { type: 'button', class: 'weiter', onclick: () => {
      if (!navigator.onLine) melden('Noch kein Netz. Die Datei bleibt auf dem Gerät gemerkt.'); else wartendeHochladen();
    } }, 'Erneut versuchen'));
    dateien.append(zeile);
  }
  // Notizen als Verlauf (Zeitleiste), solange nicht ausgewählt wird
  const notizen = auswahl ? [] : zeigen.filter(d => /^Notiz .*\.txt$/i.test(d.name));
  if (notizen.length) {
    zeigen = zeigen.filter(d => !notizen.includes(d));
    const verlauf = el('div', { class: 'verlauf' });
    let tag = '';
    for (const d of notizen) {
      const m = d.name.match(/ (\d{2})(\d{2}) (\d{4})-(\d{2})-(\d{2})\.txt$/i);
      const wann = m ? { tag: `${m[5]}.${m[4]}.${m[3]}`, zeit: `${m[1]}:${m[2]}` }
        : { tag: datumDe(d.geaendert), zeit: new Date(d.geaendert).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) };
      if (wann.tag !== tag) { tag = wann.tag; verlauf.append(el('h3', { class: 'vtag' }, tag)); }
      const text = el('p', { class: 'vtext' }, 'Lade …'), wer = el('span', { class: 'grau' }, '');
      const zeile = el('div', { class: 'vz', role: 'button', tabindex: '0', title: 'Antippen: ganze Notiz zeigen' }, el('b', {}, wann.zeit), el('div', {}, text, wer));
      const auf = () => zeile.classList.toggle('offen');
      zeile.addEventListener('click', auf);
      zeile.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); auf(); } });
      langDruck(zeile, () => lang(d, zeile));
      notizInhalt(d).then(n => { text.textContent = n.text || '(leer)'; wer.textContent = n.wer; });
      verlauf.append(zeile);
    }
    dateien.append(verlauf);
  }
  for (const d of zeigen) {
    const endung = (d.name.split('.').pop() || '').toUpperCase().slice(0, 4);
    const bild = d.bild
      ? el('img', { class: 'bild', src: d.bild, alt: '', loading: 'lazy' })
      : el('span', { class: 'bild' }, endung);
    const kat = istFotoOrdner ? fotoKat(d.name) : null;
    const zeile = el('a', { href: d.url, target: '_blank', rel: 'noopener', title: d.name, class: auswahl?.ids.has(d.id) ? 'gewaehlt' : '' },
      bild, kat ? el('span', {}, el('span', { class: 'katmarke' }, kat.kat), kat.text ? ' ' + kat.text : '') : el('span', {}, d.name), el('span', { class: 'grau' }, datumDe(d.geaendert)));
    zeile.addEventListener('click', (e) => {
      if (auswahl) {
        e.preventDefault();
        haken(d, zeile);
      } else if (istBild(d) || istPdf(d)) { // Bilder und PDFs im eigenen Betrachter: bildschirmfüllend, mit Zoom
        e.preventDefault();
        bildZeigen(d);
      }
    });
    if (!auswahl && zeichnungZu(d)) { // Zeichnung der Aufmaß-App: direkt weiterzeichnen
      zeile.append(el('button', { type: 'button', class: 'weiter', onclick: (e) => { e.preventDefault(); e.stopPropagation(); aufmassOeffnen(d.name.replace(/\.pdf$/i, '')); } }, 'Weiterbearbeiten'));
    }
    langDruck(zeile, () => lang(d, zeile));
    dateien.append(zeile);
  }
  aktionenZeichnen(o);
}

/** Langes Drücken (0,5 s ohne Wischen). Der Klick danach und das Kontextmenü des Browsers entfallen. */
function langDruck(zeile, fn) {
  let uhr = 0, ort = null, lief = false;
  const aus = () => { clearTimeout(uhr); uhr = 0; };
  zeile.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    lief = false; ort = { x: e.clientX, y: e.clientY };
    aus();
    uhr = setTimeout(() => { uhr = 0; lief = true; navigator.vibrate?.(15); fn(); }, 500);
  });
  zeile.addEventListener('pointermove', (e) => { if (uhr && ort && Math.hypot(e.clientX - ort.x, e.clientY - ort.y) > 10) aus(); });
  for (const art of ['pointerup', 'pointercancel', 'pointerleave']) zeile.addEventListener(art, aus);
  zeile.addEventListener('click', (e) => { if (lief) { lief = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  zeile.addEventListener('contextmenu', (e) => e.preventDefault());
}

let gezeigt = { liste: [], unter: [], pfad: '', ordner: null }; // was die Dateiliste gerade zeigt
let fotoFilter = '';       // Kategorie im Bilderordner ('' = alle, 'ohne' = ohne Kategorie)
const wartUrls = [];       // Vorschau-Adressen wartender Fotos, werden beim nächsten Zeichnen freigegeben
const notizCache = new Map();
/** Text und Verfasser einer Notiz (Kopf: Titel, dann "Datum, Uhrzeit, Name", Leerzeile, Text) */
function notizInhalt(d) {
  const key = `${d.id}|${d.geaendert}`;
  if (!notizCache.has(key)) {
    notizCache.set(key, sp.textLesen(`${d.pfad}/${d.name}`).then((roh) => {
      if (roh == null) return { text: 'Text nicht lesbar.', wer: '' };
      const t = roh.replace(/\r/g, '').trim();
      const m = t.match(/^Notiz [^\n]*\n([^\n]*)\n\n([\s\S]*)$/);
      if (!m) return { text: t, wer: '' };
      return { text: m[2].trim(), wer: m[1].split(',').slice(2).join(',').trim() };
    }).catch(() => { notizCache.delete(key); return { text: 'Text nicht lesbar (kein Netz?).', wer: '' }; }));
  }
  return notizCache.get(key);
}
let auswahl = null;                                  // {pfad, ids} solange "Auswählen" läuft
const istBild = (d) => !!d.bild && /\.(jpe?g|png|gif|webp|heic|bmp)$/i.test(d.name);

/** Zähler bei gleichem Namen: vor dem Datum am Ende, sonst vor der Endung */
export function nameMitZaehler(name, n) {
  if (n < 2) return name;
  const m = String(name).match(/^(.*?)( \d{4}-\d{2}-\d{2})?(\.[^.]+)?$/);
  return `${m[1]}-${n}${m[2] || ''}${m[3] || ''}`;
}

function aktionenZeichnen(o) {
  const feld = $('aktionen');
  feld.replaceChildren();
  const knopf = (text, fn, haupt, klasse = '') => {
    const k = el('button', { type: 'button', class: (haupt ? 'haupt ' : '') + klasse, onclick: fn }, text);
    feld.append(k);
    return k;
  };
  if (auswahl && o.art === 'ordner') {
    const n = auswahl.ids.size;
    feld.append(el('span', { class: 'zahl' }, `${n} ausgewählt`));
    // v37: Pläne, Aufmaße und Bilder direkt aus der Liste weitergeben; Ordner lassen sich nicht teilen
    const teile = gewaehlte(), nurDateien = n > 0 && teile.every(d => !d.ordner);
    const t = knopf(teilText(teile), async () => {
      if (await teilen(teile, t, () => !!auswahl && teilIds(gewaehlte()) === teilIds(teile)) && auswahl) { auswahl = null; ordnerZeichnen(); }
    });
    t.disabled = !nurDateien;
    if (n && !nurDateien) t.title = 'Ordner lassen sich nicht teilen';
    knopf('Löschen', auswahlLoeschen, false, 'rot').disabled = !n;
    knopf('Verschieben', verschiebenDialog).disabled = !n;
    knopf('Alle', () => { for (const d of gezeigt.liste) auswahl.ids.add(d.id); ordnerZeichnen(); });
    knopf('Fertig', () => { auswahl = null; ordnerZeichnen(); }, true);
    return;
  }
  const a = o.aktionen || [];
  if (a.includes('aufmass')) knopf('Aufmaßblatt', () => aufmassOeffnen(), true);
  // v40 (Stefan, 01.01.2027): Attika, Dachfläche und Fassade öffnen das Aufmaß gleich mit dieser Vorlage
  if (a.includes('aufmass') && CONFIG.aufmassVorlagen?.length) {
    feld.append(el('span', { class: 'gruppe' }, 'Vorlagen'));
    for (const [art, name] of CONFIG.aufmassVorlagen) knopf(name, () => aufmassOeffnen(null, null, art));
  }
  if (a.includes('abnahme')) knopf('Abnahme', () => formular('abnahme'), true);
  if (a.includes('regie')) knopf('Regiebericht', () => formular('regie'), true);
  if (a.includes('foto')) knopf('Foto aufnehmen', () => $('wahlFoto').click(), !a.includes('aufmass') && !a.includes('abnahme'));
  if (a.includes('galerie')) knopf('Aus Galerie', () => $('wahlGalerie').click());
  if (a.includes('notiz')) knopf('Neue Notiz', notizDialog, true);
  if (a.includes('datei')) knopf('Datei hinzufügen', () => $('wahlDatei').click(), a.length === 1);
  if (o.frei && (!GUT || zustand.ordner)) knopf(GUT ? 'Neue Skizze' : 'Neue Zeichnung', aufmassOeffnen); // Aufmaß-App speichert in genau diesen Ordner
  if (o.frei && buero) knopf('Neuer Ordner', () => mappeDialog(true));
  if (o.art === 'ordner' && gezeigt.ordner === o && (gezeigt.liste.length || gezeigt.unter.length)) {
    knopf('Auswählen', () => { auswahl = { pfad: gezeigt.pfad, ids: new Set() }; ordnerZeichnen(); });
  }
}

// ---------- Auswählen: Löschen und Verschieben ----------
const gewaehlte = () => gezeigt.unter.concat(gezeigt.liste).filter(d => auswahl?.ids.has(d.id));
const wasText = (liste) => {
  const o = liste.filter(d => d.ordner).length, f = liste.length - o;
  if (liste.length === 1) return `${o ? 'Ordner ' : ''}"${liste[0].name}"`;
  return [o ? `${o} Ordner` : '', f ? `${f} ${f === 1 ? 'Datei' : 'Dateien'}` : ''].filter(Boolean).join(' und ');
};
/** Nach Änderungen an Ordnern: Kacheln der Mappe neu lesen */
const ordnerNeu = () => { delete freiOrdner[ordnerPfad('')]; baustelleZeichnen(); };

/** Büro: ganze Mappe aus der Liste löschen (lange drücken). Sie liegt danach im Papierkorb von SharePoint. */
async function mappeLoeschen(p) {
  const pfad = mappePfad(p.bereich, p.name);
  let id, n = 0;
  try { id = await sp.ordnerSichern(pfad); n = await sp.anzahl(id); }
  catch (e) { melden(sp.gesperrt(e) ? 'Kein Zugriff auf diese Mappe.' : `Fehler: ${e.message}`, 7000); return; }
  if (!confirm(`${W.mappe} "${p.name}" mit ${n} ${n === 1 ? 'Eintrag' : 'Einträgen'} löschen?\nSie liegt danach 93 Tage im Papierkorb von SharePoint und lässt sich dort zurückholen.`)) return;
  try {
    await sp.loeschen(id);
    if (zustand.bereich === p.bereich && zustand.baustelle === p.name) { zustand.baustelle = null; zustand.ordner = null; merkeZustand(); }
    const b = bereiche.find(x => x.name === p.bereich);
    if (b) b.baustellen = b.baustellen.filter(x => x.name !== p.name);
    try { localStorage.setItem(`${SCHL}-liste`, JSON.stringify({ bereiche, buero })); } catch { /* Speicher voll */ }
    allesZeichnen();
    melden(`"${p.name}" gelöscht.`);
  } catch (e) {
    melden(sp.gesperrt(e) ? 'Kein Recht zum Löschen.' : `Löschen fehlgeschlagen: ${e.message}`, 7000);
  }
}

async function auswahlLoeschen() {
  const liste = gewaehlte();
  if (!liste.length) return;
  let innen = 0;
  try { for (const d of liste.filter(x => x.ordner)) innen += await sp.anzahl(d.id); } catch { /* Zahl bleibt offen */ }
  const mit = liste.map(zeichnungZu).filter(Boolean); // bearbeitbare Dateien zu gewählten Zeichnungs-PDFs
  const was = wasText(liste) + (innen ? ` samt ${innen} ${innen === 1 ? 'Eintrag' : 'Einträgen'} darin` : '')
    + (mit.length ? ` samt ${mit.length === 1 ? 'der bearbeitbaren Zeichnung' : 'den bearbeitbaren Zeichnungen'}` : '');
  if (!confirm(`${was} löschen?\nGelöschtes liegt 93 Tage im Papierkorb von SharePoint und lässt sich dort zurückholen.`)) return;
  let fertig = 0;
  try {
    for (const d of liste) { await sp.loeschen(d.id); fertig++; }
    for (const z of mit) { try { await sp.loeschen(z.id); } catch { /* Rest bleibt im Unterordner liegen */ } }
    melden(`${fertig} gelöscht.`);
  } catch (e) {
    melden(sp.gesperrt(e) ? 'Kein Recht zum Löschen in diesem Ordner.' : `Löschen fehlgeschlagen nach ${fertig}: ${e.message}`, 7000);
  }
  auswahl = null;
  if (liste.some(d => d.ordner)) ordnerNeu();
  ordnerZeichnen();
}

let verschZiele = [];
function verschiebenDialog() {
  const n = gewaehlte().length;
  if (!n) return;
  const wahl = $('verschZiel');
  if (gezeigt.ordner.frei) {
    // Freier Bereich: eine Ebene höher, in einen Ordner daneben, in einen Ordner der Mappe oder in eine andere Mappe
    const weg = aktOrdner(), mappe = ordnerPfad(''), hier = gezeigt.pfad, gew = new Set(gewaehlte().map(d => d.name));
    const ziele = [];
    if (weg) ziele.push({ text: `Eine Ebene höher (${weg.split('/').slice(-2, -1)[0] || zustand.baustelle})`, pfad: hier.split('/').slice(0, -1).join('/') });
    for (const d of gezeigt.unter) if (!gew.has(d.name)) ziele.push({ text: `Ordner ${d.name}`, pfad: `${hier}/${d.name}` });
    for (const n2 of freiOrdner[mappe] || []) ziele.push({ text: `${zustand.baustelle} / ${n2}`, pfad: `${mappe}/${n2}` });
    for (const p of aktBereich()?.baustellen || []) if (p.name !== zustand.baustelle) ziele.push({ text: `${W.mappe} ${p.name}`, pfad: mappePfad(zustand.bereich, p.name) });
    const selbst = gewaehlte().filter(d => d.ordner).map(d => `${hier}/${d.name}`);
    const gesehen = new Set([hier]);
    verschZiele = ziele.filter(z => !gesehen.has(z.pfad) && gesehen.add(z.pfad) && !selbst.some(s => z.pfad === s || z.pfad.startsWith(s + '/')));
    $('verschText').textContent = `${wasText(gewaehlte())} verschieben nach:`;
    wahl.replaceChildren(el('option', { value: '' }, 'Ziel wählen …'));
    verschZiele.forEach((z, i) => wahl.append(el('option', { value: String(i) }, z.text)));
  } else {
    $('verschText').textContent = `${n} ${n === 1 ? 'Datei' : 'Dateien'} aus ${zustand.baustelle} in den Ordner "${gezeigt.ordner.name}" von:`;
    verschZiele = bereiche.filter(b => !(CONFIG.freieBereiche || []).includes(b.name))
      .flatMap(b => b.baustellen.filter(p => !(b.name === zustand.bereich && p.name === zustand.baustelle)).map(p => ({ bereich: b.name, name: p.name })));
    wahl.replaceChildren(el('option', { value: '' }, `${W.eins} wählen …`));
    verschZiele.forEach((z, i) => wahl.append(el('option', { value: String(i) }, `${z.name} (${bereichLang(z.bereich)})`)));
  }
  $('verschFehler').hidden = true;
  $('dlgVerschieben').showModal();
}
$('verschAbbrechen').onclick = () => $('dlgVerschieben').close();
$('verschOk').onclick = async () => {
  const z = verschZiele[Number($('verschZiel').value)];
  if ($('verschZiel').value === '' || !z) { $('verschFehler').textContent = 'Bitte ein Ziel wählen.'; $('verschFehler').hidden = false; return; }
  const freiZiel = !!z.pfad;
  const ziel = freiZiel ? z.pfad : `${mappePfad(z.bereich, z.name)}/${gezeigt.ordner.name}`;
  const alt = `Foto ${sauber(zustand.baustelle).slice(0, 60)} `, neu = freiZiel ? alt : `Foto ${sauber(z.name).slice(0, 60)} `;
  const mitOrdner = gewaehlte().some(d => d.ordner);
  $('verschOk').disabled = true;
  let fertig = 0;
  try {
    for (const d of gewaehlte()) {
      // Fotos tragen den Namen der Baustelle: mit umbenennen
      const name = d.name.startsWith(alt) ? neu + d.name.slice(alt.length) : d.name;
      const z = zeichnungZu(d);
      await sp.verschieben(d.id, ziel, (n) => nameMitZaehler(name, n));
      fertig++;
      if (z) { try { await sp.verschieben(z.id, `${ziel}/${ZEICHNUNGEN}`, (n) => nameMitZaehler(z.name, n)); } catch { /* bearbeitbare Datei bleibt am alten Ort */ } }
    }
    $('dlgVerschieben').close();
    melden(`${fertig} verschoben${freiZiel ? '' : ' nach ' + z.name}.`);
    auswahl = null;
    if (mitOrdner || freiZiel) ordnerNeu();
    ordnerZeichnen();
  } catch (e) {
    $('verschFehler').textContent = sp.gesperrt(e) ? 'Kein Schreibrecht im Ziel.' : `Verschieben fehlgeschlagen nach ${fertig}: ${e.message}`;
    $('verschFehler').hidden = false;
    if (fertig) ordnerZeichnen();
  } finally {
    $('verschOk').disabled = false;
  }
};

// Laufende Version klein unter den Bereichen (v28), damit man sieht, ob das Tablet aktuell ist
fetch('sw.js', { cache: 'no-store' }).then(r => r.text()).then(t => {
  const m = t.match(/VERSION = '([a-z]+)-v(\d+)'/);
  const el = $('version');
  if (!m || !el) return;
  // v30: Antippen holt die neueste Fassung sofort
  el.textContent = `Version ${m[2]} · aktualisieren`;
  el.title = 'Neueste Fassung jetzt laden';
  el.classList.add('tippbar');
  el.onclick = () => jetztAktualisieren(m[1], (text) => { el.textContent = text; });
}).catch(() => {});

// "Jetzt aktualisieren": holt die neueste Fassung sofort, statt beim zweiten Öffnen (eigener Speicher der App wird geleert, Daten in SharePoint bleiben)
async function jetztAktualisieren(vorsatz, melde) {
  if (!navigator.onLine) { melde('Ohne Internet geht das Aktualisieren nicht.'); return; }
  melde('Aktualisiere …');
  try {
    const eigen = new URL('./', location.href).href;
    const regs = await navigator.serviceWorker?.getRegistrations?.() || [];
    await Promise.all(regs.filter(r => r.scope === eigen).map(r => r.unregister()));
    const namen = await caches.keys();
    await Promise.all(namen.filter(n => n.startsWith(vorsatz + '-')).map(n => caches.delete(n)));
  } catch { /* dann lädt die Seite eben nur neu */ }
  location.reload();
}


// ---------- Bildbetrachter: an den Bildschirm angepasst, zwei Finger zoomen, wischen blättert ----------
const schau = { liste: [], i: 0, s: 1, x: 0, y: 0, finger: new Map(), start: null, pdf: null, dreh: 0 };
// v32: dreh = Vierteldrehungen im Uhrzeigersinn (nur Ansicht). Quer gedrehte Bilder werden so verkleinert, dass sie ganz ins Feld passen.
const schauSetzen = () => {
  const b = $('bildBild');
  let passt = 1;
  if (schau.dreh % 2 && b.naturalWidth && b.naturalHeight) {
    const r = $('bildFeld').getBoundingClientRect(), iw = b.naturalWidth, ih = b.naturalHeight;
    const f0 = Math.min(r.width / iw, r.height / ih), f1 = Math.min(r.width / ih, r.height / iw);
    if (f0 > 0 && f1 > 0) passt = f1 / f0;
  }
  b.style.transform = `translate(${schau.x}px, ${schau.y}px) rotate(${schau.dreh * 90}deg) scale(${schau.s * passt})`;
};

// PDF im Betrachter: pdf.js (Mozilla, liegt in lib/) zeichnet die Seiten. Alle Seiten stehen untereinander
// in einem eigenen Feld und lassen sich mit dem Finger durchscrollen; zwei Finger zoomen (v27).
// Beim Hineinzoomen wird feiner nachgezeichnet, damit Linien scharf bleiben.
const PDF_MAX_PUNKTE = 16e6; // Obergrenze der Zeichenfläche je Seite (Speicher des Tablets)
let pdfLeser = null;
async function pdfLaden() {
  if (!pdfLeser) {
    pdfLeser = await import('../lib/pdf.min.mjs');
    pdfLeser.GlobalWorkerOptions.workerSrc = new URL('../lib/pdf.worker.min.mjs', import.meta.url).href;
  }
  return pdfLeser;
}
function pdfSchliessen() {
  const p = schau.pdf;
  schau.pdf = null;
  $('pdfFeld').hidden = true;
  $('pdfFeld').replaceChildren();
  $('bildFeld').hidden = false;
  if (!p) return;
  p.waechter?.disconnect();
  try { p.doc?.destroy(); } catch { /* schon zu */ }
}
/** Größe der Seiten beim aktuellen Zoom setzen (schnell, ohne neu zu zeichnen) */
function pdfMasse() {
  const p = schau.pdf;
  for (const b of p?.blaetter || []) {
    b.feld.style.width = `${Math.round(b.w * p.passt * p.zoom)}px`;
    b.feld.style.height = `${Math.round(b.h * p.passt * p.zoom)}px`;
  }
}
/** Eine Seite so zeichnen, dass sie beim aktuellen Zoom scharf ist */
async function pdfSeiteZeichnen(b) {
  const p = schau.pdf;
  if (!p?.doc) return;
  let scale = p.passt * p.zoom * (window.devicePixelRatio || 1);
  scale = Math.min(scale, Math.sqrt(PDF_MAX_PUNKTE / (b.w * b.h)));
  if (b.scale && scale <= b.scale * 1.15) return; // schon fein genug
  const lauf = (b.lauf = (b.lauf || 0) + 1);
  const seite = await p.doc.getPage(b.nr);
  const vp = seite.getViewport({ scale, rotation: (seite.rotate + 90 * schau.dreh) % 360 });
  const c = document.createElement('canvas');
  c.width = Math.round(vp.width); c.height = Math.round(vp.height);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  await seite.render({ canvasContext: ctx, viewport: vp }).promise;
  if (schau.pdf !== p || b.lauf !== lauf || !b.nah) return; // inzwischen geschlossen oder weit weggescrollt
  b.scale = scale;
  b.feld.replaceChildren(c);
}
/** Alle Seiten als leere Blätter untereinander anlegen; gezeichnet wird, was in der Nähe des Bildschirms liegt */
async function pdfAufbauen() {
  const p = schau.pdf, feld = $('pdfFeld');
  const blaetter = [];
  for (let nr = 1; nr <= p.seiten; nr++) {
    const s = await p.doc.getPage(nr);
    const v = s.getViewport({ scale: 1, rotation: (s.rotate + 90 * schau.dreh) % 360 });
    blaetter.push({ nr, w: v.width, h: v.height, feld: el('div', { class: 'pdfseite' }) });
  }
  if (schau.pdf !== p) return;
  p.waechter?.disconnect(); // v32: erneuter Aufbau nach dem Drehen
  $('bildFeld').hidden = true;
  feld.hidden = false;
  const r = feld.getBoundingClientRect();
  p.blaetter = blaetter;
  p.passt = Math.min((r.width - 16) / blaetter[0].w, (r.height - 16) / blaetter[0].h) || 1; // erste Seite ganz sichtbar
  p.zoom = 1;
  feld.replaceChildren(...blaetter.map(b => b.feld));
  pdfMasse();
  feld.scrollTop = 0; feld.scrollLeft = 0;
  p.waechter = new IntersectionObserver((liste) => {
    for (const e of liste) {
      const b = blaetter.find(x => x.feld === e.target);
      if (!b) continue;
      b.nah = e.isIntersecting;
      if (b.nah) pdfSeiteZeichnen(b).catch(() => {});
      else { b.scale = 0; b.feld.replaceChildren(); } // Speicher frei, wenn die Seite weit weg ist
    }
  }, { root: feld, rootMargin: '100% 0px' });
  blaetter.forEach(b => p.waechter.observe(b.feld));
}
let pdfNachUhr = 0;
/** Zoom setzen; der Punkt (cx, cy) im Feld bleibt unter dem Finger */
function pdfZoom(z, cx, cy) {
  const p = schau.pdf, feld = $('pdfFeld');
  if (!p?.blaetter) return;
  z = Math.min(6, Math.max(1, z));
  const f = z / p.zoom;
  if (f === 1) return;
  const x = feld.scrollLeft + cx, y = feld.scrollTop + cy;
  p.zoom = z;
  pdfMasse();
  feld.scrollLeft = x * f - cx; feld.scrollTop = y * f - cy;
  clearTimeout(pdfNachUhr);
  pdfNachUhr = setTimeout(() => { if (schau.pdf === p) p.blaetter.filter(b => b.nah).forEach(b => pdfSeiteZeichnen(b).catch(() => {})); }, 350);
}
const pdfNachzeichnen = () => {}; // Bilder brauchen kein Nachzeichnen; PDFs zeichnet pdfZoom nach
{
  const feld = $('pdfFeld');
  const lage = (t) => { const r = feld.getBoundingClientRect(); return { x: t.clientX - r.left, y: t.clientY - r.top }; };
  let griff = null, letzterTipp = 0, tipp = null, wisch = null;
  feld.addEventListener('touchstart', (e) => {
    wisch = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    if (e.touches.length === 2) {
      const [a, b] = [lage(e.touches[0]), lage(e.touches[1])];
      griff = { weite: Math.hypot(a.x - b.x, a.y - b.y) || 1, zoom: schau.pdf?.zoom || 1 };
      tipp = null;
    } else if (e.touches.length === 1) tipp = { ...lage(e.touches[0]), zeit: Date.now() };
  }, { passive: true });
  feld.addEventListener('touchmove', (e) => {
    if (e.touches.length !== 2 || !griff) { if (tipp && e.touches.length === 1) { const l = lage(e.touches[0]); if (Math.hypot(l.x - tipp.x, l.y - tipp.y) > 10) tipp = null; } return; }
    e.preventDefault(); // zwei Finger zoomen, ein Finger scrollt von selbst
    const [a, b] = [lage(e.touches[0]), lage(e.touches[1])];
    pdfZoom(griff.zoom * Math.hypot(a.x - b.x, a.y - b.y) / griff.weite, (a.x + b.x) / 2, (a.y + b.y) / 2);
  }, { passive: false });
  feld.addEventListener('touchend', (e) => {
    // v28: seitlich wischen wechselt zur nächsten Datei (nur unvergrößert; hoch und runter scrollt durch die Seiten)
    const t = e.changedTouches[0];
    if (wisch && t && !e.touches.length && (schau.pdf?.zoom || 1) === 1) {
      const dx = t.clientX - wisch.x, dy = t.clientY - wisch.y;
      if (Math.abs(dx) > 80 && Math.abs(dx) > 2 * Math.abs(dy)) { wisch = null; tipp = null; blaettern(dx < 0 ? 1 : -1); return; }
    }
    wisch = null;
    if (e.touches.length < 2) griff = null;
    if (!tipp || e.touches.length || Date.now() - tipp.zeit > 300) { tipp = null; return; }
    if (Date.now() - letzterTipp < 350) { pdfZoom((schau.pdf?.zoom || 1) > 1 ? 1 : 2.5, tipp.x, tipp.y); letzterTipp = 0; } // Doppeltipp: groß und zurück
    else letzterTipp = Date.now();
    tipp = null;
  });
  feld.addEventListener('wheel', (e) => { // am PC: Strg + Mausrad zoomt, Mausrad allein scrollt
    if (!e.ctrlKey) return;
    e.preventDefault();
    const l = lage(e);
    pdfZoom((schau.pdf?.zoom || 1) * (e.deltaY < 0 ? 1.2 : 1 / 1.2), l.x, l.y);
  }, { passive: false });
  feld.addEventListener('scroll', () => { // Seitenzahl in der Kopfzeile mitführen
    const p = schau.pdf;
    if (!p?.blaetter) return;
    const mitte = feld.scrollTop + feld.clientHeight / 2;
    const b = p.blaetter.find(x => x.feld.offsetTop + x.feld.offsetHeight > mitte) || p.blaetter[p.blaetter.length - 1];
    if (b.nr !== p.seite) { p.seite = b.nr; schauTitel(); }
  }, { passive: true });
}
const schauTitel = () => {
  const d = schau.liste[schau.i], p = schau.pdf;
  // v28: "Datei x von y" zählt die Dateien im Ordner, "Seite" die Blätter des PDFs (stand vorher missverständlich als "(1 von 2)")
  $('bildName').textContent = `${d.name}  ·  Datei ${schau.i + 1} von ${schau.liste.length}${p?.doc ? `, Seite ${p.seite} von ${p.seiten}` : ''}`;
  $('bildVor').hidden = schau.i === 0; // Pfeile wechseln die Datei; durch die Seiten eines PDFs wird gescrollt
  $('bildNach').hidden = schau.i === schau.liste.length - 1;
};

async function schauLaden() {
  const d = schau.liste[schau.i];
  if (!d) return;
  pdfSchliessen();
  $('bildTeilen').textContent = teilText([d]); $('bildTeilen').disabled = false;
  Object.assign(schau, { s: 1, x: 0, y: 0, dreh: 0 });
  schauSetzen();
  const pdf = istPdf(d);
  $('bildDrehSpeichern').hidden = true;
  $('bildEinzeichnen').hidden = DEMO ? false : istZeichnung(d); // eigene Zeichnungen haben "Weiterbearbeiten"
  $('bildOriginal').href = d.url;
  $('bildOriginal').textContent = pdf ? 'PDF öffnen' : 'Original';
  $('bildOriginal').hidden = pdf; // v27: "PDF öffnen" nur, wenn es sich hier nicht zeichnen lässt
  $('bildWeiter').hidden = !istZeichnung(d); // v28: Zeichnung der Aufmaß-App direkt weiterzeichnen, Knopf klein in der Kopfzeile
  schauTitel();
  $('bildBild').src = d.bild || ''; // sofort die Miniatur (bildschirmfüllend), dann das Original in voller Qualität
  const zeigen = (adresse) => new Promise((gut, schlecht) => {
    if (!adresse) { schlecht(new Error('leer')); return; }
    const probe = new Image();
    probe.onload = () => { if (schau.liste[schau.i] === d && $('dlgBild').open) $('bildBild').src = adresse; gut(); };
    probe.onerror = () => schlecht(new Error('nicht darstellbar'));
    probe.src = adresse;
  });
  if (pdf) {
    const p = (schau.pdf = { seite: 1, seiten: 1 });
    try {
      const leser = await pdfLaden();
      const doc = await leser.getDocument({ url: await sp.bildOriginal(d.id) }).promise;
      if (schau.pdf !== p || !$('dlgBild').open) { doc.destroy(); return; }
      p.doc = doc; p.seiten = doc.numPages;
      schauTitel();
      await pdfAufbauen();
    } catch { // PDF lässt sich nicht zeichnen (z. B. kein Netz): Vorschaubild von SharePoint
      if (schau.pdf === p) { $('pdfFeld').hidden = true; $('bildFeld').hidden = false; $('bildOriginal').hidden = false; try { await zeigen(await sp.bildGross(d.id)); } catch { /* Miniatur bleibt stehen */ } melden('Das PDF lässt sich hier nicht darstellen. Über "PDF öffnen" geht es in SharePoint auf.', 6000); }
    }
    return;
  }
  try {
    await zeigen(await sp.bildOriginal(d.id));
  } catch { // z. B. HEIC oder kein Netz: große Vorschau von SharePoint
    try { await zeigen(await sp.bildGross(d.id)); } catch { /* Miniatur bleibt stehen */ }
  }
}
function bildZeigen(d) {
  schau.liste = gezeigt.liste.filter(x => istBild(x) || istPdf(x));
  schau.i = Math.max(0, schau.liste.indexOf(d));
  $('dlgBild').showModal();
  hSync();
  schauLaden();
}
$('dlgBild').addEventListener('close', pdfSchliessen);
$('dlgBild').addEventListener('close', () => hSync());
const blaettern = (schritt) => {
  const neu = schau.i + schritt;
  if (neu < 0 || neu >= schau.liste.length) return;
  schau.i = neu;
  schauLaden();
};
$('bildZu').onclick = () => $('dlgBild').close();
// v32 (Stefan, 18.12.2026): Drehen im Betrachter. Die Datei bleibt unverändert; ein Foto lässt sich gedreht speichern.
$('bildDrehen').onclick = async () => {
  const d = schau.liste[schau.i];
  if (!d) return;
  schau.dreh = (schau.dreh + 1) % 4;
  // v34 (Stefan, 20.12.2026): auch ein gedrehtes PDF lässt sich so speichern (nicht die eigenen Zeichnungen, die schreibt die Zeichen-App neu)
  if (schau.pdf?.doc) { $('bildDrehSpeichern').hidden = !schau.dreh || istZeichnung(d); const s = schau.pdf.seite; await pdfAufbauen(); const b = schau.pdf?.blaetter?.[s - 1]; if (b) $('pdfFeld').scrollTop = b.feld.offsetTop; return; }
  Object.assign(schau, { s: 1, x: 0, y: 0 });
  schauSetzen();
  $('bildDrehSpeichern').hidden = !schau.dreh || !/\.(jpe?g|png)$/i.test(d.name);
};
$('bildDrehSpeichern').onclick = async () => {
  const d = schau.liste[schau.i], dreh = schau.dreh;
  if (!d || !dreh) return;
  teilBereit = null; // danach gilt die gedrehte Fassung
  $('bildDrehSpeichern').disabled = true;
  try {
    const roh = await (await fetch(await sp.bildOriginal(d.id), { cache: 'no-store' })).blob();
    if (istPdf(d)) {
      // Seitendrehung im PDF setzen: verlustfrei, der Inhalt der Seiten bleibt unverändert
      const { PDFDocument, degrees } = await import('../lib/pdf-lib.esm.min.js');
      const doc = await PDFDocument.load(await roh.arrayBuffer());
      for (const s of doc.getPages()) s.setRotation(degrees((((s.getRotation().angle + 90 * dreh) % 360) + 360) % 360));
      await sp.ersetzen(d.id, new Blob([await doc.save()], { type: 'application/pdf' }));
      melden('Gedreht gespeichert. Die Fassung davor steht im Versionsverlauf von SharePoint.', 6000);
      await schauLaden();
      return;
    }
    const bmp = await createImageBitmap(roh, { imageOrientation: 'from-image' });
    const c = document.createElement('canvas'), quer = dreh % 2 === 1;
    c.width = quer ? bmp.height : bmp.width; c.height = quer ? bmp.width : bmp.height;
    const ctx = c.getContext('2d');
    ctx.translate(c.width / 2, c.height / 2); ctx.rotate(dreh * Math.PI / 2); ctx.drawImage(bmp, -bmp.width / 2, -bmp.height / 2);
    const png = /\.png$/i.test(d.name);
    const blob = await new Promise(ok => c.toBlob(ok, png ? 'image/png' : 'image/jpeg', 0.92));
    if (!blob) throw new Error('leer');
    await sp.ersetzen(d.id, blob);
    d.bild = c.toDataURL('image/jpeg', 0.5).length < 400000 ? c.toDataURL('image/jpeg', 0.5) : d.bild;
    melden('Gedreht gespeichert. Die Fassung davor steht im Versionsverlauf von SharePoint.', 6000);
    await schauLaden();
  } catch (e) {
    melden(sp.gesperrt?.(e) ? 'Keine Berechtigung, diese Datei zu ändern.' : 'Gedreht speichern ging nicht. Die Datei ist unverändert.', 6000);
  } finally { $('bildDrehSpeichern').disabled = false; }
};
$('bildEinzeichnen').onclick = () => { const d = schau.liste[schau.i]; if (d) aufmassOeffnen(null, d); };
// v33 (Stefan, 19.12.2026): Bild oder PDF weitergeben (WhatsApp, Mail ...), über das Teilen des Geräts.
// v37 (Stefan, 22.12.2026): auch mehrere Dateien aus der Liste; kann das Gerät nicht teilen, landen die Dateien bei den Downloads.
// Die Dateien werden erst geladen. Dauert das länger als die Frist des Browsers für einen Tipp, stehen sie danach bereit: noch einmal tippen.
let teilBereit = null; // { ids, dateien }
const TEIL_MAX = 10;   // mehr nimmt Chrome auf dem Handy nicht an
const TEIL_ARTEN = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', pdf: 'application/pdf', txt: 'text/plain' };
const teilIds = (liste) => liste.map(d => d.id).join('|');
const teilText = (liste) => (liste.length && teilBereit?.ids === teilIds(liste) ? 'Jetzt teilen' : 'Teilen');

async function teilDatei(d) {
  let inhalt;
  if ($('dlgBild').open && schau.liste[schau.i] === d && schau.pdf?.doc) inhalt = await schau.pdf.doc.getData(); // PDF ist schon geladen
  else {
    const antwort = await fetch(DEMO && d.bild ? d.bild : await sp.bildOriginal(d.id), { cache: 'no-store' });
    if (!antwort.ok) throw new Error(`Laden: ${antwort.status}`);
    inhalt = await antwort.blob();
  }
  return new File([inhalt], d.name, { type: TEIL_ARTEN[(d.name.split('.').pop() || '').toLowerCase()] || inhalt.type || 'application/octet-stream' });
}
async function teilSpeichern(dateien) {
  for (const f of dateien) {
    const adresse = URL.createObjectURL(f), a = el('a', { href: adresse, download: f.name });
    ($('dlgBild').open ? $('dlgBild') : document.body).append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(adresse), 60000);
    if (dateien.length > 1) await new Promise(ok => setTimeout(ok, 400)); // sonst verschluckt der Browser Dateien
  }
  melden(`Direkt teilen geht hier nicht. ${dateien.length > 1 ? 'Die Dateien liegen' : 'Die Datei liegt'} bei den Downloads und ${dateien.length > 1 ? 'lassen' : 'lässt'} sich von dort anhängen.`, 9000);
}
/** Dateien teilen. nochAktuell: false, wenn die Auswahl sich beim Laden geändert hat. Ergebnis true, wenn sie weitergegeben oder gespeichert sind. */
async function teilen(liste, knopf, nochAktuell = () => true) {
  if (!liste.length) return false;
  const kann = !!(navigator.share && navigator.canShare), ids = teilIds(liste);
  if (kann && liste.length > TEIL_MAX) { melden(`Höchstens ${TEIL_MAX} Dateien auf einmal teilen.`, 6000); return false; }
  if (teilBereit?.ids !== ids) {
    knopf.disabled = true; knopf.textContent = 'Lädt …';
    try {
      const dateien = [];
      for (const d of liste) dateien.push(await teilDatei(d));
      if (!nochAktuell()) return false;
      teilBereit = { ids, dateien };
    } catch (e) {
      melden(sp.gesperrt?.(e) ? 'Keine Berechtigung für diese Datei.' : liste.length > 1 ? 'Die Dateien ließen sich nicht laden.' : 'Die Datei ließ sich nicht laden.', 6000);
      return false;
    } finally { knopf.disabled = false; knopf.textContent = nochAktuell() ? teilText(liste) : 'Teilen'; }
  }
  const { dateien } = teilBereit;
  const fertig = () => { teilBereit = null; knopf.textContent = 'Teilen'; return true; };
  if (!kann || !navigator.canShare({ files: dateien })) { await teilSpeichern(dateien); return fertig(); }
  const frist = navigator.userActivation ? navigator.userActivation.isActive : true;
  const nochmal = () => { melden(`${dateien.length > 1 ? 'Die Dateien sind' : 'Die Datei ist'} bereit. Bitte noch einmal auf „Jetzt teilen“ tippen.`, 7000); return false; };
  if (!frist) return nochmal();
  try { await navigator.share({ files: dateien, ...(dateien.length === 1 ? { title: dateien[0].name } : {}) }); return fertig(); }
  catch (e) {
    if (e?.name === 'AbortError') return false; // selbst abgebrochen
    if (e?.name === 'NotAllowedError' && !navigator.userActivation) return nochmal();
    await teilSpeichern(dateien); // z. B. zu groß für das Teilen des Handys
    return fertig();
  }
}
$('bildTeilen').onclick = async () => {
  const d = schau.liste[schau.i];
  if (d) await teilen([d], $('bildTeilen'), () => $('dlgBild').open && schau.liste[schau.i] === d);
};
$('bildWeiter').onclick = () => { const d = schau.liste[schau.i]; if (d) aufmassOeffnen(d.name.replace(/\.pdf$/i, '')); };
$('bildVor').onclick = () => blaettern(-1);
$('bildNach').onclick = () => blaettern(1);
$('dlgBild').addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') blaettern(-1); if (e.key === 'ArrowRight') blaettern(1); });
{
  const feld = $('bildFeld');
  const abstand = () => { const [a, b] = [...schau.finger.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  let letzterTipp = 0;
  feld.addEventListener('pointerdown', (e) => {
    feld.setPointerCapture(e.pointerId);
    schau.finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
    schau.start = schau.finger.size === 2
      ? { art: 'zoom', weite: abstand(), s: schau.s }
      : { art: 'zug', x0: e.clientX, y0: e.clientY, x: schau.x, y: schau.y, zeit: Date.now() };
  });
  feld.addEventListener('pointermove', (e) => {
    if (!schau.finger.has(e.pointerId) || !schau.start) return;
    schau.finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (schau.start.art === 'zoom' && schau.finger.size === 2) {
      schau.s = Math.min(6, Math.max(1, schau.start.s * abstand() / schau.start.weite));
      if (schau.s === 1) { schau.x = 0; schau.y = 0; }
    } else if (schau.start.art === 'zug' && schau.s > 1) {
      schau.x = schau.start.x + e.clientX - schau.start.x0;
      schau.y = schau.start.y + e.clientY - schau.start.y0;
    } else return;
    schauSetzen();
  });
  const ende = (e) => {
    if (!schau.finger.has(e.pointerId)) return;
    schau.finger.delete(e.pointerId);
    const st = schau.start;
    if (st?.art === 'zoom') pdfNachzeichnen();
    if (schau.finger.size) { schau.start = null; return; }
    schau.start = null;
    if (!st || st.art !== 'zug') return;
    const dx = e.clientX - st.x0, dy = e.clientY - st.y0;
    if (schau.s === 1 && Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) { blaettern(dx < 0 ? 1 : -1); return; }
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8 && Date.now() - st.zeit < 300) { // Doppeltipp: groß und zurück
      if (Date.now() - letzterTipp < 350) { Object.assign(schau, schau.s > 1 ? { s: 1, x: 0, y: 0 } : { s: 2.5 }); schauSetzen(); pdfNachzeichnen(); letzterTipp = 0; }
      else letzterTipp = Date.now();
    }
  };
  feld.addEventListener('pointerup', ende);
  feld.addEventListener('pointercancel', ende);
  feld.addEventListener('wheel', (e) => {
    e.preventDefault();
    schau.s = Math.min(6, Math.max(1, schau.s * (e.deltaY < 0 ? 1.2 : 1 / 1.2)));
    if (schau.s === 1) { schau.x = 0; schau.y = 0; }
    schauSetzen();
    pdfNachzeichnen();
  }, { passive: false });
}

// ---------- Neue Mappe (Büro): leer oder mit kompletter Ordnerstruktur ----------
/** Ordner, die "mit Ordnerstruktur" anlegt: Baustellen 01 bis 08 ohne die reine Ansicht 07; Gutachten je Art */
function strukturFuer(bereich) {
  if (GUT) return CONFIG.arten.find(a => a.name === bereich)?.ordnerListe || [];
  if ((CONFIG.freieBereiche || []).includes(bereich)) return [];
  return CONFIG.ordner.filter(x => x.art !== 'belege').map(x => x.name);
}
const mappeErlaubt = () => buero && !!zustand.bereich && !zustand.filter && !(GUT && zustand.bereich === CONFIG.abgeschlossen);
function mappeDialog(ordner) {
  const struktur = strukturFuer(zustand.bereich);
  // In einem freien Bereich mit offener Mappe: Ordner genau dort anlegen, wo man steht
  const hier = frei() && zustand.baustelle && !zustand.filter ? [zustand.baustelle].concat(aktOrdner() ? aktOrdner().split('/') : []).join(' / ') : '';
  const nurOrdner = ordner === true || !mappeErlaubt();
  $('mappeOrdnerZeile').hidden = !hier;
  $('mappeOrdnerText').textContent = `Ordner in ${hier}`;
  $('mappeVoll').closest('label').hidden = !!hier && nurOrdner;
  $('mappeLeer').closest('label').hidden = !!hier && nurOrdner;
  $('mappeLeerText').textContent = `${GUT ? 'Leerer Fall' : 'Leere Mappe'}${hier ? ' in ' + zustand.bereich : ''}`;
  $('mappeTitel').textContent = hier ? 'Neu' : (GUT ? 'Neuer Fall' : 'Neue Mappe');
  $('mappeZiel').textContent = hier ? '' : `in ${zustand.bereich}${GUT ? ', ' + new Date().getFullYear() : ''}`;
  $('mappeName').value = '';
  $('mappeVoll').disabled = !struktur.length;
  $('mappeVoll').checked = !!struktur.length;
  $('mappeLeer').checked = !struktur.length;
  $('mappeVollText').textContent = struktur.length
    ? `Mit kompletter Ordnerstruktur (${struktur.length} Ordner)` : 'Mit Ordnerstruktur (in diesem Bereich gibt es keine feste)';
  if (hier) $('mappeOrdner').checked = true;
  $('mappeFehler').hidden = true;
  $('dlgMappe').showModal();
}
$('btnMappe').onclick = () => mappeDialog();
$('mappeAbbrechen').onclick = () => $('dlgMappe').close();
$('mappeOk').onclick = async () => {
  const fehler = (t) => { $('mappeFehler').textContent = t; $('mappeFehler').hidden = false; };
  const bereich = zustand.bereich, name = sauber($('mappeName').value);
  if (!name) { fehler('Bitte einen Namen eingeben.'); return; }
  if (!$('mappeOrdnerZeile').hidden && $('mappeOrdner').checked) { // Ordner an der aktuellen Stelle
    const ziel = ordnerPfad(aktOrdner());
    $('mappeOk').disabled = true;
    try {
      if ((await sp.inhalt(ziel)).some(d => d.name.toLowerCase() === name.toLowerCase())) { fehler(`"${name}" gibt es hier schon.`); return; }
      await sp.ordnerSichern(`${ziel}/${name}`);
      $('dlgMappe').close();
      ordnerNeu();
      ordnerZeichnen();
      melden(`Ordner "${name}" angelegt.`);
    } catch (e) {
      fehler(sp.gesperrt(e) ? 'Kein Schreibrecht in diesem Ordner.' : (navigator.onLine ? `Anlegen fehlgeschlagen: ${e.message}` : 'Kein Netz. Bitte später noch einmal.'));
    } finally {
      $('mappeOk').disabled = false;
    }
    return;
  }
  if (bereiche.some(b => b.baustellen.some(p => sauber(p.name).toLowerCase() === name.toLowerCase() && (b.name === bereich || !GUT)))) {
    fehler(`"${name}" gibt es schon. Bitte einen anderen Namen wählen.`); return;
  }
  const art = GUT ? CONFIG.arten.find(a => a.name === bereich) : null;
  const pfad = GUT ? `${CONFIG.wurzel}/${art.ordner}/${new Date().getFullYear()}/${name}` : `${CONFIG.wurzel}/${sauber(bereich)}/${name}`;
  const jetzt = new Date().toISOString().slice(0, 19);
  $('mappeOk').disabled = true;
  try {
    await sp.ordnerSichern(pfad);
    if ($('mappeVoll').checked) for (const o of strukturFuer(bereich)) await sp.ordnerSichern(`${pfad}/${o}`);
    const d = { version: 1, name, quelle: 'Dashboard', angelegt: jetzt, geaendert: jetzt, ...(GUT ? { art: art.name, status: 'offen' } : {}) };
    await sp.jsonSchreiben(`${pfad}/${DATEI}`, d);
    daten[`${pfad}/${DATEI}`] = d; frisch.add(`${pfad}/${DATEI}`); datenMerken();
    await datenLaden();
    try { localStorage.setItem(`${SCHL}-liste`, JSON.stringify({ bereiche, buero })); } catch { /* Speicher voll */ }
    const neu = bereiche.find(b => b.name === bereich)?.baustellen.find(p => sauber(p.name) === name || p.pfad === pfad);
    zustand.bereich = bereich; zustand.baustelle = neu ? neu.name : null; zustand.ordner = null; merkeZustand();
    if (neu) { linksZu(true); listeSchmal(true); }
    $('dlgMappe').close();
    allesZeichnen();
    if (neu) sicht('ordner');
    melden(`${GUT ? 'Fall' : 'Mappe'} "${name}" angelegt.`);
  } catch (e) {
    fehler(sp.gesperrt(e) ? 'Kein Schreibrecht in diesem Bereich.' : (navigator.onLine ? `Anlegen fehlgeschlagen: ${e.message}` : 'Kein Netz. Bitte später noch einmal.'));
  } finally {
    $('mappeOk').disabled = false;
  }
};

// Bereichsspalte links: klappt zu, sobald eine Mappe offen ist; ein Tipp auf den Streifen holt sie zurück
function linksZu(zu) { document.body.dataset.links = zu ? 'zu' : 'auf'; }
// Liste der Baustellen: schmal (nur Vorschaubild und kurzer Name), solange eine Baustelle geöffnet ist
function listeSchmal(schmal) {
  document.body.dataset.liste = schmal ? 'schmal' : 'voll';
  $('btnListe').setAttribute('aria-expanded', schmal ? 'false' : 'true');
  if (schmal) requestAnimationFrame(() => document.querySelector('#listeBaustellen [aria-current="true"]')?.scrollIntoView({ block: 'nearest' }));
}
$('btnListe').onclick = () => listeSchmal(document.body.dataset.liste !== 'schmal');
$('btnLinks').onclick = (e) => { e.stopPropagation(); linksZu(document.body.dataset.links !== 'zu'); };
document.querySelector('.bereiche').addEventListener('click', () => { if (document.body.dataset.links === 'zu') linksZu(false); });

function allesZeichnen() {
  bereicheZeichnen();
  baustellenZeichnen();
  baustelleZeichnen();
  ordnerZeichnen();
  aktDatenLaden();
}

// ---------- In der Nähe ----------
async function naeheUmschalten() {
  if (zustand.naehe) { zustand.naehe = null; baustellenZeichnen(); return; }
  const b = aktBereich();
  if (!b) return;
  melden('Standort wird ermittelt …', 15000);
  let ort;
  try { ort = await standort(); } catch (e) { melden(e.message, 7000); return; }
  // Datendateien des Bereichs nachladen, sechs gleichzeitig
  const offen = b.baustellen.slice();
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let p = offen.pop(); p; p = offen.pop()) await datenVon(b.name, p.name);
  }));
  zustand.naehe = ort;
  $('meldung').hidden = true;
  baustellenZeichnen();
}

// ---------- Daten der Baustelle bearbeiten (Büro) ----------
const FELDER = CONFIG.felder || { datNr: 'projektNr', datKunde: 'kunde' };
const ADRESSE = { datStrasse: 'strasse', datHausnr: 'hausnr', datPlz: 'plz', datOrt: 'ort' };

function datenDialog() {
  const d = aktDaten() || {};
  $('datZiel').textContent = zustand.baustelle;
  for (const [id, k] of Object.entries(FELDER)) if ($(id)) $(id).value = d[k] || '';
  if (GUT) {
    $('dlgDaten').dataset.art = eintragVon(zustand.bereich, zustand.baustelle)?.art || '';
    $('datFristen').value = (d.fristen || []).map(fristText).join('\n');
    $('datAbgeschlossen').checked = zustand.bereich === CONFIG.abgeschlossen;
  }
  for (const [id, k] of Object.entries(ADRESSE)) $(id).value = d.adresse?.[k] || '';
  $('datOrtung').value = d.lat && d.lon ? `${d.lat}, ${d.lon}` : '';
  for (const [id, k] of Object.entries(KONTAKT)) $(id).value = d.kontakt?.[k] || '';
  $('datFehler').hidden = true;
  $('dlgDaten').showModal();
}
$('datHier').onclick = async () => {
  try { const o = await standort(); $('datOrtung').value = `${o.lat.toFixed(6)}, ${o.lon.toFixed(6)}`; }
  catch (e) { $('datFehler').textContent = e.message; $('datFehler').hidden = false; }
};
$('datSpeichern').onclick = async () => {
  const fehler = (t) => { $('datFehler').textContent = t; $('datFehler').hidden = false; };
  const roh = $('datOrtung').value.trim();
  let lat = null, lon = null;
  if (roh) {
    const m = roh.match(/^(-?\d{1,2}(?:[.,]\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:[.,]\d+)?)$/);
    if (!m) { fehler('Koordinaten bitte als "48,7996 9,7977" oder "48.7996, 9.7977".'); return; }
    lat = Number(m[1].replace(',', '.')); lon = Number(m[2].replace(',', '.'));
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) { fehler('Koordinaten liegen außerhalb der Erde.'); return; }
  }
  let fristen = [];
  if (GUT) { try { fristen = fristenLesen($('datFristen').value); } catch (e) { fehler(e.message); return; } }
  const b = zustand.bereich, n = zustand.baustelle, pfad = datenPfad(b, n);
  const jetzt = new Date().toISOString().slice(0, 19);
  $('datSpeichern').disabled = true;
  try {
    // frisch lesen, damit Felder aus dem Abgleich (MemoMeister-ID) nicht verloren gehen
    const alt = (DEMO ? aktDaten() : await sp.jsonLesen(pfad)) || { version: 1, name: n, quelle: 'Dashboard', angelegt: jetzt };
    const neu = { ...alt, adresse: { ...(alt.adresse || {}) }, lat, lon, geaendert: jetzt };
    for (const [id, k] of Object.entries(FELDER)) if ($(id)) neu[k] = $(id).value.trim();
    if (GUT) {
      neu.art = eintragVon(b, n)?.art || alt.art || '';
      neu.fristen = fristen;
      neu.status = $('datAbgeschlossen').checked ? 'abgeschlossen' : 'offen';
    }
    for (const [id, k] of Object.entries(ADRESSE)) neu.adresse[k] = $(id).value.trim();
    neu.kontakt = { ...(alt.kontakt || {}) };
    for (const [id, k] of Object.entries(KONTAKT)) neu.kontakt[k] = $(id).value.trim();
    await sp.jsonSchreiben(pfad, neu);
    daten[pfad] = neu; frisch.add(pfad); datenMerken();
    $('dlgDaten').close();
    melden('Daten gespeichert.');
    if (GUT && (neu.status === 'abgeschlossen') !== (b === CONFIG.abgeschlossen)) {
      // Fall wechselt zwischen offen und abgeschlossen: Liste neu aufbauen und beim Fall bleiben
      const pfadFall = mappePfad(b, n);
      await datenLaden();
      const ziel = bereiche.find(x => x.baustellen.some(p => p.pfad === pfadFall));
      if (ziel) { zustand.bereich = ziel.name; zustand.baustelle = ziel.baustellen.find(p => p.pfad === pfadFall).name; merkeZustand(); }
      allesZeichnen();
      return;
    }
    if (b === zustand.bereich && n === zustand.baustelle) { infoZeichnen(); ordnerZeichnen(); }
    baustellenZeichnen();
  } catch (e) {
    fehler(sp.gesperrt(e) ? 'Kein Schreibrecht in diesem Ordner.' : (navigator.onLine ? `Speichern fehlgeschlagen: ${e.message}` : 'Kein Netz. Bitte später noch einmal speichern.'));
  } finally {
    $('datSpeichern').disabled = false;
  }
};
$('datAbbrechen').onclick = () => $('dlgDaten').close();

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
    if (sp.gesperrt(e)) throw e; // kein Schreibrecht: ein neuer Versuch hilft nicht
    // ohne Netz oder anderer Fehler: Datei bleibt auf dem Gerät, im Ordner steht "wartet" bzw. "Fehler"
    await warten.merken({ pfad, name, blob, konto: kontoId(), ...(ohneNetz(e) ? {} : { fehler: e.message || String(e) }) });
    return ohneNetz(e) ? 'gemerkt' : 'fehler';
  }
}

async function dateienSpeichern(dateien, namen) {
  if (!hatOrdner() || !dateien.length) return;
  const pfad = ordnerPfad(aktOrdner());
  let gespeichert = 0, gemerkt = 0, fehler = 0;
  try {
    for (let i = 0; i < dateien.length; i++) {
      const art = await speichern(pfad, sauber(namen ? namen(dateien[i], i) : dateien[i].name), dateien[i]);
      if (art === 'gespeichert') gespeichert++; else if (art === 'fehler') fehler++; else gemerkt++;
    }
  } catch (e) {
    melden(sp.gesperrt(e) ? 'Kein Schreibrecht in diesem Ordner.' : `Speichern fehlgeschlagen: ${e.message}`, 7000);
    return false;
  } finally {
    wartenZeigen();
  }
  melden(fehler ? `${fehler} nicht hochgeladen. Die Datei bleibt auf dem Gerät und steht im Ordner mit "Fehler".`
    : gemerkt ? `${gemerkt} ohne Netz gemerkt, wird später hochgeladen.` : `${gespeichert} gespeichert.`, fehler ? 7000 : undefined);
  ordnerZeichnen();
  return true; // liegt im Ordner oder wartet auf dem Gerät
}

// Fotokategorien stehen im Dateinamen, zwischen Baustelle und Uhrzeit: "Foto <Baustelle> Mangel Riss im Blech 083000 2026-12-14.jpg"
const FOTO_KAT = ['Vorher', 'Fortschritt', 'Nachher', 'Mangel', 'Aufmaß', 'Sonstiges'];
const FOTO_KAT_RE = new RegExp(` (${FOTO_KAT.join('|')})(?: (.+?))? \\d{6}(?:-\\d+)? \\d{4}-\\d{2}-\\d{2}\\.\\w+$`);
/** Kategorie und Beschreibung aus dem Namen eines Fotos; null bei Fotos ohne Kategorie */
export function fotoKat(name) {
  const m = String(name).normalize('NFC').match(FOTO_KAT_RE);
  return m ? { kat: m[1], text: m[2] || '' } : null;
}
function fotoName(datei, i, kat = '', text = '') {
  const endung = (datei.name.split('.').pop() || 'jpg').toLowerCase();
  const d = new Date();
  // Datum steht am Ende des Namens. Mit Kategorie wird die Baustelle gekürzt, damit Uhrzeit und Datum nie abgeschnitten werden.
  const zusatz = kat ? ` ${kat}${text ? ' ' + sauber(text).slice(0, 30) : ''}` : '';
  const baustelle = kat ? sauber(zustand.baustelle).slice(0, 45) : zustand.baustelle;
  return `Foto ${baustelle}${zusatz} ${uhrzeit(d)}${i ? '-' + i : ''} ${datumHeute(d)}.${endung}`;
}

// Nach der Aufnahme im Bilderordner: Kategorie wählen (ein Tipp). Schließen ohne Wahl speichert ohne Kategorie.
let fotoOffen = null;
function fotoFertig(kat) {
  const dateien = fotoOffen;
  fotoOffen = null;
  if ($('dlgFoto').open) $('dlgFoto').close();
  if (dateien) dateienSpeichern(dateien, (datei, i) => fotoName(datei, i, kat, kat ? $('fotoText').value.trim() : ''));
}
$('fotoKat').replaceChildren(...FOTO_KAT.map(k => el('button', { type: 'button', class: 'haupt', onclick: () => fotoFertig(k) }, k)));
$('fotoOhne').onclick = () => fotoFertig('');
$('dlgFoto').addEventListener('close', () => fotoFertig(''));
$('wahlFoto').onchange = (e) => {
  const dateien = [...e.target.files];
  e.target.value = '';
  if (!dateien.length) return;
  if (GUT || frei() || aktOrdner() !== CONFIG.fotoOrdner) { dateienSpeichern(dateien, fotoName); return; }
  fotoOffen = dateien;
  $('fotoText').value = '';
  $('dlgFoto').showModal();
};
$('wahlGalerie').onchange = (e) => { dateienSpeichern([...e.target.files]); e.target.value = ''; };
$('wahlDatei').onchange = (e) => { dateienSpeichern([...e.target.files]); e.target.value = ''; };

function notizDialog() {
  $('notizText').value = '';
  $('notizZiel').textContent = `${zustand.baustelle}, ${aktOrdner() || W.mappe}`;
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

/** v38: Abnahmeprotokoll oder Regiebericht mit Unterschrift; das PDF kommt in den offenen Ordner */
async function formular(art) {
  const d = aktDaten(), baustelle = zustand.baustelle, pfad = ordnerPfad(aktOrdner());
  let m;
  try { m = await import('./formulare.js'); } catch { melden('Das Formular lässt sich gerade nicht laden. Bitte mit Netz noch einmal öffnen.', 7000); return; }
  m.formularOeffnen(art, {
    pfad, baustelle, projektNr: aktNr(), kunde: d?.kunde || '', adresse: adresseText(d), datum: datumHeute(), monteur: graph.angemeldet()?.name || '',
    speichern: (blob, titel, datum) => dateienSpeichern([blob], () => `${titel} ${sauber(baustelle).slice(0, 60).trim()} ${uhrzeit().slice(0, 4)} ${datum}.pdf`),
  });
}

async function aufmassOeffnen(zeichnung, vorlage = null, bauteil = '') {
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
  // v34 (Stefan, 20.12.2026): Einzeichnungen gehen in den Aufmaß-Ordner der Baustelle, nicht in den Ordner, in dem der Plan liegt
  const aufmassOrdner = vorlage && !frei() ? CONFIG.ordner.find(o => o.aktionen?.includes('aufmass'))?.name : null;
  ziel.searchParams.set('ordner', ordnerPfad(aufmassOrdner || aktOrdner()));
  ziel.searchParams.set('baustelle', zustand.baustelle);
  const nr = GUT ? aktDaten()?.aktenzeichen || '' : aktNr();
  if (nr) ziel.searchParams.set('projektNr', nr);
  if (CONFIG.aufmassBibliothek) ziel.searchParams.set('bibliothek', CONFIG.aufmassBibliothek); // Zeichen-App speichert in diese Bibliothek
  if (typeof zeichnung === 'string' && zeichnung) ziel.searchParams.set('zeichnung', zeichnung);
  if (bauteil) ziel.searchParams.set('bauteil', bauteil);
  // v32: Bild oder PDF zum Einzeichnen mitgeben (die Zeichen-App legt es als Hintergrund auf ein neues Blatt)
  if (vorlage?.id) { ziel.searchParams.set('vorlage', vorlage.id); ziel.searchParams.set('vorlageName', vorlage.name || ''); }
  // v32: ersetzen statt anhängen, damit die Zurück-Taste nicht zwischen Dashboard und Zeichen-App pendelt (die Zeichen-App führt selbst zurück)
  // v41 (Stefan, 01.01.2027): zurück aus der Zeichen-App landet wieder in diesem Ordner, nicht in der Übersicht
  try { sessionStorage.setItem(`${SCHL}-ruecksprung`, JSON.stringify({ bereich: zustand.bereich, baustelle: zustand.baustelle, ordner: zustand.ordner })); } catch { /* dann wie bisher die Baustelle */ }
  location.replace(ziel.href);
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
        try { await warten.aendern({ ...a, fehler: e.message || String(e) }); } catch { /* Stand bleibt "wartet" */ }
      }
    }
  } finally {
    laeuft = false;
    await wartenZeigen();
  }
  if (fertig) melden(`${fertig} gemerkte ${fertig === 1 ? 'Datei' : 'Dateien'} hochgeladen.`);
  ordnerZeichnen(); // Stand der wartenden Dateien im Ordner neu zeigen
}
window.addEventListener('online', wartendeHochladen);
$('btnWarten').onclick = () => {
  if ($('btnWarten').title) melden($('btnWarten').title, 7000);
  if (!navigator.onLine) melden('Noch kein Netz. Die Dateien bleiben auf dem Gerät gemerkt.');
  else wartendeHochladen();
};

// ---------- Fotos zuordnen (Büro) ----------
// Die Foto-Aufgabe am PC verschiebt unklare Handyfotos in den Sammelordner. Hier wählt das Büro die Baustelle;
// das Foto wandert dann in deren Bilderordner.
const UNKLAR = `${CONFIG.wurzel}/${CONFIG.fotosUnklar}`;
let unklar = [];

/** Aufnahmezeit und Endung aus "Foto unklar 101502 4f2a 2026-12-08.jpg" */
export function fotoTeile(name) {
  const m = String(name).match(/(\d{6})(?: [0-9a-f]{4})? (\d{4}-\d{2}-\d{2})\.(\w+)$/i);
  return m ? { zeit: m[1], tag: m[2], endung: m[3].toLowerCase() } : null;
}
/** Name im Bilderordner der Baustelle, wie ihn die Foto-Aufgabe vergibt. n ab 2: Zähler vor dem Datum. */
export function fotoZielname(baustelle, datei, n = 1) {
  const t = fotoTeile(datei);
  if (!t) return n > 1 ? datei.replace(/(\.\w+)$/, ` ${n}$1`) : datei;
  return `Foto ${sauber(baustelle).slice(0, 60)} ${t.zeit}${n > 1 ? '-' + n : ''} ${t.tag}.${t.endung}`;
}

async function unklarLaden() {
  unklar = [];
  if (buero && CONFIG.fotosUnklar) {
    try {
      const [dateien, liste] = await Promise.all([sp.inhalt(UNKLAR), sp.jsonLesen(`${UNKLAR}/${CONFIG.fotosListe}`)]);
      unklar = dateien.filter(d => !d.ordner && /\.(jpe?g|png|heic)$/i.test(d.name))
        .map(d => ({ ...d, aufnahme: liste?.[d.name]?.aufnahme || '', kandidaten: liste?.[d.name]?.kandidaten || [] }))
        .sort((a, b) => a.name.slice(-14).localeCompare(b.name.slice(-14)) || a.name.localeCompare(b.name));
    } catch { /* kein Zugriff oder kein Netz: Knopf bleibt aus */ }
  }
  fotosKnopf();
}
function fotosKnopf() {
  $('btnFotos').hidden = !unklar.length;
  $('btnFotos').textContent = `${unklar.length} ${unklar.length === 1 ? 'Foto' : 'Fotos'} zuordnen`;
}

function fotosZeichnen() {
  $('fotosText').textContent = unklar.length
    ? `${unklar.length} ${unklar.length === 1 ? 'Foto liegt' : 'Fotos liegen'} zwischen zwei Baustellen. Tippe die richtige an.`
    : 'Alle Fotos sind zugeordnet.';
  const feld = $('fotosListe');
  feld.replaceChildren();
  // Baustellen für "Andere Baustelle": alle Bereiche mit festen Ordnern
  const alle = bereiche.filter(b => !(CONFIG.freieBereiche || []).includes(b.name) && b.name !== 'Abgeschlossene Projekte')
    .flatMap(b => b.baustellen.map(p => ({ bereich: b.name, ordner: sauber(p.name), name: p.name })));
  for (const f of unklar.slice(0, 60)) {
    const t = fotoTeile(f.name);
    const wann = f.aufnahme ? new Date(f.aufnahme).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }) : (t ? datumDe(t.tag) : '');
    const karte = el('div', { class: 'foto' });
    const bild = f.bild ? el('img', { src: f.bild, alt: '', loading: 'lazy' }) : el('span', { class: 'ohne' }, 'Foto');
    const knoepfe = el('div', { class: 'wahl' });
    const los = (ziel) => fotoZuordnen(f, ziel, karte);
    for (const k of f.kandidaten) {
      knoepfe.append(el('button', { type: 'button', class: 'haupt', onclick: () => los(k) }, k.name,
        k.m === null || k.m === undefined ? null : el('span', {}, ` ${k.m} m`)));
    }
    const wahl = el('select', { 'aria-label': 'Andere Baustelle' }, el('option', { value: '' }, 'Andere Baustelle …'));
    alle.forEach((b, i) => wahl.append(el('option', { value: String(i) }, b.name)));
    wahl.onchange = () => { if (wahl.value !== '') los(alle[Number(wahl.value)]); };
    knoepfe.append(wahl, el('button', { type: 'button', onclick: () => los(null) }, 'Gehört zu keiner'));
    karte.append(el('a', { href: f.url, target: '_blank', rel: 'noopener', title: 'Foto groß öffnen' }, bild),
      el('span', { class: 'grau' }, wann), knoepfe);
    feld.append(karte);
  }
  if (unklar.length > 60) feld.append(el('p', { class: 'grau' }, `Weitere ${unklar.length - 60} folgen, sobald diese zugeordnet sind.`));
}

/** ziel: {bereich, ordner, name} oder null für "gehört zu keiner Baustelle" */
async function fotoZuordnen(f, ziel, karte) {
  $('fotosFehler').hidden = true;
  karte.classList.add('laeuft');
  karte.querySelectorAll('button, select').forEach(k => { k.disabled = true; });
  try {
    if (ziel) await sp.verschieben(f.id, `${CONFIG.wurzel}/${sauber(ziel.bereich)}/${ziel.ordner}/${CONFIG.fotoOrdner}`, (n) => fotoZielname(ziel.name, f.name, n));
    else await sp.verschieben(f.id, `${UNKLAR}/${CONFIG.fotosKeine}`, (n) => (n > 1 ? f.name.replace(/(\.\w+)$/, ` ${n}$1`) : f.name));
    unklar = unklar.filter(x => x.id !== f.id);
    fotosKnopf();
    if (unklar.length && $('fotosListe').querySelectorAll('.foto').length > 1) {
      karte.remove();
      $('fotosText').textContent = `${unklar.length} ${unklar.length === 1 ? 'Foto liegt' : 'Fotos liegen'} zwischen zwei Baustellen. Tippe die richtige an.`;
    } else fotosZeichnen();
    if (ziel && ziel.name === zustand.baustelle && zustand.ordner === CONFIG.fotoOrdner) ordnerZeichnen();
  } catch (e) {
    karte.classList.remove('laeuft');
    karte.querySelectorAll('button, select').forEach(k => { k.disabled = false; });
    $('fotosFehler').textContent = sp.gesperrt(e) ? 'Kein Schreibrecht für diesen Ordner.' : (navigator.onLine ? `Zuordnen fehlgeschlagen: ${e.message}` : 'Kein Netz. Bitte später noch einmal.');
    $('fotosFehler').hidden = false;
  }
}
$('btnFotos').onclick = () => { $('fotosFehler').hidden = true; fotosZeichnen(); $('dlgFotos').showModal(); };
$('fotosZu').onclick = () => $('dlgFotos').close();

// ---------- Bedienung ----------
$('suche').addEventListener('input', (e) => {
  zustand.filter = e.target.value.trim();
  baustellenZeichnen();
  if (zustand.filter) { listeSchmal(false); sicht('baustellen'); }
});
$('btnNaehe').onclick = naeheUmschalten;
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
    localStorage.setItem(`${SCHL}-liste`, JSON.stringify({ bereiche, buero }));
  } catch (e) {
    // ohne Netz: letzte bekannte Liste vom Gerät
    try { const alt = JSON.parse(localStorage.getItem(`${SCHL}-liste`) || 'null'); if (alt) { bereiche = alt.bereiche; buero = alt.buero; } } catch { /* leer */ }
    if (!bereiche.length) melden(navigator.onLine ? `${W.viele} konnten nicht geladen werden: ${e.message}` : `Kein Netz. ${W.viele} werden geladen, sobald Netz da ist.`, 8000);
  }
  try {
    const sprung = JSON.parse(sessionStorage.getItem(`${SCHL}-ruecksprung`) || 'null');
    sessionStorage.removeItem(`${SCHL}-ruecksprung`); // gilt nur für dieses eine Zurück
    const alt = sprung || JSON.parse(localStorage.getItem(`${SCHL}-zustand`) || 'null');
    const b = bereiche.find(x => x.name === alt?.bereich);
    if (b) { zustand.bereich = b.name; if (b.baustellen.some(p => p.name === alt.baustelle)) { zustand.baustelle = alt.baustelle; if (typeof sprung?.ordner === 'string') zustand.ordner = sprung.ordner; } }
  } catch { /* alter Stand unlesbar */ }
  if (!zustand.bereich && bereiche.length) zustand.bereich = bereiche[0].name;
  linksZu(!!zustand.baustelle); listeSchmal(!!zustand.baustelle);
  allesZeichnen();
  sicht(zustand.baustelle ? 'ordner' : zustand.bereich ? 'baustellen' : 'bereiche');
  await wartenZeigen();
  wartendeHochladen();
  unklarLaden();
}

start();

// ---------- v32 (Stefan, 18.12.2026): Zurück-Taste des Tablets geht einen Schritt zurück, statt das Dashboard zu schließen ----------
// Jede Ebene (Baustelle offen, Ordner offen, Betrachter offen) ist ein Eintrag im Verlauf des Browsers. Zurück nimmt die
// oberste Ebene weg. Auf der obersten Ebene (Liste der Baustellen) schließt Zurück das Dashboard wie bisher.
// Einträge entstehen erst nach der ersten Berührung, sonst überspringt Chrome sie.
const hSoll = () => (zustand.baustelle ? 1 : 0) + (zustand.baustelle && zustand.ordner ? 1 : 0) + ($('dlgBild').open ? 1 : 0);
var hBereit = false; // var: hSync läuft schon beim Aufbau der Seite
var hGeht = false; // Schritt zurück läuft noch: ein zweiter würde das Dashboard verlassen
function hSync() {
  if (!hBereit) return;
  const ist = history.state?.dash || 0, soll = hSoll();
  if (soll > ist) for (let n = ist + 1; n <= soll; n++) history.pushState({ dash: n }, '');
  else if (soll < ist && !hGeht) { hGeht = true; history.go(soll - ist); }
}
function hSchritt() {
  if ($('dlgBild').open) { $('dlgBild').close(); return true; }
  if (zustand.baustelle && zustand.ordner) { zustand.ordner = null; auswahl = null; merkeZustand(); baustelleZeichnen(); ordnerZeichnen(); sicht('ordner'); return true; }
  if (zustand.baustelle) { zustand.baustelle = null; zustand.ordner = null; merkeZustand(); linksZu(false); listeSchmal(false); allesZeichnen(); sicht('baustellen'); return true; }
  return false;
}
addEventListener('popstate', (e) => {
  hGeht = false;
  const fenster = [...document.querySelectorAll('dialog[open]')].filter(d => d.id !== 'dlgBild').pop();
  if (fenster) { fenster.close(); hSync(); return; } // erst das offene Fenster schließen, die Ebene bleibt
  const ist = e.state?.dash || 0;
  for (let i = 0; i < 4 && hSoll() > ist; i++) if (!hSchritt()) break;
});
for (const art of ['pointerdown', 'keydown']) addEventListener(art, () => { if (!hBereit) { hBereit = true; hSync(); } }, true);
