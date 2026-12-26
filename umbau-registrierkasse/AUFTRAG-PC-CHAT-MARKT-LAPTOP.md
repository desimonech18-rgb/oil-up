Auftrag: Colline-Kasse (TESTMODUS) auf diesem Windows-Computer einrichten bzw. aktualisieren. Nur ausprobieren, nichts veröffentlichen.

STRENGE REGELN:
- Nichts pushen, nichts committen, nichts veröffentlichen, nichts auf "main" ändern.
- Nichts löschen und nichts überschreiben. Den Ordner "kasse-daten" nie anzeigen, kopieren oder verschicken (dort liegen Schlüssel).
- Andere Ordner nicht anfassen, besonders die Lieferschein-App, "assistent-bot" und "bestell-automatik".
- Nichts in FinanzOnline machen. Keinen Autostart einrichten.
- Nur nach meinem OK installieren. Passwörter gebe ich selbst am Computer ein, nie im Chat.
- Bei Fehlern: Fehlermeldung zeigen, nicht herumprobieren.

SCHRITTE:
1. Frag mich zuerst: Ist dieser Computer der „Haus-PC“ oder der „Markt-Laptop“?
2. Prüfe, ob Node.js (Version 20 oder neuer) und Git da sind. Wenn nicht: mich fragen, dann die LTS-Version von nodejs.org bzw. Git von git-scm.com installieren.
3. Haus-PC: Im Ordner Desktop\Colline-Kasse-Test (falls vorhanden) mit „git pull“ den neuesten Stand vom Branch claude/zen-albattani-8jfcis holen. Der Ordner kasse-daten bleibt dabei unverändert.
   Markt-Laptop: Den Branch claude/zen-albattani-8jfcis von github.com/desimonech18-rgb/oil-up in den NEUEN Ordner Desktop\Colline-Kasse-Markt-Test klonen (nur wenn es den Ordner noch nicht gibt). Falls eine GitHub-Anmeldung kommt, melde ich mich selbst an.
4. Im Unterordner kasse-server: „npm test“ ausführen und das Ergebnis zeigen (erwartet: 31 bestanden, 0 fehlgeschlagen).
5. Markt-Laptop: Bei der ersten Einrichtung als Kassen-ID „COLLINE-MARKT-TEST-1“ verwenden: in kasse-server „node src\cli.js einrichten COLLINE-MARKT-TEST-1“. Das NUR ausführen, wenn kasse-daten\einstellungen.json noch nicht existiert.
6. Start.bat im Ordner kasse-server per Doppelklick starten. Fragt die Windows-Firewall: nur „Private Netzwerke“ erlauben.
7. Mit „ipconfig“ die IPv4-Adresse dieses Computers anzeigen. Ich öffne dann am iPhone/iPad in Safari http://<Adresse>:8417 und gebe den 6-stelligen Code aus dem Kassen-Fenster ein. Für jedes weitere Gerät drücke ich im Kassen-Fenster Enter.
8. Markt-Test ohne Internet: Ich schalte am iPhone den „Persönlichen Hotspot“ ein und verbinde den Laptop damit (iPad ebenfalls). Prüfe, dass Windows dieses Netzwerk als „Privat“ eingestuft hat (sonst blockiert die Firewall). Dann wieder ipconfig, neue Adresse am iPhone öffnen und neu verbinden.
9. Am Ende: kurze Zusammenfassung mit Testergebnis, Adresse, ob das iPhone verbunden ist, und allen Fehlermeldungen. Keine Geheimnisse und keine Inhalte aus kasse-daten.
