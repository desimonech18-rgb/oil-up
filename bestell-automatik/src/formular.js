"use strict";
/**
 * Formular-Bestellungen: Das Google-Skript am Formular schickt bei jeder
 * (auch bearbeiteten) Antwort eine Mail an office@ mit den Daten als Block.
 * Hier wird dieser Block gelesen – ohne KI, Feld für Feld.
 */
const { productForLabel, norm } = require("./katalog");

const SUBJECT = "[Colline-Formular]";
const START = "COLLINE-DATEN-START", END = "COLLINE-DATEN-ENDE";

function isFormMail(mail) {
  return String(mail.subject || "").includes(SUBJECT) && String(mail.text || "").includes(START);
}

/** Gibt {ok, grund} oder {ok:true, formId, edit, customer, email, items, info, unbekannt[]} */
function parseFormMail(mail, token) {
  const t = String(mail.text || "");
  const a = t.indexOf(START), b = t.indexOf(END);
  if (a < 0 || b < a) return { ok: false, grund: "Formular-Mail ohne Datenblock" };
  let data;
  try {
    data = JSON.parse(Buffer.from(t.slice(a + START.length, b).replace(/[^A-Za-z0-9+/=]/g, ""), "base64").toString("utf8"));
  } catch {
    return { ok: false, grund: "Formular-Datenblock beschädigt" };
  }
  if (!token || data.token !== token) return { ok: false, grund: "Formular-Mail mit falschem Kennwort (nicht vom eigenen Skript?)" };
  const customer = { name: "", phone: "", address: "" };
  let email = data.email || "", info = [];
  const items = [], unbekannt = [];
  for (const { q, a: ans } of data.answers || []) {
    const nq = norm(q);
    const val = Array.isArray(ans) ? ans.join(", ") : String(ans ?? "").trim();
    if (!val) continue;
    if (/menge|anzahl|stuck/.test(nq)) {
      const qty = parseInt(val.replace(/[^\d]/g, ""), 10);
      if (!(qty > 0)) continue;
      const p = productForLabel(q);
      if (p) items.push({ id: p.id, qty });
      else unbekannt.push(`${qty}× ${q}`);
    } else if (/name/.test(nq)) customer.name = val;
    else if (/telefon|handy|mobil/.test(nq)) customer.phone = val;
    else if (/e-?mail/.test(nq)) email = email || val;
    else if (/adresse|station|abteilung|anschrift/.test(nq)) customer.address = val;
    else info.push(`${q.replace(/[:\s]+$/, "")}: ${val}`);
  }
  if (unbekannt.length) info.push("Nicht zugeordnet (bitte prüfen): " + unbekannt.join(", "));
  return { ok: true, formId: data.responseId, edit: !!data.edit, customer, email, items, info: info.join("\n"), unbekannt };
}

module.exports = { isFormMail, parseFormMail, SUBJECT, START, END };
