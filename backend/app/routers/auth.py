from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.passwords import hash_password, verify_password
from app.auth.tokens import create_access_token
from app.config import Settings, get_settings
from app.database import get_db
from app.models import Profile
from app.services.schema_migrate import ensure_profile_password_hash

router = APIRouter(prefix="/auth", tags=["auth"])


class AuthCredentials(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    nickname: str | None = Field(default=None, max_length=80)


class AuthTokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: str
    email: str
    nickname: str


class AuthProvidersOut(BaseModel):
    email_password: bool = True
    google: bool = False
    facebook: bool = False
    demo: bool = False
    supabase_configured: bool = False


@router.get("/providers", response_model=AuthProvidersOut)
def auth_providers(settings: Settings = Depends(get_settings)):
    supabase_on = bool(settings.supabase_url and settings.supabase_anon_key)
    return AuthProvidersOut(
        email_password=True,
        google=supabase_on,
        facebook=supabase_on,
        demo=settings.seed_enabled,
        supabase_configured=supabase_on,
    )


@router.post("/register", response_model=AuthTokenOut)
def register(
    body: AuthCredentials,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    ensure_profile_password_hash()
    email = body.email.lower().strip()
    existing = db.scalar(select(Profile).where(Profile.email == email))
    if existing:
        raise HTTPException(status_code=400, detail="Já existe uma conta com este e-mail")
    nickname = (body.nickname or email.split("@")[0]).strip() or "Participante"
    profile = Profile(
        email=email,
        nickname=nickname,
        password_hash=hash_password(body.password),
    )
    db.add(profile)
    db.commit()
    db.refresh(profile)
    token = create_access_token(user_id=profile.id, email=profile.email, settings=settings)
    return AuthTokenOut(
        access_token=token,
        user_id=profile.id,
        email=profile.email,
        nickname=profile.nickname,
    )


@router.post("/login", response_model=AuthTokenOut)
def login(
    body: AuthCredentials,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    ensure_profile_password_hash()
    email = body.email.lower().strip()
    profile = db.scalar(select(Profile).where(Profile.email == email))
    if not profile or not verify_password(body.password, profile.password_hash):
        raise HTTPException(status_code=401, detail="E-mail ou senha incorretos")
    token = create_access_token(user_id=profile.id, email=profile.email, settings=settings)
    return AuthTokenOut(
        access_token=token,
        user_id=profile.id,
        email=profile.email,
        nickname=profile.nickname,
    )
