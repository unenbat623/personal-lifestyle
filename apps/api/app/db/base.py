"""Aggregates all models onto Base.metadata (used by Alembic and tests)."""
from app.db.base_class import Base  # noqa: F401
from app.models.user import User  # noqa: F401
from app.models.auth_session import AuthSession  # noqa: F401
