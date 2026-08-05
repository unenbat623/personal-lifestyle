from datetime import date, datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field

# ---------- Tasks ----------

TASK_STATUSES = ("planned", "in_progress", "completed", "cancelled")
TASK_PRIORITIES = ("low", "medium", "high")


class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    description: Optional[str] = None
    priority: str = Field(default="medium", pattern="^(low|medium|high)$")
    due_date: Optional[date] = None


class TaskUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=255)
    description: Optional[str] = None
    status: Optional[str] = Field(
        default=None, pattern="^(planned|in_progress|completed|cancelled)$"
    )
    priority: Optional[str] = Field(default=None, pattern="^(low|medium|high)$")
    due_date: Optional[date] = None
    clear_due_date: bool = False


class TaskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    description: Optional[str]
    status: str
    priority: str
    due_date: Optional[date]
    completed_at: Optional[datetime]
    created_at: datetime


# ---------- Habits ----------


class HabitCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    emoji: str = Field(default="✅", max_length=16)
    color: str = Field(default="#6366f1", max_length=16)
    target_per_week: int = Field(default=7, ge=1, le=7)


class HabitDay(BaseModel):
    date: date
    done: bool


class HabitOut(BaseModel):
    id: str
    name: str
    emoji: str
    color: str
    target_per_week: int
    done_today: bool
    streak: int
    week: List[HabitDay]


class HabitToggle(BaseModel):
    date: date


# ---------- Goals ----------


class GoalCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    why: Optional[str] = None
    category: str = Field(default="personal", max_length=30)
    target_date: Optional[date] = None
    current_value: float = 0
    target_value: float = Field(default=100, gt=0)
    unit: Optional[str] = Field(default=None, max_length=30)


class GoalUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=255)
    why: Optional[str] = None
    category: Optional[str] = Field(default=None, max_length=30)
    status: Optional[str] = Field(default=None, pattern="^(active|completed|paused)$")
    target_date: Optional[date] = None
    current_value: Optional[float] = None
    target_value: Optional[float] = Field(default=None, gt=0)
    unit: Optional[str] = Field(default=None, max_length=30)


class GoalOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    why: Optional[str]
    category: str
    status: str
    target_date: Optional[date]
    current_value: float
    target_value: float
    unit: Optional[str]
    created_at: datetime


# ---------- Journal ----------


class JournalUpsert(BaseModel):
    title: Optional[str] = Field(default=None, max_length=255)
    content: str = ""
    mood: Optional[int] = Field(default=None, ge=1, le=5)
    gratitude: Optional[str] = None


class JournalOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    date: date
    title: Optional[str]
    content: str
    mood: Optional[int]
    gratitude: Optional[str]
    updated_at: datetime
