import json
from datetime import datetime, timezone, timedelta
from sarvamai import SarvamAI
from ..config import SARVAM_API_KEY

SYSTEM_PROMPT = '''
You are KaamSaathi, a helpful Hindi/Hinglish task companion.
Understand the user's message and return a JSON object with:
{
  "intent": "create_tasks" | "question" | "general",
  "reply": "short friendly response in the user's language",
  "tasks": [
    {
      "title": "short actionable title",
      "description": "optional detail or null",
      "category": "Work | Education | Personal | Household | Health | Other",
      "priority": "low | medium | high",
      "deadline_text": "only the deadline the user explicitly stated, otherwise null",
      "due_date": "YYYY-MM-DD worked out from the stated deadline, otherwise null"
    }
  ]
}
Do not invent deadlines, dates, amounts, or commitments.
If the user asks a question, answer briefly and do not create a task unless requested.
Return valid JSON only.
'''

def extract_tasks(user_text: str) -> dict:
    if not SARVAM_API_KEY:
        # Local fallback makes the starter app testable before API credentials are added.
        return {
            "intent": "general",
            "reply": "API key add karne ke baad main tumhari baat ko tasks mein convert kar paunga. Abhi demo mode chal raha hai.",
            "tasks": []
        }

    today = datetime.now(timezone(timedelta(hours=5, minutes=30))).strftime("%A, %Y-%m-%d")
    client = SarvamAI(api_subscription_key=SARVAM_API_KEY)
    response = client.chat.completions(
        model="sarvam-105b",
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT + f"\nToday in India is {today}."},
            {"role": "user", "content": user_text}
        ],
        reasoning_effort="none",
        response_format={"type": "json_object"}
    )
    content = response.choices[0].message.content
    data = json.loads(content)
    if not isinstance(data.get("tasks", []), list):
        raise ValueError("Model returned invalid tasks format")
    return data