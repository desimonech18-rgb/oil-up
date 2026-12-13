"""Deine Sprachnachrichten in Text umwandeln (faster-whisper, offline)."""
import io
import logging
from pathlib import Path

log = logging.getLogger(__name__)
# Das Spracherkennungs-Modell bleibt im Bot-Ordner, nicht irgendwo im Benutzerprofil.
MODELL_ORDNER = Path(__file__).parent / "modelle"
_modell = None


def verfuegbar() -> bool:
    try:
        import faster_whisper  # noqa: F401
        return True
    except ImportError:
        return False


def transkribiere(ogg_bytes: bytes) -> str | None:
    global _modell
    try:
        from faster_whisper import WhisperModel
        if _modell is None:
            # "small" läuft auf normalen PCs ohne Grafikkarte; beim ersten Mal ca. 500 MB Download.
            _modell = WhisperModel(
                "small", device="cpu", compute_type="int8", download_root=str(MODELL_ORDNER)
            )
        segmente, _ = _modell.transcribe(io.BytesIO(ogg_bytes), language="de")
        return " ".join(s.text.strip() for s in segmente).strip() or None
    except Exception:
        log.exception("Spracherkennung fehlgeschlagen")
        return None
