from __future__ import annotations

from datetime import datetime, timedelta, timezone

import jwt

from app.config import Settings


def create_access_token(*, user_id: str, email: str, settings: Settings, hours: int = 24 * 14) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "email": email,
        "aud": "authenticated",
        "role": "authenticated",
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(hours=hours)).timestamp()),
    }
    return jwt.encode(payload, settings.supabase_jwt_secret, algorithm="HS256")
