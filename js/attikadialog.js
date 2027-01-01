// v83 (Stefan, 30.12.2026): Fenster "Attika / Mauerabdeckung". v85 (Stefan, 01.01.2027): Den Grundriss zeichnet man rechts selbst, links werden
// die Wände bemaßt. Gerechnet wird in attika.js, die Striche deutet attikazeichnen.js, den fertigen Plan zeichnet attikabild.js.

import { ATTIKA_STANDARD, WAND_EIGEN, eigenAn, ENDEN, ARTEN, HALTER, anschlussSoll, mitHauswand, ueberInnen, attikaFehlt, attikaKantteile, haltekraftStandard } from './attika.js';
import { attikaplan } from './attikabild.js';
import { lage, attikaStrich, hauswandStrich, hauswandAnlegen, hauswandWeg, wandWeg, umkehren, ausrichten } from './attikazeichnen.js';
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
  wand: [['mauer', 'Mauerdicke', 'mm', 1], ['ueber', 'Überstand außen', 'mm', 1], ['ueberInnen', 'Überstand innen', 'mm', 1], ['aussen', 'Schenkel außen', 'mm', 1], ['innen', 'Schenkel innen', 'mm', 1]], // v86: nur für diese Wand
  wind: [['gebHoehe', 'Gebäudehöhe', 'm', 1], ['gebLaenge', 'Gebäudelänge', 'm', 1000], ['gebBreite', 'Gebäudebreite', 'm', 1000]],
};

export function attikadialog({ editor, toast, material }) {
  const dlg = $('dlgAttika'), bild = $('atBild'), ctx = bild.getContext('2d'), chips = [];
  let w = null, ziel = null, plan = null, felder = [];
  // v85: Zeichnen. sicht = Lage des Plans im Fenster, offen = Hauswände, die noch keine Attika berühren (mm, wie der Plan)
  let werkzeug = 'attika', sicht = null, gewaehlt = null, auf = null, strich = null, offen = [], verlauf = [], getauscht = false, einpassen = true; // auf = aufgeklappte Wand
  const LEER = () => ({ f: 0.06, mx: 0, my: 0 }), FANG = 30; // 6 cm je Bildpunkt am Anfang: 1000 Punkte = 16 m, Fang in Bildpunkten
  // v84: eigener Standard. Baumaße, Wände und Wind gehören nicht dazu
  const MERKEN = [...FELDER.atUeber, ...FELDER.atProfil, ...FELDER.atBleche].map(([k]) => k).concat('anschluss');
  const standard = () => ({ ...ATTIKA_STANDARD, waende: [], ...eigene('attika') }); // v85: beginnt ohne Wand, sie wird gezeichnet
  const std = standardleiste(() => felder.filter(f => f.input.isConnected && f.quelle && f.standard != null),
    { toast, teile: () => (w ? [{ schluessel: 'attika', werk: ATTIKA_STANDARD, werte: { ...Object.fromEntries(MERKEN.map(k => [k, w[k]])), halter: w.halter } }] : []) });
  $('atStandard').append(std.el);

  const feld = ([k, name, einheit, f, wie], von = w, mehr = {}) => {
    const lies = () => { const x = von[k] ?? (wie ? von[wie] : null); return x == null || Number.isNaN(x) ? '' : text(x / f); };
    const i = neu('input', { className: 'filter', inputMode: 'decimal', autocomplete: 'off', value: lies(), ...mehr });
    i.dataset.feld = k;
    i.addEventListener('input', () => { if (k === 'l' || k === 'winkel') einpassen = true; von[k] = i.value.trim() ? (lesen(i.value) ?? NaN) * f : null; geaendert(); });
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
    wandfeldBauen();
    rechnen();
    felder = felder.filter(f => f.input.isConnected);
    for (const { input, von, k, lies } of felder) if (input !== document.activeElement && !Number.isNaN(von[k])) input.value = lies();
    wandZeigen(); std.pruefen();
  }

  function felderBauen() {
    $('atMauer').replaceChildren(feld(['mauer', 'Mauerdicke', 'mm', 1]), ...FELDER.atUeber.map(f => feld(f)), auswahl('Material', 'material', Object.entries(MATERIAL).map(([k, m]) => [k, m.name]), w.material, v => { w.material = v; geaendert(); }));
    for (const id of ['atProfil', 'atBleche']) $(id).replaceChildren(...FELDER[id].map(f => feld(f)));
    waendeBauen(); wandfeldBauen(); wandZeigen(); halterBauen(); std.pruefen();
  }
  // Anschlusshöhe: nur, wenn die Attika eine Hauswand berührt. Leer = Mindesthöhe nach der Fachregel
  function wandfeldBauen() {
    const ort = $('atHauswand'), an = mitHauswand(w);
    ort.hidden = !an;
    if (!an) { ort.replaceChildren(); return; }
    if (!ort.firstChild) ort.replaceChildren(feld(['anschluss', 'Anschlusshöhe an der Hauswand (leer = Fachregel)', 'mm', 1]), neu('p', { className: 'hinweis' }));
    const soll = anschlussSoll(w);
    ort.querySelector('input').placeholder = String(soll);
    ort.querySelector('p').textContent = `Mindestens ${soll} mm bei ${text(w.gef)}° Gefälle: Klempnerfachregel, Tabelle 16, seitlicher Anschluss. Auf die Attika übertragen ist eine Annahme. Oben Kappleiste.`;
  }
  // v86 (Stefan, 01.01.2027): Alle Wände sind gleich. Eigene Maße einer Wand erst nach dem Antippen, leer = wie alle
  const wieAlle = (x, k) => (k === 'ueberInnen' ? w.ueberInnen ?? x.ueber ?? w.ueber : w[k]);
  function wandZeigen() {
    for (const z of $('atWaende').querySelectorAll('[data-wand]')) {
      const i = Number(z.dataset.wand), x = w.waende[i], eigen = eigenAn(x);
      if (!x) continue;
      z.classList.toggle('auf', i === auf); z.classList.toggle('aktiv', i === gewaehlt); z.querySelector('.atKopf').setAttribute('aria-expanded', String(i === auf));
      z.querySelector('.atAnders').textContent = [x.art === 'anschluss' ? 'Wandanschluss' : '', eigen.length ? 'eigene Maße' : ''].filter(Boolean).join(', ');
      z.querySelector('.atGleich').hidden = !eigen.length;
      for (const k of WAND_EIGEN) { const f = z.querySelector(`[data-feld=${k}]`), a = wieAlle(x, k); f.placeholder = a == null || Number.isNaN(a) ? '' : text(a); f.classList.toggle('stdGeaendert', x[k] != null); }
    }
  }
  function waendeBauen() {
    const n = w.waende.length, letzte0 = w.waende[n - 1];
    const ende = (k) => [k, ENDEN[k]];
    const zu = neu('input', { type: 'checkbox', checked: w.zu }); zu.dataset.feld = 'zu';
    zu.onchange = () => { merken(); w.zu = zu.checked; letzte0.ecke = w.zu ? 'aussen' : 'ende'; einpassen = true; waendeBauen(); geaendert(); };
    $('atWaende').replaceChildren(
      ...(n ? [] : [neu('p', { className: 'hinweis', textContent: 'Rechts mit dem Stift zeichnen, am Stück oder Wand für Wand. Die App macht die Linien gerade.' })]),
      ...w.waende.map((x, i) => {
        const letzte = i === n - 1 && !w.zu, weiter = letzte ? ['ende', 'wand'] : ['aussen', 'innen', 'gerade'];
        const laenge = feld(['l', '', 'm', 1000], x, { placeholder: '?' });
        laenge.querySelector('input').setAttribute('aria-label', `Wand ${i + 1}, Länge an der Wand außen in m`); laenge.append(laenge.querySelector('.einheit'));
        const ecke = auswahl(letzte ? 'Ende' : 'dann kommt', 'ecke', weiter.map(ende), x.ecke, v => { merken(); x.ecke = v; x.winkel ??= 90; einpassen = true; waendeBauen(); geaendert(); }), ohne = letzte || x.ecke === 'gerade';
        if (!ohne) ecke.classList.remove('breit'); else ecke.classList.add('breit');
        const z = neu('div', { className: 'etEinbau atWand' },
          neu('div', { className: 'etZeile' }, neu('button', { type: 'button', className: 'atKopf', title: 'Nur diese Wand ändern', onclick: () => { auf = auf === i ? null : i; waehlen(i); wandZeigen(); } }, neu('b', { textContent: `Wand ${i + 1}` }), neu('span', { className: 'atAnders' })), laenge),
          neu('div', { className: 'atDetails' }, neu('p', { className: 'hinweis', textContent: 'Nur für diese Wand. Leere Felder gelten wie bei allen.' }), neu('div', { className: 'keilRaster' }, ...FELDER.wand.map(f => feld(f, x)),
            auswahl('Blech', 'art', Object.entries(ARTEN), x.art || 'attika', v => { merken(); if (v === 'anschluss') x.art = v; else delete x.art; geaendert(); }), ecke, ...(ohne ? [] : [feld(['winkel', 'Eckwinkel', '°', 1], x)])),
            neu('div', { className: 'etZeile' }, neu('button', { type: 'button', className: 'klein atGleich', textContent: 'Wie alle', title: 'Eigene Maße dieser Wand entfernen', onclick: () => { merken(); for (const k of WAND_EIGEN) delete x[k]; waendeBauen(); geaendert(); } }), neu('button', { type: 'button', className: 'klein warn', textContent: 'Wand entfernen', onclick: () => radieren(i) }))));
        z.dataset.wand = i;
        z.addEventListener('focusin', () => waehlen(i));
        return z;
      }),
      ...(n && !w.zu ? [auswahl('Anfang an Wand 1', 'anfang', [ende('ende'), ende('wand')], w.anfang, v => { merken(); w.anfang = v; geaendert(); })] : []),
      ...(n > 2 ? [neu('label', { className: 'haken' }, zu, 'Umlauf geschlossen, die letzte Wand trifft wieder auf die erste')] : []),
      neu('button', { type: 'button', id: 'atWandDazu', className: 'klein', textContent: n ? 'Wand dazu' : 'Ohne Zeichnen: Wand eintippen', onclick: () => {
        merken();
        if (n && !w.zu) { letzte0.ecke = 'aussen'; letzte0.winkel ??= 90; }
        w.waende.push({ l: null, ecke: w.zu ? 'aussen' : 'ende', winkel: 90 });
        einpassen = true; waendeBauen(); geaendert(); $('atWaende').querySelector(`[data-wand="${n}"] [data-feld=l]`).focus();
      } }));
  }
  function waehlen(i, zeigen = false) {
    if (gewaehlt === i && !zeigen) return;
    gewaehlt = i;
    for (const z of $('atWaende').querySelectorAll('[data-wand]')) z.classList.toggle('aktiv', Number(z.dataset.wand) === i);
    if (zeigen && auf !== i && document.activeElement?.closest?.('#atMasse') == null) { auf = i; wandZeigen(); } // im Plan angetippt: aufklappen
    // hochkant stehen die Wände unter dem Plan: dort nicht hinrollen, sonst verschwindet das Feld im Plan
    if (zeigen && i != null && matchMedia('(min-width: 861px)').matches) $('atWaende').querySelector(`[data-wand="${i}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    zeichnen();
  }

  // ---------- v85: Zeichnen ----------
  const stand = () => JSON.stringify({ g: { waende: w.waende, zu: w.zu, anfang: w.anfang, richtung: w.richtung }, sicht, offen, getauscht });
  function merken() { verlauf.push(stand()); if (verlauf.length > 50) verlauf.shift(); leisteZeigen(); }
  function zurueck() {
    const v = verlauf.pop(); if (!v) return;
    const a = JSON.parse(v); Object.assign(w, a.g); sicht = a.sicht; offen = a.offen; getauscht = a.getauscht; gewaehlt = auf = null;
    leisteZeigen(); waendeBauen(); geaendert();
  }
  function leisteZeigen() {
    for (const b of $('atWerkzeug').querySelectorAll('[data-at]')) b.classList.toggle('aktiv', b.dataset.at === werkzeug);
    $('atTauschen').disabled = !w?.waende.length; $('atZurueck').disabled = !verlauf.length;
  }
  for (const b of $('atWerkzeug').querySelectorAll('[data-at]')) b.onclick = () => { werkzeug = b.dataset.at; leisteZeigen(); };
  $('atZurueck').onclick = zurueck;
  $('atTauschen').onclick = () => { merken(); getauscht = true; verschieben(umkehren(w)); gewaehlt = auf = null; waendeBauen(); geaendert(); };
  const verschieben = (p) => { if (sicht) { sicht.mx -= p[0]; sicht.my -= p[1]; } offen = offen.map(s => s.map(q => [q[0] - p[0], q[1] - p[1]])); };
  const mm = (q) => { const r = bild.getBoundingClientRect(); return [sicht.mx + (q[0] - r.width / 2) / sicht.f, sicht.my - (q[1] - r.height / 2) / sicht.f]; };
  /** Hauswände, die eine Attika berühren, übernehmen; die übrigen bleiben stehen, bis eine dazukommt */
  const anlegen = () => { let n = 0; offen = offen.filter(s => { const t = hauswandAnlegen(w, s, FANG / sicht.f); n += t; return !t; }); return n; };
  function strichFertig(px) {
    const punkte = px.map(mm), je = 1 / sicht.f;
    if (werkzeug === 'weg') { for (const q of px) { const t = trefferBei(q); if (t) { radieren(t); return; } } return; }
    merken();
    let meldung = '';
    if (werkzeug === 'haus') {
      const neue = hauswandStrich(punkte, je);
      if (!neue.length) { verlauf.pop(); leisteZeigen(); return; }
      offen.push(...neue);
      if (w.waende.length && !anlegen()) meldung = 'Die Hauswand berührt die Attika noch nicht.';
    } else {
      const vorher = w.waende.length, e = attikaStrich(w, punkte, FANG * je, je);
      if (e.text || (!vorher && !w.waende.length)) { verlauf.pop(); leisteZeigen(); if (e.text) toast(e.text); zeichnen(); return; }
      verschieben(e.verschoben);
      if (!getauscht && !w.waende.some(x => pos(x.l))) verschieben(ausrichten(w));
      anlegen();
    }
    gewaehlt = auf = null; waendeBauen(); geaendert();
    if (meldung) toast(meldung);
  }
  /** was = Wandnummer oder {haus: Nummer, 'anfang' oder 'ende'} oder {offen: Nummer} */
  function radieren(was) {
    merken();
    let e = {};
    if (was.offen != null) offen.splice(was.offen, 1); else if (was.haus != null) hauswandWeg(w, was.haus); else { e = wandWeg(w, was.wand ?? was); verschieben(e.verschoben); }
    gewaehlt = auf = null; waendeBauen(); geaendert();
    if (e.text) toast(e.text);
  }
  const dicke = (i = null) => { const x = { ...w, ...Object.fromEntries(i == null ? [] : eigenAn(w.waende[i]).map(k => [k, w.waende[i][k]])) }; return (pos(x.mauer) ? x.mauer : 300) + (x.ueber || 0) + (ueberInnen(x) || 0); };
  const hausDicke = () => Math.max(dicke() * 0.55, 200);
  function trefferBei(q) {
    const p = mm(q), nah = 22 / sicht.f, D = dicke(), HA = hausDicke(), l = lage(w);
    const ab = (a, r, lang, n, d0, d1) => { const v = [p[0] - a[0], p[1] - a[1]], u = v[0] * r[0] + v[1] * r[1], d = v[0] * n[0] + v[1] * n[1]; return Math.hypot(Math.max(0, -u, u - lang), Math.max(0, d0 - d, d - d1)); };
    const ziele = l.map((e, i) => [ab(e.P, e.r, e.l, e.innen, 0, dicke(i)), { wand: i }]);
    l.forEach((e, i) => { if (e.art === 'anschluss') ziele.push([ab(e.P, e.r, e.l, e.innen, -HA, 0), { haus: i }]); });
    if (!w.zu && l.length) for (const [wo, e, P, v] of [['anfang', l[0], l[0].P, -1], ['ende', l[l.length - 1], l[l.length - 1].Q, 1]]) if ((wo === 'anfang' ? w.anfang : w.waende[l.length - 1].ecke) === 'wand') ziele.push([ab(P, e.r.map(x => x * v), HA, e.innen, -D, 2 * D), { haus: wo }]);
    offen.forEach(([a, b], i) => { const lang = Math.hypot(b[0] - a[0], b[1] - a[1]), r = [(b[0] - a[0]) / lang, (b[1] - a[1]) / lang]; ziele.push([ab(a, r, lang, [-r[1], r[0]], 0, 0), { offen: i }]); });
    const z = ziele.sort((a, b) => a[0] - b[0])[0];
    return z && z[0] <= nah ? z[1] : null;
  }
  const punkt = (e) => { const r = bild.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  bild.addEventListener('pointerdown', (e) => { if (!w || strich || (e.pointerType === 'mouse' && e.button)) return; document.activeElement?.blur?.(); strich = { id: e.pointerId, px: [punkt(e)] }; try { bild.setPointerCapture(e.pointerId); } catch { /* Zeiger schon weg */ } e.preventDefault(); });
  bild.addEventListener('pointermove', (e) => { if (strich?.id !== e.pointerId) return; for (const c of e.getCoalescedEvents?.() || []) strich.px.push(punkt(c)); strich.px.push(punkt(e)); zeichnen(); });
  const los = (e, gilt) => {
    if (strich?.id !== e.pointerId) return;
    const px = strich.px; strich = null;
    const weite = Math.max(...px.map(q => Math.hypot(q[0] - px[0][0], q[1] - px[0][1])));
    if (!gilt) { zeichnen(); return; }
    if (weite >= 12) { strichFertig(px); return; }
    const t = trefferBei(px[0]);
    if (werkzeug === 'weg') { if (t) radieren(t); } else waehlen(t?.wand ?? (typeof t?.haus === 'number' ? t.haus : null), true);
  };
  bild.addEventListener('pointerup', (e) => los(e, true)); bild.addEventListener('pointercancel', (e) => los(e, false));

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

  function rechnen() {
    plan = null;
    const fehlt = attikaFehlt(w), zeile = (t, art) => neu('p', { textContent: t, className: 'et-' + art });
    let grund = fehlt.length ? `Es fehlt noch: ${fehlt.join(', ')}.` : '';
    if (!grund) try { plan = attikaplan(w); } catch (e) { grund = e.message; }
    if (plan) { einpassen = true; offen = []; }
    $('atOk').disabled = !plan;
    const p = $('atHalter').querySelector('[data-feld=last]'); if (p) p.placeholder = text(haltekraftStandard(w));
    if (!plan) $('atHinweise').replaceChildren(zeile(grund, fehlt.length ? 'hinweis' : 'warnung'));
    else {
      const e = plan.ergebnis, l = e.leisten.map(x => `${x.stueck} ${x.name}`);
      $('atHinweise').replaceChildren(zeile(`${e.bleche.length} Bleche, Zuschnitt ${text(Math.round(e.p.zuschnitt) / 10)} cm, zusammen ${text(e.meter / 1000)} m${l.length ? `. ${l.join(', ')}` : ''}.`, 'gut'), ...e.hinweise.map(x => zeile(x.text, x.art)));
    }
    leisteZeigen(); zeichnen();
  }
  const FARBE = { attika: '#1f3a5f', anschluss: '#2e7d4f', wahl: '#d97706', haus: '#333' };
  function zeichnen() {
    const r = bild.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (!r.width || !w) return;
    bild.width = Math.round(r.width * dpr); bild.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, r.width, r.height);
    sicht ||= LEER();
    const X = (q) => [r.width / 2 + (q[0] - sicht.mx) * sicht.f, r.height / 2 - (q[1] - sicht.my) * sicht.f], l = lage(w), orte = [];
    if (plan) { // fertig gerechnet: der echte Plan
      const teil = r.width < 560 ? plan.planTeil : plan, R = teil.rahmen;
      if (einpassen && !strich) { sicht = { f: Math.min((r.width - 16) / (R.maxX - R.minX), (r.height - 16) / (R.maxY - R.minY)), mx: (R.minX + R.maxX) / 2, my: (R.minY + R.maxY) / 2 }; einpassen = false; }
      const [cx, cy] = X([(R.minX + R.maxX) / 2, (R.minY + R.maxY) / 2]);
      ctx.save(); ctx.translate(cx, cy); verwahrungZeichnen(ctx, { ...teil, elemente: teil.elemente.filter(e => !e.wand) }, sicht.f, 0.35); ctx.restore();
      for (const e of plan.elemente.filter(x => x.wand)) orte.push([e.wand - 1, ...X([e.x, e.y])]);
      if (gewaehlt != null && l[gewaehlt]) zug([l[gewaehlt].P, l[gewaehlt].Q].map(X), FARBE.wahl, 5);
    } else {
      const HA = hausDicke(), ecken = [...l.flatMap(e => [e.P, e.Q]), ...offen.flat()].map(X);
      if (l.length && !strich && (einpassen || ecken.some(q => q[0] < 20 || q[1] < 20 || q[0] > r.width - 20 || q[1] > r.height - 20))) {
        const xs = l.flatMap(e => [e.P[0], e.Q[0]]), ys = l.flatMap(e => [e.P[1], e.Q[1]]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        sicht = { f: Math.min((r.width - 200) / Math.max(x1 - x0, 2000), (r.height - 130) / Math.max(y1 - y0, 2000)), mx: (x0 + x1) / 2, my: (y0 + y1) / 2 };
      }
      einpassen = false;
      raster(r);
      const bandVon = (i) => Math.max(dicke(i), 9 / sicht.f), dick = Math.max(HA, 12 / sicht.f);
      l.forEach((e, i) => {
        const band = bandVon(i);
        const wahl = i === gewaehlt, farbe = wahl ? FARBE.wahl : FARBE[e.art], g = (u, d) => X([e.P[0] + e.r[0] * u + e.innen[0] * d, e.P[1] + e.r[1] * u + e.innen[1] * d]);
        ctx.beginPath(); [g(0, 0), g(e.l, 0), g(e.l, band), g(0, band)].forEach((q, k) => ctx[k ? 'lineTo' : 'moveTo'](...q)); ctx.closePath(); ctx.globalAlpha = 0.24; ctx.fillStyle = farbe; ctx.fill(); ctx.globalAlpha = 1;
        zug([g(0, 0), g(e.l, 0)], farbe, wahl ? 5 : 3.5);
        if (e.art === 'anschluss') haus(g(0, 0), g(e.l, 0), e.innen.map((v, k) => (k ? v : -v)), dick * sicht.f);
        orte.push([i, ...g(e.l / 2, -(e.art === 'anschluss' ? dick : 0) - (26 + 20 * Math.abs(e.innen[0])) / sicht.f)]);
      });
      if (!w.zu && l.length) for (const [an, e, P, v, band] of [[w.anfang, l[0], l[0].P, -1, bandVon(0)], [w.waende[l.length - 1].ecke, l[l.length - 1], l[l.length - 1].Q, 1, bandVon(l.length - 1)]]) {
        if (an !== 'wand') continue;
        const q = (d) => X([P[0] + e.innen[0] * d, P[1] + e.innen[1] * d]), n = [e.r[0] * v, -e.r[1] * v];
        haus(q(-1.3 * band), q(2.3 * band), n, dick * sicht.f); ctx.beginPath(); ctx.arc(...q(0), 7, 0, 7); ctx.strokeStyle = '#b3261e'; ctx.lineWidth = 2; ctx.stroke();
      }
      for (const [a, b] of offen) { const A = X(a), B = X(b), L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; haus(A, B, [(B[1] - A[1]) / L, -(B[0] - A[0]) / L], dick * sicht.f); }
      if (l.length) { const e = l.reduce((a, b) => (b.l > a.l ? b : a)), m = (d) => X([e.P[0] + e.r[0] * e.l * 0.25 + e.innen[0] * d, e.P[1] + e.r[1] * e.l * 0.25 + e.innen[1] * d]); schrift('innen', ...m(bandVon(l.indexOf(e)) + 18 / sicht.f)); if (e.art !== 'anschluss') schrift('außen', ...m(-16 / sicht.f)); }
      else if (!strich) schrift(werkzeug === 'haus' ? 'Hier die Hauswand zeichnen.' : 'Hier den Grundriss der Attika zeichnen.', r.width / 2, r.height / 2, 18);
    }
    if (strich) zug(strich.px, werkzeug === 'haus' ? FARBE.haus : werkzeug === 'weg' ? '#b3261e' : FARBE.attika, werkzeug === 'haus' ? 5 : 3);
    felderImPlan(orte, r);
  }
  function zug(l, farbe, breite) { ctx.beginPath(); l.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](...q)); ctx.strokeStyle = farbe; ctx.lineWidth = breite; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.setLineDash([]); ctx.stroke(); }
  function schrift(t, x, y, hoehe = 14) { ctx.fillStyle = '#6b7380'; ctx.font = `${hoehe}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y); }
  function raster(r) { ctx.strokeStyle = '#eef1f5'; ctx.lineWidth = 1; ctx.beginPath(); for (let x = 25; x < r.width; x += 25) { ctx.moveTo(x, 0); ctx.lineTo(x, r.height); } for (let y = 25; y < r.height; y += 25) { ctx.moveTo(0, y); ctx.lineTo(r.width, y); } ctx.stroke(); }
  /** Schraffierte Hauswand entlang a-b, n zeigt in die Wand hinein (alles in Bildpunkten) */
  function haus(a, b, n, d) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.max(1, Math.round(L / 11)), g = (u, v) => [a[0] + (b[0] - a[0]) * u + n[0] * v, a[1] + (b[1] - a[1]) * u + n[1] * v];
    for (let i = 0; i < t; i++) zug([g(i / t, 0), g((i + 1) / t, d)], '#8a93a0', 1);
    zug([g(0, 0), g(0, d), g(1, d), g(1, 0), g(0, 0)], FARBE.haus, 1.5);
  }
  // Wandlängen als Felder im Plan
  function felderImPlan(orte, r) {
    chips.forEach((c, i) => { if (!orte.some(o => o[0] === i)) c.hidden = true; }); // ein Feld mit Cursor nie kurz ausblenden, es verlöre ihn
    const belegt = [], eng = (a, von, bis) => Math.max(von, Math.min(bis, a));
    for (const [i, x0, y0] of orte) {
      let c = chips[i];
      if (!c) {
        c = chips[i] = neu('input', { className: 'etMass', inputMode: 'decimal', autocomplete: 'off', placeholder: '?', title: `Wand ${i + 1}, Länge in m` });
        c.dataset.mass = 'l' + i; c.setAttribute('aria-label', c.title); $('atMasse').append(c);
        c.addEventListener('focus', () => { c.select(); waehlen(i, true); }); c.addEventListener('blur', () => geaendert());
        c.addEventListener('input', () => { w.waende[i].l = c.value.trim() ? (lesen(c.value) ?? NaN) * 1000 : null; einpassen = true; geaendert(); });
        c.addEventListener('keydown', (q) => { if (q.key === 'Enter') { q.preventDefault(); c.blur(); } });
      }
      const l = w.waende[i].l;
      if (c !== document.activeElement) c.value = Number.isNaN(l) ? '' : text(l == null ? null : l / 1000);
      let x = eng(x0, 37, r.width - 37), y = eng(y0, 19, r.height - 19);
      const frei = (a, b) => !belegt.some(q => Math.abs(q[0] - a) < 72 && Math.abs(q[1] - b) < 36);
      for (let k = 1; !frei(x, y) && k < 12; k++) y = eng(y + (k % 2 ? 1 : -1) * k * 18, 19, r.height - 19);
      belegt.push([x, y]);
      c.style.left = `${x - 35}px`; c.style.top = `${y - 17}px`; c.hidden = !!strich; c.classList.toggle('fehlt', !pos(l)); c.classList.toggle('aktiv', i === gewaehlt);
    }
  }

  new ResizeObserver(() => { if (dlg.open && w) { einpassen ||= !!plan; zeichnen(); } }).observe(bild);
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
    ziel = el; felder = []; werkzeug = 'attika'; sicht = null; gewaehlt = auf = null; strich = null; offen = []; verlauf = []; getauscht = false; einpassen = true;
    $('atHauswand').replaceChildren();
    w = JSON.parse(JSON.stringify({ ...(el ? ATTIKA_STANDARD : standard()), material: material(), ...(el?.werte || {}) }));
    $('atOk').textContent = el ? 'Übernehmen' : 'Aufs Blatt';
    dlg.showModal(); felderBauen(); rechnen();
  };
}
