'use strict';
// Tests für die Erinnerungen ("Zu erledigen")
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Kasse } = require('../src/kasse');
const { testSignierer } = require('../src/signatur-test');
const { sichere } = require('../src/sicherung');
const { aufgaben, erledige } = require('../src/aufgaben');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'kasse-a-'));
const OEL = { bezeichnung: 'Bio Olivenöl 1 L', menge: 1, einzelpreisCent: 1900, satz: 10 };
function neueKasse() {
  const signer = testSignierer();
  const kasse = new Kasse({ ordner: tmp(), kassenId: 'T-1', aesSchluessel: Buffer.alloc(32, 7), signer });
  return { kasse, signer };
}
const ids = (l) => l.map((a) => a.id);
const D = (s) => new Date(s);

test('Vor dem Startbeleg: nichts zu erledigen', () => {
  const { kasse } = neueKasse();
  assert.deepStrictEqual(aufgaben(kasse), []);
});

test('Startbeleg prüfen: erst Erinnerung, nach 7 Tagen Pflicht, abhaken bleibt gespeichert', () => {
  const { kasse } = neueKasse();
  const s = kasse.erstelle('start', { zeit: D('2026-03-02T09:00:00Z') });
  let l = aufgaben(kasse, { jetzt: D('2026-03-03T09:00:00Z') });
  const a = l.find((x) => x.id === `pruefen-start-${s.nr}`);
  assert.strictEqual(a.stufe, 'erinnern');
  assert.strictEqual(a.beleg, s.nr);
  l = aufgaben(kasse, { jetzt: D('2026-03-10T09:00:00Z') });
  assert.strictEqual(l.find((x) => x.id === a.id).stufe, 'pflicht');
  assert.ok(erledige(kasse, a.id, { jetzt: D('2026-03-10T09:00:00Z') }));
  assert.ok(!ids(aufgaben(kasse, { jetzt: D('2026-03-10T09:00:00Z') })).includes(a.id));
  // Nicht bestätigbare oder unbekannte Aufgaben lassen sich nicht abhaken
  assert.ok(!erledige(kasse, 'sicherung', { jetzt: D('2026-03-10T09:00:00Z') }));
  assert.ok(!erledige(kasse, 'gibt-es-nicht'));
});

test('Sicherung: fehlt -> Erinnerung, über 90 Tage -> Pflicht, nach Sicherung weg', () => {
  const { kasse } = neueKasse();
  kasse.erstelle('start');
  assert.strictEqual(aufgaben(kasse).find((a) => a.id === 'sicherung').stufe, 'erinnern');
  sichere(kasse, tmp());
  assert.ok(!ids(aufgaben(kasse)).includes('sicherung'));
  const spaeter = new Date(Date.now() + 91 * 86400000);
  assert.strictEqual(aufgaben(kasse, { jetzt: spaeter }).find((a) => a.id === 'sicherung').stufe, 'pflicht');
});

test('Jahresbeleg: prüfen-Aufgabe mit Beleg', () => {
  const { kasse } = neueKasse();
  kasse.erstelle('start', { zeit: D('2025-12-01T09:00:00Z') });
  kasse.verkaufe([OEL], { zeit: D('2026-01-03T09:00:00Z') });
  const j = kasse.eintraege.find((e) => e.typ === 'jahr');
  const a = aufgaben(kasse, { jetzt: D('2026-01-03T10:00:00Z') }).find((x) => x.id === `pruefen-jahr-${j.nr}`);
  assert.ok(a && a.stufe === 'pflicht' && a.beleg === j.nr && /2025/.test(a.titel));
});

test('Ausfall: unter 48 h nur Hinweis, darüber Meldung von Beginn und Ende', () => {
  const { kasse, signer } = neueKasse();
  kasse.erstelle('start', { zeit: D('2026-04-01T08:00:00Z') });
  signer.setzeAusfall(true);
  const erster = kasse.verkaufe([OEL], { zeit: D('2026-04-02T08:00:00Z') });
  let l = aufgaben(kasse, { jetzt: D('2026-04-03T07:00:00Z') });
  assert.ok(ids(l).includes(`ausfall-laeuft-${erster.nr}`));
  assert.ok(!ids(l).includes(`ausfall-beginn-${erster.nr}`));
  l = aufgaben(kasse, { jetzt: D('2026-04-04T09:00:00Z') });
  assert.ok(ids(l).includes(`ausfall-beginn-${erster.nr}`));
  signer.setzeAusfall(false);
  kasse.verkaufe([OEL], { zeit: D('2026-04-05T08:00:00Z') });
  l = aufgaben(kasse, { jetzt: D('2026-04-05T09:00:00Z') });
  assert.ok(ids(l).includes(`ausfall-beginn-${erster.nr}`));
  assert.ok(ids(l).includes(`ausfall-ende-${erster.nr}`));
  assert.ok(!ids(l).includes(`ausfall-laeuft-${erster.nr}`));
  // Pflicht-Aufgaben stehen vorne
  assert.strictEqual(l[0].stufe, 'pflicht');
});

test('Kurzer Ausfall (unter 48 h) braucht nach dem Ende keine Meldung', () => {
  const { kasse, signer } = neueKasse();
  kasse.erstelle('start', { zeit: D('2026-04-01T08:00:00Z') });
  signer.setzeAusfall(true);
  kasse.verkaufe([OEL], { zeit: D('2026-04-02T08:00:00Z') });
  signer.setzeAusfall(false);
  kasse.verkaufe([OEL], { zeit: D('2026-04-02T12:00:00Z') });
  assert.ok(!aufgaben(kasse, { jetzt: D('2026-04-02T13:00:00Z') }).some((a) => a.id.startsWith('ausfall-')));
});
