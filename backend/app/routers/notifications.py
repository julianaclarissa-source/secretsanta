from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.deps import get_current_user
from app.auth.jobs import require_job_secret
from app.database import get_db
from app.models import Notification, Profile
from app.schemas import MessageOut, NotificationOut
from app.services.email import send_daily_digest

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=list[NotificationOut])
def list_notifications(
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    rows = db.scalars(
        select(Notification)
        .where(Notification.user_id == user.id)
        .order_by(Notification.created_at.desc())
        .limit(100)
    ).all()
    return rows


@router.post("/{notification_id}/read", response_model=MessageOut)
def mark_read(
    notification_id: str,
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    n = db.get(Notification, notification_id)
    if n and n.user_id == user.id:
        n.read = True
        db.commit()
    return {"detail": "ok"}


@router.post("/mark-all-read", response_model=MessageOut)
def mark_all_read(
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    rows = db.scalars(
        select(Notification).where(
            Notification.user_id == user.id,
            Notification.read.is_(False),
        )
    ).all()
    for n in rows:
        n.read = True
    db.commit()
    return {"detail": "ok"}


@router.post("/run-daily-digest", response_model=MessageOut)
def run_daily_digest(
    db: Session = Depends(get_db),
    _: None = Depends(require_job_secret),
):
    """Internal/cron endpoint: consolidate digest_pending into one neutral email."""
    pending = db.scalars(
        select(Notification).where(Notification.digest_pending.is_(True))
    ).all()
    by_user: dict[str, list[Notification]] = {}
    for n in pending:
        by_user.setdefault(n.user_id, []).append(n)

    sent = 0
    for user_id, items in by_user.items():
        profile = db.get(Profile, user_id)
        if not profile:
            continue
        lis = "".join(f"<li>{i.title}</li>" for i in items)
        send_daily_digest(db, profile, f"<ul>{lis}</ul>")
        for i in items:
            i.digest_pending = False
        sent += 1
    db.commit()
    return {"detail": f"digests={sent}"}
