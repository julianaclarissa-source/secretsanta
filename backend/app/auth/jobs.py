from fastapi import Header, HTTPException

from app.config import get_settings


def require_job_secret(x_job_secret: str | None = Header(default=None)) -> None:
    settings = get_settings()
    if not x_job_secret or x_job_secret != settings.job_secret:
        raise HTTPException(status_code=403, detail="Invalid or missing job secret")
