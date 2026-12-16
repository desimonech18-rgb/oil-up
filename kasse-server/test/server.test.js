'use strict';
// Tests für den Kassen-Server (ohne Internet): node --test test/
const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { KassenServer, ladeSteuersaetze } = require('../src/server');
const { Kasse } = require('../src/kasse');
const { testSignierer } = require('../src/signatur-test');
const E = require('../src/einstellungen');

const BASIS = path.join(__dirname, '..');
const REPO = path.join(BASIS, '..');

async function starte(steuer = ladeSteuersaetze(BASIS), modus = 'test') {
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'kasse-srv-'));
  const signer = testSignierer();
  const kasse = new Kasse({ ordner, kassenId: 'SRV-1', aesSchluessel: Buffer.alloc(32, 3), signer });
  const s = new KassenServer({ basis: BASIS, repo: REPO, kasse, signer, einstellungen: { ...E.STANDARD, kassenId: 'SRV-1', modus }, steuersaetze: steuer });
  const srv = http.createServer(s.handler());
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const basis = `http://127.0.0.1:${srv.address().port}`;
  let token = null;
  const req = async (methode, pfad, body, mitToken = true) => {
    const res = await fetch(basis + pfad, { method: methode, headers: { 'Content-Type': 'application/json', ...(mitToken && token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const text = await res.text();
    let daten; try { daten = JSON.parse(text); } catch { daten = text; }
    return { status: res.status, daten, typ: res.headers.get('content-type') };
  };
  const koppeln = async () => { const r = await req('POST', '/api/koppeln', { code: s.code, name: 'Test' }); token = r.daten.token; return r; };
  return { s, srv, req, koppeln, kasse, ende: () => srv.close() };
}

test('Ohne Kopplung kein Zugriff; falscher Code abgelehnt; Code nur einmal gültig', async () => {
  const t = await starte();
  try {
    assert.strictEqual((await t.req('GET', '/api/status')).status, 401);
    assert.strictEqual((await t.req('POST', '/api/koppeln', { code: '000000x' })).status, 400);
    const alterCode = t.s.code;
    const k = await t.koppeln();
    assert.ok(k.daten.token && k.daten.token.length > 30);
    assert.notStrictEqual(t.s.code, alterCode);
    assert.strictEqual((await t.req('POST', '/api/koppeln', { code: alterCode }, false)).status, 400);
    assert.strictEqual((await t.req('GET', '/api/status')).status, 200);
    // Gespeichert wird nur der Hash, nicht der Schlüssel
    assert.ok(!fs.readFileSync(path.join(t.kasse.ordner, 'geraete.json'), 'utf8').includes(k.daten.token));
  } finally { t.ende(); }
});

test('Zu viele falsche Codes: neuer Code', async () => {
  const t = await starte();
  try {
    const c = t.s.code;
    for (let i = 0; i < 6; i++) await t.req('POST', '/api/koppeln', { code: 'falsch!' });
    assert.notStrictEqual(t.s.code, c);
  } finally { t.ende(); }
});

test('Verkauf: Preise vom PC, Rabatt je Steuersatz, kein Doppelbeleg', async () => {
  const t = await starte();
  try {
    await t.koppeln();
    assert.strictEqual((await t.req('POST', '/api/verkauf', { warenkorb: [{ id: 'OEL-NATUR-1000', menge: 1 }] })).status, 400); // vor Startbeleg
    await t.req('POST', '/api/start');
    const body = { vorgang: 'v-1', warenkorb: [{ id: 'OEL-NATUR-1000', menge: 2, preis: 0.01 }], rabattProzent: 10, zahlungsart: 'bar', uebergabe: 'papier' };
    const a = await t.req('POST', '/api/verkauf', body);
    assert.strictEqual(a.status, 200);
    assert.strictEqual(a.daten.summeCent, 3800 - 380);           // 2 × 19,00 − 10 %
    assert.ok(a.daten.qr.startsWith('_R1-AT0_SRV-1_2_'));
    const b = await t.req('POST', '/api/verkauf', body);         // gleiche Übermittlung nochmal
    assert.strictEqual(b.daten.nr, a.daten.nr);
    assert.ok(b.daten.wiederholt);
    assert.strictEqual(t.kasse.eintraege.length, 2);
    assert.strictEqual((await t.req('POST', '/api/verkauf', { warenkorb: [{ id: 'GIBTS-NICHT', menge: 1 }] })).status, 400);
    assert.strictEqual((await t.req('POST', '/api/verkauf', { warenkorb: [{ id: 'OEL-NATUR-1000', menge: -1 }] })).status, 400);
    assert.strictEqual((await t.req('POST', '/api/verkauf', { warenkorb: [{ id: 'OEL-NATUR-1000', menge: 1 }], rabattProzent: 50 })).status, 400);
  } finally { t.ende(); }
});

test('Storno, Belegliste, Übergabe-Vermerk, Export', async () => {
  const t = await starte();
  try {
    await t.koppeln();
    await t.req('POST', '/api/start');
    const a = await t.req('POST', '/api/verkauf', { warenkorb: [{ id: 'BALS-WEISS-500', menge: 1 }] });
    const s = await t.req('POST', '/api/storno', { nr: a.daten.nr, vorgang: 's-1' });
    assert.strictEqual(s.daten.typ, 'storno');
    assert.strictEqual(s.daten.summeCent, -1700);
    assert.strictEqual((await t.req('POST', '/api/storno', { nr: a.daten.nr, vorgang: 's-2' })).status, 400);
    const l = await t.req('GET', '/api/belege');
    assert.strictEqual(l.daten.belege.length, 3);
    assert.ok(l.daten.belege.find((b) => b.nr === a.daten.nr).storniert);
    assert.strictEqual((await t.req('POST', `/api/beleg/${a.daten.nr}/uebergabe`, { art: 'geteilt' })).status, 200);
    const exp = await t.req('GET', '/api/export');
    assert.strictEqual(exp.daten['Belege-Gruppe'][0]['Belege-kompakt'].length, 3);
  } finally { t.ende(); }
});

test('Echtbetrieb verweigert Verkauf mit unbestätigten Steuersätzen', async () => {
  const t = await starte(ladeSteuersaetze(BASIS), 'karte');
  try {
    await t.koppeln();
    await t.req('POST', '/api/start');
    const r = await t.req('POST', '/api/verkauf', { warenkorb: [{ id: 'OEL-NATUR-1000', menge: 1 }] });
    assert.strictEqual(r.status, 400);
    assert.match(r.daten.fehler, /Steuerberatung/);
  } finally { t.ende(); }
});

test('Dateien: App und geteilte Bilder ja, sonst nichts (kein Zugriff auf Daten/Schlüssel)', async () => {
  const t = await starte();
  try {
    assert.match((await t.req('GET', '/')).daten, /Registrierkasse/);
    assert.strictEqual((await t.req('GET', '/style.css')).status, 200);
    assert.strictEqual((await t.req('GET', '/img/logo-baum.png')).status, 200);
    for (const p of ['/app.js', '/index.html/../../src/server.js', '/..%2fsrc%2fserver.js', '/kasse-daten/aes-schluessel.geheim', '/%2e%2e/package.json', '/sw.js/../../../package.json']) {
      const r = await t.req('GET', p);
      assert.ok(r.status === 404 || !String(r.daten).includes('KassenServer'), `${p} darf nicht ausgeliefert werden`);
    }
    // app.js der Lieferschein-App wird NICHT ausgeliefert (eigene App)
    assert.strictEqual((await t.req('GET', '/app.js')).status, 404);
  } finally { t.ende(); }
});

test('Prüfer-Punkt: kaputte Adresse beendet den Server nicht', async () => {
  const t = await starte();
  try {
    for (const p of ['/%E0%A4%A', '/api/%ZZ']) assert.strictEqual((await t.req('GET', p)).status, 400);
    assert.strictEqual((await t.req('GET', '/api/status')).status, 401); // läuft weiter
  } finally { t.ende(); }
});

test('Prüfer-Punkt: Kopplung nur nach Freigabe, nach 10 Fehlversuchen gesperrt', async () => {
  const t = await starte();
  try {
    await t.koppeln();
    assert.strictEqual(t.s.code, null); // nach erfolgreicher Kopplung geschlossen
    assert.match((await t.req('POST', '/api/koppeln', { code: '123456' }, false)).daten.fehler, /nicht offen/);
    t.s.neuerCode(); // = Enter am PC
    for (let i = 0; i < 10; i++) await t.req('POST', '/api/koppeln', { code: 'falsch!' }, false);
    assert.strictEqual(t.s.code, null);
    assert.match((await t.req('POST', '/api/koppeln', { code: '000000' }, false)).daten.fehler, /nicht offen/);
  } finally { t.ende(); }
});

test('Prüfer-Punkt: lange Vorgang-ID bucht bei Wiederholung nicht doppelt', async () => {
  const t = await starte();
  try {
    await t.koppeln();
    await t.req('POST', '/api/start');
    const p = t.s.produkte()[0];
    const body = { vorgang: 'x'.repeat(100), warenkorb: [{ id: p.id, menge: 1 }] };
    const a = await t.req('POST', '/api/verkauf', body);
    const b = await t.req('POST', '/api/verkauf', body);
    assert.strictEqual(a.daten.nr, b.daten.nr);
    assert.ok(b.daten.wiederholt);
  } finally { t.ende(); }
});
