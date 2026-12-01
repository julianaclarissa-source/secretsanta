from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import Settings
from app.models import (
    Group,
    GroupMember,
    GroupStatus,
    MemberRole,
    MemberStatus,
    Profile,
)
from app.services.groups import add_exclusion, create_group, run_draw

BOT_NAMES = [
    ("Ana", "Café e livros"),
    ("Bruno", "Futebol e games"),
    ("Carla", "Plantas e arte"),
    ("Diego", "Música ao vivo"),
    ("Elena", "Viagens curtas"),
    ("Felipe", "Culinária"),
    ("Gina", "Yoga e chá"),
    ("Hugo", "Fotografia"),
    ("Iris", "Séries e pipoca"),
    ("João", "Corrida matinal"),
]


class _GroupCreate:
    def __init__(self, name: str):
        self.name = name
        self.cover_url = None
        self.draw_at = datetime.now(timezone.utc) + timedelta(days=3)
        self.delivery_at = datetime.now(timezone.utc) + timedelta(days=20)
        self.reveal_mode = "scratch"


def ensure_seed_allowed(settings: Settings) -> None:
    if not settings.seed_enabled:
        raise HTTPException(status_code=403, detail="Seed desabilitado neste ambiente")


def seed_demo(
    db: Session,
    settings: Settings,
    *,
    acting_admin: Profile | None,
    group_id: str | None,
    n_bots: int,
    state: str,
    with_exclusions: bool,
) -> dict:
    ensure_seed_allowed(settings)

    admin_email = "admin@demo.local"
    admin = db.scalar(select(Profile).where(Profile.email == admin_email))
    if not admin:
        admin = Profile(
            email=admin_email,
            nickname="Admin Demo",
            motto="Organizando a festa",
            wishlist="Caneca + chocolate",
        )
        db.add(admin)
        db.flush()

    if acting_admin and group_id:
        group = db.get(Group, group_id)
        if not group:
            raise HTTPException(status_code=404, detail="Grupo não encontrado")
        admin = acting_admin
    else:
        from types import SimpleNamespace

        data = SimpleNamespace(
            name="Grupo Demo Amigo Secreto",
            cover_url=None,
            draw_at=datetime.now(timezone.utc) + timedelta(days=3),
            delivery_at=datetime.now(timezone.utc) + timedelta(days=20),
            reveal_mode="scratch",
        )
        group = create_group(db, admin, data)

    bot_emails: list[str] = []
    bots: list[Profile] = []
    for i in range(n_bots):
        name, motto = BOT_NAMES[i % len(BOT_NAMES)]
        email = f"bot{i + 1}@demo.local"
        bot = db.scalar(select(Profile).where(Profile.email == email))
        if not bot:
            bot = Profile(
                email=email,
                nickname=f"{name} Bot",
                motto=motto,
                wishlist=f"https://example.com/wish/{i + 1}\nMeias coloridas",
                photo_url=f"https://api.dicebear.com/7.x/avataaars/svg?seed={name}",
            )
            db.add(bot)
            db.flush()
        existing = db.scalar(
            select(GroupMember).where(
                GroupMember.group_id == group.id,
                GroupMember.profile_id == bot.id,
            )
        )
        if not existing:
            db.add(
                GroupMember(
                    group_id=group.id,
                    profile_id=bot.id,
                    role=MemberRole.member,
                    status=MemberStatus.accepted,
                    joined_at=datetime.now(timezone.utc),
                )
            )
        bot_emails.append(email)
        bots.append(bot)
    db.commit()
    db.refresh(group)

    if with_exclusions and len(bots) >= 2:
        # Clear existing exclusions for clean demo
        from app.models import DrawExclusion

        db.query(DrawExclusion).filter(DrawExclusion.group_id == group.id).delete()
        db.commit()
        try:
            add_exclusion(db, group, admin, bots[0].id, bots[1].id, mutual=True)
        except HTTPException:
            pass

    if state in {"drawn", "completed"}:
        group.status = GroupStatus.active
        db.commit()
        run_draw(db, group, admin, drop_pending=True)
        db.refresh(group)

    if state == "completed":
        group.status = GroupStatus.completed
        group.delivery_at = datetime.now(timezone.utc) - timedelta(days=3)
        db.commit()

    return {
        "group_id": group.id,
        "invite_code": group.invite_code,
        "admin_id": admin.id,
        "admin_email": admin.email,
        "bot_emails": bot_emails,
        "bot_ids": [b.id for b in bots],
        "demo_password": settings.demo_password,
        "state": state,
    }
