"use strict";
/**
 * Produktliste = dieselbe products.json wie in der App (Preise, Namen).
 * Dazu: Formular-Fragen ("Zitrone 0,25 L (€ 12,00) – Menge") -> Produkt-ID.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const PRODUCTS = JSON.parse(fs.readFileSync(path.join(ROOT, "products.json"), "utf8"));
const BY_ID = new Map(PRODUCTS.map((p) => [p.id, p]));

function norm(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/ß/g, "ss").replace(/ä/g, "a").replace(/ö/g, "o").replace(/ü/g, "u")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[„“"'’‘`´]/g, "")
    .replace(/weiss/g, "weiss")
    .replace(/\s+/g, " ")
    .trim();
}

/** Größe aus Text in ml bzw. g ("0,25 L" -> 250, "750 ml" -> 750, "8kg" -> 8000) */
function sizeOf(text) {
  const t = norm(text);
  let m = t.match(/(\d+(?:[.,]\d+)?)\s*(ml|l|kg)\b/);
  if (!m) return null;
  const n = parseFloat(m[1].replace(",", "."));
  return m[2] === "ml" ? Math.round(n) : Math.round(n * 1000);
}

/** Preis-Teil "(€ 12,00)" entfernen, damit z. B. "12" nicht als Größe gilt */
function stripPrice(label) {
  return String(label || "").replace(/\(?\s*€\s*[\d.,]+\s*\)?/g, " ").replace(/[\d.,]+\s*€/g, " ");
}

function productForLabel(label) {
  const raw = stripPrice(label);
  const t = norm(raw);
  const g = t.match(/geschenk\w*\s+([a-g])\b/) || t.match(/\b([a-g])\s+geschenk/);
  if (g) return BY_ID.get("GIFT-" + g[1].toUpperCase()) || null;
  if (/geschenk\w*\s+gross/.test(t)) return BY_ID.get("GIFT-GROSS");
  const size = sizeOf(raw);
  if (size == null) return null;
  const isBals = /balsam|saba|crema/.test(t);
  const isNektar = /nektar|nettare/.test(t);
  const cands = PRODUCTS.filter((p) => sizeOf(p.size) === size &&
    (isBals ? p.category === "bals" : isNektar ? /nektar/i.test(p.name) : p.category === "oele"));
  let best = null, bestLen = 0;
  for (const p of cands) {
    if (!p.variant) continue;
    const v = norm(p.variant).replace(/\s*&\s*/g, " & ");
    const words = v.split(/[ ()]+/).filter((w) => w.length > 2 && !/jahre|bio/.test(w));
    if (words.length && words.every((w) => t.includes(w)) && v.length > bestLen) { best = p; bestLen = v.length; }
  }
  if (best) return best;
  const plain = cands.find((p) => !p.variant);
  return plain || null;
}

/** Positionen [{id, qty}] -> Lieferschein-Objekt wie in der App */
function buildOrder({ no, ts, customer, items, info }) {
  const lines = [];
  for (const it of items) {
    const p = BY_ID.get(it.id);
    const qty = Math.round(Number(it.qty) || 0);
    if (!p || qty <= 0) continue;
    const prev = lines.find((l) => l.id === p.id);
    if (prev) { prev.qty += qty; continue; }
    lines.push({ id: p.id, name: p.name, variant: p.variant || null, size: p.size || null,
      price: Number(p.price), qty, gift: false, contents: p.contents || undefined });
  }
  const r2 = (n) => Math.round((n + 1e-9) * 100) / 100;
  const subtotal = r2(lines.reduce((s, l) => s + l.price * l.qty, 0));
  return {
    no, ts, customer: { ...customer, info: info || customer.info || "" },
    lines, items: lines.reduce((s, l) => s + l.qty, 0), subtotal,
    discountLines: [], globalDiscount: 0, discountAmount: 0, isOverridden: false, total: subtotal,
  };
}

/** Kurzliste für Claude: ID | Name | Sorte | Größe | Preis */
function catalogText() {
  return PRODUCTS.filter((p) => p.price > 0)
    .map((p) => `${p.id} | ${p.name}${p.variant ? " – " + p.variant : ""} | ${p.size || ""} | ${p.price.toFixed(2)} €`)
    .join("\n");
}

module.exports = { PRODUCTS, BY_ID, productForLabel, buildOrder, catalogText, norm, sizeOf };
