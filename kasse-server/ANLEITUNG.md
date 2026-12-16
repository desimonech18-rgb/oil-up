# Kassen-Server – Anleitung (TESTSTAND)

> **Wichtig:** Das ist ein **Teststand**. Er arbeitet mit einem **Software-Schlüssel** statt der
> A-Trust-Karte. Solche Belege sind **für das Finanzamt nicht gültig**. Die echte Kasse kommt erst
> nach der Steuerberatung, mit Karte und Anmeldung in FinanzOnline.
> Die Lieferschein-App wird dadurch **nicht** verändert.

## Was ist schon da (Bauschritte 0–2)

| Teil | Was es macht |
|---|---|
| Belegkette | Jeder Beleg wird signiert und mit dem vorigen verkettet. Der Umsatzzähler wird verschlüsselt, genau nach den BMF-Vorgaben |
| Belegarten | Start-, Verkaufs-, Storno-, Trainings-, Monats-, Jahres-, Sammel- und Schlussbeleg; Ausfall-Modus |
| Steuersätze | 20 %, 10 %, 13 %, 0 % und **4,9 % bzw. 19 % in „Besonders“**, wie es das BMF seit 1.7.2026 vorgibt |
| DEP | Belegspeicher am PC (`kasse-daten/dep.jsonl`): Neues wird nur angefügt, nichts wird geändert. Jede Veränderung wird beim Start erkannt |
| Export | DEP-Export im BMF-Format für Finanzamt und Finanzpolizei, wahlweise für einen Zeitraum |
| Sicherung | Kopie auf den USB-Stick: schreibgeschützt, mit Prüfsummen, nie überschrieben. Erinnerung nach 7 Tagen, Warnung ab 90 Tagen |

## Geprüft mit den offiziellen BMF-Werkzeugen

- Alle **8 offiziellen BMF-Testszenarien** wurden durch diese Kasse gespielt. Die verschlüsselten Umsatzzähler stimmen **Zeichen für Zeichen** mit der BMF-Beispielausgabe überein.
- Das **BMF-Prüftool** (dasselbe Prüfverfahren wie in FinanzOnline) meldet **0 Fehler**.
- Ein typischer Colline-Ablauf wurde ebenfalls geprüft: Start, Verkauf über 1.000 €, 4,9 %, Training, Storno, Monatswechsel, Ausfall mit Sammelbeleg, Jahresbeleg, Schlussbeleg. Ergebnis: **PASS**.
- Gegenprobe: Ein absichtlich verfälschter Beleg **wird erkannt**.

Selbst wiederholen (braucht Internet und Java): `npm run pruefung-bmf`

## Ausprobieren am PC (Windows)

Voraussetzung: Node.js 20 oder neuer (wie bei der Bestell-Automatik).

1. **Selbsttest:** Doppelklick auf `Test.bat`. Wenn dort „fail 0“ steht, ist alles in Ordnung.
2. **Testkasse anlegen:** Eingabeaufforderung in diesem Ordner öffnen, dann:
   ```
   node src/cli.js einrichten
   node src/cli.js start
   node src/cli.js testverkauf
   node src/cli.js status
   node src/cli.js sicherung E:\
   ```
   `E:\` ist der Laufwerksbuchstabe des USB-Sticks. Bitte bei dir nachschauen.

Weitere Befehle: `storno NR`, `monat`, `export VON BIS ZIEL`, `pruefen`.

**Geheime Dateien:** In `kasse-daten/` liegen der AES-Schlüssel und der Test-Schlüssel. Sie werden nie angezeigt, nie verschickt und sind nicht im Git. **Den Ordner nicht löschen!**

## Was noch fehlt (nächste Bauschritte)

3. Anbindung der A-Trust-Karte über einen USB-Kartenleser.
4. Kasse-Bereich in der App mit gewohntem Aussehen:
   - Bondrucker als Standard am Markt,
   - wahlweise digitaler Beleg (QR-Code oder Weiterschicken),
   - Verbindung Handy ↔ PC, auch vom Markt aus.
5. Erinnerungen und Ausdrucke für Start-, Jahres- und Schlussbeleg.
6. Steuersätze je Produkt, erst nach der Steuerberatung.
7. Unabhängige Prüfung, danach Echtstart.

## Hinweise (unsicher, mit Steuerberatung klären)

- **Monatsbelege** werden beim ersten Beleg im neuen Monat nachgeholt. Ob das genügt oder ob sie genau am Monatsende entstehen müssen: **unsicher**. Weil der PC immer läuft, kann später auch ein Zeitplan am Monatsende eingebaut werden.
- **Jahresbeleg bei Ausfall:** Er muss signiert sein. Fällt die Signatur Anfang Jänner aus, wird der Verkauf **nicht blockiert**. Der Jahresbeleg wird dann nachgeholt, sobald die Signatur wieder geht. Ob das zulässig ist: **unsicher**.
- Die **Uhr am PC** muss stimmen. Belege mit Datum in der Zukunft lehnt das BMF-Prüftool ab.
