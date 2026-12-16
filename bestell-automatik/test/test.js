"use strict";
/* Tests ohne Internet: Claude wird durch feste Antworten ersetzt. */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Speicher } = require("../src/speicher");
const { verarbeite } = require("../src/verarbeiten");
const { toMail } = require("../src/mail");
const { START, END } = require("../src/formular");

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log("PASS", m); } else { fail++; console.log("FAIL", m); } };

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "colline-test-"));
const s = new Speicher(path.join(dir, "Bestellungen 2027"), 2027);
const TOKEN = "geheim123";
const files = (sub) => fs.readdirSync(path.join(s.ordner, sub)).filter((f) => !fs.statSync(path.join(s.ordner, sub, f)).isDirectory());

function formMail(id, responseId, answers, token = TOKEN) {
  const block = Buffer.from(JSON.stringify({ token, responseId, answers, email: "kunde@example.org" })).toString("base64").replace(/(.{76})/g, "$1\n");
  return { id, messageId: `<${id}@x>`, refs: [], from: "office@colline-d-ulivi.com", subject: "[Colline-Formular] Neue Bestellung",
    text: `Automatisch\n\n${START}\n${block}\n${END}\n` };
}

// Feste "Claude"-Antworten je Mail-ID
const antworten = {};
const A = (o) => ({ art: "neue_bestellung", bestellnummer: "", kunde_name: "", kunde_telefon: "", kunde_adresse: "", positionen_gesamt: [], aenderung_kurz: "", hinweis: "", unsicher_weil: "", ...o });
const ctx = { speicher: s, token: TOKEN, eigeneAdressen: ["office@colline-d-ulivi.com"], liest: async (mail, open) => { ctx.lastOpen = open; return antworten[mail.id]; } };

(async () => {
  // 1 Formular neu
  let r = await verarbeite(formMail("f1", "R1", [
    { q: "Name (Vor- und Nachname)", a: "Maria Muster" }, { q: "Telefonnummer (für Rückfragen)", a: "0650 111" },
    { q: "Olivenöl 1 L (€ 19,00) – Menge:", a: "2" }, { q: "Zitrone 0,25 L (€ 12,00) – Menge", a: "1" },
    { q: "Geschenk A (5 Sorten) € 28,00 – Menge:", a: "" }, { q: "Anmerkung", a: "Abholung Station 3" }]), ctx);
  ok(r === "Neu B27-001", "Formular → neue Bestellung B27-001 (" + r + ")");
  ok(files("Lieferscheine").includes("B27-001 Maria Muster.pdf"), "Lieferschein-PDF angelegt");
  const pdf = fs.readFileSync(path.join(s.ordner, "Lieferscheine", "B27-001 Maria Muster.pdf"), "latin1");
  ok((pdf.match(/\/Type \/Page\b/g) || []).length === 2, "PDF hat 2 Seiten (Original + Kopie)");
  ok(s.byNo("B27-001").items.length === 2, "2 Positionen");

  // 2 gleiche Mail nochmal → nichts doppelt
  r = await verarbeite(formMail("f1", "R1", []), ctx);
  ok(r === "schon verarbeitet", "Doppelte Mail wird nicht doppelt verarbeitet");

  // 3 Formular-Antwort bearbeitet → Version 2
  r = await verarbeite(formMail("f2", "R1", [
    { q: "Name (Vor- und Nachname)", a: "Maria Muster" }, { q: "Olivenöl 1 L (€ 19,00) – Menge:", a: "3" },
    { q: "Anmerkung", a: "Abholung Station 3" }]), ctx);
  ok(r === "Geändert B27-001", "Formular bearbeitet → Änderung (" + r + ")");
  ok(fs.readdirSync(path.join(s.ordner, "Lieferscheine", "Ältere Versionen")).includes("B27-001 Maria Muster (Version 1).pdf"), "alte Version aufbewahrt");
  ok(s.byNo("B27-001").items.length === 1 && s.byNo("B27-001").items[0].qty === 3, "neue Mengen übernommen");

  // 4 Falsches Kennwort
  r = await verarbeite(formMail("f3", "R9", [{ q: "Olivenöl 1 L – Menge", a: "1" }], "falsch"), ctx);
  ok(r.startsWith("Bitte prüfen"), "Formular-Mail mit falschem Kennwort wird nicht übernommen");

  // 5 E-Mail-Bestellung
  antworten.m1 = A({ kunde_name: "Hans Huber", positionen_gesamt: [{ id: "OEL-NATUR-5000", menge: 1 }, { id: "GIFT-C", menge: 2 }], aenderung_kurz: "1× 5 L, 2× Geschenk C" });
  r = await verarbeite({ id: "m1", messageId: "<m1@x>", refs: [], from: "hans@example.org", fromName: "Hans Huber", subject: "Bestellung", text: "Bitte 1x 5L und 2x Geschenk C" }, ctx);
  ok(r === "Neu B27-002", "E-Mail → neue Bestellung (" + r + ")");

  // 6 Nachmail gleicher Absender: Änderung
  antworten.m2 = A({ art: "aenderung", bestellnummer: "B27-002", positionen_gesamt: [{ id: "OEL-NATUR-5000", menge: 2 }, { id: "GIFT-C", menge: 2 }], aenderung_kurz: "noch 1× 5 L dazu" });
  r = await verarbeite({ id: "m2", messageId: "<m2@x>", refs: [], from: "Hans@Example.org", fromName: "Hans", subject: "Nachtrag", text: "Noch einen 5L dazu bitte" }, ctx);
  ok(r === "Geändert B27-002", "Nachmail → Änderung übernommen (" + r + ")");
  ok(ctx.lastOpen.length === 1 && ctx.lastOpen[0].no === "B27-002", "Claude bekam die offene Bestellung des Absenders");
  ok(s.byNo("B27-002").items.find((i) => i.id === "OEL-NATUR-5000").qty === 2, "Menge 5 L jetzt 2");

  // 7 Antwort von anderer Adresse, aber im selben Mail-Verlauf
  antworten.m3 = A({ art: "aenderung", bestellnummer: "B27-002", positionen_gesamt: [{ id: "OEL-NATUR-5000", menge: 2 }], aenderung_kurz: "Geschenk C weg" });
  r = await verarbeite({ id: "m3", messageId: "<m3@x>", refs: ["<m2@x>"], from: "frau.huber@example.org", subject: "Re: Nachtrag", text: "Die Geschenke doch nicht" }, ctx);
  ok(r === "Geändert B27-002", "Änderung über Mail-Verlauf erkannt (" + r + ")");

  // 8 Unklar → Bitte prüfen, nichts geändert
  antworten.m4 = A({ art: "unklar", unsicher_weil: "Größe fehlt" });
  r = await verarbeite({ id: "m4", messageId: "<m4@x>", refs: [], from: "x@example.org", subject: "Öl", text: "Ich hätte gern Öl" }, ctx);
  ok(r === "Bitte prüfen" && files("Bitte prüfen").length >= 2, "Unklare Mail landet in 'Bitte prüfen'");

  // 9 Erfundene Produkt-ID → Bitte prüfen
  antworten.m5 = A({ positionen_gesamt: [{ id: "GIBTS-NICHT", menge: 1 }] });
  r = await verarbeite({ id: "m5", messageId: "<m5@x>", refs: [], from: "y@example.org", subject: "B", text: "..." }, ctx);
  ok(r === "Bitte prüfen", "Unbekanntes Produkt wird nicht übernommen");

  // 10 Storno
  antworten.m6 = A({ art: "storno", bestellnummer: "B27-002" });
  r = await verarbeite({ id: "m6", messageId: "<m6@x>", refs: [], from: "hans@example.org", subject: "Storno", text: "Bitte alles stornieren" }, ctx);
  ok(r === "Storniert B27-002" && files("Storniert").length === 1, "Storno → PDF nach 'Storniert' verschoben");

  // 11 Newsletter wird gar nicht an Claude geschickt
  r = await verarbeite({ id: "n1", messageId: "<n1@x>", refs: [], from: "news@shop.example", subject: "Angebote", text: "...", headers: { "list-unsubscribe": "<x>" } }, ctx);
  ok(r.startsWith("übersprungen"), "Newsletter übersprungen");

  // 12 Excel-Schutz im Protokoll
  antworten.m7 = A({ kunde_name: "=HYPERLINK(\"x\")", positionen_gesamt: [{ id: "OEL-NATUR-250", menge: 1 }] });
  await verarbeite({ id: "m7", messageId: "<m7@x>", refs: [], from: "z@example.org", subject: "B", text: "..." }, ctx);
  s.writeOverview(); s.save();
  const prot = fs.readFileSync(path.join(s.ordner, "Protokoll.csv"), "utf8");
  ok(prot.includes("\"'=HYPERLINK") && !prot.includes(";\"=HYPERLINK"), "Formel aus Kundentext wird in Excel nicht ausgeführt");
  ok(fs.existsSync(path.join(s.ordner, "Übersicht.csv")), "Übersicht.csv geschrieben");

  // 13 Speicher neu laden
  const s2 = new Speicher(s.ordner, 2027);
  ok(s2.data.orders.length === 3 && s2.seen("<m1@x>"), "Speicher übersteht Neustart");

  // 14 Mail einlesen (Rohformat)
  const raw = Buffer.from("From: Anna <anna@example.org>\r\nTo: office@colline-d-ulivi.com\r\nSubject: Bestellung\r\nMessage-ID: <a1@x>\r\nIn-Reply-To: <m1@x>\r\nContent-Type: text/html; charset=utf-8\r\n\r\n<p>2x Zitrone&nbsp;0,25</p>");
  const m = await toMail(7, raw);
  ok(m.from === "anna@example.org" && m.refs.includes("<m1@x>") && m.text.includes("2x Zitrone 0,25"), "Rohe Mail korrekt gelesen (HTML → Text)");

  console.log(`\n${pass} PASS, ${fail} FAIL  (Testordner: ${dir})`);
  process.exit(fail ? 1 : 0);
})();
