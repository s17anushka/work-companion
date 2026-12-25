from sarvamai import SarvamAI
from ..config import SARVAM_API_KEY, SARVAM_TTS_MODEL, SARVAM_TTS_SPEAKER

def generate_speech(text: str) -> str:
    """Return the spoken text as base64-encoded WAV."""
    if not SARVAM_API_KEY:
        raise RuntimeError("Add SARVAM_API_KEY to backend/.env")
    client = SarvamAI(api_subscription_key=SARVAM_API_KEY)
    response = client.text_to_speech.convert(
        text=text,
        language_code="hi-IN",
        model=SARVAM_TTS_MODEL,
        speaker=SARVAM_TTS_SPEAKER,
        output_audio_codec="wav",
    )
    return response.audios[0]