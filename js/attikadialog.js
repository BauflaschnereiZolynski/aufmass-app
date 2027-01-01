// v83 (Stefan, 30.12.2026): Fenster "Attika / Mauerabdeckung". Mauerdicke eingeben, dann Wand für Wand, der Grundriss rechts wächst mit.
// Gerechnet wird in attika.js, gezeichnet in attikabild.js.

import { ATTIKA_STANDARD, ENDEN, HALTER, attikaFehlt, attikaKantteile, haltekraftStandard } from './attika.js';
import { attikaplan } from './attikabild.js';
import { MATERIAL } from './einteilung.js';
import { windzoneVonOrt } from './windzonen.js';
import { verwahrungZeichnen } from './kaminkeil.js';
import { standardleiste, QUELLEN } from './standardmasse.js';
import { eigene } from './eigenstandard.js';

const $ = (id) => document.getElementById(id);
const lesen = (t) => { const s = String(t).trim().replace(',', '.'); return /^(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : null; };
const text = (x) => (x == null || !Number.isFinite(x) ? '' : String(Math.round(x * 1000) / 1000).replace('.', ','));
const neu = (tag, attr = {}, ...kinder) => { const e = Object.assign(document.createElement(tag), attr); e.append(...kinder); return e; };
const pos = (x) => Number.isFinite(x) && x > 0, istEck = (e) => e === 'aussen' || e === 'innen';
const FELDER = { // [Schlüssel, Bezeichnung, Einheit, Faktor zur gespeicherten Zahl, leer wie Feld]
  atUeber: [['ueber', 'Überstand außen', 'mm', 1], ['ueberInnen', 'Überstand innen', 'mm', 1, 'ueber']], // v84 (Stefan, 30.12.2026): direkt neben der Mauerdicke
  atProfil: [['aussen', 'Schenkel außen', 'mm', 1], ['innen', 'Schenkel innen', 'mm', 1], ['gef', 'Gefälle nach innen', '°', 1], ['um', 'Umschlag 140°', 'mm', 1], ['rueck', 'davon zurückgekantet', 'mm', 1]],
  atBleche: [['max', 'Größte Blechlänge', 'm', 1000], ['maxEck', 'Größtes Eckblech', 'm', 1000], ['luft', 'Luft am geraden Stoß', 'mm', 1], ['leiste', 'Umschlag für die Schiebleiste', 'mm', 1]],
  wind: [['gebHoehe', 'Gebäudehöhe', 'm', 1], ['gebLaenge', 'Gebäudelänge', 'm', 1000], ['gebBreite', 'Gebäudebreite', 'm', 1000]],
};

export function attikadialog({ editor, toast, material }) {
  const dlg = $('dlgAttika'), bild = $('atBild'), ctx = bild.getContext('2d'), chips = [];
  let w = null, ziel = null, plan = null, vorab = null, felder = [];
  // v84: eigener Standard. Baumaße, Wände und Wind gehören nicht dazu
  const MERKEN = [...FELDER.atUeber, ...FELDER.atProfil, ...FELDER.atBleche].map(([k]) => k);
  const standard = () => ({ ...ATTIKA_STANDARD, ...eigene('attika') });
  const std = standardleiste(() => felder.filter(f => f.input.isConnected && f.quelle && f.standard != null),
    { toast, teile: () => (w ? [{ schluessel: 'attika', werk: ATTIKA_STANDARD, werte: { ...Object.fromEntries(MERKEN.map(k => [k, w[k]])), halter: w.halter } }] : []) });
  $('atStandard').append(std.el);

  const feld = ([k, name, einheit, f, wie], von = w, mehr = {}) => {
    const lies = () => { const x = von[k] ?? (wie ? von[wie] : null); return x == null || Number.isNaN(x) ? '' : text(x / f); };
    const i = neu('input', { className: 'filter', inputMode: 'decimal', autocomplete: 'off', value: lies(), ...mehr });
    i.dataset.feld = k;
    i.addEventListener('input', () => { von[k] = i.value.trim() ? (lesen(i.value) ?? NaN) * f : null; geaendert(); });
    if (wie) i.addEventListener('blur', () => geaendert());
    const quelle = von === w && k !== 'last' ? QUELLEN.attika[k] : null;
    felder.push({ input: i, von, k, f, name, einheit, lies, get quelle() { return quelle && eigene('attika')[k] != null ? ['E', `Werk: ${text(ATTIKA_STANDARD[k] / f)} ${einheit}`] : quelle; },
      get standard() { const s = standard(), x = s[k] ?? (wie ? s[wie] : null); return quelle && x != null ? x / f : null; } });
    return neu('label', {}, name + ' ', neu('span', { className: 'einheit', textContent: einheit }), i);
  };
  const auswahl = (name, k, werte, wert, tun) => {
    const s = neu('select', { className: 'filter' });
    s.dataset.feld = k;
    for (const [v, t] of werte) s.append(new Option(t, v));
    s.value = wert ?? ''; s.onchange = () => tun(s.value);
    return neu('label', {}, name, s);
  };
  function geaendert() {
    rechnen();
    felder = felder.filter(f => f.input.isConnected);
    for (const { input, von, k, lies } of felder) if (input !== document.activeElement && !Number.isNaN(von[k])) input.value = lies();
    std.pruefen();
  }

  function felderBauen() {
    $('atMauer').replaceChildren(feld(['mauer', 'Mauerdicke', 'mm', 1]), ...FELDER.atUeber.map(f => feld(f)), auswahl('Material', 'material', Object.entries(MATERIAL).map(([k, m]) => [k, m.name]), w.material, v => { w.material = v; geaendert(); }));
    for (const id of ['atProfil', 'atBleche']) $(id).replaceChildren(...FELDER[id].map(f => feld(f)));
    waendeBauen(); halterBauen(); std.pruefen();
  }
  function waendeBauen() {
    const zu = neu('input', { type: 'checkbox', checked: w.zu }), n = w.waende.length;
    zu.dataset.feld = 'zu';
    zu.onchange = () => { w.zu = zu.checked; w.waende[n - 1].ecke = w.zu ? 'aussen' : 'ende'; waendeBauen(); geaendert(); };
    const ende = (k) => [k, ENDEN[k]];
    $('atWaende').replaceChildren(
      neu('label', { className: 'haken' }, zu, 'Umlauf geschlossen, die letzte Wand trifft wieder auf die erste'),
      ...(w.zu ? [] : [auswahl('Anfang', 'anfang', [ende('ende'), ende('wand')], w.anfang, v => { w.anfang = v; geaendert(); })]),
      ...w.waende.map((x, i) => {
        const letzte = i === n - 1 && !w.zu;
        const z = neu('div', { className: 'etEinbau atWand' },
          neu('div', { className: 'etZeile' }, neu('b', { textContent: `Wand ${i + 1}` }), neu('button', { type: 'button', className: 'warn', textContent: '×', title: `Wand ${i + 1} entfernen`, disabled: n < 2, onclick: () => { w.waende.splice(i, 1); const l = w.waende[w.waende.length - 1]; if (!w.zu && istEck(l.ecke)) l.ecke = 'ende'; waendeBauen(); geaendert(); } })),
          neu('div', { className: 'keilRaster' }, feld(['l', 'Länge an der Wand außen', 'm', 1000], x), auswahl(letzte ? 'Ende' : 'dann kommt', 'ecke', (letzte ? ['ende', 'wand'] : ['aussen', 'innen']).map(ende), x.ecke, v => { x.ecke = v; geaendert(); }), ...(letzte ? [] : [feld(['winkel', 'Eckwinkel', '°', 1], x)])));
        z.dataset.wand = i;
        return z;
      }),
      neu('button', { type: 'button', id: 'atWandDazu', className: 'klein', textContent: 'Wand dazu', onclick: () => {
        const l = w.waende[n - 1];
        if (!w.zu) { l.ecke = 'aussen'; l.winkel ??= 90; }
        w.waende.push({ l: null, ecke: w.zu ? 'aussen' : 'ende', winkel: 90 });
        waendeBauen(); geaendert(); $('atWaende').querySelector(`[data-wand="${n}"] [data-feld=l]`).focus();
      } }));
  }
  function halterBauen() {
    const ort = neu('input', { className: 'filter', value: w.ort || '', placeholder: 'z. B. Schwäbisch Gmünd', autocomplete: 'off' });
    ort.dataset.feld = 'ort';
    ort.oninput = () => { w.ort = ort.value.trim(); w.zone = windzoneVonOrt(w.ort)?.zone ?? null; zoneZeigen(); geaendert(); };
    const je = HALTER[w.halter].last ? 'kN/m' : 'kN';
    $('atHalter').replaceChildren(auswahl('Halter', 'halter', Object.entries(HALTER).map(([k, h]) => [k, h.name]), w.halter, v => { w.halter = v; w.last = null; halterBauen(); geaendert(); }),
      feld(['last', 'Haltekraft (leer = Standard)', je, 1], w, { placeholder: text(haltekraftStandard(w)) }), neu('label', {}, 'Ort des Bauvorhabens', ort),
      auswahl('Windzone', 'zone', [['', 'wählen ...'], ...[1, 2, 3, 4].map(z => [z, 'Zone ' + z])], w.zone, v => { w.zone = v ? +v : null; zoneZeigen(); geaendert(); }), ...FELDER.wind.map(f => feld(f)));
    zoneZeigen();
  }
  function zoneZeigen() {
    const z = w.ort ? windzoneVonOrt(w.ort) : null;
    $('atHalter').querySelector('[data-feld=zone]').value = w.zone ?? '';
    $('atOrt').textContent = (!w.ort ? '' : !z ? 'Ort nicht gefunden, bitte die Windzone von Hand wählen. ' : `${z.name}: Windzone ${z.zone} nach amtlicher Liste.${w.zone !== z.zone ? ` Gewählt ist Zone ${w.zone ?? '?'}.` : ''} `) + `Haltekraft: ${QUELLEN.attika.last[1]}.${w.zu ? ' Gebäudelänge und Breite leer: aus dem Grundriss.' : ''}`;
  }

  // Solange Maße fehlen: angenommene Maße, damit der Grundriss ab der ersten Wand mitwächst
  function vorlaeufig() {
    if (!w.waende.some(x => pos(x.l))) return null;
    const v = JSON.parse(JSON.stringify(w)), m = Math.max(...v.waende.map(x => (pos(x.l) ? x.l : 0)));
    for (const k of Object.keys(ATTIKA_STANDARD)) if (typeof ATTIKA_STANDARD[k] === 'number' && !(Number.isFinite(v[k]) && v[k] >= 0)) v[k] = ATTIKA_STANDARD[k];
    if (!pos(v.mauer)) v.mauer = 300;
    if (!(v.ueberInnen >= 0)) v.ueberInnen = null;
    v.zu = false; v.waende.forEach((x, i) => { if (!pos(x.l)) x.l = m * 0.6; if (!(x.winkel >= 30 && x.winkel < 180)) x.winkel = 90; if (i === v.waende.length - 1 && istEck(x.ecke)) x.ecke = 'wand'; });
    if (w.zu) v.anfang = 'wand';
    try { return attikaplan(v); } catch { return null; }
  }
  function rechnen() {
    plan = null; vorab = null;
    const fehlt = attikaFehlt(w), zeile = (t, art) => neu('p', { textContent: t, className: 'et-' + art });
    let grund = fehlt.length ? `Es fehlt noch: ${fehlt.join(', ')}.` : '';
    if (!grund) try { plan = attikaplan(w); } catch (e) { grund = e.message; }
    if (!plan) vorab = vorlaeufig();
    $('atOk').disabled = !plan;
    const p = $('atHalter').querySelector('[data-feld=last]'); if (p) p.placeholder = text(haltekraftStandard(w));
    if (!plan) $('atHinweise').replaceChildren(zeile(grund, fehlt.length ? 'hinweis' : 'warnung'));
    else {
      const e = plan.ergebnis, l = e.leisten.map(x => `${x.stueck} ${x.name}`);
      $('atHinweise').replaceChildren(zeile(`${e.bleche.length} Bleche, Zuschnitt ${text(Math.round(e.p.zuschnitt) / 10)} cm, zusammen ${text(e.meter / 1000)} m${l.length ? `. ${l.join(', ')}` : ''}.`, 'gut'), ...e.hinweise.map(x => zeile(x.text, x.art)));
    }
    zeichnen();
  }
  function zeichnen() {
    const r = bild.getBoundingClientRect(), dpr = window.devicePixelRatio || 1, d = plan || vorab;
    if (!r.width) return;
    bild.width = Math.round(r.width * dpr); bild.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, r.width, r.height);
    chips.forEach(c => { c.hidden = true; });
    if (!d) { ctx.fillStyle = '#6b7380'; ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Hier wächst der Grundriss mit, sobald die erste Wand steht.', r.width / 2, r.height / 2, r.width - 20); return; }
    const teil = r.width < 560 ? d.planTeil : plan ? d : d.ohneText, R = teil.rahmen, f = Math.min((r.width - 16) / (R.maxX - R.minX), (r.height - 16) / (R.maxY - R.minY)), X = (x, y) => [r.width / 2 + (x - (R.minX + R.maxX) / 2) * f, r.height / 2 - (y - (R.minY + R.maxY) / 2) * f];
    ctx.save(); ctx.translate(r.width / 2, r.height / 2);
    verwahrungZeichnen(ctx, { ...teil, elemente: teil.elemente.filter(e => !e.wand) }, f, 0.35); ctx.restore();
    // Wandlängen als Felder im Plan
    const belegt = [], eng = (a, von, bis) => Math.max(von, Math.min(bis, a));
    for (const e of d.elemente.filter(x => x.wand)) {
      const i = e.wand - 1;
      let c = chips[i];
      if (!c) {
        c = chips[i] = neu('input', { className: 'etMass', inputMode: 'decimal', autocomplete: 'off', placeholder: '?', title: `Wand ${i + 1}, Länge in m` });
        c.dataset.mass = 'l' + i; c.setAttribute('aria-label', c.title); $('atMasse').append(c);
        c.addEventListener('focus', () => c.select()); c.addEventListener('blur', () => geaendert());
        c.addEventListener('input', () => { w.waende[i].l = c.value.trim() ? (lesen(c.value) ?? NaN) * 1000 : null; geaendert(); });
        c.addEventListener('keydown', (q) => { if (q.key === 'Enter') { q.preventDefault(); c.blur(); } });
      }
      const l = w.waende[i].l;
      if (c !== document.activeElement) c.value = Number.isNaN(l) ? '' : text(l == null ? null : l / 1000);
      let [x, y] = X(e.x, e.y); x = eng(x, 37, r.width - 37); y = eng(y, 19, r.height - 19);
      const frei = (a, b) => !belegt.some(q => Math.abs(q[0] - a) < 72 && Math.abs(q[1] - b) < 36);
      for (let k = 1; !frei(x, y) && k < 12; k++) y = eng(y + (k % 2 ? 1 : -1) * k * 18, 19, r.height - 19);
      belegt.push([x, y]);
      c.style.left = `${x - 35}px`; c.style.top = `${y - 17}px`; c.hidden = false; c.classList.toggle('fehlt', !pos(l));
    }
  }

  new ResizeObserver(() => { if (dlg.open && w) zeichnen(); }).observe(bild);
  $('atAbbrechen').onclick = () => dlg.close();
  $('atOk').onclick = () => {
    if (!plan) return;
    const teile = attikaKantteile(plan.ergebnis);
    dlg.close();
    document.querySelector('.wz[data-wz="auswahl"]').click();
    editor.verwahrungSetzen(w, ziel, 'attika', teile);
    toast('Attika gezeichnet. Bleche und Schiebleisten stehen auf der nächsten Seite und in der Kantliste.');
  };
  return (el = null) => {
    ziel = el; felder = [];
    w = JSON.parse(JSON.stringify({ ...(el ? ATTIKA_STANDARD : standard()), material: material(), ...(el?.werte || {}) }));
    $('atOk').textContent = el ? 'Übernehmen' : 'Aufs Blatt';
    dlg.showModal(); felderBauen(); rechnen();
  };
}
