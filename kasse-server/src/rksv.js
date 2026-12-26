'use strict';
// Kern der Registrierkasse nach RKSV / BMF-Detailspezifikation.
// Nachgebaut nach dem offiziellen BMF-Mustercode
// (github.com/BMF-RKSV-Technik/at-registrierkassen-mustercode, DemoCashBox.java,
// CryptoUtil.java, ReceiptRepresentationForSignature.java, CashBoxUtils.java).
// Keine fremden Pakete: nur Node.js-Bordmittel.

const crypto = require('node:crypto');

const JWS_HEADER_ES256 = 'eyJhbGciOiJFUzI1NiJ9'; // {"alg":"ES256"}
const AUSFALL_TEXT = 'Sicherheitseinrichtung ausgefallen';

// Spalten im maschinenlesbaren Code (Reihenfolge fix laut Detailspezifikation)
const SPALTEN = ['normal', 'ermaessigt1', 'ermaessigt2', 'null', 'besonders'];

// Steuersatz (Prozent) -> Spalte.
// 4,9 % kommt laut BMF (Info 13.03.2026, BGBl. II 134/2026) in "Betrag-Satz-Besonders",
// gemeinsam mit 19 %.
const SATZ_ZU_SPALTE = {
  '20': 'normal',
  '10': 'ermaessigt1',
  '13': 'ermaessigt2',
  '0': 'null',
  '19': 'besonders',
  '4.9': 'besonders',
};

function spalteFuerSatz(satz) {
  const s = SATZ_ZU_SPALTE[String(Number(satz))];
  if (!s) throw new Error(`Unbekannter Steuersatz: ${satz} %`);
  return s;
}

function b64(buf) { return Buffer.from(buf).toString('base64'); }
function b64url(buf) { return Buffer.from(buf).toString('base64url'); } // ohne "="
function sha256(data) { return crypto.createHash('sha256').update(data, 'utf8').digest(); }

// Cent (ganze Zahl) -> "1234,56" / "-0,50". Kein Tausenderpunkt.
function betrag(cent) {
  if (!Number.isInteger(cent)) throw new Error(`Betrag muss in ganzen Cent sein: ${cent}`);
  const neg = cent < 0;
  const a = Math.abs(cent);
  return `${neg ? '-' : ''}${Math.floor(a / 100)},${String(a % 100).padStart(2, '0')}`;
}

// Datum/Uhrzeit in österreichischer Ortszeit, Format yyyy-MM-ddTHH:mm:ss
function zeitstempel(date = new Date(), zeitzone = 'Europe/Vienna') {
  const t = new Intl.DateTimeFormat('en-CA', {
    timeZone: zeitzone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(date).reduce((o, p) => (o[p.type] = p.value, o), {});
  return `${t.year}-${t.month}-${t.day}T${t.hour}:${t.minute}:${t.second}`;
}

// Zweierkomplement eines Cent-Zählers in N Bytes (big endian)
function zweierkomplement(wert, n) {
  const big = BigInt(wert);
  const mod = 1n << BigInt(8 * n);
  const grenze = 1n << BigInt(8 * n - 1);
  if (big >= grenze || big < -grenze) throw new Error('Umsatzzähler zu groß für die gewählte Länge');
  let v = big < 0n ? big + mod : big;
  const out = Buffer.alloc(n);
  for (let i = n - 1; i >= 0; i--) { out[i] = Number(v & 0xffn); v >>= 8n; }
  return out;
}

// Verschlüsselter Umsatzzähler: AES-256-CTR (ICM),
// IV = erste 16 Bytes von SHA-256(KassenID + Belegnummer).
function verschluesselterZaehler(kassenId, belegNr, zaehlerCent, aesSchluessel, laenge = 8) {
  if (laenge < 5 || laenge > 16) throw new Error('Umsatzzähler-Länge muss 5–16 Bytes sein');
  const iv = sha256(kassenId + belegNr).subarray(0, 16);
  const daten = Buffer.alloc(16);
  zweierkomplement(zaehlerCent, laenge).copy(daten, 0);
  const c = crypto.createCipheriv('aes-256-ctr', aesSchluessel, iv);
  const enc = Buffer.concat([c.update(daten), c.final()]);
  return b64(enc.subarray(0, laenge));
}

function entschluesselterZaehler(kassenId, belegNr, wertB64, aesSchluessel) {
  const enc = Buffer.from(wertB64, 'base64');
  const iv = sha256(kassenId + belegNr).subarray(0, 16);
  const voll = Buffer.alloc(16); enc.copy(voll, 0);
  const d = crypto.createDecipheriv('aes-256-ctr', aesSchluessel, iv);
  const plain = Buffer.concat([d.update(voll), d.final()]).subarray(0, enc.length);
  let v = 0n; for (const b of plain) v = (v << 8n) | BigInt(b);
  if (plain[0] & 0x80) v -= 1n << BigInt(8 * plain.length);
  return Number(v);
}

// Verkettungswert: erste 8 Bytes SHA-256 des vorigen Belegs (JWS kompakt),
// beim Startbeleg SHA-256 der Kassen-ID.
function verkettungswert(vorigerJws, kassenId) {
  return b64(sha256(vorigerJws == null ? kassenId : vorigerJws).subarray(0, 8));
}

function belegDatenString(f) {
  return '_' + [
    f.suite, f.kassenId, f.belegNr, f.zeit,
    ...SPALTEN.map((s) => betrag(f.betraege[s] || 0)),
    f.zaehler, f.schluesselId, f.verkettung,
  ].join('_');
}

// JWS-Kompaktform bauen. signer.sign(bytes) liefert 64 Byte (r||s) oder wirft.
function signiere(datenString, signer, ausgefallen) {
  const payload = b64url(Buffer.from(datenString, 'utf8'));
  const eingabe = `${JWS_HEADER_ES256}.${payload}`;
  if (ausgefallen) return `${eingabe}.${b64url(Buffer.from(AUSFALL_TEXT, 'utf8'))}`;
  const sig = signer.sign(Buffer.from(eingabe, 'ascii'));
  if (!Buffer.isBuffer(sig) || sig.length !== 64) throw new Error('Signatur hat falsches Format');
  return `${eingabe}.${b64url(sig)}`;
}

// QR-Code-Inhalt: Belegdaten + "_" + Signatur in Base64 (nicht URL-sicher)
function qrAusJws(jws) {
  const [, p, s] = jws.split('.');
  return `${Buffer.from(p, 'base64url').toString('utf8')}_${b64(Buffer.from(s, 'base64url'))}`;
}

function istAusgefallen(jws) {
  return Buffer.from(jws.split('.')[2], 'base64url').toString('utf8') === AUSFALL_TEXT;
}

function pruefeSignatur(jws, publicKeyPem) {
  const [h, p, s] = jws.split('.');
  if (istAusgefallen(jws)) return false;
  return crypto.verify('sha256', Buffer.from(`${h}.${p}`, 'ascii'),
    { key: publicKeyPem, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url'));
}

module.exports = {
  SPALTEN, SATZ_ZU_SPALTE, AUSFALL_TEXT, spalteFuerSatz, betrag, zeitstempel,
  verschluesselterZaehler, entschluesselterZaehler, verkettungswert,
  belegDatenString, signiere, qrAusJws, istAusgefallen, pruefeSignatur, sha256,
};
