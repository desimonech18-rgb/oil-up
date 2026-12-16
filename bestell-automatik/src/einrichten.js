"use strict";
/**
 * Einmalige Einrichtung am PC:  npm run einrichten
 * Fragt Postfach-Zugang, Claude-Schlüssel und Ordner ab und speichert sie
 * NUR hier am PC (im Benutzerprofil). Danach Verbindungstest.
 */
const crypto = require("crypto");
const readline = require("readline/promises");
const { laden, speichern, FILE, standardOrdner } = require("./einstellungen");

async function main() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const alt = laden() || {};
  const frage = async (text, def) => {
    const a = (await rl.question(`${text}${def ? ` [${def}]` : ""}: `)).trim();
    return a || def || "";
  };
  console.log("\nColline Bestell-Automatik – Einrichtung");
  console.log("Alles wird nur auf diesem PC gespeichert:", FILE, "\n");
  console.log("Postfach-Daten bekommst du beim Anbieter von office@colline-d-ulivi.com (IMAP-Server).");
  const host = await frage("IMAP-Server (z. B. imap.world4you.com)", alt.imap && alt.imap.host);
  const port = Number(await frage("Port", String((alt.imap && alt.imap.port) || 993)));
  const user = await frage("Benutzer (meist die Mailadresse)", (alt.imap && alt.imap.user) || "office@colline-d-ulivi.com");
  const pass = await frage("Passwort (bitte nur hier am PC eintippen, nie in einen Chat)", alt.imap && alt.imap.pass ? "(unverändert)" : "");
  const key = await frage("Claude-Schlüssel (beginnt mit sk-ant-)", alt.anthropicKey ? "(unverändert)" : "");
  const jahr = Number(await frage("Bestellungen für Jahr", String(alt.jahr || 2027)));
  const ordner = await frage("Ordner", alt.ordner || standardOrdner(jahr));
  const seit = await frage("Mails ab Datum (JJJJ-MM-TT)", alt.seit || new Date().toISOString().slice(0, 10));
  rl.close();

  const cfg = {
    imap: { host, port, secure: port !== 143, user, pass: pass === "(unverändert)" ? alt.imap.pass : pass },
    anthropicKey: key === "(unverändert)" ? alt.anthropicKey : key,
    jahr, ordner, seit,
    token: alt.token || crypto.randomBytes(12).toString("base64url"),
    eigeneAdressen: alt.eigeneAdressen || [],
  };
  speichern(cfg);
  console.log("\nGespeichert.");
  console.log("\nKENNWORT für das Google-Skript (Skripteigenschaft KENNWORT):\n   " + cfg.token + "\n");

  process.stdout.write("Teste Postfach … ");
  try {
    const { holeNeueMails } = require("./mail");
    const r = await holeNeueMails(cfg.imap, {}, new Date(Date.now() - 864e5));
    console.log(`OK (${r.mails.length} Mail(s) der letzten 24 h gefunden).`);
  } catch (e) {
    console.log("FEHLER: " + e.message);
  }
}

main();
