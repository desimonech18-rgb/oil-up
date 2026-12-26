'use strict';
// DEP-Export im Format der BMF-Detailspezifikation:
// { "Belege-Gruppe": [ { "Signaturzertifikat", "Zertifizierungsstellen", "Belege-kompakt": [JWS...] } ] }
// Eine neue Gruppe beginnt, wenn sich der Signaturschlüssel ändert (z. B. Kartentausch).

function depExport(eintraege, { von, bis, zertifikate = {} } = {}) {
  const gruppen = [];
  let aktuell = null;
  for (const e of eintraege) {
    const datum = e.zeit.slice(0, 10);
    if (von && datum < von) continue;
    if (bis && datum > bis) continue;
    if (!aktuell || aktuell.id !== e.schluesselId) {
      const z = zertifikate[e.schluesselId] || {};
      aktuell = {
        id: e.schluesselId,
        g: { 'Signaturzertifikat': z.zertifikat || '', 'Zertifizierungsstellen': z.ketten || [], 'Belege-kompakt': [] },
      };
      gruppen.push(aktuell);
    }
    aktuell.g['Belege-kompakt'].push(e.jws);
  }
  return { 'Belege-Gruppe': gruppen.map((x) => x.g) };
}

// Nur für das BMF-Prüftool (enthält den AES-Schlüssel!) – NIE weitergeben.
function pruefMaterial(aesB64, signierer) {
  const map = {};
  for (const s of signierer) {
    map[s.schluesselId] = s.zertifikatB64
      ? { id: s.schluesselId, signatureDeviceType: 'CERTIFICATE', signatureCertificateOrPublicKey: s.zertifikatB64 }
      : { id: s.schluesselId, signatureDeviceType: 'PUBLIC_KEY', signatureCertificateOrPublicKey: s.publicKeyDerB64 };
  }
  return { base64AESKey: aesB64, certificateOrPublicKeyMap: map };
}

module.exports = { depExport, pruefMaterial };
