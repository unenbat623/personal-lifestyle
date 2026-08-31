from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.security import create_access_token
from app.db.session import get_db
from app.schemas.auth import (
    ForgotPasswordRequest,
    GoogleAuthRequest,
    LoginRequest,
    LogoutRequest,
    MessageResponse,
    RefreshRequest,
    RegisterRequest,
    ResetPasswordRequest,
    TokenPair,
)
from app.services import auth_service
from app.services.auth_service import AuthError

router = APIRouter(prefix="/auth", tags=["auth"])


def _user_agent(request: Request) -> str:
    return (request.headers.get("user-agent") or "")[:255]


@router.post("/register", response_model=TokenPair, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, request: Request, db: Session = Depends(get_db)):
    try:
        user = auth_service.register_user(db, payload.email, payload.password, payload.name)
    except AuthError as e:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=e.message)
    refresh_token, _ = auth_service.create_session(db, user, _user_agent(request))
    return TokenPair(
        access_token=create_access_token(user.id), refresh_token=refresh_token
    )


@router.post("/login", response_model=TokenPair)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    try:
        user = auth_service.authenticate(db, payload.email, payload.password)
    except AuthError as e:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=e.message)
    refresh_token, _ = auth_service.create_session(db, user, _user_agent(request))
    return TokenPair(
        access_token=create_access_token(user.id), refresh_token=refresh_token
    )


@router.post("/google", response_model=TokenPair)
def google_auth(payload: GoogleAuthRequest, request: Request, db: Session = Depends(get_db)):
    try:
        user = auth_service.authenticate_google(db, payload.id_token)
    except AuthError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=e.message)
    refresh_token, _ = auth_service.create_session(db, user, _user_agent(request))
    return TokenPair(
        access_token=create_access_token(user.id), refresh_token=refresh_token
    )


@router.post("/refresh", response_model=TokenPair)
def refresh(payload: RefreshRequest, db: Session = Depends(get_db)):
    try:
        new_refresh_token, user = auth_service.rotate_session(db, payload.refresh_token)
    except AuthError as e:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=e.message)
    return TokenPair(
        access_token=create_access_token(user.id), refresh_token=new_refresh_token
    )


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(payload: LogoutRequest, db: Session = Depends(get_db)):
    auth_service.revoke_session(db, payload.refresh_token)
    return None


@router.post("/forgot-password", response_model=MessageResponse)
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    try:
        token = auth_service.request_password_reset(db, payload.email)
        return MessageResponse(
            message="Нууц үг сэргээх холбоос бэлэн боллоо",
            reset_token=token,
        )
    except AuthError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=e.message)


@router.post("/reset-password", response_model=MessageResponse)
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    try:
        auth_service.reset_password(db, payload.email, payload.token, payload.new_password)
        return MessageResponse(message="Нууц үг амжилттай солигдлоо. Та шинэ нууц үгээрээ нэвтэрнэ үү.")
    except AuthError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=e.message)
