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
const zustand = { bereich: null, baustelle: null, ordner: null, filter: '', naehe: null };

const merkeZustand = () => localStorage.setItem('dashboard-zustand', JSON.stringify({ bereich: zustand.bereich, baustelle: zustand.baustelle }));
const sicht = (s) => { document.body.dataset.sicht = s; };

const aktBereich = () => bereiche.find(b => b.name === zustand.bereich) || null;
const ordnerPfad = (ordnerName) => `${CONFIG.wurzel}/${sauber(zustand.bereich)}/${sauber(zustand.baustelle)}${ordnerName ? '/' + ordnerName : ''}`;
// Freie Bereiche (Fertigung usw.): echte Ordner aus SharePoint statt 01 bis 08. zustand.ordner ist dort der
// Weg unterhalb der Mappe ("UWE/Kantteile"), leer = die Mappe selbst.
const frei = () => (CONFIG.freieBereiche || []).includes(zustand.bereich);
const aktOrdner = () => (frei() ? zustand.ordner || '' : zustand.ordner);
const hatOrdner = () => !!zustand.baustelle && (frei() || !!zustand.ordner);
const ordnerDef = () => (frei()
  ? { name: (zustand.ordner || '').split('/').pop() || zustand.baustelle, art: 'ordner', frei: true, aktionen: ['foto', 'datei'], text: '' }
  : CONFIG.ordner.find(x => x.name === zustand.ordner));
const freiOrdner = {}; // Pfad der Mappe -> Namen der Unterordner

// ---------- Datendatei je Baustelle (baustelle.json im Ordner der Baustelle) ----------
const DATEI = 'baustelle.json';
const datenPfad = (bereich, name) => `${CONFIG.wurzel}/${sauber(bereich)}/${sauber(name)}/${DATEI}`;
let daten = {}; // Pfad -> Inhalt der Datei oder null (gibt es nicht)
try { daten = JSON.parse(localStorage.getItem('dashboard-daten') || '{}') || {}; } catch { daten = {}; }
const datenMerken = () => { try { localStorage.setItem('dashboard-daten', JSON.stringify(daten)); } catch { /* Speicher voll */ } };
const frisch = new Set(); // in dieser Sitzung schon vom Server gelesen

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
  const karte = new Map(); // Bereich -> Map(Ordnername -> {name, seit})
  const dazu = (bereich, name, seit) => {
    if (!karte.has(bereich)) karte.set(bereich, new Map());
    const m = karte.get(bereich);
    // Schlüssel ist der Ordnername: "Krähmer: Dach" (Liste) und "Krähmer_ Dach" (Ordner) sind dieselbe Baustelle
    if (!m.has(sauber(name))) m.set(sauber(name), { name, seit: seit || '' });
  };

  // Die Ordner in SharePoint führen (der Abgleich am PC legt sie an und benennt sie um).
  const ordnerDa = new Map(); // lesbarer Bereich -> Set der Ordnernamen
  if (!DEMO) {
    await Promise.all(CONFIG.bereiche.map(async (b) => {
      try {
        const namen = (await sp.inhalt(`${CONFIG.wurzel}/${sauber(b)}`)).filter(o => o.ordner).map(o => o.name);
        ordnerDa.set(b, new Set(namen.map(sauber)));
        for (const n of namen) dazu(b, n, '');
      } catch (e) {
        if (!sp.gesperrt(e)) console.warn('Bereich nicht lesbar', b, e);
      }
    }));
  }

  // Die Liste aus dem MemoMeister-Export liefert nur noch das Datum "seit" und die abgeschlossenen Projekte.
  // Eine Baustelle, die es nur dort gibt (z. B. unter altem Namen), erscheint nicht mehr.
  const liste = await sp.eigeneJson(CONFIG.listeDatei);
  for (const p of liste?.projekte || []) {
    const da = ordnerDa.get(p.bereich);
    if (!da || p.bereich === 'Abgeschlossene Projekte') { dazu(p.bereich, p.projekt, p.seit); continue; }
    const e = da.has(sauber(p.projekt)) && karte.get(p.bereich)?.get(sauber(p.projekt));
    if (e && !e.seit) e.seit = p.seit || '';
  }
  for (const n of liste?.abgeschlossen || []) dazu('Abgeschlossene Projekte', n, '');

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
      onclick: () => { zustand.bereich = b.name; zustand.baustelle = null; zustand.ordner = null; zustand.naehe = null; merkeZustand(); allesZeichnen(); sicht('baustellen'); },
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
  $('btnNaehe').setAttribute('aria-pressed', zustand.naehe ? 'true' : 'false');
  if (zustand.naehe) {
    for (const p of treffer) {
      const d = daten[datenPfad(p.bereich, p.name)];
      p.km = d?.lat && d?.lon ? abstandKm(zustand.naehe.lat, zustand.naehe.lon, d.lat, d.lon) : null;
    }
    treffer.sort((x, y) => (x.km ?? 1e9) - (y.km ?? 1e9));
  }
  for (const p of treffer) {
    const km = zustand.naehe ? (p.km === null ? 'ohne Standort' : `${p.km < 10 ? p.km.toFixed(1).replace('.', ',') : Math.round(p.km)} km`) : '';
    const unter = [km, f ? p.bereich : (!km && p.seit ? 'seit ' + datumDe(p.seit) : '')].filter(Boolean).join(', ');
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
  infoZeichnen();
  const kacheln = $('kacheln');
  kacheln.replaceChildren();
  if (frei()) {
    const mappe = ordnerPfad('');
    const namen = freiOrdner[mappe];
    if (!namen) {
      kacheln.append(el('p', { class: 'grau' }, 'Lade Ordner …'));
      sp.inhalt(mappe).then(l => { freiOrdner[mappe] = l.filter(d => d.ordner).map(d => d.name).sort((a, b) => a.localeCompare(b, 'de')); })
        .catch(() => { freiOrdner[mappe] = []; })
        .then(() => { if (frei() && ordnerPfad('') === mappe) baustelleZeichnen(); });
    } else {
      const oben = (zustand.ordner || '').split('/')[0];
      for (const n of namen) {
        kacheln.append(el('button', {
          type: 'button', 'aria-current': n === oben ? 'true' : null,
          onclick: () => { zustand.ordner = n; baustelleZeichnen(); ordnerZeichnen(); },
        }, ordnerSymbol(), el('span', {}, n)));
      }
    }
    $('ordnerFeld').hidden = false;
    return;
  }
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
  $('baustelleInfo').textContent = [nr ? `Projekt-Nr. ${nr}` : 'ohne Projekt-Nr.', d?.kunde, adr].filter(Boolean).join(' · ');
  const feld = $('baustelleKnoepfe');
  feld.replaceChildren();
  const ziel = d?.lat && d?.lon ? `${d.lat},${d.lon}` : adr;
  if (ziel) {
    feld.append(el('a', { class: 'knopf', target: '_blank', rel: 'noopener', href: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(ziel)}` }, symbol(KARTE), 'Navigation'));
  }
  if (hatKontakt(d)) feld.append(el('button', { type: 'button', class: 'knopf', onclick: kontaktDialog }, symbol(PERSON), 'Kontakt'));
  if (buero) feld.append(el('button', { type: 'button', class: 'knopf', onclick: datenDialog }, d ? 'Daten bearbeiten' : 'Daten eintragen'));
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

let ordnerLauf = 0; // nur die jüngste Anfrage darf die Dateiliste füllen

async function ordnerZeichnen() {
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

  let liste = [], unter = [];
  try {
    if (o.frei) {
      const weg = aktOrdner();
      $('ordnerPfad').textContent = ordnerPfad(weg);
      const alles = await sp.inhalt(ordnerPfad(weg));
      unter = alles.filter(d => d.ordner).sort((a, b) => a.name.localeCompare(b.name, 'de'));
      liste = alles.filter(d => !d.ordner && !(weg === '' && d.name === DATEI));
      if (!liste.length && !unter.length) { hinweis.textContent = 'Dieser Ordner ist leer.'; hinweis.hidden = false; }
    } else if (o.art === 'ordner') {
      $('ordnerPfad').textContent = ordnerPfad(o.name);
      liste = (await sp.inhalt(ordnerPfad(o.name))).filter(d => !d.ordner);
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
  if (o.frei) {
    const weg = aktOrdner();
    const hin = (ziel) => { zustand.ordner = ziel; baustelleZeichnen(); ordnerZeichnen(); };
    if (weg) dateien.append(el('a', { href: '#', onclick: (e) => { e.preventDefault(); hin(weg.split('/').slice(0, -1).join('/')); } },
      el('span', { class: 'bild' }, '←'), el('span', {}, 'Zurück'), el('span', { class: 'grau' }, '')));
    for (const d of unter) {
      dateien.append(el('a', { href: '#', onclick: (e) => { e.preventDefault(); hin(weg ? weg + '/' + d.name : d.name); } },
        el('span', { class: 'bild' }, 'ORDN'), el('span', {}, d.name), el('span', { class: 'grau' }, 'Ordner')));
    }
  }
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
const FELDER = { datNr: 'projektNr', datKunde: 'kunde' };
const ADRESSE = { datStrasse: 'strasse', datHausnr: 'hausnr', datPlz: 'plz', datOrt: 'ort' };

function datenDialog() {
  const d = aktDaten() || {};
  $('datZiel').textContent = zustand.baustelle;
  for (const [id, k] of Object.entries(FELDER)) $(id).value = d[k] || '';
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
  const b = zustand.bereich, n = zustand.baustelle, pfad = datenPfad(b, n);
  const jetzt = new Date().toISOString().slice(0, 19);
  $('datSpeichern').disabled = true;
  try {
    // frisch lesen, damit Felder aus dem Abgleich (MemoMeister-ID) nicht verloren gehen
    const alt = (DEMO ? aktDaten() : await sp.jsonLesen(pfad)) || { version: 1, name: n, quelle: 'Dashboard', angelegt: jetzt };
    const neu = { ...alt, adresse: { ...(alt.adresse || {}) }, lat, lon, geaendert: jetzt };
    for (const [id, k] of Object.entries(FELDER)) neu[k] = $(id).value.trim();
    for (const [id, k] of Object.entries(ADRESSE)) neu.adresse[k] = $(id).value.trim();
    neu.kontakt = { ...(alt.kontakt || {}) };
    for (const [id, k] of Object.entries(KONTAKT)) neu.kontakt[k] = $(id).value.trim();
    await sp.jsonSchreiben(pfad, neu);
    daten[pfad] = neu; frisch.add(pfad); datenMerken();
    $('dlgDaten').close();
    melden('Daten gespeichert.');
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
    if (!ohneNetz(e)) throw e;
    await warten.merken({ pfad, name, blob, konto: kontoId() });
    return 'gemerkt';
  }
}

async function dateienSpeichern(dateien, namen) {
  if (!hatOrdner() || !dateien.length) return;
  const pfad = ordnerPfad(aktOrdner());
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
  $('notizZiel').textContent = `${zustand.baustelle}, ${aktOrdner() || 'Mappe'}`;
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
  const nr = aktNr();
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
