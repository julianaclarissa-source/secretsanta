from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth.deps import get_optional_user
from app.config import Settings, get_settings
from app.database import get_db
from app.models import Profile
from app.schemas import MessageOut, SeedRequest, SeedResponse
from app.services.seed import ensure_seed_allowed, seed_demo

router = APIRouter(prefix="/seed", tags=["seed"])


@router.get("/status")
def seed_status(settings: Settings = Depends(get_settings)):
    return {
        "enabled": settings.seed_enabled,
        "app_env": settings.app_env,
    }


@router.post("/demo", response_model=SeedResponse)
def create_demo(
    body: SeedRequest,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
    user: Profile | None = Depends(get_optional_user),
):
    ensure_seed_allowed(settings)
    return seed_demo(
        db,
        settings,
        acting_admin=user,
        group_id=body.group_id,
        n_bots=body.n_bots,
        state=body.state,
        with_exclusions=body.with_exclusions,
    )


@router.post("/disabled-check", response_model=MessageOut)
def disabled_check(settings: Settings = Depends(get_settings)):
    """Used by CI to assert production kill-switch."""
    ensure_seed_allowed(settings)
    return {"detail": "enabled"}
