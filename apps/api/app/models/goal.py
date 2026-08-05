import uuid
from datetime import date, datetime, timezone
from typing import Optional

from sqlalchemy import Date, DateTime, Float, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base_class import Base


def _uuid() -> str:
    return str(uuid.uuid4())


def _now() -> datetime:
    return datetime.now(timezone.utc)


class Goal(Base):
    __tablename__ = "goals"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    why: Mapped[Optional[str]] = mapped_column(Text)
    # health | career | finance | education | lifestyle | personal | other
    category: Mapped[str] = mapped_column(String(30), default="personal", nullable=False)
    # active | completed | paused
    status: Mapped[str] = mapped_column(String(20), default="active", nullable=False)
    target_date: Mapped[Optional[date]] = mapped_column(Date)
    current_value: Mapped[float] = mapped_column(Float, default=0, nullable=False)
    target_value: Mapped[float] = mapped_column(Float, default=100, nullable=False)
    unit: Mapped[Optional[str]] = mapped_column(String(30))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_now, onupdate=_now
    )
