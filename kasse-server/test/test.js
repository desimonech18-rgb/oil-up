'use strict';
// Schnelltests ohne Internet: node --test test/
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const R = require('../src/rksv');
const { Kasse } = require('../src/kasse');
const { testSignierer } = require('../src/signatur-test');
const { depExport } = require('../src/export');
const { sichere, sicherungsStand } = require('../src/sicherung');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'kasse-t-'));
const OEL = { bezeichnung: 'Bio Olivenöl 1 L', menge: 2, einzelpreisCent: 1900, satz: 10 };
function neueKasse(ordner = tmp(), signer = testSignierer()) {
  return { ordner, signer, kasse: new Kasse({ ordner, kassenId: 'T-1', aesSchluessel: Buffer.alloc(32, 7), signer }) };
}

test('Betragsformat ohne Tausenderpunkt', () => {
  assert.strictEqual(R.betrag(0), '0,00');
  assert.strictEqual(R.betrag(5), '0,05');
  assert.strictEqual(R.betrag(123456), '1234,56');
  assert.strictEqual(R.betrag(-250), '-2,50');
  assert.throws(() => R.betrag(1.5));
});

test('Steuersätze: 4,9 % und 19 % in "besonders"', () => {
  assert.strictEqual(R.spalteFuerSatz(4.9), 'besonders');
  assert.strictEqual(R.spalteFuerSatz(10), 'ermaessigt1');
  assert.strictEqual(R.spalteFuerSatz(20), 'normal');
  assert.throws(() => R.spalteFuerSatz(7));
});

test('Umsatzzähler ver- und entschlüsseln (auch negativ)', () => {
  const k = crypto.randomBytes(32);
  for (const v of [0, 1, 133390, -5000, 2 ** 40]) {
    const enc = R.verschluesselterZaehler('T-1', '7', v, k, 8);
    assert.strictEqual(R.entschluesselterZaehler('T-1', '7', enc, k), v);
  }
});

test('Ortszeit Wien', () => {
  assert.strictEqual(R.zeitstempel(new Date('2026-07-01T10:00:00Z')), '2026-07-01T12:00:00');
  assert.strictEqual(R.zeitstempel(new Date('2026-01-01T10:00:00Z')), '2026-01-01T11:00:00');
});

test('Ablauf: Start, Verkauf, Storno; Signaturen gültig', () => {
  const { kasse, signer } = neueKasse();
  assert.throws(() => kasse.verkaufe([OEL]), /Startbeleg/);
  kasse.erstelle('start');
  assert.throws(() => kasse.erstelle('start'), /bereits/);
  const b = kasse.verkaufe([OEL]);
  assert.strictEqual(kasse.status().umsatzzaehler, '38,00');
  const s = kasse.storniere(b.nr);
  assert.deepStrictEqual(s.betraege.ermaessigt1, -3800);
  assert.strictEqual(kasse.status().umsatzzaehler, '0,00');
  assert.throws(() => kasse.storniere(b.nr), /bereits storniert/);
  assert.throws(() => kasse.storniere(s.nr), /kann nicht/);
  for (const e of kasse.eintraege) assert.ok(R.pruefeSignatur(e.jws, signer.publicKeyPem));
  assert.ok(R.qrAusJws(s.jws).includes('_U1RP_')); // "STO"
});

test('Belegnummern lückenlos, Zustand nach Neustart gleich', () => {
  const { kasse, ordner, signer } = neueKasse();
  kasse.erstelle('start'); kasse.verkaufe([OEL]); kasse.verkaufe([OEL], { training: true });
  const k2 = new Kasse({ ordner, kassenId: 'T-1', aesSchluessel: Buffer.alloc(32, 7), signer });
  assert.deepStrictEqual(k2.status(), kasse.status());
  assert.deepStrictEqual(k2.eintraege.map((e) => e.nr), ['1', '2', '3']);
  assert.strictEqual(k2.status().umsatzzaehler, '38,00'); // Training zählt nicht
});

test('Verändertes DEP wird beim Start erkannt', () => {
  const { kasse, ordner, signer } = neueKasse();
  kasse.erstelle('start'); kasse.verkaufe([OEL]);
  const p = path.join(ordner, 'dep.jsonl');
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace('3800', '3000'));
  assert.throws(() => new Kasse({ ordner, kassenId: 'T-1', aesSchluessel: Buffer.alloc(32, 7), signer }), /verändert/);
});

test('Abgebrochene letzte Zeile wird erkannt', () => {
  const { kasse, ordner, signer } = neueKasse();
  kasse.erstelle('start');
  fs.appendFileSync(path.join(ordner, 'dep.jsonl'), '{"nr":"2"');
  assert.throws(() => new Kasse({ ordner, kassenId: 'T-1', aesSchluessel: Buffer.alloc(32, 7), signer }), /mitten in einer Zeile/);
});

test('Ausfall: Beleg mit Hinweis, danach Sammelbeleg; Startbeleg nie ohne Signatur', () => {
  const { kasse, signer } = neueKasse();
  signer.setzeAusfall(true);
  assert.throws(() => kasse.erstelle('start'), /signiert/);
  signer.setzeAusfall(false);
  kasse.erstelle('start');
  signer.setzeAusfall(true);
  const a = kasse.verkaufe([OEL]);
  assert.ok(a.ausgefallen && R.istAusgefallen(a.jws));
  assert.ok(kasse.status().ausfallOffen);
  const b = kasse.verkaufe([OEL]); // weiterhin Ausfall
  assert.ok(b.ausgefallen);
  signer.setzeAusfall(false);
  kasse.verkaufe([OEL]);
  const typen = kasse.eintraege.map((e) => e.typ);
  assert.deepStrictEqual(typen, ['start', 'standard', 'standard', 'sammel', 'standard']);
  assert.ok(!kasse.status().ausfallOffen);
});

test('Monats- und Jahresbelege werden nachgeholt', () => {
  const { kasse } = neueKasse();
  kasse.erstelle('start', { zeit: new Date('2025-10-15T10:00:00Z') });
  kasse.verkaufe([OEL], { zeit: new Date('2026-01-05T10:00:00Z') });
  const n = kasse.eintraege.filter((e) => e.typ === 'monat' || e.typ === 'jahr').map((e) => `${e.typ}:${e.fuerMonat}`);
  assert.deepStrictEqual(n, ['monat:2025-10', 'monat:2025-11', 'jahr:2025-12']);
  assert.deepStrictEqual(kasse.nullbelegePruefen(new Date('2026-01-20T10:00:00Z')), []);
});

test('Jahresbeleg bei Ausfall blockiert den Verkauf nicht und wird nachgeholt', () => {
  const { kasse, signer } = neueKasse();
  kasse.erstelle('start', { zeit: new Date('2025-12-15T10:00:00Z') });
  signer.setzeAusfall(true);
  const a = kasse.verkaufe([OEL], { zeit: new Date('2026-01-05T10:00:00Z') });
  assert.ok(a.ausgefallen);
  assert.ok(!kasse.eintraege.some((e) => e.typ === 'jahr'));
  signer.setzeAusfall(false);
  kasse.verkaufe([OEL], { zeit: new Date('2026-01-06T10:00:00Z') });
  assert.ok(kasse.eintraege.some((e) => e.typ === 'jahr' && e.fuerMonat === '2025-12' && !e.ausgefallen));
});

test('Schlussbeleg: danach keine Belege mehr', () => {
  const { kasse } = neueKasse();
  kasse.erstelle('start'); kasse.schliessen();
  assert.throws(() => kasse.verkaufe([OEL]), /außer Betrieb/);
});

test('DEP-Export: Zeitraum und neue Gruppe bei Schlüsselwechsel', () => {
  const s1 = testSignierer({ schluesselId: 'U:ATU0-K1' });
  const s2 = testSignierer({ schluesselId: 'U:ATU0-K2' });
  const { kasse } = neueKasse(tmp(), s1);
  kasse.erstelle('start', { zeit: new Date('2026-03-01T10:00:00Z') });
  kasse.verkaufe([OEL], { zeit: new Date('2026-03-02T10:00:00Z') });
  kasse.signer = s2;
  kasse.verkaufe([OEL], { zeit: new Date('2026-03-03T10:00:00Z') });
  const alle = depExport(kasse.eintraege);
  assert.strictEqual(alle['Belege-Gruppe'].length, 2);
  const teil = depExport(kasse.eintraege, { von: '2026-03-02', bis: '2026-03-02' });
  assert.strictEqual(teil['Belege-Gruppe'][0]['Belege-kompakt'].length, 1);
});

test('Sicherung: schreibgeschützte Dateien, Prüfsummen, nichts überschrieben', () => {
  const { kasse } = neueKasse();
  kasse.erstelle('start');
  assert.strictEqual(sicherungsStand(kasse.ordner).stufe, 'keine');
  const usb = tmp();
  const info = sichere(kasse, usb, { jetzt: new Date('2026-03-01T10:00:00Z') });
  for (const d of info.dateien) {
    const st = fs.statSync(path.join(info.ziel, d));
    assert.strictEqual(st.mode & 0o222, 0, 'muss schreibgeschützt sein');
  }
  assert.throws(() => sichere(kasse, usb, { jetzt: new Date('2026-03-01T10:00:00Z') }), /existiert schon/);
  assert.throws(() => sichere(kasse, path.join(usb, 'gibt-es-nicht')), /nicht erreichbar/);
  assert.strictEqual(sicherungsStand(kasse.ordner, new Date('2026-03-03T10:00:00Z')).stufe, 'ok');
  assert.strictEqual(sicherungsStand(kasse.ordner, new Date('2026-06-15T10:00:00Z')).stufe, 'pflicht-ueberschritten');
});

test('Prüfer-Punkt: zweites Programm auf demselben DEP wird abgelehnt', () => {
  const { ordner, kasse } = neueKasse();
  kasse.erstelle('start');
  const { spawnSync } = require('node:child_process');
  const skript = `const {Kasse}=require(${JSON.stringify(path.join(__dirname, '../src/kasse'))});const {testSignierer}=require(${JSON.stringify(path.join(__dirname, '../src/signatur-test'))});
try{new Kasse({ordner:${JSON.stringify(ordner)},kassenId:'T-1',aesSchluessel:Buffer.alloc(32,7),signer:testSignierer()});console.log('OFFEN')}catch(e){console.log('GESPERRT '+e.message)}`;
  const r = spawnSync(process.execPath, ['-e', skript], { encoding: 'utf8' });
  assert.match(r.stdout, /GESPERRT .*anderen Fenster/);
  // Sperre eines beendeten Programms wird übernommen
  fs.writeFileSync(path.join(ordner, 'kasse.lock'), '999999');
  const r2 = spawnSync(process.execPath, ['-e', skript], { encoding: 'utf8' });
  assert.match(r2.stdout, /OFFEN/);
});

test('Prüfer-Punkt: Warnung "Jahresbeleg offen" verschwindet nach dem Nachholen', () => {
  const { kasse, signer } = neueKasse();
  kasse.erstelle('start', { zeit: new Date('2025-12-15T10:00:00Z') });
  signer.setzeAusfall(true);
  kasse.verkaufe([OEL], { zeit: new Date('2026-01-05T10:00:00Z') });
  assert.strictEqual(kasse.jahresbelegOffen, '2025-12');
  signer.setzeAusfall(false);
  kasse.verkaufe([OEL], { zeit: new Date('2026-01-06T10:00:00Z') });
  assert.strictEqual(kasse.jahresbelegOffen, null);
});
