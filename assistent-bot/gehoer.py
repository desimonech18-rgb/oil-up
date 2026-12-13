"""Optional: deine Sprachnachrichten in Text umwandeln (faster-whisper, offline)."""
import logging
import tempfile

log = logging.getLogger(__name__)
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
            _modell = WhisperModel("small", device="cpu", compute_type="int8")
        with tempfile.NamedTemporaryFile(suffix=".ogg", delete=False) as f:
            f.write(ogg_bytes)
            pfad = f.name
        segmente, _ = _modell.transcribe(pfad, language="de")
        return " ".join(s.text.strip() for s in segmente).strip() or None
    except Exception:
        log.exception("Spracherkennung fehlgeschlagen")
        return None
