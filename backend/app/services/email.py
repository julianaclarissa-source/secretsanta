from __future__ import annotations

import logging

from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.models import EmailDeliveryLog, Profile

logger = logging.getLogger(__name__)


def send_email(
    db: Session,
    *,
    to_email: str,
    subject: str,
    html: str,
    template: str,
    user_id: str | None = None,
    settings: Settings | None = None,
) -> None:
    settings = settings or get_settings()
    log = EmailDeliveryLog(
        user_id=user_id,
        to_email=to_email,
        subject=subject,
        template=template,
        status="queued",
    )
    db.add(log)
    db.flush()

    if not settings.resend_api_key or settings.app_env in {"test", "development"}:
        log.status = "simulated"
        logger.info("Email simulated to=%s subject=%s template=%s", to_email, subject, template)
        return

    try:
        import resend

        resend.api_key = settings.resend_api_key
        resend.Emails.send(
            {
                "from": settings.email_from,
                "to": [to_email],
                "subject": subject,
                "html": html,
            }
        )
        log.status = "sent"
    except Exception:
        logger.exception("Failed to send email")
        log.status = "failed"


def notify_operational(
    db: Session,
    profile: Profile,
    *,
    subject: str,
    html: str,
    template: str,
) -> None:
    if not profile.notify_operational_email:
        return
    send_email(
        db,
        to_email=profile.email,
        subject=subject,
        html=html,
        template=template,
        user_id=profile.id,
    )


DIGEST_SUBJECT = "Você tem novidades no seu Amigo Secreto"


def send_daily_digest(db: Session, profile: Profile, items_html: str) -> None:
    if not profile.notify_email_digest:
        return
    send_email(
        db,
        to_email=profile.email,
        subject=DIGEST_SUBJECT,
        html=(
            f"<p>Olá {profile.nickname or ''}!</p>"
            f"{items_html}"
            "<p><a href='#'>Gerenciar notificações</a></p>"
        ),
        template="daily_digest",
        user_id=profile.id,
    )
