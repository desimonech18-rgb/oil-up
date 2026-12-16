"use strict";
/**
 * Eine Mail verarbeiten: Formular-Mail (ohne KI) oder normale Mail (Claude liest).
 * Ergebnis landet über den Speicher im Ordner am PC.
 */
const { isFormMail, parseFormMail } = require("./formular");
const { cleanItems } = require("./speicher");

/** Offensichtlich keine Bestellungen – gar nicht erst an Claude schicken */
function isBulk(mail) {
  const from = String(mail.from || "").toLowerCase();
  if (mail.headers && (mail.headers["list-unsubscribe"] || mail.headers["list-id"])) return "Newsletter/Verteiler";
  if (/(^|[.@])(mailer-daemon|postmaster)/.test(from)) return "Zustellfehler";
  if (/^(no-?reply|noreply|do-?not-?reply|newsletter|news|marketing|info@.*\.(?:shop|store))/.test(from)) return "automatische Absenderadresse";
  return null;
}

function sameItems(a, b) {
  const k = (x) => x.map((i) => `${i.id}:${i.qty}`).sort().join("|");
  return k(a) === k(b);
}

/**
 * @param mail {id, messageId, refs[], from, fromName, date, subject, text, headers}
 * @param ctx  {speicher, token, liest(mail, open) -> Antwort, eigeneAdressen[]}
 * @returns kurzer Text, was passiert ist
 */
async function verarbeite(mail, ctx) {
  const s = ctx.speicher;
  const key = mail.messageId || mail.id;
  if (s.seen(key)) return "schon verarbeitet";

  // ── Formular ──
  if (isFormMail(mail)) {
    const f = parseFormMail(mail, ctx.token);
    if (!f.ok) { s.toCheck(mail, f.grund); s.markSeen(key, "prüfen"); return "Bitte prüfen: " + f.grund; }
    const existing = s.byFormId(f.formId);
    const items = cleanItems(f.items);
    let res;
    if (!existing) {
      if (!items.length) { s.toCheck(mail, "Formular-Antwort ohne Produkte"); res = "Bitte prüfen: leeres Formular"; }
      else { const o = s.create({ source: "Formular", customer: f.customer, items, info: f.info, email: f.email, messageId: mail.messageId, formId: f.formId }); res = `Neu ${o.no}`; }
    } else if (existing.status !== "offen") {
      s.toCheck(mail, `Formular geändert, aber Bestellung ${existing.no} ist ${existing.status}`); res = "Bitte prüfen";
    } else if (!items.length) {
      s.cancel(existing, { messageId: mail.messageId, note: "Alle Mengen im Formular auf 0 gesetzt", source: "Formular" }); res = `Storniert ${existing.no}`;
    } else if (!sameItems(existing.items, items) || f.info !== existing.info) {
      s.update(existing, { items, customer: f.customer, info: f.info, messageId: mail.messageId, note: "Kunde hat Formular-Antwort geändert", source: "Formular" });
      res = `Geändert ${existing.no}`;
    } else res = `Unverändert ${existing.no}`;
    s.markSeen(key, res);
    return res;
  }

  // ── normale Mail ──
  const from = String(mail.from || "").toLowerCase();
  if ((ctx.eigeneAdressen || []).includes(from)) { s.markSeen(key, "eigene Mail"); return "übersprungen: eigene Mail"; }
  const bulk = isBulk(mail);
  if (bulk) { s.markSeen(key, "übersprungen"); return "übersprungen: " + bulk; }

  // Offene Bestellungen dieses Kunden: gleiche Adresse oder Antwort auf eine frühere Bestell-Mail
  const open = s.openFor(from);
  const viaThread = s.byMessageRef(mail.refs || []);
  if (viaThread && viaThread.status === "offen" && !open.includes(viaThread)) open.push(viaThread);

  const a = await ctx.liest(mail, open); // kann werfen (retry) → Mail bleibt ungesehen
  let res;
  const items = cleanItems((a.positionen_gesamt || []).map((p) => ({ id: p.id, qty: p.menge })));
  const dropped = (a.positionen_gesamt || []).length !== items.length;
  const customer = { name: a.kunde_name || mail.fromName || "", phone: a.kunde_telefon, address: a.kunde_adresse };
  const note = a.aenderung_kurz || "";

  if (a.art === "keine_bestellung") res = "keine Bestellung";
  else if (a.art === "unklar" || a.unsicher_weil || dropped) {
    s.toCheck(mail, a.unsicher_weil || (dropped ? "Unbekanntes Produkt oder ungültige Menge" : "Nicht eindeutig"));
    res = "Bitte prüfen";
  } else if (a.art === "neue_bestellung") {
    if (!items.length) { s.toCheck(mail, "Bestellung ohne erkennbare Produkte"); res = "Bitte prüfen"; }
    else { const o = s.create({ source: "E-Mail", customer, items, info: a.hinweis, email: from, messageId: mail.messageId, note }); res = `Neu ${o.no}`; }
  } else if (a.art === "aenderung" || a.art === "storno") {
    const target = open.find((o) => o.no === a.bestellnummer) || (open.length === 1 && !a.bestellnummer ? open[0] : null);
    if (!target) { s.toCheck(mail, `${a.art === "storno" ? "Storno" : "Änderung"}, aber keine passende offene Bestellung gefunden`); res = "Bitte prüfen"; }
    else if (a.art === "storno") { s.cancel(target, { messageId: mail.messageId, note, source: "E-Mail" }); res = `Storniert ${target.no}`; }
    else if (!items.length) { s.toCheck(mail, "Änderung ergibt eine leere Bestellung – Storno?"); res = "Bitte prüfen"; }
    else {
      if (!target.emails.includes(from)) target.emails.push(from);
      s.update(target, { items, customer, info: a.hinweis, messageId: mail.messageId, note, source: "E-Mail" });
      res = `Geändert ${target.no}`;
    }
  } else { s.toCheck(mail, "Unbekannte Antwort"); res = "Bitte prüfen"; }
  s.markSeen(key, res);
  return res;
}

module.exports = { verarbeite, isBulk };
