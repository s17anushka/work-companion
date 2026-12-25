from sarvamai import SarvamAI
from ..config import SARVAM_API_KEY

def transcribe_audio(audio_file):
    if not SARVAM_API_KEY:
        raise RuntimeError("Add SARVAM_API_KEY to backend/.env")
    client = SarvamAI(api_subscription_key=SARVAM_API_KEY)
    # Check the current Saaras SDK signature in Sarvam's docs when upgrading the SDK.
    response = client.speech_to_text.transcribe(
        file=audio_file,
        model="saaras:v4",
        mode="codemix"
    )
    return response.transcript
