"""Aggregates all models onto Base.metadata (used by Alembic and tests)."""
from app.db.base_class import Base  # noqa: F401
from app.models.user import User  # noqa: F401
from app.models.auth_session import AuthSession  # noqa: F401
from app.models.task import Task  # noqa: F401
from app.models.habit import Habit, HabitLog  # noqa: F401
from app.models.goal import Goal  # noqa: F401
from app.models.journal import JournalEntry  # noqa: F401
