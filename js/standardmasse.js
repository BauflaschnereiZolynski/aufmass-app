// v82 (Stefan, 29.12.2026): Standardbemaßung. Zugaben, Umschläge und Aufkantungen sind vorausgefüllt und lassen sich ändern.
// Was nur am Bau zu messen ist (Neigung, Breite, Höhe, Länge), bleibt leer. Als Standard gilt nur, was Stefan vorgegeben hat
// oder was in einem Regelwerk steht. Jedes Maß nennt hinter dem i-Knopf seine Herkunft.

export const HERKUNFT = { S: 'Vorgabe Stefan', R: 'Regelwerk', A: 'Annahme, bitte prüfen' };
const KME = ['R', 'KME, TECU Falzschablonen'], RZ = ['R', 'Rheinzink Falzmuster'];

// Herkunft je Fenster und Feld: [Art, Quelle]
export const QUELLEN = {
  falz: { falz: KME, um1: KME, um2: KME, unter: KME, traufe: KME, auf: KME, loch: KME, rueck: KME, kuerzer: KME },
  bank: Object.fromEntries(['tropfkante', 'umschlag', 'saum', 'hinten', 'seite', 'neigung'].map(k => [k, ['S', 'übliche Maße, 24.12.2026']])),
  keil: { aufkantung: ['S', 'Anschlusshöhe 150 mm, 25.12.2026'], blech: ['R', 'Blattkopf, sonst Mindestdicke nach Klempnerfachregel'] },
  einteilung: {
    neigung: ['A', 'senkrechte Wand'], minRand: ['S', 'Randschar nicht viel unter 300 mm'], dicke: ['R', 'Klempnerfachregel, Mindestdicke zum Material'], fest: ['A', 'Länge Festhaftbereich 3 m'],
    haftlast: ['A', 'Schatzer muss den Wert mit dem Prüfbericht bestätigen'],
  },
  attika: {
    ueber: ['R', 'Klempnerfachregel, Tabelle 18, mindestens 20 mm'], aussen: ['R', 'Klempnerfachregel, Tabelle 18, bis 20 m Gebäudehöhe'], innen: ['R', 'Klempnerfachregel, Tabelle 18, bis 20 m Gebäudehöhe'],
    um: ['S', '25 mm, 30.12.2026'], rueck: ['S', 'Entwurf V7, 30.12.2026'], gef: ['S', '5° Gefälle nach innen'], leiste: ['S', '25 mm, 30.12.2026'], luft: ['S', '10 mm Luft am geraden Stoß'],
    max: ['S', 'selten über 5,5 m, 30.12.2026'], maxEck: ['R', 'Klempnerfachregel, Tabelle 19'], last: ['R', 'Barth, Konstruktionshilfe Mauerabdeckungen, Schraube 20 mm von vorn'],
  },
  kamin: { auf: ['S', 'Anschlusshöhe 150 mm, 25.12.2026'], ueber: RZ, abfall: RZ, wasserfalz: ['S', '20 mm, 25.12.2026'], einhang: RZ, umschlag: KME, radius: ['S', '90 mm, nie unter 80'] },
};

const wert = (t) => { const s = String(t ?? '').trim().replace(',', '.'); return s === '' ? null : Number(s); };
export const alsText = (x) => (x == null || !Number.isFinite(x) ? '' : String(Math.round(x * 1000) / 1000).replace('.', ','));

/**
 * Leiste unter den Feldern: geänderte Standardmaße farbig, Knopf zurück zum Standard, i-Knopf mit der Herkunft.
 * felder(): [{ input, name, einheit, standard, quelle: [Art, Text] }], nur Felder mit Standard.
 */
export function standardleiste(felder) {
  const el = document.createElement('div'), knopf = (t, titel) => Object.assign(document.createElement('button'), { type: 'button', textContent: t, title: titel });
  el.className = 'stdLeiste';
  const text = document.createElement('span'), zurueck = knopf('Standardmaße zurück', 'Alle geänderten Standardmaße wieder auf den Standard setzen'), info = knopf('i', 'Woher die Standardmaße kommen'), liste = document.createElement('ul');
  zurueck.className = 'klein stdZurueck'; info.className = 'stdInfo'; info.setAttribute('aria-expanded', 'false'); liste.hidden = true;
  el.append(text, zurueck, info, liste);
  const anders = (f) => wert(f.input.value) !== wert(alsText(f.standard));
  function pruefen() {
    const alle = felder(), geaendert = alle.filter(anders);
    for (const f of alle) f.input.classList.toggle('stdGeaendert', geaendert.includes(f));
    el.hidden = !alle.length; zurueck.hidden = !geaendert.length;
    text.textContent = !geaendert.length ? 'Standardmaße, jedes lässt sich ändern' : `${geaendert.length} ${geaendert.length === 1 ? 'Maß weicht' : 'Maße weichen'} vom Standard ab`;
    if (!liste.hidden) listeBauen(alle);
  }
  function listeBauen(alle) {
    liste.replaceChildren(...alle.map(f => { const z = document.createElement('li'), b = document.createElement('b'); b.textContent = `${f.name}: ${alsText(f.standard)} ${f.einheit}`; z.append(b, ` ${HERKUNFT[f.quelle[0]]} (${f.quelle[1]})`); return z; }));
  }
  zurueck.onclick = () => { for (const f of felder().filter(anders)) { f.input.value = alsText(f.standard); f.input.dispatchEvent(new Event('input', { bubbles: true })); } pruefen(); };
  info.onclick = () => { liste.hidden = !liste.hidden; info.setAttribute('aria-expanded', String(!liste.hidden)); if (!liste.hidden) listeBauen(felder()); };
  return { el, pruefen };
}
