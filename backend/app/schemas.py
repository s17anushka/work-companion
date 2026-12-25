from pydantic import BaseModel, Field
from typing import Optional
from datetime import date

class TextRequest(BaseModel):
    text: str = Field(min_length=1, max_length=4000)

class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=240)
    description: Optional[str] = None
    category: str = "Personal"
    priority: str = "medium"
    deadline_text: Optional[str] = None
    due_date: Optional[date] = None

class TaskOut(BaseModel):
    id: int
    title: str
    description: Optional[str]
    category: str
    priority: str
    deadline_text: Optional[str]
    due_date: Optional[date]
    completed: bool

    class Config:
        from_attributes = True