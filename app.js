/**
 * Projectname:            Oil-UP
 * Description:            An Application for writing checks and documenting outgoing products
 * Created:                30.01.2026             
 * Author:                 Breburda Dejan (https://breburda.at)
 */ 

const lblTotal = document.getElementById("lblTotal");
const lblSubTotal = document.getElementById("lblSubTotal");
const lblDiscount = document.getElementById("lblDiscount");
const lblReciptText = document.getElementById("lblReciptText")
const btnOpenCam = document.getElementById("btnOpenCam");
const btnClearCart = document.getElementById("btnClearCart");
const btnClearOverride = document.getElementById('btnClearOverride');
const btnDiscountZ = document.getElementById("btnDiscountZ");
const btnDiscountF = document.getElementById("btnDiscountF");
const btnSavePDF = document.getElementById("btnSavePDF");
const btnPrintPDF = document.getElementById("btnPrintPDF");
const btnWhatsapp = document.getElementById("btnWhatsapp");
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
const camLabel = document.getElementById("camLabel");
const scanHint = document.getElementById("scanHint");
const toastHost = document.getElementById("toastHost");
const journalDate = document.getElementById("journalDate");
const journalCount = document.getElementById("journalCount");
const journalItems = document.getElementById("journalItems");
const journalTotal = document.getElementById("journalTotal");
const journalList = document.getElementById("journalList");
const btnExportJournal = document.getElementById("btnExportJournal");
const btnClearJournal = document.getElementById("btnClearJournal");


const customername = document.getElementById("customername");
const customernumber = document.getElementById("customernumber");
const customeraddress = document.getElementById("customeraddress");
const recipt = document.getElementById("reciptid");
const info = document.getElementById("info");

btnOpenCam.onclick = startCam;

btnClearCart.onclick = () =>{
    cart = {};
    discounts = {};
    global_discount = 0;
    lblReciptText.classList.add("hidden");
    btnClearOverride.classList.add("hidden");
    customername.value = "";
    customernumber.value = "";
    customeraddress.value = "";
    recipt.value = "";
    info.value = "";
    givenInput.value = "";
    changeRow.classList.add('hidden');
    // clear total override
    delete lblTotal.dataset.override;
    // gespeicherten Verkauf verwerfen und neue Rechnungsnummer vergeben
    storeRemove(STORE.sale);
    ensureReceiptNumber();
    renderCart();
}

btnDiscountZ.onclick = () => {
  global_discount = global_discount === 0.1 ? 0 : 0.1;
  renderCart();
};

btnDiscountF.onclick = () => {
  global_discount = global_discount === 0.15 ? 0 : 0.15;
  renderCart();
};

btnWhatsapp.onclick = async () => {
  const text = buildReceiptText();
  lblReciptText.classList.remove("hidden");
  lblReciptText.value = text;
  lblReciptText.select();
  try {
    await navigator.clipboard.writeText(text);
    toast("Text in die Zwischenablage kopiert");
  } catch {
    toast("Kopieren fehlgeschlagen – Text unten markiert", "warn");
  }
  logSale();
};

/**
 * Build a jsPDF document from the current receipt text.
 * Returns the jsPDF instance so callers can choose what to do with it.
 */
function buildPDFDoc() {
  const text = buildReceiptText();
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: "pt", format: "a4" });

  const margin = 48;
  const maxWidth = 595 - margin * 2;
  const lines = doc.splitTextToSize(text, maxWidth);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(12);
  doc.text(lines, margin, 72);

  return doc;
}

function pdfFileName() {
  return `Colline_Rechnung_${new Date().toISOString().slice(0, 10)}.pdf`;
}

/* ── Save PDF (download) ── */
btnSavePDF.onclick = () => {
  const doc = buildPDFDoc();
  const pdfBlob = doc.output("blob");
  const url = URL.createObjectURL(pdfBlob);

  // Use an <a> link with download attribute.
  // On iOS Safari this opens the PDF in-browser where the user can share/save.
  const a = document.createElement("a");
  a.href = url;
  a.download = pdfFileName();
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();

  // Clean up after a short delay
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 500);

  toast("PDF gespeichert");
  logSale();
};

/* ── Print PDF ── */
btnPrintPDF.onclick = () => {
  const doc = buildPDFDoc();
  const url = URL.createObjectURL(doc.output("blob"));

  const iframe = document.createElement("iframe");
  iframe.style.display = "none";
  iframe.src = url;
  document.body.appendChild(iframe);

  iframe.onload = function () {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
    // Iframe und Blob wieder freigeben, sonst sammeln sie sich über den Tag an
    setTimeout(() => {
      if (iframe.parentNode) document.body.removeChild(iframe);
      URL.revokeObjectURL(url);
    }, 60000);
  };

  logSale();
};

btnFreeItem.onclick = () => {
    addToDiscount(lastAddedProduct.id);
}


let productsById = {};
let cart = {};
let discounts = {};
let lastAddedProduct = null;
let global_discount = 0;
let restoring = false;


/* ══════════════════════════════════════════════════════════════════
   Summe bearbeiten & Rückgeld
   Lag früher als eigenes <script> in index.html. Dadurch war
   updateChange() von außen nicht erreichbar und das Rückgeld blieb
   stehen, wenn sich der Warenkorb änderte.
   ══════════════════════════════════════════════════════════════════ */

function formatEuro(value) {
    return value.toLocaleString('de-AT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
}

function getTotalFromInput() {
    const raw = (lblTotal.value || '0').replace(/[€\s]/g, '').replace(',', '.');
    return parseFloat(raw) || 0;
}

function updateChange() {
    const totalValue = getTotalFromInput();
    const given = parseFloat(givenInput.value) || 0;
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
    this.readOnly = false;
    this.classList.add('total-editable--active');
    const raw = (this.value || '').replace(/[€\s]/g, '').replace(',', '.');
    this.value = raw === '0.00' || raw === '0' ? '' : raw;
    this.select();
});

// Verlassen bestätigt den Wert
lblTotal.addEventListener('blur', function () {
    this.readOnly = true;
    this.classList.remove('total-editable--active');
    const raw = parseFloat((this.value || '').replace(',', '.'));
    const calc = parseFloat(this.dataset.calc) || 0;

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
    saveSale();
});

// Enter bestätigt, Escape verwirft
lblTotal.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); this.blur(); }
    if (e.key === 'Escape') {
        delete this.dataset.override;
        this.readOnly = true;
        this.classList.remove('total-editable--active');
        const calc = parseFloat(this.dataset.calc) || 0;
        this.value = formatEuro(calc);
        btnClearOverride.classList.add('hidden');
        updateChange();
        saveSale();
    }
});

btnClearOverride.addEventListener('click', function () {
    delete lblTotal.dataset.override;
    const calc = parseFloat(lblTotal.dataset.calc) || 0;
    lblTotal.value = formatEuro(calc);
    this.classList.add('hidden');
    updateChange();
    saveSale();
});

givenInput.addEventListener('input', updateChange);


/* ══════════════════════════════════════════════════════════════════
   Speicher (localStorage)
   Alles hier ist "best effort": im Privat-Modus oder bei vollem
   Speicher darf nichts davon die App zum Absturz bringen.
   ══════════════════════════════════════════════════════════════════ */

const STORE = {
    sale: "colline.sale.v1",
    log: "colline.log.v1",
    seq: "colline.receiptSeq.v1"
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
function toast(message, type = "ok") {
    if (!toastHost) return;

    const el = document.createElement("div");
    el.className = `toast toast--${type}`;
    el.textContent = message;
    toastHost.appendChild(el);

    setTimeout(() => {
        el.classList.add("toast--out");
        setTimeout(() => el.remove(), 300);
    }, 2200);
}

function buzz(pattern) {
    try {
        if (navigator.vibrate) navigator.vibrate(pattern);
    } catch {}
}


/* ── Laufenden Verkauf sichern / wiederherstellen ── */
function saveSale() {
    if (restoring) return;

    const data = {
        cart: Object.keys(cart).map(id => ({ id, qty: cart[id].qty })),
        discounts: Object.keys(discounts).map(id => ({
            id,
            qty: discounts[id].qty,
            price: discounts[id].price
        })),
        global_discount,
        override: lblTotal.dataset.override ?? null,
        given: givenInput.value,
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
        (data.cart || []).forEach(({ id, qty }) => {
            const product = productsById[id];
            if (product && qty > 0) cart[id] = { product, qty };
        });

        (data.discounts || []).forEach(({ id, qty, price }) => {
            const product = productsById[id];
            if (product && qty > 0) {
                discounts[id] = { product, qty, price: price ?? product.price };
            }
        });

        global_discount = data.global_discount || 0;
        givenInput.value = data.given || "";

        const c = data.customer || {};
        customername.value = c.name || "";
        customernumber.value = c.number || "";
        customeraddress.value = c.address || "";
        recipt.value = c.recipt || "";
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


/* ── Rechnungsnummer ── */
function nextReceiptNumber() {
    const last = parseInt(storeGet(STORE.seq) || "0", 10) || 0;
    return String(last + 1).padStart(8, "0");
}

/** Füllt die Nummer nur, wenn das Feld leer ist – manuelle Eingaben bleiben. */
function ensureReceiptNumber() {
    if (!recipt.value.trim()) recipt.value = nextReceiptNumber();
}

/** Merkt sich die verwendete Nummer, damit die nächste darauf aufbaut. */
function commitReceiptNumber() {
    const n = parseInt(recipt.value, 10);
    if (!isNaN(n)) storeSet(STORE.seq, String(n));
}


/* ══════════════════════════════════════════════════════════════════
   Tagesjournal
   ══════════════════════════════════════════════════════════════════ */

function readLog() {
    const raw = storeGet(STORE.log);
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function writeLog(entries) {
    storeSet(STORE.log, JSON.stringify(entries));
}

function dayKey(ts) {
    const d = new Date(ts);
    const pad = x => String(x).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Schreibt den aktuellen Verkauf ins Journal.
 * Gleiche Rechnungsnummer am selben Tag überschreibt den Eintrag,
 * damit "PDF speichern" + "PDF drucken" + WhatsApp nicht dreifach zählen.
 */
function logSale() {
    if (Object.keys(cart).length === 0) return;

    const now = Date.now();
    const no = recipt.value.trim() || "—";
    const entry = {
        no,
        ts: now,
        day: dayKey(now),
        items: cartItemCount(),
        total: getEffectiveTotal(),
        customer: customername.value.trim(),
        lines: Object.keys(cart).map(id => ({
            id,
            qty: cart[id].qty,
            price: Number(cart[id].product.price)
        }))
    };

    const log = readLog();
    const idx = log.findIndex(e => e.no === entry.no && e.day === entry.day);
    if (idx >= 0) log[idx] = entry;
    else log.push(entry);

    writeLog(log);
    commitReceiptNumber();
    renderJournal();
}

function renderJournal() {
    const today = dayKey(Date.now());
    const log = readLog();
    const todays = log.filter(e => e.day === today);

    const sales = todays.length;
    const items = todays.reduce((sum, e) => sum + (e.items || 0), 0);
    const revenue = todays.reduce((sum, e) => sum + (Number(e.total) || 0), 0);

    journalDate.textContent = new Date().toLocaleDateString("de-AT", {
        day: "2-digit", month: "2-digit", year: "numeric"
    });
    journalCount.textContent = sales;
    journalItems.textContent = items;
    journalTotal.textContent = euro(revenue);

    journalList.innerHTML = "";

    if (todays.length === 0) {
        const empty = document.createElement("p");
        empty.className = "journal-empty";
        empty.textContent = "Heute noch keine Verkäufe erfasst.";
        journalList.appendChild(empty);
    } else {
        // Neueste zuerst
        [...todays].sort((a, b) => b.ts - a.ts).forEach(e => {
            const row = document.createElement("div");
            row.className = "journal-entry";

            const main = document.createElement("div");
            main.className = "journal-entry-main";

            const no = document.createElement("div");
            no.className = "journal-entry-no";
            no.textContent = `Nr. ${e.no}`;

            const meta = document.createElement("div");
            meta.className = "journal-entry-meta";
            const time = new Date(e.ts).toLocaleTimeString("de-AT", {
                hour: "2-digit", minute: "2-digit"
            });
            meta.textContent = [time, `${e.items} Produkte`, e.customer]
                .filter(Boolean).join(" · ");

            main.appendChild(no);
            main.appendChild(meta);

            const total = document.createElement("div");
            total.className = "journal-entry-total";
            total.textContent = euro(Number(e.total) || 0);

            row.appendChild(main);
            row.appendChild(total);
            journalList.appendChild(row);
        });
    }

    const hasAny = log.length > 0;
    btnExportJournal.disabled = !hasAny;
    btnClearJournal.disabled = !hasAny;
}

function csvCell(value) {
    const s = String(value ?? "");
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function exportJournalCSV() {
    const log = readLog();
    if (log.length === 0) return;

    // Semikolon-getrennt: so öffnet Excel auf deutschen Systemen sauber
    const rows = [["Datum", "Zeit", "Rechnungsnummer", "Kunde", "Produkte", "Summe"]];

    [...log].sort((a, b) => a.ts - b.ts).forEach(e => {
        const d = new Date(e.ts);
        rows.push([
            d.toLocaleDateString("de-AT"),
            d.toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit" }),
            e.no,
            e.customer || "",
            e.items,
            // Komma als Dezimaltrenner, passend zur deutschen Excel-Variante
            (Number(e.total) || 0).toFixed(2).replace(".", ",")
        ]);
    });

    const csv = rows.map(r => r.map(csvCell).join(";")).join("\r\n");
    // BOM, damit Excel die Umlaute richtig liest
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = `Colline_Journal_${new Date().toISOString().slice(0, 10)}.csv`;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();

    setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }, 500);

    toast("Journal exportiert");
}

btnExportJournal.onclick = exportJournalCSV;

btnClearJournal.onclick = () => {
    const log = readLog();
    if (log.length === 0) return;
    if (!confirm(`${log.length} Journaleinträge endgültig löschen?`)) return;
    storeRemove(STORE.log);
    renderJournal();
    toast("Journal geleert", "warn");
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

    result.forEach(product => {
        productsById[product.id] = product;
        listProductsByCategory(product);
    });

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


function euro(n) {
  return n.toFixed(2).replace(".", ",") + " €";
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

    discounts[productId].qty += changeValue;
    
    if(cart[productId]){
        if(cart[productId].qty < discounts[productId].qty) cart[productId].qty = discounts[productId].qty;
    }
    
    if (discounts[productId].qty === 0) delete discounts[productId];

    renderCart();
}


function addToCart(productId, qty = 1) {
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

    if (!discounts[productId]) {
        discounts[productId] = {
            product: product,
            qty: 0,
            price: product.price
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


function discountAmount(){
    let discount = subtotal() *global_discount;

    for(const id in discounts){
        const {product,qty,price} = discounts[id];
        discount += price*qty * (1-global_discount);
    }

    return Math.round(discount * 100)/100;
}

function total(){
    return Math.round((subtotal() - discountAmount()) * 100) / 100;
}

function getEffectiveTotal() {
  const override = parseFloat(lblTotal.dataset.override);
  return isNaN(override) ? total() : override;
}

function buildReceiptText() {
    let lines = [];
    lines.push("Colline degli Ulivi")
    lines.push("Lieferschein");
    lines.push(`Datum: ${nowStamp()}`);

    if(customername.value) lines.push(`Name: ${customername.value}`);
    if(customernumber.value) lines.push(`Nummer: ${customernumber.value}`);
    if(customeraddress.value) lines.push(`Adresse: ${customeraddress.value}`);
    if(recipt.value) lines.push(`Rechnungsnummer: ${recipt.value}`);
    if(info.value) lines.push(`Informationen: \n"${info.value}"`);


    lines.push("");
    lines.push("EINKAUF:")
    for (const id in cart) {
        const { product, qty } = cart[id];
        const title = product.name;
        const sub = [product.variant, product.size].filter(Boolean).join(" · ");
        const price = Number(product.price) * qty;
        const line = `${qty}× (${euro(product.price)})${title}${sub ? " · " + sub : ""} … ${euro(price)}`;
        lines.push(line);
    }
    lines.push("----------------------------------------------------------------");
    lines.push(`PRODUKTE GESAMT: ${cartItemCount()}`);
    lines.push(`ZWISCHENSUMME: ${euro(subtotal())}`);
    lines.push("");
    if (discountAmount() > 0) {
        lines.push("ABZÜGE:");
        for (const id in discounts) {
            const { product, qty, price } = discounts[id];
            const title = product.name;
            const sub = [product.variant, product.size].filter(Boolean).join(" · ");
            const discount = Number(product.price) * qty * (-1);
            const line = `${qty}× (${euro(product.price)})${title}${sub ? " · " + sub : ""} … ${euro(discount)}`;
            lines.push(line);
        }   
            lines.push("");
            lines.push(`Abzug: -${euro(discountAmount())}`);
    }
    const effectiveTotal = getEffectiveTotal();
    lines.push(`SUMME: ${euro(effectiveTotal)}`);
    const given = parseFloat(givenInput.value) || 0;
    if (given != 0) {
        lines.push("----------------------------------------------------------------");
        lines.push("Bargeld gegeben: "+euro(given));
        lines.push("");
        lines.push("RÜCKGELD: "+euro(Number(given - effectiveTotal)));
    }
    return lines.join("\n");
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
    lblItemCount.textContent = count;
}

function renderCart(){
    divCart.innerHTML = "";
    divDiscounts.innerHTML = "";
    renderCartCount();
    // renderCart() läuft nach jeder Änderung – guter Ort zum Sichern
    saveSale();

    if (Object.keys(cart).length === 0) {
        divCart.innerHTML = "<p style='color:#666;margin:0'></p>";
        lblSubTotal.textContent = euro(0);
        lblDiscount.textContent = euro(0);
        // reset total input
        delete lblTotal.dataset.override;
        lblTotal.dataset.calc = 0;
        lblTotal.value = euro(0);
        lblTotal.readOnly = true;
        lblTotal.classList.remove('total-editable--active');
        btnSavePDF.disabled = true;
        btnPrintPDF.disabled = true;
        btnWhatsapp.disabled = true;
        btnDiscountZ.disabled = true;
        btnDiscountF.disabled = true;
        btnFreeItem.disabled = true;
        btnDiscountZ.classList.remove("toggleOn");
        btnDiscountF.classList.remove("toggleOn");
        updateChange();
        return;
    }

    for (const id in cart) {
        const { product, qty, discountRate } = cart[id];
        const row = document.createElement("div");
        row.className = "item";

        const left = document.createElement("div");
        const title = document.createElement("div");
        title.className = "itemTitle";
        title.textContent = product.name;
        const variant = document.createElement("div");
        variant.className = "itemSub";
        variant.textContent = [product.variant, product.size].filter(Boolean).join(" · ");
        left.appendChild(title);
        if (variant.textContent) left.appendChild(variant);

        const right = document.createElement("div");
        right.style.display = "flex";
        right.style.gap = "10px";
        right.style.alignItems = "center";

        const controls = document.createElement("div");
        controls.className = "qtyControls";

        const minus = document.createElement("button");
        minus.className = "qtyBtn";
        minus.textContent = "+";
        minus.onclick = () => chCartQty(id, 1);

        const qtyEl = document.createElement("div");
        qtyEl.className = "qty";
        qtyEl.textContent = String(qty);

        const plus = document.createElement("button");
        plus.className = "qtyBtn";
        plus.textContent = "-";
        plus.onclick = () => chCartQty(id, -1);

        controls.appendChild(plus);
        controls.appendChild(qtyEl);
        controls.appendChild(minus);

        const priceEl = document.createElement("div");
        priceEl.className = "price";
        const price = Number(product.price) * qty * (1 - global_discount);
        priceEl.textContent = euro(price);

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
        title.textContent = product.name;
        const variant = document.createElement("div");
        variant.className = "itemSub";
        variant.textContent = [product.variant, product.size].filter(Boolean).join(" · ");
        left.appendChild(title);
        if (variant.textContent) left.appendChild(variant);

        const right = document.createElement("div");
        right.style.display = "flex";
        right.style.gap = "10px";
        right.style.alignItems = "center";

        const controls = document.createElement("div");
        controls.className = "qtyControls";

        const minus = document.createElement("button");
        minus.className = "qtyBtn";
        minus.textContent = "+";
        minus.onclick = () => chDiscountQty(id, 1);

        const qtyEl = document.createElement("div");
        qtyEl.className = "qty";
        qtyEl.textContent = String(qty);

        const plus = document.createElement("button");
        plus.className = "qtyBtn";
        plus.textContent = "-";
        plus.onclick = () => chDiscountQty(id, -1);

        controls.appendChild(plus);
        controls.appendChild(qtyEl);
        controls.appendChild(minus);

        const priceEl = document.createElement("div");
        priceEl.className = "price";
        priceEl.textContent = euro(price*qty* (1-global_discount));

        right.appendChild(controls);
        right.appendChild(priceEl);

        row.appendChild(left);
        row.appendChild(right);
        divDiscounts.appendChild(row);
    }
    lblDiscount.textContent = euro(discountAmount());

    // Update total input — keep override if set, otherwise use calculated
    const calcTotal = total();
    lblTotal.dataset.calc = calcTotal;
    const override = parseFloat(lblTotal.dataset.override);
    const displayTotal = isNaN(override) ? calcTotal : override;
    lblTotal.value = euro(displayTotal);

    // Summe hat sich geändert -> Rückgeld muss neu gerechnet werden
    updateChange();

    lblReciptText.value = buildReceiptText();

    btnSavePDF.disabled = false;
    btnPrintPDF.disabled = false;
    btnWhatsapp.disabled = false;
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
    
    lblReciptText.value = buildReceiptText();
}

let html5QrcodeScanner;
let scannerActive = false;
// Verhindert, dass ein stillstehender Code 10x pro Sekunde gezählt wird
const scanCooldown = {};
const SCAN_COOLDOWN_MS = 1500;

function onScanSuccess(decodedText) {
  const id = String(decodedText).replace("COLLINE:", "").trim();
  if (!id) return;

  const now = Date.now();
  if (scanCooldown[id] && now - scanCooldown[id] < SCAN_COOLDOWN_MS) return;
  scanCooldown[id] = now;

  const product = productsById[id];
  if (!product) {
    toast(`Unbekannter Code: ${id}`, "warn");
    buzz([60, 50, 60]);
    return;
  }

  addToCart(id);
  const label = [product.name, product.variant, product.size].filter(Boolean).join(" · ");
  toast(`${label} hinzugefügt`);
  buzz(40);
}

function onScanFailure(error) {
  // Läuft pro Frame ohne erkannten Code – bewusst still.
}

function setCamButton(active) {
  if (camLabel) camLabel.textContent = active ? "Kamera stoppen" : "Kamera starten";
  btnOpenCam.classList.toggle("btn-danger", active);
  btnOpenCam.classList.toggle("btn-primary", !active);
  if (scanHint) scanHint.classList.toggle("hidden", !active);
}

function startCam() {
  // Zweiter Klick stoppt den Scanner wieder
  if (scannerActive) {
    stopCam();
    return;
  }

  try {
    html5QrcodeScanner = new Html5QrcodeScanner(
      "reader",
      { fps: 10, qrbox: { width: 250, height: 250 } },
      false
    );
    // Kein clear() im Erfolgsfall: der Scanner bleibt für den nächsten Code offen
    html5QrcodeScanner.render(onScanSuccess, onScanFailure);
    scannerActive = true;
    setCamButton(true);
  } catch (err) {
    console.error(err);
    toast("Kamera konnte nicht gestartet werden", "error");
  }
}

function stopCam() {
  if (html5QrcodeScanner) {
    try { html5QrcodeScanner.clear(); } catch (err) { console.warn(err); }
  }
  scannerActive = false;
  setCamButton(false);
}

function listProductsByCategory(product) {
  let label = `(${euro(product.price)})`;
  if (product.size) label += " " + product.size;
  label += " " + product.name;
  if (product.variant) label += " " + product.variant;

  // Durchsuchbarer Text: Name, Variante, Größe und Artikelnummer
  const haystack = [product.name, product.variant, product.size, product.id]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  const btn = document.createElement("button");
  btn.textContent = label;
  btn.dataset.search = haystack;
  btn.onclick = () => addToCart(product.id);

  document.getElementById(product.category).appendChild(btn);
}


/* ── Produktsuche ── */
function filterProducts() {
  const query = productSearch.value.trim().toLowerCase();
  const terms = query.split(/\s+/).filter(Boolean);
  let visibleTotal = 0;

  document.querySelectorAll(".products-panel details").forEach((detail) => {
    const buttons = detail.querySelectorAll(".menu button");
    let visibleInCategory = 0;

    buttons.forEach((btn) => {
      // Jedes Suchwort muss vorkommen ("zitrone 250" findet Zitronenöl 250 ml)
      const matches = terms.every((t) => btn.dataset.search.includes(t));
      btn.classList.toggle("hidden-by-search", !matches);
      if (matches) visibleInCategory++;
    });

    visibleTotal += visibleInCategory;

    if (terms.length === 0) {
      // Suche leer: alles wieder anzeigen und zuklappen
      detail.classList.remove("hidden-by-search");
      detail.open = false;
    } else {
      // Kategorien ohne Treffer ausblenden, Treffer automatisch aufklappen
      detail.classList.toggle("hidden-by-search", visibleInCategory === 0);
      detail.open = visibleInCategory > 0;
    }
  });

  if (terms.length === 0) {
    searchCount.classList.add("hidden");
    noResults.classList.add("hidden");
    btnClearSearch.classList.add("hidden");
  } else {
    searchCount.textContent =
      visibleTotal === 1 ? "1 Treffer" : `${visibleTotal} Treffer`;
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

productSearch.addEventListener("input", filterProducts);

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
  .forEach(el => el.addEventListener("input", saveSale));


/* ── Start ── */
getProducts()
  .then(() => {
    const restored = restoreSale();
    ensureReceiptNumber();
    renderCart();
    renderJournal();

    if (restored) {
      toast(`Warenkorb wiederhergestellt (${cartItemCount()} Produkte)`);
    }
  })
  .catch(err => {
    console.error(err);
    // Beides: kurzer Toast und eine Meldung, die stehen bleibt
    toast("Produkte konnten nicht geladen werden", "error");
    showProductError(err.message || "Produkte konnten nicht geladen werden.");
    // Journal und Rechnungsnummer funktionieren auch ohne Katalog
    ensureReceiptNumber();
    renderJournal();
  });
