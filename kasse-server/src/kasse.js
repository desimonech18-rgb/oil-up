'use strict';
// Die Kasse: erstellt Belege, hängt sie an das Datenerfassungsprotokoll (DEP) an
// und hält den Zustand (Umsatzzähler, letzte Signatur, nächste Belegnummer).
//
// Grundsätze:
// - Das DEP (dep.jsonl) wird nur ANGEFÜGT, nie geändert oder gekürzt.
// - Der Zustand wird bei jedem Start aus dem DEP neu berechnet (keine zweite
//   Wahrheit, die auseinanderlaufen kann).
// - Jede Zeile enthält zusätzlich eine eigene Prüfsumme über die vorige Zeile,
//   damit nachträgliche Änderungen sofort auffallen.

const fs = require('node:fs');
const path = require('node:path');
const R = require('./rksv');

const TYP_RKSV = {
  start: 'START', standard: 'STANDARD', storno: 'STORNO', training: 'TRAINING',
  monat: 'NULL', jahr: 'NULL', schluss: 'NULL', sammel: 'NULL', null: 'NULL',
};
// Diese Nullbelege MÜSSEN gültig signiert sein (BMF-Mustercode, Hinweis 18.11.2016)
const MUSS_SIGNIERT = new Set(['start', 'jahr', 'sammel']);

class KassenFehler extends Error {}

function leereBetraege() { return { normal: 0, ermaessigt1: 0, ermaessigt2: 0, null: 0, besonders: 0 }; }

function summeBetraege(b) { return R.SPALTEN.reduce((s, k) => s + (b[k] || 0), 0); }

function betraegeAusPositionen(positionen) {
  if (!Array.isArray(positionen) || positionen.length === 0) throw new KassenFehler('Beleg ohne Positionen');
  const b = leereBetraege();
  for (const p of positionen) {
    if (!Number.isInteger(p.menge) || p.menge === 0) throw new KassenFehler(`Ungültige Menge bei "${p.bezeichnung}"`);
    if (!Number.isInteger(p.einzelpreisCent)) throw new KassenFehler(`Preis bei "${p.bezeichnung}" muss in ganzen Cent sein`);
    b[R.spalteFuerSatz(p.satz)] += p.menge * p.einzelpreisCent;
  }
  return b;
}

function monatVon(zeit) { return zeit.slice(0, 7); } // "2027-03"

function naechsterMonat(m) {
  let [j, mo] = m.split('-').map(Number);
  mo += 1; if (mo === 13) { mo = 1; j += 1; }
  return `${j}-${String(mo).padStart(2, '0')}`;
}

// Sperrdateien dieses Programms beim Beenden wieder freigeben
const MEINE_SPERREN = new Set();
process.once('exit', () => {
  for (const datei of MEINE_SPERREN) {
    try { if (fs.readFileSync(datei, 'utf8') === String(process.pid)) fs.unlinkSync(datei); } catch { /* schon weg */ }
  }
});

class Kasse {
  /**
   * @param {object} o
   * @param {string} o.ordner          Datenordner (dep.jsonl liegt hier)
   * @param {string} o.kassenId        Kassenidentifikationsnummer
   * @param {Buffer} o.aesSchluessel   32 Byte
   * @param {number} [o.zaehlerLaenge] Bytes des Umsatzzählers (5–16), Standard 8
   * @param {object} o.signer          { suite, schluesselId, sign(bytes) }
   */
  constructor(o) {
    if (!o.kassenId || /_/.test(o.kassenId)) throw new KassenFehler('Kassen-ID fehlt oder enthält "_"');
    if (!Buffer.isBuffer(o.aesSchluessel) || o.aesSchluessel.length !== 32) throw new KassenFehler('AES-Schlüssel muss 32 Byte haben');
    this.ordner = o.ordner;
    this.kassenId = o.kassenId;
    this.aes = o.aesSchluessel;
    this.zaehlerLaenge = o.zaehlerLaenge || 8;
    this.signer = o.signer;
    this.zeitzone = o.zeitzone || 'Europe/Vienna';
    this.depDatei = path.join(this.ordner, 'dep.jsonl');
    fs.mkdirSync(this.ordner, { recursive: true });
    this._sperren();
    this._laden();
  }

  // Nur EIN Programm darf gleichzeitig ins DEP schreiben (sonst doppelte Belegnummern).
  // Sperrdatei mit Prozessnummer; eine Sperre eines beendeten Programms wird übernommen.
  _sperren() {
    const datei = path.join(this.ordner, 'kasse.lock');
    for (let versuch = 0; versuch < 2; versuch++) {
      try {
        fs.writeFileSync(datei, String(process.pid), { flag: 'wx' });
        MEINE_SPERREN.add(datei);
        return;
      } catch (err) {
        if (err.code !== 'EEXIST') throw err;
        const pid = Number(fs.readFileSync(datei, 'utf8'));
        if (pid === process.pid) return; // dasselbe Programm (z. B. Neuladen im Test)
        let laeuft = false;
        try { process.kill(pid, 0); laeuft = true; } catch (e) { laeuft = e.code === 'EPERM'; }
        if (laeuft) throw new KassenFehler('Die Kasse ist schon in einem anderen Fenster geöffnet (Kassen-Server läuft). Bitte dort bedienen oder den Server zuerst beenden.');
        fs.unlinkSync(datei); // Sperre eines abgestürzten Programms
      }
    }
    throw new KassenFehler('Sperrdatei kasse.lock konnte nicht angelegt werden');
  }

  _laden() {
    this.eintraege = [];
    this.umsatz = 0;
    this.letzterJws = null;
    this.letzterHash = '';
    this.ausfallOffen = false;
    this.geschlossen = false;
    this.letzteNr = 0;
    this.letzterNullMonat = null; // Monat, für den zuletzt Monats-/Jahresbeleg erstellt wurde
    if (!fs.existsSync(this.depDatei)) return;
    const text = fs.readFileSync(this.depDatei, 'utf8');
    if (text.length && !text.endsWith('\n')) {
      throw new KassenFehler('DEP endet mitten in einer Zeile (Absturz beim Schreiben?). Bitte NICHT selbst ändern – Sicherung prüfen.');
    }
    const zeilen = text.split('\n').filter(Boolean);
    zeilen.forEach((z, i) => {
      let e;
      try { e = JSON.parse(z); } catch { throw new KassenFehler(`DEP-Zeile ${i + 1} ist beschädigt`); }
      const { h, ...rest } = e;
      const erwartet = R.sha256(this.letzterHash + JSON.stringify(rest)).toString('hex');
      if (h !== erwartet) throw new KassenFehler(`DEP-Zeile ${i + 1}: Prüfsumme stimmt nicht – Datei wurde verändert!`);
      this._uebernehmen(e);
    });
  }

  _uebernehmen(e) {
    this.eintraege.push(e);
    this.letzterHash = e.h;
    this.letzterJws = e.jws;
    if (e.typ === 'standard' || e.typ === 'storno') this.umsatz += summeBetraege(e.betraege);
    if (/^\d+$/.test(e.nr)) this.letzteNr = Math.max(this.letzteNr, Number(e.nr));
    if (e.ausgefallen) this.ausfallOffen = true;
    if (e.typ === 'sammel' && !e.ausgefallen) this.ausfallOffen = false;
    if (e.typ === 'monat' || e.typ === 'jahr') this.letzterNullMonat = e.fuerMonat;
    if (e.typ === 'jahr' && !e.ausgefallen && this.jahresbelegOffen === e.fuerMonat) this.jahresbelegOffen = null;
    if (e.typ === 'start') this.letzterNullMonat = monatVon(e.zeit);
    if (e.typ === 'schluss') this.geschlossen = true;
  }

  _anfuegen(e) {
    const roh = { ...e };
    roh.h = R.sha256(this.letzterHash + JSON.stringify(e)).toString('hex');
    const fd = fs.openSync(this.depDatei, 'a');
    try {
      fs.writeSync(fd, JSON.stringify(roh) + '\n');
      fs.fsyncSync(fd);
    } finally { fs.closeSync(fd); }
    this._uebernehmen(roh);
    return roh;
  }

  get gestartet() { return this.eintraege.some((e) => e.typ === 'start'); }

  /**
   * Erstellt einen Beleg und hängt ihn an das DEP an.
   * @param {string} typ  start | standard | storno | training | monat | jahr | schluss | sammel | null
   * @param {object} [o]
   *   positionen: [{bezeichnung, menge, einzelpreisCent, satz}]  (standard/training/storno)
   *   betraege:   direkt je Spalte in Cent (nur für Tests mit BMF-Testfällen)
   *   bezug:      Belegnummer des stornierten Belegs (storno)
   *   zahlungsart, uebergabe, fuerMonat, zeit (Date), belegNr, signer, ausgefallen (Test)
   */
  erstelle(typ, o = {}) {
    if (!TYP_RKSV[typ]) throw new KassenFehler(`Unbekannter Belegtyp: ${typ}`);
    if (this.geschlossen) throw new KassenFehler('Kasse ist außer Betrieb (Schlussbeleg vorhanden)');
    if (typ === 'start' && this.gestartet) throw new KassenFehler('Startbeleg gibt es bereits');
    if (typ !== 'start' && !this.gestartet && !o.testModusOhneStart) throw new KassenFehler('Zuerst den Startbeleg erstellen');

    const signer = o.signer || this.signer;
    const belegNr = o.belegNr || String(this.letzteNr + 1);
    if (this.eintraege.some((e) => e.nr === belegNr)) throw new KassenFehler(`Belegnummer ${belegNr} gibt es schon`);
    const zeit = typeof o.zeit === 'string' ? o.zeit : R.zeitstempel(o.zeit || new Date(), this.zeitzone);

    let betraege = leereBetraege();
    let positionen;
    if (['standard', 'training', 'storno'].includes(typ)) {
      if (o.betraege) betraege = { ...leereBetraege(), ...o.betraege };
      else if (typ === 'storno' && !o.positionen) {
        const orig = this.eintraege.find((e) => e.nr === String(o.bezug));
        if (!orig || orig.typ !== 'standard') throw new KassenFehler(`Beleg ${o.bezug} kann nicht storniert werden`);
        if (this.eintraege.some((e) => e.typ === 'storno' && e.bezug === orig.nr)) throw new KassenFehler(`Beleg ${o.bezug} ist bereits storniert`);
        positionen = orig.positionen.map((p) => ({ ...p, menge: -p.menge }));
        betraege = betraegeAusPositionen(positionen);
      } else {
        positionen = o.positionen;
        betraege = betraegeAusPositionen(positionen);
      }
    }

    let zaehler;
    let umsatzNeu = this.umsatz;
    if (typ === 'storno') { umsatzNeu += summeBetraege(betraege); zaehler = Buffer.from('STO').toString('base64'); }
    else if (typ === 'training') zaehler = Buffer.from('TRA').toString('base64');
    else {
      if (typ === 'standard') umsatzNeu += summeBetraege(betraege);
      zaehler = R.verschluesselterZaehler(this.kassenId, belegNr, umsatzNeu, this.aes, this.zaehlerLaenge);
    }

    const daten = R.belegDatenString({
      suite: signer.suite, kassenId: this.kassenId, belegNr, zeit, betraege, zaehler,
      schluesselId: signer.schluesselId,
      verkettung: R.verkettungswert(typ === 'start' && !o.testModusOhneStart ? null : this.letzterJws, this.kassenId),
    });

    let ausgefallen = !!o.ausgefallen;
    let jws;
    if (!ausgefallen) {
      try { jws = R.signiere(daten, signer, false); } catch (err) {
        if (MUSS_SIGNIERT.has(typ)) throw new KassenFehler(`Signatur nicht möglich – ${typ}-Beleg muss signiert sein: ${err.message}`);
        ausgefallen = true;
      }
    } else if (MUSS_SIGNIERT.has(typ) && !o.testErlaubeAusfall) {
      throw new KassenFehler(`${typ}-Beleg darf nicht ohne Signatur erstellt werden`);
    }
    if (ausgefallen) jws = R.signiere(daten, signer, true);

    const eintrag = {
      nr: belegNr, typ, zeit, jws, betraege,
      schluesselId: signer.schluesselId,
      ...(positionen ? { positionen } : {}),
      ...(o.bezug != null ? { bezug: String(o.bezug) } : {}),
      ...(o.zahlungsart ? { zahlungsart: o.zahlungsart } : {}),
      ...(o.uebergabe ? { uebergabe: o.uebergabe } : {}),
      ...(o.fuerMonat ? { fuerMonat: o.fuerMonat } : {}),
      ...(ausgefallen ? { ausgefallen: true } : {}),
      ...(o.vorgang ? { vorgang: o.vorgang } : {}),
      ...(o.geraet ? { geraet: o.geraet } : {}),
      ...(o.nachgetragen ? { nachgetragen: o.nachgetragen } : {}),
    };
    return this._anfuegen(eintrag);
  }

  /**
   * Verkauf: erstellt vorher fällige Monats-/Jahresbelege und – nach einem
   * Ausfall – den Sammelbeleg, sobald die Signatur wieder geht.
   */
  verkaufe(positionen, o = {}) {
    this.nullbelegePruefen(o.zeit);
    if (this.ausfallOffen) {
      try { this.erstelle('sammel', { zeit: o.zeit }); } catch { /* Signatur geht noch nicht: weiter im Ausfall-Modus */ }
    }
    return this.erstelle(o.training ? 'training' : 'standard', { ...o, positionen });
  }

  storniere(belegNr, o = {}) {
    this.nullbelegePruefen(o.zeit);
    return this.erstelle('storno', { ...o, bezug: belegNr });
  }

  /** Fehlende Monatsbelege (Dezember = Jahresbeleg) nachholen. */
  nullbelegePruefen(jetzt = new Date()) {
    if (!this.gestartet || this.geschlossen) return [];
    const aktuell = monatVon(R.zeitstempel(jetzt, this.zeitzone));
    const erstellt = [];
    let m = this.letzterNullMonat;
    // Für jeden abgeschlossenen Monat seit dem letzten Null-/Startbeleg einen Monatsbeleg
    while (m && m < aktuell) {
      const typ = m.endsWith('-12') ? 'jahr' : 'monat';
      const schonDa = this.eintraege.some((e) => (e.typ === 'monat' || e.typ === 'jahr') && e.fuerMonat === m);
      if (!schonDa) {
        try {
          erstellt.push(this.erstelle(typ, { fuerMonat: m, zeit: jetzt }));
        } catch (err) {
          // Jahresbeleg muss signiert sein. Geht die Signatur gerade nicht,
          // wird er beim nächsten Mal nachgeholt; der Verkauf wird nicht blockiert.
          if (typ === 'jahr') { this.jahresbelegOffen = m; break; }
          throw err;
        }
      }
      m = naechsterMonat(m);
    }
    return erstellt;
  }

  schliessen(o = {}) {
    this.nullbelegePruefen(o.zeit);
    return this.erstelle('schluss', o);
  }

  status() {
    const letzte = this.eintraege[this.eintraege.length - 1];
    return {
      kassenId: this.kassenId,
      belege: this.eintraege.length,
      gestartet: this.gestartet,
      geschlossen: this.geschlossen,
      ausfallOffen: this.ausfallOffen,
      letzterBeleg: letzte ? { nr: letzte.nr, typ: letzte.typ, zeit: letzte.zeit } : null,
      umsatzzaehler: R.betrag(this.umsatz),
    };
  }
}

module.exports = { Kasse, KassenFehler, betraegeAusPositionen, summeBetraege, leereBetraege };
