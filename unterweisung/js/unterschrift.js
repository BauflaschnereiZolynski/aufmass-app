// Unterschriftenfeld: zeichnet mit Finger oder Stift und merkt sich die Striche als Punkte (0 bis 1),
// damit die Unterschrift im PDF als echte Linie (Vektor) erscheint.

export class Unterschrift {
  constructor(canvas) {
    this.c = canvas;
    this.k = canvas.getContext('2d');
    this.striche = [];
    this._aktiv = null;
    this.beiAenderung = () => {};
    const pos = (e) => {
      const r = this.c.getBoundingClientRect();
      return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
    };
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      this._aktiv = [pos(e)];
      this.striche.push(this._aktiv);
      this.zeichnen();
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this._aktiv) return;
      e.preventDefault();
      for (const ev of (e.getCoalescedEvents ? e.getCoalescedEvents() : [e])) this._aktiv.push(pos(ev));
      this.zeichnen();
    });
    const ende = () => { if (this._aktiv) { this._aktiv = null; this.beiAenderung(); } };
    canvas.addEventListener('pointerup', ende);
    canvas.addEventListener('pointercancel', ende);
    new ResizeObserver(() => this.anpassen()).observe(canvas);
    this.anpassen();
  }

  anpassen() {
    const r = this.c.getBoundingClientRect();
    const f = window.devicePixelRatio || 1;
    this.c.width = Math.max(1, Math.round(r.width * f));
    this.c.height = Math.max(1, Math.round(r.height * f));
    this.zeichnen();
  }

  leeren() { this.striche = []; this.zeichnen(); this.beiAenderung(); }

  /** Genug gezeichnet, um als Unterschrift zu gelten (nicht nur ein Punkt) */
  gueltig() {
    let laenge = 0;
    for (const s of this.striche) for (let i = 1; i < s.length; i++) laenge += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
    return laenge > 0.25;
  }

  /** Seitenverhältnis Breite/Höhe des Feldes, damit das PDF nicht verzerrt */
  verhaeltnis() { const r = this.c.getBoundingClientRect(); return r.height ? r.width / r.height : 3; }

  daten() { return { striche: this.striche.map(s => s.map(p => [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000])), verhaeltnis: this.verhaeltnis() }; }

  zeichnen() {
    const { k, c } = this;
    k.clearRect(0, 0, c.width, c.height);
    k.strokeStyle = '#c9ced6'; k.lineWidth = 1 * (window.devicePixelRatio || 1);
    k.beginPath(); k.moveTo(c.width * 0.05, c.height * 0.8); k.lineTo(c.width * 0.95, c.height * 0.8); k.stroke();
    unterschriftZeichnen(k, this.daten(), 0, 0, c.width, c.height, '#14213d', 2.4 * (window.devicePixelRatio || 1));
  }
}

/** Unterschrift in ein Rechteck zeichnen (Bildschirm oder PDF-Kontext) */
export function unterschriftZeichnen(k, daten, x, y, w, h, farbe = '#14213d', staerke = 4) {
  if (!daten?.striche?.length) return;
  k.save();
  k.strokeStyle = farbe; k.lineWidth = staerke; k.lineCap = 'round'; k.lineJoin = 'round';
  for (const s of daten.striche) {
    k.beginPath();
    s.forEach(([px, py], i) => (i ? k.lineTo : k.moveTo).call(k, x + px * w, y + py * h));
    if (s.length === 1) k.lineTo(x + s[0][0] * w + 0.5, y + s[0][1] * h);
    k.stroke();
  }
  k.restore();
}
