"use strict";
/**
 * Formular-Bestellungen: Das Google-Skript am Formular schickt bei jeder
 * (auch bearbeiteten) Antwort eine Mail an office@ mit den Daten als Block.
 * Hier wird dieser Block gelesen – ohne KI, Feld für Feld.
 *
 * Echtheit: Der Block ist mit dem KENNWORT unterschrieben (HMAC-SHA256).
 * Das Kennwort selbst steht NICHT in der Mail.
 */
const crypto = require("crypto");
const { productForLabel, norm } = require("./katalog");

const SUBJECT = "[Colline-Formular]";
const START = "COLLINE-DATEN-START", END = "COLLINE-DATEN-ENDE";

function isFormMail(mail) {
  return String(mail.subject || "").includes(SUBJECT) && String(mail.text || "").includes(START);
}

function sign(payloadB64, key) {
  return crypto.createHmac("sha256", key).update(payloadB64, "utf8").digest("base64");
}

/** Lesbare Fassung der Antworten (für "Bitte prüfen") */
function answersText(data) {
  return (data.answers || [])
    .map(({ q, a }) => `${q}: ${Array.isArray(a) ? a.join(", ") : a ?? ""}`)
    .filter((l) => !/:\s*$/.test(l)).join("\r\n");
}

/** Gibt {ok:false, grund, text?} oder {ok:true, formId, ts, customer, email, items, info, probleme[], text} */
function parseFormMail(mail, key) {
  const t = String(mail.text || "");
  const a = t.indexOf(START), b = t.indexOf(END);
  if (a < 0 || b < a) return { ok: false, grund: "Formular-Mail ohne Datenblock" };
  const block = t.slice(a + START.length, b);
  const m = block.match(/DATEN:([A-Za-z0-9+/=\s]+?)SIGNATUR:([A-Za-z0-9+/=]+)/);
  if (!m) return { ok: false, grund: "Formular-Datenblock beschädigt" };
  const payload = m[1].replace(/\s+/g, "");
  const want = sign(payload, String(key || ""));
  if (!key || want.length !== m[2].length || !crypto.timingSafeEqual(Buffer.from(want), Buffer.from(m[2]))) {
    return { ok: false, grund: "Formular-Mail nicht echt (Unterschrift passt nicht zum KENNWORT)", text: "(Inhalt aus Sicherheitsgründen nicht übernommen)" };
  }
  let data;
  try { data = JSON.parse(Buffer.from(payload, "base64").toString("utf8")); }
  catch { return { ok: false, grund: "Formular-Datenblock beschädigt" }; }

  const customer = { name: "", phone: "", address: "" };
  let email = data.email || "", vorname = "", nachname = "";
  const info = [], items = [], probleme = [];
  for (const { q, a: ans } of data.answers || []) {
    const nq = norm(q);
    const val = Array.isArray(ans) ? ans.join(", ") : String(ans ?? "").trim();
    if (!val) continue;
    if (/menge|anzahl|stuck/.test(nq)) {
      if (!/^\s*\d{1,3}\s*$/.test(val)) { if (!/^\s*0+\s*$/.test(val)) probleme.push(`Menge nicht eindeutig: "${val}" bei ${q}`); continue; }
      const qty = parseInt(val, 10);
      if (!(qty > 0)) continue;
      const p = productForLabel(q);
      if (p) items.push({ id: p.id, qty });
      else probleme.push(`Produkt nicht zugeordnet: ${qty}× ${q}`);
    } else if (/vorname/.test(nq)) vorname = val;
    else if (/nachname|familienname/.test(nq)) nachname = val;
    else if (/name/.test(nq)) customer.name = val;
    else if (/telefon|handy|mobil/.test(nq)) customer.phone = val;
    else if (/e-?mail/.test(nq)) email = email || val;
    else if (/adresse|station|abteilung|anschrift/.test(nq)) customer.address = val;
    else info.push(`${q.replace(/[:\s]+$/, "")}: ${val}`);
  }
  if (!customer.name) customer.name = [vorname, nachname].filter(Boolean).join(" ");
  if (probleme.length) info.push("ACHTUNG – fehlt evtl. auf dem Lieferschein: " + probleme.join("; "));
  return { ok: true, formId: data.responseId, ts: Number(data.ts) || 0, stand: Number(data.stand) || 0, customer, email,
    items, info: info.join("\n"), probleme, text: answersText(data) };
}

module.exports = { isFormMail, parseFormMail, sign, SUBJECT, START, END };
