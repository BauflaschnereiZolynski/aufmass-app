// v80: Fenster "Einteilung Dach und Fassade". Links die Angaben, rechts der Plan. Ein Rand lässt sich im Plan antippen und bekommt
// sein Falzdetail, Ecken der freien Form lassen sich ziehen. Gerechnet wird in einteilung.js und haften.js.

import { falzAbstand, STANDARD, FORMEN, LAGEN, EINBAUTEN, MATERIAL, BAENDER, istFassade, einteilungFehlt, umriss, raender, detailsFuer, detailWerte, vergleich, meter } from './einteilung.js';
import { einteilungsplan } from './einteilungsbild.js';
import { windzoneVonOrt } from './windzonen.js';
import { HAFT_MAX } from './haften.js';
import { FALZE, falzvorlage } from './falze.js';
import { verwahrungZeichnen } from './kaminkeil.js';
import { HINTEN, KAMIN_STANDARD, QUERFALZ, kaminMasse, kaminVoll, querfalz } from './kaminblech.js';

const $ = (id) => document.getElementById(id);
const lesen = (t) => { const s = String(t).trim().replace(',', '.'); return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null; };
const text = (x) => (x == null || !Number.isFinite(x) ? '' : String(Math.round(x * 1000) / 1000).replace('.', ','));
const neu = (tag, attr = {}, ...kinder) => { const e = Object.assign(document.createElement(tag), attr); e.append(...kinder); return e; };
const FANG = 50; // gezogene Ecken rasten auf 5 cm

// Felder: [Schlüssel, Bezeichnung, Einheit, Faktor zur gespeicherten Zahl]
const FELDER = {
  flaeche: { rechteck: [['b', 'Breite', 'm', 1000], ['h', 'Höhe in der Fläche', 'm', 1000]], trapez: [['b', 'Breite unten', 'm', 1000], ['oben', 'Breite oben', 'm', 1000], ['h', 'Höhe in der Fläche', 'm', 1000], ['versatz', 'Obere linke Ecke ab links', 'm', 1000]], dreieck: [['b', 'Breite unten', 'm', 1000], ['h', 'Höhe in der Fläche', 'm', 1000], ['spitze', 'Spitze ab links (leer = Mitte)', 'm', 1000]], frei: [] },
  scharen: [['minRand', 'Kleinste Randschar', 'mm', 1], ['falzAbstand', 'Abstand Falz zu Einbau', 'mm', 1]],
  zugaben: [['zugUnten', 'Zugabe unten ohne Detail', 'mm', 1], ['zugOben', 'Zugabe oben ohne Detail', 'mm', 1]],
  wind: [['gebHoehe', 'Gebäudehöhe', 'm', 1], ['gebLaenge', 'Gebäudelänge', 'm', 1000], ['gebBreite', 'Gebäudebreite', 'm', 1000], ['fest', 'Länge Festhaftbereich', 'm', 1000], ['haftlast', 'Last je Haft', 'N', 1], ['haftMax', 'Größter Haftabstand', 'mm', 1]],
};

export function einteilungsdialog({ editor, toast }) {
  const dlg = $('dlgEinteilung'), bild = $('etBild'), ctx = bild.getContext('2d');
  let w = null, ziel = null, plan = null, sicht = null, gewaehlt = null, zug = null;

  const feld = ([k, name, einheit, f], von = w, mehr = {}) => {
    const i = neu('input', { className: 'filter', inputMode: 'decimal', autocomplete: 'off', value: text(von[k] == null ? null : von[k] / f), ...mehr });
    i.dataset.feld = k;
    i.addEventListener('input', () => {
      const art = () => (istFassade(w) ? 'fassade' : querfalz(w.neigung)), war = art();
      von[k] = i.value.trim() ? (lesen(i.value) ?? NaN) * f : null;
      if (k === 'neigung' && art() !== war) einbautenBauen(); // andere Felder am Kamin
      vorschlaege();
      rechnen();
    });
    return neu('label', {}, name + ' ', neu('span', { className: 'einheit', textContent: einheit }), i);
  };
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
      feld(['neigung', 'Neigung (ab 70° Fassade)', '°', 1]), ...FELDER.flaeche[w.form].map(f => feld(f)));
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
      auswahl('Einteilung', 'lage', Object.entries(LAGEN), v => { w.lage = v; felderBauen(); rechnen(); }),
      neu('div', { className: 'keilRaster' }, ...(w.lage === 'linie' ? [feld(['linie', 'Falz ab links', 'm', 1000])] : []), ...FELDER.scharen.map(f => feld(f, w, f[0] === 'falzAbstand' ? { placeholder: String(falzAbstand(w)) } : {}))),
      neu('label', { className: 'haken' }, rb, 'Schmale Scharen aus dem nächstkleineren Band'));
    // 5 Material
    $('etMaterial').replaceChildren(auswahl('Material', 'material', Object.entries(MATERIAL).map(([k, m]) => [k, m.name]), v => { w.material = v; w.dicke = MATERIAL[v].dicke; felderBauen(); rechnen(); }), feld(['dicke', 'Blechdicke', 'mm', 1]), ...FELDER.zugaben.map(f => feld(f)));
    // 6 Haften
    const ort = neu('input', { className: 'filter', value: w.ort || '', placeholder: 'z. B. Schwäbisch Gmünd', autocomplete: 'off' });
    ort.dataset.feld = 'ort';
    ort.oninput = () => { w.ort = ort.value.trim(); const z = windzoneVonOrt(w.ort); w.zone = z ? z.zone : null; zoneZeigen(z); rechnen(); };
    const max = FELDER.wind.map(f => feld(f, w, f[0] === 'haftMax' ? { placeholder: `${HAFT_MAX[istFassade(w) ? 'fassade' : 'dach']}` } : {}));
    $('etWind').replaceChildren(neu('label', {}, 'Ort des Bauvorhabens', ort),
      auswahl('Windzone', 'zone', [['', 'wählen ...'], ...[1, 2, 3, 4].map(z => [z, 'Zone ' + z])], v => { w.zone = v ? +v : null; $('etOrt').textContent = v ? 'Windzone von Hand gewählt.' : ''; rechnen(); }),
      auswahl('Dachform', 'dachform', [['sattel', 'Sattel- oder Walmdach'], ['pult', 'Pultdach']], v => { w.dachform = v; rechnen(); }),
      auswahl('Untergrund', 'untergrund', [['holz', 'Vollholzschalung ab 24 mm'], ['osb', 'OSB (40 % weniger)']], v => { w.untergrund = v; rechnen(); }), ...max);
    zoneZeigen(windzoneVonOrt(w.ort));
  }
  function einbautenBauen() {
    // 2 Einbauten
    $('etEinbauten').replaceChildren(...w.oeffnungen.map((o, i) => {
      const art = neu('select', { className: 'filter' }); for (const [v, t] of Object.entries(EINBAUTEN)) art.append(new Option(`${t} ${i + 1}`, v));
      art.value = o.art; art.onchange = () => { o.art = art.value; felderBauen(); rechnen(); };
      const z = neu('div', { className: 'etEinbau' }, neu('div', { className: 'etZeile' }, art, neu('button', { type: 'button', className: 'warn', textContent: '×', title: 'Einbau entfernen', onclick: () => { w.oeffnungen.splice(i, 1); detailsLeeren('o'); felderBauen(); rechnen(); } })),
        neu('div', { className: 'keilRaster' }, ...[['x', 'ab links', 'm', 1000], ['y', 'ab unten', 'm', 1000], ['b', 'Breite', 'm', 1000], ['h', 'Höhe', 'm', 1000]].map(f => feld(f, o))), ...(o.art === 'kamin' && !istFassade(w) ? [kaminFelder(o)] : []));
      z.dataset.einbau = i;
      return z;
    }), neu('button', { type: 'button', id: 'etEinbauDazu', className: 'klein', textContent: 'Einbau dazu', onclick: () => { w.oeffnungen.push(istFassade(w) ? { art: 'fenster', x: null, y: null, b: null, h: null } : { art: 'kamin', x: null, y: null, b: null, h: null, bleche: { ...KAMIN_STANDARD } }); felderBauen(); rechnen(); $('etEinbauten').querySelector('[data-einbau]:last-of-type input')?.focus(); } }));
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
    $('etRaender').replaceChildren(...(istFassade(w) && w.neigung != null ? [neu('p', { className: 'hinweis', textContent: 'Für die Fassade gibt es noch keine Falzdetails (Sockel, Laibung, Außenecke).' })] : liste.map(r => {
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
    plan = null;
    const fehlt = einteilungFehlt(w), h = $('etHinweise');
    let grund = fehlt.length ? 'Es fehlt noch: ' + fehlt.join(', ') + '.' : '', hart = false;
    if (!grund) try { plan = einteilungsplan(w); } catch (e) { grund = e.message; hart = true; }
    $('etOk').disabled = !plan;
    $('etArt').textContent = w.neigung == null ? '' : istFassade(w) ? 'Fassade, Winkelstehfalz' : 'Dach, Doppelstehfalz';
    const zeile = (t, art) => neu('p', { textContent: t, className: 'et-' + art });
    if (!plan) { h.replaceChildren(zeile(grund, hart ? 'warnung' : 'hinweis')); $('etVergleich').replaceChildren(); $('etVorschlag').hidden = true; }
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
  }

  function zeichnen() {
    const r = bild.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (!r.width) return;
    bild.width = Math.round(r.width * dpr); bild.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, r.width, r.height);
    let rahmen = plan?.rahmen, pts = null;
    if (!plan && w.form === 'frei') pts = w.punkte;
    if (pts) rahmen = { minX: Math.min(...pts.map(p => p[0])) - 500, maxX: Math.max(...pts.map(p => p[0])) + 500, minY: Math.min(...pts.map(p => p[1])) - 500, maxY: Math.max(...pts.map(p => p[1])) + 500 };
    if (!rahmen) { sicht = null; ctx.fillStyle = '#6b7380'; ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Hier erscheint der Plan, sobald die Maße stehen.', r.width / 2, r.height / 2); return; }
    if (!zug || !sicht) sicht = { f: Math.min((r.width - 24) / (rahmen.maxX - rahmen.minX), (r.height - 24) / (rahmen.maxY - rahmen.minY)), mx: (rahmen.minX + rahmen.maxX) / 2, my: (rahmen.minY + rahmen.maxY) / 2, b: r.width, h: r.height };
    const X = (p) => [sicht.b / 2 + (p[0] - sicht.mx) * sicht.f, sicht.h / 2 - (p[1] - sicht.my) * sicht.f];
    if (plan) {
      ctx.save(); ctx.translate(...X([(rahmen.minX + rahmen.maxX) / 2, (rahmen.minY + rahmen.maxY) / 2])); verwahrungZeichnen(ctx, plan, sicht.f, 0.35); ctx.restore();
      ctx.lineCap = 'round';
      for (const k of raender(w)) {
        if (!w.details[k.key] && k.key !== gewaehlt) continue;
        ctx.strokeStyle = k.key === gewaehlt ? '#2f6fb3' : '#2e7d32'; ctx.lineWidth = k.key === gewaehlt ? 7 : 4; ctx.beginPath(); ctx.moveTo(...X(k.p)); ctx.lineTo(...X(k.q)); ctx.stroke();
      }
    } else { ctx.strokeStyle = '#111111'; ctx.lineWidth = 2.5; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(...X(p)) : ctx.moveTo(...X(p)))); ctx.closePath(); ctx.stroke(); }
    if (w.form === 'frei') w.punkte.forEach((p, i) => { const [x, y] = X(p); ctx.fillStyle = '#2f6fb3'; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), x, y); });
  }
  // Antippen und Ziehen im Plan
  const ort = (e) => { const r = bild.getBoundingClientRect(); return [(e.clientX - r.left - sicht.b / 2) / sicht.f + sicht.mx, (sicht.h / 2 - (e.clientY - r.top)) / sicht.f + sicht.my]; };
  bild.addEventListener('pointerdown', (e) => {
    if (!sicht) return;
    const p = ort(e), nah = 22 / sicht.f;
    if (w.form === 'frei') { const i = w.punkte.findIndex(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < nah); if (i >= 0) { zug = { i }; bild.setPointerCapture(e.pointerId); return; } }
    if (!plan) return;
    const strecke = ({ p: a, q: b }) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
    const k = raender(w).map(r => [strecke(r), r.key]).sort((a, b) => a[0] - b[0])[0];
    gewaehlt = k && k[0] < nah ? k[1] : null;
    raenderBauen(); zeichnen();
    if (gewaehlt) { $('etRaenderTeil').open = true; $('etRaender').querySelector('.aktiv')?.scrollIntoView({ block: 'center' }); }
  });
  bild.addEventListener('pointermove', (e) => { if (!zug) return; w.punkte[zug.i] = ort(e).map(v => Math.round(v / FANG) * FANG); rechnen(); });
  for (const ev of ['pointerup', 'pointercancel']) bild.addEventListener(ev, () => { if (!zug) return; zug = null; felderBauen(); rechnen(); });
  new ResizeObserver(() => { if (dlg.open && w && !zug) zeichnen(); }).observe(bild);

  $('etAbbrechen').onclick = () => dlg.close();
  $('etOk').onclick = () => {
    if (!plan) return;
    dlg.close();
    document.querySelector('.wz[data-wz="auswahl"]').click();
    editor.verwahrungSetzen(w, ziel, 'einteilung');
    toast('Einteilung gezeichnet. Scharenliste, Haftenplan, DWG, DXF und Schablonen entstehen beim Speichern.');
  };

  return (el = null) => {
    ziel = el; gewaehlt = null; zug = null; sicht = null;
    w = JSON.parse(JSON.stringify({ ...STANDARD, ...(el?.werte || {}) }));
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
