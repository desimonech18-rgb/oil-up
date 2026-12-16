# Umbau zur Registrierkasse – Projekt 2027

**Stand:** 16.12.2026 · **Status:** nur Planung

Nichts in diesem Ordner ist in der App aktiv. Die App ist und bleibt bis zum fertigen Umbau ein **Lieferschein, keine Kasse**.

Kennzeichnung:
- **(geprüft)**: steht so in einer offiziellen oder seriösen Quelle (Liste unten).
- **(unsicher)**: muss noch mit der Steuerberatung bzw. beim BMF bestätigt werden.

Diese Unterlage ist **keine Rechts- oder Steuerberatung**. Vor dem Start bitte mit der Steuerberatung durchgehen.

---

## 1. Kurz gesagt

Aus der Lieferschein-App kann eine Registrierkasse werden. Dafür braucht es aber mehr als „Umbenennen“:

- eine **Signatur** von einem zugelassenen Anbieter (A-Trust o. ä.),
- die **Anmeldung in FinanzOnline**,
- **Belege, die nicht mehr gelöscht oder bearbeitet** werden können,
- ein **Datenerfassungsprotokoll (DEP)**, das 7 Jahre aufbewahrt wird,
- **Steuersätze** bei jedem Produkt.

Die einfachste Alternative bleibt eine fertige, gekaufte Registrierkasse. Damit arbeitet ihr jetzt schon. Siehe Abschnitt 8 „Entscheidung“.

---

## 2. Wann ist eine Registrierkasse Pflicht?

- **Grundregel (geprüft):** Pflicht ab **15.000 € Jahresumsatz** im Betrieb, wenn davon **mehr als 7.500 € bar** sind. Laut WKO zählen auch Bankomat- und Kreditkarte vor Ort als „bar“.
- **Belegpflicht (geprüft):** Bei jeder Barzahlung muss ein Beleg ausgegeben werden (§ 132a BAO). Das gilt auch, wenn keine Registrierkassenpflicht besteht.
- **„Kalte-Hände-Regelung“** für Umsätze im Freien, z. B. Markt oder Verkauf von Haus zu Haus: Die Grenze wurde mit 1.1.2026 laut Sekundärquellen von 30.000 € auf **45.000 € netto pro Jahr** angehoben.
  - Die Zahl stammt nicht aus dem Gesetzestext selbst **(unsicher)**.
  - Sie gilt nur für die Umsätze im Freien.
  - Für Christkindlmarkt und Bauernmarkt relevant: mit der Steuerberatung klären.
- **Digitaler Beleg:** Ab Oktober 2026 können Kassenbelege vereinfacht elektronisch übergeben werden (USP). Die Details sind **(unsicher)** und müssen nachgelesen werden.

---

## 3. Was eine österreichische Registrierkasse technisch können muss (RKSV)

| # | Anforderung | Was das für unsere App heißt |
|---|---|---|
| 1 | **Signatur jedes Belegs** über eine registrierte Signatur- bzw. Siegelerstellungseinheit **(geprüft)** | Anschluss an einen Anbieter, z. B. A-Trust „a.sign RK HSM“ (online) oder eine Chipkarte mit Lesegerät |
| 2 | **Verketteter, verschlüsselter Umsatzzähler** (jeder Beleg hängt am vorigen) | Neue Programmlogik nach der BMF-Detailspezifikation |
| 3 | **QR-Code** auf jedem Beleg, mit Kassen-ID, Datum/Uhrzeit, Beträgen nach Steuersatz und Signatur **(geprüft)** | QR-Code im Bon bzw. PDF |
| 4 | **Pflichtangaben am Beleg** **(geprüft)**: Unternehmen, fortlaufende Belegnummer, Datum, Uhrzeit, Menge und Bezeichnung, Betrag, Aufteilung nach Steuersätzen, **Kassenidentifikationsnummer**, QR-Code | Neues Beleg-Layout; Steuersätze in `products.json` |
| 5 | **Startbeleg** bei Inbetriebnahme, **prüfen mit der BMF-Belegcheck-App** **(geprüft)** | Funktion „Kasse in Betrieb nehmen“ |
| 6 | **Monatsbelege** und **Jahresbeleg** (Null-Belege); den Jahresbeleg ausdrucken, prüfen und aufheben | Automatisch, mit Erinnerung. Frist für die Jahresbeleg-Prüfung: **(unsicher, nachlesen)** |
| 7 | **Ausfall der Signatur** (z. B. kein Internet): Belege mit dem Hinweis „Sicherheitseinrichtung ausgefallen“, danach ein signierter Sammelbeleg mit Betrag 0. Länger dauernde Ausfälle in FinanzOnline melden **(geprüft)**. Genaue Fristen **(unsicher)** | Offline-Modus mit Nachsignieren |
| 8 | **Schlussbeleg** bei Außerbetriebnahme, ausdrucken und aufheben **(geprüft)** | Funktion „Kasse außer Betrieb nehmen“ |
| 9 | **Datenerfassungsprotokoll (DEP)**: alle Belege lückenlos, exportierbar, **7 Jahre** aufbewahren | Export-Datei; regelmäßig extern sichern (z. B. USB-Stick oder PC) |
| 10 | **Nichts darf verschwinden:** Belege nicht löschen und nicht ändern. Korrektur nur per **Storno-Beleg** | Die heutigen Funktionen „Bearbeiten“ und „Löschen“ müssen in der Kasse weg |

---

## 4. Was wir brauchen: Personen, Zugänge, Qualifikationen

| Was | Wer / Wo | Bemerkung |
|---|---|---|
| **FinanzOnline-Zugang** des Unternehmens | Daniele oder die Steuerberatung | Zum Registrieren von Signatureinheit und Kasse |
| **Registrierkassen-Zertifikat** (Signatur/Siegel) | Zugelassener Vertrauensdiensteanbieter, z. B. **A-Trust** (registrierkasse@a-trust.at) | Online-HSM (Basic bis 10.000 Signaturen/Jahr, Laufzeit 5 Jahre) oder Chipkarte. **Preis nur auf Anfrage** |
| **Steuerberatung** | Eure Kanzlei | Steuersätze je Produkt (10 % / 20 % / seit 1.7.2026 teils 4,9 %, **welche Produkte genau: unsicher**), Belegtexte, Kalte-Hände, Aufbewahrung |
| **Programmierung** | Claude (ich), plus unabhängige Prüfung wie bisher | Umsetzung nach BMF-Detailspezifikation; Test mit den BMF-Prüfwerkzeugen |
| **Ausbildung / Zertifizierung** | — | Nach meinem Stand verlangt Österreich **keine Zertifizierung der Kassen-Software** und keine besondere Ausbildung. Die Sicherheit kommt über die Signatur und die FinanzOnline-Registrierung. **(unsicher, von der Steuerberatung bestätigen lassen)** |
| **Geräte** | — | Handy/Tablet; Bon- oder A4-Drucker **oder** digitaler Beleg. Bei Chipkarte zusätzlich ein Lesegerät |

---

## 5. Konflikte mit unserem Grundsatz „nur lokal, keine Cloud“

1. **Signatur online:** Die A-Trust-Online-Lösung braucht bei jedem Beleg Internet. Wenn das Netz ausfällt, greift die Ausfall-Regel aus Abschnitt 3, Nr. 7.
   - Alternative: eine **Chipkarte** im Gerät. Wie gut ein Browser bzw. eine Web-App auf Chipkarten zugreifen kann: **(unsicher)**. Eventuell braucht es dafür eine eigene App oder ein kleines Zusatzprogramm am PC.
2. **Aufbewahrung 7 Jahre:** Der reine Browser-Speicher reicht dafür **nicht**, weil der Browser ihn löschen kann. Lösung ohne Cloud:
   - regelmäßiger DEP-Export auf USB-Stick oder PC,
   - eine Erinnerung in der App, wie heute bei der Sicherung.

---

## 6. Was sich in der jetzigen App ändern muss

| Heute (Lieferschein) | In der Kasse |
|---|---|
| Lieferschein bearbeiten / löschen | **Verboten** → nur Storno-Beleg |
| Summe von Hand ändern | Als **Rabatt-Zeile** am Beleg ausweisen |
| Nummer frei eintippbar | Nummer **automatisch, lückenlos je Kasse** (der Gerätebuchstabe wird zur Kassen-ID) |
| Produkte ohne Steuersatz | Jedes Produkt mit **Steuersatz**; Geschenkspackungen ggf. aufgeteilt **(Steuerberatung)** |
| „Bar gegeben“ nur Rechner | Zahlungsart erfassen (bar / Karte) |
| Tagesübersicht (intern) | Monats- und Jahresbelege, DEP-Export |
| Sicherung (JSON) | DEP-Export nach BMF-Format **plus** Sicherung |

**Wichtig:** Lieferschein und Kasse sollten **getrennt** bleiben, z. B. als eigener Modus oder eigene App. So bleibt der Lieferschein für Lieferungen, die später bezahlt werden, weiter möglich.

---

## 7. Fahrplan (Vorschlag)

1. **Jänner 2027:** Termin bei der Steuerberatung, mit den Fragen aus Abschnitt 9.
2. Entscheidung: **gekaufte Kasse** oder **eigene Kasse** (siehe Abschnitt 8).
3. Bei eigener Kasse:
   - Angebot von A-Trust einholen (Online-HSM oder Chipkarte),
   - BMF-Detailspezifikation zur RKSV und die Musterlösungen lesen. A-Trust stellt dazu Material auf GitHub bereit; ob es zur heutigen Fassung passt: **(unsicher)**.
4. Steuersätze in `products.json` eintragen, von der Steuerberatung geprüft.
5. Kassen-Modus programmieren: Signatur, Belegkette, QR-Code, Storno, DEP, Monats-, Jahres- und Schlussbeleg, Ausfall-Modus.
6. Testbetrieb **ohne** echte Registrierung. Belege mit den BMF-Prüfwerkzeugen kontrollieren.
7. Registrierung in FinanzOnline (Signatureinheit + Kasse), Startbeleg erstellen, mit der Belegcheck-App prüfen.
8. Echtbetrieb. Die alte Kasse ordnungsgemäß mit Schlussbeleg außer Betrieb nehmen.

---

## 8. Entscheidung: gekauft oder selbst gebaut?

| | Gekaufte Kasse (wie jetzt) | Eigene Kasse aus dieser App |
|---|---|---|
| Aufwand | gering | hoch (mehrere Wochen Programmierung + Tests) |
| Risiko bei Fehlern | beim Hersteller | **bei euch** (Strafen möglich, siehe USP „Förderungen und Sanktionen“) |
| Kosten | laufende Lizenz | Zertifikat + Steuerberatung, keine Lizenz |
| Passt zu euren Produkten | allgemein | genau auf Colline degli Ulivi zugeschnitten |

Meine Empfehlung: Erst nach dem Gespräch mit der Steuerberatung entscheiden.

---

## 9. Fragen an die Steuerberatung

1. Gilt für den Markt- bzw. Hausverkauf die Kalte-Hände-Regelung (45.000 €)? Brauchen wir dort überhaupt eine Kasse?
2. Welcher Steuersatz gilt für:
   - Olivenöl, Balsamico, Saba, Marmelade, Kräutersalz,
   - Nektar, Orangen, Zitronen, Bergamotte, Clementinen,
   - Geschenkspackungen (gemischt)?
3. Dürfen Lieferschein und Kasse in einer App laufen, wenn sie klar getrennt sind?
4. Wie ist der Ablauf bei Lieferung mit späterer Bezahlung (Lieferschein → Rechnung)?
5. Braucht die eigene Software irgendeine Bestätigung oder Zertifizierung?
6. Welche genauen Fristen gelten für die Jahresbeleg-Prüfung und die Ausfall-Meldung?

---

## 10. Quellen

- [WKO: Registrierkassen- und Belegerteilungspflicht](https://www.wko.at/steuern/registrierkassen-belegerteilungspflicht)
- [USP: Registrierkassen](https://www.usp.gv.at/themen/steuern-finanzen/steuerliche-rechte-und-pflichten/registrierkassen.html)
- [USP: Kassenbelege](https://www.usp.gv.at/themen/steuern-finanzen/steuerliche-rechte-und-pflichten/registrierkassen/kassenbelege.html)
- [USP: Förderungen und Sanktionen](https://www.usp.gv.at/themen/steuern-finanzen/steuerliche-rechte-und-pflichten/registrierkassen/foerderungen-und-sanktionen.html)
- [BMF: Registrierkassen](https://www.bmf.gv.at/themen/steuern/fuer-unternehmen/registrierkassen.html)
- [BMF Handbuch Registrierkassen (FinanzOnline)](https://finanzonline.bmf.gv.at/eLearning/BMF_Handbuch_Registrierkassen.pdf)
- [BMF: Belegcheck / Sicherheitseinrichtung](https://www.bmf.gv.at:443/dam/jcr:bd7ef2e9-aadf-4b4b-a8b5-fd848c028086/BMF-BR-US_Sicherheitseinrichtung_RegK_112016.pdf)
- [RKSV im RIS (BGBl. II 410/2015)](https://www.ris.bka.gv.at/Dokumente/BgblAuth/BGBLA_2015_II_410/BGBLA_2015_II_410.pdf)
- [forvis mazars: Kalte-Hände-Regelung (45.000 €)](https://www.forvismazars.com/at/de/insights/blog-beitraege/registrierkassenpflicht-und-kalte-haende-regelung)
- [USP: Neuer USt-Satz 4,9 %](https://www.usp.gv.at/aktuelles/newsliste/neuer_ustsatz.html)
- [A-Trust: RKSV-Produkte](https://a-trust.at/en/products/cash_register/rksv_portfolio) · [A-Trust RKSV auf GitHub](https://github.com/A-Trust/RKSV) · [A-Trust RK-HSM API](https://docs.a-trust.at/apis/RKHSM/)
