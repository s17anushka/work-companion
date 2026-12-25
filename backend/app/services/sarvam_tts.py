from sarvamai import SarvamAI
from ..config import SARVAM_API_KEY

def generate_speech(text: str):
    if not SARVAM_API_KEY:
        raise RuntimeError("Add SARVAM_API_KEY to backend/.env")
    client = SarvamAI(api_subscription_key=SARVAM_API_KEY)
    # Verify current voice/speaker options in Sarvam documentation.
    return client.text_to_speech.convert(
        text=text,
        target_language_code="hi-IN",
        model="bulbul:v4",
        speaker="simran"
    )
