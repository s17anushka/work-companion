from fastapi import FastAPI, Depends, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text
from sqlalchemy.orm import Session

from .config import FRONTEND_ORIGIN
from .database import Base, engine, get_db
from .models import Task
from .schemas import TextRequest, TaskCreate, TaskOut
from .services.task_extractor import extract_tasks
from .services.sarvam_stt import transcribe_audio
from .services.sarvam_tts import generate_speech

Base.metadata.create_all(bind=engine)
# Add due_date to a database made by the older version, keeping its tasks
if "due_date" not in [c["name"] for c in inspect(engine).get_columns("tasks")]:
    with engine.begin() as conn:
        conn.execute(text("ALTER TABLE tasks ADD COLUMN due_date DATE"))

app = FastAPI(title="KaamSaathi API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_ORIGIN],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def home():
    return {"message": "KaamSaathi API is running"}

@app.post("/api/text")
def process_text(payload: TextRequest, db: Session = Depends(get_db)):
    try:
        result = extract_tasks(payload.text)
        # Do not persist model-generated tasks automatically; user confirms via UI.
        return {"transcript": payload.text, "result": result}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"AI processing failed: {exc}")

@app.post("/api/steps")
def make_steps(payload: TextRequest):
    try:
        return extract_tasks("Is kaam ko 3-4 chhote steps mein todo, har step ek task ho: " + payload.text)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"AI processing failed: {exc}")

@app.get("/api/plan")
def plan_day(db: Session = Depends(get_db)):
    pending = db.query(Task).filter(Task.completed == False).all()
    if not pending:
        return {"reply": "Abhi koi pending task nahi hai.", "tasks": []}
    lines = "\n".join(f"- {t.title} (priority: {t.priority}, due: {t.due_date or 'none'})" for t in pending[:30])
    try:
        result = extract_tasks("Question: aaj kya karun? In pending tasks mein se top 3 chuno aur chhota reason do. Naye task mat banao.\n" + lines)
        return {"reply": result.get("reply", ""), "tasks": []}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"AI processing failed: {exc}")

@app.post("/api/voice")
def process_voice(audio: UploadFile = File(...)):
    try:
        content_type = (audio.content_type or "audio/webm").split(";")[0]
        transcript = transcribe_audio((audio.filename, audio.file, content_type))
        result = extract_tasks(transcript)
        return {"transcript": transcript, "result": result}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Voice processing failed: {exc}")

@app.post("/api/tts")
def speak(payload: TextRequest):
    try:
        return {"audio": generate_speech(payload.text)}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Speech generation failed: {exc}")

@app.get("/api/tasks", response_model=list[TaskOut])
def list_tasks(db: Session = Depends(get_db)):
    return db.query(Task).order_by(Task.id.desc()).all()

@app.post("/api/tasks", response_model=TaskOut)
def create_task(payload: TaskCreate, db: Session = Depends(get_db)):
    task = Task(**payload.model_dump())
    db.add(task)
    db.commit()
    db.refresh(task)
    return task

@app.patch("/api/tasks/{task_id}/complete", response_model=TaskOut)
def complete_task(task_id: int, db: Session = Depends(get_db)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    task.completed = not task.completed
    db.commit()
    db.refresh(task)
    return task

@app.delete("/api/tasks/{task_id}")
def delete_task(task_id: int, db: Session = Depends(get_db)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    db.delete(task)
    db.commit()
    return {"deleted": True}