// v91 (Stefan, 02.01.2027): Fenster zur Kaminverwahrung im Ziegeldach und zur Kaminverkleidung.
// Verwahrung: gefragt wird die Lage der Latten, Knick, N1, V1 und V2 rechnet die App daraus. Von Hand geänderte Werte bleiben stehen, leeren stellt das Rechnen wieder her.
// Verkleidung: Löcher der Abdeckung in der Draufsicht einzeichnen, verschieben, mischen. Feste Maße sind zugeklappt.
import { ZK_STANDARD, ZK_NAME, zkMasse, zkFehlt, zkNeu, ziegelkaminRechnen, ausLattung, latteHinten, ziegelVorne, lochFehler } from './ziegelkamin.js';
import { zuschnitt as blechZuschnitt } from './ziegelkaminbild.js';

const $ = (id) => document.getElementById(id), G = Math.PI / 180;
const komma = (x) => (x == null || !Number.isFinite(x) ? '' : String(Math.round(x * 100) / 100).replace('.', ','));
const neu = (tag, mehr = {}, ...kinder) => { const e = Object.assign(document.createElement(tag), mehr); e.append(...kinder); return e; };

export const ZK_SYMBOL = {
  verwahrung: '<svg viewBox="0 0 100 90"><path d="M6 78L94 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="5 3"/><path d="M14 76L34 63Q40 59 40 52V38 M88 24L70 36Q63 40 63 32V22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><path d="M43 56V8H60V45" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
  verkleidung: '<svg viewBox="0 0 100 90"><path d="M22 20H78V28H22Z M28 28V80 M72 28V54L28 80" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><path d="M36 14H64V20 M36 14V20 M6 88L94 36 M36 34H42 M48 34H54 M60 34H66" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
};

/** dienste: { zahlAus, leiste, eigene, quellen, fertig(werte, ziel, name) } aus app.js. Liefert dialog(teil, element) */
export function ziegelkaminfenster({ zahlAus, leiste, eigene, quellen, fertig }) {
  const fenster = $('dlgZiegelkamin'), schluessel = () => (teil === 'verkleidung' ? 'kaminverkleidung' : 'ziegelverwahrung'), werk = () => ZK_STANDARD[teil];
  let ziel = null, teil = 'verwahrung', frei = new Set(), ziegelFrei = false, lattung = null, lattungFehler = '', loecher = [], gewaehlt = -1, werkzeug = 'schieben', strich = null, zug = null, stein = [0, 0];
  const felder = () => [...fenster.querySelectorAll('input[data-mass]')], feld = (k) => fenster.querySelector(`[data-mass=${k}]`);
  const std = leiste('zkStandard', felder, werk, quellen, schluessel, () => Object.keys(werk()));
  const roh = () => Object.fromEntries(felder().map(i => [i.dataset.mass, zahlAus(i.value, true)]));
  const verw = () => teil === 'verwahrung';
  function lesen() {
    const w = { teil, ...roh() };
    if (!verw()) return { ...w, loecher: loecher.map(l => ({ ...l })) };
    return { ...w, ziegel: $('zkWahl').value === 'ja', knick: $('zkWahl').value === 'ja' ? 'neben' : 'vor', ...(lattung && !frei.has('n1') && lattung.stuetz ? { stuetz: lattung.stuetz } : {}) };
  }

  // ---------- Verwahrung: aus der Lattung rechnen ----------
  function rechnen() {
    lattung = null; lattungFehler = '';
    if (!verw()) return;
    const w = roh(), setzen = (k, x) => { if (!frei.has(k) && feld(k) !== document.activeElement) feld(k).value = komma(x); }; // ein geleertes Feld bleibt leer, solange man darin schreibt
    setzen('n2', w.neigung);
    if (['tiefe', 'neigung', 'lattweite', 'lv'].every(k => w[k] > 0) && w.neigung >= 7 && w.neigung <= 65 && w.lattweite >= 15) {
      if (!ziegelFrei) $('zkWahl').value = ziegelVorne(w) ? 'ja' : 'nein';
      setzen('lh', latteHinten(w));
      try { lattung = ausLattung({ ...w, lh: zahlAus(feld('lh').value, true), ziegel: $('zkWahl').value === 'ja' }); } catch (e) { lattungFehler = e.message; }
    } else setzen('lh', null);
    for (const k of ['k', 'n1', 'v1', 'v2']) setzen(k, lattung?.[k]);
  }

  /** Schnitt durch den Kamin, maßstäblich aus den Angaben. Solange etwas fehlt, mit Beispielwerten */
  function skizze() {
    const s = $('zkSkizze'); s.hidden = !verw();
    if (s.hidden) return;
    const w = lesen(), ganz = ['tiefe', 'neigung', 'lattweite', 'lv', 'k', 'n1', 'v1', 'v2'].every(k => w[k] > 0) && !lattungFehler, zahl = (k) => (ganz ? ' ' + komma(w[k]) : '');
    let q = w; if (!ganz) { q = { tiefe: 50, neigung: 35, lattweite: 34.5, daemmung: 2, zugabe: 2.25, lv: w.ziegel ? 28 : 11, ziegel: w.ziegel }; q.lh = latteHinten(q); q = { ...q, ...ausLattung(q) }; }
    const A = q.neigung * G, ca = Math.cos(A), sa = Math.sin(A), z = (q.zugabe || q.daemmung) / ca, T = q.tiefe / ca, L = q.lattweite, neben = w.ziegel, u = q.lh > 0 ? q.lh : latteHinten(q);
    const P = (a, h = 0) => [a * ca - h * sa, -(a * sa + h * ca)], d = (...p) => p.map((a, i) => (i ? 'L' : 'M') + a.map(x => x.toFixed(2)).join(' ')).join('');
    const kn = neben ? q.k - z : -q.k - z, W = q.v2 * G, KN = P(kn, 0.4), langV = neben ? q.v1 + q.k * ca / Math.cos(W) : q.v1 - q.k, E = [KN[0] - langV * Math.cos(W), KN[1] + langV * Math.sin(W)];
    const teile = [], latte = (o, farbe = '#dcb878') => teile.push(`<path d="${d(P(o - 5, 0), P(o, 0), P(o, -3), P(o - 5, -3))}Z" fill="${farbe}" stroke="#8a6a2f" stroke-width=".3"/>`);
    const ziegel = (o, von = o + 3.6 - 42) => { const h = (a) => 3.2 * (o + 3.6 - a) / 42; teile.push(`<path d="${d(P(von, h(von)), P(o + 3.6, 0.2), P(o + 3.6, 1.6), P(von, h(von) + 1.8))}Z" fill="#c97b55" stroke="#7d452c" stroke-width=".3"/>`); };
    for (let o = -q.lv + 5; o > -q.lv - 2 * L; o -= L) { latte(o); if (o < -q.lv || neben) ziegel(o); }
    for (let o = -q.lv + 5 + L; o < T - 1; o += L) teile.push(`<path d="${d(P(o - 5, 0), P(o, 0), P(o, -3), P(o - 5, -3))}Z" fill="none" stroke="#b08a45" stroke-width=".4" stroke-dasharray="1.4 1"/>`);
    let hoch = T + u; while (hoch < T + z + 3 / Math.tan((90 - q.neigung) / 2 * G)) { latte(hoch); hoch += L; }
    const stuetz = lattung?.stuetz && ganz ? lattung.stuetz : !ganz && q.stuetz ? q.stuetz : null;
    for (let i = 0; i < 2; i++) { latte(hoch + i * L); if (i || !stuetz) ziegel(hoch + i * L, i ? undefined : Math.max(T + 10, hoch + 3.6 - 42)); }
    if (stuetz) latte(T + stuetz, '#e08a3c');
    const auf = 14, vf = P(-z)[0], yf = neben ? KN[1] + (KN[0] - vf) * Math.tan(W) : P(-z, 0.4)[1], R0 = P(T + z, 0.4), RE = P(T + z + q.n1, 0.4), blech = 'fill="none" stroke="#1f5f86" stroke-width="1.1" stroke-linejoin="round"';
    const kopf = R0[1] - 30, k0 = P(0), k1 = P(T);
    teile.unshift(`<path d="${d([k0[0], P(0, -3)[1]], [k0[0], kopf], [k1[0], kopf], [k1[0], P(T, -3)[1]])}Z" fill="#eee7dd" stroke="#8a8f98" stroke-width=".4"/>`);
    teile.push(`<path d="${d([vf, yf - auf], [vf, yf], ...(neben ? [] : [KN]), E)} ${d([R0[0], R0[1] - auf], R0, RE)}" ${blech}/>`, `<path d="${d([vf, yf], ...(neben ? [KN] : []), R0)}" ${blech} stroke-dasharray="2 1.4"/>`, `<circle cx="${KN[0]}" cy="${KN[1]}" r="1.5" fill="#c62828"/>`);
    const text = (p, t, farbe, an = 'middle') => `<text x="${p[0].toFixed(1)}" y="${p[1].toFixed(1)}" fill="${farbe}" text-anchor="${an}">${t}</text>`, GR = '#2e7d32', BL = '#1f5f86';
    const mass = (a, b, h, t, farbe) => `<path d="${d(P(a, h), P(b, h))} ${d(P(a, h - 1.5), P(a, h + 1.5))} ${d(P(b, h - 1.5), P(b, h + 1.5))}" stroke="${farbe}" stroke-width=".5" fill="none"/>` + text([P((a + b) / 2, h)[0] + 2, P((a + b) / 2, h)[1] + 6.5], t, farbe, 'start');
    teile.push(mass(-q.lv, 0, -7, 'A' + zahl('lv'), GR), mass(T, T + u, -7, 'B' + zahl('lh'), GR), mass(-z - q.v1, -z, -28, 'V1' + zahl('v1'), BL), mass(T + z, T + z + q.n1, -28, 'N1' + zahl('n1'), BL));
    teile.push(`<path d="${d(KN, [KN[0] - 9, KN[1] - 15])}" stroke="#c62828" stroke-width=".4" fill="none"/>`, text([KN[0] - 9, KN[1] - 16.5], 'Knick', '#c62828', 'end'));
    if (stuetz) { const p = P(T + stuetz - 2.5, -1.5); teile.push(`<path d="${d(p, [p[0] + 14, p[1] + 9])}" stroke="#b0601a" stroke-width=".4" fill="none"/>`, text([p[0] + 15, p[1] + 11], 'Stützlatte', '#b0601a', 'start')); }
    const ecken = [E, P(-q.lv - L * 1.6, 5), P(-z - q.v1, -34), P(hoch + L, 6), P(T + z + q.n1, -34), [k0[0], kopf], P(hoch + L * 0.6, -20)], x = ecken.map(p => p[0]), y = ecken.map(p => p[1]), x0 = Math.min(...x) - 4, y0 = Math.min(...y) - 3, b = Math.max(...x) + (stuetz ? 32 : 16) - x0, h = Math.max(...y) + 6 - y0;
    s.innerHTML = `<svg viewBox="${[x0, y0, b, h].map(v => v.toFixed(1)).join(' ')}" role="img" aria-label="Schnitt durch den Kamin mit Latten, Ziegeln und Knick" style="display:block;width:100%;height:auto;max-height:38vh;margin:0 auto;stroke:none;font:${(b / 30).toFixed(1)}px sans-serif">${teile.join('')}</svg>${ganz ? '' : '<p class="hinweis" style="text-align:center;margin:0">Beispielbild, bis alle Maße da sind</p>'}`;
  }

  // ---------- Verkleidung: Löcher in der Draufsicht ----------
  const plan = $('zkPlan'), halbeRund = (v) => Math.round(v * 2) / 2;
  const steinMass = () => { const w = roh(); return [w.breite, w.tiefe]; };
  const form = (l, mehr) => { const [B, T] = stein; return l.art === 'eckig' ? `<rect x="${l.x - l.b / 2}" y="${T - l.y - l.t / 2}" width="${l.b}" height="${l.t}" rx="${Math.min(l.r || 0, l.b / 2, l.t / 2)}" ${mehr}/>` : `<circle cx="${l.x}" cy="${T - l.y}" r="${l.d / 2}" ${mehr}/>`; };
  const ganzes = (l) => (l.art === 'eckig' ? [l.b, l.t, l.x, l.y] : [l.d, l.x, l.y]).every(Number.isFinite);
  function planZeichnen() {
    const [B, T] = stein, da = B > 0 && T > 0, rand = 6.25; // Abdeckung steht ringsum 62,5 über
    $('zkPlanLeer').hidden = da; plan.style.display = da ? 'block' : 'none';
    if (!da) return;
    const f = Math.max(B, T) + 2 * rand, teile = [`<rect x="${-rand}" y="${-rand}" width="${B + 2 * rand}" height="${T + 2 * rand}" fill="#d39470" stroke="#111" stroke-width="${f / 250}"/>`, `<rect x="0" y="0" width="${B}" height="${T}" fill="#e6d3c8" stroke="#777" stroke-dasharray="${f / 60}" stroke-width="${f / 300}"/>`,
      `<path d="M${B / 2} 0V${T}M0 ${T / 2}H${B}" stroke="#a98" stroke-width="${f / 500}" stroke-dasharray="${f / 90}"/>`];
    loecher.forEach((l, i) => {
      if (!ganzes(l)) return;
      teile.push(form(l, `fill="#fff" stroke="${i === gewaehlt ? '#1f5f86' : '#111'}" stroke-width="${f / (i === gewaehlt ? 110 : 180)}"`), `<text x="${l.x}" y="${T - l.y + f / 50}" text-anchor="middle" fill="#111" style="font:${f / 18}px sans-serif;stroke:none">${i + 1}</text>`);
      if (i === gewaehlt) teile.push(`<path d="M0 ${T - l.y}H${l.x - (l.art === 'eckig' ? l.b : l.d) / 2}M${l.x} ${T}V${T - l.y + (l.art === 'eckig' ? l.t : l.d) / 2}" stroke="#2e7d32" stroke-width="${f / 220}"/>`);
    });
    if (strich) teile.push(form(ausStrich(), `fill="none" stroke="#1f5f86" stroke-width="${f / 150}"`));
    teile.push(`<text x="${B / 2}" y="${T + rand - f / 90}" text-anchor="middle" fill="#111" style="font:${f / 24}px sans-serif;stroke:none">vorne (Traufe)</text>`);
    plan.setAttribute('viewBox', `${-rand - f / 100} ${-rand - f / 100} ${B + 2 * rand + f / 50} ${T + 2 * rand + f / 50}`); plan.innerHTML = teile.join('');
    for (const b of $('zkWerkzeug').querySelectorAll('button[data-wz]')) b.classList.toggle('aktiv', b.dataset.wz === werkzeug);
  }
  const ausStrich = () => {
    const [a, b] = strich, dx = Math.abs(a[0] - b[0]), dy = Math.abs(a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], tipp = Math.max(dx, dy) < 2, klein = halbeRund(Math.min(15, Math.min(...stein) / 2));
    return werkzeug === 'rund' ? { art: 'rund', d: tipp ? klein : Math.max(3.5, halbeRund(Math.max(dx, dy))), x: halbeRund(m[0]), y: halbeRund(m[1]) } : { art: 'eckig', b: tipp ? klein : Math.max(3.5, halbeRund(dx)), t: tipp ? klein : Math.max(3.5, halbeRund(dy)), r: 2, x: halbeRund(m[0]), y: halbeRund(m[1]) };
  };
  const punkt = (e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(plan.getScreenCTM().inverse()); return [p.x, stein[1] - p.y]; };
  plan.addEventListener('pointerdown', (e) => {
    if (strich || zug || (e.pointerType === 'mouse' && e.button)) return;
    e.preventDefault(); document.activeElement?.blur?.(); // Tastatur zu, sonst verdeckt sie den Plan
    const q = punkt(e); try { plan.setPointerCapture(e.pointerId); } catch { /* Zeiger schon weg */ }
    if (werkzeug !== 'schieben') { strich = Object.assign([q, q], { id: e.pointerId }); planZeichnen(); return; }
    gewaehlt = loecher.findLastIndex(l => ganzes(l) && Math.abs(q[0] - l.x) <= (l.b ?? l.d) / 2 + 1 && Math.abs(q[1] - l.y) <= (l.t ?? l.d) / 2 + 1);
    if (gewaehlt >= 0) zug = { id: e.pointerId, dx: loecher[gewaehlt].x - q[0], dy: loecher[gewaehlt].y - q[1], start: q, los: false };
    liste(); planZeichnen();
  });
  plan.addEventListener('pointermove', (e) => {
    if (strich?.id === e.pointerId) { strich[1] = punkt(e); planZeichnen(); return; }
    if (zug?.id !== e.pointerId) return;
    const q = punkt(e), l = loecher[gewaehlt];
    if (!zug.los && Math.hypot(q[0] - zug.start[0], q[1] - zug.start[1]) < 1) return; // antippen verschiebt nicht
    zug.los = true;
    [['x', q[0] + zug.dx, stein[0]], ['y', q[1] + zug.dy, stein[1]]].forEach(([k, v, g]) => { l[k] = Math.abs(v - g / 2) < 1 ? g / 2 : Math.min(g, Math.max(0, halbeRund(v))); });
    lochWerte(); planZeichnen(); pruefen();
  });
  const los = (e, weg) => {
    if (strich?.id === e.pointerId) { const l = ausStrich(); strich = null; if (!weg && loecher.length < 6) { loecher.push(l); gewaehlt = loecher.length - 1; werkzeug = 'schieben'; } liste(); planZeichnen(); pruefen(); } else if (zug?.id === e.pointerId) zug = null;
  };
  plan.addEventListener('pointerup', (e) => los(e, false)); plan.addEventListener('pointercancel', (e) => los(e, true));
  for (const b of $('zkWerkzeug').querySelectorAll('button[data-wz]')) b.onclick = () => { werkzeug = b.dataset.wz; planZeichnen(); };
  const LOCHFELDER = (l) => [...(l.art === 'eckig' ? [['b', 'Breite'], ['t', 'Tiefe'], ['r', 'Radius']] : [['d', 'Durchmesser']]), ['x', 'links bis Mitte'], ['y', 'vorne bis Mitte']];
  function liste() {
    $('zkLochliste').replaceChildren(...loecher.map((l, i) => {
      const knopf = (t, titel, tun) => neu('button', { type: 'button', className: 'klein', textContent: t, title: titel, onclick: (e) => { e.stopPropagation(); tun(); liste(); planZeichnen(); pruefen(); } });
      const z = neu('div', { className: 'zkLoch' + (i === gewaehlt ? ' gewaehlt' : '') }, neu('b', { textContent: `Loch ${i + 1}, ${l.art === 'eckig' ? 'eckig' : 'rund'}` }),
        ...LOCHFELDER(l).map(([k, t]) => { const e = neu('input', { className: 'filter', inputMode: 'decimal', autocomplete: 'off', value: komma(l[k]), oninput: () => { l[k] = zahlAus(e.value, true) ?? NaN; planZeichnen(); } }); e.dataset.loch = k; return neu('label', {}, t + ' ', neu('span', { className: 'einheit', textContent: 'cm' }), e); }),
        neu('span', { className: 'zkLochKnoepfe' }, knopf('mittig', 'Loch in die Mitte vom Kaminstein setzen', () => { l.x = stein[0] / 2; l.y = stein[1] / 2; }), knopf('Entfernen', 'Dieses Loch entfernen', () => { loecher.splice(i, 1); gewaehlt = -1; })));
      z.addEventListener('focusin', () => { if (gewaehlt === i) return; gewaehlt = i; [...$('zkLochliste').children].forEach((c, n) => c.classList.toggle('gewaehlt', n === i)); planZeichnen(); });
      return z;
    }));
  }
  const lochWerte = () => { const z = $('zkLochliste').children[gewaehlt]; if (z) for (const i of z.querySelectorAll('input[data-loch]')) i.value = komma(loecher[gewaehlt][i.dataset.loch]); };
  /** Ändert sich der Kaminstein, bleiben mittige Löcher mittig */
  function steinNeu() {
    const s = steinMass(); if (s[0] === stein[0] && s[1] === stein[1]) return;
    if (s.every(v => v > 0)) { for (const l of loecher) ['x', 'y'].forEach((k, i) => { if (stein[i] > 0 && Math.abs(l[k] - stein[i] / 2) < 0.01) l[k] = s[i] / 2; }); stein = s; if (loecher.length) liste(); }
    planZeichnen();
  }

  // ---------- Fenster ----------
  function pruefen() {
    std.pruefen();
    const w = lesen(), fehlt = zkFehlt(w), h = $('zkHinweis');
    let text = '', gut = false, falsch = false;
    if (lattungFehler) { text = lattungFehler; falsch = true; } else if (fehlt.length) text = 'Es fehlt noch: ' + fehlt.join(', ') + '.';
    else {
      try {
        const e = ziegelkaminRechnen(w);
        text = [...(lattung && !frei.has('n1') ? lattung.hinweise : []), e.bleche.filter(b => !/rechts/.test(b.name)).map(b => `${b.name.replace(' links', '')} ${blechZuschnitt(b).join(' x ')}`).join(', ') + ' mm.', ...e.hinweise].join(' ');
        gut = true;
      } catch (e) { text = e.message; falsch = true; }
    }
    if (!gut && !falsch && !verw() && stein.every(v => v > 0)) { const f = lochFehler(loecher, ...stein); if (f) { text = f; falsch = true; } }
    h.textContent = text; h.classList.toggle('fehler', falsch);
    $('zkOk').disabled = !gut;
    const t = felder().filter(i => i.closest('#zkFest')).map(i => `${i.closest('label').firstChild.textContent.split(',')[0].trim()} ${i.value || '?'}`);
    $('zkFest').querySelector('summary').textContent = `Feste Maße: ${t.join(', ')} cm`;
    return gut ? w : null;
  }
  function raster(werte) {
    for (const [g, ort] of [['offen', 'zkRaster'], ['ergebnis', 'zkErgebnisRaster'], ['fest', 'zkFestRaster']]) $(ort).replaceChildren(...zkMasse({ teil }).filter(m => m[3] === g).map(([k, name, einheit]) => {
      const i = neu('input', { className: 'filter', inputMode: 'decimal', autocomplete: 'off', value: komma(werte[k]) }); i.dataset.mass = k;
      return neu('label', {}, name + ' ', neu('span', { className: 'einheit', textContent: einheit }), i);
    }));
  }
  const allesNeu = () => { rechnen(); skizze(); if (!verw()) steinNeu(); pruefen(); };
  fenster.addEventListener('input', (e) => {
    const k = e.target.dataset?.mass;
    if (['k', 'n1', 'n2', 'v1', 'v2', 'lh'].includes(k)) { if (e.target.value.trim()) frei.add(k); else frei.delete(k); }
    if (e.target === $('zkWahl')) ziegelFrei = true;
    allesNeu();
  });
  fenster.addEventListener('focusout', (e) => { const k = e.target.dataset?.mass; if (k && verw() && !e.target.value.trim() && fenster.open) setTimeout(() => fenster.open && allesNeu()); });
  $('zkAbbrechen').onclick = () => fenster.close();
  $('zkOk').onclick = () => { const w = pruefen(); if (!w) return; fenster.close(); fertig(w, ziel, ZK_NAME[teil]); };

  return function dialog(art, el = null) {
    ziel = el; teil = art; frei = new Set(); ziegelFrei = false; gewaehlt = -1; werkzeug = 'schieben'; strich = zug = null; stein = [0, 0]; loecher = [];
    const werte = el ? zkNeu(el.werte) : { ...werk(), ...eigene(schluessel()) };
    $('zkTitel').textContent = ZK_NAME[teil]; $('zkWahlText').hidden = $('zkErgebnis').hidden = !verw(); $('zkLoecher').hidden = verw(); $('zkFest').open = false; $('zkErgebnis').open = true;
    raster(werte);
    if (verw()) {
      if (el) {
        ziegelFrei = true; $('zkWahl').value = werte.ziegel ? 'ja' : 'nein';
        // Was vom gerechneten Wert abweicht, war von Hand geändert
        const auto = (() => { try { const lh = latteHinten(werte); return { lh, n2: werte.neigung, ...ausLattung({ ...werte, lh: werte.lh || lh }) }; } catch { return {}; } })();
        for (const k of ['lh', 'k', 'n1', 'n2', 'v1', 'v2']) if (werte[k] > 0 && Math.abs(werte[k] - (auto[k] ?? 0)) > 0.051) frei.add(k);
      } else $('zkWahl').value = 'nein';
    } else { loecher = (werte.loecher || []).map(l => ({ ...l })); stein = steinMass(); liste(); planZeichnen(); }
    $('zkOk').textContent = el ? 'Übernehmen' : 'Zeichnen';
    allesNeu();
    fenster.showModal();
  };
}
