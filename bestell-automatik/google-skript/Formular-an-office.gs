/**
 * Colline degli Ulivi – Formular-Bestellungen an office@ schicken.
 *
 * Gehört in das Google-Formular (Formular öffnen → ⋮ → Apps Script).
 * Bei jeder neuen ODER bearbeiteten Antwort schickt es eine Mail an office@
 * mit den Daten. Das Programm am PC liest diese Mail und macht daraus den
 * Lieferschein. Das Skript speichert selbst nichts.
 *
 * Einmalig: Funktion "einrichten" auswählen und ▶ Ausführen, Zugriff erlauben.
 * Dann im Menü links "Projekteinstellungen" → "Skripteigenschaften":
 *   KENNWORT = (dasselbe Kennwort wie im PC-Programm, steht dort in der Anleitung)
 */
var ZIEL = "office@colline-d-ulivi.com";

function einrichten() {
  var form = FormApp.getActiveForm();
  form.setAllowResponseEdits(true); // Kunden können ihre Bestellung später über ihren Link ändern
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === "beiAntwort") ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger("beiAntwort").forForm(form).onFormSubmit().create();
}

function beiAntwort(e) {
  var kennwort = PropertiesService.getScriptProperties().getProperty("KENNWORT");
  if (!kennwort) throw new Error("Skripteigenschaft KENNWORT fehlt");
  var r = e.response;
  var antworten = r.getItemResponses().map(function (ir) {
    return { q: ir.getItem().getTitle(), a: ir.getResponse() };
  });
  // Schon einmal gesehen = Kunde hat seine Antwort bearbeitet
  var bearbeitet = PropertiesService.getScriptProperties().getProperty("seen_" + r.getId()) === "1";
  PropertiesService.getScriptProperties().setProperty("seen_" + r.getId(), "1");
  var daten = {
    token: kennwort,
    responseId: r.getId(),
    edit: bearbeitet,
    ts: r.getTimestamp().getTime(),
    email: r.getRespondentEmail ? (r.getRespondentEmail() || "") : "",
    answers: antworten
  };
  var block = Utilities.base64Encode(JSON.stringify(daten), Utilities.Charset.UTF_8)
    .replace(/(.{76})/g, "$1\n");
  var name = "";
  antworten.forEach(function (x) { if (!name && /name/i.test(x.q)) name = String(x.a); });
  MailApp.sendEmail({
    to: ZIEL,
    subject: "[Colline-Formular] " + (bearbeitet ? "Geänderte" : "Neue") + " Bestellung " + name,
    body: "Automatische Nachricht vom Bestellformular – wird vom PC-Programm gelesen.\n\n" +
      "COLLINE-DATEN-START\n" + block + "\nCOLLINE-DATEN-ENDE\n"
  });
}
