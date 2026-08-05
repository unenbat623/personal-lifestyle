from datetime import date
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.journal import JournalEntry
from app.models.user import User
from app.schemas.life import JournalOut, JournalUpsert

router = APIRouter(prefix="/journal", tags=["journal"])


@router.get("", response_model=List[JournalOut])
def list_entries(
    limit: int = 30,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return db.scalars(
        select(JournalEntry)
        .where(JournalEntry.user_id == user.id)
        .order_by(JournalEntry.date.desc())
        .limit(min(limit, 100))
    ).all()


@router.get("/{entry_date}", response_model=JournalOut)
def get_entry(
    entry_date: date,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    entry = db.scalar(
        select(JournalEntry).where(
            JournalEntry.user_id == user.id, JournalEntry.date == entry_date
        )
    )
    if not entry:
        raise HTTPException(status_code=404, detail="Тэмдэглэл олдсонгүй")
    return entry


@router.put("/{entry_date}", response_model=JournalOut)
def upsert_entry(
    entry_date: date,
    payload: JournalUpsert,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if entry_date > date.today():
        raise HTTPException(status_code=422, detail="Ирээдүйн өдөрт тэмдэглэл бичих боломжгүй")
    entry = db.scalar(
        select(JournalEntry).where(
            JournalEntry.user_id == user.id, JournalEntry.date == entry_date
        )
    )
    if not entry:
        entry = JournalEntry(user_id=user.id, date=entry_date)
        db.add(entry)
    for field, value in payload.model_dump().items():
        setattr(entry, field, value)
    db.commit()
    db.refresh(entry)
    return entry


@router.delete("/{entry_date}", status_code=status.HTTP_204_NO_CONTENT)
def delete_entry(
    entry_date: date,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    entry = db.scalar(
        select(JournalEntry).where(
            JournalEntry.user_id == user.id, JournalEntry.date == entry_date
        )
    )
    if entry:
        db.delete(entry)
        db.commit()
    return None
