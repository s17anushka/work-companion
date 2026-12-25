from sqlalchemy import Column, Integer, String, Boolean, DateTime, Date
from sqlalchemy.sql import func
from .database import Base

class Task(Base):
    __tablename__ = "tasks"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(240), nullable=False)
    description = Column(String(1000), nullable=True)
    category = Column(String(80), default="Personal")
    priority = Column(String(20), default="medium")
    deadline_text = Column(String(120), nullable=True)
    due_date = Column(Date, nullable=True)
    repeat = Column(String(10), nullable=True)
    list_code = Column(String(40), default="")
    completed = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())