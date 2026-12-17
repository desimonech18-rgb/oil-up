'use strict';
// Prüfung gegen die OFFIZIELLEN BMF-Testfälle und das BMF-Prüftool.
// Quelle: github.com/BMF-RKSV-Technik/at-registrierkassen-mustercode (Apache-2.0)
//
// 1. Lädt (falls noch nicht da) Testfälle, Beispielausgabe und Prüftool nach .bmf-cache/
// 2. Spielt alle 8 BMF-Testszenarien durch UNSERE Kasse
// 3. Vergleicht die verschlüsselten Umsatzzähler Zeichen für Zeichen mit der BMF-Beispielausgabe
// 4. Lässt das BMF-Prüftool (Java) den DEP-Export prüfen
//
// Aufruf: node test/bmf-pruefung.js   (braucht Internet beim ersten Mal und Java)

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const { Kasse } = require('../src/kasse');
const { testSignierer } = require('../src/signatur-test');
const { depExport, pruefMaterial } = require('../src/export');

const CACHE = path.join(__dirname, '..', '.bmf-cache');
const BASIS = 'https://github.com/BMF-RKSV-Technik/at-registrierkassen-mustercode/releases/download';
const PAKETE = {
  testfaelle: `${BASIS}/V1.0.0/regkassen-test-cases-1.0.0.zip`,
  beispiel: `${BASIS}/V1.0.0/example-output-1.0.0.zip`,
  pruefTool: `${BASIS}/V1.1.1/regkassen-verification-1.1.1.zip`,
};

function holen() {
  fs.mkdirSync(CACHE, { recursive: true });
  for (const [name, url] of Object.entries(PAKETE)) {
    const ziel = path.join(CACHE, name);
    if (fs.existsSync(ziel)) continue;
    const zip = path.join(CACHE, `${name}.zip`);
    console.log(`Lade ${url} ...`);
    execFileSync('curl', ['-sSfL', '-o', zip, url], { stdio: 'inherit' });
    fs.mkdirSync(ziel);
    execFileSync('unzip', ['-q', zip, '-d', ziel], { stdio: 'inherit' });
  }
}

function finde(ordner, test) {
  for (const n of fs.readdirSync(ordner, { withFileTypes: true })) {
    const p = path.join(ordner, n.name);
    if (n.isDirectory()) { const r = finde(p, test); if (r) return r; } else if (test(p)) return p;
  }
  return null;
}

const TYP = { START_BELEG: 'start', STANDARD_BELEG: 'standard', STORNO_BELEG: 'storno', TRAINING_BELEG: 'training', NULL_BELEG: 'null' };
const cent = (x) => Math.round(x * 100);

function szenario(datei, beispielQr) {
  const t = JSON.parse(fs.readFileSync(datei, 'utf8'));
  // Länge des Umsatzzählers aus der BMF-Beispielausgabe ablesen
  const zaehlerBsp = beispielQr[0].split('_')[10];
  const laenge = Buffer.from(zaehlerBsp, 'base64').length;
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'kasse-bmf-'));
  const signierer = [];
  for (let i = 0; i < t.numberOfSignatureDevices; i++) {
    signierer.push(testSignierer({ schluesselId: `${t.companyID}-K${i}`, suite: 'R1-AT0' }));
  }
  const kasse = new Kasse({
    ordner, kassenId: t.cashBoxId, aesSchluessel: Buffer.from(t.base64AesKey, 'base64'),
    zaehlerLaenge: laenge, signer: signierer[0],
  });
  for (const i of t.cashBoxInstructionList) {
    const r = i.simplifiedReceipt || {};
    kasse.erstelle(TYP[i.typeOfReceipt], {
      belegNr: i.receiptIdentifier, zeit: i.dateToUse,
      signer: signierer[i.usedSignatureDevice],
      ausgefallen: i.signatureDeviceDamaged, testErlaubeAusfall: true,
      betraege: {
        normal: cent(r.taxSetNormal || 0), ermaessigt1: cent(r.taxSetErmaessigt1 || 0),
        ermaessigt2: cent(r.taxSetErmaessigt2 || 0), null: cent(r.taxSetNull || 0),
        besonders: cent(r.taxSetBesonders || 0),
      },
    });
  }
  // Vergleich der deterministischen Felder mit der BMF-Beispielausgabe
  const unsere = kasse.eintraege.map((e) => require('../src/rksv').qrAusJws(e.jws));
  let abweichungen = 0;
  unsere.forEach((q, n) => {
    const a = q.split('_'); const b = beispielQr[n].split('_');
    // Felder 1–10 (Suite-Kennung, Kasse, Nr, Zeit, Beträge, Umsatzzähler) müssen gleich sein
    for (let f = 2; f <= 10; f++) if (a[f] !== b[f]) { abweichungen++; if (abweichungen < 5) console.log(`  Abweichung Beleg ${n} Feld ${f}: ${a[f]} ≠ ${b[f]}`); }
  });
  if (unsere[0].split('_')[12] !== beispielQr[0].split('_')[12]) { abweichungen++; console.log('  Abweichung: Verkettung Startbeleg'); }
  fs.writeFileSync(path.join(ordner, 'dep-export.json'), JSON.stringify(depExport(kasse.eintraege)));
  fs.writeFileSync(path.join(ordner, 'pruefmaterial.json'), JSON.stringify(pruefMaterial(t.base64AesKey, signierer)));
  return { ordner, abweichungen, belege: unsere.length };
}

function pruefTool(jar, ordner) {
  const out = execFileSync('java', ['-jar', jar, '-f', '-i', path.join(ordner, 'dep-export.json'),
    '-c', path.join(ordner, 'pruefmaterial.json'), '-o', path.join(ordner, 'ergebnis')],
  { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const fails = (out.match(/: FAIL/g) || []).length;
  const depOk = /RKSV-DEP-EXPORT-validation # \d+: PASS/.test(out) && !/RKSV-DEP-EXPORT-validation # \d+: FAIL/.test(out);
  return { ok: !fails && depOk, fails, out };
}

// Realistischer Ablauf wie bei Colline: Start, Verkäufe (auch > 1.000 €, 4,9 %, 10 %, 20 %),
// Storno, Training, Monatswechsel, Ausfall mit Sammelbeleg, Jahresbeleg, Schlussbeleg.
function collineAblauf(jar) {
  const crypto = require('node:crypto');
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'kasse-colline-'));
  const aes = crypto.randomBytes(32);
  const sig = testSignierer({ schluesselId: 'U:ATU00000000-TEST1' });
  const k = new Kasse({ ordner, kassenId: 'COLLINE-TEST-1', aesSchluessel: aes, signer: sig });
  const z = (s) => new Date(s);
  const pos = [
    { bezeichnung: 'Bio Olivenöl 5 L', menge: 14, einzelpreisCent: 9300, satz: 10 },
    { bezeichnung: 'Äpfel (Test 4,9 %)', menge: 2, einzelpreisCent: 350, satz: 4.9 },
    { bezeichnung: 'Geschenk (Test 20 %)', menge: 1, einzelpreisCent: 2490, satz: 20 },
  ];
  k.erstelle('start', { zeit: z('2025-11-20T09:00:00+01:00') });
  const b1 = k.verkaufe(pos, { zeit: z('2025-11-20T10:00:00+01:00'), zahlungsart: 'bar', uebergabe: 'papier' });
  k.verkaufe([pos[0]], { zeit: z('2025-11-21T10:00:00+01:00'), training: true });
  k.storniere(b1.nr, { zeit: z('2025-11-21T11:00:00+01:00') });
  k.verkaufe([pos[2]], { zeit: z('2025-12-02T10:00:00+01:00') });   // erzeugt Monatsbeleg November
  sig.setzeAusfall(true);
  const a = k.verkaufe([pos[0]], { zeit: z('2025-12-05T10:00:00+01:00') });
  if (!a.ausgefallen) throw new Error('Ausfall nicht erkannt');
  sig.setzeAusfall(false);
  k.verkaufe([pos[1]], { zeit: z('2025-12-06T10:00:00+01:00') });   // erzeugt Sammelbeleg
  k.verkaufe([pos[0]], { zeit: z('2026-01-03T10:00:00+01:00') });   // erzeugt Jahresbeleg Dezember
  k.schliessen({ zeit: z('2026-01-31T18:00:00+01:00') });
  const typen = k.eintraege.map((e) => e.typ).join(',');
  const erwartet = 'start,standard,training,storno,monat,standard,standard,sammel,standard,jahr,standard,schluss';
  if (typen !== erwartet) throw new Error(`Belegfolge falsch: ${typen}`);
  fs.writeFileSync(path.join(ordner, 'dep-export.json'), JSON.stringify(depExport(k.eintraege)));
  fs.writeFileSync(path.join(ordner, 'pruefmaterial.json'), JSON.stringify(pruefMaterial(aes.toString('base64'), [sig])));
  const r = pruefTool(jar, ordner);
  // Gegenprobe: ein verfälschter Betrag MUSS vom Prüftool erkannt werden
  const exp = depExport(k.eintraege);
  const jws = exp['Belege-Gruppe'][0]['Belege-kompakt'][1].split('.');
  const p = Buffer.from(jws[1], 'base64url').toString('utf8').replace('_1302,00_', '_1202,00_');
  exp['Belege-Gruppe'][0]['Belege-kompakt'][1] = [jws[0], Buffer.from(p).toString('base64url'), jws[2]].join('.');
  const ord2 = fs.mkdtempSync(path.join(os.tmpdir(), 'kasse-manip-'));
  fs.writeFileSync(path.join(ord2, 'dep-export.json'), JSON.stringify(exp));
  fs.copyFileSync(path.join(ordner, 'pruefmaterial.json'), path.join(ord2, 'pruefmaterial.json'));
  if (p === Buffer.from(jws[1], 'base64url').toString('utf8')) throw new Error('Gegenprobe hat nichts verändert');
  const m = pruefTool(jar, ord2);
  const beispiel = require('../src/rksv').qrAusJws(k.eintraege[1].jws);
  console.log(`Colline-Ablauf: ${k.eintraege.length} Belege (${typen})`);
  console.log(`  Beispiel-QR-Inhalt Beleg 2: ${beispiel.split('_').slice(0, 10).join('_')}_…`);
  console.log(`  BMF-Prüftool echter Ablauf: ${r.ok ? 'PASS' : 'FAIL'}${r.ok ? '' : ` (${ordner})`}`);
  console.log(`  BMF-Prüftool verfälschter Beleg: ${m.ok ? 'NICHT erkannt (schlecht!)' : `erkannt (${m.fails} FAIL) – gut`}`);
  if (!r.ok) fs.writeFileSync(path.join(ordner, 'tool-ausgabe.txt'), r.out);
  return r.ok && !m.ok ? 0 : 1;
}

function main() {
  holen();
  const jar = finde(path.join(CACHE, 'pruefTool'), (p) => /verification-depformat.*\.jar$/.test(p));
  const faelle = fs.readdirSync(finde(path.join(CACHE, 'testfaelle'), (p) => p.endsWith('_1.json')).replace(/[^/\\]+$/, ''))
    .filter((n) => n.endsWith('.json')).sort();
  const tfOrdner = path.dirname(finde(path.join(CACHE, 'testfaelle'), (p) => p.endsWith('_1.json')));
  let fehler = 0;
  for (const f of faelle) {
    const name = f.replace('.json', '');
    const bspDatei = finde(path.join(CACHE, 'beispiel'), (p) => p.includes('closed system') && p.includes(`${name}${path.sep}`) && p.endsWith('qr-code-rep.json'));
    const bsp = JSON.parse(fs.readFileSync(bspDatei, 'utf8'));
    const r = szenario(path.join(tfOrdner, f), bsp);
    let tool = 'nicht geprüft (kein Java)';
    try {
      const out = execFileSync('java', ['-jar', jar, '-f', '-i', path.join(r.ordner, 'dep-export.json'),
        '-c', path.join(r.ordner, 'pruefmaterial.json'), '-o', path.join(r.ordner, 'ergebnis')],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
      const fails = (out.match(/: FAIL/g) || []).length;
      const passes = (out.match(/: PASS/g) || []).length;
      const depOk = /RKSV-DEP-EXPORT-validation # \d+: PASS/.test(out) && !/RKSV-DEP-EXPORT-validation # \d+: FAIL/.test(out);
      tool = `${passes} PASS, ${fails} FAIL, DEP-Prüfung ${depOk ? 'PASS' : 'FAIL'}`;
      if (fails || !depOk) { fehler++; fs.writeFileSync(path.join(r.ordner, 'tool-ausgabe.txt'), out); tool += ` (Details: ${r.ordner})`; }
    } catch (e) {
      if (e.code === 'ENOENT') tool = 'nicht geprüft (kein Java installiert)';
      else { fehler++; tool = `Prüftool-Fehler: ${e.message.split('\n')[0]}`; }
    }
    if (r.abweichungen) fehler++;
    console.log(`${name}: ${r.belege} Belege, Abweichungen zur BMF-Beispielausgabe: ${r.abweichungen}, BMF-Prüftool: ${tool}`);
  }
  try { fehler += collineAblauf(jar); } catch (e) { fehler++; console.log(`Colline-Ablauf: FEHLER ${e.message}`); }
  console.log(fehler ? `\nERGEBNIS: ROT (${fehler} Problem(e))` : '\nERGEBNIS: GRÜN – alle BMF-Testszenarien bestanden');
  process.exit(fehler ? 1 : 0);
}

main();
