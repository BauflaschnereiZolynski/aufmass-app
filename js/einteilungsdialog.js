// v80: Fenster "Einteilung", seit v82 getrennt als Dachfläche und Fassade. Links die Angaben, rechts der Plan. Ein Rand lässt sich im Plan antippen und bekommt
// sein Falzdetail, Ecken der freien Form lassen sich ziehen. Gerechnet wird in einteilung.js und haften.js.

import { falzAbstand, STANDARD, FORMEN, LAGEN, EINBAUTEN, MATERIAL, BAENDER, EBEN_AB, istFassade, laibungen, einteilungFehlt, umriss, raender, detailsFuer, detailWerte, vergleich, meter } from './einteilung.js';
import { einteilungsplan } from './einteilungsbild.js';
import { windzoneVonOrt } from './windzonen.js';
import { HAFT_MAX } from './haften.js';
import { FALZE, falzvorlage } from './falze.js';
import { verwahrungZeichnen } from './kaminkeil.js';
import { standardleiste, QUELLEN } from './standardmasse.js';
import { eigene } from './eigenstandard.js';
import { HINTEN, KAMIN_STANDARD, QUERFALZ, kaminMasse, kaminVoll, querfalz } from './kaminblech.js';

const $ = (id) => document.getElementById(id);
// v82 (Stefan, 27.12.2026): ",8" und ".8" gelten als 0,8
const lesen = (t) => { const s = String(t).trim().replace(',', '.'); return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : null; };
const text = (x) => (x == null || !Number.isFinite(x) ? '' : String(Math.round(x * 1000) / 1000).replace('.', ','));
const neu = (tag, attr = {}, ...kinder) => { const e = Object.assign(document.createElement(tag), attr); e.append(...kinder); return e; };
const pos = (x) => Number.isFinite(x) && x > 0;
// v82: Dachfläche und Fassade sind eigene Templates und zeigen nur ihre Felder
const ARTEN = {
  dach: { titel: 'Einteilung Dachfläche', falz: 'Dach, Doppelstehfalz', einbauten: ['kamin', 'fenster', 'gaube', 'sonst'], name: 'Kamin, Fenster, Gaube', lagen: ['symmetrisch', 'links', 'rechts', 'gleich', 'laibung', 'linie', 'kamin'] },
  fassade: { titel: 'Einteilung Fassade', falz: 'Fassade, Winkelstehfalz', einbauten: ['fenster', 'tuer', 'sonst'], name: 'Fenster und Türen', lagen: ['gleich', 'symmetrisch', 'links', 'rechts', 'linie'] },
};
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
    if (von !== w && !kamin) i.addEventListener('focus', () => { const n = w.oeffnungen.indexOf(von); if (n !== einbau) { einbau = n; zeichnen(); } });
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
    s.value = w[k] ?? '';
    s.addEventListener('change', () => { tun(s.value); });
    return neu('label', {}, name, s);
  };

  function felderBauen() {
    // 1 Fläche
    $('etFlaeche').replaceChildren(
      auswahl('Form', 'form', Object.entries(FORMEN), v => { if (v === 'frei' && w.b > 0 && w.h > 0) w.punkte = umriss(w).map(p => [...p]); w.form = v; detailsLeeren('k'); felderBauen(); rechnen(); }),
      feld(['neigung', fassade() ? 'Neigung (90 = senkrecht)' : 'Dachneigung', '°', 1]), ...FELDER.flaeche[w.form].map(f => feld(f)));
    $('etEcken').replaceChildren(...(w.form !== 'frei' ? [] : [neu('p', { className: 'hinweis', textContent: 'Ecken im Plan ziehen oder hier eintragen (Meter ab unten links).' }),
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
    std.pruefen();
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
  function detailsLeeren(art) { for (const k of Object.keys(w.details)) if (k[0] === art) delete w.details[k]; gewaehlt = null; }

  function raenderBauen() {
    let liste = [];
    try { if (!einteilungFehlt(w).length) liste = raender(w); } catch { /* Umriss noch unvollständig */ }
    for (const k of Object.keys(w.details)) { const r = liste.find(x => x.key === k); if (liste.length && (!r || !detailsFuer(r, w).includes(w.details[k]))) delete w.details[k]; }
    $('etRaender').replaceChildren(...(fassade() ? [] : liste.map(r => {
      const wahl = detailsFuer(r, w), l = `${r.name} ${meter(Math.hypot(r.q[0] - r.p[0], r.q[1] - r.p[1]))} m`;
      const z = neu('div', { className: 'etRand' + (r.key === gewaehlt ? ' aktiv' : ''), onclick: () => { if (gewaehlt !== r.key) { gewaehlt = r.key; raenderBauen(); zeichnen(); } } }, neu('span', { textContent: l }));
      z.dataset.rand = r.key;
      if (wahl.length) {
        const s = neu('select', { className: 'filter' }); s.append(new Option('ohne Detail', '')); for (const f of wahl) s.append(new Option(FALZE[f].name, f));
        s.value = w.details[r.key] || ''; s.onclick = (e) => e.stopPropagation();
        s.onchange = () => { gewaehlt = r.key; if (s.value) w.details[r.key] = s.value; else delete w.details[r.key]; rechnen(); };
        z.append(s);
      } else z.append(neu('small', { textContent: r.art === 'schraeg' ? 'Gratfalz folgt nach der Papierprobe' : 'kein Falzdetail' }));
      return z;
    })));
    schabloneZeigen();
  }
  function schabloneZeigen() {
    const form = w.details[gewaehlt], c = $('etSchablone'), info = $('etSchabloneInfo');
    c.hidden = !form; info.textContent = '';
    if (!form) return;
    try {
      const v = detailWerte(form, w.neigung), d = falzvorlage(v), b = 340, f = b / (d.rahmen.maxX - d.rahmen.minX), h = Math.round((d.rahmen.maxY - d.rahmen.minY) * f);
      c.width = b * 2; c.height = h * 2; c.style.width = b + 'px';
      const k = c.getContext('2d'); k.setTransform(2, 0, 0, 2, 0, 0); k.translate(b / 2, h / 2); verwahrungZeichnen(k, d, f, 0.2);
      info.textContent = `${FALZE[form].name}${form === 'traufe' ? '' : `, ${text(w.neigung)}° übernommen, Aufkantung ${v.auf} mm`}. Schablone 1:1 entsteht beim Speichern.`;
    } catch (e) { c.hidden = true; info.textContent = e.message; }
  }

  function rechnen() {
    plan = null; vorab = null;
    const fehlt = einteilungFehlt(w), h = $('etHinweise');
    let grund = fehlt.length ? 'Es fehlt noch: ' + fehlt.join(', ') + '.' : '', hart = false;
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
        ...e.hinweise.map(x => zeile(x.text, x.art)), ...(hf.punkte ? [zeile(`Haften: ${hf.fest} fest, ${hf.schiebe} Schiebehaften, höchstens ${hf.max} mm Abstand.`, 'gut'), ...hf.hinweise.map(t => zeile(t, 'warnung'))] : [zeile(hf.fehler || `Für die Haften fehlt noch: ${hf.fehlt.join(', ')}.`, hf.fehler ? 'warnung' : 'hinweis')]));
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

  function artSetzen(art) {
    w.art = art; w.laibung = art === 'fassade';
    if (!ARTEN[art].lagen.includes(w.lage)) w.lage = ARTEN[art].lagen[0];
    if (art === 'dach') for (const o of w.oeffnungen) if (o.art === 'kamin') o.bleche ||= kaminNeu();
    w.details = {}; gewaehlt = null; koepfe();
  }
  function koepfe() {
    $('etTitel').textContent = ARTEN[w.art].titel; $('etEinbautenTitel').textContent = ARTEN[w.art].name;
    $('etRaenderTeil').hidden = fassade(); // Falzdetails gibt es bisher nur fürs Dach
  }
  /** v82: Plan ab der ersten Breite. Fehlende Maße sind angenommen und stehen im Plan als "?", Einbauten ohne alle Maße gestrichelt. */
  function vorlaeufig() {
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
      const b = pos(o.b) ? o.b : Math.min(OFFEN[o.art][0], B * 0.4), h = pos(o.h) ? o.h : Math.min(OFFEN[o.art][1], H * 0.5);
      offen.push({ ...o, b, h, x: o.x ?? L + (B - b) / 2, y: o.y ?? (o.art === 'tuer' ? U : U + (H - h) / 2) });
      return false;
    });
    let p = null;
    try { p = einteilungsplan(v); } catch { /* Form geht nicht auf: nur den Umriss zeigen */ }
    return { w: v, plan: p, offen, umriss: umriss(v) };
  }

  function zeichnen() {
    const r = bild.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (!r.width) return;
    bild.width = Math.round(r.width * dpr); bild.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, r.width, r.height);
    const bild_ = plan || vorab?.plan;
    let rahmen = bild_?.rahmen, pts = null;
    if (!bild_) pts = w.form === 'frei' ? w.punkte : vorab?.umriss;
    if (pts) rahmen = { minX: Math.min(...pts.map(p => p[0])) - 500, maxX: Math.max(...pts.map(p => p[0])) + 500, minY: Math.min(...pts.map(p => p[1])) - 500, maxY: Math.max(...pts.map(p => p[1])) + 500 };
    if (!rahmen) { sicht = null; chipsZeigen(); ctx.fillStyle = '#6b7380'; ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Hier wächst der Plan mit, sobald die erste Breite steht.', r.width / 2, r.height / 2); return; }
    if (!zug || !sicht) sicht = { f: Math.min((r.width - 24) / (rahmen.maxX - rahmen.minX), (r.height - 24) / (rahmen.maxY - rahmen.minY)), mx: (rahmen.minX + rahmen.maxX) / 2, my: (rahmen.minY + rahmen.maxY) / 2, b: r.width, h: r.height };
    const X = (p) => [sicht.b / 2 + (p[0] - sicht.mx) * sicht.f, sicht.h / 2 - (p[1] - sicht.my) * sicht.f];
    if (bild_) {
      // Gesamtmaße stehen als Feld im Plan; die Textzeilen unten gelten erst, wenn alle Maße da sind
      const ohne = (e) => (e.gesamt && w.form !== 'frei' && (e.gesamt === 'hoehe' || gesamtB())) || (!plan && e.links);
      ctx.save(); ctx.translate(...X([(rahmen.minX + rahmen.maxX) / 2, (rahmen.minY + rahmen.maxY) / 2])); verwahrungZeichnen(ctx, { ...bild_, elemente: bild_.elemente.filter(e => !ohne(e)) }, sicht.f, 0.35); ctx.restore();
      ctx.lineCap = 'round';
      for (const k of plan ? raender(w) : []) {
        if (!w.details[k.key] && k.key !== gewaehlt) continue;
        ctx.strokeStyle = k.key === gewaehlt ? '#2f6fb3' : '#2e7d32'; ctx.lineWidth = k.key === gewaehlt ? 7 : 4; ctx.beginPath(); ctx.moveTo(...X(k.p)); ctx.lineTo(...X(k.q)); ctx.stroke();
      }
    } else { ctx.strokeStyle = '#111111'; ctx.lineWidth = 2.5; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(...X(p)) : ctx.moveTo(...X(p)))); ctx.closePath(); ctx.stroke(); }
    for (const o of vorab?.offen || []) {
      const [x, y] = X([o.x, o.y + o.h]), b = o.b * sicht.f, h = o.h * sicht.f;
      ctx.setLineDash([8, 6]); ctx.strokeStyle = '#2f6fb3'; ctx.lineWidth = 2.5; ctx.fillStyle = '#ffffffcc'; ctx.fillRect(x, y, b, h); ctx.strokeRect(x, y, b, h); ctx.setLineDash([]);
      ctx.fillStyle = '#2f6fb3'; ctx.font = `${Math.min(15, b / 6)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(`${EINBAUTEN[o.art]} ${o.nr}`, x + b / 2, y + h / 2);
    }
    chipsZeigen(X, bild_);
    if (w.form === 'frei') w.punkte.forEach((p, i) => { const [x, y] = X(p); ctx.fillStyle = '#2f6fb3'; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), x, y); });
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
        c.addEventListener('focus', () => { c.select(); if (/^\d/.test(key) && +key.slice(0, -1) !== einbau) { einbau = +key.slice(0, -1); zeichnen(); } });
        c.addEventListener('blur', () => abgleichen());
        c.addEventListener('input', () => { const z = c.ziel; z.von[z.k] = c.value.trim() ? (lesen(c.value) ?? NaN) * D : null; geaendert(); });
        c.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); c.blur(); } });
      }
      c.ziel = m; c.title = m.name + ' in m'; c.setAttribute('aria-label', c.title);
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
      c.classList.toggle('fehlt', !Number.isFinite(m.von[m.k]) && m.k !== 'spitze');
    }
  }
  // Antippen und Ziehen im Plan
  const ort = (e) => { const r = bild.getBoundingClientRect(); return [(e.clientX - r.left - sicht.b / 2) / sicht.f + sicht.mx, (sicht.h / 2 - (e.clientY - r.top)) / sicht.f + sicht.my]; };
  bild.addEventListener('pointerdown', (e) => {
    if (!sicht) return;
    const p = ort(e), nah = 22 / sicht.f;
    if (w.form === 'frei') { const i = w.punkte.findIndex(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < nah); if (i >= 0) { zug = { i }; bild.setPointerCapture(e.pointerId); return; } }
    if (document.activeElement?.classList.contains('etMass')) document.activeElement.blur();
    const treffer = (vorab?.offen || []).concat((plan ? w : vorab?.w)?.oeffnungen || []).find(o => p[0] > o.x && p[0] < o.x + o.b && p[1] > o.y && p[1] < o.y + o.h);
    const nr = treffer ? (treffer.nr ?? w.oeffnungen.indexOf(treffer) + 1) - 1 : null;
    if (nr !== einbau) { einbau = nr; zeichnen(); }
    if (nr != null) $('etEinbauten').querySelector(`[data-einbau="${nr}"]`)?.scrollIntoView({ block: 'nearest' });
    if (!plan || (nr != null && fassade())) return;
    const strecke = ({ p: a, q: b }) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
    const k = raender(w).map(r => [strecke(r), r.key]).sort((a, b) => a[0] - b[0])[0];
    gewaehlt = k && k[0] < nah ? k[1] : null;
    raenderBauen(); zeichnen();
    if (gewaehlt && nr == null) { $('etRaenderTeil').open = true; $('etRaender').querySelector('.aktiv')?.scrollIntoView({ block: 'center' }); }
  });
  bild.addEventListener('pointermove', (e) => { if (!zug) return; w.punkte[zug.i] = ort(e).map(v => Math.round(v / FANG) * FANG); rechnen(); });
  for (const ev of ['pointerup', 'pointercancel']) bild.addEventListener(ev, () => { if (!zug) return; zug = null; felderBauen(); rechnen(); });
  new ResizeObserver(() => { if (dlg.open && w && !zug) zeichnen(); }).observe(bild);

  $('etAbbrechen').onclick = () => dlg.close();
  $('etSchablonen').onclick = () => schablonen(w.art); // v85: auf Zuruf, die Einteilung bleibt offen
  $('etOk').onclick = () => {
    if (!plan) return;
    dlg.close();
    document.querySelector('.wz[data-wz="auswahl"]').click();
    editor.verwahrungSetzen(w, ziel, 'einteilung');
    toast('Einteilung gezeichnet. Scharenliste, Haftenplan, DXF und Schablonen entstehen beim Speichern.');
  };

  $('etStandard').append(std.el);
  return (el = null, art = null) => {
    ziel = el; einbau = null; felder = []; gewaehlt = null; zug = null; sicht = null;
    w = JSON.parse(JSON.stringify({ ...STANDARD, ...(el?.werte || {}) }));
    w.art = el ? (istFassade(w) ? 'fassade' : 'dach') : art || 'dach';
    if (!el && fassade()) { w.neigung = 90; w.laibung = true; w.lage = 'gleich'; }
    if (!el) Object.assign(w, eigene(w.art));
    koepfe();
    if (!el) { // was der Blattkopf schon weiß
      const k = editor.kopf, m = String(k.material || '').toLowerCase(), z = windzoneVonOrt(k.baustelle);
      w.material = /kupfer/.test(m) ? 'kupfer' : /zink/.test(m) && !/verz/.test(m) ? 'zink' : /ugitop|edelstahl/.test(m) ? 'edelstahl' : /verz|stahl/.test(m) ? 'stahl' : 'alu';
      w.dicke = k.blechdicke > 0 ? k.blechdicke : MATERIAL[w.material].dicke;
      if (z) { w.ort = z.name; w.zone = z.zone; }
    }
    $('etOk').textContent = el ? 'Übernehmen' : 'Aufs Blatt';
    dlg.showModal();
    felderBauen(); rechnen();
  };
}
