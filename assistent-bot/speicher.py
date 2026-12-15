"""Gedächtnis, Erinnerungen und Gesprächsverlauf – alles als Dateien im Ordner daten/."""
import json
import os
import uuid
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

DATEN = Path(__file__).parent / "daten"
DATEN.mkdir(exist_ok=True)
GEDAECHTNIS = DATEN / "gedaechtnis.md"
ERINNERUNGEN = DATEN / "erinnerungen.json"
VERLAUF = DATEN / "verlauf.json"
MAX_VERLAUF = 10  # Nachrichten (5 Hin-und-her) – kurz halten spart Geld


def _lies_json(pfad: Path, leer):
    try:
        return json.loads(pfad.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return leer


def _schreib_json(pfad: Path, daten) -> None:
    tmp = pfad.with_suffix(".tmp")
    tmp.write_text(json.dumps(daten, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(pfad)


# --- Gedächtnis ---------------------------------------------------------
def gedaechtnis_lesen() -> str:
    return GEDAECHTNIS.read_text(encoding="utf-8") if GEDAECHTNIS.exists() else ""


def gedaechtnis_merken(eintrag: str) -> None:
    datum = datetime.now().strftime("%d.%m.%Y")
    with GEDAECHTNIS.open("a", encoding="utf-8") as f:
        f.write(f"- {eintrag.strip()} (gemerkt {datum})\n")


def gedaechtnis_vergessen(stichwort: str) -> int:
    stichwort = stichwort.strip()
    if len(stichwort) < 3:  # "" oder "e" würde sonst das ganze Gedächtnis löschen
        return 0
    zeilen = gedaechtnis_lesen().splitlines(keepends=True)
    bleibt = [z for z in zeilen if stichwort.lower() not in z.lower()]
    GEDAECHTNIS.write_text("".join(bleibt), encoding="utf-8")
    return len(zeilen) - len(bleibt)


# --- Erinnerungen -------------------------------------------------------
def erinnerungen() -> list[dict]:
    return _lies_json(ERINNERUNGEN, [])


def erinnerung_neu(zeitpunkt: datetime, text: str, wichtig: bool) -> dict:
    liste = erinnerungen()
    e = {"id": uuid.uuid4().hex[:6], "zeit": zeitpunkt.isoformat(), "text": text, "wichtig": wichtig}
    liste.append(e)
    _schreib_json(ERINNERUNGEN, sorted(liste, key=lambda x: x["zeit"]))
    return e


def erinnerung_loeschen(eid: str) -> bool:
    liste = erinnerungen()
    neu = [e for e in liste if e["id"] != eid]
    _schreib_json(ERINNERUNGEN, neu)
    return len(neu) != len(liste)


def faellige_erinnerungen(jetzt: datetime) -> list[dict]:
    """Gibt fällige zurück. Entfernen erst nach dem Zustellen (erinnerung_loeschen),
    damit bei einem Sendefehler nichts verloren geht."""
    return [e for e in erinnerungen() if datetime.fromisoformat(e["zeit"]) <= jetzt]


# --- Verlauf ------------------------------------------------------------
def verlauf() -> list[dict]:
    return _lies_json(VERLAUF, [])


def verlauf_anhaengen(frage: str, antwort: str) -> None:
    v = verlauf() + [
        {"role": "user", "content": frage},
        {"role": "assistant", "content": antwort},
    ]
    _schreib_json(VERLAUF, v[-MAX_VERLAUF:])


def verlauf_loeschen() -> None:
    _schreib_json(VERLAUF, [])


# --- Kosten -------------------------------------------------------------
KOSTEN = DATEN / "kosten.json"


def _monat() -> str:
    # Gleiche Zeitzone wie der Bot, damit der Monatswechsel zur Ortszeit passiert.
    return datetime.now(ZoneInfo(os.environ.get("ZEITZONE", "Europe/Vienna"))).strftime("%Y-%m")


def kosten_monat() -> float:
    """Geschätzte Kosten dieses Monats in Euro (wird am Monatsersten 0)."""
    d = _lies_json(KOSTEN, {})
    return d.get("euro", 0.0) if d.get("monat") == _monat() else 0.0


def kosten_dazu(euro: float) -> float:
    neu = kosten_monat() + euro
    _schreib_json(KOSTEN, {"monat": _monat(), "euro": round(neu, 4)})
    return neu
