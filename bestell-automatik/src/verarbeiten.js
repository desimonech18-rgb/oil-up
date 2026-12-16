"use strict";
/**
 * Eine Mail verarbeiten: Formular-Mail (ohne KI) oder normale Mail (Claude liest).
 * Ergebnis landet über den Speicher im Ordner am PC.
 */
const { isFormMail, parseFormMail } = require("./formular");
const { cleanItems, cleanCustomer } = require("./speicher");

/** Offensichtlich keine Bestellungen – gar nicht erst an Claude schicken */
function isBulk(mail) {
  const from = String(mail.from || "").toLowerCase();
  const h = mail.headers || {};
  if (h["list-unsubscribe"] || h["list-id"]) return "Newsletter/Verteiler";
  if (h["auto-submitted"] && !/^no$/i.test(h["auto-submitted"])) return "automatisch erzeugte Mail";
  if (/^(mailer-daemon|postmaster)@/.test(from)) return "Zustellfehler";
  if (/^(no-?reply|noreply|do-?not-?reply|newsletter|news|marketing)@/.test(from)) return "automatische Absenderadresse";
  return null;
}

/**
 * Absender echt? Liest den Authentication-Results-Kopf, den der Mailserver von
 * office@ einträgt. true = bestätigt, false = Prüfung fehlgeschlagen,
 * null = nicht prüfbar (Kopf fehlt).
 */
function senderVerified(mail, authservId) {
  // Nur der OBERSTE Prüfkopf zählt – den trägt der eigene Mailserver ein.
  // Weitere (auch vom Absender selbst beigelegte) Köpfe werden ignoriert.
  const ar = String((mail.headers || {})["authentication-results"] || "").toLowerCase().trim();
  if (!ar) return authservId ? false : null;
  // Mailserver-Name eingetragen, aber oberster Kopf stammt nicht von ihm → nicht bestätigt
  if (authservId && !ar.startsWith(String(authservId).toLowerCase())) return false;
  const domain = String(mail.from || "").split("@")[1] || "";
  if (/\b(dmarc|dkim|spf)=(fail|softfail|permerror)\b/.test(ar) && !/dmarc=pass/.test(ar)) return false;
  const dm = ar.match(/dmarc=pass[^;]*header\.from=([a-z0-9.-]+)/);
  if (dm) return dm[1] === domain;
  const dk = ar.match(/dkim=pass[^;]*header\.(?:d|i)=@?([a-z0-9.-]+)/);
  if (dk && (domain === dk[1] || domain.endsWith("." + dk[1]))) return true;
  if (/dmarc=pass/.test(ar)) return true;
  return false;
}

/** Inhalt prüfen: echtes PDF bzw. Sicherung dieser App */
function tagesDateiOk(f) {
  if (/\.pdf$/.test(f.name)) return f.content.slice(0, 5).toString("latin1") === "%PDF-";
  try { const d = JSON.parse(f.content.toString("utf8")); return d && d.app === "colline-lieferschein" && Array.isArray(d.orders); }
  catch { return false; }
}

function tagesabschluss(mail, ctx, from) {
  const s = ctx.speicher;
  const erlaubt = [...(ctx.eigeneAdressen || []), ...(ctx.appAdressen || [])];
  if (!erlaubt.includes(from)) {
    s.toCheck(mail, "Tagesabschluss-Dateien von einer Adresse, die nicht als App-Absender eingetragen ist – NICHT abgelegt");
    return "Bitte prüfen: Tagesabschluss von fremder Adresse";
  }
  // Absender-Prüfung des Mailservers: wenn eingerichtet, muss sie bestätigen; fehlgeschlagen → nie ablegen
  const echt = senderVerified(mail, ctx.authservId);
  if (echt === false || (ctx.authservId && echt !== true)) {
    s.toCheck(mail, "Tagesabschluss NICHT abgelegt: Absender-Prüfung des Mailservers fehlgeschlagen (möglicherweise gefälscht)");
    return "Bitte prüfen: Tagesabschluss nicht bestätigt";
  }
  const gut = mail.files.filter(tagesDateiOk);
  const schlecht = mail.files.filter((f) => !gut.includes(f));
  gut.forEach((f) => s.tagesDatei(f.name, f.content));
  if (schlecht.length) s.toCheck(mail, `Tagesabschluss: ${schlecht.map((f) => f.name).join(", ")} ist beschädigt oder keine Datei der App – nicht abgelegt`);
  return gut.length ? `Tagesabschluss abgelegt: ${gut.map((f) => f.name).join(", ")}` : "Bitte prüfen: Tagesabschluss ohne gültige Dateien";
}

function sameItems(a, b) {
  const k = (x) => x.map((i) => `${i.id}:${i.qty}`).sort().join("|");
  return k(a) === k(b);
}

/**
 * @param mail {id, messageId, refs[], from, fromName, date, subject, text, headers, attachments[]}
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
    const fm = { ...mail, source: "Formular" };
    if (!f.ok) { s.toCheck(fm, f.grund, f.text || ""); s.markSeen(key, "prüfen"); return "Bitte prüfen: " + f.grund; }
    const existing = s.byFormId(f.formId);
    const items = cleanItems(f.items);
    let res;
    const sameCustomer = existing && JSON.stringify(cleanCustomer(f.customer)) === JSON.stringify(existing.customer);
    // Älter nur, wenn nichts dagegen spricht: Zähler kleiner UND Zeitstempel nicht neuer
    // (setzt jemand das Skript neu auf, beginnt der Zähler wieder bei 1 – dann entscheidet die Zeit)
    const tsAelter = !(f.ts && existing && existing.formTs) || f.ts <= existing.formTs;
    const aelter = existing && (f.stand && existing.formStand ? f.stand <= existing.formStand && tsAelter : (f.ts && existing.formTs && f.ts <= existing.formTs));
    if (aelter) {
      res = `Älterer Formular-Stand ignoriert (${existing.no})`;
    } else if (!existing) {
      if (!items.length) { s.toCheck(fm, "Formular-Antwort ohne (erkennbare) Produkte", f.text); res = "Bitte prüfen: leeres Formular"; }
      else {
        const o = s.create({ source: "Formular", customer: f.customer, items, info: f.info, email: f.email, messageId: mail.messageId, formId: f.formId, formTs: f.ts, formStand: f.stand });
        if (f.probleme.length) s.toCheck(fm, `Bestellung ${o.no} angelegt, aber: ${f.probleme.join("; ")}`, f.text);
        res = `Neu ${o.no}`;
      }
    } else if (existing.status !== "offen") {
      s.toCheck(fm, `Formular geändert, aber Bestellung ${existing.no} ist ${existing.status}`, f.text); res = "Bitte prüfen";
    } else if (!items.length && !f.probleme.length) {
      s.cancel(existing, { messageId: mail.messageId, note: "Alle Mengen im Formular auf 0 gesetzt", source: "Formular" }); res = `Storniert ${existing.no}`;
    } else if (!items.length) {
      s.toCheck(fm, `Formular zu ${existing.no} geändert, aber Produkte nicht erkennbar: ${f.probleme.join("; ")}`, f.text); res = "Bitte prüfen";
    } else if (!sameItems(existing.items, items) || f.info !== existing.info || !sameCustomer) {
      s.update(existing, { items, customer: f.customer, replaceCustomer: true, info: f.info, messageId: mail.messageId, formTs: f.ts, formStand: f.stand, note: "Kunde hat Formular-Antwort geändert", source: "Formular" });
      if (f.probleme.length) s.toCheck(fm, `Bestellung ${existing.no} geändert, aber: ${f.probleme.join("; ")}`, f.text);
      res = `Geändert ${existing.no}`;
    } else res = `Unverändert ${existing.no}`;
    s.markSeen(key, res);
    return res;
  }

  // ── Tagesabschluss aus der Lieferschein-App (Tagesübersicht + Sicherung) ──
  const from = String(mail.from || "").toLowerCase();
  if ((mail.files || []).length) {
    const res = tagesabschluss(mail, ctx, from);
    s.markSeen(key, res);
    return res;
  }

  // ── normale Mail ──
  if ((ctx.eigeneAdressen || []).includes(from)) { s.markSeen(key, "eigene Mail"); return "übersprungen: eigene Mail"; }
  const bulk = isBulk(mail);
  if (bulk) { s.ignored(mail, bulk); s.markSeen(key, "übersprungen"); return "übersprungen: " + bulk; }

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

  if (a.art === "keine_bestellung") { s.ignored(mail, "keine Bestellung (Claude)" + ((mail.attachments || []).length ? " – hat Anhang: " + mail.attachments.join(", ") : "")); res = "keine Bestellung"; }
  else if (a.art === "unklar" || a.unsicher_weil || dropped) {
    s.toCheck(mail, a.unsicher_weil || (dropped ? "Unbekanntes Produkt oder ungültige Menge" : "Nicht eindeutig"));
    res = "Bitte prüfen";
  } else if (a.art === "neue_bestellung") {
    if (!items.length) { s.toCheck(mail, "Bestellung ohne erkennbare Produkte"); res = "Bitte prüfen"; }
    else { const o = s.create({ source: "E-Mail", customer, items, info: a.hinweis, email: from, messageId: mail.messageId, note }); res = `Neu ${o.no}`; }
  } else if (a.art === "aenderung" || a.art === "storno") {
    const was = a.art === "storno" ? "Storno" : "Änderung";
    const target = open.find((o) => o.no === a.bestellnummer);
    const echt = senderVerified(mail, ctx.authservId);
    if (!target) { s.toCheck(mail, `${was}, aber keine eindeutig passende offene Bestellung dieses Absenders gefunden`); res = "Bitte prüfen"; }
    else if (echt === false) { s.toCheck(mail, `${was} zu ${target.no} NICHT übernommen: Absender-Prüfung des Mailservers fehlgeschlagen (möglicherweise gefälscht)`); res = "Bitte prüfen"; }
    else if (a.art === "storno") { s.cancel(target, { messageId: mail.messageId, note, source: "E-Mail" }); res = `Storniert ${target.no}`; }
    else if (!items.length) { s.toCheck(mail, "Änderung ergibt eine leere Bestellung – Storno?"); res = "Bitte prüfen"; }
    else {
      s.update(target, { items, customer, info: a.hinweis || undefined, messageId: mail.messageId, note, source: "E-Mail" });
      res = `Geändert ${target.no}`;
    }
    if (echt === null && /^(Geändert|Storniert)/.test(res)) res += " (Absender nicht prüfbar)";
  } else { s.toCheck(mail, "Unbekannte Antwort"); res = "Bitte prüfen"; }
  s.markSeen(key, res);
  return res;
}

module.exports = { verarbeite, isBulk, senderVerified };
