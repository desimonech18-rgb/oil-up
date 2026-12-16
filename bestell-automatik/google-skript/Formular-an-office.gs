/**
 * Colline degli Ulivi – Formular-Bestellungen an office@ schicken.
 *
 * Gehört in das Google-Formular (Formular öffnen → ⋮ → Apps Script).
 * Bei jeder neuen ODER bearbeiteten Antwort schickt es eine Mail an office@
 * mit den Daten. Das Programm am PC liest diese Mail und macht daraus den
 * Lieferschein. Das Skript speichert selbst keine Bestellungen.
 *
 * Einmalig:
 *  1. Links ⚙ "Projekteinstellungen" → "Skripteigenschaften":
 *       KENNWORT = (das Kennwort, das "Einrichten.bat" am PC anzeigt)
 *  2. Oben Funktion "einrichten" auswählen und ▶ Ausführen, Zugriff erlauben.
 *
 * Das Kennwort wird NICHT mitgeschickt – die Mail wird nur damit unterschrieben,
 * damit der PC gefälschte Formular-Mails erkennt.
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
  var props = PropertiesService.getScriptProperties();
  var kennwort = props.getProperty("KENNWORT");
  if (!kennwort) throw new Error("Skripteigenschaft KENNWORT fehlt");
  var r = e.response;
  var antworten = r.getItemResponses().map(function (ir) {
    return { q: ir.getItem().getTitle(), a: ir.getResponse() };
  });
  // Schon einmal gesehen = Kunde hat seine Antwort bearbeitet
  var bearbeitet = props.getProperty("seen_" + r.getId()) === "1";
  props.setProperty("seen_" + r.getId(), "1");
  var daten = {
    responseId: r.getId(),
    edit: bearbeitet,
    ts: r.getTimestamp().getTime(),
    email: r.getRespondentEmail ? (r.getRespondentEmail() || "") : "",
    answers: antworten
  };
  var payload = Utilities.base64Encode(JSON.stringify(daten), Utilities.Charset.UTF_8);
  var signatur = Utilities.base64Encode(Utilities.computeHmacSha256Signature(payload, kennwort, Utilities.Charset.UTF_8));
  var name = "";
  antworten.forEach(function (x) { if (!name && /name/i.test(x.q)) name = String(x.a); });
  MailApp.sendEmail({
    to: ZIEL,
    subject: "[Colline-Formular] " + (bearbeitet ? "Geänderte" : "Neue") + " Bestellung " + name,
    body: "Automatische Nachricht vom Bestellformular – wird vom PC-Programm gelesen.\n\n" +
      "COLLINE-DATEN-START\nDATEN:\n" + payload.replace(/(.{76})/g, "$1\n") +
      "\nSIGNATUR:" + signatur + "\nCOLLINE-DATEN-ENDE\n"
  });
}
