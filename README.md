# Work-Companion

A mobile-friendly Hindi/Hinglish voice-first task companion prototype.

## Stack
- Frontend: React + Vite
- Backend: FastAPI
- Database: SQLite (SQLAlchemy)
- AI: Sarvam Saaras v4, Sarvam 105B, Bulbul v4 Flash

## Prerequisites
- Python 3.10+
- Node.js 18+
- Sarvam API key (needed for live AI endpoints)

## 1. Backend setup

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
# Add your SARVAM_API_KEY to backend/.env
uvicorn app.main:app --reload
```

API docs: http://localhost:8000/docs

## 2. Frontend setup

In another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the Vite URL shown in the terminal (usually http://localhost:5173).

## Notes
- The text-to-task flow and task persistence are included.
- Voice input and speech output use Sarvam; set SARVAM_TTS_MODEL and SARVAM_TTS_SPEAKER in `backend/.env`.
- To stay current, verify the current SDK method signatures against https://docs.sarvam.ai/ before production use.
- The API key must remain in `backend/.env`; never put it in frontend code.
- This is a prototype, not a financial, legal, or government-services authority.