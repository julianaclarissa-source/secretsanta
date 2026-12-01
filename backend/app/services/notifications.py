from __future__ import annotations

from sqlalchemy.orm import Session

from app.models import Notification


def create_notification(
    db: Session,
    *,
    user_id: str,
    type: str,
    title: str,
    body: str = "",
    group_id: str | None = None,
    digest_pending: bool = False,
) -> Notification:
    n = Notification(
        user_id=user_id,
        group_id=group_id,
        type=type,
        title=title,
        body=body,
        digest_pending=digest_pending,
    )
    db.add(n)
    db.flush()
    return n


def log_event(
    db: Session,
    *,
    group_id: str,
    event_type: str,
    details: str = "",
    actor_id: str | None = None,
) -> None:
    from app.models import GroupEventLog

    db.add(
        GroupEventLog(
            group_id=group_id,
            actor_id=actor_id,
            event_type=event_type,
            details=details,
        )
    )
