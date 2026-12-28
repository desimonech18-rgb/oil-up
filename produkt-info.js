/* Produkt-Infos für das „i“ bei jedem Produkt.
   Quellen: Prospekt und Website von Colline degli Ulivi, Etiketten (Fotos),
   eigene Angaben des Betriebs. Was allgemeines Wissen ist, steht als „Richtwert“
   oder „allgemein“ dabei. Was nicht bekannt ist, steht als „bitte ergänzen“. */
"use strict";

const INFO_OEL_HERKUNFT =
  "Bio, von Hand geerntet, innerhalb von 24 Stunden kalt gepresst (höchstens 27 °C), rein mechanisch ohne chemische Zusätze. " +
  "Aus den Sorten Dolce di Rossano und Carolea, Jahrgangsöl. Säure nur 0,1–0,3 % (EU-Grenze für „nativ extra“: 0,8 %). " +
  "Für 1 Liter braucht man 10–12 kg Oliven.";

const INFO_OEL_ERHITZEN =
  "Ja, man kann es erhitzen – zum Braten, Dünsten, Backen und Grillen. Laut Prospekt hält Olio Extravergine über 210 °C aus. " +
  "Das Öl soll nicht rauchen; Rauch heißt: zu heiß.";

const INFO_OEL_GESUND =
  "Natives Olivenöl extra besteht großteils aus einfach ungesättigten Fettsäuren und enthält natürliche " +
  "Antioxidantien (Polyphenole, Vitamin E). Dadurch ist es beim Erhitzen vergleichsweise stabil und gut zum Kochen geeignet. " +
  "Beim starken Erhitzen gehen Aroma und ein Teil der Polyphenole verloren – darum zusätzlich auch roh genießen (allgemein).";

const INFO_OEL_LAGER =
  "Gut verschlossen, dunkel und kühl lagern (nicht neben dem Herd). Bei Kälte wird Olivenöl trüb und grießig – " +
  "bei Zimmertemperatur wird es wieder klar und verliert dabei nichts an Qualität. " +
  "Mindesthaltbarkeit am Etikett; offen am besten innerhalb von etwa 3 Monaten verbrauchen (Richtwert).";

const INFO_OEL_ALLERGENE =
  "Enthält keines der 14 Hauptallergene, die in der EU gekennzeichnet werden müssen.";

const INFO_AROMA_HERSTELLUNG_ZITRUS =
  "Die Bio-Zitrusfrüchte werden zusammen mit unseren handgepflückten Bio-Oliven gepresst – " +
  "so verbindet sich das Aroma frisch und duftend mit dem Öl. Wenige Tropfen reichen.";

const INFO_AROMA_HERSTELLUNG_KRAUT =
  "Die Bio-Kräuter bzw. Gewürze kommen in unser Bio-Olivenöl extra vergine (genaue Herstellung bitte bestätigen). Wenige Tropfen reichen.";

const INFO_AROMA_ERHITZEN =
  "Kann erhitzt werden wie normales Olivenöl. Das Aroma ist aber hitzeempfindlich – am besten zum Schluss " +
  "über das fertige Gericht geben („final touch“) oder nur sanft erwärmen.";

const INFO_BALS_LAGER =
  "Verschlossen, kühl und dunkel lagern – muss nicht in den Kühlschrank. Essig ist sehr lange haltbar; Datum am Etikett.";

const INFO_BALS_ALLERGENE =
  "Balsamico kann Sulfite enthalten (entstehen bei der Gärung natürlich) – bitte am Etikett prüfen (unsicher).";

const INFO_FRUCHT_BIO =
  "Bio aus Kalabrien, kommt einmal im Jahr. Bio-Zitrusfrüchte dürfen nach der Ernte nicht chemisch behandelt werden – " +
  "die Schale kann man daher reiben oder mitverwenden (vorher heiß waschen).";

const INFO_FRUCHT_LAGER =
  "Nicht bei Zimmertemperatur lagern – kühl und luftig, am besten im Keller. " +
  "Ideal: auf einem Karton auflegen, sodass sich die Früchte nicht berühren. " +
  "Bleiben sie in der Kiste: jeden Tag einmal durchschauen und eine faule Frucht sofort herausnehmen – sonst steckt sie die anderen an. " +
  "Nicht in Plastik einschließen.";

const INFO_FRUCHT_KAELTE =
  "Draußen lagern geht bis etwa −2 °C, wenn die Früchte zugedeckt sind und kein direkter Frost hinkommt – " +
  "unsere Bio-Früchte haben eine gewisse Eigenwärme (Erfahrung aus unserem Betrieb).";

const INFO_GESCHENK_BASIS =
  "Geschenk- und Probierkarton mit kleinen Fläschchen unserer Bio-Öle (laut Prospekt: 5er-, 3er- und 2er-Karton; Flaschengröße je nach Packung bitte prüfen). " +
  "Meistens ist ein normales Bio-Olivenöl extra vergine dabei.";

/* Infos je Produktgruppe. Jede Gruppe: kurz + Abschnitte [Überschrift, Text]. */
const PRODUCT_INFO_GROUPS = {
  "OEL-NATUR": {
    kurz: "Unser Bio-Olivenöl extra vergine – fruchtig-mild, mit frischer, fruchtiger Note.",
    abschnitte: [
      ["Wofür", "Für alles: Salat, Gemüse, Brot, Pasta, Fisch, Fleisch, zum Braten, Backen und Marinieren. Wenige Tropfen verfeinern jedes Gericht."],
      ["Erhitzen", INFO_OEL_ERHITZEN],
      ["Ist Erhitzen in Ordnung?", INFO_OEL_GESUND],
      ["Herkunft & Qualität", INFO_OEL_HERKUNFT],
      ["Allergene", INFO_OEL_ALLERGENE],
      ["Lagerung", INFO_OEL_LAGER],
      ["Größen", "100 ml, 250 ml, 500 ml, 750 ml, 1 Liter und der große 5-Liter-Glaskrug."]
    ]
  },
  "OEL-ZITRONE": {
    kurz: "Bio-Olivenöl mit Zitrone – frisch und spritzig.",
    abschnitte: [
      ["Wofür", "Fisch (z. B. Lachs, weißer Fisch), Karotten-, Kartoffel- und Krautsalat, Pasta, Gebäck, Truthahn und Huhn, Sommersalate, Meeresfrüchtesalat, gekochtes und gedünstetes Gemüse, Nachspeisen und süßes Gebäck. Als „final touch“ auf Weichkäse, Cremesuppen, kaltem Braten, gegrilltem Fleisch und Fisch."],
      ["So wird es gemacht", INFO_AROMA_HERSTELLUNG_ZITRUS],
      ["Erhitzen", INFO_AROMA_ERHITZEN],
      ["Allergene", INFO_OEL_ALLERGENE],
      ["Lagerung", INFO_OEL_LAGER]
    ]
  },
  "OEL-MANDARINE": {
    kurz: "Bio-Olivenöl mit Mandarine – fruchtig-süß.",
    abschnitte: [
      ["Wofür", "Dunkles Fleisch, marinierter Lachs, südostasiatische Gerichte, Sommersalate, grüne Salate, Meeresfrüchtesalate, Huhn. Für Nachspeisen: Schokoladen-Desserts, süßes Gebäck, Vanilleeis, Mascarpone-Desserts, Topfencremen. Als „final touch“ auf Weichkäse, Cremesuppen, kaltem Braten, gegrilltem Fleisch und Fisch."],
      ["So wird es gemacht", INFO_AROMA_HERSTELLUNG_ZITRUS],
      ["Erhitzen", INFO_AROMA_ERHITZEN],
      ["Allergene", INFO_OEL_ALLERGENE],
      ["Lagerung", INFO_OEL_LAGER]
    ]
  },
  "OEL-BERGAMOTTE": {
    kurz: "Bio-Olivenöl mit Bergamotte – die typische Zitrusfrucht Kalabriens.",
    abschnitte: [
      ["Wofür", "Über kräftigen Pecorino oder anderen Hartkäse und Weißbrot träufeln. Zum Würzen von rohem Fisch und Meeresfrüchten, für jede Art von Carpaccio, Tomatensauce, Lammbraten, gedünstetes Gemüse, Tomaten mit Mozzarella, Bruschetta, südostasiatische Gerichte, Kuchen und Süßspeisen."],
      ["So wird es gemacht", INFO_AROMA_HERSTELLUNG_ZITRUS],
      ["Erhitzen", INFO_AROMA_ERHITZEN],
      ["Allergene", INFO_OEL_ALLERGENE],
      ["Lagerung", INFO_OEL_LAGER]
    ]
  },
  "OEL-BASILIKUM": {
    kurz: "Bio-Olivenöl mit Basilikum – Italien pur.",
    abschnitte: [
      ["Wofür", "Tomaten, Salate, Pasta, Frischkäse beträufeln, zum Anbraten, gedünstetes Gemüse, Tomaten mit Mozzarella, Gemüse- und Suppeneintopf, Gulasch, gebratenes Fleisch, Pesto, Saucen (z. B. Tomatensauce), Grillgut bestreichen. Als „final touch“ auf Pizza und Bruschetta mit frischen Tomaten."],
      ["So wird es gemacht", INFO_AROMA_HERSTELLUNG_KRAUT],
      ["Erhitzen", INFO_AROMA_ERHITZEN],
      ["Allergene", INFO_OEL_ALLERGENE],
      ["Lagerung", INFO_OEL_LAGER]
    ]
  },
  "OEL-ROSMARIN": {
    kurz: "Bio-Olivenöl mit Rosmarin – würzig.",
    abschnitte: [
      ["Wofür", "Huhn, Truthahn, Lamm, Ente, Rosmarin-Bratkartoffeln, Rosmarin-Olivenölbrot, Ofenkartoffeln, Pesto, Gulasch. Als „final touch“ auf Pizza, Bruschetta und Tomaten mit Mozzarella."],
      ["So wird es gemacht", INFO_AROMA_HERSTELLUNG_KRAUT],
      ["Erhitzen", INFO_AROMA_ERHITZEN],
      ["Allergene", INFO_OEL_ALLERGENE],
      ["Lagerung", INFO_OEL_LAGER]
    ]
  },
  "OEL-OREGANO": {
    kurz: "Bio-Olivenöl mit Oregano – mediterran.",
    abschnitte: [
      ["Wofür", "In den Pizzateig, Ofenkartoffeln, als „final touch“ auf Pizza und Bruschetta, Tomaten mit Mozzarella, Pesto, Gulasch, Suppeneintopf."],
      ["So wird es gemacht", INFO_AROMA_HERSTELLUNG_KRAUT],
      ["Erhitzen", INFO_AROMA_ERHITZEN],
      ["Allergene", INFO_OEL_ALLERGENE],
      ["Lagerung", INFO_OEL_LAGER]
    ]
  },
  "OEL-CHILI": {
    kurz: "Bio-Olivenöl mit Chili – für die pikante Küche.",
    abschnitte: [
      ["Wofür", "Fleisch und Gemüse, als Saucenbasis, zum Bestreichen von Grillgut, zum Einlegen oder Anbraten, Pizza, Pasta, Bohnen, Gemüsesuppen. Als „final touch“ auf Pizza und Bruschetta mit Kapern und Oliven."],
      ["Schärfe", "Pikant – erst wenig nehmen und abschmecken."],
      ["So wird es gemacht", INFO_AROMA_HERSTELLUNG_KRAUT],
      ["Erhitzen", "Kann erhitzt werden, eignet sich auch zum Anbraten. Für das volle Aroma zusätzlich zum Schluss darüber geben."],
      ["Allergene", INFO_OEL_ALLERGENE],
      ["Lagerung", INFO_OEL_LAGER]
    ]
  },
  "OEL-KNOBLAUCH-CHILI": {
    kurz: "Bio-Olivenöl mit Knoblauch und Chili – kräftig und pikant.",
    abschnitte: [
      ["Wofür", "Ideal für Spaghetti aglio e olio, als Saucenbasis, als „final touch“ auf Pizza, zum Bestreichen von Grillgut, Rumpsteak, Lamm, Wild, Gemüsesuppen und Gemüseaufläufe."],
      ["Schärfe", "Pikant – erst wenig nehmen und abschmecken."],
      ["So wird es gemacht", INFO_AROMA_HERSTELLUNG_KRAUT],
      ["Erhitzen", "Kann erhitzt werden. Knoblauch nicht zu heiß werden lassen, sonst wird er bitter (allgemein)."],
      ["Allergene", INFO_OEL_ALLERGENE],
      ["Lagerung", INFO_OEL_LAGER]
    ]
  },
  "OEL-SCHWARZER-TRUEFFEL": {
    kurz: "Bio-Olivenöl mit schwarzem Trüffel – edel und erdig.",
    abschnitte: [
      ["Wofür", "Zum Verfeinern: Parmesan-Trüffeldip, Linguine, Spaghetti, Rührei, Lachs-Carpaccio, Pilzsalate, Kartoffelpüree, Risotto."],
      ["Erhitzen", "Kann erhitzt werden, das Trüffelaroma ist aber sehr hitzeempfindlich – am besten erst zum Schluss über das fertige, warme Gericht."],
      ["Allergene", "Keine Hauptallergene bekannt – genaue Zutaten bitte am Etikett prüfen (unsicher)."],
      ["Lagerung", INFO_OEL_LAGER]
    ]
  },
  "OEL-WEISSER-TRUEFFEL": {
    kurz: "Bio-Olivenöl mit weißem Trüffel – die feinste Trüffelnote.",
    abschnitte: [
      ["Wofür", "Zum Verfeinern: Parmesan-Trüffeldip, Linguine, Spaghetti, Rührei, Lachs-Carpaccio, Pilzsalate, Kartoffelpüree, Fleisch-, Fisch-, Nudel- und Pilzgerichte, Kartoffelsuppe."],
      ["Erhitzen", "Kann erhitzt werden, das Trüffelaroma ist aber sehr hitzeempfindlich – am besten erst zum Schluss über das fertige, warme Gericht."],
      ["Allergene", "Keine Hauptallergene bekannt – genaue Zutaten bitte am Etikett prüfen (unsicher)."],
      ["Lagerung", INFO_OEL_LAGER]
    ]
  },
  "OEL-SAFRAN": {
    kurz: "Bio-Olivenöl mit Safran – aromatisch und herzhaft.",
    abschnitte: [
      ["Wofür", "Paella, Risotto, Reis-, Fleisch-, Fisch-, Nudel- und Polentagerichte. Safran gibt den Speisen eine exklusive, herzhafte Note."],
      ["So wird es gemacht", INFO_AROMA_HERSTELLUNG_KRAUT],
      ["Erhitzen", "Kann erhitzt werden und gut mitgekocht werden (z. B. im Risotto). Für mehr Aroma zusätzlich zum Schluss ein paar Tropfen."],
      ["Allergene", INFO_OEL_ALLERGENE],
      ["Lagerung", INFO_OEL_LAGER]
    ]
  },
  "OEL-NOVELLO": {
    kurz: "Novello – Bio-Olivenöl extra vergine der neuen Ernte, im dunklen Glaskrug mit Henkel.",
    abschnitte: [
      ["Wofür", "Roh genießen: auf frischem Brot, Bruschetta, Salat, über Suppen, Hülsenfrüchte, gegrilltes Gemüse oder Fisch."],
      ["Erhitzen", "NICHT erhitzen – nur roh verwenden. Das ist bei unseren Ölen die einzige Ausnahme."],
      ["Gut zu wissen", "„Novello“ heißt „das Neue“: frisch gepresstes Öl der neuen Ernte, besonders intensiv und fruchtig. Am besten in den ersten Monaten genießen, solange es frisch ist (allgemein)."],
      ["Allergene", INFO_OEL_ALLERGENE],
      ["Lagerung", "Dunkel und kühl, gut verschlossen. Bei Kälte trüb – bei Zimmertemperatur wieder klar."]
    ]
  },
  "ORCIO-NOVELLO": {
    kurz: "Novello im bunt bemalten Keramikkrug (ital. „Orcio“) – Bio-Olivenöl extra vergine aus ökologischem Landbau.",
    abschnitte: [
      ["Wofür", "Roh genießen: auf frischem Brot, Bruschetta, Salat, über Suppen, Hülsenfrüchte oder Fisch. Der Krug ist ein schönes Geschenk."],
      ["Erhitzen", "NICHT erhitzen – nur roh verwenden."],
      ["Gut zu wissen", "Öl der neuen Ernte, besonders intensiv und fruchtig. Die Keramik schützt das Öl vor Licht. Am besten in den ersten Monaten genießen (allgemein)."],
      ["Allergene", INFO_OEL_ALLERGENE],
      ["Lagerung", "Dunkel und kühl, gut verschlossen."]
    ]
  },
  "OEL-VIEDELLOLIO": {
    kurz: "„Vie dell'olio“ – Olio Extravergine, Limited Edition in der schwarzen Flasche mit goldener Schrift.",
    abschnitte: [
      ["Wofür", "Als besondere Flasche am besten roh: zu Brot, Salat, Carpaccio, über fertige Gerichte. Sehr schönes Geschenk."],
      ["Erhitzen", "Kann erhitzt werden – als Spezialität ist es aber schade darum."],
      ["Gut zu wissen", "Der Anhänger (italienisch) spricht von der „Feier des alten Geschmacks des Mittelmeers“. Sorte und Herkunft: noch nicht bekannt."],
      ["Allergene", INFO_OEL_ALLERGENE],
      ["Lagerung", INFO_OEL_LAGER]
    ]
  },
  "BALS-WEISS": {
    kurz: "Weißer Bio-Balsamico – hell, mild und fruchtig (genaue Bezeichnung siehe Etikett).",
    abschnitte: [
      ["Wofür", "Passt ausgezeichnet zu rohem Gemüse, Fisch und Meeresfrüchten, ein angenehmes Würzmittel zu allen Sommergerichten. Eine besondere Zutat beim Kochen oder roh als Dressing. Statt Weinessig verwenden."],
      ["Erhitzen", "Ja, man kann damit kochen (z. B. zum Ablöschen). Für das frische Aroma lieber roh oder zum Schluss."],
      ["Gut zu wissen", "Färbt helle Speisen nicht braun – ideal für helle Salate und Saucen."],
      ["Allergene", INFO_BALS_ALLERGENE],
      ["Lagerung", INFO_BALS_LAGER]
    ]
  },
  "BALS-SILVER6": {
    kurz: "Bio Aceto Balsamico di Modena „Silver“ – 6 Jahre gereift.",
    abschnitte: [
      ["Wofür", "Perfekt als Würzmittel zu Fleisch (kurz vor dem Servieren), für kräftige Blattsalate und den täglichen Gebrauch."],
      ["Erhitzen", "Nicht lange mitkochen – am besten zum Schluss darüber geben."],
      ["Gut zu wissen", "Mehrere Jahre in Holzfässern gereift: dunkelbraun, würzig-rauchiger Duft, würzig mit süßer Note."],
      ["Allergene", INFO_BALS_ALLERGENE],
      ["Lagerung", INFO_BALS_LAGER]
    ]
  },
  "BALS-GOLD10": {
    kurz: "Bio Aceto Balsamico di Modena „Gold“ – 10 Jahre gereift, Top-Liga.",
    abschnitte: [
      ["Wofür", "Ein wunderbares Würzmittel zu Fleisch, noch besser zu gereiftem Käse oder Obst, Speiseeis, Saucen, Reis, Suppen, Eiern, kurz angebratenem oder gegrilltem Fleisch oder Fisch, zu gekochtem und rohem Gemüse."],
      ["Erhitzen", "Nicht mitkochen – tropfenweise über das fertige Gericht."],
      ["Gut zu wissen", "Vollmundig und samtweich, leuchtend dunkelbraun, Duft würzig-rauchig, süß und sauer. Jahrelang in Fässern aus Akazie, Eiche, Kastanie, Kirsch- und Maulbeerbaum gereift – dem teuren Aceto Balsamico Tradizionale sehr ähnlich."],
      ["Allergene", INFO_BALS_ALLERGENE],
      ["Lagerung", INFO_BALS_LAGER]
    ]
  },
  "BALS-SABA": {
    kurz: "„Saba“ – gekochter Bio-Traubenmost, süß und konzentriert.",
    abschnitte: [
      ["Wofür", "Ideal für süße Nachspeisen, Eis, über Joghurt, perfekt zu gekochtem Gemüse, Käse und zum Verfeinern von Suppen und Saucen. Auch zu Polenta."],
      ["Erhitzen", "Ja, kann mitgekocht werden (Saucen, Glasuren)."],
      ["Gut zu wissen", "Kein Essig: Traubenmost wird lange bei niedriger Temperatur eingekocht – darum süß statt sauer."],
      ["Allergene", "Keine Hauptallergene bekannt – Sulfite bitte am Etikett prüfen (unsicher)."],
      ["Lagerung", INFO_BALS_LAGER]
    ]
  },
  "BALS-CREMA": {
    kurz: "Bio Bal Crema – cremige Balsamico-Creme.",
    abschnitte: [
      ["Wofür", "Perfekt zum Dekorieren. Hebt den Geschmack von Fisch und Meeresfrüchten, Fleisch, Käse, Speiseeis, Obst und saisonalem Gemüse hervor."],
      ["Erhitzen", "Nicht nötig – kalt verwenden, direkt aus der Flasche."],
      ["Gut zu wissen", "Ohne Konservierungsstoffe und Lebensmittel-Farbstoffe. Pflanzliche Stärke macht sie cremig. Woraus die Stärke ist, bitte am Etikett prüfen (unsicher)."],
      ["Allergene", INFO_BALS_ALLERGENE],
      ["Lagerung", "Verschlossen, kühl und dunkel. Nach dem Öffnen kann sie im Kühlschrank etwas dicker werden (allgemein)."]
    ]
  },
  "BALS-EXTRA25": {
    kurz: "Extravecchio 25 Jahre – Aceto Balsamico Tradizionale di Modena D.O.P.",
    abschnitte: [
      ["Wofür", "Nur tropfenweise: auf Parmesan, Erdbeeren, Vanilleeis, gegrilltes Fleisch, Risotto oder Carpaccio – kurz vor dem Servieren."],
      ["Erhitzen", "Nie kochen – nur roh, tropfenweise."],
      ["Gut zu wissen", "Mindestens 25 Jahre gereift. Eine hochwertige Würze, deren Wurzeln bis zur Herzogsfamilie d'Este zurückreichen – ein Symbol der modenesischen Gastronomie. D.O.P. = geschützte Ursprungsbezeichnung."],
      ["Allergene", INFO_BALS_ALLERGENE],
      ["Lagerung", "Verschlossen, kühl und dunkel – praktisch unbegrenzt haltbar."]
    ]
  },
  "GIFT-A": {
    kurz: "5er-Geschenkkarton mit 100-ml-Fläschchen.",
    abschnitte: [
      ["Inhalt", "Zitrone, Oregano, Olivenöl (normal), Rosmarin, Knoblauch & Chili."],
      ["Gut zu wissen", INFO_GESCHENK_BASIS + " Zu jeder Sorte: beim jeweiligen Öl auf „i“ tippen."],
      ["Erhitzen", "Alle Öle darin kann man erhitzen. Die Aromaöle am besten zum Schluss über das Gericht."],
      ["Allergene", INFO_OEL_ALLERGENE]
    ]
  },
  "GIFT-B": {
    kurz: "5er-Geschenkkarton mit 100-ml-Fläschchen.",
    abschnitte: [
      ["Inhalt", "Mandarine, Chili, Olivenöl (normal), Basilikum, Bergamotte."],
      ["Gut zu wissen", INFO_GESCHENK_BASIS + " Zu jeder Sorte: beim jeweiligen Öl auf „i“ tippen."],
      ["Erhitzen", "Alle Öle darin kann man erhitzen. Die Aromaöle am besten zum Schluss über das Gericht."],
      ["Allergene", INFO_OEL_ALLERGENE]
    ]
  },
  "GIFT-GROSS": {
    kurz: "Große Geschenkspackung – 5 Flaschen.",
    abschnitte: [
      ["Inhalt", "Rosmarin, Basilikum, Balsamico weiß, Mandarine, Olivenöl (normal, ¼ Liter)."],
      ["Gut zu wissen", "Schönes Geschenk zum Aufstellen in der Küche. Zu jeder Sorte: beim jeweiligen Produkt auf „i“ tippen."],
      ["Allergene", "Öle: keine Hauptallergene. Balsamico kann Sulfite enthalten – bitte am Etikett prüfen (unsicher)."]
    ]
  },
  "GIFT-E": {
    kurz: "3er-Geschenkkarton mit Balsamico und Olivenöl.",
    abschnitte: [
      ["Inhalt", "Aceto Balsamico Gold, Aceto Balsamico Silber und Olivenöl (normal), je 0,10 Liter."],
      ["Gut zu wissen", "Das Bild ist ein Symbolfoto. Zu jeder Sorte: beim jeweiligen Produkt auf „i“ tippen."],
      ["Allergene", "Öl: keine Hauptallergene. Balsamico kann Sulfite enthalten – bitte am Etikett prüfen (unsicher)."]
    ]
  },
  "GIFT-F": {
    kurz: "2er-Geschenkkarton mit Balsamico und Olivenöl.",
    abschnitte: [
      ["Inhalt", "Aceto Balsamico Gold und Olivenöl (normal), je 0,10 Liter."],
      ["Gut zu wissen", "Das Bild ist ein Symbolfoto. Zu jeder Sorte: beim jeweiligen Produkt auf „i“ tippen."],
      ["Allergene", "Öl: keine Hauptallergene. Balsamico kann Sulfite enthalten – bitte am Etikett prüfen (unsicher)."]
    ]
  },
  "GIFT-3ER": {
    kurz: "3er-Geschenkkarton.",
    abschnitte: [
      ["Inhalt (laut Foto)", "Auf dem Foto, an den Verschlussfarben erkannt: Oregano (hellblau), Olivenöl normal (schwarz), Zitrone (gelb). Ob jede 3er-Packung gleich bestückt ist, bitte prüfen."],
      ["Gut zu wissen", INFO_GESCHENK_BASIS],
      ["Verschlussfarben", "Schwarz = Olivenöl · Gelb = Zitrone oder Rosmarin · Hellblau = Oregano · Gold = Basilikum · Orange = Mandarine · Dunkelrot = Chili · Dunkelgrau = Bergamotte · Dunkelblau = Knoblauch & Chili (laut Prospekt)."],
      ["Allergene", INFO_OEL_ALLERGENE]
    ]
  },
  "GIFT-2ER": {
    kurz: "2er-Geschenkkarton.",
    abschnitte: [
      ["Inhalt (laut Foto)", "Auf dem Foto, an den Verschlussfarben erkannt: Mandarine (orange) und Olivenöl normal (schwarz). Ob jede 2er-Packung gleich bestückt ist, bitte prüfen."],
      ["Gut zu wissen", INFO_GESCHENK_BASIS],
      ["Verschlussfarben", "Schwarz = Olivenöl · Gelb = Zitrone oder Rosmarin · Hellblau = Oregano · Gold = Basilikum · Orange = Mandarine · Dunkelrot = Chili · Dunkelgrau = Bergamotte · Dunkelblau = Knoblauch & Chili (laut Prospekt)."],
      ["Allergene", INFO_OEL_ALLERGENE]
    ]
  },
  "NEKTAR-BERGAMOTTO": {
    kurz: "Bergamotte-Nektar – aus kalabrischen Bergamotten.",
    abschnitte: [
      ["Zutaten (Etikett)", "Bergamottesaft, Wasser (50 %), Zucker (7,2 %)."],
      ["Wofür", "Pur oder mit Wasser bzw. Mineralwasser verdünnt, in Tee, für Cocktails und Spritz, in Dressings oder Desserts."],
      ["Nährwert (Etikett)", "Pro 100 ml: Kohlenhydrate 16,51 g, davon Zucker 4,80 g, Fett 0,25 g, Salz 0,002 g. Achtung: Zucker-Wert passt nicht zur Zutatenliste (7,2 % Zucker) – bitte am Etikett prüfen."],
      ["Allergene", "Keine Hauptallergene laut Zutatenliste."],
      ["Lagerung", "Vor Gebrauch gut schütteln. Kühl und trocken lagern. Nach dem Öffnen in den Kühlschrank und zügig verbrauchen (Richtwert)."]
    ]
  },
  "NEKTAR-BERGA100": {
    kurz: "Bergamotte-Nektar 100 % – reiner Bergamottesaft mit Fruchtfleisch.",
    abschnitte: [
      ["Zutaten (Etikett)", "Bergamottesaft mit Fruchtfleisch – ohne Wasser und ohne Zucker."],
      ["Wofür", "Sehr herb-sauer: mit Wasser verdünnen, in Tee, Cocktails, Dressings, zum Kochen statt Zitronensaft."],
      ["Nährwert (Etikett)", "Pro 100 ml: 41 kcal, Kohlenhydrate 10,77 g, davon Zucker 2,50 g, Ballaststoffe 0,98 g, Fett 0,09 g."],
      ["Allergene", "Keine Hauptallergene laut Zutatenliste."],
      ["Lagerung", "Vor Gebrauch gut schütteln. Kühl und trocken lagern. Nach dem Öffnen in den Kühlschrank und zügig verbrauchen (Richtwert)."]
    ]
  },
  "NEKTAR-GRANATAPFEL": {
    kurz: "Granatapfelsaft – 100 % Direktsaft, naturtrüb.",
    abschnitte: [
      ["Zutaten (Etikett)", "Granatapfelsaft pur, 100 % Direktsaft, naturtrüb, aus sonnengereiften Granatäpfeln gepresst. Ohne Konservierungsmittel."],
      ["Wofür", "Pur, verdünnt, in Smoothies, Cocktails, Dressings oder über Desserts."],
      ["Nährwert (Etikett)", "Pro 100 ml: 54 kcal, Kohlenhydrate 13,30 g, davon Zucker 12,7 g, Fett 0,29 g."],
      ["Allergene", "Keine Hauptallergene laut Zutatenliste."],
      ["Lagerung", "Kühl lagern. Nach dem Öffnen in den Kühlschrank und zügig verbrauchen (Richtwert)."]
    ]
  },
  "ORANGENMARMELADE": {
    kurz: "Orangen-Marmelade aus Kalabrien (ob Bio: bitte am Etikett prüfen).",
    abschnitte: [
      ["Wofür", "Zum Frühstück, zu Käse (z. B. Pecorino), als Kuchenfüllung, für Glasuren zu Ente oder Schwein (allgemein)."],
      ["Zutaten", "Siehe Etikett am Glas."],
      ["Lagerung", "Ungeöffnet kühl und dunkel. Nach dem Öffnen im Kühlschrank aufbewahren und mit sauberem Löffel entnehmen (allgemein)."]
    ]
  },
  "KRAEUTERSALZ": {
    kurz: "Kräutersalz mit vielen Kräutern.",
    abschnitte: [
      ["Zutaten (Etikett, lesbarer Teil)", "Thymian, Lavendel, Basilikum, Rosmarin, Majoran, Lauch, Kümmel, Pfeffer, Estragon, Karotte, Schnittlauch, Knoblauch – und weitere (Etikett nicht ganz lesbar)."],
      ["Wofür", "Salate, Gemüse, Kartoffeln, Eier, Fleisch, Fisch, Kräuterbutter, Dips, Brot mit Olivenöl."],
      ["Allergene", "Sellerie (ein Hauptallergen) ist im lesbaren Teil nicht dabei – bitte das ganze Etikett prüfen (unsicher)."],
      ["Lagerung", "Trocken und gut verschlossen. Mindesthaltbarkeit siehe Etikett."]
    ]
  },
  "KISTE-OEL-1L-12": {
    kurz: "12er-Karton: 12 × 1 Liter Bio-Olivenöl extra vergine.",
    abschnitte: [
      ["Wofür", "Für den Vorrat, für Familien, Gastronomie oder zum Aufteilen. Infos zum Öl: beim Bio-Olivenöl auf „i“ tippen."],
      ["Erhitzen", INFO_OEL_ERHITZEN],
      ["Lagerung", INFO_OEL_LAGER]
    ]
  },
  "KISTE-BALS-WEISS-500-6": {
    kurz: "6er-Karton: 6 × 500 ml Bio Balsamico weiß.",
    abschnitte: [
      ["Wofür", "Zu rohem Gemüse, Fisch, Meeresfrüchten, Sommergerichten, als Dressing. Mehr: beim Balsamico weiß auf „i“ tippen."],
      ["Allergene", INFO_BALS_ALLERGENE],
      ["Lagerung", INFO_BALS_LAGER]
    ]
  },
  "KISTE-OEL-ZITRONE-750-6": {
    kurz: "6er-Karton: 6 × 750 ml Bio-Olivenöl mit Zitrone.",
    abschnitte: [
      ["Wofür", "Fisch, Salate, Gemüse, Gebäck. Mehr: beim Zitronenöl auf „i“ tippen."],
      ["Erhitzen", INFO_AROMA_ERHITZEN],
      ["Lagerung", INFO_OEL_LAGER]
    ]
  },
  "FRUIT-BIO-ORANGEN": {
    kurz: "Bio-Orangen aus Kalabrien – 8-kg-Kiste.",
    abschnitte: [
      ["Gut zu wissen", INFO_FRUCHT_BIO],
      ["Wofür", "Frisch essen, frisch gepresster Saft, Salat (Orange mit Fenchel und Olivenöl), Marmelade, Kuchen, Schale gerieben."],
      ["Lagerung", INFO_FRUCHT_LAGER],
      ["Kälte / draußen", INFO_FRUCHT_KAELTE],
      ["Wie lange halten sie?", "Kühl gelagert und täglich durchgeschaut mehrere Wochen (Richtwert, je nach Frische)."]
    ]
  },
  "FRUIT-BIO-CLEMENTINEN": {
    kurz: "Bio-Clementinen aus Kalabrien – 8-kg-Kiste.",
    abschnitte: [
      ["Gut zu wissen", INFO_FRUCHT_BIO + " Leicht zu schälen."],
      ["Wofür", "Frisch essen, für Kinder, Obstsalat, Saft."],
      ["Lagerung", INFO_FRUCHT_LAGER],
      ["Kälte / draußen", INFO_FRUCHT_KAELTE],
      ["Wie lange halten sie?", "Etwas kürzer als Orangen – kühl gelagert und täglich durchgeschaut etwa 2 Wochen (Richtwert). Welke Blätter sind normal und sagen nichts über die Frucht aus."]
    ]
  },
  "FRUIT-BIO-ZITRONEN": {
    kurz: "Bio-Zitronen aus Kalabrien – 8-kg-Kiste.",
    abschnitte: [
      ["Gut zu wissen", INFO_FRUCHT_BIO],
      ["Wofür", "Saft, Schale für Kuchen und Risotto, Limoncello, Fisch, Tee, Dressing mit Olivenöl."],
      ["Lagerung", INFO_FRUCHT_LAGER],
      ["Kälte / draußen", INFO_FRUCHT_KAELTE],
      ["Wie lange halten sie?", "Kühl gelagert und täglich durchgeschaut mehrere Wochen (Richtwert)."]
    ]
  },
  "FRUIT-BIO-BERGAMOTTE": {
    kurz: "Bio-Bergamotten aus Kalabrien – 3-kg-Kiste.",
    abschnitte: [
      ["Gut zu wissen", INFO_FRUCHT_BIO + " Der Großteil der Bergamotten weltweit kommt aus Kalabrien; ihr Öl gibt dem Earl-Grey-Tee sein Aroma (allgemein)."],
      ["Wofür", "Roh eher zu herb-sauer zum Essen. Ideal für Saft (verdünnt), geriebene Schale in Kuchen und Desserts, Marmelade, Likör, Tee, Fisch und Salat-Dressing."],
      ["Lagerung", INFO_FRUCHT_LAGER],
      ["Kälte / draußen", INFO_FRUCHT_KAELTE],
      ["Wie lange halten sie?", "Kühl gelagert und täglich durchgeschaut etwa 2–3 Wochen (Richtwert)."]
    ]
  }
};

/* Welche Gruppe gehört zu welcher Produkt-ID (längster passender Anfang gewinnt) */
const PRODUCT_INFO_ALIAS = {
  "GIFT-C": "GIFT-3ER",
  "GIFT-D": "GIFT-2ER", "GIFT-G": "GIFT-2ER"
};

function productInfoFor(id) {
  if (!id) return null;
  if (PRODUCT_INFO_ALIAS[id]) return PRODUCT_INFO_GROUPS[PRODUCT_INFO_ALIAS[id]];
  let best = null;
  for (const key of Object.keys(PRODUCT_INFO_GROUPS)) {
    if ((id === key || id.startsWith(key + "-") || id.startsWith(key)) && (!best || key.length > best.length)) best = key;
  }
  return best ? PRODUCT_INFO_GROUPS[best] : null;
}
