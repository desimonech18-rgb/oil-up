# Persönlicher Assistent: Telegram + Claude + Thorsten-Stimme

Du schreibst dem Bot in Telegram (oder schickst eine Sprachnachricht), Claude antwortet.
Er merkt sich Sachen, erinnert dich mit der Thorsten-Stimme und schickt dir auf Wunsch
jeden Morgen einen kurzen Bericht.

**Wichtig:** Der Bot läuft auf deinem PC. Ist der PC aus oder im Ruhezustand, ist auch der
Bot weg, und Erinnerungen kommen erst, wenn der PC wieder läuft.

---

## Was du brauchst

| Was | Kosten |
|---|---|
| Telegram-App am Handy | gratis |
| Python auf dem PC | gratis |
| Claude-API-Zugang (console.anthropic.com) | Bezahlung pro Nutzung, **getrennt** von einem claude.ai-Abo |
| Thorsten-Stimme (Piper) | gratis, läuft offline |

Zu den Kosten: Der Bot nutzt Claude Opus 5.5, das stärkste Modell. Abgerechnet wird nach
Textmenge, es gibt kein Abo. Du lädst Guthaben auf, und ist es leer, steht der Bot einfach.
Zusätzlich hat der Bot eine **eigene Bremse bei 30 € im Monat** (`MONATSBUDGET_EURO` in
der `.env`). Bei 80 % warnt er dich, bei 100 % kommen bis zum Monatsersten nur noch
Erinnerungen. Seine Kostenzählung ist eine Schätzung, eher zu hoch. Was wirklich abgebucht
wird, steht in der Console.

---

## Schritt 1: Python installieren (Windows)

1. https://www.python.org/downloads/ öffnen und **Python 3.12** herunterladen (bei ganz neuen Versionen fehlen manchen Paketen noch die Windows-Dateien).
2. Den Installer starten und **unten das Häkchen „Add python.exe to PATH“ setzen**. Das ist wichtig!
3. Auf „Install Now“ klicken.

## Schritt 2: Telegram-Bot anlegen

1. In Telegram nach **@BotFather** suchen (blauer Haken) und `/newbot` schicken.
2. Einen Namen eingeben, z. B. `Christophers Assistent`.
3. Einen Benutzernamen eingeben, der auf `bot` endet, z. B. `christopher_assistent_bot`.
4. BotFather schickt dir einen **Token** (sieht aus wie `123456:ABC-xyz...`). Kopieren.
   Den Token niemandem geben: Wer ihn hat, steuert deinen Bot.

## Schritt 3: Claude-API-Schlüssel

1. https://console.anthropic.com öffnen und ein Konto anlegen (das ist ein anderes Konto als claude.ai).
2. Unter **Billing** Guthaben aufladen, z. B. 10–30 $. **Automatisches Nachladen („auto reload“)
   NICHT einschalten.** So kann nie mehr abgebucht werden als aufgeladen.
   Pausieren heißt also einfach: nicht mehr aufladen.
3. Unter **API Keys** auf „Create Key“ klicken und den Schlüssel kopieren (`sk-ant-...`).

## Schritt 4: Den Ordner einrichten

1. Den Ordner `assistent-bot` auf deinen PC kopieren, z. B. nach `C:\assistent-bot`.
2. Die Datei `.env.beispiel` kopieren und die Kopie in **`.env`** umbenennen.
   (Windows blendet Dateiendungen manchmal aus. Im Explorer unter „Ansicht“ die
   „Dateinamenerweiterungen“ einschalten.)
3. `.env` mit dem Editor öffnen und eintragen:
   ```
   TELEGRAM_TOKEN=dein-token-von-botfather
   ANTHROPIC_API_KEY=sk-ant-...
   ```
   `ERLAUBTE_CHAT_ID` vorerst leer lassen.

## Schritt 5: Erster Start

1. Doppelklick auf **`start.bat`**. Beim ersten Mal lädt er ein paar Minuten lang alles
   herunter, auch die Thorsten-Stimme (ca. 110 MB). Bei der ersten Sprachnachricht
   kommt noch die Spracherkennung dazu (ca. 500 MB).
2. In Telegram deinen Bot suchen und `/start` schicken.
3. Der Bot antwortet mit deiner **Chat-ID** (eine Zahl).
4. Das schwarze Fenster schließen, die Zahl in `.env` bei `ERLAUBTE_CHAT_ID=` eintragen und speichern.
5. `start.bat` erneut starten. Ab jetzt redet der Bot **nur mit dir**. Fremde, die den Bot
   finden, bekommen keine Antwort.

## Schritt 6: Benutzen

- Einfach schreiben, z. B. „Was soll ich beim Golf vor dem Pickerl prüfen?“
- **Merken:** „Merk dir: Hochzeit mit Petra am 26.06.2026 in Villach.“
- **Erinnern:** „Erinnere mich morgen um 7 an den Ölwechsel“ oder „... wichtig: Freitag
  14 Uhr Anwalt anrufen“. Zur Zeit kommt eine Text- **und** eine Sprachnachricht mit Thorsten.
- **Sprachnachrichten:** Schick ihm einfach eine. Er schreibt zurück, was er verstanden hat,
  und antwortet mit Thorsten-Stimme.
- **Morgenbericht:** jeden Tag um 05:30 (`BRIEFING_UHRZEIT` in der `.env`) als
  Sprachnachricht. Leer lassen = kein Bericht.
- Befehle:
  - `/schlau Frage`: gründlich nachdenken, für knifflige Sachen (kostet mehr)
  - `/stimme`: jede Antwort auch vorlesen (an/aus)
  - `/bericht`: Morgenbericht sofort
  - `/kosten`: geschätzte Kosten diesen Monat
  - `/pause` und `/weiter`: Morgenbericht aus- und wieder einschalten (Erinnerungen laufen weiter)
  - `/version`: Selbsttest. Zeigt die Version und prüft Claude, Stimme und Spracherkennung
- **Websuche:** Für Aktuelles (Wetter, Nachrichten, Öffnungszeiten) sucht er selbst im Internet,
  höchstens 3 Suchen pro Frage. Jede Suche kostet ca. 1 Cent plus Text, das zählt zur Kostenbremse.
- **Dateien:** Fotos auch als Datei (JPG, PNG) und **PDFs** (z. B. Arztbrief, Bescheid) schicken.
  Ohne Bildunterschrift fasst er ein PDF zusammen: worum es geht, was zu tun ist, bis wann.
  Ein langes PDF kostet mehr (grob 1 Cent pro Seite, Schätzung).
  - `/erinnerungen`: offene Erinnerungen anzeigen
  - `/gedaechtnis`: zeigt, was er sich gemerkt hat
  - `/neu`: Gesprächsverlauf löschen (das Gedächtnis bleibt)

Am Anfang weiß der Bot **nichts über dich**. Erzähl ihm das Wichtigste und sag „merk dir das“.
Gespeichert wird alles als Textdatei in `daten\gedaechtnis.md`. Die kannst du auch selbst
mit dem Editor bearbeiten.

## Schritt 7: Automatisch beim Hochfahren starten

1. `Windows-Taste + R` drücken, `shell:startup` eintippen und Enter drücken.
2. Mit der rechten Maustaste in den Ordner klicken, „Neu“ und dann „Verknüpfung“ wählen, und
   `start.bat` auswählen.
3. In den Windows-Energieoptionen den **Ruhezustand ausschalten**, sonst schläft der Bot mit ein.

---

## Datenschutz, ehrlich gesagt

- Gedächtnis, Erinnerungen und Verlauf liegen **nur auf deinem PC** im Ordner `daten\`.
- Was du dem Bot schreibst, geht zur Beantwortung an Anthropic (Claude-API) und läuft über
  Telegram-Server. Wirklich Heikles (Gerichtsakten, Gesundheitsdaten von Patienten)
  solltest du dir zweimal überlegen. **Patientendaten aus der Arbeit gehören da nicht hinein.**
- Passwörter, PINs und Kontonummern speichert der Bot absichtlich nicht.

## Wenn etwas nicht geht

| Problem | Lösung |
|---|---|
| Das Fenster geht sofort zu | Python fehlt oder hat kein „PATH“-Häkchen (Schritt 1). Python neu installieren und das Häkchen setzen. |
| „TELEGRAM_TOKEN fehlt“ | Die `.env` heißt vielleicht noch `.env.txt`. Dateiendungen einblenden (Schritt 4). |
| „API-Schlüssel stimmt nicht“ | Den Schlüssel in `.env` prüfen (keine Leerzeichen, keine Anführungszeichen). |
| Keine Sprachnachricht, nur Text | Ist die Stimme heruntergeladen? Es muss `stimmen\de_DE-thorsten-high.onnx` geben. |
| Der Bot antwortet nicht | Läuft das schwarze Fenster? Stimmt `ERLAUBTE_CHAT_ID`? |

## Was (noch) nicht geht

- **Echte Anrufe:** Die wären über einen Telefondienst wie Twilio möglich, kosten aber laufend
  Geld und sind aufwendig einzurichten. Die Sprachnachricht mit Push-Benachrichtigung ist der
  pragmatische Ersatz.
- **„Was gibt's Neues“ aus dem Internet, E-Mails oder dem Kalender:** Der Bot kennt nur, was du
  ihm sagst. Gmail oder den Google-Kalender anbinden geht, wäre aber der nächste Ausbauschritt.
- **WhatsApp:** Bewusst nicht. Der inoffizielle Weg riskiert eine Sperre deiner Nummer.
