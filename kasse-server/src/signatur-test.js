'use strict';
// NUR FÜR TESTS: Software-Schlüssel statt A-Trust-Karte.
// Belege damit sind für das Finanzamt NICHT gültig. Später wird dieses Modul
// durch die Kartenleser-Anbindung ersetzt (gleiche Schnittstelle).
//
// Schnittstelle eines Signierers:
//   suite          z. B. "R1-AT0" (Test / geschlossenes System) – A-Trust-Karte: "R1-AT1"
//   schluesselId   Zertifikat-Seriennummer bzw. Schlüssel-ID
//   sign(bytes)    -> Buffer mit 64 Byte (r||s, ES256), wirft bei Ausfall
//   publicKeyPem   zum Prüfen
//   zertifikatB64  DER-Zertifikat in Base64 ("" wenn keines)

const crypto = require('node:crypto');
const fs = require('node:fs');

function testSignierer({ datei, schluesselId = 'U:ATU00000000-TEST1', suite = 'R1-AT0' } = {}) {
  let privat;
  if (datei && fs.existsSync(datei)) {
    privat = crypto.createPrivateKey(fs.readFileSync(datei, 'utf8'));
  } else {
    privat = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey;
    if (datei) fs.writeFileSync(datei, privat.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
  }
  const oeffentlich = crypto.createPublicKey(privat);
  let kaputt = false; // für Ausfall-Tests
  return {
    suite,
    schluesselId,
    test: true,
    zertifikatB64: '',
    publicKeyPem: oeffentlich.export({ type: 'spki', format: 'pem' }),
    publicKeyDerB64: oeffentlich.export({ type: 'spki', format: 'der' }).toString('base64'),
    setzeAusfall(v) { kaputt = !!v; },
    sign(bytes) {
      if (kaputt) throw new Error('Test-Signatur absichtlich ausgefallen');
      return crypto.sign('sha256', bytes, { key: privat, dsaEncoding: 'ieee-p1363' });
    },
  };
}

module.exports = { testSignierer };
