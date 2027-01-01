// VERALTET seit Fassung 84 (Stefan, 01.01.2027): Die App schreibt nur noch DXF. Die Datei wird nicht mehr geladen.
// DWG-Schreiber (AutoCAD 2000, AC1015) für fertige Details, ohne fremde Bibliothek, läuft offline auf dem Tablet.
// Grundlage ist eine leere Vorlage (Ebenen SCHNITT, KANTEN, ZUGABE, HILFSLINIE, MASSE, TEXT, Einheit mm),
// erzeugt mit ACadSharp 3.8.67 (MIT).
// Aus ihr kommen Kopf, Tabellen und Wörterbücher unverändert. Neu geschrieben werden nur die Zeichenelemente,
// die Objektliste und die Verweise im Dateikopf. Geprüft mit zwei fremden Programmen (LibreDWG und ACadSharp).

const VORLAGE = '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';
// Kennungen (Handles) in der Vorlage. Der Modellbereich verweist fest auf ERSTES und LETZTES Element.
const ERSTES = 0x4d, LETZTES = 0x4e, FREI = 0x4f, ENDE = 0x17bf, SCHRIFT = 0x2c;
export const EBENEN = { SCHNITT: 0x47, KANTEN: 0x48, ZUGABE: 0x49, HILFSLINIE: 0x4a, MASSE: 0x4b, TEXT: 0x4c };

function crc(bytes, start = 0xc0c1) {
  let c = start;
  for (const b of bytes) { c ^= b; for (let i = 0; i < 8; i++) c = c & 1 ? (c >> 1) ^ 0xa001 : c >> 1; }
  return c;
}

// Bitweise schreiben, höchstes Bit zuerst
class Bits {
  constructor() { this.b = []; this.n = 0; }
  bit(w) { if (this.n % 8 === 0) this.b.push(0); if (w) this.b[this.n >> 3] |= 128 >> (this.n % 8); this.n++; }
  bits(w, anzahl) { for (let i = anzahl - 1; i >= 0; i--) this.bit((w >> i) & 1); }
  rc(w) { this.bits(w & 255, 8); }
  rs(w) { this.rc(w); this.rc(w >> 8); }
  rl(w) { this.rs(w & 0xffff); this.rs(w >>> 16); }
  rd(w) { const d = new DataView(new ArrayBuffer(8)); d.setFloat64(0, w, true); for (let i = 0; i < 8; i++) this.rc(d.getUint8(i)); }
  bs(w) { if (w === 0) this.bits(2, 2); else if (w === 256) this.bits(3, 2); else if (w > 0 && w < 256) { this.bits(1, 2); this.rc(w); } else { this.bits(0, 2); this.rs(w); } }
  bl(w) { if (w === 0) this.bits(2, 2); else if (w > 0 && w < 256) { this.bits(1, 2); this.rc(w); } else { this.bits(0, 2); this.rl(w); } }
  bd(w) { if (w === 0) this.bits(2, 2); else if (w === 1) this.bits(1, 2); else { this.bits(0, 2); this.rd(w); } }
  dd(w) { this.bits(3, 2); this.rd(w); } // voller Wert statt Abweichung vom Vorgänger
  h(art, w) { const t = []; for (let x = w; x > 0; x = Math.floor(x / 256)) t.unshift(x & 255); this.bits(art, 4); this.bits(t.length, 4); t.forEach(b => this.rc(b)); }
}

const TYP = { text: 1, bogen: 17, linie: 19, zug: 77 };
function zeichen(text) { // Windows-1252; Grad als %%d, das versteht jedes CAD-Programm
  return [...String(text).replace(/°/g, '%%d')].map(z => { const c = z.codePointAt(0); return c < 256 ? c : 63; });
}

function objekt(el, kennung, vor, nach) {
  const teil = (groesse) => {
    const s = new Bits();
    s.bs(TYP[el.typ]);
    s.rl(groesse);
    s.h(0, kennung);
    s.bs(0); s.bit(0);        // keine Zusatzdaten, kein Vorschaubild
    s.bits(2, 2); s.bl(0);    // im Modellbereich, keine Rückverweise
    s.bit(0);                 // Vorgänger und Nachfolger stehen hinten
    s.bs(256); s.bd(1);       // Farbe und Linienart von der Ebene
    s.bits(0, 2); s.bits(0, 2); s.bs(0); s.rc(29);
    if (el.typ === 'linie') {
      const [a, b] = el.punkte;
      s.bit(1); s.rd(a[0]); s.dd(b[0]); s.rd(a[1]); s.dd(b[1]);
      s.bit(1); s.bit(1);
    } else if (el.typ === 'bogen') { // Winkel im Bogenmaß, gegen den Uhrzeigersinn
      s.bd(el.x); s.bd(el.y); s.bd(0); s.bd(el.r); s.bit(1); s.bit(1); s.bd(el.von); s.bd(el.bis);
    } else if (el.typ === 'zug') { // geschlossen, dritter Wert je Punkt = Ausbauchung (tan(Winkel/4))
      s.bs(512 + 16); s.bl(el.punkte.length); s.bl(el.punkte.length);
      el.punkte.forEach((p, i) => { if (i) { s.dd(p[0]); s.dd(p[1]); } else { s.rd(p[0]); s.rd(p[1]); } });
      el.punkte.forEach(p => s.bd(p[2] || 0));
    } else { // Text, mittig um (x, y); links: ab (x, y)
      const z = zeichen(el.text), w = el.winkel || 0, breit = el.links ? 0 : 0.42 * el.hoehe * [...String(el.text)].length, hoch = el.links ? 0 : el.hoehe / 2;
      s.rc(1 + (el.links ? 2 : 0) + 4 + 16 + 32 + (el.links ? 64 + 128 : 0));
      s.rd(el.x - breit * Math.cos(w) + hoch * Math.sin(w)); s.rd(el.y - breit * Math.sin(w) - hoch * Math.cos(w));
      if (!el.links) { s.dd(el.x); s.dd(el.y); }
      s.bit(1); s.bit(1);
      s.rd(w); s.rd(el.hoehe);
      s.bs(z.length); z.forEach(b => s.rc(b));
      if (!el.links) { s.bs(1); s.bs(2); }
    }
    const ende = s.n;
    s.h(3, 0); s.h(4, vor); s.h(4, nach); s.h(5, EBENEN[el.ebene] || EBENEN.TEXT);
    if (el.typ === 'text') s.h(5, SCHRIFT);
    return { b: s.b, ende };
  };
  const { b } = teil(teil(0).ende); // die Größe ist immer 32 Bit lang, der zweite Durchgang trägt sie ein
  const roh = [b.length & 255, b.length >> 8, ...b], c = crc(roh);
  return [...roh, c & 255, c >> 8];
}

// Objektliste der Vorlage lesen: Kennung -> Stelle in der Datei
function objektListe(d, ab) {
  const liste = new Map();
  let p = ab;
  for (;;) {
    const g = d[p] * 256 + d[p + 1];
    if (g <= 2) return liste;
    let q = p + 2, k = 0, o = 0;
    const zahl = (vorzeichen) => {
      let w = 0, f = 1;
      for (;;) {
        const b = d[q++];
        if (b & 128) { w += (b & 127) * f; f *= 128; } else if (vorzeichen) { w += (b & 63) * f; return b & 64 ? -w : w; } else return w + b * f;
      }
    };
    while (q < p + g) { k += zahl(false); o += zahl(true); liste.set(k, o); }
    p += g + 2;
  }
}

function listeSchreiben(eintraege) {
  const aus = [];
  let teil = [], k0 = 0, o0 = 0;
  const zahl = (w, vorzeichen) => {
    const neg = w < 0, t = [];
    w = Math.abs(w);
    while (w >= (vorzeichen ? 64 : 128)) { t.push(128 + w % 128); w = Math.floor(w / 128); }
    t.push(w + (neg ? 64 : 0));
    return t;
  };
  const ab = () => { const g = teil.length + 2, r = [g >> 8, g & 255, ...teil], c = crc(r); aus.push(...r, c >> 8, c & 255); teil = []; k0 = 0; o0 = 0; };
  for (const [k, o] of eintraege) {
    if (teil.length > 2000) ab();
    teil.push(...zahl(k - k0, false), ...zahl(o - o0, true));
    k0 = k; o0 = o;
  }
  if (teil.length) ab();
  ab();
  return aus;
}

/**
 * @param {Array} elemente in mm, y nach oben: {typ:'linie',punkte:[[x,y],[x,y]]}, {typ:'bogen',x,y,r,von,bis},
 *   {typ:'zug',punkte:[[x,y,ausbauchung]]}, {typ:'text',x,y,text,hoehe,winkel,links}; jedes mit ebene (EBENEN)
 * @returns {Uint8Array} Inhalt der DWG-Datei
 */
export function dwgSchreiben(elemente) {
  if (elemente.length < 2 || elemente.length > ENDE - FREI) throw new Error('DWG: Anzahl der Elemente nicht möglich');
  const zahlen = JSON.stringify(elemente, (k, w) => (typeof w === 'number' && !Number.isFinite(w) ? 'UNGUELTIG' : w));
  if (zahlen.includes('UNGUELTIG')) throw new Error('DWG: ungültige Zahl');
  const v = Uint8Array.from(atob(VORLAGE), z => z.charCodeAt(0)), sicht = new DataView(v.buffer);
  const eintrag = (nr) => { for (let i = 0; ; i++) if (v[0x19 + 9 * i] === nr) return 0x19 + 9 * i; };
  const wo = (nr) => sicht.getUint32(eintrag(nr) + 1, true), lang = (nr) => sicht.getUint32(eintrag(nr) + 5, true);
  const alt = objektListe(v, wo(2));
  const start = Math.min(...alt.values());
  const aus = [...v.subarray(0, start)], neu = [];
  for (const [k, o] of [...alt].sort((a, b) => a[1] - b[1])) {
    if (k === ERSTES || k === LETZTES) continue;
    neu.push([k, aus.length]);
    const g = v[o] + v[o + 1] * 256 + 4;
    for (let i = 0; i < g; i++) aus.push(v[o + i]);
  }
  const n = elemente.length, kennung = (i) => (i < 0 || i >= n ? 0 : i === 0 ? ERSTES : i === n - 1 ? LETZTES : FREI + i - 1);
  elemente.forEach((el, i) => { neu.push([kennung(i), aus.length]); for (const b of objekt(el, kennung(i), kennung(i - 1), kennung(i + 1))) aus.push(b); });
  const listeAb = aus.length;
  for (const b of listeSchreiben(neu.sort((a, b) => a[0] - b[0]))) aus.push(b);
  const orte = [[2, listeAb, aus.length - listeAb]];
  for (const nr of [3, 4]) { orte.push([nr, aus.length, lang(nr)]); for (const b of v.subarray(wo(nr), wo(nr) + lang(nr))) aus.push(b); }
  const erg = Uint8Array.from(aus), s = new DataView(erg.buffer);
  for (const [nr, ab, laenge] of orte) { s.setUint32(eintrag(nr) + 1, ab, true); s.setUint32(eintrag(nr) + 5, laenge, true); }
  s.setUint32(orte[1][1] + 4, neu.length, true); // Anzahl der Objekte
  const kopfEnde = 0x19 + 9 * sicht.getUint32(0x15, true);
  s.setUint16(kopfEnde, crc(erg.subarray(0, kopfEnde), 0) ^ sicht.getUint16(kopfEnde, true) ^ crc(v.subarray(0, kopfEnde), 0), true);
  return erg;
}
