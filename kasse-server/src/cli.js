'use strict';
// Bedienung am PC (Eingabeaufforderung). Nur TESTBETRIEB mit Software-Schlüssel.
//
//   node src/cli.js einrichten [KASSEN-ID]   Testkasse anlegen (AES-Schlüssel + Test-Schlüssel)
//   node src/cli.js status                   Zustand anzeigen
//   node src/cli.js start                    Startbeleg
//   node src/cli.js testverkauf              Beispielverkauf (Bio Olivenöl 1 L)
//   node src/cli.js storno NR                Beleg NR stornieren
//   node src/cli.js monat                    fällige Monats-/Jahresbelege nachholen
//   node src/cli.js export [VON] [BIS] [ZIEL] DEP-Export (Datum JJJJ-MM-TT) für Finanzamt/Finanzpolizei
//   node src/cli.js sicherung [ZIEL]         Sicherung auf USB-Stick (z. B. E:\)
//   node src/cli.js pruefen                  Prüfsummen und Signaturen des DEP kontrollieren
//   node src/cli.js geraete                  gekoppelte Geräte anzeigen
//   node src/cli.js geraet-entfernen NR      Gerät NR abmelden (z. B. Handy verloren) – wirkt sofort
//
// Belege erstellen (start, testverkauf, storno, monat) geht nur, wenn der Kassen-Server NICHT läuft.
//
// Es werden nie Schlüssel oder Passwörter angezeigt.

const fs = require('node:fs');
const path = require('node:path');
const E = require('./einstellungen');
const { Kasse } = require('./kasse');
const { testSignierer } = require('./signatur-test');
const { depExport } = require('./export');
const { sichere, sicherungsStand } = require('./sicherung');
const R = require('./rksv');

const BASIS = path.join(__dirname, '..');

function oeffne() {
  const e = E.lade(BASIS);
  if (!e) throw new Error('Noch nicht eingerichtet: zuerst "einrichten" ausführen');
  if (e.modus !== 'test') throw new Error('Nur Testmodus ist bisher gebaut');
  const ordner = E.datenOrdner(BASIS);
  const signer = testSignierer({ datei: path.join(ordner, 'test-schluessel.geheim.pem') });
  return { e, signer, kasse: new Kasse({ ordner, kassenId: e.kassenId, aesSchluessel: E.aesSchluessel(BASIS), zaehlerLaenge: e.zaehlerLaenge, signer }) };
}

function zeigeBeleg(b) {
  const qr = R.qrAusJws(b.jws).split('_');
  console.log(`Beleg ${b.nr} (${b.typ}) ${b.zeit}${b.ausgefallen ? '  ** Sicherheitseinrichtung ausgefallen **' : ''}`);
  console.log(`  Beträge 20 % / 10 % / 13 % / 0 % / besonders: ${qr.slice(5, 10).join(' / ')}`);
}

function geraeteDatei() {
  if (!E.lade(BASIS)) throw new Error('Noch nicht eingerichtet');
  return path.join(E.datenOrdner(BASIS), 'geraete.json');
}
function geraeteListe() { const p = geraeteDatei(); return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : []; }

const befehle = {
  geraete() {
    const l = geraeteListe();
    if (!l.length) { console.log('Keine Geräte gekoppelt.'); return; }
    l.forEach((g, i) => console.log(`${i + 1}. ${g.name}  (gekoppelt seit ${g.seit.slice(0, 10)})`));
  },
  'geraet-entfernen'([nr]) {
    const l = geraeteListe();
    const i = Number(nr) - 1;
    if (!Number.isInteger(i) || !l[i]) throw new Error('Nummer aus "geraete" angeben, z. B.: geraet-entfernen 2');
    const [weg] = l.splice(i, 1);
    // Das Gerät wird nur abgemeldet (Liste der Kopplungen), Belege bleiben unverändert.
    fs.writeFileSync(geraeteDatei(), JSON.stringify(l, null, 2), { mode: 0o600 });
    console.log(`Gerät "${weg.name}" abgemeldet. Es muss sich neu koppeln, um wieder zu kassieren.`);
  },
  einrichten([id = 'COLLINE-TEST-1']) {
    if (E.lade(BASIS)) throw new Error('Schon eingerichtet. Zum Neuanfang den Ordner kasse-daten umbenennen (nicht löschen).');
    if (!/^[A-Za-z0-9-]+$/.test(id)) throw new Error('Kassen-ID: nur Buchstaben, Ziffern und "-"');
    E.speichere(BASIS, { ...E.STANDARD, kassenId: id });
    E.aesSchluessel(BASIS, { erzeugen: true });
    oeffne();
    console.log(`Testkasse "${id}" eingerichtet (Ordner kasse-daten). AES- und Test-Schlüssel wurden erzeugt und NICHT angezeigt.`);
    console.log('ACHTUNG: Testmodus – Belege sind für das Finanzamt nicht gültig.');
  },
  status() {
    const { kasse } = oeffne();
    console.log(JSON.stringify({ ...kasse.status(), sicherung: sicherungsStand(kasse.ordner), modus: 'TEST' }, null, 2));
  },
  start() { zeigeBeleg(oeffne().kasse.erstelle('start')); },
  testverkauf() {
    const { kasse } = oeffne();
    const b = kasse.verkaufe([{ bezeichnung: 'Bio Olivenöl 1 L', menge: 1, einzelpreisCent: 1900, satz: 10 }], { zahlungsart: 'bar', uebergabe: 'papier' });
    zeigeBeleg(b);
  },
  storno([nr]) { zeigeBeleg(oeffne().kasse.storniere(nr)); },
  monat() {
    const l = oeffne().kasse.nullbelegePruefen();
    if (!l.length) console.log('Kein Monats-/Jahresbeleg fällig.');
    l.forEach(zeigeBeleg);
  },
  export([von, bis, ziel = '.']) {
    const { kasse } = oeffne();
    const datei = path.join(ziel, `DEP-Export-${kasse.kassenId}-${von || 'anfang'}-bis-${bis || 'heute'}.json`);
    fs.writeFileSync(datei, JSON.stringify(depExport(kasse.eintraege, { von, bis }), null, 2), { flag: 'wx' });
    console.log(`DEP-Export geschrieben: ${path.resolve(datei)}`);
  },
  sicherung([ziel]) {
    const { e, kasse } = oeffne();
    const info = sichere(kasse, ziel || e.sicherungsZiel);
    console.log(`Gesichert: ${info.belege} Belege nach ${info.ziel}`);
  },
  pruefen() {
    const { kasse, signer } = oeffne(); // Laden prüft bereits alle Prüfsummen
    let ok = 0; let ohne = 0; let falsch = 0;
    for (const b of kasse.eintraege) {
      if (b.ausgefallen) { ohne++; continue; }
      if (b.schluesselId === signer.schluesselId && R.pruefeSignatur(b.jws, signer.publicKeyPem)) ok++; else falsch++;
    }
    console.log(`Prüfsummen OK. Signaturen: ${ok} gültig, ${ohne} ohne (Ausfall), ${falsch} ungültig.`);
    if (falsch) process.exitCode = 1;
  },
};

function main() {
  const [cmd, ...args] = process.argv.slice(2);
  if (!befehle[cmd]) {
    console.log('Befehle: ' + Object.keys(befehle).join(', '));
    process.exitCode = cmd ? 1 : 0;
    return;
  }
  try { befehle[cmd](args); } catch (err) { console.error(`FEHLER: ${err.message}`); process.exitCode = 1; }
}

main();
