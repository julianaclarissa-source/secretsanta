from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import or_, select, text
from sqlalchemy.orm import Session

from app.auth.deps import get_current_user
from app.database import engine, get_db
from app.models import ChatMessage, Group, GroupStatus, MemberRole, Profile
from app.services import groups as group_svc
from app.services.notifications import create_notification

router = APIRouter(prefix="/groups", tags=["chat"])


def ensure_chat_schema() -> None:
    """SQLite-friendly additive migration for chat columns."""
    if not str(engine.url).startswith("sqlite"):
        return
    with engine.begin() as conn:
        exists = conn.execute(
            text("SELECT name FROM sqlite_master WHERE type='table' AND name='chat_messages'")
        ).fetchone()
        if not exists:
            return
        cols = {row[1] for row in conn.execute(text("PRAGMA table_info(chat_messages)"))}
        if "parent_id" not in cols:
            conn.execute(text("ALTER TABLE chat_messages ADD COLUMN parent_id VARCHAR(36)"))
        if "deleted_at" not in cols:
            conn.execute(text("ALTER TABLE chat_messages ADD COLUMN deleted_at DATETIME"))


class ChatPost(BaseModel):
    body: str = Field(min_length=1, max_length=2000)
    is_anonymous: bool = False
    recipient_type: str = "all"  # all | assignment | user
    recipient_id: str | None = None
    parent_id: str | None = None


class ChatOut(BaseModel):
    id: str
    body: str
    is_anonymous: bool
    recipient_type: str
    recipient_id: str | None
    parent_id: str | None = None
    sender_label: str
    sender_id: str | None
    sender_photo_url: str | None = None
    created_at: datetime
    deleted: bool = False
    can_delete: bool = False


def _aware_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _serialize(
    db: Session,
    m: ChatMessage,
    viewer_id: str,
    *,
    is_admin: bool = False,
) -> ChatOut:
    # Anonymous stays anonymous for everyone (including the sender).
    if m.is_anonymous:
        label = "Anônimo"
        sid = None
        photo = None
    else:
        sender = db.get(Profile, m.sender_id)
        label = sender.nickname if sender else "Participante"
        sid = m.sender_id
        photo = sender.photo_url if sender else None
    return ChatOut(
        id=m.id,
        body=m.body,
        is_anonymous=m.is_anonymous,
        recipient_type=m.recipient_type,
        recipient_id=m.recipient_id,
        parent_id=m.parent_id,
        sender_label=label,
        sender_id=sid,
        sender_photo_url=photo,
        created_at=_aware_utc(m.created_at) or m.created_at,
        can_delete=is_admin or m.sender_id == viewer_id,
    )


def _visible_query(group_id: str, user_id: str):
    return (
        select(ChatMessage)
        .where(
            ChatMessage.group_id == group_id,
            ChatMessage.deleted_at.is_(None),
            or_(
                ChatMessage.recipient_type == "all",
                ChatMessage.sender_id == user_id,
                ChatMessage.recipient_id == user_id,
            ),
        )
        .order_by(ChatMessage.created_at.asc())
    )


@router.get("/{group_id}/messages", response_model=list[ChatOut])
def list_messages(
    group_id: str,
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    ensure_chat_schema()
    membership = group_svc.require_membership(db, group_id, user)
    is_admin = membership.role == MemberRole.admin
    rows = db.scalars(_visible_query(group_id, user.id)).all()
    return [_serialize(db, m, user.id, is_admin=is_admin) for m in rows]


@router.post("/{group_id}/messages", response_model=ChatOut)
def post_message(
    group_id: str,
    body: ChatPost,
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    ensure_chat_schema()
    membership = group_svc.require_membership(db, group_id, user)
    is_admin = membership.role == MemberRole.admin
    group = db.get(Group, group_id)
    if not group:
        raise HTTPException(status_code=404, detail="Grupo não encontrado")
    if group.status == GroupStatus.completed:
        raise HTTPException(status_code=400, detail="Chat arquivado — grupo concluído")

    parent: ChatMessage | None = None
    if body.parent_id:
        parent = db.get(ChatMessage, body.parent_id)
        if not parent or parent.group_id != group_id or parent.deleted_at is not None:
            raise HTTPException(status_code=404, detail="Mensagem pai não encontrada")
        if parent.parent_id:
            # Keep threads one level deep (reply to root)
            parent = db.get(ChatMessage, parent.parent_id) or parent

    stored_type = "all"
    stored_rid: str | None = None

    if body.parent_id:
        # Replies inherit public thread visibility
        stored_type = "all"
        stored_rid = None
    elif body.recipient_type == "all":
        stored_type = "all"
    elif body.recipient_type == "assignment":
        try:
            assign = group_svc.my_assignment(db, group, user)
        except HTTPException as exc:
            raise HTTPException(
                status_code=400,
                detail="Só é possível enviar para 'Quem eu tirei' após o sorteio",
            ) from exc
        stored_type = "user"
        stored_rid = assign["receiver"]["id"]
    elif body.recipient_type == "user":
        if not body.recipient_id:
            raise HTTPException(status_code=400, detail="Informe o destinatário")
        stored_type = "user"
        stored_rid = body.recipient_id
    else:
        raise HTTPException(status_code=400, detail="Destinatário inválido")

    msg = ChatMessage(
        group_id=group_id,
        sender_id=user.id,
        parent_id=parent.id if parent else None,
        is_anonymous=body.is_anonymous,
        recipient_type=stored_type,
        recipient_id=stored_rid,
        body=body.body.strip(),
        created_at=datetime.now(timezone.utc),
    )
    db.add(msg)
    db.flush()

    notify_ids: set[str] = set()
    if stored_rid and stored_rid != user.id:
        notify_ids.add(stored_rid)
    if parent and parent.sender_id != user.id:
        notify_ids.add(parent.sender_id)
    for uid in notify_ids:
        create_notification(
            db,
            user_id=uid,
            type="chat_direct",
            title="Nova mensagem no Chat",
            body="Você recebeu uma mensagem" + (" anônima" if msg.is_anonymous else ""),
            group_id=group_id,
            digest_pending=True,
        )
    db.commit()
    db.refresh(msg)
    return _serialize(db, msg, user.id, is_admin=is_admin)


@router.delete("/{group_id}/messages/{message_id}")
def delete_message(
    group_id: str,
    message_id: str,
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    ensure_chat_schema()
    membership = group_svc.require_membership(db, group_id, user)
    msg = db.get(ChatMessage, message_id)
    if not msg or msg.group_id != group_id or msg.deleted_at is not None:
        raise HTTPException(status_code=404, detail="Mensagem não encontrada")
    if membership.role != MemberRole.admin and msg.sender_id != user.id:
        raise HTTPException(status_code=403, detail="Sem permissão")
    now = datetime.now(timezone.utc)
    msg.deleted_at = now
    # Soft-delete nested replies with the parent
    children = db.scalars(
        select(ChatMessage).where(
            ChatMessage.parent_id == msg.id,
            ChatMessage.deleted_at.is_(None),
        )
    ).all()
    for child in children:
        child.deleted_at = now
    db.commit()
    return {"detail": "Mensagem removida"}
