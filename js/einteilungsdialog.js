// v80: Fenster "Einteilung", seit v82 getrennt als Dachfläche und Fassade. Links die Angaben, rechts der Plan. Ein Rand lässt sich im Plan antippen und bekommt
// sein Falzdetail, Ecken der freien Form lassen sich ziehen. Gerechnet wird in einteilung.js und haften.js.

import { falzAbstand, STANDARD, FORMEN, LAGEN, EINBAUTEN, MATERIAL, BAENDER, EBEN_AB, istFassade, laibungen, einteilungFehlt, umriss, raender, detailsFuer, detailsVorschlagen, detailName, randName, detailWerte, vergleich, meter } from './einteilung.js';
import { einteilungsplan } from './einteilungsbild.js';
import { windzoneVonOrt } from './windzonen.js';
import { HAFT_MAX } from './haften.js';
import { FALZE, falzvorlage } from './falze.js';
import { verwahrungZeichnen } from './kaminkeil.js';
import { standardleiste, QUELLEN } from './standardmasse.js';
import { eigene } from './eigenstandard.js';
import { FASSADE, ANGABEN, detailAngaben, fassadeKantteile } from './fassadendetails.js';
import { umrissStrich, skizzeAus, skizzeAusUmriss, loesen, kanteWeg, oeffnungStrich } from './flaechezeichnen.js';
import { schenkelZuZug } from './winkel.js';
import { HINTEN, KAMIN_STANDARD, QUERFALZ, kaminMasse, kaminVoll, querfalz } from './kaminblech.js';

const $ = (id) => document.getElementById(id);
// v82 (Stefan, 27.12.2026): ",8" und ".8" gelten als 0,8
const lesen = (t) => { const s = String(t).trim().replace(',', '.'); return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : null; };
const text = (x) => (x == null || !Number.isFinite(x) ? '' : String(Math.round(x * 1000) / 1000).replace('.', ','));
const neu = (tag, attr = {}, ...kinder) => { const e = Object.assign(document.createElement(tag), attr); e.append(...kinder); return e; };
const pos = (x) => Number.isFinite(x) && x > 0;
// v82: Dachfläche und Fassade sind eigene Templates und zeigen nur ihre Felder
const ARTEN = {
  dach: { zeichnen: [['kamin', 'Kamin'], ['fenster', 'Dachfenster'], ['gaube', 'Gaube']], titel: 'Einteilung Dachfläche', falz: 'Dach, Doppelstehfalz', einbauten: ['kamin', 'fenster', 'gaube', 'sonst'], name: 'Kamin, Fenster, Gaube', lagen: ['symmetrisch', 'links', 'rechts', 'gleich', 'laibung', 'linie', 'kamin'] },
  fassade: { zeichnen: [['fenster', 'Fenster'], ['tuer', 'Tür']], titel: 'Einteilung Fassade', falz: 'Fassade, Winkelstehfalz', einbauten: ['fenster', 'tuer', 'sonst'], name: 'Fenster und Türen', lagen: ['gleich', 'symmetrisch', 'links', 'rechts', 'linie'] },
};
// v88 (Stefan, 01.01.2027): Ansicht wählen, selbst zeichnen, von Hand bemaßen
const ANSICHTEN = { fassade: ['Fassadenansicht', 'fassade', 'die Fassade'], gaube: ['Gaubenfront', 'fassade', 'die Gaubenfront'], dach: ['Draufsicht Dach', 'dach', 'die Dachfläche'] };
const KANTEN = { w: 'waagrecht', s: 'senkrecht', f: 'schräg' };
const OFFEN = { kamin: [800, 600], fenster: [1200, 1300], tuer: [1000, 2100], gaube: [2000, 2000], sonst: [600, 600] }; // Größe eines Einbaus, solange Maße fehlen
const FANG = 50; // gezogene Ecken rasten auf 5 cm

// Felder: [Schlüssel, Bezeichnung, Einheit, Faktor zur gespeicherten Zahl]
const FELDER = {
  flaeche: { rechteck: [['b', 'Breite', 'm', 1000], ['h', 'Höhe in der Fläche', 'm', 1000]], trapez: [['b', 'Breite unten', 'm', 1000], ['oben', 'Breite oben', 'm', 1000], ['h', 'Höhe in der Fläche', 'm', 1000], ['versatz', 'Obere linke Ecke ab links', 'm', 1000]], dreieck: [['b', 'Breite unten', 'm', 1000], ['h', 'Höhe in der Fläche', 'm', 1000], ['spitze', 'Spitze ab links (leer = Mitte)', 'm', 1000]], frei: [] },
  scharen: [['minRand', 'Kleinste Randschar', 'mm', 1], ['falzAbstand', 'Abstand Falz zu Einbau', 'mm', 1]],
  zugaben: [['zugUnten', 'Zugabe unten ohne Detail', 'mm', 1], ['zugOben', 'Zugabe oben ohne Detail', 'mm', 1]],
  wind: [['gebHoehe', 'Gebäudehöhe', 'm', 1], ['gebLaenge', 'Gebäudelänge', 'm', 1000], ['gebBreite', 'Gebäudebreite', 'm', 1000], ['fest', 'Länge Festhaftbereich', 'm', 1000], ['haftlast', 'Last je Haft', 'N', 1], ['haftMax', 'Größter Haftabstand', 'mm', 1]],
};

export function einteilungsdialog({ editor, toast, schablonen }) {
  const dlg = $('dlgEinteilung'), bild = $('etBild'), ctx = bild.getContext('2d');
  let w = null, ziel = null, plan = null, sicht = null, gewaehlt = null, zug = null, einbau = null, vorab = null, felder = [];
  let werkzeug = 'umriss', pfad = null, strich = null, verlauf = [], loesung = null; // pfad = noch offener Umriss
  const fassade = () => w.art === 'fassade', chips = new Map();
  // v84: eigener Standard, getrennt für Dach, Fassade und die Kaminbleche. Flächenmaße, Material, Ort und Wind gehören nicht dazu
  const MERKEN = ['band', 'randBand', 'minRand', 'falzAbstand', 'zugUnten', 'zugOben', 'untergrund', 'haftlast', 'fest', 'haftMax'];
  const waehle = (o, ks) => Object.fromEntries(ks.map(k => [k, o[k]]));
  const werkE = (art) => ({ ...STANDARD, lage: art === 'fassade' ? 'gleich' : STANDARD.lage });
  const kaminNeu = () => ({ ...KAMIN_STANDARD, ...eigene('kamin') });
  const std = standardleiste(() => felder.filter(f => f.input.isConnected && f.standard != null), { toast, teile: () => {
    if (!w) return [];
    const k = w.art === 'dach' ? w.oeffnungen.find(o => o.art === 'kamin' && o.bleche && o.bleche.hinten !== 'ohne')?.bleche : null;
    return [{ schluessel: w.art, werk: werkE(w.art), werte: { ...waehle(w, MERKEN), ...(w.lage !== 'linie' && ARTEN[w.art].lagen.includes(w.lage) ? { lage: w.lage } : {}) } },
      ...(k ? [{ schluessel: 'kamin', werk: KAMIN_STANDARD, werte: waehle(k, Object.keys(KAMIN_STANDARD).filter(x => x !== 'vorne' && x !== 'nacken')) }] : [])];
  } });

  const feld = ([k, name, einheit, f], von = w, mehr = {}) => {
    const kamin = von !== w && 'hinten' in von, quelle = QUELLEN[kamin ? 'kamin' : 'einteilung'][k];
    const i = neu('input', { className: 'filter', inputMode: 'decimal', autocomplete: 'off', value: text(von[k] == null ? null : von[k] / f), ...mehr });
    i.dataset.feld = k;
    i.addEventListener('input', () => {
      const art = () => (fassade() ? String(w.neigung >= 75) : querfalz(w.neigung)), war = art();
      von[k] = i.value.trim() ? (lesen(i.value) ?? NaN) * f : null;
      if (k === 'neigung' && art() !== war) { einbautenBauen(); windBauen(); } // andere Felder am Kamin, Dachform
      geaendert();
    });
    if (von !== w && !kamin) i.addEventListener('focus', () => { const n = w.oeffnungen.indexOf(von); if (n >= 0 && n !== einbau) { einbau = n; zeichnen(); } });
    felder.push({ input: i, von, k, f, name, einheit, 
      get standard() {
        const eig = eigene(kamin ? 'kamin' : w.art)[k];
        if (von !== w && !kamin) return null;
        if (eig != null) return eig / f;
        const x = kamin ? KAMIN_STANDARD[k] : k === 'neigung' ? 90 : k === 'dicke' ? MATERIAL[w.material].dicke : STANDARD[k];
        return !quelle || x == null || (k === 'neigung' && !fassade()) ? null : x / f;
      },
      get quelle() { const werk = (kamin ? KAMIN_STANDARD : STANDARD)[k]; return eigene(kamin ? 'kamin' : w.art)[k] != null ? ['E', werk == null ? 'ab Werk leer' : `Werk: ${text(werk / f)} ${einheit}`] : quelle; } });
    return neu('label', {}, name + ' ', neu('span', { className: 'einheit', textContent: einheit }), i);
  };
  function geaendert() { vorschlaege(); rechnen(); abgleichen(); }
  // Felder links und Maße im Plan zeigen dieselbe Zahl; wo gerade geschrieben wird, bleibt der Text stehen
  function abgleichen() {
    felder = felder.filter(f => f.input.isConnected);
    for (const { input, von, k, f } of felder) if (input !== document.activeElement && !Number.isNaN(von[k])) input.value = text(von[k] == null ? null : von[k] / f);
    std.pruefen();
  }
  const auswahl = (name, k, werte, tun) => {
    const s = neu('select', { className: 'filter' });
    s.dataset.feld = k;
    for (const [v, t] of werte) s.append(new Option(t, v));
    s.value = k === 'formwahl' ? (w.zeichnen ? 'zeichnen' : w.form) : w[k] ?? '';
    s.addEventListener('change', () => { tun(s.value); });
    return neu('label', {}, name, s);
  };

  function felderBauen() {
    // 1 Fläche
    $('etFlaeche').replaceChildren(
      auswahl('Ansicht', 'ansicht', Object.entries(ANSICHTEN).map(([k, [name]]) => [k, name]), v => { const art = ANSICHTEN[v][1]; w.ansicht = v; if (art !== w.art) { artSetzen(art); if (!(w.neigung != null && istFassade(w) === fassade())) w.neigung = fassade() ? 90 : null; } felderBauen(); rechnen(); }),
      auswahl('Form', 'formwahl', [['zeichnen', 'Selbst zeichnen'], ...Object.entries(FORMEN).filter(([k]) => k !== 'frei' || (w.form === 'frei' && !w.zeichnen))], v => { formSetzen(v); if (v === 'zeichnen') return; if (v === 'frei' && w.b > 0 && w.h > 0) w.punkte = umriss(w).map(p => [...p]); w.form = v; detailsLeeren('k'); felderBauen(); rechnen(); }),
      feld(['neigung', fassade() ? 'Neigung (90 = senkrecht)' : 'Dachneigung', '°', 1]), ...(w.ansicht === 'gaube' ? Object.entries(ANGABEN).map(([k, name]) => feld([k, name, '°', 1])) : []), ...FELDER.flaeche[w.form].map(f => feld(f)));
    $('etEcken').replaceChildren(...(w.zeichnen ? kantenFelder() : w.form !== 'frei' ? [] : [neu('p', { className: 'hinweis', textContent: 'Ecken im Plan ziehen oder hier eintragen (Meter ab unten links).' }),
      ...w.punkte.map((p, i) => neu('div', { className: 'etZeile' }, neu('b', { textContent: String(i + 1) }), eckFeld(p, 0, 'x'), eckFeld(p, 1, 'y'),
        neu('button', { type: 'button', className: 'warn', textContent: '×', title: 'Ecke entfernen', disabled: w.punkte.length <= 3, onclick: () => { w.punkte.splice(i, 1); detailsLeeren('k'); felderBauen(); rechnen(); } }))),
      neu('button', { type: 'button', id: 'etEckeDazu', className: 'klein', textContent: 'Ecke dazu', onclick: eckeDazu })]));
    einbautenBauen();
    // 3 Scharen
    const band = neu('div', { className: 'etBaender' });
    for (const b of new Set([...BAENDER, w.band])) { const k = neu('button', { type: 'button', textContent: String(b), onclick: () => { w.band = b; felderBauen(); rechnen(); } }); k.dataset.band = b; k.classList.toggle('aktiv', b === w.band); band.append(k); }
    const rb = neu('input', { type: 'checkbox', checked: w.randBand }); rb.onchange = () => { w.randBand = rb.checked; rechnen(); };
    $('etScharen').replaceChildren(neu('span', { className: 'etName', textContent: 'Band in mm' }), band,
      auswahl('Einteilung', 'lage', lagen(), v => { w.lage = v; felderBauen(); rechnen(); }),
      ...(!fassade() ? [] : w.laibung ? [neu('p', { className: 'hinweis', textContent: 'Der Falz endet immer auf der Laibung von Fenstern und Türen.' })]
        : [neu('p', { className: 'hinweis', textContent: 'Ältere Einteilung: Die Falze liegen noch nicht auf den Laibungen.' }), neu('button', { type: 'button', id: 'etLaibung', className: 'klein', textContent: 'Falze auf die Laibungen legen', onclick: () => { w.laibung = true; if (w.lage === 'laibung') w.lage = 'gleich'; felderBauen(); rechnen(); } })]),
      neu('div', { className: 'keilRaster' }, ...(w.lage === 'linie' ? [feld(['linie', 'Falz ab links', 'm', 1000])] : []), ...FELDER.scharen.map(f => feld(f, w, f[0] === 'falzAbstand' ? { placeholder: String(falzAbstand(w)) } : {}))),
      neu('label', { className: 'haken' }, rb, 'Schmale Scharen aus dem nächstkleineren Band'));
    // 5 Material
    $('etMaterial').replaceChildren(auswahl('Material', 'material', Object.entries(MATERIAL).map(([k, m]) => [k, m.name]), v => { w.material = v; w.dicke = MATERIAL[v].dicke; felderBauen(); rechnen(); }), feld(['dicke', 'Blechdicke', 'mm', 1]), ...FELDER.zugaben.map(f => feld(f)));
    windBauen();
    leiste();
    std.pruefen();
  }
  /** v88: je Kante die Länge, bei schrägen auch die Neigung. Graue Zahlen ergeben sich aus den anderen Maßen. */
  function kantenFelder() {
    const s = w.skizze;
    if (!s) return [neu('p', { className: 'hinweis', textContent: `Rechts mit dem Stift ${ANSICHTEN[w.ansicht][2]} zeichnen, am Stück oder Kante für Kante. Schräge Kanten bleiben schräg.${fassade() ? '' : ' Maße gelten in der Dachfläche, also am Dach gemessen.'}` })];
    const namen = raender(w).filter(r => !r.oeffnung), schraeg = s.art.includes('f'), mehr = schraeg || s.p.length > 4;
    const kante = (k, name, einheit, f, von, i) => { const l = feld([k, '', einheit, f], von), e = l.querySelector('input'); e.title = `Kante ${i + 1}, ${name}`; e.setAttribute('aria-label', e.title); delete e.dataset.feld; e.dataset[von === s.g ? 'steigung' : 'kante'] = i; e.addEventListener('focus', () => { gewaehlt = 'k' + i; zeichnen(); }); return l; };
    const gleich = neu('input', { type: 'checkbox', checked: s.gleich }); gleich.dataset.feld = 'gleich'; gleich.onchange = () => { merken(); s.gleich = gleich.checked; rechnen(); abgleichen(); };
    return [...(s.sym == null ? [] : [neu('label', { className: 'haken' }, gleich, 'Links und rechts gleich')]),
      ...s.p.map((_, i) => {
        const lage = neu('select', { className: 'filter', title: `Kante ${i + 1} ist` }); lage.dataset.lage = i; for (const [v, n] of Object.entries(KANTEN)) lage.append(new Option(n, v));
        lage.value = s.art[i]; lage.onchange = () => { merken(); s.p = loesung.punkte; s.art[i] = lage.value; if (lage.value !== 'f') s.g[i] = null; felderBauen(); rechnen(); };
        const z = neu('div', { className: 'etKante' }, neu('b', { textContent: `${i + 1} ${namen[i]?.name || ''}` }), kante(i, 'Länge', 'm', 1000, s.l, i), ...(s.art[i] === 'f' ? [kante(i, 'Neigung', '°', 1, s.g, i)] : []), lage);
        z.dataset.kantenr = i;
        return z;
      }), ...(mehr ? [neu('div', { className: 'keilRaster' }, feld(['b', 'Gesamtbreite', 'm', 1000], s), feld(['h', 'Gesamthöhe', 'm', 1000], s))] : [])];
  }
  function formSetzen(v) {
    merken(); pfad = null;
    if (v !== 'zeichnen') { // Größe mitnehmen, wenn die Zeichnung schon bemaßt ist
      if (w.skizze && !w.skizze.offen?.length) { const g = [0, 1].map(k => Math.round(Math.max(...w.punkte.map(q => q[k])))); w.b = g[0]; w.h = g[1]; }
      w.zeichnen = false; w.skizze = null; werkzeug = 'schieben'; if (v !== 'frei') w.punkte = STANDARD.punkte.map(p => [...p]);
      return;
    }
    let p = null;
    try { if (!einteilungFehlt(w).filter(f => /Breite|Höhe|Umriss/.test(f)).length) p = umriss(w); } catch { /* noch keine Form */ }
    w.zeichnen = true; w.form = 'frei'; w.skizze = p ? skizzeAusUmriss(p) : null; w.punkte = w.skizze ? loesen(w.skizze).punkte : []; werkzeug = w.skizze ? 'schieben' : 'umriss';
    detailsLeeren('k'); felderBauen(); rechnen();
  }
  // Ein Schritt zurück gilt für alles, was mit dem Stift gemacht wird
  function merken() { verlauf.push(JSON.stringify({ w, pfad, sicht })); if (verlauf.length > 50) verlauf.shift(); leiste(); }
  function zurueck() { const v = verlauf.pop(); if (!v) return; ({ w, pfad, sicht } = JSON.parse(v)); gewaehlt = null; einbau = null; koepfe(); if (!w.skizze && w.zeichnen) werkzeug = 'umriss'; felderBauen(); rechnen(); }
  function leiste() {
    const l = [...(w.zeichnen ? [['umriss', 'Umriss']] : []), ...ARTEN[w.art].zeichnen, ['schieben', 'Verschieben'], ['weg', 'Radieren']];
    if (!l.some(([k]) => k === werkzeug)) werkzeug = 'schieben';
    $('etMasse').classList.toggle('stift', werkzeug !== 'schieben'); // beim Zeichnen stehen die Maßfelder nicht im Weg, antippen geht trotzdem
    $('etWerkzeug').replaceChildren(...l.map(([k, name]) => { const b = neu('button', { type: 'button', textContent: name, className: k === werkzeug ? 'aktiv' : '', onclick: () => { werkzeug = k; leiste(); } }); b.dataset.et = k; return b; }),
      ...(pfad?.length > 2 ? [neu('button', { type: 'button', id: 'etSchliessen', textContent: 'Umriss schließen', onclick: () => { merken(); schliessen(); } })] : []),
      neu('button', { type: 'button', id: 'etZurueck', textContent: 'Zurück', disabled: !verlauf.length, onclick: zurueck }));
  }
  function schliessen() {
    const s = skizzeAus(pfad);
    if (!s) { toast('Daraus wird keine Fläche. Bitte noch einmal zeichnen.'); return; }
    w.skizze = s; w.punkte = s.p; pfad = null; werkzeug = 'schieben'; detailsLeeren('k'); sicht = null; felderBauen(); rechnen();
  }
  const ausmass = () => { const p = (plan ? w : vorab?.w) ? umriss(plan ? w : vorab.w) : w.punkte; return p.length ? p : null; };
  /** Strich auswerten, px in Bildpunkten */
  function strichFertig(px) {
    const mm = px.map(ortVon), je = 1 / sicht.f, nah = 26 * je;
    if (werkzeug === 'umriss') {
      if (w.skizze) { toast('Der Umriss ist fertig. Zum Ändern eine Kante wegradieren.'); return; }
      merken();
      const e = umrissStrich(pfad, mm, nah, je);
      if (e.text || !e.pfad) { verlauf.pop(); leiste(); if (e.text) toast(e.text); return; }
      pfad = e.pfad; if (e.zu) schliessen(); leiste();
      return;
    }
    const um = ausmass();
    if (!um) { toast('Bitte zuerst den Umriss zeichnen.'); return; }
    const o = oeffnungStrich(mm, um, nah);
    if (!o) return;
    merken();
    w.oeffnungen.push({ art: werkzeug, x: null, y: o.y === Math.min(...um.map(q => q[1])) ? 0 : null, b: null, h: null, sk: anteil(o, um), ...(werkzeug === 'kamin' ? { bleche: kaminNeu() } : {}) });
    einbau = w.oeffnungen.length - 1; werkzeug = 'schieben'; felderBauen(); rechnen();
  }
  // Gezeichnete Lage einer Öffnung als Anteil der Fläche, damit sie mit dem Umriss mitwächst
  const kasten = (um) => { const xs = um.map(q => q[0]), ys = um.map(q => q[1]), L = Math.min(...xs), U = Math.min(...ys); return { L, U, B: Math.max(...xs) - L, H: Math.max(...ys) - U }; };
  const anteil = (o, um) => { const k = kasten(um); return { x: (o.x - k.L) / k.B, y: (o.y - k.U) / k.H, b: o.b / k.B, h: o.h / k.H }; };
  function radieren(p) {
    const nr = oeffnungBei(p);
    if (nr != null) { merken(); w.oeffnungen.splice(nr, 1); einbau = null; detailsLeeren('o'); felderBauen(); rechnen(); return true; }
    const k = w.skizze ? randBei(p) : null;
    if (!k || k[0] !== 'k') { if (pfad && !w.skizze) { merken(); pfad.length > 2 ? pfad.pop() : pfad = null; leiste(); zeichnen(); return true; } return false; }
    merken(); pfad = kanteWeg(w.punkte, +k.slice(1)); w.skizze = null; w.punkte = []; plan = vorab = null; werkzeug = 'umriss'; detailsLeeren('k'); felderBauen(); rechnen();
    return true;
  }
  const lagen = () => Object.entries(LAGEN).filter(([k]) => ARTEN[w.art].lagen.includes(k) || k === w.lage);
  function windBauen() {
    // 6 Haften
    const ort = neu('input', { className: 'filter', value: w.ort || '', placeholder: 'z. B. Schwäbisch Gmünd', autocomplete: 'off' });
    ort.dataset.feld = 'ort';
    ort.oninput = () => { w.ort = ort.value.trim(); const z = windzoneVonOrt(w.ort); w.zone = z ? z.zone : null; zoneZeigen(z); rechnen(); };
    const max = FELDER.wind.map(f => feld(f, w, f[0] === 'haftMax' ? { placeholder: `${HAFT_MAX[w.art]}` } : {}));
    $('etWind').replaceChildren(neu('label', {}, 'Ort des Bauvorhabens', ort),
      auswahl('Windzone', 'zone', [['', 'wählen ...'], ...[1, 2, 3, 4].map(z => [z, 'Zone ' + z])], v => { w.zone = v ? +v : null; $('etOrt').textContent = v ? 'Windzone von Hand gewählt.' : ''; rechnen(); }),
      ...(w.neigung >= 75 ? [] : [auswahl('Dachform', 'dachform', [['sattel', 'Sattel- oder Walmdach'], ['pult', 'Pultdach']], v => { w.dachform = v; rechnen(); })]),
      auswahl('Untergrund', 'untergrund', [['holz', 'Vollholzschalung ab 24 mm'], ['osb', 'OSB (40 % weniger)']], v => { w.untergrund = v; rechnen(); }), ...max);
    zoneZeigen(windzoneVonOrt(w.ort));
  }
  function einbautenBauen() {
    // 2 Einbauten
    $('etEinbauten').replaceChildren(...w.oeffnungen.map((o, i) => {
      const art = neu('select', { className: 'filter' }); for (const [v, t] of Object.entries(EINBAUTEN).filter(([v]) => v === o.art || ARTEN[w.art].einbauten.includes(v))) art.append(new Option(`${t} ${i + 1}`, v));
      art.value = o.art; art.onchange = () => { o.art = art.value; felderBauen(); rechnen(); };
      const z = neu('div', { className: 'etEinbau' }, neu('div', { className: 'etZeile' }, art, neu('button', { type: 'button', className: 'warn', textContent: '×', title: 'Einbau entfernen', onclick: () => { w.oeffnungen.splice(i, 1); einbau = null; detailsLeeren('o'); felderBauen(); rechnen(); } })),
        neu('div', { className: 'keilRaster' }, ...[['x', 'ab links', 'm', 1000], ['y', 'ab unten', 'm', 1000], ['b', 'Breite', 'm', 1000], ['h', 'Höhe', 'm', 1000]].map(f => feld(f, o))), ...(o.art === 'kamin' && !fassade() ? [kaminFelder(o)] : []));
      z.dataset.einbau = i;
      return z;
    }), neu('button', { type: 'button', id: 'etEinbauDazu', className: 'klein', textContent: fassade() ? 'Fenster oder Tür dazu' : 'Einbau dazu', onclick: () => { w.oeffnungen.push(fassade() ? { art: 'fenster', x: null, y: null, b: null, h: null } : { art: 'kamin', x: null, y: null, b: null, h: null, bleche: kaminNeu() }); einbau = w.oeffnungen.length - 1; felderBauen(); rechnen(); $('etEinbauten').querySelector('[data-einbau]:last-of-type input')?.focus(); } }));
  }
  // Vorgeschlagene Abstände zum Querfalz hängen an Neigung, Überlappung und Keil
  function vorschlaege() {
    w.oeffnungen.forEach((o, i) => { for (const f of ['vorne', 'nacken']) { const e = $('etEinbauten').querySelector(`[data-einbau="${i}"] [data-feld=${f}]`); if (e) e.placeholder = vorschlag(o.bleche, f); } });
  }
  const vorschlag = (k, f) => String(kaminVoll({ ...k, [f]: null }, w.neigung ?? 15)[f]);
  function zoneZeigen(z) {
    const s = $('etWind').querySelector('[data-feld=zone]'); s.value = w.zone ?? '';
    $('etOrt').textContent = !w.ort ? '' : !z ? 'Ort nicht gefunden. Die Liste kennt die Gemeinden in Baden-Württemberg, Ortsteile bitte mit Gemeinde eintragen. Sonst die Zone von Hand wählen.'
      : `${z.name}: Windzone ${z.zone} nach amtlicher Liste.${z.mehrdeutig ? ' Den Namen gibt es in zwei Zonen, angesetzt ist die höhere.' : ''}${w.zone !== z.zone ? ` Gewählt ist Zone ${w.zone ?? '?'}.` : ''}`;
  }
  // Anschlussbleche am Kamin: jedes Maß wird je Kamin abgefragt, nur Radius, Wasserfalz und Falzmaße sind vorausgefüllt
  function kaminFelder(o) {
    const k = o.bleche = { ...KAMIN_STANDARD, ...o.bleche }, s = neu('select', { className: 'filter' });
    s.dataset.feld = 'hinten';
    for (const [v, t] of Object.entries(HINTEN)) s.append(new Option(t, v));
    s.value = k.hinten; s.onchange = () => { k.hinten = s.value; felderBauen(); rechnen(); };
    const z = neu('div', { className: 'etKamin' }, neu('label', {}, 'Anschlussbleche', s));
    if (k.hinten === 'ohne') return z;
    z.append(neu('div', { className: 'keilRaster' }, ...kaminMasse(k, w.neigung ?? 15).map(([f, name]) => feld([f, name, 'mm', 1], k, f === 'vorne' || f === 'nacken' ? { placeholder: vorschlag(k, f) } : {}))));
    if (w.neigung != null) z.append(neu('p', { className: 'hinweis', textContent: `Querfalz über und unter dem Kamin bei ${text(w.neigung)}°: ${QUERFALZ[querfalz(w.neigung)]}.` }));
    return z;
  }
  const eckFeld = (p, i, name) => { const f = neu('input', { className: 'filter', inputMode: 'decimal', autocomplete: 'off', value: text(p[i] / 1000), title: name }); f.oninput = () => { const v = lesen(f.value); if (v != null) { p[i] = v * 1000; rechnen(); } }; return f; };
  function eckeDazu() { // in der Mitte des gewählten oder längsten Randes
    const n = w.punkte.length, l = (i) => Math.hypot(w.punkte[(i + 1) % n][0] - w.punkte[i][0], w.punkte[(i + 1) % n][1] - w.punkte[i][1]);
    const i = /^k\d+$/.test(gewaehlt || '') && +gewaehlt.slice(1) < n ? +gewaehlt.slice(1) : w.punkte.reduce((a, _, k) => (l(k) > l(a) ? k : a), 0);
    const p = w.punkte[i], q = w.punkte[(i + 1) % n];
    w.punkte.splice(i + 1, 0, [Math.round((p[0] + q[0]) / 2), Math.round((p[1] + q[1]) / 2)]);
    detailsLeeren('k'); felderBauen(); rechnen();
  }
  function detailsLeeren(art) { for (const von of [w.details, w.eigen || {}]) for (const k of Object.keys(von)) if (k[0] === art) delete von[k]; gewaehlt = null; }

  function raenderBauen() {
    let liste = [];
    try { if (!einteilungFehlt(w).length) liste = raender(w); } catch { /* Umriss noch unvollständig */ }
    for (const k of Object.keys(w.details)) { const r = liste.find(x => x.key === k); if (liste.length && (!r || !detailsFuer(r, w).includes(w.details[k]))) delete w.details[k]; }
    $('etRaender').replaceChildren(...(fassade() && !w.auto ? [] : liste.filter(r => !(fassade() && r.oeffnung)).map(r => {
      const wahl = detailsFuer(r, w), l = `${r.name} ${meter(Math.hypot(r.q[0] - r.p[0], r.q[1] - r.p[1]))} m`;
      const z = neu('div', { className: 'etRand' + (r.key === gewaehlt ? ' aktiv' : ''), onclick: () => { if (gewaehlt !== r.key) { gewaehlt = r.key; raenderBauen(); zeichnen(); } } }, neu('span', { textContent: l }));
      z.dataset.rand = r.key;
      if (wahl.length) {
        const s = neu('select', { className: 'filter' }); s.append(new Option('ohne Detail', '')); for (const f of wahl) s.append(new Option(detailName(f), f));
        s.value = w.details[r.key] || ''; s.onclick = (e) => e.stopPropagation();
        s.onchange = () => { gewaehlt = r.key; (w.eigen ||= {})[r.key] = 1; if (s.value) w.details[r.key] = s.value; else delete w.details[r.key]; rechnen(); };
        z.append(s);
      } else z.append(neu('small', { textContent: 'kein Detail hinterlegt' }));
      return z;
    })));
    schabloneZeigen();
  }
  function schabloneZeigen() {
    const form = w.details[gewaehlt], c = $('etSchablone'), info = $('etSchabloneInfo');
    c.hidden = !form; info.textContent = '';
    if (!form) return;
    const rand = raender(w).find(x => x.key === gewaehlt);
    if (FASSADE[form]) { profilZeigen(FASSADE[form], rand); return; }
    try {
      const v = detailWerte(form, w.neigung, rand), d = falzvorlage(v), b = 340, f = b / (d.rahmen.maxX - d.rahmen.minX), h = Math.round((d.rahmen.maxY - d.rahmen.minY) * f);
      c.width = b * 2; c.height = h * 2; c.style.width = b + 'px';
      const k = c.getContext('2d'); k.setTransform(2, 0, 0, 2, 0, 0); k.translate(b / 2, h / 2); verwahrungZeichnen(k, d, f, 0.2);
      info.textContent = `${FALZE[form].name}${form === 'traufe' ? '' : `, ${text(w.neigung)}° übernommen, Aufkantung ${v.auf} mm`}. Schablone 1:1 entsteht beim Speichern.`;
    } catch (e) { c.hidden = true; info.textContent = e.message; }
  }

  /** Kantprofile eines Fassadendetails mit Schenkelmaßen, Abwicklung und Länge stehen nachher in der Kantliste */
  function profilZeigen(d, rand) {
    const c = $('etSchablone'), info = $('etSchabloneInfo'), fehlt = (d.braucht || []).filter(b => !(b === 'gaubendach' && rand.art !== 'oben') && !Number.isFinite(w[b]));
    const teile = fehlt.length ? [] : d.teile(w, rand), zuschnitt = (t) => t.schenkel.reduce((s, [l]) => s + l, 0);
    info.textContent = [fehlt.length ? `Es fehlt noch: ${fehlt.map(b => ANGABEN[b]).join(', ')}.` : teile.map(t => `${t.name}, Zuschnitt ${zuschnitt(t)}`).join('. ') + (teile.length ? '. Kommt in die Kantliste.' : ''), d.info].filter(Boolean).join(' ');
    c.hidden = !teile.length;
    if (!teile.length) return;
    const b = 340, h = 190, je = b / teile.length, k = c.getContext('2d');
    c.width = b * 2; c.height = h * 2; c.style.width = b + 'px'; k.setTransform(2, 0, 0, 2, 0, 0); k.lineJoin = 'round'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.font = '12px sans-serif';
    teile.forEach((t, n) => {
      const z = schenkelZuZug([0, 0], t.schenkel.map(([l, g, u], i) => ({ laenge: l, umschlag: !!u, seite: g < 0 ? -1 : 1, spalt: 5, ...(i ? { winkel: u ? 0 : 180 - Math.abs(g) } : { richtung: t.richtung }) })), 5);
      const xs = z.punkte.map(p => p[0]), ys = z.punkte.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), B = Math.max(...xs) - x0, H = Math.max(...ys) - y0, f = Math.min((je - 70) / (B || 1), (h - 50) / (H || 1), 2.2), M = [(x0 + B / 2), (y0 + H / 2)];
      const X = (p) => [n * je + je / 2 + (p[0] - M[0]) * f, h / 2 + (p[1] - M[1]) * f];
      k.strokeStyle = '#1f3a5f'; k.lineWidth = 2.5; k.beginPath(); z.punkte.forEach((p, i) => (i ? k.lineTo(...X(p)) : k.moveTo(...X(p)))); k.stroke();
      k.fillStyle = '#2e7d32'; const belegt = []; let i = 0;
      z.punkte.slice(1).forEach((q, m) => { if (z.ohneMass.includes(m)) return; const p = z.punkte[m], a = X(p), e = X(q), l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1; let w0 = [(a[0] + e[0]) / 2, (a[1] + e[1]) / 2], nn = [(e[1] - a[1]) / l, -(e[0] - a[0]) / l], best = null;
        for (const s of [1, -1]) for (const d0 of [13, 24, 35]) { const o = [w0[0] + nn[0] * s * d0, w0[1] + nn[1] * s * d0]; const eng = Math.min(99, ...belegt.map(v => Math.hypot(v[0] - o[0], (v[1] - o[1]) * 1.6)), ...z.punkte.slice(1).map((v, j) => { const c0 = X(z.punkte[j]), c1 = X(v), L2 = (c1[0] - c0[0]) ** 2 + (c1[1] - c0[1]) ** 2 || 1, t0 = Math.max(0, Math.min(1, ((o[0] - c0[0]) * (c1[0] - c0[0]) + (o[1] - c0[1]) * (c1[1] - c0[1])) / L2)); return Math.hypot(c0[0] + t0 * (c1[0] - c0[0]) - o[0], c0[1] + t0 * (c1[1] - c0[1]) - o[1]) * 1.9; })); const note = Math.min(eng, 22) - d0 * 0.2; if (!best || note > best.note) best = { note, o }; }
        belegt.push(best.o); k.fillText(String(t.schenkel[i++][0]), ...best.o); });
    });
  }

  function rechnen() {
    plan = null; vorab = null; loesung = null;
    if (w.skizze) { loesung = loesen(w.skizze); w.punkte = loesung.punkte; w.skizze.offen = loesung.offen; }
    try { if (!w.zeichnen || w.skizze) if (w.zeichnen || !einteilungFehlt(w).length) detailsVorschlagen(w); } catch { /* Umriss noch unvollständig */ }
    const fehlt = einteilungFehlt(w), h = $('etHinweise');
    let grund = !fehlt.length ? '' : w.zeichnen && !w.skizze ? `Zuerst ${ANSICHTEN[w.ansicht][2]} zeichnen.` : 'Es fehlt noch: ' + fehlt.join(', ') + '.', hart = false;
    if (loesung?.offen.some(i => w.skizze.art[i] === 'f')) grund += ' An schrägen Kanten reicht die Länge, die Neigung oder die Gesamthöhe.';
    if (loesung?.streit.length) { grund = `Diese Maße passen nicht zusammen: ${loesung.streit.join(', ')}.`; hart = true; }
    const falsch = !grund && istFassade(w) !== fassade(); // Neigung passt nicht zum Template
    if (falsch) { grund = fassade() ? `Unter ${EBEN_AB}° ist es ein Dach.` : `Ab ${EBEN_AB}° ist es eine Fassade.`; hart = true; }
    if (!grund) try { plan = einteilungsplan(w); } catch (e) { grund = e.message; hart = true; }
    if (!plan) vorab = vorlaeufig();
    $('etOk').disabled = !plan;
    $('etArt').textContent = ARTEN[w.art].falz;
    const zeile = (t, art) => neu('p', { textContent: t, className: 'et-' + art });
    if (!plan) { h.replaceChildren(zeile(grund, hart ? 'warnung' : 'hinweis')); $('etVergleich').replaceChildren(); $('etVorschlag').hidden = true;
      if (falsch) h.append(neu('button', { type: 'button', id: 'etWechsel', textContent: fassade() ? 'Als Dachfläche weiter' : 'Als Fassade weiter', onclick: () => { artSetzen(fassade() ? 'dach' : 'fassade'); felderBauen(); rechnen(); } })); }
    else {
      const e = plan.ergebnis, hf = plan.haften;
      h.replaceChildren(zeile(`${e.scharen.length} Scharen, ${(e.flaeche / 1e6).toFixed(1).replace('.', ',')} m², Verschnitt ${(e.verschnitt * 100).toFixed(1).replace('.', ',')} %` + e.bedarf.map(b => `, Band ${b.band}: ${(b.laenge / 1000).toFixed(1).replace('.', ',')} m`).join(''), 'gut'),
        ...e.hinweise.map(x => zeile(x.text, x.art)), ...randHinweise(), ...(hf.punkte ? [zeile(`Haften: ${hf.fest} fest, ${hf.schiebe} Schiebehaften, höchstens ${hf.max} mm Abstand.`, 'gut'), ...hf.hinweise.map(t => zeile(t, 'warnung'))] : [zeile(hf.fehler || `Für die Haften fehlt noch: ${hf.fehlt.join(', ')}.`, hf.fehler ? 'warnung' : 'hinweis')]));
      h.append(...plan.kamine.flatMap(k => (k.ergebnis ? [zeile(`Kamin ${k.nr}: ${k.ergebnis.bleche.length} Anschlussbleche, ${HINTEN[k.ergebnis.werte.hinten].toLowerCase().replace('gefällekeil', 'Gefällekeil').replace('seiten', 'Seiten')}.`, 'gut'), ...k.ergebnis.hinweise.map(t => zeile(`Kamin ${k.nr}: ${t}`, 'hinweis'))]
        : [zeile(`Kamin ${k.nr}, Anschlussbleche: ${k.fehler || `Es fehlt noch: ${k.fehlt.join(', ')}.`}`, k.fehler ? 'warnung' : 'hinweis')])));
      const v = vergleich(w).slice(0, 6);
      $('etVorschlag').hidden = false;
      $('etVergleich').replaceChildren(...v.map(x => {
        const b = neu('button', { type: 'button', onclick: () => { w.band = x.band; w.lage = x.lage; felderBauen(); rechnen(); } },
          neu('b', { textContent: `Band ${x.band}` }), neu('span', { textContent: LAGEN[x.lage].split(',')[0] }), neu('small', { textContent: `${x.scharen} Scharen, Rand ${Math.round(x.rand)} mm, Verschnitt ${(x.verschnitt * 100).toFixed(1).replace('.', ',')} %${x.warn ? `, ${x.warn} ${x.warn === 1 ? 'Warnung' : 'Warnungen'}` : ''}` }));
        b.classList.toggle('aktiv', x.band === w.band && x.lage === w.lage);
        return b;
      }));
    }
    raenderBauen();
    zeichnen();
    std.pruefen();
  }

  function randHinweise() {
    const z = (t, art = 'hinweis') => neu('p', { textContent: t, className: 'et-' + art }), aus = [];
    if (loesung?.abweichung > 1) aus.push(z(`Die Maße passen um bis zu ${Math.ceil(loesung.abweichung)} mm nicht zusammen, die App hat gemittelt.`));
    if (!w.auto) return aus;
    const l = raender(w).filter(r => !(fassade() && r.oeffnung)), ohne = l.filter(r => !w.details[r.key] && !w.eigen?.[r.key]), vor = l.filter(r => w.details[r.key] && !w.eigen?.[r.key]), fehlt = fassade() ? detailAngaben(w, l).filter(b => !Number.isFinite(w[b])) : [];
    if (vor.length) aus.push(z(`Details vorgeschlagen, bitte prüfen: ${[...new Set(vor.map(r => randName(r, w.details[r.key])))].join('; ')}. Rand antippen zum Ändern.`));
    if (ohne.length) aus.push(z(`Ohne Detail: ${ohne.map(r => r.name + (r.oeffnung ? '' : ` (Kante ${+r.key.slice(1) + 1})`)).join(', ')}.`));
    if (fehlt.length) aus.push(z(`Für die Kantteile fehlt noch: ${fehlt.map(b => ANGABEN[b]).join(', ')}.`));
    return aus;
  }

  function artSetzen(art) {
    w.art = art; if (ANSICHTEN[w.ansicht]?.[1] !== art) w.ansicht = art; w.laibung = art === 'fassade';
    if (!ARTEN[art].lagen.includes(w.lage)) w.lage = ARTEN[art].lagen[0];
    if (art === 'dach') for (const o of w.oeffnungen) if (o.art === 'kamin') o.bleche ||= kaminNeu();
    w.details = {}; w.eigen = {}; gewaehlt = null; koepfe();
  }
  function koepfe() {
    $('etTitel').textContent = ARTEN[w.art].titel; $('etEinbautenTitel').textContent = ARTEN[w.art].name;
    $('etRaenderTeil').hidden = fassade() && !w.auto; // ältere Fassaden haben keine Details
  }
  /** v82: Plan ab der ersten Breite. Fehlende Maße sind angenommen und stehen im Plan als "?", Einbauten ohne alle Maße gestrichelt. */
  function vorlaeufig() {
    if (w.zeichnen && !w.skizze) return null;
    const v = JSON.parse(JSON.stringify(w));
    if (!(istFassade(v) === fassade() && v.neigung >= 3 && v.neigung <= 90)) v.neigung = fassade() ? 90 : 30;
    if (v.form !== 'frei') {
      if (!pos(v.b) && !pos(v.h) && !pos(v.oben)) return null;
      if (!pos(v.b)) v.b = pos(v.oben) ? v.oben * 1.6 : v.h * 1.6;
      if (!pos(v.h)) v.h = v.b * 0.6;
      if (v.form === 'trapez' && !pos(v.oben)) v.oben = v.b * 0.6;
    }
    if (!pos(v.band)) v.band = STANDARD.band;
    if (v.lage === 'linie' && !Number.isFinite(v.linie)) v.lage = ARTEN[w.art].lagen[0];
    const xs = umriss(v).map(p => p[0]), ys = umriss(v).map(p => p[1]), L = Math.min(...xs), B = Math.max(...xs) - L, U = Math.min(...ys), H = Math.max(...ys) - U, offen = [];
    v.oeffnungen = v.oeffnungen.map((o, i) => ({ ...o, nr: i + 1 })).filter(o => {
      if ([o.x, o.y].every(Number.isFinite) && pos(o.b) && pos(o.h)) return true;
      const k = o.sk, b = pos(o.b) ? o.b : k ? k.b * B : Math.min(OFFEN[o.art][0], B * 0.4), h = pos(o.h) ? o.h : k ? k.h * H : Math.min(OFFEN[o.art][1], H * 0.5);
      offen.push({ ...o, b, h, x: Number.isFinite(o.x) ? o.x : k ? L + k.x * B : L + (B - b) / 2, y: Number.isFinite(o.y) ? o.y : k ? U + k.y * H : o.art === 'tuer' ? U : U + (H - h) / 2 });
      return false;
    });
    let p = null;
    // Ohne ein einziges Maß hat die Zeichnung noch keine Größe, dann gibt es nur den Umriss
    if (v.skizze) v.skizze.offen = [];
    if (!v.skizze || (loesung.bemasst && !loesung.streit.length)) try { p = einteilungsplan(v); } catch { /* Form geht nicht auf: nur den Umriss zeigen */ }
    return { w: v, plan: p, offen, umriss: umriss(v) };
  }

  function zeichnen() {
    const r = bild.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (!r.width) return;
    bild.width = Math.round(r.width * dpr); bild.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, r.width, r.height);
    const bild_ = plan || vorab?.plan;
    let rahmen = bild_?.rahmen, pts = null;
    if (!bild_) pts = w.zeichnen ? (w.skizze ? w.punkte : null) : w.form === 'frei' ? w.punkte : vorab?.umriss;
    if (pts) { const k = kasten(pts), d = w.zeichnen ? Math.max(k.B, k.H) * 0.12 : 500; rahmen = { minX: k.L - d, maxX: k.L + k.B + d, minY: k.U - d, maxY: k.U + k.H + d }; }
    if (!rahmen && w.zeichnen) { freiZeichnen(r); return; }
    if (!rahmen) { sicht = null; chipsZeigen(); ctx.fillStyle = '#6b7380'; ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Hier wächst der Plan mit, sobald die erste Breite steht.', r.width / 2, r.height / 2); return; }
    if (!(zug || strich) || !sicht) sicht = { f: Math.min((r.width - 24) / (rahmen.maxX - rahmen.minX), (r.height - 24) / (rahmen.maxY - rahmen.minY)), mx: (rahmen.minX + rahmen.maxX) / 2, my: (rahmen.minY + rahmen.maxY) / 2, b: r.width, h: r.height };
    const X = (p) => [sicht.b / 2 + (p[0] - sicht.mx) * sicht.f, sicht.h / 2 - (p[1] - sicht.my) * sicht.f];
    if (bild_) {
      // Gesamtmaße stehen als Feld im Plan; die Textzeilen unten gelten erst, wenn alle Maße da sind
      const ohne = (e) => e.kette || (w.skizze && (e.rand || e.gesamt)) || (e.gesamt && w.form !== 'frei' && (e.gesamt === 'hoehe' || gesamtB())) || (!plan && e.links);
      ctx.save(); ctx.translate(...X([(rahmen.minX + rahmen.maxX) / 2, (rahmen.minY + rahmen.maxY) / 2])); verwahrungZeichnen(ctx, { ...bild_, elemente: bild_.elemente.filter(e => !ohne(e)) }, sicht.f, 0.35); ctx.restore();
      ctx.lineCap = 'round';
      for (const k of plan || w.skizze ? raender(w) : []) {
        if (!w.details[k.key] && k.key !== gewaehlt) continue;
        ctx.strokeStyle = k.key === gewaehlt ? '#2f6fb3' : '#2e7d32'; ctx.lineWidth = k.key === gewaehlt ? 7 : 4; ctx.beginPath(); ctx.moveTo(...X(k.p)); ctx.lineTo(...X(k.q)); ctx.stroke();
      }
    } else { ctx.strokeStyle = '#111111'; ctx.lineWidth = 2.5; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(...X(p)) : ctx.moveTo(...X(p)))); ctx.closePath(); ctx.stroke(); }
    for (const o of vorab?.offen || []) {
      const [x, y] = X([o.x, o.y + o.h]), b = o.b * sicht.f, h = o.h * sicht.f;
      ctx.setLineDash([8, 6]); ctx.strokeStyle = '#2f6fb3'; ctx.lineWidth = 2.5; ctx.fillStyle = '#ffffffcc'; ctx.fillRect(x, y, b, h); ctx.strokeRect(x, y, b, h); ctx.setLineDash([]);
      ctx.fillStyle = '#2f6fb3'; ctx.font = `${Math.min(15, b / 6)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(`${EINBAUTEN[o.art]} ${o.nr}`, x + b / 2, y + h / 2);
    }
    if (w.skizze && !bild_ && gewaehlt?.[0] === 'k') { const k = raender(w).find(q => q.key === gewaehlt); if (k) { ctx.strokeStyle = '#2f6fb3'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(...X(k.p)); ctx.lineTo(...X(k.q)); ctx.stroke(); } }
    chipsZeigen(X, bild_);
    if (strich) strichZeigen();
    if (w.skizze) { if (werkzeug === 'schieben') w.punkte.forEach(p => { const [x, y] = X(p); ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#2f6fb3'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill(); ctx.stroke(); }); }
    else if (w.form === 'frei') w.punkte.forEach((p, i) => { const [x, y] = X(p); ctx.fillStyle = '#2f6fb3'; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), x, y); });
  }
  function strichZeigen() {
    ctx.strokeStyle = werkzeug === 'weg' ? '#b3261e' : werkzeug === 'umriss' ? '#111111' : '#2f6fb3'; ctx.lineWidth = 3; ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath(); strich.px.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.stroke();
  }
  /** Leeres Zeichenfeld oder noch offener Umriss. 1 Bildpunkt = 10 mm, bis das erste Maß steht */
  function freiZeichnen(r) {
    chipsZeigen();
    if (!sicht) sicht = { f: 0.1, mx: 0, my: 0 };
    sicht.b = r.width; sicht.h = r.height;
    const X = (p) => [sicht.b / 2 + (p[0] - sicht.mx) * sicht.f, sicht.h / 2 - (p[1] - sicht.my) * sicht.f];
    if (pfad) {
      ctx.strokeStyle = '#111111'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.beginPath(); pfad.forEach((p, i) => (i ? ctx.lineTo(...X(p)) : ctx.moveTo(...X(p)))); ctx.stroke();
      for (const p of [pfad[0], pfad[pfad.length - 1]]) { const [x, y] = X(p); ctx.fillStyle = '#d97706'; ctx.beginPath(); ctx.arc(x, y, 8, 0, 7); ctx.fill(); }
    } else if (!strich) { ctx.fillStyle = '#6b7380'; ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(`Hier ${ANSICHTEN[w.ansicht][2]} zeichnen.`, r.width / 2, r.height / 2); }
    if (strich) strichZeigen();
  }
  // Steht am unteren Gesamtmaß die Breite aus dem Feld? (nicht, wenn das Trapez oben übersteht)
  const gesamtB = () => { const v = plan ? w : vorab?.w, xs = v ? umriss(v).map(p => p[0]) : []; return !!v && Math.min(...xs) === 0 && Math.max(...xs) === v.b; };
  /** v82 (Stefan, 27.12.2026): Maße im Plan antippen und ändern. Jedes ist ein Eingabefeld in Metern über dem Plan. */
  function chipsZeigen(X = null, p = null) {
    const soll = new Map(), v = plan ? w : vorab?.w, D = 1000;
    if (X && v) {
      const o0 = p?.massLage, dazu = (key, von, k, name, wo, linie, tiefer = 0) => soll.set(key, { von, k, name, wo: [X(wo)[0], X(wo)[1] + tiefer], linie: linie?.map(X) });
      if (w.form !== 'frei') {
        dazu('b', w, 'b', w.form === 'rechteck' ? 'Breite' : 'Breite unten', [v.b * 0.72, gesamtB() && o0 ? o0.unten : 0], null, 8);
        dazu('h', w, 'h', 'Höhe in der Fläche', [o0 ? o0.links : 0, v.h * 0.8]);
        if (w.form === 'trapez') { dazu('oben', w, 'oben', 'Breite oben', [(v.versatz || 0) + v.oben / 2, v.h]); dazu('versatz', w, 'versatz', 'Obere linke Ecke ab links', [(v.versatz || 0) / 2, v.h], v.versatz ? [[0, v.h], [v.versatz, v.h]] : null); }
        if (w.form === 'dreieck') dazu('spitze', w, 'spitze', 'Spitze ab links (leer = Mitte)', [(v.spitze ?? v.b / 2) / 2, v.h], [[0, v.h], [v.spitze ?? v.b / 2, v.h]]);
      }
      if (w.skizze) { // v88: jede Kante hat ein Feld, graue Zahlen sind gerechnet
        const s = w.skizze, P = w.punkte, n = P.length, ab = 26 / sicht.f;
        P.forEach((a, i) => { const q = P[(i + 1) % n], l = Math.hypot(q[0] - a[0], q[1] - a[1]), nn = [(q[1] - a[1]) / l, -(q[0] - a[0]) / l];
          soll.set('k' + i, { von: s.l, k: i, name: `Kante ${i + 1}, Länge`, wo: X([(a[0] + q[0]) / 2 + nn[0] * ab * 1.5, (a[1] + q[1]) / 2 + nn[1] * ab]), offen: s.offen.includes(i), gerechnet: l / D, kante: i }); });
        if (s.art.includes('f') || n > 4) { const k = kasten(P); soll.set('sh', { von: s, k: 'h', name: 'Gesamthöhe', wo: X([k.L, k.U + k.H]), offen: false, gerechnet: k.H / D, gesamt: 'H' }); soll.set('sb', { von: s, k: 'b', name: 'Gesamtbreite', wo: [X([k.L + k.B, k.U])[0], X([k.L + k.B, k.U])[1] + 34], offen: false, gerechnet: k.B / D, gesamt: 'B' }); }
        if (s.offen.length || !loesung.bemasst) for (const k of ['sh', 'sb']) if (soll.has(k)) soll.get(k).gerechnet = null;
      }
      w.oeffnungen.forEach((o, i) => { // beim gewählten Einbau und solange etwas fehlt
        const offen = vorab?.offen.find(q => q.nr === i + 1), q = offen || o, name = `${EINBAUTEN[o.art]} ${i + 1}, `;
        if (!offen && i !== einbau) return;
        dazu(i + 'b', o, 'b', name + 'Breite', [q.x + q.b / 2, q.y + q.h]); dazu(i + 'h', o, 'h', name + 'Höhe', [q.x + q.b, q.y + q.h / 2]);
        dazu(i + 'x', o, 'x', name + 'ab links', [q.x / 2, q.y + q.h / 2], [[0, q.y + q.h / 2], [q.x, q.y + q.h / 2]]); dazu(i + 'y', o, 'y', name + 'ab unten', [q.x + q.b / 2, q.y / 2], [[q.x + q.b / 2, 0], [q.x + q.b / 2, q.y]]);
      });
    }
    const feld0 = $('etMasse'), belegt = [], BR = 70, HO = 34;
    for (const [key, c] of chips) if (!soll.has(key)) { c.remove(); chips.delete(key); }
    for (const [key, m] of soll) {
      let c = chips.get(key);
      if (!c) {
        c = neu('input', { className: 'etMass', inputMode: 'decimal', autocomplete: 'off', placeholder: '?' });
        c.dataset.mass = key; chips.set(key, c); feld0.append(c);
        c.addEventListener('focus', () => { c.select(); if (/^\d/.test(key) && +key.slice(0, -1) !== einbau) { einbau = +key.slice(0, -1); zeichnen(); } if (/^k\d/.test(key) && gewaehlt !== key) { gewaehlt = key; zeichnen(); } });
        c.addEventListener('blur', () => abgleichen());
        c.addEventListener('input', () => { const z = c.ziel; z.von[z.k] = c.value.trim() ? (lesen(c.value) ?? NaN) * D : null; geaendert(); });
        c.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); c.blur(); } });
      }
      c.ziel = m; c.hidden = !!strich; c.placeholder = m.offen === false && m.gerechnet != null ? text(Math.round(m.gerechnet * 1000) / 1000) : m.gesamt ? m.gesamt : '?'; c.classList.toggle('gerechnet', m.offen === false); c.title = m.name + ' in m'; c.setAttribute('aria-label', c.title);
      if (c !== document.activeElement) c.value = Number.isNaN(m.von[m.k]) ? '' : text(m.von[m.k] == null ? null : m.von[m.k] / D);
      if (m.linie) { ctx.strokeStyle = '#2f6fb3'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(...m.linie[0]); ctx.lineTo(...m.linie[1]); ctx.stroke(); }
      // Felder bleiben im Bild und liegen nicht übereinander
      const eng = (a, von, bis) => Math.max(von, Math.min(bis, a));
      let x = eng(m.wo[0], BR / 2 + 2, sicht.b - BR / 2 - 2), y = eng(m.wo[1], HO / 2 + 2, sicht.h - HO / 2 - 2);
      const frei = (a, b) => !belegt.some(q => Math.abs(q[0] - a) < BR + 2 && Math.abs(q[1] - b) < HO + 2);
      if (!frei(x, y)) {
        const wahl = [];
        for (const r of [1, 2, 3, 4]) for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) wahl.push([eng(x + dx * r * (BR + 4) / 2, BR / 2 + 2, sicht.b - BR / 2 - 2), eng(y + dy * r * (HO + 4) / 2, HO / 2 + 2, sicht.h - HO / 2 - 2)]);
        [x, y] = wahl.filter(q => frei(...q)).sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y))[0] || [x, y];
      }
      belegt.push([x, y]);
      c.style.left = `${x - BR / 2}px`; c.style.top = `${y - HO / 2}px`;
      c.classList.toggle('fehlt', !Number.isFinite(m.von[m.k]) && m.k !== 'spitze' && m.offen !== false); c.classList.toggle('aktiv', m.kante != null && gewaehlt === 'k' + m.kante);
    }
  }
  // Antippen, Ziehen und Zeichnen im Plan
  const punkt = (e) => { const r = bild.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const ortVon = (q) => [(q[0] - sicht.b / 2) / sicht.f + sicht.mx, (sicht.h / 2 - q[1]) / sicht.f + sicht.my];
  function oeffnungBei(p) {
    const t = (vorab?.offen || []).concat((plan ? w : vorab?.w)?.oeffnungen || []).find(o => p[0] > o.x && p[0] < o.x + o.b && p[1] > o.y && p[1] < o.y + o.h);
    return t ? (t.nr ?? w.oeffnungen.indexOf(t) + 1) - 1 : null;
  }
  function randBei(p) {
    const strecke = ({ p: a, q: b }) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
    const k = raender(w).filter(r => ![...r.p, ...r.q].some(v => !Number.isFinite(v))).map(r => [strecke(r), r.key]).sort((a, b) => a[0] - b[0])[0];
    return k && k[0] < 22 / sicht.f ? k[1] : null;
  }
  function antippen(p) {
    const nr = oeffnungBei(p);
    if (nr !== einbau) { einbau = nr; zeichnen(); }
    if (nr != null) $('etEinbauten').querySelector(`[data-einbau="${nr}"]`)?.scrollIntoView({ block: 'nearest' });
    if (!(plan || w.skizze) || (nr != null && fassade())) return;
    gewaehlt = randBei(p);
    if (plan) raenderBauen();
    zeichnen();
    if (w.skizze) { for (const z of $('etEcken').querySelectorAll('[data-kantenr]')) z.classList.toggle('aktiv', 'k' + z.dataset.kantenr === gewaehlt); if (gewaehlt?.[0] === 'k' && !plan) { $('etEcken').querySelector('.etKante.aktiv')?.scrollIntoView({ block: 'nearest' }); return; } }
    if (gewaehlt && nr == null) { $('etRaenderTeil').open = true; $('etRaender').querySelector('.aktiv')?.scrollIntoView({ block: 'center' }); }
  }
  // Ecke der Zeichnung verschieben: waagrechte und senkrechte Nachbarn gehen mit, eingetragene Maße gelten weiter
  function eckeZiehen(i, p) {
    const s = w.skizze, n = s.p.length, v = (i + n - 1) % n, j = (i + 1) % n;
    s.p = loesen(s).punkte; s.p[i] = [...p];
    for (const [k, art] of [[v, s.art[v]], [j, s.art[i]]]) { if (art === 'w') s.p[k][1] = p[1]; if (art === 's') s.p[k][0] = p[0]; }
  }
  bild.addEventListener('pointerdown', (e) => {
    if (!sicht || strich || zug || (e.pointerType === 'mouse' && e.button)) return;
    const q = punkt(e), p = ortVon(q), nah = 22 / sicht.f;
    if (document.activeElement?.classList.contains('etMass') || document.activeElement?.closest?.('.etAngaben')) document.activeElement.blur();
    const fangen = () => { try { bild.setPointerCapture(e.pointerId); } catch { /* Zeiger schon weg */ } };
    if (werkzeug !== 'schieben') { strich = { id: e.pointerId, px: [q] }; fangen(); e.preventDefault(); return; }
    if (w.form === 'frei') { const i = w.punkte.findIndex(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < nah); if (i >= 0) { zug = { i, ab: q }; fangen(); return; } }
    const nr = oeffnungBei(p);
    if (nr != null) { const o = w.oeffnungen[nr], jetzt = vorab?.offen.find(x => x.nr === nr + 1) || o; zug = { nr, ab: q, x: jetzt.x, y: jetzt.y, b: jetzt.b, h: jetzt.h }; fangen(); return; }
    zug = { ab: q }; fangen();
  });
  bild.addEventListener('pointermove', (e) => {
    if (strich?.id === e.pointerId) { for (const c of e.getCoalescedEvents?.() || []) strich.px.push(punkt(c)); strich.px.push(punkt(e)); zeichnen(); return; }
    if (!zug) return;
    const q = punkt(e);
    if (!zug.los) { if (Math.hypot(q[0] - zug.ab[0], q[1] - zug.ab[1]) < 8) return; zug.los = true; if (zug.i != null || zug.nr != null) merken(); }
    const fang = (v) => Math.round(v / FANG) * FANG;
    if (zug.i != null) { const p = ortVon(q).map(fang); if (w.skizze) eckeZiehen(zug.i, p); else w.punkte[zug.i] = p; rechnen(); }
    else if (zug.nr != null) {
      const o = w.oeffnungen[zug.nr], a = ortVon(zug.ab), p = ortVon(q), um = ausmass(), k = kasten(um), eng = (v, von, bis) => Math.max(von, Math.min(Math.max(von, bis), v));
      const x = eng(fang(zug.x + p[0] - a[0]), k.L, k.L + k.B - zug.b), y = eng(fang(zug.y + p[1] - a[1]), k.U, k.U + k.H - zug.h);
      if (Number.isFinite(o.x)) o.x = x; if (Number.isFinite(o.y)) o.y = y;
      o.sk = anteil({ x, y, b: zug.b, h: zug.h }, um); einbau = zug.nr; rechnen(); abgleichen();
    }
  });
  const loslassen = (e, ab) => {
    if (strich?.id === e.pointerId) {
      const px = strich.px; strich = null;
      const weite = Math.max(...px.map(q => Math.hypot(q[0] - px[0][0], q[1] - px[0][1])));
      if (ab) { zeichnen(); return; }
      if (werkzeug === 'weg') { for (const q of px) if (radieren(ortVon(q))) return; zeichnen(); return; }
      const feld0 = weite < 12 && [...chips.values()].find(c => { const x = parseFloat(c.style.left), y = parseFloat(c.style.top); return px[0][0] > x && px[0][0] < x + 70 && px[0][1] > y && px[0][1] < y + 34; });
      if (weite >= 12) strichFertig(px); else if (feld0) { zeichnen(); feld0.focus(); return; } else if (w.skizze || !w.zeichnen) antippen(ortVon(px[0]));
      zeichnen();
      return;
    }
    if (!zug) return;
    const z = zug; zug = null;
    if (z.los && (z.i != null || z.nr != null)) { felderBauen(); rechnen(); } else if (!ab) antippen(ortVon(z.ab));
  };
  bild.addEventListener('pointerup', (e) => loslassen(e, false)); bild.addEventListener('pointercancel', (e) => loslassen(e, true));
  new ResizeObserver(() => { if (dlg.open && w && !zug && !strich) zeichnen(); }).observe(bild);

  $('etAbbrechen').onclick = () => dlg.close();
  $('etSchablonen').onclick = () => schablonen(w.art); // v85: auf Zuruf, die Einteilung bleibt offen
  $('etOk').onclick = () => {
    if (!plan) return;
    dlg.close();
    document.querySelector('.wz[data-wz="auswahl"]').click();
    const teile = fassade() ? fassadeKantteile(w, raender(w)) : [];
    editor.verwahrungSetzen(w, ziel, 'einteilung', teile.length || ziel?.teileKey ? teile : null);
    toast(`Einteilung gezeichnet.${teile.length ? ' Die Kantteile stehen in der Kantliste.' : ''} Scharenliste, Haftenplan, DXF und Schablonen entstehen beim Speichern.`);
  };

  $('etStandard').append(std.el);
  return (el = null, art = null) => {
    ziel = el; einbau = null; felder = []; gewaehlt = null; zug = null; sicht = null; strich = null; pfad = null; verlauf = []; loesung = null;
    w = JSON.parse(JSON.stringify({ ...STANDARD, ...(el?.werte || {}) }));
    w.art = el ? (istFassade(w) ? 'fassade' : 'dach') : art || 'dach';
    if (!el && fassade()) { w.neigung = 90; w.laibung = true; w.lage = 'gleich'; }
    w.ansicht = ANSICHTEN[w.ansicht]?.[1] === w.art ? w.ansicht : w.art;
    if (!el) Object.assign(w, eigene(w.art), { zeichnen: true, form: 'frei', punkte: [], skizze: null, auto: true, eigen: {}, details: {} }); // v88: beginnt mit leerem Zeichenfeld
    werkzeug = w.zeichnen && !w.skizze ? 'umriss' : 'schieben';
    koepfe();
    if (!el) { // was der Blattkopf schon weiß
      const k = editor.kopf, m = String(k.material || '').toLowerCase(), z = windzoneVonOrt(k.baustelle);
      w.material = /kupfer/.test(m) ? 'kupfer' : /zink/.test(m) && !/verz/.test(m) ? 'zink' : /ugitop|edelstahl/.test(m) ? 'edelstahl' : /verz|stahl/.test(m) ? 'stahl' : 'alu';
      w.dicke = k.blechdicke > 0 ? k.blechdicke : MATERIAL[w.material].dicke;
      if (z) { w.ort = z.name; w.zone = z.zone; }
    }
    $('etOk').textContent = el ? 'Übernehmen' : 'Aufs Blatt';
    chips.forEach(c => c.remove()); chips.clear(); dlg.showModal();
    felderBauen(); rechnen();
  };
}
