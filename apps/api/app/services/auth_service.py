from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import (
    generate_refresh_token,
    hash_password,
    hash_refresh_token,
    verify_password,
)
from app.models.auth_session import AuthSession
from app.models.user import User


class AuthError(Exception):
    def __init__(self, message: str):
        self.message = message
        super().__init__(message)


def register_user(db: Session, email: str, password: str, name: Optional[str]) -> User:
    existing = db.scalar(select(User).where(User.email == email.lower()))
    if existing:
        raise AuthError("Энэ имэйл хаяг бүртгэлтэй байна")
    user = User(email=email.lower(), hashed_password=hash_password(password), name=name)
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def authenticate(db: Session, email: str, password: str) -> User:
    user = db.scalar(select(User).where(User.email == email.lower()))
    if not user or not verify_password(password, user.hashed_password):
        raise AuthError("Имэйл эсвэл нууц үг буруу байна")
    if not user.is_active:
        raise AuthError("Бүртгэл идэвхгүй байна")
    return user


def create_session(
    db: Session, user: User, user_agent: Optional[str] = None
) -> Tuple[str, AuthSession]:
    """Create a refresh session; returns (plaintext refresh token, session row)."""
    settings = get_settings()
    token = generate_refresh_token()
    session = AuthSession(
        user_id=user.id,
        refresh_token_hash=hash_refresh_token(token),
        user_agent=user_agent,
        expires_at=datetime.now(timezone.utc)
        + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )
    db.add(session)
    db.commit()
    return token, session


def _get_valid_session(db: Session, refresh_token: str) -> AuthSession:
    session = db.scalar(
        select(AuthSession).where(
            AuthSession.refresh_token_hash == hash_refresh_token(refresh_token)
        )
    )
    if not session or session.revoked_at is not None:
        raise AuthError("Session хүчингүй байна")
    expires_at = session.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise AuthError("Session-ий хугацаа дууссан байна")
    return session


def rotate_session(db: Session, refresh_token: str) -> Tuple[str, User]:
    """Validate + revoke the old session, issue a new one (refresh-token rotation)."""
    session = _get_valid_session(db, refresh_token)
    user = db.get(User, session.user_id)
    if not user or not user.is_active:
        raise AuthError("Бүртгэл идэвхгүй байна")
    session.revoked_at = datetime.now(timezone.utc)
    new_token, _ = create_session(db, user, session.user_agent)
    return new_token, user


def revoke_session(db: Session, refresh_token: str) -> None:
    session = db.scalar(
        select(AuthSession).where(
            AuthSession.refresh_token_hash == hash_refresh_token(refresh_token)
        )
    )
    if session and session.revoked_at is None:
        session.revoked_at = datetime.now(timezone.utc)
        db.commit()
