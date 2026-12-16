"use strict";
/**
 * Einstellungen (Postfach-Zugang, Claude-Schlüssel, Ordner) liegen getrennt vom
 * Bestellordner im Benutzerprofil – so kann der Bestellordner weitergeschickt
 * werden, ohne dass Passwörter mitgehen.
 *   Windows: %APPDATA%\Colline-Bestellungen\einstellungen.json
 */
const fs = require("fs");
const os = require("os");
const path = require("path");

const DIR = process.env.COLLINE_EINSTELLUNGEN ||
  (process.platform === "win32" ? path.join(process.env.APPDATA || os.homedir(), "Colline-Bestellungen")
    : path.join(os.homedir(), ".config", "colline-bestellungen"));
const FILE = path.join(DIR, "einstellungen.json");

function laden() {
  if (!fs.existsSync(FILE)) return null;
  return JSON.parse(fs.readFileSync(FILE, "utf8"));
}

function speichern(cfg) {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(cfg, null, 2), { mode: 0o600 });
}

function standardOrdner(jahr) {
  const docs = path.join(os.homedir(), "Documents");
  return path.join(fs.existsSync(docs) ? docs : os.homedir(), `Bestellungen ${jahr}`);
}

module.exports = { laden, speichern, FILE, standardOrdner };
