from fastapi import FastAPI, Depends, UploadFile, File, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from datetime import date, timedelta
from sqlalchemy import func, inspect, text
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
columns = [c["name"] for c in inspect(engine).get_columns("tasks")]
with engine.begin() as conn:
    for name, kind in (("due_date", "DATE"), ("repeat", "VARCHAR(10)"), ("list_code", "VARCHAR(40)")):
        if name not in columns:
            conn.execute(text(f"ALTER TABLE tasks ADD COLUMN {name} {kind}"))

app = FastAPI(title="KaamSaathi API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_ORIGIN],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def list_code(x_list_code: str = Header("")) -> str:
    return x_list_code.strip().lower()[:40]

def in_list(code: str):
    return func.coalesce(Task.list_code, "") == code

def pending_tasks(db: Session, code: str) -> list:
    rows = db.query(Task).filter(in_list(code), Task.completed == False).order_by(Task.id.desc()).limit(50).all()
    return [{"id": t.id, "title": t.title, "priority": t.priority, "due": str(t.due_date or "")} for t in rows]

@app.get("/")
def home():
    return {"message": "KaamSaathi API is running"}

@app.post("/api/text")
def process_text(payload: TextRequest, db: Session = Depends(get_db), code: str = Depends(list_code)):
    try:
        result = extract_tasks(payload.text, pending_tasks(db, code))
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
def plan_day(db: Session = Depends(get_db), code: str = Depends(list_code)):
    pending = db.query(Task).filter(in_list(code), Task.completed == False).all()
    if not pending:
        return {"reply": "Abhi koi pending task nahi hai.", "tasks": []}
    lines = "\n".join(f"- {t.title} (priority: {t.priority}, due: {t.due_date or 'none'})" for t in pending[:30])
    try:
        result = extract_tasks("Question: aaj kya karun? In pending tasks mein se top 3 chuno aur chhota reason do. Naye task mat banao.\n" + lines)
        return {"reply": result.get("reply", ""), "tasks": []}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"AI processing failed: {exc}")

@app.put("/api/tasks/{task_id}", response_model=TaskOut)
def edit_task(task_id: int, payload: TaskCreate, db: Session = Depends(get_db), code: str = Depends(list_code)):
    task = db.query(Task).filter(Task.id == task_id, in_list(code)).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    for key, value in payload.model_dump().items():
        setattr(task, key, value)
    db.commit()
    db.refresh(task)
    return task

@app.post("/api/voice")
def process_voice(audio: UploadFile = File(...), db: Session = Depends(get_db), code: str = Depends(list_code)):
    data = audio.file.read()
    print(f"Voice upload: {audio.filename}, {audio.content_type}, {len(data)} bytes")
    if len(data) < 2000:
        raise HTTPException(status_code=400, detail="Recording khaali hai. Mic check karke dobara bolo.")
    try:
        content_type = (audio.content_type or "audio/webm").split(";")[0]
        transcript = transcribe_audio((audio.filename, data, content_type))
        result = extract_tasks(transcript, pending_tasks(db, code))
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
def list_tasks(db: Session = Depends(get_db), code: str = Depends(list_code)):
    return db.query(Task).filter(in_list(code)).order_by(Task.id.desc()).all()

@app.post("/api/tasks", response_model=TaskOut)
def create_task(payload: TaskCreate, db: Session = Depends(get_db), code: str = Depends(list_code)):
    task = Task(**payload.model_dump(), list_code=code)
    db.add(task)
    db.commit()
    db.refresh(task)
    return task

@app.patch("/api/tasks/{task_id}/complete", response_model=TaskOut)
def complete_task(task_id: int, db: Session = Depends(get_db), code: str = Depends(list_code)):
    task = db.query(Task).filter(Task.id == task_id, in_list(code)).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    task.completed = not task.completed
    if task.completed and task.repeat in ("daily", "weekly"):
        step = timedelta(days=1 if task.repeat == "daily" else 7)
        next_date = (task.due_date or date.today()) + step
        while next_date < date.today():
            next_date += step
        db.add(Task(title=task.title, description=task.description, category=task.category,
                    priority=task.priority, due_date=next_date, repeat=task.repeat, list_code=task.list_code))
        task.repeat = None  # the new copy carries the repeat, so re-ticking cannot duplicate it
    db.commit()
    db.refresh(task)
    return task

@app.delete("/api/tasks/{task_id}")
def delete_task(task_id: int, db: Session = Depends(get_db), code: str = Depends(list_code)):
    task = db.query(Task).filter(Task.id == task_id, in_list(code)).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    db.delete(task)
    db.commit()
    return {"deleted": True}