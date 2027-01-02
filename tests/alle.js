// Tests der Aufmaß-App. Start: node tests/alle.js (im Ordner aufmass_app).
// Braucht Node und Playwright (npm i playwright; npx playwright install chromium).
// Die Tests starten einen eigenen kleinen Webserver, öffnen die App im unsichtbaren Browser
// und prüfen die wichtigsten Abläufe. Es wird nichts nach SharePoint geschrieben.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const WURZEL = path.join(__dirname, '..');
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let cssZusatz = ''; // für den Test "neue Version": der Server liefert dann eine geänderte Datei

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const datei = path.join(WURZEL, p);
  if (!datei.startsWith(WURZEL) || !fs.existsSync(datei) || fs.statSync(datei).isDirectory()) { res.writeHead(404); res.end(); return; }
  let inhalt = fs.readFileSync(datei);
  if (p === '/css/app.css' && cssZusatz) inhalt = Buffer.concat([inhalt, Buffer.from(cssZusatz)]);
  res.writeHead(200, { 'Content-Type': TYP[path.extname(datei)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  res.end(inhalt);
});

// Ziffern als Strichfolgen im Einheitsfeld (Breite 0.6, Höhe 1), y nach unten
const arc = (cx, cy, rx, ry, a0, a1, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
const Z = {
  '1': [[[0.12, 0.25], [0.35, 0.0], [0.35, 1.0]]],
  '2': [[...arc(0.3, 0.28, 0.26, 0.26, 200, 370, 10), [0.02, 1.0], [0.6, 1.0]]],
  '3': [[...arc(0.3, 0.25, 0.25, 0.24, 200, 450, 12), ...arc(0.3, 0.74, 0.28, 0.26, -90, 160, 12)]],
  '5': [[[0.55, 0.0], [0.08, 0.0], [0.05, 0.45], ...arc(0.3, 0.7, 0.28, 0.29, -120, 150, 12)]],
};

// Echte Handschrift vom Tablet (v75): langes Komma, weit geschwungene 2, 5 in einem Zug
const HAND = {
  '2,2': [[[5,26],[4,26],[4,24],[2,24],[2,23],[2,23],[2,23],[2,23],[2,22],[2,22],[3,22],[4,20],[6,20],[7,19],[10,17],[13,15],[17,13],[22,12],[28,10],[36,8],[43,7],[51,6],[59,4],[66,4],[72,3],[78,3],[83,3],[88,2],[92,2],[94,2],[96,4],[97,5],[97,6],[97,8],[95,11],[91,15],[87,20],[82,25],[77,31],[71,37],[65,43],[58,50],[51,57],[43,65],[35,73],[27,81],[20,89],[14,95],[9,101],[5,107],[2,112],[0,116],[0,120],[0,124],[0,127],[3,130],[5,133],[8,135],[12,137],[16,138],[20,139],[25,139],[31,138],[36,136],[43,134],[50,131],[56,127],[63,123],[70,118],[77,112],[83,107],[90,101],[96,95],[101,90],[106,84]],[[148,72],[148,72],[148,72],[147,71],[146,71],[146,71],[145,71],[144,71],[143,71],[142,71],[140,73],[138,76],[135,80],[132,85],[130,91],[127,99],[124,108],[122,116],[120,125],[119,133],[119,139],[119,145],[119,149],[120,152]],[[157,11],[156,11],[156,11],[155,11],[155,12],[155,12],[154,12],[154,12],[154,12],[154,12],[154,12],[154,12],[154,12],[156,11],[157,11],[159,10],[161,10],[164,8],[168,8],[173,7],[178,6],[183,5],[189,4],[201,1],[207,1],[212,0],[217,0],[221,0],[223,0],[225,1],[227,2],[227,4],[227,6],[227,8],[225,12],[222,18],[218,24],[214,31],[208,38],[202,46],[196,54],[189,63],[184,72],[178,81],[174,89],[171,97],[169,103],[169,110],[169,115],[170,119],[171,123],[174,126],[178,128],[182,130],[187,130],[193,130],[199,130],[206,128],[213,126],[221,122],[229,118],[238,113],[247,108],[256,101],[265,93],[274,85],[282,75],[291,66]]],
  '3,2': [[[8,10],[7,7],[6,6],[5,5],[5,5],[4,4],[4,4],[4,3],[4,3],[4,3],[4,3],[4,3],[4,3],[4,2],[4,2],[3,2],[3,2],[3,2],[3,2],[3,2],[3,2],[3,2],[3,2],[4,2],[7,3],[11,4],[16,7],[22,8],[27,9],[29,10],[30,11],[28,13],[23,17],[18,22],[15,28],[14,34],[18,42],[26,50],[34,58],[43,64],[47,68],[46,70],[41,71],[32,71],[22,70],[14,70],[8,71],[3,66],[0,62]],[[63,60],[61,61],[60,62],[58,64],[56,66],[55,68],[55,70],[54,72],[54,75],[54,77],[54,78],[54,80],[55,81],[56,82],[57,82],[59,83]],[[71,9],[71,7],[72,7],[74,6],[76,5],[77,4],[78,3],[79,2],[80,2],[81,1],[81,1],[81,1],[81,1],[81,1],[80,1],[78,0],[77,0],[76,0],[75,0],[74,0],[74,0],[73,0],[73,0],[73,0],[72,0],[72,1],[72,1],[73,2],[77,4],[85,6],[95,8],[104,11],[109,14],[111,18],[108,25],[102,34],[93,45],[86,56],[84,65],[86,72],[92,76],[100,78],[110,76],[121,69],[133,57],[145,40]]],
  '15': [[[1,119],[0,119],[0,121],[0,123],[2,125],[6,127],[12,128],[18,128],[25,128],[33,127],[41,124],[50,120],[59,115],[69,109],[78,101],[88,93],[97,85],[105,76],[114,68],[121,60],[129,52],[135,45],[142,37],[147,30],[152,24],[156,19],[159,15],[161,12],[163,9],[164,7],[164,6],[165,6],[165,6],[164,7],[162,9],[160,12],[158,15],[154,20],[150,26],[146,33],[142,40],[137,48],[133,55],[128,62],[125,69],[122,76],[120,82],[118,87],[118,92],[118,97],[118,101],[120,105],[122,106],[125,107]],[[229,1],[222,1],[214,0],[208,0],[202,0],[196,0],[190,0],[184,0],[178,1],[172,1],[169,1],[167,4],[171,11],[181,22],[196,34],[214,44],[230,52],[240,58],[242,63],[241,69],[237,78],[233,87],[231,94],[232,100],[237,104],[246,108],[258,113],[270,118],[280,125],[288,133],[294,144],[295,155],[293,167],[283,181],[265,195],[241,209],[215,218],[190,220],[163,212],[134,192],[114,174]]],
  '5': [[[20,73],[20,70],[22,67],[24,63],[26,60],[29,58],[32,56],[35,54],[38,53],[40,52],[43,52],[46,52],[48,53],[50,55],[53,58],[54,61],[56,65],[58,69],[58,74],[60,80],[60,86],[61,92],[61,98],[61,104],[62,111],[62,116],[62,122],[62,127],[64,131],[64,135],[66,138],[68,141],[70,143],[72,145],[75,146],[78,147],[81,148],[84,148],[87,149],[90,150],[93,150],[96,150],[99,151],[101,152],[103,154],[103,155],[104,158],[104,160],[104,164],[104,167],[101,171],[99,176],[96,181],[93,186],[88,191],[83,197],[78,202],[73,206],[67,211],[61,215],[55,218],[49,220],[43,222],[38,222],[33,222],[29,222],[24,218],[19,213],[14,206],[9,198],[5,189]],[[0,43],[0,43],[3,43],[6,44],[12,45],[19,45],[27,45],[37,45],[47,43],[57,42],[69,40],[80,39],[93,37],[105,35],[118,32],[132,28],[145,25],[158,20],[170,15],[181,10],[191,5],[200,0]]],
  '10': [[[2,122],[1,126],[0,129],[0,133],[0,136],[2,140],[3,142],[6,144],[9,145],[13,145],[17,146],[22,146],[27,144],[33,142],[38,138],[44,134],[50,129],[57,123],[64,116],[71,108],[78,99],[84,90],[91,81],[97,72],[103,64],[108,55],[114,48],[118,41],[122,35],[125,30],[127,27],[129,24],[130,23],[131,22],[131,22],[132,23],[132,24],[132,26],[132,30],[132,34],[131,40],[131,46],[130,54],[129,61],[128,70],[127,78],[126,87],[126,95],[125,103],[124,111],[124,119],[124,126],[124,133],[125,139],[127,144],[128,149],[130,153],[132,156],[134,159],[137,161],[139,161],[141,161]],[[179,72],[179,69],[179,64],[179,58],[179,54],[179,50],[179,46],[179,43],[179,41],[179,40],[179,40],[178,40],[178,40],[177,42],[176,44],[175,48],[174,52],[173,58],[171,65],[170,72],[170,80],[168,88],[168,97],[168,105],[167,112],[167,119],[168,125],[169,130],[171,134],[174,138],[177,140],[180,142],[184,144],[188,144],[192,144],[197,142],[201,140],[206,137],[210,134],[215,129],[219,125],[223,119],[226,114],[229,107],[231,99],[233,92],[235,83],[235,75],[236,67],[236,59],[236,51],[235,43],[233,35],[231,28],[229,22],[226,16],[223,11],[220,6],[216,3],[212,1],[208,0],[204,0],[200,0],[197,3],[193,6],[189,10],[185,16],[180,22],[175,28],[169,34]]],
  '8': [[[63,35],[54,32],[45,32],[40,40],[36,52],[34,66],[34,83],[38,102],[46,123],[57,144],[69,162],[80,177],[89,190],[95,201],[98,210],[98,219],[96,227],[90,234],[83,241],[75,245],[65,248],[53,250],[40,250],[29,246],[18,242],[9,236],[3,230],[0,222],[0,213],[3,202],[9,190],[19,178],[31,166],[43,155],[56,144],[68,133],[78,122],[86,110],[92,98],[96,86],[98,74],[99,62],[98,48],[92,29],[80,9],[73,0]]],
};

// wartet, bis nichts mehr in der Warteschlange steht
const schlangeLeer = async (q) => { for (let i = 0; i < 150; i++) { if (!await q.evaluate(async () => (await (await import('./js/speicher.js')).warteschlange()).length)) return; await q.waitForTimeout(100); } throw new Error('Warteschlange wird nicht leer'); };
// nachgebautes SharePoint: Dateien liegen im Speicher des Browsers
const SP_ATTRAPPE = `const L=()=>JSON.parse(localStorage.getItem('sp')||'{}'),S=(x)=>localStorage.setItem('sp',JSON.stringify(x));
  export const istEingerichtet=()=>true,angemeldet=()=>({username:'test',name:'Test'}),anmeldungStarten=async()=>{},anmelden=async()=>{},abmelden=async()=>{},ohneUmleitung=async()=>true;
  export const ordnerPerPfad=async(p)=>({id:p}),ordnerSicherstellen=async(p)=>({id:p}),unterordnerHolen=async(e,n)=>({id:e+'/'+n}),unterordnerSicherstellen=async(e,n)=>({id:e+'/'+n}),unterordner=async()=>[];
  export const dateienImOrdner=async(o,e)=>Object.keys(L()).filter(x=>x.startsWith(o+'/')&&!x.slice(o.length+1).includes('/')&&x.endsWith(e)).map(x=>({id:x,name:x.slice(o.length+1)}));
  export async function hochladen(o,n,b,lw,ersetzen){await new Promise(r=>setTimeout(r,window.__langsam||5));const d=L();let w=n,i=0;while(!ersetzen&&d[o+'/'+w])w=n.replace(/(\\.[^.]+)$/,' '+(++i)+'$1');d[o+'/'+w]=/aufmass$/.test(n)?JSON.parse(await b.text()).daten.elemente.length:'x';S(d);return {id:o+'/'+w,name:w};}
  export async function umbenennen(id,n){const d=L(),z=id.replace(/[^/]+$/,n);if(d[z])throw new Error('SharePoint meldet 409');d[z]=d[id];delete d[id];S(d);}
  export const fern={text:null},textLesen=async()=>fern.text?{text:fern.text,eTag:'1'}:null,textSchreiben=async(p,t)=>{fern.text=t;},versionen=async()=>[],versionText=async()=>'',dateiText=async()=>'',dateiBlob=async()=>new Blob(),quickXorHash=async()=>'',dateiVorhanden=async()=>null;`;

const ergebnisse = [];
let testNr = 0;
const testAnzahl = fs.readFileSync(__filename, 'utf8').split('\n').filter(z => z.startsWith('  await test(')).length;
async function test(name, fn) {
  if (process.env.NUR && !name.includes(process.env.NUR)) return; // einzelne Tests: NUR="Grundriss" node tests/alle.js
  const [teil, von] = (process.env.TEIL || '1/1').split('/').map(Number); // in Teilen nebeneinander: TEIL=1/3, 2/3, 3/3
  if (Math.floor(testNr++ * von / testAnzahl) !== teil - 1) return;
  try { await fn(); ergebnisse.push([true, name]); console.log('  ok     ', name); }
  catch (e) { ergebnisse.push([false, name]); console.log('  FEHLER ', name, '\n          ', String(e.message || e).split('\n')[0]); }
}
function gleich(ist, soll, was = '') {
  if (JSON.stringify(ist) !== JSON.stringify(soll)) throw new Error(`${was} erwartet ${JSON.stringify(soll)}, ist ${JSON.stringify(ist)}`);
}
function wahr(w, was) { if (!w) throw new Error(was); }
const nahe = (a, b, tol = 0.01) => Math.abs(a - b) <= tol;

(async () => {
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const basis = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const kontext = await browser.newContext({ viewport: { width: 1280, height: 858 }, acceptDownloads: true });
  const p = await kontext.newPage();
  const fehler = [];
  p.on('pageerror', e => fehler.push(String(e)));
  p.on('console', m => { if (process.env.NUR && /^DBG/.test(m.text())) console.log(m.text()); if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) fehler.push(m.text()); });
  await p.goto(basis);
  await p.waitForFunction(() => window.aufmassApp);
  await p.waitForTimeout(600);
  // Die bisherigen Tests prüfen die stehenbleibende Handschrift; das Ersetzen hat eigene Tests
  await p.evaluate(() => window.aufmassApp.druckschriftSetzen(false));

  const ed = (fn, arg) => p.evaluate(fn, arg);
  // v85: Vorlagen kommen aus dem Dashboard, Kantschablonen auf Zuruf
  const vorlage = (k) => ed((k) => { const a = window.aufmassApp; if (['attika', 'dach', 'fassade'].includes(k)) a.vorlageOeffnen(k); else a.schablone(k); }, k);
  const leeren = async () => { await ed(() => { const e = window.aufmassApp.editor; e.leeren(); e.einpassen(); }); await p.keyboard.press('Escape'); };
  const feld = async () => p.locator('#blatt').boundingBox();
  const S = async (x, y) => { const bx = await feld(); const v = await ed(() => window.aufmassApp.editor.view); return [bx.x + v.ox + x * v.s, bx.y + v.oy + y * v.s]; };
  const strich = async (pts, schritte = 2) => {
    await p.mouse.move(...await S(...pts[0])); await p.mouse.down();
    for (const q of pts.slice(1)) await p.mouse.move(...await S(...q), { steps: schritte });
    await p.mouse.up();
  };
  const zuschnitt = (i = 0) => ed(async (i) => { const m = await import('./js/zuschnitt.js'); const e = window.aufmassApp.editor; return m.zuschnitt(e.elemente[i], e.elemente); }, i);
  const schreibe = async (text, x0, y0, h) => {
    let x = x0;
    for (const ch of text) {
      if (ch === ',') { await strich([[x - h * 0.1, y0 + h * 0.95], [x - h * 0.15, y0 + h * 1.1]]); x += h * 0.2; continue; }
      for (const st of Z[ch]) await strich(st.map(([u, w]) => [x + u * h, y0 + w * h]));
      x += h * 0.8;
    }
  };

  console.log('Aufmaß-App Tests');

  await test('Start ohne Fehler, Testversion ohne SharePoint', async () => {
    gleich(fehler, [], 'Fehler in der Konsole:');
    wahr(await p.isVisible('#blatt'), 'Blatt fehlt');
  });

  await test('Zuschnitt: Summe der Schenkel in cm, ohne Abzug und ohne Rundung', async () => {
    await leeren();
    await ed(() => {
      const e = window.aufmassApp.editor;
      e.einfuegen([{ typ: 'linienzug', punkte: [[0, 0], [0, 900], [1200, 900], [1200, 0]], farbe: '#111111', breite: 8 }]);
      e.schenkelMassSetzen(e.elemente[0], 0, 15);
      e.schenkelMassSetzen(e.elemente[0], 1, 33.5);
    });
    gleich((await zuschnitt()).fehlend, 1, 'fehlende Maße vor dem letzten Maß');
    await ed(() => { const e = window.aufmassApp.editor; e.schenkelMassSetzen(e.elemente[0], 2, 2.25); });
    const z = await zuschnitt();
    wahr(nahe(z.summe, 50.75), `Z erwartet 50,75, ist ${JSON.stringify(z)}`);
  });

  await test('Maßeingabe streng: "15-20" und Text werden abgelehnt', async () => {
    const r = await ed(async () => { const m = await import('./js/zuschnitt.js'); return [m.zahlAus('15-20', true), m.zahlAus('abc', true), m.zahlAus('2,5', true), m.zahlAus('15', true)]; });
    gleich(r, [null, null, 2.5, 15]);
  });

  await test('Handschrift: 15, 33,5 und 2 werden als Maß an den Schenkel gesetzt', async () => {
    await leeren();
    await ed(() => window.aufmassApp.editor.einfuegen([{ typ: 'linienzug', punkte: [[0, 0], [0, 900], [1200, 900], [1200, 0]], farbe: '#111111', breite: 8 }]));
    await p.keyboard.press('Escape'); await p.click('[data-wz=stift]');
    const el = await ed(() => window.aufmassApp.editor.elemente[0].punkte);
    const h = 110, faelle = [['15', 0], ['33,5', 1], ['2', 2]];
    for (const [t, i] of faelle) {
      const a = el[i], c = el[i + 1], m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
      const [x0, y0] = i === 0 ? [m[0] - 60 - h * 0.8 * t.length, m[1] - h / 2] : i === 1 ? [m[0] - h * t.length * 0.4, m[1] + 50] : [m[0] + 60, m[1] - h / 2];
      await schreibe(t, x0, y0, h);
      await p.waitForTimeout(1500);
    }
    const masse = await ed(() => window.aufmassApp.editor.elemente[0].masse);
    gleich([0, 1, 2].map(i => masse[i]), [15, 33.5, 2], 'Maße');
  });

  await test('Handschrift gedreht: "15" von unten nach oben neben senkrechtem Schenkel', async () => {
    await leeren();
    await ed(() => window.aufmassApp.editor.einfuegen([{ typ: 'linienzug', punkte: [[0, 0], [0, 900], [1200, 900]], farbe: '#111111', breite: 8 }]));
    await p.keyboard.press('Escape'); await p.click('[data-wz=stift]');
    const el = await ed(() => window.aufmassApp.editor.elemente[0].punkte);
    const h = 110, x0 = el[0][0] - 200, y0 = (el[0][1] + el[1][1]) / 2 + 90;
    let lx = 0;
    for (const ch of '15') {
      for (const st of Z[ch]) await strich(st.map(([u, w]) => [x0 + w * h, y0 - (lx + u * h)]));
      lx += h * 0.8;
    }
    await p.waitForTimeout(1500);
    gleich(await ed(() => window.aufmassApp.editor.elemente[0].masse?.[0]), 15, 'Maß am senkrechten Schenkel');
  });

  await test('Stift-Tipp wählt den Schenkel: er leuchtet, die nächste Zahl geht dorthin, dann Leuchten aus', async () => {
    await leeren();
    await ed(() => window.aufmassApp.editor.einfuegen([{ typ: 'linienzug', punkte: [[0, 0], [0, 900], [1200, 900], [1200, 0]], farbe: '#111111', breite: 8 }]));
    await p.keyboard.press('Escape'); await p.click('[data-wz=stift]');
    const el = await ed(() => window.aufmassApp.editor.elemente[0].punkte);
    const m = [(el[0][0] + el[1][0]) / 2, (el[0][1] + el[1][1]) / 2];
    await p.mouse.click(...await S(...m));
    await p.waitForTimeout(200);
    wahr(!(await p.isVisible('#dlgMass[open]')), 'Fenster darf beim ersten Tipp nicht aufgehen');
    gleich(await ed(() => window.aufmassApp.editor._mark?.i), 0, 'leuchtender Schenkel');
    gleich(await ed(() => window.aufmassApp.editor.elemente.length), 1, 'kein Punkt gezeichnet');
    // Zahl weit weg vom gewählten Schenkel schreiben (rechts neben dem rechten Schenkel)
    await schreibe('15', el[3][0] + 150, el[3][1] + 300, 110);
    await p.waitForTimeout(1500);
    gleich(await ed(() => window.aufmassApp.editor.elemente[0].masse), { 0: 15 }, 'Zahl am gewählten Schenkel');
    gleich(await ed(() => window.aufmassApp.editor._mark), null, 'Leuchten aus nach der Zahl');
    // anderer Schenkel: Leuchten wechselt
    const m2 = [(el[1][0] + el[2][0]) / 2, el[1][1]];
    await p.mouse.click(...await S(...m)); await p.mouse.click(...await S(...m2));
    gleich(await ed(() => window.aufmassApp.editor._mark?.i), 1, 'Leuchten wechselt zum neuen Schenkel');
  });

  await test('Zweiter Tipp auf den leuchtenden Schenkel: Maßfenster, Pfeile wechseln den Schenkel', async () => {
    await leeren();
    await ed(() => window.aufmassApp.editor.einfuegen([{ typ: 'linienzug', punkte: [[0, 0], [0, 900], [1200, 900], [1200, 0]], farbe: '#111111', breite: 8 }]));
    await p.keyboard.press('Escape'); await p.click('[data-wz=stift]');
    const el = await ed(() => window.aufmassApp.editor.elemente[0].punkte);
    const m = [(el[0][0] + el[1][0]) / 2, (el[0][1] + el[1][1]) / 2];
    await p.mouse.click(...await S(...m)); await p.waitForTimeout(150); await p.mouse.click(...await S(...m));
    await p.waitForSelector('#dlgMass[open]');
    wahr((await p.textContent('#massWo')).startsWith('Schenkel 1 von 3'), 'Anzeige: ' + await p.textContent('#massWo'));
    gleich(await ed(() => window.aufmassApp.editor._mark?.i), 0, 'leuchtender Schenkel');
    await p.fill('#massEingabe', '1,8'); await p.click('#massVor');
    gleich(await ed(() => window.aufmassApp.editor.elemente[0].masse?.[0]), 1.8, 'Maß nach Pfeil');
    wahr((await p.textContent('#massWo')).startsWith('Schenkel 2 von 3'), 'Anzeige nach Pfeil: ' + await p.textContent('#massWo'));
    gleich(await ed(() => window.aufmassApp.editor._mark?.i), 1, 'leuchtender Schenkel nach Pfeil');
    await p.fill('#massEingabe', '20'); await p.click('#massOk');
    gleich(await ed(() => window.aufmassApp.editor.elemente[0].masse), { 0: 1.8, 1: 20 }, 'Maße');
    gleich(await ed(() => window.aufmassApp.editor._mark), null, 'Leuchten aus nach dem Schließen');
    gleich(await ed(() => window.aufmassApp.editor.elemente.length), 1, 'kein Punkt gezeichnet');
  });

  await test('Handschrift: kräftiges Komma wird erkannt, waagrecht Geschriebenes nie gedreht gelesen', async () => {
    await leeren();
    await ed(() => window.aufmassApp.editor.einfuegen([{ typ: 'linienzug', punkte: [[0, 0], [0, 900], [1200, 900]], farbe: '#111111', breite: 8 }]));
    await p.keyboard.press('Escape'); await p.click('[data-wz=stift]');
    const el = await ed(() => window.aufmassApp.editor.elemente[0].punkte);
    const h = 110, x0 = el[0][0] - 260, y0 = (el[0][1] + el[1][1]) / 2 - h / 2;
    for (const st of Z['2']) await strich(st.map(([u, w]) => [x0 + u * h, y0 + w * h]));
    await strich([[x0 + h * 0.82, y0 + h * 0.72], [x0 + h * 0.78, y0 + h * 1.1]]); // Komma mit 38 % der Zifferhöhe
    for (const st of Z['5']) await strich(st.map(([u, w]) => [x0 + h + u * h, y0 + w * h]));
    await p.waitForTimeout(1500);
    gleich(await ed(() => window.aufmassApp.editor.elemente[0].masse?.[0]), 2.5, 'Maß am senkrechten Schenkel');
  });

  await test('Länge: Zahl mit m oder Wellenlinie wird Länge in Metern, nicht Schenkelmaß', async () => {
    await leeren();
    await ed(() => window.aufmassApp.editor.einfuegen([{ typ: 'linienzug', punkte: [[0, 0], [0, 900], [1200, 900]], farbe: '#111111', breite: 8 }]));
    await p.keyboard.press('Escape'); await p.click('[data-wz=stift]');
    const el = await ed(() => window.aufmassApp.editor.elemente[0].punkte);
    const h = 110, x0 = el[2][0] + 150, y0 = el[0][1] + 300;
    const welle = (x, y, b, a) => Array.from({ length: 25 }, (_, i) => [x + b * i / 24, y - a * Math.sin(i / 24 * 4 * Math.PI)]);
    await schreibe('15', x0, y0, h);
    await strich(welle(x0 + h * 1.75, y0 + h * 0.8, h * 0.8, h * 0.14), 1);
    await p.waitForTimeout(1500);
    gleich(await ed(() => { const e = window.aufmassApp.editor.elemente[0]; return [e.laenge, e.masse || {}]; }), [15, {}], 'Länge mit Wellenlinie');
    // Wellenlinie erst nach einer Pause: die schon übernommene Zahl wandert vom Schenkel zur Länge
    await ed(() => window.aufmassApp.editor.bauteilAngabeSetzen(window.aufmassApp.editor.elemente[0], { laenge: null }));
    const y1 = el[2][1] - 170, x1 = el[2][0] - 400; // v76: direkt über dem unteren Schenkel
    await schreibe('3', x1, y1, h);
    await p.waitForTimeout(1500);
    wahr(await ed(() => Object.values(window.aufmassApp.editor.elemente[0].masse || {}).includes(3)), '3 zuerst als Schenkelmaß');
    await strich(welle(x1 + h * 0.9, y1 + h * 0.8, h * 0.8, h * 0.14), 1);
    await p.waitForTimeout(1500);
    gleich(await ed(() => { const e = window.aufmassApp.editor.elemente[0]; return [e.laenge, e.masse || {}]; }), [3, {}], 'Länge nach Pause');
    // L steht neben Z und lässt sich antippen
    await ed(() => { const e = window.aufmassApp.editor; e.schenkelMassSetzen(e.elemente[0], 0, 10); e.schenkelMassSetzen(e.elemente[0], 1, 12); });
    await p.waitForTimeout(200);
    const l = await ed(() => { const q = window.aufmassApp.editor._lLabels[0]; return q && [(q.minX + q.maxX) / 2, (q.minY + q.maxY) / 2]; });
    wahr(l, 'L-Beschriftung fehlt');
    await p.mouse.click(...await S(...l));
    await p.waitForSelector('#dlgMass[open]');
    gleich(await p.textContent('#massTitel'), 'Länge des Teils', 'Fenstertitel');
    await p.fill('#massEingabe', '4,5'); await p.click('#massOk');
    gleich(await ed(() => window.aufmassApp.editor.elemente[0].laenge), 4.5, 'Länge getippt');
    wahr(nahe((await zuschnitt()).summe, 22), 'Z ohne Länge');
  });

  await test('Radierer: Reiben trennt einen Freihandstrich, Tippen löscht ihn ganz', async () => {
    await leeren();
    await p.click('[data-wz=stift]');
    await strich(Array.from({ length: 16 }, (_, i) => [600 + i * 20, 800]), 1);
    await p.waitForTimeout(900);
    gleich(await ed(() => window.aufmassApp.editor.elemente.length), 1, 'Striche vorher');
    await p.click('[data-wz=radierer]');
    await strich([[750, 740], [750, 770], [750, 800], [750, 830], [750, 860]], 2);
    const teile = await ed(() => window.aufmassApp.editor.elemente.map(e => [e.punkte[0][0], e.punkte.at(-1)[0]]));
    gleich(teile.length, 2, 'Stücke nach dem Reiben');
    wahr(teile[0][1] < 750 && teile[1][0] > 750, 'Lücke liegt nicht an der Radierstelle: ' + JSON.stringify(teile));
    await p.mouse.click(...await S(640, 800));
    gleich(await ed(() => window.aufmassApp.editor.elemente.length), 1, 'Stücke nach dem Tippen');
    await p.click('#btnZurueck'); await p.click('#btnZurueck');
    gleich(await ed(() => window.aufmassApp.editor.elemente.length), 1, 'ganzer Strich nach zweimal Zurück');
    await p.click('[data-wz=stift]');
  });

  await test('Unterordner "04 Aufmaß": Name der Baustelle gilt für Anzeige und Bezeichnung', async () => {
    await ed(() => window.aufmassApp.ordnerSetzen({ id: 'x', name: '04 Aufmaß', pfad: '04_Baustellen/Laufende Projekte/Schoch Bv. Holder/04 Aufmaß' }));
    gleich(await p.textContent('#ordnerName'), 'Schoch Bv. Holder / 04 Aufmaß', 'Anzeige');
    await p.fill('#skizzenName', '');
    await p.click('#btnSpeichern');
    gleich(await p.inputValue('#spBezeichnung'), 'Schoch Bv. Holder', 'Bezeichnung');
    await p.click('#spAbbrechen');
    await ed(() => window.aufmassApp.ordnerSetzen(null));
  });

  await test('Zurück nimmt bei einer Zahl aus zwei Strichen erst den letzten Strich', async () => {
    await leeren();
    await ed(() => window.aufmassApp.editor.einfuegen([{ typ: 'linienzug', punkte: [[0, 0], [0, 900], [1200, 900]], farbe: '#111111', breite: 8 }]));
    await p.keyboard.press('Escape'); await p.click('[data-wz=stift]');
    const el = await ed(() => window.aufmassApp.editor.elemente[0].punkte);
    await schreibe('15', el[0][0] - 300, 400, 110);
    await p.waitForTimeout(1500);
    const vorher = await ed(() => window.aufmassApp.editor.elemente.length);
    await p.click('#btnZurueck');
    const danach = await ed(() => window.aufmassApp.editor.elemente.length);
    gleich(danach, vorher - 1, 'Elemente nach Zurück');
  });

  await test('Korrekturstift: gerader Strich wird Linie, Rundung wird Bogen', async () => {
    await leeren();
    await p.click('[data-wz=korrektur]');
    const gerade = Array.from({ length: 21 }, (_, i) => [300 + i * 40, 500 + Math.sin(i) * 6]);
    await strich(gerade, 1);
    await p.waitForTimeout(200);
    const e1 = await ed(() => window.aufmassApp.editor.elemente.at(-1));
    wahr(['linie', 'linienzug'].includes(e1.typ) && (e1.punkte ? e1.punkte.length === 2 : true), 'kein gerader Strich: ' + e1.typ);
    // Schenkel, Viertelbogen (Radius 300), Schenkel
    const pts = [];
    for (let i = 0; i <= 15; i++) pts.push([1300, 1500 - i * 30]);
    for (let i = 1; i <= 20; i++) { const a = Math.PI - (i / 20) * Math.PI / 2; pts.push([1600 + 300 * Math.cos(a), 1050 - 300 * Math.sin(a)]); }
    for (let i = 1; i <= 15; i++) pts.push([1600 + i * 30, 750]);
    await strich(pts, 1);
    await p.waitForTimeout(200);
    const e2 = await ed(() => window.aufmassApp.editor.elemente.at(-1));
    wahr(e2.typ === 'linienzug' && Array.isArray(e2.rund) && e2.rund.length === 1, 'Rundung nicht erkannt: ' + JSON.stringify({ typ: e2.typ, rund: e2.rund }));
  });

  await test('Freihand: großer Strich ist bemaßbares Bauteil', async () => {
    await leeren();
    await p.click('[data-wz=stift]');
    const pts = [];
    for (let i = 0; i <= 20; i++) pts.push([400, 400 + i * 30]);
    for (let i = 1; i <= 25; i++) pts.push([400 + i * 30, 1000]);
    await strich(pts, 1);
    await p.waitForTimeout(900);
    const r = await ed(async () => { const m = await import('./js/zuschnitt.js'); const e = window.aufmassApp.editor; const el = e.elemente.at(-1); return { bauteil: m.istBauteil(el), schenkel: m.schenkelListe(el).length }; });
    gleich(r, { bauteil: true, schenkel: 2 });
  });

  await test('Zurück und Vor stellen den Stand wieder her', async () => {
    await leeren();
    await ed(() => { const e = window.aufmassApp.editor; e.einfuegen([{ typ: 'linie', punkte: [[100, 400], [900, 400]], farbe: '#111111', breite: 8 }]); e.einfuegen([{ typ: 'linie', punkte: [[100, 600], [900, 600]], farbe: '#111111', breite: 8 }]); });
    await p.keyboard.press('Escape');
    await p.click('#btnZurueck');
    gleich(await ed(() => window.aufmassApp.editor.elemente.length), 1, 'nach Zurück');
    await p.click('#btnVor');
    gleich(await ed(() => window.aufmassApp.editor.elemente.length), 2, 'nach Vor');
  });

  await test('Speichern: nur PDF und Zeichnung, Zeichnung in den Unterordner, Datum am Ende des Namens', async () => {
    await p.fill('#skizzenName', 'Test Dachrinne');
    await p.click('#btnSpeichern');
    wahr(await ed(() => document.activeElement?.tagName !== 'INPUT'), 'Eingabefeld hat den Fokus, die Tastatur würde aufgehen');
    wahr(!(await p.$('#spLokal')), 'Knopf "Auf Tablet speichern" ist noch da');
    wahr(!(await p.isChecked('#spPng')), 'PNG ist vorgewählt');
    const dateien = await ed(async () => Promise.all((await window.aufmassApp.dateienErzeugen()).map(async d => ({ name: d.name, unter: d.unter || '', text: d.name.endsWith('.aufmass') ? await d.blob.text() : '' }))));
    gleich(dateien.length, 2, 'Anzahl Dateien');
    for (const d of dateien) wahr(/^Aufma\S* Test Dachrinne \d{4}-\d{2}-\d{2}\.(pdf|aufmass)$/.test(d.name), 'Name falsch: ' + d.name);
    const z = dateien.find(d => d.name.endsWith('.aufmass'));
    gleich(z.unter, 'Zeichnungen', 'Unterordner der Zeichnung');
    gleich(dateien.find(d => d.name.endsWith('.pdf')).unter, '', 'PDF liegt im Projektordner');
    fs.writeFileSync(path.join(require('os').tmpdir(), 'aufmass_test.aufmass'), z.text);
    await p.click('#spAbbrechen');
  });

  await test('Öffnen: gespeicherte Zeichnung kommt vollständig zurück', async () => {
    const vorher = await ed(() => JSON.stringify(window.aufmassApp.editor.daten().elemente));
    await leeren();
    await p.fill('#skizzenName', '');
    await p.click('#btnOeffnen');
    await p.setInputFiles('#oeffnenDatei', path.join(require('os').tmpdir(), 'aufmass_test.aufmass'));
    await p.waitForTimeout(500);
    gleich(await ed(() => JSON.stringify(window.aufmassApp.editor.daten().elemente)), vorher, 'Elemente');
    gleich(await p.inputValue('#skizzenName'), 'Test Dachrinne', 'Bezeichnung');
    wahr(!(await p.isVisible('#dlgOeffnen')), 'Fenster blieb offen');
  });

  await test('Speichern nach dem Öffnen ersetzt die geöffneten Dateien, neue Skizze bekommt wieder einen neuen Namen', async () => {
    const namen = () => ed(async () => (await window.aufmassApp.dateienErzeugen()).map(d => d.name).sort());
    await p.click('#btnSpeichern');
    gleich(await namen(), ['aufmass_test.aufmass', 'aufmass_test.pdf'], 'Namen nach dem Öffnen');
    await p.click('#spAbbrechen');
    const aufrufe = await ed(async () => {
      const g = await import('./js/graph.js');
      const text = g.hochladen.toString();
      return [/conflictBehavior=\$\{konflikt\}/.test(text), /ersetzen \? 'replace' : 'rename'/.test(text)];
    });
    gleich(aufrufe, [true, true], 'Hochladen kennt Ersetzen');
    await p.click('#btnNeu'); await p.click('#frageJa').catch(() => {});
    await p.waitForTimeout(200);
    await ed(() => window.aufmassApp.editor.einfuegen([{ typ: 'linienzug', punkte: [[0, 0], [0, 600], [800, 600]], farbe: '#111111', breite: 8 }]));
    await p.keyboard.press('Escape');
    await p.fill('#skizzenName', 'Test Dachrinne');
    const neu = await namen();
    gleich(neu.length, 2, 'Anzahl Dateien der neuen Skizze');
    for (const n of neu) wahr(/ \d{4}-\d{2}-\d{2}\.(pdf|aufmass)$/.test(n), 'Name ohne Datum: ' + n);
  });

  await test('PDFs neu erzeugen: jede Zeichnung mit vorhandenem PDF wird ersetzt, das offene Blatt bleibt', async () => {
    const text = fs.readFileSync(path.join(require('os').tmpdir(), 'aufmass_test.aufmass'), 'utf8');
    const vorher = await ed(() => JSON.stringify(window.aufmassApp.editor.daten().elemente));
    const name = await p.inputValue('#skizzenName');
    const e = await ed(async (text) => {
      const hoch = [];
      const r = await window.aufmassApp.pdfsNeuErzeugen([{ name: 'Alt A.aufmass' }, { name: 'Ohne Pdf.aufmass' }, { name: 'Kaputt.aufmass' }], {
        text: async (d) => (d.name.startsWith('Kaputt') ? '{"x":1}' : text),
        hochladen: async (n, blob) => { hoch.push([n, blob.size > 500, new TextDecoder().decode(new Uint8Array(await blob.slice(0, 5).arrayBuffer()))]); },
        vorhanden: (n) => n !== 'Ohne Pdf.pdf',
      });
      return { r, hoch };
    }, text);
    gleich(e.r, { neu: 1, ohne: 1, fehler: ['Kaputt'] }, 'Ergebnis');
    gleich(e.hoch, [['Alt A.pdf', true, '%PDF-']], 'hochgeladen');
    gleich(await ed(() => JSON.stringify(window.aufmassApp.editor.daten().elemente)), vorher, 'offenes Blatt');
    gleich(await p.inputValue('#skizzenName'), name, 'Bezeichnung');
    const namen = await ed(async () => (await window.aufmassApp.dateienErzeugen()).map(d => d.name));
    wahr(namen.every(n => / \d{4}-\d{2}-\d{2}\./.test(n)), 'Dateiname des offenen Blatts verändert: ' + namen.join(', '));
  });

  await test('Öffnen: fremde Datei wird abgelehnt, Skizze bleibt', async () => {
    const n = await ed(() => window.aufmassApp.editor.elemente.length);
    await p.click('#btnOeffnen');
    await p.setInputFiles('#oeffnenDatei', { name: 'falsch.aufmass', mimeType: 'application/json', buffer: Buffer.from('{"irgendwas":1}') });
    await p.waitForTimeout(300);
    gleich(await ed(() => window.aufmassApp.editor.elemente.length), n, 'Elemente');
    await p.click('#oeffnenAbbrechen');
  });

  await test('Wartende Dateien: Grund sichtbar, Verwerfen nur nach Rückfrage', async () => {
    await ed(async () => {
      const s = await import('./js/speicher.js');
      await s.inWarteschlange({ ordner: { id: 'x', name: 'Testordner', pfad: '04_Baustellen/Testordner' }, name: 'Aufmass Test 2026-12-09.pdf', blob: new Blob(['x']), zeit: Date.now(), versuch: Date.now(), versuche: 2, fehler: 'keine Berechtigung für diesen Ordner', dauerhaft: true });
    });
    await p.reload(); await p.waitForFunction(() => window.aufmassApp); await p.waitForTimeout(600);
    wahr(await p.isVisible('#btnWarte'), 'Knopf für wartende Dateien fehlt');
    wahr(/brauch/.test(await p.textContent('#btnWarte')), 'Knopf zeigt den Fehler nicht');
    await p.click('#btnWarte'); await p.waitForTimeout(300);
    wahr(/keine Berechtigung/.test(await p.textContent('#warteListe')), 'Grund fehlt');
    await p.click('#warteListe button.warn');
    wahr(await p.isVisible('#dlgFrage'), 'keine Rückfrage vor dem Verwerfen');
    await p.click('#frageNein');
    gleich(await ed(async () => (await (await import('./js/speicher.js')).warteschlange()).length), 1, 'Einträge nach Abbrechen');
    await p.click('#warteListe button.warn'); await p.click('#frageJa'); await p.waitForTimeout(300);
    gleich(await ed(async () => (await (await import('./js/speicher.js')).warteschlange()).length), 0, 'Einträge nach Verwerfen');
    await p.click('#warteZu');
  });

  await test('Übergabe vom Dashboard: Ordner und Blattkopf gesetzt, Adresse bereinigt', async () => {
    await leeren();
    await ed(() => window.aufmassApp.editor.daten()); await p.waitForTimeout(700);
    await p.goto(basis + '?ordner=' + encodeURIComponent('04_Baustellen/Laufende Projekte/Schoch Bv. Holder/04 Aufmaß') + '&baustelle=' + encodeURIComponent('Schoch Bv. Holder') + '&projektNr=900706');
    await p.waitForFunction(() => window.aufmassApp); await p.waitForTimeout(600);
    gleich(await p.textContent('#ordnerName'), 'Schoch Bv. Holder', 'Ordnername');
    const k = await ed(() => window.aufmassApp.editor.kopf);
    gleich([k.kunde, k.baustelle, k.projektNr], ['Schoch', 'Holder', '900706'], 'Blattkopf');
    gleich(await ed(() => location.search), '', 'Adresse');
    const o = await ed(async () => (await import('./js/speicher.js')).lesen('ordner'));
    gleich([o.id, o.pfad], [null, '04_Baustellen/Laufende Projekte/Schoch Bv. Holder/04 Aufmaß'], 'gemerkter Ordner');
    await p.goto(basis + '?ordner=' + encodeURIComponent('../geheim'));
    await p.waitForFunction(() => window.aufmassApp); await p.waitForTimeout(400);
    gleich(await p.textContent('#ordnerName'), 'Schoch Bv. Holder', 'Ordner nach ungültiger Übergabe');
  });

  await test('Kantliste: Zuschnitt, Stück, Länge und Fläche; Positionsnummer bei mehreren Teilen', async () => {
    await leeren();
    await ed(() => {
      const e = window.aufmassApp.editor;
      e.einfuegen([{ typ: 'linienzug', punkte: [[0, 0], [0, 600], [800, 600]], farbe: '#111111', breite: 8, name: 'Traufstreifen' }]);
      e.schenkelMassSetzen(e.elemente[0], 0, 15); e.schenkelMassSetzen(e.elemente[0], 1, 35);
      e.elemente.push({ typ: 'linienzug', punkte: [[1700, 900], [1700, 1400], [2200, 1400]], farbe: '#111111', breite: 8 });
      e.schenkelMassSetzen(e.elemente[1], 0, 10);
    });
    await p.keyboard.press('Escape');
    await p.click('#btnKantliste');
    await p.locator('#kantTabelle tr').nth(1).locator('input').nth(1).fill('3');
    await p.locator('#kantTabelle tr').nth(1).locator('input').nth(1).blur();
    await p.locator('#kantTabelle tr').nth(1).locator('input').nth(2).fill('2,5');
    await p.locator('#kantTabelle tr').nth(1).locator('input').nth(2).blur();
    const k = await ed(() => window.aufmassApp.editor.kantliste().map(x => [x.pos, x.name, x.z, x.stueck, x.laenge, x.flaeche, x.fehlend]));
    gleich(k, [[1, 'Traufstreifen', 50, 3, 2.5, 3.75, 0], [2, '', null, 1, null, null, 1]], 'Kantliste');
    wahr(/3,75 m²/.test(await p.textContent('#kantSumme')), 'Summe fehlt: ' + await p.textContent('#kantSumme'));
    // Skizze je Zeile: Bild mit Strichen
    const farbig = await ed(() => [...document.querySelectorAll('#kantTabelle td.skizze canvas')].map(c => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
      return n > 50;
    }));
    gleich(farbig, [true, true], 'Skizze in jeder Zeile');
    await p.click('#kantZu');
    gleich(await ed(() => window.aufmassApp.editor.exportAnzahl({ kantliste: true })), 3, 'Seiten mit Kantliste');
    // 7 Teile: die Kantliste braucht eine zweite Seite (6 Zeilen je Seite)
    const seiten = await ed(() => {
      const e = window.aufmassApp.editor, n = e.elemente.length;
      for (let i = 0; i < 5; i++) { e.elemente.push({ typ: 'linienzug', punkte: [[300 + i * 200, 1500], [300 + i * 200, 1700], [400 + i * 200, 1700]], farbe: '#111111', breite: 8, masse: { 0: 5, 1: 3 } }); }
      const s = e.kantlisteSeiten(); e.elemente.length = n; return s;
    });
    gleich(seiten, 3, 'Seiten der Kantliste bei 7 Teilen, danach der Blechzuschnitt');
  });

  await test('PDF als Vektor: echte Schrift, Bild eingebettet, Kantliste als zweite Seite', async () => {
    const r = await ed(async () => {
      const e = window.aufmassApp.editor;
      const c = document.createElement('canvas'); c.width = 40; c.height = 30;
      c.getContext('2d').fillRect(5, 5, 20, 20);
      e.bildEinfuegen(c.toDataURL('image/png'), 40, 30);
      await e.bilderBereit();
      const { pdfVektor } = await import('./js/pdfvektor.js');
      const opt = { kantliste: true, fusszeile: 'Test äöü' };
      const n = e.exportAnzahl(opt);
      const blob = await pdfVektor(n, (ctx, i) => e.seiteZeichnen(ctx, opt, i, n), { titel: 'Test', autor: 'Zolynski Bauflaschnerei GmbH' });
      const t = new TextDecoder('latin1').decode(await blob.arrayBuffer());
      const xref = +/startxref\n(\d+)/.exec(t)[1];
      return { n, kopf: t.startsWith('%PDF-1.4'), seiten: (t.match(/\/Type \/Page /g) || []).length, schrift: t.includes('/BaseFont /Helvetica'), bilder: (t.match(/\/DCTDecode/g) || []).length, xrefOk: t.slice(xref, xref + 4) === 'xref', kb: Math.round(blob.size / 1024) };
    });
    wahr(r.kopf && r.xrefOk, 'PDF-Aufbau stimmt nicht');
    gleich(r.seiten, 3, 'Seiten im PDF');
    wahr(r.schrift, 'keine echte Schrift im PDF');
    gleich(r.bilder, 2, 'eingebettete Bilder (Logo und Foto)');
    wahr(r.kb < 400, `PDF ist ${r.kb} KB groß`);
  });

  await test('Z-Beschriftung weicht anderer Zeichnung aus', async () => {
    await leeren();
    const r = await ed(() => {
      const e = window.aufmassApp.editor;
      e.einfuegen([{ typ: 'linienzug', punkte: [[0, 0], [0, 600], [600, 600]], farbe: '#111111', breite: 8 }]);
      e.schenkelMassSetzen(e.elemente[0], 0, 15); e.schenkelMassSetzen(e.elemente[0], 1, 35);
      e.zeichnen();
      const frei = { ...e._zLabels[0] };
      const b = e.elemente[0].punkte;
      const maxX = Math.max(...b.map(q => q[0])), minY = Math.min(...b.map(q => q[1]));
      const minX = Math.min(...b.map(q => q[0])), maxY = Math.max(...b.map(q => q[1]));
      e.elemente.push({ typ: 'kreis', cx: minX + 120, cy: maxY + 150, r: 90, farbe: '#111111', breite: 8 });
      e.zeichnen();
      const l = e._zLabels[0].kasten, k = e.elemente[1];
      const ueberdeckt = l.maxX >= k.cx - k.r && l.minX <= k.cx + k.r && l.maxY >= k.cy - k.r && l.minY <= k.cy + k.r;
      // v51: ohne Hindernis steht das Kästchen unter dem Teil, links bündig
      return { darunter: Math.abs(frei.kasten.minX - minX) < 1 && frei.kasten.minY > maxY && frei.kasten.minY < maxY + 60, ueberdeckt };
    });
    wahr(r.darunter, 'ohne Hindernis steht das Kästchen nicht unter dem Teil');
    wahr(!r.ueberdeckt, 'Z liegt über dem Kreis');
  });

  await test('Kästchen am Teil: Längen untereinander, fehlende Maße rot und kurz; Ordnen stellt Teile in Reihen, Rest bleibt', async () => {
    await leeren();
    const r = await ed(() => {
      const e = window.aufmassApp.editor;
      e.einfuegen([
        { typ: 'linienzug', punkte: [[300, 700], [300, 1100], [800, 1100]], farbe: '#111111', breite: 8 },
        { typ: 'linienzug', punkte: [[420, 760], [420, 1000], [900, 1000]], farbe: '#111111', breite: 8 },
        { typ: 'linienzug', punkte: [[1500, 500], [1500, 900], [2100, 900], [2100, 500], [1500, 500]], farbe: '#111111', breite: 8 },
      ]);
      const [a, b, u] = e.elemente;
      e.schenkelMassSetzen(a, 0, 15); e.schenkelMassSetzen(a, 1, 35);
      e.schenkelMassSetzen(b, 0, 10);
      e.abschnitteSetzen(a, [{ stueck: 1, laenge: 1.64 }, { stueck: 2, laenge: 0.98 }]);
      e.zeichnen();
      const za = e._zLabels.find(l => l.el === a), zb = e._zLabels.find(l => l.el === b), la = e._lLabels.find(l => l.el === a);
      const erg = { hoeheA: za.kasten.maxY - za.kasten.minY, hoeheB: zb.kasten.maxY - zb.kasten.minY, lA: !!la, lB: !!e._lLabels.find(l => l.el === b) };
      const rahmen = (el) => { const xs = el.punkte.map(q => q[0]), ys = el.punkte.map(q => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
      const kreuzt = (p, q) => p[2] > q[0] && p[0] < q[2] && p[3] > q[1] && p[1] < q[3];
      erg.vorher = kreuzt(rahmen(a), rahmen(b));
      const uVor = JSON.stringify(u.punkte), n = e.verlauf.length;
      erg.ordnen = e.ordnen();
      erg.nachher = kreuzt(rahmen(a), rahmen(b)) || kreuzt(rahmen(a), rahmen(u)) || kreuzt(rahmen(b), rahmen(u));
      erg.umrissBleibt = JSON.stringify(u.punkte) === uVor;
      erg.schritte = e.verlauf.length - n;
      e.zeichnen();
      const k = e._zLabels.map(l => l.kasten);
      erg.kaestenFrei = !kreuzt([k[0].minX, k[0].minY, k[0].maxX, k[0].maxY], [k[1].minX, k[1].minY, k[1].maxX, k[1].maxY])
        && !e.elemente.some(el => k.some(q => kreuzt([q.minX, q.minY, q.maxX, q.maxY], rahmen(el))));
      erg.nochmal = e.ordnen().bewegt;
      e.rueckgaengig();
      erg.zurueck = kreuzt(rahmen(e.elemente[0]), rahmen(e.elemente[1]));
      return erg;
    });
    wahr(r.hoeheA > r.hoeheB + 90 && r.lA && !r.lB, 'zwei Längenzeilen stehen unter Pos./Z: ' + JSON.stringify(r));
    wahr(r.vorher && !r.nachher, 'nach dem Ordnen überdecken sich die Teile nicht mehr und nicht den Grundriss');
    gleich([r.ordnen.bewegt > 0, r.ordnen.uebrig, r.umrissBleibt, r.schritte, r.nochmal], [true, 0, true, 1, 0], 'Grundriss bleibt, ein Zurück-Schritt, zweites Ordnen ändert nichts');
    wahr(r.kaestenFrei, 'Kästchen liegen frei');
    wahr(r.zurueck, 'Zurück stellt die alte Lage her');
    await leeren();
  });

  await test('Grundriss: geschlossener Umriss ist Skizze, Schalter macht jede Linie zu Skizze oder Kantteil', async () => {
    await leeren();
    const r = await ed(async () => {
      const m = await import('./js/zuschnitt.js');
      const e = window.aufmassApp.editor;
      e.elemente.push({ typ: 'linienzug', punkte: [[300, 500], [1100, 500], [1100, 1000], [300, 1000], [300, 500]], farbe: '#111111', breite: 8 }); // Grundfläche, geschlossen
      e.elemente.push({ typ: 'linienzug', punkte: [[1500, 500], [1500, 900], [2000, 900]], farbe: '#111111', breite: 8 }); // Profil, offen
      const vorher = e.elemente.map(m.istBauteil);
      e.auswahl = [e.elemente[1]]; e.auswahlKantteilSetzen(false);
      const offenSkizze = m.istBauteil(e.elemente[1]);
      e.schenkelMassSetzen(e.elemente[1], 0, 15);
      const liste = e.kantliste().length;
      e.auswahl = [e.elemente[0]]; e.auswahlKantteilSetzen(true);
      return { vorher, offenSkizze, liste, zu: m.istBauteil(e.elemente[0]), tipp: !!e._schenkelBei([1500, 700]) };
    });
    gleich(r.vorher, [false, true], 'Erkennung');
    wahr(!r.offenSkizze && r.liste === 0 && !r.tipp, 'offene Linie bleibt trotz Schalter Kantteil');
    wahr(r.zu, 'geschlossener Umriss lässt sich nicht zum Kantteil machen');
    await ed(() => { const e = window.aufmassApp.editor; e.auswahl = [e.elemente[1]]; e._auswahlMelden(); });
    gleich(await p.locator('#auswahlArt').textContent(), 'Als Kantteil', 'Knopf');
    await p.click('#auswahlArt');
    wahr(await ed(() => window.aufmassApp.editor.kantliste().length === 1), 'Knopf stellt nicht um');
  });

  await test('Zuschnittsanzeige: ziehen verschiebt sie, bleibt nach Speichern und wandert mit dem Teil', async () => {
    await leeren();
    await ed(() => {
      const e = window.aufmassApp.editor;
      e.einfuegen([{ typ: 'linienzug', punkte: [[0, 0], [0, 600], [600, 600]], farbe: '#111111', breite: 8 }]);
      e.schenkelMassSetzen(e.elemente[0], 0, 15); e.schenkelMassSetzen(e.elemente[0], 1, 35);
      e.auswahlAufheben(); e.zeichnen();
    });
    await p.click('.wz[data-wz="stift"]');
    const l0 = await ed(() => ({ ...window.aufmassApp.editor._zLabels[0], el: null }));
    await strich([[l0.zx + 60, l0.zy + 25], [l0.zx + 260, l0.zy + 325]], 6);
    const r = await ed(() => {
      const e = window.aufmassApp.editor; e.zeichnen();
      const l = e._zLabels[0], n = e.elemente.length, off = e.elemente[0].zOff;
      const kopie = JSON.parse(JSON.stringify(e.daten()));
      e.auswahl = [e.elemente[0]]; e.auswahlKopieren(); e.auswahlLoeschen(); // nur Verlauf anstoßen
      for (const q of e.elemente[0].punkte) { q[0] += 100; q[1] += 50; }
      e.zeichnen();
      const l2 = e._zLabels[0];
      return { dx: l.zx, dy: l.zy, n, off, gespeichert: JSON.stringify(kopie).includes('"zOff"'), mit: [l2.zx - l.zx, l2.zy - l.zy] };
    });
    wahr(Math.abs(r.dx - l0.zx - 200) < 6 && Math.abs(r.dy - l0.zy - 300) < 6, `Anzeige nicht verschoben: ${r.dx - l0.zx}, ${r.dy - l0.zy}`);
    gleich(r.n, 1, 'es wurde ein Strich gezeichnet statt verschoben; Elemente');
    wahr(r.gespeichert, 'Lage steht nicht in der Zeichnung');
    gleich(r.mit, [100, 50], 'Anzeige wandert nicht mit');
    // kurzer Tipp öffnet weiter die blauen Werte statt zu verschieben
    const vor = await ed(() => window.aufmassApp.editor.elemente[0].zOff.slice());
    const l1 = await ed(() => ({ zx: window.aufmassApp.editor._zLabels[0].zx, zy: window.aufmassApp.editor._zLabels[0].zy }));
    await p.mouse.click(...await S(l1.zx + 40, l1.zy + 25));
    gleich(await ed(() => window.aufmassApp.editor.elemente[0].zOff), vor, 'Tipp hat verschoben');
  });

  await test('Vorlagen: Baugruppe aus zwei Teilen speichern und zusammen einfügen, Mauerabdeckung 5 Grad gedreht', async () => {
    await leeren();
    await ed(() => {
      const e = window.aufmassApp.editor;
      e.einfuegen([
        { typ: 'linienzug', punkte: [[0, 0], [0, 400], [600, 400]], farbe: '#111111', breite: 8 },
        { typ: 'linienzug', punkte: [[900, 0], [900, 200], [1200, 200], [1200, 0]], farbe: '#111111', breite: 8 },
      ]);
    });
    await p.click('#btnDetails');
    await p.click('#btnProfilSpeichern');
    wahr((await p.locator('#profilTitel').textContent()).includes('2 Teilen'), 'Fenster nennt die Teile nicht');
    await p.fill('#profilName', 'Testgruppe');
    await p.click('#profilOk');
    await leeren();
    await p.click('#btnDetails');
    const knopf = p.locator('#detailListe button.eigen', { hasText: 'Testgruppe' });
    gleich(await knopf.locator('path').count(), 2, 'Linien im Vorschaubild');
    await knopf.click();
    const r = await ed(async () => {
      const m = await import('./js/zuschnitt.js');
      const d = await import('./js/details.js');
      const e = window.aufmassApp.editor;
      const a = e.elemente[0].punkte, b = e.elemente[1].punkte;
      const mauer = d.detailPunkte(d.DETAILS.find(x => x.id === 'I'));
      const deck = Math.atan2(mauer[3][1] - mauer[2][1], mauer[3][0] - mauer[2][0]) * 180 / Math.PI; // Deckfläche, vorher waagrecht
      return { n: e.elemente.length, markiert: e.auswahl.length, teile: e.elemente.every(m.istBauteil),
        verh: (b[0][0] - a[0][0]) / (a[2][0] - a[0][0]), deck: Math.round(((deck % 180) + 180) % 180) };
    });
    gleich([r.n, r.markiert, r.teile], [2, 2, true], 'eingefügt, markiert, Kantteile');
    wahr(nahe(r.verh, 1.5, 0.02), `Lage der Teile zueinander stimmt nicht: ${r.verh}`);
    gleich(r.deck, 5, 'Neigung der Mauerabdeckung');
  });

  await test('Schenkel-Tabelle: Winkel ändern, Umschlag setzen, Maße bleiben am Schenkel; Vorlage bearbeiten ersetzt die alte Fassung', async () => {
    await leeren();
    await ed(() => {
      const e = window.aufmassApp.editor;
      e.einfuegen([{ typ: 'linienzug', punkte: [[0, 0], [400, 0], [400, 300], [700, 300]], farbe: '#111111', breite: 8 }]);
      e.schenkelMassSetzen(e.elemente[0], 0, 10); e.schenkelMassSetzen(e.elemente[0], 1, 20); e.schenkelMassSetzen(e.elemente[0], 2, 30);
      e.auswahl = [e.elemente[0]]; e._auswahlMelden();
    });
    await p.click('#auswahlWinkel');
    const zeile = (n) => p.locator('#winkelTabelle tr').nth(n);
    gleich(await zeile(2).locator('input[type="text"]').nth(1).inputValue(), '90', 'Winkel Schenkel 2');
    await zeile(2).locator('input[type="text"]').nth(1).fill('45'); // v60: Biegewinkel 45 = 135 zwischen den Schenkeln
    await zeile(2).locator('input[type="text"]').nth(1).blur();
    await zeile(3).locator('input[type="checkbox"]:not([data-art])').check();
    await p.click('#winkelOk');
    const r = await ed(async () => {
      const m = await import('./js/zuschnitt.js');
      const e = window.aufmassApp.editor, el = e.elemente[0], q = el.punkte;
      const w = (i) => Math.atan2(q[i + 1][1] - q[i][1], q[i + 1][0] - q[i][0]) * 180 / Math.PI;
      const z = m.zuschnitt(el, e.elemente);
      return { n: q.length, w1: Math.round(w(1)), gegen: Math.round(Math.abs(w(3) - w(1))), ohne: el.ohneMass, summe: z.summe, fehlend: z.fehlend, len: Math.round(Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1])) };
    });
    gleich([r.n, r.w1, r.gegen, r.ohne, r.len], [5, 90, 180, [2], 333], // v68: die Zeichnung folgt den Maßen (10 / 20 / 30), der Schenkel wächst von 300 auf 333
       'Punkte, Richtung (v61: der längere hintere Teil bleibt liegen), Umschlag gegenläufig, Verbinder ohne Maß, Länge');
    gleich([r.summe, r.fehlend], [60, 0], 'Maße nach dem Ändern');
    // eigene Vorlage: Form bearbeiten
    await p.click('#btnDetails');
    await p.click('#btnProfilSpeichern');
    await p.fill('#profilName', 'Testwinkel');
    await p.click('#profilOk');
    await p.click('#btnDetails');
    const knopf = p.locator('#detailListe button.eigen', { hasText: 'Testwinkel' });
    await knopf.dispatchEvent('pointerdown');
    await p.waitForTimeout(750);
    await knopf.dispatchEvent('pointerup');
    await p.click('#profilForm');
    wahr((await p.locator('#winkelTitel').textContent()).includes('Testwinkel'), 'Fenster für die Vorlage fehlt');
    gleich(await zeile(3).locator('input[data-leucht="winkel"]').inputValue(), '180', 'Umschlag in der Vorlage (v60: Biegewinkel 180)');
    await zeile(3).locator('input[type="checkbox"]:not([data-art])').uncheck();
    await p.click('#winkelOk');
    await p.waitForTimeout(200);
    const v = await ed(async () => {
      const pr = await import('./js/profile.js');
      const s = await import('./js/speicher.js');
      const alle = (await s.lesen('eigeneProfile')).filter(x => x.name === 'Testwinkel');
      const sicht = pr.sichtbare().filter(x => x.name === 'Testwinkel');
      return { alle: alle.length, alt: alle.filter(x => x.geloescht && x.ersetztDurch).length, sicht: sicht.length, punkte: sicht[0].punkte.length, ohne: sicht[0].ohneMass };
    });
    gleich(v, { alle: 2, alt: 1, sicht: 1, punkte: 4, ohne: [] }, 'Vorlage nach dem Bearbeiten');
    // festes Standarddetail: langes Drücken öffnet die Standardvorlage zum Bearbeiten (v54)
    await p.click('#btnDetails');
    const fest = p.locator('#detailListe button', { hasText: 'Traufstreifen' }).first();
    await fest.dispatchEvent('pointerdown');
    await p.waitForTimeout(750);
    await fest.dispatchEvent('pointerup');
    gleich(await p.locator('#profilTitel').textContent(), 'Standardprofil', 'Fenster der Standardvorlage');
    await p.click('#profilAbbrechen');
  });

  await test('Vorlagen v54: Standardvorlage ändern mit Maßen und zusätzlichem Schenkel, Einfügen bringt die Maße mit, Zurücksetzen holt den Werkszustand', async () => {
    await leeren();
    const lang = async (name) => {
      await p.click('#btnDetails');
      const b = p.locator('#detailListe button', { hasText: name }).first();
      await b.dispatchEvent('pointerdown');
      await p.waitForTimeout(750);
      await b.dispatchEvent('pointerup');
    };
    const zeile = (n) => p.locator('#winkelTabelle tr').nth(n);
    await lang('Ortgangbekleidung');
    await p.click('#profilForm');
    gleich(await p.locator('#winkelTabelle tr').count(), 5, 'vier Schenkel und die Kopfzeile');
    // echte Maße eintragen: die Zeichnung richtet sich danach (1 cm = 3,5 mm Zeichnung)
    for (const [n, wert] of [[1, '2'], [2, '10'], [3, '2,5']]) {
      await zeile(n).locator('input[data-art="mass"]').fill(wert);
      await zeile(n).locator('input[data-art="mass"]').blur();
    }
    gleich(await zeile(2).locator('input[type="text"]').nth(1).inputValue(), '35', 'Zeichnung folgt dem Maß, v87: 1 cm = 3,5 mm');
    // letzten Schenkel entfernen, einen neuen am Ende und einen am Anfang anfügen
    await zeile(4).locator('button.schenkelWeg').click();
    gleich(await p.locator('#winkelTabelle tr').count(), 4, 'Schenkel entfernt');
    await p.click('#winkelDazuEnde');
    await p.click('#winkelDazuVorn');
    gleich(await p.locator('#winkelTabelle tr').count(), 6, 'zwei Schenkel dazu');
    gleich(await zeile(2).locator('input[data-art="mass"]').inputValue(), '2', 'Maß bleibt an seiner Zeile');
    await p.click('#winkelOk');
    await p.waitForTimeout(200);
    const v = await ed(async () => {
      const pr = await import('./js/profile.js');
      const x = pr.sichtbare().filter(q => q.standard === 'B');
      return { n: x.length, name: x[0]?.name, punkte: x[0]?.punkte.length, masse: x[0]?.masse };
    });
    gleich(v, { n: 1, name: 'Ortgangbekleidung', punkte: 6, masse: { 1: 2, 2: 10, 3: 2.5 } }, 'geänderte Fassung gespeichert');
    // In der Liste steht die geänderte Fassung an der Stelle des festen Details, einmal
    await p.click('#btnDetails');
    gleich(await p.locator('#detailListe button', { hasText: 'Ortgangbekleidung' }).count(), 1, 'nur ein Eintrag');
    await p.locator('#detailListe button.standardGeaendert', { hasText: 'Ortgangbekleidung' }).click();
    const e1 = await ed(async () => {
      const m = await import('./js/zuschnitt.js');
      const e = window.aufmassApp.editor, el = e.elemente[0], z = m.zuschnitt(el, e.elemente);
      return { masse: el.masse, summe: z.summe, fehlend: z.fehlend };
    });
    gleich(e1, { masse: { 1: 2, 2: 10, 3: 2.5 }, summe: 14.5, fehlend: 2 }, 'Maße stehen nach dem Einfügen am Teil');
    // Maß am Blatt bleibt änderbar
    await ed(() => { const e = window.aufmassApp.editor; e.schenkelMassSetzen(e.elemente[0], 2, 12); });
    gleich(await ed(() => window.aufmassApp.editor.elemente[0].masse[2]), 12, 'Maß am Blatt geändert');
    // Zurücksetzen
    await lang('Ortgangbekleidung');
    gleich(await p.locator('#profilTitel').textContent(), 'Standardprofil (geändert)', 'Titel der geänderten Fassung');
    gleich(await p.locator('#profilEntfernen').textContent(), 'Auf Werkszustand zurücksetzen', 'Knopf zum Zurücksetzen');
    await p.click('#profilEntfernen');
    await p.click('#frageJa');
    await p.waitForTimeout(200);
    await p.click('#btnDetails');
    gleich(await p.locator('#detailListe button.standardGeaendert').count(), 0, 'Werkszustand wieder da');
    gleich(await p.locator('#detailListe button', { hasText: 'Ortgangbekleidung' }).count(), 1, 'festes Detail steht wieder in der Liste');
    await p.click('#detailsAbbrechen');
  });

  await test('Grundriss am Profil v54: Seiten des Grundrisses werden Abschnitte des Profils, Änderung zieht mit, Lösen lässt die Längen stehen', async () => {
    await leeren();
    const r = await ed(() => {
      const e = window.aufmassApp.editor;
      e.einfuegen([
        { typ: 'linienzug', punkte: [[600, 800], [600, 1200], [800, 1200]], farbe: '#111111', breite: 8 },
        { typ: 'linienzug', punkte: [[1500, 1500], [1700, 900], [2300, 900], [2500, 1500]], farbe: '#111111', breite: 8, kantteil: false },
      ]);
      const [pr, g] = e.elemente;
      e.schenkelMassSetzen(pr, 0, 20); e.schenkelMassSetzen(pr, 1, 10);
      const erg = {};
      e.auswahl = [pr, g]; e._auswahlMelden();
      const knopf = document.getElementById('auswahlGrundriss');
      erg.knopf = [knopf.hidden, knopf.textContent];
      knopf.click();
      erg.summe = g.summe === true;
      e.seiteMassSetzen(g, 0, 3.33); e.seiteMassSetzen(g, 1, 1.64); e.seiteMassSetzen(g, 2, 3.33);
      erg.ab = e.abschnitte(pr).map(a => [a.stueck, a.laenge]);
      const k = e.kantliste()[0];
      erg.zeile = [k.stueck, k.meter, k.flaeche];
      e.seiteAusSetzen(g, 1, true);
      erg.ohneEine = e.abschnitte(pr).map(a => [a.stueck, a.laenge]);
      e.seiteAusSetzen(g, 1, false);
      e.auswahl = [pr]; e._auswahlMelden();
      erg.knopfDanach = knopf.textContent;
      knopf.click();
      e.seiteMassSetzen(g, 1, 9);
      erg.geloest = [e.abschnitte(pr).map(a => [a.stueck, a.laenge]), pr.laengenVon == null];
      return erg;
    });
    gleich(r.knopf, [false, 'Längen aus Skizze'], 'Knopf bei Grundriss und Profil');
    wahr(r.summe, 'Gesamtlänge am Grundriss ist an');
    gleich(r.ab, [[2, 3.33], [1, 1.64]], 'Abschnitte aus den Seiten');
    gleich(r.zeile, [3, 8.3, 2.49], 'Kantliste rechnet mit den Seiten');
    gleich(r.ohneEine, [[2, 3.33]], 'Seite, die nicht zählt, bleibt außen vor');
    gleich(r.knopfDanach, 'Skizze lösen', 'Knopf am verbundenen Profil');
    gleich(r.geloest, [[[2, 3.33], [1, 1.64]], true], 'gelöst: Längen bleiben, folgen dem Grundriss nicht mehr');
  });

  await test('Freie Zahl v54: ohne Teil in der Nähe wird sie bei Druckschrift zu gedrucktem Text, Zurück bringt die Handschrift', async () => {
    await leeren();
    const r = await ed(() => {
      const e = window.aufmassApp.editor;
      const s = [{ typ: 'strich', punkte: [[1000, 1000, 0.5], [1010, 1080, 0.5]], farbe: '#111111', breite: 6 }, { typ: 'strich', punkte: [[1040, 1002, 0.5], [1080, 1078, 0.5]], farbe: '#111111', breite: 6 }];
      e.elemente.push(...s);
      const ok = e.zahlAlsText(s, '164');
      const t = e.elemente.filter(x => x.typ === 'text');
      const erg = { ok, striche: e.elemente.filter(x => x.typ === 'strich').length, text: t.map(x => [x.text, x.x, x.y, x.groesse]) };
      e.rueckgaengig();
      erg.zurueck = [e.elemente.filter(x => x.typ === 'strich').length, e.elemente.filter(x => x.typ === 'text').length];
      erg.doppelt = e.zahlAlsText(s, '164'); // die alten Striche gibt es nach Zurück nicht mehr als dieselben Objekte
      return erg;
    });
    gleich([r.ok, r.striche, r.text], [true, 0, [['164', 1000, 1000, 72]]], 'Text an der Stelle der Zahl');
    gleich(r.zurueck, [2, 0], 'Zurück bringt die Handschrift');
    // ganzer Weg: Zahl auf leeres Blatt schreiben, nach kurzer Zeit steht sie gedruckt da
    await leeren();
    await ed(() => { window.aufmassApp.druckschriftSetzen(true); window.aufmassApp.druckWartenSetzen(600); });
    await p.click('[data-wz=stift]');
    await schreibe('15', 1500, 1500, 110);
    await p.waitForTimeout(2200);
    const z = await ed(() => { const e = window.aufmassApp.editor; return [e.elemente.filter(x => x.typ === 'strich').length, e.elemente.filter(x => x.typ === 'text').map(x => x.text)]; });
    await ed(() => { window.aufmassApp.druckschriftSetzen(false); window.aufmassApp.druckWartenSetzen(1000); });
    gleich(z, [0, ['15']], 'geschriebene freie Zahl steht gedruckt da');
  });

  await test('Zweite Ansicht v54: Querschnitt und Seitenansicht sind ein Blech, Kantliste eine Zeile mit Zuschnitt Breite x Länge', async () => {
    await leeren();
    const r = await ed(() => {
      const e = window.aufmassApp.editor;
      e.einfuegen([
        { typ: 'linienzug', punkte: [[1000, 1000], [1000, 1460], [1160, 1460]], farbe: '#111111', breite: 8 },
        { typ: 'linienzug', punkte: [[1800, 1000], [1800, 1600], [1818, 1600], [1818, 1560]], ohneMass: [1], farbe: '#111111', breite: 8 },
      ]);
      const [a, b] = e.elemente;
      e.schenkelMassSetzen(a, 0, 23); e.schenkelMassSetzen(a, 1, 8);
      e.schenkelMassSetzen(b, 0, 30); e.schenkelMassSetzen(b, 2, 2);
      e.bauteilAngabeSetzen(b, { stueck: 2, laenge: 0.3 });
      const erg = { vorher: e.kantliste().map(k => [k.pos, k.z, k.stueck, k.laenge]) };
      e.auswahl = [b, a]; e._auswahlMelden();
      erg.knopf = [document.getElementById('auswahlAnsicht').hidden, document.getElementById('auswahlAnsicht').textContent];
      document.getElementById('auswahlAnsicht').click();
      const k = e.kantliste();
      erg.zeilen = k.length;
      erg.zeile = [k[0].pos, k[0].z, k[0].stueck, k[0].laenge, k[0].meter, k[0].flaeche, k[0].ansicht.laengeCm, k[0].ansicht.schenkel];
      erg.haupt = k[0].el === a;
      erg.knopfDanach = [document.getElementById('auswahlAnsicht').textContent, document.getElementById('auswahlAnsichtTausch').hidden];
      // kopiertes Paar bleibt ein eigenes Paar
      e.auswahl = [a, b]; e.auswahlKopieren();
      erg.kopie = e.kantliste().length;
      erg.schluessel = new Set(e.elemente.map(x => x.ansichtKey || x.ansichtVon)).size;
      e.rueckgaengig();
      const a2 = e.elemente[0]; // Zurück lädt den Stand neu: Teile frisch holen
      // Stück am Blech geht vor
      e.bauteilAngabeSetzen(a2, { stueck: 3 });
      erg.stueck = [e.kantliste()[0].stueck, e.kantliste()[0].flaeche];
      e.bauteilAngabeSetzen(a2, { stueck: null });
      // lösen
      e.auswahl = [a2]; e._auswahlMelden();
      document.getElementById('auswahlAnsicht').click();
      erg.geloest = e.kantliste().length;
      return erg;
    });
    gleich(r.vorher, [[1, 31, 1, null], [2, 32, 2, 0.3]], 'vorher zwei Positionen');
    gleich(r.knopf, [false, 'Zweite Ansicht'], 'Knopf bei zwei Kantteilen');
    gleich([r.zeilen, r.haupt], [1, true], 'eine Zeile, Querschnitt ist das zuerst gezeichnete Teil');
    gleich(r.zeile, [1, 31, 2, 0.32, 0.64, 0.198, 32, [30, 2]], 'Zuschnitt 31 x 32, 2 Stück');
    gleich(r.knopfDanach, ['Ansicht lösen', false], 'Knöpfe am Paar');
    gleich([r.kopie, r.schluessel], [2, 2], 'Kopie ist ein eigenes Paar');
    gleich(r.stueck, [3, 0.298], 'Stück am Blech geht vor');
    gleich(r.geloest, 2, 'gelöst: wieder zwei Positionen');
  });

  await test('Verbinden: Linien, die am Ende übereinander liegen, werden ein Kantteil; getrennte bleiben getrennt', async () => {
    await leeren();
    const r = await ed(async () => {
      const m = await import('./js/zuschnitt.js');
      const e = window.aufmassApp.editor;
      e.einfuegen([
        { typ: 'linienzug', punkte: [[1000, 1000], [1600, 1000], [1600, 1036], [1500, 1036]], ohneMass: [1], farbe: '#111111', breite: 8 },
        { typ: 'linienzug', punkte: [[1420, 1018], [1290, 1018], [1290, 1035], [1580, 1035]], ohneMass: [1], farbe: '#111111', breite: 8 },
        { typ: 'linie', punkte: [[400, 1500], [700, 1500]], farbe: '#111111', breite: 8 },
      ]);
      e.schenkelMassSetzen(e.elemente[0], 0, 12);
      e._auswahlMelden();
      const knopf = !document.getElementById('auswahlVerbinden').hidden;
      const weg = e.auswahlVerbinden();
      const el = e.elemente.find(x => x.punkte.length > 4);
      const z = m.zuschnitt(el, e.elemente);
      const nochmal = e.auswahlVerbinden();
      return { knopf, weg, n: e.elemente.length, punkte: el.punkte.length, ohne: el.ohneMass, schenkel: m.schenkelListe(el).length, werte: Object.values(z.werte), gerade: el.punkte[3][1] === el.punkte[2][1], nochmal };
    });
    gleich(r, { knopf: true, weg: 1, n: 2, punkte: 6, ohne: [1, 3], schenkel: 3, werte: [12], gerade: true, nochmal: 0 }, 'Verbinden');
  });

  await test('Vorlage: zusammenhängende Linien werden ein Teil, kommt groß zurück (v84), Spalt bleibt beim Vergrößern', async () => {
    await leeren();
    await ed(() => {
      window.aufmassApp.editor.einfuegen([
        { typ: 'linienzug', punkte: [[1000, 1000], [1142, 1000], [1142, 1036], [1120, 1036]], ohneMass: [1], farbe: '#111111', breite: 8 },
        { typ: 'linienzug', punkte: [[1100, 1018], [1070, 1018], [1070, 1036], [1135, 1036]], ohneMass: [1], farbe: '#111111', breite: 8 },
      ]);
    });
    await p.click('#btnDetails');
    await p.click('#btnProfilSpeichern');
    gleich(await p.locator('#profilTitel').textContent(), 'Als Kantprofil speichern', 'Titel (ein Teil, keine Baugruppe)');
    await p.fill('#profilName', 'Teststeckleiste');
    await p.click('#profilOk');
    await leeren();
    await p.click('#btnDetails');
    await p.locator('#detailListe button.eigen', { hasText: 'Teststeckleiste' }).click();
    const r = await ed(() => {
      const e = window.aufmassApp.editor, el = e.elemente[0], q = el.punkte;
      const breite = Math.max(...q.map(x => x[0])) - Math.min(...q.map(x => x[0]));
      const spalt = (i) => Math.round(Math.hypot(q[i + 1][0] - q[i][0], q[i + 1][1] - q[i][1]));
      const vor = { n: e.elemente.length, punkte: q.length, breite: Math.round(breite), spalte: el.ohneMass.map(spalt) };
      // an der Ecke auf das Dreifache ziehen
      const rahmen = e.auswahlRahmen(), a = { skalieren: 'se', rahmen, orig: e.auswahl.map(x => JSON.parse(JSON.stringify(x))) };
      e._skalieren(a, [rahmen.minX + 3 * (rahmen.maxX - rahmen.minX), rahmen.minY + 3 * (rahmen.maxY - rahmen.minY)]);
      e._spaltHalten(a.orig);
      const q2 = e.elemente[0].punkte;
      const sp2 = e.elemente[0].ohneMass.map(i => Math.round(Math.hypot(q2[i + 1][0] - q2[i][0], q2[i + 1][1] - q2[i][1])));
      return { vor, lang: Math.round(Math.hypot(q2[1][0] - q2[0][0], q2[1][1] - q2[0][1]) / Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) * 10) / 10, sp2 };
    });
    gleich(r.vor, { n: 1, punkte: 6, breite: 700, spalte: [36, 18] }, 'eingefügte Vorlage');
    gleich(r.sp2, [36, 18], 'Spalt nach dem Vergrößern');
  });

  await test('Korrekturstift: zwei Umschläge hintereinander, der innere liegt frei zwischen den Blechen', async () => {
    await leeren();
    await p.click('.wz[data-wz="korrektur"]');
    await strich([[600, 900], [1500, 900], [1500, 945], [1050, 945], [1050, 915], [1250, 915]], 8);
    const r = await ed(() => {
      const el = window.aufmassApp.editor.elemente[0], q = el.punkte;
      return { typ: el.typ, n: q.length, ohne: el.ohneMass, y: [q[0][1], q[2][1], q[4][1]].map(v => Math.round(v - q[0][1])) };
    });
    gleich(r, { typ: 'linienzug', n: 6, ohne: [1, 3], y: [0, 36, 18] }, 'doppelter Umschlag');
  });

  await test('Druckschrift: erkannte Zahl ersetzt die Handschrift, Zurück bringt sie wieder, Knopf wandelt den Bestand', async () => {
    await leeren();
    await ed(() => { window.aufmassApp.druckschriftSetzen(true); window.aufmassApp.druckWartenSetzen(600); });
    await ed(() => window.aufmassApp.editor.einfuegen([{ typ: 'linienzug', punkte: [[0, 0], [0, 900], [1200, 900]], farbe: '#111111', breite: 8 }]));
    await p.keyboard.press('Escape'); await p.click('[data-wz=stift]');
    const el = await ed(() => window.aufmassApp.editor.elemente[0].punkte);
    const h = 110, mx = (el[1][0] + el[2][0]) / 2, my = el[1][1];
    const stand = () => ed(() => { const e = window.aufmassApp.editor, t = e.elemente.find(x => x.typ === 'linienzug'); return { masse: t.masse || {}, hand: Object.keys(t.masseHand || {}).length, striche: e.elemente.filter(x => x.typ === 'strich').length, laenge: t.laenge || null, druck: (e._mLabels || []).filter(l => !l.offen).length }; });
    await schreibe('15', mx - h * 0.8, my + 50, h);
    await p.waitForTimeout(900);
    let z = await stand();
    wahr(z.hand === 1 && z.striche === 2, 'Handschrift bleibt zuerst stehen');
    await p.waitForTimeout(1200);
    z = await stand();
    gleich([z.masse[1], z.hand, z.striche, z.druck], [15, 0, 0, 1], 'Zahl in Druckschrift, Striche weg');
    // Zurück bringt die Handschrift wieder, der Knopf für den Bestand wandelt sie erneut um
    await p.click('#btnZurueck'); await p.waitForTimeout(200);
    z = await stand();
    gleich([z.masse[1], z.hand, z.striche], [15, 1, 2], 'Zurück: Handschrift wieder da');
    wahr(await p.isVisible('#btnDruckAlle'), 'Knopf "Maße in Druck" fehlt');
    await p.click('#btnDruckAlle'); await p.waitForTimeout(200);
    z = await stand();
    gleich([z.masse[1], z.hand, z.striche], [15, 0, 0], 'Bestand umgewandelt');
    wahr(!(await p.isVisible('#btnDruckAlle')), 'Knopf bleibt sichtbar');
    // Unerkanntes bleibt stehen: eine Wellenlinie allein ist kein Maß
    const welle = (x, y, b, a) => Array.from({ length: 25 }, (_, i) => [x + b * i / 24, y - a * Math.sin(i / 24 * 4 * Math.PI)]);
    await strich(welle(1700, 300, 90, 16), 1);
    await p.waitForTimeout(1600);
    gleich((await stand()).striche, 1, 'Unerkanntes bleibt');
    await p.click('#btnZurueck');
    // Länge mit Wellenlinie: Zahl und Zeichen verschwinden, L bleibt
    const x0 = el[2][0] + 150, y0 = el[0][1] + 300;
    await schreibe('15', x0, y0, h);
    await strich(welle(x0 + h * 1.75, y0 + h * 0.8, h * 0.8, h * 0.14), 1);
    await p.waitForTimeout(2000);
    z = await stand();
    gleich([z.laenge, z.striche, z.masse[1]], [15, 0, 15], 'Länge übernommen, Handschrift weg');
    // Zeichen erst, nachdem die Zahl schon gedruckt ist
    const x3 = el[2][0] - 400, y3 = el[2][1] - 170; // v76: direkt über dem unteren Schenkel
    await schreibe('3', x3, y3, h);
    await p.waitForTimeout(2000);
    z = await stand();
    wahr(z.striche === 0 && Object.values(z.masse).includes(3), '3 steht gedruckt am Schenkel');
    await strich(welle(x3 + h * 0.9, y3 + h * 0.8, h * 0.8, h * 0.14), 1);
    await p.waitForTimeout(2000);
    z = await stand();
    gleich([z.laenge, z.striche, Object.values(z.masse).includes(3)], [3, 0, false], 'Nachgesetztes Meter-Zeichen');
    // gedruckte Zahl antippen öffnet das Maßfenster
    await ed(() => { const e = window.aufmassApp.editor; e.schenkelMassSetzen(e.elemente[0], 1, 15); });
    const l = await ed(() => { const q = window.aufmassApp.editor._mLabels[0]; return [(q.minX + q.maxX) / 2, (q.minY + q.maxY) / 2]; });
    wahr(await ed((l) => !!window.aufmassApp.editor._massZahlBei(l), l), 'gedruckte Zahl nicht antippbar');
    // Schalter aus: Handschrift bleibt
    await p.click('#btnDruck');
    const el2 = await ed(() => window.aufmassApp.editor.elemente[0].punkte); // die Zeichnung ist den Maßen gefolgt
    await schreibe('2', el2[0][0] - 160, (el2[0][1] + el2[1][1]) / 2 - h / 2, h);
    await p.waitForTimeout(1800);
    z = await stand();
    gleich([z.masse[0], z.hand, z.striche], [2, 1, 1], 'Schalter aus: Handschrift bleibt');
    await ed(() => { window.aufmassApp.druckschriftSetzen(false); window.aufmassApp.druckWartenSetzen(1000); });
  });

  await test('Gesamtlänge: nur mit Schalter, Seiten in Metern, cm wird umgerechnet, Summe als Länge an ein Kantteil', async () => {
    await leeren();
    const r0 = await ed(async () => {
      const m = await import('./js/zuschnitt.js');
      const e = window.aufmassApp.editor;
      e.einfuegen([{ typ: 'linienzug', punkte: [[300, 500], [1100, 500], [1100, 1000], [300, 1000], [300, 500]], farbe: '#111111', breite: 8 }]);
      const u = e.elemente[e.elemente.length - 1];
      e.elemente.push({ typ: 'linienzug', punkte: [[1900, 500], [1900, 900], [2400, 900]], farbe: '#111111', breite: 8 });
      e.auswahl = [u]; e._auswahlMelden(); e.zeichnen();
      return { p: u.punkte, vorher: e.auswahlSumme(), labels: e._sLabels.length,
        meter: [m.meterAus('12,5'), m.meterAus('250 cm'), m.meterAus('250'), m.meterAus('99'), m.meterAus('3 m'), m.meterAus('x')] };
    });
    gleich(r0.vorher, false, 'ab Werk aus'); gleich(r0.labels, 0, 'ohne Schalter keine Summe');
    gleich(r0.meter, [{ wert: 12.5, frage: false }, { wert: 2.5, frage: false }, { wert: 2.5, frage: false }, { wert: 0.99, frage: false }, { wert: 3, frage: false }, null], 'Meter-Eingabe (v59: ohne Komma Zentimeter)');
    const u = r0.p;
    wahr(await p.isVisible('#auswahlSumme'), 'Schalter Gesamtlänge fehlt');
    await p.click('#auswahlSumme');
    const um = () => ed(() => { const e = window.aufmassApp.editor, x = e.elemente.find(q => q.punkte.length === 5); return { ...e.umrissSumme(x), an: !!x.summe, seiten: x.seiten || {}, aus: x.seitenAus || [], labels: e._sLabels.length }; });
    let z = await um();
    gleich([z.an, z.labels, z.gesamt], [true, 1, 4], 'Schalter ein');
    await p.keyboard.press('Escape'); await p.click('[data-wz=stift]');
    // Seite antippen: Fenster in Metern
    const tipp = async (i) => { await p.mouse.click(...await S((u[i][0] + u[i + 1][0]) / 2, (u[i][1] + u[i + 1][1]) / 2)); await p.waitForSelector('#dlgMass[open]'); };
    await tipp(0);
    gleich(await p.textContent('#massTitel'), 'Länge dieser Seite', 'Fenstertitel');
    await p.fill('#massEingabe', '4,5'); await p.click('#massOk');
    await tipp(1);
    await p.fill('#massEingabe', '250 cm'); await p.click('#massOk');
    z = await um();
    gleich([z.seiten[0], z.seiten[1], z.summe, z.anzahl], [4.5, 2.5, 7, 2], 'getippt, cm umgerechnet');
    // ganze Zahl ab 100: gilt als Zentimeter (v58, vorher Rückfrage)
    await tipp(3);
    await p.fill('#massEingabe', '300'); await p.click('#massOk');
    await p.waitForTimeout(250);
    wahr(!(await p.$('#dlgFrage[open]')), 'keine Rückfrage mehr (v58)');
    z = await um();
    gleich([z.seiten[3], z.summe], [3, 10], '300 gilt als Zentimeter');
    // Zahl danebenschreiben: Meter an der nächsten Seite, Kantteil bleibt ohne Maß
    await ed(() => { window.aufmassApp.druckschriftSetzen(true); window.aufmassApp.druckWartenSetzen(500); });
    await schreibe('5', (u[2][0] + u[3][0]) / 2 - 44, u[2][1] + 50, 110);
    await p.waitForTimeout(2000);
    z = await um();
    gleich([z.seiten[2], z.summe, z.anzahl], [0.05, 10.05, 4], 'geschriebene Seite (5 = 5 cm)');
    gleich(await ed(() => { const e = window.aufmassApp.editor; return [e.elemente.filter(x => x.typ === 'strich').length, Object.keys(e.elemente.find(q => q.punkte.length === 3).masse || {}).length]; }), [0, 0], 'Handschrift ersetzt, Kantteil unberührt');
    await ed(() => { window.aufmassApp.druckschriftSetzen(false); window.aufmassApp.druckWartenSetzen(1000); });
    // Seite ausnehmen
    await tipp(1);
    await p.check('#massAus'); await p.click('#massOk');
    z = await um();
    gleich([z.summe, z.anzahl, z.gesamt, z.aus], [7.55, 3, 3, [1]], 'Seite zählt nicht mit');
    // Summe antippen: als Länge an das Kantteil
    const s = await ed(() => { const q = window.aufmassApp.editor._sLabels[0]; return [(q.minX + q.maxX) / 2, (q.minY + q.maxY) / 2]; });
    await p.mouse.click(...await S(...s));
    await p.waitForSelector('#dlgSumme[open]');
    gleich(await p.locator('#summeListe button').count(), 1, 'ein Kantteil zur Wahl');
    await p.click('#summeListe button');
    gleich(await ed(() => window.aufmassApp.editor.elemente.find(q => q.punkte.length === 3).laenge), 7.55, 'Summe als Länge');
    // im PDF steht die Summe, nach dem Ausschalten nicht mehr; die Maße bleiben
    const text = () => ed(() => { const e = window.aufmassApp.editor, t = []; const c = new Proxy({}, { get: (_, k) => k === 'fillText' ? (x) => t.push(String(x)) : k === 'measureText' ? () => ({ width: 100 }) : () => {} , set: () => true }); e._zuschnittZeichnen(c); e.zeichnen(); return t.join('|'); });
    wahr(/Summe = 7,55 m \(3 von 3 Seiten\)/.test(await text()), 'Summe wird nicht gezeichnet');
    await ed(() => { const e = window.aufmassApp.editor; e.auswahl = [e.elemente.find(q => q.punkte.length === 5)]; e.auswahlSummeSetzen(false); e.auswahl = []; e._auswahlMelden(); });
    z = await um();
    gleich([z.an, z.labels, z.seiten[0]], [false, 0, 4.5], 'Schalter aus: Summe weg, Maße bleiben');
    wahr(!/Summe/.test(await text()), 'Summe steht trotz Schalter aus');
  });

  await test('Winkel, KONISCH und Infos: Biegewinkel in ganzen Grad, Stempel per Schalter, Infos als PDF-Notiz', async () => {
    await leeren();
    // Tropfblech: oben 9,5 bei 35,2 Grad Dachneigung, unten 4 senkrecht, Tropfkante 1,5 um 45 Grad zurück
    const a = 35.2 * Math.PI / 180, r = Math.PI / 4, S = 50;
    const p2 = [9.5 * S * Math.cos(a), 9.5 * S * Math.sin(a)], p3 = [p2[0], p2[1] + 4 * S], p4 = [p3[0] - 1.5 * S * Math.cos(r), p3[1] - 1.5 * S * Math.sin(r)];
    await ed((pts) => window.aufmassApp.editor.einfuegen([{ typ: 'linienzug', punkte: pts, farbe: '#111111', breite: 8, masse: { 0: 9.5, 1: 4, 2: 1.5 } }]), [[0, 0], p2, p3, p4]);
    const winkel = await ed(async () => { const m = await import('./js/winkel.js'); const e = window.aufmassApp.editor; return m.biegungen(e.elemente[0].punkte).map(b => m.biegewinkelText(b.grad)); });
    gleich(winkel, ['55°', '135°'], 'Biegewinkel');
    gleich(await ed(() => window.aufmassApp.editor._wLabels.length), 2, 'Winkelscheiben am Blatt');
    // Maßzahl 1,5 außen: nicht zwischen der Tropfkante und dem senkrechten Schenkel
    const m15 = await ed(() => { const l = window.aufmassApp.editor._mLabels.find(x => x.i === 2); return [(l.minX + l.maxX) / 2, (l.minY + l.maxY) / 2]; });
    wahr(m15[1] > p4[1], '1,5 steht nicht außen');
    gleich(await ed(() => window.aufmassApp.editor.auswahlKonisch()), false, 'eingefügtes Teil ist markiert, nicht konisch');
    wahr(!(await p.isHidden('#auswahlKonisch')), 'Schalter konisch fehlt');
    await p.click('#auswahlKonisch');
    gleich(await ed(() => window.aufmassApp.editor.elemente[0].konisch), true, 'konisch gesetzt');
    gleich(await p.textContent('#auswahlKonisch'), 'Konisch aus', 'Schalter zeigt aus');
    await ed(() => window.aufmassApp.editor.kopfSetzen({ infos: 'Verlegerichtung links nach rechts' }));
    await p.check('#spPdf');
    const pdf = await ed(async () => { const d = (await window.aufmassApp.dateienErzeugen()).find(x => x.name.endsWith('.pdf')); return new TextDecoder('latin1').decode(await d.blob.arrayBuffer()); });
    wahr(/\/Annots \[<< \/Type \/Annot \/Subtype \/Text/.test(pdf), 'Notiz fehlt im PDF');
    wahr(!/\/F 4/.test(pdf), 'Notiz würde gedruckt');
    await ed(() => window.aufmassApp.editor.kopfSetzen({ infos: '' }));
    const ohne = await ed(async () => { const d = (await window.aufmassApp.dateienErzeugen()).find(x => x.name.endsWith('.pdf')); return new TextDecoder('latin1').decode(await d.blob.arrayBuffer()); });
    wahr(!/\/Annots/.test(ohne), 'ohne Infos keine Notiz');
    await leeren();
  });

  await test('Knopf am Stift: gedrückt radiert der Stift, losgelassen gilt wieder das Werkzeug von vorher', async () => {
    await leeren();
    await p.click('[data-wz=stift]');
    await strich([[400, 600], [700, 650], [1000, 600]]);
    await strich([[400, 1000], [700, 1050], [1000, 1000]]);
    gleich(await ed(() => window.aufmassApp.editor.elemente.length), 2, 'zwei Striche');
    const r = await ed(() => {
      const e = window.aufmassApp.editor, c = e.canvas, b = c.getBoundingClientRect(), v = e.view;
      const halten = c.setPointerCapture; c.setPointerCapture = () => {};
      const ev = (x, y, buttons, button) => ({ pointerId: 77, pointerType: 'pen', clientX: b.left + v.ox + x * v.s, clientY: b.top + v.oy + y * v.s, buttons, button, pressure: 0.5, preventDefault() {} });
      e._down(ev(700, 650, 2, 2));
      const waehrend = [e.stiftRadiert, document.querySelector('.wz.aktiv').dataset.wz];
      e._up(ev(700, 650, 0, 2));
      c.setPointerCapture = halten;
      return { waehrend, danach: e.stiftRadiert, werkzeug: e.werkzeug, anzahl: e.elemente.length };
    });
    gleich(r.waehrend, [true, 'radierer'], 'Anzeige während des Radierens');
    gleich([r.danach, r.werkzeug, r.anzahl], [false, 'stift', 1], 'ein Strich gelöscht, Werkzeug wie vorher');
    await p.waitForTimeout(50);
    gleich(await ed(() => document.querySelector('.wz.aktiv').dataset.wz), 'stift', 'Leiste zeigt wieder Freihand');
    // ohne Knopf zeichnet der Stift weiter
    await strich([[400, 1300], [700, 1350], [1000, 1300]]);
    gleich(await ed(() => window.aufmassApp.editor.elemente.length), 2, 'Stift zeichnet wieder');
    await p.click('#btnZurueck'); await p.click('#btnZurueck');
    gleich(await ed(() => window.aufmassApp.editor.elemente.length), 2, 'Zurück holt den radierten Strich');
  });

  await test('Haltefeld Radieren ist entfallen (v56). Menü-Befehl als Maus zählt nach Stiftkontakt', async () => {
    await leeren();
    await p.click('[data-wz=stift]');
    await strich([[400, 600], [700, 650], [1000, 600]]);
    const r = await ed(() => {
      const e = window.aufmassApp.editor, c = e.canvas, b = c.getBoundingClientRect(), v = e.view;
      c.setPointerCapture = () => {};
      const ev = (x, y, buttons) => ({ pointerId: 79, pointerType: 'pen', clientX: b.left + v.ox + x * v.s, clientY: b.top + v.oy + y * v.s, buttons, button: buttons ? 0 : -1, pressure: 0.5, preventDefault() {} });
      const erg = { feld: !!document.getElementById('halteRadieren') };
      // Menü-Befehl als Maus gemeldet, kurz nach dem Stift: schaltet um. Ohne Stiftkontakt (echte Maus): nicht.
      const menue = (typ) => c.dispatchEvent(new PointerEvent('contextmenu', { pointerType: typ, bubbles: true, cancelable: true }));
      e._knopfZeit = 0; e._knopfTipp = null; e._stiftZeit = Date.now();
      menue('mouse');
      erg.maus = e.werkzeug;
      e._knopfZeit = 0; menue('mouse');
      erg.zurueck = e.werkzeug;
      e._knopfZeit = 0; e._stiftZeit = 0; menue('mouse');
      erg.echteMaus = e.werkzeug;
      return erg;
    });
    gleich(r.feld, false, 'Haltefeld ist nicht mehr auf dem Blatt');
    gleich([r.maus, r.zurueck, r.echteMaus], ['radierer', 'stift', 'stift'], 'Menü-Befehl als Maus');
  });

  await test('Knopf am Stift als Menü-Befehl: Knopf plus Tipp schaltet den Radierer an und aus, der Tipp hinterlässt nichts', async () => {
    await leeren();
    await p.click('[data-wz=stift]');
    await strich([[400, 600], [700, 650], [1000, 600]]);
    const r = await ed(() => {
      const e = window.aufmassApp.editor, c = e.canvas, b = c.getBoundingClientRect(), v = e.view;
      const halten = c.setPointerCapture; c.setPointerCapture = () => {};
      const ev = (x, y, buttons) => ({ pointerId: 78, pointerType: 'pen', clientX: b.left + v.ox + x * v.s, clientY: b.top + v.oy + y * v.s, buttons, button: buttons ? 0 : -1, pressure: 0.5, preventDefault() {} });
      const menue = (typ) => c.dispatchEvent(new PointerEvent('contextmenu', { pointerType: typ, bubbles: true, cancelable: true }));
      const erg = {};
      // Tipp auf eine freie Stelle setzt einen Punkt, danach kommt der Menü-Befehl
      e._down(ev(1500, 1500, 1)); e._up(ev(1500, 1500, 0));
      erg.mitPunkt = e.elemente.length;
      erg.unterdrueckt = !menue('pen');
      erg.an = [e.werkzeug, e.elemente.length, document.querySelector('.wz.aktiv').dataset.wz];
      // Finger lange halten schaltet nicht um
      e._stiftZeit = 0; e._knopfZeit = 0;
      menue('touch');
      erg.finger = e.werkzeug;
      // Zurückschalten: Tipp mit dem Radierer auf den Strich würde ihn löschen, das wird zurückgenommen
      e._down(ev(700, 650, 1)); e._up(ev(700, 650, 0));
      erg.radiert = e.elemente.length;
      menue('pen');
      erg.aus = [e.werkzeug, e.elemente.length];
      // Menü-Befehl während des Strichs: Strich wird verworfen
      e._knopfZeit = 0;
      e._down(ev(400, 1000, 1)); e._move(ev(420, 1005, 1));
      menue('pen');
      e._up(ev(420, 1005, 0));
      erg.waehrend = [e.werkzeug, e.elemente.length];
      e._knopfZeit = 0; e._knopfTipp = null; menue('pen');
      erg.ende = e.werkzeug;
      c.setPointerCapture = halten;
      return erg;
    });
    gleich(r.mitPunkt, 2, 'Tipp setzt zunächst einen Punkt');
    wahr(r.unterdrueckt, 'Menü des Tablets wird unterdrückt');
    gleich(r.an, ['radierer', 1, 'radierer'], 'Radierer an, Punkt wieder weg, Leiste zeigt es');
    gleich(r.finger, 'radierer', 'Finger schaltet nicht um');
    gleich(r.radiert, 0, 'Tipp mit dem Radierer löscht zunächst');
    gleich(r.aus, ['stift', 1], 'zurück auf Freihand, der Strich ist wieder da');
    gleich(r.waehrend, ['radierer', 1], 'Strich verworfen, Radierer an');
    gleich(r.ende, 'stift', 'am Ende wieder Freihand');
    await leeren();
  });

  await test('Winkelscheiben und Maßzahlen überdecken sich nicht (kurzer Schenkel zwischen zwei Biegungen)', async () => {
    await p.reload(); await p.waitForFunction(() => window.aufmassApp); await p.waitForTimeout(300);
    const r = await ed(() => {
      const e = window.aufmassApp.editor;
      e.elemente.push(
        { typ: 'linienzug', punkte: [[700, 600], [700, 900], [757, 957], [757, 1400], [739, 1400], [739, 1300]], ohneMass: [3], farbe: '#111111', breite: 8, masse: { 0: 13, 1: 2, 2: 20, 4: 2 }, masseHand: {} },
        { typ: 'linienzug', punkte: [[1300, 870], [1265, 815], [1245, 635], [1770, 675], [1790, 870], [1755, 920]], ohneMass: [], farbe: '#111111', breite: 8, masse: { 0: 2, 1: 8, 2: 23, 3: 10, 4: 2 }, masseHand: {} });
      e.zeichnen();
      const w = e._wLabels, m = e._mLabels; let zw = 0, ww = 0;
      for (const x of m) for (const y of w) if (x.minX < y.maxX && x.maxX > y.minX && x.minY < y.maxY && x.maxY > y.minY) zw++;
      const mitte = (l) => [(l.minX + l.maxX) / 2, (l.minY + l.maxY) / 2];
      for (let i = 0; i < w.length; i++) for (let j = i + 1; j < w.length; j++) { const a = mitte(w[i]), b = mitte(w[j]); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 72) ww++; }
      // v48: jede Zahl steht nah an ihrem Schenkel (Mitte oder freies Ende), kein Hilfsstrich einer Scheibe läuft durch eine Zahl
      let fern = 0, kreuz = 0;
      for (const x of m) {
        const q = x.el.punkte, a = q[x.i], b = q[x.i + 1], c = mitte(x);
        const d = Math.min(Math.hypot(c[0] - (a[0] + b[0]) / 2, c[1] - (a[1] + b[1]) / 2), Math.hypot(c[0] - a[0], c[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1]));
        if (d > 110) fern++;
      }
      for (const y of w) {
        if (!y.strich) continue;
        const c = mitte(y);
        for (let t = 1; t < 40; t++) { const px = y.px + (c[0] - y.px) * t / 40, py = y.py + (c[1] - y.py) * t / 40; if (m.some(x => px > x.minX && px < x.maxX && py > x.minY && py < x.maxY)) { kreuz++; break; } }
      }
      return { scheiben: w.length >= 6, zahlen: m.length >= 9, zw, ww, fern, kreuz, radius: w[0].r };
    });
    gleich(r, { scheiben: true, zahlen: true, zw: 0, ww: 0, fern: 0, kreuz: 0, radius: 36 }, 'Überdeckungen');
    // Scheibe von Hand ziehen: Lage wird am Teil gespeichert, kurzer Tipp öffnet weiter das Winkelfeld
    await p.click('[data-wz=stift]');
    const n0 = await ed(() => window.aufmassApp.editor.elemente.filter(x => x.typ === 'strich').length);
    const sm = await ed(() => { const l = window.aufmassApp.editor._wLabels[0]; return [(l.minX + l.maxX) / 2, (l.minY + l.maxY) / 2, l.ecke]; });
    const [ax, ay] = await S(sm[0], sm[1]), [bx, by] = await S(sm[0] - 200, sm[1] - 150);
    await p.mouse.move(ax, ay); await p.mouse.down(); await p.mouse.move((ax + bx) / 2, (ay + by) / 2, { steps: 4 }); await p.mouse.move(bx, by, { steps: 4 }); await p.mouse.up();
    const nach = await ed((ecke) => { const e = window.aufmassApp.editor, l = e._wLabels[0]; return { off: !!l.el.wOff?.[ecke], m: [(l.minX + l.maxX) / 2, (l.minY + l.maxY) / 2], n: e.elemente.filter(x => x.typ === 'strich').length, dlg: document.getElementById('dlgMass').open }; }, sm[2]);
    wahr(nach.off && Math.abs(nach.m[0] - (sm[0] - 200)) < 6 && Math.abs(nach.m[1] - (sm[1] - 150)) < 6 && nach.n === n0 && !nach.dlg, 'Scheibe verschoben: ' + JSON.stringify(nach));
    await ed(() => { const e = window.aufmassApp.editor; e.elemente.length = 0; e.zeichnen(); });
  });

  await test('Winkel an einem Teil mit runder Biegung: spitze Ecke lässt sich ändern, Bogen und Maße bleiben', async () => {
    await leeren();
    const r = await ed(async () => {
      const w = await import('./js/winkel.js');
      const e = window.aufmassApp.editor;
      // Schenkel, Ecke mit 60 Grad, Schenkel, runde Biegung (Bogenmitte Index 3), Schenkel
      e.einfuegen([{ typ: 'linienzug', punkte: [[400, 1000], [800, 1000], [1000, 654], [1150, 560], [1300, 654]], rund: [3], farbe: '#111111', breite: 8 }]);
      const el = e.elemente[0];
      e.schenkelMassSetzen(el, 0, 10); e.schenkelMassSetzen(el, 1, 10);
      e.zeichnen();
      const vor = w.biegungen(el.punkte, [2, 3, 4]).map(b => [b.i, Math.round(b.grad)]);
      const bogenVor = Math.hypot(el.punkte[4][0] - el.punkte[2][0], el.punkte[4][1] - el.punkte[2][1]);
      const ok = e.winkelAenderbar(el) && e.biegewinkelSetzen(el, 1, 30);
      const nach = w.biegungen(el.punkte, [2, 3, 4]).map(b => [b.i, Math.round(b.grad)]);
      const bogenNach = Math.hypot(el.punkte[4][0] - el.punkte[2][0], el.punkte[4][1] - el.punkte[2][1]);
      const laenge = Math.round(Math.hypot(el.punkte[2][0] - el.punkte[1][0], el.punkte[2][1] - el.punkte[1][1]));
      return { ok, vor, nach, bogen: Math.abs(bogenVor - bogenNach) < 1, laenge, masse: el.masse, rund: el.rund, gesperrt: e.biegewinkelSetzen(el, 2, 30) };
    });
    wahr(r.ok, 'Winkel nicht geändert');
    gleich([r.vor, r.nach], [[[1, 60]], [[1, 30]]], 'Ecke 60 Grad wird 30 Grad');
    gleich([r.bogen, r.laenge, r.masse, r.rund, r.gesperrt], [true, 400, { 0: 10, 1: 10 }, [3], false], 'Bogen, Schenkellänge und Maße bleiben; Ecke am Bogen bleibt gesperrt');
    await leeren();
  });

  await test('Winkel: Scheibe antippen ändert den Biegewinkel, geschriebene Zahl mit Grad-Zeichen auch', async () => {
    await leeren();
    await p.click('[data-wz=stift]');
    await ed(() => { const e = window.aufmassApp.editor; e.elemente.push({ typ: 'linienzug', punkte: [[400, 700], [1000, 700], [1300, 1000]], farbe: '#111111', breite: 8, masse: { 0: 20, 1: 14 } }); e._geaendert(); });
    await p.waitForTimeout(200);
    const winkel = () => ed(() => { const q = window.aufmassApp.editor.elemente[0].punkte, n = q.length; const a = Math.atan2(q[n - 2][1] - q[n - 3][1], q[n - 2][0] - q[n - 3][0]), b = Math.atan2(q[n - 1][1] - q[n - 2][1], q[n - 1][0] - q[n - 2][0]); return Math.round(Math.abs(b - a) * 180 / Math.PI * 10) / 10; });
    gleich(await winkel(), 45, 'Ausgang 45 Grad');
    const w = await ed(() => { const l = window.aufmassApp.editor._wLabels[0]; return l && { m: [(l.minX + l.maxX) / 2, (l.minY + l.maxY) / 2], ecke: l.ecke }; });
    wahr(w && w.ecke === 1, 'Scheibe an der Ecke fehlt');
    await p.mouse.click(...await S(...w.m));
    await p.waitForSelector('#dlgMass[open]');
    gleich(await p.textContent('#massTitel'), 'Biegewinkel', 'Fenstertitel');
    gleich(await p.inputValue('#massEingabe'), '45', 'bisheriger Winkel');
    await p.fill('#massEingabe', '80'); await p.click('#massOk');
    gleich(await winkel(), 80, 'Winkel getippt');
    const lang = await ed(() => { const q = window.aufmassApp.editor.elemente[0].punkte; return [Math.round(Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1])), Math.round(Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1]))]; });
    gleich(lang, [600, 424], 'Schenkellängen bleiben');
    gleich(await ed(() => window.aufmassApp.editor.elemente[0].masse), { 0: 20, 1: 14 }, 'Maße bleiben');
    await p.click('#btnZurueck');
    gleich(await winkel(), 45, 'Zurück stellt den Winkel wieder her');
    // geschrieben: "35" mit kleinem Kreis rechts oben, neben der Scheibe
    const h = 110, x0 = w.m[0] - 60, y0 = w.m[1] + 130;
    await schreibe('35', x0, y0, h);
    const kreis = Array.from({ length: 13 }, (_, i) => [x0 + h * 1.55 + 14 * Math.cos(i / 12 * 2 * Math.PI), y0 + 16 + 14 * Math.sin(i / 12 * 2 * Math.PI)]);
    await strich(kreis, 1);
    await p.waitForTimeout(2600);
    gleich(await winkel(), 35, 'Winkel geschrieben');
    gleich(await ed(() => { const e = window.aufmassApp.editor; return [e.elemente.length, e.elemente[0].masse]; }), [1, { 0: 20, 1: 14 }], 'Handschrift weg, kein Schenkelmaß daraus');
    // Freihand-Teil: Winkel setzen macht es zum geraden Zug
    await leeren();
    await strich([[400, 700], [1000, 700], [1300, 1000]], 30);
    await p.waitForTimeout(300);
    await ed(() => { const e = window.aufmassApp.editor; e.schenkelMassSetzen(e.elemente[0], 0, 20); });
    await p.waitForTimeout(200);
    const f = await ed(() => { const e = window.aufmassApp.editor, el = e.elemente[0], l = e._wLabels[0]; return { typ: el.typ, kann: e.winkelAenderbar(el), ecke: l?.ecke, ok: l ? e.biegewinkelSetzen(el, l.ecke, 60) : false, danach: el.typ, punkte: el.punkte.length }; });
    gleich([f.typ, f.kann, f.ok, f.danach, f.punkte], ['strich', true, true, 'linienzug', 3], 'Freihand-Teil');
    gleich(await winkel(), 60, 'Winkel am Freihand-Teil');
    await leeren();
  });

  await test('Maßzahlen stehen waagrecht und frei: nicht auf Linien, nicht aufeinander, Z weicht aus', async () => {
    await leeren();
    await ed(() => {
      const e = window.aufmassApp.editor;
      // schräger Schenkel, senkrechter Schenkel, Umschlag nach rechts unten zurück (wie ein Tropfblech mit Umschlag)
      e.elemente.push({ typ: 'linienzug', punkte: [[700, 600], [1100, 500], [1100, 1100], [1118, 1100], [1118, 1020]], ohneMass: [2], farbe: '#111111', breite: 8, masse: { 0: 9, 1: 26, 3: 2 } });
      e._geaendert();
    });
    await p.waitForTimeout(200);
    const r = await ed(() => {
      const e = window.aufmassApp.editor, el = e.elemente[0], labels = e._mLabels.filter(l => l.el === el);
      const aufLinie = labels.some(l => { for (let j = 0; j < el.punkte.length - 1; j++) for (let t = 0; t <= 40; t++) { const x = el.punkte[j][0] + (el.punkte[j + 1][0] - el.punkte[j][0]) * t / 40, y = el.punkte[j][1] + (el.punkte[j + 1][1] - el.punkte[j][1]) * t / 40; if (x > l.minX && x < l.maxX && y > l.minY && y < l.maxY) return true; } return false; });
      const trifft = (a, b) => a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY;
      const aufeinander = labels.some((a, i) => labels.some((b, k) => k > i && trifft(a, b)));
      const z = e._zLabels.find(l => l.el === el);
      const zAufZahl = z ? labels.some(l => trifft(l, z)) : null;
      const quer = labels.every(l => (l.maxX - l.minX) >= (l.maxY - l.minY) * 0.5); // waagrechte Schrift: nie hochkant schmal
      return { anzahl: labels.length, aufLinie, aufeinander, zAufZahl, quer };
    });
    gleich(r, { anzahl: 3, aufLinie: false, aufeinander: false, zAufZahl: false, quer: true }, 'Lage der Maßzahlen');
    // gedruckte Zahl bleibt antippbar
    const l = await ed(() => { const q = window.aufmassApp.editor._mLabels[0]; return [(q.minX + q.maxX) / 2, (q.minY + q.maxY) / 2]; });
    wahr(await ed((l) => !!window.aufmassApp.editor._massZahlBei(l), l), 'gedruckte Zahl nicht antippbar');
    await leeren();
  });

  await test('Länge nachtragen: Tipp auf Pos./Z wählt das Teil, die nächste Zahl wird L ohne Meter-Zeichen; mit Meter-Zeichen zählt das nächste Teil', async () => {
    await leeren();
    await p.click('[data-wz=stift]');
    await ed(() => { const e = window.aufmassApp.editor;
      e.elemente.push({ typ: 'linienzug', punkte: [[300, 600], [900, 600], [900, 1000]], farbe: '#111111', breite: 8, masse: { 0: 20, 1: 14 } });
      e.elemente.push({ typ: 'linienzug', punkte: [[300, 2000], [900, 2000], [900, 2400]], farbe: '#111111', breite: 8, masse: { 0: 10, 1: 5 } });
      e._geaendert(); });
    await p.waitForTimeout(200);
    const zMitte = (n) => ed((n) => { const e = window.aufmassApp.editor, q = e._zLabels.find(l => l.el === e.elemente[n]); return [(q.minX + q.maxX) / 2, (q.minY + q.maxY) / 2]; }, n);
    const stand = () => ed(() => { const e = window.aufmassApp.editor; return { l: e.elemente.slice(0, 2).map(x => x.laenge || null), wahl: e.elemente.indexOf(e.laengeGewaehlt()), n: e.elemente.length, masse: e.elemente.slice(0, 2).map(x => Object.keys(x.masse).length), frage: e._lLabels.filter(q => !(q.el.laenge > 0)).length }; });
    // Tipp auf Pos. 1 (das ältere Teil): gewählt, "L = ?" steht da
    await p.mouse.click(...await S(...await zMitte(0)));
    await p.waitForTimeout(150);
    let z = await stand();
    gleich([z.wahl, z.frage, z.n], [0, 1, 2], 'Teil 1 gewählt, L = ? sichtbar, kein Punkt auf dem Blatt');
    // Zahl weit weg vom Teil 1 und nahe an Teil 2 geschrieben, ohne Meter-Zeichen: wird trotzdem L von Teil 1
    await schreibe('15', 1300, 2100, 110);
    await p.waitForTimeout(2600);
    z = await stand();
    gleich([z.l, z.wahl, z.n, z.masse], [[0.15, null], 0, 2, [2, 2]], 'Länge (15 = 15 cm) an Teil 1, Teil bleibt für weitere Abschnitte gewählt, Handschrift weg, Schenkelmaße unberührt');
    // Tipp auf Pos. 2, dann Tipp auf "L = ?": Eingabefeld
    {
      const [tx, ty] = await S(...await zMitte(1)); // die Meldung "Länge übernommen" liegt kurz über dieser Stelle
      await p.waitForFunction(([x, y]) => document.elementFromPoint(x, y)?.tagName === 'CANVAS', [tx, ty], { timeout: 15000 });
    }
    await p.mouse.click(...await S(...await zMitte(1)));
    await p.waitForTimeout(150);
    const lq = await ed(() => { const e = window.aufmassApp.editor, q = e._lLabels.find(l => l.el === e.elemente[1]); return q && [(q.minX + q.maxX) / 2, (q.minY + q.maxY) / 2]; });
    wahr(lq, 'L = ? fehlt an Teil 2');
    await p.mouse.click(...await S(...lq));
    await p.waitForSelector('#dlgMass[open]');
    gleich(await p.textContent('#massTitel'), 'Länge des Teils', 'Fenstertitel');
    await p.fill('#massEingabe', '6,35'); await p.click('#massOk');
    z = await stand();
    gleich([z.l, z.wahl], [[0.15, 6.35], -1], 'Länge getippt, Auswahl beendet');
    // Auswahl endet beim Tipp auf eine freie Stelle, ohne Punkt auf dem Blatt
    await ed(() => { const e = window.aufmassApp.editor; e.bauteilAngabeSetzen(e.elemente[1], { laenge: null }); });
    await p.mouse.click(...await S(...await zMitte(1)));
    await p.waitForTimeout(150);
    gleich((await stand()).wahl, 1, 'Teil 2 gewählt');
    await p.mouse.click(...await S(1700, 1500));
    await p.waitForTimeout(150);
    z = await stand();
    gleich([z.wahl, z.n, z.frage], [-1, 2, 0], 'freier Tipp beendet die Auswahl');
    // Zahl mit Meter-Zeichen: v76 zählt der wartende Schenkel (sein Teil bekommt die Länge), ohne ihn das Teil, neben dem sie steht
    await ed(() => { const e = window.aufmassApp.editor; e.schenkelWaehlen(e.elemente[1], 0); });
    const welle = (x, y, b, a) => Array.from({ length: 25 }, (_, i) => [x + b * i / 24, y - a * Math.sin(i / 24 * 4 * Math.PI)]);
    await ed(() => { const e = window.aufmassApp.editor; e.bauteilAngabeSetzen(e.elemente[0], { laenge: null }); });
    await schreibe('3', 1150, 700, 110);
    await strich(welle(1150 + 110 * 0.9, 700 + 110 * 0.8, 110 * 0.8, 110 * 0.14), 1);
    await p.waitForTimeout(2600);
    z = await stand();
    gleich([z.l, z.n], [[null, 3], 2], 'Länge mit Meter-Zeichen am Teil des wartenden Schenkels');
    await ed(() => { const e = window.aufmassApp.editor; e.schenkelWaehlen(null); e.bauteilAngabeSetzen(e.elemente[1], { laenge: null }); });
    await schreibe('3', 1150, 700, 110);
    await strich(welle(1150 + 110 * 0.9, 700 + 110 * 0.8, 110 * 0.8, 110 * 0.14), 1);
    await p.waitForTimeout(2600);
    z = await stand();
    gleich([z.l, z.n], [[3, null], 2], 'Länge mit Meter-Zeichen am näheren Teil');
  });
  await test('Grundriss: Zahl mit Meter-Zeichen neben einer Seite wird Seitenmaß, auch mit flacher schräger Welle und kleiner 0 vor dem Komma', async () => {
    await leeren();
    await p.click('[data-wz=stift]');
    await ed(() => { const e = window.aufmassApp.editor;
      e.elemente.push({ typ: 'linienzug', punkte: [[300, 600], [900, 600], [900, 1000]], farbe: '#111111', breite: 8, masse: { 0: 20, 1: 14 } });
      e.elemente.push({ typ: 'linienzug', punkte: [[1900, 500], [1900, 1000], [2500, 1000], [2500, 500]], farbe: '#111111', breite: 8, kantteil: false, summe: true });
      e._geaendert(); });
    await p.waitForTimeout(200);
    // flache Welle, die schräg nach unten läuft (wie von Hand geschrieben)
    const welle = (x, y, b, a, schraeg) => Array.from({ length: 31 }, (_, i) => [x + b * i / 30, y + schraeg * i / 30 - a * Math.sin(i / 30 * 5 * Math.PI)]);
    const h = 100;
    await schreibe('2', 1990, 660, h);
    await strich(welle(1990 + h * 0.9, 660 + h * 0.75, h * 1.1, h * 0.07, h * 0.12), 1);
    await p.waitForTimeout(2600);
    const stand = () => ed(() => { const e = window.aufmassApp.editor; return { seiten: e.elemente[1].seiten || {}, l: e.elemente[0].laenge ?? null, striche: e.elemente.filter(x => x.typ === 'strich').length }; });
    let z = await stand();
    gleich([z.seiten, z.l, z.striche], [{ 0: 2 }, null, 0], 'Seitenmaß links, Profil bleibt ohne Länge, Handschrift weg');
    // 0,5 mit kleiner Null an der unteren Seite
    const x0 = 2100, y0 = 790; // über der unteren Seite; darunter steht die Anzeige der Gesamtlänge
    // der Hinweis "übernommen" darf die Schreibfläche nicht mehr verdecken
    for (const q of [[x0, y0], [x0 + 300, y0 + 120]]) { const [tx, ty] = await S(...q); await p.waitForFunction(([x, y]) => document.elementFromPoint(x, y)?.tagName === 'CANVAS', [tx, ty], { timeout: 15000 }); }
    // langsam gezogen, sonst gilt der kleine Kreis im verkleinerten Blatt als Tipp
    await strich(arc(x0 + 22, y0 + h * 0.62, 20, 26, -90, 270, 20), 3);
    await strich([[x0 + 55, y0 + h * 0.95], [x0 + 50, y0 + h * 1.12]]);
    for (const st of Z['5']) await strich(st.map(([u, w]) => [x0 + 62 + u * h, y0 + w * h]));
    await strich(welle(x0 + 62 + h * 0.85, y0 + h * 0.75, h * 1.1, h * 0.07, h * 0.1), 1);
    await p.waitForTimeout(2600);
    z = await stand();
    gleich([z.seiten, z.striche], [{ 0: 2, 1: 0.5 }, 0], '0,5 m an der unteren Seite');
  });
  await test('Zeichenmodus Grundriss: neue Linie ist Grundriss, Zahl ohne Meter-Zeichen wird Seitenlänge (ab 100 Zentimeter), Stift schreibt über Anzeigen hinweg', async () => {
    await leeren();
    await p.click('[data-wz=stift]');
    await p.click('#btnGrundriss');
    await p.waitForTimeout(100);
    await strich([[1500, 1300], [1500, 700], [2100, 700], [2100, 1300]], 6);
    await p.waitForTimeout(900);
    let z = await ed(() => { const e = window.aufmassApp.editor, el = e.elemente[0]; return [e.elemente.length, el.kantteil, el.summe, document.getElementById('btnGrundriss').classList.contains('aktiv')]; });
    gleich(z, [1, false, true, true], 'gezeichnete Linie ist Grundriss mit Seitenlängen');
    for (const q of [[1650, 760], [1950, 900]]) { const [tx, ty] = await S(...q); await p.waitForFunction(([x, y]) => document.elementFromPoint(x, y)?.tagName === 'CANVAS', [tx, ty], { timeout: 15000 }); }
    await schreibe('135', 1660, 760, 100);
    await p.waitForFunction(() => Object.values(window.aufmassApp.editor.elemente[0].seiten || {}).length > 0, null, { timeout: 8000 });
    wahr(!(await p.$('#dlgFrage[open]')), 'keine Rückfrage mehr (v58)');
    z = await ed(() => { const e = window.aufmassApp.editor; return Object.values(e.elemente[0].seiten || {}); });
    gleich(z, [1.35], '135 wird ohne Rückfrage 1,35 m an der oberen Seite');
    // Stift zieht über die Summen-Anzeige: Schrift, die Anzeige bleibt stehen
    const r = await ed(() => {
      const e = window.aufmassApp.editor, c = e.canvas, b = c.getBoundingClientRect(), v = e.view;
      e.zeichnen();
      const l = e._sLabels[0], mx = (l.minX + l.maxX) / 2, my = (l.minY + l.maxY) / 2;
      const halten = c.setPointerCapture; c.setPointerCapture = () => {};
      const ev = (x, y, buttons) => ({ pointerId: 79, pointerType: 'pen', clientX: b.left + v.ox + x * v.s, clientY: b.top + v.oy + y * v.s, buttons, button: 0, pressure: 0.5, preventDefault() {} });
      const vor = e.elemente.filter(x => x.typ === 'strich').length;
      e._down(ev(mx - 40, my, 1)); e._move(ev(mx, my + 30, 1)); e._move(ev(mx + 40, my, 1)); e._up(ev(mx + 40, my, 0));
      c.setPointerCapture = halten;
      return { neu: e.elemente.filter(x => x.typ === 'strich').length - vor, zOff: e.elemente[0].zOff || null };
    });
    gleich([r.neu, r.zOff], [1, null], 'Strich entsteht, Anzeige nicht verschoben');
    await p.click('#btnGrundriss');
    await leeren();
    await strich([[400, 700], [400, 1100], [900, 1100]], 6);
    await p.waitForTimeout(300);
    gleich(await ed(() => { const el = window.aufmassApp.editor.elemente[0]; return [el.kantteil ?? null, el.summe ?? null]; }), [null, null], 'Modus aus: Linie ist wieder Profil');
    await leeren();
  });
  await test('Abschnitte: mehrere Längen an einem Profil, geschrieben nacheinander und als 3 x 5, Liste zum Ändern, Kantliste', async () => {
    await leeren();
    await p.click('[data-wz=stift]');
    await ed(() => { const e = window.aufmassApp.editor;
      e.elemente.push({ typ: 'linienzug', punkte: [[300, 600], [900, 600], [900, 1000]], farbe: '#111111', breite: 8, masse: { 0: 20, 1: 14 } });
      e._geaendert(); });
    await p.waitForTimeout(200);
    const stand = () => ed(() => { const e = window.aufmassApp.editor, el = e.elemente[0], k = e.kantliste()[0]; return { ab: e.abschnitte(el).map(a => [a.stueck, a.laenge]), l: el.laenge ?? null, st: el.stueck ?? null, n: e.elemente.length, k: [k.stueck, k.laenge, k.meter, k.flaeche], wahl: e.laengeGewaehlt() === el }; });
    const zM = await ed(() => { const q = window.aufmassApp.editor._zLabels[0]; return [(q.minX + q.maxX) / 2, (q.minY + q.maxY) / 2]; });
    await p.mouse.click(...await S(...zM));
    await p.waitForTimeout(150);
    const h = 110;
    await schreibe('2', 400, 1300, h);
    await p.waitForTimeout(2600);
    let z = await stand();
    gleich([z.ab, z.l, z.wahl, z.n], [[[1, 0.02]], 0.02, true, 1], 'erste Länge (2 = 2 cm), Teil bleibt gewählt');
    await schreibe('1', 400, 1600, h);
    await p.waitForTimeout(2600);
    z = await stand();
    gleich([z.ab, z.l, z.wahl, z.n], [[[1, 0.02], [1, 0.01]], null, true, 1], 'zweiter Abschnitt angehängt');
    // 3 x 5: Stückzahl, zwei gekreuzte Striche, Länge
    const x0 = 400, y0 = 1900;
    await schreibe('3', x0, y0, h);
    await strich([[x0 + h * 0.85, y0 + h * 0.45], [x0 + h * 1.25, y0 + h * 0.9]], 3);
    await strich([[x0 + h * 1.25, y0 + h * 0.45], [x0 + h * 0.85, y0 + h * 0.9]], 3);
    await schreibe('5', x0 + h * 1.55, y0, h);
    await p.waitForTimeout(2600);
    z = await stand();
    gleich([z.ab, z.n, z.k], [[[1, 0.02], [1, 0.01], [3, 0.05]], 1, [5, null, 0.18, 0.061]], 'drei Abschnitte, Kantliste: 5 Stück, 0,18 m');
    // Tipp auf die Längenzeile: Liste, einen Abschnitt ändern, einen entfernen
    const lq = await ed(() => { const q = window.aufmassApp.editor._lLabels[0]; return [(q.minX + q.maxX) / 2, (q.minY + q.maxY) / 2]; });
    { const [tx, ty] = await S(...lq); await p.waitForFunction(([x, y]) => document.elementFromPoint(x, y)?.tagName === 'CANVAS', [tx, ty], { timeout: 15000 }); }
    await p.mouse.click(...await S(...lq));
    await p.waitForSelector('#dlgAbschnitte[open]');
    gleich(await p.locator('#abschnittListe .zeile').count(), 3, 'drei Zeilen in der Liste');
    await p.locator('#abschnittListe .zeile').nth(0).locator('.la').fill('4,0');
    await p.locator('#abschnittListe .zeile').nth(1).locator('button').click();
    await p.click('#abschnittOk');
    z = await stand();
    gleich([z.ab, z.wahl], [[[1, 4], [3, 0.05]], false], 'Liste übernommen (4,0 = 4 m)');
    // PDF-Kantliste zeichnet die Abschnitte ohne Fehler; eine einzelne Länge ersetzt die Abschnitte wieder
    await ed(() => { const e = window.aufmassApp.editor, c = document.createElement('canvas'); c.width = 400; c.height = 400; e._kantlisteZeichnen(c.getContext('2d'), 0); });
    await ed(() => { const e = window.aufmassApp.editor; e.abschnitteSetzen(e.elemente[0], [{ stueck: 2, laenge: 3 }]); });
    z = await stand();
    gleich([z.ab, z.l, z.st, z.k], [[[2, 3]], 3, 2, [2, 3, 6, 2.04]], 'ein Abschnitt wird wieder Länge und Stück');
  });
  await test('Mini-Schenkel v62: doppelt gezogener Schenkel am Ende und Stummel verschwinden beim Öffnen, Maße bleiben an ihren Schenkeln, Umschlag bleibt', async () => {
    await leeren();
    const r = await ed(async () => {
      const m = await import('./js/zuschnitt.js');
      const e = window.aufmassApp.editor, d = e.daten();
      d.elemente = [
        // vorn doppelt gezogen (Punkt 2 liegt auf Punkt 0), hinten ein Stummel von 0,3 Einheiten
        { typ: 'linienzug', punkte: [[100, 100], [110, 85], [100, 100], [140, 108], [120, 400], [120, 400.3], [120, 430]], farbe: '#111111', breite: 8, ohneMass: [], kantteil: true, masse: { 2: 2.5, 3: 23 }, masseHand: {}, wOff: { 3: [40, -70] } },
        // echter Umschlag mit Verbinder: bleibt, wie er ist
        { typ: 'linienzug', punkte: [[600, 100], [600, 400], [582, 400], [582, 320]], farbe: '#111111', breite: 8, ohneMass: [1], masse: { 0: 30, 2: 2 }, masseHand: {} },
      ];
      e.laden(d);
      const a = e.elemente[0], b = e.elemente[1];
      const vor = m.zuschnitt(a, e.elemente), start0 = [...a.punkte[0]]; // v68: danach folgt die Zeichnung den Maßen
      e.schenkelMassSetzen(a, 0, 1.5); e.schenkelMassSetzen(a, 3, 2);
      const nach = m.zuschnitt(a, e.elemente);
      return { n: a.punkte.length, start: start0, masse: a.masse, wOff: a.wOff, fehltVor: vor.fehlend, summe: nach.summe, fehlt: nach.fehlend, b: [b.punkte.length, b.ohneMass, m.zuschnitt(b, e.elemente).summe] };
    });
    gleich([r.n, r.start, r.fehltVor], [5, [110, 85], 2], 'fünf Punkte, Anfang ist die Spitze des neuen Schenkels, nur die zwei echten Schenkel ohne Maß');
    gleich([r.masse, r.wOff], [{ 0: 1.5, 1: 2.5, 2: 23, 3: 2 }, { 2: [40, -70] }], 'Maße und Winkelscheibe rücken mit');
    gleich([r.summe, r.fehlt, r.b], [29, 0, [4, [1], 32]], 'Z rechnet wieder, der Umschlag bleibt unberührt');
  });

  await test('Mini-Schenkel v63: doppelt gezogener Schenkel wird auch zusammengefasst, wenn einer der beiden schon ein Maß hat', async () => {
    await leeren();
    const r = await ed(async () => {
      const m = await import('./js/zuschnitt.js');
      const e = window.aufmassApp.editor, d = e.daten();
      d.elemente = [
        // vorn doppelt (hin mit Maß 1,5, zurück ohne), dann Umschlag-Verbinder; hinten doppelt, Maß am zurücklaufenden
        { typ: 'linienzug', punkte: [[805.4, 557.4], [819.7, 560.5], [805.4, 557.4], [801.5, 574.9], [840.6, 583.5], [819.6, 424.9], [830, 410], [819.6, 424.9]], farbe: '#111111', breite: 8, ohneMass: [2], kantteil: true, masse: { 0: 1.5, 3: 2.5, 4: 7, 6: 2 }, masseHand: {}, wOff: { 3: [45, -79] } },
        // widersprüchliche Maße: bleibt, wie es ist
        { typ: 'linienzug', punkte: [[100, 100], [110, 85], [100, 100], [140, 108]], farbe: '#111111', breite: 8, ohneMass: [], masse: { 0: 1.5, 1: 2 }, masseHand: {} },
      ];
      e.laden(d);
      const a = e.elemente[0], b = e.elemente[1], z = m.zuschnitt(a, e.elemente);
      return { n: a.punkte.length, masse: a.masse, ohne: a.ohneMass, wOff: a.wOff, summe: z.summe, fehlt: z.fehlend, b: b.punkte.length };
    });
    gleich([r.n, r.masse, r.ohne, r.wOff], [6, { 0: 1.5, 2: 2.5, 3: 7, 4: 2 }, [1], { 2: [45, -79] }], 'sechs Punkte, Maße bleiben, Verbinder und Winkelscheibe rücken mit');
    gleich([r.summe, r.fehlt, r.b], [13, 0, 4], 'Z rechnet; bei widersprüchlichen Maßen wird nichts angefasst');
  });

  await test('Winkel ändern v61: die Seite mit mehr Blech bleibt liegen, die kürzere dreht (Zeichnung und Form bearbeiten)', async () => {
    await leeren();
    const r = await ed(() => {
      const e = window.aufmassApp.editor;
      // kurzer Schenkel vorn (50), langer hinten (600): der lange bleibt liegen
      e.einfuegen([{ typ: 'linienzug', punkte: [[0, 0], [50, 0], [50, 600]], farbe: '#111111', breite: 8 }]);
      const a = e.elemente[e.elemente.length - 1], vorA = a.punkte.map(q => [...q]);
      const okA = e.biegewinkelSetzen(a, 1, 45);
      // langer Schenkel vorn: wie bisher bleibt der Anfang
      e.einfuegen([{ typ: 'linienzug', punkte: [[1000, 0], [1600, 0], [1600, 50]], farbe: '#111111', breite: 8 }]);
      const b = e.elemente[e.elemente.length - 1], vorB = b.punkte.map(q => [...q]);
      const okB = e.biegewinkelSetzen(b, 1, 45);
      const nah = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1;
      e.auswahl = [a]; e._auswahlMelden();
      return { okA, okB, aEnde: nah(a.punkte[1], vorA[1]) && nah(a.punkte[2], vorA[2]), aAnfang: nah(a.punkte[0], vorA[0]),
        bAnfang: nah(b.punkte[0], vorB[0]) && nah(b.punkte[1], vorB[1]), bEnde: nah(b.punkte[2], vorB[2]),
        lenA: Math.round(Math.hypot(a.punkte[1][0] - a.punkte[0][0], a.punkte[1][1] - a.punkte[0][1])), stand: [a.punkte[1], a.punkte[2]].flat().map(Math.round) };
    });
    gleich([r.okA, r.aEnde, r.aAnfang, r.lenA], [true, true, false, 50], 'langer Schenkel hinten bleibt, kurzer vorn dreht, Länge bleibt');
    gleich([r.okB, r.bAnfang, r.bEnde], [true, true, false], 'langer Schenkel vorn bleibt, kurzer hinten dreht');
    // Form bearbeiten: gleiche Regel
    await p.click('#auswahlWinkel');
    await p.waitForSelector('#dlgWinkel[open]');
    const w = p.locator('#winkelTabelle tr').nth(2).locator('input[data-leucht="winkel"]');
    await w.fill('90'); await w.blur();
    await p.click('#winkelOk');
    const t = await ed(() => {
      const e = window.aufmassApp.editor, a = e.elemente[0], q = a.punkte;
      return { ende: [Math.round(q[1][0]), Math.round(q[1][1]), Math.round(q[2][0]), Math.round(q[2][1])], recht: Math.round(Math.abs((q[1][0] - q[0][0]) * (q[2][0] - q[1][0]) + (q[1][1] - q[0][1]) * (q[2][1] - q[1][1]))) };
    });
    gleich([t.ende, t.recht], [r.stand, 0], 'Tabelle: langer Schenkel bleibt an seinem Platz, Winkel ist 90');
  });

  await test('Biegewinkel v60: 180 an der Biegung und in der Tabelle ergibt einen Umschlag, kleiner als 180 löst ihn wieder', async () => {
    await leeren();
    const r = await ed(() => {
      const e = window.aufmassApp.editor;
      e.einfuegen([{ typ: 'linienzug', punkte: [[0, 0], [400, 0], [400, 300]], farbe: '#111111', breite: 8 }]);
      const el = e.elemente[e.elemente.length - 1];
      e.schenkelMassSetzen(el, 0, 10); e.schenkelMassSetzen(el, 1, 2);
      const ok = e.biegewinkelSetzen(el, 1, 180);
      const t = e.schenkelTabelle(el);
      e.auswahl = [el]; e._auswahlMelden();
      return { ok, um: t.schenkel.map(s => !!s.umschlag), ohne: el.ohneMass, n: el.punkte.length };
    });
    gleich([r.ok, r.um, r.n], [true, [false, true], 4], '180 an der Ecke macht den zweiten Schenkel zum Umschlag');
    await p.click('#auswahlWinkel');
    await p.waitForSelector('#dlgWinkel[open]');
    const w = p.locator('#winkelTabelle tr').nth(2).locator('input[data-leucht="winkel"]');
    gleich(await w.inputValue(), '180', 'Tabelle zeigt 180 beim Umschlag');
    gleich(await p.locator('#winkelTabelle tr').nth(2).locator('input[type="checkbox"]:not([data-art])').isChecked(), true, 'Haken gesetzt');
    await w.fill('90'); await w.blur();
    gleich(await p.locator('#winkelTabelle tr').nth(2).locator('input[type="checkbox"]:not([data-art])').isChecked(), false, '90 löst den Umschlag');
    await p.locator('#winkelTabelle tr').nth(2).locator('input[data-leucht="winkel"]').fill('180');
    await p.locator('#winkelTabelle tr').nth(2).locator('input[data-leucht="winkel"]').blur();
    gleich(await p.locator('#winkelTabelle tr').nth(2).locator('input[type="checkbox"]:not([data-art])').isChecked(), true, '180 in der Tabelle setzt den Haken');
    await p.click('#winkelOk');
    const z = await ed(async () => {
      const m = await import('./js/zuschnitt.js');
      const e = window.aufmassApp.editor, el = e.elemente[e.elemente.length - 1];
      return { ohne: el.ohneMass?.length, summe: m.zuschnitt(el, e.elemente).summe };
    });
    gleich([z.ohne, z.summe], [1, 12], 'Verbinder ohne Maß, Zuschnitt zählt beide Schenkel');
  });

  await test('Längen v59: ohne Komma Zentimeter, mit Komma Meter; Zugabe 3,0 + 5 getippt und geschrieben, steht getrennt und zählt mit', async () => {
    await leeren();
    await p.click('[data-wz=stift]');
    const r = await ed(() => { const L = window.aufmassApp.test.laengeAus; return ['20', '98', '164', '20,0', '98,0', '2,5', '3,0+5', '3,0 + 5 cm', '250 cm', '3 m', 'x'].map(x => { const l = L(x); return l ? [l.laenge, l.zugabe] : null; }); });
    gleich(r, [[0.2, 0], [0.98, 0], [1.64, 0], [20, 0], [98, 0], [2.5, 0], [3, 5], [3, 5], [2.5, 0], [3, 0], null], 'Eingaben gelesen');
    await ed(() => { const e = window.aufmassApp.editor;
      e.elemente.push({ typ: 'linienzug', punkte: [[300, 600], [900, 600], [900, 1000]], farbe: '#111111', breite: 8, masse: { 0: 20, 1: 14 } }); e._geaendert(); });
    await p.waitForTimeout(200);
    const stand = () => ed(() => { const e = window.aufmassApp.editor, el = e.elemente[0], k = e.kantliste()[0]; return { ab: e.abschnitte(el).map(a => [a.stueck, a.laenge, a.zugabe || 0]), zug: el.zugabe ?? null, n: e.elemente.length, k: [k.stueck, k.laenge, k.zugabe, k.meter, k.flaeche] }; });
    // getippt im Fenster Länge
    await ed(() => window.aufmassApp.test.massDialog({ laengeVon: window.aufmassApp.editor.elemente[0], wert: null }));
    await p.waitForSelector('#dlgMass[open]');
    await p.fill('#massEingabe', '3,0+5'); await p.click('#massOk');
    let z = await stand();
    gleich([z.ab, z.zug, z.k], [[[1, 3, 5]], 5, [1, 3, 5, 3.05, 1.037]], 'getippt: 3 m + 5 cm, Meter und Fläche mit Zugabe');
    await ed(() => window.aufmassApp.test.massDialog({ laengeVon: window.aufmassApp.editor.elemente[0], wert: 3 }));
    await p.waitForSelector('#dlgMass[open]');
    gleich(await p.inputValue('#massEingabe'), '3,0 + 5', 'Fenster zeigt Meter mit Komma und die Zugabe');
    await p.fill('#massEingabe', '98'); await p.click('#massOk');
    z = await stand();
    gleich([z.ab, z.zug], [[[1, 0.98, 0]], null], '98 getippt = 98 cm, Zugabe weg');
    // geschrieben: Teil über Pos./Z wählen, dann 2 x 3 + 5 (3 ohne Komma = 3 cm)
    const zM = await ed(() => { const q = window.aufmassApp.editor._zLabels[0]; return [(q.minX + q.maxX) / 2, (q.minY + q.maxY) / 2]; });
    await p.mouse.click(...await S(...zM));
    await p.waitForTimeout(150);
    const h = 110, x0 = 400, y0 = 1500;
    await schreibe('3', x0, y0, h);
    await strich([[x0 + h * 0.85, y0 + h * 0.6], [x0 + h * 1.35, y0 + h * 0.6]], 3);
    await strich([[x0 + h * 1.1, y0 + h * 0.35], [x0 + h * 1.1, y0 + h * 0.85]], 3);
    await schreibe('5', x0 + h * 1.6, y0, h);
    await p.waitForTimeout(2600);
    z = await stand();
    gleich([z.ab, z.n], [[[1, 0.98, 0], [1, 0.03, 5]], 1], 'geschrieben 3 + 5: Abschnitt 3 cm mit Zugabe 5 cm, Handschrift weg');
    await ed(() => { const e = window.aufmassApp.editor, c = document.createElement('canvas'); c.width = 400; c.height = 400; e._kantlisteZeichnen(c.getContext('2d'), 0); });
  });
  await test('Form bearbeiten v59: bearbeiteter Schenkel oder Winkel leuchtet in der Skizze; Waagrecht, Senkrecht, 90° drehen', async () => {
    await leeren();
    await ed(() => { const e = window.aufmassApp.editor;
      e.elemente.push({ typ: 'linienzug', punkte: [[300, 600], [900, 600], [900, 1000], [1200, 1000]], farbe: '#111111', breite: 8 }); e._geaendert();
      e.werkzeug = 'auswahl'; e.auswahl = [e.elemente[0]]; e._auswahlMelden(); });
    await p.click('#auswahlWinkel');
    await p.waitForSelector('#dlgWinkel[open]');
    await p.locator('#winkelTabelle tr').nth(2).locator('input[data-leucht="laenge"]').first().focus();
    gleich(await p.locator('#winkelBild .leucht').getAttribute('data-leucht'), 'laenge', 'Schenkel leuchtet');
    await p.locator('#winkelTabelle tr').nth(3).locator('input[data-leucht="winkel"]').focus();
    gleich(await p.locator('#winkelBild .leucht').getAttribute('data-leucht'), 'winkel', 'Biegung leuchtet');
    // Ausrichten: das Teil steht schräg, "Waagrecht" legt den angetippten Schenkel waagrecht, "90° drehen" stellt ihn senkrecht
    const lage = () => ed(() => { const l = document.querySelector('#winkelBild .leucht').getAttribute('points').split(' ').map(x => x.split(',').map(Number)); return Math.round(Math.abs(Math.atan2(l[1][1] - l[0][1], l[1][0] - l[0][0]) * 180 / Math.PI)) % 180; });
    const richtung = p.locator('#winkelTabelle input[data-art="richtung"]');
    await richtung.fill('17'); await richtung.blur();
    await p.locator('#winkelTabelle tr').nth(2).locator('input[data-leucht="laenge"]').first().focus();
    await p.click('#winkelWaagrecht');
    gleich(await lage(), 0, 'angetippter Schenkel liegt waagrecht');
    await p.click('#winkelDrehen90');
    gleich(await lage(), 90, 'um 90° gedreht');
    await p.click('#winkelSenkrecht');
    gleich(await lage(), 90, 'bleibt senkrecht');
    await p.click('#winkelAbbrechen');
  });
  await test('Positionskästchen lässt sich im Freihand-Werkzeug mit dem Stift verschieben (v58)', async () => {
    await leeren();
    await p.click('[data-wz=stift]');
    await ed(() => { const e = window.aufmassApp.editor; e.elemente.push({ typ: 'linienzug', punkte: [[400, 700], [1000, 700], [1000, 1100]], farbe: '#111111', breite: 8, masse: { 0: 20, 1: 14 } }); e._geaendert(); });
    await p.waitForTimeout(200);
    const r = await ed(() => {
      const e = window.aufmassApp.editor, c = e.canvas, b = c.getBoundingClientRect(), v = e.view;
      const halten = c.setPointerCapture; c.setPointerCapture = () => {};
      const ev = (x, y, buttons) => ({ pointerId: 81, pointerType: 'pen', clientX: b.left + v.ox + x * v.s, clientY: b.top + v.oy + y * v.s, buttons, button: buttons ? 0 : -1, pressure: 0.5, preventDefault() {} });
      const l = e._zLabels[0], mx = (l.minX + l.maxX) / 2, my = (l.minY + l.maxY) / 2;
      e._down(ev(mx, my, 1)); e._move(ev(mx + 150, my + 100, 1)); e._move(ev(mx + 300, my + 200, 1)); e._up(ev(mx + 300, my + 200, 0));
      c.setPointerCapture = halten;
      const n = e._zLabels[0];
      return { striche: e.elemente.filter(x => x.typ === 'strich').length, zOff: Array.isArray(e.elemente[0].zOff), dx: Math.round((n.minX + n.maxX) / 2 - mx), dy: Math.round((n.minY + n.maxY) / 2 - my) };
    });
    gleich([r.striche, r.zOff], [0, true], 'kein Strich, Kästchen ist versetzt');
    wahr(Math.abs(r.dx - 300) < 20 && Math.abs(r.dy - 200) < 20, 'Kästchen folgt dem Stift: ' + JSON.stringify(r));
  });
  await test('Maßzahl verschieben v64: Stift zieht sie im Werkzeug Auswahl, im Freihand nicht; Finger zieht immer; Ordnen setzt zurück', async () => {
    await leeren();
    await ed(() => { const e = window.aufmassApp.editor; e.elemente.push({ typ: 'linienzug', punkte: [[400, 700], [1000, 700], [1000, 1100]], farbe: '#111111', breite: 8, masse: { 0: 20, 1: 14 } }); e._geaendert(); });
    await p.waitForTimeout(200);
    const zug = (typ, dx, dy) => ed(({ typ, dx, dy }) => {
      const e = window.aufmassApp.editor, c = e.canvas, b = c.getBoundingClientRect(), v = e.view;
      const halten = c.setPointerCapture; c.setPointerCapture = () => {};
      const ev = (x, y, buttons) => ({ pointerId: 82, pointerType: typ, clientX: b.left + v.ox + x * v.s, clientY: b.top + v.oy + y * v.s, buttons, button: buttons ? 0 : -1, pressure: 0.5, isPrimary: true, preventDefault() {} });
      const l = e._mLabels.find(q => q.i === 0), mx = (l.minX + l.maxX) / 2, my = (l.minY + l.maxY) / 2;
      e._down(ev(mx, my, 1)); e._move(ev(mx + dx / 2, my + dy / 2, 1)); e._move(ev(mx + dx, my + dy, 1)); e._up(ev(mx + dx, my + dy, 0));
      c.setPointerCapture = halten; e.zeichnen();
      const n = e._mLabels.find(q => q.i === 0);
      return { mOff: e.elemente[0].mOff || null, dx: Math.round((n.minX + n.maxX) / 2 - mx), dy: Math.round((n.minY + n.maxY) / 2 - my), striche: e.elemente.filter(x => x.typ === 'strich').length, masse: e.elemente[0].masse };
    }, { typ, dx, dy });
    await p.click('[data-wz=stift]');
    const frei = await zug('pen', 200, -150);
    gleich([frei.mOff, frei.dx], [null, 0], 'Stift im Freihand verschiebt die Maßzahl nicht');
    await ed(() => { const e = window.aufmassApp.editor; e.elemente = e.elemente.filter(x => x.typ !== 'strich'); e._geaendert(); });
    await p.click('[data-wz=auswahl]');
    const st = await zug('pen', 200, -150);
    wahr(st.mOff && Math.abs(st.dx - 200) < 15 && Math.abs(st.dy + 150) < 15, 'Stift im Werkzeug Auswahl zieht die Zahl: ' + JSON.stringify(st));
    gleich(st.masse, { 0: 20, 1: 14 }, 'Maße bleiben');
    await p.click('[data-wz=stift]');
    const fi = await zug('touch', -100, 60);
    wahr(Math.abs(fi.dx + 100) < 15 && Math.abs(fi.dy - 60) < 15 && fi.striche === 0, 'Finger zieht die Zahl auch im Freihand: ' + JSON.stringify(fi));
    const r = await ed(() => { const e = window.aufmassApp.editor; const d = e.daten(); const gesp = !!d.elemente[0].mOff; e.ordnen(); return { gesp, weg: !e.elemente[0].mOff }; });
    gleich([r.gesp, r.weg], [true, true], 'Lage wird gespeichert, Ordnen setzt sie zurück');
  });
  await test('Maßzahl antippen v66: ein Stift-Tipp auf die gedruckte Zahl öffnet das Maßfenster (Freihand und Auswahl), Tipp auf die Linie wählt erst den Schenkel', async () => {
    await p.waitForTimeout(2500); // Schrift aus dem Test davor ist ausgewertet (mitten im Schreiben zählt ein Tipp als Schrift)
    const tipp = (wz, aufZahl) => (async () => {
      await leeren();
      await ed(() => { const e = window.aufmassApp.editor; e.elemente.push({ typ: 'linienzug', punkte: [[400, 700], [1000, 700], [1000, 1100]], farbe: '#111111', breite: 8, masse: { 0: 20, 1: 14 } }); e._geaendert(); });
      await p.waitForTimeout(200);
      await p.click(`[data-wz=${wz}]`);
      return ed(async (aufZahl) => {
        const e = window.aufmassApp.editor, c = e.canvas, b = c.getBoundingClientRect(), v = e.view;
        const halten = c.setPointerCapture; c.setPointerCapture = () => {};
        const l = e._mLabels.find(q => q.i === 0), mx = aufZahl ? (l.minX + l.maxX) / 2 : 480, my = aufZahl ? (l.minY + l.maxY) / 2 : 700;
        const ev = (buttons) => ({ pointerId: 83, pointerType: 'pen', clientX: b.left + v.ox + mx * v.s, clientY: b.top + v.oy + my * v.s, buttons, button: buttons ? 0 : -1, pressure: 0.5, isPrimary: true, preventDefault() {} });
        e._down(ev(1)); e._up(ev(0));
        c.setPointerCapture = halten;
        await new Promise(r => setTimeout(r, 150));
        const d = document.getElementById('dlgMass'), offen = d.open; if (offen) d.close();
        return { offen, gewaehlt: !!e.gewaehlterSchenkel(), n: e.elemente.length };
      }, aufZahl);
    })();
    gleich(await tipp('stift', true), { offen: true, gewaehlt: false, n: 1 }, 'Freihand: Tipp auf die Zahl öffnet sofort');
    gleich(await tipp('auswahl', true), { offen: true, gewaehlt: false, n: 1 }, 'Auswahl: Tipp auf die Zahl öffnet sofort');
    gleich(await tipp('stift', false), { offen: false, gewaehlt: true, n: 1 }, 'Tipp auf die Linie wählt erst den Schenkel');
  });
  await test('Länge geschrieben: Handschrift verschwindet auch bei ausgeschalteter Druckschrift; Kantliste-Haken ab Werk an; Fenster Version', async () => {
    await leeren();
    await ed(() => window.aufmassApp.druckschriftSetzen(false));
    await p.click('[data-wz=stift]');
    await ed(() => { const e = window.aufmassApp.editor; e.elemente.push({ typ: 'linienzug', punkte: [[400, 700], [1000, 700], [1000, 1100]], farbe: '#111111', breite: 8, masse: { 0: 20, 1: 14 } }); e._geaendert(); });
    const h = 110, x0 = 500, y0 = 1300; // unter dem Teil, nicht auf der Z-Anzeige
    await schreibe('15', x0, y0, h);
    const welle = (x, y, b, a) => Array.from({ length: 25 }, (_, i) => [x + b * i / 24, y - a * Math.sin(i / 24 * 4 * Math.PI)]);
    await strich(welle(x0 + h * 1.75, y0 + h * 0.8, h * 0.8, h * 0.14), 1);
    await p.waitForTimeout(2600);
    gleich(await ed(() => { const e = window.aufmassApp.editor; return [e.elemente[0].laenge, e.elemente.length]; }), [15, 1], 'Länge übernommen, Handschrift weg');
    wahr(await ed(() => document.getElementById('spKantliste').checked), 'Haken Kantliste ist ab Werk gesetzt');
    await p.click('#btnStiftTest');
    await p.waitForSelector('#dlgStift[open]');
    wahr(!(await p.$('#stiftFeld')), 'Testfeld für den Stift ist entfallen');
    gleich(await ed(() => { const o = document.getElementById('leisteOben'), l = document.querySelector('nav.leiste'); return [['btnRaster', 'btnGrundriss', 'btnDruck', 'btnKantliste', 'btnOeffnen', 'btnNeu', 'btnStiftTest'].every(i => l.contains(document.getElementById(i))), o.contains(document.querySelector('[data-wz=stift]')) && o.contains(document.querySelector('.fa')) && o.contains(document.querySelector('.st')), l.scrollHeight <= l.clientHeight, o.scrollWidth <= o.clientWidth && o.scrollHeight <= o.clientHeight]; }), [true, true, true, true], 'Leiste v57: Zeichenwerkzeuge, Stärke und Farbe oben, Schalter und Befehle links, nichts zu schieben');
    await p.waitForFunction(() => /aufmass-v\d+/.test(document.getElementById('stiftVersion').textContent));
    await p.click('#stiftZu');
    await leeren();
  });

  await test('Fassung 67: Zuschnitt-Seiten in cm, ein Infofenster je Position, Winkel 90 und 180 als Scheibe, Ansetzen verbindet', async () => {
    await leeren();
    const r = await ed(() => {
      const e = window.aufmassApp.editor;
      e.einfuegen([
        { typ: 'linienzug', punkte: [[520, 1500], [400, 1500], [400, 1518], [700, 1518], [700, 1000], [682, 1000], [682, 1120]], ohneMass: [1, 4], farbe: '#111111', breite: 8 },
        { typ: 'linienzug', punkte: [[1100, 1000], [1100, 1600], [1082, 1600], [1082, 1480]], ohneMass: [1], farbe: '#111111', breite: 8 },
        { typ: 'linienzug', punkte: [[1900, 1600], [2700, 1600], [2700, 1050], [1900, 1600]], farbe: '#111111', breite: 8 },
        { typ: 'linienzug', punkte: [[900, 2100], [900, 2000], [1010, 2000]], farbe: '#111111', breite: 8 },
      ]);
      const [a, c, t, k] = e.elemente;
      e.schenkelMassSetzen(a, 0, 1.5); e.schenkelMassSetzen(a, 2, 3); e.schenkelMassSetzen(a, 3, 7); e.schenkelMassSetzen(a, 5, 1.5);
      e.schenkelMassSetzen(c, 0, 32); e.schenkelMassSetzen(c, 2, 2);
      e.schenkelMassSetzen(k, 0, 2.5); e.schenkelMassSetzen(k, 1, 2.5);
      e.auswahl = [c, a]; e._auswahlMelden(); document.getElementById('auswahlAnsicht').click();
      e.auswahlAufheben();
      const erg = {};
      // Punkt 1: Seite des Dreiecks ohne Gesamtlänge ist bemaßbar, Anzeige in cm, bleibt Skizze (kein Kantteil)
      const u = e.seiteNahe([(t.punkte[0][0] + t.punkte[1][0]) / 2, t.punkte[0][1] + 20], 60);
      erg.seite = !!u && u.el === t && u.i === 0;
      e.seiteMassSetzen(t, 0, 1.62); e.seiteMassSetzen(t, 1, 0.59);
      e.zeichnen();
      erg.kantliste = e.kantliste().length;
      erg.seitenLabels = e._mLabels.filter(l => l.el === t).length;
      erg.summe = e._sLabels.length;
      // Punkt 2: ein Kasten für das Paar, die Ansicht trägt nur ein Wort
      erg.kaesten = e._zLabels.map(l => [e.elemente.indexOf(l.el), !!l.ansicht]);
      // Punkt 3: Scheiben für 90 und 180
      erg.scheiben = e._wLabels.map(l => [e.elemente.indexOf(l.el), l.ecke, Math.round(l.grad), !!l.umschlag, !!l.standard]);
      const um = e._wLabels.find(l => l.umschlag && l.el === a && l.ecke === 4);
      erg.gesetzt = e.biegewinkelSetzen(um.el, um.ecke, 90);
      erg.nach = [e.elemente[0].punkte.length, e.elemente[0].ohneMass, Object.values(e.elemente[0].masse)];
      e.rueckgaengig();
      // Punkt 4: Strich am Ende des kleinen Winkels ansetzen
      const k2 = e.elemente[3], ende = k2.punkte[2], n = e.elemente.length;
      erg.ansetzen = e._ansetzen({ typ: 'linie', punkte: [[ende[0] + 2, ende[1] + 3], [ende[0], ende[1] + 150]] });
      erg.teile = [n, e.elemente.length, e.elemente[3].punkte.length, e.elemente[3].masse];
      erg.fern = e._ansetzen({ typ: 'linie', punkte: [[ende[0] + 400, ende[1] + 3], [ende[0] + 400, ende[1] + 150]] });
      e.rueckgaengig();
      erg.zurueck = e.elemente[3].punkte.length;
      return erg;
    });
    wahr(r.seite, 'Seite des Zuschnitts wird gefunden');
    gleich([r.kantliste, r.seitenLabels, r.summe], [2, 2, 0], 'Zuschnitt: keine Kantlisten-Zeile, zwei Seitenmaße, keine Summe');
    gleich(r.kaesten, [[0, false], [1, true], [3, false]], 'Infofenster');
    gleich(r.scheiben.filter(x => x[0] === 0).map(x => x.slice(1)).sort((x, y) => x[0] - y[0]), [[1, 180, true, true], [3, 90, false, true], [4, 180, true, true]], 'Scheiben am Profil');
    wahr(r.gesetzt, 'Umschlag über die Scheibe auf 90 gestellt');
    gleich(r.nach, [6, [1], [1.5, 3, 7, 1.5]], 'Umschlag aufgelöst, Maße bleiben');
    wahr(r.ansetzen && !r.fern, 'Ansetzen nur am Ende eines Profils');
    gleich(r.teile, [4, 4, 4, { 0: 2.5, 1: 2.5 }], 'angesetzter Strich ist ein Schenkel des Profils');
    gleich(r.zurueck, 3, 'ein Zurück-Schritt');
    // Punkt 5 und 8: Knöpfe sind da, ohne Anmeldung bleibt die Zeichnung Entwurf
    const k = await ed(async () => [!!document.getElementById('btnDashboard'), !!document.getElementById('btnVerlauf'), await window.aufmassApp.v67.autoSpeichern()]);
    gleich(k, [true, true, 'entwurf'], 'Knöpfe und automatisches Speichern ohne Anmeldung');
  });

  await test('Fassung 68: Bemaßen, Fragezeichen, maßstäblich, Umschlag plan, Meterstab, Plus, Lage, Schraffur, Fenster am Rand', async () => {
    await leeren();
    const r = await ed(async () => {
      const e = window.aufmassApp.editor;
      const w = await import('./js/winkel.js'), zs = await import('./js/zuschnitt.js'), sf = await import('./js/schraffur.js');
      e.einfuegen([{ typ: 'linienzug', punkte: [[600, 800], [600, 1200], [1000, 1200], [1000, 1182], [900, 1182]], ohneMass: [2], farbe: '#111111', breite: 8 }]);
      const a = e.elemente[0];
      e.auswahlAufheben(); e.zeichnen();
      const fragen = e._mLabels.filter(l => l.offen).length, kasten = e._zLabels.length;
      // Punkt 4: maßstäblich
      e.schenkelMassSetzen(a, 0, 10); e.schenkelMassSetzen(a, 1, 30); e.schenkelMassSetzen(a, 3, 2);
      const t = e.schenkelTabelle(a).schenkel.map(x => Math.round(x.laenge));
      // Punkt 5: Umschlag plan
      e.zeichnen();
      const sch = e._wLabels.find(l => l.umschlag);
      const planVor = !!sch.plan, gesetzt = e.umschlagPlanSetzen(a, sch.ecke, true);
      e.zeichnen();
      const sch2 = e._wLabels.find(l => l.umschlag);
      const spalt = Math.round(Math.hypot(a.punkte[3][0] - a.punkte[2][0], a.punkte[3][1] - a.punkte[2][1]));
      const liste = e.biegewinkelListe(a);
      // Punkt 3 und 9: Tipp auf Maßzahl oder Positionsfenster markiert das Teil
      e._tippAusfuehren({ zTipp: e._zLabels[0] });
      const menue = e.auswahl.length === 1 && e.auswahl[0] === a;
      // Punkt 7: Seitenpunkt zieht das ganze Teil gleichmäßig
      const rr = e.auswahlRahmen(), orig = [JSON.parse(JSON.stringify(a))];
      e._skalieren({ skalieren: 'e', rahmen: rr, orig }, [rr.maxX + (rr.maxX - rr.minX), 0]);
      const t2 = e.schenkelTabelle(a).schenkel.map(x => Math.round(x.laenge));
      // Punkt 6: Lage
      e.abschnitteSetzen(a, [{ stueck: 2, laenge: 3, lage: 'Traufe Nord' }, { stueck: 1, laenge: 1.5, lage: 'Ortgang links' }]);
      const lage = e.abschnitte(a).map(x => x.lage);
      // Punkt 12: Fenster über dem Blattrand rückt herein
      a.zOff = [5000, 0]; e.zeichnen();
      const k = e._zLabels[0].kasten;
      // Punkt 8: Schraffur
      e.formTyp = 'schraffur-metall';
      const s = e._formElement([1500, 800], [1900, 1100]);
      e.formTyp = 'rechteck';
      return { fragen, kasten, t, planVor, gesetzt, plan: !!sch2.plan, spalt, liste, menue, t2, lage, drin: k.maxX <= 2970 && k.minX >= 0,
        schraffur: [s.typ, s.schraffur, sf.schraffurLinien(s.punkte, 'metall').length > 10, sf.schraffurLinien(s.punkte, 'kreuz').length > 10],
        meter: [w.meterstabZuGrad(67.75), w.meterstabZuGrad(54.5), w.meterstabZuGrad(40), w.gradZuMeterstab(90)],
        plus: [zs.summeAus('15 + 2,5'), zs.summeAus('15'), zs.summeAus('15+'), zs.summeAus('1,5+1,5+2')] };
    });
    gleich([r.fragen, r.kasten], [3, 1], 'drei Schenkel ohne Maß zeigen "?", das Positionsfenster ist von Anfang an da');
    gleich(r.t.slice(0, 2).map((x) => Math.round(x / r.t[0] * 10) / 10), [1, 3], 'Schenkel 10 und 30 stehen im Verhältnis 1 zu 3');
    gleich([r.planVor, r.gesetzt, r.plan, r.spalt, r.liste], [false, true, true, 4, ['Umschlag zugedrückt']], 'Umschlag zugedrückt: kleiner Spalt, Scheibe und Kantliste kennen ihn');
    wahr(r.menue, 'Tipp ins Positionsfenster markiert das Teil (Menü)');
    wahr(Math.abs(r.t2[1] / r.t2[0] - r.t[1] / r.t[0]) < 0.02 && r.t2[0] > r.t[0] * 1.5, `Seitenpunkt zieht gleichmäßig: ${r.t} -> ${r.t2}`);
    gleich(r.lage, ['Traufe Nord', 'Ortgang links'], 'Lage je Abschnitt');
    wahr(r.drin, 'Positionsfenster bleibt auf dem Blatt');
    gleich(r.schraffur, ['vieleck', 'metall', true, true], 'Schraffur als Form');
    gleich(r.meter, [90, 45, null, 67.75], 'Meterstab: 67,75 = 90 Grad, 54,5 = 45 Grad');
    gleich(r.plus, [17.5, 15, null, 5], 'Plus rechnet zusammen');
    // Bedienung: Knopf heißt Bemaßen, Maßfenster rechnet mit Plus, Winkel als Meterstab
    await ed(() => { const e = window.aufmassApp.editor; e.leeren(); e.einfuegen([{ typ: 'linienzug', punkte: [[600, 800], [600, 1200], [1000, 1200]], farbe: '#111111', breite: 8 }]); e._auswahlMelden(); });
    gleich([await p.textContent('#auswahlWinkel'), await p.isVisible('#auswahlLaenge')], ['Bemaßen', true], 'Knöpfe im Menü des Teils');
    await ed(() => { const e = window.aufmassApp.editor; e._massFragen({ el: e.elemente[0], i: 0 }); });
    await p.waitForSelector('#dlgMass[open]');
    await p.fill('#massEingabe', '15');
    await p.click('#massPlus');
    await p.type('#massEingabe', '2,5');
    await p.click('#massOk');
    gleich(await ed(() => window.aufmassApp.editor.elemente[0].masse[0]), 17.5, '15 + 2,5 im Maßfenster');
    await ed(() => { const e = window.aufmassApp.editor; e.zeichnen(); const s = e._wLabels.find(l => l.el === e.elemente[0]); e._tippAusfuehren({ wTipp: s }); });
    await p.waitForSelector('#dlgMass[open]');
    await p.check('#massArtMeter');
    gleich(await p.inputValue('#massEingabe'), '67,75', 'rechter Winkel als Meterstab');
    await p.fill('#massEingabe', '54,5');
    await p.click('#massOk');
    const g = await ed(() => { const e = window.aufmassApp.editor, q = e.elemente[0].punkte; const w = (i) => Math.atan2(q[i + 1][1] - q[i][1], q[i + 1][0] - q[i][0]) * 180 / Math.PI; let d = Math.abs(w(1) - w(0)); if (d > 180) d = 360 - d; return Math.round(d); });
    gleich(g, 135, 'Meterstab 54,5 = 45 Grad zwischen den Schenkeln = Biegewinkel 135');
    await ed(() => { window.aufmassApp.editor.leeren(); });
  });

  await test('Fassung 69: Menü des Teils geht nicht unter dem Finger auf', async () => {
    await leeren();
    const r = await ed(() => {
      const e = window.aufmassApp.editor;
      e.einfuegen([{ typ: 'linienzug', punkte: [[600, 800], [600, 1200], [1000, 1200]], farbe: '#111111', breite: 8 }]);
      const a = e.elemente[0];
      e.auswahlAufheben(); e.zeichnen();
      const l = document.getElementById('auswahlLeiste');
      // ohne Tipp: wo läge das Menü?
      e.teilWaehlen(a);
      const k = document.getElementById('auswahlKonisch').getBoundingClientRect();
      const tx = k.left + k.width / 2, ty = k.top + k.height / 2;
      e.auswahlAufheben();
      // Tipp genau dort, wo der Knopf Konisch erscheinen würde
      e._tippOrt = { x: tx, y: ty, t: Date.now() };
      e.teilWaehlen(a);
      const b = l.getBoundingClientRect();
      const drunter = tx >= b.left && tx <= b.right && ty >= b.top && ty <= b.bottom;
      const getroffen = document.elementFromPoint(tx, ty)?.closest('#auswahlLeiste') != null;
      return { sichtbar: !l.hidden, drunter, getroffen, konisch: !!a.konisch };
    });
    gleich([r.sichtbar, r.drunter, r.getroffen, r.konisch], [true, false, false, false], 'Menü sichtbar, aber nicht an der Tippstelle');
  });

  await test('Fassung 70: Messen im Plan (Maßstab 1:n und Eichen), Summe', async () => {
    await leeren();
    const r = await ed(() => {
      const e = window.aufmassApp.editor;
      // Plan als Bild: 0,42 m Papier breit (A3 quer), auf dem Blatt 1000 Einheiten breit
      e.einfuegen([{ typ: 'bild', bild: 'x', cx: 1200, cy: 1200, w: 1000, h: 700, winkel: 0, papier: 0.42 }]);
      e.formTyp = 'messen';
      const el = e._formElement([800, 1000], [1000, 1000]);
      const ohne = el.text;
      e._hinzu(el);
      // 1:100: 200 Einheiten = 0,084 m Papier = 8,40 m
      e.massstabSetzen(e.planPapier() / 100, '1:100');
      const t1 = el.text;
      const el2 = e._formElement([800, 1100], [900, 1100]); e._hinzu(el2);
      const t2 = el2.text;
      const s = e.messSumme();
      // Eichen: die erste Strecke ist in Wahrheit 10 m
      e.massstabSetzen(200 / 10, 'geeicht');
      const d = e.daten();
      return { ohne, t1, t2, summe: Math.round(s.meter * 100) / 100, anzahl: s.anzahl, e1: el.text, e2: el2.text, gespeichert: d.messen?.text, z: e.kantliste().length };
    });
    gleich([r.ohne, r.t1, r.t2, r.summe, r.anzahl], ['', '8,40 m', '4,20 m', 12.6, 2], 'Maßstab 1:100 rechnet die Strecken');
    gleich([r.e1, r.e2, r.gespeichert, r.z], ['10,00 m', '5,00 m', 'geeicht', 0], 'Eichen rechnet alle Strecken neu, Maßstab wird gespeichert');
    // Bedienung: Form Messen wählen, Leiste erscheint, Fenster Maßstab
    await ed(() => { const e = window.aufmassApp.editor; e.leeren(); e.einfuegen([{ typ: 'bild', bild: 'x', cx: 1200, cy: 1200, w: 1000, h: 700, winkel: 0, papier: 0.42 }]); });
    await p.click('#btnFormen'); await p.click('#formMenu [data-form="messen"]');
    wahr(await p.isVisible('#messLeiste'), 'Leiste zum Messen sichtbar');
    await ed(() => { const e = window.aufmassApp.editor; const el = e._formElement([800, 1000], [1000, 1000]); e._hinzu(el); e.hooks.onGemessen(el); });
    await p.waitForSelector('#dlgMessen[open]');
    await p.check('#messArtN'); await p.fill('#messN', '50'); await p.click('#messOk');
    gleich(await ed(() => window.aufmassApp.editor.elemente.find(x => x.gemessen).text), '4,20 m', 'Maßstab 1:50 aus dem Fenster');
    wahr((await p.textContent('#messStand')).includes('1:50'), 'Leiste nennt den Maßstab');
    await p.click('[data-wz="stift"]');
  });

  await test('Fassung 70: Schreibfeld in den Fenstern, Minus rechnen', async () => {
    await leeren();
    // Ziffern als Striche: aus dem Erkennungstest der App (gerade 1, Kreis 0 reichen hier nicht) -> echte Formen über Hilfsfunktion
    const r = await ed(async () => {
      const zs = await import('./js/zuschnitt.js');
      return { minus: [zs.summeAus('15 - 2,5'), zs.summeAus('15-2,5+1'), zs.summeAus('2-5'), zs.summeAus('-5'), zs.summeAus('15 + 2,5')] };
    });
    gleich(r.minus, [12.5, 13.5, null, null, 17.5], 'Minus rechnet, Ergebnis bleibt über null');
    await ed(() => { const e = window.aufmassApp.editor; e.einfuegen([{ typ: 'linienzug', punkte: [[600, 800], [600, 1200], [1000, 1200]], farbe: '#111111', breite: 8 }]); e._massFragen({ el: e.elemente[0], i: 0 }); });
    await p.waitForSelector('#dlgMass[open]');
    wahr(await p.isVisible('#dlgMass .schreibfeld canvas'), 'Schreibfeld im Maßfenster');
    gleich([await p.isVisible('#massMinus'), await p.isVisible('#massPlus')], [true, true], 'Knöpfe Plus und Minus');
    await p.fill('#massEingabe', '15'); await p.click('#massMinus'); await p.type('#massEingabe', '2,5'); await p.click('#massOk');
    gleich(await ed(() => window.aufmassApp.editor.elemente[0].masse[0]), 12.5, '15 - 2,5 im Maßfenster');
    // Schreibfeld: geschriebene Striche landen im markierten Feld (Lesen wird hier ersetzt, die Ziffernerkennung hat eigene Tests)
    await ed(() => { const e = window.aufmassApp.editor; window.aufmassApp.test.abschnitteDialog?.(e.elemente[0]); });
    const offen = await p.isVisible('#dlgAbschnitte[open]');
    if (!offen) await ed(() => { const e = window.aufmassApp.editor; e.teilWaehlen(e.elemente[0]); document.getElementById('auswahlLaenge').click(); });
    await p.waitForSelector('#dlgAbschnitte[open]');
    await p.waitForTimeout(150);
    gleich(await ed(() => document.querySelector('#dlgAbschnitte .schreibZiel')?.className.includes('la')), true, 'Abschnitte: Länge der letzten Zeile ist vorgemerkt');
    // eine 7 und eine 1 schreiben: zwei Striche im Feld
    const b = await p.locator('#dlgAbschnitte .schreibfeld canvas').boundingBox();
    const strich = async (pkt) => { await p.mouse.move(b.x + pkt[0][0], b.y + pkt[0][1]); await p.mouse.down(); for (const q of pkt.slice(1)) await p.mouse.move(b.x + q[0], b.y + q[1], { steps: 4 }); await p.mouse.up(); };
    await strich([[60, 30], [110, 30], [80, 100]]);
    await p.waitForTimeout(1100);
    const wert = await ed(() => document.querySelector('#abschnittListe input.la').value);
    wahr(/^\d/.test(wert), `geschriebene Zahl steht im Feld Länge (${wert})`);
    await p.click('#abschnittAbbrechen');
    wahr(await ed(() => !!document.querySelector('#dlgWinkel .schreibfeld') && !!document.querySelector('#dlgKantliste .schreibfeld') && !!document.querySelector('#dlgMessen .schreibfeld')), 'Schreibfeld auch in Form bearbeiten, Kantliste, Maßstab');
  });

  await test('Fassung 70: Umschlag rund und zugedrückt im Fenster Form bearbeiten, Zuschnitt dort, Winkel weiter weg, Schraffur farbig, Umbruch', async () => {
    await leeren();
    const r = await ed(async () => {
      const e = window.aufmassApp.editor;
      const d = await import('./js/details.js'), sf = await import('./js/schraffur.js');
      // Zug mit Umschlag: Schenkel nach rechts, Verbinder nach unten, Schenkel zurück
      const pfad = d.zugPfad([[0, 0], [100, 0], [100, 18], [40, 18]], [1]);
      const eckig = d.zugPfad([[0, 0], [100, 0], [100, 50], [160, 50]], [1]);
      e.einfuegen([{ typ: 'linienzug', punkte: [[600, 800], [600, 1200], [1000, 1200]], farbe: '#111111', breite: 8, masse: { 0: 10, 1: 30 } }]);
      const a = e.elemente[0];
      e.zeichnen();
      const s = e._wLabels.find(l => l.el === a);
      const ab = Math.hypot((s.minX + s.maxX) / 2 - s.px, (s.minY + s.maxY) / 2 - s.py);
      // Tipp neben die Scheibe (Ecke des umschließenden Rechtecks) trifft sie nicht mehr
      const weit = (s.r + 4 / e.view.s + 3) * Math.SQRT1_2; // schräg neben der Scheibe, früher noch im Rechteck mit Zugabe
      const eckeTipp = e._tippZiel([(s.minX + s.maxX) / 2 + weit, (s.minY + s.maxY) / 2 + weit]);
      const mitteTipp = e._tippZiel([(s.minX + s.maxX) / 2, (s.minY + s.maxY) / 2]);
      // langer Text im Positionsfenster bricht um
      e.abschnitteSetzen(a, [{ stueck: 2, laenge: 3, lage: 'Traufe Nord hinter dem Kamin am Anbau' }, { stueck: 1, laenge: 1.5 }]);
      e.zeichnen();
      const k = e._zLabels.find(l => l.el === a).kasten;
      return { rund: pfad.includes(' A9.00,9.00 '), eckig: !eckig.includes(' A'), ab: Math.round(ab), r: s.r, ecke: !!eckeTipp?.wTipp, mitte: !!mitteTipp?.wTipp,
        farben: Object.values(sf.SCHRAFFUREN).every(x => /^#[0-9a-f]{6}$/.test(x.farbe)), kastenBreit: Math.round(k.maxX - k.minX), kastenHoch: Math.round(k.maxY - k.minY) };
    });
    gleich([r.rund, r.eckig], [true, true], 'Umschlag als Halbkreis, anderer Absatz bleibt eckig');
    wahr(r.ab >= r.r * 2.2, `Scheibe sitzt weiter von der Ecke weg (${r.ab} bei Radius ${r.r})`);
    gleich([r.ecke, r.mitte], [false, true], 'Scheibe zählt nur auf ihrer Kreisfläche');
    wahr(r.farben, 'jede Schraffur hat eine Farbe');
    wahr(r.kastenBreit < 620 && r.kastenHoch > 150, `Positionsfenster bricht um (${r.kastenBreit} x ${r.kastenHoch})`);
    // Fenster Form bearbeiten: Zuschnitt und Haken zugedrückt
    await ed(() => { const e = window.aufmassApp.editor; e.teilWaehlen(e.elemente[0]); });
    await p.click('#auswahlWinkel');
    await p.waitForSelector('#dlgWinkel[open]');
    gleich(await p.textContent('#winkelZ'), 'Zuschnitt Z = 40 cm', 'Zuschnitt steht im Fenster');
    const zeile = p.locator('#winkelTabelle tr').nth(2);
    await zeile.locator('input[type="checkbox"]:not([data-art])').check();
    await p.locator('#winkelTabelle tr').nth(2).locator('input[data-art="zugedrueckt"]').check();
    wahr((await p.innerHTML('#winkelBild')).includes(' A'), 'Umschlag im Bild rund');
    await p.click('#winkelOk');
    const u = await ed(() => { const e = window.aufmassApp.editor; e.zeichnen(); const s = e._wLabels.find(l => l.umschlag); return { plan: !!s?.plan, liste: e.biegewinkelListe(e.elemente[0]) }; });
    gleich([u.plan, u.liste.includes('Umschlag zugedrückt')], [true, true], 'zugedrückt kommt auf dem Blatt und in der Kantliste an');
  });

  await test('Fassung 71: Schraffur dreht mit der Fläche und hängt beim Verschieben an ihr', async () => {
    await leeren();
    const r = await ed(async () => {
      const e = window.aufmassApp.editor;
      const sf = await import('./js/schraffur.js');
      e.einfuegen([{ typ: 'vieleck', punkte: [[400, 400], [900, 400], [900, 700], [400, 700]], farbe: '#111111', breite: 4, schraffur: 'metall' }]);
      const el = e.elemente[0];
      const richtung = () => { const l = sf.schraffurLinien(el.punkte, el.schraffur, el.schraffurDreh).sort((a, b) => Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]) - Math.hypot(a.b[0] - a.a[0], a.b[1] - a.a[1]))[0]; return ((Math.atan2(l.b[1] - l.a[1], l.b[0] - l.a[0]) * 180 / Math.PI) % 180 + 180) % 180; };
      // Winkel der Linien zur ersten Kante der Fläche
      const zurKante = () => { const k = Math.atan2(el.punkte[1][1] - el.punkte[0][1], el.punkte[1][0] - el.punkte[0][0]) * 180 / Math.PI; return Math.round((((richtung() - k) % 180) + 180) % 180); };
      const vorher = [Math.round(richtung()), zurKante()];
      e.auswahl = [el];
      e.auswahlDrehen(30);
      const nach30 = [Math.round(richtung()), zurKante()];
      const anzahl = sf.schraffurLinien(el.punkte, el.schraffur, el.schraffurDreh).length;
      // verschieben: gleiche Linien, nur versetzt
      const l1 = sf.schraffurLinien(el.punkte, el.schraffur, el.schraffurDreh)[0];
      const versetzt = el.punkte.map(q => [q[0] + 13, q[1] + 7]);
      const l2 = sf.schraffurLinien(versetzt, el.schraffur, el.schraffurDreh)[0];
      e.zeichnen();
      return { vorher, nach30, anzahl, schub: [Math.round((l2.a[0] - l1.a[0]) * 10) / 10, Math.round((l2.a[1] - l1.a[1]) * 10) / 10] };
    });
    gleich(r.vorher, [45, 45], 'ungedreht 45 Grad');
    gleich(r.nach30, [75, 45], 'nach 30 Grad Drehung 75 Grad auf dem Blatt, zur Kante weiter 45');
    gleich(r.anzahl > 10, true, 'Linien da');
    gleich(r.schub, [13, 7], 'Muster wandert mit der Fläche');
  });


  await test('Fassung 71: offener Umschlag hat 3 mm Spalt im Maßstab des Teils, zugedrückt bleibt, Strich wird dünner', async () => {
    await leeren();
    const r = await ed(async () => {
      const e = window.aufmassApp.editor;
      const w = await import('./js/winkel.js'), d = await import('./js/details.js');
      // Steckleiste: Umschlag 1,2 cm, Steg 4 cm, gezeichnet 120 / 400 Einheiten (100 je cm), Spalt alt 18
      e.einfuegen([{ typ: 'linienzug', punkte: [[620, 818], [500, 818], [500, 800], [900, 800]], ohneMass: [1], farbe: '#111111', breite: 8, masse: { 0: 1.2, 2: 4 } }]);
      const el = e.elemente[0];
      const spalt = () => Math.round(Math.hypot(el.punkte[2][0] - el.punkte[1][0], el.punkte[2][1] - el.punkte[1][1]) * 10) / 10;
      const gross = spalt();
      // kleines Teil: 10 Einheiten je cm -> 3 mm wären 3 Einheiten, Untergrenze 10
      e.einfuegen([{ typ: 'linienzug', punkte: [[1212, 818], [1200, 818], [1200, 800], [1240, 800]], ohneMass: [1], farbe: '#111111', breite: 8, masse: { 0: 1.2, 2: 4 } }]);
      const kl = e.elemente[1];
      const klein = Math.round(Math.hypot(kl.punkte[2][0] - kl.punkte[1][0], kl.punkte[2][1] - kl.punkte[1][1]) * 10) / 10;
      // ohne Maße: bleibt
      e.einfuegen([{ typ: 'linienzug', punkte: [[620, 1218], [500, 1218], [500, 1200], [900, 1200]], ohneMass: [1], farbe: '#111111', breite: 8 }]);
      const o = e.elemente[2];
      const ohne = Math.round(Math.hypot(o.punkte[2][0] - o.punkte[1][0], o.punkte[2][1] - o.punkte[1][1]) * 10) / 10;
      // zugedrückt und wieder offen
      e.umschlagPlanSetzen(el, 1, true);
      const zu = spalt();
      e.umschlagPlanSetzen(el, 1, false);
      const auf = spalt();
      e.zeichnen();
      const svg = d.detailSvg({ punkte: [[120, 18], [0, 18], [0, 0], [400, 0]], ohneMass: [1], masse: { 0: 1.2, 2: 4 }, groesse: 400 });
      return { gross, klein, ohne, zu, auf, strich: [w.strichAmUmschlag(8, kl.punkte, kl.ohneMass), w.strichAmUmschlag(8, el.punkte, el.ohneMass), w.strichAmUmschlag(8, [[0, 0], [100, 0]], [])], bogen: /A15\.00,15\.00/.test(svg) };
    });
    gleich(r.gross, 30, '3 mm bei 100 Einheiten je cm');
    gleich(r.klein, 10, 'Untergrenze, bleibt offen erkennbar');
    gleich(r.ohne, 18, 'ohne Maße wie bisher');
    gleich(r.zu, 4, 'zugedrückt');
    gleich(r.auf, 30, 'wieder offen: 3 mm');
    gleich(r.strich, [4.5, 8, 8], 'Strich am engen Umschlag dünner');
    gleich(r.bogen, true, 'Vorschau mit demselben Spalt');
  });

  await test('Fassung 72: Langes Drücken beim Ziehen an den Anfassern schaltet nicht auf den Radierer', async () => {
    await leeren();
    const r = await ed(() => {
      const e = window.aufmassApp.editor, c = e.canvas;
      e.einfuegen([{ typ: 'linienzug', punkte: [[600, 800], [600, 1200], [1000, 1200]], farbe: '#111111', breite: 8 }]);
      e.werkzeug = 'auswahl';
      const menue = () => c.dispatchEvent(new PointerEvent('contextmenu', { pointerType: 'pen', bubbles: true, cancelable: true }));
      const erg = {};
      for (const art of ['skalieren', 'drehen', 'ziehen']) {
        e._knopfZeit = 0; e.aktuell = { id: 5, [art]: true };
        menue();
        erg[art] = [e.werkzeug, e.auswahl.length];
      }
      e.aktuell = null; e._knopfZeit = 0;
      menue(); // ohne Griff: Knopf am Stift wie bisher
      erg.knopf = e.werkzeug;
      e._knopfZeit = 0; menue();
      erg.zurueck = e.werkzeug;
      return erg;
    });
    gleich([r.skalieren, r.drehen, r.ziehen], [['auswahl', 1], ['auswahl', 1], ['auswahl', 1]], 'Werkzeug und Auswahl bleiben');
    gleich([r.knopf, r.zurueck], ['radierer', 'auswahl'], 'Knopf am Stift schaltet weiter um');
  });

  await test('Fassung 70: Einzeichnen öffnet ein leeres Blatt mit dem Plan, speichert nicht von selbst und fragt beim Zurück', async () => {
    await leeren();
    await ed(() => { const e = window.aufmassApp.editor; e.einfuegen([{ typ: 'linienzug', punkte: [[600, 800], [600, 1200], [1000, 1200]], farbe: '#111111', breite: 8 }]); });
    await p.waitForTimeout(700);
    const vorher = await ed(() => window.aufmassApp.v70.zustand().ordner?.pfad);
    const ziel = 'Beispiele/Musterkunde BV Test/04 Aufmaß';
    await p.goto(basis + '?ordner=' + encodeURIComponent(ziel) + '&baustelle=' + encodeURIComponent('Musterkunde BV Test') + '&vorlage=abc123&vorlageName=' + encodeURIComponent('Plan Erdgeschoss.pdf'));
    await p.waitForFunction(() => window.aufmassApp); await p.waitForTimeout(600);
    // ohne Anmeldung: keine Frage, die alte Zeichnung bleibt unberührt in ihrem Ordner
    const a = await ed(() => ({ frage: document.getElementById('dlgFrage').open, teile: window.aufmassApp.editor.elemente.length, ordner: window.aufmassApp.v70.zustand().ordner?.pfad, merk: JSON.parse(sessionStorage.getItem('aufmass-vorlage') || 'null') }));
    gleich([a.frage, a.teile, a.ordner, a.merk?.ordner?.pfad, a.merk?.name], [false, 1, vorher, ziel, 'Plan Erdgeschoss.pdf'], 'Übergabe lässt die alte Zeichnung stehen und merkt den Plan vor');
    // nach der Anmeldung (hier mit Probebild): leeres Blatt nur mit dem Plan, Ordner 04 Aufmaß
    await ed(() => window.aufmassApp.v70.vorlageHolen({ bilder: [{ url: 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==', w: 1000, h: 700, papier: 0.42 }] }));
    const b = await ed(async () => { const e = window.aufmassApp.editor, z = window.aufmassApp.v70.zustand(); return { typen: e.elemente.map(x => x.typ), papier: e.elemente[0].papier, ein: z.einzeichnung, offen: z.ungespeichert, ordner: z.ordner?.pfad, name: document.getElementById('skizzenName').value, auto: await window.aufmassApp.v70.autoSpeichern() }; });
    gleich([b.typen, b.papier, b.ein, b.offen, b.ordner, b.name, b.auto], [['bild'], 0.42, true, false, ziel, 'Einzeichnung Plan Erdgeschoss', 'nichts'], 'leeres Blatt mit Plan, nichts zu speichern');
    // etwas einzeichnen: es wird trotzdem nicht von selbst gespeichert, beim Zurück kommt die Frage
    await ed(() => { const e = window.aufmassApp.editor; e.einfuegen([{ typ: 'linie', punkte: [[700, 900], [900, 900]], farbe: '#d32f2f', breite: 8 }]); });
    gleich(await ed(() => window.aufmassApp.v70.autoSpeichern()), 'entwurf', 'Einzeichnung bleibt auf dem Tablet');
    await ed(() => { window.aufmassApp.v70.zumDashboard(); });
    await p.waitForSelector('#dlgFrage[open]');
    gleich([await p.textContent('#frageJa'), await p.textContent('#frageNein')], ['Speichern', 'Verwerfen'], 'Frage beim Zurück');
    await ed(() => document.getElementById('dlgFrage').close()); // Zurück-Taste: Fenster zu, nichts passiert
    await p.waitForTimeout(150);
    gleich(await ed(() => window.aufmassApp.editor.elemente.length), 2, 'ohne Wahl bleibt die Einzeichnung stehen');
    await ed(() => { window.aufmassApp.v70.zumDashboard(); });
    await p.waitForSelector('#dlgFrage[open]');
    await p.click('#frageJa');
    await p.waitForSelector('#dlgSpeichern[open]');
    wahr((await p.textContent('#spOrdner')).includes('04 Aufmaß'), 'Speichern zeigt den Aufmaß-Ordner');
    await p.click('#spAbbrechen');
    await ed(() => { window.aufmassApp.v70.einzeichnungSetzen(false); window.aufmassApp.v70.zuruecksetzen(); });
    await p.click('[data-wz="stift"]');
  });

  await test('Fassung 74: Stummel nach dem Umschlag, Mini-Stück an der Ecke und Haken am Strichende verschwinden', async () => {
    const r = await ed(async () => {
      const f = await import('./js/formen.js');
      const s = Math.sin(35 * Math.PI / 180), c = Math.cos(35 * Math.PI / 180);
      const u = f.umschlaegeErkennen([[800, 0], [0, 0], [0, 500], [20, 500], [20, 470], [20 + 200 * s, 470 - 200 * c]]);
      const dicht = (ecken) => { const out = []; for (let i = 0; i < ecken.length - 1; i++) { const [a, b] = [ecken[i], ecken[i + 1]]; const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4)); for (let k = 0; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } out.push(ecken[ecken.length - 1]); return out; };
      const haken = f.formErkennen(dicht([[0, 0], [600, 0], [600, 400], [585, 410]]), [], 1, true);
      const falz = f.formErkennen(dicht([[0, 0], [600, 0], [600, 400], [560, 440]]), [], 1, true);
      const r = u.punkte.at(-1), v = u.punkte.at(-2);
      return { n: u.punkte.length, rueckSenkrecht: Math.abs(r[0] - v[0]) < 1, haken: haken.punkte.length, falz: falz.punkte.length };
    });
    gleich(r, { n: 5, rueckSenkrecht: true, haken: 3, falz: 4 });
  });
  await test('Fassung 75: Handschrift mit langem Komma wird gelesen, auch dicht an der Linie; Unleserliches öffnet das Eingabefeld', async () => {
    await leeren();
    const gelesen = await ed(async (HAND) => {
      const h = await import('./js/handschrift.js'); await h.laden();
      return Object.entries(HAND).map(([k, st]) => { const z = h.zahlErkennen(st.map(q => ({ punkte: q }))); return [k, z?.text, z?.minP >= 0.6]; });
    }, HAND);
    gleich(gelesen, Object.keys(HAND).map(k => [k, k, true]), 'gelesene Zahlen');
    const r = await ed(async (HAND) => {
      const A = window.aufmassApp, e = A.editor;
      const setze = async (st, x, y) => {
        const s = st.map(q => ({ typ: 'strich', punkte: q.map(z => [z[0] + x, z[1] + y, 0.5]), farbe: '#111111', breite: 8 }));
        e.elemente.push(...s); e._geaendert(); await A.handAuswerten(s);
      };
      const linie = (skizze) => { e.leeren(); e.elemente.push({ typ: 'linienzug', punkte: [[600, 1000], [1600, 1000]], farbe: '#111111', breite: 8, ...(skizze ? { kantteil: false, summe: true } : {}) }); return e.elemente[0]; };
      const erg = {};
      const hoehe = Math.max(...HAND['3,2'].flat().map(q => q[1]));
      let el = linie(true); await setze(HAND['3,2'], 1050, 1000 - hoehe + 4); erg.beruehrt = el.seiten?.[0];
      el = linie(false); await setze(HAND['2,2'], 1000, 800); erg.kantteil = el.masse?.[0];
      // Gekritzel aus zwei Zeichen: nicht lesbar
      el = linie(true);
      const alt = (await import('./js/handschrift.js'));
      const krakel = [[[16, 0], [44, 26], [32, 52], [19, 78], [6, 104], [35, 130]], [[159, 0], [177, 26], [142, 52], [137, 78], [168, 104], [165, 130]]];
      const z = alt.zahlErkennen(krakel.map(q => ({ punkte: q })));
      await setze(krakel, 1000, 830);
      erg.krakel = [z?.minP < 0.6, document.getElementById('dlgMass').open, el.seiten?.[0] ?? null];
      if (document.getElementById('dlgMass').open) {
        document.getElementById('massEingabe').value = '2,45';
        document.getElementById('massOk').click();
        await new Promise(ok => setTimeout(ok, 1200));
      }
      erg.getippt = [el.seiten?.[0], e.elemente.filter(x => x.typ === 'strich').length];
      return erg;
    }, HAND);
    gleich([r.beruehrt, r.kantteil], [3.2, 2.2], 'dicht an der Linie angenommen');
    gleich(r.krakel, [true, true, null], 'nicht lesbar: Eingabefeld ist offen, nichts geraten');
    gleich(r.getippt, [2.45, 0], 'getippter Wert steht, Handschrift ist weg');
  });

  await test('Fassung 75: Skizze aus einzelnen Linien liefert die Längen des Kantteils, Änderungen ziehen mit, Kopie bleibt eigenständig', async () => {
    await leeren();
    const r = await ed(() => {
      const e = window.aufmassApp.editor;
      e.einfuegen([
        { typ: 'linienzug', punkte: [[600, 800], [600, 1200], [800, 1200]], farbe: '#111111', breite: 8 },
        { typ: 'linienzug', punkte: [[1300, 900], [2300, 900]], farbe: '#111111', breite: 8 },
        { typ: 'linienzug', punkte: [[1300, 1300], [2300, 1300]], farbe: '#111111', breite: 8 },
      ]);
      const [t, a, b] = e.elemente, erg = {};
      e.schenkelMassSetzen(t, 0, 20); e.schenkelMassSetzen(t, 1, 10);
      e.schenkelMassSetzen(a, 0, 3.2); e.schenkelMassSetzen(b, 0, 220);
      e.auswahl = [t, a, b]; e._auswahlMelden();
      const knopf = document.getElementById('auswahlGrundriss');
      erg.knopf = [knopf.hidden, knopf.textContent];
      knopf.click();
      const ab = (x) => e.abschnitte(x).map(q => [q.stueck, q.laenge]);
      erg.ab = ab(t); erg.zeilen = e.kantliste().length;
      e.seiteMassSetzen(b, 0, 4.5); erg.mit = ab(t);
      e.auswahl = [t, a, b]; e.auswahlKopieren();
      const neu = e.elemente.slice(3);
      erg.kopie = [new Set(neu.slice(1).map(x => x.grundrissKey)).size, neu[0]?.laengenVon === neu[1]?.grundrissKey, neu[0]?.laengenVon !== t.laengenVon];
      e.seiteMassSetzen(b, 0, 5); erg.kopieAb = ab(neu[0]);
      return erg;
    });
    gleich(r.knopf, [false, 'Längen aus Skizze'], 'Knopf bei mehreren Linien');
    gleich([r.ab, r.zeilen], [[[1, 3.2], [1, 2.2]], 1], 'jede Linie eine Länge, Linien stehen nicht in der Kantliste');
    gleich(r.mit, [[1, 3.2], [1, 4.5]], 'Änderung zieht mit');
    gleich(r.kopie, [1, true, true], 'Kopie hat einen gemeinsamen eigenen Schlüssel');
    gleich(r.kopieAb, [[1, 3.2], [1, 4.5]], 'Kopie folgt dem Original nicht');
  });

  await test('Fassung 75: Bleche teilen, Wunschteilung und Verschnitt rechnen richtig', async () => {
    const r = await ed(async () => {
      const v = await import('./js/verschnitt.js');
      const e = v.einstellung(null), t = (l, x = e, w) => v.stueckeText(v.teilen(l, x, w));
      const opt = (teile, b) => v.sofort(v.optimieren(teile, b));
      const liste = (l, x = e) => v.sofort(v.rechnen(l.map(([pos, z, stueck, laenge, teilung]) => ({ pos, z, el: { teilung }, stueck, laenge })), k => [k], x));
      const o = opt([{ pos: 1, z: 20, laenge: 3, stueck: 10 }], [100, 65]);
      const knapp = liste([[1, 13.2, 5, 3]], v.einstellung({ baender: [65] }));
      const g = opt([{ pos: 1, z: 65, laenge: 3, stueck: 4 }, { pos: 2, z: 50, laenge: 2, stueck: 4 }], [100, 65]);
      // verschiedene Längen auf einer Tafel: 2,5 + 1,5 hintereinander neben 4 m
      const misch = opt([{ pos: 1, z: 50, laenge: 4, stueck: 1 }, { pos: 2, z: 50, laenge: 2.5, stueck: 1 }, { pos: 3, z: 50, laenge: 1.5, stueck: 1 }], [100]).empfehlung;
      // 12 m neben 3-m-Teilen: in 4 × 3 m passt alles, in 3 × 4 m bleibt viel übrig
      const l12 = [[1, 50, 1, 12], [2, 50, 4, 3]], b1 = v.einstellung({ baender: [100] });
      const kurz = [liste(l12, b1), liste([[1, 50, 1, 12, { wunsch: { 12000: [4, 4, 4] } }], l12[1]], b1), liste([[1, 50, 2, 12]], b1)].map(x => [v.stueckeText(x.stk.zeilen[0].stuecke), x.kuerzer]);
      // gemischte größere Liste: jedes Teil genau einmal auf einer Tafel, nichts ragt über
      const gross = liste(Array.from({ length: 14 }, (_, i) => [i + 1, 8 + (i * 7) % 45, 1 + i % 3, 1 + (i * 1.37) % 9]));
      const soll = {}, ist = {}; let passt = true;
      for (const x of gross.stk.teile) soll[x.pos + '|' + Math.round(x.laenge * 1000)] = x.stueck;
      for (const x of gross.erg.empfehlung.tafeln) {
        if (x.bahnen.reduce((s, b) => s + b.z, 0) > x.breite + 1e-6) passt = false;
        for (const b of x.bahnen) {
          if (b.teile.reduce((s, y) => s + y.n * y.laenge, 0) > x.laenge + 1e-6 || b.teile.some(y => y.z > b.z)) passt = false;
          for (const y of b.teile) { const k = y.pos + '|' + Math.round(y.laenge * 1000); ist[k] = (ist[k] || 0) + y.n * x.anzahl; }
        }
      }
      const gleichViel = Object.keys(soll).length === Object.keys(ist).length && Object.keys(soll).every(k => soll[k] === ist[k]);
      return {
        teilen: [t(4), t(5.7), t(5.55), t(12), t(12, v.einstellung({ max: 3 })), t(5.7, v.einstellung({ teilen: false })), t(5.7, e, { aus: true })],
        ueber: t(7.8, v.einstellung({ ueber: 10 })),
        wunsch: [v.wunschLesen('4 + 1,7', 5.7), v.wunschLesen('4', 5.7), v.wunschLesen('2 x 2,85', 5.7), !!v.wunschLesen('4 + 4', 5.7).fehler, !!v.wunschLesen('abc', 5.7).fehler],
        gesetzt: t(5.7, e, v.wunschSetzen(null, 5.7, [4, 1.7])),
        baender: o.baender.map(b => [b.breite, b.anzahl, Math.round(b.ausnutzung * 100)]), beste: o.beste,
        knapp: knapp.hinweise, gemischt: [g.beste, g.gemischt?.anzahl],
        misch: [misch.anzahl, misch.flaeche, misch.tafeln[0].bahnen.map(b => b.teile.map(y => y.pos))], kurz, gross: [passt, gleichViel],
        schmal: opt([{ pos: 3, z: 80, laenge: 3, stueck: 1 }], [65]).baender.map(b => [b.passt, b.zuBreit]),
      };
    });
    gleich(r.teilen, ['1 × 4,00', '2 × 2,85', '2 × 2,775', '3 × 4,00', '4 × 3,00', '1 × 5,70', '1 × 5,70'], 'Teilung');
    gleich(r.ueber, '2 × 3,95', 'mit Überlappung');
    gleich(r.wunsch, [{ stuecke: [4, 1.7] }, { stuecke: [4, 1.7] }, { stuecke: [2.85, 2.85] }, true, true], 'Wunschteilung');
    gleich(r.gesetzt, '4,00 + 1,70', 'Wunsch am Teil');
    gleich([r.baender, r.beste], [[[100, 2, 100], [65, 4, 77]], 100], 'Bandbreiten');
    gleich(r.misch, [1, 4, [[1], [2, 3]]], 'verschiedene Längen auf einer Tafel');
    gleich(r.kurz, [['4 × 3,00', [12]], ['3 × 4,00', []], ['3 × 4,00', []]], 'kürzer geteilt nur, wenn es Blech spart, Wunsch bleibt');
    gleich(r.gross, [true, true], 'große Liste vollständig und ohne Überstand');
    wahr(r.knapp.some(h => /Mit Z 13 statt 13,2 passen 5 statt 4/.test(h)), 'Hinweis auf knapp zu breite Streifen: ' + JSON.stringify(r.knapp));
    gleich(r.gemischt, ['gemischt', 5], 'gemischte Empfehlung');
    gleich(r.schmal, [[false, [3]]], 'zu schmales Band');
  });

  await test('Fassung 75: Fenster Kantliste mit Bandbreiten und Teilung, Einstellung steht in der Zeichnung, Zuschnitt im PDF', async () => {
    await leeren();
    await ed(() => {
      const e = window.aufmassApp.editor;
      for (let i = 0; i < 2; i++) {
        e.einfuegen([{ typ: 'linienzug', punkte: [[600 + i * 900, 800], [600 + i * 900, 1200], [800 + i * 900, 1200]], farbe: '#111111', breite: 8 }]);
        const t = e.elemente[i]; e.schenkelMassSetzen(t, 0, 20); e.schenkelMassSetzen(t, 1, 10 + i * 5);
        e.bauteilAngabeSetzen(t, { laenge: i ? 3 : 5.7 });
      }
    });
    await p.click('#btnKantliste', { timeout: 4000 });
    const fertig = () => p.waitForFunction(() => !window.aufmassApp.editor.verschnittStand().offen && !/rechnet/.test(document.getElementById('zuschnittErgebnis').textContent));
    const erg = async () => { await fertig(); return p.locator('#zuschnittErgebnis').innerText(); };
    await fertig();
    wahr(/5,70 m in 2 × 2,85 \(Pos\. 1\)/.test(await erg()), 'Teilung im Ergebnis');
    wahr(await p.locator('#zuschnittErgebnis canvas').count() > 0, 'Tafeln sind gezeichnet');
    wahr(await ed(() => { const c = document.querySelector('#zuschnittErgebnis canvas'), d = c.getContext('2d').getImageData(c.width >> 1, c.height * 0.15 | 0, 1, 1).data; return d[3] === 255 && !(d[0] > 250 && d[1] > 250 && d[2] > 250); }), 'Tafel ist farbig');
    await p.locator('.teilKnopf:visible').first().click();
    await p.click('.teilEigen'); await p.locator('#teilListe input').nth(1).fill('4 + 1,7'); await p.click('#teilOk');
    wahr(/5,70 m in 4,00 \+ 1,70/.test(await erg()), 'Wunschteilung im Ergebnis');
    await p.locator('.teilKnopf:visible').first().click();
    await p.click('.teilEigen'); await p.fill('.teilAnzahl', '1'); await p.click('#teilOk');
    wahr(!/Teilung:/.test(await erg()), 'nicht geteilt');
    await p.locator('.teilKnopf:visible').first().click();
    await p.fill('.teilAnzahl', ''); await p.click('#teilOk');
    await p.fill('#bandNeu', '1,25'); await p.locator('#bandNeu').press('Tab');
    wahr(/Band 1,25 m/.test(await erg()), 'weitere Bandbreite');
    const r = await ed(async () => {
      const e = window.aufmassApp.editor, daten = JSON.parse(JSON.stringify(e.daten())), erg = { datei: daten.kopf.zuschnitt, seiten: e.kantlisteSeiten() };
      e.laden({ ...daten, kopf: { ...daten.kopf, zuschnitt: { baender: [65], max: 3 } } });
      erg.geladen = [e.zuschnittEinstellung().baender, e.zuschnittEinstellung().max];
      const ohne = { ...daten, kopf: { ...daten.kopf } }; delete ohne.kopf.zuschnitt;
      e.laden(ohne); erg.vorgabe = e.zuschnittEinstellung().baender;
      // sechs Zeilen füllen ein Blatt, der Zuschnitt folgt danach
      const muster = JSON.parse(JSON.stringify(e.elemente[0]));
      for (let i = 0; i < 4; i++) e.einfuegen([JSON.parse(JSON.stringify(muster))]);
      erg.voll = [e.kantliste().length, e.kantlisteSeiten(), e.exportAnzahl()];
      return erg;
    });
    gleich([r.datei?.baender, r.datei?.max, r.seiten], [[125, 100, 65], 4, 2], 'in der Zeichnung gespeichert, Tabelle und Blechzuschnitt');
    gleich(r.geladen, [[65], 3], 'Einstellung der Zeichnung gilt');
    gleich(r.vorgabe, [125, 100, 65], 'ohne Angabe gilt die Vorgabe des Tablets');
    gleich(r.voll.slice(0, 2), [6, 2], 'Zuschnitt auf eigener Seite');
    await p.keyboard.press('Escape');
    await ed(() => { const e = window.aufmassApp.editor; e.zuschnittVorgabe = null; e.leeren(); });
  });

  await test('Fassung 83: über 140 Grad wird Umschlag, bis 140 bleibt der Winkel, alte Biegungen bleiben', async () => {
    await leeren();
    const r = await ed(() => {
      const e = window.aufmassApp.editor, W = (g) => g * Math.PI / 180;
      const teil = (biege) => { const w = W(180 - biege); return { typ: 'linienzug', punkte: [[500, 700], [1000, 700], [1000 - 300 * Math.cos(w), 700 + 300 * Math.sin(w)]], farbe: '#111111', breite: 8 }; };
      const winkel = () => e.schenkelTabelle(e.elemente[0]).schenkel.slice(1).map(s => (s.umschlag ? 180 : Math.round(180 - s.winkel)));
      const erg = {};
      // zwei Striche verbinden
      for (const g of [120, 140, 145, 150, 170]) {
        e.leeren(); const t = teil(g).punkte;
        e.elemente.push({ typ: 'linie', punkte: [t[0], t[1]], farbe: '#111111', breite: 8 }, { typ: 'linie', punkte: [t[1], t[2]], farbe: '#111111', breite: 8 });
        e.auswahl = [...e.elemente]; e.auswahlVerbinden(); erg['v' + g] = winkel();
      }
      e.rueckgaengig(); erg.zurueck = winkel();
      // an ein Teil mit alter 160-Grad-Biegung ansetzen: die alte bleibt, die neue wird Umschlag
      e.leeren(); e.elemente.push(teil(160)); const p = e.elemente[0].punkte;
      const alt = e._knickOrte(e.elemente), neu = e._ansetzen({ typ: 'linie', punkte: [p[0], [900, 760]] }); e._steileKnicke([neu], alt);
      erg.alt = winkel().sort((a, b) => a - b);
      // Winkel als Zahl
      e.leeren(); e.elemente.push(teil(90)); e.biegewinkelSetzen(e.elemente[0], 1, 140); erg.z140 = winkel();
      erg.meldet = e.biegewinkelSetzen(e.elemente[0], 1, 150); erg.z150 = winkel();
      // Knopf am gelben Dreieck
      e.leeren(); e.elemente.push(teil(170)); erg.offen = e.alsUmschlag(e.elemente[0]); erg.bleibt = winkel(); e.alsUmschlag(e.elemente[0], true); erg.knopf = winkel();
      return erg;
    });
    gleich(r, { v120: [120], v140: [140], v145: [180], v150: [180], v170: [180], zurueck: [170], alt: [160, 180], z140: [140], meldet: 'umschlag', z150: [180], offen: 1, bleibt: [170], knopf: [180] });
  });

  await test('Fassung 81: Zeichnung folgt den Maßen auch mit stehender Handschrift, gelesene Zahl bleibt daneben', async () => {
    await leeren(); await p.click('[data-wz=stift]');
    await ed(() => { window.aufmassApp.druckschriftSetzen(false); window.aufmassApp.druckWartenSetzen(300); const e = window.aufmassApp.editor;
      e.elemente.push({ typ: 'linienzug', punkte: [[500, 700], [1000, 700], [1000, 1200]], farbe: '#111111', breite: 8 }); e.schenkelMassSetzen(e.elemente[0], 1, 30); e.zeichnen(); });
    await schreibe('15', 700, 560, 90);
    await p.waitForTimeout(2200);
    const r = await ed(() => { const e = window.aufmassApp.editor, el = e.elemente[0], q = el.punkte, l = (i) => Math.hypot(q[i + 1][0] - q[i][0], q[i + 1][1] - q[i][1]); e.zeichnen();
      const s = e.elemente.filter(x => x.typ === 'strich'), m = (q[0][0] + q[1][0]) / 2, x = s.flatMap(t => t.punkte.map(z => z[0]));
      return { m: el.masse, v: Math.round(l(1) / l(0) * 100) / 100, n: s.length, folgt: e.handFolgt, nah: Math.abs((Math.min(...x) + Math.max(...x)) / 2 - m) < 80 }; });
    gleich([r.m, r.v, r.folgt, r.nah], [{ 0: 15, 1: 30 }, 2, true, true]);
    wahr(r.n > 0, 'Handschrift steht noch');
    await p.waitForTimeout(5200);
    wahr(await ed(() => { const e = window.aufmassApp.editor; e.zeichnen(); return e._handLabels.length === 1 && !e._handLabels[0].versteckt; }), 'Kontrollwert bleibt');
  });

  await test('Fassung 81: Skizze antippen im Werkzeug Auswahl, Maße wandern beim Umwandeln, Plus und Minus an Seiten', async () => {
    await leeren(); await p.click('[data-wz=auswahl]');
    const r = await ed(() => { const e = window.aufmassApp.editor;
      e.elemente.push({ typ: 'linienzug', punkte: [[500, 700], [1100, 700], [1100, 1100]], farbe: '#111111', breite: 8 }); const el = e.elemente[0]; e.schenkelMassSetzen(el, 0, 7);
      e.auswahl = [el]; e.auswahlKantteilSetzen(false); const a = { s: el.seiten, m: el.masse }; e.auswahlKantteilSetzen(true); const b = { s: el.seiten, m: el.masse }; e.auswahlKantteilSetzen(false); e.zeichnen();
      return { a, b, offen: e._mLabels.filter(l => l.offen && l.seite).map(l => l.i) }; });
    gleich([r.a.s, r.a.m === undefined, r.b.m, r.b.s === undefined, r.offen], [{ 0: 0.07 }, true, { 0: 7 }, true, [1]], 'Maße und Fragezeichen');
    await p.mouse.click(...await S(1100, 960));
    await p.waitForSelector('#dlgMass[open]');
    await p.fill('#massEingabe', '3,50'); await p.click('#massPlus'); await p.keyboard.type('2,20'); await p.click('#massOk');
    gleich(await ed(() => window.aufmassApp.editor.elemente[0].seiten[1]), 5.7, 'Plus im Fenster');
    // ziehen verschiebt weiterhin
    const vor = await ed(() => window.aufmassApp.editor.elemente[0].punkte[0][0]);
    await p.mouse.move(...await S(800, 900)); await p.mouse.down(); await p.mouse.move(...await S(900, 900), { steps: 5 }); await p.mouse.up();
    wahr(Math.abs(await ed(() => window.aufmassApp.editor.elemente[0].punkte[0][0]) - vor - 100) < 3, 'Verschieben');
    gleich(await ed(async () => { const { meterAus } = await import('./js/zuschnitt.js'); return ['3,0 + 5', '3,0 - 5', '5 - 3,0', '250', '3,0 +'].map(t => meterAus(t)?.wert ?? null); }), [3.05, 2.95, null, 2.5, null], 'jede Zahl nach ihrer Regel');
  });

  await test('Fassung 81: Plus neben eine Seite geschrieben', async () => {
    await leeren(); await p.click('[data-wz=stift]');
    await ed(() => { const e = window.aufmassApp.editor; e.elemente.push({ typ: 'linie', punkte: [[400, 900], [1800, 900]], farbe: '#111111', breite: 8, kantteil: false, summe: true }); e._geaendert(); });
    await schreibe('15', 700, 740, 100);
    await strich([[850, 790], [910, 790]]); await strich([[880, 760], [880, 820]]);
    await schreibe('2', 960, 740, 100);
    await p.waitForTimeout(1500);
    gleich(await ed(() => window.aufmassApp.editor.elemente[0].seiten), { 0: 0.17 }, '15 + 2');
  });

  await test('Fassung 81: Teilung nur als Anzahl, Überlappung rechnet nach', async () => {
    await leeren();
    await ed(() => { const e = window.aufmassApp.editor; e.elemente.push({ typ: 'linienzug', punkte: [[600, 800], [600, 1200], [800, 1200]], farbe: '#111111', breite: 8 }); const t = e.elemente[0]; e.schenkelMassSetzen(t, 0, 20); e.schenkelMassSetzen(t, 1, 10); e.bauteilAngabeSetzen(t, { laenge: 15 });
      e.kopfSetzen({ zuschnitt: { baender: [100, 65], max: 4, ueber: 2 } }); });
    await p.click('#btnKantliste'); await p.locator('.teilKnopf:visible').first().click();
    gleich(await p.inputValue('.teilAnzahl'), '4', 'Vorschlag');
    const text = async (n) => { await p.fill('.teilAnzahl', n); return [await p.textContent('.teilErgebnis'), await p.locator('.teilWarnung').isVisible()]; };
    gleich([await text('3'), await text('2'), await text('8'), await text('1')], [['3 × 5,014 m', true], ['2 × 7,51 m', true], ['8 × 1,893 m', false], ['nicht geteilt', true]], 'Stücklängen');
    await p.fill('.teilAnzahl', '3'); await p.click('#teilOk');
    const st = () => ed(() => window.aufmassApp.editor.verschnittStand().stk.zeilen[0].stuecke);
    gleich([await ed(() => window.aufmassApp.editor.elemente[0].teilung), await st()], [{ anzahl: { 15000: 3 } }, [5.014, 5.014, 5.014]], 'gespeichert');
    await ed(() => { const e = window.aufmassApp.editor; e.kopfSetzen({ zuschnitt: { baender: [100, 65], max: 4, ueber: 0 } }); });
    gleich(await st(), [5, 5, 5], 'ohne Überlappung');
    await p.click('#kantZu').catch(() => {}); await p.keyboard.press('Escape');
  });

  await test('Fassung 81: Leiste der Auswahl passt im Hochformat, Löschen steht ganz rechts unten', async () => {
    await p.setViewportSize({ width: 800, height: 1280 }); await p.waitForTimeout(200);
    await leeren(); await p.click('[data-wz=auswahl]');
    const r = await ed(() => { const e = window.aufmassApp.editor; e.elemente.push({ typ: 'linienzug', punkte: [[500, 700], [500, 500], [1000, 500], [1000, 1100]], farbe: '#111111', breite: 6 }); e.teilWaehlen(e.elemente[0]); e.zeichnen();
      const R = (x) => x.getBoundingClientRect(), l = R(document.getElementById('auswahlLeiste')), k = [...document.querySelectorAll('#auswahlLeiste button')].filter(b => b.offsetParent).map(R), d = R(document.getElementById('auswahlLoeschen'));
      return { passt: l.right <= innerWidth && k.every(x => x.right <= l.right && x.left >= l.left), unten: Math.abs(d.bottom - Math.max(...k.map(x => x.bottom))) < 1, rechts: l.right - d.right < 12 }; });
    await p.setViewportSize({ width: 1280, height: 858 }); await p.waitForTimeout(200);
    gleich(r, { passt: true, unten: true, rechts: true });
  });

  // Attika mit Umschlägen an beiden Enden und offener Grundriss mit fünf Seiten
  const attika = () => ed(async () => {
    const { schenkelZuZug } = await import('./js/winkel.js'), e = window.aufmassApp.editor;
    const z = schenkelZuZug([500, 900], [{ laenge: 20, richtung: -50 }, { laenge: 40, winkel: 0, umschlag: true }, { laenge: 160, winkel: 40 }, { laenge: 400, winkel: 85 }, { laenge: 200, winkel: 95 }, { laenge: 40, winkel: 40 }, { laenge: 20, winkel: 0, umschlag: true }].map(x => ({ seite: 1, ...x })));
    const el = { typ: 'linienzug', ...z, farbe: '#111111', breite: 6 }, g = { typ: 'linienzug', punkte: [[1300, 1500], [1300, 1000], [1850, 1000], [1850, 1270], [2120, 1270], [2120, 1570]], farbe: '#111111', breite: 8, kantteil: false, summe: true };
    e.elemente.push(el, g);
    [1, 2, 8, 20, 10, 2, 1].forEach((x, k) => e.schenkelMassSetzen(el, e.schenkelVon(el)[k], x));
    [15, 30, 8, 7, 9].forEach((x, k) => e.seiteMassSetzen(g, k, x));
    e.auswahl = [el, g]; e.auswahlGrundrissSetzen(true); e.auswahlAufheben(); e.zeichnen();
  });
  const ueberdeckt = () => ed(async () => {
    const { ueberlappt, streckeTrifft } = await import('./js/beschriftung.js'), e = window.aufmassApp.editor, schlecht = [];
    e.zeichnen();
    const l = [...e._mLabels, ...e._wLabels.map(w => ({ ...w, minX: w.minX + 4, maxX: w.maxX - 4, minY: w.minY + 4, maxY: w.maxY - 4 }))];
    l.forEach((a, i) => l.slice(i + 1).forEach(b => {
      const kreis = (x) => (x.r ? Math.hypot(Math.max(Math.min((x === a ? b : a).maxX, (x.minX + x.maxX) / 2), (x === a ? b : a).minX) - (x.minX + x.maxX) / 2, Math.max(Math.min((x === a ? b : a).maxY, (x.minY + x.maxY) / 2), (x === a ? b : a).minY) - (x.minY + x.maxY) / 2) < x.r : true);
      if (ueberlappt(a, b) && kreis(a) && kreis(b)) schlecht.push([a.i ?? 'w' + a.grad, b.i ?? 'w' + b.grad]);
    }));
    for (const a of e._mLabels) for (const x of e.elemente) for (let j = 1; j < x.punkte.length; j++) if (streckeTrifft(x.punkte[j - 1], x.punkte[j], a)) schlecht.push([a.i, 'Linie']);
    return schlecht;
  });

  await test('Fassung 81: Maße, Winkelscheiben und Linien überdecken sich nicht', async () => {
    await leeren(); await attika();
    gleich(await ueberdeckt(), [], 'Attika und Grundriss');
    // von Hand auf eine Linie oder aufeinander geschobene Zahlen und Scheiben weichen aus
    await ed(() => { const e = window.aufmassApp.editor; e.elemente[1].mOff = { 2: [10, 0] }; const w = e._wLabels; const el = e.elemente[0]; el.wOff = Object.fromEntries(w.slice(0, 2).map(l => [l.ecke, [1000 - l.px, 800 - l.py]])); });
    gleich(await ueberdeckt(), [], 'nach dem Verschieben');
  });

  await test('Fassung 81: Namen der Seiten wandern mit, andere Maße auf einer Länge werden Position 1a', async () => {
    await leeren(); await attika();
    // das Fenster setzt den Cursor nach 50 ms ins Maßfeld: erst danach schreiben, sonst landet der Name im Maß
    const seite = async (i) => { await ed((i) => { const e = window.aufmassApp.editor; e._massFragen({ el: e.elemente[1], i, seite: true }); }, i); await p.waitForTimeout(120); };
    await seite(0); await p.fill('#massName', 'Traufe links'); await p.click('#massOk');
    await seite(1); await p.click('#massNamen button >> text=OG'); await p.click('#massAnders');
    await p.waitForSelector('#dlgAnders[open]');
    await p.locator('#andersListe input').nth(3).fill('45');
    gleich(await p.textContent('#andersZ'), 'Zuschnitt Z = 69 cm', 'Z im Fenster');
    await p.fill('#andersLaenge', '12,0'); await p.click('#andersOk');
    const liste = () => ed(() => window.aufmassApp.editor.kantliste().map(k => [k.pos, k.z, k.meter, (k.abschnitte || [k]).map(a => [a.laenge, a.lage || ''])]));
    gleich(await liste(), [[1, 44, 57, [[15, 'Traufe links'], [18, 'OG'], [8, ''], [7, ''], [9, '']]], ['1a', 69, 12, [[12, 'OG']]]], 'Teil der Länge');
    gleich(await ueberdeckt(), [], 'mit Namen und drittem Teil');
    // ganze Seite, später anderes Maß am Grundriss: beide rechnen nach
    await seite(1); await p.click('#massAnders'); gleich(await p.locator('#andersListe input').nth(3).inputValue(), '45', 'vorhandene Maße'); await p.fill('#andersLaenge', '30,0'); await p.click('#andersOk');
    await ed(() => { const e = window.aufmassApp.editor; e.seiteMassSetzen(e.elemente[1], 1, 25); });
    gleich((await liste()).map(k => [k[0], k[2]]), [[1, 39], ['1a', 25]], 'ganze Seite');
    // gespeichert und geladen, Verschnitt rechnet mit 1a, Löschen gibt die Länge zurück
    const r = await ed(() => { const e = window.aufmassApp.editor; e.laden(JSON.parse(JSON.stringify(e.daten()))); const v = e.verschnitt().stk.zeilen.map(z => z.pos), t = e.elemente.find(x => x.abw); e.auswahl = [t]; e.auswahlLoeschen(); return [[...new Set(v)], e.kantliste().length, e.kantliste()[0].meter]; });
    gleich(r, [[1, '1a'], 1, 64], 'geladen und gelöscht');
  });

  await test('Fassung 76: Bemaßen über Auswahl setzt die echten Maße, Skizze in Metern, ein Zurück-Schritt', async () => {
    await leeren();
    await ed(() => {
      const e = window.aufmassApp.editor;
      e.elemente.push({ typ: 'linienzug', punkte: [[300, 600], [900, 600], [900, 1000]], farbe: '#111111', breite: 8 });
      e.elemente.push({ typ: 'linienzug', punkte: [[1600, 600], [2200, 600], [2200, 1000]], farbe: '#111111', breite: 8, kantteil: false });
      e._geaendert(); e.teilWaehlen(e.elemente[0]);
    });
    await p.click('#auswahlWinkel');
    const mass = (n) => p.locator('#winkelTabelle input[data-art="mass"]').nth(n);
    gleich(await p.locator('#winkelTabelle th').nth(1).textContent(), 'Maß cm', 'Spalte');
    await mass(0).fill('15 + 2,5'); await mass(0).press('Enter');
    wahr(await mass(1).evaluate(i => i === document.activeElement), 'Enter springt zum nächsten Maß');
    await mass(1).fill('8');
    await mass(0).focus();
    gleich(await p.textContent('#winkelZ'), 'Zuschnitt Z = 25,5 cm', 'Z rechnet mit');
    await p.click('#winkelOk');
    const r = () => ed(() => { const e = window.aufmassApp.editor; e.zeichnen(); return { m: e.elemente[0].masse || {}, s: e.elemente[1].seiten || {}, zahlen: (e._mLabels || []).filter(l => l.el === e.elemente[0] && !l.offen).length, liste: e.kantliste().length }; });
    gleich(await r(), { m: { 0: 17.5, 1: 8 }, s: {}, zahlen: 2, liste: 1 }, 'Maße stehen am Teil und in der Kantliste');
    // ein Maß leeren, danach mit einem Schritt zurück
    await ed(() => { const e = window.aufmassApp.editor; e.teilWaehlen(e.elemente[0]); });
    await p.click('#auswahlWinkel'); gleich(await mass(0).inputValue(), '17,5', 'Maß steht im Fenster');
    await mass(0).fill(''); await p.click('#winkelOk');
    gleich((await r()).m, { 1: 8 }, 'geleert');
    await p.click('#btnZurueck'); gleich((await r()).m, { 0: 17.5, 1: 8 }, 'Zurück');
    await ed(() => { const e = window.aufmassApp.editor; e.teilWaehlen(e.elemente[1]); });
    await p.click('#auswahlWinkel');
    gleich(await p.locator('#winkelTabelle th').nth(1).textContent(), 'Länge m', 'Spalte der Skizze');
    await mass(0).fill('5,5'); await p.click('#winkelOk');
    gleich((await r()).s, { 0: 5.5 }, 'Seite der Skizze');
  });

  await test('Fassung 76: wartender Schenkel bekommt jede Zahl, sie springt an den Schenkel; sonst zählt nur, was direkt daneben steht', async () => {
    await leeren();
    await p.click('[data-wz=stift]');
    await ed(() => { window.aufmassApp.druckschriftSetzen(false); window.aufmassApp.druckWartenSetzen(400); const e = window.aufmassApp.editor;
      e.elemente.push({ typ: 'linienzug', punkte: [[400, 700], [1100, 700], [1100, 1300]], farbe: '#111111', breite: 8 });
      e.elemente.push({ typ: 'linie', punkte: [[1700, 1500], [2600, 1500]], farbe: '#111111', breite: 8, kantteil: false });
      e._geaendert(); });
    const stand = () => ed(() => { const e = window.aufmassApp.editor; e.zeichnen(); return { m: e.elemente.find(x => x.typ === 'linienzug').masse || {}, n: e.elemente.filter(x => x.typ === 'strich').length, wartet: !!e.gewaehlterSchenkel(), s: e.elemente.find(x => x.kantteil === false).seiten || {} }; });
    const warten = (i) => ed((i) => { const e = window.aufmassApp.editor; e.schenkelWaehlen(e.elemente.find(x => x.typ === 'linienzug'), i); }, i);
    // 5 cm groß quer über eine andere Linie geschrieben, Druckschrift aus
    await warten(0);
    await schreibe('15', 1800, 1250, 500);
    await p.waitForTimeout(1900);
    gleich(await stand(), { m: { 0: 15 }, n: 0, wartet: false, s: {} }, 'große Zahl weit weg');
    // nicht lesbar: der Schenkel wartet weiter
    await warten(1);
    await strich([[1700, 500], [1760, 420], [1820, 500], [1880, 420], [1940, 500], [2000, 420], [2060, 500], [1700, 520], [2060, 540]]);
    await p.waitForTimeout(1500);
    let z = await stand();
    gleich([z.m, z.wartet], [{ 0: 15 }, true], 'nicht gelesen');
    await ed(() => { const e = window.aufmassApp.editor; e.elemente = e.elemente.filter(x => x.typ !== 'strich'); e.schenkelWaehlen(null); });
    // ohne wartenden Schenkel: 2,5 cm daneben und über das Ende hinaus zählt nicht
    await schreibe('3', 1350, 950, 110); await p.waitForTimeout(1500);
    await schreibe('3', 1130, 1420, 110); await p.waitForTimeout(1500);
    gleich((await stand()).m, { 0: 15 }, 'zu weit weg');
    await schreibe('3', 2100, 1700, 110); await p.waitForTimeout(1500);
    gleich((await stand()).s, {}, 'Skizze: zu weit weg');
    // direkt daneben zählt; die Handschrift bleibt bei ausgeschalteter Druckschrift stehen
    const vorher = (await stand()).n;
    await schreibe('3', 1160, 950, 110); await p.waitForTimeout(1900);
    z = await stand();
    gleich([z.m, z.n > vorher], [{ 0: 15, 1: 3 }, true], 'direkt daneben');
  });

  await test('Fassung 76: Zahlenfeld antippen markiert die ganze Zahl; „L =“ auch bei mehreren Längen', async () => {
    await leeren();
    await ed(() => {
      const e = window.aufmassApp.editor;
      e.elemente.push({ typ: 'linienzug', punkte: [[300, 600], [900, 600], [900, 1000]], farbe: '#111111', breite: 8, masse: { 0: 20, 1: 14 } });
      e.abschnitteSetzen(e.elemente[0], [{ stueck: 1, laenge: 12 }, { stueck: 2, laenge: 5.8 }]);
      e._geaendert(); e.teilWaehlen(e.elemente[0]);
    });
    const texte = await ed(() => { const e = window.aufmassApp.editor, c = document.createElement('canvas').getContext('2d'), t = [], alt = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (x, ...r) { t.push(String(x)); return alt.call(this, x, ...r); };
      e.zeichnen(); CanvasRenderingContext2D.prototype.fillText = alt; return t.filter(x => /\d × /.test(x)); });
    gleich([texte[0], /^\u00a0+2 × 5,80 m$/.test(texte[1])], ['L = 1 × 12,00 m', true], 'Längen unter Z: ' + JSON.stringify(texte));
    await p.click('#auswahlWinkel');
    const mass = (n) => p.locator('#winkelTabelle input[data-art="mass"]').nth(n), w = (n) => p.locator('#winkelTabelle input[data-leucht="winkel"]').nth(n);
    await mass(1).click(); await p.keyboard.type('8');
    await mass(0).click(); await p.keyboard.type('17,5');
    gleich([await mass(0).inputValue(), await mass(1).inputValue()], ['17,5', '8'], 'erste Ziffer ersetzt die Zahl');
    // Winkel ändern baut die Tabelle neu: der Tipp ins nächste Feld kommt trotzdem an
    await w(0).click(); await p.keyboard.type('80');
    const o = await mass(1).boundingBox(); await p.mouse.click(o.x + o.width - 12, o.y + 20); await p.waitForTimeout(60);
    await p.keyboard.type('9');
    gleich([await w(0).inputValue(), await mass(1).inputValue()], ['80', '9'], 'nach dem Winkel');
    // zweiter Tipp setzt den Cursor: anhängen statt ersetzen
    await mass(0).click(); const b = await mass(0).boundingBox(); await p.waitForTimeout(600);
    await p.mouse.click(b.x + b.width - 6, b.y + b.height / 2); await p.keyboard.type('5');
    gleich(await mass(0).inputValue(), '17,55', 'zweiter Tipp: Cursor');
    await p.click('#winkelAbbrechen');
  });

  await test('Fassung 77: Kaminkeil fragt alle Maße ab, zeichnet, lässt sich ändern und speichert DXF und PDF', async () => {
    await leeren();
    await vorlage('kaminkeil');
    gleich(await p.locator('#dlgKeil input[data-mass]').evaluateAll(l => l.map(i => i.value).join('')), '150,7', 'nur Aufkantung und Blechdicke vorausgefüllt');
    wahr(await p.locator('#keilOk').isDisabled() && /Kaminecke.*Dachneigung.*Zugabe/.test(await p.textContent('#keilHinweis')), 'fehlende Maße werden genannt');
    await p.selectOption('#keilEcke', 'rechts');
    const werte = { neigung: '10', breite: '40', keilhoehe: '8', keiltiefe: '10', aufkantung: '15', dachblech: '25', ueberstand: '20', frei: '8', radius: '6' };
    await p.fill('#dlgKeil [data-mass=blech]', '');
    for (const [k, v] of Object.entries(werte)) await p.fill(`[data-mass="${k}"]`, v);
    for (const [k, art] of [['oben', 'ohne'], ['seite', 'Umschlag'], ['dach', 'Falz'], ['rand', 'ohne']]) {
      await p.selectOption(`[data-zugabe="${k}"]`, art);
      if (art !== 'ohne') await p.fill(`[data-zugabe-mass="${k}"]`, '2,5');
    }
    gleich([await p.textContent('#keilHinweis'), await p.locator('#keilOk').isDisabled()], ['Es fehlt noch: Blechdicke.', true], 'ein Maß fehlt');
    await p.fill('[data-mass="blech"]', '0,7');
    gleich(await p.textContent('#keilHinweis'), 'Kaminrückseite 79°, Keil 16°, Dach 174°, freie Fläche 91°', 'Winkel wie im Muster');
    await p.click('#keilOk');
    const lesen = () => ed(async () => {
      const a = window.aufmassApp, el = a.editor.elemente[0], m = await import('./js/kaminkeil.js'), d = m.verwahrungVon(el);
      const dateien = await a.dateienErzeugen(true), cad = dateien.filter(x => x.unter === 'CAD');
      const roh = await Promise.all(cad.map(async x => new Uint8Array(await x.blob.arrayBuffer())));
      return { typ: el.typ, anzahl: a.editor.elemente.length, kontur: d.kontur.map(q => [Math.round(q[0] * 100) / 100, Math.round(q[1] * 100) / 100]), korrektur: d.korrektur, namen: cad.map(x => x.name), pdf: dateien.find(x => /\.pdf$/.test(x.name)).name,
        art: String.fromCharCode(...roh[1].slice(0, 5)), dxf: new TextDecoder('windows-1252').decode(roh[0]) };
    });
    const r = await lesen();
    // Umriss des Musters "Kaminkeil Muster 10 Grad", ohne Biegekorrektur
    gleich(r.kontur, [[0, 230], [-400, 230], [-425, 230], [-425, 81.15], [-435.54, -33.11], [-474.5, -279.23], [-449.81, -283.14], [-453.72, -307.84], [138.9, -401.66], [142.81, -376.97], [201.75, -4.68], [203.6, 75.3], [138.61, 76.81], [80, 136.79], [80, 230]], 'Umriss');
    gleich([r.typ, r.anzahl, r.korrektur, r.art], ['verwahrung', 1, false, '%PDF-'], 'Element und PDF');
    gleich(r.namen, ['.dxf', '.pdf'].map(x => r.pdf.replace(/( \d{4}-\d\d-\d\d)\.pdf$/, ` Kaminverwahrung Blechdach$1${x}`)), 'DXF und PDF mit gleichem Namen');
    wahr(/POLYLINE/.test(r.dxf) && r.dxf.includes('Kaminrückseite') && r.dxf.trim().endsWith('EOF'), 'DXF vollständig');
    // Maße ändern: dasselbe Detail, dickeres Blech bekommt die Biegekorrektur; ein Zurück-Schritt
    await p.click('#auswahlVerwahrung');
    gleich([await p.inputValue('[data-mass="keilhoehe"]'), await p.inputValue('[data-zugabe="dach"]')], ['8', 'Falz'], 'Maße stehen wieder da');
    await p.fill('[data-mass="blech"]', '2'); await p.click('#keilOk');
    const n = await lesen();
    gleich([n.anzahl, n.korrektur], [1, true], 'geändert, nicht verdoppelt');
    await ed(() => window.aufmassApp.editor.rueckgaengig());
    gleich((await lesen()).korrektur, false, 'ein Zurück-Schritt');
    // Radierer lässt das Detail stehen, Öffnen und Speichern erhält es
    gleich(await ed(() => { const e = window.aufmassApp.editor, d = JSON.parse(JSON.stringify(e.daten())); e._radieren([e.elemente[0].cx, e.elemente[0].cy], false, {}); const a = e.elemente.length; e.laden(d); return [a, e.verwahrungen()[0].werte.keiltiefe]; }), [1, 10], 'Radierer und Laden');
  });

  await test('Fassung 77: Kaminkeil meldet unmögliche Eingaben, links ist das Spiegelbild, zweites Detail mit eigenem Namen', async () => {
    await leeren();
    const r = await ed(async () => {
      const m = await import('./js/kaminkeil.js'), a = window.aufmassApp, o = { art: 'ohne' };
      const w = { ecke: 'rechts', modus: 'cm', neigung: 30, breite: 60, keilhoehe: 20, keiltiefe: 30, aufkantung: 15, dachblech: 25, ueberstand: 20, frei: 8, radius: 6, blech: 0.7, zugabe: { oben: o, seite: o, dach: o, rand: o } };
      const text = (x) => { try { m.kaminkeil({ ...w, ...x }); return ''; } catch (e) { return e.message; } };
      const g = (x) => x * 180 / Math.PI, k = m.kaminkeilWinkel(w);
      const zurueck = m.kaminkeilWinkel({ ...w, modus: 'winkel', keilwinkel: g(k.W), rueckwinkel: g(k.P) });
      const spiegel = m.kaminkeil({ ...w, ecke: 'links' }).kontur.every((p, i) => Math.abs(p[0] + m.kaminkeil(w).kontur[i][0]) < 1e-9);
      // Beispiel der Excel: Dachneigung 45,7°, Keil 21,6°, Kaminrückseite 61° ergibt Dach 171,7°
      const excel = m.kaminkeilWinkel({ ...w, modus: 'winkel', neigung: 45.7, keilwinkel: 21.6, rueckwinkel: 61 });
      a.editor.verwahrungSetzen(w); a.editor.verwahrungSetzen({ ...w, ecke: 'links' });
      const seiten = a.editor.elemente.map(e => Math.floor(e.cy / 2260));
      const namen = (await a.dateienErzeugen(true)).map(x => x.name).filter(x => x.endsWith('.dxf'));
      return { unmoeglich: text({ modus: 'winkel', neigung: 10, keilwinkel: 21.6, rueckwinkel: 61 }), gross: text({ radius: 90 }), fehlt: text({ ueberstand: null }), summe: g(k.P + k.W + k.G + k.F), h: zurueck.h, t: zurueck.t, spiegel, excel: g(excel.G), seiten, namen };
    });
    wahr(/gibt es bei 10° Dachneigung nicht.*29°/.test(r.unmoeglich), 'unmögliche Winkel: ' + r.unmoeglich);
    wahr(/Radius Innenecke ist zu groß/.test(r.gross) && r.fehlt === 'Es fehlt: Seitlicher Überstand.', r.gross + r.fehlt);
    wahr(nahe(r.summe, 360) && nahe(r.h, 200) && nahe(r.t, 300) && r.spiegel, `Summe ${r.summe}, Höhe ${r.h}, Tiefe ${r.t}`);
    wahr(nahe(r.excel, 171.7, 0.1), 'Excel-Beispiel ' + r.excel);
    gleich(r.seiten, [0, 1], 'je Detail ein Blatt');
    wahr(/ Kaminverwahrung Blechdach 2 \d{4}-\d\d-\d\d\.dxf$/.test(r.namen[1]) && r.namen.length === 2, 'Datum am Ende: ' + r.namen);
  });

  await test('Fassung 78: Kantprüfung weist nur hin (Länge, Zuschnitt, Winkel, Schenkel, Blechdicke), Umschläge zählen nicht', async () => {
    await leeren();
    const r = await ed(async () => {
      const a = window.aufmassApp, e = a.editor, L = { farbe: '#111111', breite: 8, typ: 'linienzug' };
      e.kopfSetzen({ material: 'Kupfer', blechdicke: 0.6 });
      const gut = { ...L, punkte: [[300, 600], [900, 600], [900, 1000]], masse: { 0: 20, 1: 14 }, laenge: 6.4, teilung: { aus: true } };
      const lang = { ...L, punkte: [[300, 1200], [900, 1200], [900, 1500]], masse: { 0: 90, 1: 40 }, laenge: 6.4, zugabe: 5, teilung: { aus: true } };
      const geteilt = { ...L, punkte: [[1300, 600], [1900, 600], [1900, 1000]], masse: { 0: 20, 1: 0.8 }, laenge: 12 };
      const spitz = { ...L, punkte: [[1300, 1300], [1900, 1300], [1500, 1500]], masse: { 0: 20, 1: 14 } };
      const umschlag = { ...L, punkte: [[2200, 600], [2700, 600], [2700, 618], [2640, 618]], ohneMass: [1], masse: { 0: 20, 2: 0.8 } };
      e.elemente.push(gut, lang, geteilt, spitz, umschlag); e._geaendert(); e.zeichnen();
      const h = e.kantPruefung(), t = (el) => h.get(el) || [];
      const gelb = e._pLabels.map(l => e.elemente.indexOf(l.el));
      const dicke = [['Zink', 5], ['Ugitop', 0.7], ['Ugitop', 1.5], ['Stahl verzinkt', 2.5], ['Edelstahl', 1.5], ['Alu Anthrazit', 3]].map(([material, blechdicke]) => { e.kopfSetzen({ material, blechdicke }); return e.dickeHinweis(); });
      e.kopfSetzen({ material: 'Kupfer', blechdicke: 0.6 });
      return { gut: t(gut), lang: t(lang), geteilt: t(geteilt), spitz: t(spitz), umschlag: t(umschlag), gelb, dicke, text: e.materialText() };
    });
    gleich([r.gut, r.umschlag, r.text], [[], [], 'Kupfer 0,6 mm'], 'nichts auffällig');
    gleich(r.lang, ['Länge 6,45 m: Die Maschine kantet höchstens 6,40 m', 'Zuschnitt 130 cm: Der Anschlag reicht bis 125 cm'], 'Länge mit Zugabe, Zuschnitt');
    gleich(r.geteilt, ['Schenkel 0,8 cm: unter 1 cm schwer zu greifen'], 'geteilte Länge zählt je Stück');
    wahr(r.spitz.length === 1 && /^Biegewinkel 153°/.test(r.spitz[0]), 'Winkel: ' + r.spitz);
    gleich(r.gelb, [1, 2, 3], 'gelbe Dreiecke am Blatt');
    gleich(r.dicke.map(t => t.split(':')[0]), ['', '', 'Edelstahl 1,5 mm', 'Stahl 2,5 mm', 'Edelstahl 1,5 mm', ''], 'Blechdicke');
    await p.click('#btnKantliste');
    gleich([await p.locator('#kantTabelle .kantHinweisZeile').count(), await p.locator('#kantDicke').isVisible(), await p.locator('#kantPreisKnopf').isVisible()], [4, false, false], 'Kantliste; ohne Büro-Recht kein Preis-Knopf');
    await p.click('#kantZu');
    // Blattkopf: Blechdicke eintragen, falsche Eingabe wird abgelehnt
    await ed(() => window.aufmassApp.editor.hooks.onKopfAntippen());
    gleich(await p.inputValue('#kopfDicke'), '0,6', 'Blechdicke steht da');
    await p.fill('#kopfDicke', 'dick'); await p.click('#kopfOk');
    wahr(await p.locator('#dlgKopf').isVisible(), 'falsche Eingabe');
    await p.fill('#kopfDicke', '0,7 mm'); await p.click('#kopfOk');
    gleich(await ed(() => { const e = window.aufmassApp.editor, d = JSON.parse(JSON.stringify(e.daten())); const s = e.kopf.blechdicke; delete d.kopf.blechdicke; e.laden(d); const n = e.kopf.blechdicke ?? null; e.kopfSetzen({ material: '' }); return [s, n]; }), [0.7, null], 'gemerkt, gehört zur Zeichnung');
  });

  await test('Fassung 78: Preis je Kantteil rechnet wie der Fertigungskalkulator, nur mit Preisdatei, nie im PDF', async () => {
    await leeren();
    const r = await ed(async () => {
      const m = await import('./js/preis.js');
      // Beispielwerte, keine echten Preise
      const p = m.preiseLesen(JSON.stringify({ stand: 'Test', satz: 60, minJeMeter: 5, material: [{ name: 'Titanzink', dicke: 0.7, ek: 2, kgm2: 5, zuschlag: 1.5, passt: ['Zink'] }, { name: 'Kupfer', dicke: 0.6, ek: 10, kgm2: 5, zuschlag: 1 }, { name: 'Kupfer', dicke: 1, ek: 10, kgm2: 9, zuschlag: 1 }, { name: 'ohne Preis', dicke: 1, ek: 0, kgm2: 9, zuschlag: 1 }] }));
      const z = m.preisZeilen([{ pos: 1, name: 'A', z: 40, stueck: 2, meter: 6 }, { pos: 2, name: '', z: null, stueck: 1, meter: 3 }, { pos: 3, name: '', z: 40, stueck: 1, meter: null }], p, p.material[0]);
      return { anzahl: p.material.length, kaputt: [m.preiseLesen('x'), m.preiseLesen('{}')], wahl: [['Zink', null], ['zink', 0.8], ['Kupfer', 1], ['Kupfer', null], ['', 0.7]].map(([a, b]) => m.materialWaehlen(p, a, b)), z, ohne: await m.preiseLaden() };
    });
    gleich([r.anzahl, r.kaputt, r.wahl, r.ohne], [3, [null, null], [0, -1, 2, 1, -1], null], 'Material finden, ohne Anmeldung keine Preise');
    // 0,40 m Zuschnitt x 15 €/m² = 6 € plus 5 Minuten zu 60 €/h = 5 € je Meter
    gleich(r.z.map(x => [x.jeMeter, x.summe]), [[11, 66], [null, null], [11, null]], 'Rechnung');
  });

  await test('Fassung 78: Fensterbank fragt alle Maße ab, zeichnet Abwicklung und Profil, DXF in voller Länge', async () => {
    await leeren();
    await vorlage('fensterbank');
    gleich(await p.locator('#dlgBank input[data-mass]').evaluateAll(l => l.map(i => i.value)), ['', '', '5', '1,5', '1', '2,5', '5', '5'], 'übliche Maße vorausgefüllt'); wahr(await p.locator('#bankOk').isDisabled(), 'Länge und Ausladung fehlen');
    for (const [k, v] of Object.entries({ laenge: '126', ausladung: '21', tropfkante: '4', umschlag: '', hinten: '2,5', seite: '1,5' })) await p.fill(`#dlgBank [data-mass=${k}]`, v);
    wahr(/Es fehlt noch: Umschlag/.test(await p.textContent('#bankHinweis')) && await p.locator('#bankOk').isDisabled(), 'nennt, was fehlt');
    await p.fill('#dlgBank [data-mass=umschlag]', '0,5'); wahr(/nicht länger/.test(await p.textContent('#bankHinweis')), 'Rand länger als der Umschlag'); await p.fill('#dlgBank [data-mass=umschlag]', '1,5'); await p.fill('#dlgBank [data-mass=seite]', '20'); wahr(/zu hoch/.test(await p.textContent('#bankHinweis')), 'Falte vorn passt nicht'); await p.fill('#dlgBank [data-mass=seite]', '1,5');
    await p.fill('#dlgBank [data-mass=neigung]', '40'); wahr(/30°/.test(await p.textContent('#bankHinweis')), 'unmögliche Neigung');
    await p.fill('#dlgBank [data-mass=neigung]', '5');
    wahr(/Zuschnitt 30,1 x 129,0 cm, Kantwinkel vorn und hinten 85°, Faltlinie vorn 43°/.test(await p.textContent('#bankHinweis')), await p.textContent('#bankHinweis'));
    await p.click('#bankOk');
    const r = await ed(async () => {
      const a = window.aufmassApp, e = a.editor, el = e.auswahl[0], k = await import('./js/kaminkeil.js'), d = k.verwahrungVon(el);
      const umriss = (l) => l.find(x => x.typ === 'zug').punkte, breit = (u) => Math.max(...u.map(q => q[0])) - Math.min(...u.map(q => q[0]));
      const dxf = new TextDecoder('latin1').decode(k.dxfSchreiben(d.cad));
      return { art: el.art, kurz: d.kurz, blatt: Math.round(breit(umriss(d.elemente))), cad: Math.round(breit(umriss(d.cad))), ecken: umriss(d.cad).length, drei: !document.getElementById('auswahl3d').hidden,
        kant: d.cad.filter(x => x.ebene === 'KANTEN').length, profilImCad: d.cad.some(x => x.text === 'Profil'), profil: d.elemente.some(x => x.text === 'Profil'), dxf: /LINE/.test(dxf) && /POLYLINE/.test(dxf), liste: e.kantliste().length };
    });
    gleich(r, { art: 'fensterbank', kurz: true, blatt: Math.round(2.4 * (25 + 210 / Math.cos(5 * Math.PI / 180) + 65)) + 30, cad: 1290, ecken: r.ecken, drei: true, kant: 16, profilImCad: false, profil: true, dxf: true, liste: 0 }, 'Zeichnung');
    // Maße ändern: ohne seitliche Aufkantung wird der Umriss ein Rechteck
    await p.click('#auswahlVerwahrung');
    gleich(await p.inputValue('#dlgBank [data-mass=hinten]'), '2,5', 'Maße stehen wieder da');
    await p.fill('#dlgBank [data-mass=seite]', '0'); await p.fill('#dlgBank [data-mass=umschlag]', '0'); await p.click('#bankOk');
    gleich(await ed(async () => { const e = window.aufmassApp.editor, d = (await import('./js/kaminkeil.js')).verwahrungVon(e.auswahl[0]); return [e.verwahrungen().length, d.cad.find(x => x.typ === 'zug').punkte.length, d.cad.filter(x => x.ebene === 'KANTEN').length]; }), [1, 4, 2], 'geändert, nicht doppelt');
  });

  await test('Fassung 78: Fensterbank mit Falten: vorn ohne Schnitt, gefaltet so groß wie flach, Faltlinie (90 - Neigung) / 2', async () => {
    await leeren();
    const r = await ed(async () => {
      const f = await import('./js/fensterbank.js'), GR = Math.PI / 180;
      const flaeche3 = (p) => { let s = [0, 0, 0]; for (let i = 1; i < p.length - 1; i++) { const u = p[i].map((x, k) => x - p[0][k]), v = p[i + 1].map((x, k) => x - p[0][k]); s = [s[0] + u[1] * v[2] - u[2] * v[1], s[1] + u[2] * v[0] - u[0] * v[2], s[2] + u[0] * v[1] - u[1] * v[0]]; } return Math.hypot(...s) / 2; };
      const aus = [];
      for (const [neigung, seite, hinten] of [[5, 5, 2.5], [10, 2.5, 3], [0, 3, 3], [20, 1.5, 6]]) {
        const w = { laenge: 80, ausladung: 20, tropfkante: 5, umschlag: 1.5, saum: 1, hinten, seite, neigung }, d = f.fensterbank(w), u = d.cad.find(x => x.typ === 'zug').punkte, fl = f.bankFlaechen(w), m = d.masse;
        let flach = 0; u.forEach((a, i) => { const b = u[(i + 1) % u.length]; flach += (a[0] * b[1] - b[0] * a[1]) / 2; });
        const y = -Math.tan(neigung * GR), rechts = fl.filter(q => q.every(p => p[0] >= 800)), v = rechts[1]; // Seite der Tropfkante
        aus.push({ gleich: Math.abs(fl.reduce((s, q) => s + flaeche3(q), 0) / flach - 1) < 1e-6,
          // Seite der Tropfkante hängt nach dem Falten senkrecht und zeigt nach hinten
          senkrecht: Math.abs(v[3][1] - 200) < 1e-6 && Math.abs(v[3][2] - (200 * y - 50)) < 1e-6 && Math.abs(v[2][1] - (200 - seite * 10)) < 1e-6,
          // die Falte hinten steht nirgends über die seitliche Aufkantung
          drin: rechts.slice(2).flat().every(p => (p[2] - y * p[1]) * Math.cos(neigung * GR) <= seite * 10 + 1e-6), falte: Math.round(m.falte / GR * 10) / 10 });
      }
      return aus;
    });
    gleich(r, [42.5, 40, 45, 35].map(falte => ({ gleich: true, senkrecht: true, drin: true, falte })), 'Falten');
  });

  await test('Fassung 78: 3D-Ansicht faltet Kaminkeil, Fensterbank und konisches Kantteil, drehbar, Bild aufs Blatt', async () => {
    await leeren();
    const r = await ed(async () => {
      const m = await import('./js/drei.js'), k = await import('./js/kaminkeil.js');
      const flaeche3 = (t) => { const u = t[1].map((x, i) => x - t[0][i]), v = t[2].map((x, i) => x - t[0][i]); return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; };
      const aus = {};
      for (const ecke of ['rechts', 'links']) {
        const d = k.kaminkeil({ ecke, modus: 'cm', neigung: 30, breite: 40, keilhoehe: 12, keiltiefe: 30, aufkantung: 15, dachblech: 20, ueberstand: 15, frei: 4, radius: 1, blech: 0.7, zugabe: { oben: { art: 'ohne' }, seite: { art: 'Falz', mass: 3 }, dach: { art: 'Umschlag', mass: 2 }, rand: { art: 'ohne' } } });
        const netz = m.keilNetz(d, ecke === 'links'), u = k.bogenPunkte(d.kontur);
        let flach = 0; u.forEach((a, i) => { const b = u[(i + 1) % u.length]; flach += (a[0] * b[1] - b[0] * a[1]) / 2; });
        // gefaltet bleibt die Fläche gleich, und der Rand ist rundum geschlossen (kein Riss an den Kantlinien)
        const rand = netz.kanten.slice().filter(s => !(Math.hypot(...s[0]) < 1e-9)), enden = rand.flat();
        const offen = enden.filter(q => enden.filter(o => Math.hypot(q[0] - o[0], q[1] - o[1], q[2] - o[2]) < 0.01).length < 2).length;
        aus[ecke] = [Math.abs(netz.tri.reduce((s, t) => s + flaeche3(t), 0) / Math.abs(flach) - 1) < 1e-6, offen, Math.round(Math.max(...netz.tri.flat().map(q => q[0])) + Math.min(...netz.tri.flat().map(q => q[0])))];
      }
      const bank = m.bankNetz({ laenge: 60, ausladung: 20, tropfkante: 4, umschlag: 0, saum: 0, hinten: 2, seite: 0, neigung: 0 });
      const kon = m.konischNetz([{ d: [0, 1], mass: 3, ende: 3 }, { d: [1, 0], mass: 12, ende: 12 }, { d: [0, 1], mass: 4, ende: 7 }], 200);
      return { aus, bank: [bank.kurz, bank.tri.length, Math.round(bank.tri.reduce((s, t) => s + flaeche3(t), 0))], kon: [kon.kurz, kon.tri.length, Math.max(...kon.tri.flat().map(q => q[1])), Math.min(...kon.tri.flat().map(q => q[2]))], dreiecke: m.dreiecke([[0, 0], [4, 0], [4, 4], [2, 1], [0, 4]]).length, farbe: [m.materialFarbe('Kupfer'), m.materialFarbe('Alu Anthrazit'), m.materialFarbe('')] };
    });
    gleich(r.aus.rechts.slice(0, 2), [true, 0], 'Keil rechts'); gleich(r.aus.links.slice(0, 2), [true, 0], 'Keil links');
    gleich(r.aus.rechts[2], -r.aus.links[2], 'links ist das Spiegelbild');
    // Bank 60 x (2 + 20 + 4) cm, in mm²
    gleich([r.bank, r.dreiecke, r.farbe], [[false, 6, 600 * 260], 3, ['#b87333', '#4a4f54', '#aab2ba']], 'Fensterbank, Dreiecke, Farben');
    gleich(r.kon, [true, 6, 48, -10], 'konisch: gekürzt, am Ende 7 statt 4 cm');
    // In der App: konisches Teil fragt die Maße am zweiten Ende ab, dann 3D, Drehen ändert das Bild, Bild aufs Blatt
    await ed(() => { const e = window.aufmassApp.editor; e.kopfSetzen({ material: 'Kupfer' });
      e.elemente.push({ typ: 'linienzug', farbe: '#111111', breite: 8, punkte: [[500, 700], [500, 1000], [1100, 1000], [1100, 1300]], masse: { 0: 3, 1: 12, 2: 4 }, laenge: 2 });
      e._geaendert(); e.auswahl = [e.elemente[0]]; e._auswahlMelden(); });
    wahr(await p.locator('#auswahl3d').isHidden(), 'ohne Konisch kein 3D');
    await p.click('#auswahlKonisch');
    await p.click('#auswahl3d');
    wahr(await p.locator('#konischOk').isDisabled(), 'gleiche Maße sind nicht konisch');
    await p.locator('#konischZeilen input').nth(2).fill('7');
    await p.click('#konischOk');
    wahr(/Anfang 3 \/ 12 \/ 4 cm, Ende 3 \/ 12 \/ 7 cm/.test(await p.textContent('#dreiInfo')), await p.textContent('#dreiInfo'));
    const farbig = () => p.evaluate(() => { const c = document.getElementById('dreiBild'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0, s = 0; for (let i = 0; i < d.length; i += 4) if (d[i] !== 255 || d[i + 1] !== 255) { n++; s += i % 9973; } return [n, s]; });
    const vor = await farbig();
    wahr(vor[0] > 5000, 'Bild gezeichnet: ' + vor);
    const b = await p.locator('#dreiBild').boundingBox();
    await p.mouse.move(b.x + 100, b.y + 100); await p.mouse.down(); await p.mouse.move(b.x + 260, b.y + 140, { steps: 3 }); await p.mouse.up();
    wahr((await farbig())[1] !== vor[1], 'Drehen ändert das Bild');
    await p.click('#dreiAufsBlatt');
    gleich(await ed(() => { const e = window.aufmassApp.editor; return [e.elemente.filter(x => x.typ === 'bild').length, e.konischEnde(e.elemente[0])]; }), [1, [3, 12, 7]], 'Bild liegt auf dem Blatt');
    await p.click('#btnKantliste');
    gleich(await p.textContent('#kantTabelle .konischEnde'), 'Ende 2: 3 / 12 / 7', 'Kantliste');
    await p.click('#kantZu');
    // Konisch aus: Maße am Ende sind weg, die Verwahrung zeigt 3D ohne Rückfrage
    await ed(() => { const e = window.aufmassApp.editor; e.auswahl = [e.elemente[0]]; e.auswahlKonischSetzen(false); });
    gleich(await ed(() => window.aufmassApp.editor.elemente[0].konischMasse ?? null), null, 'Konisch aus');
  });

  await test('Fassung 79: vier Falz-Vorlagen mit Maßabfrage, DXF und Schablone als PDF in 1:1', async () => {
    await leeren();
    const pdfs = [];
    for (const [form, neigung, name] of [['traufe', null, 'Traufabschlüsse'], ['wand', '22', 'Wandanschluss'], ['vorgekantet', '29', 'First, Falzabschluss vorgekantet'], ['einlaufend', '29', 'First, Falzabschluss einlaufend']]) {
      await vorlage(form);
      gleich(await p.textContent('#falzTitel'), name, 'Titel');
      if (neigung) { wahr(/Es fehlt noch: Dachneigung/.test(await p.textContent('#falzHinweis')) && await p.locator('#falzOk').isDisabled(), 'fragt die Dachneigung ab'); await p.fill('#falzRaster [data-mass=neigung]', neigung); }
      await p.click('#falzOk');
      wahr(await p.locator('#auswahl3d').isHidden(), 'kein 3D-Knopf');
      pdfs.push(name);
    }
    const r = await ed(async () => {
      const d = await window.aufmassApp.dateienErzeugen(true), s = d.filter(x => /Schablone.*pdf$/.test(x.name));
      const blatt = await Promise.all(s.map(async x => /MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(new TextDecoder('latin1').decode(await x.blob.arrayBuffer())).slice(1).map(Number)));
      return { anzahl: window.aufmassApp.editor.verwahrungen().length, namen: s.map(x => x.name), cad: d.filter(x => /\.dxf$/.test(x.name) && x.unter === 'CAD').length, doppelt: d.length - new Set(d.map(x => x.name)).size, blatt };
    });
    gleich([r.anzahl, r.cad, r.doppelt], [4, 4, 0], 'Anzahl');
    r.namen.forEach((n, i) => wahr(n.includes(`Schablone ${pdfs[i]}`) && / \d{4}-\d\d-\d\d\.pdf$/.test(n), 'Datum am Ende: ' + n));
    gleich(r.blatt, Array(4).fill([595.28, 841.89]), 'A4 hoch');
    // Maße ändern: gleicher Platz, nicht doppelt; zu niedrige Aufkantung wird gemeldet
    await p.click('#auswahlVerwahrung');
    gleich(await p.inputValue('#falzRaster [data-mass=neigung]'), '29', 'Maße stehen wieder da');
    await p.fill('#falzRaster [data-mass=auf]', '30'); wahr(/zu niedrig/.test(await p.textContent('#falzHinweis')) && await p.locator('#falzOk').isDisabled(), 'Aufkantung zu niedrig');
    await p.fill('#falzRaster [data-mass=auf]', '50'); await p.click('#falzOk');
    gleich(await ed(() => window.aufmassApp.editor.verwahrungen().map(x => x.werte.auf || 0)), [0, 150, 60, 50], 'geändert');
  });

  await test('Fassung 79: Falze: Zuschnitt wie in der Broschüre, Faltlinien schließen auf 90 + Neigung, 1:1 im PDF', async () => {
    const r = await ed(async () => {
      const f = await import('./js/falze.js'), k = await import('./js/kaminkeil.js'), v = await import('./js/pdfvektor.js'), GR = 180 / Math.PI;
      const bau = (form, neigung) => f.falzvorlage({ form, ...f.FALZE[form].standard, ...(neigung != null ? { neigung } : {}) });
      const hat = (d, x, y) => d.elemente.some(e => e.ebene === 'SCHNITT' && e.punkte?.some(q => Math.hypot(q[0] - x, q[1] - y) < 0.6));
      // Eckpunkte der Broschüre (Dachneigung 29°), Unterfalz rechts: Kantung bei 94. Umschläge schräg gekürzt, damit sie umgelegt vor der Aufkantung enden (24.12.)
      const ecken = { vorgekantet: [[0, 60], [0, 45], [25, 45], [25, 13.9], [45, 2.9], [69, 60], [69, 13.9], [59, 8.3]], einlaufend: [[0, 45], [25, 45], [25, 40.3], [37, 21], [45, 21], [69, 40.3], [59, 24.2]], wand: [[45, -5], [37, -1.5], [59, 5], [59, -5], [0, 175], [94, 175]] };
      const fehlt = Object.entries(ecken).flatMap(([form, l]) => l.filter(q => !hat(bau(form, 29), ...q)).map(q => [form, ...q]));
      // Falte flach zusammengelegt: 180° minus zweimal das Stück zwischen den Linien
      const offen = [0, 10, 22, 45].map(n => { const [a, b] = f.faltWinkel(n); return [Math.round((Math.PI - 2 * (b - a)) * GR), Math.round(a * GR)]; });
      // alle Formen und Neigungen ohne ungültige Zahlen
      const kaputt = [];
      for (const form of ['wand', 'vorgekantet', 'einlaufend']) for (let n = 0; n <= 60; n += 5) {
        try { const d = f.falzvorlage({ form, ...f.FALZE[form].standard, auf: 250, neigung: n }); if (!d.elemente.every(e => (e.punkte || [[e.x, e.y]]).flat().every(Number.isFinite)) || d.rahmen.maxY > 300) kaputt.push([form, n]); } catch (e) { kaputt.push([form, n, e.message]); }
      }
      // Kontrollmaß und Falzhöhe im PDF: Blatteinheit 0,1 mm, Umrechnung genau 72 / 25,4
      const d = bau('wand', 22), blatt = f.schabloneBlatt(d), ctx = new v.PdfKontext(() => null, blatt[1] * 72 / 25.4);
      f.schabloneZeichnen(ctx, d, blatt, k.verwahrungZeichnen);
      const mass = +ctx.ops[0].split(' ')[0], strecke = ctx.ops.map(o => /^([\d.]+) ([\d.]+) m$/.exec(o)).filter(Boolean).length;
      const linie = ctx.ops.findIndex((o, i) => / m$/.test(o) && / l$/.test(ctx.ops[i + 1] || '') && Math.abs(parseFloat(ctx.ops[i + 1]) - parseFloat(o) - 1000) < 0.01);
      // Linienregel: nach vorne durchgezogen, nach hinten gestrichelt; Bezeichnungen nie in der Zeichnung; DXF und DWG mit einzelnen Strichen
      const arten = Object.keys(f.FALZE).map(form => { const d = bau(form, form === 'traufe' ? null : 22), k = d.elemente.filter(e => e.ebene === 'KANTEN'); return [k.every(e => !!e.vorn !== !!e.hinten), k.filter(e => e.hinten).length, d.cad.length > d.elemente.length]; });
      const innen = Object.keys(f.FALZE).filter(x => x !== 'grat').flatMap(form => { const d = bau(form, form === 'traufe' ? null : 22), g = d.elemente.filter(e => e.ebene === 'SCHNITT' && e.punkte).flatMap(e => e.punkte), y = g.map(p => p[1]), x = g.map(p => p[0]);
        return d.elemente.filter(e => e.typ === 'text' && e.x > Math.min(...x) && e.x < Math.max(...x) && e.y > Math.min(...y) && e.y < Math.max(...y)).map(e => form + ' ' + e.text); });
      return { arten, innen, fehlt, offen, kaputt, faktor: Math.round(mass * 1e3) / 1e3, linie: linie > 0 && strecke > 10, gross: f.schabloneBlatt(f.falzvorlage({ form: 'wand', ...f.FALZE.wand.standard, auf: 250, neigung: 10 })) };
    });
    gleich(r, { arten: [[true, 6, true], [true, 5, true], [true, 5, true], [true, 7, true], [true, 5, true]], innen: [], fehlt: [], offen: [[90, 90], [100, 100], [112, 112], [135, 135]], kaputt: [], faktor: 0.283, linie: true, gross: [297, 420] }, 'Falze');
  });

  await test('Tempo: 400 Striche neu zeichnen unter 30 ms, Zurück-Schritt unter 10 ms', async () => {
    const r = await ed(() => {
      const e = window.aufmassApp.editor; e.leeren();
      const neu = [];
      for (let i = 0; i < 400; i++) { const x = 100 + (i % 20) * 130, y = 350 + Math.floor(i / 20) * 80; neu.push({ typ: 'strich', punkte: Array.from({ length: 30 }, (_, k) => [x + k * 3, y + Math.sin(k) * 10]), farbe: '#111111', breite: 8 }); }
      e.elemente = neu; e.zeichnen();
      let t = performance.now(); for (let i = 0; i < 10; i++) e.zeichnen(); const zeichnen = (performance.now() - t) / 10;
      t = performance.now(); for (let i = 0; i < 10; i++) e._stand(); const stand = (performance.now() - t) / 10;
      e.elemente = []; e.zeichnen();
      return { zeichnen, stand };
    });
    wahr(r.zeichnen < 30, `Zeichnen dauert ${r.zeichnen.toFixed(1)} ms`);
    wahr(r.stand < 10, `Zurück-Schritt dauert ${r.stand.toFixed(1)} ms`);
  });

  await test('Fassung 80: Einteilung rechnet Scharen, Randscharen, Einbauten und Grenzen nach Vorgabe', async () => {
    const r = await ed(async () => {
      const E = await import('./js/einteilung.js');
      const bau = (w) => E.einteilen({ neigung: 10, b: 14420, h: 9930, ...w }), br = (e) => e.falze.slice(1).map((x, i) => Math.round(x - e.falze[i]));
      const D = [500, 600, 650, 670].map(band => [bau({ band }).D, bau({ band, neigung: 90, h: 5000 }).D]);
      // viele Breiten: Randschar nie unter 300, außen nie breiter als innen, symmetrisch, Summe stimmt
      const schlecht = [];
      for (let b = 2400; b < 21000; b += 137) for (const band of E.BAENDER) for (const lage of ['symmetrisch', 'links', 'rechts', 'gleich']) {
        const e = bau({ b, band, lage }), x = br(e), s = [...x];
        if (Math.min(...x) < 299 || Math.max(...x) > e.D + 1 || Math.abs(x.reduce((p, q) => p + q, 0) - b) > x.length) schlecht.push([b, band, lage]);
        if (lage === 'symmetrisch' && (JSON.stringify(s) !== JSON.stringify(s.reverse()) && s.some((q, i) => Math.abs(q - x[i]) > 1) || x.slice(0, x.length >> 1).some((q, i, a) => i && q < a[i - 1] - 1))) schlecht.push([b, band, 'Form']);
      }
      // Trapez mit Kamin: Fläche aus den Scharen = Fläche der Form ohne Kamin, geteilte Schar oberhalb und unterhalb
      const t = E.einteilen({ neigung: 22, form: 'trapez', b: 12000, oben: 6000, versatz: 3000, h: 7000, band: 600, oeffnungen: [{ art: 'kamin', x: 5000, y: 3000, b: 800, h: 600 }], details: { k0: 'traufe', k2: 'wand' } });
      const lang = t.scharen.find(s => s.nr === '8');
      // L-Form und Kerbe von oben
      const frei = E.einteilen({ neigung: 30, form: 'frei', punkte: [[0, 0], [9000, 0], [9000, 6000], [6000, 6000], [6000, 3000], [3000, 3000], [3000, 6000], [0, 6000]], band: 500 });
      const f = E.einteilen({ neigung: 90, b: 9600, h: 5800, band: 500, lage: 'laibung', oeffnungen: [{ art: 'fenster', x: 1200, y: 1000, b: 1260, h: 1400 }] });
      const fehler = (w) => { try { bau(w); return ''; } catch (e) { return e.message; } }, warn = (w) => bau(w).hinweise.filter(h => h.art === 'warnung').map(h => h.text).join(' ');
      return { D, schlecht: schlecht.slice(0, 5), flaeche: [t.flaeche / 1e6, frei.flaeche / 1e6], kamin: t.scharen.filter(s => s.streifen === 11).map(s => s.nr), laenge: lang.laenge, laibung: [1200, 2460].every(x => f.falze.some(y => Math.abs(x - y) < 0.01)), fassade: [E.istFassade({ neigung: 69.9 }), E.istFassade({ neigung: 70 })],
        flach: fehler({ neigung: 2.9 }), drei: warn({ neigung: 3 }), lang: warn({ h: 10500 }), stahl: warn({ h: 10500, material: 'stahl' }), linie: bau({ lage: 'linie', linie: 4000 }).falze.includes(4000), kreuz: fehler({ form: 'frei', punkte: [[0, 0], [5000, 5000], [5000, 0], [0, 5000]] }) };
    });
    gleich(r.D, [[427, 420], [527, 520], [577, 570], [597, 590]], 'Scharbreiten Dach und Fassade');
    gleich(r.schlecht, [], 'Scharen außerhalb der Vorgabe');
    wahr(nahe(r.flaeche[0], 62.52) && nahe(r.flaeche[1], 45), 'Flächen ' + r.flaeche);
    gleich(r.kamin, ['11a', '11b'], 'Schar am Kamin geteilt');
    wahr(nahe(r.laenge, 7000 + 25 + 175), 'Länge mit Zugaben ' + r.laenge);
    gleich([r.laibung, r.fassade, r.linie], [true, [false, true], true], 'Laibung, Grenze 70°, feste Linie');
    wahr(/technisch nicht möglich/.test(r.flach) && /Falzdichtband/.test(r.drei) && /länger als 10 m/.test(r.lang) && !/länger/.test(r.stahl) && /überschneidet/.test(r.kreuz), 'Grenzen: ' + JSON.stringify(r));
  });

  await test('Fassung 80: Haften mit Schatzer, PV und Windzone nach Ort', async () => {
    const r = await ed(async () => {
      const E = await import('./js/einteilung.js'), H = await import('./js/haften.js'), W = await import('./js/windzonen.js');
      const w = { neigung: 10, b: 14420, h: 9930, band: 670, zone: 1, gebHoehe: 7, gebLaenge: 14420, gebBreite: 9780, dachform: 'pult' };
      const e = E.einteilen(w), h = H.haften(e), wenig = H.haften(E.einteilen({ ...w, haftlast: 300 })), wand = H.haften(E.einteilen({ ...w, neigung: 90, h: 5000 }));
      const je = (x, y) => { const p = x.punkte.filter(q => q.x === x.punkte[0].x).map(q => q.y); return Math.max(...p.slice(1).map((q, i) => q - p[i])); };
      // Schar neben dem Kamin darf nur an einer Stelle fest sein
      const k = E.einteilen({ ...w, neigung: 22, oeffnungen: [{ art: 'kamin', x: 5000, y: 3000, b: 1400, h: 600 }] }), hk = H.haften(k), lang = k.scharen.filter(s => s.oben - s.unten > 9000);
      const fest = lang.map(s => { const y = hk.punkte.filter(p => p.fest && (p.x === s.a || p.x === s.b)).map(p => p.y); return Math.max(...y) - Math.min(...y); });
      return { sog: ['Fh', 'F', 'G', 'H'].map(b => h.zeilen.find(z => z.bereich === b).sog), max: [je(h), je(wand)], wind: wenig.zeilen.find(z => z.bereich === 'Fh'), summe: h.fest + h.schiebe === h.punkte.length, fest: Math.max(...fest),
        orte: ['Schwäbisch Gmünd-Straßdorf', 'Friedrichshafen', 'Staig', 'Biberach', 'Hamburg'].map(o => W.windzoneVonOrt(o)?.zone ?? null) };
    });
    [2.35, 2.03, 1.62, 0.97].forEach((soll, i) => wahr(nahe(r.sog[i] / soll, 1, 0.015), 'Windsog ' + r.sog)); // Tabelle ZVSHK
    gleich(r.max, [250, 300], 'Höchstabstand Dach und Fassade');
    wahr(r.wind.massgebend === 'Wind' && r.wind.kraft <= 0.3 && r.wind.abstand < 250, 'schwache Haft: Wind maßgebend ' + JSON.stringify(r.wind));
    gleich([r.summe, r.orte], [true, [1, 2, 2, 2, null]], 'Anzahl und Windzonen');
    wahr(r.fest <= 3000, 'nur ein Festhaftbereich je Schar, ist ' + r.fest);
  });

  await test('Fassung 80: Fenster Einteilung, Detail am Rand antippen, PDF mit Liste und Haftenplan, DXF, Schablonen', async () => {
    await leeren();
    await vorlage('dach'); await p.selectOption('#etFlaeche [data-feld=formwahl]', 'rechteck');
    wahr(/Es fehlt noch: Neigung, Breite, Höhe/.test(await p.textContent('#etHinweise')) && await p.locator('#etOk').isDisabled(), 'fragt die Maße ab');
    const f = (k, v) => p.fill(`#dlgEinteilung [data-feld=${k}]`, v);
    await f('neigung', '22'); await f('b', '8,4'); await f('h', '6');
    await p.click('#etEinbauDazu'); for (const [k, v] of [['x', '3'], ['y', '2,5'], ['b', '0,8'], ['h', '0,6']]) await p.fill(`[data-einbau="0"] [data-feld=${k}]`, v);
    await p.click('text=Wind und Haften'); await f('ort', 'Göppingen'); await f('gebHoehe', '8'); await f('gebLaenge', '12'); await f('gebBreite', '10');
    gleich(await p.inputValue('#dlgEinteilung [data-feld=zone]'), '1', 'Windzone aus dem Ort');
    await p.waitForTimeout(150);
    // Traufe im Plan antippen: Der Plan sitzt mittig, die Traufe liegt auf dem unteren Rand der Fläche
    const lage = await ed(async () => {
      const b = await import('./js/einteilungsbild.js'), E = await import('./js/einteilung.js'), r = document.getElementById('etBild').getBoundingClientRect();
      const d = b.einteilungsplan({ ...E.STANDARD, neigung: 22, b: 8400, h: 6000, oeffnungen: [{ art: 'kamin', x: 3000, y: 2500, b: 800, h: 600 }], ort: 'x', zone: 1, gebHoehe: 8, gebLaenge: 12000, gebBreite: 10000 }).rahmen, s = Math.min((r.width - 24) / (d.maxX - d.minX), (r.height - 24) / (d.maxY - d.minY));
      return [r.left + r.width / 2 + (4200 - (d.minX + d.maxX) / 2) * s, r.top + r.height / 2 + ((d.minY + d.maxY) / 2) * s];
    });
    await p.mouse.click(...lage);
    gleich(await p.getAttribute('.etRand.aktiv', 'data-rand'), 'k0', 'Traufe gewählt');
    await p.selectOption('[data-rand=k0] select', 'traufe'); await p.selectOption('[data-rand=k2] select', 'einlaufend');
    wahr(await p.isVisible('#etSchablone') && /22° übernommen/.test(await p.textContent('#etSchabloneInfo')), 'Schablone mit Neigung');
    wahr(/Kamin 1, Anschlussbleche: Es fehlt noch: Keilhöhe/.test(await p.textContent('#etHinweise')), 'fragt die Kaminmaße ab');
    for (const [k, v] of [['auf', '150'], ['keilhoehe', '80'], ['keiltiefe', '200']]) await p.fill(`[data-einbau="0"] [data-feld=${k}]`, v);
    await p.selectOption('[data-feld=lage]', 'kamin');
    wahr(/Kamin 1: 7 Anschlussbleche, mit Gefällekeil/.test(await p.textContent('#etHinweise')), 'Kaminbleche: ' + await p.textContent('#etHinweise'));
    await p.click('#etOk');
    const d = await ed(async () => {
      const l = await window.aufmassApp.dateienErzeugen(), t = async (x) => new TextDecoder('latin1').decode(await x.blob.arrayBuffer());
      const pdf = l.find(x => /^Aufmass(?!.*Schablone).*\.pdf$/.test(x.name)), dxf = await t(l.find(x => /\.dxf$/.test(x.name)));
      return { namen: l.map(x => x.name.replace(/^Aufmass.*?((?:Schablone|Kaminbleche|Einteilung).*?)? ?\d{4}-\d\d-\d\d/, '$1')), seiten: +(await t(pdf)).match(/\/Count (\d+)/)[1], haften: (dxf.match(/LINE\r\n8\r\nZUGABE/g) || []).length, falze: (dxf.match(/LINE\r\n8\r\nKANTEN/g) || []).length };
    });
    gleich(d.namen, ['.pdf', 'Einteilung.dxf', 'Einteilung.pdf', 'Kaminbleche 1.dxf', 'Kaminbleche 1.pdf', 'Schablone Traufabschlüsse.pdf', 'Schablone First, Falzabschluss einlaufend.pdf', '.aufmass'], 'Dateien');
    wahr(d.seiten === 7 && d.haften > 200 && d.falze > 10, 'Seiten, Haften und Falze ' + JSON.stringify(d));
    // wieder öffnen, auf Fassade umstellen: Dachdetails fallen weg, Angaben bleiben
    await p.click('#auswahlVerwahrung');
    gleich(await p.inputValue('#dlgEinteilung [data-feld=b]'), '8,4', 'Maße stehen wieder da');
    await f('neigung', '90');
    wahr(/Ab 70° ist es eine Fassade/.test(await p.textContent('#etHinweise')) && await p.locator('#etOk').isDisabled(), 'Dach-Template nimmt keine Fassade'); await p.click('#etWechsel');
    gleich(await p.textContent('#etArt'), 'Fassade, Winkelstehfalz', 'Fassade ab 70°');
    await p.click('#etOk');
    gleich(await ed(() => { const v = window.aufmassApp.editor.verwahrungen(); return [v.length, Object.values(v[0].werte.details).sort()]; }), [1, ['decke', 'ecke', 'ecke', 'sockel']], 'geändert statt neu, Details der Fassade statt Dachdetails');
  });

  await test('Fassung 80: Kaminbleche: Flächen passen im Raum, Radius, Biegeabzug, Querfalz und Falze nach dem Kamin', async () => {
    const r = await ed(async () => {
      const B = await import('./js/kaminblech.js'), E = await import('./js/einteilung.js'), G = Math.PI / 180;
      const p = { ...B.KAMIN_STANDARD, neigung: 15, breite: 800, tiefe: 621.17, links: 200, rechts: 200, falze: [200, 600], dicke: 1e-9, auf: 150, keilhoehe: 80, keiltiefe: 200, nacken: 300, vorne: 500 - 1e-9, umschlag: 1e-9, ueber: 1e-9 };
      const mass = (k) => k.bleche.map(s => { const x = s.kontur.map(q => q[0]), y = s.kontur.map(q => q[1]); return [Math.round(Math.max(...x) - Math.min(...x)), Math.round(Math.max(...y) - Math.min(...y))]; });
      const gut = B.kaminbleche(p), flach = B.kaminbleche({ ...p, hinten: 'flach' }), dick = B.kaminbleche({ ...p, dicke: 0.7, ueber: 250, umschlag: 25 }), fehler = (w) => { try { B.kaminbleche({ ...p, ...w }); return ''; } catch (e) { return e.message; } };
      // Gefällekeil: Dreieck Ecke, Kaminmitte, Keilspitze flach so groß wie im Raum
      const kant = gut.bleche.find(s => s.name === 'Nacken links').kant, M = kant[5].p[1], S = kant[6].p[1], l = (a, b) => Math.hypot(...a.map((x, i) => x - b[i])), M3 = [400, 0, 80], S3 = [400, 200 * Math.cos(15 * G), 200 * Math.sin(15 * G)], O3 = [0, 0, 0];
      const raum = Math.max(Math.abs(l([0, 0], M) - l(O3, M3)), Math.abs(l([0, 0], S) - l(O3, S3)), Math.abs(l(M, S) - l(M3, S3)));
      // viele Kamine: alles gültig, nichts überschneidet sich (das meldet kaminbleche selbst)
      const kaputt = [];
      for (const neigung of [3, 7, 15, 22, 30, 40]) for (const links of [200, 300]) for (const breite of [400, 800, 1200]) for (const hinten of ['keil', 'flach']) {
        const falze = { 400: [200], 800: [200, 600], 1200: [200, 600, 1000] }[breite], f = fehler({ neigung, links, breite, falze, hinten, dicke: 0.7, vorne: null, umschlag: 25, ueber: 250 });
        if (f) kaputt.push([neigung, links, breite, hinten, f]);
      }
      const kamin = (b, band = 600) => E.einteilen({ neigung: 15, b: 10000, h: 7000, band, lage: 'kamin', oeffnungen: [{ art: 'kamin', x: 4000, y: 3000, b, h: 620 }] });
      const ab = [600, 800, 1000, 1500].map(b => { const e = kamin(b), x = e.falze; return [4000 - Math.max(...x.filter(v => v < 4000)), Math.min(...x.filter(v => v > 4000)) - 4000, e.D - Math.max(...x.slice(1).map((v, i) => v - x[i])) > -1].map(v => (typeof v === 'number' ? Math.round(v) : v)); });
      return { mass: mass(gut), flach: mass(flach)[5], raum, kaputt, ab, ds: gut.K.ds / G, dick: mass(dick), v: dick.abzug, radius: fehler({ radius: 79 }), nah: fehler({ links: 100 }), tief: fehler({ ueber: 250, vorne: 300 }), quer: [6.9, 7, 24.9, 25].map(B.querfalz), warn: E.einteilen({ neigung: 15, b: 10000, h: 7000, lage: 'laibung', oeffnungen: [{ art: 'kamin', x: 4000, y: 3000, b: 800, h: 620 }] }).hinweise.some(h => /auf der Kante von Kamin 1/.test(h.text)) };
    });
    gleich(r.mass, [[480, 675], [470, 675], [480, 675], [405, 1005], [405, 1005], [709, 521], [719, 521]], 'Zuschnitte wie der freigegebene Entwurf V3');
    gleich(r.flach, [1270, 525], 'Nacken flach');
    wahr(r.raum < 1e-6 && nahe(r.ds, 9.5, 0.1), 'Keil im Raum ' + r.raum + ', Falzgefälle ' + r.ds);
    gleich(r.kaputt, [], 'Kamine');
    wahr(nahe(r.v, 1.33) && r.dick[5][1] > 760 && r.dick[1][0] === 465, 'Biegeabzug und Überlappung ' + JSON.stringify([r.v, r.dick]));
    wahr(/mindestens 80 mm/.test(r.radius) && /zu nah am Kamin/.test(r.nah) && r.warn, 'Grenzen ' + r.radius + r.nah);
    gleich(r.quer, ['dicht', 'zusatz', 'zusatz', 'einfach'], 'Querfalz nach Neigung');
    wahr(/mindestens 420 mm/.test(r.tief), 'Querfalz unten: ' + r.tief);
    wahr(r.ab.every(([a, c, d]) => a >= 200 && a <= 300 && c >= 200 && d), 'Falze am Kamin ' + JSON.stringify(r.ab));
  });

  await test('Fassung 80: Querfalz über und unter dem Kamin teilt die Scharen, Längen mit Überlappung und Umschlag', async () => {
    const r = await ed(async () => {
      const E = await import('./js/einteilung.js'), B = await import('./js/kaminblech.js');
      const e = (neigung, bleche = {}, mehr = {}, o = {}) => E.einteilen({ neigung, b: 8400, h: 6000, band: 600, lage: 'kamin', oeffnungen: [{ art: 'kamin', x: 3800, y: 2500, b: 800, h: 620, bleche: { ...B.KAMIN_STANDARD, auf: 150, keilhoehe: 80, keiltiefe: 200, ...bleche }, ...o }], ...mehr });
      const l = (x) => Object.fromEntries(x.scharen.filter(s => /^(8|9|10)/.test(s.nr)).map(s => [s.nr, Math.round(s.laenge)]));
      const a = e(15), ohne = e(15, { hinten: 'ohne' }), x = (q) => q.falzStuecke.filter(s => Math.abs(s.x - 3500) < 1).map(s => [s.unten, s.oben]);
      return { a: l(a), b: l(e(30)), ohne: l(ohne), falz: x(a), nr: a.kamine[0].nr, fl: a.flaeche - ohne.flaeche, warn: a.hinweise.map(h => h.text), rand: a.raender.some(q => q.oeffnung), randOhne: ohne.raender.some(q => q.oeffnung),
        tief: e(15, {}, {}, { y: 300 }).kamine[0].fehler, hoch: e(15, {}, {}, { y: 5000 }).kamine[0].fehler, fehlt: l(e(15, { auf: null })),
        zwei: e(15, {}, { oeffnungen: [{ ...a.w.oeffnungen[0] }, { ...a.w.oeffnungen[0], y: 3600 }] }).kamine.map(k => !!k.ergebnis) };
    });
    gleich(r.a, { '8a': 2380, '8b': 2605, '9a': 2380, '9b': 2605, '10a': 2380, '10b': 2605 }, 'Zusatzfalz: 420 unter, 300 über dem Kamin');
    gleich(r.b, { '8a': 2300, '8b': 2605, '9a': 2300, '9b': 2605, '10a': 2300, '10b': 2605 }, 'Einfacher Einhangfalz');
    gleich(r.ohne, { 8: 6000, 10: 6000, '9a': 2500, '9b': 2880 }, 'ohne Bleche wie bisher'); gleich(r.fehlt, r.ohne, 'Maße fehlen: noch nicht geteilt');
    gleich(r.falz, [[0, 6000]], 'Längsfalz neben dem Kamin läuft durch');
    wahr(r.nr === 1 && Math.abs(r.fl) < 1 && !r.warn.length && !r.rand && r.randOhne, 'Fläche, Hinweise, Ränder ' + JSON.stringify(r));
    wahr(/Unter dem Kamin/.test(r.tief) && /Über dem Kamin/.test(r.hoch) && r.zwei.join() === 'false,true', 'Grenzen ' + JSON.stringify([r.tief, r.hoch, r.zwei]));
  });

  await test('Fassung 82: Falz endet an der Fassade immer auf der Laibung, bei jeder Einteilung und jedem Vorschlag', async () => {
    const r = await ed(async () => {
      const E = await import('./js/einteilung.js'), schlecht = [], w = { neigung: 90, b: 9600, h: 5800, laibung: true };
      const auf = (e, o) => o.flatMap(q => [q.x, q.x + q.b]).every(k => e.falze.some(x => x === k)) && e.falze.every((x, i) => !i || x > e.falze[i - 1]) && Math.max(...e.falze.slice(1).map((x, i) => x - e.falze[i])) <= e.D + 0.6;
      for (const band of E.BAENDER) for (const lage of ['gleich', 'symmetrisch', 'links', 'rechts', 'linie']) for (const x of [350, 1234.5, 2000]) for (const b of [440, 1010, 1260, 2510]) {
        const o = [{ art: 'fenster', x, y: 900, b, h: 1300 }, { art: 'tuer', x: 6010, y: 0, b: 1010, h: 2100 }];
        if (!auf(E.einteilen({ ...w, band, lage, linie: 5000, oeffnungen: o }), o)) schlecht.push([band, lage, x, b]);
      }
      const o = [{ art: 'fenster', x: 200, y: 900, b: 1260, h: 1300 }], e = E.einteilen({ ...w, lage: 'gleich', oeffnungen: o });
      const v = E.vergleich({ ...E.STANDARD, ...w, lage: 'gleich', oeffnungen: o });
      const alt = E.einteilen({ ...w, laibung: undefined, lage: 'symmetrisch', oeffnungen: o }).falze, vorher = E.einteilen({ ...w, laibung: false, lage: 'symmetrisch', oeffnungen: [] }).falze;
      const dach = E.einteilen({ ...w, neigung: 30, lage: 'symmetrisch', oeffnungen: o }).falze.includes(200);
      return { schlecht: schlecht.slice(0, 5), warn: e.hinweise.some(h => /Randschar nur 200 mm/.test(h.text)), lagen: [...new Set(v.map(x => x.lage))].sort(), gleich: JSON.stringify(alt) === JSON.stringify(vorher), dach };
    });
    gleich(r, { schlecht: [], warn: true, lagen: ['gleich', 'links', 'rechts', 'symmetrisch'], gleich: true, dach: false }, 'Laibung');
  });

  await test('Fassung 82: Fassade als Template: Plan wächst mit, Maße im Plan ändern, ",8" sind 80 cm, alte Einteilung bleibt', async () => {
    await leeren();
    await vorlage('fassade'); await p.selectOption('#etFlaeche [data-feld=formwahl]', 'rechteck');
    gleich([await p.textContent('#etTitel'), await p.inputValue('#etFlaeche [data-feld=neigung]'), await p.isVisible('#etRaenderTeil')], ['Einteilung Fassade', '90', true], 'nur Felder der Fassade');
    gleich(await p.locator('.etMass').count(), 0, 'noch kein Plan');
    const farbig = () => ed(() => { const c = document.getElementById('etBild'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 180 && d[i + 1] < 120 && d[i + 3] > 200) n++; return n; });
    await p.fill('#etFlaeche [data-feld=b]', '9,6');
    wahr(await farbig() > 200, 'Falze schon ab der ersten Breite'); gleich([await p.inputValue('[data-mass=b]'), await p.inputValue('[data-mass=h]')], ['9,6', ''], 'Maße im Plan');
    wahr(await p.locator('#etOk').isDisabled(), 'ohne Höhe nicht aufs Blatt');
    await p.fill('[data-mass=h]', '5,8'); gleich(await p.inputValue('#etFlaeche [data-feld=h]'), '5,8', 'links steht dasselbe');
    await p.click('#etEinbauDazu'); await p.fill('[data-mass="0b"]', '1,26'); await p.fill('[data-mass="0h"]', '1.4'); await p.fill('[data-mass="0x"]', '1,2');
    wahr(/Maße von Fenster 1/.test(await p.textContent('#etHinweise')), 'fragt den Rest ab');
    await p.fill('[data-mass="0y"]', '.'); wahr(await p.locator('#etOk').isDisabled(), 'halbe Eingabe'); await p.fill('[data-mass="0y"]', '.8'); await p.fill('[data-einbau="0"] [data-feld=y]', ',8');
    gleich(await p.inputValue('[data-mass="0y"]'), '0,8', '",8" sind 80 cm');
    await p.fill('[data-mass=b]', '10'); await p.keyboard.press('Enter'); gleich(await p.inputValue('#etFlaeche [data-feld=b]'), '10', 'Breite im Plan geändert');
    await p.click('#etOk');
    const w = await ed(() => window.aufmassApp.editor.verwahrungen()[0].werte);
    gleich([w.art, w.laibung, w.b, w.oeffnungen[0].y, w.oeffnungen[0].b], ['fassade', true, 10000, 800, 1260], 'gespeichert');
    // zweites Template: eigene Seite. Vorher gespeicherte Fassade behält ihre Falze, bis man den Knopf drückt
    await vorlage('fensterbank'); await p.fill('#dlgBank [data-mass=laenge]', '120'); await p.fill('#dlgBank [data-mass=ausladung]', '20'); await p.click('#bankOk');
    gleich(await ed(() => window.aufmassApp.editor.benutzteSeiten()), 3, 'jedes Template auf eigener Seite, dazu die Kantteile der Fassade');
    await ed(() => { const e = window.aufmassApp.editor, el = e.verwahrungen()[0]; delete el.werte.laibung; delete el.werte.art; el.werte.lage = 'symmetrisch'; e.auswahl = [el]; e._auswahlMelden(); });
    await p.click('#auswahlVerwahrung'); await p.click('#etLaibung'); await p.click('#etOk');
    gleich(await ed(() => window.aufmassApp.editor.verwahrungen()[0].werte.laibung), true, 'Knopf für ältere Einteilungen');
  });

  await test('Fassung 82: Vorlagen getrennt von den Kantprofilen, Standardmaße mit Herkunft, Farbe und Zurück', async () => {
    await leeren();
    await p.click('#btnDetails');
    gleich([await p.locator('#dlgDetails h2').textContent(), await p.locator('#btnTemplates').count()], ['Kantprofile', 0], 'nur Kantprofile'); wahr(await p.locator('#detailListe button').count() >= 9, 'Kantprofile da');
    await p.click('#detailsAbbrechen');
    await vorlage('kaminkeil');
    gleich([await p.inputValue('#dlgKeil [data-mass=aufkantung]'), await p.inputValue('#dlgKeil [data-mass=neigung]'), await p.inputValue('#dlgKeil [data-mass=breite]')], ['15', '', ''], 'Baumaße leer');
    await p.fill('#dlgKeil [data-mass=aufkantung]', '12');
    wahr(await p.locator('#dlgKeil .stdGeaendert').count() === 1 && /1 Maß weicht/.test(await p.textContent('#keilStandard')), 'geändertes Maß farbig');
    await p.click('#keilStandard .stdInfo'); wahr(/Aufkantung am Kamin: 15 cm Vorgabe Stefan/.test(await p.textContent('#keilStandard')), 'Herkunft');
    await p.click('#keilStandard .stdZurueck'); gleich([await p.inputValue('#dlgKeil [data-mass=aufkantung]'), await p.locator('#dlgKeil .stdGeaendert').count()], ['15', 0], 'zurück');
    await p.click('#keilAbbrechen');
    await vorlage('wand'); await p.fill('#falzRaster [data-mass=auf]', '180'); await p.click('#falzStandard .stdZurueck');
    gleich(await p.inputValue('#falzRaster [data-mass=auf]'), '150', 'Falz zurück'); await p.click('#falzAbbrechen');
    await vorlage('dach'); await p.selectOption('#etFlaeche [data-feld=formwahl]', 'rechteck'); await p.fill('#etFlaeche [data-feld=b]', '8'); await p.click('#etEinbauDazu');
    gleich([await p.inputValue('[data-einbau="0"] [data-feld=auf]'), await p.inputValue('[data-einbau="0"] [data-feld=keilhoehe]')], ['150', ''], 'Kamin: Standard und offenes Maß');
    await p.fill('[data-einbau="0"] [data-feld=radius]', '85'); await p.click('#etStandard .stdZurueck'); gleich(await p.inputValue('[data-einbau="0"] [data-feld=radius]'), '90', 'Einteilung zurück');
    // v85: Kantschablone nur auf Zuruf, die Einteilung bleibt offen
    await p.click('#etSchablonen'); gleich(await p.locator('#schablonenListe button').evaluateAll(l => l.map(b => b.dataset.schablone)), ['traufe', 'wand', 'vorgekantet', 'einlaufend', 'grat', 'kaminkeil', 'ziegelverwahrung', 'kaminverkleidung'], 'Schablonen fürs Dach');
    await p.click('[data-schablone=kaminkeil]'); wahr(await p.isVisible('#dlgKeil'), 'Kaminkeil offen'); await p.click('#keilAbbrechen'); wahr(await p.isVisible('#dlgEinteilung'), 'Einteilung noch offen');
    await p.click('#etAbbrechen');
  });

  await test('Fassung 83: Attika gerechnet: Umlauf, Zuschnitt, Bleche, Leisten, Halter', async () => {
    const r = await ed(async () => {
      const A = await import('./js/attika.js'), rund = (x) => Math.round(x * 10) / 10;
      const w = { ...A.ATTIKA_STANDARD, mauer: 300 * Math.cos(5 * Math.PI / 180) - 40, zone: 1, gebHoehe: 10 }, wand = (l, ecke = 'aussen', winkel = 90) => ({ l, ecke, winkel });
      const u = A.attikaRechnen({ ...w, zu: true, halter: 'lang', waende: [6000, 4000, 6000, 4000].map(l => wand(l)) }), h = u.halter;
      const a = (e) => { try { A.attikaRechnen({ ...w, ...e }); return ''; } catch (f) { return f.message; } };
      const flaeche = (k) => rund(Math.abs(k.reduce((s, p, i) => { const q = k[(i + 1) % k.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2));
      // Abstände der Halter nie über dem Höchstwert, gemessen entlang jeder Wand
      const abstand = Math.max(...u.waende.flatMap(x => { const s = h.punkte.filter(p => p.wand === x.nr).map(p => p.s).sort((p, q) => p - q); return s.slice(1).map((q, i) => q - s[i]); }));
      // jede Wand: Bleche + Luft = Länge an der Außenkante, keines über den Grenzen
      const lang = A.attikaRechnen({ ...w, waende: [wand(17300, 'innen'), wand(23000, 'aussen', 120), wand(900, 'ende')] });
      const summe = lang.waende.every(x => Math.abs(x.bleche.reduce((s, b) => s + b.L, 0) + (x.bleche.length - 1) * w.luft - x.L) < 1e-6);
      const grenze = lang.bleche.every(b => { const eck = ['aussen', 'innen'].includes(b.links.art) || ['aussen', 'innen'].includes(b.rechts.art); return Math.max(b.L, b.innen) <= (eck ? 4000 : 5500) + 1; });
      return {
        zuschnitt: rund(u.p.zuschnitt), bleche: u.bleche.length, stueck: u.gruppen.map(g => g.nummern.length), leisten: u.leisten.map(l => [l.art, l.stueck, l.breite, rund(l.laenge)]), flaeche: u.leisten.map(l => flaeche(l.kontur)),
        halter: [Math.floor(h.abstandEck), Math.floor(h.abstandRand), abstand <= h.abstandRand + 1e-6, h.punkte.length], alu: Math.round(A.attikaRechnen({ ...w, gebLaenge: 20000, gebBreite: 10000, waende: [wand(5000, 'ende')] }).halter.auslastung * 100),
        summe, grenze, warn: lang.hinweise.some(x => /nicht 90°/.test(x.text)), offen: a({ zu: true, waende: [wand(5000), wand(5000), wand(5000)] }), kurz: a({ waende: [wand(400), wand(400), wand(3000, 'ende')] }), fehlt: a({ mauer: null, waende: [wand(null, 'ende')] }),
      };
    });
    gleich(r, { zuschnitt: 540, bleche: 8, stueck: [2, 2, 2, 2], leisten: [['aussen', 4, 60, 602.9], ['stoss', 4, 70, 480]], flaeche: [56097.6, 51494.7], halter: [626, 782, true, 36], alu: 163, summe: true, grenze: true, warn: true,
      offen: 'Der Umlauf schließt nicht: Die Ecken ergeben 270,0°, nötig sind 360°.', kurz: 'Eine Wand ist zu kurz für die beiden Ecken.', fehlt: 'Es fehlt: Mauerdicke, Länge Wand 1.' }, 'Attika');
  });

  await test('Fassung 83: Attika als Template: Plan wächst mit, Kantliste, Seiten im PDF, Ändern und Zurück', async () => {
    await leeren();
    await vorlage('attika');
    gleich([await p.inputValue('#atMauer [data-feld=mauer]'), await p.isDisabled('#atOk'), await p.locator('#atMasse .etMass').count()], ['', true, 0], 'leer');
    await p.fill('#atMauer [data-feld=mauer]', '300'); await p.click('#atWandDazu'); await p.fill('[data-wand="0"] [data-feld=l]', '12'); await p.click('#atWandDazu');
    gleich([await p.inputValue('#atMasse [data-mass=l0]'), await p.inputValue('#atMasse [data-mass=l1]')], ['12', ''], 'Plan wächst mit');
    await p.fill('#atMasse [data-mass=l1]', '7'); await p.keyboard.press('Enter');
    gleich([await p.inputValue('[data-wand="1"] [data-feld=l]'), await p.isDisabled('#atOk')], ['7', false], 'im Plan eingetragen');
    await p.fill('#atHalter [data-feld=ort]', 'Schwäbisch Gmünd'); await p.fill('#atHalter [data-feld=gebHoehe]', '9'); await p.fill('#atHalter [data-feld=gebLaenge]', '20'); await p.fill('#atHalter [data-feld=gebBreite]', '12');
    wahr(/überlastet/.test(await p.textContent('#atHinweise')), 'Warnung Alu'); await p.selectOption('#atHalter [data-feld=halter]', 'lang');
    wahr(/Halter 70 x 2: im Eckbereich/.test(await p.textContent('#atHinweise')), 'Halter');
    await p.click('#atStandard .stdInfo'); wahr(/Umschlag für die Schiebleiste: 25 mm Vorgabe Stefan/.test(await p.textContent('#atStandard')), 'Herkunft');
    await p.click('#atOk');
    const stand = () => ed(() => { const e = window.aufmassApp.editor; return { liste: e.kantliste().map(z => z.name || z.el?.name), teile: e.elemente.map(x => x.typ), winkel: e.biegewinkelListe(e.elemente.find(x => x.teilRolle === 'profil')), stueck: e.elemente.find(x => x.teilRolle === 'profil').abschnitte.reduce((s, a) => s + a.stueck, 0), hinweise: e.kantPruefung().size, seiten: e.benutzteSeiten(), mehr: e.exportAnzahl() - e.benutzteSeiten() }; });
    const a = await stand();
    gleich([a.teile, a.winkel, a.stueck, a.hinweise, a.seiten, a.mehr], [['verwahrung', 'linienzug', 'linienzug', 'linienzug'], ['140°', '95°', '85°', '140°'], 5, 0, 2, 3], 'aufs Blatt');
    // alle Seiten zeichnen, dann ändern: Kantteile werden ersetzt und bleiben am Platz
    wahr(await ed(() => { const e = window.aufmassApp.editor; for (let i = 0; i < e.exportAnzahl(); i++) e.exportCanvas(400, {}, i); return true; }), 'Seiten');
    const ort = () => ed(() => { const e = window.aufmassApp.editor, r = e._rahmen(e.elemente.find(x => x.teilRolle === 'aussen')); return [Math.round(r.minX), Math.round(r.minY)]; }), vor = await ort();
    await ed(() => { const e = window.aufmassApp.editor; e.auswahl = [e.verwahrungen()[0]]; e._auswahlMelden(); });
    await p.click('#auswahlVerwahrung'); await p.fill('[data-wand="0"] [data-feld=l]', '20'); await p.click('#atOk');
    const b = await stand(); gleich([b.teile, b.stueck, b.seiten, await ort()], [a.teile, 6, 2, vor], 'geändert');
    await ed(() => window.aufmassApp.editor.rueckgaengig()); gleich((await stand()).stueck, 5, 'ein Schritt zurück');
    gleich(await ed(async () => { const m = await import('./js/kaminkeil.js'), d = await import('./js/dwg.js').catch(() => ({})), v = m.verwahrungVon(window.aufmassApp.editor.verwahrungen()[0]); return [v.cadBleche.length > 50, v.cadBleche.every(x => (x.punkte || [[x.x, x.y]]).flat().every(Number.isFinite))]; }), [true, true], 'CAD');
  });

  await test('Fassung 85: Attika selbst zeichnen: gerade Wände, Hauswand, antippen, Radieren, Tauschen, Zurück', async () => {
    await leeren(); await vorlage('attika');
    const bb = await p.locator('#atBild').boundingBox(), w = bb.width, h = bb.height;
    const strich = async (...l) => { // Anteile am Zeichenfeld, mit Zittern
      const q = l.map(([x, y]) => [bb.x + x * w, bb.y + y * h]); await p.mouse.move(...q[0]); await p.mouse.down();
      for (let i = 1; i < q.length; i++) for (let t = 1; t <= 10; t++) await p.mouse.move(q[i - 1][0] + (q[i][0] - q[i - 1][0]) * t / 10 + Math.sin(t * 2) * 2, q[i - 1][1] + (q[i][1] - q[i - 1][1]) * t / 10 + Math.cos(t * 2) * 2);
      await p.mouse.up();
    };
    const waende = () => p.$$eval('#atWaende [data-wand]', l => l.map(z => [z.querySelector('[data-feld=art]').value, z.querySelector('[data-feld=ecke]').value].join(' ')));
    const werkzeug = (k) => p.click(`#atWerkzeug [data-at=${k}]`);
    gleich([await waende(), await p.isDisabled('#atTauschen'), await p.isDisabled('#atZurueck')], [[], true, true], 'beginnt leer');
    await strich([0.2, 0.2], [0.75, 0.21], [0.745, 0.6], [0.2, 0.61]);
    gleich(await waende(), ['attika aussen', 'attika aussen', 'attika ende'], 'ein Strich, drei Wände');
    await werkzeug('haus'); await strich([0.19, 0.66], [0.19, 0.16], [0.45, 0.16]);
    gleich([await waende(), await p.inputValue('[data-feld=anfang]')], [['anschluss gerade', 'attika aussen', 'attika aussen', 'attika wand'], 'wand'], 'Hauswand entlang und an den Enden');
    gleich(await p.getAttribute('#atHauswand input', 'placeholder'), '100', 'Anschlusshöhe nach Tabelle 16');
    // im Plan eintragen, der Cursor bleibt im Feld
    await p.click('#atMasse [data-mass=l0]'); await p.keyboard.type('3,5'); gleich(await p.inputValue('#atMasse [data-mass=l0]'), '3,5', 'im Plan getippt');
    for (const [i, v] of [[1, '4,4'], [2, '4,2'], [3, '7,9']]) await p.fill(`#atWaende [data-wand="${i}"] [data-feld=l]`, v);
    await p.fill('#atMauer [data-feld=mauer]', '300');
    gleich(await p.isDisabled('#atOk'), false, 'vollständig'); wahr(/Kappleiste 4,16 m, überdeckt mindestens 30 mm/.test(await p.textContent('#atHinweise')), 'Kappleiste');
    // antippen markiert links und rechts dieselbe Wand
    const c = await p.locator('#atMasse [data-mass=l3]').boundingBox(); await p.mouse.click(c.x - 25, c.y - 12);
    gleich([await p.$$eval('#atWaende .aktiv', l => l.map(z => z.dataset.wand)), await p.$$eval('#atMasse .aktiv', l => l.map(z => z.dataset.mass)), await ed(() => document.activeElement.tagName)], [['3'], ['l3'], 'BODY'], 'markiert ohne Tastatur');
    await p.fill('#atHauswand input', '90'); wahr(/90 mm/.test(await p.textContent('#atHinweise')) && await p.locator('#atHinweise .et-warnung').count() > 0, 'zu niedrig gemeldet'); await p.fill('#atHauswand input', '');
    await p.click('#atOk');
    const r = await ed(() => { const e = window.aufmassApp.editor, t = e.elemente.find(x => x.teilRolle === 'anschluss'); return [t.name, e.biegewinkelListe(t), e.kantPruefung().size, t.punkte[0][1] < t.punkte[1][1]]; });
    gleich(r, ['Wandanschlussblech', ['85°', '85°', '140°'], 0, true], 'Wandanschlussblech als Kantteil, steht wie eingebaut');
    wahr(await ed(() => { const e = window.aufmassApp.editor; for (let i = 0; i < e.exportAnzahl(); i++) e.exportCanvas(400, {}, i); return true; }), 'Seiten');
    // wieder öffnen: Hauswand weg, Zurück, Wand weg, tauschen
    await ed(() => { const e = window.aufmassApp.editor; e.auswahl = [e.verwahrungen()[0]]; e._auswahlMelden(); }); await p.click('#auswahlVerwahrung');
    gleich([(await waende()).length, await p.isDisabled('#atOk')], [4, false], 'wieder geöffnet');
    await p.click('#atWaende [data-wand="3"] .atKopf'); await p.click('#atWaende [data-wand="3"] .warn'); gleich(await waende(), ['anschluss gerade', 'attika aussen', 'attika ende'], 'Wand weg');
    await p.click('#atZurueck'); gleich(await waende(), ['anschluss gerade', 'attika aussen', 'attika aussen', 'attika wand'], 'Zurück');
    await p.fill('#atHauswand input', '120'); await p.click('#atStandard .stdMerken'); await p.waitForTimeout(150);
    gleich(await ed(async () => (await import('./js/eigenstandard.js')).eigene('attika').anschluss), 120, 'eigene Anschlusshöhe als Standard');
    await p.click('#atStandard .stdWerk'); await p.waitForTimeout(150);
    await p.click('#atTauschen'); gleich(await waende(), ['attika innen', 'attika innen', 'attika gerade', 'anschluss wand'], 'außen und innen getauscht');
    await p.click('#atAbbrechen');
    // geschlossener Umlauf, Hauswand ohne Berührung bleibt ohne Wirkung, Radieren mit dem Stift
    await vorlage('attika'); await strich([0.25, 0.25], [0.7, 0.25], [0.7, 0.7], [0.25, 0.7], [0.25, 0.26]);
    gleich([(await waende()).length, await p.isChecked('[data-feld=zu]')], [4, true], 'Umlauf');
    await werkzeug('haus'); await strich([0.05, 0.9], [0.05, 0.6]); gleich((await waende()).every(x => x === 'attika aussen'), true, 'Hauswand daneben');
    await werkzeug('weg'); await strich([0.65, 0.5], [0.75, 0.5]); gleich([await waende(), await p.isChecked('[data-feld=zu]')], [['attika aussen', 'attika aussen', 'attika ende'], false], 'radiert');
    await p.click('#atAbbrechen');
  });

  await test('Fassung 86: Attika mit gleichen Wänden, eigene Maße nur nach dem Antippen, Gehrung von Punkt zu Punkt', async () => {
    await leeren(); await vorlage('attika'); await p.fill('#atMauer [data-feld=mauer]', '300');
    for (const [i, l] of ['6', '4', '6', '4'].entries()) { await p.click('#atWandDazu'); await p.fill(`[data-wand="${i}"] [data-feld=l]`, l); }
    await p.check('[data-feld=zu]');
    gleich([await p.isDisabled('#atOk'), await p.locator('#atWaende .atDetails:visible').count(), await p.locator('#atWaende .atAnders:not(:empty)').count()], [false, 0, 0], 'alle gleich, nichts aufgeklappt');
    await p.click('[data-wand="1"] .atKopf'); gleich([await p.locator('#atWaende .atDetails:visible').count(), await p.getAttribute('[data-wand="1"] [data-feld=mauer]', 'placeholder'), await p.inputValue('[data-wand="1"] [data-feld=mauer]')], [1, '300', ''], 'aufgeklappt, leer wie alle');
    await p.fill('[data-wand="1"] [data-feld=mauer]', '400'); await p.fill('#atMauer [data-feld=mauer]', '310'); await p.fill('#atMauer [data-feld=mauer]', '300');
    gleich([await p.textContent('[data-wand="1"] .atAnders'), await p.getAttribute('[data-wand="1"] [data-feld=aussen]', 'placeholder')], ['eigene Maße', '80'], 'markiert');
    await p.click('#atOk');
    const r = await ed(async () => {
      const A = await import('./js/attika.js'), ed = window.aufmassApp.editor, w = ed.verwahrungen()[0].werte, e = A.attikaRechnen(w), rund = (x) => Math.round(x * 100) / 100;
      const P = (x, u, d) => [0, 1].map(i => rund(x.P[i] + x.r[i] * u + x.innen[i] * d));
      // beide Bleche einer Ecke: gleicher Punkt außen und innen, gleiche Höhe innen, gleich lange Gehrung
      const punkt = e.waende.every((x, i) => { const y = e.waende[(i + 1) % 4], a = x.bleche.at(-1), b = y.bleche[0], D = x.p.D, E = y.p.D, z = a.a + a.L, hoch = (v) => rund(v.p.D * Math.tan(v.w.gef * Math.PI / 180));
        return String(P(x, z, -x.p.o)) === String(P(y, b.a, -y.p.o)) && String(P(x, z + x.re.k * D, D - x.p.o)) === String(P(y, b.a - y.li.k * E, E - y.p.o)) && hoch(x) === hoch(y) && Math.abs(Math.hypot(x.re.k * D, x.p.kopf) - Math.hypot(y.li.k * E, y.p.kopf)) < 1e-6; });
      return { punkt, gef: e.waende.map(x => rund(x.w.gef)), typen: e.typen.map(t => t.name), leisten: e.leisten.map(l => [l.rolle, l.stueck]), teile: ed.elemente.filter(x => x.teilRolle).map(x => x.teilRolle), seiten: Array.from({ length: ed.exportAnzahl() }, (_, i) => !!ed.exportCanvas(400, {}, i)).every(Boolean), pruefung: ed.kantPruefung().size };
    });
    gleich(r, { punkt: true, gef: [6.46, 5, 6.46, 6.46], typen: ['Wand 1, 3, 4', 'Wand 2'], leisten: [['aussen', 1], ['aussen-1', 1], ['aussen-2', 2], ['stoss', 3], ['stoss-4', 1]], teile: ['profil', 'profil-1', 'aussen', 'aussen-1', 'aussen-2', 'stoss', 'stoss-4'], seiten: true, pruefung: 0 }, 'ungleiche Wände');
    await ed(() => { const e = window.aufmassApp.editor; e.auswahl = [e.verwahrungen()[0]]; e._auswahlMelden(); }); await p.click('#auswahlVerwahrung');
    await p.click('[data-wand="1"] .atKopf'); await p.click('[data-wand="1"] .atGleich'); gleich(await p.locator('#atWaende .atAnders:not(:empty)').count(), 0, 'wieder wie alle');
    await p.click('#atZurueck'); gleich(await p.inputValue('[data-wand="1"] [data-feld=mauer]'), '400', 'Zurück'); 
    // gemeinsamer Überstand innen gilt auch, wenn die Wand nur außen einen eigenen hat
    await p.fill('#atMauer [data-feld=ueberInnen]', '30'); if (!await p.isVisible('[data-wand="1"] .atDetails')) await p.click('[data-wand="1"] .atKopf');
    await p.fill('[data-wand="1"] [data-feld=ueber]', '50');
    gleich(await p.getAttribute('[data-wand="1"] [data-feld=ueberInnen]', 'placeholder'), '30', 'Überstand innen wie alle');
    // drittes und viertes Profil kommen dazu, die nächste Seite ist schon belegt: nichts liegt aufeinander
    await ed(() => { const e = window.aufmassApp.editor, y = 2100 + (e.elemente.find(x => x.teilRolle === 'profil').punkte[0][1] > 2100 ? 2600 : 500); window.__fremd = { typ: 'linienzug', punkte: [[300, y + 2200], [1300, y + 2200], [1300, y + 2400]], ohneMass: [], farbe: '#000', breite: 4 }; e.elemente.push(window.__fremd); });
    await p.click('[data-wand="2"] .atKopf'); await p.fill('[data-wand="2"] [data-feld=mauer]', '350'); await p.click('[data-wand="3"] .atKopf'); await p.fill('[data-wand="3"] [data-feld=mauer]', '450'); await p.click('#atOk');
    const lage = await ed(() => { const e = window.aufmassApp.editor, t = e.elemente.filter(x => x.typ === 'linienzug').map(x => [x.teilRolle || 'fremd', e._rahmen(x)]), auf = [];
      t.forEach(([m, a], i) => t.slice(i + 1).forEach(([n, b]) => { if (a.maxX > b.minX && a.minX < b.maxX && a.maxY > b.minY && a.minY < b.maxY) auf.push(m + ' auf ' + n); })); return [t.filter(x => /^profil/.test(x[0])).map(x => x[0]), t.length, auf]; });
    gleich([lage[0], lage[2]], [['profil', 'profil-1', 'profil-2', 'profil-3'], []], 'vier Profile, nichts aufeinander');
  });

  await test('Fassung 87: Eckleiste zwischen ungleichen Wänden liegt an beiden Schenkeln an, Umschlag bleibt auf dem Blech, alle Maße im PDF', async () => {
    const r = await ed(async () => {
      const A = await import('./js/attika.js'), B = await import('./js/attikabild.js'), rund = (x) => Math.round(x * 10) / 10, weit = (p, q) => Math.hypot(...p.map((v, i) => v - q[i]));
      const innen = (k, [x, y]) => { let d = false; k.forEach((p, i) => { const q = k[(i + 1) % k.length]; if (p[1] > y !== q[1] > y && x < (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]) + p[0]) d = !d; }); return d; };
      const aus = [];
      for (const [m1, m2, ecke] of [[200, 500, 'aussen'], [500, 200, 'aussen'], [200, 500, 'innen'], [300, 300, 'aussen']]) {
        const w = { ...A.ATTIKA_STANDARD, mauer: m1, waende: [{ l: 2000, ecke, winkel: 90 }, { l: 2000, ecke: 'ende', ...(m1 === m2 ? {} : { mauer: m2 }) }] }, e = A.attikaRechnen(w), l = e.leisten[0], P = l.punkte, b = l.breite / 2;
        // räumlich: Eckpunkt zu den beiden Enden der Querkantung steht entlang der Schenkel, dazwischen liegen 90 Grad
        const tL = weit(P.I, P.Q1), tR = weit(P.I, P.Q2), quer = weit(P.Q1, P.Q2), gleichhoch = Math.abs(Math.hypot(tL, tR) - quer);
        const dach = Math.abs(weit([0, 0], P.T1) - tL) + Math.abs(weit([0, 0], P.T2) - tR) + Math.abs(weit(P.R1, P.W) - tL) + Math.abs(weit(P.R2, P.W) - tR);
        const schenkel = [weit(P.Q1, P.R1), weit(P.Q2, P.R2)].map(rund), recht = Math.abs((P.R1[0] - P.Q1[0]) * (P.Q2[0] - P.Q1[0]) + (P.R1[1] - P.Q1[1]) * (P.Q2[1] - P.Q1[1])) < 1e-6;
        // zurückgelegter Umschlag 25 an der Gehrung bleibt auf dem eigenen Blech
        const liegt = e.bleche.every(x => { const g = x.kanten.find(k => k[2] && Math.abs(Math.abs(k[0][1] - k[1][1]) - x.p.kopf) < 1e-6), d = g[1].map((v, i) => (v - g[0][i]) / weit(...g)), n = [-d[1], d[0]], ab = (q) => (q[0] - g[0][0]) * n[0] + (q[1] - g[0][1]) * n[1];
          const um = x.kontur.filter(q => Math.abs(Math.abs(ab(q)) - w.leiste) < 1e-6 && q[1] <= g[0][1] + 1e-6 && q[1] >= g[1][1] - 1e-6).map(q => q.map((v, i) => v - 2 * ab(q) * n[i])), yo = Math.max(g[0][1], g[1][1]), yu = Math.min(g[0][1], g[1][1]);
          return um.length === 2 && um.every(q => q[1] <= yo + 1e-6 && q[1] >= yu - 1e-6 && innen(x.kontur, q)); });
        const plan = B.attikaplan(w), texte = []; B.attikaSeiten(plan, (ctx, d) => d.elemente.forEach(t => t.typ === 'text' && texte.push(t.text))).forEach(s => { const c = document.createElement('canvas'); s(c.getContext('2d')); });
        aus.push({ spalt: gleichhoch < 0.5, dach: dach < 0.01, schenkel, recht, liegt, masse: [rund(P.Q1[0]), rund(P.Q2[0]), rund(l.Lm), rund(quer), rund(tL)].every(z => texte.includes(String(z).replace('.', ','))), winkel: rund(Math.atan2(b, P.T1[0]) * 180 / Math.PI), da: texte.includes(String(rund(Math.atan2(b, P.T1[0]) * 180 / Math.PI)).replace('.', ',') + '°') });
      }
      return aus;
    });
    const soll = { spalt: true, dach: true, schenkel: [80, 80], recht: true, liegt: true, masse: true, da: true };
    gleich(r, [66.1, 24.4, 24.4, 45.1].map(winkel => ({ ...soll, winkel })).map(({ da, ...x }) => ({ ...x, da })), 'vier Ecken');
  });

  await test('Fassung 88: Zeichnung und Maße: schräge Kanten bleiben, fehlende Maße, Widerspruch, gleiche Seiten', async () => {
    const r = await ed(async () => {
      const f = await import('./js/flaechezeichnen.js'), je = 10, zit = (l) => l.flatMap((q, i) => (i ? Array.from({ length: 20 }, (_, k) => { const a = l[i - 1], t = (k + 1) / 20; return [a[0] + (q[0] - a[0]) * t + Math.sin(k * 2.1 + i) * 25, a[1] + (q[1] - a[1]) * t + Math.cos(k * 1.7 + i) * 25]; }) : [q]));
      const aus = {}, rund = (l) => l.map(q => q.map(v => Math.round(v)));
      // Giebel in zwei Strichen, der zweite beginnt am anderen Ende
      let e = f.umrissStrich(null, zit([[0, 0], [30, 1700], [2100, 3000], [4200, 1750], [4220, 20]]), 260, je);
      aus.offen = [e.pfad.length, !!e.zu]; aus.weit = f.umrissStrich(e.pfad, zit([[9000, 0], [9000, 2000]]), 260, je).text;
      e = f.umrissStrich(e.pfad, zit([[30, -20], [4200, 10]]), 260, je);
      const s = f.skizzeAus(e.pfad); aus.art = s.art.join(''); aus.gleich = s.gleich;
      aus.fehlt0 = f.loesen(s).offen.length;
      s.l[0] = 3000; s.l[1] = 1200; aus.fehlt1 = f.loesen(s).offen;
      s.h = 2100; let l = f.loesen(s); aus.fertig = [l.offen.length, rund(l.punkte)];
      s.h = null; s.g[2] = 30; l = f.loesen(s); aus.neigung = rund(l.punkte)[3]; s.g[2] = null; s.l[2] = 2500; l = f.loesen(s); aus.laenge = [l.offen.length, rund(l.punkte)[3]];
      // Messungenauigkeit wird gemittelt, ein grober Fehler gemeldet
      s.h = 3206; l = f.loesen(s); aus.knapp = [l.streit.length, l.abweichung > 1]; s.h = 3800; aus.streit = f.loesen(s).streit.includes('Gesamthöhe');
      // Abgetreppt mit Pultdach, nicht spiegelgleich: jede Kante nachmessen
      const z = f.skizzeAus([[0, 0], [6000, 0], [6000, 2000], [4000, 2000], [4000, 4000], [0, 3000]]); [6000, 2000, 2000, 2000].forEach((v, i) => { z.l[i] = v; }); aus.pult0 = [z.art.join(''), z.sym, f.loesen(z).offen]; z.l[5] = 3300; l = f.loesen(z); aus.pult = [l.offen.length, rund(l.punkte)];
      // Hand gezeichnetes Rechteck braucht nur zwei Maße, verkehrt herum gezeichnet geht auch
      const q = f.skizzeAus([[0, 0], [20, 2000], [3050, 2050], [3000, 30]]); q.l[0] = 5000; q.l[1] = 2500; aus.recht = [f.loesen(q).offen.length, rund(f.loesen(q).punkte)];
      aus.nichts = f.skizzeAus([[0, 0], [10, 0], [20, 1]]);
      return aus;
    });
    gleich([r.offen, r.weit, r.art, r.gleich, r.fehlt0], [[5, false], 'Bitte an einem Ende des Umrisses weiterzeichnen.', 'wsffs', true, 5], 'Giebel');
    gleich([r.fehlt1, r.fertig, r.neigung, r.laenge], [[2, 3], [0, [[0, 0], [3000, 0], [3000, 1200], [1500, 2100], [0, 1200]]], [1500, 2066], [0, [1500, 3200]]], 'Maße');
    gleich([r.knapp, r.streit], [[0, true], true], 'Widerspruch');
    gleich([r.pult0, r.pult], [['wswsfs', null, [4, 5]], [0, [[0, 0], [6000, 0], [6000, 2000], [4000, 2000], [4000, 4000], [0, 3300]]]], 'Pultdach');
    gleich([r.recht, r.nichts], [[0, [[0, 0], [5000, 0], [5000, 2500], [0, 2500]]], null], 'Rechteck');
  });

  await test('Fassung 88: Gaubenfront zeichnen, Fenster und Tür, bemaßen, Details von selbst, Kantteile, Zurück, Radieren, wieder öffnen', async () => {
    await leeren(); await vorlage('fassade');
    gleich([await p.inputValue('[data-feld=formwahl]'), await p.locator('#etMasse .etMass').count(), await p.textContent('#etHinweise')], ['zeichnen', 0, 'Zuerst die Fassade zeichnen.'], 'leeres Zeichenfeld');
    await p.selectOption('[data-feld=ansicht]', 'gaube');
    const auf = async (...pts) => { const b = await p.locator('#etBild').boundingBox(); await p.mouse.move(b.x + pts[0][0], b.y + pts[0][1]); await p.mouse.down(); for (const q of pts.slice(1)) await p.mouse.move(b.x + q[0], b.y + q[1], { steps: 8 }); await p.mouse.up(); };
    const ort = (x, y) => ed(([x, y]) => { const l = [...document.querySelectorAll('.etMass')].find(c => c.dataset.mass === x); const b = document.getElementById('etBild').getBoundingClientRect(), r = l.getBoundingClientRect(); return [r.x + r.width / 2 - b.x + y[0], r.y + r.height / 2 - b.y + y[1]]; }, [x, y]);
    await auf([150, 380], [152, 230], [330, 110], [510, 232], [512, 384]); wahr(await p.isVisible('#etSchliessen'), 'noch offen');
    await p.click('#etSchliessen'); gleich(await p.locator('.etMass.fehlt').count(), 5, 'jede Kante fragt ihr Maß ab');
    await p.click('#etZurueck'); wahr(await p.isVisible('#etSchliessen'), 'Zurück'); await auf([510, 384], [151, 381]);
    await p.click('[data-et=fenster]'); await auf([280, 260], [370, 262], [368, 330], [282, 328], [281, 260]); const u = await ort('k0', [0, -26]); await p.click('[data-et=tuer]'); await auf([u[0] + 90, u[1] - 90], [u[0] + 140, u[1] - 88], [u[0] + 140, u[1] - 6], [u[0] + 91, u[1] - 8]);
    gleich(await ed(() => [...document.querySelectorAll('#etEinbauten [data-einbau]')].map(e => [e.querySelector('select').value, e.querySelector('[data-feld=y]').value])), [['fenster', ''], ['tuer', '0']], 'Tür steht unten auf');
    await p.click('[data-et=weg]'); const t = await ort('1b', [0, 30]); await auf(t, t); gleich(await p.locator('#etEinbauten [data-einbau]').count(), 1, 'Tür wegradiert'); await p.click('[data-et=schieben]');
    await p.fill('[data-kante="0"]', '3'); await p.fill('[data-mass=k1]', '1,2'); gleich(await p.inputValue('[data-kante="1"]'), '1,2', 'links und im Plan gleich');
    wahr(/Kante 3, Maß an Kante 4, Maße von Fenster 1. An schrägen/.test(await p.textContent('#etHinweise')), 'fragt den Rest ab: ' + await p.textContent('#etHinweise'));
    await p.fill('[data-mass=sh]', '2,1'); gleich(await p.getAttribute('[data-mass=k2]', 'placeholder'), '1,749', 'schräge Länge gerechnet');
    for (const [k, v] of [['0b', '1'], ['0h', '0,9'], ['0x', '1'], ['0y', '0,5']]) await p.fill(`[data-mass="${k}"]`, v);
    wahr(/Für die Kantteile fehlt noch: Neigung Hauptdach\./.test(await p.textContent('#etHinweise')), 'fragt das Hauptdach ab'); await p.fill('[data-feld=hauptdach]', '35');
    wahr(/Brustblech auf dem Ziegeldach; Seitenrand: Außenecke mit Eckblende; Schräger Rand: U-Profil/.test(await p.textContent('#etHinweise')), 'Details vorgeschlagen');
    // Fenster mit dem Stift verschieben: rastet auf 5 cm, das Maß läuft mit
    const o = await ort('0b', [0, 25]); await auf(o, [o[0] + 12, o[1]], [o[0] + 30, o[1]]); wahr(+(await p.inputValue('[data-mass="0x"]')).replace(',', '.') > 1.05, 'verschoben'); await p.click('#etZurueck'); gleich(await p.inputValue('[data-einbau="0"] [data-feld=x]'), '1', 'Zurück auch hier');
    await p.click('#etRaenderTeil summary'); await p.selectOption('[data-rand=k1] select', 'innen'); await p.fill('[data-kante="1"]', '1,25');
    await p.click('#etOk');
    const r = await ed(async () => { const e = window.aufmassApp.editor, w = e.verwahrungen()[0].werte, d = await window.aufmassApp.dateienErzeugen(); return { details: w.details, falze: (await import('./js/einteilung.js')).falzlagen(w).map(Math.round), teile: e.elemente.filter(x => x.teilVon).map(x => [x.name, x.stueck || 1, x.laenge]), seiten: e.benutzteSeiten(), namen: d.length }; });
    gleich(r.details, { k0: 'brust', k1: 'innen', k2: 'uprofil', k3: 'uprofil', k4: 'ecke' }, 'eigene Wahl bleibt');
    wahr(r.falze.includes(1000) && r.falze.includes(2000), 'Falz auf beiden Laibungen ' + r.falze);
    gleich(r.teile.map(x => x.slice(0, 2)), [['Brustblech mit Einhang', 1], ['Brustband', 1], ['U-Profil ungleich', 2], ['Eckblende', 1]], 'Kantteile'); gleich([r.teile[0][2], r.teile[3][2], r.seiten], [3, 1.25, 2], 'Längen');
    // wieder öffnen: Zeichnung und Maße sind da, eine Kante wegradiert öffnet den Umriss
    await p.click('#auswahlVerwahrung'); gleich([await p.inputValue('[data-kante="0"]'), await p.inputValue('[data-feld=ansicht]'), await p.isDisabled('#etOk')], ['3', 'gaube', false], 'steht wieder da');
    await p.click('[data-et=weg]'); const k = await ort('k0', [60, -26]); await auf(k, k); wahr(await p.isVisible('#etSchliessen') && await p.isDisabled('#etOk'), 'Umriss wieder offen'); await p.click('#etZurueck'); gleich(await p.inputValue('[data-kante="0"]'), '3', 'Zurück');
    await p.selectOption('[data-feld=formwahl]', 'rechteck'); gleich([await p.inputValue('#etFlaeche [data-feld=b]'), await p.inputValue('#etFlaeche [data-feld=h]')], ['3', '2,1'], 'Größe geht mit'); await p.click('#etAbbrechen');
  });

  await test('Fassung 88: Grat nur vorschlagen, wenn es ihn gibt, Zangenansatz immer 3 mm versetzt', async () => {
    const r = await ed(async () => {
      const E = await import('./js/einteilung.js'), F = await import('./js/falze.js');
      const schraeg = (x) => { const w = { art: 'dach', form: 'frei', punkte: [[0, 0], [6000, 0], [6000 - x, 5000], [0, 5000]], neigung: 35, oeffnungen: [], details: {}, auto: true }; E.detailsVorschlagen(w); return Object.values(w.details).includes('grat'); };
      const z = (auf) => { const d = F.falzvorlage({ form: 'wand', ...F.FALZE.wand.standard, neigung: 0, auf }); return d.elemente.find(x => x.zange).punkte[1].map(v => Math.round(v * 10) / 10); };
      return [schraeg(4000), schraeg(200), z(30)];
    });
    gleich(r.slice(0, 2), [true, false], 'Grat flach und steil'); gleich(r[2], [33, 30], 'Zange');
  });

  await test('Fassung 88: Dachfläche mit Grat, Falz V2, Zuschnitte der Fassadenprofile', async () => {
    const r = await ed(async () => {
      const f = await import('./js/falze.js'), E = await import('./js/einteilung.js'), F = await import('./js/fassadendetails.js'), W = await import('./js/winkel.js'), GR = 180 / Math.PI;
      const bau = (form, mehr = {}) => f.falzvorlage({ form, ...f.FALZE[form].standard, ...mehr }), falten = (d) => d.elemente.filter(e => e.falte).map(e => { const [a, b] = e.punkte; return Math.round(Math.atan2(b[1] - a[1], b[0] - a[0]) * GR); });
      const ecke = (d, x, y) => d.elemente.some(e => e.ebene === 'SCHNITT' && e.punkte?.some(q => Math.hypot(q[0] - x, q[1] - y) < 0.05));
      const tr = bau('traufe'), g = bau('grat', { neigung: 22 });
      // Gegenprobe Grat: die vier Winkel um den Knotenpunkt sind im Raum zusammen 360° minus das doppelt gelegte Blech
      const summe = [[22, 45], [35, 60], [10, 30]].map(([n, b]) => { const v = f.gratWinkel(n, b); return ['unten', 'oben'].every(s => v[s].rest > 0 && Math.abs(v[s].grat + v[s].psi + v[s].rest + 90 + n - 360) < 1e-9); });
      const w = { ...E.STANDARD, neigung: 25, form: 'trapez', b: 10000, h: 5000, oben: 6000, versatz: 2000, auto: true, eigen: {}, details: {} }; E.detailsVorschlagen(w);
      const ohne = E.einteilen({ ...w, details: {} }), mit = E.einteilen(w), schar = (e) => e.scharen[Math.floor(e.scharen.length / 2)].laenge;
      let flach = ''; try { bau('grat', { neigung: 2 }); } catch (e) { flach = e.message; }
      const profil = Object.fromEntries(Object.entries(F.FASSADE).flatMap(([k, d]) => d.teile({ hauptdach: 35, gaubendach: 15 }, { art: 'oben' }).map(t => {
        const z = W.schenkelZuZug([0, 0], t.schenkel.map(([l, a, u], i) => ({ laenge: l, umschlag: !!u, seite: a < 0 ? -1 : 1, ...(i ? { winkel: u ? 0 : 180 - Math.abs(a) } : { richtung: t.richtung }) })), 1).punkte;
        return [t.name, [t.schenkel.reduce((s, [l]) => s + l, 0), Math.round(z[z.length - 1][0]), Math.round(z[z.length - 1][1])]]; })));
      return { wand: falten(bau('wand', { neigung: 22 })), traufe: [ecke(tr, -23.46, 6), ecke(tr, -16.95, 0)], grat: [ecke(g, -86.15, -4.67), ecke(g, -24.26, 40.02), ecke(g, 10.36, 31.15), ecke(g, 45, 2.02)], summe, kanten: f.gratWinkel(22, 0).kanten, details: w.details, liste: E.detailListe(w).map(d => [d.form, d.beta ?? null]), zugabe: Math.round(schar(mit) - schar(ohne)), flach, profil };
    });
    gleich(r.wand, [0, 34, 180, 146], 'Wand: erste Falte auf der Kantlinie, zweite 34° darüber'); gleich(r.traufe, [true, true], 'Traufe: Spitzen gekappt'); gleich(r.grat, [true, true, true, true], 'Grat wie die gefaltete Schablone'); gleich([r.summe, Math.round(r.kanten)], [[true, true, true], 68], 'Gratwinkel');
    gleich(r.details, { k0: 'traufe', k1: 'grat', k2: 'vorgekantet', k3: 'grat' }, 'Details von selbst'); gleich(r.liste, [['traufe', null], ['grat', 66.2], ['vorgekantet', null]], 'Gratwinkel aus der Zeichnung'); gleich(r.zugabe, 85, 'Traufumschlag 25 und Aufkantung 60'); wahr(/mindestens 3°/.test(r.flach), 'zu flach');
    // Zuschnitt und Lage des letzten Punkts: so liegt jede Kantung auf der richtigen Seite
    gleich(r.profil, { 'Sockelprofil gelocht': [278, -86, 110], 'Brustblech mit Einhang': [263, 80, 137], Brustband: [170, 130, 1], 'Taschenprofil gelocht': [255, 52, 54], 'Lüftungswinkel gelocht': [134, 44, 50], 'U-Profil ungleich': [143, 30, -33], Eckblende: [67, 30, -3] }, 'Kantprofile');
  });

  await test('Fassung 84: Attika mit Überstand außen und innen neben der Mauerdicke, eigener Standard, Werkszustand', async () => {
    const auf = async () => { await vorlage('attika'); }, wert = (k) => p.inputValue(`#atMauer [data-feld=${k}]`);
    await leeren(); await auf();
    gleich([await wert('ueber'), await wert('ueberInnen')], ['20', '20'], 'ab Werk');
    await p.fill('#atMauer [data-feld=mauer]', '300'); await p.fill('#atMauer [data-feld=ueber]', '40'); await p.locator('#atMauer [data-feld=ueber]').blur();
    gleich(await wert('ueberInnen'), '40', 'innen folgt außen');
    await p.fill('#atMauer [data-feld=ueberInnen]', '30'); await p.click('#atWandDazu'); await p.fill('[data-wand="0"] [data-feld=l]', '5');
    await p.click('#atStandard .stdMerken'); await p.click('#atOk');
    const r = await ed(async () => { const A = await import('./js/attika.js'), w = window.aufmassApp.editor.verwahrungen()[0].werte; return [w.ueber, w.ueberInnen, A.attikaRechnen(w).p.zuschnitt - A.attikaRechnen({ ...w, ueber: 20, ueberInnen: null }).p.zuschnitt]; });
    wahr(r[0] === 40 && r[1] === 30 && nahe(r[2], 30 / Math.cos(5 * Math.PI / 180), 0.05), 'Zuschnitt mit Überstand ' + r);
    await auf();
    gleich([await wert('mauer'), await wert('ueber'), await wert('ueberInnen')], ['', '40', '30'], 'neues Detail mit eigenem Standard, Baumaß leer');
    await p.click('#atStandard .stdWerk'); await p.waitForTimeout(150);
    gleich([await wert('ueber'), await wert('ueberInnen')], ['20', '20'], 'Werkszustand'); await p.click('#atAbbrechen');
  });

  await test('Fassung 84: Eigener Standard bei Fensterbank, Falz, Kaminkeil und Dach, übersteht das Neuladen', async () => {
    await leeren();
    const auf = vorlage;
    await auf('fensterbank'); await p.fill('#dlgBank [data-mass=laenge]', '120'); await p.fill('#dlgBank [data-mass=tropfkante]', '4'); await p.click('#bankStandard .stdMerken'); await p.click('#bankAbbrechen');
    await auf('wand'); await p.fill('#falzRaster [data-mass=neigung]', '20'); await p.fill('#falzRaster [data-mass=auf]', '180'); await p.click('#falzStandard .stdMerken'); await p.click('#falzAbbrechen');
    await auf('kaminkeil'); await p.fill('#dlgKeil [data-mass=dachblech]', '25'); await p.selectOption('[data-zugabe=dach]', 'Falz'); await p.fill('[data-zugabe-mass=dach]', '2,5'); await p.click('#keilStandard .stdMerken'); await p.click('#keilAbbrechen');
    await auf('dach'); await p.click('#dlgEinteilung [data-band="650"]'); await p.click('#etStandard .stdMerken'); await p.click('#etAbbrechen');
    await p.waitForTimeout(700); await p.reload(); await p.waitForFunction(() => window.aufmassApp); await p.waitForTimeout(600);
    await auf('fensterbank'); gleich([await p.inputValue('#dlgBank [data-mass=laenge]'), await p.inputValue('#dlgBank [data-mass=tropfkante]')], ['', '4'], 'Fensterbank'); await p.click('#bankStandard .stdWerk'); await p.waitForTimeout(150); gleich(await p.inputValue('#dlgBank [data-mass=tropfkante]'), '5', 'Fensterbank ab Werk'); await p.click('#bankAbbrechen');
    await auf('wand'); gleich([await p.inputValue('#falzRaster [data-mass=neigung]'), await p.inputValue('#falzRaster [data-mass=auf]')], ['', '180'], 'Falz'); await p.click('#falzStandard .stdWerk'); await p.click('#falzAbbrechen');
    await auf('kaminkeil'); gleich([await p.inputValue('#dlgKeil [data-mass=dachblech]'), await p.inputValue('[data-zugabe=dach]'), await p.inputValue('[data-zugabe-mass=dach]'), await p.inputValue('#dlgKeil [data-mass=keilhoehe]')], ['25', 'Falz', '2,5', ''], 'Kaminkeil'); await p.click('#keilStandard .stdWerk'); await p.click('#keilAbbrechen');
    await auf('dach'); gleich(await p.textContent('#dlgEinteilung [data-band].aktiv'), '650', 'Dach'); await p.click('#etStandard .stdWerk'); await p.click('#etAbbrechen');
    gleich(await ed(async () => { const m = await import('./js/eigenstandard.js'); return ['attika', 'fensterbank', 'falz-wand', 'kaminkeil', 'dach'].map(m.hatEigene); }), [false, false, false, false, false], 'alles wieder ab Werk');
  });

  await test('Fassung 84: Neues Aufmaß und Neu sichern zuerst, alle zwei Minuten nach SharePoint, Umbenennen beim Speichern', async () => {
    // eigenes Fenster mit nachgebautem SharePoint: Dateien liegen im Speicher des Browsers
    const k2 = await browser.newContext({ viewport: { width: 1280, height: 858 }, serviceWorkers: 'block' }), q = await k2.newPage();
    await q.route('**/js/graph.js', r => r.fulfill({ contentType: 'text/javascript', body: SP_ATTRAPPE }));
    const laden = async (ordner) => { await q.goto(basis + '?ordner=' + encodeURIComponent(ordner) + '&baustelle=' + encodeURIComponent('Muster Bv. Test')); await q.waitForFunction(() => window.aufmassApp); await q.waitForTimeout(500); };
    const zeichne = (x) => q.evaluate((x) => window.aufmassApp.editor.einfuegen([{ typ: 'linienzug', punkte: [[600, 800 + x], [600, 1200 + x], [1000, 1200 + x]], farbe: '#111111', breite: 8 }]), x);
    const ablage = () => q.evaluate(() => JSON.parse(localStorage.getItem('sp') || '{}')), takt = (min) => q.evaluate((m) => window.aufmassApp.v70.zwischenTakt(Date.now() + m * 60000), min);
    const heute = await q.evaluate(() => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); });
    const O = 'Beispiele/Muster/04 Aufmaß', N = `Muster Bv. Test ${heute}`, zustand = () => q.evaluate(() => ({ n: window.aufmassApp.editor.elemente.length, g: window.aufmassApp.v70.zustand().geoeffnet, u: window.aufmassApp.v70.zustand().ungespeichert, frage: document.getElementById('dlgFrage').open }));
    await laden(O); await zeichne(0);
    // Takt: erst nach zwei Minuten, dann nur die bearbeitbare Zeichnung
    gleich([await takt(0), Object.keys(await ablage()).length], [false, 0], 'nicht sofort');
    gleich([await takt(2.1), await ablage()], [true, { [`${O}/Zeichnungen/Aufmass ${N}.aufmass`]: 1 }], 'nach zwei Minuten');
    let z = await zustand(); gleich([z.g, z.u], [`Aufmass ${N}`, true], 'PDF steht noch aus');
    gleich(await takt(5), false, 'ohne neue Änderung nichts');
    await zeichne(300); await takt(6); gleich([await takt(8.2), (await ablage())[`${O}/Zeichnungen/Aufmass ${N}.aufmass`]], [true, 2], 'dieselbe Datei');
    // Neues Aufmaß in derselben Mappe: alte Zeichnung mit PDF gesichert, leeres Blatt, keine Frage
    await q.waitForTimeout(700); await laden(O); await q.waitForFunction(() => !window.aufmassApp.editor.elemente.length, null, { timeout: 8000 });
    z = await zustand(); gleich([z.n, z.g, z.frage], [0, null, false], 'leeres Blatt');
    gleich(Object.keys(await ablage()).sort(), [`${O}/Aufmass ${N}.pdf`, `${O}/Zeichnungen/Aufmass ${N}.aufmass`].sort(), 'alte Zeichnung in SharePoint');
    // zweites Aufmaß am selben Tag bekommt einen eigenen Namen, beim Speichern mit Bezeichnung wird umbenannt
    await zeichne(0); await takt(0); await takt(2.1); gleich((await zustand()).g, `Aufmass Muster Bv. Test 2 ${heute}`, 'eigener Name');
    await q.fill('#skizzenName', 'Gaube'); await q.evaluate(() => window.aufmassApp.v70.autoSpeichern());
    gleich(Object.keys(await ablage()).filter(x => /Gaube| 2 /.test(x)).sort(), [`${O}/Aufmass Gaube ${heute}.pdf`, `${O}/Zeichnungen/Aufmass Gaube ${heute}.aufmass`].sort(), 'umbenannt');
    // Neu während des Hochladens: wartet, das neue Blatt bleibt leer und ohne Namen
    await zeichne(300); await q.evaluate(() => { window.__langsam = 600; window.aufmassApp.v70.autoSpeichern(); }); await q.click('#btnNeu');
    await q.waitForFunction(() => !window.aufmassApp.editor.elemente.length, null, { timeout: 9000 }); await q.waitForTimeout(700);
    z = await zustand(); gleich([z.n, z.g, z.frage, (await ablage())[`${O}/Zeichnungen/Aufmass Gaube ${heute}.aufmass`]], [0, null, false, 2], 'Neu nach dem Hochladen');
    // v85: hängt ein Speichern, ist das neue Blatt trotzdem da, nichts geht verloren, keine Frage
    await zeichne(0); await q.evaluate(() => { window.__langsam = 1500; window.aufmassApp.v70.warteSetzen(2); window.aufmassApp.v70.autoSpeichern(); });
    await q.waitForTimeout(300); await zeichne(300); await q.click('#btnNeu'); await q.waitForFunction(() => !window.aufmassApp.editor.elemente.length, null, { timeout: 1400 });
    gleich([(await zustand()).frage, await q.evaluate(async () => (await (await import('./js/speicher.js')).lesen('entwurfVorher')).daten.elemente.length)], [false, 2], 'zuerst auf dem Gerät');
    await q.evaluate(() => { window.__langsam = 5; }); await q.waitForTimeout(3200); await schlangeLeer(q); wahr(Object.values(await ablage()).includes(2), 'kam an');
    // eigener Standard: ein Gerät mit vorgehender Uhr war vorher dran, die spätere Fassung gilt trotzdem
    gleich(await q.evaluate(async () => {
      const m = await import('./js/eigenstandard.js'), sp = await import('./js/graph.js');
      sp.fern.text = JSON.stringify({ standards: { attika: { werte: { ueber: 50 }, geaendert: Date.now() + 9e6 } } });
      const ok = await m.sichern('attika', { ueber: 30 });
      return [ok, m.eigene('attika').ueber, JSON.parse(sp.fern.text).standards.attika.werte.ueber];
    }), [true, 30, 30], 'Uhr geht vor');
    await k2.close();
  });

  await test('Fassung 85: Neues Blatt ist sofort leer, altes geht im Hintergrund hoch, umbenannt, ohne Netz später, Vorlage öffnet sich', async () => {
    const k2 = await browser.newContext({ viewport: { width: 1280, height: 858 }, serviceWorkers: 'block' }), q = await k2.newPage();
    await q.route('**/js/graph.js', r => r.fulfill({ contentType: 'text/javascript', body: SP_ATTRAPPE }));
    await q.addInitScript(() => { window.__langsam = Number(localStorage.getItem('langsam')) || 0; window.__alt = 0; // zählt Bilder mit sichtbarer alter Zeichnung
      const t = () => { const a = window.aufmassApp, d = document.getElementById('blattDecke'); if (a?.editor?.elemente.length && d?.hidden) window.__alt++; requestAnimationFrame(t); }; requestAnimationFrame(t); });
    const laden = async (o, mehr = '') => { await q.goto(basis + '?ordner=' + encodeURIComponent(o) + '&baustelle=' + encodeURIComponent('Muster Bv. Test') + mehr); await q.waitForFunction(() => window.aufmassApp); };
    const zeichne = () => q.evaluate(() => window.aufmassApp.editor.einfuegen([{ typ: 'linienzug', punkte: [[600, 800], [600, 1200], [1000, 1200]], farbe: '#111111', breite: 8 }]));
    const ablage = () => q.evaluate(() => JSON.parse(localStorage.getItem('sp') || '{}')), leer = () => q.waitForFunction(() => document.getElementById('blattDecke').hidden && !window.aufmassApp.editor.elemente.length, null, { timeout: 3000 });
    const fertig = () => schlangeLeer(q);
    const O = 'Beispiele/Muster/04 Aufmaß', P = 'Beispiele/Anders/04 Aufmaß';
    await laden(O); await q.waitForTimeout(400); await zeichne(); await q.evaluate(() => window.aufmassApp.v70.zwischenTakt(Date.now())); await q.evaluate(() => window.aufmassApp.v70.zwischenTakt(Date.now() + 130000));
    // Bezeichnung geändert, dann Neu: alle Dateien heißen danach so
    await q.fill('#skizzenName', 'Gaube'); await q.click('#btnNeu'); await leer(); await fertig();
    let namen = Object.keys(await ablage()).sort(); wahr(namen.length === 2 && namen[0].startsWith(`${O}/Aufmass Gaube 2`) && namen[1].startsWith(`${O}/Zeichnungen/Aufmass Gaube 2`), 'umbenannt ' + namen);
    // andere Mappe, jeder Zugriff dauert 1,2 s: Blatt trotzdem sofort leer, alte Zeichnung nie zu sehen, liegt danach in ihrer Mappe
    await zeichne(); await q.waitForTimeout(700); await q.evaluate(() => localStorage.setItem('langsam', '1200')); await laden(P); await leer();
    gleich([await q.evaluate(() => window.__alt), Object.keys(await ablage()).length, await q.evaluate(() => window.aufmassApp.v70.zustand().ordner.pfad)], [0, 2, P], 'sofort leer');
    await fertig(); namen = Object.keys(await ablage()); wahr(namen.length === 4 && namen.every(x => x.startsWith(O)), 'am alten Ort ' + namen);
    // ohne Netz: wartet auf dem Gerät und kommt beim nächsten Start
    await zeichne(); await q.waitForTimeout(700); await q.evaluate(() => { Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true }); });
    await q.click('#btnNeu'); await leer(); gleich([await q.evaluate(async () => (await (await import('./js/speicher.js')).warteschlange()).length), await q.isVisible('#dlgFrage')], [2, false], 'wartet');
    await q.evaluate(() => localStorage.setItem('langsam', '5')); await laden(O, '&bauteil=attika'); await q.waitForSelector('#dlgAttika[open]'); await fertig();
    gleich(Object.keys(await ablage()).filter(x => x.startsWith(P)).length, 2, 'nachgeladen');
    await q.click('#atAbbrechen'); await laden(O, '&bauteil=fassade'); await q.waitForSelector('#dlgEinteilung[open]'); gleich(await q.textContent('#etTitel'), 'Einteilung Fassade', 'Fassade');
    await q.click('#etAbbrechen'); await laden(O, '&bauteil=unfug'); await leer(); gleich(await q.locator('dialog[open]').count(), 0, 'unbekannte Vorlage');
    await k2.close();
  });

  await test('Fassung 84: Nur DXF und PDF im Unterordner CAD, Winkel ganzzahlig, Zeichnungen größer', async () => {
    await leeren();
    const r = await ed(async () => {
      const a = window.aufmassApp, e = a.editor, A = await import('./js/attika.js'), D = await import('./js/details.js'), K = await import('./js/kaminkeil.js');
      const wand = (l, ecke = 'aussen') => ({ l, ecke, winkel: 90 });
      e.verwahrungSetzen({ ...A.ATTIKA_STANDARD, mauer: 300, zu: false, waende: [wand(6000), wand(5000, 'ende')] }, null, 'attika', A.attikaTeile?.(A.attikaRechnen({ ...A.ATTIKA_STANDARD, mauer: 300, waende: [wand(6000), wand(5000, 'ende')] })));
      const l = await a.dateienErzeugen(true), kurz = (x) => x.name.replace(/^Aufmass .*?(Attika.*?)? ?\d{4}-\d\d-\d\d/, '$1');
      const g = D.DETAILS.map(d => { const t = D.vorlageTeile(d).flatMap(x => x.punkte), b = Math.max(...t.map(q => q[0])) - Math.min(...t.map(q => q[0])), h = Math.max(...t.map(q => q[1])) - Math.min(...t.map(q => q[1])); return Math.max(b, h) >= 690 && b <= 2410 && h <= 1310; });
      const mass = D.vorlageFaktor({ punkte: [[0, 0], [100, 0], [100, 50]], masse: { 0: 10, 1: 5 } }), riese = D.vorlageFaktor({ punkte: [[0, 0], [100, 0]], masse: { 0: 90 } });
      const texte = [K.kaminkeil({ ecke: 'rechts', modus: 'cm', neigung: 12.5, breite: 47, keilhoehe: 11, keiltiefe: 13, aufkantung: 15, dachblech: 25, ueberstand: 20, frei: 8, radius: 6, blech: 0.7, zugabe: Object.fromEntries(['oben', 'seite', 'dach', 'rand'].map(k => [k, { art: 'ohne' }])) }), (await import('./js/fensterbank.js')).fensterbank({ ...{ laenge: 126, ausladung: 21, tropfkante: 4, umschlag: 1.5, saum: 1, hinten: 2.5, seite: 1.5 }, neigung: 7.5 }), (await import('./js/falze.js')).falzvorlage({ form: 'wand', ...(await import('./js/falze.js')).FALZE.wand.standard, neigung: 22.5 })]
        .flatMap(d => d.elemente.filter(x => x.typ === 'text').map(x => x.text)).filter(t => /\d,\d+°/.test(t) && !/Dachneigung|Neigung/.test(t));
      return { haupt: l.filter(x => !x.unter).map(kurz), cad: l.filter(x => x.unter === 'CAD').map(kurz), alle: g.every(Boolean), mass, riese, texte };
    });
    gleich([r.haupt, r.cad], [['.pdf'], ['Attika.dxf', 'Attika.pdf', 'Attika Bleche.dxf', 'Attika Bleche.pdf']], 'Dateien');
    gleich([r.alle, r.mass, r.riese, r.texte], [true, 3.5, 24, []], 'Größe und Winkel');
    // Kommawinkel eintippen: aufgerundet auf ganze Grad
    await leeren();
    await ed(() => { const e = window.aufmassApp.editor; e.einfuegen([{ typ: 'linienzug', punkte: [[600, 800], [600, 1200], [1000, 1200]], farbe: '#111111', breite: 8 }]); window.aufmassApp.test.massDialog({ winkelVon: e.elemente[0], ecke: 1, wert: 90 }); });
    await p.fill('#massEingabe', '54,8'); await p.click('#massOk');
    gleich(await ed(() => { const e = window.aufmassApp.editor; return e.biegewinkelListe(e.elemente[0]); }), ['55°'], 'ganze Grad');
  });

  await test('Fassung 89: Kaminverwahrung Ziegeldach fragt ab, gleiche Zuschnitte wie Entwurf V14, Stoß über 1,40 m, 3D und PDF', async () => {
    await leeren(); await vorlage('ziegelverwahrung');
    gleich(await p.locator('#dlgZiegelkamin input[data-mass]').evaluateAll(l => l.map(i => i.value)), ['', '', '', '34,5', '', '', '', '', '', '', '', '2', '2,25'], 'Baumaße leer');
    const fuellen = async (w) => { for (const [k, v] of Object.entries(w)) await p.fill(`#dlgZiegelkamin [data-mass=${k}]`, v); };
    await fuellen({ breite: '50', tiefe: '50', neigung: '35' });
    wahr(/Es fehlt noch: Kaminstein vorne bis Unterkante Latte \(Maß A\)\./.test(await p.textContent('#zkHinweis')) && await p.locator('#zkOk').isDisabled(), 'nennt, was fehlt');
    await fuellen({ lv: '10,7', n1: '30', v1: '30' });
    await fuellen({ v2: '40' }); wahr(/kleiner sein als die Dachneigung/.test(await p.textContent('#zkHinweis')), 'V2 zu steil');
    await fuellen({ v2: '26', n2: '25' }); wahr(/N2 weicht/.test(await p.textContent('#zkHinweis')), 'N2 anders als das Dach');
    await fuellen({ n2: '', neigung: '30' }); gleich(await p.inputValue('#dlgZiegelkamin [data-mass=n2]'), '30', 'N2 folgt der Dachneigung'); await fuellen({ n2: '35', neigung: '34' }); gleich(await p.inputValue('#dlgZiegelkamin [data-mass=n2]'), '35', 'von Hand geändert bleibt'); await fuellen({ n2: '', neigung: '35' }); await p.click('#zkOk');
    const r = await ed(async () => {
      const e = window.aufmassApp.editor, el = e.auswahl[0], d = (await import('./js/kaminkeil.js')).verwahrungVon(el), z = await import('./js/ziegelkamin.js'), n = (await import('./js/drei.js')).ziegelkaminNetz(el.werte);
      const fl = (q) => Math.round(Math.abs(q.reduce((s, a, i) => { const b = q[(i + 1) % q.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2));
      const w = { teil: 'verwahrung', breite: 80, tiefe: 60, neigung: 35, v2: 26, daemmung: 2.25, lattweite: 34.5 }; // Werte aus den Entwürfen V14, Lage A und B
      const A = z.verwahrung({ ...w, knick: 'vor', n1: 38.06003902488609, k: 8, v1: 48 }), B = z.verwahrung({ ...w, knick: 'neben', n1: 39.01003902488609, k: 9.25, v1: 31.56964107531361 });
      const nah = (x) => Object.values(x.naht).every(([a, b]) => Math.abs(a - b) < 0.05), teil = (x) => x.bleche.map(s => [s.name, fl(s.kontur)]);
      const fehler = []; for (const neigung of [15, 22, 30, 45, 55]) for (const knick of ['vor', 'neben']) { try { const x = z.verwahrung({ ...w, breite: 60, tiefe: 50, neigung, v2: neigung - 7, knick, n1: 35, k: 9, v1: 40 }); if (!nah(x)) fehler.push([neigung, knick, x.naht]); } catch (f) { fehler.push([neigung, knick, f.message]); } }
      const krumm = (t) => { try { z.verwahrung({ ...w, knick: 'vor', n1: 38, k: 8, v1: 48, ...t }); return ''; } catch (f) { return f.message; } };
      return { art: el.art, seiten: e.exportAnzahl({}), drei: !document.getElementById('auswahl3d').hidden, netz: n.tri.length > 60 && n.tri.flat(2).every(Number.isFinite), A: teil(A), B: teil(B), nah: nah(A) && nah(B), falten: B.bleche.map(s => s.falt.length), fehler,
        namen: d.bleche.map(s => s.name), frei: z.ueberdeckung(22) + '/' + z.ueberdeckung(21), kurz: [krumm({ v1: 8 }), krumm({ n1: 3 }), krumm({ k: 1 })].every(Boolean) };
    });
    gleich([r.art, r.seiten, r.drei, r.netz, r.nah, r.fehler, r.frei, r.kurz], ['ziegelkamin', 4, true, true, true, [], '100/150', true], 'Blatt, 3D, Nähte gleich lang');
    gleich(r.namen, ['Seitenblech links', 'Seitenblech rechts', 'Nackenblech', 'Brustblech'], 'unter 1,40 m ohne Stoß');
    gleich(r.A, [['Seitenblech links unten', 197246], ['Seitenblech links oben', 246993], ['Seitenblech rechts unten', 197246], ['Seitenblech rechts oben', 246993], ['Nackenblech', 480162], ['Brustblech', 599284]], 'Flächen Lage A');
    gleich(r.B.filter(([n]) => !/rechts/.test(n)), [['Seitenblech links unten', 115722], ['Seitenblech links oben', 301678], ['Nackenblech', 488436], ['Brustblech', 441672]], 'Flächen Lage B');
    // Knick neben dem Kamin: Quetschfalte im Seitenblech, kein Knick im Brustblech
    await p.click('#auswahlVerwahrung'); gleich([await p.inputValue('#dlgZiegelkamin [data-mass=lv]'), await p.inputValue('#dlgZiegelkamin [data-mass=n1]'), await p.inputValue('#zkWahl')], ['10,7', '30', 'nein'], 'alle Angaben stehen wieder da'); await p.fill('#dlgZiegelkamin [data-mass=lv]', '28'); await p.selectOption('#zkWahl', 'ja'); await p.click('#zkOk');
    gleich(await ed(async () => { const e = window.aufmassApp.editor, d = (await import('./js/kaminkeil.js')).verwahrungVon(e.auswahl[0]); return [e.verwahrungen().length, d.bleche.map(s => s.falt.length), d.bleche[3].kant.length, d.elemente.some(x => x.text === 'Quetschfalte')]; }), [1, [2, 2, 0, 0], 5, true], 'geändert, nicht doppelt');
  });

  await test('Fassung 89: Kaminverkleidung wie Entwurf V5, Lochformen, DXF mit allen Blechen', async () => {
    await leeren(); await vorlage('kaminverkleidung');
    wahr(await p.locator('#zkPlanLeer').isVisible() && !await p.locator('#zkFest').evaluate(d => d.open), 'Plan erst mit Kaminstein, feste Maße zugeklappt');
    for (const [k, v] of Object.entries({ breite: '40', tiefe: '40', neigung: '35', gemessen: '105,425' })) await p.fill(`#dlgZiegelkamin [data-mass=${k}]`, v);
    wahr(/Vorderteil 510 x 1100, Rückteil 510 x 744, Seitenteil 550 x 1065, Abdeckung 655 x 655 mm.*Abdeckung ohne Loch/.test(await p.textContent('#zkHinweis')), await p.textContent('#zkHinweis'));
    const ziehen = async (art, von, bis) => {
      await p.click(`#zkWerkzeug [data-wz=${art}]`); await p.locator('#zkPlan').scrollIntoViewIfNeeded();
      const q = await p.evaluate((l) => { const g = document.getElementById('zkPlan').getScreenCTM(); return l.map(([x, y]) => { const z = new DOMPoint(x, 40 - y).matrixTransform(g); return [z.x, z.y]; }); }, [von, bis]);
      await p.mouse.move(...q[0]); await p.mouse.down(); await p.mouse.move((q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2); await p.mouse.move(...q[1]); await p.mouse.up();
    }, loch = (n, k) => p.locator('.zkLoch').nth(n).locator(`input[data-loch=${k}]`);
    await ziehen('rund', [5, 14], [17, 26]); gleich([await loch(0, 'd').inputValue(), await loch(0, 'x').inputValue(), await loch(0, 'y').inputValue()], ['12', '11', '20'], 'rundes Loch aufgezogen');
    await ziehen('eckig', [20, 10], [32, 30]); gleich(await p.locator('.zkLoch').count(), 2, 'gemischt');
    await ziehen('schieben', [26, 20], [29, 22]); gleich([await loch(1, 'x').inputValue(), await loch(1, 'y').inputValue()], ['29', '22'], 'verschoben');
    await loch(1, 'x').fill('18'); wahr(/zu nah beieinander/.test(await p.textContent('#zkHinweis')) && await p.locator('#zkOk').isDisabled(), 'Löcher zu nah'); await loch(1, 'x').fill('38'); wahr(/über den Rand/.test(await p.textContent('#zkHinweis')), 'über den Rand');
    await p.locator('.zkLoch').nth(1).getByText('Entfernen').click(); await ziehen('rund', [23, 14], [35, 26]);
    await p.click('#zkOk');
    const r = await ed(async () => {
      const e = window.aufmassApp.editor, el = e.auswahl[0], k = await import('./js/kaminkeil.js'), d = k.verwahrungVon(el), z = await import('./js/ziegelkamin.js'), cad = (await import('./js/kaminblech.js')).kaminCad(d.ergebnis), n = (await import('./js/drei.js')).ziegelkaminNetz(el.werte);
      const w = { teil: 'verkleidung', breite: 40, tiefe: 40, neigung: 35, hoehe: 100, daemmung: 2, streifen: 2 }, sagt = (t) => { try { z.verkleidung({ ...w, ...t }); return ''; } catch (f) { return f.message; } };
      const m = d.ergebnis.m, dxf = new TextDecoder('latin1').decode(k.dxfSchreiben(cad));
      // v91: untere Ecken, 45° am Vorderteil, Schnitte am Seitenteil je Dachneigung, bei 60° Ecken auf gleicher Höhe
      const s60 = z.verkleidung({ ...w, loecher: [], neigung: 60, hoehe: 170 }).m, rund = (x) => Math.round(x * 10) / 10 + 0;
      return { ecken: [10, 35, 60].map(n => Object.values(z.eckSchnitte(n, 490))), schraeg: d.bleche[0].kontur.slice(1, 3), steil: [rund(s60.kv - s60.ks0), rund(s60.L2 - s60.S1)], seiten: e.exportAnzahl({}), masse: [m.B, m.D, m.L2, m.S0, m.S1, m.qB].map(x => Math.round(x * 10) / 10), kiemen: d.bleche.map(s => s.schlitz.length), zuege: cad.filter(x => x.typ === 'zug').length, kreise: cad.filter(x => x.typ === 'bogen' && x.r === 48).length, naN: /NaN|undefined/.test(dxf), farben: [...new Set(n.tri.map(t => t.farbe || 'Blech'))].length, liste: e.kantliste().length,
        alt: [z.verkleidung({ ...w, lochform: 'mehrere', loch: 12, anzahl: 2, abstand: 18 }), z.verkleidung(z.zkNeu({ ...w, lochform: 'mehrere', loch: 12, anzahl: 2, abstand: 18 }))].map(x => x.bleche[4].loecher.map(l => [l.x, l.y, l.r])),
        meldung: [sagt({ lochform: 'rund', loch: 60 }), sagt({ lochform: 'mehrere', loch: 12, anzahl: 2, abstand: 13 }), sagt({ lochform: 'eckig', lochB: 20, lochT: 10, lochR: 6 }), sagt({ lochform: 'rund', loch: 20, hoehe: 40 })].every(Boolean) };
    });
    gleich(r, { ecken: [[110, 15], [85, 35], [85, 105]], schraeg: [[465, -35], [495, -5]], steil: [0, 0], seiten: 4, masse: [480, 490, 644, 1000, 656.9, 525], kiemen: [7, 7, 8, 8, 0], zuege: 5, kreise: 4, naN: false, farben: 4, liste: 0, alt: Array(2).fill([[172.5, 262.5, 60], [352.5, 262.5, 60]]), meldung: true }, 'Verkleidung');
  });

  await test('Fassung 91: Knick, N1, V1 und V2 aus der Lattung wie Entwurf V14, von Hand geändert bleibt', async () => {
    await leeren(); await vorlage('ziegelverwahrung');
    const werte = () => p.locator('#dlgZiegelkamin input[data-mass]').evaluateAll(l => Object.fromEntries(l.map(i => [i.dataset.mass, i.value]))), auswahl = (w) => [w.lh, w.k, w.n1, w.v1, w.v2];
    for (const [k, v] of Object.entries({ breite: '80', tiefe: '60', neigung: '35', lv: '10,7' })) await p.fill(`#dlgZiegelkamin [data-mass=${k}]`, v);
    gleich([await p.inputValue('#zkWahl'), auswahl(await werte())], ['nein', ['24,6', '8', '38,2', '48', '26']], 'Lage A'); wahr(/Stützlatte: Oberkante 40,9 cm/.test(await p.textContent('#zkHinweis')), 'Stützlatte');
    await p.fill('#dlgZiegelkamin [data-mass=lv]', '28'); gleich([await p.inputValue('#zkWahl'), auswahl(await werte())], ['ja', ['41,8', '9,2', '39,1', '31,6', '26']], 'Lage B');
    await p.fill('#dlgZiegelkamin [data-mass=v1]', '35'); await p.fill('#dlgZiegelkamin [data-mass=lv]', '10,7'); gleich((await werte()).v1, '35', 'von Hand bleibt'); await p.fill('#dlgZiegelkamin [data-mass=v1]', ''); gleich((await werte()).v1, '', 'darf leer werden');
    await p.fill('#dlgZiegelkamin [data-mass=lv]', '28'); gleich((await werte()).v1, '31,6', 'rechnet wieder'); await p.selectOption('#zkWahl', 'nein'); gleich((await werte()).k, '25,3', 'Ziegel nein');
    await p.fill('#dlgZiegelkamin [data-mass=lv]', '4'); wahr(/zu nah am Kamin/.test(await p.textContent('#zkHinweis')), 'Latte zu nah'); await p.click('#zkAbbrechen');
    gleich(await ed(async () => { const z = await import('./js/ziegelkamin.js'), a = z.zkNeu({ teil: 'verwahrung', breite: 80, tiefe: 60, neigung: 35, lattweite: 34.5, daemmung: 2.25, knick: 'neben', k: 9.3, n1: 39, v1: 31.6, v2: 26 }); return [a.lv, a.ziegel, a.daemmung, a.zugabe]; }), [27.9, true, 2, 2.25], 'alte Zeichnung');
  });

  await test('Start aus dem Speicher, neue Version wird gemeldet', async () => {
    await p.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active, null, { timeout: 10000 });
    await p.reload(); await p.waitForFunction(() => window.aufmassApp);
    wahr(await ed(() => !!navigator.serviceWorker.controller), 'Service Worker steuert die Seite nicht');
    cssZusatz = '\n/* neue Version */\n';
    await p.reload(); await p.waitForFunction(() => window.aufmassApp);
    await p.waitForFunction(() => /Neue Version/.test(document.getElementById('toast').textContent), null, { timeout: 8000 });
    // ohne Netz startet die App weiter
    await kontext.setOffline(true);
    await p.reload(); await p.waitForFunction(() => window.aufmassApp, null, { timeout: 8000 });
    await kontext.setOffline(false);
  });

  await test('Keine Fehler in der Konsole während aller Tests', async () => gleich(fehler, []));

  await browser.close(); server.close();
  const schlecht = ergebnisse.filter(e => !e[0]).length;
  console.log(`\n${ergebnisse.length - schlecht} von ${ergebnisse.length} Tests bestanden.`);
  process.exit(schlecht ? 1 : 0);
})();
