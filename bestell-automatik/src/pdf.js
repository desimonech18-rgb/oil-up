"use strict";
/**
 * Lieferschein-PDF – exakt dasselbe Aussehen wie in der App.
 * Die Zeichen-Funktionen werden direkt aus ../app.js gelesen (nicht kopiert),
 * damit App und PC-Programm immer gleich aussehen.
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..", "..");

function cut(src, startMarker, endMarker) {
  const a = src.indexOf(startMarker);
  if (a < 0) throw new Error(`app.js: "${startMarker}" nicht gefunden`);
  const b = src.indexOf(endMarker, a + startMarker.length);
  if (b < 0) throw new Error(`app.js: Ende von "${startMarker}" nicht gefunden`);
  return src.slice(a, b);
}

let ctx = null;
function load() {
  if (ctx) return ctx;
  const app = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
  const parts = [
    cut(app, "const NOT_INVOICE_LINE", "\n", ) + "\n",
    cut(app, "const SENDER_LINE", "\n") + "\n",
    cut(app, "function prettySize(", "\n/**"),
    cut(app, "function pdfProductTitle(", "\n}") + "\n}\n",
    cut(app, "const PDF_EXTRA", "/** jsPDF-Dokument"),
    cut(app, "function newPdfDoc()", "/** Lieferschein-PDF."),
    cut(app, "function drawLieferschein(", "\nfunction pdfFileName("),
    cut(app, "function round2(", "\nfunction euro("),
    cut(app, "function euro(", "\n}") + "\n}\n",
  ];
  const jspdf = require(path.join(ROOT, "vendor", "jspdf.umd.min.js"));
  let logo = null;
  const logoFile = path.join(ROOT, "img", "logo-baum-dunkel.png");
  if (fs.existsSync(logoFile)) logo = "data:image/png;base64," + fs.readFileSync(logoFile).toString("base64");
  const sandbox = { window: { jspdf }, pdfLogo: logo, console };
  vm.createContext(sandbox);
  vm.runInContext(parts.join("\n") + "\nthis.api = { newPdfDoc, drawLieferschein, euro, round2 };", sandbox);
  ctx = sandbox.api;
  return ctx;
}

/** PDF mit Original + Kopie (2 Zettel pro Lieferschein) als Buffer */
function lieferscheinPDF(order, { withCopy = true } = {}) {
  const { newPdfDoc, drawLieferschein } = load();
  const doc = newPdfDoc();
  drawLieferschein(doc, order, "");
  if (withCopy) { doc.addPage(); drawLieferschein(doc, order, "KOPIE"); }
  return Buffer.from(doc.output("arraybuffer"));
}

module.exports = { lieferscheinPDF, euro: (n) => load().euro(n), round2: (n) => load().round2(n) };
