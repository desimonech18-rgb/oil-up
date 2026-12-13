"""Thorsten-Stimme (Piper, offline) -> OGG/Opus-Sprachnachricht für Telegram."""
import io
import logging
import wave
from pathlib import Path

import numpy as np
import soundfile as sf

log = logging.getLogger(__name__)

STIMMEN_ORDNER = Path(__file__).parent / "stimmen"
STIMME = "de_DE-thorsten-high"
_voice = None


def _lade_stimme():
    global _voice
    if _voice is not None:
        return _voice
    try:
        from piper_tts import PiperVoice
    except ImportError:  # ältere piper-Versionen
        from piper import PiperVoice
    modell = STIMMEN_ORDNER / f"{STIMME}.onnx"
    if not modell.exists():
        raise FileNotFoundError(
            f"Stimme fehlt: {modell}. Einmal ausführen: "
            f"python -m piper_tts.download_voices {STIMME} --download-dir stimmen"
        )
    _voice = PiperVoice.load(str(modell))
    return _voice


def _resample(daten: np.ndarray, von: int, nach: int) -> np.ndarray:
    if von == nach:
        return daten
    dauer = len(daten) / von
    neu_x = np.linspace(0, dauer, int(dauer * nach), endpoint=False)
    alt_x = np.arange(len(daten)) / von
    return np.interp(neu_x, alt_x, daten).astype(np.float32)


def wav_zu_opus(wav_bytes: bytes) -> bytes:
    """Telegram-Sprachnachrichten brauchen OGG/Opus; Opus erlaubt nur 8/12/16/24/48 kHz."""
    daten, rate = sf.read(io.BytesIO(wav_bytes), dtype="float32")
    if daten.ndim > 1:
        daten = daten.mean(axis=1)
    daten = _resample(daten, rate, 48000)
    raus = io.BytesIO()
    sf.write(raus, daten, 48000, format="OGG", subtype="OPUS")
    return raus.getvalue()


def sprich(text: str) -> bytes | None:
    """Text -> OGG/Opus-Bytes. Gibt None zurück, wenn die Stimme nicht geht."""
    try:
        voice = _lade_stimme()
        puffer = io.BytesIO()
        with wave.open(puffer, "wb") as wf:
            voice.synthesize_wav(text, wf)
        return wav_zu_opus(puffer.getvalue())
    except Exception:
        log.exception("Sprachausgabe fehlgeschlagen")
        return None
