/**
 * Projectname:            Oil-UP
 * Description:            An Application for writing checks and documenting outgoing products
 * Created:                30.01.2026             
 * Author:                 Breburda Dejan (https://breburda.at)
 */ 

const lblTotal = document.getElementById("lblTotal");
const lblSubTotal = document.getElementById("lblSubTotal");
const lblDiscount = document.getElementById("lblDiscount");
const rowAbzug = document.getElementById("rowAbzug");
const lblAbzug = document.getElementById("lblAbzug");
const lblAbzugLabel = document.getElementById("lblAbzugLabel");
const btnClearCart = document.getElementById("btnClearCart");
const btnClearOverride = document.getElementById('btnClearOverride');
const btnDiscountZ = document.getElementById("btnDiscountZ");
const btnDiscountF = document.getElementById("btnDiscountF");
const btnPrintPDF = document.getElementById("btnPrintPDF");
const btnFreeItem = document.getElementById("btnFreeItem");
const divCart = document.getElementById("divCart");
const divDiscounts = document.getElementById("divDiscounts");
const givenInput = document.getElementById('given-money');
const changeRow  = document.getElementById('changeRow');
const lblChange = document.getElementById('lblChange');
const cartCount = document.getElementById("cartCount");
const lblItemCount = document.getElementById("lblItemCount");
const productSearch = document.getElementById("productSearch");
const btnClearSearch = document.getElementById("btnClearSearch");
const searchCount = document.getElementById("searchCount");
const noResults = document.getElementById("noResults");
const btnMenu = document.getElementById("btnMenu");
const menuBadge = document.getElementById("menuBadge");
const menuOverlay = document.getElementById("menuOverlay");
const sideMenu = document.getElementById("sideMenu");
const btnCloseMenu = document.getElementById("btnCloseMenu");
const menuTitle = document.getElementById("menuTitle");
const menuListView = document.getElementById("menuListView");
const menuDetailView = document.getElementById("menuDetailView");
const btnBackToList = document.getElementById("btnBackToList");
const orderList = document.getElementById("orderList");
const orderDetail = document.getElementById("orderDetail");
const statToday = document.getElementById("statToday");
const statAll = document.getElementById("statAll");
const statRevenue = document.getElementById("statRevenue");
const btnExportOrders = document.getElementById("btnExportOrders");
const btnClearOrders = document.getElementById("btnClearOrders");
const btnSaveOrder = document.getElementById("btnSaveOrder");
const cartBar = document.getElementById("cartBar");
const cartBarCount = document.getElementById("cartBarCount");
const cartBarTotal = document.getElementById("cartBarTotal");
const cartPanel = document.getElementById("cartPanel");
const toastHost = document.getElementById("toastHost");


const customername = document.getElementById("customername");
const customernumber = document.getElementById("customernumber");
const customeraddress = document.getElementById("customeraddress");
const recipt = document.getElementById("reciptid");
const info = document.getElementById("info");

// Absender (wie im Prospekt) – steht unten auf jedem Lieferschein
const NOT_INVOICE_LINE = "Dies ist ein Lieferschein und keine Rechnung.";
const SENDER_LINE = "Tschinowitscher Weg 12 · 9500 Villach · Tel. +43 650 428 23 79 · office@colline-d-ulivi.com · www.colline-d-ulivi.com";

/** Neuer, leerer Lieferschein (gespeicherte Lieferscheine bleiben im Archiv) */
function resetSale() {
    cart = {};
    discounts = {};
    global_discount = 0;
    btnClearOverride.classList.add("hidden");
    customername.value = "";
    customernumber.value = "";
    customeraddress.value = "";
    recipt.value = "";
    info.value = "";
    payMode = "";   // jeder neue Lieferschein beginnt ohne QR-Code
    renderPay();
    savedKey = null;
    editKey = null;
    givenInput.value = "";
    changeRow.classList.add('hidden');
    // clear total override
    delete lblTotal.dataset.override;
    // gespeicherten Verkauf verwerfen und neue Lieferscheinnummer vergeben
    storeRemove(STORE.sale);
    ensureReceiptNumber();
    clearSteps();
    renderCart();
}

let closeUndoToast = null;
// Papierkorb: leert sofort, aber mit „Rückgängig“ (ein Fehltipp am Markt kostet sonst alles)
btnClearCart.onclick = () => {
    saveSale();
    const snapshot = storeGet(STORE.sale);
    // Nur bei einem neuen, noch nicht gespeicherten Lieferschein: sonst entstünde beim
    // Speichern ein Doppel (Nummer/Bearbeiten-Bezug gehen mit „Leeren“ verloren).
    // Dort hilft der Knopf „Rückgängig“, der Nummer und Bezug mit zurückholt.
    const beforeStep = (Object.keys(cart).length && !editKey && !savedKey) ? stepState() : null;
    resetSale();
    // „Zurück“ holt die Produkte auch nach „Leeren“ wieder
    if (beforeStep) { stepHistory = [beforeStep]; stepFuture = []; saveSteps(); renderStepBack(); }
    if (!snapshot) return;
    closeUndoToast = toast("Lieferschein geleert", "warn", {
        label: "Rückgängig",
        fn: () => {
            closeUndoToast = null;
            cart = {};
            discounts = {};
            // sonst hält renderCart die Summe von Hand für „veraltet“ und verwirft sie
            delete lblTotal.dataset.calc;
            storeSet(STORE.sale, snapshot);
            restoreSale();
            ensureReceiptNumber();
            renderCart();
            clearSteps(); // der leere Zwischenstand soll nicht im „Zurück“ landen
            toast("Wiederhergestellt");
        }
    });
};

btnDiscountZ.onclick = () => {
  global_discount = global_discount === 0.1 ? 0 : 0.1;
  renderCart();
};

btnDiscountF.onclick = () => {
  global_discount = global_discount === 0.15 ? 0 : 0.15;
  renderCart();
};


// Dunkles Baum-Logo für den Ausdruck vorab laden (das weiße wäre auf Papier unsichtbar)
let pdfLogo = null;
fetch("img/logo-baum-dunkel.png")
  .then(r => r.ok ? r.blob() : null)
  .then(b => {
    if (!b) return;
    const fr = new FileReader();
    fr.onload = () => { pdfLogo = fr.result; };
    fr.readAsDataURL(b);
  })
  .catch(() => {});

/** Größe lesbar machen: "12*1L" -> "12 × 1 L", "8kg" -> "8 kg" */
function prettySize(size) {
  if (!size) return "";
  return String(size)
    .replace(/\*/g, " × ")
    .replace(/(\d)\s*(ml|L|kg)\b/g, "$1 $2");
}

/** Produktname für den Ausdruck: so, dass auch Kunden sofort wissen, was gemeint ist. */
function pdfProductTitle(l) {
  let name = l.name || "";
  const m = name.match(/^([A-Z])\s+(.+)$/); // "A Geschenkspackung" -> "Geschenkspackung A"
  if (m) name = `${m[2]} ${m[1]}`;
  return l.variant && !l.gift ? `${name} – ${l.variant}` : name;
}

/**
 * Lieferschein als PDF (A4): Kopf mit Logo, Tabelle der Produkte,
 * Abzüge, Summe, Dank. Mehrseitig mit wiederholtem Tabellenkopf.
 */
/**
 * Die eingebauten PDF-Schriften kennen nur westeuropäische Zeichen.
 * Andere Buchstaben werden zum nächsten passenden gemacht (Č -> C, ł -> l),
 * statt unleserlich zu erscheinen. Umlaute, ß, é, š, ž, € bleiben.
 */
const PDF_EXTRA = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
const PDF_MAP = { "ł": "l", "Ł": "L", "đ": "d", "Đ": "D", "ı": "i", "ħ": "h", "Ħ": "H", "ŧ": "t", "ŋ": "n", "ſ": "s",
  "А":"A","Б":"B","В":"V","Г":"G","Д":"D","Е":"E","Ё":"E","Ж":"Zh","З":"Z","И":"I","Й":"J","К":"K","Л":"L","М":"M","Н":"N","О":"O","П":"P","Р":"R","С":"S","Т":"T","У":"U","Ф":"F","Х":"H","Ц":"C","Ч":"Ch","Ш":"Sh","Щ":"Shch","Ъ":"","Ы":"Y","Ь":"","Э":"E","Ю":"Ju","Я":"Ja","Ђ":"Dj","Ј":"J","Љ":"Lj","Њ":"Nj","Ћ":"C","Џ":"Dz" };
function pdfSafe(text) {
  let out = "";
  for (const ch of String(text ?? "")) {
    if (ch.charCodeAt(0) <= 0xff || PDF_EXTRA.includes(ch)) { out += ch; continue; }
    const low = ch.toLowerCase() !== ch;
    const m = PDF_MAP[ch] ?? (PDF_MAP[ch.toUpperCase()] !== undefined ? PDF_MAP[ch.toUpperCase()].toLowerCase() : undefined);
    if (m !== undefined) { out += m; continue; }
    const base = ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    out += [...base].every(c => c.charCodeAt(0) <= 0xff) && base ? base : "?";
  }
  return out;
}

/** jsPDF-Dokument, das jeden Text automatisch mit pdfSafe druckbar macht */
function newPdfDoc() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const fix = t => Array.isArray(t) ? t.map(pdfSafe) : pdfSafe(t);
  const text = doc.text.bind(doc), split = doc.splitTextToSize.bind(doc);
  doc.text = (t, ...rest) => text(fix(t), ...rest);
  doc.splitTextToSize = (t, ...rest) => split(pdfSafe(t), ...rest);
  return doc;
}

/** Lieferschein-PDF. Mit { withCopy: true } (Drucken, wenn PRINT_WITH_COPY an ist) folgt ab einer neuen
    Seite eine zweite Ausfertigung mit dem Vermerk „KOPIE“. */
function buildPDFDoc(order, opts = {}) {
  const o = order || snapshotOrder();
  const doc = newPdfDoc();
  drawLieferschein(doc, o, "");
  if (opts.withCopy) { doc.addPage(); drawLieferschein(doc, o, "KOPIE"); }
  return doc;
}

function drawLieferschein(doc, o, mark) {
  const firstPage = doc.getNumberOfPages();

  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 48;
  const R = W - M;

  const OLIVE = [58, 72, 32], TEXT = [40, 40, 36], GREY = [118, 114, 102],
        GOLD = [196, 160, 92], TERRA = [176, 88, 50], SHADE = [241, 237, 225], RULE = [222, 216, 200];
  const color = c => doc.setTextColor(c[0], c[1], c[2]);
  const font = (f, st, size) => { doc.setFont(f, st); doc.setFontSize(size); };

  const d = new Date(o.ts);
  const pad = x => String(x).padStart(2, "0");
  const dateStr = `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
  const timeStr = `${pad(d.getHours())}:${pad(d.getMinutes())} Uhr`;

  // ── Kopf ──
  let x0 = M;
  if (pdfLogo) {
    try { doc.addImage(pdfLogo, "PNG", M, 36, 59, 50); x0 = M + 74; } catch { /* ohne Logo weiter */ }
  }
  font("times", "bold", 24); color(OLIVE);
  doc.text("Colline degli Ulivi", x0, 64);
  font("times", "italic", 10.5); color(GREY);
  doc.text("di Daniele De Simone · Bio-Olivenöl · Balsamico · Feinkost", x0, 80);

  font("helvetica", "bold", 17); color(TERRA);
  doc.text(mark ? `LIEFERSCHEIN – ${mark}` : "LIEFERSCHEIN", R, 56, { align: "right" });
  font("helvetica", "normal", 10); color(TEXT);
  let hy = 74;
  if (o.no && o.no !== "—") { doc.text(`Nr. ${o.no}`, R, hy, { align: "right" }); hy += 14; }
  doc.text(`Datum: ${dateStr}`, R, hy, { align: "right" }); hy += 14;
  doc.text(`Uhrzeit: ${timeStr}`, R, hy, { align: "right" }); hy += 14;

  let y = Math.max(hy, 100) + 6;
  doc.setDrawColor(GOLD[0], GOLD[1], GOLD[2]); doc.setLineWidth(1.2);
  doc.line(M, y, R, y);
  y += 24;

  // ── Kunde ──
  const c = o.customer || {};
  if (c.name || c.number || c.address) {
    font("helvetica", "normal", 8.5); color(GREY);
    doc.text("KUNDE", M, y); y += 14;
    if (c.name) { font("helvetica", "bold", 11.5); color(TEXT); doc.splitTextToSize(c.name, R - M).forEach(t => { doc.text(t, M, y); y += 15; }); }
    font("helvetica", "normal", 10); color(TEXT);
    if (c.address) { doc.splitTextToSize(c.address, 300).forEach(t => { doc.text(t, M, y); y += 13; }); }
    if (c.number) { doc.text(`Tel. ${c.number}`, M, y); y += 13; }
    y += 12;
  }

  // ── Tabelle ──
  const colQty = M + 8, colName = M + 52, colUnit = R - 92, colSum = R - 8;
  const tableHead = () => {
    doc.setFillColor(SHADE[0], SHADE[1], SHADE[2]);
    doc.rect(M, y, R - M, 22, "F");
    font("helvetica", "bold", 8.5); color(OLIVE);
    doc.text("MENGE", colQty, y + 14.5);
    doc.text("PRODUKT", colName, y + 14.5);
    doc.text("EINZELPREIS", colUnit, y + 14.5, { align: "right" });
    doc.text("BETRAG", colSum, y + 14.5, { align: "right" });
    y += 22;
  };
  const footerSpace = 92;
  const newPage = () => { doc.addPage(); y = 56; tableHead(); };
  tableHead();

  o.lines.forEach(l => {
    const title = pdfProductTitle(l);
    const sub = l.gift ? "Als kleines Dankeschön – Geschenk"
      : (l.contents && l.contents.length ? "Inhalt: " + l.contents.map(c => c.replace(/^Olivenöl mit /, "")).join(", ") : prettySize(l.size));
    font("helvetica", "bold", 10.5);
    const titleLines = doc.splitTextToSize(title, colUnit - colName - 60);
    font("helvetica", "normal", 9);
    const subLines = sub ? doc.splitTextToSize(sub, colUnit - colName - 60) : [];
    const rowH = 7 + titleLines.length * 13 + subLines.length * 11 + 5;
    if (y + rowH > H - footerSpace) newPage();

    let ty = y + 15;
    font("helvetica", "bold", 11); color(TEXT);
    doc.text(`${l.qty} ×`, colQty, ty);
    font("helvetica", "bold", 10.5);
    titleLines.forEach((t, i) => doc.text(t, colName, ty + i * 13));
    if (subLines.length) {
      font("helvetica", "normal", 9); color(GREY);
      subLines.forEach((t, i) => doc.text(t, colName, ty + titleLines.length * 13 - 1 + i * 11));
    }

    font("helvetica", "normal", 10); color(TEXT);
    if (l.gift) {
      doc.text("–", colUnit, ty, { align: "right" });
      font("helvetica", "bolditalic", 10); color(TERRA);
      doc.text("Geschenk", colSum, ty, { align: "right" });
    } else {
      doc.text(euro(l.price), colUnit, ty, { align: "right" });
      font("helvetica", "bold", 10.5);
      doc.text(euro(l.price * l.qty), colSum, ty, { align: "right" });
    }
    y += rowH;
    doc.setDrawColor(RULE[0], RULE[1], RULE[2]); doc.setLineWidth(0.6);
    doc.line(M, y, R, y);
  });

  // ── Summen ──
  const rows = [];
  rows.push([`Zwischensumme (${o.items} ${o.items === 1 ? "Produkt" : "Produkte"})`, euro(o.subtotal)]);
  // Erst die Gratis-Artikel (voller Preis), dann der Rabatt auf den Rest –
  // so ergeben die Zeilen auf dem Papier genau die Summe.
  let free = 0;
  (o.discountLines || []).forEach(l => {
    const t = `Gratis: ${l.qty} × ${pdfProductTitle(l)}${l.size ? " " + prettySize(l.size) : ""}`;
    const v = round2(l.price * l.qty);
    free += v;
    rows.push([t, "- " + euro(v)]);
  });
  if (o.globalDiscount > 0) {
    // Rabatt = Abzug gesamt − Gratis: stimmt immer mit der gespeicherten Summe überein
    const rebate = round2((Number(o.discountAmount) || 0) - free);
    rows.push([`Rabatt ${Math.round(o.globalDiscount * 100)} %`, "- " + euro(rebate)]);
  }

  if (o.isOverridden) {
    const diff = round2(Number(o.total) - (Number(o.subtotal) - (Number(o.discountAmount) || 0)));
    if (diff !== 0) rows.push([diff < 0 ? "Nachlass (vereinbarter Preis)" : "Aufschlag (vereinbarter Preis)", (diff < 0 ? "- " : "+ ") + euro(Math.abs(diff))]);
  }

  font("helvetica", "normal", 10);
  const rowLines = rows.map(([label]) => doc.splitTextToSize(label, 175));
  const needed = 20 + rowLines.reduce((n, l) => n + 17 + (l.length - 1) * 12, 0) + 44 + 16 + (o.isOverridden ? 14 : 0);
  if (y + needed > H - footerSpace) { doc.addPage(); y = 56; }
  y += 22;
  const labelX = R - 250;
  rows.forEach(([label, val], i) => {
    font("helvetica", "normal", 10); color(TEXT);
    doc.text(val, colSum, y, { align: "right" });
    rowLines[i].forEach((t, k) => { doc.text(t, labelX, y + k * 12); });
    y += 17 + (rowLines[i].length - 1) * 12;
  });

  y += 2;
  doc.setFillColor(SHADE[0], SHADE[1], SHADE[2]);
  doc.rect(labelX - 10, y - 4, R - labelX + 10, 32, "F");
  doc.setDrawColor(GOLD[0], GOLD[1], GOLD[2]); doc.setLineWidth(1.2);
  doc.line(labelX - 10, y - 4, R, y - 4);
  font("times", "bold", 15); color(OLIVE);
  doc.text("Warenwert", labelX, y + 17);
  font("helvetica", "bold", 15); color(TEXT);
  doc.text(euro(o.total), colSum, y + 17, { align: "right" });
  y += 40;
  // Bar gegeben / Rückgeld bewusst NICHT auf dem Lieferschein: bezahlt wird
  // über die Registrierkasse, der Lieferschein ist kein Zahlungsbeleg.
  if (y + 14 > H - footerSpace) { doc.addPage(); y = 56; }
  font("helvetica", "bold", 9.5); color(TEXT);
  doc.text(NOT_INVOICE_LINE, R, y, { align: "right" });
  y += 16;

  // ── Bezahlen per Überweisung (nur bei „mit QR-Code“) ──
  if (o.pay === "qr") y = drawPayBlock(doc, o, M, R, y, H - footerSpace, () => { doc.addPage(); return 56; });

  // ── Hinweis ──
  if (c.info) {
    font("helvetica", "normal", 9.5);
    const noteLines = doc.splitTextToSize(c.info, R - M);
    if (y + 26 + noteLines.length * 13 > H - footerSpace) { doc.addPage(); y = 56; }
    y += 14;
    font("helvetica", "bold", 8.5); color(GREY); doc.text("HINWEIS", M, y); y += 13;
    font("helvetica", "normal", 9.5); color(TEXT);
    noteLines.forEach(t => { doc.text(t, M, y); y += 13; });
  }

  // ── Fuß auf jeder Seite (dieser Ausfertigung) ──
  const lastPage = doc.getNumberOfPages();
  const pages = lastPage - firstPage + 1;
  for (let p = firstPage; p <= lastPage; p++) {
    const i = p - firstPage + 1;
    doc.setPage(p);
    doc.setDrawColor(GOLD[0], GOLD[1], GOLD[2]); doc.setLineWidth(0.6);
    doc.line(W / 2 - 60, H - 58, W / 2 + 60, H - 58);
    font("times", "italic", 12); color(OLIVE);
    doc.text("Grazie mille – danke für Ihren Besuch!", W / 2, H - 40, { align: "center" });
    font("helvetica", "normal", 8.5); color(GREY);
    doc.text(SENDER_LINE, W / 2, H - 26, { align: "center" });
    if (pages > 1) doc.text(`Seite ${i} von ${pages}`, R, H - 14, { align: "right" });
  }
  doc.setPage(lastPage);
}

function pdfFileName(order) {
  const ts = order ? order.ts : Date.now();
  const no = order ? order.no : (recipt.value.trim() || "ohne-nr");
  return `Colline_Lieferschein_${no}_${dayKey(ts)}.pdf`;
}

/** Download anstoßen. Auf iOS öffnet Safari das PDF statt es direkt zu speichern. */
function downloadPDF(doc, fileName) {
  const url = URL.createObjectURL(doc.output("blob"));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();

  setTimeout(() => {
    if (a.parentNode) document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 500);
}

/* ── Drucken: Lieferschein als Druckblatt (wie das PDF) über das Druckfenster
   des Systems. Funktioniert am PC, am iPhone/iPad (AirPrint) und unter Android. ── */
const printSheet = document.getElementById("printSheet");
const printLogo = new Image();
printLogo.src = "img/logo-baum-dunkel.png";

function buildPrintSheet(o) {
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const d = new Date(o.ts);
  const pad = x => String(x).padStart(2, "0");
  printSheet.innerHTML = "";

  const head = el("div", "ps-head");
  const brand = el("div", "ps-brand");
  const logo = printLogo.cloneNode();
  logo.alt = "";
  logo.className = "ps-logo";
  const bt = el("div");
  bt.append(el("div", "ps-name", "Colline degli Ulivi"), el("div", "ps-tag", "di Daniele De Simone · Bio-Olivenöl · Balsamico · Feinkost"));
  brand.append(logo, bt);
  const meta = el("div", "ps-meta");
  meta.append(el("div", "ps-title", "LIEFERSCHEIN"));
  if (o.no && o.no !== "—") meta.append(el("div", null, `Nr. ${o.no}`));
  meta.append(el("div", null, `Datum: ${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`));
  meta.append(el("div", null, `Uhrzeit: ${pad(d.getHours())}:${pad(d.getMinutes())} Uhr`));
  head.append(brand, meta);
  printSheet.append(head);

  const c = o.customer || {};
  if (c.name || c.number || c.address) {
    const cu = el("div", "ps-customer");
    cu.append(el("div", "ps-label", "KUNDE"));
    if (c.name) cu.append(el("div", "ps-cname", c.name));
    if (c.address) cu.append(el("div", null, c.address));
    if (c.number) cu.append(el("div", null, `Tel. ${c.number}`));
    printSheet.append(cu);
  }

  const table = el("table", "ps-table");
  const thead = el("thead");
  const hr = el("tr");
  [["Menge", "ps-qty"], ["Produkt", ""], ["Einzelpreis", "ps-num"], ["Betrag", "ps-num"]].forEach(([t, cls]) => hr.append(el("th", cls, t)));
  thead.append(hr);
  const tbody = el("tbody");
  o.lines.forEach(l => {
    const tr = el("tr");
    tr.append(el("td", "ps-qty", `${l.qty} ×`));
    const td = el("td");
    td.append(el("div", "ps-pname", pdfProductTitle(l)));
    const sub = l.gift ? "Als kleines Dankeschön – Geschenk"
      : (l.contents && l.contents.length ? "Inhalt: " + l.contents.map(x => x.replace(/^Olivenöl mit /, "")).join(", ") : prettySize(l.size));
    if (sub) td.append(el("div", "ps-sub", sub));
    tr.append(td);
    tr.append(el("td", "ps-num", l.gift ? "–" : euro(l.price)));
    tr.append(el("td", "ps-num ps-strong" + (l.gift ? " ps-gift" : ""), l.gift ? "Geschenk" : euro(l.price * l.qty)));
    tbody.append(tr);
  });
  table.append(thead, tbody);
  printSheet.append(table);

  const sums = el("div", "ps-sums");
  const row = (label, val, cls) => {
    const r = el("div", "ps-row" + (cls ? " " + cls : ""));
    r.append(el("span", null, label), el("span", null, val));
    sums.append(r);
  };
  row(`Zwischensumme (${o.items} ${o.items === 1 ? "Produkt" : "Produkte"})`, euro(o.subtotal));
  let free = 0;
  (o.discountLines || []).forEach(l => {
    const v = round2(l.price * l.qty);
    free += v;
    row(`Gratis: ${l.qty} × ${pdfProductTitle(l)}${l.size ? " " + prettySize(l.size) : ""}`, "- " + euro(v));
  });
  if (o.globalDiscount > 0) {
    row(`Rabatt ${Math.round(o.globalDiscount * 100)} %`, "- " + euro(round2((Number(o.discountAmount) || 0) - free)));
  }
  if (o.isOverridden) {
    const diff = round2(Number(o.total) - (Number(o.subtotal) - (Number(o.discountAmount) || 0)));
    if (diff !== 0) row(diff < 0 ? "Nachlass (vereinbarter Preis)" : "Aufschlag (vereinbarter Preis)", (diff < 0 ? "- " : "+ ") + euro(Math.abs(diff)));
  }
  row("Warenwert", euro(o.total), "ps-total");
  // Summen, Hinweis, Dank und Absender bleiben zusammen – nie allein auf einer neuen Seite
  const end = el("div", "ps-end");
  end.append(sums, el("div", "ps-notice", NOT_INVOICE_LINE));
  const pay = payBlock(o, "ps-pay");
  if (pay) end.append(pay);
  if (c.info) {
    const n = el("div", "ps-info");
    n.append(el("div", "ps-label", "HINWEIS"), el("div", null, c.info));
    end.append(n);
  }
  end.append(el("div", "ps-foot", "Grazie mille – danke für Ihren Besuch!"));
  end.append(el("div", "ps-sender", SENDER_LINE));
  printSheet.append(end);

  // Rahmen-Tabelle: Seitenränder oben/unten als wiederholter Kopf/Fuß.
  // So kann @page oben/unten 0 Rand haben – der Browser druckt dann KEINE
  // eigene Kopf-/Fußzeile (Internet-Adresse der App, Datum, Seitentitel).
  const frame = document.createElement("table");
  frame.className = "ps-frame";
  const spacer = (tag) => {
    const sec = document.createElement(tag);
    const sRow = document.createElement("tr");
    const sCell = document.createElement("td");
    sCell.className = "ps-gap";
    sRow.appendChild(sCell);
    sec.appendChild(sRow);
    return sec;
  };
  const fBody = document.createElement("tbody");
  const fRow = document.createElement("tr");
  const fCell = document.createElement("td");
  fCell.className = "ps-content";
  fCell.append(...printSheet.childNodes);
  fRow.appendChild(fCell);
  fBody.appendChild(fRow);
  frame.append(spacer("thead"), spacer("tfoot"), fBody);
  printSheet.appendChild(frame);
}

/** Zweite Ausfertigung „KOPIE“ ans Druckblatt hängen (beginnt auf neuer Seite) */
function addPrintCopy() {
  const orig = printSheet.querySelector(".ps-frame");
  if (!orig) return;
  const copy = orig.cloneNode(true);
  copy.classList.add("ps-frame--copy");
  const title = copy.querySelector(".ps-title");
  if (title) title.textContent = "LIEFERSCHEIN – KOPIE";
  printSheet.appendChild(copy);
}

/* iPhone/iPad (auch iPad mit „Desktop-Ansicht“): Safari druckt bei
   window.print() IMMER eine eigene Kopf-/Fußzeile mit der Internet-Adresse
   der App und dem Datum – das lässt sich per CSS nicht abschalten.
   Darum gibt es dort statt des Druckfensters das fertige PDF über das
   Teilen-Menü (Drucken, In Dateien sichern, …). Im PDF steht keine Adresse. */
const IS_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/* Zweite Ausfertigung „KOPIE“ beim Drucken. Derzeit aus (Wunsch: bis zur
   Bestell-Saison Oktober 2027 nur 1 Seite). Zum Einschalten auf true setzen. */
const PRINT_WITH_COPY = false;

function printOrderIOS(order) {
  const fileName = pdfFileName(order);
  let file = null;
  try {
    const blob = buildPDFDoc(order, { withCopy: PRINT_WITH_COPY }).output("blob");
    file = new File([blob], fileName, { type: "application/pdf" });
  } catch {
    toast("PDF konnte nicht erstellt werden – im Archiv erneut versuchen", "error");
    return;
  }
  const fallback = () => {
    downloadPDF({ output: () => file }, fileName);
    toast("PDF geöffnet – zum Drucken auf Teilen → Drucken tippen");
  };
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file] }).catch(err => {
      if (err && err.name === "AbortError") return; // selbst abgebrochen
      fallback();
    });
  } else {
    fallback();
  }
}

function printOrder(order) {
  if (!payReady(order)) return;
  if (IS_IOS) { printOrderIOS(order); return; }
  buildPrintSheet(order);
  if (PRINT_WITH_COPY) addPrintCopy();   // Original + Kopie
  try { window.print(); } catch { toast("Drucken nicht möglich – im Archiv als PDF speichern", "error"); }
}

/** Nach dem Speichern: Blatt zu, leerer Lieferschein für den nächsten Kunden */
function finishSale(order, text) {
  resetSale();
  closeCart();
  window.scrollTo({ top: 0 });
  toast(`Lieferschein ${order.no} ${text} – bereit für den nächsten Kunden`);
}

btnPrintPDF.onclick = () => {
  const order = saveOrder({ quiet: true });
  if (!order) return;
  printOrder(order);
  finishSale(order, IS_IOS ? "gespeichert – zum Drucken im Menü auf „Drucken“ tippen" : "gespeichert (nochmal drucken: im Archiv)");
};

btnSaveOrder.onclick = () => {
  const order = saveOrder({ quiet: true });
  if (!order) return;
  finishSale(order, "gespeichert");
  // Sonst bekäme der Kunde den Code nicht zu sehen
  if (order.pay === "qr") showPayCode(order, true);
};

/** PDF über das Teilen-Menü des Geräts verschicken (WhatsApp, Mail, …).
    Läuft direkt über das Gerät – nichts wird in eine Cloud geladen. */
function shareOrder(order) {
  if (!payReady(order)) return;
  const fileName = pdfFileName(order);
  let doc, file = null;
  try {
    doc = buildPDFDoc(order);
    if (typeof File === "function") file = new File([doc.output("blob")], fileName, { type: "application/pdf" });
  } catch {
    toast("PDF konnte nicht erstellt werden", "error");
    return;
  }
  const fallback = () => {
    downloadPDF(doc, fileName);
    toast("Senden geht in diesem Browser nicht – PDF wurde gespeichert, bitte selbst anhängen", "warn");
  };
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
    const share = () => navigator.share({ files: [file], title: `Lieferschein ${order.no}` });
    share().catch(err => {
      if (err && err.name === "AbortError") return;   // selbst abgebrochen
      if (err && err.name === "NotAllowedError") {
        // Nach einer Rückfrage erlaubt der Browser das Teilen erst nach einem neuen Tippen
        toast("Zum Senden bitte noch einmal tippen (geht auch später im Archiv)", "ok", {
          label: "Jetzt senden", ms: 30000,
          fn: () => share().catch(e => { if (!e || e.name !== "AbortError") fallback(); })
        });
        return;
      }
      fallback();
    });
  } else {
    fallback();
  }
}

const btnShareOrder = document.getElementById("btnShareOrder");
btnShareOrder.onclick = () => {
  const order = saveOrder({ quiet: true });
  if (!order) return;
  shareOrder(order);
  finishSale(order, "gespeichert");
  if (order.pay === "qr") toast("Zahlt der Kunde am selben Handy? Dann auch den QR-Code als Bild schicken.", "ok",
    { label: "Bild senden", fn: () => sharePayImage(order), ms: 60000 });
};

/* ── Export und Massenlöschung ── */
function csvCell(value) {
  let s = String(value ?? "");
  // Text, der mit = + - @ beginnt, würde Excel als Formel ausführen -> mit ' entschärfen
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s) && !/^[+-]?\d[\d.,]*$/.test(s)) s = "'" + s;
  return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function exportOrdersCSV() {
  const orders = readOrders();
  if (orders.length === 0) return;

  // Semikolon und Komma-Dezimaltrenner: so öffnet Excel auf deutschen Systemen sauber
  const rows = [[
    "Datum", "Zeit", "Lieferscheinnummer", "Kunde", "Telefon", "Adresse", "Notiz", "Produkte",
    "Zwischensumme", "Abzug", "Warenwert", "Positionen", "Gratis"
  ]];
  // Spalte „Zahlung“ nur, wenn es Lieferscheine mit QR-Code gibt
  const withPay = orders.some(o => o.pay === "qr");
  if (withPay) rows[0].push("Zahlung");

  const num = v => (Number(v) || 0).toFixed(2).replace(".", ",");

  [...orders].sort((a, b) => a.ts - b.ts).forEach(o => {
    const d = new Date(o.ts);
    const describe = l => `${l.qty}x ${[l.name, l.variant, l.size].filter(Boolean).join(" ")} à ${num(l.price)}`;
    const positions = (o.lines || []).map(describe).join(" | ");
    const free = (o.discountLines || []).map(describe).join(" | ");
    const c = o.customer || {};

    rows.push([
      d.toLocaleDateString("de-AT"),
      d.toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit" }),
      String(o.no ?? ""), c.name || "", c.number || "", c.address || "", c.info || "", o.items,
      num(o.subtotal), num(o.discountAmount), num(o.total),
      positions, free,
      ...(withPay ? [o.pay === "qr" ? "Überweisung (QR-Code)" : ""] : [])
    ]);
  });

  const csv = rows.map(r => r.map(csvCell).join(";")).join("\r\n");
  // BOM, damit Excel die Umlaute richtig liest
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = `Colline_Lieferscheine_${dayKey(Date.now())}.csv`;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();

  setTimeout(() => {
    if (a.parentNode) document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 500);

  toast("CSV exportiert (zum Ansehen in Excel)");
}

btnExportOrders.onclick = exportOrdersCSV;

/* ── Komplette Sicherung: Datei speichern und wieder einlesen ── */
function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    if (a.parentNode) document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 500);
}

/** Inhalt einer Sicherungsdatei (alle Lieferscheine) */
function backupBlob(orders) {
  const data = {
    app: "colline-lieferschein",
    version: 1,
    created: new Date().toISOString(),
    seq: storeGet(STORE.seq) || "0",
    // falls das Archiv einmal beschädigt war: die geretteten Rohdaten mitsichern
    beschaedigt: storeGet(STORE.orders + ".beschaedigt") || undefined,
    closedDays: readClosedDays(),
    orders
  };
  return new Blob([JSON.stringify(data)], { type: "application/json" });
}

function backupOrders() {
  const orders = readOrders();
  if (orders.length === 0) return;
  const fileName = `Colline_Sicherung_${dayKey(Date.now())}.json`;
  const blob = backupBlob(orders);
  const done = () => {
    storeSet(STORE.lastBackup, String(Date.now()));
    toast(`Sicherung mit ${orders.length} ${orders.length === 1 ? "Lieferschein" : "Lieferscheinen"} gespeichert`);
  };
  // iPhone/iPad: über das Teilen-Menü („In Dateien sichern“, Mail, Drive …) –
  // ein normaler Download landet dort oft nicht zuverlässig in „Dateien“.
  if (IS_IOS && typeof File === "function") {
    const file = new File([blob], fileName, { type: "application/json" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file] })
        .then(done)
        .catch(err => {
          if (err && err.name === "AbortError") { toast("Sicherung abgebrochen – nicht gespeichert", "warn"); return; }
          downloadBlob(blob, fileName);
          toast("Sicherung geöffnet – bitte über Teilen → „In Dateien sichern“ ablegen", "warn");
        });
      return;
    }
  }
  downloadBlob(blob, fileName);
  done();
}

/** Prüft einen Beleg aus einer Sicherungsdatei; unbrauchbare werden verworfen. */
function cleanOrder(o) {
  const money = v => Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) < 1e7;
  const str = v => (typeof v === "string" ? v : "").slice(0, 500);
  if (!o || typeof o !== "object" || typeof o.key !== "string" || !o.key) return null;
  if (!Number.isFinite(o.ts) || o.ts < 946684800000 || o.ts > Date.now() + 86400000 * 366) return null;
  const line = l => (l && typeof l === "object" && typeof l.name === "string" && money(l.price) &&
    Number.isInteger(l.qty) && l.qty > 0 && l.qty < 100000) ? {
      id: str(l.id), name: str(l.name), variant: l.variant ? str(l.variant) : null, size: l.size ? str(l.size) : null,
      price: Number(l.price), qty: l.qty, gift: !!l.gift,
      contents: Array.isArray(l.contents) ? l.contents.filter(c => typeof c === "string").map(str) : null
    } : null;
  if (!Array.isArray(o.lines) || !o.lines.length) return null;
  const lines = o.lines.map(line);
  const dlines = Array.isArray(o.discountLines) ? o.discountLines.map(line) : [];
  if (lines.includes(null) || dlines.includes(null)) return null;
  if (![o.subtotal, o.total].every(money) || !money(o.discountAmount ?? 0) || !money(o.given ?? 0)) return null;
  if (typeof o.no !== "string" && typeof o.no !== "number") return null;
  if (o.ts > Date.now() + 86400000) return null;
  const sub = lines.reduce((t, l) => t + round2(l.price * l.qty), 0);
  if (Math.abs(sub - Number(o.subtotal)) > 0.011) return null;
  if (Number(o.discountAmount || 0) > Number(o.subtotal) + 0.001) return null;
  const calcTotal = round2(Number(o.subtotal) - Number(o.discountAmount || 0));
  if (!o.isOverridden && Math.abs(calcTotal - Number(o.total)) > 0.011) return null;
  if (o.change !== undefined && !(Number.isFinite(Number(o.change)) && Math.abs(Number(o.change)) < 1e7)) return null;
  const c = o.customer && typeof o.customer === "object" ? o.customer : {};
  return {
    key: o.key.slice(0, 100), no: String(o.no).slice(0, 20), ts: o.ts, day: dayKey(o.ts),
    customer: { name: str(c.name), number: str(c.number), address: str(c.address), info: str(c.info) },
    globalDiscount: [0, 0.1, 0.15].includes(o.globalDiscount) ? o.globalDiscount : 0,
    lines, discountLines: dlines,
    items: lines.reduce((n, l) => n + l.qty, 0),
    subtotal: Number(o.subtotal), discountAmount: Number(o.discountAmount) || 0, total: Number(o.total),
    isOverridden: !!o.isOverridden,
    ...(Number.isFinite(o.edited) && o.edited > 0 && o.edited <= Date.now() + 86400000 ? { edited: o.edited } : {}),
    ...(o.pay === "qr" ? { pay: "qr" } : {}),
    // Bargeld nur bei alten Lieferscheinen vorhanden – sonst nichts dazuerfinden
    ...(o.given !== undefined ? { given: Number(o.given) || 0, change: Number.isFinite(Number(o.change)) ? Number(o.change) : 0 } : {})
  };
}

/** Liest eine Sicherung ein. Fehlende Lieferscheine kommen dazu; ein vorhandener
    wird nur ersetzt, wenn er in der Sicherung später bearbeitet wurde. */
function restoreOrders(text) {
  let data;
  try { data = JSON.parse(text); } catch { data = null; }
  if (!data || data.app !== "colline-lieferschein" || !Array.isArray(data.orders)) {
    toast("Das ist keine Sicherungsdatei dieser App", "error");
    return;
  }
  const valid = data.orders.map(cleanOrder).filter(Boolean);
  const broken = data.orders.length - valid.length;
  if (broken) toast(`${broken} Lieferscheine in der Sicherung sind beschädigt und werden ausgelassen`, "warn");
  const orders = readOrders();
  const have = new Set(orders.map(o => o.key));
  const add = valid.filter(o => !have.has(o.key));
  const changedAt = o => Number(o.edited) || 0;
  const newer = new Map(valid.filter(o => orders.some(x => x.key === o.key && changedAt(o) > changedAt(x))).map(o => [o.key, o]));
  if (editKey && newer.has(editKey)) {
    toast("Der Lieferschein, den du gerade bearbeitest, ist in der Sicherung neuer. Bitte zuerst speichern oder abbrechen.", "warn");
    return;
  }
  const count = n => `${n} ${n === 1 ? "Lieferschein" : "Lieferscheine"}`;
  if (add.length === 0 && newer.size === 0) {
    toast("Alle Lieferscheine aus der Sicherung sind schon da");
    return;
  }
  // Nummern, die es hier schon gibt (z. B. zweites Gerät oder neu angefangen)
  const clash = [...add, ...newer.values()].filter(o => orders.some(x => x.key !== o.key && sameNo(x.no, o.no)));
  const what = [
    add.length ? `${count(add.length)} ${add.length === 1 ? "kommt" : "kommen"} dazu.` : "",
    newer.size ? `${count(newer.size)} ${newer.size === 1 ? "wurde" : "wurden"} in der Sicherung später geändert und ${newer.size === 1 ? "wird" : "werden"} hier ersetzt.` : ""
  ].filter(Boolean).join("\n");
  let msg = `Sicherung übernehmen?\n\n${what}\n\nAlle anderen Lieferscheine bleiben unverändert.`;
  if (clash.length) {
    const list = clash.slice(0, 8).map(o => `Nr. ${o.no} (${o.customer.name || "ohne Name"}, ${euro(o.total)})`).join("\n");
    msg = `ACHTUNG: ${clash.length} davon haben eine Nummer, die es hier schon gibt:\n${list}${clash.length > 8 ? "\n…" : ""}\n\n${what}\n\n` +
          `OK = trotzdem alle übernehmen (diese Nummern gibt es dann doppelt)\n` +
          `Abbrechen = nichts übernehmen`;
  }
  if (!confirm(msg)) return;
  if (!writeOrders(orders.map(o => newer.get(o.key) || o).concat(add))) {
    toast("Einlesen fehlgeschlagen – Speicher voll oder gesperrt", "error");
    return;
  }
  const seq = parseInt(data.seq, 10);
  const last = parseInt(storeGet(STORE.seq) || "0", 10) || 0;
  if (!isNaN(seq) && seq > last && seq < 1e12) storeSet(STORE.seq, String(seq));
  if (data.closedDays && typeof data.closedDays === "object" && !Array.isArray(data.closedDays)) {
    const days = readClosedDays();
    Object.keys(data.closedDays).forEach(d => {
      const v = data.closedDays[d];
      if (/^\d{4}-\d\d-\d\d$/.test(d) && (typeof v === "number" || (typeof v === "string" && v.length < 40))) {
        // Passt der Tag jetzt genau zu dem, was laut Sicherung schon ans Büro ging, gilt er auch hier als erledigt
        if (!days[d] || v === daySignature(d)) days[d] = v;
      }
    });
    storeSet(STORE.closedDays, JSON.stringify(days));
  }
  // Ab jetzt nach der höchsten Nummer weiterzählen
  const maxNo = readOrders().reduce((m, o) => Math.max(m, parseInt(o.no, 10) || 0), 0);
  if (maxNo > (parseInt(storeGet(STORE.seq) || "0", 10) || 0) && maxNo < 1e12) storeSet(STORE.seq, String(maxNo));
  renderOrders();
  const done = [add.length ? `${add.length} neu` : "", newer.size ? `${newer.size} aktualisiert` : ""].filter(Boolean).join(", ");
  toast(clash.length ? `Sicherung geladen: ${done} – ${clash.length} Nummern doppelt` : `Sicherung geladen: ${done}`, clash.length ? "warn" : "ok");
}

const btnBackup = document.getElementById("btnBackup");
const btnRestore = document.getElementById("btnRestore");
const restoreFile = document.getElementById("restoreFile");
btnBackup.onclick = backupOrders;
btnRestore.onclick = () => restoreFile.click();
restoreFile.onchange = () => {
  const f = restoreFile.files && restoreFile.files[0];
  restoreFile.value = "";
  if (!f) return;
  if (f.size > 20 * 1024 * 1024) { toast("Datei zu groß", "error"); return; }
  f.text().then(restoreOrders).catch(() => toast("Datei konnte nicht gelesen werden", "error"));
};

btnClearOrders.onclick = () => {
  const orders = readOrders();
  if (orders.length === 0) return;
  // Etwas noch nicht gesichert? Dann zuerst dazu raten
  const saved = Number(storeGet(STORE.lastBackup)) || 0;
  const open = orders.filter(o => Math.max(o.ts, Number(o.edited) || 0) > saved).length;
  if (open && !confirm(
    `ACHTUNG: ${open} von ${orders.length} Lieferscheinen sind noch nicht gesichert.\n\n` +
    `Abbrechen = nichts löschen (dann zuerst „Sicherung speichern“ antippen)\nOK = trotzdem weiter zum Löschen`
  )) return;
  if (!confirm(
    `${orders.length} gespeicherte Lieferscheine endgültig löschen?\n\n` +
    `Das lässt sich nicht rückgängig machen. Speichere vorher eine Sicherung, wenn du die Daten behalten willst.`
  )) return;
  storeRemove(STORE.orders);
  renderOrders();
  showOrderList();
  toast("Alle Lieferscheine gelöscht", "warn");
};

/**
 * Ziel für "100 % letztes Produkt": das zuletzt hinzugefügte Produkt, aber
 * nur, wenn es noch im Warenkorb liegt. Sonst (z. B. nach einem Neuladen
 * oder wenn es wieder entfernt wurde) der zuletzt eingefügte Warenkorb-Eintrag.
 */
function freeItemTarget() {
    if (lastAddedProduct && cart[lastAddedProduct.id] && Number(lastAddedProduct.price) > 0) return lastAddedProduct;
    const ids = Object.keys(cart).filter(id => Number(cart[id].product.price) > 0);
    return ids.length ? cart[ids[ids.length - 1]].product : null;
}

btnFreeItem.onclick = () => {
    const product = freeItemTarget();
    if (!product) {
        toast("Warenkorb ist leer", "warn");
        return;
    }
    addToDiscount(product.id);
}


let productsById = {};
let cart = {};
let discounts = {};
let lastAddedProduct = null;
let global_discount = 0;
let restoring = false;
let savedKey = null;   // Schlüssel des zuletzt gespeicherten Lieferscheins dieses Verkaufs
let editKey = null;    // Lieferschein aus dem Archiv, der gerade bearbeitet wird (Speichern ersetzt ihn)


/* ══════════════════════════════════════════════════════════════════
   Summe bearbeiten & Rückgeld
   Lag früher als eigenes <script> in index.html. Dadurch war
   updateChange() von außen nicht erreichbar und das Rückgeld blieb
   stehen, wenn sich der Warenkorb änderte.
   ══════════════════════════════════════════════════════════════════ */

/** Überall gleich: "1109,70 €" (ohne Tausenderpunkt, damit nichts verwechselt wird) */
function formatEuro(value) {
    return euro(value);
}

/**
 * Betrag aus Text lesen: "12,50", "12.50", "1.234,50", "1 234,50 €", "1234" ...
 * Ungültig -> NaN
 */
function parseAmount(text) {
    let t = String(text ?? "").replace(/[€\s\u00a0\u202f']/g, "");
    t = t.replace(/[.,][-–]+$/, "");     // „50,-“ / „50.–“ = 50 Euro
    if (!t) return NaN;
    const lastComma = t.lastIndexOf(","), lastDot = t.lastIndexOf(".");
    if (lastComma >= 0 && lastDot >= 0) {
        // Beides vorhanden: das letzte Zeichen ist das Komma für die Cent
        const dec = lastComma > lastDot ? "," : ".";
        const thou = dec === "," ? "." : ",";
        t = t.split(thou).join("").replace(dec, ".");
    } else if (lastComma >= 0) {
        t = t.split(".").join("").replace(/,(?=.*,)/g, "").replace(",", ".");
    } else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) {
        t = t.split(".").join("");           // "1.500" = tausendfünfhundert
    }
    if (!/^-?\d*\.?\d+$/.test(t)) return NaN;
    return parseFloat(t);
}

function getTotalFromInput() {
    const v = parseAmount(lblTotal.value);
    return isNaN(v) ? 0 : v;
}

/** "12,50", "12.50" oder "12" -> 12.5; leer/ungültig -> 0 */
function parseMoney(text) {
    const v = parseAmount(text);
    return isNaN(v) ? 0 : v;
}

function updateChange() {
    const totalValue = getTotalFromInput();
    const given = parseMoney(givenInput.value);
    const change = given - totalValue;

    lblChange.classList.remove('change-animate');
    void lblChange.offsetWidth;
    lblChange.classList.add('change-animate');

    if (given === 0) {
        changeRow.classList.add('hidden');
    } else if (change < 0) {
        changeRow.classList.remove('hidden');
        changeRow.classList.add('change-negative');
        lblChange.textContent = '– ' + formatEuro(Math.abs(change));
    } else {
        changeRow.classList.remove('hidden');
        changeRow.classList.remove('change-negative');
        lblChange.textContent = formatEuro(change);
    }
}

// Klick macht das Summenfeld editierbar
lblTotal.addEventListener('click', function () {
    if (!this.readOnly) return;
    // Stand vor dem Bearbeiten merken (für Abbrechen/Escape)
    this.dataset.prevOverride = this.dataset.override ?? "";
    this.readOnly = false;
    this.classList.add('total-editable--active');
    const v = getTotalFromInput();
    this.value = v === 0 ? '' : v.toFixed(2).replace('.', ',');
    this.select();
});

// Verlassen bestätigt den Wert
lblTotal.addEventListener('blur', function () {
    this.readOnly = true;
    this.classList.remove('total-editable--active');
    let raw = parseAmount(this.value);
    const calc = parseFloat(this.dataset.calc) || 0;
    if (!isNaN(raw) && raw < 0) {
        toast("Die Summe kann nicht negativ sein", "warn");
        raw = NaN;
    }
    if (!isNaN(raw)) raw = round2(raw);
    // Nachfragen bei 0, mehr als berechnet oder mehr als 20 % weniger (Tippfehler „13“ statt „131“)
    let cancelled = false;
    if (!isNaN(raw) && raw !== calc && (raw === 0 || raw > calc || raw < calc * 0.8) &&
        !confirm(`Summe von Hand: ${euro(raw)}\nBerechnet wären: ${euro(calc)}\n\nStimmt das?`)) {
        cancelled = true;
    }
    const prev = this.dataset.prevOverride;
    delete this.dataset.prevOverride;
    if (cancelled) {
        // Abgebrochen: vorherigen Stand behalten (auch eine frühere Summe von Hand)
        raw = prev !== undefined && prev !== "" ? parseFloat(prev) : NaN;
    }

    if (!isNaN(raw) && raw !== calc) {
        this.dataset.override = raw;
        this.value = formatEuro(raw);
        btnClearOverride.classList.remove('hidden');
    } else {
        delete this.dataset.override;
        this.value = formatEuro(calc);
        btnClearOverride.classList.add('hidden');
    }
    updateChange();
    renderCartBar();
    saveSale();
});

// Enter bestätigt, Escape verwirft
lblTotal.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); this.blur(); }
    if (e.key === 'Escape') {
        // Nur die Eingabe verwerfen: eine vorher gesetzte Summe von Hand bleibt
        const prev = this.dataset.prevOverride;
        delete this.dataset.prevOverride;
        if (prev) {
            this.dataset.override = prev;
            this.readOnly = true;
            this.classList.remove('total-editable--active');
            this.value = formatEuro(parseFloat(prev));
            btnClearOverride.classList.remove('hidden');
            updateChange();
            renderCartBar();
            saveSale();
            return;
        }
        delete this.dataset.override;
        this.readOnly = true;
        this.classList.remove('total-editable--active');
        const calc = parseFloat(this.dataset.calc) || 0;
        this.value = formatEuro(calc);
        btnClearOverride.classList.add('hidden');
        updateChange();
        renderCartBar();
        saveSale();
    }
});

btnClearOverride.addEventListener('click', function () {
    delete lblTotal.dataset.override;
    const calc = parseFloat(lblTotal.dataset.calc) || 0;
    lblTotal.value = formatEuro(calc);
    this.classList.add('hidden');
    updateChange();
    renderCartBar();
    saveSale();
});

recipt.addEventListener('input', () => {
    const clean = recipt.value.replace(/[^\dA-Za-z-]/g, '').slice(0, 20);
    if (clean !== recipt.value) recipt.value = clean;
});
// Großbuchstaben erst beim Verlassen (sonst springt der Cursor ans Ende)
recipt.addEventListener('change', () => { recipt.value = recipt.value.toUpperCase(); });

givenInput.addEventListener('input', () => {
    if (givenInput.value.includes('-')) givenInput.value = givenInput.value.replace(/-/g, '');
    updateChange();
});


/* ══════════════════════════════════════════════════════════════════
   Speicher (localStorage)
   Alles hier ist "best effort": im Privat-Modus oder bei vollem
   Speicher darf nichts davon die App zum Absturz bringen.
   ══════════════════════════════════════════════════════════════════ */

const STORE = {
    sale: "colline.sale.v1",
    seq: "colline.receiptSeq.v1",
    orders: "colline.orders.v1",
    closedDays: "colline.closedDays.v1",   // Tage, für die ein Tagesabschluss erstellt wurde
    lastBackup: "colline.lastBackup.v1",   // Zeitpunkt der letzten Sicherung
    backupAsked: "colline.backupAsked.v1", // Zeitpunkt der letzten Sicherungs-Frage („Nein“ gedrückt)
    daySeq: "colline.daySeq.v1",           // Tageszähler der Lieferscheinnummer: "JJJJ-MM-TT:n"
    device: "colline.device.v1",           // Gerätebuchstabe A–Z für die Nummer
    favs: "colline.favs.v1",               // mit Stern markierte Produkte (oben bei „Häufig“)
    favDefaults: "colline.favDefaults.v1", // feste Favoriten schon einmal eingetragen
    theme: "colline.theme.v1",             // "hell" = Sonnenmodus
    steps: "colline.steps.v1",             // Zurück/Vorwärts-Verlauf des offenen Lieferscheins
    textSize: "colline.textSize.v1",       // "gross" = größere Schrift (A+)
    wake: "colline.wake.v1",               // "an" = Bildschirm bleibt an
    remind: "colline.remindDay.v1"         // Tag der letzten Erinnerung „ans Büro“
};

function storeGet(key) {
    try { return localStorage.getItem(key); } catch { return null; }
}

function storeSet(key, value) {
    try { localStorage.setItem(key, value); return true; } catch { return false; }
}

function storeRemove(key) {
    try { localStorage.removeItem(key); } catch {}
}


/* ── Toast-Meldungen ── */
/**
 * Kurze Meldung unten. Warnungen/Fehler bleiben länger stehen und lassen sich
 * antippen zum Schließen. Optional mit Knopf (z. B. „Rückgängig“).
 */
function toast(message, type = "ok", action = null) {
    if (!toastHost) return;

    const el = document.createElement("div");
    el.className = `toast toast--${type}` + (action || type !== "ok" ? " toast--tap" : "");
    el.appendChild(document.createTextNode(message));
    let closed = false;
    const close = () => {
        if (closed) return;
        closed = true;
        el.classList.add("toast--out");
        setTimeout(() => el.remove(), 300);
    };
    if (action) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "toast-action";
        b.textContent = action.label;
        b.onclick = (e) => { e.stopPropagation(); close(); action.fn(); };
        el.appendChild(b);
    }
    if (type !== "ok" || action) el.addEventListener("click", close);
    // höchstens 2 Meldungen gleichzeitig – die älteste geht zuerst
    const shown = toastHost.querySelectorAll(".toast:not(.toast--out)");
    for (let i = 0; i <= shown.length - 2; i++) shown[i].remove();
    toastHost.appendChild(el);

    setTimeout(close, action ? (action.ms || 7000) : type === "ok" ? 2200 : 5000);
    return close;
}

/* ── „Zurück“ / „Vorwärts“: bis zu 20 Schritte im Lieferschein ──
   Gemerkt werden Produkte, Mengen, Gratis/Rabatt, eine Summe von Hand und die
   Kundendaten (Name, Telefon, Adresse, Info). Tippen in einem Feld zählt als
   EIN Schritt, nicht jeder Buchstabe. Nach „Zurück“ erscheint „Vorwärts“.
   Der Verlauf gilt nur für den offenen Lieferschein und übersteht ein Neuladen. */
const STEP_MAX = 20;
const STEP_TTL = 12 * 3600 * 1000;   // älter als 12 Stunden: nach Neuladen verwerfen
let stepHistory = [];   // ältere Stände (JSON-Text), der neueste zuletzt
let stepFuture = [];    // nach „Zurück“: Stände für „Vorwärts“, der nächste zuletzt
let stepCurrent = null; // aktueller Stand
let stepApplying = false;
let stepTyping = null;     // Feld, in das gerade getippt wird (für diesen Aufruf)
let stepTypingLast = null; // Feld des letzten Schritts – gleiches Feld = gleicher Schritt

function stepState() {
    return JSON.stringify({
        cart: Object.keys(cart).map(id => [id, cart[id].qty, cart[id].product.price]),
        discounts: Object.keys(discounts).map(id => [id, discounts[id].qty, discounts[id].price]),
        g: global_discount,
        o: lblTotal.dataset.override ?? null,
        c: [customername.value, customernumber.value, customeraddress.value, info.value],
        p: payMode
    });
}

function saveSteps() {
    if (!stepHistory.length && !stepFuture.length) { storeRemove(STORE.steps); return; }
    storeSet(STORE.steps, JSON.stringify({ ts: Date.now(), h: stepHistory, f: stepFuture }));
}

/** Nach dem Neuladen: Verlauf des offenen Lieferscheins zurückholen */
function loadSteps() {
    stepHistory = [];
    stepFuture = [];
    try {
        const d = JSON.parse(storeGet(STORE.steps) || "null");
        const ok = a => Array.isArray(a) && a.every(s => typeof s === "string" && s.length < 200000);
        if (d && Date.now() - d.ts < STEP_TTL && ok(d.h) && ok(d.f)) {
            stepHistory = d.h.slice(-STEP_MAX);
            stepFuture = d.f.slice(-STEP_MAX);
        }
    } catch {}
    stepCurrent = stepState();
    stepTypingLast = null;
    saveSteps();
    renderStepBack();
}

/** Bei jeder Änderung aufgerufen (über saveSale): vorigen Stand merken */
function noteStep() {
    if (stepApplying) return;
    const now = stepState();
    const typing = stepTyping;
    stepTyping = null;
    if (stepCurrent !== null && now !== stepCurrent) {
        // weiter im selben Feld getippt: kein neuer Schritt
        if (!(typing && typing === stepTypingLast)) {
            stepHistory.push(stepCurrent);
            if (stepHistory.length > STEP_MAX) stepHistory.shift();
        }
        stepFuture = [];   // etwas Neues gemacht: „Vorwärts“ gibt es nicht mehr
        stepTypingLast = typing;
        stepCurrent = now;
        saveSteps();
    } else {
        stepCurrent = now;
    }
    renderStepBack();
}

/** Verlauf löschen (neuer Lieferschein, gespeichert, Lieferschein zum Bearbeiten geladen) */
function clearSteps() {
    stepHistory = [];
    stepFuture = [];
    stepTypingLast = null;
    stepCurrent = stepState(); // jetziger Stand ist der Ausgangspunkt
    saveSteps();
    renderStepBack();
}

function renderStepBack() {
    const b = document.getElementById("btnStepBack");
    if (!b) return;
    const n = stepHistory.length, f = stepFuture.length;
    b.disabled = n === 0;
    document.getElementById("stepBackCount").textContent = n ? String(n) : "";
    b.setAttribute("aria-label", n ? `Einen Schritt zurück, noch ${n} möglich` : "Einen Schritt zurück");
    b.title = n ? `Einen Schritt zurück (noch ${n} ${n === 1 ? "Schritt" : "Schritte"} möglich)` : `Einen Schritt zurück (bis zu ${STEP_MAX} Schritte)`;
    const fw = document.getElementById("btnStepFwd");
    // Fokus nicht verlieren, wenn „Vorwärts“ verschwindet
    if (f === 0 && !fw.hidden && document.activeElement === fw && n) b.focus();
    fw.hidden = f === 0;
    document.getElementById("stepFwdCount").textContent = f ? String(f) : "";
    fw.setAttribute("aria-label", f ? `Wieder vorwärts, noch ${f} möglich` : "Wieder vorwärts");
    // untere Leiste am Handy
    document.getElementById("cartUndo").disabled = n === 0;
    const cr = document.getElementById("cartRedo");
    if (f === 0 && !cr.hidden && document.activeElement === cr && n) document.getElementById("cartUndo").focus();
    cr.hidden = f === 0;
    cartBar.classList.toggle("has-redo", f > 0);
    renderCartBarVisibility();
}

/** Einen gemerkten Stand wieder herstellen */
function applyStep(json) {
    let data;
    try { data = JSON.parse(json); } catch { return false; }
    // Inhalt prüfen (Verlauf kommt aus dem Speicher): nur gültige Zahlen/Zeilen übernehmen
    const num = v => typeof v === "number" && Number.isFinite(v) && v >= 0 && v < 1e7;
    const rows = a => Array.isArray(a) && a.every(x => Array.isArray(x) && typeof x[0] === "string" &&
        Number.isInteger(x[1]) && x[1] > 0 && x[1] < 100000 && (x[2] === undefined || x[2] === null || num(x[2])));
    if (!data || typeof data !== "object" || !rows(data.cart || []) || !rows(data.discounts || []) ||
        ![0, 0.1, 0.15].includes(data.g || 0) ||
        !(data.o === null || data.o === undefined || (typeof data.o === "string" && /^\d{1,9}([.,]\d{1,2})?$/.test(data.o)) || num(data.o)) ||
        !(data.c === undefined || (Array.isArray(data.c) && data.c.every(v => typeof v === "string" && v.length < 5000)))) return false;
    stepApplying = true;
    try {
        cart = {};
        discounts = {};
        (data.cart || []).forEach(([id, qty, price]) => {
            let product = productsById[id];
            if (!product || !(qty > 0)) return;
            if (typeof price === "number" && price !== product.price) product = { ...product, price };
            cart[id] = { product, qty };
        });
        (data.discounts || []).forEach(([id, qty, price]) => {
            const product = cart[id] ? cart[id].product : productsById[id];
            const n = Math.min(qty, cart[id] ? cart[id].qty : 0);
            if (product && n > 0) discounts[id] = { product, qty: n, price: price ?? product.price };
        });
        global_discount = data.g || 0;
        if (Array.isArray(data.c)) {
            const s = v => (typeof v === "string" ? v : "");
            customername.value = s(data.c[0]);
            customernumber.value = s(data.c[1]);
            customeraddress.value = s(data.c[2]);
            info.value = s(data.c[3]);
        }
        payMode = data.p === "qr" ? "qr" : "";
        renderPay();
        // Summe von Hand genau so wiederherstellen (sonst verwirft renderCart sie als „veraltet“)
        delete lblTotal.dataset.calc;
        if (data.o !== null && data.o !== undefined) {
            lblTotal.dataset.override = data.o;
            btnClearOverride.classList.remove("hidden");
        } else {
            delete lblTotal.dataset.override;
            btnClearOverride.classList.add("hidden");
        }
        const ids = Object.keys(cart);
        lastAddedProduct = ids.length ? cart[ids[ids.length - 1]].product : null;
        renderCart();
    } finally {
        stepApplying = false;
    }
    return true;
}

/** Kurze Meldung, was sich getan hat */
let stepToastClose = null;   // nur EINE Zurück/Vorwärts-Meldung gleichzeitig

function stepToast(before, beforeCust, word) {
    const diff = cartItemCount() - before;
    const p = n => `${n} ${n === 1 ? "Produkt" : "Produkte"}`;
    const cust = [customername.value, customernumber.value, customeraddress.value, info.value].join("\n");
    const msg = diff > 0 ? `${word}: ${p(diff)} wieder da`
        : diff < 0 ? `${word}: ${p(-diff)} weniger`
        : cust !== beforeCust ? `${word}: Kundendaten geändert`
        : word === "Zurück" ? "Einen Schritt zurück" : "Einen Schritt vorwärts";
    if (stepToastClose) stepToastClose();
    // Nach „Zurück“ sagen, wie es wieder vorwärts geht
    stepToastClose = toast(word === "Zurück" ? `${msg} – „Vorwärts“ holt es wieder` : msg);
}

function stepMove(from, to, word) {
    if (!from.length) return;
    const before = cartItemCount();
    const beforeCust = [customername.value, customernumber.value, customeraddress.value, info.value].join("\n");
    const target = from.pop();
    const cur = stepCurrent !== null ? stepCurrent : stepState();
    if (!applyStep(target)) { saveSteps(); renderStepBack(); return; }
    to.push(cur);
    if (to.length > STEP_MAX) to.shift();
    stepCurrent = stepState();
    stepTypingLast = null;
    saveSale();      // Stand sichern (noteStep sieht keinen Unterschied → kein neuer Schritt)
    saveSteps();
    renderStepBack();
    stepToast(before, beforeCust, word);
}

function stepBack() { stepMove(stepHistory, stepFuture, "Zurück"); }
function stepForward() { stepMove(stepFuture, stepHistory, "Vorwärts"); }

document.getElementById("btnStepBack").onclick = stepBack;
document.getElementById("btnStepFwd").onclick = stepForward;

/* ── Laufenden Verkauf sichern / wiederherstellen ── */
function saveSale() {
    if (restoring) return;
    noteStep();

    const data = {
        cart: Object.keys(cart).map(id => ({ id, qty: cart[id].qty, price: cart[id].product.price })),
        discounts: Object.keys(discounts).map(id => ({
            id,
            qty: discounts[id].qty,
            price: discounts[id].price
        })),
        global_discount,
        override: lblTotal.dataset.override ?? null,
        savedKey,
        editKey,
        pay: payMode,
        customer: {
            name: customername.value,
            number: customernumber.value,
            address: customeraddress.value,
            recipt: recipt.value,
            info: info.value
        },
        ts: Date.now()
    };

    const hasContent =
        data.cart.length > 0 ||
        data.customer.name ||
        data.customer.number ||
        data.customer.address ||
        data.customer.info;

    if (hasContent) storeSet(STORE.sale, JSON.stringify(data));
    else storeRemove(STORE.sale);
}

function restoreSale() {
    const raw = storeGet(STORE.sale);
    if (!raw) return false;

    let data;
    try { data = JSON.parse(raw); } catch { storeRemove(STORE.sale); return false; }

    restoring = true;
    try {
        (data.cart || []).forEach(({ id, qty, price }) => {
            let product = productsById[id];
            // beim Bearbeiten alter Lieferscheine: damaligen Preis behalten
            if (product && typeof price === "number" && price !== product.price) product = { ...product, price };
            if (product && qty > 0) cart[id] = { product, qty };
        });

        // Abzüge nur für Produkte im Warenkorb und höchstens in dessen Menge
        (data.discounts || []).forEach(({ id, qty, price }) => {
            const product = productsById[id];
            const max = cart[id] ? cart[id].qty : 0;
            const n = Math.min(qty, max);
            if (product && n > 0) {
                discounts[id] = { product, qty: n, price: price ?? product.price };
            }
        });

        // Ohne das zeigt "100 % letztes Produkt" nach dem Neuladen ins Leere
        const ids = Object.keys(cart);
        if (ids.length) lastAddedProduct = cart[ids[ids.length - 1]].product;

        global_discount = data.global_discount || 0;
        givenInput.value = "";   // „Bar gegeben“ ist nur ein Rechner und wird nicht gespeichert
        savedKey = data.savedKey || null;
        editKey = data.editKey || null;
        payMode = data.pay === "qr" ? "qr" : "";
        renderPay();

        const c = data.customer || {};
        customername.value = c.name || "";
        customernumber.value = c.number || "";
        customeraddress.value = c.address || "";
        // Alte, vorab vergebene Nummern (00000012) verwerfen – die neue kommt beim Speichern
        // (beim Bearbeiten gehört die Nummer zum gespeicherten Lieferschein – behalten)
        recipt.value = !data.editKey && /^0{2,}\d{1,6}$/.test(c.recipt || "") ? "" : (c.recipt || "");
        info.value = c.info || "";

        if (data.override !== null && data.override !== undefined) {
            lblTotal.dataset.override = data.override;
            btnClearOverride.classList.remove("hidden");
        }
    } finally {
        restoring = false;
    }

    return Object.keys(cart).length > 0;
}


/* ── Lieferscheinnummer ── */
/* Aufbau: TTMMJJ-HHMM-NN, z. B. 151226-1415-03
   = Datum · Uhrzeit beim Speichern · laufende Nummer des Tages auf diesem Gerät.
   Vergeben wird sie erst beim Speichern (dann stimmt die Uhrzeit). Eine von Hand
   eingetippte Nummer bleibt, sofern sie noch frei ist. */

/** Vergleichbare Form: Ziffern und Gerätebuchstabe, ohne führende Nullen („5“ = „00000005“) */
function noKey(v) {
    return String(v ?? "").toUpperCase().replace(/[^\dA-Z]/g, "").replace(/^0+(?=[\dA-Z])/, "");
}

/** Gleiche Nummer? */
function sameNo(a, b) {
    const x = noKey(a), y = noKey(b);
    return x && y ? x === y : String(a) === String(b);
}

/** Von Hand eingetippte Nummer säubern: Ziffern, Bindestriche, Gerätebuchstabe */
function normalizeNo(v) {
    const t = String(v || "").toUpperCase().replace(/[^\dA-Z-]/g, "").replace(/^-+|-+$/g, "").slice(0, 20);
    if (!/\d/.test(t)) return "";
    // reine Ziffern wie früher auf 8 Stellen auffüllen
    return /^\d+$/.test(t) ? t.padStart(8, "0") : t;
}

const pad2 = x => String(x).padStart(2, "0");

/* Gerätebuchstabe: Jedes Gerät hat seinen eigenen Buchstaben (A–Z) in der
   Nummer, z. B. 151226-1415-A01. So können zwei Geräte am selben Tag nie
   dieselbe Nummer vergeben. Wird beim ersten Speichern einmal abgefragt. */
function deviceLetter() {
    const v = String(storeGet(STORE.device) || "").toUpperCase();
    return /^[A-Z]$/.test(v) ? v : "";
}

function askDeviceLetter(current) {
    const suggest = current || "ABCDEFGHJKLMNPRSTUVWXYZ"[Math.floor(Math.random() * 23)];
    const answer = prompt(
        "Buchstabe für dieses Gerät (A bis Z)\n\n" +
        "Er kommt in jede Lieferschein-Nummer, z. B. 151226-1415-" + suggest + "01. " +
        "So gibt es nie doppelte Nummern, auch wenn mehrere Geräte verkaufen.\n\n" +
        "Auf jedem Gerät einen ANDEREN Buchstaben wählen (z. B. A = erstes Handy, B = iPad).",
        suggest
    );
    if (answer === null) return current || suggest;
    const letter = String(answer).trim().toUpperCase().replace(/[^A-Z]/g, "").slice(0, 1);
    return letter || current || suggest;
}

/** Buchstabe dieses Geräts; fragt beim allerersten Mal nach */
function ensureDeviceLetter() {
    let l = deviceLetter();
    if (!l) {
        l = askDeviceLetter("");
        storeSet(STORE.device, l);
        renderDeviceLetter();
        toast(`Dieses Gerät hat den Buchstaben ${l} – im Menü änderbar`, "warn");
    }
    return l;
}

function renderDeviceLetter() {
    const el = document.getElementById("deviceLetter");
    if (el) el.textContent = deviceLetter() || "noch keiner";
}

/** Präfix aus Datum und Uhrzeit: TTMMJJ-HHMM */
function noPrefix(ts) {
    const d = new Date(ts);
    return `${pad2(d.getDate())}${pad2(d.getMonth() + 1)}${pad2(d.getFullYear() % 100)}-${pad2(d.getHours())}${pad2(d.getMinutes())}`;
}

/** Laufende Nummer des Tages: höher als jede heute schon vergebene (auch gelöschte) */
function nextDayCounter(ts) {
    const day = dayKey(ts);
    const date = noPrefix(ts).slice(0, 6);
    let last = 0;
    const stored = String(storeGet(STORE.daySeq) || "").split(":");
    if (stored[0] === day) last = parseInt(stored[1], 10) || 0;
    // Zählt pro Gerät: Nummern mit diesem Buchstaben (und alte ohne Buchstaben)
    const letter = deviceLetter();
    const re = new RegExp("^" + date + "-\\d{4}-([A-Z]?)(\\d+)$");
    readOrders().forEach(o => {
        const m = re.exec(String(o.no || ""));
        if (m && (!m[1] || m[1] === letter)) last = Math.max(last, parseInt(m[2], 10) || 0);
    });
    return last + 1;
}

/** Nächste freie Nummer für den Zeitpunkt ts */
function nextReceiptNumber(ts = Date.now()) {
    const orders = readOrders();
    let n = nextDayCounter(ts);
    let no;
    const letter = deviceLetter();
    do { no = `${noPrefix(ts)}-${letter}${pad2(n++)}`; } while (orders.some(o => sameNo(o.no, no)));
    return no;
}

/** Früher wurde die Nummer schon vorab ins Feld geschrieben – jetzt erst beim Speichern. */
function ensureReceiptNumber() { /* absichtlich leer */ }

/** Merkt sich den Tageszähler, damit nach Löschen keine Nummer doppelt vergeben wird. */
function commitReceiptNumber(no, ts) {
    const m = /^\d{6}-\d{4}-([A-Z]?)(\d+)$/.exec(String(no || ""));
    if (!m || noPrefix(ts).slice(0, 6) !== String(no).slice(0, 6)) return;
    if (m[1] && m[1] !== deviceLetter()) return;   // Nummer eines anderen Geräts
    const day = dayKey(ts);
    const stored = String(storeGet(STORE.daySeq) || "").split(":");
    if (stored[0] > day) return;   // Lieferschein von früher bearbeitet: Zähler von heute behalten
    const cur = stored[0] === day ? parseInt(stored[1], 10) || 0 : 0;
    const n = parseInt(m[2], 10);
    if (n > cur) storeSet(STORE.daySeq, `${day}:${n}`);
}


/* ══════════════════════════════════════════════════════════════════
   Archiv gespeicherter Bestellungen
   ══════════════════════════════════════════════════════════════════ */

function dayKey(ts) {
    const d = new Date(ts);
    const pad = x => String(x).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function stampFrom(ts) {
    const d = new Date(ts);
    const pad = x => String(x).padStart(2, "0");
    return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} – ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

let rescueWarned = false;
function readOrders() {
    const raw = storeGet(STORE.orders);
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
    } catch { /* unten: beschädigt */ }
    // Beschädigtes Archiv: Rohdaten vor dem nächsten Speichern in Sicherheit
    // bringen, damit sie nicht überschrieben werden (Rettung über die Sicherung)
    const rescueKey = STORE.orders + ".beschaedigt";
    if (storeGet(rescueKey) !== raw && !rescueWarned) {
        rescueWarned = true;
        if (storeSet(rescueKey, raw)) {
            toast("Archiv war beschädigt – alte Daten wurden extra aufgehoben. Bitte Sicherung machen.", "error");
        } else {
            // Aufheben ging nicht (Speicher voll): nichts überschreiben, Speichern sperren
            archiveLocked = true;
            toast("Archiv ist beschädigt und der Speicher ist voll – bitte nichts löschen und Hilfe holen.", "error");
        }
    }
    return [];
}

let archiveLocked = false;   // beschädigtes Archiv, das nicht aufgehoben werden konnte

function writeOrders(orders) {
    if (archiveLocked) return false;
    return storeSet(STORE.orders, JSON.stringify(orders));
}

/** Speichert den aktuellen Verkauf. Gleiche Lieferscheinnummer am selben Tag wird ersetzt. */
function saveOrder(opts = {}) {
    // Menge wird gerade eingetippt? Erst übernehmen, dann speichern
    if (document.activeElement && document.activeElement.classList.contains("qty-input")) document.activeElement.blur();
    if (Object.keys(cart).length === 0) {
        toast("Warenkorb ist leer", "warn");
        return null;
    }
    // „mit QR-Code“ ohne Konto oder ohne Betrag: nicht speichern, sondern nachfragen
    if (!payReady({ pay: payMode, total: getEffectiveTotal() })) return null;

    recipt.value = normalizeNo(recipt.value);

    // Vertippt? Sehr hohe Stückzahl kurz bestätigen lassen
    const big = Object.values(cart).filter(e => e.qty >= BIG_QTY);
    if (big.length && !confirm(
        "Stimmt die Menge?\n\n" +
        big.map(e => `${e.qty} × ${pdfProductTitle({ name: e.product.name, variant: e.product.variant })} ${prettySize(e.product.size)}`.trim()).join("\n") +
        "\n\nOK = so speichern, Abbrechen = zurück zum Ändern")) {
        return null;
    }

    const orders = readOrders();
    // Bearbeitung eines gespeicherten Lieferscheins: dieser wird ersetzt
    let idx = editKey ? orders.findIndex(o => o.key === editKey) : -1;
    if (editKey && idx < 0) editKey = null;   // inzwischen gelöscht -> als neuer speichern
    const original = idx >= 0 ? orders[idx] : null;

    // Nummer erst jetzt vergeben: Datum und Uhrzeit des Speicherns
    if (!recipt.value) { ensureDeviceLetter(); recipt.value = nextReceiptNumber(original ? original.ts : Date.now()); }

    let order = snapshotOrder();
    // Eine Nummer gehört immer nur zu EINEM Lieferschein (egal an welchem Tag):
    // ist sie schon vergeben, bekommt dieser automatisch die nächste freie.
    if (orders.some((o, i) => i !== idx && sameNo(o.no, order.no))) {
        const taken = order.no;
        ensureDeviceLetter();
        recipt.value = nextReceiptNumber(original ? original.ts : Date.now());
        order = snapshotOrder();
        toast(`Nr. ${taken} war schon vergeben – gespeichert als Nr. ${order.no}`, "warn");
        opts.quiet = true;
    }

    let replaced = false;
    if (idx >= 0) {
        // Datum, Uhrzeit und Schlüssel des ursprünglichen Lieferscheins bleiben
        order.key = original.key;
        order.ts = original.ts;
        order.day = original.day;
        order.edited = Date.now();
        // Bargeld-Angaben alter Lieferscheine nicht verlieren (werden nicht mehr angezeigt)
        if (original.given !== undefined) { order.given = original.given; order.change = original.change; }
        orders[idx] = order;
        replaced = true;
    } else {
        orders.push(order);
    }

    if (!writeOrders(orders)) {
        toast("Speichern fehlgeschlagen – Speicher voll oder gesperrt", "error");
        return null;
    }

    commitReceiptNumber(order.no, order.ts);
    savedKey = order.key;
    editKey = null;
    saveSale();
    clearSteps(); // gespeichert: „Zurück“ soll den gespeicherten Lieferschein nicht unbemerkt ändern
    renderOrders();
    if (!opts.quiet) toast(replaced ? `Lieferschein ${order.no} aktualisiert` : `Lieferschein ${order.no} gespeichert`);
    showStorageNotice();
    return order;
}

function deleteOrder(key) {
    const before = readOrders();
    const gone = before.find(o => o.key === key);
    const orders = before.filter(o => o.key !== key);
    if (!writeOrders(orders)) { toast("Löschen hat nicht geklappt – Speicher voll?", "error"); return; }
    renderOrders();
    renderEditBanner();
    backToList();
    toast(gone ? `Lieferschein ${gone.no} gelöscht` : "Lieferschein gelöscht", "warn",
        gone ? { label: "Rückgängig", fn: () => restoreDeleted(gone), ms: 15000 } : null);
}

/** Gerade gelöschten Lieferschein wieder hineingeben */
function restoreDeleted(order) {
    const orders = readOrders();
    if (orders.some(o => o.key === order.key)) return;
    if (orders.some(o => sameNo(o.no, order.no))) { toast(`Die Nr. ${order.no} ist inzwischen neu vergeben`, "error"); return; }
    if (!writeOrders([...orders, order])) { toast("Zurückholen hat nicht geklappt – Speicher voll?", "error"); return; }
    renderOrders();
    toast(`Lieferschein ${order.no} ist wieder da`);
}

/** Einmaliger, deutlicher Hinweis nach dem ersten Speichern einer Sitzung. */
let storageNoticeShown = false;
function showStorageNotice() {
    if (storageNoticeShown) return;
    storageNoticeShown = true;
    setTimeout(() => {
        toast("Nur auf diesem Gerät gespeichert – am Abend „Tag ans Büro senden“", "warn");
    }, 2400);
}


/* ══════════════════════════════════════════════════════════════════
   Seitenmenü
   ══════════════════════════════════════════════════════════════════ */

/* Zurück-Taste schließt immer das oberste offene Fenster statt die App zu verlassen.
   Dafür gibt es je offenem Fenster genau einen Verlaufseintrag; syncLayers() gleicht
   das nach jedem Öffnen und Schließen ab (verzögert, damit „eines zu, anderes auf“
   zusammen zählt – history.back() wirkt erst später). */
let infoModal = null;          // Info-Fenster zu einem Produkt
let extraWindowClose = null;   // Auswahl-Fenster aus bestellungen.js: schließt es
let layerTimer = null, ownBack = false;
const openLayers = () => [
    payCloseWindow,
    extraWindowClose,
    infoModal && !infoModal.classList.contains("hidden") ? closeProductInfo : null,
    sideMenu.classList.contains("open") ? closeMenu : null,
    document.body.classList.contains("cart-open") ? closeCart : null
].filter(Boolean);   // oberstes zuerst
const historyLayers = () => Number(history.state && history.state.layer) || 0;

function syncLayers() {
    clearTimeout(layerTimer);
    layerTimer = setTimeout(() => {
        if (ownBack) return;   // läuft noch, popstate gleicht danach noch einmal ab
        const want = openLayers().length;
        let have = historyLayers();
        while (have < want) history.pushState({ layer: ++have }, "");
        if (have > want) { ownBack = true; history.go(want - have); }
    }, 0);
}
if (historyLayers()) history.replaceState(null, "");   // nach Neuladen ist kein Fenster offen

window.addEventListener("popstate", () => {
    if (ownBack) ownBack = false;
    else for (let n = openLayers().length - historyLayers(); n > 0; n--) openLayers()[0]();
    syncLayers();
});

function openMenu() {
    sideMenu.inert = false;
    renderOrders();
    showOrderList();
    sideMenu.classList.add("open");
    menuOverlay.classList.remove("hidden");
    sideMenu.setAttribute("aria-hidden", "false");
    btnMenu.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
    syncLayers();
}

function closeMenu() {
    if (!sideMenu.classList.contains("open")) return;
    sideMenu.inert = true;   // geschlossen: per Tab nicht erreichbar
    lockTransfers();
    sideMenu.classList.remove("open");
    menuOverlay.classList.add("hidden");
    sideMenu.setAttribute("aria-hidden", "true");
    btnMenu.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
    syncLayers();
}

function showOrderList() {
    menuListView.classList.remove("hidden");
    menuDetailView.classList.add("hidden");
    transferView.classList.add("hidden");
    menuTitle.textContent = "Gespeicherte Lieferscheine";
}

function showOrderDetail(order) {
    detailFromTransfer = false;
    renderOrderDetail(order);
    menuListView.classList.add("hidden");
    transferView.classList.add("hidden");
    menuDetailView.classList.remove("hidden");
    menuTitle.textContent = `Lieferschein ${order.no}`;
    menuDetailView.scrollTop = 0;
}

btnMenu.onclick = () => (sideMenu.classList.contains("open") ? closeMenu() : openMenu());
btnCloseMenu.onclick = () => closeMenu();
menuOverlay.onclick = () => closeMenu();
sideMenu.inert = true;
btnBackToList.onclick = () => backToList();

document.addEventListener("keydown", e => {
    if (e.key === "Escape" && sideMenu.classList.contains("open")) closeMenu();
});


/* ══════════════════════════════════════════════════════════════════
   Belegliste und Detailansicht
   ══════════════════════════════════════════════════════════════════ */

/** Eine Zeile der Belegliste (auch für „Überweisungen“, dort mit Datum) */
function orderRow(o, open, withDate = false) {
    const row = document.createElement("button");
    row.className = "order-row";
    row.type = "button";

    const left = document.createElement("div");
    const no = document.createElement("div");
    no.className = "order-row-no";
    const who = o.customer && o.customer.name;
    no.textContent = who || `Nr. ${o.no}`;

    const meta = document.createElement("div");
    meta.className = "order-row-meta";
    const time = new Date(o.ts).toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit" });
    meta.textContent = [withDate && new Date(o.ts).toLocaleDateString("de-AT", { day: "2-digit", month: "2-digit", year: "numeric" }), time, `${o.items} ${o.items === 1 ? "Produkt" : "Produkte"}`, who && `Nr. ${o.no}`, o.pay === "qr" && "Überweisung"]
        .filter(Boolean).join(" · ");

    left.appendChild(no);
    left.appendChild(meta);

    const total = document.createElement("div");
    total.className = "order-row-total";
    total.textContent = euro(Number(o.total) || 0);

    row.appendChild(left);
    row.appendChild(total);
    row.onclick = open;
    return row;
}

let showOlder = false;   // ältere Tage in der Belegliste aufgeklappt

function renderOrders() {
    const orders = readOrders();
    const today = dayKey(Date.now());
    const todays = orders.filter(o => o.day === today);

    statToday.textContent = todays.length;
    statAll.textContent = orders.length;
    statRevenue.textContent = euro(todays.reduce((s, o) => s + (Number(o.total) || 0), 0));

    menuBadge.textContent = orders.length;
    menuBadge.classList.toggle("hidden", orders.length === 0);

    btnExportOrders.disabled = orders.length === 0;
    btnBackup.disabled = orders.length === 0;
    updateDayReportButton(orders);
    btnClearOrders.disabled = orders.length === 0;
    if (typeof renderFavs === "function") renderFavs(orders);
    if (typeof renderTransfers === "function") renderTransfers(orders);

    orderList.innerHTML = "";

    if (orders.length === 0) {
        const empty = document.createElement("p");
        empty.className = "order-empty";
        empty.textContent = "Noch kein Lieferschein gespeichert.";
        orderList.appendChild(empty);
        return;
    }

    // Nach Tag gruppieren, neueste zuerst
    const byDay = {};
    orders.forEach(o => (byDay[o.day] = byDay[o.day] || []).push(o));

    // Nur die letzten Tage zeigen, sonst sind die Knöpfe darunter weit weg
    const allDays = Object.keys(byDay).sort().reverse();
    const days = showOlder ? allDays : allDays.slice(0, 2);
    days.forEach(day => {
        const heading = document.createElement("div");
        heading.className = "order-day";
        const dayName = document.createElement("span");
        dayName.textContent =
            day === today
                ? "Heute"
                : new Date(byDay[day][0].ts).toLocaleDateString("de-AT", {
                      weekday: "short", day: "2-digit", month: "2-digit", year: "numeric"
                  });
        const dayBtn = document.createElement("button");
        dayBtn.type = "button";
        dayBtn.className = "order-day-report";
        dayBtn.textContent = isDayClosed(day) ? "Tagesübersicht ✓" : "Tagesübersicht";
        dayBtn.title = `Tagesübersicht ${dayLabel(day)} als PDF`;
        dayBtn.setAttribute("aria-label", `Tagesübersicht ${dayLabel(day)} als PDF`);
        dayBtn.onclick = () => { createDayReport(day); renderOrders(); };
        heading.append(dayName, dayBtn);
        orderList.appendChild(heading);

        byDay[day].sort((a, b) => b.ts - a.ts).forEach(o => {
            orderList.appendChild(orderRow(o, () => showOrderDetail(o)));
        });
    });

    if (allDays.length > 2) {
        const more = document.createElement("button");
        more.type = "button";
        more.className = "btn-secondary btn-older";
        const n = allDays.slice(2).reduce((s, d) => s + byDay[d].length, 0);
        more.textContent = showOlder ? "Ältere ausblenden" : `Ältere Lieferscheine zeigen (${n})`;
        more.onclick = () => { showOlder = !showOlder; renderOrders(); };
        orderList.appendChild(more);
    }
}

function renderOrderDetail(order) {
    orderDetail.innerHTML = "";

    const el = (tag, cls, text) => {
        const n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text !== undefined) n.textContent = text;
        return n;
    };

    // Kopf
    const head = el("div", "detail-head");
    head.appendChild(el("div", "detail-no", `Lieferschein ${order.no}`));
    head.appendChild(el("div", "detail-when", stampFrom(order.ts)));
    const c = order.customer || {};
    const who = [c.name, c.number, c.address].filter(Boolean).join(" · ");
    if (who) head.appendChild(el("div", "detail-customer", who));
    if (c.info) head.appendChild(el("div", "detail-customer", `„${c.info}"`));
    orderDetail.appendChild(head);

    // Positionen
    const addLine = (l, isDiscount) => {
        const row = el("div", "detail-line" + (isDiscount ? " detail-line--discount" : ""));
        row.appendChild(el("div", "detail-line-qty", `${isDiscount ? "−" : ""}${l.qty}×`));

        const name = el("div", "detail-line-name");
        name.appendChild(document.createTextNode(pdfProductTitle(l)));
        const sub = prettySize(l.size);
        if (sub) name.appendChild(el("span", "detail-line-sub", `${sub} · à ${euro(l.price)}`));
        else name.appendChild(el("span", "detail-line-sub", `à ${euro(l.price)}`));
        row.appendChild(name);

        row.appendChild(el("div", "detail-line-sum",
            (isDiscount ? "−" : "") + euro(l.price * l.qty)));
        orderDetail.appendChild(row);
    };

    orderDetail.appendChild(el("div", "detail-section-title", "Waren"));
    (order.lines || []).forEach(l => addLine(l, false));

    const hasDiscounts = (order.discountLines || []).length > 0 || order.globalDiscount > 0;
    if (hasDiscounts) {
        orderDetail.appendChild(el("div", "detail-section-title", "Abzüge"));
        (order.discountLines || []).forEach(l => addLine(l, true));
        if (order.globalDiscount > 0) {
            const free = (order.discountLines || []).reduce((s, l) => s + round2(l.price * l.qty), 0);
            const row = el("div", "detail-line detail-line--discount");
            row.appendChild(el("div", "detail-line-qty", ""));
            row.appendChild(el("div", "detail-line-name",
                `Rabatt ${Math.round(order.globalDiscount * 100)} %`));
            row.appendChild(el("div", "detail-line-sum", "−" + euro(round2((Number(order.discountAmount) || 0) - free))));
            orderDetail.appendChild(row);
        }
    }

    // Summen
    const totals = el("div", "detail-totals");
    const totalRow = (label, value, cls) => {
        const r = el("div", "detail-total-row" + (cls ? " " + cls : ""));
        r.appendChild(el("span", null, label));
        r.appendChild(el("span", null, value));
        return r;
    };
    totals.appendChild(totalRow("Produkte", String(order.items)));
    totals.appendChild(totalRow("Zwischensumme", euro(order.subtotal)));
    if (order.discountAmount > 0) totals.appendChild(totalRow("Abzug", "−" + euro(order.discountAmount)));
    totals.appendChild(totalRow("Warenwert", euro(order.total), "detail-total-row--sum"));
    orderDetail.appendChild(totals);

    if (order.isOverridden) {
        orderDetail.appendChild(el("div", "detail-flag", "Summe manuell angepasst"));
    }
    if (order.pay === "qr") {
        orderDetail.appendChild(el("div", "detail-flag", "Zu zahlen per Überweisung (QR-Code). Ob das Geld da ist, sieht man nur am Konto."));
    }
    if (order.edited) {
        orderDetail.appendChild(el("div", "detail-flag", `Nachträglich bearbeitet am ${stampFrom(order.edited)} Uhr`));
    }

    // QR-Code jederzeit dazu- oder wegschalten
    orderDetail.appendChild(orderPayChoice(order));

    // Aktionen
    const actions = el("div", "detail-actions");

    const pdfBtn = el("button", "btn-primary", "PDF speichern");
    pdfBtn.onclick = () => {
        if (!payReady(order)) return;
        downloadPDF(buildPDFDoc(order), pdfFileName(order));
        toast("PDF gespeichert");
    };

    const printBtn = el("button", "btn-primary", "Drucken");
    printBtn.onclick = () => printOrder(order);

    const shareBtn = el("button", "btn-primary", "Senden");
    shareBtn.onclick = () => shareOrder(order);

    const editBtn = el("button", "btn-primary btn-edit", "Bearbeiten");
    editBtn.onclick = () => loadOrderForEdit(order);

    const delBtn = el("button", "btn-danger", "Lieferschein löschen");
    delBtn.onclick = () => {
        if (confirm(`Lieferschein ${order.no} löschen?`)) deleteOrder(order.key);
    };

    actions.appendChild(editBtn);
    actions.appendChild(pdfBtn);
    actions.appendChild(printBtn);
    actions.appendChild(shareBtn);
    if (order.pay === "qr") actions.appendChild(payButton("QR-Code zeigen", () => showPayCode(order)));
    actions.appendChild(delBtn);
    orderDetail.appendChild(actions);
}

/** Gespeicherten Lieferschein zum Bearbeiten in den Warenkorb laden.
    Speichern ersetzt dann den alten (gleiche Nummer, gleiches Datum). */
function loadOrderForEdit(order) {
    const missing = (order.lines || []).filter(l => !productsById[l.id]);
    if (missing.length) {
        alert(`Dieser Lieferschein enthält Produkte, die es in der App nicht mehr gibt:\n\n${missing.map(l => "• " + pdfProductTitle(l)).join("\n")}\n\nBearbeiten ist darum nicht möglich (löschen und neu machen geht).`);
        return;
    }
    const busy = Object.keys(cart).length > 0 ||
        [customername, customernumber, customeraddress, info].some(f => f.value.trim());
    if (busy && !confirm("Im Lieferschein ist gerade etwas eingetippt. Verwerfen und den gespeicherten zum Bearbeiten laden?")) return;

    resetSale();
    restoring = true;
    try {
        (order.lines || []).forEach(l => {
            const base = productsById[l.id];
            const price = Number(l.price);
            const product = !isNaN(price) && price !== base.price ? { ...base, price } : base;
            const qty = Math.max(1, Math.round(Number(l.qty) || 1));
            if (cart[l.id]) cart[l.id].qty += qty; else cart[l.id] = { product, qty };
        });
        (order.discountLines || []).forEach(l => {
            if (!cart[l.id]) return;
            const qty = Math.min(Math.round(Number(l.qty) || 0), cart[l.id].qty);
            if (qty > 0) discounts[l.id] = { product: cart[l.id].product, qty, price: Number(l.price) };
        });
        const ids = Object.keys(cart);
        if (ids.length) lastAddedProduct = cart[ids[ids.length - 1]].product;
        global_discount = Number(order.globalDiscount) || 0;
        const c = order.customer || {};
        customername.value = c.name || "";
        customernumber.value = c.number || "";
        customeraddress.value = c.address || "";
        info.value = c.info || "";
        recipt.value = order.no && order.no !== "—" ? order.no : "";
        givenInput.value = "";
        editKey = order.key;
        payMode = order.pay === "qr" ? "qr" : "";
        renderPay();
        delete lblTotal.dataset.calc;
        if (order.isOverridden) {
            lblTotal.dataset.override = Number(order.total);
            btnClearOverride.classList.remove("hidden");
        }
    } finally {
        restoring = false;
    }
    renderCart();
    saveSale();
    clearSteps(); // „Zurück“ beginnt beim geladenen Lieferschein
    closeMenu();
    openCart();
    toast(`Lieferschein ${order.no} geladen – ändern und speichern`);
}

function renderEditBanner() {
    const banner = document.getElementById("editBanner");
    if (!banner) return;
    const orig = editKey ? readOrders().find(o => o.key === editKey) : null;
    if (!orig) { banner.classList.add("hidden"); return; }
    document.getElementById("editBannerText").textContent =
        `Du bearbeitest Lieferschein ${orig.no} vom ${stampFrom(orig.ts).split(" – ")[0]} – „Speichern“ ersetzt ihn.`;
    banner.classList.remove("hidden");
}

document.getElementById("btnCancelEdit").onclick = () => {
    resetSale();
    toast("Bearbeiten abgebrochen – der gespeicherte Lieferschein bleibt unverändert");
};



async function getProducts(){
    const url = "./products.json";

    // Wird die Datei lokal per Doppelklick geöffnet, blockiert der Browser
    // jeden fetch() – das ist kein Fehler im Code, sondern eine Sicherheitsregel.
    if (location.protocol === "file:") {
        throw new Error(
            "Die Seite wurde direkt aus dem Dateisystem geöffnet (file://). " +
            "Browser blockieren dabei das Laden von products.json. " +
            "Bitte über einen Webserver öffnen, z. B. 'python3 -m http.server'."
        );
    }

    // cache: "no-cache" erzwingt eine Rückfrage beim Server.
    // Ohne das liefert der Browser nach einer Preisänderung weiter die alte Datei.
    const response = await fetch(url, { cache: "no-cache" });
    if (!response.ok) {
        throw new Error(`products.json konnte nicht geladen werden (HTTP ${response.status}).`);
    }

    let result;
    try {
        result = await response.json();
    } catch {
        throw new Error("products.json ist kein gültiges JSON – bitte Datei prüfen.");
    }

    if (!Array.isArray(result)) {
        throw new Error("products.json muss eine Liste von Produkten enthalten.");
    }

    // Erst alle einlesen (für den Größenvergleich der Fotos), dann anzeigen
    result.forEach(product => { productsById[product.id] = product; });
    result.forEach(product => listProductsByCategory(product));

    return result.length;
}


/** Sichtbare Fehlermeldung im Produktbereich – ein Toast verschwindet zu schnell. */
function showProductError(message) {
    const panel = document.querySelector(".products-panel");
    if (!panel) return;

    let box = document.getElementById("productError");
    if (!box) {
        box = document.createElement("div");
        box.id = "productError";
        box.className = "product-error";
        panel.insertBefore(box, panel.querySelector("details"));
    }
    box.textContent = message;
}


/** Auf ganze Cent runden (kaufmännisch, ohne Rechenungenauigkeit: 4,675 -> 4,68) */
function round2(n) {
  const x = Number(n) || 0;
  return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100;
}

function euro(n) {
  return round2(n).toFixed(2).replace(".", ",") + " €";
}

function nowStamp() {
  const d = new Date();
  const pad = (x) => String(x).padStart(2, "0");
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} – ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function chCartQty(productId, changeValue){
    if (!cart[productId]) return;
    cart[productId].qty += changeValue;
    if (cart[productId].qty === 0){ delete cart[productId];delete discounts[productId];}
    if(discounts[productId]){
        if(cart[productId].qty < discounts[productId].qty) discounts[productId].qty = cart[productId].qty;
    }
    renderCart();
}

function chDiscountQty(productId, changeValue){
    if (!discounts[productId]) return;

    const inCart = cart[productId] ? cart[productId].qty : 0;
    if (changeValue > 0 && discounts[productId].qty + changeValue > inCart) {
        toast(`Schon alle ${inCart} Stück gratis`, "warn");
        return;
    }
    discounts[productId].qty += changeValue;
    
    if (discounts[productId].qty === 0) delete discounts[productId];

    renderCart();
}


function addToCart(productId, qty = 1) {
  // Neuer Verkauf begonnen: „Rückgängig“ vom Leeren gilt nicht mehr
  if (closeUndoToast) { closeUndoToast(); closeUndoToast = null; }
  const product = productsById[productId];
  if (!product) {
    return;
  }

  if (!cart[productId]) {
    cart[productId] = {
      product: product,
      qty: 0
    };
  }

  cart[productId].qty += qty;
  lastAddedProduct = product;
  renderCart();
}


function addToDiscount(productId, qty = 1){
    const product = productsById[productId];
    if (!product) {
        return;
    }

    // Nicht mehr gratis als gekauft – sonst kann die Summe negativ werden
    const inCart = cart[productId] ? cart[productId].qty : 0;
    const alreadyFree = discounts[productId] ? discounts[productId].qty : 0;
    if (alreadyFree + qty > inCart) {
        toast(
            inCart === 0
                ? "Produkt ist nicht im Warenkorb"
                : `Schon alle ${inCart} Stück gratis`,
            "warn"
        );
        return;
    }

    if (!discounts[productId]) {
        // Preis wie im Warenkorb (beim Bearbeiten alter Lieferscheine: damaliger Preis)
        const inCartProduct = cart[productId] ? cart[productId].product : product;
        discounts[productId] = {
            product: inCartProduct,
            qty: 0,
            price: inCartProduct.price
        };
    }
    discounts[productId].qty += qty;
    renderCart();
}


function subtotal(){
    let subtotal = 0;
    for (const id in cart){
        const {product,qty} = cart[id];
        subtotal += Number(product.price)*qty
    }
    return subtotal;
}


/** Wert der Gratis-Artikel (voller Preis) */
function freeAmount(){
    let free = 0;
    for(const id in discounts){
        const {qty,price} = discounts[id];
        free += round2(price * qty);
    }
    return round2(free);
}

/** Rabatt in Euro: Prozent auf das, was nach den Gratis-Artikeln übrig bleibt */
function rebateAmount(){
    return round2((subtotal() - freeAmount()) * global_discount);
}

/** Abzüge = Gratis-Artikel + Rabatt. Genau diese Zeilen stehen auch auf dem
    Lieferschein – dadurch geht die Rechnung am Papier immer auf den Cent auf. */
function discountAmount(){
    return round2(freeAmount() + rebateAmount());
}

function total(){
    return round2(subtotal() - discountAmount());
}

function getEffectiveTotal() {
  const override = parseFloat(lblTotal.dataset.override);
  return isNaN(override) ? total() : override;
}

/**
 * Friert den aktuellen Verkauf als eigenständigen Datensatz ein.
 * Namen und Preise werden mitkopiert, nicht nur die Artikelnummer –
 * sonst würde sich ein alter Beleg rückwirkend ändern, sobald du
 * in products.json einen Preis anpasst.
 */
function snapshotOrder() {
    const now = Date.now();
    const effectiveTotal = getEffectiveTotal();

    const pack = (entry, priceOverride) => ({
        id: entry.product.id,
        name: entry.product.name,
        variant: entry.product.variant || null,
        size: entry.product.size || null,
        price: Number(priceOverride ?? entry.product.price),
        qty: entry.qty,
        gift: !!entry.product.gift,
        contents: entry.product.contents || null
    });

    return {
        key: `${now}-${recipt.value.trim() || "ohne"}`,
        no: recipt.value.trim() || "—",
        ts: now,
        day: dayKey(now),
        customer: {
            name: customername.value.trim(),
            number: customernumber.value.trim(),
            address: customeraddress.value.trim(),
            info: info.value.trim()
        },
        globalDiscount: global_discount,
        lines: Object.keys(cart).map(id => pack(cart[id])),
        discountLines: Object.keys(discounts).map(id => pack(discounts[id], discounts[id].price)),
        items: cartItemCount(),
        subtotal: subtotal(),
        discountAmount: discountAmount(),
        total: effectiveTotal,
        isOverridden: !isNaN(parseFloat(lblTotal.dataset.override)),
        ...(payMode === "qr" ? { pay: "qr" } : {})
        // „Bar gegeben“/Rückgeld ist nur ein Rechner und wird bewusst NICHT
        // gespeichert: Bezahlt und aufgezeichnet wird über die Registrierkasse.
    };
}



/**
 * Gesamtanzahl der Produkte im Warenkorb (Summe aller Mengen,
 * nicht die Anzahl der verschiedenen Artikel).
 */
function cartItemCount() {
    let count = 0;
    for (const id in cart) count += cart[id].qty;
    return count;
}

function renderCartCount() {
    const count = cartItemCount();

    if (cartCount.textContent !== String(count)) {
        cartCount.classList.remove("bump");
        void cartCount.offsetWidth;
        cartCount.classList.add("bump");
    }

    cartCount.textContent = count;
    cartCount.classList.toggle("is-empty", count === 0);
    document.body.classList.toggle("cart-is-empty", count === 0);
    lblItemCount.textContent = count;
}

function renderCart(){
    renderEditBanner();
    divCart.innerHTML = "";
    divDiscounts.innerHTML = "";
    renderCartCount();
    renderProductBadges();
    if (window.__tilesReady) updateTileCounts();

    // Händisch gesetzte Summe gilt nur für den Warenkorb, für den sie
    // eingegeben wurde. Ändert sich die berechnete Summe (Produkt dazu/weg,
    // Rabatt), wird sie verworfen – sonst bleibt z. B. "50 €" stehen,
    // obwohl inzwischen drei Flaschen mehr im Warenkorb liegen.
    const prevCalc = lblTotal.dataset.calc;
    if (
        lblTotal.dataset.override !== undefined &&
        prevCalc !== undefined &&
        Number(prevCalc) !== total()
    ) {
        delete lblTotal.dataset.override;
        btnClearOverride.classList.add("hidden");
        if (Object.keys(cart).length > 0) {
            toast("Warenkorb geändert – manuelle Summe zurückgesetzt", "warn");
        }
    }

    // renderCart() läuft nach jeder Änderung – guter Ort zum Sichern
    saveSale();

    if (Object.keys(cart).length === 0) {
        divCart.innerHTML = "<p style='color:#666;margin:0'></p>";
        lblSubTotal.textContent = euro(0);
        lblDiscount.textContent = euro(0);
        rowAbzug.classList.add("hidden");
        // reset total input
        delete lblTotal.dataset.override;
        lblTotal.dataset.calc = 0;
        lblTotal.value = euro(0);
        lblTotal.readOnly = true;
        lblTotal.classList.remove('total-editable--active');
        btnSaveOrder.disabled = true;
        btnPrintPDF.disabled = true;
        btnShareOrder.disabled = true;
        btnDiscountZ.disabled = true;
        btnDiscountF.disabled = true;
        btnFreeItem.disabled = true;
        btnDiscountZ.classList.remove("toggleOn");
        btnDiscountF.classList.remove("toggleOn");
        updateChange();
        renderCartBar();
        return;
    }

    for (const id in cart) {
        const { product, qty, discountRate } = cart[id];
        const row = document.createElement("div");
        row.className = "item";

        const left = document.createElement("div");
        const title = document.createElement("div");
        title.className = "itemTitle";
        title.textContent = pdfProductTitle({ name: product.name });
        const variant = document.createElement("div");
        variant.className = "itemSub";
        variant.textContent = product.gift ? "als Dankeschön" : [product.variant, prettySize(product.size)].filter(Boolean).join(" · ");
        left.className = "itemLeft";
        left.appendChild(title);
        if (variant.textContent) left.appendChild(variant);

        const right = document.createElement("div");
        right.className = "itemRight";

        const controls = document.createElement("div");
        controls.className = "qtyControls";

        const minus = document.createElement("button");
        minus.className = "qtyBtn";
        minus.type = "button";
        minus.textContent = "−";
        minus.setAttribute("aria-label", "Weniger");
        minus.onclick = () => chCartQty(id, -1);

        const qtyEl = document.createElement("button");
        qtyEl.type = "button";
        qtyEl.className = "qty qty--edit";
        qtyEl.textContent = String(qty);
        qtyEl.title = "Antippen, um die Menge einzugeben";
        qtyEl.setAttribute("aria-label", `Menge ${qty} – antippen zum Eingeben`);
        qtyEl.onclick = () => editQty(id, qtyEl);

        const plus = document.createElement("button");
        plus.className = "qtyBtn";
        plus.type = "button";
        plus.textContent = "+";
        plus.setAttribute("aria-label", "Mehr");
        plus.onclick = () => chCartQty(id, 1);

        controls.appendChild(minus);
        controls.appendChild(qtyEl);
        controls.appendChild(plus);

        const priceEl = document.createElement("div");
        priceEl.className = "price";
        const price = Number(product.price) * qty;   // voller Preis – Abzüge stehen darunter extra
        priceEl.textContent = product.gift ? "Geschenk" : euro(price);
        if (product.gift) { priceEl.classList.add("price--gift"); row.classList.add("item--gift"); }

        right.appendChild(controls);
        right.appendChild(priceEl);

        row.appendChild(left);
        row.appendChild(right);
        divCart.appendChild(row);
    }
    lblSubTotal.textContent = euro(subtotal());
    for (const id in discounts) {
        const { product, qty,price} = discounts[id];
        const row = document.createElement("div");
        row.className = "item";

        const left = document.createElement("div");
        const title = document.createElement("div");
        title.className = "itemTitle";
        title.textContent = pdfProductTitle({ name: product.name });
        const variant = document.createElement("div");
        variant.className = "itemSub";
        variant.textContent = product.gift ? "als Dankeschön" : [product.variant, prettySize(product.size)].filter(Boolean).join(" · ");
        left.className = "itemLeft";
        left.appendChild(title);
        if (variant.textContent) left.appendChild(variant);

        const right = document.createElement("div");
        right.className = "itemRight";

        const controls = document.createElement("div");
        controls.className = "qtyControls";

        const minus = document.createElement("button");
        minus.className = "qtyBtn";
        minus.type = "button";
        minus.textContent = "−";
        minus.setAttribute("aria-label", "Weniger");
        minus.onclick = () => chDiscountQty(id, -1);

        const qtyEl = document.createElement("div");
        qtyEl.className = "qty";
        qtyEl.textContent = String(qty);

        const plus = document.createElement("button");
        plus.className = "qtyBtn";
        plus.type = "button";
        plus.textContent = "+";
        plus.setAttribute("aria-label", "Mehr");
        plus.onclick = () => chDiscountQty(id, 1);

        controls.appendChild(minus);
        controls.appendChild(qtyEl);
        controls.appendChild(plus);

        const priceEl = document.createElement("div");
        priceEl.className = "price";
        priceEl.textContent = "−" + euro(price * qty);

        right.appendChild(controls);
        right.appendChild(priceEl);

        row.appendChild(left);
        row.appendChild(right);
        divDiscounts.appendChild(row);
    }
    lblDiscount.textContent = euro(discountAmount());
    // Abzug gut sichtbar direkt über der Summe
    const abz = discountAmount();
    rowAbzug.classList.toggle("hidden", abz <= 0);
    const parts = [];
    if (global_discount > 0) parts.push(`Rabatt ${Math.round(global_discount * 100)} %`);
    if (Object.keys(discounts).length) parts.push("Gratis");
    lblAbzugLabel.textContent = "Abzug" + (parts.length ? " (" + parts.join(" + ") + ")" : "");
    lblAbzug.textContent = "−" + euro(abz);

    // Update total input — keep override if set, otherwise use calculated
    const calcTotal = total();
    lblTotal.dataset.calc = calcTotal;
    const override = parseFloat(lblTotal.dataset.override);
    const displayTotal = isNaN(override) ? calcTotal : override;
    lblTotal.value = euro(displayTotal);

    // Summe hat sich geändert -> Rückgeld muss neu gerechnet werden
    updateChange();

    btnSaveOrder.disabled = false;
    btnPrintPDF.disabled = false;
    btnShareOrder.disabled = false;
    btnDiscountZ.disabled = false;
    btnDiscountF.disabled = false;
    btnFreeItem.disabled = false;

    if (global_discount === 0.1){
        btnDiscountZ.classList.add("toggleOn");
        btnDiscountF.classList.remove("toggleOn");
    }
    else if (global_discount === 0.15){
        btnDiscountZ.classList.remove("toggleOn");
        btnDiscountF.classList.add("toggleOn");
    }
    else {
        btnDiscountZ.classList.remove("toggleOn");
        btnDiscountF.classList.remove("toggleOn");
    }
    renderCartBar();
}

/** Produkt-Buttons nach ID – für die Mengenanzeige am Button */
const productButtons = {};

function listProductsByCategory(product) {
  const container = document.getElementById(product.category);
  if (!container) {
    // Tippfehler bei der Kategorie soll nicht den ganzen Katalog lahmlegen
    console.warn(`Unbekannte Kategorie "${product.category}" bei ${product.id}`);
    return;
  }

  // Durchsuchbarer Text: Name, Variante, Größe und Artikelnummer
  const haystack = [product.name, product.variant, product.size, product.id]
    .filter(Boolean)
    .join(" ");

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "product-btn" + (product.gift ? " product-btn--gift" : "");
  btn.dataset.search = searchNorm(haystack);
  btn.onclick = () => {
    addToCart(product.id);
    btn.classList.remove("flash");
    void btn.offsetWidth;
    btn.classList.add("flash");
  };

  // Bild: Foto aus products.json ("image"), sonst das Symbol der Kategorie
  const thumb = document.createElement("span");
  thumb.className = "product-thumb" + (product.photo === "scene" ? " product-thumb--scene" : "");
  // Kleinere Flaschen mit kleinerem Foto, damit man die Größe sofort sieht:
  // 100 ml halb so groß; sonst etwas kleiner, wenn es dasselbe Foto mit
  // mindestens doppelt so viel Inhalt gibt (z. B. Weiss 250 ml neben 500 ml)
  const ml = sizeInMl(product.size);
  if (ml === 100) thumb.classList.add("product-thumb--small");
  else if (ml && product.image && Object.values(productsById).some(p => p.image === product.image && sizeInMl(p.size) >= ml * 2)) {
    thumb.classList.add("product-thumb--medium");
  }
  const fallbackIcon = () => {
    const icon = null;
    if (icon) thumb.appendChild(icon.cloneNode(true));
    thumb.classList.add("product-thumb--icon");
  };
  if (product.image) {
    const img = document.createElement("img");
    img.src = product.image;
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    img.onerror = () => { img.remove(); fallbackIcon(); };
    thumb.appendChild(img);
  } else {
    fallbackIcon();
  }

  // Text: Sorte groß, darunter Produkt und Größe
  const text = document.createElement("span");
  text.className = "product-text";
  const main = document.createElement("span");
  main.className = "product-name";
  const isPack = product.category === "gift";
  main.textContent = isPack
    ? pdfProductTitle({ name: product.name }).replace(/^Geschenkspackung/, "Packung")
    : (product.gift ? product.name : (product.variant || product.name));
  const sub = document.createElement("span");
  sub.className = "product-sub";
  sub.textContent = product.gift ? "gratis für Kunden" : isPack ? (product.variant || "") : (product.variant ? product.name : "");
  text.appendChild(main);
  if (sub.textContent) text.appendChild(sub);

  const price = document.createElement("span");
  price.className = "product-price" + (product.gift ? " product-price--gift" : "");
  price.textContent = product.gift ? "Geschenk" : euro(product.price);

  const badge = document.createElement("span");
  badge.className = "product-qty hidden";

  // Preis und darunter gut sichtbar die Größe
  const side = document.createElement("span");
  side.className = "product-side";
  side.appendChild(price);
  if (product.size) {
    const size = document.createElement("span");
    size.className = "product-size";
    size.textContent = prettySize(product.size);
    side.appendChild(size);
  }

  btn.appendChild(thumb);
  btn.appendChild(text);
  btn.appendChild(side);

  // Geschenkspackungen: Inhalt beim Drüberfahren mit der Maus
  if (Array.isArray(product.contents) && product.contents.length) {
    btn.title = "Inhalt: " + product.contents.join(", ");
  }
  // „i“: Infos zum Produkt (Verwendung, Erhitzen, Allergene, Lagerung …)
  const info = typeof productInfoFor === "function" ? productInfoFor(product.id) : null;
  if (info) {
    btn.classList.add("has-info");
    const infoBtn = document.createElement("span");
    infoBtn.className = "product-info-btn";
    infoBtn.setAttribute("role", "button");
    infoBtn.setAttribute("tabindex", "0");
    infoBtn.setAttribute("aria-label", "Infos zum Produkt anzeigen");
    infoBtn.textContent = "i";
    const openInfo = (e) => {
      e.stopPropagation();
      e.preventDefault();
      openProductInfo(product, info);
    };
    infoBtn.onclick = openInfo;
    infoBtn.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") openInfo(e); };
    btn.appendChild(infoBtn);
  }
  btn.appendChild(badge);

  productButtons[product.id] = { btn, badge };
  container.appendChild(btn);
}

/** Zeigt am Produkt-Button, wie oft es schon im Warenkorb liegt. */
function renderProductBadges() {
  for (const id in productButtons) {
    const { btn, badge } = productButtons[id];
    const qty = cart[id] ? cart[id].qty : 0;
    badge.textContent = qty;
    badge.classList.toggle("hidden", qty === 0);
    btn.classList.toggle("in-cart", qty > 0);
  }
  if (typeof updateFavBadges === "function") updateFavBadges();
}

/** Inhalt in ml aus "250 ml", "1 L", "5 L" (sonst null) */
function sizeInMl(size) {
  const m = /^\s*([\d.,]+)\s*(ml|l)\s*$/i.exec(size || "");
  if (!m) return null;
  const n = parseFloat(m[1].replace(",", "."));
  return m[2].toLowerCase() === "l" ? n * 1000 : n;
}


/** Leiste unten am Handy */
function renderCartBar() {
  const count = cartItemCount();
  cartBarCount.textContent = count;
  document.getElementById("cartBarUnit").textContent = count === 1 ? "Produkt" : "Produkte";
  cartBarTotal.textContent = euro(count ? getEffectiveTotal() : 0);
  renderCartBarVisibility();
}

/** Leiste zeigen, solange etwas im Lieferschein ist – oder „Vorwärts“ etwas zurückholen kann */
function renderCartBarVisibility() {
  cartBar.classList.toggle("hidden", cartItemCount() === 0 && stepFuture.length === 0);
}

document.getElementById("cartUndo").onclick = stepBack;
document.getElementById("cartRedo").onclick = stepForward;
document.getElementById("cartBarGo").onclick = () => openCart();




/* ── Produktsuche ── */
/** Suche ohne Umlaut-Probleme: „olivenol“, „olivenoel“ und „olivenöl“ finden dasselbe */
function searchNorm(text) {
  return String(text || "").toLowerCase()
    .replace(/ß/g, "ss")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/ae/g, "a").replace(/oe/g, "o").replace(/ue/g, "u");
}

function filterProducts() {
  const query = searchNorm(productSearch.value.trim());
  const terms = query.split(/\s+/).filter(Boolean);
  let visibleTotal = 0;

  catSections.forEach((sec) => {
    let visibleInCategory = 0;
    sec.querySelectorAll(".menu button").forEach((btn) => {
      // Jedes Suchwort muss vorkommen ("zitrone 250" findet Zitronenöl 250 ml)
      const matches = terms.every((t) => btn.dataset.search.includes(t));
      btn.classList.toggle("hidden-by-search", !matches);
      if (matches) visibleInCategory++;
    });
    visibleTotal += visibleInCategory;
    sec.classList.toggle("hidden-by-search", terms.length > 0 && visibleInCategory === 0);
  });

  document.body.classList.toggle("searching", terms.length > 0);
  showCategory(activeCat);

  if (terms.length === 0) {
    searchCount.classList.add("hidden");
    noResults.classList.add("hidden");
    btnClearSearch.classList.add("hidden");
  } else {
    searchCount.textContent = visibleTotal === 1 ? "1 Treffer" : `${visibleTotal} Treffer`;
    searchCount.classList.remove("hidden");
    noResults.classList.toggle("hidden", visibleTotal > 0);
    btnClearSearch.classList.remove("hidden");
  }
}

function clearSearch() {
  productSearch.value = "";
  filterProducts();
  productSearch.focus();
}

productSearch.addEventListener("input", () => {
  filterProducts();
  if (!document.body.classList.contains("searching")) return;
  // Weiter unten gesucht: ersten Treffer unter der festen Suchleiste zeigen
  const first = document.querySelector(".cat:not(.hidden-by-search) .product-btn:not(.hidden-by-search)") || noResults;
  const gap = first.getBoundingClientRect().top - document.querySelector(".shop-top").getBoundingClientRect().bottom - 56;
  if (gap < 0) window.scrollBy(0, gap);
});

productSearch.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    e.preventDefault();
    clearSearch();
  }
  // Enter legt den einzigen Treffer direkt in den Warenkorb
  if (e.key === "Enter") {
    const hits = document.querySelectorAll(
      ".products-panel .menu button:not(.hidden-by-search)"
    );
    if (hits.length === 1) {
      e.preventDefault();
      hits[0].click();
    }
  }
});

btnClearSearch.addEventListener("click", clearSearch);


/* ── Tastenkürzel: "/" oder Strg/Cmd+K springt in die Suche ── */
document.addEventListener("keydown", (e) => {
  const tag = (e.target.tagName || "").toLowerCase();
  const typing = tag === "input" || tag === "textarea" || e.target.isContentEditable;

  if ((e.key === "/" && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) {
    e.preventDefault();
    productSearch.focus();
    productSearch.select();
  }
});


/* ── Kundenfelder ebenfalls laufend sichern ── */
[customername, customernumber, customeraddress, recipt, info, givenInput]
  .forEach(el => {
    // Tippen im selben Feld = ein Schritt für „Zurück“; Feld verlassen = Schritt fertig
    el.addEventListener("input", () => { stepTyping = el.id || "feld"; saveSale(); });
    el.addEventListener("blur", () => { if (stepTypingLast === (el.id || "feld")) stepTypingLast = null; });
  });


/* ── Start ── */
getProducts()
  .then(() => {
    const restored = restoreSale();
    ensureReceiptNumber();
    renderCart();
    loadSteps();   // Zurück/Vorwärts des offenen Lieferscheins
    renderOrders();

    if (restored) {
      toast(`Warenkorb wiederhergestellt (${cartItemCount()} ${cartItemCount() === 1 ? "Produkt" : "Produkte"})`);
    }
  })
  .catch(err => {
    console.error(err);
    // Beides: kurzer Toast und eine Meldung, die stehen bleibt
    toast("Produkte konnten nicht geladen werden", "error");
    showProductError(err.message || "Produkte konnten nicht geladen werden.");
    // Archiv und Lieferscheinnummer funktionieren auch ohne Katalog
    ensureReceiptNumber();
    renderOrders();
  });


/* ══════════════════════════════════════════════════════════════════
   Tagesabschluss, Erinnerungen, Warnung beim Schließen
   ══════════════════════════════════════════════════════════════════ */

/** { "2026-12-13": Anzahl Lieferscheine beim Abschluss } */
function readClosedDays() {
    try {
        const v = JSON.parse(storeGet(STORE.closedDays) || "{}");
        return v && typeof v === "object" && !Array.isArray(v) ? v : {};
    } catch { return {}; }
}

/** Fingerabdruck der Lieferscheine eines Tages (welche + Summe), damit ein
    gelöschter und ein neuer Beleg nicht als „unverändert“ durchgehen. */
function daySignature(day) {
    const list = readOrders().filter(o => o.day === day)
        // (bearbeitete zusätzlich mit Bearbeitungszeit; unbearbeitete wie bisher,
        //  damit schon abgeschlossene Tage abgeschlossen bleiben)
        .map(o => `${o.key}:${o.total}` + (o.edited ? `:${o.edited}` : "")).sort().join("|");
    let h = 5381;
    for (let i = 0; i < list.length; i++) h = ((h * 33) ^ list.charCodeAt(i)) >>> 0;
    return "s" + h.toString(36);
}

function markDayClosed(day) {
    const days = readClosedDays();
    days[day] = daySignature(day);
    storeSet(STORE.closedDays, JSON.stringify(days));
}

/** Abgeschlossen = Abschluss erstellt und seitdem nichts verändert */
function isDayClosed(day) {
    const closedAt = readClosedDays()[day];
    if (closedAt === undefined) return false;
    if (typeof closedAt === "number") {
        // alte Form (nur Anzahl): ab jetzt auf Fingerabdruck umstellen
        return closedAt >= readOrders().filter(o => o.day === day).length;
    }
    return closedAt === daySignature(day);
}

function dayLabel(day) {
    const [y, m, d] = day.split("-");
    return `${d}.${m}.${y}`;
}

/** Welcher Tag kommt in den Tagesabschluss: heute, sonst der letzte Tag mit Lieferscheinen */
function reportDay(orders) {
    const today = dayKey(Date.now());
    if (orders.some(o => o.day === today)) return today;
    const days = [...new Set(orders.map(o => o.day))].sort();
    return days.length ? days[days.length - 1] : null;
}

function updateDayReportButton(orders) {
    const btn = document.getElementById("btnDayReport");
    const day = reportDay(orders);
    btn.disabled = !day;
    document.getElementById("btnSendOffice").disabled = !day;
    document.getElementById("btnSendOfficeLabel").textContent =
        !day || day === dayKey(Date.now()) ? "Tag ans Büro senden" : `Tag ${dayLabel(day)} ans Büro senden`;
    document.getElementById("btnDayReportLabel").textContent =
        !day ? "Tagesübersicht als PDF"
        : day === dayKey(Date.now()) ? "Tagesübersicht heute als PDF"
        : `Tagesübersicht ${dayLabel(day)} als PDF`;
}

/** PDF mit allen Lieferscheinen eines Tages, Summen und Stückzahlen je Produkt */
function buildDayReportDoc(day, orders) {
    const list = orders.filter(o => o.day === day).sort((a, b) => a.ts - b.ts);
    const { jsPDF } = window.jspdf;
    const doc = newPdfDoc();
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    const L = 48, R = W - 48;
    let y = 64;
    const need = h => { if (y + h > H - 48) { doc.addPage(); y = 64; } };
    const row = (cols, opts = {}) => {
        need(16);
        doc.setFont("helvetica", opts.bold ? "bold" : "normal");
        doc.setFontSize(opts.size || 10);
        cols.forEach(([text, x, align]) => doc.text(String(text), x, y, align ? { align } : undefined));
        y += opts.gap || 15;
    };
    const rule = () => { need(10); doc.setDrawColor(180); doc.line(L, y - 9, R, y - 9); y += 4; };
    const time = ts => new Date(ts).toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit" });

    row([["Colline degli Ulivi – Tagesübersicht Lieferscheine", L]], { bold: true, size: 16, gap: 22 });
    row([["Interne Übersicht – keine Kassenaufzeichnung, keine Rechnung.", L]], { size: 9, gap: 16 });
    row([[`Datum: ${dayLabel(day)}`, L], [`Erstellt: ${nowStamp()}`, R, "right"]], { gap: 26 });

    const sum = (k) => list.reduce((s, o) => s + (Number(o[k]) || 0), 0);
    row([["Übersicht", L]], { bold: true, size: 12, gap: 18 });
    row([["Lieferscheine", L], [list.length, R, "right"]]);
    row([["Produkte (Stück)", L], [sum("items"), R, "right"]]);
    row([["Zwischensumme", L], [euro(sum("subtotal")), R, "right"]]);
    row([["Abzüge / Gratis", L], ["- " + euro(sum("discountAmount")), R, "right"]]);
    const adj = round2(sum("total") - (sum("subtotal") - sum("discountAmount")));
    if (adj !== 0) row([[adj < 0 ? "Nachlass (vereinbarte Preise)" : "Aufschlag (vereinbarte Preise)", L], [(adj < 0 ? "- " : "+ ") + euro(Math.abs(adj)), R, "right"]]);
    const transfer = list.filter(o => o.pay === "qr");
    if (transfer.length) row([[`davon per Überweisung zu zahlen (${transfer.length})`, L], [euro(transfer.reduce((s, o) => s + (Number(o.total) || 0), 0)), R, "right"]]);
    rule();
    row([["Warenwert des Tages", L], [euro(sum("total")), R, "right"]], { bold: true, size: 12, gap: 28 });

    row([["Lieferscheine", L]], { bold: true, size: 12, gap: 18 });
    row([["Zeit", L], ["Nr.", L + 42], ["Kunde", L + 132], ["Stück", R - 90, "right"], ["Warenwert", R, "right"]], { bold: true });
    rule();
    list.forEach(o => {
        const name = (o.customer && o.customer.name) || "–";
        const short = doc.splitTextToSize(name, R - 90 - 40 - (L + 132))[0];
        row([[time(o.ts), L], [doc.splitTextToSize(String(o.no), 86)[0], L + 42], [short, L + 132], [o.items, R - 90, "right"], [euro(Number(o.total) || 0), R, "right"]]);
    });
    y += 14;

    // Stückzahlen je Produkt (was verkauft wurde)
    const per = {};
    list.forEach(o => (o.lines || []).forEach(l => {
        const k = [l.name, l.variant, l.size].filter(Boolean).join(" · ");
        per[k] = per[k] || { qty: 0, sum: 0 };
        per[k].qty += l.qty;
        per[k].sum += l.qty * (Number(l.price) || 0);
        if (l.gift) per[k].gift = true;
    }));
    row([["Verkaufte Produkte (Listenpreis, vor Rabatt/Gratis)", L]], { bold: true, size: 12, gap: 18 });
    row([["Produkt", L], ["Stück", R - 90, "right"], ["Betrag", R, "right"]], { bold: true });
    rule();
    Object.keys(per).sort((a, b) => per[b].qty - per[a].qty || a.localeCompare(b)).forEach(k => {
        row([[doc.splitTextToSize(k, R - 140 - L)[0], L], [per[k].qty, R - 90, "right"], [per[k].gift ? "Geschenk" : euro(per[k].sum), R, "right"]]);
    });

    const pages = doc.getNumberOfPages();
    doc.setFont("helvetica", "normal"); doc.setFontSize(9);
    for (let i = 1; i <= pages; i++) {
        doc.setPage(i);
        doc.text(`Tagesübersicht ${dayLabel(day)} – Seite ${i} von ${pages}`, R, H - 24, { align: "right" });
    }
    return doc;
}

function createDayReport(day) {
    const orders = readOrders();
    if (!orders.some(o => o.day === day)) { toast("Keine Lieferscheine an diesem Tag", "warn"); return; }
    downloadPDF(buildDayReportDoc(day, orders), `Colline_Tagesuebersicht_${day}.pdf`);
    markDayClosed(day);
    // Gleich danach sichern (Datei bleibt auf dem Gerät). Ein Knopf, weil
    // iPhone/iPad das Teilen-Menü nur direkt nach einem Tippen öffnen.
    toast(`Tagesübersicht ${dayLabel(day)} erstellt. Jetzt auch sichern?`, "ok",
        { label: "Jetzt sichern", fn: backupOrders, ms: 120000 });
}

document.getElementById("btnDayReport").onclick = () => {
    const day = reportDay(readOrders());
    if (day) createDayReport(day);
};

/* ── „Tag ans Büro senden“: Tagesübersicht (PDF) + Sicherung (alle Lieferscheine)
   über das Teilen-Menü, z. B. per Mail an office@. Das Bestell-Programm am PC legt
   beides dann automatisch in einen Ordner. Keine Cloud – nur die eigene Mail. ── */
const OFFICE_MAIL = "office@colline-d-ulivi.com";

function sendDayToOffice(dayWanted) {
    const orders = readOrders();
    const day = (typeof dayWanted === "string" && orders.some(o => o.day === dayWanted)) ? dayWanted : reportDay(orders);
    if (!day) { toast("Noch keine Lieferscheine", "warn"); return; }
    // Noch nicht geschickte frühere Tage (letzte 14 Tage) gleich mitschicken
    const today = dayKey(Date.now());
    const days = [...new Set(orders.map(o => o.day))]
        .filter(d => d === day || (d < today && d >= dayKey(Date.now() - 14 * 86400000) && !isDayClosed(d))).sort().slice(-15);
    if (!days.includes(day)) days.push(day);
    let files;
    try {
        const pdfs = days.map(d => new File([buildDayReportDoc(d, orders).output("blob")], `Colline_Tagesuebersicht_${d}.pdf`, { type: "application/pdf" }));
        const backup = backupBlob(orders);
        files = [...pdfs, new File([backup], `Colline_Sicherung_${day}.json`, { type: "application/json" })];
        // Android/Windows (Chrome) teilen keine .json-Dateien: dann dieselbe Sicherung als .txt
        // („Sicherung laden“ und das Büro-Programm nehmen beides)
        if (navigator.canShare && !navigator.canShare({ files })) {
            const alt = [...pdfs, new File([backup], `Colline_Sicherung_${day}.txt`, { type: "text/plain" })];
            if (navigator.canShare({ files: alt })) files = alt;
        }
    } catch {
        toast("Dateien konnten nicht erstellt werden", "error");
        return;
    }
    const done = () => {
        days.forEach(markDayClosed);
        storeSet(STORE.lastBackup, String(Date.now()));
        renderOrders();
    };
    // Adresse in die Zwischenablage: im Mail bei „An:“ einfügen
    try { if (navigator.clipboard) navigator.clipboard.writeText(OFFICE_MAIL).catch(() => {}); } catch {}
    if (navigator.canShare && navigator.canShare({ files })) {
        navigator.share({ files, title: `Colline Tagesabschluss ${dayLabel(day)}`, text: `Tagesabschluss ${dayLabel(day)} – bitte an ${OFFICE_MAIL}` })
            .then(() => { done(); toast("Gesendet – danke!"); })
            .catch(err => {
                if (err && err.name === "AbortError") { toast("Nicht gesendet – abgebrochen", "warn"); return; }
                files.forEach(f => downloadPDF({ output: () => f }, f.name));
                done();
                toast(`Dateien gespeichert – bitte per Mail an ${OFFICE_MAIL} schicken`, "warn");
            });
        toast(`Mail wählen, an ${OFFICE_MAIL} (Adresse ist kopiert)`, "ok");
        return;
    }
    // PC ohne Teilen-Menü: beide Dateien herunterladen
    files.forEach(f => downloadPDF({ output: () => f }, f.name));
    done();
    toast(`${files.length} Dateien gespeichert – bitte per Mail an ${OFFICE_MAIL} schicken`, "warn");
}

document.getElementById("btnSendOffice").onclick = () => sendDayToOffice();

/** Beim Öffnen: offener Tagesabschluss von früher? Lange keine Sicherung? (höchstens eine Frage) */
function startupChecks() {
    const orders = readOrders();
    if (!orders.length) return;
    const today = dayKey(Date.now());
    const open = [...new Set(orders.map(o => o.day))].filter(d => d < today && !isDayClosed(d)).sort();

    if (open.length) {
        const last = open[open.length - 1];
        // Offene Tage bleiben offen, bis sie geschickt (oder als PDF erstellt) sind.
        // Tage älter als 14 Tage still schließen; jüngere schickt „Tag ans Büro senden“ mit
        const old = dayKey(Date.now() - 14 * 86400000);
        open.filter(d => d < old).forEach(markDayClosed);
        // höchstens einmal am Tag erinnern
        if (storeGet(STORE.remind) === today) return;
        storeSet(STORE.remind, today);
        // Knopf in der Meldung = echtes Antippen → Teilen-Menü darf aufgehen
        const n = open.filter(d => d >= old).length;
        toast(n > 1 ? `${n} Tage (zuletzt ${dayLabel(last)}) sind noch nicht ans Büro geschickt.` : `Der ${dayLabel(last)} ist noch nicht ans Büro geschickt.`, "warn",
            { label: "Jetzt senden", fn: () => sendDayToOffice(last), ms: 60000 });
        return;
    }

    const lastBackup = Number(storeGet(STORE.lastBackup)) || 0;
    const oldest = Math.min(...orders.map(o => o.ts));
    // Alle 5 Tage erinnern (Safari löscht Daten unbenutzter Seiten nach ca. 7 Tagen)
    const WEEK = 5 * 24 * 3600 * 1000;
    const asked = Number(storeGet(STORE.backupAsked)) || 0;
    if (Date.now() - Math.max(lastBackup, oldest, asked) > WEEK) {
        const since = lastBackup ? `Die letzte Sicherung ist ${Math.floor((Date.now() - lastBackup) / 86400000)} Tage her.` : "Es wurde noch nie gesichert.";
        if (confirm(`${since}\n\nDie Lieferscheine sind nur auf diesem Gerät gespeichert. Jetzt eine Sicherungsdatei speichern?\n\nTipp: Die Datei gut aufheben (z. B. auf dem Computer oder einem USB-Stick). Mit „Sicherung laden“ kommt alles wieder zurück.`)) {
            if (IS_IOS) {
                // iPhone: Teilen geht nur direkt nach einem Tippen – darum Menü öffnen
                openMenu();
                document.getElementById("menuMore").open = true;
                toast("Bitte unten auf „Sicherung speichern“ tippen", "warn");
            } else {
                backupOrders();
            }
        } else {
            // In 5 Tagen wieder erinnern (ohne so zu tun, als wäre gesichert worden)
            storeSet(STORE.backupAsked, String(Date.now()));
        }
    }
}
setTimeout(startupChecks, 800);

// Browser bitten, die Daten dauerhaft zu behalten (nicht bei Platzmangel löschen).
// Ob er zustimmt, entscheidet der Browser selbst.
if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persist().catch(() => {});
}

/** Am Computer: Warnung beim Schließen, wenn noch etwas offen ist.
    Der Browser zeigt dabei seinen eigenen Hinweis (Text lässt sich nicht ändern).
    Am iPhone/iPad gibt es diese Warnung technisch nicht. */
window.addEventListener("beforeunload", (e) => {
    const today = dayKey(Date.now());
    const cartOpen = Object.keys(cart).length > 0;
    const dayOpen = readOrders().some(o => o.day === today) && !isDayClosed(today);
    if (cartOpen || dayOpen) {
        e.preventDefault();
        e.returnValue = "";
    }
});

/* Offline-Betrieb (nur über http/https, nicht beim direkten Öffnen der Datei) */
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => {
        navigator.serviceWorker.register("sw.js").catch(() => {});
    });
}


/* ══════════════════════════════════════════════════════════════════
   Kategorien als Kacheln: eine Kategorie sichtbar, ein Tipp wechselt.
   Bei der Suche werden alle Treffer aus allen Kategorien gezeigt.
   ══════════════════════════════════════════════════════════════════ */
const catSections = [...document.querySelectorAll(".cats .cat")];
let activeCat = catSections[0];

function showCategory(sec) {
    activeCat = sec;
    const searching = document.body.classList.contains("searching");
    catSections.forEach(s => {
        s.classList.toggle("is-active", s === sec);
        if (s._tile) {
            s._tile.classList.toggle("active", !searching && s === sec);
            s._tile.setAttribute("aria-pressed", !searching && s === sec ? "true" : "false");
        }
    });
}

function buildTiles() {
    const nav = document.getElementById("catTabs");
    nav.innerHTML = "";
    catSections.forEach(sec => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "cat-tile";
        btn.dataset.cat = sec.dataset.cat;
        const well = document.createElement("span");
        well.className = "cat-tile-img";
        if ("scene" in sec.dataset) well.classList.add("cat-tile-img--scene");
        if ("wide" in sec.dataset) well.classList.add("cat-tile-img--wide");
        const img = document.createElement("img");
        img.src = sec.dataset.img;
        img.alt = "";
        img.decoding = "async";
        well.appendChild(img);
        const label = document.createElement("span");
        label.className = "cat-tile-label";
        label.textContent = sec.dataset.label;
        const count = document.createElement("span");
        count.className = "cat-tile-count hidden";
        btn.append(well, label, count);
        btn.onclick = () => {
            if (productSearch.value.trim()) productSearch.value = "";
            showCategory(sec);
            filterProducts();
            // Auf kleinen Bildschirmen zum Anfang der Produkte springen
            const top = document.querySelector(".cats").getBoundingClientRect().top;
            if (top < 0) window.scrollTo({ top: window.scrollY + top - 200, behavior: "smooth" });
        };
        sec._tile = btn;
        nav.appendChild(btn);
    });
}

/** Zahl an der Kachel: wie viele Stück aus dieser Kategorie im Lieferschein sind */
function updateTileCounts() {
    catSections.forEach(sec => {
        const id = sec.dataset.cat;
        const n = Object.values(cart).filter(e => e.product.category === id).reduce((s, e) => s + e.qty, 0);
        const c = sec._tile.querySelector(".cat-tile-count");
        c.textContent = n;
        c.classList.toggle("hidden", n === 0);
    });
}

buildTiles();
showCategory(activeCat);
window.__tilesReady = true;
updateTileCounts();

/* ── Handy/Tablet hochkant: Lieferschein als eigenes Blatt ── */
const sheetQuery = window.matchMedia("(max-width: 899px), (max-height: 519px)");

function openCart() {
    renderEditBanner();
    if (!sheetQuery.matches) { cartPanel.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    document.body.classList.add("cart-open");
    cartPanel.setAttribute("aria-modal", "true");
    cartPanel.querySelector(".cart-body").scrollTop = 0;
    syncLayers();
}

function closeCart() {
    if (!document.body.classList.contains("cart-open")) return;
    document.body.classList.remove("cart-open");
    cartPanel.removeAttribute("aria-modal");
    syncLayers();
}

document.getElementById("btnCloseCart").onclick = () => closeCart();
sheetQuery.addEventListener("change", () => { if (!sheetQuery.matches) closeCart(); });

// ── Info-Fenster zu einem Produkt ──
let infoReturnFocus = null;
function openProductInfo(product, info) {
  if (!infoModal) {
    infoModal = document.createElement("div");
    infoModal.className = "info-modal hidden";
    infoModal.setAttribute("role", "dialog");
    infoModal.setAttribute("aria-modal", "true");
    infoModal.innerHTML = '<div class="info-card"><button type="button" class="info-close" aria-label="Schließen">×</button><div class="info-body"></div></div>';
    infoModal.addEventListener("click", (e) => { if (e.target === infoModal || e.target.closest(".info-close")) closeProductInfo(); });
    document.addEventListener("keydown", (e) => {
      if (!infoModal || infoModal.classList.contains("hidden")) return;
      if (e.key === "Escape") closeProductInfo();
      else if (e.key === "Tab") {
        // Fokus bleibt im Fenster: zwischen Schließen und Stern wechseln
        e.preventDefault();
        const f = [...infoModal.querySelectorAll("button")];
        const i = f.indexOf(document.activeElement);
        f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
      }
    });
    document.body.appendChild(infoModal);
  }
  const body = infoModal.querySelector(".info-body");
  body.textContent = "";
  const head = document.createElement("div");
  head.className = "info-head";
  if (product.image) {
    const img = document.createElement("img");
    img.src = product.image; img.alt = ""; img.className = "info-img";
    head.appendChild(img);
  }
  const ht = document.createElement("div");
  const h = document.createElement("h2");
  h.className = "info-title";
  h.textContent = pdfProductTitle({ name: product.name, variant: product.category === "gift" ? null : product.variant, gift: product.gift });
  const sub = document.createElement("div");
  sub.className = "info-sub";
  sub.textContent = [prettySize(product.size), product.gift ? "Geschenk" : euro(product.price)].filter(Boolean).join(" · ");
  const kurz = document.createElement("p");
  kurz.className = "info-kurz";
  kurz.textContent = info.kurz;
  const star = document.createElement("button");
  star.type = "button";
  star.className = "info-star";
  const paintStar = () => {
    const on = isFav(product.id);
    star.classList.toggle("is-on", on);
    star.setAttribute("aria-pressed", on ? "true" : "false");
    star.textContent = on ? "★ Oben bei „Häufig“ – entfernen" : "☆ Oben bei „Häufig“ anzeigen";
  };
  star.onclick = () => { toggleFav(product.id); paintStar(); };
  paintStar();
  ht.append(h, sub, kurz, star);
  head.appendChild(ht);
  body.appendChild(head);
  info.abschnitte.forEach(([titel, text]) => {
    const sec = document.createElement("section");
    sec.className = "info-sec";
    const t = document.createElement("h3");
    t.textContent = titel;
    const p = document.createElement("p");
    p.textContent = text;
    sec.append(t, p);
    body.appendChild(sec);
  });
  infoReturnFocus = document.activeElement;
  infoModal.classList.remove("hidden");
  syncLayers();
  body.scrollTop = 0;
  infoModal.querySelector(".info-close").focus();
}
function closeProductInfo() {
  if (!infoModal || infoModal.classList.contains("hidden")) return;
  infoModal.classList.add("hidden");
  syncLayers();
  if (infoReturnFocus && document.contains(infoReturnFocus)) infoReturnFocus.focus({ preventScroll: true });
  infoReturnFocus = null;
}


/* ══════════════════════════════════════════════════════════════════
   Menge eintippen, „Häufig“-Reihe, Sonnenmodus, Einstellungen im Menü
   (var statt let/const: wird schon während des Ladens aufgerufen)
   ══════════════════════════════════════════════════════════════════ */

/** Ab dieser Stückzahl fragt die App beim Speichern nach („Stimmt das?“) */
var BIG_QTY = 50;
/** Stand der Preisliste (products.json) – bei Preisänderungen mit anpassen */
var PRICE_LIST_DATE = "15.12.2026";

/** Menge im Lieferschein antippen -> Zahl direkt eingeben */
function editQty(id, el) {
    if (!cart[id]) return;
    const input = document.createElement("input");
    input.type = "text";
    input.inputMode = "numeric";
    input.pattern = "[0-9]*";
    input.autocomplete = "off";
    input.className = "qty qty-input";
    input.value = String(cart[id].qty);
    input.setAttribute("aria-label", "Menge eingeben");
    el.replaceWith(input);
    input.focus();
    input.select();
    let done = false;
    const finish = (save) => {
        if (done) return;
        done = true;
        if (save && cart[id]) {
            const n = parseInt(input.value.replace(/\D/g, ""), 10);
            if (Number.isFinite(n) && n !== cart[id].qty) {
                if (n <= 0) {
                    const p = cart[id].product;
                    if (confirm(`${pdfProductTitle({ name: p.name, variant: p.variant })} ${prettySize(p.size)} ganz aus dem Lieferschein nehmen?`.replace(/\s+ganz/, " ganz"))) {
                        chCartQty(id, -cart[id].qty);
                        return;
                    }
                } else {
                    chCartQty(id, Math.min(n, 9999) - cart[id].qty);
                    return;
                }
            }
        }
        renderCart();
    };
    input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); finish(true); }
        else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); finish(false); }
    });
    input.addEventListener("blur", () => finish(true));
}

/* ── „Häufig“: Produkte mit Stern zuerst, dann die meistverkauften ── */
var FAV_MAX = 8;
var favChips = {};

/* Feste Favoriten (Wunsch von Daniele): kommen einmalig dazu, auch auf Geräten mit
   eigenen Sternen. Wer einen davon später mit dem Stern entfernt, bekommt ihn nicht wieder. */
const FAV_DEFAULTS = ["OEL-NATUR-1000", "OEL-ZITRONE-750", "BALS-WEISS-500", "NEKTAR-BERGAMOTTO-3000"];
function ensureFavDefaults() {
    if (storeGet(STORE.favDefaults) === "1") return;
    const f = readFavs();
    const add = FAV_DEFAULTS.filter(id => !f.includes(id));
    // Merker zuerst: so kommt ein entfernter Favorit nie zurück, auch wenn der Speicher voll ist
    if (storeSet(STORE.favDefaults, "1")) storeSet(STORE.favs, JSON.stringify(add.concat(f)));
}

function readFavs() {
    try {
        const v = JSON.parse(storeGet(STORE.favs) || "[]");
        return Array.isArray(v) ? v.filter(x => typeof x === "string") : [];
    } catch { return []; }
}

function isFav(id) { return readFavs().includes(id); }

function toggleFav(id) {
    const f = readFavs();
    const i = f.indexOf(id);
    if (i >= 0) f.splice(i, 1); else f.push(id);
    storeSet(STORE.favs, JSON.stringify(f));
    renderFavs();
    toast(i >= 0 ? "Stern entfernt" : "Oben bei „Häufig“ hinzugefügt");
}

function favLabel(p) {
    if (p.category === "gift") return pdfProductTitle({ name: p.name }).replace(/^Geschenkspackung/, "Packung");
    let main = p.gift ? p.name : (p.variant || p.name.replace(/^Bio[- ]/, ""));
    // „Weiss 500 ml“ allein ist unklar → „Balsamico Weiss 500 ml“
    if (!p.gift && p.variant && p.category === "bals" && !/balsam/i.test(main)) main = "Balsamico " + main;
    return [main, prettySize(p.size)].filter(Boolean).join(" ");
}

function renderFavs(orders) {
    const row = document.getElementById("favRow");
    if (!row || !Object.keys(productsById).length) return;
    ensureFavDefaults();
    const favs = readFavs().filter(id => productsById[id]);
    // Lernt mit: zählt, in wie vielen Lieferscheinen ein Produkt vorkommt (nicht die Stückzahl –
    // eine Großbestellung soll nicht alles verdrängen). Was zuletzt oft verkauft wurde, zählt mehr:
    // ein Lieferschein von heute zählt 1, einer von vor 60 Tagen nur noch halb so viel.
    const count = {};
    const now = Date.now();
    (orders || readOrders()).forEach(o => {
        const age = Math.max(0, (now - (Number(o.ts) || now)) / 86400000);
        const w = Math.pow(0.5, age / 60);
        new Set((o.lines || []).map(l => l && l.id)).forEach(id => {
            const p = id && productsById[id];
            if (p && !p.gift) count[id] = (count[id] || 0) + w;
        });
    });
    const top = Object.keys(count).filter(id => !favs.includes(id)).sort((a, b) => count[b] - count[a]);
    // Handy: höchstens 6, damit die Liste kurz bleibt (Sterne werden immer gezeigt)
    const max = window.matchMedia && matchMedia("(max-width: 899px)").matches ? 6 : FAV_MAX;
    const list = favs.concat(top).slice(0, Math.max(max, favs.length));

    row.textContent = "";
    favChips = {};
    row.classList.toggle("hidden", list.length === 0);
    if (!list.length) return;
    const label = document.createElement("span");
    label.className = "fav-label";
    label.textContent = "Häufig";
    label.title = "Stern setzen: beim Produkt auf „i“ tippen";
    const wrap = document.createElement("div");
    wrap.className = "fav-chips";
    list.forEach(id => {
        const p = productsById[id];
        const star = favs.includes(id);
        const b = document.createElement("button");
        b.type = "button";
        b.className = "fav-chip" + (star ? " is-star" : "");
        if (p.image) {
            const img = document.createElement("img");
            img.src = p.image; img.alt = ""; img.loading = "lazy"; img.decoding = "async";
            img.onerror = () => img.remove();
            b.appendChild(img);
        }
        const t = document.createElement("span");
        t.className = "fav-name";
        t.textContent = (star ? "★ " : "") + favLabel(p);
        const badge = document.createElement("span");
        badge.className = "fav-qty hidden";
        b.append(t, badge);
        b.title = `${pdfProductTitle({ name: p.name, variant: p.category === "gift" ? null : p.variant })} ${prettySize(p.size) || ""} – ${p.gift ? "Geschenk" : euro(p.price)}`.replace(/\s+–/, " –");
        b.onclick = () => {
            const pb = productButtons[id];
            if (pb) pb.btn.onclick(); else addToCart(id);
            b.classList.remove("flash");
            void b.offsetWidth;
            b.classList.add("flash");
        };
        favChips[id] = { b, badge };
        wrap.appendChild(b);
    });
    row.append(label, wrap);
    updateFavBadges();
}

function updateFavBadges() {
    for (const id in favChips) {
        const q = cart[id] ? cart[id].qty : 0;
        favChips[id].badge.textContent = q;
        favChips[id].badge.classList.toggle("hidden", q === 0);
        favChips[id].b.classList.toggle("in-cart", q > 0);
    }
}

/* ── Sonnenmodus: helle Ansicht mit starkem Kontrast (für draußen) ── */
function applyTheme(sun) {
    document.documentElement.classList.toggle("theme-sun", sun);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = sun ? "#f4efe2" : "#1e2219";
    const b = document.getElementById("btnTheme");
    if (b) b.setAttribute("aria-pressed", sun ? "true" : "false");
    const l = document.getElementById("btnThemeLabel");
    if (l) l.textContent = sun ? "Dunkle Ansicht" : "Sonnenmodus (hell)";
}
applyTheme(storeGet(STORE.theme) === "hell");
document.getElementById("btnTheme").onclick = () => {
    const sun = !document.documentElement.classList.contains("theme-sun");
    storeSet(STORE.theme, sun ? "hell" : "dunkel");
    applyTheme(sun);
};

/* ── Schrift größer (A+): für draußen oder ohne Brille ── */
function applyTextSize(big) {
    document.documentElement.classList.toggle("text-big", big);
    const b = document.getElementById("btnTextSize");
    const l = document.getElementById("btnTextSizeLabel");
    if (l) l.textContent = big ? "Schrift normal (A−)" : "Schrift größer (A+)";
}
applyTextSize(storeGet(STORE.textSize) === "gross");
document.getElementById("btnTextSize").onclick = () => {
    const big = !document.documentElement.classList.contains("text-big");
    storeSet(STORE.textSize, big ? "gross" : "normal");
    applyTextSize(big);
};

/* ── Bildschirm bleibt an (am Markt): nur solange die App offen ist ── */
let wakeLock = null;
let wakeBusy = false;
let wakeRefused = false;   // Gerät hat abgelehnt: bis zum nächsten Zurückkehren in die App nicht neu fragen
function wakeWanted() { return storeGet(STORE.wake) === "an"; }
function wakeLabel() {
    const l = document.getElementById("btnWakeLabel");
    if (l) l.textContent = `Bildschirm bleibt an: ${wakeWanted() ? (wakeRefused ? "EIN (gerade nicht möglich)" : "EIN") : "AUS"}`;
}
/** Sperre an den Wunsch angleichen. Gibt false zurück, wenn das Gerät sie gerade ablehnt. */
async function applyWake() {
    wakeLabel();
    if (!("wakeLock" in navigator) || wakeBusy) return true;
    wakeBusy = true;
    const wantAtStart = wakeWanted();
    try {
        if (wakeWanted() && document.visibilityState === "visible" && !wakeLock) {
            let lock = null;
            try { lock = await navigator.wakeLock.request("screen"); }
            catch { wakeRefused = true; wakeLabel(); return false; }   // kein automatisches Wiederholen
            wakeRefused = false;
            if (!wakeWanted() || document.visibilityState !== "visible") {   // inzwischen ausgeschaltet
                try { await lock.release(); } catch {}
                return true;
            }
            wakeLock = lock;
            lock.addEventListener("release", () => { if (wakeLock === lock) wakeLock = null; });
        } else if (!wakeWanted() && wakeLock) {
            const lock = wakeLock;
            wakeLock = null;
            try { await lock.release(); } catch {}
        }
        return true;
    } finally {
        wakeBusy = false;
        wakeLabel();
        // nur wenn während der Arbeit umgeschaltet wurde: noch einmal angleichen (höchstens einmal)
        if (wakeWanted() !== wantAtStart) setTimeout(applyWake, 0);
    }
}
if ("wakeLock" in navigator) {
    document.getElementById("btnWake").hidden = false;
    document.getElementById("btnWake").onclick = async () => {
        storeSet(STORE.wake, wakeWanted() ? "aus" : "an");
        const ok = await applyWake();
        if (!ok && wakeWanted()) {
            storeSet(STORE.wake, "aus");
            wakeRefused = false;
            wakeLabel();
            toast("Auf diesem Gerät gerade nicht möglich", "warn");
            return;
        }
        toast(wakeWanted() ? "Bildschirm bleibt an, solange die App offen ist" : "Bildschirm geht wieder normal aus");
    };
    // nach dem Zurückkehren in die App neu anfordern (das System gibt die Sperre beim Wechseln frei)
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") wakeRefused = false;   // beim Zurückkehren einmal neu versuchen
        applyWake();
    });
    applyWake();
}

/* ── Gerätebuchstabe ändern, Stand der Preisliste ── */
document.getElementById("btnDeviceLetter").onclick = () => {
    const cur = deviceLetter();
    if (cur && !confirm(
        `Dieses Gerät hat den Buchstaben ${cur}.\n\n` +
        "Nur ändern, wenn ein anderes Gerät denselben Buchstaben hat. " +
        "Schon gespeicherte Nummern bleiben, wie sie sind.\n\nÄndern?")) return;
    const l = askDeviceLetter(cur);
    storeSet(STORE.device, l);
    renderDeviceLetter();
    toast(`Gerätebuchstabe: ${l}`);
};
renderDeviceLetter();
renderPay();
document.getElementById("priceDate").textContent = PRICE_LIST_DATE;
