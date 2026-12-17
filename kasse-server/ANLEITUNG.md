# Kassen-Server – Anleitung (TESTSTAND)

> **Wichtig:** Das ist ein **Teststand**. Er arbeitet mit einem **Software-Schlüssel** statt der
> A-Trust-Karte. Solche Belege sind **für das Finanzamt nicht gültig**. Die echte Kasse kommt erst
> nach der Steuerberatung, mit Karte und Anmeldung in FinanzOnline.
> Die Lieferschein-App wird dadurch **nicht** verändert.

## Was ist schon da (Bauschritte 0–2 und 4)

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

## Die Kassen-App (eigene App, getrennt vom Lieferschein)

- **Eigene App** mit eigenem Namen („Kasse“), terrakottafarbener Kopfzeile und dem Abzeichen **KASSE**. Aussehen und Bedienung sind wie beim Lieferschein: Kacheln, Suche, Warenkorb, Rabatt Z/F, „Bar gegeben“ mit Rückgeld.
- Die App läuft **vom Kassen-PC** aus, nicht von GitHub Pages. Die Lieferschein-App bleibt dadurch völlig unberührt. Bilder, Schrift, Grund-Stil und Produktliste werden vom Lieferschein **nur gelesen**.
- **Preise und Steuersätze kommen vom PC.** Das Handy kann keine Preise vorgeben.
- **Kassieren:** Zahlung Bar oder Karte. Beleg: **Drucken** (Standard am Markt), **Zeigen** (groß am Bildschirm mit QR-Code) oder **Senden** (als Bild über WhatsApp, Mail …). Auch nachträglich ist jede Variante möglich; das wird am PC vermerkt.
- **Kein Bearbeiten, kein Löschen.** Im Menü „Belege“ gibt es nur **Stornieren**, das einen Stornobeleg erstellt.
- **Schutz gegen Doppelbelege:** Kommt eine Antwort wegen schlechtem Netz nicht an und man tippt nochmal, entsteht **kein** zweiter Beleg.
- **Notfall:** Ist der PC nicht erreichbar, kann ein **Ersatzbeleg** gedruckt werden. Er wird **automatisch nacherfasst**, sobald die Verbindung wieder da ist. **(unsicher – Steuerberatung, Frage 3)**
- **Trainingsmodus** (zählt nicht zum Umsatz) und **Sonnenmodus** im Menü.
- **Gerät koppeln:** Beim ersten Öffnen fragt die App nach einem 6-stelligen Code. Er steht **nur im Fenster am PC**. Fremde Geräte haben so keinen Zugriff. Der Code gilt 10 Minuten und nur für ein Gerät. Für ein weiteres Gerät im Kassen-Fenster **Enter** drücken. Nach 10 Fehlversuchen wird die Kopplung gesperrt, bis du am PC wieder Enter drückst.

### Offene technische Fragen (Christopher)

1. **Verbindung vom Markt zum PC:** Vorschlag ist das Gratis-Programm **Tailscale** auf PC und Handy. Es baut eine private, verschlüsselte Verbindung, ohne den PC ins offene Internet zu stellen. Damit funktionieren auch „App installieren“ und „Senden“, denn beides braucht eine sichere https-Verbindung. Noch **nicht eingerichtet**, braucht deine Entscheidung.
2. **Bondrucker:** welches Modell (Bluetooth, 58 oder 80 mm)? Derzeit wird über den normalen Druckdialog gedruckt. Bei Bluetooth-Bondruckern am Android-Handy braucht es dafür oft eine Drucker-App, die sich als Druckdienst einklinkt **(je nach Modell unsicher)**.

## Ausprobieren am PC (Windows)

Voraussetzung: Node.js 20 oder neuer (wie bei der Bestell-Automatik).

1. **Selbsttest:** Doppelklick auf `Test.bat`. Wenn dort „fail 0“ steht, ist alles in Ordnung.
2. **Kassen-Server starten:** Doppelklick auf `Start.bat`. Beim ersten Mal wird die Testkasse angelegt. Im Fenster stehen die Adresse und der **Kopplungscode**. Stürzt der Server einmal ab, startet `Start.bat` ihn nach 5 Sekunden neu.
   - Am PC: Browser öffnen, `http://localhost:8417`.
   - Am Handy im selben WLAN: `http://<PC-Adresse>:8417`. Die Adresse des PCs findet man mit `ipconfig`, z. B. 192.168.1.20.
   - Windows fragt beim ersten Start eventuell, ob das Programm ins Netzwerk darf: „Privates Netzwerk“ erlauben.
3. **Nur über Befehle (ohne App):** Zuerst das Kassen-Fenster schließen, denn es darf immer nur ein Programm die Kasse bedienen (sonst kommt eine Fehlermeldung). Dann die Eingabeaufforderung in diesem Ordner öffnen:
   ```
   node src/cli.js einrichten
   node src/cli.js start
   node src/cli.js testverkauf
   node src/cli.js status
   node src/cli.js sicherung E:\
   ```
   `E:\` ist der Laufwerksbuchstabe des USB-Sticks. Bitte bei dir nachschauen.

Weitere Befehle: `storno NR`, `monat`, `export VON BIS ZIEL`, `pruefen`.

**Handy verloren?** `node src/cli.js geraete` zeigt alle verbundenen Geräte. `node src/cli.js geraet-entfernen NR` meldet eines sofort ab. Das geht auch, während der Kassen-Server läuft.

**Geheime Dateien:** In `kasse-daten/` liegen der AES-Schlüssel und der Test-Schlüssel. Sie werden nie angezeigt, nie verschickt und sind nicht im Git. **Den Ordner nicht löschen!**

## Was noch fehlt (nächste Bauschritte)

3. Anbindung der A-Trust-Karte über einen USB-Kartenleser.
4. ~~Kassen-App~~ **erledigt** (siehe oben). Offen bleiben die Verbindung vom Markt (Tailscale) und der Bondrucker.
5. Erinnerungen und Ausdrucke für Start-, Jahres- und Schlussbeleg.
6. Steuersätze je Produkt, erst nach der Steuerberatung.
7. Unabhängige Prüfung, danach Echtstart.

## Hinweise (unsicher, mit Steuerberatung klären)

- **Monatsbelege** werden beim ersten Beleg im neuen Monat nachgeholt. Ob das genügt oder ob sie genau am Monatsende entstehen müssen: **unsicher**. Weil der PC immer läuft, kann später auch ein Zeitplan am Monatsende eingebaut werden.
- **Jahresbeleg bei Ausfall:** Er muss signiert sein. Fällt die Signatur Anfang Jänner aus, wird der Verkauf **nicht blockiert**. Der Jahresbeleg wird dann nachgeholt, sobald die Signatur wieder geht. Ob das zulässig ist: **unsicher**.
- Die **Uhr am PC** muss stimmen. Belege mit Datum in der Zukunft lehnt das BMF-Prüftool ab.
