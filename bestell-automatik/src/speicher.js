"use strict";
/**
 * Alles, was gespeichert wird – nur lokal am PC, im Ordner "Bestellungen <Jahr>":
 *   Lieferscheine/            aktueller Lieferschein je Bestellung (PDF: Original + Kopie)
 *   Lieferscheine/Ältere Versionen/   vorige Stände nach Änderungen (nichts wird gelöscht)
 *   Storniert/                stornierte Lieferscheine
 *   Bitte prüfen/             Mails, die nicht eindeutig waren
 *   Protokoll.csv             jede Aktion mit Zeit (für Excel)
 *   Übersicht.csv             alle Bestellungen mit aktuellem Stand
 *   _daten/bestellungen.json  interner Speicher (nicht bearbeiten)
 */
const fs = require("fs");
const path = require("path");
const { lieferscheinPDF } = require("./pdf");
const { buildOrder, BY_ID } = require("./katalog");

const BOM = "﻿";
const csvCell = (v) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // Excel-Formeln aus Kundentext verhindern
  return `"${s.replace(/"/g, '""')}"`;
};
const fileSafe = (s) => String(s || "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, 60);

class Speicher {
  constructor(ordner, jahr) {
    this.ordner = ordner;
    this.jahr = jahr;
    this.dirs = {
      ls: path.join(ordner, "Lieferscheine"),
      alt: path.join(ordner, "Lieferscheine", "Ältere Versionen"),
      storno: path.join(ordner, "Storniert"),
      pruefen: path.join(ordner, "Bitte prüfen"),
      daten: path.join(ordner, "_daten"),
    };
    Object.values(this.dirs).forEach((d) => fs.mkdirSync(d, { recursive: true }));
    this.file = path.join(this.dirs.daten, "bestellungen.json");
    this.data = fs.existsSync(this.file)
      ? JSON.parse(fs.readFileSync(this.file, "utf8"))
      : { nextNo: 1, orders: [], seen: {}, imap: {} };
  }

  save() {
    const tmp = this.file + ".neu";
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2));
    if (fs.existsSync(this.file)) fs.copyFileSync(this.file, this.file + ".vorher");
    fs.renameSync(tmp, this.file);
  }

  seen(id) { return !!this.data.seen[id]; }
  markSeen(id, what) { this.data.seen[id] = { at: new Date().toISOString(), what }; }

  newNo() {
    const yy = String(this.jahr).slice(-2);
    return `B${yy}-${String(this.data.nextNo++).padStart(3, "0")}`;
  }

  byNo(no) { return this.data.orders.find((o) => o.no === no); }
  byFormId(id) { return this.data.orders.find((o) => o.formId && o.formId === id); }
  byMessageRef(refs) { return this.data.orders.find((o) => (o.messageIds || []).some((m) => refs.includes(m))); }
  openFor(email) {
    const e = String(email || "").toLowerCase();
    return this.data.orders.filter((o) => o.status === "offen" && e && (o.emails || []).includes(e));
  }

  /** Neue Bestellung anlegen + Lieferschein + Protokoll */
  create({ source, customer, items, info, email, messageId, formId, note }) {
    const no = this.newNo();
    const now = Date.now();
    const order = {
      no, source, status: "offen", created: now, formId: formId || null,
      emails: email ? [String(email).toLowerCase()] : [], messageIds: messageId ? [messageId] : [],
      customer: cleanCustomer(customer), info: info || "",
      items: cleanItems(items), versions: [],
    };
    order.versions.push({ v: 1, ts: now, items: order.items, note: note || "Neue Bestellung", messageId: messageId || null });
    this.data.orders.push(order);
    this.writePDF(order);
    this.log(order, "Neu", note || "", source);
    return order;
  }

  /** Bestellung ändern: alter Lieferschein wandert nach "Ältere Versionen" */
  update(order, { items, customer, info, messageId, note, source }) {
    const newItems = cleanItems(items);
    const v = order.versions.length + 1;
    this.archivePDF(order, v - 1);
    order.items = newItems;
    if (customer) order.customer = { ...order.customer, ...dropEmpty(cleanCustomer(customer)) };
    if (info) order.info = info;
    if (messageId && !order.messageIds.includes(messageId)) order.messageIds.push(messageId);
    order.versions.push({ v, ts: Date.now(), items: newItems, note: note || "Änderung", messageId: messageId || null });
    this.writePDF(order);
    this.log(order, `Geändert (Version ${v})`, note || "", source);
    return order;
  }

  cancel(order, { messageId, note, source }) {
    const from = this.pdfPath(order);
    order.status = "storniert";
    if (messageId && !order.messageIds.includes(messageId)) order.messageIds.push(messageId);
    order.versions.push({ v: order.versions.length + 1, ts: Date.now(), items: order.items, note: "Storniert: " + (note || ""), messageId });
    if (fs.existsSync(from)) fs.renameSync(from, uniquePath(path.join(this.dirs.storno, path.basename(from))));
    this.log(order, "Storniert", note || "", source);
  }

  /** Unklare Mail zum Nachsehen ablegen (Text-Datei) */
  toCheck(mail, grund) {
    const d = new Date();
    const name = `${d.toISOString().slice(0, 16).replace(/[T:]/g, "-")} ${fileSafe(mail.fromName || mail.from)}.txt`;
    const body = [
      "BITTE PRÜFEN – diese Mail wurde NICHT automatisch übernommen.",
      `Grund: ${grund}`,
      "",
      `Von: ${mail.fromName || ""} <${mail.from}>`,
      `Datum: ${mail.date}`,
      `Betreff: ${mail.subject}`,
      "",
      String(mail.text || ""),
    ].join("\r\n");
    fs.writeFileSync(uniquePath(path.join(this.dirs.pruefen, name)), body);
    this.log(null, "Bitte prüfen", grund, "E-Mail", mail.from);
  }

  order2doc(order) {
    const c = order.customer || {};
    return buildOrder({
      no: order.no,
      ts: order.versions[order.versions.length - 1].ts,
      customer: { name: c.name, number: c.phone, address: c.address },
      items: order.items,
      info: [order.info, order.versions.length > 1 ? `Geänderte Bestellung – Version ${order.versions.length}` : ""].filter(Boolean).join("\n"),
    });
  }

  pdfPath(order) {
    return path.join(this.dirs.ls, `${order.no} ${fileSafe(order.customer.name) || "ohne Name"}.pdf`);
  }

  writePDF(order) {
    fs.writeFileSync(this.pdfPath(order), lieferscheinPDF(this.order2doc(order), { withCopy: true }));
  }

  archivePDF(order, v) {
    const p = this.pdfPath(order);
    if (!fs.existsSync(p)) return;
    const target = path.join(this.dirs.alt, path.basename(p, ".pdf") + ` (Version ${v}).pdf`);
    fs.renameSync(p, uniquePath(target));
  }

  log(order, aktion, text, quelle, absender) {
    const f = path.join(this.ordner, "Protokoll.csv");
    const head = !fs.existsSync(f);
    const doc = order ? this.order2doc(order) : null;
    const row = [
      new Date().toLocaleString("de-AT"), aktion, order ? order.no : "", order ? order.customer.name : (absender || ""),
      quelle || "", doc ? doc.lines.map((l) => `${l.qty}× ${title(l)}`).join(", ") : "",
      doc ? doc.total.toFixed(2).replace(".", ",") : "", text,
    ];
    const lines = (head ? BOM + ["Zeit", "Aktion", "Nr.", "Kunde", "Quelle", "Positionen", "Warenwert €", "Bemerkung"].map(csvCell).join(";") + "\r\n" : "")
      + row.map(csvCell).join(";") + "\r\n";
    fs.appendFileSync(f, lines);
  }

  writeOverview() {
    const rows = [["Nr.", "Status", "Kunde", "Telefon", "E-Mail", "Adresse", "Quelle", "Bestellt am", "Version", "Positionen", "Stück", "Warenwert €", "Hinweis"]];
    for (const o of this.data.orders) {
      const d = this.order2doc(o);
      rows.push([o.no, o.status, o.customer.name, o.customer.phone, (o.emails || []).join(", "), o.customer.address,
        o.source, new Date(o.created).toLocaleDateString("de-AT"), o.versions.length,
        d.lines.map((l) => `${l.qty}× ${title(l)}`).join(", "), d.items, d.total.toFixed(2).replace(".", ","), o.info]);
    }
    fs.writeFileSync(path.join(this.ordner, "Übersicht.csv"), BOM + rows.map((r) => r.map(csvCell).join(";")).join("\r\n") + "\r\n");
  }
}

function title(l) { return [l.name, l.variant, l.size].filter(Boolean).join(" "); }
function cleanItems(items) {
  const out = [];
  for (const it of items || []) {
    const qty = Math.round(Number(it.qty ?? it.menge));
    if (!BY_ID.has(it.id) || !(qty > 0) || qty > 999) continue;
    const prev = out.find((x) => x.id === it.id);
    if (prev) prev.qty += qty; else out.push({ id: it.id, qty });
  }
  return out;
}
function cleanCustomer(c = {}) {
  const t = (s, n) => String(s || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
  return { name: t(c.name, 80), phone: t(c.phone, 40), address: t(c.address, 160) };
}
function dropEmpty(o) { return Object.fromEntries(Object.entries(o).filter(([, v]) => v)); }
function uniquePath(p) {
  if (!fs.existsSync(p)) return p;
  const ext = path.extname(p), base = p.slice(0, -ext.length);
  for (let i = 2; ; i++) { const q = `${base} (${i})${ext}`; if (!fs.existsSync(q)) return q; }
}

module.exports = { Speicher, cleanItems, csvCell };
