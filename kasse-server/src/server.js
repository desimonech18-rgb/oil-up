'use strict';
// Kassen-Server am PC: stellt die Kassen-App bereit und nimmt Verkäufe an.
// Nur das Programm am PC erstellt und signiert Belege – das Handy zeigt nur an.
//
// Start: node src/server.js   (oder Start.bat)
// Sicherheit:
//  - Jedes Gerät muss einmal mit einem 6-stelligen Kopplungscode verbunden werden,
//    der NUR im Fenster am PC angezeigt wird. Danach hat das Gerät einen Schlüssel.
//  - Es werden nie Schlüssel/Passwörter ausgegeben.

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const E = require('./einstellungen');
const { Kasse, KassenFehler } = require('./kasse');
const { testSignierer } = require('./signatur-test');
const { depExport } = require('./export');
const { sichere, sicherungsStand } = require('./sicherung');
const { aufgaben, erledige } = require('./aufgaben');
const R = require('./rksv');

const BASIS = path.join(__dirname, '..');
const REPO = path.join(BASIS, '..');           // Lieferschein-App: nur LESEN (Produkte, Bilder, Schrift, Stil)
const APP = path.join(BASIS, 'app');

// Diese Dateien der Lieferschein-App werden mitbenutzt (nur gelesen, nie verändert)
const GETEILT = [/^style\.css$/, /^products\.json$/, /^produkt-info\.js$/, /^img\/[\w\-./]+\.(png|jpg|jpeg|webp|svg)$/, /^fonts\/[\w\-.]+\.woff2$/, /^favicon\.ico$/];

const TYPEN = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.ico': 'image/x-icon',
};

function sha(s) { return crypto.createHash('sha256').update(s).digest('hex'); }

class KassenServer {
  constructor({ basis = BASIS, repo = REPO, kasse, signer, einstellungen, steuersaetze } = {}) {
    this.basis = basis;
    this.repo = repo;
    this.e = einstellungen;
    this.kasse = kasse;
    this.signer = signer;
    this.steuer = steuersaetze;
    this.datenOrdner = kasse.ordner;
    this.geraeteDatei = path.join(this.datenOrdner, 'geraete.json');
    this.uebergabeDatei = path.join(this.datenOrdner, 'uebergaben.jsonl');
    this.neuerCode();
  }

  neuerCode() {
    this.code = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
    this.codeBis = Date.now() + 10 * 60 * 1000;
    this.codeVersuche = 0;
    return this.code;
  }

  geraete() { return fs.existsSync(this.geraeteDatei) ? JSON.parse(fs.readFileSync(this.geraeteDatei, 'utf8')) : []; }

  koppeln(code, name) {
    if (Date.now() > this.codeBis) throw new KassenFehler('Kopplungscode abgelaufen – neuen Code am PC ablesen');
    if (++this.codeVersuche > 5) { this.neuerCode(); throw new KassenFehler('Zu viele Versuche – neuer Code am PC'); }
    // Vergleich über Hashes: gleiche Länge, zeitkonstant
    if (typeof code !== 'string' || !crypto.timingSafeEqual(Buffer.from(sha(code), 'hex'), Buffer.from(sha(this.code), 'hex'))) {
      throw new KassenFehler('Kopplungscode falsch');
    }
    const token = crypto.randomBytes(32).toString('base64url');
    const liste = this.geraete();
    liste.push({ id: crypto.randomUUID(), name: String(name || 'Gerät').slice(0, 40), tokenHash: sha(token), seit: new Date().toISOString() });
    fs.writeFileSync(this.geraeteDatei, JSON.stringify(liste, null, 2), { mode: 0o600 });
    this.neuerCode(); // Code nur einmal gültig
    return token;
  }

  geraetFuer(req) {
    const m = /^Bearer (\S+)$/.exec(req.headers.authorization || '');
    if (!m) return null;
    const h = sha(m[1]);
    return this.geraete().find((g) => g.tokenHash === h) || null;
  }

  // Produkt -> Steuersatz (aus steuersaetze.json)
  satzFuer(p) {
    const s = this.steuer.produkt[p.id] ?? this.steuer.kategorie[p.category];
    if (s == null) throw new KassenFehler(`Kein Steuersatz für ${p.id}`);
    return s;
  }

  produkte() {
    const liste = JSON.parse(fs.readFileSync(path.join(this.repo, 'products.json'), 'utf8'));
    return liste.map((p) => ({ ...p, satz: this.satzFuer(p) }));
  }

  // Warenkorb vom Handy -> Positionen mit Preisen VOM SERVER (Handy kann keine Preise vorgeben)
  positionen(warenkorb, rabattProzent) {
    if (!Array.isArray(warenkorb) || !warenkorb.length) throw new KassenFehler('Warenkorb ist leer');
    const nachId = Object.fromEntries(this.produkte().map((p) => [p.id, p]));
    const pos = warenkorb.map(({ id, menge }) => {
      const p = nachId[id];
      if (!p) throw new KassenFehler(`Unbekanntes Produkt: ${id}`);
      if (!Number.isInteger(menge) || menge < 1 || menge > 999) throw new KassenFehler(`Ungültige Menge bei ${id}`);
      const titel = [p.name, p.variant, p.size].filter(Boolean).join(' ');
      return { id: p.id, bezeichnung: titel, menge, einzelpreisCent: Math.round(p.price * 100), satz: p.satz };
    });
    if (rabattProzent) {
      if (![10, 15].includes(rabattProzent)) throw new KassenFehler('Rabatt nur 10 % oder 15 %');
      const jeSatz = {};
      for (const p of pos) jeSatz[p.satz] = (jeSatz[p.satz] || 0) + p.menge * p.einzelpreisCent;
      for (const [satz, summe] of Object.entries(jeSatz)) {
        const r = Math.round(summe * rabattProzent / 100);
        if (r) pos.push({ id: 'RABATT', bezeichnung: `Rabatt ${rabattProzent} %`, menge: 1, einzelpreisCent: -r, satz: Number(satz) });
      }
    }
    return pos;
  }

  belegAnsicht(b) {
    return {
      nr: b.nr, typ: b.typ, zeit: b.zeit, positionen: b.positionen || [], betraege: b.betraege,
      summeCent: R.SPALTEN.reduce((s, k) => s + (b.betraege[k] || 0), 0),
      zahlungsart: b.zahlungsart, uebergabe: b.uebergabe, bezug: b.bezug, ausgefallen: !!b.ausgefallen,
      fuerMonat: b.fuerMonat, nachgetragen: b.nachgetragen,
      storniert: this.kasse.eintraege.some((e) => e.typ === 'storno' && e.bezug === b.nr),
      qr: R.qrAusJws(b.jws),
    };
  }

  kopf() {
    return {
      ...this.kasse.status(),
      test: this.e.modus === 'test',
      steuersaetzeBestaetigt: !!this.steuer.bestaetigt,
      unternehmen: this.e.unternehmen,
      sicherung: sicherungsStand(this.datenOrdner),
      jahresbelegOffen: this.kasse.jahresbelegOffen || null,
      aufgaben: aufgaben(this.kasse, { test: this.e.modus === 'test' }),
    };
  }

  pruefeVerkaufErlaubt() {
    if (this.e.modus !== 'test' && !this.steuer.bestaetigt) throw new KassenFehler('Steuersätze sind noch nicht von der Steuerberatung bestätigt');
  }

  // Doppelte Übermittlung (schlechtes Netz) darf keinen zweiten Beleg erzeugen
  schonVerbucht(vorgang) {
    return vorgang ? this.kasse.eintraege.find((e) => e.vorgang === vorgang) : null;
  }

  api(methode, teile, body, geraet) {
    const k = this.kasse;
    const [a, b, c] = teile;
    if (methode === 'GET' && a === 'status') return this.kopf();
    if (methode === 'GET' && a === 'produkte') return { produkte: this.produkte(), steuersaetzeBestaetigt: !!this.steuer.bestaetigt };
    if (methode === 'POST' && a === 'start') return this.belegAnsicht(k.erstelle('start'));
    if (methode === 'POST' && a === 'verkauf') {
      this.pruefeVerkaufErlaubt();
      const alt = this.schonVerbucht(body.vorgang);
      if (alt) return { ...this.belegAnsicht(alt), wiederholt: true };
      const zahlungsart = ['bar', 'karte'].includes(body.zahlungsart) ? body.zahlungsart : 'bar';
      const uebergabe = ['papier', 'bildschirm', 'geteilt'].includes(body.uebergabe) ? body.uebergabe : 'papier';
      const bel = k.verkaufe(this.positionen(body.warenkorb, body.rabattProzent), {
        zahlungsart, uebergabe, training: !!body.training,
        ...(typeof body.vorgang === 'string' ? { vorgang: body.vorgang.slice(0, 64) } : {}),
        ...(body.notfallNr ? { nachgetragen: { notfallNr: String(body.notfallNr).slice(0, 40), zeit: String(body.notfallZeit || '').slice(0, 30) } } : {}),
        geraet: geraet.name,
      });
      return this.belegAnsicht(bel);
    }
    if (methode === 'POST' && a === 'storno') {
      const alt = this.schonVerbucht(body.vorgang);
      if (alt) return { ...this.belegAnsicht(alt), wiederholt: true };
      return this.belegAnsicht(k.storniere(String(body.nr), { ...(body.vorgang ? { vorgang: String(body.vorgang).slice(0, 64) } : {}), geraet: geraet.name }));
    }
    if (methode === 'GET' && a === 'belege') {
      const tag = b || R.zeitstempel(new Date()).slice(0, 10);
      return { tag, belege: k.eintraege.filter((e) => e.zeit.startsWith(tag)).map((e) => this.belegAnsicht(e)).reverse() };
    }
    if (methode === 'GET' && a === 'beleg' && b) {
      const e = k.eintraege.find((x) => x.nr === b);
      if (!e) throw new KassenFehler('Beleg nicht gefunden');
      return this.belegAnsicht(e);
    }
    if (methode === 'POST' && a === 'beleg' && b && c === 'uebergabe') {
      // Zusätzliche Übergabe (z. B. Kunde will doch Papier) – eigenes Protokoll, DEP bleibt unverändert
      const art = ['papier', 'bildschirm', 'geteilt'].includes(body.art) ? body.art : null;
      if (!art || !k.eintraege.some((x) => x.nr === b)) throw new KassenFehler('Ungültig');
      fs.appendFileSync(this.uebergabeDatei, JSON.stringify({ nr: b, art, zeit: new Date().toISOString(), geraet: geraet.name }) + '\n');
      return { ok: true };
    }
    if (methode === 'POST' && a === 'sicherung') return sichere(k, this.e.sicherungsZiel);
    if (methode === 'GET' && a === 'aufgaben') return { aufgaben: aufgaben(k, { test: this.e.modus === 'test' }) };
    if (methode === 'POST' && a === 'aufgaben' && b && c === 'erledigt') {
      if (!erledige(k, b, { geraet: geraet.name, test: this.e.modus === 'test' })) throw new KassenFehler('Diese Aufgabe kann nicht abgehakt werden');
      return { aufgaben: aufgaben(k, { test: this.e.modus === 'test' }) };
    }
    if (methode === 'POST' && a === 'nullbelege') return k.nullbelegePruefen().map((x) => this.belegAnsicht(x));
    throw new KassenFehler('Unbekannte Anfrage');
  }

  datei(res, wurzel, rel) {
    const p = path.normalize(path.join(wurzel, rel));
    if (!p.startsWith(wurzel + path.sep) || !fs.existsSync(p) || !fs.statSync(p).isFile()) return false;
    res.writeHead(200, {
      'Content-Type': TYPEN[path.extname(p).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    });
    fs.createReadStream(p).pipe(res);
    return true;
  }

  handler() {
    return (req, res) => {
      const url = new URL(req.url, 'http://x');
      const pfad = decodeURIComponent(url.pathname);
      const json = (status, obj) => {
        res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
        res.end(JSON.stringify(obj));
      };
      if (pfad.startsWith('/api/')) {
        let roh = '';
        req.on('data', (d) => { roh += d; if (roh.length > 200000) req.destroy(); });
        req.on('end', () => {
          try {
            const body = roh ? JSON.parse(roh) : {};
            const teile = pfad.slice(5).split('/').filter(Boolean);
            if (req.method === 'POST' && teile[0] === 'koppeln') return json(200, { token: this.koppeln(body.code, body.name) });
            const g = this.geraetFuer(req);
            if (!g) return json(401, { fehler: 'Gerät nicht gekoppelt' });
            if (teile[0] === 'export' && req.method === 'GET') {
              const von = url.searchParams.get('von') || undefined; const bis = url.searchParams.get('bis') || undefined;
              res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="DEP-Export-${this.kasse.kassenId}.json"`, 'Cache-Control': 'no-store' });
              return res.end(JSON.stringify(depExport(this.kasse.eintraege, { von, bis }), null, 2));
            }
            return json(200, this.api(req.method, teile, body, g));
          } catch (err) {
            const bekannt = err instanceof KassenFehler || err instanceof SyntaxError || /Sicherung|Steuersatz/.test(err.message);
            if (!bekannt) console.error(err);
            return json(bekannt ? 400 : 500, { fehler: bekannt ? err.message : 'Interner Fehler – siehe Fenster am PC' });
          }
        });
        return;
      }
      if (req.method !== 'GET') { res.writeHead(405); return res.end(); }
      const rel = pfad === '/' ? 'index.html' : pfad.slice(1);
      if (this.datei(res, path.join(this.basis, 'app'), rel)) return;
      if (GETEILT.some((r) => r.test(rel)) && this.datei(res, this.repo, rel)) return;
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Nicht gefunden');
    };
  }

  // Regelmäßig: fällige Monats-/Jahresbelege, tägliche Sicherung, Code erneuern
  zeitplan() {
    const lauf = () => {
      try { const l = this.kasse.nullbelegePruefen(); l.forEach((x) => console.log(`Erstellt: ${x.typ}-Beleg ${x.nr} für ${x.fuerMonat}`)); } catch (e) { console.error(`Monatsbeleg: ${e.message}`); }
      const st = sicherungsStand(this.datenOrdner);
      if (this.e.sicherungsZiel && (st.tage === null || st.tage >= 1)) {
        try { const i = sichere(this.kasse, this.e.sicherungsZiel); console.log(`Sicherung erstellt: ${i.ziel}`); } catch (e) { console.error(`SICHERUNG FEHLGESCHLAGEN: ${e.message}`); }
      }
      if (Date.now() > this.codeBis) { this.neuerCode(); this.zeigeCode(); }
    };
    lauf();
    return setInterval(lauf, 5 * 60 * 1000);
  }

  zeigeCode() { console.log(`Kopplungscode für ein neues Gerät: ${this.code}  (10 Minuten gültig)`); }
}

function ladeSteuersaetze(basis) {
  return JSON.parse(fs.readFileSync(path.join(basis, 'steuersaetze.json'), 'utf8'));
}

function main() {
  const e = E.lade(BASIS);
  if (!e) { console.error('Noch nicht eingerichtet. Zuerst: node src/cli.js einrichten'); process.exit(1); }
  if (e.modus !== 'test') { console.error('Bisher ist nur der Testmodus gebaut.'); process.exit(1); }
  const ordner = E.datenOrdner(BASIS);
  const signer = testSignierer({ datei: path.join(ordner, 'test-schluessel.geheim.pem') });
  const kasse = new Kasse({ ordner, kassenId: e.kassenId, aesSchluessel: E.aesSchluessel(BASIS), zaehlerLaenge: e.zaehlerLaenge, signer });
  const s = new KassenServer({ kasse, signer, einstellungen: e, steuersaetze: ladeSteuersaetze(BASIS) });
  const port = Number(process.env.KASSE_PORT || e.port || 8417);
  const host = process.env.KASSE_HOST || e.host || '0.0.0.0';
  http.createServer(s.handler()).listen(port, host, () => {
    console.log('=== Colline Registrierkasse – Kassen-Server (TESTMODUS) ===');
    console.log(`Kasse ${e.kassenId}: ${kasse.eintraege.length} Belege. Am PC öffnen: http://localhost:${port}`);
    console.log('Fenster offen lassen (minimieren ist ok).');
    s.zeigeCode();
    s.zeitplan();
  });
}

if (require.main === module) main();

module.exports = { KassenServer, ladeSteuersaetze };
