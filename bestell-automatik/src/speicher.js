"use strict";
/**
 * Alles, was gespeichert wird – nur lokal am PC, im Ordner "Bestellungen <Jahr>":
 *   Lieferscheine/            aktueller Lieferschein je Bestellung (PDF: Original + Kopie)
 *   Lieferscheine/Ältere Versionen/   vorige Stände nach Änderungen (nichts wird gelöscht)
 *   Storniert/                stornierte Lieferscheine
 *   Bitte prüfen/             Mails, die nicht eindeutig waren
 *   Tagesabschluss/<Tag>/     Tagesübersicht (PDF) + Sicherung (JSON) aus der Lieferschein-App
 *   Protokoll.csv             jede Aktion mit Zeit (für Excel)
 *   Übersicht.csv             alle Bestellungen mit aktuellem Stand
 *   Ignorierte Mails.csv      Mails, die keine Bestellung waren (zur Kontrolle)
 *   _daten/bestellungen.json  interner Speicher (nicht bearbeiten)
 *
 * Reihenfolge: zuerst wird der interne Speicher gesichert, DANACH werden die
 * Dateien geschrieben. Ist eine Datei gerade gesperrt (z. B. in Excel offen),
 * bleibt der Auftrag in einer Warteschlange und wird beim nächsten Durchlauf
 * nachgeholt – es geht nichts verloren und es wird nichts doppelt angelegt.
 */
const fs = require("fs");
const path = require("path");
const { lieferscheinPDF } = require("./pdf");
const { buildOrder, BY_ID } = require("./katalog");

const BOM = "﻿";
const csvCell = (v) => {
  let s = String(v ?? "").replace(/[‪-‮⁦-⁩]/g, "");
  // Excel-Formeln aus Kundentext verhindern (Telefonnummern wie +43 650 … bleiben lesbar)
  if (/^[=+\-@\t\r]/.test(s) && !/^\+\d[\d\s/()-]*$/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};
const fileSafe = (s) => String(s || "").replace(/[\\/:*?"<>|\u0000-\u001f‪-‮⁦-⁩]/g, "").replace(/\s+/g, " ").trim().slice(0, 60);
const LOCKED = new Set(["EBUSY", "EPERM", "EACCES"]);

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
      tag: path.join(ordner, "Tagesabschluss"),
    };
    Object.values(this.dirs).forEach((d) => fs.mkdirSync(d, { recursive: true }));
    this.file = path.join(this.dirs.daten, "bestellungen.json");
    this.data = fs.existsSync(this.file)
      ? JSON.parse(fs.readFileSync(this.file, "utf8"))
      : { nextNo: 1, orders: [], seen: {}, imap: {} };
    this.data.queue = this.data.queue || [];
    this.data.tries = this.data.tries || {};
  }

  save() {
    const tmp = this.file + ".neu";
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2));
    if (fs.existsSync(this.file)) fs.copyFileSync(this.file, this.file + ".vorher");
    fs.renameSync(tmp, this.file);
  }

  /** Speicher sichern, dann Dateiaufträge abarbeiten. Gibt Anzahl offener Aufträge zurück. */
  commit() {
    this.save();
    const left = this.flush();
    this.save();
    return left;
  }

  /**
   * Dateiaufträge abarbeiten. Ist eine Datei gesperrt, warten nur die Aufträge,
   * die DIESE Datei betreffen (Reihenfolge je Datei bleibt) – alle anderen
   * laufen weiter. Nach jedem erledigten Auftrag wird gespeichert.
   */
  flush() {
    const q = this.data.queue;
    const blocked = new Set(), keep = [], notes = [];
    this.blocked = "";
    for (let i = 0; i < q.length; i++) {
      const j = q[i];
      const paths = jobPaths(this, j);
      if (paths.some((p) => blocked.has(p))) { paths.forEach((p) => blocked.add(p)); keep.push(j); continue; }
      let ok = false;
      try {
        this.runJob(j);
        ok = true;
      } catch (err) {
        if (LOCKED.has(err.code)) {
          paths.forEach((p) => blocked.add(p));
          notes.push(`${path.basename(err.path || paths[0] || "")} ist gerade geöffnet/gesperrt`);
          keep.push(j);
        } else {
          j.fails = (j.fails || 0) + 1;
          notes.push(`Datei-Auftrag fehlgeschlagen (${err.code || err.message})`);
          if (j.fails >= 5) { // nicht ewig alles aufhalten: beiseitelegen und melden
            this.data.failedJobs = (this.data.failedJobs || []).concat({ ...j, error: String(err.message), at: new Date().toISOString() });
            if (j.op !== "txt") keep.push({ op: "txt", name: `FEHLER Datei-Auftrag ${new Date().toISOString().slice(0, 10)}.txt`,
              body: `Ein Datei-Auftrag konnte 5× nicht ausgeführt werden und wurde beiseitegelegt.\r\nArt: ${j.op}\r\nDatei: ${j.file || j.to || j.name || ""}\r\nFehler: ${err.message}\r\n\r\nDie Bestellung selbst ist gespeichert (Übersicht.csv). Ggf. Lieferschein neu erzeugen lassen.` });
            notes.push("Auftrag nach 5 Fehlversuchen beiseitegelegt (siehe _daten/bestellungen.json → failedJobs)");
          } else keep.push(j);
          paths.forEach((p) => blocked.add(p));
        }
      }
      if (ok) {
        // erledigt: Rest der Warteschlange sofort sichern (kein doppeltes Ausführen nach Absturz)
        this.data.queue = keep.concat(q.slice(i + 1));
        try { this.save(); } catch { /* wird am Ende erneut gesichert */ }
      }
    }
    this.data.queue = keep;
    if (notes.length) this.blocked = [...new Set(notes)].join("; ") + " – wird später nachgeholt";
    return keep.length;
  }

  runJob(j) {
    if (j.op === "pdf") {
      fs.writeFileSync(j.file, lieferscheinPDF(j.doc, { withCopy: true }));
    } else if (j.op === "move") {
      if (fs.existsSync(j.from)) fs.renameSync(j.from, uniquePath(j.to));
    } else if (j.op === "csv") {
      const f = path.join(this.ordner, j.file);
      const head = !fs.existsSync(f) ? BOM + j.head.map(csvCell).join(";") + "\r\n" : "";
      fs.appendFileSync(f, head + j.row.map(csvCell).join(";") + "\r\n");
    } else if (j.op === "datei") {
      const ziel = path.join(this.dirs.tag, j.tag);
      fs.mkdirSync(ziel, { recursive: true });
      fs.writeFileSync(uniquePath(path.join(ziel, j.name)), Buffer.from(j.b64, "base64"));
    } else if (j.op === "txt") {
      fs.writeFileSync(uniquePath(path.join(this.dirs.pruefen, j.name)), j.body);
    }
  }

  /** Tagesabschluss-Datei aus der App ablegen (wird nie überschrieben: gleicher Name → „(2)“) */
  tagesDatei(name, content) {
    const tag = (name.match(/\d{4}-\d\d-\d\d/) || ["ohne Datum"])[0];
    this.data.queue.push({ op: "datei", tag, name, b64: Buffer.from(content).toString("base64") });
  }

  seen(id) { return !!this.data.seen[id]; }
  markSeen(id, what) { this.data.seen[id] = { at: new Date().toISOString(), what }; delete this.data.tries[id]; }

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
  create({ source, customer, items, info, email, messageId, formId, formTs, formStand, note }) {
    const no = this.newNo();
    const now = Date.now();
    const order = {
      no, source, status: "offen", created: now, formId: formId || null, formTs: formTs || 0, formStand: formStand || 0,
      emails: email ? [String(email).toLowerCase()] : [], messageIds: messageId ? [messageId] : [],
      customer: cleanCustomer(customer), info: info || "",
      items: cleanItems(items), versions: [],
    };
    order.versions.push({ v: 1, ts: now, items: order.items, note: note || "Neue Bestellung", messageId: messageId || null });
    this.data.orders.push(order);
    order.file = this.pdfPath(order);
    this.data.queue.push({ op: "pdf", file: order.file, doc: this.order2doc(order) });
    this.log(order, "Neu", note || "", source);
    return order;
  }

  /** Bestellung ändern: alter Lieferschein wandert nach "Ältere Versionen" */
  update(order, { items, customer, replaceCustomer, info, messageId, note, source, formTs, formStand }) {
    const v = order.versions.length + 1;
    const old = order.file || this.pdfPath(order);
    this.data.queue.push({ op: "move", from: old, to: path.join(this.dirs.alt, path.basename(old, ".pdf") + ` (Version ${v - 1}).pdf`) });
    order.items = cleanItems(items);
    if (customer) order.customer = replaceCustomer ? cleanCustomer(customer) : { ...order.customer, ...dropEmpty(cleanCustomer(customer)) };
    if (info !== undefined) order.info = info;
    if (formTs) order.formTs = formTs;
    if (formStand) order.formStand = formStand;
    if (messageId && !order.messageIds.includes(messageId)) order.messageIds.push(messageId);
    order.versions.push({ v, ts: Date.now(), items: order.items, note: note || "Änderung", messageId: messageId || null });
    order.file = this.pdfPath(order);
    this.data.queue.push({ op: "pdf", file: order.file, doc: this.order2doc(order) });
    this.log(order, `Geändert (Version ${v})`, note || "", source);
    return order;
  }

  cancel(order, { messageId, note, source }) {
    const from = order.file || this.pdfPath(order);
    order.status = "storniert";
    if (messageId && !order.messageIds.includes(messageId)) order.messageIds.push(messageId);
    order.versions.push({ v: order.versions.length + 1, ts: Date.now(), items: order.items, note: "Storniert: " + (note || ""), messageId: messageId || null });
    this.data.queue.push({ op: "move", from, to: path.join(this.dirs.storno, path.basename(from)) });
    this.log(order, "Storniert", note || "", source);
  }

  /** Unklare Mail zum Nachsehen ablegen (Text-Datei). text = was der Mensch lesen soll. */
  toCheck(mail, grund, text) {
    const d = new Date();
    const name = `${d.toISOString().slice(0, 16).replace(/[T:]/g, "-")} ${fileSafe(mail.fromName || mail.from)}.txt`;
    const body = [
      "BITTE PRÜFEN – diese Mail wurde NICHT (vollständig) automatisch übernommen.",
      `Grund: ${grund}`,
      "",
      `Von: ${mail.fromName || ""} <${mail.from}>`,
      `Datum: ${mail.date || ""}`,
      `Betreff: ${mail.subject || ""}`,
      (mail.attachments || []).length ? `Anhänge: ${mail.attachments.join(", ")}` : "",
      "",
      String(text ?? mail.text ?? ""),
    ].join("\r\n");
    this.data.queue.push({ op: "txt", name, body });
    this.log(null, "Bitte prüfen", grund, mail.source || "E-Mail", mail.from);
  }

  ignored(mail, grund) {
    this.data.queue.push({ op: "csv", file: "Ignorierte Mails.csv", head: ["Zeit", "Absender", "Betreff", "Grund"],
      row: [new Date().toLocaleString("de-AT"), mail.from, mail.subject, grund] });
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

  log(order, aktion, text, quelle, absender) {
    const doc = order ? this.order2doc(order) : null;
    this.data.queue.push({ op: "csv", file: "Protokoll.csv",
      head: ["Zeit", "Aktion", "Nr.", "Kunde", "Quelle", "Positionen", "Warenwert €", "Bemerkung"],
      row: [
        new Date().toLocaleString("de-AT"), aktion, order ? order.no : "", order ? order.customer.name : (absender || ""),
        quelle || "", doc ? doc.lines.map((l) => `${l.qty}× ${title(l)}`).join(", ") : "",
        doc ? doc.total.toFixed(2).replace(".", ",") : "", text,
      ] });
  }

  /** Übersicht neu schreiben; ist sie gesperrt, einfach beim nächsten Mal. */
  writeOverview() {
    const rows = [["Nr.", "Status", "Kunde", "Telefon", "E-Mail", "Adresse", "Quelle", "Bestellt am", "Version", "Positionen", "Stück", "Warenwert €", "Hinweis"]];
    for (const o of this.data.orders) {
      const d = this.order2doc(o);
      rows.push([o.no, o.status, o.customer.name, o.customer.phone, (o.emails || []).join(", "), o.customer.address,
        o.source, new Date(o.created).toLocaleDateString("de-AT"), o.versions.length,
        d.lines.map((l) => `${l.qty}× ${title(l)}`).join(", "), d.items, d.total.toFixed(2).replace(".", ","), o.info]);
    }
    try {
      fs.writeFileSync(path.join(this.ordner, "Übersicht.csv"), BOM + rows.map((r) => r.map(csvCell).join(";")).join("\r\n") + "\r\n");
      return true;
    } catch (err) {
      if (LOCKED.has(err.code)) return false;
      throw err;
    }
  }
}

/** Welche Dateien ein Auftrag berührt (für die Reihenfolge je Datei) */
function jobPaths(sp, j) {
  if (j.op === "pdf") return [j.file];
  if (j.op === "move") return [j.from, j.to];
  if (j.op === "csv") return [path.join(sp.ordner, j.file)];
  if (j.op === "datei") return [path.join(sp.dirs.tag, j.tag, j.name)];
  return [];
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
  const t = (s, n) => String(s || "").replace(/[\u0000-\u001f‪-‮⁦-⁩]/g, " ").trim().slice(0, n);
  return { name: t(c.name, 80), phone: t(c.phone, 40), address: t(c.address, 160) };
}
function dropEmpty(o) { return Object.fromEntries(Object.entries(o).filter(([, v]) => v)); }
function uniquePath(p) {
  if (!fs.existsSync(p)) return p;
  const ext = path.extname(p), base = p.slice(0, -ext.length);
  for (let i = 2; ; i++) { const q = `${base} (${i})${ext}`; if (!fs.existsSync(q)) return q; }
}

module.exports = { Speicher, cleanItems, cleanCustomer, csvCell };
