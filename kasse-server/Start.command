#!/bin/bash
# Kassen-Server am Mac starten (Doppelklick im Finder). TESTMODUS.
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js fehlt. Bitte von nodejs.org die LTS-Version installieren und dann erneut starten."
  read -r -p "Enter zum Schließen ..." _
  exit 1
fi
if [ ! -f kasse-daten/einstellungen.json ]; then
  echo "Erste Einrichtung der Testkasse ..."
  node src/cli.js einrichten || { read -r -p "Enter zum Schließen ..." _; exit 1; }
fi
echo "Kassen-Server läuft. Dieses Fenster offen lassen (minimieren ist ok)."
echo "Neues Gerät verbinden: in diesem Fenster Enter drücken."
while true; do
  node src/server.js
  echo
  echo "Der Kassen-Server wurde beendet. Neustart in 5 Sekunden ... (Fenster schließen = Kasse aus)"
  sleep 5
done
