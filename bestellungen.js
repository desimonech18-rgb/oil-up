/* ── Bestellungen 2027: Vorbestellungen aus der Colline-App in den Lieferschein holen
   und Touren (Transporter-Fahrten) als Sammel-Lieferschein drucken.
   Verbindung: im Office auf „Lieferschein-App öffnen und verbinden“ tippen (oder den Link einfügen)
   und den Zugangscode eingeben. Gespeichert wird nur die Verbindung auf diesem Gerät – nie der Code. ── */
(function () {
  "use strict";
  const KEY = "colline.bestell.v1";
  const API_RE = /^https:\/\/script\.google\.com\/macros\/s\/([A-Za-z0-9_-]+)\/exec\?k=([a-f0-9]{32,})$/;
  // Fingerabdruck der Office-Adresse: ein fremder Link kann so nie nach dem Zugangscode fragen
  const OFFICE_ID = "7350cddf3713dc3bdd8d871fcf2c1808b88d06bd94ab8bc8d5851dd19ce7620d";
  async function istOffice(id) {
    try {
      const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(id));
      return Array.from(new Uint8Array(h), b => b.toString(16).padStart(2, "0")).join("") === OFFICE_ID;
    } catch { return false; }
  }

  // Produkt im Bestellformular (Name | Größe) → Produkt im Lieferschein
  const ZUORDNUNG = {
    "Bio-Orangen|ca. 8 kg": "FRUIT-BIO-ORANGEN-8KG",
    "Bio-Clementinen|ca. 8 kg": "FRUIT-BIO-CLEMENTINEN-8KG",
    "Bio-Zitronen|ca. 8 kg": "FRUIT-BIO-ZITRONEN-8KG",
    "Bio-Bergamotte|ca. 3 kg": "FRUIT-BIO-BERGAMOTTE-3KG",
    "Olivenöl Extravergine|5 L": "OEL-NATUR-5000",
    "Olivenöl Extravergine|1 L": "OEL-NATUR-1000",
    "Olivenöl Extravergine „Novello“|0,5 L": "OEL-NOVELLO-500",
    "Le vie dell’olio|0,75 L": "OEL-VIEDELLOLIO-750",
    "Bergamotto-Nektar|0,75 L": "NEKTAR-BERGAMOTTO-750",
    "Bergamotto-Nektar|3 L": "NEKTAR-BERGAMOTTO-3000",
    "mit Zitrone|0,75 L": "OEL-ZITRONE-750",
    "mit Mandarine|0,25 L": "OEL-MANDARINE-250",
    "mit Bergamotte|0,25 L": "OEL-BERGAMOTTE-250",
    "mit Chili|0,25 L": "OEL-CHILI-250",
    "mit Knoblauch & Chili|0,25 L": "OEL-KNOBLAUCH-CHILI-250",
    "mit Basilikum|0,25 L": "OEL-BASILIKUM-250",
    "mit Oregano|0,25 L": "OEL-OREGANO-250",
    "mit Rosmarin|0,25 L": "OEL-ROSMARIN-250",
    "mit Safran|0,25 L": "OEL-SAFRAN-250",
    "mit Schwarzem Trüffel|0,25 L": "OEL-SCHWARZER-TRUEFFEL-250",
    "mit Weißem Trüffel|0,25 L": "OEL-WEISSER-TRUEFFEL-250",
    "Balsamico Silber (6 Jahre alt)|0,25 L": "BALS-SILVER6-250",
    "Balsamico Gold (10 Jahre alt)|0,25 L": "BALS-GOLD10-250",
    "Balsamico weiß|0,25 L": "BALS-WEISS-250",
    "Balsamico weiß|0,5 L": "BALS-WEISS-500",
    "Bal Cream (Balsamico-Creme)|0,25 L": "BALS-CREMA-250",
    "Most (Saba)|0,25 L": "BALS-SABA-250",
    "Packung A – 5 Sorten Bio-Olivenöl|je 0,10 L": "GIFT-A",
    "Packung B – 5 Sorten Bio-Olivenöl|je 0,10 L": "GIFT-B",
    "Packung E – 3 Sorten|je 0,10 L": "GIFT-E",
    "Packung F – 2 Sorten|je 0,10 L": "GIFT-F"
  };
  const norm = s => String(s || "").replace(/[’']/g, "’").replace(/\s+/g, " ").trim();
  function produktId(p, g) {
    const k = norm(p) + "|" + norm(g);
    if (ZUORDNUNG[k]) return ZUORDNUNG[k];
    const kl = k.toLowerCase();
    for (const key in ZUORDNUNG) if (key.toLowerCase() === kl) return ZUORDNUNG[key];
    return null;
  }

  /* ---------- Verbindung ---------- */
  function lesen() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; } }
  function schreiben(v) { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch {} }

  async function api(a, extra) {
    const v = lesen();
    if (!v) throw new Error("NICHT_VERBUNDEN");
    const res = await fetch(v.url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(Object.assign({ k: v.k, t: v.t, a }, extra || {})),
      credentials: "omit",
      redirect: "follow"
    });
    const d = await res.json();
    if (!d.ok) {
      if (/ABGEMELDET|Kein Zugang/.test(d.fehler || "")) { schreiben(null); throw new Error("NICHT_VERBUNDEN"); }
      throw new Error(d.fehler || "Fehler");
    }
    return d;
  }

  /** Fenster für Link und Zugangscode (beim Eintippen verdeckt). Ergibt true, wenn verbunden.
      Kommt der Link schon aus dem Office mit, wird nur nach dem Code gefragt. */
  function verbinden(vorgabe) {
    return new Promise(fertig => {
      let ok = false;
      const { body, close } = payWindow("Mit dem Office verbinden", () => fertig(ok));
      const feld = (id, text, type, hinweis) => {
        const f = document.createElement("div"); f.className = "field pay-field";
        const l = document.createElement("label"); l.htmlFor = id; l.textContent = text;
        const i = document.createElement("input");
        i.id = id; i.type = type; i.autocomplete = "off"; i.autocapitalize = "none"; i.spellcheck = false; i.placeholder = hinweis;
        f.append(l, i); body.append(f);
        return i;
      };
      const link = feld("bestell-link", "Link vom Office", "text", "im Office: Mehr, Lieferscheine, Link kopieren");
      const pin = feld("bestell-pin", "Zugangscode vom Office", "password", "");
      if (vorgabe) { link.value = vorgabe; link.parentNode.style.display = "none"; }
      const err = document.createElement("p");
      err.className = "pay-error"; err.setAttribute("role", "alert");
      const knopf = document.createElement("button");
      knopf.type = "button"; knopf.className = "btn-primary pay-wide"; knopf.textContent = "Verbinden";
      knopf.onclick = async () => {
        if (knopf.disabled) return;
        const m = link.value.trim().match(API_RE);
        err.textContent = !m ? "Das ist nicht der Link vom Office. Im Office unter „Mehr“, „Lieferscheine“ kopieren."
          : !pin.value ? "Bitte den Zugangscode eingeben." : "";
        if (err.textContent) return;
        knopf.disabled = true; knopf.textContent = "Wird verbunden …";
        if (!(await istOffice(m[1]))) {
          knopf.disabled = false; knopf.textContent = "Verbinden";
          err.textContent = "Dieser Link gehört nicht zu unserem Office. Es wurde nichts geschickt.";
          return;
        }
        const url = "https://script.google.com/macros/s/" + m[1] + "/exec";
        let d = null;
        try {
          const res = await fetch(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify({ k: m[2], a: "anmelden", pw: pin.value }), credentials: "omit", redirect: "follow" });
          d = await res.json();
        } catch {}
        if (!body.isConnected) return;   // inzwischen geschlossen
        knopf.disabled = false; knopf.textContent = "Verbinden";
        if (!d || !d.ok) {
          err.textContent = d ? d.fehler || "Anmeldung nicht möglich" : "Keine Verbindung – bitte Internet prüfen.";
          if (d) pin.select();
          return;
        }
        schreiben({ url, k: m[2], t: d.t });
        ok = true;
        close();
        toast("Mit dem Office verbunden");
        zeigeStatus();
      };
      [link, pin].forEach(i => { i.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); knopf.click(); } }; });
      body.append(err, knopf);
      (vorgabe ? pin : link).focus();
    });
  }

  async function mitVerbindung(fn) {
    if (!lesen() && !(await verbinden())) return;
    try { await fn(); }
    catch (e) {
      if (e.message === "NICHT_VERBUNDEN") { toast("Bitte neu verbinden", "warn"); if (await verbinden()) { try { await fn(); } catch (e2) { toast(e2.message, "error"); } } }
      else if (e instanceof TypeError) toast("Keine Verbindung – bitte Internet prüfen", "error");
      else toast(e.message, "error");
    }
  }

  /* ---------- Auswahl-Fenster ---------- */
  function fenster(titel) {
    const hg = document.createElement("div");
    hg.style.cssText = "position:fixed;inset:0;z-index:9000;background:rgba(10,14,8,.72);display:flex;align-items:flex-end;justify-content:center;";
    const box = document.createElement("div");
    box.style.cssText = "background:var(--card,#2d3725);color:var(--text,#f1e9d6);width:100%;max-width:560px;max-height:86vh;overflow:auto;" +
      "border-radius:18px 18px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom));box-shadow:0 -10px 30px rgba(0,0,0,.4);";
    const kopf = document.createElement("div");
    kopf.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;";
    const h = document.createElement("strong"); h.textContent = titel; h.style.fontSize = "1.15rem";
    const zu = document.createElement("button"); zu.type = "button"; zu.className = "btn-secondary"; zu.textContent = "Schließen";
    zu.style.cssText = "padding:8px 14px;border-radius:10px;";
    const weg = () => { hg.remove(); extraWindowClose = null; syncLayers(); };
    zu.onclick = weg;
    hg.onclick = e => { if (e.target === hg) weg(); };
    kopf.append(h, zu); box.append(kopf); hg.append(box); document.body.append(hg);
    extraWindowClose = weg; syncLayers();
    return { weg, box };
  }
  function zeile(haupt, neben, onClick, extra) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "btn-secondary";
    b.style.cssText = "display:block;width:100%;text-align:left;margin:6px 0;padding:10px 12px;border-radius:12px;line-height:1.35;";
    const s = document.createElement("strong"); s.textContent = haupt;
    const n = document.createElement("div"); n.textContent = neben; n.style.cssText = "font-size:.88em;opacity:.8;margin-top:2px;";
    b.append(s, n);
    if (extra) { const x = document.createElement("div"); x.textContent = extra; x.style.cssText = "font-size:.85em;color:var(--gold,#d6b16a);margin-top:2px;"; b.append(x); }
    b.onclick = onClick;
    return b;
  }
  const postenText = l => l.map(x => x.menge + "× " + x.p + (x.g ? " " + x.g : "")).join(" · ");

  /* ---------- Warenkorb füllen ---------- */
  // Bestellung, die gerade im Lieferschein ist. Am Gerät gemerkt: das Handy lädt die Seite
  // manchmal neu, danach soll „als abgeholt markieren“ trotzdem noch gefragt werden.
  const NR_KEY = "colline.bestell.offen.v1";
  let offeneNr = null;
  try { offeneNr = localStorage.getItem(NR_KEY) || null; } catch {}
  function merkeNr(nr) { offeneNr = nr; try { if (nr) localStorage.setItem(NR_KEY, nr); else localStorage.removeItem(NR_KEY); } catch {} }

  function inWarenkorb(o, adr) {
    resetSale();
    const fehlt = [];
    o.posten.forEach(x => {
      const id = produktId(x.p, x.g);
      if (id && productsById[id]) addToCart(id, Number(x.menge) || 1);
      else fehlt.push(x.menge + "× " + x.p + " " + x.g);
    });
    customername.value = o.name || "";
    customernumber.value = o.tel || "";
    customeraddress.value = adr || "";
    info.value = ["Vorbestellung Nr. " + o.nr, o.bem || "", fehlt.length ? "Nicht gefunden: " + fehlt.join(", ") : ""].filter(Boolean).join(" – ");
    renderCart();
    saveSale();
    return fehlt;
  }

  /* ---------- 1) Bestellung holen ---------- */
  async function bestellungHolen() {
    if (Object.keys(cart).length && !confirm("Im Lieferschein ist schon etwas drin.\nTrotzdem eine Bestellung laden? (Der jetzige Inhalt wird ersetzt)")) return;
    await mitVerbindung(async () => {
      toast("Bestellungen werden geladen …");
      const d = await api("offen");
      const { weg, box } = fenster("Vorbestellung holen");
      const such = document.createElement("input");
      such.type = "search"; such.placeholder = "Name, Telefon oder Nummer …";
      such.style.cssText = "width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--line-strong,#56644a);background:var(--bg,#20281b);color:inherit;font-size:1rem;margin-bottom:6px;";
      const liste = document.createElement("div");
      box.append(such, liste);
      const zeichne = () => {
        const q = such.value.toLowerCase().trim();
        liste.replaceChildren();
        const l = d.liste.filter(o => !q || (o.nr + " " + o.name + " " + o.tel).toLowerCase().includes(q));
        if (!l.length) { const p = document.createElement("p"); p.textContent = d.liste.length ? "Nichts gefunden." : "Keine offenen Bestellungen."; p.style.opacity = ".8"; liste.append(p); return; }
        l.slice(0, 60).forEach(o => liste.append(zeile(o.nr + " · " + o.name, postenText(o.posten),
          () => {
            weg();
            const fehlt = inWarenkorb(o, "");
            merkeNr(o.nr);
            // Preise kommen aus der Preisliste der App: weicht die Summe von der Bestellung ab, sofort sagen
            if (!fehlt.length && Number(o.summe) > 0 && Math.abs(total() - Number(o.summe)) > 0.004) {
              toast("⚠ Preis prüfen: bestellt um " + euro(o.summe) + ", hier " + euro(total()), "warn");
              return;
            }
            toast(fehlt.length ? "Geladen – ⚠ " + fehlt.length + " Produkt(e) bitte selbst hinzufügen (siehe Notiz)" : "Bestellung " + o.nr + " geladen – bitte kontrollieren", fehlt.length ? "warn" : "ok");
          },
          (o.tel ? "📞 " + o.tel + " · " : "") + (o.bezahlt ? "bezahlt" : "noch nicht bezahlt"))));
      };
      such.oninput = zeichne; zeichne(); setTimeout(() => such.focus(), 50);
    });
  }

  // Nach dem Speichern/Drucken: Bestellung in der Tabelle als abgeholt markieren
  const altSpeichern = saveOrder;
  saveOrder = function (opts) {
    const nr = offeneNr;
    const order = altSpeichern(opts);
    if (order && nr && String(order.customer && order.customer.info || "").includes("Vorbestellung Nr. " + nr)) {
      merkeNr(null);
      if (confirm("Bestellung " + nr + " in der Liste als abgeholt markieren?")) {
        api("abgeholt", { nr }).then(() => toast("Bestellung " + nr + " ist als abgeholt markiert"))
          .catch(() => toast("Abgeholt-Häkchen konnte nicht gesetzt werden – bitte im Office setzen", "error"));
      }
    }
    // Anbieten, nie von selbst schicken
    if (order && lesen()) setTimeout(() => {
      const n = verkaufOffen().length;
      if (n && !sendet && !document.querySelector(".toast-action")) toast(n === 1 ? "1 Verkauf ist noch nicht im Office." : n + " Verkäufe sind noch nicht im Office.", "ok", { label: "Senden", fn: verkaufSenden, ms: 9000 });
    }, 1200);
    return order;
  };

  /* ---------- 2) Tour als Sammel-Lieferschein ---------- */
  async function tourDrucken() {
    if (Object.keys(cart).length && !confirm("Im Lieferschein ist gerade etwas drin. Es wird für die Tour geleert.\nWeiter?")) return;
    await mitVerbindung(async () => {
      toast("Touren werden geladen …");
      const d = await api("touren");
      const { weg, box } = fenster("Tour drucken");
      if (!d.touren.length) { const p = document.createElement("p"); p.textContent = "Keine geplanten Touren. Touren werden in der Colline-Tabelle angelegt."; box.append(p); return; }
      d.touren.forEach(t => {
        const offen = t.stopps.filter(s => !s.erledigt);
        box.append(zeile("Tour " + t.nr + " · " + t.ziel + (t.datum ? " · " + t.datum : ""),
          offen.length + " Stopp(s)" + (t.fahrer ? " · " + t.fahrer : ""),
          () => { weg(); tourErstellen(t, offen); }));
      });
    });
  }

  /** Schon gespeicherter Lieferschein zu dieser Vorbestellung (steht am Anfang der Notiz) */
  function schonAngelegt(orders, nr) {
    const kennung = "Vorbestellung Nr. " + nr;
    const seit = Date.now() - 200 * 86400000;   // nur diese Saison: Nummern können nächstes Jahr neu beginnen
    return orders.find(o => {
      const notiz = String(o.customer && o.customer.info || "");
      return o.ts > seit && (notiz === kennung || notiz.startsWith(kennung + " – "));
    });
  }

  function tourErstellen(t, stopps) {
    if (!stopps.length) { toast("Diese Tour hat keine offenen Stopps", "warn"); return; }
    // Was es schon gibt (Tour schon einmal gedruckt), wird nur noch einmal gedruckt, nie doppelt angelegt
    const gespeichert = readOrders();
    const vorhanden = stopps.map(s => schonAngelegt(gespeichert, s.nr)).filter(Boolean);
    if (!vorhanden.every(payReady)) return;   // mit QR-Code gespeichert, aber kein Konto am Gerät: payReady sagt es
    const alt = vorhanden.length, neu = stopps.length - alt;
    if (!confirm(!alt ? "Für Tour " + t.nr + " werden " + neu + " Lieferscheine angelegt und zusammen gedruckt.\nWeiter?"
      : "Tour " + t.nr + ": " + alt + " von " + stopps.length + " Lieferscheinen gibt es schon. Sie werden so gedruckt, wie sie gespeichert sind, und nicht doppelt angelegt.\n" +
        (neu ? "Neu dazu: " + neu + ".\n" : "") + "Hat sich eine Bestellung geändert, den alten Lieferschein vorher löschen.\nWeiter?")) return;
    const fertig = [];
    let fehlerZahl = 0, neuZahl = 0;
    stopps.slice().sort((a, b) => (Number(a.folge) || 999) - (Number(b.folge) || 999)).forEach(s => {
      const da = schonAngelegt(gespeichert, s.nr);
      if (da) { fertig.push(da); return; }
      const fehlt = inWarenkorb({ nr: s.nr, name: s.name, tel: s.tel, bem: "Tour " + t.nr + (s.bem ? " – " + s.bem : ""), posten: s.posten }, s.adr);
      if (fehlt.length) fehlerZahl++;
      if (!Object.keys(cart).length) return;
      const o = altSpeichern({ quiet: true });
      if (o) { fertig.push(o); neuZahl++; }
    });
    resetSale();
    if (!fertig.length) { toast("Keine Lieferscheine erstellt", "warn"); return; }
    const doc = newPdfDoc();
    fertig.forEach((o, i) => { if (i) doc.addPage(); drawLieferschein(doc, o, ""); });
    const name = "Colline_Tour_" + t.nr + "_" + dayKey(Date.now()) + ".pdf";
    const blob = doc.output("blob");
    const file = new File([blob], name, { type: "application/pdf" });
    if (IS_IOS && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file] }).catch(() => downloadPDF({ output: () => blob }, name));
    } else {
      downloadPDF({ output: () => blob }, name);
    }
    toast("Tour " + t.nr + ": " + fertig.length + " Lieferscheine bereit, davon " + neuZahl + " neu angelegt" + (fehlerZahl ? " – ⚠ bei " + fehlerZahl + " fehlt ein Produkt (siehe Notiz)" : ""), fehlerZahl ? "warn" : "ok");
  }

  /* ---------- 3) Verkäufe ans Office senden (nur auf Knopfdruck) ----------
     Geschickt werden Datum, Nummer, Ware und Endbetrag, keine Kundendaten. Jeder Lieferschein hat im
     Office genau eine Zeile: noch einmal geschickt heißt ersetzt, nie doppelt gezählt. */
  const SENT_KEY = "colline.verkauf.gesendet.v1";
  const KARTON = {   // Kartons zählen im Lager als einzelne Flaschen
    "KISTE-OEL-1L-12": ["OEL-NATUR-1000", 12],
    "KISTE-BALS-WEISS-500-6": ["BALS-WEISS-500", 6],
    "KISTE-OEL-ZITRONE-750-6": ["OEL-ZITRONE-750", 6]
  };
  const OFFICE_NAME = {};
  Object.keys(ZUORDNUNG).forEach(k => { const [p, g] = k.split("|"); OFFICE_NAME[ZUORDNUNG[k]] = { p, g }; });

  // { Schlüssel des Lieferscheins: { s: geschickter Stand, w: gelöscht, muss noch gemeldet werden } }
  function gesendet() { try { return JSON.parse(localStorage.getItem(SENT_KEY) || "{}") || {}; } catch { return {}; } }
  function merkeGesendet(g) { try { localStorage.setItem(SENT_KEY, JSON.stringify(g)); } catch {} }
  const standVon = o => String(o.edited || o.ts);
  const idVon = (key, ts) => (/^\d{13}-/.test(key) ? key : ts + "-" + key).replace(/\s+/g, "_").slice(0, 54);

  function verkaufVon(o) {
    const menge = {};
    (o.lines || []).forEach(l => {
      const [id, mal] = KARTON[l.id] || [l.id, 1];
      const n = OFFICE_NAME[id] || { p: [l.name, l.variant].filter(Boolean).join(" "), g: l.size || "" };
      const k = n.p + "|" + n.g;
      (menge[k] = menge[k] || { p: n.p, g: n.g, menge: 0 }).menge += (Number(l.qty) || 0) * mal;
    });
    const vb = String(o.customer && o.customer.info || "").match(/^Vorbestellung Nr\. (C\d\d-\d{3,5})/);
    return { id: idVon(o.key, o.ts), ts: o.ts, nr: o.no, vorbestellung: vb ? vb[1] : "", betrag: Math.round((Number(o.total) || 0) * 100) / 100, posten: Object.values(menge) };
  }

  /** Was noch nicht (oder seit dem Senden geändert) im Office ist */
  function verkaufOffen() {
    const g = gesendet(), seit = Date.now() - 200 * 86400000, orders = readOrders(), da = new Set(orders.map(o => o.key));
    return orders.filter(o => o.ts > seit && (!g[o.key] || g[o.key].s !== standVon(o)))
      .map(o => ({ key: o.key, s: standVon(o), v: verkaufVon(o) }))
      .concat(Object.keys(g).filter(k => g[k].w && !da.has(k)).map(k => ({ key: k, weg: true, v: { id: idVon(k, g[k].ts), ts: g[k].ts, geloescht: true } })));
  }

  let sendet = false;
  async function verkaufSenden() {
    if (sendet) return;
    if (!verkaufOffen().length) { toast("Alles ist schon im Office"); return; }
    sendet = true; zeigeStatus();
    try {
      await mitVerbindung(async () => {
        let n = 0, weg = 0;
        for (let l = verkaufOffen(); l.length; l = verkaufOffen()) {
          const teil = l.slice(0, 50);
          await api("verkauf", { liste: teil.map(x => x.v) });
          const g = gesendet();
          teil.forEach(x => { if (x.weg) { delete g[x.key]; weg++; } else { g[x.key] = { s: x.s, ts: x.v.ts }; n++; } });
          merkeGesendet(g);
          if (verkaufOffen().length >= l.length) break;   // Speicher voll: nicht endlos senden
        }
        toast([n && (n === 1 ? "1 Verkauf ist" : n + " Verkäufe sind") + " im Office", weg && weg + " gelöschte abgezogen"].filter(Boolean).join(", "));
      });
    } finally { sendet = false; zeigeStatus(); }
  }

  // Einzeln gelöschte Lieferscheine beim nächsten Senden abziehen („Alle löschen“ räumt nur das Handy auf)
  const altLoeschen = deleteOrder;
  deleteOrder = function (key) {
    altLoeschen(key);
    const g = gesendet();
    if (g[key] && !readOrders().some(o => o.key === key)) { g[key].w = true; merkeGesendet(g); }
    zeigeStatus();
  };
  const altListe = renderOrders;
  renderOrders = function () {
    altListe();
    // Gelöscht und wieder zurückgeholt: doch nicht abziehen
    const g = gesendet(), weg = Object.keys(g).filter(k => g[k].w);
    if (weg.length) {
      const da = new Set(readOrders().map(o => o.key)), zurueck = weg.filter(k => da.has(k));
      if (zurueck.length) { zurueck.forEach(k => { delete g[k].w; }); merkeGesendet(g); }
    }
    zeigeStatus();
  };

  /* ---------- Knöpfe im Menü ---------- */
  let statusEl = null, sendKnopf = null;
  function zeigeStatus() {
    if (!statusEl) return;
    const n = verkaufOffen().length;
    sendKnopf.disabled = sendet || !n;
    sendKnopf.textContent = sendet ? "Wird gesendet …" : n ? "📤 Verkäufe ans Office senden (" + n + ")" : "✓ Alle Verkäufe sind im Office";
    sendKnopf.hidden = !n && !Object.keys(gesendet()).length;
    statusEl.replaceChildren();
    const v = lesen();
    statusEl.append(document.createTextNode(v ? "Mit dem Office verbunden. " : "Noch nicht mit dem Office verbunden. "));
    const b = document.createElement("button");
    b.type = "button"; b.className = "btn-link"; b.textContent = v ? "trennen" : "verbinden";
    b.onclick = () => { if (v) { if (confirm("Verbindung zum Office auf diesem Gerät trennen?")) { schreiben(null); zeigeStatus(); } } else verbinden(); };
    statusEl.append(b);
  }

  function knoepfe() {
    const ziel = document.getElementById("btnSendOffice");
    if (!ziel) return;
    const block = document.createElement("div");
    block.className = "bestell-block";
    block.style.cssText = "margin:0 0 14px;padding:12px;border:1px solid var(--line-strong,#56644a);border-radius:14px;";
    const h = document.createElement("strong"); h.textContent = "Office";
    const r = document.createElement("div"); r.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;";
    const b1 = document.createElement("button"); b1.type = "button"; b1.className = "btn-secondary"; b1.textContent = "📋 Bestellung holen";
    const b2 = document.createElement("button"); b2.type = "button"; b2.className = "btn-secondary"; b2.textContent = "🚐 Tour drucken";
    [b1, b2].forEach(b => b.style.cssText = "flex:1 1 140px;padding:10px;border-radius:12px;");
    b1.onclick = () => { closeMenu(); bestellungHolen(); };
    b2.onclick = () => { closeMenu(); tourDrucken(); };
    sendKnopf = document.createElement("button");
    sendKnopf.type = "button"; sendKnopf.className = "btn-secondary btn-verkauf"; sendKnopf.onclick = verkaufSenden;
    statusEl = document.createElement("p"); statusEl.className = "menu-hint"; statusEl.style.margin = "8px 0 0";
    r.append(b1, b2); block.append(h, r, sendKnopf, statusEl);
    ziel.parentNode.insertBefore(block, ziel);
    zeigeStatus();
  }
  knoepfe();

  /* ---------- Vom Office geöffnet: …/#office=<Link> ---------- */
  function ausDemOffice() {
    const m = location.hash.match(/^#office=(.+)$/);
    if (!m) return;
    history.replaceState(history.state, "", location.pathname + location.search);   // Link nie in der Adresse stehen lassen
    let l = ""; try { l = decodeURIComponent(m[1]); } catch {}
    const t = l.match(API_RE);
    if (!t) { toast("Der Link vom Office ist nicht vollständig", "error"); return; }
    istOffice(t[1]).then(gut => {
      if (!gut) { toast("Dieser Link gehört nicht zu unserem Office", "error"); return; }
      const v = lesen();
      if (!v || v.k !== t[2] || v.url !== l.split("?")[0]) { verbinden(l); return; }
      // Verbindung gibt es schon: kurz nachsehen, ob sie noch gilt
      api("offen").then(() => toast("Schon mit dem Office verbunden"), e => {
        if (e.message === "NICHT_VERBUNDEN") { zeigeStatus(); verbinden(l); }
        else toast("Keine Verbindung – bitte Internet prüfen", "error");
      });
    });
  }
  ausDemOffice();
  addEventListener("hashchange", ausDemOffice);
})();
