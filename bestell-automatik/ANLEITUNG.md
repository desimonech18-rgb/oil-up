# Colline Bestell-Automatik – Anleitung

Ein kleines Programm für deinen PC (der sowieso immer läuft). Es schaut **alle 5 Minuten**
ins Postfach **office@colline-d-ulivi.com** und macht aus Bestellungen automatisch
Lieferscheine. Diese landen in einem Ordner **nur auf deinem PC**.

## Was es macht

| Eingang | Was passiert |
|---|---|
| **Formular** (QR-Code → Google-Formular) | Ein kleines Google-Skript schickt jede Antwort als Mail an office@. Das Programm liest sie **Feld für Feld, ohne KI**. |
| **Formular-Antwort geändert** (Kunde ändert über seinen Link) | Die Bestellung wird automatisch geändert (neue Version). |
| **Bestell-Mail** | Claude liest die Mail und erkennt Produkte und Mengen. |
| **Nachmail** („noch 2 dazu“, „doch nur 1“, „bitte stornieren“) | Gleicher Absender **oder** Antwort im selben Mail-Verlauf → Claude ordnet sie der offenen Bestellung zu. Die Änderung wird **automatisch übernommen**. |
| **Werbung, Newsletter, Rechnungen, Fragen** | werden ignoriert. Es wird nichts angelegt. |
| **Nicht eindeutig** (Größe fehlt, unbekanntes Produkt, unklare Menge, unklar welche Bestellung) | Es wird **nichts geraten** und nichts geändert. Die Mail landet als Text-Datei in „Bitte prüfen“. Bei einer Formular-Bestellung wird das Eindeutige angelegt; was fehlt, steht als ACHTUNG auf dem Lieferschein und zusätzlich in „Bitte prüfen“. |
| **Tagesabschluss aus der Lieferschein-App** (Papa tippt im Menü „Tag ans Büro senden“ und schickt die Mail an office@) | Tagesübersicht (PDF) und Sicherung (alle Lieferscheine) landen automatisch in `Tagesabschluss\<Datum>\`. Nur von eingetragenen Adressen; nichts wird überschrieben. |
| **Gefälschter Absender** (der Mailserver meldet, dass die Absenderadresse nicht echt ist) | Änderungen und Stornos werden **nicht** übernommen, sondern landen in „Bitte prüfen“. |

Das Postfach wird **nur gelesen**. Keine Mail wird gelöscht, verschoben oder als gelesen markiert.

## Der Ordner (z. B. `Dokumente\Bestellungen 2027`)

```
Bestellungen 2027\
  Lieferscheine\              B27-001 Maria Muster.pdf   ← je PDF: Original + KOPIE = 2 Zettel
  Lieferscheine\Ältere Versionen\   vorige Stände nach Änderungen
  Storniert\                  stornierte Lieferscheine
  Bitte prüfen\               unklare Mails zum Nachsehen
  Tagesabschluss\2027-05-14\  Tagesübersicht + Sicherung aus der App (Papas Handy)
  Protokoll.csv               jede Aktion mit Uhrzeit (öffnet sich in Excel)
  Übersicht.csv               alle Bestellungen mit aktuellem Stand und Warenwert
  Ignorierte Mails.csv        Mails, die keine Bestellung waren – zur Kontrolle
  _daten\                     intern – nicht bearbeiten
```

- **Drucken:** Wenn du alle PDFs im Ordner „Lieferscheine“ markierst und druckst, kommen pro Lieferschein 2 Zettel heraus (Original + Kopie).
- **Weiterschicken:** Den ganzen Ordner kannst du zippen und schicken. In diesem Ordner stehen **keine** Passwörter.
- **Excel offen?** Kein Problem: Ist eine Datei gerade geöffnet, schreibt das Programm sie später nach. Es geht nichts verloren.
- **Nummern:** B27-001, B27-002 … Das sind eigene Nummern für Vorbestellungen. Sie überschneiden sich nicht mit den Nummern der App.

## Einrichtung (einmalig, ca. 20 Minuten)

### 1. Node.js installieren
1. https://nodejs.org öffnen.
2. Die **LTS**-Version laden und mit „Weiter, Weiter, Fertig“ installieren.

### 2. Programm auf den PC holen
1. Das Repository als ZIP laden: GitHub → Code → Download ZIP.
2. Das ZIP z. B. nach `C:\Colline` entpacken.
3. Wichtig: Der **ganze** Ordner wird gebraucht, weil das Programm die Produktliste und das Lieferschein-Design der App mitbenutzt.

### 3. Postfach-Daten besorgen
Du brauchst beim Anbieter von office@ (bei wem die Domain liegt, weiß ich nicht – **unsicher**) den **IMAP-Server**, den **Port** (meist 993), den Benutzer und das Passwort.
- Wenn der Anbieter „App-Passwörter“ anbietet, nimm lieber ein eigenes App-Passwort nur für dieses Programm.
- **Passwort nie in einen Chat schreiben.**

### 4. Claude-Zugang
Am einfachsten: auf https://platform.claude.com ein Konto anlegen, unter „API Keys“ einen Schlüssel erstellen und Guthaben aufladen.
(Alternative für Technik-Fans: `ant auth login`. Dann bei der Einrichtung das Schlüsselfeld leer lassen.)

### 5. Einrichten
1. Im Ordner `bestell-automatik` auf **Einrichten.bat** doppelklicken.
2. Die Fragen beantworten. Bei „Adressen, von denen Papa den Tagesabschluss schickt“ Papas Mail-Adresse eintragen (die, mit der er am Handy Mails verschickt).
3. Am Ende zeigt das Programm ein **KENNWORT** an. Dieses aufschreiben, du brauchst es gleich für das Google-Skript.
4. Danach testet das Programm die Verbindung zum Postfach.

### 6. Google-Skript ins Formular
1. Das Google-Formular öffnen, dann ⋮ → **Apps Script**.
2. Den Inhalt von `google-skript/Formular-an-office.gs` hineinkopieren und speichern.
3. Links ⚙ **Projekteinstellungen** → **Skripteigenschaften** → Eigenschaft `KENNWORT` mit dem Kennwort aus Schritt 5 anlegen.
4. Oben die Funktion **einrichten** auswählen, ▶ **Ausführen** drücken und den Zugriff erlauben.
   - Das schaltet auch ein, dass Kunden ihre Formular-Antwort später ändern können.
   - Bei einer Änderung schickt das Skript automatisch eine neue Mail.
   - Das Skript nicht löschen und neu anlegen: Es zählt intern mit, welche Fassung einer Antwort die neueste ist. (Falls doch nötig: Das Programm erkennt neue Fassungen dann an der Uhrzeit, das ist aber **unsicher**.)

### 7. Starten
1. **Start.bat** doppelklicken. Das Fenster offen lassen, Minimieren ist in Ordnung.
2. Damit das Programm nach jedem Neustart von selbst läuft: einmal **Autostart-einrichten.bat** doppelklicken.
3. Es läuft immer nur **ein** Programm gleichzeitig. Ein zweiter Start meldet „läuft schon“ und beendet sich wieder.

## Datenschutz und Sicherheit – bitte lesen

- **Gespeichert wird nur auf deinem PC.** Es gibt keine Cloud und kein Google Drive.
- Damit Claude normale Bestell-Mails verstehen kann, wird der **Text dieser Mails an Anthropic (Claude) geschickt**. Wie lange Anthropic die Daten speichert und wie sie dort verarbeitet werden, steht in den Anthropic-Bedingungen – das habe ich hier nicht geprüft (**unsicher**).
  - Formular-Bestellungen gehen **nicht** an Claude.
  - Werbung und Newsletter gehen **nicht** an Claude.
- Die Formular-Antworten liegen wie bisher auch in Google Forms bzw. im Antworten-Sheet. Das Skript selbst speichert nichts.
- Formular-Mails sind mit dem KENNWORT **unterschrieben**. Das Kennwort selbst steht nicht in der Mail. Gefälschte Formular-Mails werden deshalb erkannt und nicht übernommen.
- Echtheit von Kundenmails: Das Programm liest das Prüfergebnis des Mailservers von office@ (DKIM/DMARC). Fehlt dieses Prüfergebnis beim Anbieter ganz, werden Änderungen trotzdem übernommen. Im Protokoll steht dann „Absender nicht prüfbar“. Ob euer Anbieter diese Prüfung einträgt, weiß ich nicht (**unsicher**). Wer den Namen des eigenen Mailservers kennt, trägt ihn bei der Einrichtung ein. Dann zählt nur dessen Prüfergebnis, und Änderungen ohne bestätigten Absender landen in „Bitte prüfen“.
- Leitet ihr Kundenmails von einer **privaten Adresse** an office@ weiter, tragt diese Adresse bei der Einrichtung unter „eigene Adressen“ ein. Sonst würde die weitergeleitete Mail als eure eigene Bestellung gelten.
- Postfach-Passwort und Claude-Schlüssel stehen in `%APPDATA%\Colline-Bestellungen\einstellungen.json`, **unverschlüsselt**. Deshalb:
  - Den PC mit einem Windows-Passwort schützen.
  - Diese Datei nie weitergeben.
- Der Bestellordner enthält Kundendaten (Name, Telefon, Mail). Behandle ihn deshalb wie Kundendaten (DSGVO): nur an Leute schicken, die ihn brauchen.

## Kosten (Schätzung, unsicher)

Pro Mail, die Claude lesen muss, ca. 2–5 Cent. Formular-Bestellungen und Werbung kosten nichts.

## Wenn etwas nicht klappt

- **„Postfach nicht erreichbar“**: Server, Port oder Passwort prüfen, dann noch einmal **Einrichten.bat** ausführen.
- **„Claude gerade nicht erreichbar“ / „Guthaben aufgebraucht“ / „Zugang ungültig“**: Das Programm wartet und versucht es alle 5 Minuten wieder. Dabei geht keine Mail verloren, und die Reihenfolge der Mails bleibt erhalten.
- **Was genau passiert ist:** steht in `Protokoll.csv` und in `_daten\ablauf.log`.

## Test (für Technik)

`npm test` prüft ohne Internet 43 Fälle, unter anderem:
- Formular: neu, geändert, alter Stand, gefälscht, unbekanntes Produkt, unklare Menge
- Bestell-Mail und Nachmail mit Änderung, Antwort im Mail-Verlauf, Storno
- unklare Mails, erfundenes Produkt, Änderung ohne Bestellnummer
- gefälschter und echter Absender
- Newsletter und ignorierte Mails, Excel-Schutz
- Excel hat das Protokoll offen
- Claude-Störung im Durchlauf, Neustart, zweite Instanz
- HTML-Mail
