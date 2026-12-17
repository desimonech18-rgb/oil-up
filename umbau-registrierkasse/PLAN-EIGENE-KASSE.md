# Plan: Eigene Registrierkasse für Colline degli Ulivi

**Stand:** 16.12.2026 · **Status:** nur Plan, noch nichts gebaut
Ergänzt `umbau-registrierkasse/README.md` (Branch `claude/umbau-registrierkasse-1797423063`).

Kennzeichnung:
- **(geprüft)**: steht so in einer offiziellen Quelle (BMF, USP, RIS, WKO, A-Trust), siehe Liste am Ende.
- **(unsicher)**: Quellen sind alt oder widersprechen sich, oder ich habe es nicht gefunden. Vor dem Start klären.

> Hinweis zur Recherche: Die Seiten von BMF, RIS, WKO und A-Trust konnten in meiner Arbeitsumgebung nicht direkt geöffnet werden. Ich habe sie über eine Suche gelesen, die nur auf diese offiziellen Seiten beschränkt war. Den Gesetzestext der RKSV in der heute gültigen Fassung habe ich deshalb **nicht Wort für Wort** gelesen. Wo das wichtig ist, steht **(unsicher)**.
>
> Das ist **keine Rechts- oder Steuerberatung.**

---

## 1. Das Wichtigste in 8 Punkten

1. **Signatur:** Realistisch ist eine **Chipkarte von A-Trust („a.sign RK CHIP“) in einem Kartenleser am PC.** Die Online-Signatur von A-Trust („a.sign RK HSM“) wird laut A-Trust **nur an Partnerfirmen** verkauft, also an Kassenhersteller **(geprüft)**.
2. **Euer PC wird der Kassen-Server:** Karte, Signatur, Belegspeicher (DEP) und Sicherung laufen dort. Das Handy bzw. Tablet mit der gewohnten App ist die Bedien-Oberfläche. A-Trust nennt ausdrücklich das Signieren „in der Einzelkasse oder im Kassennetzwerk“ **(geprüft)**.
3. **Alte Kasse:** Am Umstellungstag einen **Schlussbeleg** erstellen. Das **DEP sichern und 7 Jahre aufbewahren**. Die Außerbetriebnahme **binnen einer Woche in FinanzOnline melden** (Details in Abschnitt 3).
4. **Alte Signaturkarte:** Eine außer Betrieb genommene Karte darf laut BMF-Erlass **im selben Unternehmen wieder verwendet** werden **(geprüft)**. **Aber:** Karten vom Typ **ACOS-ID 2.1** müssen **bis Mai 2027 getauscht** werden. Die WKO nennt den **21. Mai 2027** **(geprüft; die genauen Regeln dazu sind widersprüchlich → unsicher)**. Ist eure alte Karte so eine, lohnt sich die Weiterverwendung nicht.
5. **DEP:** Mindestens **vierteljährlich** auf ein **externes Medium** sichern, z. B. einen USB-Stick oder eine externe Festplatte. Die Sicherung muss **unveränderbar** sein. Bei einer Kontrolle muss das DEP für einen verlangten Zeitraum auf einen Datenträger exportiert werden. **Den Datenträger stellt ihr bereit** **(geprüft)**.
6. **Digitaler Beleg** ist seit **1.10.2026** erlaubt: per QR-Code am Bildschirm, per E-Mail oder per App. Ein Drucker bleibt trotzdem nötig, denn **Kunde und Prüfer können einen Papierbeleg verlangen** **(geprüft)**.
7. **Steuersatz 4,9 %** (seit 1.7.2026) gilt beim Obst laut Quellen nur für **Kern- und Steinobst**. **Zitrusfrüchte, Olivenöl und Marmelade sind dort nicht genannt** **(geprüft, aber die Einstufung je Produkt macht die Steuerberatung)**. In der Kasse wird 4,9 % im Feld „Betrag-Satz-Besonders“ geführt (BGBl. II Nr. 134/2026) **(geprüft)**.
8. **Kosten Hardware:** Karte **ca. 35–44 € einmalig**, Kartenleser, USB-Sticks, eventuell ein Bondrucker. Keine laufende Kassen-Lizenz. Die größten Kosten sind die **Steuerberatung** und die **Programmier- und Testzeit**.

---

## 2. Wie das technisch aussieht (einfach erklärt)

```
 Handy/Tablet (gewohnte App, neuer Bereich "Kasse")
        │   sichere Verbindung (WLAN zu Hause; unterwegs: siehe Frage 1)
        ▼
 Euer PC (läuft immer) ─ Programm "Kassen-Server"
        ├─ Kartenleser mit A-Trust-Karte  → unterschreibt jeden Beleg
        ├─ Belegspeicher (DEP)            → nur anfügen, nie löschen
        ├─ automatische Sicherung         → USB-Stick / externe Platte
        └─ Export-Knopf für Finanzamt/Finanzpolizei
```

- Der **Kassen-Server** ist ein Node.js-Programm wie die Bestell-Automatik: Start per Doppelklick, Autostart unter Windows.
- Der **Lieferschein bleibt unverändert.** Die Kasse wird ein **eigener Bereich** und ändert die Lieferschein-Funktionen nicht.
- **Vorteil Chipkarte am PC:** kein Internet nötig, solange Handy und PC im selben WLAN sind. Keine Abhängigkeit von einem Online-Dienst.
- **Unsicher:** Wenn das Handy den PC nicht erreicht, z. B. am Markt ohne Netz, gilt das vermutlich als **Ausfall der Sicherheitseinrichtung**. Dann kommen Belege mit Hinweis und später ein Sammelbeleg. Ob das bei häufigen Märkten in Ordnung ist: **Frage an die Steuerberatung**. Eventuell gilt dort ohnehin die Kalte-Hände-Regel.

---

## 3. Rechtliche Abläufe im Detail

### 3.1 Signatur (Karte und Anschluss)
| Punkt | Inhalt |
|---|---|
| Produkt | **a.sign RK CHIP inkl. Zertifikat (ACOS-ID 4.1)**, aktiviert von A-Trust, Zertifikat 5 Jahre. Webshop: **43,80 € brutto**. Variante **Selbstaktivierung**: **34,80 € brutto**, braucht die A-Trust-Software „a.sign client“ **(geprüft; ältere Shop-Stände zeigen 29,53–39,55 € → Preis beim Kauf prüfen)** |
| Nächste Kartengeneration | Im Shop als **„Vorbestellung“**, zeitweise „nicht verfügbar“ **(geprüft)**. Vor dem Kauf bei A-Trust fragen, **welche Karte für eine neue Kasse 2027 die richtige ist** |
| Online-Variante | a.sign RK HSM: Basic bis 10.000 Signaturen pro Jahr, 5 Jahre Laufzeit. **Nur für Partner** **(geprüft)** → für uns voraussichtlich nicht erhältlich |
| Anschluss am PC | **USB-Chipkartenleser.** Welches Modell A-Trust empfiehlt und was es kostet: **nicht gefunden (unsicher)** → bei A-Trust nachfragen |
| Wie viele Karten | Eine Karte kann eine Kasse bzw. ein Kassennetzwerk bedienen **(geprüft)**. Eine Ersatzkarte ist sinnvoll, aber nicht Pflicht **(unsicher)** |

### 3.2 Inbetriebnahme und FinanzOnline
1. In FinanzOnline: **Signaturkarte** registrieren, dann die **Kasse** registrieren. Dazu gehören die Kassen-ID und der Kassen-Schlüssel (AES), den unser Programm erzeugt **(geprüft)**.
2. **Startbeleg** erstellen (ein Beleg mit Betrag 0). Mit der **BMF-Belegcheck-App** am Handy prüfen. Das Prüfergebnis zusammen mit dem Startbeleg **aufheben** **(geprüft)**.
3. **Frist: eine Woche.** Die WKO (Jänner 2026) und der BMF-Erlass nennen dafür aber einen **unterschiedlichen Fristbeginn** **(unsicher → Steuerberatung)**.

### 3.3 Laufender Betrieb
| Beleg | Was | Quelle |
|---|---|---|
| **Monatsbeleg** | Am Monatsende ein Null-Beleg, automatisch | (geprüft) |
| **Jahresbeleg** | Der Dezember-Monatsbeleg. **Ausdrucken, mit der Belegcheck-App prüfen, aufheben** | (geprüft) |
| Frist für die Jahresbeleg-Prüfung | Ich habe **„15. Februar“ nicht bestätigt gefunden** | **(unsicher)** |
| **Storno** | Eigener Storno-Beleg. Im QR-Code steht „STO“ statt des Umsatzzählers. Belege nie löschen | (geprüft) |
| **Trainingsbeleg** | Erlaubt, mit „TRA“ markiert. Zählt nicht zum Umsatz | (geprüft) |
| **Ausfall bis 48 h** | Weiterkassieren. Jeder Beleg mit Hinweis „Sicherheitseinrichtung ausgefallen“. Danach ein **Sammelbeleg** | (geprüft) |
| **Ausfall über 48 h** | **Ohne unnötigen Aufschub** in FinanzOnline melden, laut Handbuch in der Regel innerhalb einer Woche. Auch das **Ende** des Ausfalls melden. Ohne Internet gibt es das Papierformular **RK1** | (geprüft; Quellen 2019–2021) |

### 3.4 Pflichtangaben auf jedem Beleg
Unternehmen, Kassen-ID, fortlaufende Belegnummer, Datum und Uhrzeit, Menge und Bezeichnung, Betrag, **Aufteilung nach Steuersätzen**, **QR-Code** mit Signatur **(geprüft)**.
- Bei digitaler Übergabe muss **im System gespeichert werden, wie der Beleg übergeben wurde**: Bildschirm, E-Mail, App oder Papier.
- Ein **Papierbeleg** muss auf Verlangen bis Geschäftsschluss am selben Tag möglich sein **(geprüft)**.

### 3.5 DEP: Speichern, Sichern, Kontrolle
- **Speichern:** Jeder Beleg kommt sofort ins DEP am PC, **nur anfügen, nie ändern**.
- **Sichern (Pflicht):** Mindestens **vierteljährlich**, **unveränderbar**, auf ein externes Medium. Als geeignet nennt das BMF z. B. **schreibgeschützte externe Festplatten, USB-Sticks oder geschützte externe Server** **(geprüft)**.
  - **Mein Vorschlag:** Der PC sichert **täglich automatisch** auf einen USB-Stick.
  - Dazu **jedes Quartal** einen **eigenen Stick**, der danach **weggesperrt** wird.
  - Die Sicherung wird mit einer Prüfsumme gesichert. So fällt jede nachträgliche Änderung auf.
- **Aufbewahrung:** **7 Jahre** (§ 132 BAO) **(geprüft)**.
- **Kontrolle:** Die Prüfer nennen einen Zeitraum. Der Knopf **„DEP exportieren“** am PC schreibt die Datei im BMF-Format auf **euren** Stick **(geprüft)**.
- Hinweis: Ein BMF-Entwurf aus 2026 würde „unveränderbar“ streichen. Ob das in Kraft ist: **(unsicher)**. Wir bauen trotzdem „unveränderbar“.

### 3.6 Alte Kasse und Umstellungstag
1. Alte Kasse: **Schlussbeleg** erstellen und **ausdrucken**. Zusammen mit dem **gesicherten DEP** 7 Jahre aufheben **(geprüft)**.
2. In FinanzOnline: **Außerbetriebnahme der alten Kasse binnen einer Woche melden** **(geprüft)**.
3. **Alte Karte weiterverwenden?** Das geht **nur** wenn alle drei Punkte erfüllt sind:
   - die Karte gehört **euch** und nicht dem Kassenhersteller (bei einer Online-Signatur des Herstellers: nein),
   - sie ist **nicht ACOS-ID 2.1**,
   - ihr Zertifikat ist noch gültig.

   Dann: die Karte in FinanzOnline außer Betrieb nehmen und neu für die neue Kasse registrieren **(Ablauf unsicher → Steuerberatung bzw. A-Trust)**.
4. **Neue Kasse** registrieren und den Startbeleg erstellen und prüfen (siehe 3.2).
5. Das alte Gerät oder dessen DEP-Export muss 7 Jahre **lesbar** bleiben **(unsicher, wie genau)**.

---

## 4. Einkaufsliste

| # | Was | Wo | Preis | Status |
|---|---|---|---|---|
| 1 | a.sign RK CHIP (aktuelle Generation; vorher bei A-Trust fragen) | A-Trust Webshop | 34,80 € (Selbstaktivierung) / 43,80 € (inkl. Zertifikat) brutto | geprüft, Shop-Stand prüfen |
| 2 | USB-Chipkartenleser (von A-Trust empfohlen) | A-Trust / Handel | **nicht gefunden** | unsicher |
| 3 | 2 Ersatz-Sticks plus 4 Quartals-Sticks pro Jahr (oder externe Festplatte) | Handel | nicht recherchiert | — |
| 4 | Drucker für Papierbelege (Bon- oder A4-Drucker) | Handel | nicht recherchiert | Frage 3 |
| 5 | Steuerberatung (Termin) | eure Kanzlei | — | — |
| — | **Beantragen:** nichts extra. FinanzOnline-Zugang des Unternehmens reicht (Daniele oder die Steuerberatung) | FinanzOnline | 0 € | geprüft |

---

## 5. Fragen an die Steuerberatung (gesammelt)

1. **Steuersätze** je Produkt: Olivenöl, Balsamico, Saba, Marmelade, Kräutersalz, Nektar, Orangen, Zitronen, Bergamotte, Clementinen, Geschenkspackungen (gemischt → „Kombiprodukt“?). Gilt irgendwo 4,9 %?
2. **Kalte-Hände-Regel** für Märkte und Verkauf von Haus zu Haus: Brauchen wir dort überhaupt eine Kasse?
3. Gilt eine fehlende Verbindung zwischen Handy und PC-Kassenserver (z. B. am Markt) als **Ausfall der Sicherheitseinrichtung**? Ist das bei regelmäßigem Vorkommen in Ordnung?
4. **Fristbeginn** für Registrierung und Startbeleg-Prüfung („eine Woche“): ab wann genau?
5. **Frist der Jahresbeleg-Prüfung**?
6. Umstellung: genaue **Reihenfolge in FinanzOnline**. Darf die alte Karte in die neue Kasse? Wie lange muss die alte Kasse lesbar bleiben?
7. Dürfen **Lieferschein und Kasse in einer App** laufen, wenn sie klar getrennt sind? Ablauf bei Lieferung mit späterer Bezahlung?
8. Braucht selbst gebaute Kassen-Software eine **Bestätigung oder Zertifizierung**? (Nach meinem Stand nein, **unsicher**.)
9. Ist der 2026-Entwurf zur RKSV (u. a. DEP-Sicherung ohne „unveränderbar“) in Kraft?
10. Pflichtangabe „Art der Belegübermittlung“ beim digitalen Beleg: Wie genau muss sie gespeichert werden?

---

## 5a. Entscheidungen von Christopher (16.12.2026)

- **Verkauf auch auf Märkten.** Das Handy muss den PC also auch unterwegs erreichen, oder der Ausfall-Modus greift (Frage 3 an die Steuerberatung).
- **Belegausgabe:** Am Markt standardmäßig **Bondrucker**. Auf Wunsch des Kunden per Antippen **digital** (QR-Code oder Weiterschicken). Zuhause je nach Fall digital.
- **Alte Kasse:** Laut Christopher steckt dort ein **USB-Stick**. Ob es ein Signatur-Stick (z. B. A-Trust) oder nur ein Sicherungs-Stick ist: **unsicher**, Aufschrift prüfen.
- **PC-Test:** am PC von Christopher erfolgreich durchgeführt (16.12.2026).
- **Markt:** Wunsch von Christopher: Verkäufe sollen am Markt auch ohne Internet gehen und sich automatisch auf den PC übertragen, sobald es wieder Verbindung gibt. Ob das bei regelmäßigen Markttagen rechtlich passt, ist **unsicher** (Frage 3 an die Steuerberatung).
- **Sicherheit:** Schutz für `main` und Zwei-Faktor-Anmeldung richtet Christopher selbst ein. GitHub Pro wird gekauft, danach wird das Projekt privat (sonst ginge die Lieferschein-App offline).
- **Steuerberatung:** Fragen als fertiger Mail-Text in `MAIL-AN-STEUERBERATUNG.md`.
- **Markt-Geräte:** iPhone und iPad zum Kassieren. Die Markt-Kasse läuft auf einem vorhandenen **Windows-Laptop** (Start mit `Start.bat`; Christopher hat keinen Mac, `Start.command` bleibt nur als Reserve), der Bondrucker Epson TM-P20II hängt per USB am Laptop. Am Markt verbinden sich iPhone/iPad und Laptop über den Hotspot des iPhones (funktioniert auch ohne Internet, **unsicher** bis zum Test). Den Drucker erst kaufen, wenn der Laptop-Test geklappt hat.
- **Bot-Master:** Ein geplanter Cloud-Auftrag läuft jeden Montag um 03:13 Uhr. Er prüft Tests, Sicherheit und RKSV-Neuigkeiten und repariert nur auf einem eigenen Branch, mit Prüfer. Auf main kommt nichts ohne Christophers OK.
- **Signaturkarten:** werden erst **nach der Antwort der Steuerberatung** bestellt (Anleitung: `BESTELLUNG-SIGNATURKARTE.md`).
- **Unabhängige Prüfung (16.12.2026): GRÜN** für den Teststand. Die 5 wichtigen Punkte sind behoben. Erinnerungen und Korrekturen sind danach dazugekommen und müssen vor dem Echtbetrieb erneut geprüft werden.
- **Eigene Kassen-App** (nicht in die Lieferschein-App eingebaut), aber auf ihr aufgebaut: gleiches Aussehen, klar unterscheidbar. Umgesetzt als Schritt 4, siehe `kasse-server/ANLEITUNG.md`.
- **Bauen ohne Karte gestartet:** Schritte 0–2 sind im Ordner `kasse-server/` umgesetzt und mit den BMF-Prüfwerkzeugen getestet, siehe `kasse-server/ANLEITUNG.md`.

## 6. Bauschritte (erst nach OK, eigener Branch)

Jeder Schritt wird getestet. `main` und die Lieferschein-App bleiben unberührt, bis ein **eigener Prüfer GRÜN** meldet **und** Christopher ausdrücklich OK sagt. Der Ordner `assistent-bot` wird nicht angefasst.

| Schritt | Inhalt | Ergebnis |
|---|---|---|
| 0 | Neuer Branch `claude/kasse-…`, Grundgerüst „Kassen-Server“ (Node.js, wie Bestell-Automatik) | Programm startet am PC |
| 1 | Belegkette nach BMF-Detailspezifikation: Belegnummer, verschlüsselter Umsatzzähler, Verkettung, QR-Inhalt. **Zuerst mit Test-Schlüssel ohne Karte** | Testbelege, die das BMF-Prüfwerkzeug als korrekt erkennt |
| 2 | DEP-Speicher (nur anfügen), automatische Sicherung auf USB, Export-Knopf | Export-Datei im BMF-Format |
| 3 | Kartenleser-Anbindung (A-Trust-Karte am PC) | echte Signatur im Testmodus |
| 4 | Kasse-Bereich in der App, **gleiches Aussehen**: Warenkorb wie heute, Zahlungsart, Beleg mit QR, Storno, Ausfall-Modus | Bedienung wie gewohnt |
| 5 | Start-, Monats-, Jahres-, Schluss- und Sammelbeleg, Erinnerungen | alle Sonderbelege |
| 6 | Steuersätze in `products.json` (nach Steuerberatung) | korrekte Aufteilung am Beleg |
| 7 | Gesamttest mit BMF-Prüfwerkzeugen; **unabhängige Prüfung** | Prüfbericht GRÜN/ROT |
| 8 | Echtstart: alte Kasse Schlussbeleg → FinanzOnline → neue Kasse registrieren → Startbeleg prüfen | Kasse in Betrieb |

**Stand 16.12.2026:** Die Schritte 0–2 sind erledigt (Teststand ohne Karte). Alle 8 offiziellen BMF-Testszenarien und das BMF-Prüftool melden GRÜN.

---

## 7. Quellen

- [BMF-Erlass Einzelaufzeichnungs-, Registrierkassen- und Belegerteilungspflicht (Findok)](https://findok.bmf.gv.at/findok/resources/pdf/810c6e1a-4470-4978-95b6-58c56cf90856/84683.1.1.pdf) · [ältere Fassung](https://findok.bmf.gv.at/findok/iwg/84/84065/84065.1.pdf)
- [RKSV im RIS (konsolidiert)](https://www.ris.bka.gv.at/geltendefassung.wxe?abfrage=bundesnormen&gesetzesnummer=20009390) · [RKSV-Entwurf 2026](https://www.ris.bka.gv.at/Dokumente/Begut/BEGUT_COO_2026_100_2_1111303/BEGUT_COO_2026_100_2_1111303.pdf)
- [BMF: Änderung der RKSV 2026 (4,9 %)](https://www.bmf.gv.at/rechtsnews/steuern-rechtsnews/neue-verordnungen/2026/%C3%84nderung-der-Registrierkassensicherheitsverordnung.html) · [BMF: USt-Senkung Nahrungsmittel](https://www.bmf.gv.at/rechtsnews/steuern-rechtsnews/aktuelle-infos-und-erlaesse/fachinformationen---umsatzsteuer/umsatzsteuersenkung-auf-ausgewaehlte-nahrungsmittel.html) · [WKO: USt-Senkung](https://www.wko.at/gewerbe-handwerk/lebensmittelgewerbe/mehrwertsteuer-senkung-auf-grundnahrungsmittel)
- [BMF Handbuch Registrierkassen in FinanzOnline (Stand 2021)](https://finanzonline.bmf.gv.at/eLearning/BMF_Handbuch_Registrierkassen.pdf) · [BMF Detailfragen RKSV](https://www.bmf.gv.at/dam/jcr:66a8edac-3dbf-4e67-b768-634ce2e5bb1e/20160905-Detailfragen-RKSV-V1.2.pdf)
- [BMF: Elektronischer Beleg](https://www.bmf.gv.at/public/top-themen/elektronischer-beleg.html) · [USP: Digitaler Beleg](https://www.usp.gv.at/aktuelles/newsliste/digitaler-beleg-statt-kassenzettel.html) · [WKO: Elektronischer Beleg ab 1.10.2026](https://www.wko.at/steuern/elektronischer-beleg-digitale-belegmitnahme-ab-oktober-2026)
- [BMF: Ablauf der Bescheinigung RKSV-Signaturkarten](https://www.bmf.gv.at/public/informationen/ablauf-bescheinigung-rksv-signaturkarten.html) · [WKO: Tausch der Signaturkarte ACOS-ID 2.1](https://www.wko.at/steuern/vorgehensweise-tausch-rksv-signaturkarte) · [WKO: Ablauf Bescheinigung](https://www.wko.at/steuern/ablauf-bescheinigung-rksv-signaturkarten)
- [WKO Broschüre Registrierkassenpflicht (Jänner 2026)](https://www.wko.at/oe/steuern/registrierkassenpflicht-broschuere.pdf) · [USP: Registrierkassen](https://www.usp.gv.at/themen/steuern-finanzen/steuerliche-rechte-und-pflichten/registrierkassen.html)
- [A-Trust RKSV-Portfolio](https://www.a-trust.at/de/produkte/registrierkasse/rksv_portfolio/) · [a.sign RK CHIP inkl. Zertifikat](https://www.a-trust.at/webshop/Details/2021) · [a.sign RK CHIP Selbstaktivierung](https://www.a-trust.at/webshop/Details/3029) · [nächste Kartengeneration](https://a-trust.at/webshop/Details/4111) · [RK-HSM Entwicklerhandbuch](https://www.a-trust.at/docs/rk/asignRKHSMDeveloper_en.pdf)
