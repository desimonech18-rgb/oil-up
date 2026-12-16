"use strict";
/**
 * Mails aus dem Postfach office@ holen – NUR LESEN.
 * Das Postfach wird schreibgeschützt geöffnet: nichts wird gelöscht,
 * verschoben oder als gelesen markiert.
 */
const { ImapFlow } = require("imapflow");
const { simpleParser } = require("mailparser");

function htmlToText(html) {
  return String(html || "")
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, "\n\n").trim();
}

// Tagesübersicht als PDF; Sicherung als .json (iPhone) oder .txt (Android/Windows teilen kein .json)
const TAGES_DATEI = /^Colline_(Tagesuebersicht_\d{4}-\d\d-\d\d\.pdf|Sicherung_\d{4}-\d\d-\d\d\.(json|txt))$/;

async function toMail(uid, source, uidValidity = "") {
  const p = await simpleParser(source);
  const f = (p.from && p.from.value && p.from.value[0]) || {};
  const refs = [].concat(p.inReplyTo || [], p.references || []).flatMap((r) => String(r).split(/\s+/)).filter(Boolean);
  const headers = {};
  for (const h of ["list-unsubscribe", "list-id", "auto-submitted"]) if (p.headers.has(h)) headers[h] = String(p.headers.get(h));
  // Nur den obersten Authentication-Results-Kopf (vom eigenen Mailserver) übernehmen
  const ar = (p.headerLines || []).find((l) => l.key === "authentication-results");
  if (ar) headers["authentication-results"] = ar.line.replace(/^authentication-results:\s*/i, "").replace(/\r?\n[ \t]+/g, " ");
  const att = (p.attachments || []).filter((x) => x.contentDisposition !== "inline");
  const attachments = att.map((x) => x.filename || x.contentType);
  // Tagesabschluss aus der Lieferschein-App: nur diese Anhänge (Name genau geprüft) mit Inhalt behalten
  const files = att.filter((x) => TAGES_DATEI.test(x.filename || "") && x.content && x.content.length <= 20 * 1024 * 1024)
    .map((x) => ({ name: x.filename, content: x.content }));
  return {
    id: `uid:${uidValidity}:${uid}`, uid, messageId: p.messageId || null, refs,
    from: String(f.address || "").toLowerCase(), fromName: f.name || "",
    date: p.date ? p.date.toLocaleString("de-AT") : "", subject: p.subject || "",
    text: String(p.text || htmlToText(p.html)).replace(/\u00a0/g, " "), headers, attachments, files,
  };
}

/**
 * Neue Mails seit dem letzten Mal. state = {uidValidity, lastUid}
 * @returns {mails, state}
 */
async function holeNeueMails(cfg, state, seit) {
  const client = new ImapFlow({
    host: cfg.host, port: cfg.port || 993, secure: cfg.secure !== false,
    auth: { user: cfg.user, pass: cfg.pass }, logger: false,
  });
  await client.connect();
  const mails = [];
  let newState = { ...state };
  try {
    const lock = await client.getMailboxLock(cfg.ordner || "INBOX", { readOnly: true });
    try {
      const uv = String(client.mailbox.uidValidity);
      if (newState.uidValidity !== uv) newState = { uidValidity: uv, lastUid: 0 };
      const uids = (await client.search({ since: seit }, { uid: true })) || [];
      const todo = uids.filter((u) => u > (newState.lastUid || 0)).sort((a, b) => a - b);
      for (const uid of todo) {
        const msg = await client.fetchOne(String(uid), { source: true }, { uid: true });
        if (msg && msg.source) mails.push(await toMail(uid, msg.source, uv));
      }
    } finally { lock.release(); }
  } finally { await client.logout().catch(() => {}); }
  return { mails, state: newState };
}

module.exports = { holeNeueMails, toMail, htmlToText, TAGES_DATEI };
