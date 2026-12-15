from __future__ import annotations

import enum
import uuid
from datetime import datetime

from sqlalchemy import (
    Boolean,
    DateTime,
    Enum,
    ForeignKey,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def _uuid() -> str:
    return str(uuid.uuid4())


class GroupStatus(str, enum.Enum):
    draft = "draft"
    active = "active"
    drawn = "drawn"
    completed = "completed"
    cancelled = "cancelled"


class RevealMode(str, enum.Enum):
    scratch = "scratch"
    face = "face"


class MemberRole(str, enum.Enum):
    admin = "admin"
    member = "member"


class MemberStatus(str, enum.Enum):
    invited = "invited"
    accepted = "accepted"
    removed = "removed"
    not_confirmed = "not_confirmed"


class InviteStatus(str, enum.Enum):
    pending = "pending"
    accepted = "accepted"
    revoked = "revoked"


class Profile(Base):
    __tablename__ = "profiles"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    email: Mapped[str] = mapped_column(String(320), unique=True, index=True)
    password_hash: Mapped[str | None] = mapped_column(Text, nullable=True)
    nickname: Mapped[str] = mapped_column(String(80), default="")
    photo_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    motto: Mapped[str] = mapped_column(String(280), default="")
    wishlist: Mapped[str] = mapped_column(Text, default="")  # legacy global fallback
    phone: Mapped[str | None] = mapped_column(String(32), nullable=True)
    notify_sino: Mapped[bool] = mapped_column(Boolean, default=True)
    notify_email_digest: Mapped[bool] = mapped_column(Boolean, default=True)
    notify_operational_email: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    memberships: Mapped[list[GroupMember]] = relationship(back_populates="profile")


class Group(Base):
    __tablename__ = "groups"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    name: Mapped[str] = mapped_column(String(120))
    cover_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    invite_code: Mapped[str] = mapped_column(String(16), unique=True, index=True)
    draw_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    delivery_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    reveal_mode: Mapped[RevealMode] = mapped_column(Enum(RevealMode), default=RevealMode.scratch)
    status: Mapped[GroupStatus] = mapped_column(Enum(GroupStatus), default=GroupStatus.active)
    admin_id: Mapped[str] = mapped_column(ForeignKey("profiles.id"))
    exclude_pairs_from_group_id: Mapped[str | None] = mapped_column(
        ForeignKey("groups.id"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    members: Mapped[list[GroupMember]] = relationship(back_populates="group")
    exclusions: Mapped[list[DrawExclusion]] = relationship(back_populates="group")


class GroupMember(Base):
    __tablename__ = "group_members"
    __table_args__ = (UniqueConstraint("group_id", "profile_id", name="uq_group_profile"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    group_id: Mapped[str] = mapped_column(ForeignKey("groups.id"), index=True)
    profile_id: Mapped[str] = mapped_column(ForeignKey("profiles.id"), index=True)
    role: Mapped[MemberRole] = mapped_column(Enum(MemberRole), default=MemberRole.member)
    status: Mapped[MemberStatus] = mapped_column(Enum(MemberStatus), default=MemberStatus.invited)
    assisted_confirm: Mapped[bool] = mapped_column(Boolean, default=False)
    # Per-group wishlist (JSON array of {text,url,note}); empty falls back to profile.wishlist
    wishlist: Mapped[str] = mapped_column(Text, default="")
    joined_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    group: Mapped[Group] = relationship(back_populates="members")
    profile: Mapped[Profile] = relationship(back_populates="memberships")


class Invite(Base):
    __tablename__ = "invites"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    group_id: Mapped[str] = mapped_column(ForeignKey("groups.id"), index=True)
    token: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    email: Mapped[str | None] = mapped_column(String(320), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(32), nullable=True)
    status: Mapped[InviteStatus] = mapped_column(Enum(InviteStatus), default=InviteStatus.pending)
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class DrawExclusion(Base):
    """Directed forbidden edge: giver cannot draw forbidden_receiver."""

    __tablename__ = "draw_exclusions"
    __table_args__ = (
        UniqueConstraint(
            "group_id", "giver_id", "forbidden_receiver_id", name="uq_exclusion_edge"
        ),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    group_id: Mapped[str] = mapped_column(ForeignKey("groups.id"), index=True)
    giver_id: Mapped[str] = mapped_column(ForeignKey("profiles.id"))
    forbidden_receiver_id: Mapped[str] = mapped_column(ForeignKey("profiles.id"))
    restriction_id: Mapped[str] = mapped_column(String(36), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    group: Mapped[Group] = relationship(back_populates="exclusions")


class DrawRun(Base):
    __tablename__ = "draw_runs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    group_id: Mapped[str] = mapped_column(ForeignKey("groups.id"), index=True)
    admin_id: Mapped[str] = mapped_column(ForeignKey("profiles.id"))
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    cancellation_justification: Mapped[str | None] = mapped_column(Text, nullable=True)
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class DrawResult(Base):
    __tablename__ = "draw_results"
    __table_args__ = (UniqueConstraint("draw_run_id", "giver_id", name="uq_run_giver"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    group_id: Mapped[str] = mapped_column(ForeignKey("groups.id"), index=True)
    draw_run_id: Mapped[str] = mapped_column(ForeignKey("draw_runs.id"), index=True)
    giver_id: Mapped[str] = mapped_column(ForeignKey("profiles.id"))
    receiver_id: Mapped[str] = mapped_column(ForeignKey("profiles.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Reveal(Base):
    __tablename__ = "reveals"
    __table_args__ = (UniqueConstraint("group_id", "profile_id", name="uq_reveal"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    group_id: Mapped[str] = mapped_column(ForeignKey("groups.id"), index=True)
    profile_id: Mapped[str] = mapped_column(ForeignKey("profiles.id"))
    first_revealed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("profiles.id"), index=True)
    group_id: Mapped[str | None] = mapped_column(ForeignKey("groups.id"), nullable=True)
    type: Mapped[str] = mapped_column(String(64))
    title: Mapped[str] = mapped_column(String(200))
    body: Mapped[str] = mapped_column(Text, default="")
    read: Mapped[bool] = mapped_column(Boolean, default=False)
    digest_pending: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class GroupEventLog(Base):
    __tablename__ = "group_event_log"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    group_id: Mapped[str] = mapped_column(ForeignKey("groups.id"), index=True)
    actor_id: Mapped[str | None] = mapped_column(ForeignKey("profiles.id"), nullable=True)
    event_type: Mapped[str] = mapped_column(String(64))
    details: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class EmailDeliveryLog(Base):
    __tablename__ = "email_delivery_logs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str | None] = mapped_column(ForeignKey("profiles.id"), nullable=True)
    to_email: Mapped[str] = mapped_column(String(320))
    subject: Mapped[str] = mapped_column(String(300))
    template: Mapped[str] = mapped_column(String(64))
    status: Mapped[str] = mapped_column(String(32), default="queued")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class NicknameHistory(Base):
    __tablename__ = "nickname_history"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    profile_id: Mapped[str] = mapped_column(ForeignKey("profiles.id"), index=True)
    nickname: Mapped[str] = mapped_column(String(80))
    photo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class ChatMessage(Base):
    """Group forum messages (identified or anonymous), with optional reply thread."""

    __tablename__ = "chat_messages"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    group_id: Mapped[str] = mapped_column(ForeignKey("groups.id"), index=True)
    sender_id: Mapped[str] = mapped_column(ForeignKey("profiles.id"), index=True)
    parent_id: Mapped[str | None] = mapped_column(
        ForeignKey("chat_messages.id"), nullable=True, index=True
    )
    is_anonymous: Mapped[bool] = mapped_column(Boolean, default=False)
    # all | assignment | user
    recipient_type: Mapped[str] = mapped_column(String(32), default="all")
    recipient_id: Mapped[str | None] = mapped_column(ForeignKey("profiles.id"), nullable=True)
    body: Mapped[str] = mapped_column(Text)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
