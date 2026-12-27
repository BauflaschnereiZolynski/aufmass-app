// Verschnitt (v75, Stefan 22.12.2026): Bleche teilen und die Teile auf Tafeln vom Band verteilen.
// Reine Rechnung ohne Bildschirm. Längen in Metern, Breiten in Zentimetern; gerechnet wird in ganzen Millimetern bzw. Zehntelmillimetern.

import { posWert } from './zuschnitt.js';

export const BAENDER_STANDARD = [100, 65]; // cm
export const TEILEN_AB = 4;                // m, längstes Blech
export const VORGABE = { baender: [100, 65], weitere: [], teilen: true, max: TEILEN_AB, ueber: 0 };

const mm = (m) => Math.round(m * 1000);
const zehntel = (cm) => Math.round(cm * 100); // 1/10 mm

/** Gespeicherte Einstellung prüfen und ergänzen */
export function einstellung(e) {
  const zahl = (x, von, bis, sonst) => (typeof x === 'number' && x >= von && x <= bis ? x : sonst);
  const breiten = (l, sonst) => (Array.isArray(l) ? [...new Set(l.filter(b => b >= 5 && b <= 300))].sort((a, b) => b - a) : [...sonst]);
  return {
    baender: breiten(e?.baender, BAENDER_STANDARD),
    weitere: breiten(e?.weitere, []).filter(b => !BAENDER_STANDARD.includes(b)),
    teilen: e?.teilen !== false,
    max: zahl(e?.max, 0.5, 20, TEILEN_AB),
    ueber: zahl(e?.ueber, 0, 50, 0),
  };
}

/** Länge als Text: 2,85 oder 2,775 (Millimeter nur, wenn nötig) */
export function laengeMm(m) {
  const w = mm(m);
  return (w / 1000).toFixed(w % 10 ? 3 : 2).replace('.', ',');
}
/** Breite in cm als Text, höchstens zwei Nachkommastellen */
export const breiteText = (cm) => String(Math.round(cm * 100) / 100).replace('.', ',');
/** Bandbreite als Text: ab 1 m in Metern */
export const bandText = (cm) => (cm >= 100 ? `${breiteText(cm / 100)} m` : `${breiteText(cm)} cm`);
const schluessel = (m) => String(mm(m));

/**
 * Eine Länge teilen. teilung: Angabe am Kantteil { aus: true } oder { wunsch: { '5700': [4, 1.7] } }.
 * v81 (Stefan, 27.12.2026): { anzahl: { '15000': 3 } } teilt in genau so viele gleiche Stücke, 1 = nicht teilen.
 * Ohne Angabe gleich lange Stücke bis e.max, mit anzahl genau so viele. Je Stoß kommt die Überlappung einmal dazu (nicht bei der Wunschteilung).
 */
export function teilen(laenge, e, teilung, anzahl = 0) {
  if (teilung?.aus) return [laenge];
  const w = teilung?.wunsch?.[schluessel(laenge)];
  if (Array.isArray(w) && w.length) return [...w];
  const L = mm(laenge), max = mm(e.max), ue = Math.round(e.ueber * 10), fest = anzahlVon(teilung, laenge);
  if (fest === 1 || (!fest && (!e.teilen || L <= max || max <= ue))) return [laenge];
  const n = fest || anzahl || Math.ceil((L - ue) / (max - ue));
  // aufgerundet auf ganze Millimeter, damit zusammen nichts fehlt
  return Array.from({ length: n }, () => Math.ceil((L + (n - 1) * ue) / n) / 1000);
}

/**
 * Wunschteilung lesen: "4 + 1,7" oder "2 x 2,85". Zahlen bis 20 sind Meter, darüber Zentimeter.
 * Fehlt etwas bis zur Länge, kommt der Rest als letztes Stück dazu. Ergebnis { stuecke } oder { fehler }.
 */
export function wunschLesen(text, laenge) {
  const stuecke = [];
  for (const t of String(text || '').toLowerCase().replace(/\s/g, '').replace(/m(?=$|\+)/g, '').split('+')) {
    const m = t.match(/^(?:(\d{1,2})[x×*])?(\d+(?:[.,]\d+)?)$/);
    if (!m) return { fehler: 'Bitte so eingeben: 4 + 1,7 oder 2 x 2,85.' };
    const z = parseFloat(m[2].replace(',', '.')), n = m[1] ? +m[1] : 1;
    const w = z > 20 ? z / 100 : z;
    if (!(w > 0) || n < 1) return { fehler: 'Bitte so eingeben: 4 + 1,7 oder 2 x 2,85.' };
    for (let i = 0; i < n; i++) stuecke.push(w);
  }
  if (stuecke.length > 40) return { fehler: 'Das sind zu viele Stücke.' };
  const summe = stuecke.reduce((a, b) => a + mm(b), 0), rest = mm(laenge) - summe;
  if (rest > 5) stuecke.push(rest / 1000);
  // etwas mehr ist erlaubt (Überlappung an den Stößen), höchstens 50 cm je Stoß
  else if (-rest > Math.max(5, (stuecke.length - 1) * 500)) return { fehler: `Die Stücke sind zusammen ${laengeMm(summe / 1000)} m, das Blech hat ${laengeMm(laenge)} m.` };
  return { stuecke };
}
/** Neue Angabe am Kantteil mit (oder ohne) Wunsch für diese Länge */
export function wunschSetzen(teilung, laenge, stuecke) {
  const wunsch = { ...(teilung?.wunsch || {}) };
  if (stuecke?.length) wunsch[schluessel(laenge)] = stuecke; else delete wunsch[schluessel(laenge)];
  const t = { ...(teilung?.anzahl ? { anzahl: teilung.anzahl } : {}), ...(Object.keys(wunsch).length ? { wunsch } : {}) };
  return Object.keys(t).length ? t : null;
}
/** v81: feste Stückzahl für diese Länge oder 0 */
export function anzahlVon(teilung, laenge) { const n = teilung?.anzahl?.[schluessel(laenge)]; return Number.isInteger(n) && n > 0 && n <= 40 ? n : 0; }
export function anzahlSetzen(teilung, laenge, n) { return { ...(teilung || {}), anzahl: { ...(teilung?.anzahl || {}), [schluessel(laenge)]: n } }; }
export const wunschVon = (teilung, laenge) => teilung?.wunsch?.[schluessel(laenge)] || null;

/** Stücke als Text: "2 × 2,85" oder "4,00 + 1,70" */
export function stueckeText(stuecke) {
  const g = [];
  for (const s of stuecke) { const l = g[g.length - 1]; if (l && mm(l.s) === mm(s)) l.n++; else g.push({ s, n: 1 }); }
  return g.map(x => (x.n > 1 || g.length === 1 ? `${x.n} × ` : '') + laengeMm(x.s)).join(' + ');
}

/**
 * Kantliste in Stücke auflösen.
 * liste: Zeilen aus zuschnitt.kantliste(); abschnitte(k) liefert [{ stueck, laenge }] mit Zugabe in Metern.
 * anzahl: { Länge in mm: Stückzahl } für Längen, die die App von selbst teilt.
 * Ergebnis { teile: [{ pos, z, laenge, stueck }], zeilen: [{ pos, z, laenge, stueck, stuecke, selbst }], ohne: [pos] }
 */
export function stuecke(liste, abschnitte, e, anzahl = {}) {
  const teile = [], zeilen = [], ohne = [];
  for (const k of liste) {
    const ab = abschnitte(k).filter(a => a.laenge > 0 && a.stueck > 0);
    if (!(k.z > 0) || !ab.length) { ohne.push(k.pos); continue; }
    for (const a of ab) {
      const s = teilen(a.laenge, e, k.el?.teilung, anzahl[mm(a.laenge)]);
      zeilen.push({ pos: k.pos, z: k.z, laenge: a.laenge, stueck: a.stueck, stuecke: s, selbst: s.length > 1 && !wunschVon(k.el?.teilung, a.laenge) && !anzahlVon(k.el?.teilung, a.laenge) });
      for (const l of s) {
        const da = teile.find(t => t.pos === k.pos && mm(t.laenge) === mm(l));
        if (da) da.stueck += a.stueck; else teile.push({ pos: k.pos, z: k.z, laenge: l, stueck: a.stueck });
      }
    }
  }
  return { teile, zeilen, ohne };
}

// ---------- Tafeln belegen ----------
// Tafel = Stück vom Band. Darauf liegen Bahnen in Längsrichtung nebeneinander, in jeder Bahn Teile hintereinander. So lässt
// sich alles mit geraden Schnitten trennen: ablängen, längs spalten, Bahnen auf Länge schneiden. Viele Durchläufe mit
// leicht veränderter Reihenfolge, der beste zählt. Der Zufall ist fest vorgegeben: gleiche Liste, gleiches Ergebnis.
// Generatoren: jeder yield ist eine Pause, damit die Rechnung das Fenster nicht aufhält.

function* belegen(teile, baender, max, laeufe) {
  const arten = teile.map(t => ({ pos: t.pos, l: mm(t.laenge), z: zehntel(t.z), n: t.stueck })).sort((a, b) => b.l - a.l || b.z - a.z || posWert(a.pos) - posWert(b.pos));
  if (!arten.length) return null;
  const breiten = baender.map(zehntel), groesste = Math.max(...breiten);
  if (arten.some(a => a.z > groesste)) return null;
  // Ein Teil, das länger bleiben soll, bestimmt seine Tafel selbst
  const grenze = Math.max(mm(max), arten[0].l);
  const nachFlaeche = arten.map((_, i) => i).sort((a, b) => arten[b].z * arten[b].l - arten[a].z * arten[a].l);
  let saat = 7;
  const zufall = () => (saat = (saat * 16807) % 2147483647) / 2147483647;

  // Bahn der Breite von Art "erste" so füllen, dass möglichst viel Fläche belegt ist
  const bahnFuellen = (rest, L, erste) => {
    const w = arten[erste].z, wahl = [];
    const k = nachFlaeche.filter(i => rest[i] - (i === erste ? 1 : 0) > 0 && arten[i].z <= w && arten[i].l <= L - arten[erste].l);
    let best = null, schritte = 0;
    const suche = (j, frei, fl) => {
      if (!best || fl > best.fl) best = { fl, wahl: wahl.map(x => [...x]) };
      if (j >= k.length || ++schritte > 150) return;
      const i = k[j], a = arten[i];
      for (let c = Math.min(rest[i] - (i === erste ? 1 : 0), Math.floor(frei / a.l)); c >= 0; c--) {
        if (c) wahl.push([i, c]);
        suche(j + 1, frei - c * a.l, fl + c * a.l * a.z);
        if (c) wahl.pop();
      }
    };
    suche(0, L - arten[erste].l, arten[erste].l * w);
    const da = best.wahl.find(x => x[0] === erste);
    if (da) da[1]++; else best.wahl.push([erste, 1]);
    return best;
  };
  const tafelFuellen = (vorher, L, B, erste) => {
    if (arten[erste].z > B) return null;
    const rest = [...vorher], bahnen = [];
    let frei = B, fl = 0, muss = erste;
    for (;;) {
      let best = null;
      for (let i = 0; i < arten.length; i++) {
        if (muss != null ? i !== muss : !(rest[i] > 0 && arten[i].z <= frei && arten[i].l <= L)) continue;
        const f = bahnFuellen(rest, L, i);
        const g = f.fl / (L * arten[i].z) * (0.8 + 0.4 * zufall()) * (1 + 0.15 * arten[i].z / B);
        if (!best || g > best.g) best = { g, i, f };
      }
      if (!best) break;
      muss = null;
      for (const [i, c] of best.f.wahl) rest[i] -= c;
      bahnen.push({ z: arten[best.i].z, wahl: best.f.wahl });
      frei -= arten[best.i].z; fl += best.f.fl;
    }
    return { L, B, bahnen, rest, nutz: fl / (L * B) };
  };

  let bester = null;
  for (let lauf = 0; lauf < laeufe; lauf++) {
    if (lauf) yield;
    let rest = arten.map(a => a.n), fl = 0;
    const tafeln = [];
    if (bester && lauf >= laeufe * 0.15) {
      // Bisher Bestes verbessern: zwei bis fünf Tafeln auflösen (schlecht belegte eher) und neu verteilen
      const weg = new Set(bester.tafeln.map((t, i) => [zufall() * (1.4 - t.nutz), i]).sort((a, b) => b[0] - a[0]).slice(0, 2 + Math.floor(zufall() * 4)).map(x => x[1]));
      rest = arten.map(() => 0);
      bester.tafeln.forEach((t, i) => {
        if (weg.has(i)) { for (const b of t.bahnen) for (const [a, n] of b.wahl) rest[a] += n; } else { tafeln.push(t); fl += t.L * t.B; }
      });
    }
    while (rest.some(n => n > 0) && (!bester || fl <= bester.fl)) {
      const erste = rest.findIndex(n => n > 0), L0 = arten[erste].l; // das längste offene Teil ist immer dabei
      const offen = [...new Set(arten.filter((_, i) => rest[i] > 0).map(a => a.l)), 0];
      const laengen = new Set([L0]);
      const nimm = () => offen[Math.floor(zufall() * offen.length)];
      for (let v = 0; v < 40 && laengen.size < 9; v++) { const s = nimm() + nimm() + nimm(); if (s > L0 && s <= grenze) laengen.add(s); }
      let best = null;
      for (const L of laengen) for (const B of breiten) {
        const t = tafelFuellen(rest, L, B, erste);
        const wert = t ? t.nutz * (0.97 + 0.06 * zufall()) : 0;
        if (t && (!best || wert > best.wert)) best = { wert, t };
      }
      rest = best.t.rest; fl += best.t.L * best.t.B;
      tafeln.push(best.t);
    }
    if (rest.some(n => n > 0)) continue; // schon schlechter als der beste Durchlauf
    if (!bester || fl < bester.fl || (fl === bester.fl && tafeln.length <= bester.tafeln.length)) bester = { fl, tafeln };
  }
  return planAus(arten, bester);
}

// Ergebnis lesbar machen, gleiche Tafeln zusammenfassen
function planAus(arten, { fl, tafeln }) {
  const gleich = new Map();
  for (const t of tafeln) {
    const bahnen = t.bahnen.map(b => ({
      z: b.z / 100,
      teile: b.wahl.map(([i, n]) => ({ pos: arten[i].pos, z: arten[i].z / 100, laenge: arten[i].l / 1000, n })).sort((a, c) => c.laenge - a.laenge || posWert(a.pos) - posWert(c.pos)),
    })).sort((a, c) => c.z - a.z || posWert(a.teile[0].pos) - posWert(c.teile[0].pos));
    const k = JSON.stringify([t.L, t.B, bahnen]);
    if (gleich.has(k)) gleich.get(k).anzahl++;
    else gleich.set(k, { anzahl: 1, laenge: t.L / 1000, breite: t.B / 100, rest: (t.B - t.bahnen.reduce((s, b) => s + b.z, 0)) / 100, bahnen });
  }
  const liste = [...gleich.values()].sort((a, b) => b.laenge - a.laenge || b.breite - a.breite);
  const meter = {};
  for (const t of liste) meter[t.breite] = (meter[t.breite] || 0) + t.anzahl * t.laenge;
  return { tafeln: liste, anzahl: tafeln.length, meter, flaeche: fl / 1e7, ausnutzung: arten.reduce((s, a) => s + a.l * a.z * a.n, 0) / fl };
}

/**
 * Teile auf Bänder verteilen (Generator, das Ergebnis kommt mit return).
 * Ergebnis { baender: [{ breite, passt, zuBreit: [pos], ...plan }], gemischt: plan | null, beste: Bandbreite | 'gemischt' | null, empfehlung: plan | null }
 * plan: { tafeln: [{ anzahl, laenge, breite, rest, bahnen: [{ z, teile: [{ pos, z, laenge, n }] }] }], anzahl, meter: { Breite: m }, flaeche, ausnutzung }
 */
export function* optimieren(teile, baender, max = TEILEN_AB, laeufe = 200) {
  const zeilen = [];
  for (const breite of baender) {
    const zuBreit = [...new Set(teile.filter(t => zehntel(t.z) > zehntel(breite)).map(t => t.pos))].sort((a, b) => posWert(a) - posWert(b));
    const p = zuBreit.length ? null : yield* belegen(teile, [breite], max, laeufe);
    zeilen.push({ breite, passt: !!p, zuBreit, ...p });
  }
  let beste = null;
  for (const z of zeilen) if (z.passt && (!beste || z.flaeche < beste.flaeche - 1e-9)) beste = z;
  let gemischt = baender.length > 1 ? yield* belegen(teile, baender, max, laeufe) : null;
  if (gemischt && (Object.keys(gemischt.meter).length < 2 || (beste && gemischt.ausnutzung < beste.ausnutzung + 0.005))) gemischt = null; // erst ab einem halben Prozentpunkt lohnt das zweite Band
  return { baender: zeilen, gemischt, beste: gemischt ? 'gemischt' : beste?.breite ?? null, empfehlung: gemischt || beste };
}

// ---------- Alles zusammen ----------
const VON = 2600, BIS = 3000;   // mm: kürzere Teilung um 2,80 m, die die App von sich aus probiert
// Erst wenn die angezeigte Ausnutzung um einen Prozentpunkt steigt, denn jede Teilung ist ein Stoß mehr
const lohnt = (neu, alt) => Math.round(neu * 100) > Math.round(alt * 100) && neu - alt > 0.005;

// Andere Stückzahlen für eine Länge, die die App ohnehin teilt
function andereTeilung(L, e) {
  const normal = teilen(L, e).length, ue = Math.round(e.ueber * 10), l = [];
  for (let n = 2; n <= 40; n++) {
    const s = (mm(L) + (n - 1) * ue) / n;
    if (s >= VON && s <= BIS && s <= mm(e.max) && n !== normal) l.push(n);
  }
  return l.slice(0, 2);
}

/**
 * Die ganze Rechnung (Generator): Kantliste -> { stk, erg, hinweise, kuerzer: [Länge in m] }.
 * Teilt die App ein Blech von selbst, probiert sie auch Stücke um 2,80 m und nimmt sie, wenn es sich lohnt.
 */
export function* rechnen(liste, abschnitte, e) {
  const basis = stuecke(liste, abschnitte, e);
  if (!basis.teile.length || !e.baender.length) return { stk: basis, erg: { baender: [], gemischt: null, beste: null, empfehlung: null }, hinweise: [], kuerzer: [] };
  // Große Listen brauchen je Durchlauf länger, dafür zählt der einzelne Durchlauf weniger
  const n = basis.teile.length * Math.sqrt(basis.teile.reduce((s, t) => s + t.stueck, 0));
  const laeufe = Math.max(40, Math.min(1500, Math.round(120000 / n)));
  const probe = (stk, viele) => belegen(stk.teile, e.baender, e.max, viele);

  let stk = basis, kuerzer = [];
  if (e.teilen) {
    // die größten selbst geteilten Längen, höchstens drei
    const flaeche = new Map();
    for (const z of basis.zeilen) if (z.selbst) flaeche.set(mm(z.laenge), (flaeche.get(mm(z.laenge)) || 0) + z.z * z.laenge * z.stueck);
    const wahl = [...flaeche].sort((a, b) => b[1] - a[1]).map(([l]) => ({ l, n: andereTeilung(l / 1000, e) })).filter(x => x.n.length).slice(0, 3);
    let varianten = [{}];
    for (const w of wahl) varianten = varianten.flatMap(v => [v, ...w.n.map(k => ({ ...v, [w.l]: k }))]);
    if (varianten.length > 1) {
      const start = yield* probe(basis, laeufe);
      const kurz = [];
      for (const v of varianten.slice(1)) {
        const s = stuecke(liste, abschnitte, e, v), p = yield* probe(s, Math.ceil(laeufe / 4));
        if (p) kurz.push({ v, s, p });
      }
      kurz.sort((a, b) => b.p.ausnutzung - a.p.ausnutzung);
      let best = null;
      for (const k of start ? kurz.slice(0, 3) : []) {
        const p = yield* probe(k.s, laeufe);
        if (lohnt(p.ausnutzung, start.ausnutzung) && (!best || p.ausnutzung > best.p.ausnutzung)) best = { ...k, p };
      }
      if (best) { stk = best.s; kuerzer = Object.keys(best.v).map(l => l / 1000).sort((a, b) => b - a); }
    }
  }
  const erg = yield* optimieren(stk.teile, e.baender, e.max, laeufe);

  // Zuschnitt knapp zu breit: etwas schmaler, und ein Streifen mehr passt ins Band. Nur nennen, wenn es wirklich Blech spart.
  const hinweise = [], gesagt = new Set();
  if (erg.empfehlung) for (const breite of Object.keys(erg.empfehlung.meter).map(Number).sort((a, b) => b - a)) for (const t of stk.teile) {
    if (gesagt.has(t.pos) || gesagt.size >= 3) continue;
    const B = zehntel(breite), z = zehntel(t.z), k = Math.floor(B / z), soll = Math.floor(B / (k + 1) / 10) * 10; // ganze Millimeter
    const stueck = stk.teile.filter(x => x.pos === t.pos).reduce((s, x) => s + x.stueck, 0);
    if (k < 1 || z - soll > 50 || stueck <= k) continue;
    gesagt.add(t.pos);
    const p = yield* probe({ teile: stk.teile.map(x => (x.pos === t.pos ? { ...x, z: soll / 100 } : x)) }, Math.ceil(laeufe / 2));
    const spart = erg.empfehlung.flaeche - (p?.flaeche ?? Infinity);
    if (spart > 0.03 * erg.empfehlung.flaeche) hinweise.push(`Pos. ${t.pos}: Mit Z ${breiteText(soll / 100)} statt ${breiteText(t.z)} passen ${k + 1} statt ${k} Streifen ins Band ${bandText(breite)}, das spart etwa ${flaecheText(spart)} m² Blech.`);
  }
  return { stk, erg, hinweise, kuerzer };
}
/** Generator ohne Pause zu Ende rechnen */
export function sofort(g) { let r; do r = g.next(); while (!r.done); return r.value; }

export const prozent = (x) => `${Math.round(x * 100)} %`;
export const flaecheText = (m2) => m2.toFixed(1).replace('.', ',');
const bandMeter = (meter) => Object.entries(meter).sort((a, b) => b[0] - a[0]).map(([b, m]) => `${laengeMm(m)} m vom Band ${bandText(+b)}`).join(' und ');

/**
 * Textzeilen für Fenster und PDF: { kopf: [...], fuss: [...] }, jede Zeile { art: 'gut' | 'text' | 'klein', text }.
 * kopf steht über den gezeichneten Tafeln, fuss darunter. Beide leer ohne rechenbare Teile.
 */
export function bericht({ stk, erg, hinweise, kuerzer }, e) {
  const kopf = [], fuss = [];
  if (!stk.teile.length) return { kopf, fuss };
  const p = erg.empfehlung;
  if (p) kopf.push({ art: 'gut', text: `Empfehlung: ${bandMeter(p.meter)}, Ausnutzung ${prozent(p.ausnutzung)}` });
  else kopf.push({ art: 'text', text: e.baender.length ? 'Keine der gewählten Bandbreiten passt für alle Teile.' : 'Bitte mindestens eine Bandbreite anhaken.' });
  const geteilt = new Map();
  for (const z of stk.zeilen) if (z.stuecke.length > 1) {
    const k = `${laengeMm(z.laenge)} m in ${stueckeText(z.stuecke)}`;
    if (!geteilt.has(k)) geteilt.set(k, new Set());
    geteilt.get(k).add(z.pos);
  }
  if (geteilt.size) kopf.push({ art: 'text', text: 'Teilung: ' + [...geteilt].map(([k, pos]) => `${k} (Pos. ${[...pos].join(', ')})`).join('; ') });
  if (kuerzer.length) kopf.push({ art: 'klein', text: `${kuerzer.map(l => laengeMm(l) + ' m').join(' und ')} kürzer geteilt als nötig, weil das Blech dadurch besser ausgenutzt wird.` });
  if (geteilt.size && e.ueber > 0) kopf.push({ art: 'klein', text: `Je Stoß ${breiteText(e.ueber)} cm Überlappung (nicht bei eigenen Längen).` });
  const vergleich = erg.baender.map(b => (b.passt ? `nur Band ${bandText(b.breite)} ${flaecheText(b.flaeche)} m² (${prozent(b.ausnutzung)})` : `Band ${bandText(b.breite)} zu schmal für Pos. ${b.zuBreit.join(', ')}`));
  if (erg.gemischt) vergleich.push(`gemischt ${flaecheText(p.flaeche)} m² (${prozent(p.ausnutzung)})`);
  if (vergleich.length > 1 || (vergleich.length && !p)) fuss.push({ art: 'text', text: 'Blechbedarf im Vergleich: ' + vergleich.join('; ') });
  for (const h of hinweise) fuss.push({ art: 'text', text: h });
  if (stk.ohne.length) fuss.push({ art: 'klein', text: `Nicht mitgerechnet: Pos. ${stk.ohne.join(', ')} (Maß oder Länge fehlt).` });
  return { kopf, fuss };
}
