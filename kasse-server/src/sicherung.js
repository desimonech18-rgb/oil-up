'use strict';
// Sicherung des DEP auf ein externes Medium (USB-Stick / externe Festplatte).
// Pflicht laut RKSV: mindestens vierteljährlich, unveränderbar.
// Hier: jede Sicherung ist eine neue, schreibgeschützte Datei mit Prüfsumme.
// Alte Sicherungen werden nie überschrieben oder gelöscht.

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { depExport } = require('./export');

const PFLICHT_TAGE = 90;   // spätestens vierteljährlich
const WARN_TAGE = 7;       // Erinnerung, wenn eine Woche nicht gesichert

function zeitName(d = new Date()) {
  return d.toISOString().replace(/[:T]/g, '-').slice(0, 19);
}

function schreibeGeschuetzt(datei, inhalt) {
  if (fs.existsSync(datei)) throw new Error(`Sicherungsdatei existiert schon: ${datei}`);
  fs.writeFileSync(datei, inhalt, { flag: 'wx' });
  fs.chmodSync(datei, 0o444); // schreibgeschützt (unter Windows: Attribut "Schreibgeschützt")
}

function sichere(kasse, zielOrdner, { jetzt = new Date(), zertifikate } = {}) {
  if (!zielOrdner) throw new Error('Kein Sicherungsziel eingestellt (USB-Stick)');
  if (!fs.existsSync(zielOrdner)) throw new Error(`Sicherungsziel nicht erreichbar: ${zielOrdner} – USB-Stick angesteckt?`);
  const ordner = path.join(zielOrdner, `Kasse-${kasse.kassenId}`);
  fs.mkdirSync(ordner, { recursive: true });
  const name = zeitName(jetzt);
  const depRoh = fs.readFileSync(kasse.depDatei);
  const exp = Buffer.from(JSON.stringify(depExport(kasse.eintraege, { zertifikate }), null, 2));
  const dateien = {
    [`DEP-Protokoll-${name}.jsonl`]: depRoh,
    [`DEP-Export-${name}.json`]: exp,
  };
  const pruef = [];
  for (const [n, inhalt] of Object.entries(dateien)) {
    schreibeGeschuetzt(path.join(ordner, n), inhalt);
    // Zurücklesen und vergleichen: ist die Kopie wirklich vollständig?
    const zurueck = fs.readFileSync(path.join(ordner, n));
    if (!zurueck.equals(inhalt)) throw new Error(`Sicherung fehlerhaft: ${n}`);
    pruef.push(`${crypto.createHash('sha256').update(inhalt).digest('hex')}  ${n}`);
  }
  schreibeGeschuetzt(path.join(ordner, `PRUEFSUMMEN-${name}.sha256`), pruef.join('\n') + '\n');
  const info = { zeit: jetzt.toISOString(), ziel: ordner, belege: kasse.eintraege.length, dateien: Object.keys(dateien) };
  merke(kasse.ordner, info);
  return info;
}

function protokollDatei(datenOrdner) { return path.join(datenOrdner, 'sicherungen.json'); }

function merke(datenOrdner, info) {
  const p = protokollDatei(datenOrdner);
  const liste = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : [];
  liste.push(info);
  fs.writeFileSync(p, JSON.stringify(liste, null, 2));
}

function sicherungsStand(datenOrdner, jetzt = new Date()) {
  const p = protokollDatei(datenOrdner);
  const liste = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : [];
  const letzte = liste[liste.length - 1];
  if (!letzte) return { letzte: null, tage: null, stufe: 'keine' };
  const tage = Math.floor((jetzt - new Date(letzte.zeit)) / 86400000);
  const stufe = tage >= PFLICHT_TAGE ? 'pflicht-ueberschritten' : tage >= WARN_TAGE ? 'erinnern' : 'ok';
  return { letzte: letzte.zeit, tage, stufe };
}

module.exports = { sichere, sicherungsStand, PFLICHT_TAGE, WARN_TAGE };
