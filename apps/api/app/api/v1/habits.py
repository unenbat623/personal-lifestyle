from datetime import date, timedelta
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.habit import Habit, HabitLog
from app.models.user import User
from app.schemas.life import HabitCreate, HabitDay, HabitOut, HabitToggle

router = APIRouter(prefix="/habits", tags=["habits"])


def _get_owned_habit(db: Session, user: User, habit_id: str) -> Habit:
    habit = db.get(Habit, habit_id)
    if not habit or habit.user_id != user.id or habit.archived:
        raise HTTPException(status_code=404, detail="Дадал олдсонгүй")
    return habit


def _habit_out(db: Session, habit: Habit) -> HabitOut:
    today = date.today()
    week_start = today - timedelta(days=6)
    logs = set(
        db.scalars(
            select(HabitLog.date).where(
                HabitLog.habit_id == habit.id, HabitLog.date >= week_start - timedelta(days=365)
            )
        ).all()
    )
    streak = 0
    day = today
    # A streak may still be alive if today isn't logged yet — start from yesterday then.
    if day not in logs:
        day = day - timedelta(days=1)
    while day in logs:
        streak += 1
        day -= timedelta(days=1)
    week = [
        HabitDay(date=week_start + timedelta(days=i), done=(week_start + timedelta(days=i)) in logs)
        for i in range(7)
    ]
    return HabitOut(
        id=habit.id,
        name=habit.name,
        emoji=habit.emoji,
        color=habit.color,
        target_per_week=habit.target_per_week,
        done_today=today in logs,
        streak=streak,
        week=week,
    )


@router.get("", response_model=List[HabitOut])
def list_habits(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    habits = db.scalars(
        select(Habit)
        .where(Habit.user_id == user.id, Habit.archived.is_(False))
        .order_by(Habit.created_at)
    ).all()
    return [_habit_out(db, h) for h in habits]


@router.post("", response_model=HabitOut, status_code=status.HTTP_201_CREATED)
def create_habit(
    payload: HabitCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    habit = Habit(user_id=user.id, **payload.model_dump())
    db.add(habit)
    db.commit()
    db.refresh(habit)
    return _habit_out(db, habit)


@router.post("/{habit_id}/toggle", response_model=HabitOut)
def toggle_habit(
    habit_id: str,
    payload: HabitToggle,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    habit = _get_owned_habit(db, user, habit_id)
    if payload.date > date.today():
        raise HTTPException(status_code=422, detail="Ирээдүйн өдөр тэмдэглэх боломжгүй")
    log = db.scalar(
        select(HabitLog).where(HabitLog.habit_id == habit.id, HabitLog.date == payload.date)
    )
    if log:
        db.delete(log)
    else:
        db.add(HabitLog(habit_id=habit.id, date=payload.date))
    db.commit()
    return _habit_out(db, habit)


@router.delete("/{habit_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_habit(
    habit_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    habit = _get_owned_habit(db, user, habit_id)
    habit.archived = True
    db.commit()
    return None
