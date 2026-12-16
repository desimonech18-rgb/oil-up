# Hardware-Vorschlag (Stand 16.12.2026)

Preise sind Richtwerte aus Preisvergleichen und können sich geändert haben (**unsicher**). Vor dem Kauf bitte beim Händler nachsehen.

## 1. Bondrucker für den Markt (58 mm, Akku, Bluetooth)

| Modell | Preis ca. (brutto) | Für welches Handy | Bemerkung |
|---|---|---|---|
| **Epson TM-P20II**, Bluetooth-Ausführung (Nummer endet auf **…101**) | ca. 226–287 € (Juli 2026) | Android sicher; iPhone **unsicher** | Markengerät, robust. Die WLAN-Ausführung (…111) hat **kein** Bluetooth. Netzteil kostet extra (ca. 55 € netto). |
| **Star Micronics SM-L200** | Listenpreis ca. 346 € (Datum unbekannt), neu oft schwer lieferbar | Android und iPhone (laut Hersteller) | Akku ca. 13 h. Zuletzt bei Galaxus „nicht auf Lager“. |
| Einfacher 58-mm-Bluetooth-Drucker (ESC/POS, No-Name) | ca. 40–80 € (**unsicher**) | nur Android, mit Druck-App (z. B. RawBT) | Günstig, Qualität schwankt. Gut zum Ausprobieren. |

**Wie druckt die Kassen-App?** Die App druckt über die normale „Drucken“-Funktion des Handys.
- **Android:** Mit einer Druck-App wie *RawBT* erscheint der Bondrucker in der Druckauswahl. RawBT ist ein Fremdprogramm (Abo-Modell); es gibt auch eine freie Alternative (open-escpos-print-service).
- **iPhone:** Der Drucker muss AirPrint können, sonst ist eine eigene Anbindung nötig (**unsicher**, für den konkreten Drucker prüfen).

→ **Deshalb zuerst klären:** Welche Handys verwendet ihr am Markt?

## 2. Signatur für den Markt („Signatur mitnehmen“)

Rechtlich sauber und am einfachsten:

- **Zwei Kassen:** die **Haus-Kasse** am PC und eine **Markt-Kasse** auf einem kleinen Laptop. Beide laufen mit demselben Kassen-Programm, jede hat ihre **eigene A-Trust-Signaturkarte** und ihr eigenes Kartenlesegerät.
- Am Markt verbindet sich das Handy mit dem Laptop über dessen WLAN. Dafür braucht es **kein Internet**.
- Wieder daheim überträgt der Laptop automatisch eine **Kopie aller Markt-Belege auf den PC** (Sicherung). Die Markt-Kasse bleibt aber eine eigene Kasse.
- Beide Kassen werden in FinanzOnline gemeldet.

**Einkauf (Richtwerte):**
- 2 × A-Trust a.sign RK CHIP: je ca. 34,80 € (Selbstaktivierung) oder 43,80 € (inkl. Zertifikat), brutto
- 2 × Chipkarten-Lesegerät (USB): Preis noch prüfen (**unsicher**)
- Laptop für den Markt: einen vorhandenen verwenden oder einen gebrauchten kaufen

## 3. Alter USB-Stick an der alten Kasse

Unklar ist, ob das ein Signatur-Stick oder nur ein Sicherungs-Stick ist. **Empfehlung:** Neue A-Trust-Karten kaufen, statt den Stick weiterzuverwenden. Das ist sauber und günstig, und bei älteren A-Trust-Karten steht ohnehin ein Tausch bis Mai 2027 an.

Die alte Kasse wird ordnungsgemäß beendet:
1. Schlussbeleg erstellen.
2. Kasse in FinanzOnline abmelden.
3. Die Daten 7 Jahre aufbewahren.

Die genaue Reihenfolge klärt die Steuerberatung (Frage 6 in der Mail).

## Quellen
- [testbericht.de – Epson TM-P20II (Bluetooth, …101)](https://www.testbericht.de/produkte/epson-tm-p20ii-c31cj99101)
- [testbericht.de – Epson TM-P20II (WLAN, …111)](https://www.testbericht.de/produkte/epson-tm-p20ii-c31cj99111)
- [channelpartner.de – Epson TM-PII-Serie (UVP)](https://www.channelpartner.de/article/3906318/epson-tm-pii-serie-soll-marktposition-festigen.html)
- [Jarltech – Star SM-L200](https://jarltech.com/en/product/1199)
- [Galaxus.at – Star SM-L200](https://www.galaxus.at/en/s1/product/star-micronics-sm-l200-usb-bluetooth-receipt-printers-8782922)
- [RawBT (SourceForge)](https://sourceforge.net/app/rawbt-print-service/android/)
- [open-escpos-print-service (GitHub)](https://github.com/farminos/open-escpos-print-service)
