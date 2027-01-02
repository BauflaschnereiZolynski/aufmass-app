// v82 (Stefan, 29.12.2026): Standardbemaßung. Zugaben, Umschläge und Aufkantungen sind vorausgefüllt und lassen sich ändern.
// Was nur am Bau zu messen ist (Neigung, Breite, Höhe, Länge), bleibt leer. Als Standard gilt nur, was Stefan vorgegeben hat
// oder was in einem Regelwerk steht. Jedes Maß nennt hinter dem i-Knopf seine Herkunft.

import * as eigen from './eigenstandard.js';

export const HERKUNFT = { E: 'Eigener Standard', S: 'Vorgabe Stefan', R: 'Regelwerk', A: 'Annahme, bitte prüfen' };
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
    ueber: ['R', 'Klempnerfachregel, Tabelle 18, mindestens 20 mm'], ueberInnen: ['R', 'Klempnerfachregel, Tabelle 18, mindestens 20 mm'], aussen: ['R', 'Klempnerfachregel, Tabelle 18, bis 20 m Gebäudehöhe'], innen: ['R', 'Klempnerfachregel, Tabelle 18, bis 20 m Gebäudehöhe'],
    um: ['S', '25 mm, 30.12.2026'], rueck: ['S', 'Entwurf V7, 30.12.2026'], gef: ['S', '5° Gefälle nach innen'], leiste: ['S', '25 mm, 30.12.2026'], luft: ['S', '10 mm Luft am geraden Stoß'],
    anschluss: ['R', 'Klempnerfachregel, Tabelle 16, seitlicher Anschluss'], max: ['S', 'selten über 5,5 m, 30.12.2026'], maxEck: ['R', 'Klempnerfachregel, Tabelle 19'], last: ['R', 'Barth, Konstruktionshilfe Mauerabdeckungen, Schraube 20 mm von vorn'],
  },
  ziegelkamin: { daemmung: ['S', 'rundum 20 mm, 02.01.2027'], zugabe: ['S', 'Verwahrung = Kaminstein + 45 mm, 02.01.2027'], streifen: ['S', 'Kaminfix statt Latten, je Seite 20 mm, 02.01.2027'], lattweite: ['A', 'Erlus E 58 S, 33,5 bis 35,5 cm'] },
  kamin: { auf: ['S', 'Anschlusshöhe 150 mm, 25.12.2026'], ueber: RZ, abfall: RZ, wasserfalz: ['S', '20 mm, 25.12.2026'], einhang: RZ, umschlag: KME, radius: ['S', '90 mm, nie unter 80'] },
};

const wert = (t) => { const s = String(t ?? '').trim().replace(',', '.'); return s === '' ? null : Number(s); };
export const alsText = (x) => (x == null || !Number.isFinite(x) ? '' : String(Math.round(x * 1000) / 1000).replace('.', ','));

/**
 * Leiste unter den Feldern: geänderte Standardmaße farbig, Knopf zurück zum Standard, i-Knopf mit der Herkunft.
 * felder(): [{ input, name, einheit, standard, quelle: [Art, Text] }], nur Felder mit Standard.
 * eigene (v84): { teile(): [{ schluessel, werk, werte }], toast, neu() }. werte = was gerade im Fenster steht und als Standard taugt.
 */
export function standardleiste(felder, eigene = null) {
  const el = document.createElement('div'), knopf = (t, titel) => Object.assign(document.createElement('button'), { type: 'button', textContent: t, title: titel });
  el.className = 'stdLeiste';
  const text = document.createElement('span'), zurueck = knopf('Standardmaße zurück', 'Alle geänderten Standardmaße wieder auf den Standard setzen'), info = knopf('i', 'Woher die Standardmaße kommen'), liste = document.createElement('ul');
  zurueck.className = 'klein stdZurueck'; info.className = 'stdInfo'; info.setAttribute('aria-expanded', 'false'); liste.hidden = true;
  const merken = knopf('Als meinen Standard speichern', 'Diese Maße gelten ab jetzt für jede neue Vorlage dieser Art'), werk = knopf('Werkszustand', 'Eigenen Standard entfernen, es gelten wieder die mitgelieferten Maße');
  merken.className = 'klein stdMerken'; werk.className = 'klein stdWerk'; merken.hidden = werk.hidden = true;
  el.append(text, zurueck, merken, werk, info, liste);
  // Nur was vom Werkszustand abweicht, wird gespeichert
  const abweichend = (t) => Object.fromEntries(Object.entries(t.werte).filter(([k, x]) => x !== undefined && x !== null && !Number.isNaN(x) && x !== (t.werk[k] ?? null)));
  const teile = () => eigene?.teile().filter(t => t.schluessel) || [];
  const neuer = (t) => Object.entries(t.werte).some(([k, x]) => x !== undefined && x !== null && !Number.isNaN(x) && x !== ({ ...t.werk, ...eigen.eigene(t.schluessel) }[k] ?? null));
  const sichern = async (liste_, werte, meldung) => {
    merken.disabled = werk.disabled = true;
    let ok = true, fehler = false;
    try { for (const t of liste_) ok = (await eigen.sichern(t.schluessel, werte(t))) && ok; } catch { fehler = true; } finally { merken.disabled = werk.disabled = false; }
    eigene.neu?.(); pruefen();
    eigene.toast(fehler ? 'Der Standard ließ sich nicht speichern.' : meldung + (ok ? ' Gilt auch auf den anderen Geräten.' : ' Liegt auf diesem Gerät, SharePoint folgt beim nächsten Start mit Anmeldung.'));
  };
  merken.onclick = () => sichern(teile().filter(neuer), abweichend, 'Als dein Standard gespeichert, gilt für jede neue Vorlage dieser Art.');
  const anders = (f) => wert(f.input.value) !== wert(alsText(f.standard));
  const setzen = (l) => { for (const f of l) { f.input.value = alsText(f.standard); f.input.dispatchEvent(new Event('input', { bubbles: true })); } };
  // Felder, die auf dem eigenen Standard standen, zeigen danach gleich das Maß ab Werk. Von Hand geänderte bleiben.
  werk.onclick = async () => {
    const wieStandard = felder().filter(f => !anders(f)).map(f => f.input);
    await sichern(teile().filter(t => eigen.hatEigene(t.schluessel)), () => ({}), 'Werkszustand wiederhergestellt.');
    setzen(felder().filter(f => wieStandard.includes(f.input) && anders(f))); pruefen();
  };
  function pruefen() {
    const alle = felder(), geaendert = alle.filter(anders);
    for (const f of alle) f.input.classList.toggle('stdGeaendert', geaendert.includes(f));
    const t = teile();
    merken.hidden = !t.some(neuer); werk.hidden = !t.some(x => eigen.hatEigene(x.schluessel));
    el.hidden = !alle.length && merken.hidden && werk.hidden; zurueck.hidden = !geaendert.length;
    text.textContent = !geaendert.length ? 'Standardmaße, jedes lässt sich ändern' : `${geaendert.length} ${geaendert.length === 1 ? 'Maß weicht' : 'Maße weichen'} vom Standard ab`;
    if (!liste.hidden) listeBauen(alle);
  }
  function listeBauen(alle) {
    liste.replaceChildren(...alle.map(f => { const z = document.createElement('li'), b = document.createElement('b'); b.textContent = `${f.name}: ${alsText(f.standard)} ${f.einheit}`; z.append(b, ` ${HERKUNFT[f.quelle[0]]} (${f.quelle[1]})`); return z; }));
  }
  zurueck.onclick = () => { setzen(felder().filter(anders)); pruefen(); };
  info.onclick = () => { liste.hidden = !liste.hidden; info.setAttribute('aria-expanded', String(!liste.hidden)); if (!liste.hidden) listeBauen(felder()); };
  return { el, pruefen };
}
