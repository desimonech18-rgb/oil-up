/* ── Bezahlen per Überweisung: Lieferschein mit QR-Code („Zahlen mit Code“) ──
   Der Code folgt dem europäischen Standard EPC069-12 (Version 002) und wird
   hier in der App erzeugt – nichts davon geht an eine fremde Seite.
   Die Bankdaten stehen NICHT im Programm (das ist öffentlich): Sie werden
   einmal eingetippt und liegen nur im Speicher dieses Geräts. Im gespeicherten
   Lieferschein steht nur „pay: qr“, nie die IBAN.
   Der Code ist nur eine ausgefüllte Überweisung. Ob bezahlt wurde, weiß die App nicht. */

const BANK_KEY = "colline.bank.v1";
let payMode = "";   // "" = ohne QR-Code (wie immer), "qr" = mit QR-Code

/* ── Bankdaten ── */
// Länge der IBAN je Land (SEPA-Raum)
const IBAN_LEN = { AD: 24, AL: 28, AT: 20, BE: 16, BG: 22, CH: 21, CY: 28, CZ: 24, DE: 22, DK: 18, EE: 20, ES: 24, FI: 18,
  FR: 27, GB: 22, GI: 23, GR: 27, HR: 21, HU: 28, IE: 22, IS: 26, IT: 27, LI: 21, LT: 20, LU: 20, LV: 21, MC: 27, MD: 24,
  ME: 22, MK: 19, MT: 31, NL: 18, NO: 15, PL: 28, PT: 25, RO: 24, RS: 22, SE: 24, SI: 19, SK: 24, SM: 27, VA: 22 };

const cleanIban = v => String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^IBAN/, "");
const prettyIban = v => cleanIban(v).replace(/(.{4})(?=.)/g, "$1 ");

/** Länge und Prüfziffer (Modulo 97) – findet praktisch jeden Tippfehler */
function ibanOk(v) {
  const s = cleanIban(v);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(s) || IBAN_LEN[s.slice(0, 2)] !== s.length) return false;
  let rest = 0;
  for (const ch of s.slice(4) + s.slice(0, 4)) {
    for (const digit of String(parseInt(ch, 36))) rest = (rest * 10 + Number(digit)) % 97;
  }
  return rest === 1;
}

const cleanBic = v => String(v || "").toUpperCase().replace(/\s/g, "");
const bicOk = v => /^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(v);
const cleanHolder = v => String(v || "").replace(/\s+/g, " ").trim().slice(0, 70);

/** Gespeicherte Bankdaten oder null (unvollständig/beschädigt zählt wie „keine“) */
function readBank() {
  try {
    const b = JSON.parse(storeGet(BANK_KEY) || "null");
    if (!b || !cleanHolder(b.name) || !ibanOk(b.iban)) return null;
    const bic = cleanBic(b.bic);
    return { name: cleanHolder(b.name), iban: cleanIban(b.iban), bic: bicOk(bic) ? bic : "" };
  } catch { return null; }
}

/* ── Inhalt des Codes ── */
const payAmountOk = v => Number(v) >= 0.01 && Number(v) < 1e7;

/** Alles, was zum Bezahlen eines Lieferscheins nötig ist – oder null */
function payInfo(order) {
  const bank = readBank();
  if (!order || order.pay !== "qr" || !bank || !payAmountOk(order.total)) return null;
  const purpose = `Lieferschein ${order.no}`;
  const rows = [["Empfänger", bank.name], ["IBAN", prettyIban(bank.iban)]];
  if (bank.bic) rows.push(["BIC", bank.bic]);
  rows.push(["Betrag", euro(order.total)], ["Verwendungszweck", purpose]);
  const code = ["BCD", "002", "1", "SCT", bank.bic, bank.name, bank.iban,
    "EUR" + round2(Number(order.total)).toFixed(2), "", "", purpose].join("\n");
  return { rows, code };
}

/** Punktmuster des Codes; Fehlerkorrektur M, wie der Standard es verlangt */
function payMatrix(code) {
  const qr = qrcode(0, "M");
  // Byte für Byte als UTF-8 übergeben (sonst gehen Umlaute im Namen kaputt)
  qr.addData(String.fromCharCode(...new TextEncoder().encode(code)), "Byte");
  qr.make();
  return qr;
}

/** Ruft draw(x, y, breite) für jeden waagrechten dunklen Streifen auf (in Modulen) */
function eachRun(qr, draw) {
  const n = qr.getModuleCount();
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      let len = 0;
      while (c + len < n && qr.isDark(r, c + len)) len++;
      if (len) { draw(c, r, len); c += len; }
    }
  }
}

const PAY_TITLE = "Bitte überweisen";
const PAY_HINT = "Zahlen mit Code: In der Banking-App den QR-Code scannen, dann ist alles ausgefüllt. " +
  "Ohne Scanner die Daten bitte abtippen.";
const QUIET = 4;   // vorgeschriebener weißer Rand in Modulen

/** Code als SVG (Anzeige und Druckblatt) */
function paySvg(code) {
  const qr = payMatrix(code), size = qr.getModuleCount() + 2 * QUIET;
  let d = "";
  eachRun(qr, (x, y, w) => { d += `M${x + QUIET} ${y + QUIET}h${w}v1h-${w}z`; });
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", `0 0 ${size} ${size}`);
  svg.setAttribute("shape-rendering", "crispEdges");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "QR-Code zum Bezahlen");
  const bg = document.createElementNS(ns, "rect");
  bg.setAttribute("width", size); bg.setAttribute("height", size); bg.setAttribute("fill", "#fff");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", d); path.setAttribute("fill", "#000");
  svg.append(bg, path);
  return svg;
}

/** Zahlungsblock im PDF. Gibt die neue Höhe y zurück; newPage() liefert y auf einer neuen Seite. */
function drawPayBlock(doc, order, M, R, y, limit, newPage) {
  const p = payInfo(order);
  if (!p) throw new Error("Bankdaten fehlen");
  const QR = 134, PAD = 10, tx = M + PAD + QR + 14, vx = tx + 96;
  doc.setFont("helvetica", "bold"); doc.setFontSize(10);
  const rows = p.rows.map(([k, v]) => [k, doc.splitTextToSize(v, R - PAD - vx)]);
  doc.setFont("helvetica", "normal"); doc.setFontSize(8.5);
  const hint = doc.splitTextToSize(PAY_HINT, R - PAD - tx);
  const textH = 26 + rows.reduce((n, [, v]) => n + 3 + v.length * 13, 0) + 6 + hint.length * 11;
  const h = Math.max(QR, textH) + 2 * PAD;
  if (y + 8 + h > limit) y = newPage();
  y += 8;

  doc.setFillColor(255, 255, 255); doc.setDrawColor(196, 160, 92); doc.setLineWidth(1);
  doc.rect(M, y, R - M, h, "FD");
  const qr = payMatrix(p.code), u = QR / (qr.getModuleCount() + 2 * QUIET);
  // Alle Streifen als EINE Fläche füllen, sonst zeigen manche Anzeigen feine weiße Linien
  doc.setFillColor(0, 0, 0);
  eachRun(qr, (x, row, w) => doc.rect(M + PAD + (x + QUIET) * u, y + PAD + (row + QUIET) * u, w * u, u, null));
  doc.fill();

  let ty = y + PAD + 13;
  doc.setFont("times", "bold"); doc.setFontSize(14); doc.setTextColor(58, 72, 32);
  doc.text(PAY_TITLE, tx, ty);
  ty += 19;
  rows.forEach(([k, v]) => {
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(118, 114, 102);
    doc.text(k, tx, ty);
    doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(40, 40, 36);
    v.forEach((t, i) => doc.text(t, vx, ty + i * 13));
    ty += 3 + v.length * 13;
  });
  ty += 6;
  doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(118, 114, 102);
  hint.forEach((t, i) => doc.text(t, tx, ty + i * 11));
  return y + h + 14;
}

/** Derselbe Block für Druckblatt und Anzeige */
function payBlock(order, cls) {
  const p = payInfo(order);
  if (!p) return null;
  const el = (tag, c, text) => { const e = document.createElement(tag); e.className = c; if (text !== undefined) e.textContent = text; return e; };
  const box = el("div", cls);
  const qr = el("div", cls + "-qr");
  qr.append(paySvg(p.code));
  const txt = el("div", cls + "-text");
  txt.append(el("div", cls + "-title", PAY_TITLE));
  p.rows.forEach(([k, v]) => {
    const r = el("div", cls + "-row");
    r.append(el("span", cls + "-key", k), el("strong", cls + "-val", v));
    txt.append(r);
  });
  txt.append(el("div", cls + "-hint", PAY_HINT));
  box.append(qr, txt);
  return box;
}

/* ── QR-Code als Bild und Daten als Text ──
   Bekommt der Kunde den Lieferschein aufs selbe Handy, mit dem er zahlt, kann er
   den Code nicht mit der Kamera scannen. Manche Banking-Apps lesen ein
   gespeichertes Bild, sonst lassen sich die Daten aus dem Text kopieren. */
function payImageFile(order) {
  const p = payInfo(order);
  const W = 900, QR = 780, H = QR + 150 + p.rows.length * 62;
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const g = cv.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#3a4820"; g.textAlign = "center"; g.font = "bold 44px Helvetica, Arial, sans-serif";
  g.fillText("Colline degli Ulivi – Zahlen mit Code", W / 2, 70);
  const qr = payMatrix(p.code), n = qr.getModuleCount() + 2 * QUIET, u = Math.floor(QR / n);
  const x0 = Math.round((W - n * u) / 2), y0 = 90;
  g.fillStyle = "#000";
  eachRun(qr, (x, y, w) => g.fillRect(x0 + (x + QUIET) * u, y0 + (y + QUIET) * u, w * u, u));
  g.textAlign = "left";
  p.rows.forEach(([k, v], i) => {
    const y = QR + 150 + i * 62;
    g.fillStyle = "#6a665a"; g.font = "28px Helvetica, Arial, sans-serif"; g.fillText(k, 50, y);
    g.fillStyle = "#111"; g.font = "bold 32px Helvetica, Arial, sans-serif"; g.fillText(v, 310, y, W - 350);
  });
  const bin = atob(cv.toDataURL("image/png").split(",")[1]);
  const bytes = Uint8Array.from(bin, ch => ch.charCodeAt(0));
  return new File([bytes], `Colline_QR-Code_${order.no}.png`, { type: "image/png" });
}

function sharePayImage(order) {
  if (!payReady(order)) return;
  const file = payImageFile(order);
  const save = () => { downloadBlob(file, file.name); toast("QR-Code als Bild gespeichert"); };
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file] }).catch(e => { if (!e || e.name !== "AbortError") save(); });
  } else save();
}

function sharePayText(order) {
  if (!payReady(order)) return;
  const text = "Colline degli Ulivi – " + PAY_TITLE + ":\n" + payInfo(order).rows.map(([k, v]) => `${k}: ${v}`).join("\n");
  const copy = () => (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject())
    .then(() => toast("Zahlungsdaten kopiert – jetzt einfügen, z. B. in WhatsApp"), () => toast("Kopieren geht hier nicht", "error"));
  if (navigator.share) navigator.share({ text }).catch(e => { if (!e || e.name !== "AbortError") copy(); });
  else copy();
}

/* ── Fenster ── */
let payCloseWindow = null;

function payWindow(title, onClose) {
  if (payCloseWindow) payCloseWindow();
  const back = document.activeElement;
  const modal = document.createElement("div");
  modal.className = "info-modal";
  const card = document.createElement("div");
  card.className = "info-card";
  card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true"); card.setAttribute("aria-label", title);
  const x = document.createElement("button");
  x.type = "button"; x.className = "info-close"; x.textContent = "×"; x.setAttribute("aria-label", "Schließen");
  const body = document.createElement("div");
  body.className = "info-body";
  const h = document.createElement("h2");
  h.className = "info-title"; h.textContent = title;
  body.append(h);
  card.append(x, body);
  modal.append(card);
  const onKey = e => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
  const close = () => {
    payCloseWindow = null;
    modal.remove();
    document.removeEventListener("keydown", onKey, true);
    if (back && back.isConnected) back.focus();
    if (onClose) onClose();
    syncLayers();
  };
  x.onclick = close;
  document.addEventListener("keydown", onKey, true);
  document.body.append(modal);
  payCloseWindow = close;
  syncLayers();
  return { body, close };
}

/** Bankdaten eintragen oder ändern. done(true) nach dem Speichern, sonst done(false). */
function editBank(done) {
  let saved = false;
  const { body, close } = payWindow("Konto für den QR-Code", () => { if (done) done(saved); });
  const old = readBank() || { name: "", iban: "", bic: "" };
  const note = document.createElement("p");
  note.className = "pay-note";
  note.textContent = "Auf dieses Konto überweisen die Kunden. Die Daten bleiben nur auf diesem Gerät und stehen auf jedem Lieferschein mit QR-Code.";
  body.append(note);
  const field = (label, value, placeholder) => {
    const f = document.createElement("div");
    f.className = "field pay-field";
    const l = document.createElement("label");
    const i = document.createElement("input");
    i.id = "pay-" + label.slice(0, 4).toLowerCase(); l.htmlFor = i.id;
    i.type = "text"; i.autocomplete = "off"; i.spellcheck = false; i.value = value; i.placeholder = placeholder;
    l.textContent = label;
    f.append(l, i); body.append(f);
    return i;
  };
  const name = field("Kontoinhaber", old.name, "Name genau wie bei der Bank");
  name.maxLength = 70;
  const iban = field("IBAN", prettyIban(old.iban), "AT…");
  iban.autocapitalize = "characters";
  iban.onblur = () => { iban.value = prettyIban(iban.value); };
  const bic = field("BIC (muss nicht sein)", old.bic, "");
  bic.autocapitalize = "characters";
  const err = document.createElement("p");
  err.className = "pay-error"; err.setAttribute("role", "alert");
  const ok = document.createElement("button");
  ok.type = "button"; ok.className = "btn-primary pay-wide"; ok.textContent = "Speichern";
  ok.onclick = () => {
    const b = { name: cleanHolder(name.value), iban: cleanIban(iban.value), bic: cleanBic(bic.value) };
    const problem = !b.name ? "Bitte den Kontoinhaber eintragen."
      : !ibanOk(b.iban) ? "Diese IBAN stimmt nicht. Bitte Ziffer für Ziffer vergleichen."
      : b.bic && !bicOk(b.bic) ? "Dieser BIC stimmt nicht. Du kannst das Feld auch leer lassen." : "";
    err.textContent = problem;
    if (problem) return;
    if (!storeSet(BANK_KEY, JSON.stringify(b))) { err.textContent = "Speichern hat nicht geklappt – Speicher voll oder gesperrt."; return; }
    saved = true;
    renderPay();
    close();
    toast("Konto gespeichert – bitte einmal mit der Banking-App testen");
  };
  body.append(err, ok);
  if (readBank()) {
    const del = document.createElement("button");
    del.type = "button"; del.className = "btn-danger pay-wide"; del.textContent = "Konto von diesem Gerät entfernen";
    del.onclick = () => {
      if (!confirm("Bankdaten von diesem Gerät entfernen?")) return;
      storeRemove(BANK_KEY);
      setPayMode("");
      close();
    };
    body.append(del);
  }
  if (!name.value) name.focus();
}

/** Code groß am Bildschirm: Der Kunde kann ihn gleich hier abscannen */
function showPayCode(order, justSaved) {
  if (!payReady(order)) return;
  const { body } = payWindow(`${justSaved ? "✓ Gespeichert – " : ""}Lieferschein ${order.no}`);
  body.append(payBlock(order, "pay-card"));
  const note = document.createElement("p");
  note.className = "pay-note";
  note.textContent = "Ob das Geld da ist, sieht man nur am Konto – die App erfährt es nicht.";
  body.append(note, payButton("QR-Code als Bild senden", () => sharePayImage(order)), payButton("Zahlungsdaten als Text senden", () => sharePayText(order)));
}

function payButton(label, fn) {
  const b = document.createElement("button");
  b.type = "button"; b.className = "btn-secondary pay-wide"; b.textContent = label;
  b.onclick = fn;
  return b;
}

/** Kann dieser Lieferschein ausgegeben werden? Fehlt etwas für den Code: sagen, was – nie still ohne Code. */
function payReady(order) {
  if (order.pay !== "qr") return true;
  if (!payAmountOk(order.total)) { toast("Mit QR-Code geht nur, wenn die Summe über 0 € ist", "warn"); return false; }
  if (readBank()) return true;
  editBank();
  toast("Für den QR-Code fehlt noch das Konto. Danach bitte noch einmal tippen.", "warn");
  return false;
}

/* ── QR-Code bei einem gespeicherten Lieferschein dazu- oder wegschalten ──
   Ändert nur „pay“ (und die Bearbeitungszeit): Waren, Summe, Nummer und Datum bleiben, wie sie sind. */
function setOrderPay(key, mode) {
  const orders = readOrders();
  const order = orders.find(o => o.key === key);
  if (!order) { toast("Lieferschein nicht gefunden", "error"); return; }
  if (mode === "qr") {
    if (!payAmountOk(order.total)) { payReady({ ...order, pay: "qr" }); return; }
    if (!readBank()) { editBank(saved => { if (saved) setOrderPay(key, "qr"); }); return; }
    order.pay = "qr";
  } else delete order.pay;
  // Zählt als Änderung: Ein schon ans Büro geschickter Tag wird damit wieder offen
  order.edited = Date.now();
  if (!writeOrders(orders)) { toast("Speichern fehlgeschlagen – Speicher voll oder gesperrt", "error"); return; }
  // Wird er gerade bearbeitet, dort gleich mitschalten – sonst gilt beim Speichern wieder das Alte
  if (editKey === key) setPayMode(mode);
  renderOrders();
  renderOrderDetail(order);
  document.querySelector("#orderDetail .pay-choice .toggleOn").focus({ preventScroll: true });
  toast(mode === "qr" ? `Lieferschein ${order.no}: jetzt mit QR-Code` : `Lieferschein ${order.no}: jetzt ohne QR-Code`);
}

function orderPayChoice(order) {
  const box = document.createElement("div");
  box.className = "pay-choice pay-choice--saved";
  box.setAttribute("role", "group"); box.setAttribute("aria-label", "Mit oder ohne QR-Code zum Bezahlen");
  [["", "Ohne QR-Code", "zahlt bar"], ["qr", "Mit QR-Code", "zahlt per Überweisung"]].forEach(([mode, label, sub]) => {
    const on = (order.pay === "qr") === (mode === "qr");
    const b = document.createElement("button");
    b.type = "button"; b.className = "btn-chip" + (on ? " toggleOn" : "");
    b.setAttribute("aria-pressed", String(on));
    const s = document.createElement("small");
    s.textContent = sub;
    b.append(label, s);
    b.onclick = () => { if (!on) setOrderPay(order.key, mode); };
    box.append(b);
  });
  return box;
}

/* ── Auswahl im Lieferschein ── */
const btnPayNone = document.getElementById("btnPayNone");
const btnPayQr = document.getElementById("btnPayQr");

function renderPay() {
  const qr = payMode === "qr", bank = readBank();
  [[btnPayNone, !qr], [btnPayQr, qr]].forEach(([b, on]) => {
    b.classList.toggle("toggleOn", on);
    b.setAttribute("aria-pressed", String(on));
  });
  document.body.classList.toggle("pay-qr", qr);
  const line = document.getElementById("payAccount");
  line.classList.toggle("hidden", !qr);
  const short = bank ? `${bank.name} · … ${bank.iban.slice(-4)}` : "noch keines";
  line.textContent = `Geht auf das Konto: ${short}`;
  document.getElementById("bankShort").textContent = short;
}

function setPayMode(mode) {
  payMode = mode === "qr" ? "qr" : "";
  renderPay();
  saveSale();
}

btnPayNone.onclick = () => setPayMode("");
btnPayQr.onclick = () => {
  if (readBank()) { setPayMode("qr"); return; }
  editBank(saved => { if (saved) setPayMode("qr"); });
};
document.getElementById("btnBank").onclick = () => editBank();
