'use strict';
// Einstellungen und geheimer AES-Schlüssel liegen NUR am PC im Ordner kasse-daten/
// (nicht im Git, siehe .gitignore). Der AES-Schlüssel wird später in FinanzOnline
// eingetragen – er wird nie angezeigt oder verschickt.

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const STANDARD = {
  kassenId: '',
  zaehlerLaenge: 8,
  modus: 'test',          // 'test' = Software-Schlüssel, später 'karte'
  sicherungsZiel: '',     // z. B. "E:\\" (USB-Stick)
  unternehmen: { name: 'Colline degli Ulivi', anschrift: '', uid: '' },
};

function datenOrdner(basis) { return path.join(basis, 'kasse-daten'); }

function lade(basis) {
  const ordner = datenOrdner(basis);
  const p = path.join(ordner, 'einstellungen.json');
  if (!fs.existsSync(p)) return null;
  return { ...STANDARD, ...JSON.parse(fs.readFileSync(p, 'utf8')) };
}

function speichere(basis, e) {
  const ordner = datenOrdner(basis);
  fs.mkdirSync(ordner, { recursive: true });
  fs.writeFileSync(path.join(ordner, 'einstellungen.json'), JSON.stringify(e, null, 2));
}

function aesSchluessel(basis, { erzeugen = false } = {}) {
  const p = path.join(datenOrdner(basis), 'aes-schluessel.geheim');
  if (fs.existsSync(p)) {
    const k = Buffer.from(fs.readFileSync(p, 'utf8').trim(), 'base64');
    if (k.length !== 32) throw new Error('AES-Schlüsseldatei ist beschädigt');
    return k;
  }
  if (!erzeugen) throw new Error('Kein AES-Schlüssel vorhanden – zuerst einrichten');
  const k = crypto.randomBytes(32);
  fs.mkdirSync(datenOrdner(basis), { recursive: true });
  fs.writeFileSync(p, k.toString('base64') + '\n', { mode: 0o600, flag: 'wx' });
  return k;
}

module.exports = { STANDARD, datenOrdner, lade, speichere, aesSchluessel };
