"use strict";
/**
 * Colline Bestell-Automatik – läuft am PC und schaut alle paar Minuten ins
 * Postfach office@. Neue Bestellungen (Formular + E-Mail) und Änderungen
 * landen als Lieferschein (Original + Kopie) und im Protokoll im Ordner.
 *
 *   npm start          dauerhaft laufen (alle 5 Minuten)
 *   npm run einmal     nur einen Durchlauf
 */
const fs = require("fs");
const path = require("path");
const { laden, FILE } = require("./einstellungen");
const { Speicher } = require("./speicher");
const { holeNeueMails } = require("./mail");
const { verarbeite } = require("./verarbeiten");
const { claudeLiest } = require("./ki");

const MINUTEN = 5;

function logZeile(ordner, text) {
  const line = `${new Date().toLocaleString("de-AT")}  ${text}`;
  console.log(line);
  try { fs.appendFileSync(path.join(ordner, "_daten", "ablauf.log"), line + "\r\n"); } catch { /* egal */ }
}

async function durchlauf(cfg) {
  const s = new Speicher(cfg.ordner, cfg.jahr);
  const seit = new Date(cfg.seit || Date.now() - 7 * 864e5);
  const { mails, state } = await holeNeueMails(cfg.imap, s.data.imap || {}, seit);
  s.data.imap = { uidValidity: state.uidValidity, lastUid: state.lastUid };
  const ctx = {
    speicher: s, token: cfg.token, eigeneAdressen: [String(cfg.imap.user).toLowerCase(), ...(cfg.eigeneAdressen || [])],
    liest: (mail, open) => claudeLiest({ mail, open, apiKey: cfg.anthropicKey }),
  };
  let n = 0;
  for (const mail of mails) {
    try {
      const res = await verarbeite(mail, ctx);
      if (!/^übersprungen|^schon|^keine/.test(res)) logZeile(cfg.ordner, `${res}  (${mail.from})`);
      n++;
    } catch (err) {
      logZeile(cfg.ordner, `Fehler bei Mail von ${mail.from}: ${err.message}`);
      if (err.retry) break; // später nochmal, Reihenfolge bleibt erhalten
      s.toCheck(mail, "Programmfehler: " + err.message);
      s.markSeen(mail.messageId || mail.id, "Fehler");
      n++;
    }
    s.data.imap.lastUid = Math.max(s.data.imap.lastUid || 0, mail.uid);
    s.save();
  }
  s.writeOverview();
  s.save();
  return n;
}

async function main() {
  const cfg = laden();
  if (!cfg) {
    console.log("Noch nicht eingerichtet. Bitte zuerst:  npm run einrichten");
    process.exit(1);
  }
  const einmal = process.argv.includes("--einmal");
  console.log(`Colline Bestell-Automatik – Ordner: ${cfg.ordner}`);
  console.log(`Einstellungen: ${FILE}`);
  do {
    try {
      const n = await durchlauf(cfg);
      if (n) logZeile(cfg.ordner, `${n} neue Mail(s) angesehen.`);
    } catch (err) {
      logZeile(cfg.ordner, "Postfach nicht erreichbar: " + err.message);
    }
    if (!einmal) await new Promise((r) => setTimeout(r, MINUTEN * 60 * 1000));
  } while (!einmal);
}

if (require.main === module) main();
module.exports = { durchlauf };
