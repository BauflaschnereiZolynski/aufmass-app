// Verschnitt (v75, Stefan 22.12.2026): Bleche teilen und Streifen auf Bandbreiten verteilen.
// Reine Rechnung ohne Bildschirm. Längen in Metern, Breiten in Zentimetern; gerechnet wird in ganzen Millimetern bzw. Zehntelmillimetern.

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
 * Ohne Angabe gleich lange Stücke bis e.max. Je Stoß kommt die Überlappung einmal dazu (nicht bei der Wunschteilung).
 */
export function teilen(laenge, e, teilung) {
  if (teilung?.aus) return [laenge];
  const w = teilung?.wunsch?.[schluessel(laenge)];
  if (Array.isArray(w) && w.length) return [...w];
  const L = mm(laenge), max = mm(e.max), ue = Math.round(e.ueber * 10);
  if (!e.teilen || L <= max || max <= ue) return [laenge];
  const n = Math.ceil((L - ue) / (max - ue));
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
  return Object.keys(wunsch).length ? { wunsch } : null;
}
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
 * Ergebnis { teile: [{ pos, z, laenge, stueck }], zeilen: [{ pos, z, laenge, stueck, stuecke }], ohne: [pos] }
 */
export function stuecke(liste, abschnitte, e) {
  const teile = [], zeilen = [], ohne = [];
  for (const k of liste) {
    const ab = abschnitte(k).filter(a => a.laenge > 0 && a.stueck > 0);
    if (!(k.z > 0) || !ab.length) { ohne.push(k.pos); continue; }
    for (const a of ab) {
      const s = teilen(a.laenge, e, k.el?.teilung);
      zeilen.push({ pos: k.pos, z: k.z, laenge: a.laenge, stueck: a.stueck, stuecke: s });
      for (const l of s) {
        const da = teile.find(t => t.pos === k.pos && mm(t.laenge) === mm(l));
        if (da) da.stueck += a.stueck; else teile.push({ pos: k.pos, z: k.z, laenge: l, stueck: a.stueck });
      }
    }
  }
  return { teile, zeilen, ohne };
}

// Streifen (Breiten in 1/10 mm) auf möglichst wenige Abschnitte der Bandbreite B verteilen
function packen(streifen, B) {
  const sort = [...streifen].sort((a, b) => b.z - a.z);
  // Weg 1: jeder Streifen dorthin, wo am wenigsten übrig bleibt
  const a = [];
  for (const s of sort) {
    let ziel = null;
    for (const x of a) if (x.rest >= s.z && (!ziel || x.rest < ziel.rest)) ziel = x;
    if (!ziel) { ziel = { rest: B, streifen: [] }; a.push(ziel); }
    ziel.streifen.push(s); ziel.rest -= s.z;
  }
  // Weg 2: jeden Abschnitt so voll wie möglich machen, der breiteste offene Streifen ist immer dabei
  const offen = new Map(); // Breite -> Streifen
  for (const s of sort) { if (!offen.has(s.z)) offen.set(s.z, []); offen.get(s.z).push(s); }
  const b = [];
  const breiten = [...offen.keys()];
  if (breiten.length > 1 && breiten.length <= 8) {
    while (breiten.some(z => offen.get(z).length)) {
      let best = null, schritte = 0;
      const erste = breiten.findIndex(z => offen.get(z).length);
      const suche = (i, rest, wahl) => {
        if (!best || rest < best.rest) best = { rest, wahl: [...wahl] };
        if (best.rest === 0 || i >= breiten.length || ++schritte > 20000) return;
        const z = breiten[i], n = Math.min(offen.get(z).length, Math.floor(rest / z));
        for (let k = n; k >= (i === erste ? 1 : 0); k--) { wahl[i] = k; suche(i + 1, rest - k * z, wahl); if (best.rest === 0) return; }
        wahl[i] = 0;
      };
      suche(erste, B, breiten.map(() => 0));
      const st = [];
      best.wahl.forEach((k, i) => { for (let n = 0; n < (k || 0); n++) st.push(offen.get(breiten[i]).pop()); });
      b.push({ rest: B - st.reduce((s, x) => s + x.z, 0), streifen: st });
    }
  }
  return b.length && b.length < a.length ? b : a;
}

// Gleiche Abschnitte zusammenfassen: { anzahl, rest (cm), streifen: [{ pos, z, n }] }
function muster(abschnitte) {
  const m = new Map();
  for (const x of abschnitte) {
    const st = new Map();
    for (const s of x.streifen) { const k = s.pos + '|' + s.z; if (!st.has(k)) st.set(k, { pos: s.pos, z: s.z / 100, n: 0 }); st.get(k).n++; }
    const l = [...st.values()].sort((a, b) => a.pos - b.pos), k = JSON.stringify(l);
    if (!m.has(k)) m.set(k, { anzahl: 0, rest: x.rest / 100, streifen: l });
    m.get(k).anzahl++;
  }
  return [...m.values()];
}

/**
 * Teile auf Bänder verteilen.
 * Ergebnis {
 *   baender: [{ breite, passt, zuBreit: [pos], anzahl, meter, ausnutzung, gruppen: [{ laenge, breite, anzahl, muster }] }],
 *   gemischt: gleiche Form ohne breite oder null, beste: Bandbreite | 'gemischt' | null, empfehlung: Plan | null, hinweise: [Text] }
 */
export function optimieren(teile, baender) {
  const nachLaenge = new Map();
  for (const t of teile) {
    const l = mm(t.laenge);
    if (!nachLaenge.has(l)) nachLaenge.set(l, []);
    for (let i = 0; i < t.stueck; i++) nachLaenge.get(l).push({ pos: t.pos, z: zehntel(t.z) });
  }
  const laengen = [...nachLaenge.keys()].sort((a, b) => b - a);
  const gruppe = (l, breite) => {
    const st = nachLaenge.get(l), B = zehntel(breite);
    if (st.some(s => s.z > B)) return null;
    const a = packen(st, B);
    return { laenge: l / 1000, breite, anzahl: a.length, muster: muster(a) };
  };
  const plan = (gruppen) => {
    let netto = 0, brutto = 0;
    for (const g of gruppen) {
      netto += nachLaenge.get(mm(g.laenge)).reduce((s, x) => s + x.z, 0) * mm(g.laenge);
      brutto += g.anzahl * zehntel(g.breite) * mm(g.laenge);
    }
    return { gruppen, anzahl: gruppen.reduce((s, g) => s + g.anzahl, 0), meter: gruppen.reduce((s, g) => s + g.anzahl * g.laenge, 0), ausnutzung: brutto ? netto / brutto : 0 };
  };
  const besser = (a, b) => !b || a.ausnutzung > b.ausnutzung + 1e-9 || (Math.abs(a.ausnutzung - b.ausnutzung) <= 1e-9 && a.anzahl < b.anzahl);
  const zeilen = baender.map(breite => {
    const zuBreit = [...new Set(teile.filter(t => zehntel(t.z) > zehntel(breite)).map(t => t.pos))].sort((a, b) => a - b);
    if (zuBreit.length || !teile.length) return { breite, passt: false, zuBreit };
    return { breite, passt: true, zuBreit, ...plan(laengen.map(l => gruppe(l, breite))) };
  });
  let beste = null;
  for (const z of zeilen) if (z.passt && besser(z, beste)) beste = z;
  // je Länge das bessere Band
  let gemischt = null;
  if (baender.length > 1 && laengen.length) {
    const wahl = laengen.map(l => {
      let b = null;
      for (const breite of baender) {
        const g = gruppe(l, breite);
        if (!g) continue;
        const p = plan([g]);
        if (besser(p, b?.p)) b = { g, p };
      }
      return b?.g || null;
    });
    if (wahl.every(Boolean) && new Set(wahl.map(g => g.breite)).size > 1) {
      const p = plan(wahl);
      if (!beste || p.ausnutzung > beste.ausnutzung + 0.005) gemischt = p; // erst ab einem halben Prozentpunkt lohnt das zweite Band
    }
  }
  const empfehlung = gemischt || beste;
  return { baender: zeilen, gemischt, beste: gemischt ? 'gemischt' : beste ? beste.breite : null, empfehlung, hinweise: empfehlung ? hinweise(teile, empfehlung) : [] };
}

function hinweise(teile, plan) {
  const l = [];
  // Zuschnitt knapp zu breit: etwas schmaler, und ein Streifen mehr passt ins Band
  const gesagt = new Set();
  for (const g of plan.gruppen) {
    for (const t of teile) {
      if (mm(t.laenge) !== mm(g.laenge) || gesagt.has(t.pos)) continue;
      const B = zehntel(g.breite), z = zehntel(t.z), n = Math.floor(B / z), soll = Math.floor(B / (n + 1) / 10) * 10; // ganze Millimeter
      if (n < 1 || z - soll > 50 || Math.ceil(t.stueck / (n + 1)) >= Math.ceil(t.stueck / n)) continue;
      gesagt.add(t.pos);
      l.push(`Pos. ${t.pos}: Mit Z ${breiteText(soll / 100)} statt ${breiteText(t.z)} passen ${n + 1} statt ${n} Streifen ins Band ${bandText(g.breite)}.`);
    }
  }
  // Reststreifen, aus dem ein kürzeres Teil der Liste geht
  const reste = plan.gruppen.flatMap(g => g.muster.map(m => ({ laenge: g.laenge, breite: g.breite, rest: m.rest, anzahl: m.anzahl })));
  const genannt = new Set();
  for (const r of reste.sort((a, b) => b.rest * b.laenge - a.rest * a.laenge)) {
    const t = teile.filter(x => mm(x.laenge) < mm(r.laenge) && zehntel(x.z) <= zehntel(r.rest) && !genannt.has(x.pos + '|' + mm(x.laenge)))
      .sort((a, b) => b.z * b.laenge - a.z * a.laenge)[0];
    if (!t) continue;
    genannt.add(t.pos + '|' + mm(t.laenge));
    const gehen = r.anzahl * Math.floor(zehntel(r.rest) / zehntel(t.z)) * Math.floor(mm(r.laenge) / mm(t.laenge));
    l.push(`Reststreifen ${breiteText(r.rest)} cm × ${laengeMm(r.laenge)} m (${r.anzahl} Stück, Band ${bandText(r.breite)}): reicht für ${Math.min(gehen, t.stueck)} × Pos. ${t.pos} mit ${laengeMm(t.laenge)} m.`);
    if (genannt.size >= 4) break;
  }
  return l;
}

/** Ein Muster als Text: "2 × Pos. 5 (29) + 1 × Pos. 3 (28,5), Rest 13,5 cm" */
export function musterText(m) {
  return m.streifen.map(s => `${s.n} × Pos. ${s.pos} (Z ${breiteText(s.z)})`).join(' + ') + `, Rest ${breiteText(m.rest)} cm`;
}
export const prozent = (x) => `${Math.round(x * 100)} %`;

/**
 * Ergebnis als Textzeilen für Fenster und PDF: [{ art: 'titel' | 'text' | 'gut' | 'plan' | 'klein', text }]. Leer ohne rechenbare Teile.
 * stk: Ergebnis von stuecke(), erg: Ergebnis von optimieren()
 */
export function bericht(stk, erg, e) {
  if (!stk.teile.length) return [];
  const l = [], neu = (art, text) => l.push({ art, text });
  const geteilt = stk.zeilen.filter(z => z.stuecke.length > 1);
  if (geteilt.length) {
    neu('titel', 'Teilung');
    for (const z of geteilt) neu('text', `Pos. ${z.pos}: ${z.stueck} × ${laengeMm(z.laenge)} m, je ${stueckeText(z.stuecke)} m`);
    if (e.teilen && e.ueber > 0) neu('klein', `Je Stoß ${breiteText(e.ueber)} cm Überlappung (nicht bei Wunschteilung).`);
  }
  if (erg.baender.length) {
    neu('titel', 'Bandbreiten');
    for (const b of erg.baender) {
      neu(erg.beste === b.breite ? 'gut' : 'text', b.passt
        ? `Band ${bandText(b.breite)}: ${b.anzahl} ${b.anzahl === 1 ? 'Abschnitt' : 'Abschnitte'}, ${laengeMm(b.meter)} m Band, Ausnutzung ${prozent(b.ausnutzung)}${erg.beste === b.breite ? ' (Empfehlung)' : ''}`
        : `Band ${bandText(b.breite)}: zu schmal für Pos. ${b.zuBreit.join(', ')}`);
    }
    if (erg.gemischt) neu('gut', `Gemischt: ${erg.gemischt.anzahl} Abschnitte, ${laengeMm(erg.gemischt.meter)} m Band, Ausnutzung ${prozent(erg.gemischt.ausnutzung)} (Empfehlung)`);
  }
  if (erg.empfehlung) {
    neu('titel', 'Zuschnittplan der Empfehlung');
    for (const g of erg.empfehlung.gruppen) for (const m of g.muster) neu('plan', `${m.anzahl} × ${laengeMm(g.laenge)} m vom Band ${bandText(g.breite)}: ${musterText(m)}`);
  } else if (erg.baender.length) neu('klein', 'Keine der gewählten Bandbreiten passt für alle Teile.');
  if (erg.hinweise.length) { neu('titel', 'Hinweise'); for (const h of erg.hinweise) neu('text', h); }
  if (stk.ohne.length) neu('klein', `Nicht mitgerechnet: Pos. ${stk.ohne.join(', ')} (Maß oder Länge fehlt).`);
  return l;
}
