from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.deps import get_current_user
from app.database import get_db
from app.models import DrawResult, DrawRun, Group, GroupStatus, NicknameHistory, Profile, Reveal
from app.schemas import ProfileMe, ProfileUpdate
from app.services.notifications import create_notification

router = APIRouter(prefix="/me", tags=["profile"])


@router.get("", response_model=ProfileMe)
def get_me(user: Profile = Depends(get_current_user)):
    return user


@router.patch("", response_model=ProfileMe)
def update_me(
    body: ProfileUpdate,
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    wishlist_changed = body.wishlist is not None and body.wishlist != user.wishlist
    if body.nickname is not None and body.nickname != user.nickname:
        db.add(
            NicknameHistory(
                profile_id=user.id,
                nickname=user.nickname,
                photo_url=user.photo_url,
            )
        )
        user.nickname = body.nickname
    if body.photo_url is not None:
        user.photo_url = body.photo_url
    if body.motto is not None:
        user.motto = body.motto
    if body.wishlist is not None:
        user.wishlist = body.wishlist
    if body.phone is not None:
        user.phone = body.phone
    if body.notify_sino is not None:
        user.notify_sino = body.notify_sino
    if body.notify_email_digest is not None:
        user.notify_email_digest = body.notify_email_digest
    if body.notify_operational_email is not None:
        user.notify_operational_email = body.notify_operational_email

    if wishlist_changed:
        # Notify gifters in drawn groups — Sino + digest only (no immediate email about wishlist)
        runs = db.scalars(select(DrawRun).where(DrawRun.active.is_(True))).all()
        for run in runs:
            group = db.get(Group, run.group_id)
            if not group or group.status != GroupStatus.drawn:
                continue
            result = db.scalar(
                select(DrawResult).where(
                    DrawResult.draw_run_id == run.id,
                    DrawResult.receiver_id == user.id,
                )
            )
            if result:
                create_notification(
                    db,
                    user_id=result.giver_id,
                    type="wishlist_changed",
                    title="Atualização na lista de desejos",
                    body="Alguém que você tirou atualizou a lista de desejos.",
                    group_id=group.id,
                    digest_pending=True,
                )

    db.commit()
    db.refresh(user)
    return user


@router.get("/history")
def personal_history(
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    nicknames = db.scalars(
        select(NicknameHistory)
        .where(NicknameHistory.profile_id == user.id)
        .order_by(NicknameHistory.created_at.desc())
    ).all()
    reveals = db.scalars(select(Reveal).where(Reveal.profile_id == user.id)).all()
    return {
        "usuario_desde": user.created_at,
        "nicknames": [
            {"nickname": n.nickname, "photo_url": n.photo_url, "at": n.created_at}
            for n in nicknames
        ],
        "reveals": [
            {"group_id": r.group_id, "first_revealed_at": r.first_revealed_at} for r in reveals
        ],
    }
