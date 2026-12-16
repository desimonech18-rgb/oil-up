/* Colline degli Ulivi – Registrierkasse (App)
   Eigene App, getrennt von der Lieferschein-App. Gleiches Aussehen, aber:
   - Belege werden NUR am Kassen-PC erstellt und signiert (RKSV).
   - Kein Bearbeiten/Löschen: Korrektur nur per Storno.
   - Preise und Steuersätze kommen vom Kassen-PC. */
"use strict";

const $ = (id) => document.getElementById(id);
const STORE = {
  token: "kasse.token.v1", ausgabe: "kasse.ausgabe.v1", breite: "kasse.breite.v1",
  training: "kasse.training.v1", theme: "kasse.theme.v1", notfall: "kasse.notfall.v1", notfallNr: "kasse.notfallnr.v1",
};
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { localStorage.setItem(k, v); } catch { /* voll / privat */ } };

let kopf = null;          // Status vom Kassen-PC
let produkte = [];
let produktNachId = {};
const cart = {};          // id -> Menge
const addHistory = [];
let rabatt = 0;           // 0 | 10 | 15
let zahlung = "bar";
let ausgabe = get(STORE.ausgabe) || "papier";
let offenerVorgang = null; // gleiche ID bei Wiederholung -> kein Doppelbeleg
let aktuellerBeleg = null;
let online = false;

/* ── Hilfen ── */
function euroCent(c) {
  const neg = c < 0; const a = Math.abs(c);
  return `${neg ? "−" : ""}${Math.floor(a / 100).toLocaleString("de-AT")},${String(a % 100).padStart(2, "0")} €`;
}
function uuid() {
  const b = new Uint8Array(16); crypto.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
function esc(s) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function prettySize(s) { return s ? String(s).replace(/\*/g, " × ").replace(/(\d)(ml|L)\b/g, "$1 $2") : ""; }
function satzText(s) { return `${String(s).replace(".", ",")} %`; }
function heute() {
  const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function zeitLesbar(z) { return z ? `${z.slice(8, 10)}.${z.slice(5, 7)}.${z.slice(0, 4)} ${z.slice(11, 16)}` : ""; }

function toast(message, type = "ok") {
  const host = $("toastHost");
  const el = document.createElement("div");
  el.className = `toast toast--${type}` + (type !== "ok" ? " toast--tap" : "");
  el.textContent = message;
  const close = () => { el.classList.add("toast--out"); setTimeout(() => el.remove(), 300); };
  if (type !== "ok") el.addEventListener("click", close);
  host.appendChild(el);
  setTimeout(close, type === "ok" ? 2200 : 6000);
}

class Offline extends Error {}
async function api(methode, pfad, body) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 10000);
  let res;
  try {
    res = await fetch(`/api/${pfad}`, {
      method: methode, signal: ctl.signal,
      headers: { "Content-Type": "application/json", ...(get(STORE.token) ? { Authorization: `Bearer ${get(STORE.token)}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch { throw new Offline("Kassen-PC nicht erreichbar"); } finally { clearTimeout(t); }
  if (res.status === 401) { localStorage.removeItem(STORE.token); zeigeBereich("koppeln"); throw new Error("Gerät ist nicht (mehr) gekoppelt"); }
  const daten = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(daten.fehler || `Fehler ${res.status}`);
  return daten;
}

function setzeOnline(ok) {
  online = ok;
  const v = $("verbindung");
  v.textContent = ok ? `Verbunden mit Kassen-PC · Kasse ${kopf ? kopf.kassenId : ""}` : "Kassen-PC NICHT erreichbar – Notfall: Ersatzbeleg möglich";
  v.classList.toggle("is-off", !ok);
}

/* ── Bereiche ── */
function zeigeBereich(name) {
  $("koppeln").classList.toggle("hidden", name !== "koppeln");
  $("inbetrieb").classList.toggle("hidden", name !== "inbetrieb");
  $("kasseMain").classList.toggle("hidden", name !== "kasse");
  $("btnMenu").classList.toggle("hidden", name === "koppeln");
}

async function laden() {
  if (!get(STORE.token)) { zeigeBereich("koppeln"); return; }
  try {
    kopf = await api("GET", "status");
    const p = await api("GET", "produkte");
    produkte = p.produkte;
    setzeOnline(true);
  } catch (e) {
    setzeOnline(false);
    if (!(e instanceof Offline)) { toast(e.message, "error"); return; }
    // Offline beim Start: zuletzt bekannte Produkte für Ersatzbelege
    try { produkte = JSON.parse(get("kasse.produkte.cache") || "[]"); } catch { produkte = []; }
    if (!produkte.length) { zeigeBereich("kasse"); toast("Kassen-PC nicht erreichbar und keine Produktliste gespeichert", "error"); return; }
  }
  set("kasse.produkte.cache", JSON.stringify(produkte));
  produktNachId = Object.fromEntries(produkte.map((p) => [p.id, p]));
  kopfAnzeigen();
  if (kopf && !kopf.gestartet) { zeigeBereich("inbetrieb"); return; }
  zeigeBereich("kasse");
  baueProdukte();
  renderCart();
}

function kopfAnzeigen() {
  $("testHinweis").classList.toggle("hidden", !(kopf && kopf.test));
  $("steuerHinweis").classList.toggle("hidden", !kopf || kopf.steuersaetzeBestaetigt);
  if (kopf) {
    $("kassenInfo").textContent = `Kasse ${kopf.kassenId} · ${kopf.belege} Belege · Umsatzzähler ${kopf.umsatzzaehler} €` +
      (kopf.sicherung && kopf.sicherung.stufe !== "ok" ? ` · Sicherung: ${kopf.sicherung.tage == null ? "noch keine" : `vor ${kopf.sicherung.tage} Tagen`}` : "");
    if (kopf.sicherung && kopf.sicherung.stufe === "pflicht-ueberschritten") toast("DEP-Sicherung ist über 90 Tage alt – bitte USB-Stick anstecken und sichern!", "error");
    if (kopf.ausfallOffen) toast("Signatur war ausgefallen – Sammelbeleg folgt automatisch, sobald sie wieder geht", "warn");
  }
  notfallAnzeigen();
  aufgabenAnzeigen();
}

/* ── Zu erledigen (Erinnerungen vom Kassen-PC) ── */
function aufgabenAnzeigen() {
  const liste = (kopf && kopf.aufgaben) || [];
  const btn = $("aufgabenHinweis");
  btn.classList.toggle("hidden", !liste.length);
  const pflicht = liste.some((a) => a.stufe === "pflicht");
  btn.classList.toggle("is-erinnern", !pflicht);
  btn.textContent = `${pflicht ? "⚠ " : ""}${liste.length} zu erledigen`;
  if (!$("aufgabenModal").classList.contains("hidden")) aufgabenListe();
}
function aufgabenListe() {
  const box = $("aufgabenListe");
  box.innerHTML = "";
  const liste = (kopf && kopf.aufgaben) || [];
  if (!liste.length) { box.innerHTML = '<p class="kasse-aufgaben-leer">Alles erledigt. 👍</p>'; return; }
  for (const a of liste) {
    const el = document.createElement("div");
    el.className = `kasse-aufgabe${a.stufe === "pflicht" ? " is-pflicht" : ""}`;
    el.innerHTML = `<h3>${esc(a.titel)}</h3><p>${esc(a.text)}</p>`;
    const k = document.createElement("div"); k.className = "kasse-aufgabe-knoepfe";
    if (a.beleg) {
      const z = document.createElement("button"); z.type = "button"; z.className = "btn-secondary"; z.textContent = "Beleg zeigen";
      z.onclick = async () => { try { const b = await api("GET", `beleg/${encodeURIComponent(a.beleg)}`); $("aufgabenModal").classList.add("hidden"); zeigeBeleg(b); } catch (e) { toast(e.message, "error"); } };
      k.append(z);
    }
    if (a.id === "sicherung") {
      const s = document.createElement("button"); s.type = "button"; s.className = "btn-secondary"; s.textContent = "Jetzt sichern";
      s.onclick = () => $("btnSicherung").onclick();
      k.append(s);
    }
    if (a.bestaetigbar) {
      const ok = document.createElement("button"); ok.type = "button"; ok.className = "btn-primary"; ok.textContent = "Erledigt ✓";
      ok.onclick = async () => {
        if (!confirm(`„${a.titel}“ wirklich erledigt?`)) return;
        try { const r = await api("POST", `aufgaben/${encodeURIComponent(a.id)}/erledigt`); kopf.aufgaben = r.aufgaben; aufgabenAnzeigen(); aufgabenListe(); toast("Abgehakt"); } catch (e) { toast(e.message, "error"); }
      };
      k.append(ok);
    }
    if (k.children.length) el.append(k);
    box.append(el);
  }
}
$("aufgabenHinweis").onclick = () => { aufgabenListe(); $("aufgabenModal").classList.remove("hidden"); };
$("btnAufgabenZu").onclick = () => $("aufgabenModal").classList.add("hidden");

/* ── Koppeln / Startbeleg ── */
$("btnKoppeln").onclick = async () => {
  try {
    const r = await api("POST", "koppeln", { code: $("kopplungsCode").value.trim(), name: $("geraetName").value.trim() });
    set(STORE.token, r.token);
    toast("Gerät verbunden");
    laden();
  } catch (e) { toast(e.message, "error"); }
};
$("btnStartbeleg").onclick = async () => {
  try {
    const b = await api("POST", "start");
    kopf = await api("GET", "status");
    zeigeBeleg(b);
    zeigeBereich("kasse"); baueProdukte(); renderCart();
  } catch (e) { toast(e.message, "error"); }
};

/* ── Produkte (gleiches Aussehen wie Lieferschein) ── */
let gebaut = false;
const catSections = [...document.querySelectorAll(".cat")];
let activeCat = catSections[0];
const productButtons = {};

function baueProdukte() {
  if (gebaut) return; gebaut = true;
  for (const p of produkte) {
    const box = $(p.category); if (!box) continue;
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "product-btn";
    btn.dataset.search = suchNorm([p.name, p.variant, p.size, p.id].filter(Boolean).join(" "));
    btn.onclick = () => { add(p.id); btn.classList.remove("flash"); void btn.offsetWidth; btn.classList.add("flash"); };
    const thumb = document.createElement("span"); thumb.className = "product-thumb";
    if (p.image) { const img = document.createElement("img"); img.src = p.image; img.alt = ""; img.loading = "lazy"; img.onerror = () => img.remove(); thumb.appendChild(img); }
    const text = document.createElement("span"); text.className = "product-text";
    const main = document.createElement("span"); main.className = "product-name";
    main.textContent = p.category === "gift" ? p.name.replace(/Geschenkspackung/, "Packung") : (p.variant || p.name);
    const sub = document.createElement("span"); sub.className = "product-sub";
    sub.textContent = p.category === "gift" ? (p.variant || "") : (p.variant ? p.name : "");
    text.append(main); if (sub.textContent) text.append(sub);
    const side = document.createElement("span"); side.className = "product-side";
    const price = document.createElement("span"); price.className = "product-price"; price.textContent = euroCent(Math.round(p.price * 100));
    side.append(price);
    if (p.size) { const s = document.createElement("span"); s.className = "product-size"; s.textContent = prettySize(p.size); side.append(s); }
    const badge = document.createElement("span"); badge.className = "product-qty hidden";
    btn.append(thumb, text, side, badge);
    productButtons[p.id] = { btn, badge };
    box.appendChild(btn);
  }
  baueKacheln();
}

function suchNorm(t) {
  return String(t || "").toLowerCase().replace(/ß/g, "ss").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/ae/g, "a").replace(/oe/g, "o").replace(/ue/g, "u");
}

function zeigeKategorie(sec) {
  activeCat = sec;
  const suche = document.body.classList.contains("searching");
  catSections.forEach((s) => { s.classList.toggle("is-active", s === sec); if (s._tile) s._tile.classList.toggle("active", !suche && s === sec); });
}

function baueKacheln() {
  const nav = $("catTabs"); nav.innerHTML = "";
  catSections.forEach((sec) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "cat-tile"; b.dataset.cat = sec.dataset.cat;
    const well = document.createElement("span"); well.className = "cat-tile-img";
    if ("scene" in sec.dataset) well.classList.add("cat-tile-img--scene");
    if ("wide" in sec.dataset) well.classList.add("cat-tile-img--wide");
    const img = document.createElement("img"); img.src = sec.dataset.img; img.alt = ""; well.append(img);
    const l = document.createElement("span"); l.className = "cat-tile-label"; l.textContent = sec.dataset.label;
    const c = document.createElement("span"); c.className = "cat-tile-count hidden";
    b.append(well, l, c);
    b.onclick = () => { $("productSearch").value = ""; zeigeKategorie(sec); filtern(); };
    sec._tile = b; nav.append(b);
  });
  zeigeKategorie(activeCat);
}

function filtern() {
  const terms = suchNorm($("productSearch").value.trim()).split(/\s+/).filter(Boolean);
  let total = 0;
  catSections.forEach((sec) => {
    let n = 0;
    sec.querySelectorAll(".menu button").forEach((b) => { const m = terms.every((t) => b.dataset.search.includes(t)); b.classList.toggle("hidden-by-search", !m); if (m) n++; });
    total += n; sec.classList.toggle("hidden-by-search", terms.length > 0 && n === 0);
  });
  document.body.classList.toggle("searching", terms.length > 0);
  zeigeKategorie(activeCat);
  $("noResults").classList.toggle("hidden", !terms.length || total > 0);
  $("btnClearSearch").classList.toggle("hidden", !terms.length);
}
$("productSearch").addEventListener("input", filtern);
$("btnClearSearch").onclick = () => { $("productSearch").value = ""; filtern(); };

/* ── Warenkorb ── */
function add(id) { cart[id] = (cart[id] || 0) + 1; addHistory.push(id); renderCart(); }
function aendere(id, d) { cart[id] = (cart[id] || 0) + d; if (cart[id] <= 0) delete cart[id]; renderCart(); }
function leeren() { for (const k of Object.keys(cart)) delete cart[k]; addHistory.length = 0; rabatt = 0; $("given-money").value = ""; renderCart(); }

// Gleiche Rechnung wie am Kassen-PC (dort ist sie verbindlich)
function rechne() {
  const jeSatz = {}; let zwischen = 0; let stueck = 0;
  for (const [id, m] of Object.entries(cart)) {
    const p = produktNachId[id]; if (!p) continue;
    const c = Math.round(p.price * 100) * m;
    jeSatz[p.satz] = (jeSatz[p.satz] || 0) + c; zwischen += c; stueck += m;
  }
  let abzug = 0;
  if (rabatt) for (const s of Object.values(jeSatz)) abzug += Math.round(s * rabatt / 100);
  return { zwischen, abzug, summe: zwischen - abzug, stueck };
}

function renderCart() {
  const div = $("divCart"); div.innerHTML = "";
  const ids = Object.keys(cart);
  for (const id of ids) {
    const p = produktNachId[id]; const m = cart[id];
    const row = document.createElement("div"); row.className = "item";
    const left = document.createElement("div"); left.className = "itemLeft";
    const t = document.createElement("div"); t.className = "itemTitle"; t.textContent = p.name;
    const s = document.createElement("div"); s.className = "itemSub"; s.textContent = [p.variant, prettySize(p.size), satzText(p.satz)].filter(Boolean).join(" · ");
    left.append(t, s);
    const right = document.createElement("div"); right.className = "itemRight";
    const ctl = document.createElement("div"); ctl.className = "qtyControls";
    const minus = document.createElement("button"); minus.type = "button"; minus.className = "qtyBtn"; minus.textContent = "−"; minus.setAttribute("aria-label", "Weniger"); minus.onclick = () => aendere(id, -1);
    const q = document.createElement("span"); q.className = "qty"; q.textContent = m;
    const plus = document.createElement("button"); plus.type = "button"; plus.className = "qtyBtn"; plus.textContent = "+"; plus.setAttribute("aria-label", "Mehr"); plus.onclick = () => aendere(id, 1);
    ctl.append(minus, q, plus);
    const pr = document.createElement("div"); pr.className = "price"; pr.textContent = euroCent(Math.round(p.price * 100) * m);
    right.append(ctl, pr); row.append(left, right); div.append(row);
  }
  const r = rechne();
  $("cartCount").textContent = r.stueck; $("cartCount").classList.toggle("is-empty", !r.stueck);
  $("lblTotal").textContent = euroCent(r.summe);
  $("rowRabatt").classList.toggle("hidden", !rabatt || !ids.length);
  $("lblRabattText").textContent = `Rabatt ${rabatt} %`;
  $("lblRabatt").textContent = euroCent(-r.abzug);
  $("btnRabatt10").disabled = $("btnRabatt15").disabled = !ids.length;
  $("btnRabatt10").classList.toggle("toggleOn", rabatt === 10);
  $("btnRabatt15").classList.toggle("toggleOn", rabatt === 15);
  $("btnKassieren").disabled = !ids.length;
  $("btnKassieren").querySelector("span").textContent = ids.length ? `Kassieren ${euroCent(r.summe)}` : "Kassieren";
  $("btnUndoLast").disabled = !ids.length;
  document.querySelectorAll("[data-zahlung]").forEach((b) => b.classList.toggle("toggleOn", b.dataset.zahlung === zahlung));
  document.querySelectorAll("[data-ausgabe]").forEach((b) => b.classList.toggle("toggleOn", b.dataset.ausgabe === ausgabe));
  $("rowBar").classList.toggle("hidden", zahlung !== "bar");
  rueckgeld();
  for (const id in productButtons) { const n = cart[id] || 0; productButtons[id].badge.textContent = n; productButtons[id].badge.classList.toggle("hidden", !n); }
  catSections.forEach((sec) => {
    if (!sec._tile) return;
    const n = Object.entries(cart).filter(([id]) => produktNachId[id] && produktNachId[id].category === sec.dataset.cat).reduce((a, [, m]) => a + m, 0);
    const c = sec._tile.querySelector(".cat-tile-count"); c.textContent = n; c.classList.toggle("hidden", !n);
  });
  $("cartBarCount").textContent = r.stueck; $("cartBarUnit").textContent = r.stueck === 1 ? "Produkt" : "Produkte";
  $("cartBarTotal").textContent = euroCent(r.summe);
  $("cartBar").classList.toggle("hidden", !r.stueck);
  $("trainingBanner").classList.toggle("hidden", get(STORE.training) !== "1");
  // Warenkorb ändert sich -> neuer Vorgang
  offenerVorgang = null;
}

function rueckgeld() {
  const g = Math.round(parseFloat(($("given-money").value || "").replace(/\./g, "").replace(",", ".")) * 100);
  const s = rechne().summe;
  const zeig = zahlung === "bar" && Number.isFinite(g) && g > 0;
  $("changeRow").classList.toggle("hidden", !zeig);
  if (zeig) $("lblChange").textContent = euroCent(g - s);
}
$("given-money").addEventListener("input", rueckgeld);
$("btnRabatt10").onclick = () => { rabatt = rabatt === 10 ? 0 : 10; renderCart(); };
$("btnRabatt15").onclick = () => { rabatt = rabatt === 15 ? 0 : 15; renderCart(); };
document.querySelectorAll("[data-zahlung]").forEach((b) => { b.onclick = () => { zahlung = b.dataset.zahlung; renderCart(); }; });
document.querySelectorAll("[data-ausgabe]").forEach((b) => { b.onclick = () => { ausgabe = b.dataset.ausgabe; const v = offenerVorgang; renderCart(); offenerVorgang = v; }; });
$("btnClearCart").onclick = () => { if (Object.keys(cart).length && confirm("Kassenbeleg leeren?")) leeren(); };
const undo = () => { const id = addHistory.pop(); if (id && cart[id]) aendere(id, -1); };
$("btnUndoLast").onclick = undo; $("cartUndo").onclick = undo;

/* Handy: Kassenbeleg als eigenes Blatt */
const sheetQuery = window.matchMedia("(max-width: 899px), (max-height: 519px)");
$("cartBarGo").onclick = () => { if (sheetQuery.matches) document.body.classList.add("cart-open"); else $("cartPanel").scrollIntoView({ behavior: "smooth" }); };
$("btnCloseCart").onclick = () => document.body.classList.remove("cart-open");

/* ── Kassieren ── */
$("btnKassieren").onclick = async () => {
  const warenkorb = Object.entries(cart).map(([id, menge]) => ({ id, menge }));
  if (!warenkorb.length) return;
  if (!offenerVorgang) offenerVorgang = uuid();
  const body = { vorgang: offenerVorgang, warenkorb, rabattProzent: rabatt || undefined, zahlungsart: zahlung, uebergabe: ausgabe, training: get(STORE.training) === "1" };
  $("btnKassieren").disabled = true;
  try {
    const b = await api("POST", "verkauf", body);
    setzeOnline(true);
    nachVerkauf(b, ausgabe);
  } catch (e) {
    if (e instanceof Offline) {
      setzeOnline(false);
      if (body.training) { toast("Trainingsbeleg nur mit Verbindung zum Kassen-PC", "error"); }
      else if (confirm("Der Kassen-PC ist nicht erreichbar.\n\nNotfall-Ersatzbeleg ausstellen? Er wird später automatisch in der Kasse nacherfasst.")) {
        notfallBeleg(body);
      }
    } else toast(e.message, "error");
  } finally { $("btnKassieren").disabled = !Object.keys(cart).length; }
};

function nachVerkauf(b, art) {
  leeren();
  document.body.classList.remove("cart-open");
  zeigeBeleg(b);
  if (b.wiederholt) toast("Dieser Verkauf war schon verbucht – kein zweiter Beleg", "warn");
  if (art === "papier") drucken(true);
  else if (art === "bildschirm") zeigenGross();
  aktualisiereStatus();
}

/* ── Belegdarstellung (Vorschau, Druck, Großanzeige, Bild zum Senden) ── */
const TYP_TITEL = { standard: "Kassenbeleg", storno: "STORNOBELEG", training: "TRAININGSBELEG – kein Umsatz", start: "Startbeleg", monat: "Monatsbeleg", jahr: "Jahresbeleg", schluss: "Schlussbeleg", sammel: "Sammelbeleg", notfall: "ERSATZBELEG (Notfall)" };

function steuerZeilen(b) {
  const je = {};
  for (const p of b.positionen || []) je[p.satz] = (je[p.satz] || 0) + p.menge * p.einzelpreisCent;
  return Object.entries(je).sort((a, c) => Number(c[0]) - Number(a[0])).map(([s, brutto]) => {
    const ust = Math.round(brutto * Number(s) / (100 + Number(s)));
    return { satz: Number(s), brutto, netto: brutto - ust, ust };
  });
}

function qrBild(text, zelle = 4) {
  const q = qrcode(0, "M"); q.addData(text); q.make();
  return q.createDataURL(zelle, 2);
}

function bonHtml(b) {
  const u = (kopf && kopf.unternehmen) || {};
  const pos = (b.positionen || []).map((p) => {
    const rab = p.einzelpreisCent < 0 && Math.abs(p.menge) === 1;
    const titel = rab ? esc(p.bezeichnung) : `${p.menge} × ${esc(p.bezeichnung)}`;
    const info = `${!rab && Math.abs(p.menge) !== 1 ? `à ${euroCent(p.einzelpreisCent)} · ` : ""}${satzText(p.satz)}`;
    return `<tr><td>${titel}<br><small>${info}</small></td><td class="r">${euroCent(p.menge * p.einzelpreisCent)}</td></tr>`;
  }).join("");
  const st = steuerZeilen(b).map((z) => `<tr><td>${satzText(z.satz)}</td><td class="r">${euroCent(z.netto)}</td><td class="r">${euroCent(z.ust)}</td><td class="r">${euroCent(z.brutto)}</td></tr>`).join("");
  return `<div class="bon">
    <div class="bon-kopf"><strong>${esc(u.name || "Colline degli Ulivi")}</strong><br>di Daniele De Simone${u.anschrift ? `<br>${esc(u.anschrift)}` : ""}${u.uid ? `<br>UID: ${esc(u.uid)}` : ""}</div>
    ${kopf && kopf.test ? '<div class="bon-test">TESTBELEG – NICHT GÜLTIG</div>' : ""}
    <div class="bon-titel">${TYP_TITEL[b.typ] || b.typ}</div>
    <div class="bon-meta">Beleg-Nr. ${esc(b.nr)} · Kasse ${esc(kopf ? kopf.kassenId : "")}<br>${zeitLesbar(b.zeit)}${b.bezug ? `<br>Storno zu Beleg ${esc(b.bezug)}` : ""}${b.fuerMonat ? `<br>für ${esc(b.fuerMonat)}` : ""}</div>
    ${pos ? `<table class="bon-pos">${pos}</table>` : ""}
    <div class="bon-summe"><span>Summe</span><span>${euroCent(b.summeCent)}</span></div>
    ${st ? `<table class="bon-steuer"><tr><th>USt</th><th>Netto</th><th>USt</th><th>Brutto</th></tr>${st}</table>` : ""}
    ${b.zahlungsart ? `<div class="bon-zahlung">Bezahlt: ${b.zahlungsart === "karte" ? "Karte" : "Bar"}</div>` : ""}
    ${b.nachgetragen ? `<div class="bon-hinweis">Nacherfassung von Ersatzbeleg ${esc(b.nachgetragen.notfallNr)}</div>` : ""}
    ${b.ausgefallen ? '<div class="bon-hinweis">Sicherheitseinrichtung ausgefallen</div>' : ""}
    ${b.qr ? `<img class="bon-qr" alt="RKSV-Code" src="${qrBild(b.qr)}">` : '<div class="bon-hinweis">Ersatzbeleg ohne Signatur – wird in der Registrierkasse nacherfasst</div>'}
    <div class="bon-dank">Grazie – Danke für Ihren Einkauf!</div>
  </div>`;
}

function zeigeBeleg(b) {
  aktuellerBeleg = b;
  $("belegVorschau").innerHTML = bonHtml(b);
  $("btnSenden").classList.toggle("hidden", false);
  $("belegModal").classList.remove("hidden");
}
$("btnBelegZu").onclick = $("btnFertig").onclick = () => $("belegModal").classList.add("hidden");

function vermerke(art, erstesMal) {
  if (erstesMal || !aktuellerBeleg || aktuellerBeleg.typ === "notfall") return;
  api("POST", `beleg/${encodeURIComponent(aktuellerBeleg.nr)}/uebergabe`, { art }).catch(() => {});
}

function drucken(erstesMal) {
  if (!aktuellerBeleg) return;
  $("printSheet").innerHTML = bonHtml(aktuellerBeleg);
  document.body.dataset.bon = get(STORE.breite) || "80";
  vermerke("papier", erstesMal && aktuellerBeleg.uebergabe === "papier");
  setTimeout(() => window.print(), 50);
}
$("btnDrucken").onclick = () => drucken(false);

function zeigenGross() {
  if (!aktuellerBeleg) return;
  $("zeigenInhalt").innerHTML = bonHtml(aktuellerBeleg);
  $("zeigenModal").classList.remove("hidden");
  vermerke("bildschirm", aktuellerBeleg.uebergabe === "bildschirm");
}
$("btnZeigen").onclick = zeigenGross;
$("btnZeigenZu").onclick = () => $("zeigenModal").classList.add("hidden");

// Beleg als Bild (PNG) zum Weiterschicken (WhatsApp, Mail …)
async function belegBild(b) {
  const breite = 576; const zeilen = [];
  const u = (kopf && kopf.unternehmen) || {};
  zeilen.push(["b", u.name || "Colline degli Ulivi"], ["", "di Daniele De Simone"]);
  if (u.anschrift) zeilen.push(["", u.anschrift]);
  if (kopf && kopf.test) zeilen.push(["b", "TESTBELEG – NICHT GÜLTIG"]);
  zeilen.push(["b", TYP_TITEL[b.typ] || b.typ], ["", `Beleg-Nr. ${b.nr} · Kasse ${kopf ? kopf.kassenId : ""}`], ["", zeitLesbar(b.zeit)], ["-"]);
  for (const p of b.positionen || []) zeilen.push(["lr", `${p.menge} × ${p.bezeichnung}`, euroCent(p.menge * p.einzelpreisCent)]);
  zeilen.push(["-"], ["lrb", "Summe", euroCent(b.summeCent)]);
  for (const z of steuerZeilen(b)) zeilen.push(["lr", `USt ${satzText(z.satz)} von ${euroCent(z.brutto)}`, euroCent(z.ust)]);
  if (b.zahlungsart) zeilen.push(["", `Bezahlt: ${b.zahlungsart === "karte" ? "Karte" : "Bar"}`]);
  if (b.ausgefallen) zeilen.push(["b", "Sicherheitseinrichtung ausgefallen"]);
  const zh = 30; const qr = b.qr ? 300 : 0;
  const c = document.createElement("canvas"); c.width = breite; c.height = 40 + zeilen.length * zh + qr + 60;
  const g = c.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "#222";
  let y = 40;
  for (const [art, a, r] of zeilen) {
    g.font = `${art.includes("b") ? "bold " : ""}22px sans-serif`;
    if (art === "-") { g.fillRect(20, y - 12, breite - 40, 1); } else if (art.startsWith("lr")) { g.textAlign = "left"; g.fillText(a.slice(0, 38), 20, y); g.textAlign = "right"; g.fillText(r, breite - 20, y); } else { g.textAlign = "center"; g.fillText(a, breite / 2, y); }
    y += zh;
  }
  if (b.qr) {
    const img = new Image(); img.src = qrBild(b.qr, 6);
    await img.decode();
    g.imageSmoothingEnabled = false; g.drawImage(img, (breite - 280) / 2, y, 280, 280); y += qr;
  }
  g.textAlign = "center"; g.font = "20px sans-serif"; g.fillText("Grazie – Danke für Ihren Einkauf!", breite / 2, y + 20);
  return new Promise((res) => c.toBlob(res, "image/png"));
}

$("btnSenden").onclick = async () => {
  if (!aktuellerBeleg) return;
  const blob = await belegBild(aktuellerBeleg);
  const datei = new File([blob], `Beleg-${aktuellerBeleg.nr}.png`, { type: "image/png" });
  try {
    if (navigator.canShare && navigator.canShare({ files: [datei] })) {
      await navigator.share({ files: [datei], title: `Beleg ${aktuellerBeleg.nr}` });
    } else {
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = datei.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      toast("Bild gespeichert (Senden ist nur über sichere Verbindung möglich)", "warn");
    }
    vermerke("geteilt", aktuellerBeleg.uebergabe === "geteilt");
  } catch { /* abgebrochen */ }
};

/* ── Notfall: Ersatzbeleg, wenn der Kassen-PC nicht erreichbar ist ──
   UNSICHER (Steuerberatung, Frage 3): Ablauf bei Ausfall der Verbindung. */
function notfallListe() { try { return JSON.parse(get(STORE.notfall) || "[]"); } catch { return []; } }
function notfallBeleg(body) {
  const n = Number(get(STORE.notfallNr) || "0") + 1; set(STORE.notfallNr, String(n));
  const d = new Date();
  const nr = `E-${heute().replace(/-/g, "")}-${n}`;
  const pos = body.warenkorb.map(({ id, menge }) => { const p = produktNachId[id]; return { bezeichnung: [p.name, p.variant, p.size].filter(Boolean).join(" "), menge, einzelpreisCent: Math.round(p.price * 100), satz: p.satz }; });
  if (body.rabattProzent) {
    const je = {}; for (const p of pos) je[p.satz] = (je[p.satz] || 0) + p.menge * p.einzelpreisCent;
    for (const [s, sum] of Object.entries(je)) pos.push({ bezeichnung: `Rabatt ${body.rabattProzent} %`, menge: 1, einzelpreisCent: -Math.round(sum * body.rabattProzent / 100), satz: Number(s) });
  }
  const zeit = `${heute()}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:00`;
  const b = { nr, typ: "notfall", zeit, positionen: pos, summeCent: pos.reduce((s, p) => s + p.menge * p.einzelpreisCent, 0), zahlungsart: body.zahlungsart };
  const liste = notfallListe(); liste.push({ ...body, notfallNr: nr, notfallZeit: zeit }); set(STORE.notfall, JSON.stringify(liste));
  nachVerkauf(b, body.uebergabe);
  notfallAnzeigen();
}
function notfallAnzeigen() {
  const n = notfallListe().length;
  $("notfallHinweis").classList.toggle("hidden", !n);
  $("notfallHinweis").textContent = `${n} Ersatzbeleg(e) warten auf Nacherfassung`;
}
let nachtragenLaeuft = false;
async function notfallNachtragen() {
  if (nachtragenLaeuft) return; // nie zwei Durchläufe gleichzeitig
  nachtragenLaeuft = true;
  try {
    const liste = notfallListe(); if (!liste.length) return;
    let gebucht = 0;
    for (const e of liste) {
      try {
        await api("POST", "verkauf", e);
        // Nur diesen Eintrag aus der AKTUELLEN Liste entfernen – neue Ersatzbelege bleiben erhalten
        set(STORE.notfall, JSON.stringify(notfallListe().filter((x) => x.vorgang !== e.vorgang)));
        gebucht++;
      } catch (err) {
        if (err instanceof Offline) break;
        toast(`Ersatzbeleg ${e.notfallNr}: ${err.message}`, "error");
      }
    }
    if (gebucht) toast(`${gebucht} Ersatzbeleg(e) in der Kasse nacherfasst`);
  } finally {
    nachtragenLaeuft = false;
    notfallAnzeigen();
  }
}

/* ── Menü: Belege, Storno, Sicherung, Export ── */
function oeffneMenu() { $("sideMenu").classList.add("open"); $("menuOverlay").classList.remove("hidden"); $("sideMenu").setAttribute("aria-hidden", "false"); zeigeListe(); ladeBelege(); }
function schliesseMenu() { $("sideMenu").classList.remove("open"); $("menuOverlay").classList.add("hidden"); $("sideMenu").setAttribute("aria-hidden", "true"); }
$("btnMenu").onclick = () => ($("sideMenu").classList.contains("open") ? schliesseMenu() : oeffneMenu());
$("btnCloseMenu").onclick = $("menuOverlay").onclick = schliesseMenu;
function zeigeListe() { $("menuListView").classList.remove("hidden"); $("menuDetailView").classList.add("hidden"); $("menuTitle").textContent = "Belege"; }
$("btnBackToList").onclick = zeigeListe;
$("belegTag").value = heute();
$("belegTag").onchange = ladeBelege;

async function ladeBelege() {
  const box = $("belegListe"); box.innerHTML = '<p class="order-empty">Lade …</p>';
  try {
    const r = await api("GET", `belege/${$("belegTag").value || heute()}`);
    const verk = r.belege.filter((b) => b.typ === "standard" || b.typ === "storno");
    $("statHeute").textContent = r.belege.length;
    $("statUmsatz").textContent = euroCent(verk.reduce((s, b) => s + b.summeCent, 0));
    $("statLetzte").textContent = kopf && kopf.letzterBeleg ? kopf.letzterBeleg.nr : "–";
    box.innerHTML = r.belege.length ? "" : '<p class="order-empty">Keine Belege an diesem Tag.</p>';
    for (const b of r.belege) {
      const row = document.createElement("button"); row.type = "button"; row.className = "order-row";
      row.innerHTML = `<span class="order-row-no">Nr. ${esc(b.nr)} · ${esc(TYP_TITEL[b.typ] || b.typ)}${b.storniert ? " (storniert)" : ""}</span><span class="order-row-meta">${zeitLesbar(b.zeit).slice(11)}${b.zahlungsart ? ` · ${b.zahlungsart}` : ""}${b.ausgefallen ? " · ohne Signatur" : ""}</span><span class="order-row-total">${euroCent(b.summeCent)}</span>`;
      row.onclick = () => zeigeDetail(b);
      box.append(row);
    }
  } catch (e) { box.innerHTML = `<p class="order-empty">${esc(e.message)}</p>`; }
}

function zeigeDetail(b) {
  $("menuListView").classList.add("hidden"); $("menuDetailView").classList.remove("hidden");
  $("menuTitle").textContent = `Beleg ${b.nr}`;
  const d = $("belegDetail"); d.innerHTML = bonHtml(b);
  const akt = document.createElement("div"); akt.className = "menu-actions";
  const nochmal = document.createElement("button"); nochmal.className = "btn-secondary"; nochmal.textContent = "Beleg anzeigen / drucken / senden";
  nochmal.onclick = () => { schliesseMenu(); zeigeBeleg(b); };
  akt.append(nochmal);
  if (b.typ === "standard" && !b.storniert) {
    const st = document.createElement("button"); st.className = "btn-danger"; st.textContent = "Stornieren";
    st.onclick = async () => {
      if (!confirm(`Beleg ${b.nr} über ${euroCent(b.summeCent)} wirklich stornieren?\n\nEs wird ein Stornobeleg erstellt. Der ursprüngliche Beleg bleibt erhalten.`)) return;
      try { const s = await api("POST", "storno", { nr: b.nr, vorgang: uuid() }); schliesseMenu(); zeigeBeleg(s); aktualisiereStatus(); } catch (e) { toast(e.message, "error"); }
    };
    akt.append(st);
  }
  d.append(akt);
}

$("btnSicherung").onclick = async () => {
  try { const r = await api("POST", "sicherung"); toast(`Gesichert: ${r.belege} Belege`); aktualisiereStatus(); } catch (e) { toast(e.message, "error"); }
};
$("btnExport").onclick = async () => {
  const von = prompt("DEP-Export ab Datum (JJJJ-MM-TT), leer = alles:", "") ?? null; if (von === null) return;
  const bis = prompt("bis Datum (JJJJ-MM-TT), leer = heute:", "") ?? null; if (bis === null) return;
  try {
    const q = new URLSearchParams(); if (von) q.set("von", von); if (bis) q.set("bis", bis);
    const res = await fetch(`/api/export?${q}`, { headers: { Authorization: `Bearer ${get(STORE.token)}` } });
    if (!res.ok) throw new Error("Export fehlgeschlagen");
    const blob = await res.blob();
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `DEP-Export-${kopf ? kopf.kassenId : "Kasse"}-${von || "anfang"}-bis-${bis || heute()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  } catch (e) { toast(e.message, "error"); }
};

/* ── Einstellungen ── */
$("setAusgabe").value = ausgabe;
$("setAusgabe").onchange = (e) => { ausgabe = e.target.value; set(STORE.ausgabe, ausgabe); renderCart(); };
$("setBreite").value = get(STORE.breite) || "80";
$("setBreite").onchange = (e) => set(STORE.breite, e.target.value);
$("setTraining").checked = get(STORE.training) === "1";
$("setTraining").onchange = (e) => { set(STORE.training, e.target.checked ? "1" : "0"); renderCart(); };
function thema(sun) { document.documentElement.classList.toggle("theme-sun", sun); $("btnThemeLabel").textContent = sun ? "Dunkle Ansicht" : "Sonnenmodus (hell)"; }
thema(get(STORE.theme) === "hell");
$("btnTheme").onclick = () => { const s = !document.documentElement.classList.contains("theme-sun"); set(STORE.theme, s ? "hell" : "dunkel"); thema(s); };

/* ── Laufend: Verbindung prüfen, Ersatzbelege nachtragen ── */
async function aktualisiereStatus() {
  if (!get(STORE.token)) return;
  try { kopf = await api("GET", "status"); setzeOnline(true); kopfAnzeigen(); await notfallNachtragen(); } catch (e) { if (e instanceof Offline) setzeOnline(false); }
}
setInterval(aktualisiereStatus, 30000);
window.addEventListener("online", aktualisiereStatus);

if ("serviceWorker" in navigator && window.isSecureContext) navigator.serviceWorker.register("sw.js").catch(() => {});

laden();
