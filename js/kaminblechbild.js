// v80: PDF-Seiten zu den Anschlussblechen am Kamin: Übersicht mit Maßen, danach Brust, Seiten und Nacken im Maßstab.
import { HINTEN, QUERFALZ, kaminMasse, ueberlappung, blechElemente, rahmenVon, grad } from './kaminblech.js';
import { titel, tabelle, absaetze } from './einteilungsbild.js';
import { MATERIAL } from './einteilung.js';
import { verwahrungZeichnen } from './kaminkeil.js';

const zahl = (x, n = 0) => x.toFixed(n).replace('.', ',').replace(/,0+$/, '');
const MASSSTAB = [5, 6, 7.5, 8, 9, 10, 12.5, 15, 20, 25, 30, 40, 50];
const LINIEN = 'Schwarz schneiden, rot kanten, blau Quetschfalte. Durchgezogen nach vorne, gestrichelt nach hinten. Blick auf die Oberseite, oben = First. Bemaßt ist das Maß am Bau in mm, der Umriss enthält den Biegeabzug.';

function uebersicht(ctx, nr, k, e) {
  const p = k.werte, n = k.bleche.length - (p.hinten === 'keil' ? 4 : 3), ue = k.quer === 'zusatz' ? p.ueber : 0, fall = p.links * Math.tan(k.K.ds), fallR = p.rechts * Math.tan(k.K.ds);
  titel(ctx, `Kamin ${nr}: Anschlussbleche`, `${HINTEN[p.hinten]}, Dachneigung ${zahl(p.neigung, 1)}°`);
  // Draufsicht in der Dachebene
  const lap = ueberlappung(p, p.neigung), unten = -p.vorne - 160, oben = p.tiefe + p.nacken + ue + 160, f = Math.min(1500 / (p.links + p.breite + p.rechts), 1330 / (oben - unten));
  const mx = (p.breite + p.rechts - p.links) / 2, X = (x, y) => [860 + (x - mx) * f, 150 + (oben - y) * f];
  const zug = (q, farbe, breite, strich = []) => { ctx.strokeStyle = farbe; ctx.lineWidth = breite; ctx.setLineDash(strich); ctx.beginPath(); q.forEach((c, i) => (i ? ctx.lineTo(...X(...c)) : ctx.moveTo(...X(...c)))); ctx.stroke(); };
  const flaeche = (q, farbe) => { ctx.fillStyle = farbe; ctx.beginPath(); q.forEach((c, i) => (i ? ctx.lineTo(...X(...c)) : ctx.moveTo(...X(...c)))); ctx.closePath(); ctx.fill(); };
  const T = p.tiefe, B = p.breite, l = -p.links, r = B + p.rechts, Q = T + p.nacken;
  ctx.lineCap = ctx.lineJoin = 'round';
  flaeche([[0, 0], [B, 0], [B, T], [0, T]], '#d9d3ca');
  if (p.hinten === 'keil') { const s = [[0, T], [B, T], [B / 2, T + p.keiltiefe], [0, T]]; flaeche(s, '#dbe8f4'); zug(s, '#c62828', 4); zug([[B / 2, T], [B / 2, Q]], '#111111', 8); }
  zug([[0, 0], [B, 0], [B, T], [0, T], [0, 0]], '#c62828', 4);
  for (const x of [l, r]) zug([[x, unten], [x, oben]], '#111111', 8);
  for (const x of p.falze) zug([[x, unten], [x, 0]], '#111111', 8);
  zug([[l, -p.abfall], [0, 0]], '#111111', 6); zug([[r, -p.abfall], [B, 0]], '#111111', 6); zug([[l, T - fall], [0, T]], '#111111', 6); zug([[r, T - fallR], [B, T]], '#111111', 6);
  zug([[l, Q], [r, Q]], '#111111', 6); if (ue) zug([[l, Q + ue], [r, Q + ue]], '#8a8f98', 3, [14, 12]);
  zug([[l, -p.vorne], [r, -p.vorne]], '#111111', 6); if (ue) zug([[l, ue - p.vorne], [r, ue - p.vorne]], '#8a8f98', 3, [14, 12]);
  const xs = [l, ...p.falze, r], orte = k.bleche.slice(0, n).map((_, i) => [(xs[i] + xs[i + 1]) / 2, -(p.abfall + p.vorne) / 2]);
  orte.push([l / 2, T / 2], [B + p.rechts / 2, T / 2], ...(p.hinten === 'keil' ? [[B * 0.12, T + p.nacken * 0.7], [B * 0.88, T + p.nacken * 0.7]] : [[B / 2, T + p.nacken / 2]]));
  ctx.setLineDash([]); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  orte.forEach((o, i) => { const [x, y] = X(...o); ctx.beginPath(); ctx.arc(x, y, 30, 0, 2 * Math.PI); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = '#111111'; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = '#111111'; ctx.font = 'bold 34px sans-serif'; ctx.fillText(String(k.bleche[i].nr), x, y); });
  ctx.fillStyle = '#111111'; ctx.font = '34px sans-serif'; ctx.fillText('Kamin', ...X(B / 2, T / 2));
  ctx.font = '26px sans-serif'; ctx.textAlign = 'left'; ctx.fillText('Draufsicht in der Dachebene, oben = First' + (ue ? '. Gestrichelt: hier endet das untere Blech unter dem oberen' : ''), 90, 1540);
  // rechts Maße und Teile
  const x = 1760, masse = [['Kamin, Breite x Tiefe in der Dachfläche', `${zahl(B)} x ${zahl(T)}`], ['Kamin bis Längsfalz links und rechts', `${zahl(p.links)} und ${zahl(p.rechts)}`], ...kaminMasse(p, p.neigung).map(([s, name]) => [name, zahl(p[s], 1)])];
  let y = tabelle(ctx, x, 130, [['Maße am Bau in mm', 820], ['', 280, 1]], masse, 27);
  y = tabelle(ctx, x, y + 24, [['Nr.', 90], ['Blech', 560], ['Zuschnitt mm', 450, 1]], k.bleche.map(s => { const a = s.kontur.map(q => q[0]), b = s.kontur.map(q => q[1]); return [s.nr, s.name, `${Math.ceil(Math.max(...a) - Math.min(...a))} x ${Math.ceil(Math.max(...b) - Math.min(...b))}`]; }), 27);
  const loeten = ['zink', 'kupfer'].includes(e.w.material);
  absaetze(ctx, [
    [`Querfalz: ${QUERFALZ[k.quer]}.` + (ue ? ` Zusatzhaftstreifen, Zuschnitt rund 80 mm, auf das untere Blech ${loeten ? 'auflöten' : 'befestigen und abdichten'}. Es läuft ${zahl(ue)} mm unter das obere und endet im Wasserfalz (umlegen, nicht einschneiden).` : ` Die Bleche liegen ${zahl(lap)} mm übereinander.`)],
    [`Biegeabzug Schröder POS3000: ${zahl(k.abzug, 1)} mm je Kantung bei ${zahl(p.dicke, 2)} mm ${MATERIAL[e.w.material].name}.`],
    ...(p.hinten === 'keil' ? [[`Kehle am Keil ${grad(k.K.kehle)} Gefälle. Der Falz zu den Seitenblechen fällt nach außen (${zahl(fall)} mm links, ${zahl(fallR)} mm rechts).`]] : []),
    ['In der Scharenliste enden die Scharen am Querfalz, mit Überlappung und Umschlag.'],
    ...k.hinweise.map(t => [t, '#b3261e'])], x, y + 40, 1110);
}

export function blechSeite(ctx, name, bleche, text, linien = LINIEN, hoehen = true) {
  let M, teile, b, h;
  for (M of MASSSTAB) {
    const f = 10 / M;
    teile = bleche.map(s => { const el = blechElemente(s, 21 / f), r = rahmenVon(el); return { s, el, r, w: (r.maxX - r.minX) * f, h: (r.maxY - r.minY) * f }; });
    b = teile.reduce((a, t) => a + t.w, 0) + (teile.length - 1) * 50; h = 0;
    const unten = Math.min(...teile.map(t => t.r.minY)), oben = Math.max(...teile.map(t => t.r.maxY)); // Kaminkante überall auf gleicher Höhe
    if (hoehen) for (const t of teile) { t.r.minY = unten; t.r.maxY = oben; } h = (hoehen ? oben - unten : Math.max(...teile.map(t => t.r.maxY - t.r.minY))) * f;
    if (b <= 2790 && h <= 1310) break;
  }
  const f = 10 / M, luecke = (2790 - b) / (teile.length + 1) + (teile.length > 1 ? 50 * (teile.length - 1) / (teile.length + 1) : 0);
  titel(ctx, name, `Maßstab 1:${zahl(M, 1)} auf A4 quer. 1:1 in der DXF`);
  let x = 90 + luecke;
  for (const t of teile) {
    ctx.save(); ctx.translate(x + t.w / 2, 120 + 1310 / 2);
    const el = t.el;
    ctx.fillStyle = '#f6f4ef'; const mx = (t.r.minX + t.r.maxX) / 2, my = (t.r.minY + t.r.maxY) / 2;
    ctx.beginPath(); t.s.kontur.forEach(([a, c], i) => (i ? ctx.lineTo((a - mx) * f, (my - c) * f) : ctx.moveTo((a - mx) * f, (my - c) * f))); ctx.closePath(); ctx.fill();
    verwahrungZeichnen(ctx, { elemente: el, rahmen: t.r }, f, 0.75);
    ctx.restore();
    ctx.fillStyle = '#111111'; ctx.font = 'bold 36px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(`${t.s.nr}  ${t.s.name}`, x + t.w / 2, 1468);
    x += t.w + luecke;
  }
  absaetze(ctx, [[text + ' ' + linien]], 90, 1530, 2790);
}

/** Vier Seiten je Kamin */
export function kaminSeiten(kamine, e) {
  return kamine.filter(k => k.ergebnis).flatMap(({ nr, ergebnis: k }) => {
    const art = (t) => k.bleche.filter(s => s.name.startsWith(t)), seite = (t, name, text) => (ctx) => blechSeite(ctx, `Kamin ${nr}: ${name}`, art(t), text);
    return [(ctx) => uebersicht(ctx, nr, k, e),
      seite('Brust', 'Brust', 'Quetschfalz: Lochung auf der Kantlinie, Falte 3 mm versetzt. Kaminecke: Die Quetschfalte liegt hinter der Brust am Kamin. Unten am Querfalz nach hinten umschlagen.'),
      seite('Seiten', 'Seitenbleche', 'Vorne drei Stellwinkel, der Rest ist halbiert. Vorne Oberfalz, hinten Unterfalz 30, am Kamin 20.'),
      seite('Nacken', 'Nacken', 'Falz zur Seite 30 + 10, am Kamin 20 + 10.' + (k.werte.hinten === 'keil' ? ' Mittelfalz links Unterfalz, rechts Oberfalz.' : ''))];
  });
}
