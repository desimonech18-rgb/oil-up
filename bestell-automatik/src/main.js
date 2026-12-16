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
const MAX_VERSUCHE = 30; // bei Störungen von Claude ca. 2½ Stunden lang immer wieder versuchen

function logZeile(ordner, text) {
  const line = `${new Date().toLocaleString("de-AT")}  ${text}`;
  console.log(line);
  try { fs.appendFileSync(path.join(ordner, "_daten", "ablauf.log"), line + "\r\n"); } catch { /* egal */ }
}

/** Nur ein Programm gleichzeitig (Autostart + Doppelklick auf Start.bat) */
function sperre(ordner) {
  const f = path.join(ordner, "_daten", "laeuft.lock");
  fs.mkdirSync(path.dirname(f), { recursive: true });
  for (let i = 0; i < 2; i++) {
    try {
      const fd = fs.openSync(f, "wx");
      fs.writeSync(fd, String(process.pid));
      fs.closeSync(fd);
      const weg = () => { try { if (fs.readFileSync(f, "utf8") === String(process.pid)) fs.unlinkSync(f); } catch { /* egal */ } };
      process.on("exit", weg);
      ["SIGINT", "SIGTERM", "SIGHUP", "SIGBREAK"].forEach((sig) => process.on(sig, () => process.exit(0)));
      return true;
    } catch (err) {
      if (err.code !== "EEXIST") throw err;
      const pid = Number(fs.readFileSync(f, "utf8"));
      let lebt = false;
      try { process.kill(pid, 0); lebt = true; } catch (e) { lebt = e.code === "EPERM"; }
      if (lebt && pid !== process.pid) return false;
      fs.unlinkSync(f); // Sperre von einem abgestürzten Lauf – übernehmen
    }
  }
  return false;
}

async function durchlauf(cfg, opts = {}) {
  const s = new Speicher(cfg.ordner, cfg.jahr);
  if (s.data.queue.length) s.commit(); // Liegengebliebenes von vorher nachholen
  const seit = new Date(cfg.seit || Date.now() - 7 * 864e5);
  let mails, state;
  try {
    ({ mails, state } = await (opts.hole || holeNeueMails)(cfg.imap, s.data.imap || {}, seit));
  } catch (err) {
    err.message = "Postfach nicht erreichbar: " + err.message;
    throw err;
  }
  s.data.imap = { uidValidity: state.uidValidity, lastUid: state.lastUid };
  const ctx = {
    speicher: s, token: cfg.token, eigeneAdressen: [String(cfg.imap.user).toLowerCase(), ...(cfg.eigeneAdressen || []).map((x) => x.toLowerCase())],
    liest: opts.liest || ((mail, open) => claudeLiest({ mail, open, apiKey: cfg.anthropicKey })),
  };
  let n = 0;
  for (const mail of mails) {
    const key = mail.messageId || mail.id;
    try {
      const res = await verarbeite(mail, ctx);
      if (!/^übersprungen|^schon|^keine/.test(res)) logZeile(cfg.ordner, `${res}  (${mail.from})`);
      n++;
    } catch (err) {
      // Zugang/Guthaben fehlt: betrifft alle Mails gleich – nicht pro Mail zählen
      if (!err.zugang) s.data.tries[key] = (s.data.tries[key] || 0) + 1;
      logZeile(cfg.ordner, `Fehler bei Mail von ${mail.from} (Versuch ${s.data.tries[key] || 1}): ${err.message}`);
      if (err.retry && (err.zugang || s.data.tries[key] < MAX_VERSUCHE)) { s.save(); break; } // später nochmal, Reihenfolge bleibt
      s.toCheck(mail, (err.retry ? `Nach ${MAX_VERSUCHE} Versuchen nicht lesbar: ` : "Programmfehler: ") + err.message);
      s.markSeen(key, "Fehler");
      n++;
    }
    s.data.imap.lastUid = Math.max(s.data.imap.lastUid || 0, mail.uid || 0);
    if (s.commit()) logZeile(cfg.ordner, "Hinweis: " + (s.blocked || "Dateien werden später geschrieben"));
  }
  if (!s.writeOverview()) logZeile(cfg.ordner, "Hinweis: Übersicht.csv ist gerade geöffnet – wird später aktualisiert.");
  s.commit();
  return n;
}

async function main() {
  const cfg = laden();
  if (!cfg) {
    console.log("Noch nicht eingerichtet. Bitte zuerst Einrichten.bat ausführen.");
    process.exit(1);
  }
  if (!sperre(cfg.ordner)) {
    console.log("Das Programm läuft schon (z. B. über den Autostart). Dieses Fenster kann geschlossen werden.");
    process.exit(0);
  }
  const einmal = process.argv.includes("--einmal");
  console.log(`Colline Bestell-Automatik – Ordner: ${cfg.ordner}`);
  console.log(`Einstellungen: ${FILE}`);
  do {
    try {
      const n = await durchlauf(cfg);
      if (n) logZeile(cfg.ordner, `${n} neue Mail(s) angesehen.`);
    } catch (err) {
      logZeile(cfg.ordner, err.message);
    }
    if (!einmal) await new Promise((r) => setTimeout(r, MINUTEN * 60 * 1000));
  } while (!einmal);
}

if (require.main === module) main();
module.exports = { durchlauf, sperre };
