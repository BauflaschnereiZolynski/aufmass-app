// Aufmaß-App: verbindet Zeichenfläche, Bedienleiste und SharePoint.

import { Editor, STAERKEN, INFO_KNOPF } from './editor.js';
import { DETAILS, DETAIL_TYPEN, detailPunkte, detailTeile, detailSvg, vorlageFaktor, vorlageTeile, VORLAGE_JE_CM, zugPfad } from './details.js';
import { zahlAus, summeAus, schenkelStrecke, meterAus, meterText, seiteText, abschnitteText, laengeAus, laengeText, laengeGesamt, laengeEingabe, lageZusatz, kannBauteil, istUmriss } from './zuschnitt.js';
import { tafelTitel, tafelGroesse, tafelZeichnen } from './tafelbild.js';
import { BAENDER_STANDARD, einstellung, teilen, wunschLesen, wunschSetzen, wunschVon, anzahlVon, anzahlSetzen, stueckeText, laengeMm, breiteText, bandText } from './verschnitt.js';
import * as hs from './handschrift.js';
import * as profile from './profile.js';
import { zugZuSchenkeln, biegewinkelText, schenkelZuZug, schenkelSegmente, zuegeVerbinden, knickAendern, UMSCHLAG_AB, WINKEL_MAX, meterstabZuGrad, gradZuMeterstab, PLAN_SPALT, PLAN_GRENZE } from './winkel.js';
import { preiseLaden, materialWaehlen, preisZeilen } from './preis.js';
import { ZUGABEN, fehlendeAngaben, kaminkeil, verwahrungVon, verwahrungZeichnen, dxfSchreiben } from './kaminkeil.js';
import { standardleiste, QUELLEN } from './standardmasse.js';
import * as eigenstandard from './eigenstandard.js';
import { MATERIAL } from './einteilung.js';
import { BANK_MASSE, BANK_STANDARD, bankFehlt, fensterbank } from './fensterbank.js';
import { LAENGE_M } from './kantpruefung.js';
import { FALZE, falzName, falzFehlt, falzvorlage, schabloneBlatt, schabloneZeichnen } from './falze.js';
import { detailListe } from './einteilung.js';
import { einteilungsdialog } from './einteilungsdialog.js';
import { attikadialog } from './attikadialog.js';
import { kaminCad } from './kaminblech.js';
import { kaminSeiten } from './kaminblechbild.js';
import { attikaSeiten } from './attikabild.js';
import { Ansicht3d, materialFarbe, keilNetz, ziegelkaminNetz, bankNetz, konischNetz } from './drei.js';
import { ZK_STANDARD, ZK_NAME, KNICK, LOCHFORM, zkMasse, zkFehlt, ziegelkaminRechnen } from './ziegelkamin.js';
import { ziegelkaminSeiten, zuschnitt as blechZuschnitt } from './ziegelkaminbild.js';
import { pdfAusCanvas } from './pdf.js';
import { pdfVektor } from './pdfvektor.js';
import { CONFIG } from './config.js';
import * as sp from './graph.js';
import * as speicher from './speicher.js';

const $ = (id) => document.getElementById(id);

// ---------- Zustand ----------
let ordner = null; // {id, name, pfad}
let textZiel = null;

const editor = new Editor($('blatt'), {
  onAenderung: () => { ungespeichert = true; aenderungen++; entwurfMerken(); },
  onTextAnfrage: textDialog,
  onZustand: knoepfeAktualisieren,
  onGemessen: (el) => gemessen(el),
  // v52: Wird hier gerade eine Zahl geschrieben? Dann zählt ein Tipp nicht als Antippen von Linie oder Anzeige.
  schreibtBei: (p) => neueStriche.length > 0 && !weitWeg({ minX: p[0], maxX: p[0], minY: p[1], maxY: p[1] }),
  onStiftKnopf: (an) => toast(an ? 'Radierer an. Knopf am Stift und tippen schaltet zurück.' : 'Radierer aus.'),
  onAuswahl: auswahlLeisteZeigen,
  onKopfAntippen: kopfDialog,
  onHinweisAntippen: (texte, el) => toast(texte.join('. ') + '.', editor.alsUmschlag(el) ? { text: 'Als Umschlag', aktion: () => editor.alsUmschlag(el, true) } : null, 6000),
  onSteil: (n) => steilMelden(n),
  onInfoAntippen: infoDialog,
  onMassAnfrage: massDialog,
  onStrichFertig: handStrich,
  onSummeAntippen: summeDialog,
});

// ---------- Handschriftliche Maße ----------
// Nach einer kurzen Schreibpause: kleine Freihandstriche nahe einem Kantteil als Zahl lesen,
// dem nächsten Schenkel zuordnen und zur Bestätigung anbieten.
let neueStriche = [];
let handTimer = null;
const HAND_PAUSE = 700;
// Liegt der Rahmen r weit weg von der wartenden Gruppe (anderer Schenkel)?
function weitWeg(r) {
  const g = hs.stricheRahmen(neueStriche);
  // Zifferngröße schätzen, egal ob aufrecht oder gedreht geschrieben: bei mehreren Strichen
  // nebeneinander die kurze Seite der Gruppe, sonst die lange
  const w = g.maxX - g.minX, hh = g.maxY - g.minY;
  const lang = Math.max(w, hh), kurz = Math.min(w, hh);
  const h = Math.max(60, neueStriche.length >= 2 && lang >= 1.3 * kurz ? kurz : lang);
  const dx = Math.max(0, r.minX - g.maxX, g.minX - r.maxX), dy = Math.max(0, r.minY - g.maxY, g.minY - r.maxY);
  return dx > 1.2 * h || dy > 1.2 * h;
}
// v76: Wartet ein Schenkel auf sein Maß (er leuchtet), darf die Zahl größer geschrieben sein (bis etwa 6 statt 3 cm)
const schriftGrenze = () => (editor.gewaehlterSchenkel() ? 680 : 450);
function handStrich(strich) {
  const r = hs.stricheRahmen([strich]);
  // Große Striche sind Zeichnung, keine Schrift: wartende Zahl auswerten, Strich nicht dazunehmen
  if (Math.max(r.maxX - r.minX, r.maxY - r.minY) >= schriftGrenze()) {
    if (neueStriche.length) { const alt = neueStriche; neueStriche = []; clearTimeout(handTimer); handAuswerten(alt); }
    editor.laengeWaehlen(null); // neues Profil gezeichnet: Auswahl für die Länge endet
    return;
  }
  // Neuer Strich weit weg von der wartenden Gruppe: Gruppe sofort auswerten
  if (neueStriche.length && weitWeg(r)) { const alt = neueStriche; neueStriche = []; handAuswerten(alt); }
  neueStriche.push(strich);
  clearTimeout(handTimer);
  handTimer = setTimeout(handAuswerten, HAND_PAUSE);
  hs.laden().catch(() => {});
}
$('blatt').addEventListener('pointerdown', (e) => {
  clearTimeout(handTimer);
  // Stift setzt an einem anderen Schenkel an: vorige Zahl schon jetzt übernehmen, also vor dem
  // neuen Strich. Sonst läge ihr Maß im Verlauf zwischen den Strichen der neuen Zahl.
  if (neueStriche.length && editor.werkzeug === 'stift' && e.pointerType !== 'touch') {
    const p = editor._zuDok(e);
    if (weitWeg({ minX: p[0], maxX: p[0], minY: p[1], maxY: p[1] })) { const alt = neueStriche; neueStriche = []; handAuswerten(alt); }
  }
}, true);
$('blatt').addEventListener('pointerup', () => { if (neueStriche.length) { clearTimeout(handTimer); handTimer = setTimeout(handAuswerten, HAND_PAUSE); } }, true);

// Streng: lieber nichts lesen als eine Skizze für eine Zahl halten
// v76: wartet = ein Schenkel leuchtet und wartet auf diese Zahl: sie darf größer sein und andere Linien berühren
function siehtNachZahlAus(striche, erg, wartet = false) {
  const r = erg.rahmen, hoehe = r.maxY - r.minY;
  if (hoehe < 30 || hoehe > (wartet ? 640 : 320)) return false; // Schriftgröße etwa 0,3 bis 3 cm auf dem Blatt
  if (erg.minP < 0.6) return false;
  for (const t of erg.teile) {
    const w = t.r.maxX - t.r.minX, h = t.r.maxY - t.r.minY;
    if (h < (t.ziffer === '0' && erg.teile.length > 1 ? 0.35 : 0.5) * hoehe) return false; // Ziffern sind etwa gleich hoch; eine 0 vor dem Komma wird oft kleiner geschrieben
    // lange waagrechte Striche sind keine Ziffern; die 1 mit langem Aufstrich darf breiter sein
    if (w > (t.ziffer === '1' ? 1.8 : 1.3) * h) return false;
  }
  if (wartet) return true;
  // kein Strich darf andere Zeichnung berühren
  // v75 (Stefan, 22.12.2026): Eine sicher gelesene Zahl darf das Teil, neben dem sie steht, mit einem kleinen Stück berühren.
  // Nur 1 und 7 oder eine einzelne 0 nicht: das könnten auch angesetzte Striche der Zeichnung sein.
  const nachsicht = erg.minP < 0.75 || /^([17,]+|0)$/.test(erg.text) ? 0 : erg.teile.length > 1 && /[2-689]/.test(erg.text) ? 0.3 : 0.15;
  let punkte = 0, getroffen = 0;
  const andere = editor.elemente.filter(e => !striche.includes(e) && e.typ !== 'bild' && e.typ !== 'verwahrung' && e.typ !== 'text');
  for (const s of striche) {
    const tol = 4 + (s.breite || 0) / 2;
    const pt = s.punkte;
    for (let i = 0; i < pt.length; i++) {
      const a = pt[i], c = pt[i + 1] || a;
      const n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 4));
      for (let k = 0; k < n; k++) {
        const q = [a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n];
        punkte++;
        const t = andere.find(e => editor._trifft(e, q, tol));
        if (t && (!nachsicht || !kannBauteil(t))) return false;
        if (t) getroffen++;
      }
    }
  }
  return getroffen <= nachsicht * punkte;
}

// v75: Sieht nach einer geschriebenen Zahl aus, ließ sich aber nicht sicher lesen: es sagen. Bei mehreren Ziffern geht gleich
// das Eingabefeld auf, bei einer einzelnen (könnte auch Zeichnung sein) nur auf Knopfdruck. ziel: { el, i, seite }
function nichtGelesen(klein, ziel, wartet = false) {
  if (wartet) { // v76: der Schenkel leuchtet weiter, die Zahl kann gleich noch einmal geschrieben werden
    const r = hs.stricheRahmen(klein);
    if (Math.max(r.maxX - r.minX, r.maxY - r.minY) < 30) return; // nur ein Punkt
    toast('Die Zahl konnte ich nicht lesen. Der Schenkel wartet weiter.', { text: 'Eintippen', aktion: () => massDialog({ bauteil: ziel.el, index: ziel.i, wert: ziel.el.masse?.[ziel.i], hand: false, geschrieben: klein }) });
    return;
  }
  const e = hs.zahlErkennen(klein);
  if (!e || !ziel) return;
  const h = e.rahmen.maxY - e.rahmen.minY;
  if (h < 45 || h > 320 || e.minP < 0.3 || e.teile.some(t => t.r.maxY - t.r.minY < 0.45 * h || t.r.maxX - t.r.minX > 1.8 * h)) return;
  if (e.teile.length === 1 && e.minP >= 0.6) return; // sicher gelesen, aber aus anderem Grund abgelehnt (berührt die Zeichnung)
  const oeffnen = () => massDialog({ ...(ziel.seite
    ? { seite: ziel.el, index: ziel.i, wert: ziel.el.seiten?.[ziel.i], hand: false }
    : { bauteil: ziel.el, index: ziel.i, wert: ziel.el.masse?.[ziel.i], hand: false }), geschrieben: klein });
  if (e.teile.length > 1 && !editor.beschaeftigt && !document.querySelector('dialog[open]')) { oeffnen(); toast('Die Zahl konnte ich nicht lesen. Bitte eintippen.'); }
  else toast('Die Zahl konnte ich nicht lesen.', { text: 'Eintippen', aktion: oeffnen });
}

// Zahl aus einer Strichgruppe lesen. Gedreht wird nur gelesen, wenn wirklich hochkant geschrieben
// wurde: mehrere Striche übereinander (Gruppe deutlich höher als breit) oder eine einzelne liegende Ziffer.
// Hochkant geschrieben: gedreht stehen mehrere Ziffern nebeneinander (aufrecht lägen sie übereinander), oder eine einzelne liegende Ziffer
function istHochkant(klein) {
  const g = hs.stricheRahmen(klein), gw = g.maxX - g.minX, gh = g.maxY - g.minY, m = [(g.minX + g.maxX) / 2, (g.minY + g.maxY) / 2];
  if (klein.length === 1) return gw > 1.1 * gh;
  return gh > 1.25 * gw && hs.inZiffernTeilen(klein.map(st => ({ ...st, punkte: st.punkte.map(q => [m[0] - (q[1] - m[1]), m[1] + (q[0] - m[0]), q[2]]) }))).length >= 2;
}
// v76: Rahmen und Ziffernhöhe einer geschriebenen Zahl, für die Frage, ob sie direkt neben einem Schenkel steht
function zahlOrt(klein) {
  const r = hs.stricheRahmen(klein);
  return { rahmen: r, hoehe: istHochkant(klein) ? r.maxX - r.minX : r.maxY - r.minY };
}
// wartet: die Zahl gilt einem leuchtenden Schenkel (siehe siehtNachZahlAus)
function zahlLesen(klein, pruefStriche, vorgabe, wartet = false) {
  const g = hs.stricheRahmen(klein);
  const mitte = [(g.minX + g.maxX) / 2, (g.minY + g.maxY) / 2];
  const lesen = (dreh) => {
    const kopie = dreh ? klein.map(st => ({ ...st, punkte: st.punkte.map(q => dreh > 0
      ? [mitte[0] - (q[1] - mitte[1]), mitte[1] + (q[0] - mitte[0]), q[2]]
      : [mitte[0] + (q[1] - mitte[1]), mitte[1] - (q[0] - mitte[0]), q[2]]) })) : klein;
    const e = hs.zahlErkennen(kopie);
    if (!e || !Number.isFinite(e.wert) || e.wert <= 0) return null;
    return siehtNachZahlAus(pruefStriche || klein, e, wartet) ? e : null;
  };
  let erg = lesen(0);
  const hochkant = istHochkant(klein);
  const nah = hochkant ? vorgabe || editor.schenkelNahe(mitte, 0, zahlOrt(klein)) : null;
  if (nah) {
    const st = schenkelStrecke(nah.el, nah.i);
    const steil = st?.a && st?.b && Math.abs(st.b[1] - st.a[1]) > Math.abs(st.b[0] - st.a[0]);
    if (steil) {
      const hoch = lesen(1), runter = lesen(-1);
      let gedreht = hoch;
      if (runter && (!hoch || runter.sicherheit > 1.5 * hoch.sicherheit)) gedreht = runter;
      if (gedreht && (!erg || gedreht.sicherheit > 1.25 * erg.sicherheit)) erg = gedreht;
    }
  }
  return erg ? { erg, g, mitte } : null;
}

// ---------- Handschrift durch Druckschrift ersetzen ----------
// Erkannte Maße bleiben kurz in Handschrift stehen, dann verschwinden die Striche und die Zahl
// steht gedruckt am Schenkel. Schalter in der Leiste (ab Werk an), "Zurück" bringt die Handschrift wieder.
let druckschrift = true;
let DRUCK_WARTEN = 1000;
let druckOffen = 0;
const kuerzlichErsetzt = []; // { rahmen, el, i, zeit }: für ein nachgesetztes Meter-Zeichen
function druckschriftSetzen(an, merken = true) {
  druckschrift = !!an;
  editor.handFolgt = !druckschrift; // v81: die Zeichnung folgt den Maßen auch, wenn die Handschrift stehen bleibt
  if (merken) speicher.schreiben('druckschrift', druckschrift);
  knoepfeAktualisieren();
}
speicher.lesen('druckschrift').then(v => { if (typeof v === 'boolean') druckschriftSetzen(v, false); }).catch(() => {});
// immer: auch bei ausgeschalteter Druckschrift (v76, Zahl für einen wartenden Schenkel)
function spaeterErsetzen(aktion, immer = false) {
  if (!druckschrift && !immer) return;
  druckOffen++;
  const lauf = () => {
    if (editor.beschaeftigt) { setTimeout(lauf, 300); return; } // nicht mitten im Strich
    druckOffen--;
    if (druckschrift || immer) aktion();
    knoepfeAktualisieren();
  };
  setTimeout(lauf, DRUCK_WARTEN);
}
// Geschriebenes, das als Länge oder Winkel übernommen wurde, kommt immer vom Blatt (v45): der Wert steht
// gedruckt am Teil, die Handschrift wäre doppelt. Gilt auch, wenn der Schalter Druckschrift aus ist.
function spaeterEntfernen(striche) {
  druckOffen++;
  const lauf = () => {
    if (editor.beschaeftigt) { setTimeout(lauf, 300); return; }
    druckOffen--;
    editor.stricheEntfernen(striche);
    knoepfeAktualisieren();
  };
  setTimeout(lauf, DRUCK_WARTEN);
}
// v81 (Stefan, 27.12.2026), v83: Über 140 Grad kann die Maschine nicht biegen, dann wird es ein Umschlag
const umschlagText = `Über ${UMSCHLAG_AB}° kann die Maschine nicht biegen: als Umschlag (180°) gesetzt.`;
function steilMelden({ umschlag, winkel }) {
  toast([umschlag ? umschlagText : '', winkel ? `Knapper Winkel auf ${WINKEL_MAX}° gesetzt.` : ''].filter(Boolean).join(' '), { text: 'Zurück', aktion: () => editor.rueckgaengig() });
}
// Winkel setzen, der neben eine Biegung geschrieben wurde
function winkelUebernehmen(ziel, grad, striche) {
  // v60: 180 Grad = Umschlag
  grad = Math.ceil(grad - 0.15); // v84: nur ganze Grad
  const gesetzt = grad >= 1 && grad <= 180 && editor.biegewinkelSetzen(ziel.el, ziel.ecke, grad);
  if (!gesetzt) { toast('Der Winkel ließ sich hier nicht setzen. Bitte 1 bis 180 Grad.'); return false; }
  toast(gesetzt === 'umschlag' ? umschlagText : grad >= 180 ? 'Umschlag übernommen' : `Winkel ${Math.round(grad)}° übernommen`);
  spaeterEntfernen(striche);
  return true;
}
function massErsetzenPlanen(el, i, feld, striche, immer = false) {
  if (!druckschrift && !immer) { // v81: Handschrift bleibt, die Zeichnung passt sich nach der Schreibpause an
    if (feld !== 'masse') return;
    const lauf = () => {
      if (editor.beschaeftigt || neueStriche.length) { setTimeout(lauf, 300); return; }
      if (!druckschrift) editor.massstabHand(el);
    };
    setTimeout(lauf, DRUCK_WARTEN);
    return;
  }
  spaeterErsetzen(() => {
    const rahmen = hs.stricheRahmen(striche);
    if (editor.handErsetzen([{ el, i, feld, striche }]) && feld === 'masse') {
      kuerzlichErsetzt.push({ rahmen, el, i, zeit: Date.now() });
      while (kuerzlichErsetzt.length > 6) kuerzlichErsetzt.shift();
    }
  }, immer);
}
function alleInDruckschrift() {
  const n = editor.handErsetzen();
  toast(n ? `${n} ${n === 1 ? 'Maß steht' : 'Maße stehen'} jetzt in Druckschrift. „Zurück“ bringt die Handschrift wieder.` : 'Keine handgeschriebenen Maße auf dem Blatt.');
}

// v59 (Stefan, 18.12.2026): Geschriebene Länge ohne Komma ist in Zentimetern gemeint (20 = 0,20 m, 164 = 1,64 m),
// mit Komma in Metern (20,0 = 20 m). Mit Meter-Zeichen dahinter bleibt die Zahl Meter. VERALTET: Regel "ab 100" (v58).
function geschriebeneLaenge(erg) { return laengeAus(erg.text)?.laenge ?? erg.wert; }
/** v81: Seitenmaß in Metern aus einer Strichgruppe, auch mit einem Plus oder Minus. inMeter: hinter der letzten Zahl steht ein m. */
function seiteLesen(klein, seite, inMeter = false) {
  const plus = plusTeilen(klein), minus = plus ? null : minusTeilen(klein), t = plus || minus;
  if (t) {
    const li = zahlLesen(t.links, t.links), re = zahlLesen(t.rechts, t.rechts);
    const a = li && geschriebeneLaenge(li.erg), b = re && (inMeter ? re.erg.wert : geschriebeneLaenge(re.erg));
    const w = li && re ? Math.round((plus ? a + b : a - b) * 1000) / 1000 : 0;
    if (w > 0) return w;
  }
  const gel = zahlLesen(klein, null, seite);
  return gel ? (inMeter ? gel.erg.wert : geschriebeneLaenge(gel.erg)) : null;
}

// Seitenmaß eines Umrisses in Metern setzen
async function seiteSetzen(el, i, eingabe, hand = false, ohneVerlauf = false) {
  editor.seiteMassSetzen(el, i, eingabe.wert, hand, ohneVerlauf);
  return eingabe.wert;
}

// Länge in Metern setzen (geschrieben mit m oder Wellenlinie, oder im Fenster getippt)
function laengeUebernehmen(el, wert) {
  editor.bauteilAngabeSetzen(el, { laenge: wert });
  const text = wert.toFixed(2).replace('.', ',');
  toast(`Länge ${text} m übernommen`, { text: 'Ändern', aktion: () => massDialog({ laengeVon: el, wert: el.laenge }) });
}

// Weiteren Abschnitt an ein Profil hängen (Profil ist über Pos./Z gewählt): 1 m, 2 m, 4 m vom selben Profil
function abschnittAnhaengen(el, stueck, laenge, zugabe = 0) {
  const neu = { stueck, laenge, ...(zugabe > 0 ? { zugabe } : {}) };
  const liste = [...editor.abschnitte(el), neu];
  editor.abschnitteSetzen(el, liste);
  const was = `${stueck > 1 ? stueck + ' × ' : ''}${laengeText(neu)}`;
  toast(liste.length > 1 ? `Abschnitt ${was} angehängt: ${abschnitteText(liste)}` : `Länge ${was} übernommen`, { text: 'Ändern', aktion: () => abschnitteDialog(el) });
}
// v59: "3,0 + 5" geschrieben: ein waagrechter und ein senkrechter gerader Strich, die sich kreuzen, zwischen Länge und Zugabe (cm)
function plusTeilen(klein) {
  const gerade = (st) => {
    const q = st.punkte, a = q[0], b = q[q.length - 1], sehne = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let weg = 0; for (let i = 1; i < q.length; i++) weg += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]);
    let w = Math.abs(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI) % 180; if (w > 90) w = 180 - w;
    return sehne >= 15 && weg / sehne < 1.25 ? { sehne, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], w } : null;
  };
  for (let i = 0; i < klein.length; i++) for (let k = 0; k < klein.length; k++) {
    if (i === k) continue;
    const g = gerade(klein[i]), h = gerade(klein[k]);
    if (!g || !h || g.w > 25 || h.w < 65) continue;                                  // g waagrecht, h senkrecht
    if (Math.hypot(g.m[0] - h.m[0], g.m[1] - h.m[1]) > 0.35 * Math.max(g.sehne, h.sehne)) continue; // kreuzen sich in der Mitte
    if (Math.max(g.sehne, h.sehne) > 2.2 * Math.min(g.sehne, h.sehne)) continue;      // etwa gleich lang (keine 4, keine 7 mit Querstrich)
    const r = hs.stricheRahmen([klein[i], klein[k]]);
    const rest = klein.filter((_, n) => n !== i && n !== k);
    const links = rest.filter(st => hs.stricheRahmen([st]).maxX <= r.minX + 0.3 * (r.maxX - r.minX));
    const rechts = rest.filter(st => hs.stricheRahmen([st]).minX >= r.maxX - 0.3 * (r.maxX - r.minX));
    if (links.length && rechts.length && links.length + rechts.length === rest.length) return { links, rechts };
  }
  return null;
}
// v70 (Stefan, 20.12.2026): "15 - 2,5" geschrieben: ein einzelner waagrechter gerader Strich auf halber Höhe, links und rechts davon Ziffern.
// Der Strich berührt keine andere Ziffer in der Breite (sonst wäre es der Querstrich einer 7, 5 oder 4).
function minusTeilen(klein) {
  if (klein.length < 3) return null;
  const ganz = hs.stricheRahmen(klein), H = ganz.maxY - ganz.minY || 1;
  for (let i = 0; i < klein.length; i++) {
    const q = klein[i].punkte, a = q[0], b = q[q.length - 1], sehne = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let weg = 0; for (let k = 1; k < q.length; k++) weg += Math.hypot(q[k][0] - q[k - 1][0], q[k][1] - q[k - 1][1]);
    let w = Math.abs(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI) % 180; if (w > 90) w = 180 - w;
    if (sehne < Math.max(12, 0.22 * H) || weg / sehne > 1.25 || w > 20) continue;
    const r = hs.stricheRahmen([klein[i]]), my = (r.minY + r.maxY) / 2;
    if (my < ganz.minY + 0.25 * H || my > ganz.minY + 0.75 * H) continue;
    const rest = klein.filter((_, n) => n !== i);
    const links = rest.filter(st => hs.stricheRahmen([st]).maxX <= r.minX);
    const rechts = rest.filter(st => hs.stricheRahmen([st]).minX >= r.maxX);
    if (links.length && rechts.length && links.length + rechts.length === rest.length) return { links, rechts };
  }
  return null;
}
// "3 x 2" geschrieben: zwei gekreuzte gerade Striche zwischen Stückzahl und Länge
function malTeilen(klein) {
  const gerade = (st) => {
    const q = st.punkte, a = q[0], b = q[q.length - 1], sehne = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let weg = 0; for (let i = 1; i < q.length; i++) weg += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]);
    return sehne >= 20 && weg / sehne < 1.25 ? { a, b, sehne, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], w: Math.atan2(b[1] - a[1], b[0] - a[0]) } : null;
  };
  for (let i = 0; i < klein.length; i++) for (let j = i + 1; j < klein.length; j++) {
    const g = gerade(klein[i]), h = gerade(klein[j]);
    if (!g || !h) continue;
    let d = Math.abs(g.w - h.w) * 180 / Math.PI; d = d % 180; if (d > 90) d = 180 - d;
    if (d < 50 || Math.hypot(g.m[0] - h.m[0], g.m[1] - h.m[1]) > 0.35 * Math.max(g.sehne, h.sehne)) continue;
    // beide Striche schräg (kein Plus, keine 4 oder 7)
    const schraeg = (w) => { let a = Math.abs(w * 180 / Math.PI) % 180; if (a > 90) a = 180 - a; return a > 20 && a < 70; };
    if (!schraeg(g.w) || !schraeg(h.w)) continue;
    const r = hs.stricheRahmen([klein[i], klein[j]]);
    const rest = klein.filter((_, k) => k !== i && k !== j);
    const links = rest.filter(st => hs.stricheRahmen([st]).maxX <= r.minX + 0.3 * (r.maxX - r.minX));
    const rechts = rest.filter(st => hs.stricheRahmen([st]).minX >= r.maxX - 0.3 * (r.maxX - r.minX));
    if (links.length && rechts.length && links.length + rechts.length === rest.length) return { links, rechts };
  }
  return null;
}

async function handAuswerten(gruppe) {
  const quelle = Array.isArray(gruppe) ? gruppe : neueStriche;
  if (!Array.isArray(gruppe)) neueStriche = [];
  const striche = quelle.filter(s => editor.elemente.includes(s));
  if (!striche.length) return;
  // geladen: ohne await weiter, damit das Maß vor dem nächsten Strich im Verlauf steht
  if (!hs.bereit()) { try { await hs.laden(); } catch { return; } }
  // nur kleine Striche (Schrift), große sind Zeichnung
  const klein = striche.filter(s => { const r = hs.stricheRahmen([s]); return r.maxY - r.minY < schriftGrenze() && r.maxX - r.minX < schriftGrenze(); });
  if (!klein.length || klein.length < striche.length) return;
  // Ist ein Schenkel angetippt (er leuchtet und wartet), geht die Zahl dorthin, egal wo sie steht
  const wahl = editor.gewaehlterSchenkel();

  // Grad-Zeichen allein nachgesetzt (nach einer Pause): die Zahl links davon war kein Schenkelmaß, sondern ein Winkel
  if (klein.length === 1) {
    const alle = new Map(editor.elemente.filter(x => x.sid).map(x => [x.sid, x]));
    for (const el of editor.elemente) {
      for (const [i, sids] of Object.entries(el.masseHand || {})) {
        if (!Array.isArray(sids) || el.masse?.[i] == null) continue;
        const st = sids.map(id => alle.get(id)).filter(Boolean);
        if (st.length !== sids.length) continue;
        const z = hs.stricheRahmen(st);
        if (!hs.istGradZeichen(klein[0], z)) continue;
        const ziel = editor.winkelNahe([(z.minX + z.maxX) / 2, (z.minY + z.maxY) / 2], Math.max(600, (z.maxY - z.minY) * 8));
        if (!ziel) continue;
        const wert = el.masse[i];
        editor.schenkelMassSetzen(el, +i, null, false, true);
        winkelUebernehmen(ziel, wert, [...st, klein[0]]);
        return;
      }
    }
    for (const k of kuerzlichErsetzt) {
      if (Date.now() - k.zeit > 8000 || !editor.elemente.includes(k.el) || k.el.masse?.[k.i] == null || k.el.masseHand?.[k.i]) continue;
      if (!hs.istGradZeichen(klein[0], k.rahmen)) continue;
      const z = k.rahmen;
      const ziel = editor.winkelNahe([(z.minX + z.maxX) / 2, (z.minY + z.maxY) / 2], Math.max(600, (z.maxY - z.minY) * 8));
      if (!ziel) continue;
      const wert = k.el.masse[k.i];
      editor.schenkelMassSetzen(k.el, k.i, null, false, true);
      kuerzlichErsetzt.splice(kuerzlichErsetzt.indexOf(k), 1);
      winkelUebernehmen(ziel, wert, klein);
      return;
    }
  }
  // Zahl mit Grad-Zeichen dahinter, neben einer Biegung: Biegewinkel dieser Ecke
  if (klein.length >= 2) {
    const sortiert = [...klein].sort((a, b) => hs.stricheRahmen([a]).minX - hs.stricheRahmen([b]).minX);
    const letzter = sortiert[sortiert.length - 1], rest = sortiert.slice(0, -1);
    const rr = hs.stricheRahmen(rest);
    if (hs.istGradZeichen(letzter, rr)) {
      const ziel = editor.winkelNahe([(rr.minX + rr.maxX) / 2, (rr.minY + rr.maxY) / 2], Math.max(600, (rr.maxY - rr.minY) * 8));
      const gelesen = ziel ? zahlLesen(rest, rest) : null;
      if (gelesen) { winkelUebernehmen(ziel, gelesen.erg.wert, klein); return; }
    }
  }

  // Meter-Zeichen allein nachgesetzt (nach einer Pause): die Zahl links davon wird zur Länge
  if (klein.length === 1 && hs.istMeterZeichen(klein[0])) {
    const m = hs.stricheRahmen(klein);
    const alle = new Map(editor.elemente.filter(x => x.sid).map(x => [x.sid, x]));
    for (const el of editor.elemente) {
      for (const [i, sids] of Object.entries(el.masseHand || {})) {
        if (!Array.isArray(sids) || el.masse?.[i] == null) continue;
        const st = sids.map(id => alle.get(id)).filter(Boolean);
        if (st.length !== sids.length) continue;
        const z = hs.stricheRahmen(st), zh = z.maxY - z.minY;
        const luecke = m.minX - z.maxX;
        if (luecke < -0.2 * zh || luecke > 1.5 * zh) continue;       // direkt rechts neben der Zahl
        if (m.maxY < z.minY || m.minY > z.maxY + 0.3 * zh) continue; // auf gleicher Höhe
        if (!hs.istMeterZeichen(klein[0], zh)) continue;
        const wert = el.masse[i];
        editor.schenkelMassSetzen(el, +i, null, false, true);
        laengeUebernehmen(el, wert);
        const weg = [...st, klein[0]];
        spaeterEntfernen(weg);
        return;
      }
    }
    // Die Zahl steht schon in Druckschrift: gleiche Prüfung an der Stelle, an der sie geschrieben war
    for (const k of kuerzlichErsetzt) {
      if (Date.now() - k.zeit > 8000 || !editor.elemente.includes(k.el) || k.el.masse?.[k.i] == null || k.el.masseHand?.[k.i]) continue;
      const z = k.rahmen, zh = z.maxY - z.minY;
      const luecke = m.minX - z.maxX;
      if (luecke < -0.2 * zh || luecke > 1.5 * zh) continue;
      if (m.maxY < z.minY || m.minY > z.maxY + 0.3 * zh) continue;
      if (!hs.istMeterZeichen(klein[0], zh)) continue;
      const wert = k.el.masse[k.i];
      editor.schenkelMassSetzen(k.el, k.i, null, false, true);
      laengeUebernehmen(k.el, wert);
      kuerzlichErsetzt.splice(kuerzlichErsetzt.indexOf(k), 1);
      spaeterEntfernen(klein);
      return;
    }
    return; // eine Wellenlinie allein ist kein Maß
  }

  // Zahl mit Meter-Zeichen dahinter: Länge des Bauteils, kein Schenkelmaß
  if (klein.length >= 2) {
    const sortiert = [...klein].sort((a, b) => hs.stricheRahmen([a]).minX - hs.stricheRahmen([b]).minX);
    const letzter = sortiert[sortiert.length - 1], rest = sortiert.slice(0, -1);
    const rr = hs.stricheRahmen(rest), lr = hs.stricheRahmen([letzter]);
    const zh = rr.maxY - rr.minY;
    if (lr.minX > rr.maxX - 0.15 * (lr.maxX - lr.minX) && hs.istMeterZeichen(letzter, zh)) {
      // v81: "3,50 + 2,20 m" neben einer Seite
      if (!wahl && !editor.laengeGewaehlt() && (plusTeilen(rest) || minusTeilen(rest))) {
        const ortS = zahlOrt(rest), mitteS = [(rr.minX + rr.maxX) / 2, (rr.minY + rr.maxY) / 2];
        const se = editor.seiteNahe(mitteS, 0, ortS), sch = se ? editor.schenkelNahe(mitteS, 0, ortS) : null;
        const w = se && (!sch || se.d <= sch.d) ? seiteLesen(rest, se, true) : null;
        if (w != null) {
          await seiteSetzen(se.el, se.i, { wert: w });
          spaeterEntfernen(klein);
          toast(`${seiteText(se.el, w, true)} übernommen`, { text: 'Ändern', aktion: () => massDialog({ seite: se.el, index: se.i, wert: se.el.seiten?.[se.i], hand: false }) });
          return;
        }
      }
      const gelesen = zahlLesen(rest, klein, wahl, !!wahl);
      if (gelesen) {
        // für die Länge angetipptes Teil (dort wird angehängt), sonst das Teil des wartenden Schenkels (v76), sonst das Teil, neben dem die Zahl steht
        const gewaehlt = editor.laengeGewaehlt();
        // Seite eines Umrisses mit Gesamtlänge (Grundriss), wenn sie näher liegt als jeder Schenkel: Seitenmaß in Metern
        const ortM = zahlOrt(rest);
        const seiteM = gewaehlt || wahl ? null : editor.seiteNahe(gelesen.mitte, 0, ortM);
        const schenkelM = seiteM ? editor.schenkelNahe(gelesen.mitte, 0, ortM) : null;
        if (seiteM && (!schenkelM || seiteM.d <= schenkelM.d)) {
          const wert = await seiteSetzen(seiteM.el, seiteM.i, { wert: gelesen.erg.wert }, false, false);
          if (wert == null) return;
          spaeterEntfernen(klein);
          toast(`${seiteText(seiteM.el, wert, true)} übernommen`, { text: 'Ändern', aktion: () => massDialog({ seite: seiteM.el, index: seiteM.i, wert: seiteM.el.seiten?.[seiteM.i], hand: seiteM.el.seitenHand?.[seiteM.i] }) });
          return;
        }
        // v76: liegt eine Skizze näher als jedes Kantteil, aber nicht direkt daneben, bleibt die Zahl stehen und geht nicht an ein Teil weiter weg
        const skizze = gewaehlt || wahl ? null : editor.seiteNahe(gelesen.mitte, 350);
        if (skizze && skizze.d < (editor.schenkelNahe(gelesen.mitte, 900)?.d ?? Infinity)) return;
        const ziel = gewaehlt || wahl?.el || editor.bauteilNahe(gelesen.mitte, Math.max(900, zh * 8));
        if (!ziel) return;
        if (gewaehlt) abschnittAnhaengen(ziel, 1, gelesen.erg.wert);
        else laengeUebernehmen(ziel, gelesen.erg.wert);
        spaeterEntfernen(klein);
      }
      return; // mit Meter-Zeichen nie als Schenkelmaß deuten
    }
  }

  // Teil für die Länge angetippt (Pos./Z ist blau): die Zahl wird seine Länge in Metern, ohne Meter-Zeichen
  const lWahl = wahl ? null : editor.laengeGewaehlt();
  if (lWahl) {
    // Das Teil bleibt gewählt: jede weitere Zahl hängt einen Abschnitt an, bis woanders hingetippt wird
    const plus = plusTeilen(klein), haupt = plus ? plus.links : klein;
    let zugabe = 0;
    if (plus) {
      const zg = zahlLesen(plus.rechts, plus.rechts);
      if (!zg || zg.erg.wert > 99) return;
      zugabe = zg.erg.wert;
    }
    const mal = malTeilen(haupt);
    if (mal) {
      const st = zahlLesen(mal.links, mal.links), la = zahlLesen(mal.rechts, mal.rechts);
      if (!st || !la || !Number.isInteger(st.erg.wert) || st.erg.wert > 999) return;
      abschnittAnhaengen(lWahl, st.erg.wert, geschriebeneLaenge(la.erg), zugabe);
      spaeterEntfernen(klein);
      return;
    }
    const gel = zahlLesen(haupt, plus ? haupt : null);
    if (!gel) return;
    abschnittAnhaengen(lWahl, 1, geschriebeneLaenge(gel.erg), zugabe);
    spaeterEntfernen(klein);
    return;
  }
  // Seite eines Umrisses mit eingeschalteter Gesamtlänge, wenn sie näher liegt als jeder Schenkel
  const g0 = hs.stricheRahmen(klein), mitte0 = [(g0.minX + g0.maxX) / 2, (g0.minY + g0.maxY) / 2];
  const ort0 = zahlOrt(klein); // v76: nur, was direkt neben der Zahl liegt
  const seite = wahl ? null : editor.seiteNahe(mitte0, 0, ort0);
  const schenkel0 = wahl ? null : editor.schenkelNahe(mitte0, 0, ort0);
  if (seite && (!schenkel0 || seite.d <= schenkel0.d)) {
    const lang = seiteLesen(klein, seite);
    if (lang == null) { nichtGelesen(klein, { ...seite, seite: true }); return; }
    const sids = klein.map(s => (s.sid = s.sid || 'h' + Math.random().toString(36).slice(2, 9)));
    const wert = await seiteSetzen(seite.el, seite.i, { wert: lang }, sids, true);
    if (wert == null) return;
    massErsetzenPlanen(seite.el, seite.i, 'seiten', klein);
    toast(`${seiteText(seite.el, wert, true)} übernommen`, { text: 'Ändern', aktion: () => massDialog({ seite: seite.el, index: seite.i, wert: seite.el.seiten?.[seite.i], hand: seite.el.seitenHand?.[seite.i] }) });
    return;
  }
  // v68 (Stefan, 19.12.2026): "15 + 2,5" am Schenkel geschrieben: zusammenrechnen (17,5)
  let gelesen = null;
  const plusS = plusTeilen(klein);
  if (plusS) {
    const li = zahlLesen(plusS.links, plusS.links, wahl, !!wahl), re = zahlLesen(plusS.rechts, plusS.rechts, wahl, !!wahl);
    if (li && re) {
      const g = hs.stricheRahmen(klein), wert = Math.round((li.erg.wert + re.erg.wert) * 100) / 100;
      gelesen = { erg: { wert, text: String(wert).replace('.', ',') }, g, mitte: [(g.minX + g.maxX) / 2, (g.minY + g.maxY) / 2] };
    }
  }
  // v70: "15 - 2,5" am Schenkel geschrieben: abziehen (12,5)
  const minusS = !gelesen && !plusS ? minusTeilen(klein) : null;
  if (minusS) {
    const li = zahlLesen(minusS.links, minusS.links, wahl, !!wahl), re = zahlLesen(minusS.rechts, minusS.rechts, wahl, !!wahl);
    if (li && re && li.erg.wert > re.erg.wert) {
      const g = hs.stricheRahmen(klein), wert = Math.round((li.erg.wert - re.erg.wert) * 100) / 100;
      gelesen = { erg: { wert, text: String(wert).replace('.', ',') }, g, mitte: [(g.minX + g.maxX) / 2, (g.minY + g.maxY) / 2] };
    }
  }
  if (!gelesen) gelesen = zahlLesen(klein, null, wahl, !!wahl);
  if (!gelesen) { nichtGelesen(klein, wahl || schenkel0, !!wahl); return; }
  const { erg } = gelesen;
  const ziel = wahl || schenkel0;
  if (!ziel) {
    // v54: Zahl ohne Teil in der Nähe: bei eingeschalteter Druckschrift steht sie nach kurzer Zeit gedruckt da
    if (druckschrift) spaeterErsetzen(() => editor.zahlAlsText(klein, erg.text || String(erg.wert).replace('.', ',')));
    return;
  }
  // Striche kennzeichnen: Radieren der Zahl entfernt auch das Maß
  const sids = klein.map(s => (s.sid = s.sid || 'h' + Math.random().toString(36).slice(2, 9)));
  editor.schenkelMassSetzen(ziel.el, ziel.i, erg.wert, sids, true); // sofort übernehmen, ohne eigenen Zurück-Schritt
  massErsetzenPlanen(ziel.el, ziel.i, 'masse', klein, !!wahl); // v76: vom wartenden Schenkel springt die Zahl immer an ihren Platz
  if (wahl) editor.schenkelWaehlen(null);           // Zahl erkannt: Leuchten aus
  else editor.schenkelMarkieren(ziel.el, ziel.i, 1200); // kurz zeigen, wohin die Zahl ging
  const text = String(erg.wert).replace('.', ',');
  toast(`${text} cm übernommen`, { text: 'Ändern', aktion: () => massDialog({ bauteil: ziel.el, index: ziel.i, wert: ziel.el.masse?.[ziel.i], hand: sids }) });
}

// ---------- Maße ----------
// Ziel: { element } Maßlinie, { bauteil, index, wert, hand } Schenkel, { laengeVon, wert } Länge des Teils,
// { seite, index, wert, hand } Seite eines Umrisses mit Gesamtlänge (Meter)
let massZiel = null;
// Liste der Abschnitte eines Profils: Stück und Länge je Zeile
let abschnittZiel = null;
function abschnittZeile(a) {
  const z = document.createElement('div'); z.className = 'zeile';
  const st = document.createElement('input'); st.inputMode = 'numeric'; st.autocomplete = 'off'; st.value = a ? String(a.stueck) : '1'; st.className = 'st';
  const la = document.createElement('input'); la.inputMode = 'decimal'; la.autocomplete = 'off'; la.placeholder = '3,0 + 5'; la.value = a ? laengeEingabe(a.laenge, a.zugabe) : ''; la.className = 'la';
  // v68 (Stefan, 20.12.2026): Lage des Abschnitts, z. B. Traufe Nord, Ortgang links
  const lg = document.createElement('input'); lg.autocomplete = 'off'; lg.placeholder = 'Lage, z. B. Traufe Nord'; lg.value = a?.lage || ''; lg.className = 'lage'; lg.maxLength = 40; lg.setAttribute('list', 'lageListe');
  const weg = document.createElement('button'); weg.textContent = '✕'; weg.setAttribute('aria-label', 'Abschnitt entfernen');
  weg.onclick = () => { z.remove(); abschnittSumme(); };
  st.oninput = la.oninput = abschnittSumme;
  z.append(st, ' × ', la, ' ', lg, ' ', weg);
  return z;
}
function abschnittLesen() {
  const liste = [];
  for (const z of $('abschnittListe').children) {
    const lt = z.querySelector('.la').value.trim(), stt = z.querySelector('.st').value.trim();
    if (!lt) continue;
    const l = laengeAus(lt), n = stt ? Number(stt) : 1;
    if (!l || l.laenge > 999 || l.zugabe > 99 || !Number.isInteger(n) || n < 1 || n > 9999) return null;
    const lage = z.querySelector('.lage')?.value.trim();
    liste.push({ stueck: n, laenge: l.laenge, ...(l.zugabe ? { zugabe: l.zugabe } : {}), ...(lage ? { lage } : {}) });
  }
  return liste;
}
function abschnittSumme() {
  const l = abschnittLesen();
  $('abschnittSumme').textContent = l == null ? 'Bitte gültige Zahlen eingeben.' : l.length ? `Gesamt: ${l.reduce((a, x) => a + x.stueck, 0)} Stück, ${meterText(l.reduce((a, x) => a + x.stueck * laengeGesamt(x), 0))} m` : '';
}
function abschnitteDialog(el, leereZeile = false) {
  if (!editor.elemente.includes(el)) return;
  abschnittZiel = el;
  const liste = editor.abschnitte(el);
  $('abschnittListe').replaceChildren(...liste.map(abschnittZeile));
  if (leereZeile || !liste.length) $('abschnittListe').append(abschnittZeile(null));
  abschnittSumme();
  $('dlgAbschnitte').showModal();
}
$('abschnittNeu').onclick = () => { const z = abschnittZeile(null); $('abschnittListe').append(z); z.querySelector('.la').focus(); };
$('abschnittAbbrechen').onclick = () => $('dlgAbschnitte').close();
$('abschnittOk').onclick = () => {
  const l = abschnittLesen();
  if (l == null) { toast('Keine gültige Zahl. Länge z. B. 2 oder 2,5, Stück als ganze Zahl.'); return; }
  if (abschnittZiel && editor.elemente.includes(abschnittZiel)) editor.abschnitteSetzen(abschnittZiel, l);
  editor.laengeWaehlen(null);
  $('dlgAbschnitte').close();
  if ($('dlgKantliste').open) kantlisteZeigen();
};
$('massMehr').onclick = () => { const el = massZiel?.laengeVon; massZu(); if (el) abschnitteDialog(el, true); };

function massDialog(ziel) {
  // Profil mit mehreren Abschnitten: Liste statt einer einzelnen Länge
  if (ziel.laengeVon && editor.abschnitte(ziel.laengeVon).length > 1) { abschnitteDialog(ziel.laengeVon); return; }
  massZiel = ziel;
  const dlg = $('dlgMass');
  const istSeite = !!ziel.seite;
  if (istSeite) ziel.bauteil = ziel.seite; // gleiche Wege für Leuchten und Blättern
  const istWinkel = !!ziel.winkelVon;
  const istLinie = !!ziel.element, istLaenge = !!ziel.laengeVon, istSchenkel = !istLinie && !istLaenge && !istWinkel;
  $('massTitel').textContent = istWinkel ? 'Biegewinkel' : istLinie ? 'Maßlinie (cm)' : istLaenge ? 'Länge des Teils' : istSeite ? 'Länge dieser Seite' : 'Maß für diesen Schenkel (cm)';
  $('massHinweis').textContent = istWinkel ? 'Biegewinkel wie an der Maschine: 0 = gerade, 90 = rechter Winkel. Das Teil dreht sich ab dieser Biegung mit, die Maße bleiben.' : istLaenge
    ? 'Ohne Komma sind Zentimeter gemeint (98 = 98 cm, 164 = 1,64 m), mit Komma Meter (3,0 = 3 m). Zugabe mit Plus in cm: 3,0 + 5.'
    : istSeite ? 'Ohne Komma sind Zentimeter gemeint (98 = 98 cm, 164 = 1,64 m), mit Komma Meter (12,5 = 12,50 m). Plus und Minus rechnen: 3,50 + 2,20 ergibt 5,70 m.' + (ziel.seite.summe ? ' Die Summe steht neben dem Umriss.' : '')
    : 'Maß in cm, z. B. 15 oder 2,5. Plus und Minus rechnen: 15 + 2,5 ergibt 17,5, 15 - 2,5 ergibt 12,5. Der Zuschnitt Z erscheint neben dem Bauteil, sobald jeder Schenkel ein Maß hat.';
  $('massEingabe').inputMode = istSeite || istLaenge ? 'text' : 'decimal';
  // v68: Plus-Knopf (die Zifferntastatur hat kein Plus) und Winkel wahlweise als Meterstabwinkel
  $('massPlus').hidden = !istSchenkel; // v81: auch an Seiten
  $('massMinus').hidden = $('massPlus').hidden;
  $('massWinkelZeile').hidden = !istWinkel;
  if (istWinkel) { $('massPlan').checked = !!ziel.plan; $('massArtMeter').checked = winkelArt === 'meter' && gradZuMeterstab(180 - ziel.wert) != null; $('massArtGrad').checked = !$('massArtMeter').checked; winkelHinweis(); }
  $('massAusZeile').hidden = !istSeite || !ziel.seite.summe;
  $('massMehr').hidden = !istLaenge;
  // v81 (Stefan, 27.12.2026): Name der Seite und andere Maße auf dieser Länge, nur am Grundriss
  const grundriss = istSeite && !!(ziel.seite.summe || ziel.seite.grundrissKey);
  $('massNameZeile').hidden = $('massNamen').hidden = !grundriss;
  $('massAnders').hidden = !(grundriss && ziel.wert > 0);
  if (grundriss) {
    $('massName').value = ziel.seite.seitenName?.[ziel.index] || '';
    const da = Object.values(ziel.seite.seitenName || {});
    $('massNamen').replaceChildren(...[...new Set(['OG', 'Traufe links', 'Traufe rechts', ...da])].slice(0, 6).map(n => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = n;
      b.onclick = () => { $('massName').value = n; };
      return b;
    }));
    $('massAnders').textContent = editor.variantenAn(ziel.seite, ziel.index).length ? 'Andere Maße ändern' : 'Andere Maße hier';
  }
  if (istSeite) $('massAus').checked = (ziel.seite.seitenAus || []).includes(ziel.index);
  $('massEingabe').value = istWinkel && $('massArtMeter').checked ? String(gradZuMeterstab(180 - ziel.wert)).replace('.', ',') : istLinie ? (ziel.element.text || '') : ziel.wert == null ? '' : istLaenge ? laengeEingabe(ziel.wert, ziel.laengeVon.zugabe) : istSeite ? laengeEingabe(ziel.wert) : String(ziel.wert).replace('.', ',');
  $('massLoeschen').style.display = !istWinkel && (istLinie || ziel.wert != null) ? '' : 'none';
  $('massWahl').hidden = !istSchenkel;
  dlg.classList.remove('links', 'rechts');
  if (istSchenkel) {
    const liste = editor.schenkelVon(ziel.bauteil), nr = liste.indexOf(ziel.index);
    const bisher = ziel.wert != null ? `bisher ${String(ziel.wert).replace('.', ',')}` : 'noch ohne Maß';
    $('massWo').textContent = `${istSeite ? 'Seite' : 'Schenkel'} ${nr + 1} von ${liste.length}, ${bisher}`;
    $('massZurueck').disabled = nr <= 0;
    $('massVor').disabled = nr < 0 || nr >= liste.length - 1;
    editor.schenkelMarkieren(ziel.bauteil, ziel.index); // leuchtet, bis das Fenster zugeht
    // Fenster auf die andere Bildschirmhälfte, damit der Schenkel sichtbar bleibt
    const ort = editor.schenkelAmBildschirm(ziel.bauteil, ziel.index);
    if (ort) dlg.classList.add(ort.x < window.innerWidth / 2 ? 'rechts' : 'links');
  }
  if (!dlg.open) dlg.showModal();
  const vorher = $('massEingabe').value;
  setTimeout(() => { $('massEingabe').focus(); if ($('massEingabe').value === vorher) $('massEingabe').select(); }, 50); // schon getippt: nichts mehr markieren
}
const massZu = () => { $('dlgMass').close(); editor.schenkelWaehlen(null); };
// v68 (Stefan, 20.12.2026): Winkel in Grad oder als Meterstabwinkel. Meterstab = Öffnungswinkel zwischen den Schenkeln, Biegewinkel = 180 minus diesem.
let winkelArt = 'grad';
function winkelHinweis() {
  $('massHinweis').textContent = $('massArtMeter').checked
    ? 'Meterstab am zweiten Gelenk knicken und die Spitze an den Stab legen. Die Zahl an der Spitze eingeben (50 bis 79,75 cm; 67,75 = rechter Winkel). Gilt für den Winkel zwischen den beiden Schenkeln.'
    : 'Biegewinkel wie an der Maschine: 0 = gerade, 90 = rechter Winkel, 180 = Umschlag. Das Teil dreht sich ab dieser Biegung mit, die Maße bleiben.';
}
// Eingabe im Winkelfenster als Biegewinkel in Grad (null = ungültig)
function winkelGelesen() {
  const z = zahlAus($('massEingabe').value.trim().replace(/°|cm/gi, ''), true);
  if (z == null) return null;
  if (!$('massArtMeter').checked) return Math.ceil(z - 0.15); // v84: nur ganze Grad, wie in der Anzeige aufgerundet
  const offen = meterstabZuGrad(z);
  return offen == null ? null : Math.round(180 - offen);
}
for (const id of ['massArtGrad', 'massArtMeter']) $(id).addEventListener('change', () => {
  // Zahl im Feld in die andere Schreibweise umrechnen (vorher war die jeweils andere Art gewählt)
  const meter = $('massArtMeter').checked, z = zahlAus($('massEingabe').value.trim().replace(/°|cm/gi, ''), true);
  let grad = null;
  if (z != null) grad = meter ? z : (meterstabZuGrad(z) == null ? null : Math.round(180 - meterstabZuGrad(z)));
  if (grad != null) { const neu = meter ? gradZuMeterstab(180 - grad) : grad; $('massEingabe').value = neu == null ? '' : String(neu).replace('.', ','); }
  winkelArt = meter ? 'meter' : 'grad';
  speicher.schreiben('winkelArt', winkelArt);
  winkelHinweis();
  $('massEingabe').focus(); $('massEingabe').select();
});
const massRechnen = (zeichen) => () => {
  const f = $('massEingabe'), t = f.value.trim();
  if (t && !/[+−-]$/.test(t)) f.value = `${t} ${zeichen} `;
  f.focus(); f.setSelectionRange(f.value.length, f.value.length);
};
$('massPlus').onclick = massRechnen('+');
$('massMinus').onclick = massRechnen('-'); // v70
$('dlgMass').addEventListener('close', () => editor.schenkelWaehlen(null));
// Eingabe des Fensters übernehmen; false = ungültig, Fenster bleibt offen
function massSpeichern() {
  const t = $('massEingabe').value.trim();
  if (massZiel.element) { editor.massTextSetzen(massZiel.element, t); return true; }
  if (massZiel.seite) {
    const el = massZiel.seite, i = massZiel.index, alt = el.seiten?.[i];
    const e = t ? meterAus(t) : null;
    if (t && !e) { toast('Keine gültige Länge. Bitte z. B. 12,5 (Meter) oder 250 (Zentimeter) eingeben.'); $('massEingabe').select(); return false; }
    editor.seiteAusSetzen(el, i, $('massAus').checked);
    if (!$('massNameZeile').hidden) editor.seiteNameSetzen(el, i, $('massName').value); // v81
    if (e && e.wert !== alt) seiteSetzen(el, i, e);
    return true;
  }
  if (massZiel.winkelVon) {
    const g = winkelGelesen();
    if (!(g >= 1 && g <= 180)) { toast($('massArtMeter').checked ? 'Bitte den Meterstab-Wert von 50 bis 79,75 cm eingeben.' : 'Bitte einen Winkel von 1 bis 180 Grad eingeben (180 = Umschlag).'); $('massEingabe').select(); return false; }
    const gesetzt = g !== massZiel.wert && editor.biegewinkelSetzen(massZiel.winkelVon, massZiel.ecke, g);
    if (g !== massZiel.wert && !gesetzt) { toast('Der Winkel ließ sich hier nicht setzen.'); return false; }
    if (gesetzt === 'umschlag') toast(umschlagText);
    // v68: Umschlag plan aufliegend (ohne Spalt) oder offen
    if (g >= 180 && $('massPlan').checked !== !!massZiel.plan) editor.umschlagPlanSetzen(massZiel.winkelVon, massZiel.ecke, $('massPlan').checked);
    else if (g >= 180 && g !== massZiel.wert && $('massPlan').checked) editor.umschlagPlanSetzen(massZiel.winkelVon, massZiel.ecke, true);
    return true;
  }
  if (massZiel.laengeVon) {
    const l = t ? laengeAus(t) : null;
    if (t && (!l || l.laenge > 999 || l.zugabe > 99)) { toast('Keine gültige Länge. Bitte z. B. 98 (Zentimeter), 3,0 (Meter) oder 3,0 + 5 eingeben.'); $('massEingabe').select(); return false; }
    editor.bauteilAngabeSetzen(massZiel.laengeVon, { laenge: l ? l.laenge : null, zugabe: l?.zugabe || null });
    editor.laengeWaehlen(null);
    return true;
  }
  const z = summeAus(t); // v68: 15 + 2,5 wird zusammengerechnet
  if (z == null && t) { toast('Keine gültige Zahl. Bitte z. B. 15 oder 2,5 oder 15 + 2,5 eingeben.'); $('massEingabe').select(); return false; }
  const alt = massZiel.bauteil.masse?.[massZiel.index];
  if (z == null && alt == null) return true;       // leer gelassen: nichts ändern
  if (z === alt) return true;                       // unverändert
  editor.schenkelMassSetzen(massZiel.bauteil, massZiel.index, z, z == null ? false : massZiel.hand);
  return true;
}
// v75: eingetippt statt gelesen: die Handschrift dieser Zahl kommt vom Blatt
function geschriebenesWeg() {
  if (massZiel?.geschrieben && $('massEingabe').value.trim()) spaeterEntfernen(massZiel.geschrieben);
}
$('massOk').onclick = () => { if (massSpeichern()) { geschriebenesWeg(); massZu(); } };
// Pfeile: Eingabe übernehmen und zum Schenkel davor oder danach wechseln
function massWechseln(schritt) {
  if (!massZiel?.bauteil || !massSpeichern()) return;
  geschriebenesWeg();
  const el = massZiel.bauteil, liste = editor.schenkelVon(el);
  const i = liste[liste.indexOf(massZiel.index) + schritt];
  if (i == null) return;
  if (massZiel.seite) massDialog({ seite: el, index: i, wert: el.seiten?.[i], hand: el.seitenHand?.[i] });
  else massDialog({ bauteil: el, index: i, wert: el.masse?.[i], hand: el.masseHand?.[i] });
}
$('massZurueck').onclick = () => massWechseln(-1);
$('massVor').onclick = () => massWechseln(1);
$('massEingabe').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('massOk').click(); } });
$('massAbbrechen').onclick = () => massZu();
$('massLoeschen').onclick = () => {
  if (massZiel.element) { editor.auswahl = [massZiel.element]; editor.auswahlLoeschen(); }
  else if (massZiel.laengeVon) editor.bauteilAngabeSetzen(massZiel.laengeVon, { laenge: null });
  else if (massZiel.seite) editor.seiteMassSetzen(massZiel.seite, massZiel.index, null);
  else editor.schenkelMassSetzen(massZiel.bauteil, massZiel.index, null);
  massZu();
};

// ---------- v81 (Stefan, 27.12.2026): Andere Maße auf einer Länge, z. B. Attika oben 45 statt 20 cm ----------
let andersZiel = null; // { q: Skizze, i: Seite, haupt: Kantteil, felder: [{ i, feld }] }
$('massAnders').onclick = () => {
  const { seite: q, index: i } = massZiel;
  if (!massSpeichern()) return;
  geschriebenesWeg();
  massZu();
  const teile = editor.profileAn(q);
  if (!teile.length) { toast('Erst das Kantteil und den Grundriss zusammen markieren und „Längen aus Skizze“ wählen. Dann weiß die App, welches Teil hier sitzt.', null, 8000); return; }
  andersZiel = { q, i };
  const liste = editor.kantliste(), wahl = $('andersTeil');
  wahl.replaceChildren(...teile.map((el, n) => new Option(`Pos. ${liste.find(k => k.el === el)?.pos ?? '?'}${el.name ? ' ' + el.name : ''}`, String(n))));
  $('andersTeilZeile').hidden = teile.length < 2;
  wahl.onchange = () => andersZeigen(teile[+wahl.value]);
  const schon = teile.findIndex(el => editor.variantenAn(q, i, el).length);
  wahl.value = String(Math.max(0, schon));
  andersZeigen(teile[Math.max(0, schon)]);
  $('dlgAnders').showModal();
};
function andersZeigen(haupt) {
  const { q, i } = andersZiel, v = editor.variantenAn(q, i, haupt)[0], w = editor.umrissSumme(q).werte[i], name = q.seitenName?.[i];
  const zh = editor.zuschnittVon(haupt), lh = editor.schenkelVon(haupt), lv = v ? editor.schenkelVon(v) : [];
  Object.assign(andersZiel, { haupt, w, felder: [] });
  $('andersHinweis').textContent = `Nur ändern, was auf ${name ? `„${name}“ (${meterText(w)} m)` : `diesen ${meterText(w)} m`} anders ist. Daraus wird eine eigene Position.`;
  $('andersBild').replaceChildren(editor.skizzeBild(v || haupt, 280, 170));
  $('andersListe').replaceChildren(...lh.map((n, k) => {
    const l = document.createElement('label'), s = document.createElement('span'), f = document.createElement('input'), alt = zh.werte[n];
    s.textContent = `Schenkel ${k + 1}`;
    f.inputMode = 'decimal'; f.autocomplete = 'off'; f.placeholder = 'cm';
    f.value = cmFeld(v ? v.masse?.[lv[k]] ?? alt : alt);
    f.oninput = andersRechnen; f.onfocus = () => f.select();
    l.append(s, f);
    andersZiel.felder.push({ n, feld: f, alt, label: l });
    return l;
  }));
  $('andersLaenge').value = laengeEingabe(v?.abw.laenge > 0 ? Math.min(w, v.abw.laenge) : w);
  $('andersVon').textContent = `von ${meterText(w)} m`;
  andersRechnen();
}
const cmFeld = (x) => (x == null ? '' : String(x).replace('.', ','));
function andersRechnen() {
  let z = 0, fehlt = false;
  for (const f of andersZiel.felder) { const x = summeAus(f.feld.value); if (x > 0) z += x; else fehlt = true; f.label.classList.toggle('geaendert', x !== (f.alt ?? null)); }
  $('andersZ').textContent = fehlt ? 'Zuschnitt Z = ?' : `Zuschnitt Z = ${zahlDE(z, 2)} cm`;
}
$('andersAbbrechen').onclick = () => $('dlgAnders').close();
$('andersOk').onclick = () => {
  const { q, i, haupt, w, felder } = andersZiel, masse = {};
  for (const f of felder) {
    const t = f.feld.value.trim(), x = t ? summeAus(t) : null;
    if (t && !(x > 0)) { toast('Keine gültige Zahl. Bitte z. B. 45 oder 2,5 eingeben.'); f.feld.select(); return; }
    if (x != null) masse[f.n] = x;
  }
  const l = meterAus($('andersLaenge').value);
  if (!l || l.wert > w + 0.0005) { toast(`Bitte eine Länge bis ${meterText(w)} m eingeben, z. B. ${laengeEingabe(w)}.`); $('andersLaenge').select(); return; }
  if (felder.every(f => (masse[f.n] ?? null) === (f.alt ?? null))) { toast('Noch kein Maß geändert.'); return; }
  const neu = !editor.variantenAn(q, i, haupt).length, v = editor.varianteSetzen(q, i, haupt, masse, l.wert < w - 0.0005 ? l.wert : null);
  $('dlgAnders').close();
  if (!v) return;
  const k = editor.kantliste().find(x => x.el === v);
  toast(`${k ? `Pos. ${k.pos}` : 'Teil'} ${neu ? 'angelegt' : 'geändert'}: ${meterText(l.wert)} m${k?.z != null ? `, Z = ${cmFeld(k.z)} cm` : ''}.`);
};

// ---------- Bild ----------
// Eigenes kleines Menü zuerst: schließt beim Tippen daneben. Das Android-Auswahlfenster kommt erst nach der Wahl.
function bildMenuZeigen(an) {
  const m = $('bildMenu');
  if (!an) { m.hidden = true; return; }
  const r = $('btnBild').getBoundingClientRect();
  m.hidden = false;
  // v57: Die Werkzeuge stehen oben, das Menü klappt unter dem Knopf auf
  m.style.top = Math.min(r.bottom + 6, innerHeight - m.offsetHeight - 8) + 'px';
  m.style.left = Math.max(8, Math.min(r.left, innerWidth - m.offsetWidth - 8)) + 'px';
}
$('btnBild').onclick = () => bildMenuZeigen($('bildMenu').hidden);
$('bildFoto').onclick = () => { bildMenuZeigen(false); $('bildKamera').click(); };
$('bildGalerie').onclick = () => { bildMenuZeigen(false); $('bildDatei').click(); };
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('#bildMenu, #btnBild')) bildMenuZeigen(false);
});
$('bildKamera').onchange = () => bildLaden($('bildKamera'));
$('bildDatei').onchange = () => bildLaden($('bildDatei'));
async function bildLaden(feld) {
  const datei = feld.files[0];
  feld.value = '';
  if (!datei) return;
  try {
    const bmp = await createImageBitmap(datei, { imageOrientation: 'from-image' });
    const f = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * f); c.height = Math.round(bmp.height * f);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    editor.bildEinfuegen(c.toDataURL('image/jpeg', 0.85), c.width, c.height);
    document.querySelector('.wz[data-wz="auswahl"]').click();
    editor.zeichnen();
  } catch (e) {
    toast('Bild ließ sich nicht laden: ' + e.message);
  }
}

// ---------- Formen ----------
const FORM_SYMBOLE = {};
document.querySelectorAll('#formMenu [data-form]').forEach(b => { FORM_SYMBOLE[b.dataset.form] = b.querySelector('svg').innerHTML; });
function formMenuZeigen(an) {
  const m = $('formMenu');
  if (!an) { m.hidden = true; return; }
  const r = $('btnFormen').getBoundingClientRect();
  m.hidden = false;
  // v57: Die Werkzeuge stehen oben, das Menü klappt unter dem Knopf auf
  m.style.top = Math.min(r.bottom + 6, innerHeight - m.offsetHeight - 8) + 'px';
  m.style.left = Math.max(8, Math.min(r.left, innerWidth - m.offsetWidth - 8)) + 'px';
  m.querySelectorAll('[data-form]').forEach(x => x.classList.toggle('aktiv', x.dataset.form === editor.formTyp));
}
function formWaehlen(typ) {
  editor.formTyp = FORM_SYMBOLE[typ] ? typ : 'rechteck';
  $('formSymbol').innerHTML = FORM_SYMBOLE[editor.formTyp];
  speicher.schreiben('formTyp', editor.formTyp);
  messLeisteZeigen();
}

// ---------- v70 (Stefan, 20.12.2026): Messen im Plan ----------
// Form "Messen": Strecke ziehen, die Länge steht in Metern daran. Der Maßstab kommt aus "1 : n" (nur bei einem PDF-Plan,
// dessen Papiergröße bekannt ist) oder aus einer Strecke, deren wahre Länge eingegeben wird (Eichen).
let messOhne = new Set(); // Strecken, die für die Summe nicht mehr zählen ("Summe neu")
let messStrecke = null;   // Strecke, an der geeicht wird
function messLeisteZeigen() {
  const l = $('messLeiste');
  const an = editor.werkzeug === 'form' && editor.formTyp === 'messen';
  l.hidden = !an;
  if (!an) return;
  const s = editor.messSumme(messOhne);
  $('messStand').textContent = !editor.messen ? 'Noch kein Maßstab: erste Strecke ziehen'
    : `Maßstab ${editor.messen.text || 'gesetzt'} · Summe ${s.meter.toFixed(2).replace('.', ',')} m (${s.anzahl} ${s.anzahl === 1 ? 'Strecke' : 'Strecken'})`;
  $('messNeu').hidden = !editor.messen || !s.anzahl;
}
function gemessen(el) {
  if (!editor.messen) massstabDialog(el);
  messLeisteZeigen();
}
function massstabDialog(strecke = null) {
  messStrecke = strecke || editor.gemessene().pop() || null;
  const papier = editor.planPapier();
  $('messArtN').disabled = !papier;
  $('messArtEichen').disabled = !messStrecke;
  const eichen = !!messStrecke && (!papier || !/^1:/.test(editor.messen?.text || '1:'));
  $('messArtEichen').checked = eichen;
  $('messArtN').checked = !eichen && !!papier;
  $('messN').value = /^1:(\d+)$/.exec(editor.messen?.text || '')?.[1] || '100';
  $('messLaenge').value = '';
  $('messHinweis').textContent = !papier && !messStrecke ? 'Bitte zuerst mit "Messen" eine Strecke über ein bekanntes Maß im Plan ziehen.'
    : !papier ? 'Dieses Bild hat keine bekannte Papiergröße. Eichen: Strecke über ein bekanntes Maß ziehen und die wahre Länge eintragen.'
      : 'Bei eingescannten Plänen stimmt der aufgedruckte Maßstab oft nicht genau. Sicherer ist Eichen an einem bekannten Maß.';
  $('dlgMessen').showModal();
  setTimeout(() => (eichen ? $('messLaenge') : $('messN')).focus(), 50);
}
$('messAbbrechen').onclick = () => $('dlgMessen').close();
$('messOk').onclick = () => {
  if ($('messArtN').checked && !$('messArtN').disabled) {
    const n = zahlAus($('messN').value);
    if (!(n > 0)) { toast('Bitte den Maßstab als Zahl eintragen, z. B. 100.'); return; }
    editor.massstabSetzen(editor.planPapier() / n, `1:${String(n).replace('.', ',')}`);
  } else if ($('messArtEichen').checked && messStrecke) {
    const m = laengeInMetern($('messLaenge').value);
    if (!(m > 0)) { toast('Bitte die wahre Länge der Strecke eintragen, z. B. 3,50.'); return; }
    const [a, b] = messStrecke.punkte;
    editor.massstabSetzen(Math.hypot(b[0] - a[0], b[1] - a[1]) / m, 'geeicht');
  } else { toast('Bitte Maßstab oder Eichen wählen.'); return; }
  $('dlgMessen').close();
  messLeisteZeigen();
};
/** Eingabe beim Eichen: Zahl in Metern ("3,5" oder "3,50 m"), mit "cm" in Zentimetern */
function laengeInMetern(text) {
  const t = String(text || '').trim().toLowerCase();
  const z = zahlAus(t.replace(/\s*(m|cm|mm)$/, ''));
  if (!(z > 0)) return null;
  return t.endsWith('mm') ? z / 1000 : t.endsWith('cm') ? z / 100 : z;
}
$('messMassstab').onclick = () => massstabDialog();
$('messNeu').onclick = () => { messOhne = new Set(editor.gemessene()); messLeisteZeigen(); };
document.querySelectorAll('#formMenu [data-form]').forEach(b => b.addEventListener('click', () => {
  formWaehlen(b.dataset.form);
  formMenuZeigen(false);
}));
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('#formMenu, #btnFormen')) formMenuZeigen(false);
});

// ---------- Standarddetails ----------
function alleGruppen() {
  const extra = profile.sichtbare().map(p => p.typ).filter(t => t && !DETAIL_TYPEN.includes(t));
  return [...DETAIL_TYPEN, ...new Set(extra)];
}
function detailsAufbauen() {
  const liste = $('detailListe');
  liste.replaceChildren();
  const eigene = profile.sichtbare().map(p => ({ ...p, eigen: true }));
  // v54: Eine geänderte Standardvorlage (standard = Kennung des festen Details) steht an dessen Stelle
  const ersatz = new Map(eigene.filter(p => p.standard && DETAILS.some(d => d.id === p.standard)).map(p => [p.standard, p]));
  const alleVorlagen = [...DETAILS.map(d => ersatz.get(d.id) || d), ...eigene.filter(p => ersatz.get(p.standard) !== p)];
  for (const typ of alleGruppen()) {
    const eintraege = alleVorlagen.filter(d => d.typ === typ);
    if (!eintraege.length) continue;
    const h = document.createElement('h3'); h.textContent = typ;
    const raster = document.createElement('div'); raster.className = 'raster';
    for (const d of eintraege) {
      const b = document.createElement('button');
      b.title = d.name;
      b.innerHTML = detailSvg(d);
      const s = document.createElement('small'); s.textContent = d.name; b.append(s);
      b.onclick = () => { if (b.dataset.lang) { delete b.dataset.lang; return; } detailEinfuegen(d); $('dlgDetails').close(); };
      if (d.eigen) b.classList.add('eigen');
      if (d.standard) b.classList.add('standardGeaendert');
      {
        // langes Drücken: Vorlage pflegen (eigene und feste Standardvorlagen)
        let t = null;
        b.addEventListener('pointerdown', () => { t = setTimeout(() => { b.dataset.lang = '1'; $('dlgDetails').close(); profilDialog(d); }, 600); });
        for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => clearTimeout(t));
        b.addEventListener('contextmenu', (e) => e.preventDefault());
      }
      raster.append(b);
    }
    liste.append(h, raster);
  }
}
// v85 (Stefan, 01.01.2027): Attika, Dachfläche und Fassade wählt man im Dashboard im Ordner Aufmaß. Kantschablonen gibt es nur auf Zuruf
// über den Knopf "Kantschablone" in der Dachfläche und der Fassade, jeweils nur die, die dazugehören.
const SCHABLONEN = {
  ziegelverwahrung: [ZK_NAME.verwahrung, () => ZK_SYMBOL.verwahrung, () => zkDialog('verwahrung')], kaminverkleidung: [ZK_NAME.verkleidung, () => ZK_SYMBOL.verkleidung, () => zkDialog('verkleidung')], // v89
  kaminkeil: ['Kaminverwahrung Blechdach', () => KEIL_SYMBOL, () => keilDialog()], fensterbank: ['Fensterbank', () => BANK_SYMBOL, () => bankDialog()],
  ...Object.fromEntries(Object.entries(FALZE).map(([form, f]) => [form, [f.name, () => FALZ_SYMBOL[form], () => falzDialog(form)]])),
};
const SCHABLONEN_FUER = { dach: [...Object.keys(FALZE), 'kaminkeil', 'ziegelverwahrung', 'kaminverkleidung'], fassade: ['fensterbank', 'wand'] };
function schablonenDialog(art) {
  let gruppe = '';
  $('schablonenListe').replaceChildren(...SCHABLONEN_FUER[art].flatMap((k) => {
    const [name, symbol, tun] = SCHABLONEN[k], g = FALZE[k]?.gruppe || '', kopf = g !== gruppe, b = document.createElement('button'), t = document.createElement('small');
    b.title = name; b.dataset.schablone = k; b.innerHTML = symbol(); t.textContent = name; b.append(t);
    b.onclick = () => { $('dlgSchablonen').close(); tun(); };
    gruppe = g;
    return kopf ? [Object.assign(document.createElement('h3'), { textContent: g || 'Weitere', className: 'schabGruppe' }), b] : [b]; // v88: First und Grat mit Unterkategorien
  }));
  $('dlgSchablonen').showModal();
}
$('schablonenAbbrechen').onclick = () => $('dlgSchablonen').close();
const VORLAGEN = { attika: () => attikaDialog(), dach: () => einteilungDialog(null, 'dach'), fassade: () => einteilungDialog(null, 'fassade') };
const vorlageOeffnen = (art) => VORLAGEN[art]?.();
function detailEinfuegen(d) {
  const teile = vorlageTeile(d); // v87: 1 cm Blech = 3,5 mm auf dem Blatt, höchstens so groß wie das Blatt
  // Baugruppe: alle Teile kommen zusammen aufs Blatt und sind gemeinsam markiert, jedes bleibt ein eigenes Kantteil
  editor.einfuegen(teile.map(t => ({
    typ: t.punkte.length > 2 ? 'linienzug' : 'linie', punkte: t.punkte.map(p => [...p]), farbe: editor.farbe, breite: STAERKEN[editor.staerke],
    detail: d.id, name: teile.length > 1 ? '' : d.name, ohneMass: [...t.ohneMass], ...(t.rund.length ? { rund: [...t.rund] } : {}),
    ...(Object.keys(t.masse || {}).length ? { masse: { ...t.masse } } : {}), // v54: Standardmaße der Vorlage, am Blatt änderbar
  })));
  document.querySelector('.wz[data-wz="auswahl"]').click();
  editor.zeichnen();
}

// ---------- v77 (Stefan, 23.12.2026): Verwahrung Kaminkeil. Maße eingeben, die App zeichnet die Abwicklung, beim Speichern entsteht die DXF ----------
const KEIL_SYMBOL = '<svg viewBox="0 0 100 90"><path d="M8 12H62V36L84 30L86 62L16 80L10 46Z" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><path d="M54 12V44L10 40M54 44L12 56M54 44L85 46" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="5 3"/></svg>';
let keilZiel = null; // vorhandenes Detail, dessen Maße geändert werden
const keilFelder = () => [...$('dlgKeil').querySelectorAll('input[data-mass]')];
$('keilZugaben').replaceChildren(...ZUGABEN.map(([k, name]) => {
  const z = document.createElement('div'); z.className = 'keilZeile';
  const t = document.createElement('span'); t.textContent = name;
  const s = document.createElement('select'); s.className = 'filter'; s.dataset.zugabe = k; s.setAttribute('aria-label', 'Zugabe ' + name);
  s.append(new Option('wählen ...', ''), new Option('ohne', 'ohne'), new Option('Umschlag', 'Umschlag'), new Option('Falz', 'Falz'));
  const i = document.createElement('input'); i.className = 'filter'; i.inputMode = 'decimal'; i.autocomplete = 'off'; i.placeholder = 'cm'; i.dataset.zugabeMass = k; i.setAttribute('aria-label', name + ' in cm');
  z.append(t, s, i);
  return z;
}));
function keilWerte() {
  const w = { ecke: $('keilEcke').value, modus: $('keilModus').value, zugabe: {} };
  for (const i of keilFelder()) if (!i.closest('[data-modus]') || i.closest('[data-modus]').dataset.modus === w.modus) w[i.dataset.mass] = zahlAus(i.value, true);
  for (const [k] of ZUGABEN) {
    const art = $('dlgKeil').querySelector(`[data-zugabe="${k}"]`).value;
    w.zugabe[k] = art === 'ohne' || !art ? { art } : { art, mass: zahlAus($('dlgKeil').querySelector(`[data-zugabe-mass="${k}"]`).value, true) };
  }
  return w;
}
// v82: Standardmaße. Baumaße bleiben leer, die Blechdicke folgt dem Blattkopf oder dem Material
const materialArt = () => { const m = String(editor.kopf.material || '').toLowerCase(); return /kupfer/.test(m) ? 'kupfer' : /zink/.test(m) && !/verz/.test(m) ? 'zink' : /ugitop|edelstahl/.test(m) ? 'edelstahl' : /verz|stahl/.test(m) ? 'stahl' : 'alu'; };
const keilStandard = () => ({ aufkantung: 15, blech: editor.kopf.blechdicke > 0 ? editor.kopf.blechdicke : MATERIAL[materialArt()].dicke });
// v84: schluessel() = Name des eigenen Standards, merken = Felder, die dazugehören, zusatz() = weitere Werte (Auswahlfelder)
const leiste = (ort, alle, werk, quellen, schluessel, merken, zusatz = () => ({})) => {
  const standard = () => ({ ...werk(), ...eigenstandard.eigene(schluessel()) });
  const l = standardleiste(() => alle().filter(i => standard()[i.dataset.mass] != null && (quellen[i.dataset.mass] || eigenstandard.eigene(schluessel())[i.dataset.mass] != null)).map(i => {
    const k = i.dataset.mass, e = i.closest('label').querySelector('.einheit'), eigen = eigenstandard.eigene(schluessel())[k] != null;
    return { input: i, name: e.previousSibling.textContent.trim(), einheit: e.textContent, standard: standard()[k], quelle: eigen ? ['E', werk()[k] == null ? 'ab Werk leer' : `Werk: ${String(werk()[k]).replace('.', ',')} ${e.textContent}`] : quellen[k] };
  }), { toast, teile: () => [{ schluessel: schluessel(), werk: werk(), werte: { ...Object.fromEntries(alle().filter(i => merken().includes(i.dataset.mass)).map(i => [i.dataset.mass, zahlAus(i.value, true)])), ...zusatz() } }] });
  $(ort).append(l.el);
  return l;
};
// Zugaben stehen im eigenen Standard als "zugabe.oben" und "zugabeMass.oben"
const keilZugabeWerte = () => { const z = keilWerte().zugabe; return Object.fromEntries(Object.entries(z).filter(([, x]) => x.art && (x.art === 'ohne' || x.mass > 0)).flatMap(([k, x]) => [['zugabe.' + k, x.art], ...(x.art === 'ohne' ? [] : [['zugabeMass.' + k, x.mass]])])); };
const keilStd = leiste('keilStandard', keilFelder, keilStandard, QUELLEN.keil, () => 'kaminkeil', () => ['aufkantung', 'dachblech', 'ueberstand', 'frei', 'radius'], keilZugabeWerte);
function keilNeu() {
  const e = eigenstandard.eigene('kaminkeil'), w = { ...keilStandard(), zugabe: {} };
  for (const [k, x] of Object.entries(e)) { const [art, ort] = k.split('.'); if (!ort) w[k] = x; else if (art === 'zugabe') w.zugabe[ort] = { art: x, mass: e['zugabeMass.' + ort] }; }
  return w;
}
function keilPruefen() {
  keilStd.pruefen();
  for (const e of $('dlgKeil').querySelectorAll('[data-modus]')) e.hidden = e.dataset.modus !== $('keilModus').value;
  for (const [k] of ZUGABEN) $('dlgKeil').querySelector(`[data-zugabe-mass="${k}"]`).style.visibility = ['', 'ohne'].includes($('dlgKeil').querySelector(`[data-zugabe="${k}"]`).value) ? 'hidden' : '';
  const w = keilWerte(), fehlt = fehlendeAngaben(w), h = $('keilHinweis');
  let text = '', gut = false;
  if (fehlt.length) text = 'Es fehlt noch: ' + fehlt.join(', ') + '.';
  else {
    try {
      const k = kaminkeil(w).winkel, g = (x) => Math.round(x * 180 / Math.PI) + '°', c = (x) => (x / 10).toFixed(1).replace('.', ',');
      text = `Kaminrückseite ${g(k.P)}, Keil ${g(k.W)}, Dach ${g(k.G)}, freie Fläche ${g(k.F)}` + (w.modus === 'winkel' ? `. Ergibt Keilhöhe ${c(k.h)} cm, Keiltiefe ${c(k.t)} cm` : '');
      gut = true;
    } catch (e) { text = e.message; }
  }
  h.textContent = text; h.classList.toggle('fehler', !gut && !fehlt.length);
  $('keilOk').disabled = !gut;
  return gut ? w : null;
}
function keilDialog(el = null) {
  keilZiel = el;
  const w = el?.werte || keilNeu(), z = (x) => (x == null ? '' : String(x).replace('.', ','));
  $('keilEcke').value = w.ecke || ''; $('keilModus').value = w.modus || 'cm';
  for (const i of keilFelder()) i.value = z(w[i.dataset.mass]);
  for (const [k] of ZUGABEN) {
    $('dlgKeil').querySelector(`[data-zugabe="${k}"]`).value = w.zugabe?.[k]?.art || '';
    $('dlgKeil').querySelector(`[data-zugabe-mass="${k}"]`).value = z(w.zugabe?.[k]?.mass);
  }
  $('keilOk').textContent = el ? 'Übernehmen' : 'Zeichnen';
  keilPruefen();
  $('dlgKeil').showModal();
}
$('dlgKeil').addEventListener('input', keilPruefen);
$('dlgKeil').addEventListener('change', keilPruefen);
$('keilAbbrechen').onclick = () => $('dlgKeil').close();
$('keilOk').onclick = () => {
  const w = keilPruefen();
  if (!w) return;
  $('dlgKeil').close();
  document.querySelector('.wz[data-wz="auswahl"]').click();
  editor.verwahrungSetzen(w, keilZiel);
  toast('Kaminverwahrung gezeichnet. DXF und PDF entstehen beim Speichern.');
};
$('auswahlVerwahrung').onclick = () => { const el = editor.auswahl[0]; if (el?.typ === 'verwahrung') { if (el.art === 'einteilung') einteilungDialog(el); else if (el.art === 'attika') attikaDialog(el); else if (el.art === 'ziegelkamin') zkDialog(el.werte.teil, el); else if (el.art === 'falz') falzDialog(el.werte.form, el); else (el.art === 'fensterbank' ? bankDialog : keilDialog)(el); } };
const vorlageName = (el) => (el.art === 'einteilung' ? 'Einteilung' : el.art === 'attika' ? 'Attika' : el.art === 'ziegelkamin' ? ZK_NAME[el.werte.teil] : el.art === 'falz' ? falzName(el.werte) : el.art === 'fensterbank' ? 'Fensterbank' : 'Kaminverwahrung Blechdach');
// v79: Zu jedem Falz eine Schablone in 1:1 als eigenes PDF
async function schablonenDateien() {
  const dateien = [], falze = editor.verwahrungen().map((el, i) => ({ el, i })).filter(({ el }) => el.art === 'falz');
  // v80: die an den Rändern einer Einteilung gewählten Details, jedes einmal, mit der Neigung der Fläche
  const schon = new Set();
  for (const { werte } of editor.verwahrungen().filter(el => el.art === 'einteilung')) for (const v of detailListe(werte)) {
    const k = JSON.stringify(v);
    if (schon.has(k)) continue;
    schon.add(k);
    falze.push({ el: { art: 'falz', werte: v }, i: falze.some(f => f.el.werte.form === v.form) ? falze.length : 0 });
  }
  for (const { el, i } of falze) {
    let d;
    try { d = verwahrungVon(el); } catch { continue; }
    const blatt = schabloneBlatt(d), art = `Schablone ${vorlageName(el)}${i ? ' ' + (i + 1) : ''}`;
    const blob = await pdfVektor(1, (ctx) => schabloneZeichnen(ctx, d, blatt, verwahrungZeichnen), { titel: `${art} ${bezeichnung()}`, autor: absender(), blatt });
    dateien.push({ name: dateiname('pdf').replace(/( \d{4}-\d\d-\d\d)?(\.pdf)$/, ` ${art}$1$2`), blob, unter: CAD_ORDNER });
  }
  return dateien;
}
// v84 (Stefan, 01.01.2027): nur noch DXF, dazu die PDF mit derselben Ansicht, beides im Unterordner "CAD". Im Aufmaß-Ordner steht nur das Aufmaß.
// Name: "Aufmass <Baustelle> <Ansicht> <Datum>", ab dem zweiten gleichen Detail mit Nummer.
const CAD_ORDNER = 'CAD';
async function cadDateien() {
  const dateien = [], zahl = new Map();
  for (const el of editor.verwahrungen()) {
    let d;
    try { d = verwahrungVon(el); } catch { continue; }
    const grund = vorlageName(el), nr = (zahl.get(grund) || 0) + 1, art = nr > 1 ? `${grund} ${nr}` : grund;
    zahl.set(grund, nr);
    const dazu = async (name, elemente, seiten) => {
      const datei = (endung) => dateiname(endung).replace(/( \d{4}-\d\d-\d\d)?(\.\w+)$/, ` ${name}$1$2`);
      dateien.push({ name: datei('dxf'), blob: new Blob([dxfSchreiben(elemente)], { type: 'application/dxf' }), unter: CAD_ORDNER });
      if (seiten) dateien.push({ name: datei('pdf'), blob: await pdfVektor(seiten.length, (ctx, i) => editor.anhangZeichnen(ctx, seiten[i], i, seiten.length), { titel: `${bezeichnung()} ${name}`, autor: absender() }), unter: CAD_ORDNER });
    };
    if (el.art === 'falz') { await dazu(`Schablone ${art}`, d.cad || d.elemente, null); continue; } // die PDF dazu ist die Schablone in 1:1
    if (el.art === 'ziegelkamin') { await dazu(art, kaminCad(d.ergebnis), [(ctx) => editor.detailSeite(ctx, d), ...ziegelkaminSeiten(d)]); continue; } // v89: DXF mit allen Blechen in 1:1
    await dazu(art, d.cad || d.elemente, [(ctx) => editor.detailSeite(ctx, d)]);
    if (d.cadBleche) await dazu(`${art} Bleche`, d.cadBleche, attikaSeiten(d, verwahrungZeichnen));
    for (const k of (d.kamine || []).filter(x => x.ergebnis)) await dazu(`${nr > 1 ? art + ' ' : ''}Kaminbleche ${k.nr}`, kaminCad(k.ergebnis), kaminSeiten([k], d.ergebnis));
  }
  return dateien;
}

// ---------- v78 (Stefan, 24.12.2026): Vorlage Fensterbank. Jedes Maß wird abgefragt, die App zeichnet Abwicklung und Profil ----------
const BANK_SYMBOL = '<svg viewBox="0 0 100 90"><path d="M14 30L70 18L88 26L88 40L32 54L14 44Z M14 30L32 40L88 26 M32 40V54" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><path d="M14 30V20L70 8V18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/></svg>';
let bankZiel = null;
$('bankRaster').replaceChildren(...BANK_MASSE.map(([k, name, einheit]) => {
  const l = document.createElement('label'), e = document.createElement('span'), i = document.createElement('input');
  e.className = 'einheit'; e.textContent = einheit;
  i.className = 'filter'; i.dataset.mass = k; i.inputMode = 'decimal'; i.autocomplete = 'off';
  l.append(name + ' ', e, i);
  return l;
}));
const bankFelder = () => [...$('dlgBank').querySelectorAll('input[data-mass]')];
const bankStd = leiste('bankStandard', bankFelder, () => BANK_STANDARD, QUELLEN.bank, () => 'fensterbank', () => Object.keys(BANK_STANDARD));
function bankPruefen() {
  bankStd.pruefen();
  const w = {};
  for (const i of bankFelder()) w[i.dataset.mass] = zahlAus(i.value, true);
  const fehlt = bankFehlt(w), h = $('bankHinweis'), z = (x) => (x / 10).toFixed(1).replace('.', ',');
  let text = '', gut = false;
  if (fehlt.length) text = 'Es fehlt noch: ' + fehlt.join(', ') + '.';
  else {
    try { const m = fensterbank(w).masse; text = `Zuschnitt ${z(m.zuschnitt)} x ${z(m.gesamt)} cm, Kantwinkel vorn und hinten ${biegewinkelText(m.kante)}` + (m.sa > 0 ? `, Faltlinie vorn ${Math.round(m.falte * 180 / Math.PI)}°.` : '.'); gut = true; } catch (e) { text = e.message; }
  }
  h.textContent = text; h.classList.toggle('fehler', !gut && !fehlt.length);
  $('bankOk').disabled = !gut;
  return gut ? w : null;
}
function bankDialog(el = null) {
  bankZiel = el;
  for (const i of bankFelder()) { const x = (el?.werte || { ...BANK_STANDARD, ...eigenstandard.eigene('fensterbank') })[i.dataset.mass]; i.value = x == null ? '' : String(x).replace('.', ','); }
  $('bankOk').textContent = el ? 'Übernehmen' : 'Zeichnen';
  bankPruefen();
  $('dlgBank').showModal();
}
$('dlgBank').addEventListener('input', bankPruefen);
$('bankAbbrechen').onclick = () => $('dlgBank').close();
$('bankOk').onclick = () => {
  const w = bankPruefen();
  if (!w) return;
  $('dlgBank').close();
  document.querySelector('.wz[data-wz="auswahl"]').click();
  editor.verwahrungSetzen(w, bankZiel, 'fensterbank');
  toast('Fensterbank gezeichnet. Der Knopf "3D" zeigt sie im Raum.');
};

// ---------- v89 (Stefan, 02.01.2027): Kamin im Ziegeldach, Verwahrung (Entwurf V14) und Verkleidung (Entwurf V5) ----------
const ZK_SYMBOL = {
  verwahrung: '<svg viewBox="0 0 100 90"><path d="M6 78L94 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="5 3"/><path d="M14 76L34 63Q40 59 40 52V38 M88 24L70 36Q63 40 63 32V22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><path d="M43 56V8H60V45" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
  verkleidung: '<svg viewBox="0 0 100 90"><path d="M22 20H78V28H22Z M28 28V80 M72 28V54L28 80" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><path d="M36 14H64V20 M36 14V20 M6 88L94 36 M36 34H42 M48 34H54 M60 34H66" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
};
let zkZiel = null, zkTeil = 'verwahrung';
const zkFelder = () => [...$('zkRaster').querySelectorAll('input[data-mass]')];
const zkWerk = () => ZK_STANDARD[zkTeil];
const zkSchluessel = () => (zkTeil === 'verkleidung' ? 'kaminverkleidung' : 'ziegelverwahrung');
const zkStd = leiste('zkStandard', zkFelder, zkWerk, QUELLEN.ziegelkamin, zkSchluessel, () => Object.keys(zkWerk()));
const zkWahl = () => (zkTeil === 'verkleidung' ? 'lochform' : 'knick');
const zkLesen = () => ({ teil: zkTeil, [zkWahl()]: $('zkWahl').value, ...Object.fromEntries(zkFelder().map(i => [i.dataset.mass, zahlAus(i.value, true)])) });
// v90 (Stefan, 02.01.2027): N2 folgt der Dachneigung, bis es von Hand geändert wird. Leeren stellt das Folgen wieder her.
let zkN2Frei = false;
function zkN2(feld) {
  const n2 = $('zkRaster').querySelector('[data-mass=n2]'), dn = $('zkRaster').querySelector('[data-mass=neigung]');
  if (!n2) return;
  if (feld === n2) zkN2Frei = n2.value.trim() !== '';
  else if (!zkN2Frei) n2.value = dn.value;
}
function zkPruefen() {
  zkStd.pruefen();
  const w = zkLesen(), fehlt = zkFehlt(w), h = $('zkHinweis');
  let text = '', gut = false;
  if (fehlt.length) text = 'Es fehlt noch: ' + fehlt.join(', ') + '.';
  else {
    try {
      const e = ziegelkaminRechnen(w);
      text = e.bleche.filter(b => !/rechts/.test(b.name)).map(b => `${b.name.replace(' links', '')} ${blechZuschnitt(b).join(' x ')}`).join(', ') + ' mm. ' + e.hinweise.join(' ');
      gut = true;
    } catch (e) { text = e.message; }
  }
  h.textContent = text; h.classList.toggle('fehler', !gut && !fehlt.length);
  $('zkOk').disabled = !gut;
  return gut ? w : null;
}
function zkRaster(werte) {
  $('zkRaster').replaceChildren(...zkMasse({ teil: zkTeil, lochform: $('zkWahl').value }).map(([k, name, einheit]) => {
    const l = document.createElement('label'), e = document.createElement('span'), i = document.createElement('input');
    e.className = 'einheit'; e.textContent = einheit;
    i.className = 'filter'; i.dataset.mass = k; i.inputMode = 'decimal'; i.autocomplete = 'off'; i.value = werte[k] == null ? '' : String(werte[k]).replace('.', ',');
    l.append(name + ' ', e, i);
    return l;
  }));
}
// Skizze mit N1, K, V1, V2: Schnitt durch den Kamin, der Knick liegt vor oder neben dem Kamin
function zkSkizze() {
  const neben = $('zkWahl').value === 'neben', s = $('zkSkizze');
  s.hidden = zkTeil !== 'verwahrung';
  if (s.hidden) return;
  const A = 32 * Math.PI / 180, W = 20 * Math.PI / 180, kn = neben ? [150, 130] : [104, 158.7], auf = (x) => kn[1] - (x - kn[0]) * Math.tan(A), vor = (x) => kn[1] + (kn[0] - x) * Math.tan(W);
  const yv = neben ? vor(130) : auf(130), un = [34, vor(34)], ob = [300, auf(300)], p = (q) => q.map(c => c.map(x => x.toFixed(1)).join(' ')).join('L');
  const mass = (a, b, t, tx, ty) => `<path d="M${p([a, b])}" stroke="#2e7d32" stroke-width="1.2" fill="none"/><text x="${tx}" y="${ty}" fill="#2e7d32">${t}</text>`, runter = (q, d) => [q[0], q[1] + d];
  s.innerHTML = `<svg viewBox="20 28 290 190" role="img" aria-label="Schnitt durch den Kamin mit den Maßen N1, K, V1 und V2" style="display:block;width:100%;height:auto;max-width:330px;margin:0 auto;stroke:none;font:13px sans-serif">
    <path d="M${p([[130, yv], [130, 44], [190, 44], [190, auf(190)]])}" fill="#eee7dd" stroke="#8a8f98"/>
    <path d="M${p([un, kn, ...(neben ? [] : [[130, yv]])])}" fill="none" stroke="#111" stroke-width="2.6"/>
    ${neben ? `<path d="M${p([kn, [190, auf(190)]])}" fill="none" stroke="#111" stroke-width="2.6" stroke-dasharray="6 4"/>` : `<path d="M${p([[130, yv], [190, auf(190)]])}" fill="none" stroke="#111" stroke-width="2.6" stroke-dasharray="6 4"/>`}
    <path d="M${p([[127, yv], [127, yv - 42]])} M${p([[193, auf(190) - 42], [193, auf(190)], ob])}" fill="none" stroke="#111" stroke-width="2.6"/>
    <circle cx="${kn[0]}" cy="${kn[1]}" r="4" fill="#c62828"/><text x="${neben ? kn[0] + 2 : kn[0] - 34}" y="${neben ? kn[1] + 19 : kn[1] - 9}" fill="#c62828">Knick</text>
    ${mass([193, auf(190) + 9], runter(ob, 9), 'N1', 252, auf(250) + 27)}${mass(runter(un, 22), runter([130, neben ? yv : vor(130)], 22), 'V1', 84, vor(84) + 38)}
    ${neben ? mass([130, 118], [150, 106], 'K', 135, 102) : mass([104, kn[1] + 10], [130, yv + 10], 'K', 120, kn[1] + 9)}
    <path d="M${p([un, [un[0] + 68, un[1]]])}" stroke="#2e7d32" stroke-width="1" stroke-dasharray="4 3"/><text x="${un[0] + 46}" y="${un[1] - 2}" fill="#2e7d32">V2</text><text x="226" y="${auf(226) - 24}" fill="#2e7d32">N2</text></svg>`;
}
function zkDialog(teil, el = null) {
  zkZiel = el; zkTeil = teil;
  const werte = el?.werte || { ...zkWerk(), ...eigenstandard.eigene(zkSchluessel()) };
  $('zkTitel').textContent = ZK_NAME[teil];
  $('zkWahlText').querySelector('span').textContent = teil === 'verkleidung' ? 'Loch in der Abdeckung' : 'Knick an der ersten Latte ohne durchlaufenden Ziegel';
  $('zkWahl').replaceChildren(...Object.entries(teil === 'verkleidung' ? LOCHFORM : KNICK).map(([k, t]) => new Option(t, k)));
  $('zkWahl').value = werte[zkWahl()];
  zkN2Frei = werte.n2 > 0 && werte.n2 !== werte.neigung;
  zkRaster(werte); zkN2(); zkSkizze();
  $('zkOk').textContent = el ? 'Übernehmen' : 'Zeichnen';
  zkPruefen();
  $('dlgZiegelkamin').showModal();
}
$('zkWahl').onchange = () => { zkRaster(zkLesen()); zkSkizze(); zkPruefen(); };
$('dlgZiegelkamin').addEventListener('input', (e) => { zkN2(e.target); zkPruefen(); });
$('zkAbbrechen').onclick = () => $('dlgZiegelkamin').close();
$('zkOk').onclick = () => {
  const w = zkPruefen();
  if (!w) return;
  $('dlgZiegelkamin').close();
  document.querySelector('.wz[data-wz="auswahl"]').click();
  editor.verwahrungSetzen(w, zkZiel, 'ziegelkamin');
  toast(`${ZK_NAME[zkTeil]} gezeichnet. Der Knopf "3D" zeigt sie im Raum, DXF und PDF entstehen beim Speichern.`);
};

// ---------- v79 (Stefan, 24.12.2026): Vorlagen Falze. Falzmaße vorausgefüllt, Dachneigung wird abgefragt ----------
const falzSymbol = (d) => `<svg viewBox="0 0 100 90"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/></svg>`;
const FALZ_SYMBOL = {
  traufe: falzSymbol('M44 8V76H30A20 20 0 0 1 12 58L10 76H4 M56 8V74L64 76H70A20 20 0 0 0 88 58L90 76H96'),
  wand: falzSymbol('M42 8V42L28 44V46L42 48V82 M58 8V42L68 44V46L58 48V82 M12 45L42 26 M88 45L58 26 M4 45H12 M96 45H88'),
  vorgekantet: falzSymbol('M4 14H18V26H30V48L44 56V82 M96 14H70V46H58V82 M18 60L30 48 M84 60L70 46'),
  grat: falzSymbol('M4 62L34 22L40 40L50 48V84 M50 84V54L60 40L66 12L96 46 M34 22V84 M66 12V84'),
  einlaufend: falzSymbol('M4 14H18V26H28L36 44H44V82 M96 14H70V30L58 46V82 M18 60L44 44 M84 60L58 46'),
};
const einteilungDialog = einteilungsdialog({ editor, toast, schablonen: schablonenDialog }); // v80
const ATTIKA_SYMBOL = '<svg viewBox="0 0 100 90"><path d="M26 46L14 60V22L86 28V66L74 52" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><path d="M28 84V34H72V84" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="5 3"/></svg>';
const attikaDialog = attikadialog({ editor, toast, material: () => materialArt() }); // v83
let falzZiel = null, falzForm = 'traufe';
const falzFelder = () => [...$('falzRaster').querySelectorAll('input[data-mass]')];
const falzStd = leiste('falzStandard', falzFelder, () => FALZE[falzForm].standard, QUELLEN.falz, () => 'falz-' + falzForm, () => Object.keys(FALZE[falzForm].standard));
function falzPruefen() {
  falzStd.pruefen();
  const w = { form: falzForm };
  for (const i of falzFelder()) w[i.dataset.mass] = zahlAus(i.value, true);
  const fehlt = falzFehlt(w);
  let text = '', gut = false;
  if (fehlt.length) text = 'Es fehlt noch: ' + fehlt.join(', ') + '.';
  else {
    try { falzvorlage(w); text = 'Beim Speichern entsteht dazu eine Schablone in 1:1 als PDF.'; gut = true; } catch (e) { text = e.message; }
  }
  $('falzHinweis').textContent = text; $('falzHinweis').classList.toggle('fehler', !gut && !fehlt.length);
  $('falzOk').disabled = !gut;
  return gut ? w : null;
}
function falzDialog(form, el = null) {
  falzZiel = el; falzForm = form;
  const werte = el?.werte || { ...FALZE[form].standard, ...eigenstandard.eigene('falz-' + form) };
  $('falzTitel').textContent = FALZE[form].name;
  $('falzRaster').replaceChildren(...FALZE[form].felder.map(([k, name, einheit]) => {
    const l = document.createElement('label'), e = document.createElement('span'), i = document.createElement('input');
    e.className = 'einheit'; e.textContent = einheit;
    i.className = 'filter'; i.dataset.mass = k; i.inputMode = 'decimal'; i.autocomplete = 'off'; i.value = werte[k] == null ? '' : String(werte[k]).replace('.', ',');
    l.append(name + ' ', e, i);
    return l;
  }));
  $('falzOk').textContent = el ? 'Übernehmen' : 'Zeichnen';
  falzPruefen();
  $('dlgFalz').showModal();
}
$('dlgFalz').addEventListener('input', falzPruefen);
$('falzAbbrechen').onclick = () => $('dlgFalz').close();
$('falzOk').onclick = () => {
  const w = falzPruefen();
  if (!w) return;
  $('dlgFalz').close();
  document.querySelector('.wz[data-wz="auswahl"]').click();
  editor.verwahrungSetzen(w, falzZiel, 'falz');
  toast('Falz gezeichnet. Schablone 1:1, DXF und PDF entstehen beim Speichern.');
};

// ---------- v78: 3D-Ansicht für Kaminkeil, Fensterbank und konische Kantteile ----------
let ansicht3d = null, dreiEl = null;
const cmText = (x) => String(Math.round(x * 100) / 100).replace('.', ',');
function dreiDialog(el) {
  let netz, titel, info = '', blick = [-35, 28];
  try {
    if (el.typ === 'verwahrung' && el.art === 'fensterbank') { netz = bankNetz(el.werte); titel = 'Fensterbank'; blick = [-145, 24]; }
    else if (el.typ === 'verwahrung' && el.art === 'ziegelkamin') { netz = ziegelkaminNetz(el.werte); titel = ZK_NAME[el.werte.teil]; blick = el.werte.teil === 'verkleidung' ? [-35, 24] : [-28, 34]; info = el.werte.teil === 'verkleidung' ? '' : 'Ziegel rechts weggelassen. '; }
    else if (el.typ === 'verwahrung') { netz = keilNetz(verwahrungVon(el), el.werte.ecke === 'links'); titel = 'Kaminverwahrung Blechdach'; info = `Kaminecke ${el.werte.ecke}. `; blick = [el.werte.ecke === 'links' ? 150 : -150, 30]; }
    else {
      const teile = editor.profilEcht(el), ende = editor.konischEnde(el), k = editor.kantliste().find(x => x.el === el);
      const meter = k?.laenge ?? (k?.abschnitte?.[0] ? laengeGesamt(k.abschnitte[0]) : null);
      netz = konischNetz(teile.map(t => ({ ...t, ende: t.schenkel == null ? t.mass : ende[t.schenkel] })), meter > 0 ? meter * 100 : 0);
      titel = el.name || 'Konisches Kantteil';
      info = `Anfang ${teile.filter(t => t.schenkel != null).map(t => cmText(t.mass)).join(' / ')} cm, Ende ${ende.map(cmText).join(' / ')} cm. ` + (netz.ohneLaenge ? 'Länge noch nicht eingetragen, das Bild nimmt eine an. ' : '');
    }
  } catch (e) { toast(e.message || 'Die 3D-Ansicht lässt sich hier nicht rechnen.'); return; }
  dreiEl = el;
  $('dreiTitel').textContent = '3D: ' + titel;
  $('dreiInfo').textContent = info + (netz.kurz ? 'Länge gekürzt dargestellt. ' : '') + 'Mit dem Finger drehen.';
  $('dreiMasse').hidden = el.typ === 'verwahrung';
  $('dlg3d').showModal();
  ansicht3d ||= new Ansicht3d($('dreiBild'));
  ansicht3d.zeigen(netz, materialFarbe(editor.kopf.material), ...blick);
}
function konischDialog(el) {
  const teile = editor.profilEcht(el)?.filter(t => t.schenkel != null);
  if (!teile) { toast('Für die 3D-Ansicht braucht jeder Schenkel sein Maß. Bögen gehen nicht.'); return; }
  dreiEl = el;
  const ende = editor.konischEnde(el);
  $('konischZeilen').replaceChildren(...teile.map((t, n) => {
    const z = document.createElement('div'), s = document.createElement('span'), i = document.createElement('input');
    z.className = 'keilZeile'; s.textContent = `Schenkel ${n + 1}: am Anfang ${cmText(t.mass)} cm, am Ende`;
    i.className = 'filter'; i.inputMode = 'decimal'; i.autocomplete = 'off'; i.placeholder = 'cm'; i.dataset.anfang = t.mass; i.value = cmText((ende || [])[n] ?? t.mass);
    i.setAttribute('aria-label', `Schenkel ${n + 1} am Ende in cm`);
    z.append(s, i);
    return z;
  }));
  konischPruefen();
  $('dlgKonisch').showModal();
}
function konischPruefen() {
  const felder = [...$('konischZeilen').querySelectorAll('input')], werte = felder.map(i => zahlAus(i.value, true));
  const text = werte.some(w => !(w > 0)) ? 'Bitte jedes Maß in cm eintragen.' : werte.every((w, n) => Math.abs(w - Number(felder[n].dataset.anfang)) < 1e-9) ? 'Am Ende muss mindestens ein Schenkel ein anderes Maß haben als am Anfang.' : '';
  $('konischHinweis').textContent = text;
  $('konischOk').disabled = !!text;
  return text ? null : werte;
}
$('dlgKonisch').addEventListener('input', konischPruefen);
$('konischAbbrechen').onclick = () => $('dlgKonisch').close();
$('konischOk').onclick = () => {
  const werte = konischPruefen();
  if (!werte || !dreiEl) return;
  $('dlgKonisch').close();
  editor.konischEndeSetzen(dreiEl, werte);
  dreiDialog(dreiEl);
};
$('auswahl3d').onclick = () => {
  const el = editor.auswahl[0];
  if (!el) return;
  if (el.typ === 'verwahrung' || editor.konischEnde(el)) dreiDialog(el); else konischDialog(el);
};
$('dreiMasse').onclick = () => { $('dlg3d').close(); if (dreiEl) konischDialog(dreiEl); };
$('dreiZu').onclick = () => $('dlg3d').close();
$('dreiAufsBlatt').onclick = () => {
  const c = $('dreiBild');
  $('dlg3d').close();
  editor.bildEinfuegen(c.toDataURL('image/jpeg', 0.9), c.width, c.height);
  document.querySelector('.wz[data-wz="auswahl"]').click();
  editor.zeichnen();
  toast('Das 3D-Bild liegt auf dem Blatt und kommt mit ins PDF. Es lässt sich verschieben und löschen.');
};
$('btnDetails').onclick = () => { detailsAufbauen(); $('dlgDetails').showModal(); };

// ---------- Kantliste ----------
// Alle bemaßten Kantteile mit Zuschnitt. Bezeichnung, Stück und Länge lassen sich hier eintragen.
function kantlisteZeigen() {
  const liste = editor.kantliste(), pruefung = editor.kantPruefung();
  const t = $('kantTabelle');
  t.replaceChildren();
  $('kantHinweis').textContent = liste.length
    ? 'Die Positionsnummern stehen in der Zeichnung neben Z. Mit Länge rechnet die App die Blechfläche (Zuschnitt x Länge x Stück).'
    : 'Noch kein bemaßtes Kantteil. Sobald ein Teil ein Maß hat, erscheint es hier.';
  if (liste.length) {
    const kopf = t.insertRow();
    for (const [text, kl] of [['Pos.', ''], ['Skizze', ''], ['Bezeichnung', ''], ['Schenkel cm', ''], ['Zuschnitt cm', 'z'], ['Stück', ''], ['Länge m', ''], ['Fläche m²', 'z']]) {
      const th = document.createElement('th'); th.textContent = text; th.className = kl; kopf.append(th);
    }
  }
  const feld = (wert, platz, kurz, speichern) => {
    const i = document.createElement('input');
    i.value = wert; i.placeholder = platz; i.autocomplete = 'off';
    if (kurz) { i.className = 'kurz'; i.inputMode = 'decimal'; }
    i.onchange = () => { if (speichern(i.value.trim()) === false) { toast('Keine gültige Zahl.'); i.value = wert; return; } kantlisteZeigen(); };
    return i;
  };
  for (const k of liste) {
    const z = t.insertRow();
    z.insertCell().textContent = k.pos;
    const bild = z.insertCell(); bild.className = 'skizze'; bild.append(editor.skizzeBild(k.el));
    if (k.ansicht) bild.append(editor.skizzeBild(k.ansicht.el)); // v54: Seitenansicht daneben
    const nameZelle = z.insertCell();
    nameZelle.append(feld(k.name, 'Kantteil', false, (v) => editor.bauteilAngabeSetzen(k.el, { name: v.slice(0, 60) })));
    if (k.el.konisch) { const st = document.createElement('div'); st.className = 'stempelKonisch'; st.textContent = 'KONISCH'; nameZelle.append(st); const ende = editor.konischEnde(k.el); if (ende) { const e2 = document.createElement('div'); e2.className = 'konischEnde'; e2.textContent = 'Ende 2: ' + ende.map(cmText).join(' / '); nameZelle.append(e2); } }
    for (const text of pruefung.get(k.el) || []) { const h = document.createElement('div'); h.className = 'kantHinweisZeile'; h.textContent = text; nameZelle.append(h); } // v78
    const sz = z.insertCell(); sz.className = k.schenkel.length <= 9 ? 'schenkel' : '';
    sz.textContent = k.schenkel.map(w => (w == null ? '?' : String(w).replace('.', ','))).join(' / ');
    const wl = editor.biegewinkelListe(k.el);
    if (wl.length) { const d = document.createElement('div'); d.className = 'winkelZeile'; d.textContent = 'Winkel ' + wl.join(' / '); sz.append(d); }
    const zz = z.insertCell(); zz.className = 'z'; zz.textContent = k.z == null ? `? (${k.fehlend} fehlt)` : String(k.z).replace('.', ',');
    if (k.ansicht) {
      // v54: Blech mit zweiter Ansicht: Zuschnitt Breite x Länge, die Länge kommt aus der Seitenansicht
      const ad = document.createElement('div'); ad.className = 'winkelZeile';
      ad.textContent = 'Ansicht ' + k.ansicht.schenkel.map(w => (w == null ? '?' : String(w).replace('.', ','))).join(' / ');
      sz.append(ad);
      zz.textContent += ` × ${k.ansicht.laengeCm == null ? '?' : String(k.ansicht.laengeCm).replace('.', ',')}`;
      z.insertCell().append(feld(String(k.stueck), '1', true, (v) => {
        if (!v) return editor.bauteilAngabeSetzen(k.el, { stueck: null });
        const n = Number(v);
        if (!Number.isInteger(n) || n < 1 || n > 9999) return false;
        editor.bauteilAngabeSetzen(k.el, { stueck: n });
      }));
      const lz = z.insertCell(); lz.textContent = k.laenge == null ? '?' : meterText(k.laenge); lz.append(teilKnopf(k)); lz.title = 'Länge aus der Seitenansicht';
      const f = z.insertCell(); f.className = 'z'; f.textContent = k.flaeche == null ? '' : k.flaeche.toFixed(2).replace('.', ',');
      continue;
    }
    if (k.abschnitte) {
      // mehrere Abschnitte: Stück gesamt, Knopf mit den Abschnitten öffnet die Liste
      z.insertCell().textContent = String(k.stueck);
      const kn = document.createElement('button'); kn.className = 'abschnittKnopf';
      // v65: je Zeile ein Posten, die Summe fett darunter
      for (const a of k.abschnitte) { const d = document.createElement('span'); d.textContent = `${a.stueck} × ${meterText(a.laenge)}${a.zugabe > 0 ? ' + ' + String(a.zugabe).replace('.', ',') + ' cm' : ''}${lageZusatz(a)}\n`; kn.append(d); }
      const su = document.createElement('span'); su.className = 'summe'; su.textContent = `= ${meterText(k.meter)} m`; kn.append(su);
      kn.onclick = () => abschnitteDialog(k.el);
      z.insertCell().append(kn, teilKnopf(k));
      const f = z.insertCell(); f.className = 'z'; f.textContent = k.flaeche == null ? '' : k.flaeche.toFixed(2).replace('.', ',');
      continue;
    }
    z.insertCell().append(feld(String(k.stueck), '1', true, (v) => {
      if (!v) return editor.bauteilAngabeSetzen(k.el, { stueck: null });
      const n = Number(v);
      if (!Number.isInteger(n) || n < 1 || n > 9999) return false;
      editor.bauteilAngabeSetzen(k.el, { stueck: n });
    }));
    z.insertCell().append(feld(k.laenge == null ? '' : laengeEingabe(k.laenge, k.zugabe), '3,0 + 5', true, (v) => {
      if (!v) return editor.bauteilAngabeSetzen(k.el, { laenge: null, zugabe: null });
      const l = laengeAus(v);
      if (!l || l.laenge > 999 || l.zugabe > 99) return false;
      editor.bauteilAngabeSetzen(k.el, { laenge: l.laenge, zugabe: l.zugabe || null });
    }), ...(k.lage && k.laenge != null ? [Object.assign(document.createElement('div'), { className: 'winkelZeile', textContent: k.lage })] : []), teilKnopf(k)); // v81: Name der Seite
    const f = z.insertCell(); f.className = 'z'; f.textContent = k.flaeche == null ? '' : k.flaeche.toFixed(2).replace('.', ',');
  }
  const dicke = liste.length ? editor.dickeHinweis() : '';
  $('kantDicke').textContent = dicke; $('kantDicke').hidden = !dicke;
  zuschnittZeigen();
  preisZeigen();
  const mit = liste.filter(k => k.flaeche != null);
  $('kantSumme').textContent = mit.length ? `Blech gesamt: ${mit.reduce((a, k) => a + k.flaeche, 0).toFixed(2).replace('.', ',')} m²${mit.length < liste.length ? ` (ohne ${liste.length - mit.length} Position(en), bei denen Maß oder Länge fehlt)` : ''}` : '';
}

// ---------- v75 (Stefan, 22.12.2026): Bleche teilen, Bandbreiten und Verschnitt ----------
speicher.lesen('zuschnitt').then(v => { if (v) editor.zuschnittVorgabe = einstellung(v); }).catch(() => {});
// Einstellung ändern: gilt für diese Zeichnung und als Vorgabe für die nächsten
function zuschnittSetzen(aenderung) {
  const e = einstellung({ ...editor.zuschnittEinstellung(), ...aenderung });
  editor.zuschnittVorgabe = e;
  editor.kopfSetzen({ zuschnitt: e });
  speicher.schreiben('zuschnitt', e);
  ungespeichert = true; aenderungen++;
  entwurfMerken();
  kantlisteZeigen();
}
// Knopf unter der Länge: zeigt die Teilung und öffnet sie zum Ändern
function teilKnopf(k) {
  const b = document.createElement('button'); b.className = 'teilKnopf';
  b.beschriften = (stk) => {
    const zeilen = stk.zeilen.filter(z => z.pos === k.pos), geteilt = zeilen.filter(z => z.stuecke.length > 1);
    b.hidden = !zeilen.length;
    b.textContent = k.el.teilung?.aus || (!geteilt.length && k.el.teilung?.anzahl) ? 'nicht geteilt' : geteilt.length ? 'geteilt: ' + [...new Set(geteilt.map(z => stueckeText(z.stuecke)))].join('; ') : 'Teilen';
    b.classList.toggle('an', geteilt.length > 0);
    b.onclick = () => teilungDialog(k, zeilen);
  };
  b.beschriften(editor.verschnittStand().stk);
  return b;
}
let teilZiel = null;
// v81 (Stefan, 27.12.2026): Nur die Anzahl eingeben, die Stücklänge samt Überlappung steht sofort daneben
function teilungDialog(k, zeilen) {
  const e = editor.zuschnittEinstellung(), alt = k.el.teilung;
  teilZiel = { el: k.el, felder: [] };
  $('teilTitel').textContent = `Pos. ${k.pos}${k.name ? ' ' + k.name : ''} teilen`;
  $('teilHinweis').textContent = 'In wie viele Stücke? 1 = nicht teilen.' + (e.ueber > 0 ? ` Je Stoß sind ${cmText(e.ueber)} cm Überlappung eingerechnet.` : '');
  const liste = [], neu = (art, klasse, text = '') => { const d = document.createElement(art); d.className = klasse; d.textContent = text; return d; };
  for (const laenge of new Set(zeilen.map(z => z.laenge))) {
    const block = neu('div', 'teilBlock'), zeile = neu('label', 'teilZeile'), warn = neu('div', 'teilWarnung'), eigenZeile = neu('label', 'teilZeile');
    const feld = neu('input', 'teilAnzahl'), text = neu('b', 'teilErgebnis'), eigenKnopf = neu('button', 'teilEigen', 'Eigene Längen'), eigen = neu('input', '');
    feld.inputMode = 'numeric'; feld.autocomplete = 'off'; feld.dataset.laenge = laengeMm(laenge); feld.setAttribute('aria-label', `Stücke für ${laengeMm(laenge)} m`);
    eigen.autocomplete = 'off'; eigen.inputMode = 'text'; eigen.placeholder = 'z. B. 4 + 1,7'; eigenKnopf.type = 'button';
    const selbst = zeilen.find(z => z.laenge === laenge), wunsch = wunschVon(alt, laenge), fest = anzahlVon(alt, laenge);
    const vorschlag = (selbst?.selbst ? selbst.stuecke : teilen(laenge, e)).length;
    // früher gespeicherte Stücke: gleich lange zählen als Anzahl, verschiedene bleiben eigene Längen
    const ungleich = !!wunsch && new Set(wunsch).size > 1;
    feld.value = String(alt?.aus ? 1 : wunsch ? wunsch.length : fest || vorschlag);
    eigen.value = ungleich ? stueckeText(wunsch).replace(/×/g, 'x') : '';
    eigenZeile.hidden = !ungleich;
    const f = { laenge, feld, eigen, eigenZeile, vorschlag, start: feld.value, alt: alt?.aus || wunsch || fest };
    const zeigen = () => {
      const eigene = !eigenZeile.hidden, n = Number(feld.value.trim());
      feld.disabled = eigene;
      let st = null;
      if (eigene) st = eigen.value.trim() ? wunschLesen(eigen.value, laenge).stuecke || null : null;
      else if (Number.isInteger(n) && n >= 1 && n <= 40) st = teilen(laenge, e, anzahlSetzen(null, laenge, n));
      text.textContent = !st ? '' : st.length === 1 ? 'nicht geteilt' : `${stueckeText(st)} m`;
      const max = st ? Math.max(...st) : 0;
      warn.textContent = max > LAENGE_M + 1e-6 ? `Stück ${laengeMm(max)} m: Die Maschine kantet höchstens ${laengeMm(LAENGE_M)} m.` : max > e.max + 1e-6 ? `Stück ${laengeMm(max)} m ist länger als die eingestellten ${laengeMm(e.max)} m.` : '';
      warn.hidden = !warn.textContent;
      eigenKnopf.textContent = eigene ? 'Gleiche Stücke' : 'Eigene Längen';
    };
    feld.oninput = eigen.oninput = zeigen;
    feld.onfocus = () => feld.select();
    eigenKnopf.onclick = () => { eigenZeile.hidden = !eigenZeile.hidden; zeigen(); (eigenZeile.hidden ? feld : eigen).focus(); };
    zeile.append(neu('span', 'teilLaenge', `${laengeMm(laenge)} m`), feld, neu('span', '', 'Stücke'), text);
    eigenZeile.append(neu('span', '', 'Stücke in m'), eigen);
    block.append(zeile, eigenZeile, warn, eigenKnopf); liste.push(block);
    teilZiel.felder.push(f);
    zeigen();
  }
  $('teilListe').replaceChildren(...liste);
  $('dlgTeilung').showModal();
}
$('teilAbbrechen').onclick = () => $('dlgTeilung').close();
$('teilOk').onclick = () => {
  let teilung = null;
  for (const { laenge, feld, eigen, eigenZeile, vorschlag, start, alt } of teilZiel.felder) {
    if (!eigenZeile.hidden && eigen.value.trim()) {
      const w = wunschLesen(eigen.value, laenge);
      if (w.fehler) { toast(w.fehler); eigen.focus(); return; }
      teilung = wunschSetzen(teilung, laenge, w.stuecke);
      continue;
    }
    const t = feld.value.trim(), n = Number(t);
    if (!t) continue; // leer: die App teilt wieder von selbst
    if (!Number.isInteger(n) || n < 1 || n > 40) { toast('Bitte eine ganze Zahl von 1 bis 40 eingeben.'); feld.focus(); return; }
    if (!alt && t === start && n === vorschlag) continue; // Vorschlag nicht angefasst: er rechnet weiter von selbst mit
    teilung = anzahlSetzen(teilung, laenge, n);
  }
  if (editor.elemente.includes(teilZiel.el)) editor.bauteilAngabeSetzen(teilZiel.el, { teilung });
  $('dlgTeilung').close();
  kantlisteZeigen();
};
// Block unter der Kantliste: Bandbreiten wählen, Teilung einstellen, Ergebnis
function zuschnittZeigen() {
  const { e } = editor.verschnittStand();
  zuschnittErgebnis();
  $('kantZuschnitt').hidden = !editor.kantliste().length;
  const haken = [...BAENDER_STANDARD, ...e.weitere].map(b => {
    const l = document.createElement('label'); l.className = 'band';
    const c = document.createElement('input'); c.type = 'checkbox'; c.checked = e.baender.includes(b);
    c.onchange = () => zuschnittSetzen({ baender: c.checked ? [...e.baender, b] : e.baender.filter(x => x !== b) });
    l.append(c, ' ' + bandText(b));
    if (!BAENDER_STANDARD.includes(b)) {
      const x = document.createElement('button'); x.textContent = '✕'; x.setAttribute('aria-label', `Bandbreite ${bandText(b)} entfernen`);
      x.onclick = (ev) => { ev.preventDefault(); zuschnittSetzen({ baender: e.baender.filter(y => y !== b), weitere: e.weitere.filter(y => y !== b) }); };
      l.append(x);
    }
    return l;
  });
  $('bandListe').replaceChildren(...haken);
  $('bandNeu').value = '';
  $('teilenAn').checked = e.teilen;
  $('teilenMax').value = laengeMm(e.max); $('teilenMax').disabled = !e.teilen;
  $('teilenUeber').value = breiteText(e.ueber); $('teilenUeber').disabled = !e.teilen;
}
// Ergebnis zeigen; solange die App noch rechnet, bleibt das Fenster bedienbar
async function zuschnittErgebnis() {
  const feld = $('zuschnittErgebnis');
  const zeile = (z) => { const p = document.createElement('p'); p.className = 'zs-' + z.art; p.textContent = z.text; return p; };
  if (editor.verschnittStand().offen) {
    feld.replaceChildren(zeile({ art: 'klein', text: 'Die App rechnet den Blechzuschnitt …' }));
    await editor.verschnittRechnen();
  }
  const v = editor.verschnittStand();
  if (v.offen) return; // inzwischen geändert, die neuere Rechnung zeigt sich selbst
  for (const b of document.querySelectorAll('#kantTabelle .teilKnopf')) b.beschriften(v.stk);
  if (!v.kopf.length) { feld.replaceChildren(zeile({ art: 'klein', text: 'Sobald Zuschnitt und Länge eines Teils feststehen, steht hier der Blechzuschnitt.' })); return; }
  const tafeln = v.erg.empfehlung?.tafeln || [], bilder = document.createElement('div');
  bilder.className = 'tafeln';
  const breite = Math.max(300, (feld.clientWidth || 1100) - 4), lang = Math.max(3, ...tafeln.map(t => t.laenge));
  const s = lang <= 6 && breite >= 800 ? (breite - 24) / 2 / lang : breite / lang, dpr = Math.min(3, window.devicePixelRatio || 1);
  tafeln.forEach((t, i) => {
    const f = document.createElement('figure'), titel = document.createElement('figcaption'), nr = document.createElement('b'), c = document.createElement('canvas');
    nr.textContent = i + 1; titel.append(nr, ' ' + tafelTitel(t));
    const g = tafelGroesse(t, s), w = Math.ceil(g.w) + 4, h = Math.ceil(g.h) + 4;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); c.style.width = w + 'px'; c.style.height = h + 'px';
    c.setAttribute('role', 'img'); c.setAttribute('aria-label', tafelTitel(t) + ': ' + t.bahnen.flatMap(b => b.teile.map(p => `${p.n} × Pos. ${p.pos}`)).join(', '));
    const ctx = c.getContext('2d'); ctx.scale(dpr, dpr);
    tafelZeichnen(ctx, t, 2, 2, s, 14);
    f.append(titel, c); bilder.append(f);
  });
  const legende = zeile({ art: 'klein', text: 'Zuschnitt in cm × Länge in m, schraffiert = Rest' });
  feld.replaceChildren(...v.kopf.map(zeile), ...(tafeln.length ? [legende, bilder] : []), ...v.fuss.map(zeile));
}
$('bandNeu').onchange = () => {
  const t = $('bandNeu').value.trim();
  if (!t) return;
  const l = laengeAus(t), b = l && !l.zugabe ? Math.round(l.laenge * 10000) / 100 : 0; // wie bei Längen: 50 = 50 cm, 1,25 = 1,25 m
  if (!(b >= 5 && b <= 300)) { toast('Bitte eine Bandbreite von 5 cm bis 3 m eingeben, z. B. 50 oder 1,25.'); $('bandNeu').select(); return; }
  const e = editor.zuschnittEinstellung();
  zuschnittSetzen({ baender: [...e.baender, b], weitere: [...e.weitere, b] });
};
$('teilenAn').onchange = () => zuschnittSetzen({ teilen: $('teilenAn').checked });
$('teilenMax').onchange = () => {
  const z = zahlAus($('teilenMax').value.trim(), true), m = z > 20 ? z / 100 : z;
  if (!(m >= 0.5 && m <= 20)) { toast('Bitte eine Länge von 0,5 bis 20 m eingeben.'); zuschnittZeigen(); return; }
  zuschnittSetzen({ max: m });
};
$('teilenUeber').onchange = () => {
  const t = $('teilenUeber').value.trim(), z = !t || /^0+([.,]0*)?$/.test(t) ? 0 : zahlAus(t, true);
  if (z == null || z > 50) { toast('Bitte eine Überlappung von 0 bis 50 cm eingeben.'); zuschnittZeigen(); return; }
  zuschnittSetzen({ ueber: z });
};
// ---------- v78 (Stefan, 24.12.2026): Preis je Kantteil, nur Büro ----------
// Der Knopf erscheint nur, wenn SharePoint die Preisdatei hergibt (Recht nur fürs Büro) und Kantteile da sind.
let preise = null, preisOffen = false, preisWahl = null; // preisWahl: von Hand gewähltes Material, gilt bis zum Schließen
const euro = (w) => w.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
async function preisPruefen() {
  preisOffen = false; preisWahl = null;
  preisZeigen();
  const p = await preiseLaden();
  if (!$('dlgKantliste').open) return;
  preise = p;
  preisZeigen();
}
function preisZeigen() {
  const liste = editor.kantliste(), knopf = $('kantPreisKnopf'), feld = $('kantPreis');
  knopf.hidden = !preise || !liste.length;
  knopf.textContent = preisOffen ? 'Preis ausblenden' : 'Preis';
  feld.hidden = knopf.hidden || !preisOffen;
  if (feld.hidden) { $('preisTabelle').replaceChildren(); return; }
  const nr = preisWahl ?? materialWaehlen(preise, editor.kopf.material, editor.kopf.blechdicke);
  $('preisMaterial').replaceChildren(new Option('Material wählen ...', '-1'), ...preise.material.map((m, i) => new Option(`${m.name} ${String(m.dicke).replace('.', ',')} mm`, i)));
  $('preisMaterial').value = String(nr);
  const t = $('preisTabelle'); t.replaceChildren();
  if (nr < 0) { $('preisSumme').textContent = ''; return; }
  const zeilen = preisZeilen(liste, preise, preise.material[nr]);
  const kopf = t.insertRow();
  for (const [text, kl] of [['Pos.', ''], ['Bezeichnung', ''], ['Stück', 'z'], ['Meter', 'z'], ['je Meter', 'z'], ['Preis', 'z']]) { const th = document.createElement('th'); th.textContent = text; th.className = kl; kopf.append(th); }
  for (const z of zeilen) {
    const r = t.insertRow();
    [[z.pos, ''], [z.name || 'Kantteil', ''], [z.stueck, 'z'], [z.meter > 0 ? meterText(z.meter) : '?', 'z'], [z.jeMeter == null ? 'Maß fehlt' : euro(z.jeMeter), 'z'], [z.summe == null ? '' : euro(z.summe), 'z']]
      .forEach(([w, kl]) => { const c = r.insertCell(); c.textContent = w; c.className = kl; });
  }
  const fertig = zeilen.filter(z => z.summe != null);
  $('preisSumme').textContent = (fertig.length ? `Summe netto: ${euro(fertig.reduce((a, z) => a + z.summe, 0))}` + (fertig.length < zeilen.length ? ` (ohne ${zeilen.length - fertig.length} Position(en), bei denen Maß oder Länge fehlt)` : '') + '. ' : '')
    + `Material ohne Verschnitt, dazu ${String(preise.minJeMeter).replace('.', ',')} Minuten je Meter.${preise.stand ? ` Preisstand ${preise.stand}.` : ''}`;
}
$('kantPreisKnopf').onclick = () => { preisOffen = !preisOffen; preisZeigen(); if (preisOffen) $('kantPreis').scrollIntoView({ block: 'nearest' }); };
$('preisMaterial').onchange = () => { const n = Number($('preisMaterial').value); preisWahl = n < 0 ? null : n; preisZeigen(); };
$('dlgKantliste').addEventListener('close', () => { preisOffen = false; preise = null; $('preisTabelle').replaceChildren(); $('preisSumme').textContent = ''; });
$('btnKantliste').onclick = () => { kantlisteZeigen(); $('dlgKantliste').showModal(); preisPruefen(); };
// v51: Kantteile in Reihen stellen
$('btnOrdnen').onclick = () => {
  const r = editor.ordnen();
  if (!r.bewegt && !r.uebrig) toast('Die Kantteile stehen schon geordnet.');
  else toast(`${r.bewegt} ${r.bewegt === 1 ? 'Kantteil' : 'Kantteile'} geordnet.${r.uebrig ? ` ${r.uebrig} ohne freien Platz bleiben stehen.` : ''} „Zurück“ macht es rückgängig.`);
};
$('kantZu').onclick = () => $('dlgKantliste').close();

// ---------- Eigene Standardprofile ----------
let profilZiel = null; // null = neu aus Markierung, sonst vorhandene Vorlage (eigen) oder festes Standarddetail (Kopie)
const vorlagenTeile = () => editor.auswahl.filter(el => (el.typ === 'linienzug' || el.typ === 'linie') && !el.bogen);
const vorlagenAnzahl = () => { const a = vorlagenTeile(), g = a.filter(el => !el.rund?.length); return a.length - g.length + zuegeVerbinden(g.map(el => ({ punkte: el.punkte, ohneMass: el.ohneMass }))).length; };
function profilDialog(vorhanden = null) {
  profilZiel = vorhanden;
  const fest = vorhanden && !vorhanden.eigen; // festes Standarddetail, noch nie geändert
  const sel = $('profilGruppe');
  sel.replaceChildren(...alleGruppen().map(g => new Option(g, g)), new Option('Neue Gruppe ...', '__neu'));
  sel.value = vorhanden?.typ || DETAIL_TYPEN[0];
  $('profilGruppeNeu').value = ''; $('profilGruppeNeu').hidden = true;
  $('profilName').value = vorhanden?.name || '';
  $('profilTitel').textContent = fest ? 'Standardprofil' : vorhanden?.standard ? 'Standardprofil (geändert)' : vorhanden ? 'Eigenes Kantprofil' : (vorlagenAnzahl() > 1 ? `Kantprofil aus ${vorlagenAnzahl()} Teilen speichern` : 'Als Kantprofil speichern');
  $('profilEntfernen').style.display = vorhanden && !fest ? '' : 'none';
  $('profilEntfernen').textContent = vorhanden?.standard ? 'Auf Werkszustand zurücksetzen' : 'Entfernen';
  $('profilForm').style.display = vorhanden ? '' : 'none';
  $('dlgProfil').showModal();
  setTimeout(() => $('profilName').focus(), 50);
}
$('profilGruppe').onchange = () => { $('profilGruppeNeu').hidden = $('profilGruppe').value !== '__neu'; };
$('btnProfilSpeichern').onclick = () => {
  if (!vorlagenTeile().length) { toast('Erst ein Kantteil oder mehrere Teile markieren (gezeichnet mit dem Korrekturstift oder aus den Kantprofilen).'); return; }
  $('dlgDetails').close();
  profilDialog(null);
};
$('profilAbbrechen').onclick = () => $('dlgProfil').close();
$('profilOk').onclick = async () => {
  const name = $('profilName').value.trim();
  let typ = $('profilGruppe').value;
  if (typ === '__neu') typ = $('profilGruppeNeu').value.trim();
  if (!name || !typ) { toast('Bitte Name und Gruppe angeben.'); return; }
  $('dlgProfil').close();
  let online;
  if (profilZiel?.eigen) online = await profile.aendern(profilZiel.id, { name, typ });
  else {
    // neu aus der Markierung (ein Teil oder Baugruppe) oder geänderte Fassung eines festen Standarddetails (v54)
    let roh, groesse;
    if (profilZiel) {
      if (name === profilZiel.name && typ === profilZiel.typ) return; // nichts geändert
      roh = detailTeile(profilZiel); groesse = profile.teileGroesse(roh) * vorlageFaktor(profilZiel);
    } else {
      // zusammenhängende gerade Linien werden ein Teil, der Rest bleibt eine Baugruppe aus getrennten Teilen
      // v54: Maße der markierten Teile bleiben als Standardmaße an der Vorlage
      const alle = vorlagenTeile(), gerade = alle.filter(el => !el.rund?.length);
      roh = [...zuegeVerbinden(gerade.map(el => ({ punkte: el.punkte, ohneMass: el.ohneMass, masse: el.masse }))).map(z => ({ punkte: z.punkte, ohneMass: z.ohneMass, rund: [], masse: z.masse })),
        ...alle.filter(el => el.rund?.length).map(el => ({ punkte: el.punkte, ohneMass: el.ohneMass, rund: el.rund, masse: el.masse || {} }))];
      if (roh.length) groesse = profile.teileGroesse(roh);
    }
    if (!roh.length) return;
    const teile = profile.teileNormieren(roh);
    online = await profile.anlegen({ name, typ, punkte: teile[0].punkte, ohneMass: teile[0].ohneMass, rund: teile[0].rund, masse: teile[0].masse, teile, groesse, von: erstellerName(), standard: profilZiel ? profilZiel.id : undefined });
  }
  toast(online ? `Kantprofil „${name}“ gespeichert, in SharePoint abgelegt.` : `Kantprofil „${name}“ auf diesem Gerät gespeichert. SharePoint folgt nach der Anmeldung.`);
};
$('profilForm').onclick = () => {
  const z = profilZiel;
  $('dlgProfil').close();
  if (z) winkelDialog({ profil: z });
};

// ---------- Schenkel bearbeiten: Länge, Winkel, Umschlag ----------
// Ziel ist ein markiertes Kantteil auf dem Blatt (el) oder eine eigene Vorlage (profil, auch mit mehreren Teilen).
let winkel = null; // { el | profil, teile: [{start, schenkel, rund}], nr }
const zahlDE = (z, st = 1) => String(Math.round(z * 10 ** st) / 10 ** st).replace('.', ',');
function winkelDialog(ziel) {
  let teile;
  if (ziel.el) {
    const t = editor.schenkelTabelle(ziel.el);
    if (!t) { toast('Dieses Teil hat eine Rundung oder ist kein Kantteil. Die Tabelle gibt es nur für gerade Schenkel.'); return; }
    // v76 (Stefan, 23.12.2026): Die Tabelle zeigt und setzt die echten Maße, nicht mehr die gezeichnete Größe. Skizze (Umriss): Seiten in Metern
    ziel = { ...ziel, feld: istUmriss(ziel.el) ? 'seiten' : 'masse' };
    t.schenkel.forEach(x => { x.quelleAb = x.ab; const m = ziel.el[ziel.feld]?.[x.ab]; if (m != null) x.mass = m; }); // v54: Maße folgen ihrer Zeile, auch wenn Zeilen dazukommen oder wegfallen
    teile = [t];
  } else {
    // Vorlage in Blattgröße rechnen (wie beim Einfügen), damit der Spalt eines Umschlags stimmt
    teile = vorlageTeile(ziel.profil).map(t => {
      if (t.rund.length) return { fest: { punkte: t.punkte, ohneMass: t.ohneMass, rund: t.rund, masse: t.masse || {} } };
      const z = zugZuSchenkeln(t.punkte, t.ohneMass);
      z.schenkel.forEach(x => { const m = t.masse?.[x.ab]; if (m != null) x.mass = m; }); // v54: Standardmaß je Schenkel (cm)
      return z;
    });
    if (teile.every(t => t.fest)) { toast('Dieses Kantprofil besteht nur aus Rundungen. Die Tabelle gibt es nur für gerade Schenkel.'); return; }
  }
  winkel = { ...ziel, teile, nr: Math.max(0, teile.findIndex(t => !t.fest)) };
  $('winkelTitel').textContent = ziel.profil ? `Kantprofil „${ziel.profil.name}“ bearbeiten` : 'Schenkel bearbeiten';
  winkelZeigen();
  $('dlgWinkel').showModal();
}
const winkelZug = (t) => {
  if (t.fest) return t.fest;
  const seg = schenkelSegmente(t.schenkel), masse = {};
  t.schenkel.forEach((x, k) => { if (x.mass != null && !x.ohne) masse[seg[k]] = x.mass; });
  return { ...schenkelZuZug(t.start, t.schenkel), rund: [], masse };
};
const grad = (w) => w * Math.PI / 180;
function schenkelDazu(t, vorne) {
  const s = t.schenkel, lang = 200;
  if (!vorne) { s.push({ laenge: lang, winkel: 90, seite: 1, umschlag: false, ohne: false }); return; }
  const r0 = s[0].richtung || 0, r = r0 - 90;
  t.start = [t.start[0] - Math.cos(grad(r)) * lang, t.start[1] - Math.sin(grad(r)) * lang];
  const { richtung, ...alt } = s[0];
  s[0] = { ...alt, winkel: 90, seite: 1 };
  s.unshift({ laenge: lang, richtung: r, seite: 1, umschlag: false, ohne: false });
}
function schenkelWeg(t, k) {
  const s = t.schenkel;
  if (s.length < 2) return;
  if (k === 0) {
    const r0 = s[0].richtung || 0, n = s[1];
    const r1 = n.umschlag ? r0 + 180 : r0 + (n.seite < 0 ? -1 : 1) * (180 - n.winkel);
    t.start = [t.start[0] + Math.cos(grad(r0)) * s[0].laenge, t.start[1] + Math.sin(grad(r0)) * s[0].laenge];
    const { winkel, spalt, ...rest } = n;
    s.splice(0, 2, { ...rest, richtung: r1, seite: 1, umschlag: false });
    return;
  }
  s.splice(k, 1);
}
function winkelBild() {
  const zuege = winkel.teile.map(winkelZug);
  const pts = zuege.flatMap(z => z.punkte);
  const minX = Math.min(...pts.map(p => p[0])), minY = Math.min(...pts.map(p => p[1]));
  const w = Math.max(...pts.map(p => p[0])) - minX || 1, h = Math.max(...pts.map(p => p[1])) - minY || 1;
  const rand = Math.max(w, h) * 0.1, sw = Math.max(w, h) / 60;
  const linie = (z, i) => `<path d="${zugPfad(z.punkte, z.ohneMass, (p) => [p[0] - minX, p[1] - minY])}" fill="none" stroke="currentColor" stroke-opacity="${i === winkel.nr ? 1 : 0.35}" stroke-width="${sw.toFixed(2)}" stroke-linejoin="round" stroke-linecap="round"/>`;
  // Anfang des bearbeiteten Teils als Punkt, damit die Reihenfolge der Schenkel klar ist
  const a = zuege[winkel.nr].punkte[0];
  // v59: Der Schenkel (Länge) oder die Biegung (Winkel), die gerade bearbeitet wird, leuchtet in der Skizze
  let leucht = '';
  const lt = winkel.leucht, tl = winkel.teile[winkel.nr];
  if (lt && !tl.fest && lt.k < tl.schenkel.length) {
    const seg = schenkelSegmente(tl.schenkel), q = zuege[winkel.nr].punkte, i = seg[lt.k];
    const P = (p) => `${(p[0] - minX).toFixed(1)},${(p[1] - minY).toFixed(1)}`;
    if (q[i] && q[i + 1]) {
      if (lt.art === 'winkel' && lt.k > 0) leucht = `<circle class="leucht" data-leucht="winkel" cx="${(q[i][0] - minX).toFixed(1)}" cy="${(q[i][1] - minY).toFixed(1)}" r="${(sw * 4.5).toFixed(2)}" fill="#ef6c00" fill-opacity="0.35" stroke="#ef6c00" stroke-width="${(sw * 0.8).toFixed(2)}"/>`;
      else leucht = `<polyline class="leucht" data-leucht="laenge" points="${P(q[i])} ${P(q[i + 1])}" fill="none" stroke="#ef6c00" stroke-width="${(sw * 2.4).toFixed(2)}" stroke-linecap="round"/>`;
    }
  }
  $('winkelBild').innerHTML = `<svg viewBox="${-rand} ${-rand} ${w + 2 * rand} ${h + 2 * rand}" preserveAspectRatio="xMidYMid meet">${zuege.map(linie).join('')}<circle cx="${(a[0] - minX).toFixed(1)}" cy="${(a[1] - minY).toFixed(1)}" r="${(sw * 2.2).toFixed(1)}" fill="#c0392b"/>${leucht}</svg>`;
}
// v70 (Stefan, 20.12.2026): Zuschnitt des Blechs gleich im Fenster, rechnet bei jeder Änderung mit.
// Summe der Maße aus der Tabelle.
function winkelZuschnitt(t) {
  const f = $('winkelZ');
  if (!t || t.fest || winkel.feld === 'seiten') { f.hidden = true; return; }
  const zaehlt = t.schenkel.filter(x => !x.ohne);
  const masse = zaehlt.map(x => x.mass);
  const fehlt = masse.filter(m => !(m > 0)).length;
  const summe = Math.round(masse.reduce((a, m) => a + (m > 0 ? m : 0), 0) * 100) / 100;
  f.hidden = false;
  f.classList.toggle('offen', fehlt > 0);
  f.textContent = fehlt ? `Zuschnitt Z = ? (${fehlt} ${fehlt === 1 ? 'Schenkel' : 'Schenkel'} ohne Maß${summe ? `, bisher ${zahlDE(summe, 2)} cm` : ''})` : `Zuschnitt Z = ${zahlDE(summe, 2)} cm`;
}
// nächstes Maßfeld der Tabelle
const massDanach = (i) => { const f = [...$('winkelTabelle').querySelectorAll('input[data-art="mass"]:not(:disabled)')]; return f[f.indexOf(i) + 1] || null; };
function winkelZeigen() {
  const mehr = winkel.teile.length > 1;
  $('winkelWahl').hidden = !mehr;
  if (mehr) $('winkelWo').textContent = `Teil ${winkel.nr + 1} von ${winkel.teile.length}`;
  const t = winkel.teile[winkel.nr], tab = $('winkelTabelle');
  tab.replaceChildren();
  winkelBild();
  winkelZuschnitt(t);
  if (t.fest) { tab.insertRow().insertCell().textContent = 'Dieses Teil hat eine Rundung und bleibt unverändert.'; return; }
  const kopf = tab.insertRow();
  const vorlage = !!winkel.profil;
  for (const x of ['Nr.', ...(vorlage ? ['Maß cm', 'Zeichnung mm'] : [winkel.feld === 'seiten' ? 'Länge m' : 'Maß cm']), 'Biegewinkel °', 'Seite', 'Umschlag', 'Zugedrückt', '']) { const th = document.createElement('th'); th.textContent = x; kopf.append(th); }
  const weg = (z, k) => {
    const c = z.insertCell();
    if (t.schenkel.length < 2) return;
    const b = document.createElement('button');
    b.textContent = '✕'; b.title = 'Schenkel entfernen'; b.className = 'schenkelWeg';
    b.onclick = () => { schenkelWeg(t, k); winkelZeigen(); };
    c.append(b);
  };
  const eingabe = (wert, lesen) => {
    const i = document.createElement('input');
    i.type = 'text'; i.inputMode = 'decimal'; i.autocomplete = 'off'; i.value = wert;
    i.onchange = () => { const z = zahlAus(i.value); if (z == null || lesen(z) === false) toast('Keine gültige Zahl.'); winkelZeigen(); };
    return i;
  };
  // v76: echtes Maß eines Schenkels auf dem Blatt. Die Tabelle wird dabei nicht neu gebaut, damit das nächste Feld gleich beim ersten Tipp angeht.
  const massFeld = (s, k) => {
    const inMeter = winkel.feld === 'seiten', m = document.createElement('input');
    const zeigen = () => { m.value = s.mass == null ? '' : inMeter ? laengeEingabe(s.mass) : zahlDE(s.mass, 2); };
    m.type = 'text'; m.inputMode = 'decimal'; m.autocomplete = 'off'; m.dataset.art = 'mass'; m.dataset.k = k; m.dataset.leucht = 'laenge'; m.placeholder = s.ohne ? '' : 'fehlt';
    m.disabled = !!s.ohne;
    m.onchange = () => {
      const roh = m.value.trim();
      if (!roh) delete s.mass;
      else {
        const v = inMeter ? meterAus(roh)?.wert : summeAus(roh);
        if (!(v > 0) || v > 9999) toast('Keine gültige Zahl. Bitte z. B. 15 oder 2,5 eingeben.');
        else s.mass = Math.round(v * 1000) / 1000;
      }
      zeigen();
      winkelZuschnitt(t);
    };
    m.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); const n = massDanach(m); if (n) { n.focus(); n.select(); } else m.blur(); } };
    zeigen();
    return m;
  };
  t.schenkel.forEach((s, k) => {
    const z = tab.insertRow();
    z.insertCell().textContent = String(k + 1);
    if (vorlage) {
      // echtes Maß in cm: leer = kein Standardmaß. Mit Maß richtet sich die gezeichnete Länge danach.
      const m = document.createElement('input');
      m.type = 'text'; m.inputMode = 'decimal'; m.autocomplete = 'off'; m.dataset.art = 'mass'; m.dataset.k = k; m.dataset.leucht = 'laenge'; m.placeholder = s.ohne ? '' : 'ohne';
      m.value = s.mass == null ? '' : zahlDE(s.mass, 2); m.disabled = !!s.ohne;
      m.onchange = () => {
        const roh = m.value.trim();
        if (!roh) delete s.mass;
        else { const v = zahlAus(roh); if (v == null || !(v > 0) || v > 999) toast('Keine gültige Zahl.'); else { s.mass = Math.round(v * 100) / 100; s.laenge = Math.max(8, s.mass * VORLAGE_JE_CM); } }
        winkelZeigen();
      };
      z.insertCell().append(m);
    }
    if (!vorlage) z.insertCell().append(massFeld(s, k));
    else { const i = eingabe(zahlDE(s.laenge / 10), (v) => { if (!(v > 0) || v > 2000) return false; s.laenge = v * 10; }); i.dataset.k = k; i.dataset.leucht = 'laenge'; z.insertCell().append(i); }
    const zw = z.insertCell(), zs = z.insertCell(), zu = z.insertCell(), zd = z.insertCell();
    if (k === 0) {
      const i = eingabe(String(Math.round(s.richtung || 0)), (v) => { if (Math.abs(v) > 360) return false; s.richtung = Math.round(v); });
      i.title = 'Richtung auf dem Blatt'; i.dataset.art = 'richtung'; i.dataset.k = k; i.dataset.leucht = 'laenge';
      zw.append(i);
      weg(z, k);
      return;
    }
    // v61: Die Seite der Biegung mit mehr Blech bleibt liegen, die kürzere dreht (siehe knickAendern)
    const knick = (f) => { if (knickAendern(t.schenkel, k, f)) t.ankerEnde = true; };
    // v60 (Stefan, 18.12.2026): Die Tabelle zeigt den Biegewinkel wie an der Zeichnung: 0 = gerade weiter,
    // 90 = rechter Winkel, 180 = Umschlag. Gespeichert bleibt der Winkel zwischen den Schenkeln (180 minus Biegewinkel).
    {
      const i = eingabe(s.umschlag ? '180' : biegewinkelText(180 - s.winkel).slice(0, -1), (v) => { // v84 (Stefan, 01.01.2027): nur ganze Grad
        if (v < 0 || v > 180) return false;
        v = Math.ceil(v - 0.15);
        knick(() => {
          if (v > UMSCHLAG_AB) { s.umschlag = true; s.winkel = 0; if (v < 180) toast(umschlagText); }
          else { if (s.umschlag) { s.umschlag = false; delete s.spalt; } s.winkel = 180 - v; }
        });
      });
      i.dataset.k = k; i.dataset.leucht = 'winkel'; zw.append(i);
    }
    const seite = document.createElement('button');
    seite.textContent = s.seite < 0 ? '↺' : '↻'; seite.title = 'Knick auf die andere Seite klappen';
    seite.onclick = () => { knick(() => { s.seite = s.seite < 0 ? 1 : -1; }); winkelZeigen(); };
    zs.append(seite);
    const u = document.createElement('input');
    u.type = 'checkbox'; u.checked = !!s.umschlag; u.title = '180° Umschlag';
    u.onchange = () => { knick(() => { s.umschlag = u.checked; if (s.umschlag) s.winkel = 0; else { s.winkel = 90; delete s.spalt; } }); winkelZeigen(); };
    zu.append(u);
    // v70 (Stefan, 20.12.2026): Umschlag zugedrückt (ohne Spalt) auch hier wählbar
    const zg = document.createElement('input');
    zg.type = 'checkbox'; zg.disabled = !s.umschlag; zg.checked = !!s.umschlag && s.spalt > 0 && s.spalt < PLAN_GRENZE; zg.title = 'Umschlag zugedrückt, ohne Spalt'; zg.dataset.art = 'zugedrueckt';
    zg.onchange = () => { if (zg.checked) s.spalt = PLAN_SPALT; else delete s.spalt; winkelZeigen(); };
    zd.append(zg);
    weg(z, k);
  });
}
// v59: Feld angetippt: Schenkel oder Biegung leuchtet in der Skizze
$('winkelTabelle').addEventListener('focusin', (e) => {
  const i = e.target.closest('input[data-leucht]');
  if (!i || !winkel) return;
  winkel.leucht = { k: Number(i.dataset.k), art: i.dataset.leucht };
  winkelBild();
});
// v59: Teil im Fenster ausrichten (Einbaulage). Gedreht wird das ganze Teil über die Richtung des ersten Schenkels,
// Längen und Winkel bleiben. Bezug ist der angetippte Schenkel, ohne Auswahl der längste.
function winkelAusrichten(art) {
  const t = winkel?.teile[winkel.nr];
  if (!t || t.fest) return;
  const s = t.schenkel, q = winkelZug(t).punkte, seg = schenkelSegmente(s);
  let dreh = 90;
  if (art !== 'drehen') {
    let k = winkel.leucht && winkel.leucht.k < s.length ? winkel.leucht.k : -1;
    if (k < 0 || s[k].ohne) { k = 0; s.forEach((x, n) => { if (!x.ohne && x.laenge > s[k].laenge) k = n; }); }
    const a = q[seg[k]], b = q[seg[k] + 1];
    if (!a || !b) return;
    const jetzt = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
    const ziele = art === 'waagrecht' ? [0, 180, -180] : [90, -90];
    dreh = ziele.map(z => z - jetzt).sort((x, y) => Math.abs(x) - Math.abs(y))[0];
    winkel.leucht = { k, art: 'laenge' };
  }
  // um die Mitte des Teils drehen, damit es an seinem Platz bleibt
  const mx = (Math.min(...q.map(p => p[0])) + Math.max(...q.map(p => p[0]))) / 2, my = (Math.min(...q.map(p => p[1])) + Math.max(...q.map(p => p[1]))) / 2;
  const c = Math.cos(grad(dreh)), si = Math.sin(grad(dreh)), dx = t.start[0] - mx, dy = t.start[1] - my;
  t.start = [mx + dx * c - dy * si, my + dx * si + dy * c];
  s[0].richtung = Math.round((((s[0].richtung || 0) + dreh + 540) % 360 - 180) * 100) / 100;
  winkelZeigen();
}
$('winkelWaagrecht').onclick = () => winkelAusrichten('waagrecht');
$('winkelSenkrecht').onclick = () => winkelAusrichten('senkrecht');
$('winkelDrehen90').onclick = () => winkelAusrichten('drehen');
$('winkelDazuVorn').onclick = () => { const t = winkel?.teile[winkel.nr]; if (t && !t.fest) { schenkelDazu(t, true); winkelZeigen(); } };
$('winkelDazuEnde').onclick = () => { const t = winkel?.teile[winkel.nr]; if (t && !t.fest) { schenkelDazu(t, false); winkelZeigen(); } };
const winkelTeilWechseln = (d) => { const n = winkel.teile.length; winkel.nr = (winkel.nr + d + n) % n; winkel.leucht = null; winkelZeigen(); };
$('winkelZurueck').onclick = () => winkelTeilWechseln(-1);
$('winkelVor').onclick = () => winkelTeilWechseln(1);
$('winkelAbbrechen').onclick = () => $('dlgWinkel').close();
$('winkelOk').onclick = async () => {
  const w = winkel;
  $('dlgWinkel').close();
  if (!w) return;
  if (w.el) {
    // der erste Punkt des Teils wandert mit, wenn vorne ein Schenkel dazukam oder wegfiel
    const start = w.teile[0].start;
    if (start && (start[0] !== w.el.punkte[0][0] || start[1] !== w.el.punkte[0][1])) w.el.punkte = [[start[0], start[1]], ...w.el.punkte.slice(1)];
    editor.schenkelTabelleSetzen(w.el, w.teile[0].schenkel, false, !!w.teile[0].ankerEnde, w.feld); editor.zeichnen(); return;
  }
  const blatt = w.teile.map(winkelZug);
  const teile = profile.teileNormieren(blatt);
  const form = { punkte: teile[0].punkte, ohneMass: teile[0].ohneMass, rund: teile[0].rund, masse: teile[0].masse, teile, groesse: profile.teileGroesse(blatt) };
  // v54: festes Standarddetail zum ersten Mal geändert: die neue Fassung ersetzt es in der Liste (Werkszustand bleibt in der App)
  const online = w.profil.eigen ? await profile.formErsetzen(w.profil.id, form)
    : await profile.anlegen({ name: w.profil.name, typ: w.profil.typ, ...form, von: erstellerName(), standard: w.profil.id });
  toast(online ? `Kantprofil „${w.profil.name}“ geändert, in SharePoint abgelegt.` : `Kantprofil „${w.profil.name}“ auf diesem Gerät geändert. SharePoint folgt nach der Anmeldung.`);
};
$('profilEntfernen').onclick = async () => {
  const z = profilZiel;
  $('dlgProfil').close();
  if (!z) return;
  if (z.standard) {
    if (!(await frage(`Kantprofil „${z.name}“ auf den Werkszustand zurücksetzen? Seine geänderte Fassung wird aus der Liste genommen.`, 'Zurücksetzen'))) return;
    await profile.entfernen(z.id);
    toast('Kantprofil steht wieder im Werkszustand.');
    return;
  }
  if (!(await frage(`Profil „${z.name}“ aus der Liste nehmen?`, 'Entfernen'))) return;
  await profile.entfernen(z.id);
  toast(`Profil „${z.name}“ entfernt.`);
};
$('detailsAbbrechen').onclick = () => $('dlgDetails').close();

// ---------- Blattkopf ----------
function datumDE(d = new Date()) {
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
}

// "2026-11-26 Eisele BV Wissgoldingen" ergibt Kunde "Eisele", Baustelle "Wissgoldingen"
export function kopfAusOrdnername(name) {
  const n = String(name || '').trim();
  const k = { kunde: '', baustelle: n, projektNr: '' };
  let m = n.match(/^(?:\d{4}-\d{2}-\d{2}\s+)?(.+?)\s+BV\.?\s+(.+)$/i);
  if (m) { k.kunde = m[1].trim(); k.baustelle = m[2].trim(); }
  m = n.match(/Projekt[- ]?(?:Nr\.?)?\s*(\d{3,})/i) || n.match(/(?:^|\s)(\d{5,6})(?=\s|$)/);
  if (m) k.projektNr = m[1];
  return k;
}

function erstellerName() {
  const k = sp.angemeldet();
  return k ? (k.name || k.username || '') : '';
}

// Automatische Felder füllen; vorhandene Eingaben bleiben, außer bei neuem Ordner
function kopfAutomatisch({ neu = false, ordnerNeu = false } = {}) {
  const k = { ...editor.kopf };
  if (neu || !k.datum) k.datum = datumDE();
  if (neu) { k.infos = ''; k.zuschnitt = null; } // v75: neue Zeichnung nimmt die Einstellung des Tablets
  if (!k.ersteller || neu) k.ersteller = erstellerName() || k.ersteller || '';
  if (ordner && (ordnerNeu || neu || (!k.kunde && !k.baustelle))) Object.assign(k, kopfAusOrdnername(ordnerTitel()));
  if (!ordner && neu) Object.assign(k, { kunde: '', baustelle: '', projektNr: '' });
  editor.kopfSetzen(k);
}

function kopfDialog() {
  const k = editor.kopf;
  $('kopfKunde').value = k.kunde || '';
  $('kopfBaustelle').value = k.baustelle || '';
  $('kopfProjektNr').value = k.projektNr || '';
  const opt = [...$('kopfMaterial').options].find(o => o.value !== '__frei' && o.value.toLowerCase() === (k.material || '').toLowerCase());
  const bekannt = !!opt;
  $('kopfMaterial').value = bekannt ? opt.value : '__frei';
  $('kopfMaterialFrei').value = bekannt ? '' : k.material;
  $('kopfMaterialFrei').hidden = bekannt;
  $('kopfDicke').value = k.blechdicke > 0 ? String(k.blechdicke).replace('.', ',') : '';
  $('kopfDatum').textContent = k.datum || '–';
  $('kopfErsteller').textContent = k.ersteller || '(nach Anmeldung automatisch)';
  $('dlgKopf').showModal();
}
$('kopfAbbrechen').onclick = () => $('dlgKopf').close();
$('kopfMaterial').onchange = () => {
  const frei = $('kopfMaterial').value === '__frei';
  $('kopfMaterialFrei').hidden = !frei;
  if (frei) setTimeout(() => $('kopfMaterialFrei').focus(), 30);
};

// Tippen neben ein offenes Fenster schließt es (Sicherheitsfragen ausgenommen)
for (const d of document.querySelectorAll('dialog.dlg')) {
  // Beim Schließen Auswahlfelder zuklappen und den Fokus abgeben (sonst bleibt die Liste offen)
  d.addEventListener('close', () => {
    for (const s of d.querySelectorAll('select')) s.blur();
    if (d.contains(document.activeElement)) document.activeElement.blur();
  });
  if (d.id === 'dlgFrage') continue;
  d.addEventListener('click', (e) => {
    if (e.target !== d) return;
    const r = d.getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return;
    const ab = d.querySelector('button[id$="Abbrechen"]');
    if (ab) ab.click(); else d.close();
  });
}
$('kopfOk').onclick = () => {
  const dt = $('kopfDicke').value.trim().replace(/\s*mm$/i, ''), dicke = dt ? zahlAus(dt, true) : null;
  if (dt && !(dicke >= 0.2 && dicke <= 10)) { toast('Bitte die Blechdicke in mm eingeben, z. B. 0,7.'); $('kopfDicke').focus(); return; }
  editor.kopfSetzen({ blechdicke: dicke, kunde: $('kopfKunde').value.trim(), baustelle: $('kopfBaustelle').value.trim(), projektNr: $('kopfProjektNr').value.trim(), material: $('kopfMaterial').value === '__frei' ? $('kopfMaterialFrei').value.trim() : $('kopfMaterial').value });
  $('dlgKopf').close();
};

// i-Knopf: Infos zur Zeichnung (nicht in der Zeichnung, im PDF als Notiz)
function infoDialog() {
  $('infoEingabe').value = editor.kopf.infos || '';
  $('dlgInfo').showModal();
  setTimeout(() => $('infoEingabe').focus(), 50);
}
$('infoAbbrechen').onclick = () => $('dlgInfo').close();
$('infoOk').onclick = () => {
  editor.kopfSetzen({ infos: $('infoEingabe').value.replace(/\s+$/, '').slice(0, 2000) });
  $('dlgInfo').close();
  entwurfMerken();
};

// Knöpfe über der Markierung
function auswahlLeisteZeigen(r) {
  const l = $('auswahlLeiste');
  if (!r) { l.hidden = true; return; }
  // Schalter Kantteil / Skizze und Schenkel-Tabelle nur, wenn die Markierung dazu passt
  $('auswahlArt').hidden = r.kantteil == null;
  $('auswahlArt').textContent = r.kantteil ? 'Als Skizze' : 'Als Kantteil';
  $('auswahlKonisch').hidden = r.konisch == null;
  $('auswahlKonisch').textContent = r.konisch ? 'Konisch aus' : 'Konisch ein';
  $('auswahlWinkel').hidden = !r.tabelle;
  $('auswahlVerwahrung').hidden = !r.verwahrung;
  $('auswahl3d').hidden = !r.drei;
  $('auswahlLaenge').hidden = !(r.anzahl === 1 && r.kantteil);
  $('auswahlSumme').hidden = r.summe == null;
  $('auswahlSumme').textContent = r.summe ? 'Gesamtlänge aus' : 'Gesamtlänge ein';
  $('auswahlVerbinden').hidden = !r.verbindbar;
  $('auswahlAnsicht').hidden = !r.ansicht;
  $('auswahlAnsicht').textContent = r.ansicht === 'verbunden' ? 'Ansicht lösen' : 'Zweite Ansicht';
  $('auswahlAnsichtTausch').hidden = r.ansicht !== 'verbunden';
  $('auswahlGrundriss').hidden = !r.grundriss;
  $('auswahlGrundriss').textContent = r.grundriss === 'verbunden' ? 'Skizze lösen' : 'Längen aus Skizze';
  l.hidden = false;
  l.style.left = '6px'; // v81: volle Breite messen, sonst bricht die Leiste an der alten Stelle zu früh um
  const flaeche = $('blatt').getBoundingClientRect();
  const lw = l.offsetWidth || 300, lh = l.offsetHeight || 52;
  let x = r.x + r.w / 2 - lw / 2;
  let y = r.y - lh - 66; // Platz für den Dreh-Anfasser lassen
  if (y < 6) y = r.y + r.h + 18;
  x = Math.max(6, Math.min(x, flaeche.width - lw - 6));
  y = Math.max(6, Math.min(y, flaeche.height - lh - 6));
  // v69 (Stefan, 20.12.2026): Geht das Menü genau unter dem Finger auf, trifft derselbe Tipp gleich einen Knopf (z. B. Konisch).
  // Dann rückt es über oder unter die Tippstelle.
  if (r.tipp) {
    const tx = r.tipp.x - flaeche.left, ty = r.tipp.y - flaeche.top, rand = 28;
    if (tx > x - rand && tx < x + lw + rand && ty > y - rand && ty < y + lh + rand) {
      const oben = ty - rand - lh, unten = ty + rand;
      y = oben >= 6 ? oben : Math.min(unten, flaeche.height - lh - 6);
    }
  }
  l.style.left = x + 'px';
  l.style.top = y + 'px';
}
$('auswahlDrehen').onclick = () => editor.auswahlDrehen(90);
$('auswahlArt').onclick = () => {
  const war = editor.auswahlKantteil();
  if (war == null) return;
  editor.auswahlKantteilSetzen(!war);
  toast(war ? 'Gilt jetzt als Skizze: kein Zuschnitt, nicht in der Kantliste.' : 'Gilt jetzt als Kantteil.');
};
$('auswahlKonisch').onclick = () => {
  const war = editor.auswahlKonisch();
  if (war == null) return;
  editor.auswahlKonischSetzen(!war);
  toast(war ? 'Nicht mehr konisch.' : 'Konisch: Stempel KONISCH neben Z und in der Kantliste.');
};
$('auswahlSumme').onclick = () => {
  const war = editor.auswahlSumme();
  if (war == null) return;
  editor.auswahlSummeSetzen(!war);
  toast(war ? 'Gesamtlänge aus. Die Maße bleiben gespeichert.' : 'Gesamtlänge ein: Seite antippen oder die Länge in Metern danebenschreiben.');
};
// Summe eines Umrisses angetippt: als Länge L an ein Kantteil geben
function summeDialog(el) {
  const u = editor.umrissSumme(el);
  const liste = $('summeListe');
  liste.replaceChildren();
  $('summeText').textContent = u.anzahl
    ? `Summe ${meterText(u.summe)} m aus ${u.anzahl} von ${u.gesamt} Seiten. Als Länge L übernehmen für:`
    : 'Noch kein Seitenmaß. Seite antippen oder die Länge in Metern danebenschreiben.';
  const teile = u.anzahl ? editor.kantteile() : [];
  teile.forEach((k, n) => {
    const b = document.createElement('button');
    b.textContent = (k.pos ? `Pos. ${k.pos}` : `Kantteil ${n + 1}`) + (k.name ? ` ${k.name}` : '') + (k.abschnitte.length ? ` (bisher L = ${abschnitteText(k.abschnitte)})` : '');
    b.onclick = () => {
      $('dlgSumme').close();
      editor.bauteilAngabeSetzen(k.el, { laenge: u.summe });
      toast(`L = ${meterText(u.summe)} m übernommen.`);
    };
    liste.append(b);
  });
  $('summeLeer').hidden = !u.anzahl || teile.length > 0;
  $('dlgSumme').showModal();
}
$('summeZu').onclick = () => $('dlgSumme').close();
$('auswahlVerbinden').onclick = () => {
  const n = editor.auswahlVerbinden();
  toast(n ? 'Verbunden: Die Linien sind jetzt ein Kantteil.' : 'Die markierten Linien berühren sich an den Enden nicht. Nichts geändert.');
  editor.zeichnen();
};
// v54: zwei Kantteile sind ein Blech (Querschnitt und Seitenansicht mit Kopf- und Fußkantung)
$('auswahlAnsicht').onclick = () => {
  if (editor.auswahlAnsicht() === 'verbunden') { editor.auswahlAnsichtSetzen(false); toast('Ansicht gelöst: wieder zwei getrennte Kantteile.'); }
  else if (editor.auswahlAnsichtSetzen(true)) toast('Ein Blech aus zwei Ansichten. Querschnitt ist das Teil mit mehr Schenkeln, das andere gibt die Länge. Falsch herum: „Ansicht tauschen“.');
  editor.zeichnen();
};
// v54: Längen eines Profils kommen aus den Seiten eines Grundrisses
$('auswahlGrundriss').onclick = () => {
  if (editor.auswahlGrundriss() === 'verbunden') { if (editor.auswahlGrundrissSetzen(false)) toast('Skizze gelöst. Die Längen bleiben am Profil stehen und sind wieder frei änderbar.'); }
  else if (editor.auswahlGrundrissSetzen(true)) toast('Das Kantteil nimmt seine Längen jetzt aus der Skizze. Jede Seite mit Maß ist eine Länge.');
  editor.zeichnen();
};
$('auswahlAnsichtTausch').onclick = () => { if (editor.auswahlAnsichtTauschen()) toast('Getauscht: Querschnitt und Seitenansicht haben die Rollen gewechselt.'); editor.zeichnen(); };
$('auswahlWinkel').onclick = () => { if (editor.auswahl.length === 1) winkelDialog({ el: editor.auswahl[0] }); };
// v68: Längen und Abschnitte (mit Lage) direkt aus dem Menü des Teils
$('auswahlLaenge').onclick = () => { const el = editor.auswahl[0]; if (editor.auswahl.length === 1 && el) abschnitteDialog(el, !editor.abschnitte(el).length); };
$('auswahlKopieren').onclick = () => editor.auswahlKopieren();
$('auswahlStil').onclick = () => editor.auswahlStilSetzen();
$('auswahlLoeschen').onclick = () => editor.auswahlLoeschen();

// ---------- Hilfen ----------
function toast(text, knopf = null, dauer = 3500) {
  const t = $('toast');
  t.replaceChildren(document.createTextNode(text));
  if (knopf) {
    const b = document.createElement('button');
    b.textContent = knopf.text;
    b.onclick = () => { t.classList.remove('sichtbar'); knopf.aktion(); };
    t.append(b);
    dauer = 8000;
  }
  t.classList.add('sichtbar');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('sichtbar'), dauer);
}

/** @param offen v70: Fenster ohne Wahl geschlossen (Zurück-Taste) ergibt null statt hängen zu bleiben */
function frage(text, ja = 'OK', nein = 'Abbrechen', offen = false) {
  return new Promise((ok) => {
    $('frageText').textContent = text;
    $('frageJa').textContent = ja;
    $('frageNein').textContent = nein;
    const d = $('dlgFrage');
    let gewaehlt = false;
    $('frageJa').onclick = () => { gewaehlt = true; d.close(); ok(true); };
    $('frageNein').onclick = () => { gewaehlt = true; d.close(); ok(false); };
    if (offen) d.addEventListener('close', () => { if (!gewaehlt) ok(null); }, { once: true });
    d.showModal();
  });
}

function status(text) { $('status').textContent = text; }

function heute() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function bereinigen(t) {
  return String(t || '').replace(/[\\/:*?"<>|#%\n\r\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
}

// Name, aus dem Blattkopf und Dateiname entstehen. Ist der gewählte Ordner ein nummerierter
// Unterordner einer Baustelle ("04 Aufmaß"), gilt der Name der Baustelle darüber.
function ordnerTitel(o = ordner) {
  if (!o) return '';
  const teile = (o.pfad || '').split('/').filter(Boolean);
  if (/^\d{2}\s+\S/.test(o.name || '') && teile.length >= 2 && teile[teile.length - 1] === o.name) return teile[teile.length - 2];
  return o.name || '';
}

function bezeichnung() {
  return bereinigen($('skizzenName').value) || bereinigen(ordnerTitel()) || 'Skizze';
}

const absender = () => bibDaten()?.absender || 'Zolynski Bauflaschnerei GmbH';
// Beschriftung der Felder im Dialog Blattkopf je Bibliothek
function kopfDialogBeschriften() {
  const f = bibDaten()?.felder || {};
  for (const [id, key, standard] of [['kopfKunde', 'kunde', 'Kunde'], ['kopfBaustelle', 'baustelle', 'Baustelle'], ['kopfProjektNr', 'projektNr', 'Projekt-Nr.']]) {
    const knoten = $(id)?.parentElement?.firstChild;
    if (knoten && knoten.nodeType === 3) knoten.textContent = (f[key] || standard) + ' ';
  }
}

// Dateiname nach Regel: Art, Bezeichnung, Datum am Ende
// Geöffnete Zeichnung: Speichern überschreibt genau diese Dateien (Name ohne Endung), auch an einem anderen Tag
let geoeffnet = null, blattNr = 0; // v84: blattNr zählt mit, sobald ein anderes Blatt aufliegt
function geoeffnetSetzen(basis) {
  geoeffnet = basis || null; blattNr++;
  speicher.schreiben('geoeffnet', geoeffnet);
  einzeichnungSetzen(false);
}
// v70 (Stefan, 20.12.2026): Plan oder Bild zum Einzeichnen geöffnet. Solange die Einzeichnung nicht von Hand gespeichert wurde,
// speichert die App sie nicht von selbst (sonst liegt beim Zurückgehen ungewollt eine Datei im Ordner).
let einzeichnung = false;
function einzeichnungSetzen(an) {
  einzeichnung = !!an;
  speicher.schreiben('einzeichnung', einzeichnung);
}
speicher.lesen('einzeichnung').then(v => { if (v === true) einzeichnung = true; }).catch(() => {});
const nurVonHand = () => einzeichnung && !geoeffnet;
speicher.lesen('geoeffnet').then(v => { if (typeof v === 'string' && v) geoeffnet = v; }).catch(() => {});

function dateiname(endung, zusatz = '') {
  if (geoeffnet) return `${geoeffnet}${zusatz}.${endung}`;
  return `${neuerStamm(zusatz)}.${endung}`;
}
const neuerStamm = (zusatz = '') => `${bibDaten()?.dateiArt || CONFIG.dateiArt} ${bezeichnung()}${zusatz} ${heute()}`;

// ---------- Bedienleiste ----------
document.querySelectorAll('.wz').forEach(b => b.addEventListener('click', () => {
  if (b.dataset.wz === 'form') formMenuZeigen($('formMenu').hidden || editor.werkzeug !== 'form');
  editor.werkzeug = b.dataset.wz;
  messLeisteZeigen();
  if (editor.werkzeug !== 'auswahl') editor.auswahlAufheben();
  document.querySelectorAll('.wz').forEach(x => x.classList.toggle('aktiv', x === b));
  speicher.schreiben('werkzeug', editor.werkzeug);
}));
document.querySelectorAll('.st').forEach(b => b.addEventListener('click', () => {
  editor.staerke = b.dataset.st;
  document.querySelectorAll('.st').forEach(x => x.classList.toggle('aktiv', x === b));
}));
document.querySelectorAll('.fa').forEach(b => b.addEventListener('click', () => {
  editor.farbe = b.dataset.fa;
  document.querySelectorAll('.fa').forEach(x => x.classList.toggle('aktiv', x === b));
}));
$('btnZurueck').onclick = () => editor.rueckgaengig();
$('btnVor').onclick = () => editor.wiederholen();
$('btnRaster').onclick = () => { editor.raster = !editor.raster; knoepfeAktualisieren(); editor.zeichnen(); };
// v52: Zeichenmodus Grundriss
$('btnGrundriss').onclick = () => {
  editor.grundriss = !editor.grundriss;
  knoepfeAktualisieren();
  toast(editor.grundriss ? 'Grundriss an: Neue Linien sind Grundriss. Zahlen daneben sind Längen in Metern.' : 'Grundriss aus: Neue Linien sind wieder Profile.');
};
$('btnFinger').onclick = () => { editor.fingerZeichnet = !editor.fingerZeichnet; knoepfeAktualisieren(); };
$('btnEinpassen').onclick = () => editor.einpassen();
$('btnNeu').onclick = async () => {
  // v85 (Stefan, 01.01.2027): sofort ein leeres Blatt, die Zeichnung geht im Hintergrund nach SharePoint. Gefragt wird nur ohne Ordner.
  decke('Neues Blatt');
  try {
    if (await vorherSichern() === 'entwurf' && !(await frage('Neue Skizze beginnen? Die aktuelle Zeichnung ist noch nicht in SharePoint und wird geleert. Mit "Zurück" lässt sie sich wiederholen.', 'Neu beginnen'))) return;
  } finally { decke(); }
  editor.leeren();
  geoeffnetSetzen(null);
  $('skizzenName').value = '';
  kopfAutomatisch({ neu: true });
  ungespeichert = false; autoGesperrt = false;
  await entwurfSofort().catch(() => {}); // sonst käme die alte Zeichnung nach schnellem Verlassen noch einmal
  hintergrundHochladen();
};
$('skizzenName').addEventListener('input', entwurfMerken);

function knoepfeAktualisieren() {
  messLeisteZeigen();
  $('btnZurueck').disabled = !editor.verlauf.length;
  $('btnVor').disabled = !editor.zukunft.length;
  $('btnRaster').classList.toggle('aktiv', editor.raster);
  $('btnGrundriss').classList.toggle('aktiv', editor.grundriss);
  $('btnFinger').classList.toggle('aktiv', editor.fingerZeichnet);
  $('btnDruck').classList.toggle('aktiv', druckschrift);
  // Knopf am Stift gedrückt: Die Leiste zeigt den Radierer, danach wieder das gewählte Werkzeug
  const wz = editor.stiftRadiert || editor.halteRadieren ? 'radierer' : editor.werkzeug;
  document.querySelectorAll('.wz').forEach(x => x.classList.toggle('aktiv', x.dataset.wz === wz));
  // Knopf für den Bestand: nur, wenn handgeschriebene Maße auf dem Blatt stehen und keines gerade ersetzt wird
  $('btnDruckAlle').hidden = druckOffen > 0 || !editor.handMasse().length;
}
$('btnDruck').onclick = () => {
  druckschriftSetzen(!druckschrift);
  toast(druckschrift ? 'Erkannte Maße erscheinen nach kurzer Zeit in Druckschrift, die Handschrift verschwindet.' : 'Handschrift bleibt stehen, der erkannte Wert steht blau daneben.');
};
$('btnDruckAlle').onclick = alleInDruckschrift;

// Tastatur (Tablet mit Tastatur oder PC)
window.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || e.target.tagName === 'INPUT') return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? editor.wiederholen() : editor.rueckgaengig(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); editor.wiederholen(); }
  if (e.key === 'Delete' || e.key === 'Backspace') editor.auswahlLoeschen();
  if (e.key === 'Escape') editor.auswahlAufheben();
});

// ---------- Text ----------
function textDialog({ x, y, element }) {
  if (element && element.typ === 'mass') { massDialog({ element }); return; }
  textZiel = { x, y, element };
  $('textEingabe').value = element ? element.text : '';
  $('textLoeschen').style.display = element ? '' : 'none';
  $('dlgText').showModal();
  setTimeout(() => $('textEingabe').focus(), 50);
}
$('textOk').onclick = () => {
  editor.textSetzen(textZiel.x, textZiel.y, $('textEingabe').value, textZiel.element);
  $('dlgText').close();
};
$('textAbbrechen').onclick = () => $('dlgText').close();
$('textLoeschen').onclick = () => {
  editor.textSetzen(textZiel.x, textZiel.y, '', textZiel.element);
  $('dlgText').close();
};

// ---------- Entwurf sichern ----------
let entwurfTimer = null;
// v67: seit dem letzten Speichern oder Öffnen geändert (steuert das automatische Speichern beim Verlassen)
let ungespeichert = false, aenderungen = 0, erzeugtBei = 0; // v84: Stand der Änderungen beim Erzeugen der Dateien
function entwurfMerken() {
  clearTimeout(entwurfTimer);
  entwurfTimer = setTimeout(async () => {
    try {
      await speicher.schreiben('entwurf', { daten: editor.daten(), name: $('skizzenName').value, zeit: Date.now(), offen: ungespeichert });
      status('Entwurf gesichert ' + new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }));
    } catch {
      status('Entwurf nicht gesichert');
    }
  }, 600);
}

// ---------- Ordnerwahl ----------
let ordnerStapel = []; // Pfad von der Wurzel: [{id,name}]
let ordnerInhalt = [];

// Bibliothek eines Ordners (z. B. 'gutachter'); ohne Angabe die Bibliothek der Bauflaschnerei
const bibVon = (o) => (o ? o.bibliothek || bibVon(o.eltern) : '') || '';
const bibDaten = (o = ordner) => CONFIG.bibliotheken?.[bibVon(o)] || null;
const lwVon = (o) => bibDaten(o)?.driveId;

function ordnerAnzeigen(o) {
  ordner = o;
  editor.kopfArtSetzen?.(bibVon(o));
  kopfDialogBeschriften();
  $('ordnerName').textContent = o ? (ordnerTitel(o) !== o.name ? `${ordnerTitel(o)} / ${o.name}` : o.name) : 'Ordner wählen';
  $('btnOrdner').title = o ? o.pfad : 'Projektordner wählen';
  speicher.schreiben('ordner', o);
}

let ordnerAnfrage = 0; // nur die jüngste Ordner-Anfrage darf die Liste füllen

async function ordnerOeffnen(stapel, nr = ++ordnerAnfrage) {
  if (nr !== ordnerAnfrage) return; // inzwischen anderer Ordner angeklickt
  ordnerStapel = stapel;
  const liste = $('ordnerListe');
  liste.innerHTML = '<li class="leer">Lade ...</li>';
  $('ordnerFilter').value = '';
  pfadZeichnen();
  try {
    const inhalt = await sp.unterordner(stapel[stapel.length - 1].id);
    if (nr !== ordnerAnfrage) return; // inzwischen anderer Ordner geöffnet
    ordnerInhalt = inhalt;
    listeZeichnen();
  } catch (e) {
    if (nr !== ordnerAnfrage) return;
    liste.innerHTML = '';
    const li = document.createElement('li');
    li.className = 'leer';
    li.textContent = 'Fehler: ' + e.message;
    liste.append(li);
  }
}

function pfadZeichnen() {
  const p = $('pfadLeiste');
  p.replaceChildren();
  ordnerStapel.forEach((o, i) => {
    if (i) p.append(' › ');
    const b = document.createElement('button');
    b.textContent = o.name;
    b.onclick = () => ordnerOeffnen(ordnerStapel.slice(0, i + 1));
    p.append(b);
  });
}

const ORDNER_SVG = '<svg viewBox="0 0 24 24"><path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';

function listeZeichnen() {
  const f = $('ordnerFilter').value.trim().toLowerCase();
  const liste = $('ordnerListe');
  liste.replaceChildren();
  const treffer = ordnerInhalt.filter(o => !f || o.name.toLowerCase().includes(f));
  if (!treffer.length) {
    const li = document.createElement('li');
    li.className = 'leer';
    li.textContent = f ? 'Kein Ordner passt.' : 'Keine Unterordner. Mit "Diesen Ordner nehmen" hier speichern.';
    liste.append(li);
  }
  for (const o of treffer) {
    const li = document.createElement('li');
    li.innerHTML = ORDNER_SVG;
    li.append(document.createTextNode(o.name));
    li.onclick = () => ordnerOeffnen([...ordnerStapel, { id: o.id, name: o.name }]);
    liste.append(li);
  }
}
$('ordnerFilter').addEventListener('input', listeZeichnen);

async function ordnerDialog() {
  if (!sp.istEingerichtet()) {
    toast('SharePoint ist noch nicht eingerichtet. Siehe APP_REGISTRIERUNG.md.');
    return;
  }
  if (!sp.angemeldet()) { toast('Bitte zuerst anmelden.', { text: 'Anmelden', aktion: sp.anmelden }); return; }
  const sw = $('schnellwahl');
  sw.replaceChildren();
  const wurzelKnopf = document.createElement('button');
  wurzelKnopf.textContent = 'Dokumente';
  wurzelKnopf.onclick = async () => {
    const nr = ++ordnerAnfrage;
    const w = await sp.ordnerPerPfad('');
    ordnerOeffnen([{ id: w.id, name: 'Dokumente' }], nr);
  };
  sw.append(wurzelKnopf);
  for (const s of CONFIG.startOrdner) {
    const b = document.createElement('button');
    b.textContent = s.name;
    b.onclick = async () => {
      const nr = ++ordnerAnfrage; // spätere Klicks haben Vorrang
      const w = await sp.ordnerPerPfad('');
      const teile = s.pfad.split('/');
      const stapel = [{ id: w.id, name: 'Dokumente' }];
      for (let i = 0; i < teile.length; i++) {
        const o = await sp.ordnerPerPfad(teile.slice(0, i + 1).join('/'));
        stapel.push({ id: o.id, name: o.name });
      }
      ordnerOeffnen(stapel, nr);
    };
    sw.append(b);
  }
  $('dlgOrdner').showModal();
  const nr = ++ordnerAnfrage;
  const gemerkt = await speicher.lesen('ordnerStapel');
  if (gemerkt?.length) ordnerOeffnen(gemerkt.length > 1 ? gemerkt.slice(0, -1) : gemerkt, nr);
  else {
    const w = await sp.ordnerPerPfad('');
    ordnerOeffnen([{ id: w.id, name: 'Dokumente' }], nr);
  }
}
$('btnOrdner').onclick = ordnerDialog;
$('ordnerAbbrechen').onclick = () => $('dlgOrdner').close();
$('ordnerOk').onclick = () => {
  const o = ordnerStapel[ordnerStapel.length - 1];
  if (!o) return;
  ordnerAnzeigen({ id: o.id, name: o.name, pfad: ordnerStapel.map(x => x.name).join('/') });
  speicher.schreiben('ordnerStapel', ordnerStapel);
  kopfAutomatisch({ ordnerNeu: true });
  $('dlgOrdner').close();
};

// ---------- Speichern ----------
async function dateienErzeugen(auto = false) {
  erzeugtBei = aenderungen;
  kopfAutomatisch();
  await editor.bilderBereit(); // sonst fehlen frisch eingefügte Fotos im Export
  if ($('spKantliste').checked && editor.kantliste().length) await editor.verschnittRechnen(); // ohne das Fenster aufzuhalten
  const mitRaster = $('spRaster').checked;
  const fuss = [bezeichnung(), ordner?.pfad, new Date().toLocaleString('de-DE'), absender()].filter(Boolean).join('  |  ');
  const opt = { raster: mitRaster, fusszeile: fuss, kantliste: $('spKantliste').checked && editor.kantliste().length > 0 };
  let bilder = null;
  const seiten = () => (bilder ||= editor.exportSeiten(3508, opt)); // v84: Bilder nur, wenn sie gebraucht werden (das Speichern zwischendurch bleibt schnell)
  const dateien = [];
  if ($('spPdf').checked) {
    const info = { titel: bezeichnung(), autor: absender() };
    // Infos hinter dem i-Knopf: im PDF als Notiz an derselben Stelle (Betrachter zeigt sie beim Antippen, Druck nicht)
    if (editor.infosText()) info.notizen = [{ seite: 0, ...INFO_KNOPF, text: editor.infosText() }];
    let pdf;
    try {
      // Linien und Schrift als Vektor: scharf in jeder Vergrößerung, Text suchbar
      const n = editor.exportAnzahl(opt);
      pdf = await pdfVektor(n, (ctx, nr) => editor.seiteZeichnen(ctx, opt, nr, n), info);
    } catch {
      pdf = pdfAusCanvas(seiten(), info); // Ersatz: ein Bild je Seite
    }
    dateien.push({ name: dateiname('pdf'), blob: pdf });
  }
  dateien.push(...await cadDateien()); // v77
  dateien.push(...await schablonenDateien()); // v79
  if (auto || $('spZeichnung').checked) dateien.push({ name: dateiname('aufmass'), blob: zeichnungsDatei(), unter: ZEICHNUNGEN });
  if (auto || !$('spPng').checked) return Promise.resolve(dateien);
  // ein PNG je Seite
  return Promise.all(seiten().map((c, i) => new Promise((ok) => c.toBlob((b) => ok({
    name: dateiname('png', seiten().length > 1 ? ` Seite ${i + 1}` : ''), blob: b,
  }), 'image/png')))).then(pngs => dateien.concat(pngs));
}

// Die bearbeitbare Zeichnung liegt im Unterordner, damit im Projektordner nur das PDF steht
const ZEICHNUNGEN = 'Zeichnungen';
const zielOrdner = (d, o = ordner) => (d.unter && o ? { id: null, name: d.unter, pfad: `${o.pfad || o.name}/${d.unter}`, eltern: o } : o);

let kantlisteAusDatei = false;
// Die bearbeitbare Zeichnung: alles, was die App zum Weiterarbeiten braucht (Striche, Maße, Bilder, Blattkopf)
function zeichnungsDatei() {
  const inhalt = { art: 'aufmass-zeichnung', version: 1, name: $('skizzenName').value, gespeichert: new Date().toISOString(), kantliste: $('spKantliste').checked && editor.kantliste().length > 0, daten: editor.daten() };
  return new Blob([JSON.stringify(inhalt)], { type: 'application/json' });
}

function spDialogAktualisieren() {
  $('spCad').hidden = editor.verwahrungen().length === 0;
  $('spKantlisteZeile').hidden = editor.kantliste().length === 0;
  $('spOrdner').textContent = ordner ? ordner.pfad : 'kein Ordner gewählt';
  const formatGewaehlt = $('spPdf').checked || $('spPng').checked || $('spZeichnung').checked;
  const bereit = sp.istEingerichtet() && sp.angemeldet() && ordner && formatGewaehlt;
  $('spOk').disabled = !bereit;
  $('spHinweis').textContent = !formatGewaehlt ? 'Unter "Formate" mindestens eines wählen.'
    : !sp.istEingerichtet() ? 'Testversion: SharePoint ist noch nicht eingerichtet.'
    : !sp.angemeldet() ? 'Nicht angemeldet. Oben rechts anmelden.'
      : !ordner ? 'Bitte zuerst oben links einen Projektordner wählen.' : '';
}

$('btnSpeichern').onclick = () => {
  if (editor.istLeer()) { toast('Die Skizze ist noch leer.'); return; }
  $('spBezeichnung').value = $('skizzenName').value || ordnerTitel() || '';
  spDialogAktualisieren();
  $('dlgSpeichern').showModal();
};
$('spBezeichnung').addEventListener('input', () => { $('skizzenName').value = $('spBezeichnung').value; spDialogAktualisieren(); entwurfMerken(); });
['spPdf', 'spPng', 'spZeichnung'].forEach(id => $(id).addEventListener('change', spDialogAktualisieren));
$('spAbbrechen').onclick = () => $('dlgSpeichern').close();
// Haken "Kantliste anhängen" merken
$('spKantliste').addEventListener('change', () => speicher.schreiben('kantlisteAnhaengen', $('spKantliste').checked));
// ab Werk an (v45): ohne den Haken fehlte beim erneuten Speichern das Blatt mit der Kantliste
$('spKantliste').checked = true;
speicher.lesen('kantlisteAnhaengen').then(v => { if (typeof v === 'boolean' && !kantlisteAusDatei) $('spKantliste').checked = v; }).catch(() => {});

// Dateien hochladen; was nicht geht, wartet in der Warteschlange. v67: merkt sich nach dem ersten Speichern einer neuen
// Skizze den Dateinamen (geoeffnet), damit jedes weitere Speichern dieselben Dateien ersetzt statt "Name 1" anzulegen.
let speichertGerade = false, laedtHoch = false; // v85: laedtHoch = alle Dateien sind erzeugt und gehen gerade hoch
async function dateienHochladen(dateien) {
  const ersetzen = !!geoeffnet; // geöffnete Zeichnung: gleiche Dateien überschreiben
  let ok = 0, wartet = 0, braucht = 0, grund = '';
  const staemme = new Set();
  speichertGerade = true; laedtHoch = true;
  const stand = erzeugtBei, blatt = blattNr;
  const ziele = dateien.map(d => zielOrdner(d));
  for (const [nr, d] of dateien.entries()) {
    const versuch = Date.now();
    const ziel = ziele[nr];
    try {
      await ordnerIdSichern(ziel);
      const r = await sp.hochladen(ziel.id, d.name, d.blob, lwVon(ziel), ersetzen);
      if (/\.(pdf|aufmass)$/i.test(d.name) && d.unter !== CAD_ORDNER) staemme.add(String(r?.name || d.name).replace(/\.(pdf|aufmass)$/i, ''));
      if (ersetzen) await ueberholtesEntfernen(ziel, d.name, versuch);
      ok++;
    } catch (e) {
      const art = fehlerArt(e);
      if (ersetzen) await ueberholtesEntfernen(ziel, d.name, versuch);
      await speicher.inWarteschlange({ ordner: ziel, name: d.name, blob: d.blob, ersetzen, zeit: Date.now(), versuch, versuche: 1, fehler: art.text, dauerhaft: art.dauerhaft, roh: e.message });
      wartet++;
      if (art.dauerhaft) braucht++;
      grund = art.text;
    }
  }
  speichertGerade = false; laedtHoch = false;
  if (!wartet && blatt === blattNr) { // v84: liegt inzwischen ein anderes Blatt auf, bleibt dessen Stand unberührt
    if (aenderungen === stand) ungespeichert = false; // während des Hochladens nichts geändert
    // neue Skizze: nur merken, wenn Zeichnung und PDF denselben Namen bekommen haben (sonst könnte später eine fremde Datei ersetzt werden)
    if (!ersetzen && staemme.size === 1 && dateien.some(d => /\.aufmass$/i.test(d.name))) geoeffnetSetzen([...staemme][0]);
    else if (!ersetzen) autoGesperrt = true;
    entwurfMerken();
  }
  await warteschlangeAnzeigen();
  return { ok, wartet, braucht, grund };
}

$('spOk').onclick = async () => {
  await speichernAbwarten(); // v84
  await zwischenNameAnpassen();
  const dateien = await dateienErzeugen();
  if (!dateien.length) return;
  $('dlgSpeichern').close(); zwischenDatei = null;
  status('Speichere ...');
  const { ok, wartet, braucht, grund } = await dateienHochladen(dateien);
  if (braucht) {
    toast(`${ok} gespeichert, ${wartet} nicht: ${grund}.`, { text: 'Ansehen', aktion: warteDialog });
  } else if (wartet) {
    toast(`${ok} gespeichert, ${wartet} warten (${grund}). Die App lädt sie von selbst nach.`, { text: 'Ansehen', aktion: warteDialog });
  } else {
    toast(`Gespeichert in ${ordner.name}.`, { text: 'Neue Skizze', aktion: () => { editor.leeren(); geoeffnetSetzen(null); $('skizzenName').value = ''; ungespeichert = false; entwurfMerken(); } });
  }
};

// ---------- v67 (Stefan, 18.12.2026): automatisch speichern beim Verlassen, Zurück zum Dashboard ----------
// Gespeichert wird nur, wenn seit dem letzten Speichern etwas geändert wurde. Mit Anmeldung und Ordner geht die Zeichnung
// (PDF nach Haken, bearbeitbare Zeichnung immer) nach SharePoint; sonst bleibt sie als Entwurf auf dem Tablet.
let autoGesperrt = false; // erstes Speichern ergab uneinheitliche Namen: nicht automatisch ersetzen
/** @returns {'nichts'|'entwurf'|'gespeichert'|'wartet'} */
async function autoSpeichern() {
  if (!ungespeichert || editor.istLeer() || speichertGerade) { if (ungespeichert) await entwurfSofort().catch(() => {}); return 'nichts'; }
  await entwurfSofort().catch(() => {});
  if (nurVonHand()) return 'entwurf'; // v70: Einzeichnung nur über den Knopf Speichern
  if (!sp.istEingerichtet() || !sp.angemeldet() || !ordner || autoGesperrt) return 'entwurf';
  let dateien;
  speichertGerade = true; // v84: schon ab hier, damit nichts doppelt gespeichert wird
  try { await zwischenNameAnpassen(); dateien = await dateienErzeugen(true); } catch { return 'entwurf'; } finally { speichertGerade = false; }
  if (!dateien.length) return 'entwurf';
  zwischenDatei = null;
  status('Speichere ...');
  const neu = !geoeffnet;
  const r = await dateienHochladen(dateien);
  if (r.wartet && neu) autoGesperrt = true; // neue Skizze wartet in der Schlange: nicht bei jedem Verlassen noch einmal einreihen
  status(r.wartet ? 'Speichern wartet' : 'Gespeichert ' + new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }));
  return r.wartet ? 'wartet' : 'gespeichert';
}
// ---------- v84 (Stefan, 01.01.2027): vor einem neuen Blatt sichern, dazu alle zwei Minuten nach SharePoint ----------
let warteSchritte = 300; // mal 200 ms
async function speichernAbwarten() { for (let i = 0; speichertGerade && i < warteSchritte; i++) await new Promise(ok => setTimeout(ok, 200)); }
// v85 (Stefan, 01.01.2027): Das neue Blatt ist sofort leer. Die vorige Zeichnung liegt zuerst auf dem Gerät (fertige Dateien in der
// Warteschlange), hochgeladen wird sie im Hintergrund, ohne Netz später.
const WARTE_BLATT = 50; // mal 200 ms: so lange wartet das neue Blatt höchstens auf ein laufendes Speichern
/** @returns {'nichts'|'gesichert'|'entwurf'} 'entwurf' = kein Ordner oder Einzeichnung: liegt nur unter entwurfVorher */
async function vorherSichern() {
  if (editor.istLeer() || (!ungespeichert && !speichertGerade)) return 'nichts';
  await speicher.schreiben('entwurfVorher', { daten: editor.daten(), name: $('skizzenName').value, ordner, geoeffnet, zeit: Date.now() }).catch(() => {});
  if (nurVonHand() || !sp.istEingerichtet() || !ordner) return 'entwurf';
  for (let i = 0; speichertGerade && i < Math.min(WARTE_BLATT, warteSchritte); i++) {
    if (laedtHoch && aenderungen === erzeugtBei) return 'gesichert'; // genau dieser Stand geht schon hoch, was nicht klappt, wartet von selbst
    await new Promise(ok => setTimeout(ok, 200));
  }
  if (!ungespeichert) return 'gesichert';
  const vorher = speichertGerade;
  speichertGerade = true;
  try {
    const z = zwischenDatei, umbenennen = z && z.stamm === geoeffnet && z.bezeichnung !== bezeichnung() ? { id: z.id, alt: geoeffnet, neu: neuerStamm() } : null;
    const ersetzen = !!geoeffnet, paket = `${Date.now()}-${Math.round(Math.random() * 1e6)}`, dateien = await dateienErzeugen(true), ziel = { ...ordner };
    for (const d of dateien) await speicher.inWarteschlange({ ordner: zielOrdner(d, ziel), name: d.name, blob: d.blob, ersetzen, zeit: Date.now(), versuch: 0, versuche: 0, fehler: 'wird gerade hochgeladen', dauerhaft: false, roh: '', paket, ...(umbenennen ? { umbenennen } : {}) });
    zwischenDatei = null; ungespeichert = false;
    return 'gesichert';
  } catch { return 'entwurf'; } finally { speichertGerade = vorher; }
}
/** Was vor diesem Zeitpunkt für dieselbe Datei wartete, ist mit dem neuen Stand überholt */
async function ueberholtesEntfernen(ziel, name, vor) {
  for (const e of await speicher.warteschlange()) if (e.ersetzen && e.name === name && e.zeit < vor && e.ordner?.pfad === ziel.pfad && bibVon(e.ordner) === bibVon(ziel)) await speicher.ausWarteschlange(e.id);
}
/** Bezeichnung vor dem neuen Blatt geändert: erst die schon gespeicherte Zeichnung umbenennen, dann heißen alle Dateien des Pakets so */
async function paketUmbenennen(liste, e) {
  const { id, alt, neu } = e.umbenennen, teile = (s) => s.match(/^(.*?)( \d{4}-\d\d-\d\d)?$/).slice(1).map(t => t || '');
  let stamm = alt;
  try {
    stamm = await freierStamm(neu, e.ordner.eltern || e.ordner);
    await sp.umbenennen(id, `${stamm}.aufmass`, lwVon(e.ordner));
  } catch (f) { if (!f?.status) throw f; stamm = alt; } // ohne Verbindung später noch einmal, sonst bleibt der bisherige Name
  const [a, ad] = teile(alt), [b, bd] = teile(stamm);
  for (const x of liste.filter(x => x.paket === e.paket)) {
    const m = x.name.match(/^(.*)(\.\w+)$/);
    if (stamm !== alt && m[1].startsWith(a) && m[1].endsWith(ad)) x.name = b + m[1].slice(a.length, m[1].length - ad.length) + bd + m[2];
    delete x.umbenennen;
    await speicher.warteschlangeAktualisieren(x);
  }
}
/** Neutrales Blatt über der alten Zeichnung, bis das neue steht. Leer = weg */
function decke(text = '') { $('blattDecke').hidden = !text; $('blattDeckeText').textContent = text; document.body.classList.toggle('verdeckt', !!text); }

// Zwischendurch geht nur die bearbeitbare Zeichnung nach SharePoint; PDF und CAD folgen beim Speichern oder Verlassen.
// Eine neue Zeichnung bekommt dabei einen Namen. Trägt Stefan später einen anderen ein, wird die Datei umbenannt (zwischenDatei).
const ZWISCHEN_MS = 120000, ZWISCHEN_RUHE = 3000;
let zwischenDatei = null, zwischenStand = -1, offenSeit = 0, letzteEingabe = 0;
for (const art of ['pointerdown', 'pointermove', 'keydown']) addEventListener(art, (e) => { if (art !== 'pointermove' || e.buttons) letzteEingabe = Date.now(); }, { capture: true, passive: true });
const stammNr = (stamm, n) => (n > 1 ? stamm.replace(/( \d{4}-\d\d-\d\d)?$/, ` ${n}$1`) : stamm);
async function freierStamm(stamm = neuerStamm(), o = ordner) {
  const lw = lwVon(o), zeichnungen = zielOrdner({ unter: ZEICHNUNGEN }, o);
  await ordnerIdSichern(zeichnungen);
  const da = new Set([...await sp.dateienImOrdner(o.id, '.pdf', lw), ...await sp.dateienImOrdner(zeichnungen.id, '.aufmass', lw)].map(d => d.name.replace(/\.[^.]+$/, '').toLowerCase()));
  for (let n = 1; ; n++) { const s = stammNr(stamm, n); if (!da.has(s.toLowerCase())) return s; }
}
async function zwischenNameAnpassen() {
  const z = zwischenDatei;
  if (!z || z.stamm !== geoeffnet || z.bezeichnung === bezeichnung()) return;
  try {
    const s = await freierStamm();
    await sp.umbenennen(z.id, `${s}.aufmass`, lwVon(ordner));
    geoeffnetSetzen(s); zwischenDatei = { ...z, stamm: s, bezeichnung: bezeichnung() };
  } catch { /* der bisherige Name bleibt */ }
}
async function zwischenSpeichern() {
  const blatt = blattNr, stand = aenderungen;
  speichertGerade = true;
  try {
    const neu = !geoeffnet, ziel = zielOrdner({ unter: ZEICHNUNGEN }), name = bezeichnung();
    await ordnerIdSichern(ziel);
    const stamm = neu ? await freierStamm() : geoeffnet;
    const r = await sp.hochladen(ziel.id, `${stamm}.aufmass`, zeichnungsDatei(), lwVon(ziel), !neu);
    if (blatt !== blattNr) return false;
    zwischenStand = stand; // "ungespeichert" bleibt: PDF und CAD fehlen noch
    if (neu) {
      const s = String(r?.name || stamm).replace(/\.aufmass$/i, '');
      geoeffnetSetzen(s); zwischenDatei = { id: r?.id, stamm: s, bezeichnung: name };
      entwurfMerken();
    }
    status('Gespeichert ' + new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }));
    return true;
  } catch { return false; /* der Entwurf liegt auf dem Gerät, nächster Versuch in zwei Minuten */ } finally { speichertGerade = false; }
}
async function zwischenTakt(jetzt = Date.now()) {
  if (!ungespeichert || aenderungen === zwischenStand || editor.istLeer()) { offenSeit = 0; return false; }
  offenSeit ||= jetzt;
  if (jetzt - offenSeit < ZWISCHEN_MS || jetzt - letzteEingabe < ZWISCHEN_RUHE) return false;
  if (speichertGerade || gehtZurueck || autoGesperrt || nurVonHand() || document.visibilityState !== 'visible' || !navigator.onLine || document.querySelector('dialog[open]')) return false;
  if (!sp.istEingerichtet() || !sp.angemeldet() || !ordner || (await speicher.warteschlange()).length) return false;
  offenSeit = 0;
  return await sp.ohneUmleitung() && zwischenSpeichern();
}
setInterval(() => zwischenTakt().catch(() => {}), 10000);

const HERKUNFT = 'aufmass-herkunft'; // vom Dashboard geöffnet: '' = Baustellen-Dashboard, sonst Name der Bibliothek
function dashboardAdresse() {
  const bib = sessionStorage.getItem(HERKUNFT) ?? (ordner ? bibVon(ordner) : '');
  return new URL(CONFIG.dashboards?.[bib || ''] || 'dashboard/', new URL('./', location.href)).href;
}
let gehtZurueck = false;
async function zumDashboard() {
  if (gehtZurueck) return;
  gehtZurueck = true;
  if (nurVonHand()) {
    // v70: Einzeichnung wird nie von selbst abgelegt. Wurde gezeichnet, einmal fragen.
    if (ungespeichert && !editor.istLeer()) {
      const a = await frage('Die Einzeichnung ist noch nicht gespeichert.', 'Speichern', 'Verwerfen', true);
      if (a !== false) {
        gehtZurueck = false;
        if (sessionStorage.getItem(HERKUNFT) != null) history.pushState({ aufmass: 1 }, ''); // Zurück-Taste wieder scharf
        if (a) $('btnSpeichern').click();
        return;
      }
    }
    editor.leeren(); $('skizzenName').value = ''; einzeichnungSetzen(false); ungespeichert = false;
    await entwurfSofort().catch(() => {});
    location.replace(dashboardAdresse());
    return;
  }
  try {
    const erg = await autoSpeichern();
    await Promise.race([warteschlangeAbarbeiten(), new Promise(ok => setTimeout(ok, 8000))]); // v85: eine vorige Zeichnung, die noch hochlädt
    if (erg === 'wartet') toast('Die Zeichnung wartet auf dem Tablet und wird nachgeladen, sobald SharePoint erreichbar ist.');
  } catch { /* der Entwurf liegt auf dem Tablet */ }
  location.replace(dashboardAdresse());
}
$('btnDashboard').onclick = zumDashboard;
// App wechseln oder schließen: sofort den Entwurf sichern und, wenn möglich, hochladen
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && !gehtZurueck) autoSpeichern().catch(() => {}); });
addEventListener('pagehide', () => { if (ungespeichert) entwurfSofort().catch(() => {}); });
// Zurück-Taste des Tablets: wie der Knopf oben links (nur wenn die App vom Dashboard geöffnet wurde)
function zurueckTasteFangen() {
  if (sessionStorage.getItem(HERKUNFT) == null) return;
  history.pushState({ aufmass: 1 }, '');
  addEventListener('popstate', () => {
    const offen = [...document.querySelectorAll('dialog[open]')].pop();
    if (offen) { offen.close(); history.pushState({ aufmass: 1 }, ''); return; } // erst das offene Fenster schließen
    zumDashboard();
  });
}

// ---------- v67 (Stefan, 18.12.2026): Einzeichnen. Bild oder PDF aus dem Dashboard als Hintergrund, gespeichert wird eine neue Datei ----------
const VORLAGE_PX = 2400, VORLAGE_SEITEN = 10;
async function bildAusBlob(blob) {
  const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  const f = Math.min(1, VORLAGE_PX / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * f); c.height = Math.round(bmp.height * f);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return { url: c.toDataURL('image/jpeg', 0.85), w: c.width, h: c.height };
}
async function pdfSeitenBilder(blob) {
  const basis = new URL('./', location.href);
  const leser = await import(new URL(CONFIG.pdfLeser, basis).href);
  leser.GlobalWorkerOptions.workerSrc = new URL(CONFIG.pdfArbeiter, basis).href;
  const doc = await leser.getDocument({ data: await blob.arrayBuffer() }).promise;
  const bilder = [];
  try {
    for (let nr = 1; nr <= Math.min(doc.numPages, VORLAGE_SEITEN); nr++) {
      const seite = await doc.getPage(nr);
      const v1 = seite.getViewport({ scale: 1 });
      const vp = seite.getViewport({ scale: VORLAGE_PX / Math.max(v1.width, v1.height) });
      const c = document.createElement('canvas');
      c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      await seite.render({ canvasContext: ctx, viewport: vp }).promise;
      bilder.push({ url: c.toDataURL('image/jpeg', 0.85), w: c.width, h: c.height, papier: v1.width / 72 * 0.0254 }); // papier: Breite der Seite in Metern (für den Maßstab)
    }
    bilder.mehr = Math.max(0, doc.numPages - VORLAGE_SEITEN);
  } finally { try { doc.destroy(); } catch { /* schon zu */ } }
  return bilder;
}
/** @param probe nur für Tests: { bilder } statt Anmeldung und Laden aus SharePoint */
async function vorlageHolen(probe = null) {
  let v = null;
  try { v = JSON.parse(sessionStorage.getItem(VORLAGE) || 'null'); } catch { /* unlesbar */ }
  if (!v?.id) return;
  if (!probe && (!sp.istEingerichtet() || !sp.angemeldet())) { toast('Bitte oben rechts anmelden, dann wird die Datei zum Einzeichnen geladen.'); return; }
  sessionStorage.removeItem(VORLAGE);
  // v70: vorherige Zeichnung an ihrem Platz sichern, dann leeres Blatt
  let hinweis = '';
  if (await vorherSichern() === 'entwurf') hinweis = ' Die vorherige Zeichnung war noch nicht in SharePoint, mit "Zurück" kommt sie wieder.';
  editor.leeren();
  geoeffnetSetzen(null);
  $('skizzenName').value = `Einzeichnung ${String(v.name || '').replace(/\.[A-Za-z0-9]{2,5}$/, '')}`.slice(0, 120);
  if (v.ordner?.pfad && !(ordner?.pfad === v.ordner.pfad && bibVon(ordner) === (v.bib || ''))) ordnerAnzeigen(v.ordner);
  if (v.baustelle) {
    const k = { ...editor.kopf, ...(v.bib ? { kunde: '', baustelle: v.baustelle, projektNr: '' } : kopfAusOrdnername(v.baustelle)) };
    if (v.projektNr) k.projektNr = v.projektNr;
    editor.kopfSetzen(k);
    kopfAutomatisch();
  }
  einzeichnungSetzen(true);
  ungespeichert = false; autoGesperrt = false;
  try {
    status('Lade Datei ...');
    const blob = probe ? null : await sp.dateiBlob(v.id, lwVon(ordner));
    const bilder = probe ? probe.bilder : /\.pdf$/i.test(v.name) || blob.type === 'application/pdf' ? await pdfSeitenBilder(blob) : [await bildAusBlob(blob)];
    editor.hintergrundSetzen(bilder);
    ungespeichert = false; // der Plan allein ist noch keine Einzeichnung
    await entwurfSofort().catch(() => {});
    status('');
    toast(`${v.name} liegt als Hintergrund auf ${bilder.length === 1 ? 'dem Blatt' : bilder.length + ' Blättern'}${bilder.mehr ? ` (${bilder.mehr} weitere Seiten nicht geladen)` : ''}. Gespeichert wird nur über "Speichern", als neue Datei in ${ordner?.name || 'dem Ordner'}.${hinweis}`, null, 9000);
  } catch (e) {
    status('');
    toast('Die Datei ließ sich nicht zum Einzeichnen laden: ' + fehlerArt(e).text + '.');
  }
}

// ---------- v67: Versionsverlauf ----------
async function zeichnungsDateiFinden() {
  const lw = lwVon(ordner);
  if (!ordner.id) { ordner.id = (await sp.ordnerPerPfad(ordner.pfad, lw)).id; speicher.schreiben('ordner', ordner); }
  const datei = `${geoeffnet}.aufmass`;
  const unter = await sp.unterordnerHolen(ordner.id, ZEICHNUNGEN, lw);
  let treffer = unter ? (await sp.dateienImOrdner(unter.id, '.aufmass', lw)).find(d => d.name === datei) : null;
  if (!treffer) treffer = (await sp.dateienImOrdner(ordner.id, '.aufmass', lw)).find(d => d.name === datei);
  return treffer || null;
}
let verlaufAnfrage = 0;
async function verlaufDialog() {
  const ul = $('verlaufListe');
  const zeile = (text) => { const li = document.createElement('li'); li.className = 'leer'; li.textContent = text; ul.replaceChildren(li); };
  const nr = ++verlaufAnfrage;
  $('dlgVerlauf').showModal();
  $('verlaufHinweis').textContent = 'SharePoint hebt bei jedem Speichern die Fassung davor auf. Antippen zeigt eine frühere Fassung; nichts wird gelöscht.';
  if (!sp.istEingerichtet() || !sp.angemeldet()) { zeile(!sp.istEingerichtet() ? 'Testversion ohne SharePoint: kein Verlauf.' : 'Nicht angemeldet. Bitte oben rechts anmelden.'); return; }
  if (!ordner || !geoeffnet) { zeile('Diese Zeichnung ist noch nicht gespeichert. Einen Verlauf gibt es ab dem zweiten Speichern.'); return; }
  zeile('Lade ...');
  try {
    const datei = await zeichnungsDateiFinden();
    if (nr !== verlaufAnfrage) return;
    if (!datei) { zeile('Die gespeicherte Zeichnung wurde in diesem Ordner nicht gefunden.'); return; }
    const liste = await sp.versionen(datei.id, lwVon(ordner));
    if (nr !== verlaufAnfrage) return;
    if (liste.length < 2) { zeile('Es gibt nur die aktuelle Fassung.'); return; }
    ul.replaceChildren(...liste.map((v, i) => {
      const li = document.createElement('li');
      const wann = new Date(v.zeit).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
      li.append(`${wann}${i === 0 ? '  (aktuell)' : ''}`);
      const k = document.createElement('small'); k.textContent = [v.von, v.groesse ? Math.max(1, Math.round(v.groesse / 1024)) + ' kB' : ''].filter(Boolean).join(' · '); li.append(k);
      li.onclick = () => verlaufLaden(datei, v, i === 0, wann);
      return li;
    }));
  } catch (e) {
    if (nr === verlaufAnfrage) zeile('Verlauf nicht lesbar: ' + fehlerArt(e).text + '.');
  }
}
async function verlaufLaden(datei, v, aktuell, wann) {
  try {
    status('Öffne ...');
    const lw = lwVon(ordner);
    const text = aktuell ? await sp.dateiText(datei.id, lw) : await sp.versionText(datei.id, v.id, lw);
    let inhalt;
    try { inhalt = JSON.parse(text); } catch { toast('Diese Fassung ist nicht lesbar.'); return; }
    const daten = inhalt?.art === 'aufmass-zeichnung' ? inhalt.daten : inhalt;
    if (!daten || !Array.isArray(daten.elemente)) { toast('Diese Fassung ist nicht lesbar.'); return; }
    if (ungespeichert && !editor.istLeer() && !await frage('Die Zeichnung auf dem Blatt hat nicht gespeicherte Änderungen. Sie werden durch die gewählte Fassung ersetzt.', 'Fassung zeigen')) return;
    editor.laden(daten);
    $('skizzenName').value = inhalt?.name || $('skizzenName').value;
    editor.einpassen?.();
    knoepfeAktualisieren();
    ungespeichert = false; // nur ansehen: beim Verlassen wird nichts überschrieben
    await entwurfSofort();
    $('dlgVerlauf').close();
    if (aktuell) toast(`Aktuelle Fassung vom ${wann} geladen.`);
    else toast(`Fassung vom ${wann}. Sie ist noch nicht die aktuelle.`, { text: 'Wiederherstellen', aktion: async () => {
      const dateien = await dateienErzeugen(true);
      status('Speichere ...');
      const r = await dateienHochladen(dateien);
      toast(r.wartet ? `Wiederherstellen wartet (${r.grund}).` : `Fassung vom ${wann} ist wieder die aktuelle. Die bisherige steht im Verlauf.`);
    } });
  } catch (e) {
    toast('Öffnen fehlgeschlagen: ' + fehlerArt(e).text + '.');
  } finally { warteschlangeAnzeigen(); }
}
$('btnVerlauf').onclick = verlaufDialog;
$('verlaufZu').onclick = () => $('dlgVerlauf').close();

// Ordner, der nur als Pfad bekannt ist (Übergabe vom Dashboard): beim ersten Speichern suchen oder anlegen
async function ordnerIdSichern(o) {
  if (o.id) return;
  if (o.eltern) { // Unterordner "Zeichnungen": erst den Projektordner, dann darin suchen oder anlegen
    await ordnerIdSichern(o.eltern);
    o.id = (await sp.unterordnerSicherstellen(o.eltern.id, o.name, lwVon(o))).id;
    return;
  }
  o.id = (await sp.ordnerSicherstellen(o.pfad, lwVon(o))).id;
  if (o === ordner) speicher.schreiben('ordner', o);
}

// ---------- Übergabe vom Dashboard ----------
// Aufruf: ?ordner=<Pfad ab Bibliothek>&baustelle=<Name>&projektNr=<Nr.>&zeichnung=<Name ohne Endung>
// Mit zeichnung öffnet die App nach der Anmeldung genau diese gespeicherte Zeichnung zum Weiterbearbeiten.
const WUNSCH = 'aufmass-zeichnung-oeffnen'; // übersteht die Umleitung zur Anmeldung
const VORLAGE = 'aufmass-vorlage'; // v67: Bild oder PDF zum Einzeichnen, wird nach der Anmeldung geholt
// Setzt Zielordner und Blattkopf. Der Ordner entsteht erst beim Speichern.
async function uebergabeAnnehmen() {
  const q = new URLSearchParams(location.search);
  if (!q.has('ordner')) return;
  const pfad = (q.get('ordner') || '').split('/').map(t => t.trim()).filter(Boolean);
  const baustelle = bereinigen(q.get('baustelle')) || pfad[pfad.length - 1] || '';
  const projektNr = (q.get('projektNr') || '').replace(/[^\w\-\/ .]/g, '').slice(0, 30);
  // Angaben aus der Adresse nehmen, damit ein Neuladen nicht noch einmal fragt
  const zeichnung = (q.get('zeichnung') || '').trim().slice(0, 200);
  const bib = q.get('bibliothek') || '';
  sessionStorage.setItem(HERKUNFT, CONFIG.bibliotheken?.[bib] ? bib : ''); // v67: Zurück führt in dieses Dashboard
  // v67: Bild oder PDF aus dem Dashboard zum Einzeichnen (Datei-ID und Name)
  const vId = (q.get('vorlage') || '').trim();
  const vorlage = /^[A-Za-z0-9!_.-]{1,200}$/.test(vId) ? { id: vId, name: bereinigen(q.get('vorlageName')).slice(0, 200) } : null;
  const bauteil = VORLAGEN[q.get('bauteil')] ? q.get('bauteil') : ''; // v85: Vorlage aus dem Ordner Aufmaß, liegt gleich auf dem neuen Blatt
  for (const k of ['ordner', 'baustelle', 'projektNr', 'zeichnung', 'bibliothek', 'vorlage', 'vorlageName', 'bauteil']) q.delete(k);
  history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
  if (!pfad.length || pfad.length > 12 || pfad.some(t => t === '.' || t === '..' || /[\\:*?"<>|]/.test(t))) { toast('Die Übergabe vom Dashboard enthält keinen gültigen Ordner.'); return; }
  if (bib && !CONFIG.bibliotheken?.[bib]) { toast('Die Übergabe nennt eine unbekannte Bibliothek.'); return; }
  const ziel = pfad.join('/');
  const neuerOrdner = () => ({ id: null, name: baustelle, pfad: ziel, ...(bib ? { bibliothek: bib } : {}) });
  if (zeichnung && !/[\\/:*?"<>|]/.test(zeichnung)) { // gespeicherte Zeichnung weiterbearbeiten: Ordner setzen, Skizze bleibt bis zum Öffnen
    // v85: der Ordner wechselt erst beim Öffnen, sonst käme die vorige Zeichnung in die falsche Mappe
    sessionStorage.setItem(WUNSCH, JSON.stringify({ pfad: ziel, name: zeichnung, bib, ordner: neuerOrdner() }));
    return;
  }
  if (vorlage) {
    // v70: Einzeichnen öffnet immer ein leeres Blatt nur mit dem Plan. Geleert wird erst nach der Anmeldung (vorlageHolen),
    // weil die vorherige Zeichnung vorher an ihrem eigenen Platz gesichert wird. Bis dahin bleibt alles, wie es ist.
    sessionStorage.setItem(VORLAGE, JSON.stringify({ ...vorlage, ordner: neuerOrdner(), baustelle, projektNr, bib }));
    return;
  }
  // v84 (Stefan, 01.01.2027): "Neues Aufmaß" öffnet immer ein leeres Blatt, auch in derselben Mappe. Wie beim Einzeichnen erst nach der Anmeldung.
  sessionStorage.setItem(NEU, JSON.stringify({ ordner: neuerOrdner(), baustelle, projektNr, bib, bauteil }));
}
const NEU = 'aufmass-neu';
async function neuesAufmass() {
  let n = null;
  try { n = JSON.parse(sessionStorage.getItem(NEU) || 'null'); } catch { /* unlesbar */ }
  sessionStorage.removeItem(NEU);
  if (!n?.ordner?.pfad) return;
  const { baustelle, projektNr, bib } = n;
  if (await vorherSichern() === 'entwurf' && !(await frage(`${bib ? 'Neue Skizze' : 'Neues Aufmaß'} für "${baustelle}" beginnen? Die aktuelle Skizze ist noch nicht in SharePoint und wird geleert. Mit "Zurück" lässt sie sich wiederholen.`, 'Neu beginnen'))) return;
  editor.leeren();
  geoeffnetSetzen(null);
  $('skizzenName').value = '';
  if (!(ordner?.pfad === n.ordner.pfad && bibVon(ordner) === bib)) ordnerAnzeigen(n.ordner);
  const k = { ...editor.kopf, ...(bib ? { kunde: '', baustelle, projektNr: '' } : kopfAusOrdnername(baustelle)) };
  if (projektNr) k.projektNr = projektNr;
  editor.kopfSetzen(k);
  kopfAutomatisch();
  ungespeichert = false; autoGesperrt = false;
  await entwurfSofort().catch(() => {});
  decke();
  toast(`${bib ? 'Skizze' : 'Aufmaß'} für ${baustelle}.`);
  if (n.bauteil) vorlageOeffnen(n.bauteil);
}

/** Vom Dashboard gewünschte Zeichnung öffnen, sobald die Anmeldung steht */
async function wunschOeffnen() {
  let w = null;
  try { w = JSON.parse(sessionStorage.getItem(WUNSCH) || 'null'); } catch { /* unlesbar */ }
  if (!w || !sp.istEingerichtet() || !sp.angemeldet()) return;
  sessionStorage.removeItem(WUNSCH);
  const datei = `${w.name}.aufmass`, vorher = ordner, gesichert = await vorherSichern() !== 'entwurf';
  const gleich = (o) => o?.pfad === w.pfad && bibVon(o) === (w.bib || '');
  if (!gleich(ordner)) { if (!w.ordner?.pfad) return; ordnerAnzeigen(w.ordner); }
  let offen = false;
  try {
    status('Öffne ...');
    const lw = lwVon(ordner);
    // v85: wartet von dieser Zeichnung noch ein neuerer Stand auf dem Gerät, gilt der
    const wartend = (await speicher.warteschlange()).filter(e => e.ersetzen && e.name === datei && bibVon(e.ordner) === (w.bib || '') && [w.pfad, `${w.pfad}/${ZEICHNUNGEN}`].includes(e.ordner?.pfad)).pop();
    if (wartend) { offen = await zeichnungUebernehmen(await wartend.blob.text(), datei, gesichert); return; }
    if (!ordner.id) { ordner.id = (await sp.ordnerPerPfad(ordner.pfad, lw)).id; speicher.schreiben('ordner', ordner); }
    const unter = await sp.unterordnerHolen(ordner.id, ZEICHNUNGEN, lw);
    let treffer = unter ? (await sp.dateienImOrdner(unter.id, '.aufmass', lw)).find(d => d.name === datei) : null;
    if (!treffer) treffer = (await sp.dateienImOrdner(ordner.id, '.aufmass', lw)).find(d => d.name === datei); // ältere liegen direkt im Ordner
    if (!treffer) { toast(`Die Zeichnung "${w.name}" liegt nicht mehr in diesem Ordner.`); return; }
    offen = await zeichnungUebernehmen(await sp.dateiText(treffer.id, lw), treffer.name, gesichert);
  } catch (e) {
    toast('Öffnen fehlgeschlagen: ' + fehlerArt(e).text + '.');
  } finally {
    if (!offen && vorher && !gleich(vorher)) ordnerAnzeigen(vorher); // die vorige Zeichnung bleibt in ihrer Mappe
    warteschlangeAnzeigen();
  }
}

// ---------- Warteschlange (noch nicht in SharePoint) ----------
// Fehler einordnen: vorübergehend (App versucht es von selbst wieder) oder dauerhaft (braucht eine Entscheidung)
function fehlerArt(e) {
  const s = e?.status;
  if (!s) {
    if (e?.errorCode || /angemeldet|interaction|login/i.test(e?.message || '')) return { dauerhaft: true, text: 'Anmeldung abgelaufen, bitte neu anmelden' };
    return { dauerhaft: false, text: navigator.onLine ? 'keine Verbindung zu SharePoint' : 'kein Netz' };
  }
  if (s === 401) return { dauerhaft: true, text: 'Anmeldung abgelaufen, bitte neu anmelden' };
  if (s === 403) return { dauerhaft: true, text: 'keine Berechtigung für diesen Ordner' };
  if (s === 404) return { dauerhaft: true, text: 'den Ordner gibt es in SharePoint nicht mehr' };
  if (s === 413 || s === 507) return { dauerhaft: true, text: 'SharePoint-Speicher voll oder Datei zu groß' };
  if (s === 423) return { dauerhaft: false, text: 'Ordner ist gerade gesperrt' };
  if (s === 408 || s === 429 || s >= 500) return { dauerhaft: false, text: 'SharePoint antwortet gerade nicht' };
  return { dauerhaft: true, text: `SharePoint lehnt die Datei ab (Fehler ${s})` };
}

let laedtNach = false, nochEinmal = false;
/** v85: gleich nach dem neuen Blatt, ohne Umleitung zur Anmeldung */
async function hintergrundHochladen() { await warteschlangeAnzeigen(); await warteschlangeAbarbeiten(); }
// alle = true: auch Dateien mit dauerhaftem Fehler noch einmal versuchen (App-Start, Knopf "Nochmal")
async function warteschlangeAbarbeiten(alle = false, nurId = null) {
  if (!sp.angemeldet() || !navigator.onLine) return;
  if (laedtNach) { nochEinmal = true; return; }
  laedtNach = true;
  const pakete = new Set();
  try {
    const liste = await speicher.warteschlange();
    if (!liste.length || (!alle && !await sp.ohneUmleitung())) return; // von selbst nie vom Blatt wegführen
    for (const e of liste) {
      if (nurId !== null && e.id !== nurId) continue;
      if (e.dauerhaft && !alle) continue; // nicht endlos still wiederholen
      try {
        // kam ein früherer Versuch doch an (Antwort verloren), nicht noch einmal hochladen.
        // Unsere Datei = seit diesem Versuch angelegt, gleicher Name oder von SharePoint umbenannt, gleicher Inhalt.
        await ordnerIdSichern(e.ordner);
        if (e.umbenennen) await paketUmbenennen(liste, e);
        if (!(e.versuch && await sp.dateiVorhanden(e.ordner.id, e.name, e.blob, e.versuch, lwVon(e.ordner)))) {
          e.versuch = Date.now();
          await speicher.warteschlangeAktualisieren(e);
          await sp.hochladen(e.ordner.id, e.name, e.blob, lwVon(e.ordner), !!e.ersetzen);
        }
        await speicher.ausWarteschlange(e.id);
        if (e.paket) pakete.add(e.paket); else toast(`Nachgeladen: ${e.name}`);
      } catch (f) {
        const art = fehlerArt(f);
        e.fehler = art.text; e.dauerhaft = art.dauerhaft; e.roh = f.message; e.versuche = (e.versuche || 1) + 1;
        try { await speicher.warteschlangeAktualisieren(e); } catch { /* Eintrag bleibt wie er war */ }
        if (!navigator.onLine) break; // ohne Netz scheitern alle, später weiter
        // sonst nächste Datei versuchen; diese bleibt in der Warteschlange
      }
    }
  } finally {
    laedtNach = false;
    await warteschlangeAnzeigen();
  }
  if (pakete.size) { const offen = (await speicher.warteschlange()).some(e => pakete.has(e.paket)); if (!offen) toast('Die vorige Zeichnung liegt in SharePoint.'); }
  if (nochEinmal) { nochEinmal = false; await warteschlangeAbarbeiten(); }
}

async function warteschlangeAnzeigen() {
  const liste = await speicher.warteschlange();
  const n = liste.length, braucht = liste.filter(e => e.dauerhaft).length;
  const k = $('btnWarte');
  k.hidden = !n;
  k.classList.toggle('fehler', braucht > 0);
  k.textContent = braucht ? `${braucht} Datei(en) brauchen dich` : `${n} Datei(en) warten`;
  if (!n) status(sp.angemeldet() ? 'SharePoint verbunden' : '');
  else status('');
  if ($('dlgWarte').open) warteListeZeichnen(liste);
}

function warteListeZeichnen(liste) {
  const ul = $('warteListe');
  ul.replaceChildren();
  if (!liste.length) {
    const li = document.createElement('li');
    li.className = 'leer';
    li.textContent = 'Alles liegt in SharePoint.';
    ul.append(li);
  }
  const div = (klasse, text) => { const d = document.createElement('div'); d.className = klasse; d.textContent = text; return d; };
  const knopf = (text, aktion, klasse = '') => { const b = document.createElement('button'); b.textContent = text; b.className = klasse; b.onclick = aktion; return b; };
  for (const e of liste) {
    const li = document.createElement('li');
    li.append(div('wName', e.name));
    li.append(div('wOrt', `${e.ordner?.pfad || e.ordner?.name || ''}, seit ${new Date(e.zeit).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`));
    li.append(div('wGrund' + (e.dauerhaft ? ' fehler' : ''), e.dauerhaft ? `Grund: ${e.fehler}.` : `Wartet: ${e.fehler || 'kein Netz'}. Die App versucht es von selbst wieder (bisher ${e.versuche || 1} Versuche).`));
    const k = div('wKnoepfe', '');
    k.append(knopf('Nochmal versuchen', async () => {
      if (!sp.angemeldet()) { toast('Bitte zuerst anmelden.'); return; }
      if (!navigator.onLine) { toast('Kein Netz.'); return; }
      await warteschlangeAbarbeiten(true, e.id);
    }));
    if (ordner && (ordner.id ? ordner.id !== e.ordner?.id : ordner.pfad !== e.ordner?.pfad)) {
      k.append(knopf(`In Ordner "${ordner.name}" speichern`, async () => {
        e.ordner = ordner; e.versuch = 0; e.dauerhaft = false; e.fehler = 'neuer Ordner gewählt';
        await speicher.warteschlangeAktualisieren(e);
        await warteschlangeAnzeigen();
        await warteschlangeAbarbeiten(true, e.id);
      }));
    }
    k.append(knopf('Auf Tablet speichern', () => {
      herunterladen(e.name, e.blob);
      toast('In "Downloads" gespeichert. Der Eintrag bleibt, bis er in SharePoint liegt oder du ihn verwirfst.');
    }));
    k.append(knopf('Verwerfen', async () => {
      if (!await frage(`"${e.name}" verwerfen? Die Datei ist dann weg, wenn sie nicht woanders gespeichert ist.`, 'Verwerfen')) return;
      await speicher.ausWarteschlange(e.id);
      await warteschlangeAnzeigen();
    }, 'warn'));
    li.append(k);
    ul.append(li);
  }
}

async function warteDialog() {
  warteListeZeichnen(await speicher.warteschlange());
  if (!$('dlgWarte').open) $('dlgWarte').showModal();
}
$('btnWarte').onclick = warteDialog;
$('warteZu').onclick = () => $('dlgWarte').close();
$('warteAlle').onclick = async () => {
  if (!sp.angemeldet()) { toast('Bitte zuerst anmelden.'); return; }
  if (!navigator.onLine) { toast('Kein Netz.'); return; }
  await warteschlangeAbarbeiten(true);
};

function herunterladen(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

window.addEventListener('online', () => warteschlangeAbarbeiten());
// auch ohne Wechsel offline/online regelmäßig nachladen (z. B. nach kurzem SharePoint-Fehler)
setInterval(() => warteschlangeAbarbeiten(), 60000);

// ---------- Zeichnung öffnen ----------
async function zeichnungUebernehmen(text, dateiName, gesichert = false) {
  let inhalt;
  try { inhalt = JSON.parse(text); } catch { toast('Die Datei ist keine Aufmaß-Zeichnung.'); return false; }
  const daten = inhalt?.art === 'aufmass-zeichnung' ? inhalt.daten : inhalt;
  if (!daten || !Array.isArray(daten.elemente)) { toast('Die Datei ist keine Aufmaß-Zeichnung.'); return false; }
  // v85: vom Dashboard gewünscht: die vorige Zeichnung wird wie beim neuen Blatt erst gesichert, gefragt wird nur ohne Ordner
  if (!editor.istLeer() && !gesichert && !await frage('Die aktuelle Skizze wird durch die geöffnete Zeichnung ersetzt. Nicht Gespeichertes geht verloren.', 'Öffnen')) return false;
  editor.laden(daten);
  if (inhalt?.kantliste === true) { kantlisteAusDatei = true; $('spKantliste').checked = true; } // Datei hatte ein Kantlisten-Blatt: Haken bleibt an
  geoeffnetSetzen(/\.aufmass$/i.test(dateiName || '') ? dateiName.replace(/\.aufmass$/i, '').replace(/[\\/:*?"<>|#%\n\r\t]+/g, ' ').trim() : null);
  $('skizzenName').value = inhalt?.name || '';
  editor.einpassen?.();
  knoepfeAktualisieren();
  ungespeichert = false; autoGesperrt = false;
  await entwurfSofort();
  toast(`Geöffnet: ${dateiName}`);
  return true;
}

let oeffnenAnfrage = 0;
async function oeffnenDialog() {
  const ul = $('oeffnenListe');
  const zeile = (text) => { const li = document.createElement('li'); li.className = 'leer'; li.textContent = text; ul.replaceChildren(li); };
  $('oeffnenPdfNeu').hidden = true;
  $('dlgOeffnen').showModal();
  const nr = ++oeffnenAnfrage;
  if (!sp.istEingerichtet() || !sp.angemeldet() || !ordner) {
    $('oeffnenOrdner').textContent = !sp.istEingerichtet() ? 'Testversion ohne SharePoint: Zeichnungen (.aufmass) vom Tablet öffnen.'
      : !sp.angemeldet() ? 'Nicht angemeldet. Vom Tablet öffnen oder oben rechts anmelden.' : 'Kein Projektordner gewählt. Oben links den Ordner wählen oder vom Tablet öffnen.';
    ul.replaceChildren();
    return;
  }
  $('oeffnenOrdner').textContent = `Zeichnungen in ${ordner.pfad}`;
  zeile('Lade ...');
  try {
    if (!ordner.id) { // Ordner kam vom Dashboard und existiert vielleicht noch nicht
      try { ordner.id = (await sp.ordnerPerPfad(ordner.pfad, lwVon(ordner))).id; speicher.schreiben('ordner', ordner); }
      catch (e) { if (e.status === 404) { if (nr === oeffnenAnfrage) zeile('In diesem Ordner liegt noch keine Zeichnung zum Weiterbearbeiten.'); return; } throw e; }
    }
    const lw = lwVon(ordner);
    let dateien = await sp.dateienImOrdner(ordner.id, '.aufmass', lw);
    // neue Zeichnungen liegen im Unterordner, ältere noch direkt im Projektordner
    const unter = await sp.unterordnerHolen(ordner.id, ZEICHNUNGEN, lw);
    if (unter) {
      dateien = (await sp.dateienImOrdner(unter.id, '.aufmass', lw)).concat(dateien);
      dateien.sort((a, b) => String(b.geaendert).localeCompare(String(a.geaendert)));
    }
    if (nr !== oeffnenAnfrage) return;
    if (!dateien.length) { zeile('In diesem Ordner liegt noch keine Zeichnung zum Weiterbearbeiten.'); return; }
    ul.replaceChildren();
    $('oeffnenPdfNeu').hidden = false;
    $('oeffnenPdfNeu').onclick = async () => {
      if (!await frage(`Die PDFs zu ${dateien.length} Zeichnung${dateien.length === 1 ? '' : 'en'} in diesem Ordner werden mit der heutigen Darstellung neu erzeugt. Die alten PDFs bleiben im Versionsverlauf von SharePoint. Die Zeichnungen selbst bleiben unverändert.`, 'Neu erzeugen')) return;
      $('dlgOeffnen').close();
      try {
        const vorhanden = new Set((await sp.dateienImOrdner(ordner.id, '.pdf', lw)).map(x => x.name.toLowerCase()));
        const e = await pdfsNeuErzeugen(dateien, {
          text: (d) => sp.dateiText(d.id, lw),
          hochladen: (name, blob) => sp.hochladen(ordner.id, name, blob, lw, true),
          vorhanden: (name) => vorhanden.has(name.toLowerCase()),
          melde: status,
        });
        toast(`${e.neu} PDF neu erzeugt` + (e.ohne ? `, ${e.ohne} ohne PDF übersprungen` : '') + (e.fehler.length ? `, ${e.fehler.length} mit Fehler: ${e.fehler.join(', ')}` : '') + '.');
      } catch (e) {
        toast('PDFs neu erzeugen fehlgeschlagen: ' + fehlerArt(e).text + '.');
      } finally { warteschlangeAnzeigen(); }
    };
    for (const d of dateien) {
      const li = document.createElement('li');
      li.append(document.createTextNode(d.name.replace(/\.aufmass$/i, '')));
      const z = document.createElement('span');
      z.className = 'zeit';
      z.textContent = new Date(d.geaendert).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
      li.append(z);
      li.onclick = async () => {
        try {
          status('Öffne ...');
          const text = await sp.dateiText(d.id, lw);
          if (await zeichnungUebernehmen(text, d.name)) $('dlgOeffnen').close();
        } catch (e) {
          toast('Öffnen fehlgeschlagen: ' + fehlerArt(e).text + '.');
        } finally { warteschlangeAnzeigen(); }
      };
      ul.append(li);
    }
  } catch (e) {
    if (nr === oeffnenAnfrage) zeile('Die Liste lässt sich nicht laden: ' + fehlerArt(e).text + '.');
  }
}
$('btnOeffnen').onclick = oeffnenDialog;

// PDFs eines Ordners neu erzeugen (v52): jede Zeichnung wird kurz geladen, ihr PDF mit der heutigen Darstellung gebaut
// und unter dem alten Namen ersetzt. Nur wo schon ein PDF gleichen Namens liegt. Das offene Blatt kommt danach zurück.
async function pdfsNeuErzeugen(dateien, wege) {
  const merk = { daten: editor.daten(), name: $('skizzenName').value, geoeffnet, pdf: $('spPdf').checked, png: $('spPng').checked, z: $('spZeichnung').checked, kant: $('spKantliste').checked };
  const e = { neu: 0, ohne: 0, fehler: [] };
  try {
    for (const [i, d] of dateien.entries()) {
      const basis = d.name.replace(/\.aufmass$/i, '');
      if (!wege.vorhanden(basis + '.pdf')) { e.ohne++; continue; }
      wege.melde?.(`PDF ${i + 1} von ${dateien.length}: ${basis}`);
      try {
        const inhalt = JSON.parse(await wege.text(d));
        const daten = inhalt?.art === 'aufmass-zeichnung' ? inhalt.daten : inhalt;
        if (!daten || !Array.isArray(daten.elemente)) throw new Error('keine Zeichnung');
        editor.laden(daten);
        $('skizzenName').value = inhalt?.name || '';
        geoeffnet = basis;
        $('spPdf').checked = true; $('spPng').checked = false; $('spZeichnung').checked = false;
        $('spKantliste').checked = inhalt?.kantliste !== false; // ältere Dateien ohne das Feld: Kantliste anhängen, wenn es Teile gibt
        const pdf = (await dateienErzeugen()).find(x => x.name.toLowerCase().endsWith('.pdf'));
        await wege.hochladen(basis + '.pdf', pdf.blob);
        e.neu++;
      } catch { e.fehler.push(basis); }
    }
  } finally {
    editor.laden(merk.daten);
    $('skizzenName').value = merk.name;
    geoeffnet = merk.geoeffnet;
    $('spPdf').checked = merk.pdf; $('spPng').checked = merk.png; $('spZeichnung').checked = merk.z; $('spKantliste').checked = merk.kant;
    editor.einpassen?.();
    knoepfeAktualisieren();
    wege.melde?.('');
  }
  return e;
}

// "Jetzt aktualisieren": holt die neueste Fassung sofort, statt beim zweiten Öffnen (eigener Speicher der App wird geleert, Daten in SharePoint bleiben)
async function jetztAktualisieren(vorsatz, melde) {
  if (!navigator.onLine) { melde('Ohne Internet geht das Aktualisieren nicht.'); return; }
  melde('Aktualisiere …');
  try {
    const eigen = new URL('./', location.href).href;
    const regs = await navigator.serviceWorker?.getRegistrations?.() || [];
    await Promise.all(regs.filter(r => r.scope === eigen).map(r => r.unregister()));
    const namen = await caches.keys();
    await Promise.all(namen.filter(n => n.startsWith(vorsatz + '-')).map(n => caches.delete(n)));
  } catch { /* dann lädt die Seite eben nur neu */ }
  location.reload();
}
$('stiftAktualisieren').onclick = () => jetztAktualisieren('aufmass', (text) => { $('stiftVersion').textContent = text; });

// v56: Das Haltefeld Radieren (v53) ist entfallen, es störte auf dem Blatt.

// ---------- Obere Leiste (v58): so hoch wie ihr Inhalt, das Blatt beginnt direkt darunter ----------
{
  const o = $('leisteOben');
  const setzen = () => document.documentElement.style.setProperty('--oben', o.offsetHeight + 'px');
  new ResizeObserver(setzen).observe(o);
  setzen();
}

// ---------- Version (v55): zeigt die Fassung und lädt auf Wunsch die neueste. Der Stift-Test ist entfallen. ----------
{
  $('btnStiftTest').onclick = () => {
    $('stiftVersion').textContent = 'Version wird gelesen …';
    fetch('sw.js', { cache: 'no-store' }).then(r => r.text()).then(t => { $('stiftVersion').textContent = 'Version: ' + (t.match(/VERSION = '([^']+)'/)?.[1] || 'unbekannt'); }).catch(() => { $('stiftVersion').textContent = 'Version: nicht lesbar'; });
    $('dlgStift').showModal();
  };
  $('stiftZu').onclick = () => $('dlgStift').close();
}
$('oeffnenAbbrechen').onclick = () => $('dlgOeffnen').close();
$('oeffnenTablet').onclick = () => $('oeffnenDatei').click();
$('oeffnenDatei').onchange = async () => {
  const f = $('oeffnenDatei').files[0];
  $('oeffnenDatei').value = '';
  if (!f) return;
  if (await zeichnungUebernehmen(await f.text(), f.name)) $('dlgOeffnen').close();
};

// ---------- Konto ----------
async function kontoAnzeigen() {
  const k = sp.angemeldet();
  $('btnKonto').textContent = k ? (k.name || k.username).split(' ')[0] : 'Anmelden';
  $('btnKonto').title = k ? `Angemeldet als ${k.username}. Tippen zum Abmelden.` : 'Bei SharePoint anmelden';
}
$('btnKonto').onclick = async () => {
  if (!sp.istEingerichtet()) { toast('SharePoint ist noch nicht eingerichtet. Siehe APP_REGISTRIERUNG.md.'); return; }
  if (sp.angemeldet()) {
    if (await frage('Von SharePoint abmelden?', 'Abmelden')) sp.abmelden();
  } else {
    await entwurfSofort();
    sp.anmelden();
  }
};

async function entwurfSofort() {
  clearTimeout(entwurfTimer);
  await speicher.schreiben('entwurf', { daten: editor.daten(), name: $('skizzenName').value, zeit: Date.now(), offen: ungespeichert });
}

// ---------- v76 (Stefan, 23.12.2026): Zahlenfeld angetippt: die ganze Zahl ist markiert, die erste Ziffer ersetzt sie ----------
// Der zweite Tipp in dasselbe Feld (oder ein Tipp nach dem Schreiben) setzt den Cursor, um nur einen Teil zu ändern.
{
  const ZAHLENFELD = 'input[inputmode="decimal"], input[inputmode="numeric"], #massEingabe, #teilListe input[inputmode]';
  let mitCursor = null;
  document.addEventListener('focusin', (e) => { mitCursor = null; if (e.target.matches?.(ZAHLENFELD)) e.target.select(); });
  document.addEventListener('input', (e) => { if (e.target.matches?.(ZAHLENFELD)) mitCursor = e.target; });
  document.addEventListener('click', (e) => {
    const i = e.target;
    if (!i.matches?.(ZAHLENFELD) || i.disabled) return;
    if (mitCursor === i) { // am Tablet bleibt die Markierung beim zweiten Tipp sonst stehen
      const n = i.value.length;
      if (n && i.selectionStart === 0 && i.selectionEnd === n) i.setSelectionRange(n, n);
      return;
    }
    i.select(); mitCursor = i;
  });
  // Die Übernahme des vorigen Feldes baut manche Tabellen neu auf (Winkel, Kantliste): der Tipp gilt dann dem Feld an derselben Stelle
  document.addEventListener('mousedown', (e) => {
    const i = e.target, dlg = i.matches?.(ZAHLENFELD) && i.closest('dialog');
    if (!dlg) return;
    const nr = [...dlg.querySelectorAll(ZAHLENFELD)].indexOf(i);
    setTimeout(() => { if (!i.isConnected) dlg.querySelectorAll(ZAHLENFELD)[nr]?.focus(); }, 0);
  }, true);
}

// ---------- v70 (Stefan, 20.12.2026): Schreibfeld für Handschrift in den Fenstern mit Zahleneingabe ----------
// Ein Feld am Rand des Fensters: mit dem Stift (oder Finger) eine Zahl schreiben, sie landet im markierten Eingabefeld.
// Markiert ist das zuletzt angetippte Zahlenfeld, sonst das vom Fenster vorgegebene. Die Tastatur bleibt wie sie ist.
const SCHREIB_PAUSE = 700;
/** Striche des Schreibfelds lesen. @returns {{text:string, stueck?:string}|null} */
function schreibLesen(striche, { rechnen = false, mal = false } = {}) {
  const zahl = (st) => { const e = hs.zahlErkennen(st); return e && Number.isFinite(e.wert) && e.minP >= 0.35 ? (e.text || String(e.wert).replace('.', ',')) : null; };
  if (mal) {
    const m = malTeilen(striche);
    if (m) { const a = zahl(m.links), b = zahl(m.rechts); if (a && b && /^\d+$/.test(a)) return { stueck: a, text: b }; }
  }
  if (rechnen) {
    const pl = plusTeilen(striche);
    if (pl) { const a = zahl(pl.links), b = zahl(pl.rechts); if (a && b) return { text: `${a} + ${b}` }; }
    const mi = minusTeilen(striche);
    if (mi) { const a = zahl(mi.links), b = zahl(mi.rechts); if (a && b) return { text: `${a} - ${b}` }; }
  }
  const t = zahl(striche);
  return t ? { text: t } : null;
}
/**
 * @param dlg Fenster
 * @param o.wahl Auswahl der Zahlenfelder; o.start() liefert das Feld, das ohne Antippen gilt;
 *   o.rechnen() Plus und Minus erlaubt; o.mal "3 x 2,5" füllt Stück und Länge der Zeile; o.unten Feld unter dem Inhalt statt rechts
 */
function schreibfeldEinbauen(dlg, o = {}) {
  const wahl = o.wahl || 'input[inputmode="decimal"], input[inputmode="numeric"]';
  const feld = document.createElement('div');
  feld.className = 'schreibfeld';
  const c = document.createElement('canvas');
  const hinweis = document.createElement('small');
  hinweis.textContent = 'Zahl hier schreiben';
  feld.append(c, hinweis);
  dlg.append(feld);
  dlg.classList.add(o.unten ? 'schreibUnten' : 'schreibRechts');
  let striche = [], akt = null, timer = 0, ziel = null;
  const felder = () => [...dlg.querySelectorAll(wahl)].filter(i => !i.disabled && i.offsetParent !== null);
  const zielSetzen = (i) => {
    dlg.querySelectorAll('.schreibZiel').forEach(x => x.classList.remove('schreibZiel'));
    ziel = i || null;
    ziel?.classList.add('schreibZiel');
  };
  const zielHolen = () => {
    if (ziel && dlg.contains(ziel) && ziel.offsetParent !== null) return ziel;
    zielSetzen(o.start?.() || felder()[0] || null);
    return ziel;
  };
  dlg.addEventListener('focusin', (e) => { if (e.target.matches?.(wahl)) zielSetzen(e.target); });
  const malen = () => {
    const d = devicePixelRatio || 1, r = c.getBoundingClientRect();
    if (c.width !== Math.round(r.width * d) || c.height !== Math.round(r.height * d)) { c.width = Math.round(r.width * d); c.height = Math.round(r.height * d); }
    const ctx = c.getContext('2d');
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, r.width, r.height);
    ctx.strokeStyle = '#1a2233'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const st of akt ? [...striche, akt] : striche) {
      ctx.beginPath();
      st.punkte.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
      if (st.punkte.length === 1) ctx.lineTo(st.punkte[0][0] + 0.1, st.punkte[0][1]);
      ctx.stroke();
    }
  };
  const setzen = (i, text) => {
    i.value = text;
    i.dispatchEvent(new Event('input', { bubbles: true }));
    i.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const auswerten = async () => {
    const st = striche; striche = []; akt = null;
    if (!st.length) return;
    if (!hs.bereit()) { try { await hs.laden(); } catch { /* ohne Netz der Ziffern geht es nicht */ } }
    const i = zielHolen();
    const erg = hs.bereit() && i ? schreibLesen(st, { rechnen: !!o.rechnen?.(i), mal: !!o.mal }) : null;
    malen();
    if (!erg) { hinweis.textContent = i ? 'Nicht gelesen, bitte noch einmal' : 'Bitte zuerst ein Zahlenfeld antippen'; hinweis.classList.add('warn'); return; }
    hinweis.textContent = 'Zahl hier schreiben'; hinweis.classList.remove('warn');
    if (erg.stueck && o.mal) {
      const zeile = i.closest(o.mal);
      const stF = zeile?.querySelector('input[inputmode="numeric"]'), laF = zeile?.querySelector('input[inputmode="decimal"]');
      if (stF && laF) { setzen(stF, erg.stueck); setzen(laF, erg.text); zielSetzen(laF); return; }
    }
    setzen(i, erg.text);
    o.danach?.(i, zielSetzen);
  };
  const ort = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  c.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    clearTimeout(timer);
    c.setPointerCapture?.(e.pointerId);
    akt = { punkte: [ort(e)] };
    malen();
  });
  c.addEventListener('pointermove', (e) => { if (!akt) return; akt.punkte.push(ort(e)); malen(); });
  const ende = () => {
    if (!akt) return;
    striche.push(akt); akt = null;
    clearTimeout(timer);
    timer = setTimeout(auswerten, SCHREIB_PAUSE);
  };
  c.addEventListener('pointerup', ende);
  c.addEventListener('pointercancel', ende);
  dlg.addEventListener('close', () => { clearTimeout(timer); striche = []; akt = null; zielSetzen(null); hinweis.textContent = 'Zahl hier schreiben'; hinweis.classList.remove('warn'); });
  // beim Öffnen: Feld leeren und das Startfeld markieren (das Fenster baut seine Felder erst kurz vorher)
  new MutationObserver(() => { if (dlg.open) setTimeout(() => { malen(); zielSetzen(null); zielHolen(); }, 60); }).observe(dlg, { attributes: true, attributeFilter: ['open'] });
  return { auswerten: (st) => { striche = st; return auswerten(); }, ziel: () => zielHolen() };
}
const schreibfelder = {
  mass: schreibfeldEinbauen($('dlgMass'), { wahl: '#massEingabe', rechnen: () => !$('massPlus').hidden }),
  abschnitte: schreibfeldEinbauen($('dlgAbschnitte'), {
    mal: '.zeile', start: () => [...document.querySelectorAll('#abschnittListe input.la')].pop(),
    // nach der Stückzahl ist die Länge derselben Zeile dran
    danach: (i, zielSetzen) => { if (i.inputMode === 'numeric') zielSetzen(i.closest('.zeile')?.querySelector('input.la')); },
  }),
  // v76: nach einem Maß ist das nächste Maß dran
  form: schreibfeldEinbauen($('dlgWinkel'), { start: () => [...$('winkelTabelle').querySelectorAll('input[data-art="mass"]:not(:disabled)')].find(i => !i.value), rechnen: (i) => i.dataset.art === 'mass', danach: (i, zielSetzen) => { if (i.dataset.art === 'mass' && i.isConnected) { const n = massDanach(i); if (n) { zielSetzen(n); winkel.leucht = { k: Number(n.dataset.k), art: 'laenge' }; winkelBild(); } } } }),
  kantliste: schreibfeldEinbauen($('dlgKantliste'), { unten: true }),
  messen: schreibfeldEinbauen($('dlgMessen'), { start: () => ($('messArtEichen').checked ? $('messLaenge') : $('messN')) }),
};

// ---------- Start ----------
(async function start() {
  let startOffen = false; // v67: der Entwurf vom letzten Mal hatte nicht gespeicherte Änderungen
  try {
    // v85 (Stefan, 01.01.2027): Kommt gleich ein anderes Blatt, bleibt die vorige Zeichnung verdeckt
    const q = new URLSearchParams(location.search), w = sessionStorage.getItem(WUNSCH) || q.get('zeichnung'), v = sessionStorage.getItem(VORLAGE) || q.get('vorlage');
    if (w || v || q.has('ordner') || sessionStorage.getItem(NEU)) decke(w ? 'Wird geöffnet' : v ? 'Der Plan wird geladen' : 'Neues Blatt');
    const e = await speicher.lesen('entwurf');
    if (e?.daten) { editor.laden(e.daten); $('skizzenName').value = e.name || ''; startOffen = e.offen === true; }
    const o = await speicher.lesen('ordner');
    if (o) ordnerAnzeigen(o);
    formWaehlen(await speicher.lesen('formTyp'));
    winkelArt = (await speicher.lesen('winkelArt')) === 'meter' ? 'meter' : 'grad';
    await profile.laden();
    await eigenstandard.laden();
  } catch { /* erster Start */ }
  try { await uebergabeAnnehmen(); } catch { /* Übergabe ist Zusatz, der Start geht weiter */ }
  knoepfeAktualisieren();
  try {
    await sp.anmeldungStarten();
  } catch (e) {
    toast('Anmeldung fehlgeschlagen: ' + e.message);
  }
  if (sessionStorage.getItem(WUNSCH) && sp.istEingerichtet() && !sp.angemeldet()) toast('Bitte oben rechts anmelden, dann öffnet sich die Zeichnung.');
  ungespeichert = startOffen && !editor.istLeer(); // Aufbau beim Start (Blattkopf, Übergabe) zählt nicht als Änderung
  await neuesAufmass().catch(() => {}); // v84
  Promise.allSettled([wunschOeffnen(), vorlageHolen()]).then(() => { decke(); hintergrundHochladen(); });
  zurueckTasteFangen();
  kontoAnzeigen();
  kopfAutomatisch();
  profile.abgleichen().catch(() => {});
  eigenstandard.abgleichen().catch(() => {});
  await warteschlangeAnzeigen();
  warteschlangeAbarbeiten(true); // beim Start bekommt jede wartende Datei einen Versuch
  if (!sp.istEingerichtet()) status('Testversion (ohne SharePoint)');
})();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').then(r => r.update().catch(() => {})).catch(() => {});
  // Der Service Worker hat im Hintergrund neuere Dateien geholt: Hinweis mit Knopf
  let versionGemeldet = false;
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.typ !== 'neueVersion' || versionGemeldet) return;
    versionGemeldet = true;
    toast('Neue Version der App geladen.', { text: 'Neu laden', aktion: async () => { await entwurfSofort(); location.reload(); } });
  });
  navigator.serviceWorker.ready.then(r => r.active?.postMessage({ typ: 'neuFrage', geladen: performance.timeOrigin })).catch(() => {});
}

// Schnittstelle für das spätere Dashboard
window.aufmassApp = { editor, vorlageOeffnen, schablone: (k) => SCHABLONEN[k][2](), v70: { schreibfelder, schreibLesen, minusTeilen, vorlageHolen, zumDashboard, autoSpeichern, zwischenTakt, vorherSichern, warteSetzen: (n) => { warteSchritte = n; }, einzeichnungSetzen, zuruecksetzen: () => { gehtZurueck = false; }, zustand: () => ({ einzeichnung, geoeffnet, ungespeichert, ordner }) }, v67: { autoSpeichern, bildAusBlob, pdfSeitenBilder, zustand: () => ({ ungespeichert, geoeffnet, autoGesperrt }) }, ordnerSetzen: ordnerAnzeigen, dateienErzeugen, keilDialog, pdfsNeuErzeugen, handAuswerten, druckschriftSetzen, test: { abschnittAnhaengen, laengeAus, massDialog }, druckWartenSetzen: (ms) => { DRUCK_WARTEN = ms; } };
