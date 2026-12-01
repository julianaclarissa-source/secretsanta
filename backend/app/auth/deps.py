from __future__ import annotations

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.database import get_db
from app.models import Profile

security = HTTPBearer(auto_error=False)


def _decode_supabase_jwt(token: str, settings: Settings) -> dict:
    try:
        return jwt.decode(
            token,
            settings.supabase_jwt_secret,
            algorithms=["HS256"],
            audience="authenticated",
            options={"verify_aud": False},
        )
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token inválido",
        ) from exc


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> Profile:
    if credentials is None or not credentials.credentials:
        raise HTTPException(status_code=401, detail="Não autenticado")

    token = credentials.credentials

    # Test/dev auth: Bearer test:<profile_id>
    if settings.allow_test_auth and token.startswith("test:"):
        user_id = token.removeprefix("test:")
        profile = db.get(Profile, user_id)
        if not profile:
            raise HTTPException(status_code=401, detail="Usuário de teste não encontrado")
        return profile

    payload = _decode_supabase_jwt(token, settings)
    sub = payload.get("sub")
    email = payload.get("email")
    if not sub:
        raise HTTPException(status_code=401, detail="Token sem subject")

    profile = db.get(Profile, sub)
    if profile is None:
        if not email:
            raise HTTPException(status_code=401, detail="Perfil não encontrado")
        profile = Profile(id=sub, email=email, nickname=email.split("@")[0])
        db.add(profile)
        db.commit()
        db.refresh(profile)
    return profile


def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> Profile | None:
    if credentials is None:
        return None
    try:
        return get_current_user(credentials, db, settings)
    except HTTPException:
        return None
