"use strict";
/* Tests ohne Internet: Claude wird durch feste Antworten ersetzt. */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Speicher } = require("../src/speicher");
const { verarbeite } = require("../src/verarbeiten");
const { toMail } = require("../src/mail");
const { START, END, sign } = require("../src/formular");
const { productForLabel } = require("../src/katalog");
const { durchlauf, sperre } = require("../src/main");

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log("PASS", m); } else { fail++; console.log("FAIL", m); } };

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "colline-test-"));
const s = new Speicher(path.join(dir, "Bestellungen 2027"), 2027);
const TOKEN = "geheim123";
const files = (sub) => fs.readdirSync(path.join(s.ordner, sub)).filter((f) => !fs.statSync(path.join(s.ordner, sub, f)).isDirectory());

let formTs = 1000;
function formMail(id, responseId, answers, token = TOKEN, ts = ++formTs, stand) {
  const payload = Buffer.from(JSON.stringify({ responseId, ts, stand, answers, email: "kunde@example.org" })).toString("base64");
  return { id, messageId: `<${id}@x>`, refs: [], from: "office@colline-d-ulivi.com", subject: "[Colline-Formular] Neue Bestellung",
    text: `Automatisch\n\n${START}\nDATEN:\n${payload.replace(/(.{76})/g, "$1\n")}\nSIGNATUR:${sign(payload, token)}\n${END}\n` };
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
  s.commit();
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
  s.commit();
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
  ok(r.startsWith("Geändert B27-002"), "Nachmail → Änderung übernommen (" + r + ")");
  ok(ctx.lastOpen.length === 1 && ctx.lastOpen[0].no === "B27-002", "Claude bekam die offene Bestellung des Absenders");
  ok(s.byNo("B27-002").items.find((i) => i.id === "OEL-NATUR-5000").qty === 2, "Menge 5 L jetzt 2");

  // 7 Antwort von anderer Adresse, aber im selben Mail-Verlauf
  antworten.m3 = A({ art: "aenderung", bestellnummer: "B27-002", positionen_gesamt: [{ id: "OEL-NATUR-5000", menge: 2 }], aenderung_kurz: "Geschenk C weg" });
  r = await verarbeite({ id: "m3", messageId: "<m3@x>", refs: ["<m2@x>"], from: "frau.huber@example.org", subject: "Re: Nachtrag", text: "Die Geschenke doch nicht" }, ctx);
  ok(r.startsWith("Geändert B27-002"), "Änderung über Mail-Verlauf erkannt (" + r + ")");

  // 8 Unklar → Bitte prüfen, nichts geändert
  antworten.m4 = A({ art: "unklar", unsicher_weil: "Größe fehlt" });
  r = await verarbeite({ id: "m4", messageId: "<m4@x>", refs: [], from: "x@example.org", subject: "Öl", text: "Ich hätte gern Öl" }, ctx);
  s.commit();
  ok(r === "Bitte prüfen" && files("Bitte prüfen").length >= 2, "Unklare Mail landet in 'Bitte prüfen'");

  // 9 Erfundene Produkt-ID → Bitte prüfen
  antworten.m5 = A({ positionen_gesamt: [{ id: "GIBTS-NICHT", menge: 1 }] });
  r = await verarbeite({ id: "m5", messageId: "<m5@x>", refs: [], from: "y@example.org", subject: "B", text: "..." }, ctx);
  ok(r === "Bitte prüfen", "Unbekanntes Produkt wird nicht übernommen");

  // 10 Storno
  antworten.m6 = A({ art: "storno", bestellnummer: "B27-002" });
  r = await verarbeite({ id: "m6", messageId: "<m6@x>", refs: [], from: "hans@example.org", subject: "Storno", text: "Bitte alles stornieren" }, ctx);
  s.commit();
  ok(r.startsWith("Storniert B27-002") && files("Storniert").length === 1, "Storno → PDF nach 'Storniert' verschoben");

  // 11 Newsletter wird gar nicht an Claude geschickt
  r = await verarbeite({ id: "n1", messageId: "<n1@x>", refs: [], from: "news@shop.example", subject: "Angebote", text: "...", headers: { "list-unsubscribe": "<x>" } }, ctx);
  ok(r.startsWith("übersprungen"), "Newsletter übersprungen");

  // 12 Excel-Schutz im Protokoll
  antworten.m7 = A({ kunde_name: "=HYPERLINK(\"x\")", positionen_gesamt: [{ id: "OEL-NATUR-250", menge: 1 }] });
  await verarbeite({ id: "m7", messageId: "<m7@x>", refs: [], from: "z@example.org", subject: "B", text: "..." }, ctx);
  s.writeOverview(); s.commit();
  const prot = fs.readFileSync(path.join(s.ordner, "Protokoll.csv"), "utf8");
  ok(prot.includes("\"'=HYPERLINK") && !prot.includes(";\"=HYPERLINK"), "Formel aus Kundentext wird in Excel nicht ausgeführt");
  ok(fs.existsSync(path.join(s.ordner, "Übersicht.csv")), "Übersicht.csv geschrieben");

  // 13 Speicher neu laden
  const s2 = new Speicher(s.ordner, 2027);
  ok(s2.data.orders.length === 3 && s2.seen("<m1@x>"), "Speicher übersteht Neustart");

  // 14 Mail einlesen (Rohformat)
  const raw = Buffer.from("From: Anna <anna@example.org>\r\nTo: office@colline-d-ulivi.com\r\nSubject: Bestellung\r\nMessage-ID: <a1@x>\r\nIn-Reply-To: <m1@x>\r\nContent-Type: text/html; charset=utf-8\r\n\r\n<p>2x Zitrone&nbsp;0,25</p>");
  const m = await toMail(7, raw, "1");
  ok(m.from === "anna@example.org" && m.refs.includes("<m1@x>") && m.text.includes("2x Zitrone 0,25"), "Rohe Mail korrekt gelesen (HTML → Text)");

  // 15 Formular: Kennwort steht nicht in der Mail
  ok(!formMail("zz", "R0", []).text.includes(TOKEN), "Kennwort wird nicht mitgeschickt (nur Unterschrift)");

  // 16 Formular: unbekanntes Produkt → Bestellung + Bitte prüfen, nichts geraten
  const vorher = files("Bitte prüfen").length;
  r = await verarbeite(formMail("f10", "R10", [{ q: "Name", a: "Paul" }, { q: "Olivenöl 1 L – Menge", a: "1" }, { q: "Knoblauch 0,25 L – Menge", a: "2" }, { q: "Zitrone 0,25 L – Menge", a: "1-2" }]), ctx);
  s.commit();
  const o10 = s.byFormId("R10");
  ok(/^Neu/.test(r) && o10.items.length === 1 && o10.items[0].id === "OEL-NATUR-1000", "Formular: nur eindeutige Produkte übernommen");
  ok(files("Bitte prüfen").length === vorher + 1 && /ACHTUNG/.test(o10.info), "Formular: Unbekanntes/unklare Menge → zusätzlich 'Bitte prüfen'");

  // 17 Formular: alter Stand (weitergeleitete alte Mail) überschreibt neueren nicht
  r = await verarbeite(formMail("f11", "R10", [{ q: "Olivenöl 1 L – Menge", a: "9" }], TOKEN, 5), ctx);
  ok(/^Älterer/.test(r) && s.byFormId("R10").items[0].qty === 1, "Älterer Formular-Stand wird ignoriert");

  // 18 Vor- und Nachname getrennt
  r = await verarbeite(formMail("f12", "R12", [{ q: "Vorname", a: "Eva" }, { q: "Nachname", a: "Berger" }, { q: "Olivenöl 5 L – Menge", a: "1" }]), ctx);
  ok(s.byFormId("R12").customer.name === "Eva Berger", "Vor- und Nachname zusammengesetzt");

  // 19 Katalog rät nicht
  ok(["Knoblauch 0,25 L", "Trüffel 1 L", "Most 0,5 L", "Kiste 12 x 1 L Olivenöl", "Balsamico 0,25 L"].every((l) => productForLabel(l) === null), "Unklare Formularfragen → kein Produkt");

  // 20 Änderung ohne Bestellnummer → nicht raten
  antworten.m20 = A({ kunde_name: "Lisa", positionen_gesamt: [{ id: "OEL-NATUR-500", menge: 1 }] });
  await verarbeite({ id: "m20", messageId: "<m20@x>", refs: [], from: "lisa@example.org", subject: "B", text: "..." }, ctx);
  antworten.m21 = A({ art: "aenderung", bestellnummer: "", positionen_gesamt: [{ id: "OEL-NATUR-500", menge: 3 }] });
  r = await verarbeite({ id: "m21", messageId: "<m21@x>", refs: [], from: "lisa@example.org", subject: "B", text: "..." }, ctx);
  ok(r === "Bitte prüfen", "Änderung ohne eindeutige Bestellnummer → Bitte prüfen");

  // 21 Gefälschter Absender (Mailserver meldet dmarc=fail) → keine Änderung
  antworten.m22 = A({ art: "storno", bestellnummer: s.openFor("lisa@example.org")[0].no });
  r = await verarbeite({ id: "m22", messageId: "<m22@x>", refs: [], from: "lisa@example.org", subject: "Storno", text: "...", headers: { "authentication-results": "mx.example; spf=fail; dkim=none; dmarc=fail header.from=example.org" } }, ctx);
  ok(r === "Bitte prüfen" && s.openFor("lisa@example.org").length === 1, "Gefälschter Absender kann nicht stornieren");
  antworten.m23 = A({ art: "storno", bestellnummer: s.openFor("lisa@example.org")[0].no });
  r = await verarbeite({ id: "m23", messageId: "<m23@x>", refs: [], from: "lisa@example.org", subject: "Storno", text: "...", headers: { "authentication-results": "mx.example; dkim=pass header.d=example.org; dmarc=pass" } }, ctx);
  ok(/^Storniert/.test(r), "Echter Absender (dmarc=pass) kann stornieren");

  // 22 Ignorierte Mails werden protokolliert; Adresse „newsome@“ ist kein Newsletter
  antworten.m24 = A({ art: "keine_bestellung" });
  r = await verarbeite({ id: "m24", messageId: "<m24@x>", refs: [], from: "newsome@example.org", subject: "Frage", text: "Habt ihr offen?" }, ctx);
  s.commit();
  ok(r === "keine Bestellung" && fs.readFileSync(path.join(s.ordner, "Ignorierte Mails.csv"), "utf8").includes("newsome@example.org"), "Nicht-Bestellungen in 'Ignorierte Mails.csv'; newsome@ wird von Claude gelesen");

  // 23 Excel hat Protokoll offen (gesperrt) → nichts geht verloren, später nachgeholt
  const realAppend = fs.appendFileSync;
  fs.appendFileSync = (f, ...rest) => { if (String(f).endsWith("Protokoll.csv")) { const e = new Error("EBUSY"); e.code = "EBUSY"; e.path = f; throw e; } return realAppend(f, ...rest); };
  antworten.m25 = A({ kunde_name: "Gesperrt Test", positionen_gesamt: [{ id: "OEL-NATUR-250", menge: 4 }] });
  r = await verarbeite({ id: "m25", messageId: "<m25@x>", refs: [], from: "g@example.org", subject: "B", text: "..." }, ctx);
  const left = s.commit();
  const s3 = new Speicher(s.ordner, 2027);
  ok(left > 0 && s3.byNo(r.slice(4)) && s3.seen("<m25@x>"), "Gesperrte Protokoll-Datei: Bestellung trotzdem gespeichert, Datei-Auftrag wartet");
  fs.appendFileSync = realAppend;
  s.commit();
  ok(s.data.queue.length === 0 && fs.readFileSync(path.join(s.ordner, "Protokoll.csv"), "utf8").includes("Gesperrt Test"), "Nach dem Schließen wird das Protokoll nachgeholt");

  // 24 Ganzer Durchlauf mit Claude-Störung: Mail bleibt, Reihenfolge bleibt
  const cfg = { ordner: s.ordner, jahr: 2027, token: TOKEN, imap: { user: "office@colline-d-ulivi.com" } };
  const mailsD = [{ id: "d1", uid: 50, messageId: "<d1@x>", refs: [], from: "d@example.org", subject: "B", text: "1 L" },
                  { id: "d2", uid: 51, messageId: "<d2@x>", refs: [], from: "e@example.org", subject: "B", text: "5 L" }];
  let stoerung = true;
  const liest = async (mail) => { if (stoerung) { const e = new Error("529"); e.retry = true; throw e; } return A({ kunde_name: mail.from, positionen_gesamt: [{ id: "OEL-NATUR-1000", menge: 1 }] }); };
  const hole = async (_c, st) => ({ mails: mailsD.filter((m) => m.uid > (st.lastUid || 0)), state: { uidValidity: "1", lastUid: st.lastUid || 0 } });
  await durchlauf(cfg, { hole, liest });
  let s4 = new Speicher(s.ordner, 2027);
  ok(!s4.seen("<d1@x>") && !s4.seen("<d2@x>") && s4.data.imap.lastUid < 50, "Bei Claude-Störung bleiben Mails für später");
  stoerung = false;
  await durchlauf(cfg, { hole, liest });
  s4 = new Speicher(s.ordner, 2027);
  ok(s4.seen("<d1@x>") && s4.seen("<d2@x>") && s4.data.imap.lastUid === 51, "Danach werden beide verarbeitet");

  // 25 Nur ein Programm gleichzeitig
  const lockDir = fs.mkdtempSync(path.join(os.tmpdir(), "colline-lock-"));
  const l1 = await sperre(lockDir);
  const l2 = await sperre(lockDir);
  ok(!!l1 && l2 === null, "Zweite Instanz startet nicht, wenn eine läuft");
  await new Promise((res) => l1.close(res));
  const l3 = await sperre(lockDir);
  ok(!!l3, "Nach Programmende ist die Sperre automatisch frei");
  l3.close();

  // 26 Gefälschter Zusatz-Prüfkopf: nur der oberste (eigener Server) zählt
  const fake = Buffer.from("Authentication-Results: mx.office.example; dkim=none; dmarc=fail header.from=example.org\r\nAuthentication-Results: x; dmarc=pass\r\nFrom: Lisa <lisa@example.org>\r\nSubject: Storno\r\nMessage-ID: <f@x>\r\n\r\nStorno bitte");
  const fm = await toMail(9, fake, "1");
  const { senderVerified } = require("../src/verarbeiten");
  ok(senderVerified(fm) === false, "Beigelegter falscher Prüfkopf wird ignoriert");
  ok(senderVerified({ from: "a@gmx.at", headers: { "authentication-results": "mx; dmarc=pass header.from=evil.com" } }) === false, "dmarc=pass für fremde Domain zählt nicht");

  // 27 Protokoll offen → Lieferschein-PDF entsteht trotzdem
  fs.appendFileSync = (f, ...rest) => { if (String(f).endsWith("Protokoll.csv")) { const e = new Error("EBUSY"); e.code = "EBUSY"; e.path = f; throw e; } return realAppend(f, ...rest); };
  antworten.m30 = A({ kunde_name: "Trotzdem PDF", positionen_gesamt: [{ id: "OEL-NATUR-1000", menge: 1 }] });
  r = await verarbeite({ id: "m30", messageId: "<m30@x>", refs: [], from: "pdf@example.org", subject: "B", text: "..." }, ctx);
  s.commit();
  ok(files("Lieferscheine").some((f) => f.includes("Trotzdem PDF")) && s.data.queue.every((j) => j.op === "csv"), "Excel-Sperre am Protokoll hält den Lieferschein nicht auf");
  fs.appendFileSync = realAppend; s.commit();

  // 28 Formular: nur Telefonnummer geändert → Lieferschein wird neu gemacht
  await verarbeite(formMail("f40", "R40", [{ q: "Name", a: "Tom" }, { q: "Telefon", a: "0664 1" }, { q: "Olivenöl 1 L – Menge", a: "1" }], TOKEN, undefined, 1), ctx);
  r = await verarbeite(formMail("f41", "R40", [{ q: "Name", a: "Tom" }, { q: "Telefon", a: "0664 2" }, { q: "Olivenöl 1 L – Menge", a: "1" }], TOKEN, undefined, 2), ctx);
  ok(/^Geändert/.test(r) && s.byFormId("R40").customer.phone === "0664 2", "Geänderte Kundendaten im Formular werden übernommen");
  // Reihenfolge über Zähler: Stand 2 kommt nach Stand 3 an → ignoriert
  await verarbeite(formMail("f42", "R40", [{ q: "Name", a: "Tom" }, { q: "Olivenöl 1 L – Menge", a: "5" }], TOKEN, 1, 3), ctx);
  r = await verarbeite(formMail("f43", "R40", [{ q: "Name", a: "Tom" }, { q: "Olivenöl 1 L – Menge", a: "2" }], TOKEN, 1, 2), ctx);
  ok(/^Älterer/.test(r) && s.byFormId("R40").items[0].qty === 5, "Formular-Zähler: verspätete ältere Fassung überschreibt nicht");

  // 29 Tagesabschluss aus der Lieferschein-App
  {
    const PDFB = Buffer.from("%PDF-1.3\n% Test\n");
    const JSONB = Buffer.from(JSON.stringify({ app: "colline-lieferschein", version: 1, orders: [] }));
    const tctx = { ...ctx, appAdressen: ["papa@example.org"] };
    const tm = (id, from, fl, headers = {}) => ({ id, messageId: `<${id}@x>`, refs: [], from, subject: "Tagesabschluss", text: "", headers, attachments: fl.map((f) => f.name), files: fl });
    const fl = () => [{ name: "Colline_Tagesuebersicht_2026-12-16.pdf", content: PDFB }, { name: "Colline_Sicherung_2026-12-16.json", content: JSONB }];
    r = await verarbeite(tm("t1", "papa@example.org", fl()), tctx); s.commit();
    const tdir = path.join(s.ordner, "Tagesabschluss", "2026-12-16");
    ok(/^Tagesabschluss abgelegt/.test(r) && fs.readdirSync(tdir).length === 2, "Tagesabschluss von Papa → 2 Dateien im Ordner (" + r + ")");
    ok(fs.readFileSync(path.join(tdir, "Colline_Sicherung_2026-12-16.json")).equals(JSONB), "Inhalt unverändert abgelegt");
    r = await verarbeite(tm("t2", "papa@example.org", fl()), tctx); s.commit();
    ok(fs.readdirSync(tdir).length === 4 && fs.readdirSync(tdir).includes("Colline_Sicherung_2026-12-16 (2).json"), "Zweites Senden überschreibt nichts (2)");
    r = await verarbeite(tm("t3", "office@colline-d-ulivi.com", fl()), tctx); s.commit();
    ok(/^Tagesabschluss abgelegt/.test(r), "Von office@ selbst geschickt → abgelegt");
    const vorher = fs.readdirSync(tdir).length;
    r = await verarbeite(tm("t4", "fremd@example.org", fl()), tctx); s.commit();
    ok(/fremder Adresse/.test(r) && fs.readdirSync(tdir).length === vorher, "Fremde Adresse → nicht abgelegt, Bitte prüfen");
    r = await verarbeite(tm("t5", "papa@example.org", fl(), { "authentication-results": "mx.example.net; spf=fail smtp.mailfrom=example.org; dkim=fail; dmarc=fail header.from=example.org" }), { ...tctx, authservId: "mx.example.net" }); s.commit();
    ok(/nicht bestätigt/.test(r) && fs.readdirSync(tdir).length === vorher, "Absender-Prüfung fehlgeschlagen → nicht abgelegt");
    r = await verarbeite(tm("t5b", "papa@example.org", fl()), { ...tctx, authservId: "mx.example.net" }); s.commit();
    ok(/nicht bestätigt/.test(r), "Mailserver-Name eingerichtet, aber kein Prüfkopf → nicht abgelegt");
    r = await verarbeite(tm("t6", "papa@example.org", [{ name: "Colline_Tagesuebersicht_2026-12-17.pdf", content: Buffer.from("<html>") }, { name: "Colline_Sicherung_2026-12-17.json", content: JSONB }]), tctx); s.commit();
    const t17 = path.join(s.ordner, "Tagesabschluss", "2026-12-17");
    ok(fs.readdirSync(t17).length === 1 && fs.readdirSync(t17)[0].endsWith(".json"), "Kaputtes PDF wird nicht abgelegt, die Sicherung schon");
    // MIME: nur passende Anhänge werden mit Inhalt übernommen
    const raw = ["From: Papa <papa@example.org>", "To: office@colline-d-ulivi.com", "Subject: Tag", "Message-ID: <mime1@x>", "MIME-Version: 1.0",
      'Content-Type: multipart/mixed; boundary="B"', "", "--B", "Content-Type: text/plain", "", "Hallo", "--B",
      'Content-Type: application/json; name="Colline_Sicherung_2026-12-16.json"', 'Content-Disposition: attachment; filename="Colline_Sicherung_2026-12-16.json"', "Content-Transfer-Encoding: base64", "", JSONB.toString("base64"), "--B",
      'Content-Type: application/pdf; name="Rechnung.pdf"', 'Content-Disposition: attachment; filename="Rechnung.pdf"', "Content-Transfer-Encoding: base64", "", PDFB.toString("base64"), "--B--", ""].join("\r\n");
    const mm = await toMail(77, Buffer.from(raw), "9");
    ok(mm.files.length === 1 && mm.files[0].name === "Colline_Sicherung_2026-12-16.json" && mm.files[0].content.equals(JSONB) && mm.attachments.length === 2, "MIME: nur der App-Anhang wird übernommen");
    r = await verarbeite(tm("t7", "papa@example.org", [{ name: "Colline_Sicherung_2026-12-18.txt", content: JSONB }]), tctx); s.commit();
    ok(fs.readdirSync(path.join(s.ordner, "Tagesabschluss", "2026-12-18")).includes("Colline_Sicherung_2026-12-18.txt"), "Sicherung als .txt (Android/Windows) wird abgelegt");
    const raw2 = raw.replace(/Colline_Sicherung_2026-12-16\.json/g, "Colline_Sicherung_2026-12-16.txt");
    ok((await toMail(79, Buffer.from(raw2), "9")).files.length === 1, "MIME: .txt-Sicherung wird erkannt");
    const plain = await toMail(78, Buffer.from("From: a@b.c\r\nSubject: x\r\n\r\nBestellung 2 Flaschen\r\n"), "9");
    ok(Array.isArray(plain.files) && plain.files.length === 0, "Normale Mail ohne Anhang: keine Tagesdateien");
  }

  console.log(`\n${pass} PASS, ${fail} FAIL  (Testordner: ${dir})`);
  process.exit(fail ? 1 : 0);
})();
