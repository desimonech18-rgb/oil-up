/* ── Bereich „Überweisungen“ (mit Kennwort) ──
   Zeigt alle gespeicherten Lieferscheine mit QR-Code. Das ist nur eine Ansicht,
   keine zweite Kopie: „Mit QR-Code“ bringt einen Lieferschein hinein, „Ohne
   QR-Code“ oder Löschen nimmt ihn heraus – verloren gehen kann dabei nichts.
   Das Kennwort sperrt nur diese Ansicht. Dieselben Lieferscheine stehen offen in
   der normalen Liste; verschlüsselt wird nichts. Gespeichert wird nur ein
   Prüfwert des Kennworts auf diesem Gerät, nie das Kennwort selbst. */

const TRANSFER_KEY = "colline.ueberweisungen.v1";
const TRANSFER_PW_MIN = 4;
const TRANSFER_ROUNDS = 200000;
const transferView = document.getElementById("menuTransferView");
let transferOpen = false;     // Kennwort in dieser Sitzung schon eingegeben
let detailFromTransfer = false;   // Lieferschein wurde aus diesem Bereich geöffnet

const toHex = bytes => [...bytes].map(b => b.toString(16).padStart(2, "0")).join("");

async function transferHash(pw, saltHex, rounds) {
  const salt = Uint8Array.from(saltHex.match(/../g), h => parseInt(h, 16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw.normalize("NFC")), "PBKDF2", false, ["deriveBits"]);
  return toHex(new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: rounds }, key, 256)));
}

function readTransferPw() {
  try {
    const p = JSON.parse(storeGet(TRANSFER_KEY) || "null");
    return p && /^[0-9a-f]{32}$/.test(p.salt) && /^[0-9a-f]{64}$/.test(p.hash) && p.rounds > 0 ? p : null;
  } catch { return null; }
}

/** Fenster mit Kennwortfeldern. submit(werte) gibt eine Fehlermeldung oder "" zurück. */
function transferPwWindow(title, text, labels, isNew, submit, extra) {
  const { body, close } = payWindow(title);
  const note = document.createElement("p");
  note.className = "pay-note"; note.textContent = text;
  body.append(note);
  const inputs = labels.map((label, i) => {
    const f = document.createElement("div");
    f.className = "field pay-field";
    const l = document.createElement("label"), inp = document.createElement("input");
    inp.id = "transfer-pw" + i; l.htmlFor = inp.id; l.textContent = label;
    inp.type = "password"; inp.autocomplete = isNew ? "new-password" : "current-password";
    f.append(l, inp); body.append(f);
    return inp;
  });
  const err = document.createElement("p");
  err.className = "pay-error"; err.setAttribute("role", "alert");
  const ok = document.createElement("button");
  ok.type = "button"; ok.className = "btn-primary pay-wide"; ok.textContent = isNew ? "Kennwort speichern" : "Öffnen";
  ok.onclick = async () => {
    if (ok.disabled) return;
    ok.disabled = true; err.textContent = "";
    let problem;
    try { problem = await submit(inputs.map(i => i.value)); }
    catch { problem = "Das Kennwort lässt sich in diesem Browser nicht prüfen."; }
    ok.disabled = false;
    if (!body.isConnected) { if (transferView.classList.contains("hidden")) transferOpen = false; return; }   // inzwischen geschlossen: gesperrt lassen
    if (problem) { err.textContent = problem; inputs[0].select(); return; }
    close();
    showTransfers();
  };
  inputs.forEach(i => { i.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); ok.click(); } }; });
  body.append(err, ok);
  if (extra) body.append(payButton(extra.label, () => extra.fn(close)));
  inputs[0].focus();
}

function newTransferPw() {
  transferPwWindow("Kennwort festlegen",
    "Dieses Kennwort öffnet den Bereich „Überweisungen“ auf diesem Gerät. Bitte nicht das Kennwort der Bank verwenden.",
    ["Neues Kennwort", "Noch einmal"], true, async ([a, b]) => {
      if (a.length < TRANSFER_PW_MIN) return `Bitte mindestens ${TRANSFER_PW_MIN} Zeichen.`;
      if (a !== b) return "Die beiden Eingaben sind nicht gleich.";
      const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
      const hash = await transferHash(a, salt, TRANSFER_ROUNDS);
      if (!storeSet(TRANSFER_KEY, JSON.stringify({ salt, hash, rounds: TRANSFER_ROUNDS }))) return "Speichern hat nicht geklappt – Speicher voll oder gesperrt.";
      transferOpen = true;
      toast("Kennwort gespeichert – bitte gut merken");
      return "";
    });
}

function openTransfers() {
  if (transferOpen) { showTransfers(); return; }
  const saved = readTransferPw();
  if (!saved) { newTransferPw(); return; }
  transferPwWindow("Überweisungen", "Bitte das Kennwort für diesen Bereich eingeben.", ["Kennwort"], false, async ([pw]) => {
    if (await transferHash(pw, saved.salt, saved.rounds) !== saved.hash) return "Das Kennwort stimmt nicht.";
    transferOpen = true;
    return "";
  }, {
    label: "Kennwort vergessen?",
    fn: close => {
      if (!confirm("Neues Kennwort festlegen?\n\nAlle Lieferscheine bleiben erhalten. Das alte Kennwort gilt dann nicht mehr.")) return;
      close();
      newTransferPw();
    }
  });
}

function showTransfers() {
  renderTransfers(readOrders());
  menuListView.classList.add("hidden");
  menuDetailView.classList.add("hidden");
  transferView.classList.remove("hidden");
  menuTitle.textContent = "Überweisungen";
  transferView.scrollTop = 0;
}

/** Wieder absperren: beim Schließen des Menüs und wenn die App in den Hintergrund geht */
function lockTransfers() {
  transferOpen = false;
  if (!transferView.classList.contains("hidden")) showOrderList();
  document.getElementById("transferList").replaceChildren();
}

/** Zurück aus dem Lieferschein: dorthin, wo er geöffnet wurde */
function backToList() {
  if (detailFromTransfer && transferOpen) showTransfers(); else showOrderList();
}

function renderTransfers(orders) {
  if (!transferOpen) return;
  const list = orders.filter(o => o.pay === "qr").sort((a, b) => b.ts - a.ts);
  document.getElementById("transferCount").textContent = list.length;
  document.getElementById("transferSum").textContent = euro(list.reduce((s, o) => s + (Number(o.total) || 0), 0));
  const box = document.getElementById("transferList");
  box.replaceChildren(...list.map(o => orderRow(o, () => { showOrderDetail(o); detailFromTransfer = true; }, true)));
  if (!list.length) {
    const p = document.createElement("p");
    p.className = "order-empty"; p.textContent = "Kein Lieferschein mit QR-Code gespeichert.";
    box.append(p);
  }
}

document.getElementById("btnTransfers").onclick = openTransfers;
document.getElementById("btnTransferBack").onclick = () => showOrderList();
document.getElementById("btnTransferPw").onclick = newTransferPw;
document.addEventListener("visibilitychange", () => { if (document.hidden) lockTransfers(); });
