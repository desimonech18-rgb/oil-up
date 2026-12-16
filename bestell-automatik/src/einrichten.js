"use strict";
/**
 * Einmalige Einrichtung am PC:  npm run einrichten
 * Fragt Postfach-Zugang, Claude-Schlüssel und Ordner ab und speichert sie
 * NUR hier am PC (im Benutzerprofil). Danach Verbindungstest.
 */
const crypto = require("crypto");
const { laden, speichern, FILE, standardOrdner } = require("./einstellungen");

async function main() {
  const alt = laden() || {};
  // Eine Eingabe-Quelle für alles: Zeilen werden gesammelt, sichtbar oder verdeckt gelesen.
  const stdin = process.stdin;
  let puffer = "", warten = null, verdeckt = false, esc = false;
  const fertigeZeilen = [];
  if (stdin.isTTY) stdin.setRawMode(true);
  stdin.setEncoding("utf8");
  stdin.on("data", (chunk) => {
    for (const ch of chunk) {
      if (ch === "\u0003") { if (stdin.isTTY) stdin.setRawMode(false); process.exit(1); }
      if (esc) { // Pfeil-/Funktionstasten (ESC [ … / ESC O x) ignorieren
        if (esc === 1) { esc = ch === "[" ? 2 : ch === "O" ? 3 : false; continue; }
        if (esc === 3 || /[A-Za-z~]/.test(ch)) esc = false;
        continue;
      }
      if (ch === "\u001b") { esc = 1; continue; }
      if (ch === "\n" && puffer === "" && fertigeZeilen.lastWasCR) { fertigeZeilen.lastWasCR = false; continue; }
      if (ch === "\r" || ch === "\n") {
        fertigeZeilen.lastWasCR = ch === "\r";
        const z = puffer; puffer = "";
        if (verdeckt && z) process.stdout.write(` (${z.length} Zeichen)`);
        process.stdout.write("\r\n");
        if (warten) { const w = warten; warten = null; w(z); } else fertigeZeilen.push(z);
        continue;
      }
      if (ch === "\b" || ch === "\u007f") {
        if (puffer) { puffer = puffer.slice(0, -1); process.stdout.write("\b \b"); }
        continue;
      }
      if (ch < " ") continue; // andere Steuerzeichen (z. B. Strg+V ohne Einfügen) ignorieren
      puffer += ch;
      if (stdin.isTTY) process.stdout.write(verdeckt ? "*" : ch);
    }
  });
  const zeile = (text, geheim) => new Promise((resolve) => {
    verdeckt = !!geheim;
    process.stdout.write(text);
    if (fertigeZeilen.length) { process.stdout.write("\r\n"); resolve(fertigeZeilen.shift()); } else warten = resolve;
  });
  const geheim = (text) => zeile(text + ": ", true);
  const frage = async (text, def) => {
    const a = (await zeile(`${text}${def ? ` [${def}]` : ""}: `)).trim();
    return a || def || "";
  };
  console.log("\nColline Bestell-Automatik – Einrichtung");
  console.log("Alles wird nur auf diesem PC gespeichert:", FILE, "\n");
  console.log("Postfach-Daten bekommst du beim Anbieter von office@colline-d-ulivi.com (IMAP-Server).");
  const host = await frage("IMAP-Server (z. B. imap.world4you.com)", alt.imap && alt.imap.host);
  const port = Number(await frage("Port", String((alt.imap && alt.imap.port) || 993)));
  const user = await frage("Benutzer (meist die Mailadresse)", (alt.imap && alt.imap.user) || "office@colline-d-ulivi.com");
  let pass = await geheim(`Passwort (wird nicht angezeigt${alt.imap && alt.imap.pass ? ", leer = unverändert" : ""})`);
  if (!pass && alt.imap && alt.imap.pass) pass = "(unverändert)";
  let key = await geheim(`Claude-Schlüssel sk-ant-… (wird nicht angezeigt${alt.anthropicKey ? ", leer = unverändert" : ", leer = über 'ant auth login'"})`);
  if (!key && alt.anthropicKey) key = "(unverändert)";
  const jahr = Number(await frage("Bestellungen für Jahr", String(alt.jahr || 2027)));
  const ordner = await frage("Ordner", alt.ordner || standardOrdner(jahr));
  const seit = await frage("Mails ab Datum (JJJJ-MM-TT)", alt.seit || new Date().toISOString().slice(0, 10));
  console.log("\nOptional (für Fortgeschrittene): Name des eigenen Mailservers, wie er vorne im Mailkopf");
  console.log("'Authentication-Results' steht (z. B. mx.world4you.com). Leer lassen, wenn unbekannt.");
  const authservId = await frage("Mailserver-Name für Absender-Prüfung", alt.authservId || "");
  const app = await frage("Adressen, von denen Papa den Tagesabschluss aus der App schickt (mit Komma, sonst leer)", (alt.appAdressen || []).join(", "));
  const eigene = await frage("Eigene Adressen, von denen ihr Kundenmails WEITERLEITET (mit Komma, sonst leer)", (alt.eigeneAdressen || []).join(", "));
  if (stdin.isTTY) stdin.setRawMode(false);
  stdin.pause();

  const cfg = {
    imap: { host, port, secure: port !== 143, user, pass: pass === "(unverändert)" ? alt.imap.pass : pass },
    anthropicKey: key === "(unverändert)" ? alt.anthropicKey : key,
    jahr, ordner, seit, authservId,
    token: alt.token || crypto.randomBytes(12).toString("base64url"),
    // Mails von diesen Adressen werden nicht als Kundenbestellung behandelt
    eigeneAdressen: eigene.split(/[,;\s]+/).map((x) => x.trim().toLowerCase()).filter((x) => x.includes("@")),
    appAdressen: app.split(/[,;\s]+/).map((x) => x.trim().toLowerCase()).filter((x) => x.includes("@")),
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
