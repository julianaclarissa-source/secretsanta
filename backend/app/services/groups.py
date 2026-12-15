from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.config import get_settings
from app.draw.algorithm import Restriction, draw_derangement, max_restrictions, validate_draw_config
from app.models import (
    DrawExclusion,
    DrawResult,
    DrawRun,
    Group,
    GroupMember,
    GroupStatus,
    Invite,
    InviteStatus,
    MemberRole,
    MemberStatus,
    Profile,
    Reveal,
    RevealMode,
)
from app.services.email import notify_operational
from app.services.invites import new_invite_code, new_invite_token
from app.services.notifications import create_notification, log_event


def require_membership(db: Session, group_id: str, user: Profile) -> GroupMember:
    m = db.scalar(
        select(GroupMember).where(
            GroupMember.group_id == group_id,
            GroupMember.profile_id == user.id,
            GroupMember.status.in_([MemberStatus.accepted, MemberStatus.invited]),
        )
    )
    if not m:
        raise HTTPException(status_code=403, detail="Você não participa deste grupo")
    return m


def require_admin(db: Session, group_id: str, user: Profile) -> tuple[Group, GroupMember]:
    group = db.get(Group, group_id)
    if not group:
        raise HTTPException(status_code=404, detail="Grupo não encontrado")
    m = require_membership(db, group_id, user)
    if m.role != MemberRole.admin and group.admin_id != user.id:
        raise HTTPException(status_code=403, detail="Apenas o admin do grupo")
    return group, m


def create_group(db: Session, admin: Profile, data) -> Group:
    group = Group(
        name=data.name,
        cover_url=getattr(data, "cover_url", None),
        invite_code=new_invite_code(),
        draw_at=getattr(data, "draw_at", None),
        delivery_at=getattr(data, "delivery_at", None),
        reveal_mode=RevealMode(data.reveal_mode)
        if getattr(data, "reveal_mode", None) in RevealMode.__members__
        else RevealMode.scratch,
        status=GroupStatus.active,
        admin_id=admin.id,
    )
    db.add(group)
    db.flush()
    db.add(
        GroupMember(
            group_id=group.id,
            profile_id=admin.id,
            role=MemberRole.admin,
            status=MemberStatus.accepted,
            joined_at=datetime.now(timezone.utc),
        )
    )
    log_event(db, group_id=group.id, event_type="group_created", actor_id=admin.id)
    db.commit()
    db.refresh(group)
    return group


def clone_group(
    db: Session,
    source: Group,
    admin: Profile,
    *,
    name: str,
    draw_at: datetime | None = None,
    delivery_at: datetime | None = None,
) -> Group:
    """Create a new active group from a past/current one: members + exclusions, no draw."""
    new_group = Group(
        name=name.strip() or f"Cópia de {source.name}",
        cover_url=source.cover_url,
        invite_code=new_invite_code(),
        draw_at=draw_at,
        delivery_at=delivery_at,
        reveal_mode=source.reveal_mode,
        status=GroupStatus.active,
        admin_id=admin.id,
        exclude_pairs_from_group_id=source.id,
    )
    db.add(new_group)
    db.flush()
    db.add(
        GroupMember(
            group_id=new_group.id,
            profile_id=admin.id,
            role=MemberRole.admin,
            status=MemberStatus.accepted,
            joined_at=datetime.now(timezone.utc),
        )
    )

    members = db.scalars(
        select(GroupMember).where(
            GroupMember.group_id == source.id,
            GroupMember.status.in_([MemberStatus.accepted, MemberStatus.invited]),
            GroupMember.profile_id != admin.id,
        )
    ).all()
    for m in members:
        db.add(
            GroupMember(
                group_id=new_group.id,
                profile_id=m.profile_id,
                role=MemberRole.member,
                status=MemberStatus.invited,
            )
        )

    # Copy exclusion pairs (new restriction ids)
    import uuid

    edges = db.scalars(select(DrawExclusion).where(DrawExclusion.group_id == source.id)).all()
    by_rid: dict[str, list[DrawExclusion]] = {}
    for e in edges:
        by_rid.setdefault(e.restriction_id, []).append(e)
    member_ids = {admin.id} | {m.profile_id for m in members}
    for old_edges in by_rid.values():
        a = old_edges[0].giver_id
        b = old_edges[0].forbidden_receiver_id
        if a not in member_ids or b not in member_ids:
            continue
        rid = str(uuid.uuid4())
        for e in old_edges:
            if e.giver_id in member_ids and e.forbidden_receiver_id in member_ids:
                db.add(
                    DrawExclusion(
                        group_id=new_group.id,
                        giver_id=e.giver_id,
                        forbidden_receiver_id=e.forbidden_receiver_id,
                        restriction_id=rid,
                    )
                )

    log_event(
        db,
        group_id=new_group.id,
        event_type="group_cloned",
        actor_id=admin.id,
        details=source.id,
    )
    db.commit()
    db.refresh(new_group)
    return new_group


def public_profile(p: Profile, wishlist_override: str | None = None):
    return {
        "id": p.id,
        "nickname": p.nickname,
        "photo_url": p.photo_url,
        "motto": p.motto,
        "wishlist": wishlist_override if wishlist_override is not None else (p.wishlist or ""),
    }


def member_wishlist_text(member: GroupMember) -> str:
    """Prefer per-group wishlist; fall back to profile global wishlist."""
    if member.wishlist and member.wishlist.strip():
        return member.wishlist
    return member.profile.wishlist or "" if member.profile else ""


def list_my_groups(db: Session, user: Profile) -> list[dict]:
    rows = db.scalars(
        select(GroupMember)
        .options(joinedload(GroupMember.group))
        .where(
            GroupMember.profile_id == user.id,
            GroupMember.status != MemberStatus.removed,
        )
    ).all()
    out = []
    for m in rows:
        g = m.group
        out.append(
            {
                "id": g.id,
                "name": g.name,
                "cover_url": g.cover_url,
                "invite_code": g.invite_code,
                "draw_at": g.draw_at,
                "delivery_at": g.delivery_at,
                "reveal_mode": g.reveal_mode.value,
                "status": g.status.value,
                "admin_id": g.admin_id,
                "my_role": m.role.value,
                "my_status": m.status.value,
                "created_at": g.created_at,
            }
        )
    out.sort(key=lambda x: x.get("created_at") or datetime.min.replace(tzinfo=timezone.utc), reverse=True)
    return out


def active_groups_for(user_groups: list[dict]) -> list[dict]:
    """Active = not completed, or delivery within D+2 window conceptually status field."""
    return [g for g in user_groups if g["status"] in {"draft", "active", "drawn"}]


def load_restrictions(db: Session, group_id: str) -> list[Restriction]:
    edges = db.scalars(select(DrawExclusion).where(DrawExclusion.group_id == group_id)).all()
    by_id: dict[str, list[tuple[str, str]]] = {}
    for e in edges:
        by_id.setdefault(e.restriction_id, []).append((e.giver_id, e.forbidden_receiver_id))
    return [Restriction(restriction_id=rid, edges=tuple(es)) for rid, es in by_id.items()]


def add_exclusion(
    db: Session,
    group: Group,
    admin: Profile,
    person_a: str,
    person_b: str,
    mutual: bool,
) -> Restriction:
    if group.status == GroupStatus.drawn:
        raise HTTPException(status_code=400, detail="Cancele o sorteio antes de alterar restrições")
    if person_a == person_b:
        raise HTTPException(status_code=400, detail="Restrição inválida")

    members = db.scalars(
        select(GroupMember).where(
            GroupMember.group_id == group.id,
            GroupMember.status == MemberStatus.accepted,
        )
    ).all()
    ids = {m.profile_id for m in members}
    if person_a not in ids or person_b not in ids:
        raise HTTPException(status_code=400, detail="Ambos devem ser participantes aceitos")

    existing = load_restrictions(db, group.id)
    n = len(ids)
    if len(existing) >= max_restrictions(n):
        raise HTTPException(
            status_code=400,
            detail=f"Limite de {max_restrictions(n)} restrições atingido (floor(n/4))",
        )

    import uuid

    rid = str(uuid.uuid4())
    edges = [(person_a, person_b)]
    if mutual:
        edges.append((person_b, person_a))
    candidate = Restriction(restriction_id=rid, edges=tuple(edges))
    errors = validate_draw_config(list(ids), [*existing, candidate])
    # Allow adding even if currently unsat? Spec says validate equilíbrio — reject if breaks.
    # Quota errors already checked; balance may fail with few people — still allow store but warn?
    # Plan: reject if balance fails when n>=3
    bal = [e for e in errors if e.code not in {"too_few"}]
    # If only too_few, ok to store
    hard = [e for e in bal if e.code in {"quota_exceeded", "per_person_exceeded", "no_options", "unsatisfiable"}]
    if hard:
        raise HTTPException(status_code=400, detail=hard[0].message, headers={"X-Error-Code": hard[0].code})

    for g, r in edges:
        db.add(
            DrawExclusion(
                group_id=group.id,
                giver_id=g,
                forbidden_receiver_id=r,
                restriction_id=rid,
            )
        )
    log_event(
        db,
        group_id=group.id,
        event_type="exclusion_added",
        actor_id=admin.id,
        details=rid,
    )
    db.commit()
    return candidate


def run_draw(
    db: Session,
    group: Group,
    admin: Profile,
    *,
    drop_pending: bool | None,
) -> DrawRun:
    if group.status == GroupStatus.drawn:
        raise HTTPException(status_code=400, detail="Já existe sorteio ativo; cancele para refazer")

    pending = db.scalars(
        select(GroupMember).where(
            GroupMember.group_id == group.id,
            GroupMember.status == MemberStatus.invited,
        )
    ).all()
    if pending and drop_pending is None:
        raise HTTPException(
            status_code=409,
            detail={
                "code": "pending_members",
                "message": "Há convites pendentes. Exclua-os ou confirme-os antes do sorteio.",
                "pending_ids": [m.profile_id for m in pending],
            },
        )
    if pending and drop_pending:
        for m in pending:
            m.status = MemberStatus.not_confirmed
            create_notification(
                db,
                user_id=m.profile_id,
                type="removed_not_confirmed",
                title="Você não participou do sorteio",
                body="Não participou do sorteio — usuário não confirmado",
                group_id=group.id,
            )
            profile = db.get(Profile, m.profile_id)
            if profile:
                notify_operational(
                    db,
                    profile,
                    subject="Remoção do sorteio — não confirmado",
                    html="<p>Você foi removido do sorteio por falta de confirmação.</p>",
                    template="removed_pending",
                )

    accepted = db.scalars(
        select(GroupMember).where(
            GroupMember.group_id == group.id,
            GroupMember.status == MemberStatus.accepted,
        )
    ).all()
    participants = [m.profile_id for m in accepted]
    restrictions = load_restrictions(db, group.id)

    extra: list[tuple[str, str]] = []
    if group.exclude_pairs_from_group_id:
        prev_run = db.scalar(
            select(DrawRun).where(
                DrawRun.group_id == group.exclude_pairs_from_group_id,
                DrawRun.active.is_(True),
            )
        )
        if prev_run:
            for row in db.scalars(
                select(DrawResult).where(DrawResult.draw_run_id == prev_run.id)
            ).all():
                extra.append((row.giver_id, row.receiver_id))

    errors = validate_draw_config(participants, restrictions, extra)
    if errors:
        raise HTTPException(status_code=400, detail=errors[0].message)

    try:
        mapping = draw_derangement(participants, restrictions, extra_edges=extra)
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    run = DrawRun(group_id=group.id, admin_id=admin.id, active=True)
    db.add(run)
    db.flush()
    for giver, receiver in mapping.items():
        db.add(
            DrawResult(
                group_id=group.id,
                draw_run_id=run.id,
                giver_id=giver,
                receiver_id=receiver,
            )
        )
    group.status = GroupStatus.drawn
    if group.draw_at is None:
        group.draw_at = datetime.now(timezone.utc)
    log_event(db, group_id=group.id, event_type="draw_run", actor_id=admin.id, details=run.id)

    for pid in participants:
        create_notification(
            db,
            user_id=pid,
            type="draw_done",
            title="Sorteio realizado!",
            body=f"O sorteio do grupo {group.name} foi realizado.",
            group_id=group.id,
        )
        profile = db.get(Profile, pid)
        if profile:
            notify_operational(
                db,
                profile,
                subject="Sorteio realizado",
                html=f"<p>O sorteio do grupo <b>{group.name}</b> foi realizado. Entre no app para revelar quem você tirou.</p>",
                template="draw_done",
            )

    db.commit()
    db.refresh(run)
    return run


def delete_group(
    db: Session,
    group: Group,
    admin: Profile,
    *,
    justification: str | None = None,
) -> None:
    """Cancel/delete the whole group event (admin only). Soft-cancels; history kept."""
    if group.status == GroupStatus.cancelled:
        raise HTTPException(status_code=400, detail="Grupo já foi cancelado")
    if group.status == GroupStatus.drawn:
        run = db.scalar(
            select(DrawRun).where(DrawRun.group_id == group.id, DrawRun.active.is_(True))
        )
        if run:
            run.active = False
            run.cancellation_justification = justification or "Grupo cancelado"
            run.cancelled_at = datetime.now(timezone.utc)
            db.query(DrawResult).filter(DrawResult.draw_run_id == run.id).delete()
            db.query(Reveal).filter(Reveal.group_id == group.id).delete()

    group.status = GroupStatus.cancelled
    reason = justification or f"O admin cancelou o grupo {group.name}."
    log_event(
        db,
        group_id=group.id,
        event_type="group_cancelled",
        actor_id=admin.id,
        details=reason,
    )
    members = db.scalars(
        select(GroupMember).where(
            GroupMember.group_id == group.id,
            GroupMember.status.in_([MemberStatus.accepted, MemberStatus.invited]),
        )
    ).all()
    for m in members:
        create_notification(
            db,
            user_id=m.profile_id,
            type="group_cancelled",
            title="Grupo cancelado",
            body=reason,
            group_id=group.id,
        )
    db.commit()


def cancel_draw(db: Session, group: Group, admin: Profile, justification: str | None) -> None:
    run = db.scalar(
        select(DrawRun).where(DrawRun.group_id == group.id, DrawRun.active.is_(True))
    )
    if not run:
        raise HTTPException(status_code=400, detail="Não há sorteio ativo")
    run.active = False
    run.cancellation_justification = justification
    run.cancelled_at = datetime.now(timezone.utc)
    db.query(DrawResult).filter(DrawResult.draw_run_id == run.id).delete()
    db.query(Reveal).filter(Reveal.group_id == group.id).delete()
    group.status = GroupStatus.active
    log_event(
        db,
        group_id=group.id,
        event_type="draw_cancelled",
        actor_id=admin.id,
        details=justification or "",
    )
    members = db.scalars(
        select(GroupMember).where(
            GroupMember.group_id == group.id,
            GroupMember.status == MemberStatus.accepted,
        )
    ).all()
    for m in members:
        create_notification(
            db,
            user_id=m.profile_id,
            type="draw_cancelled",
            title="Sorteio cancelado",
            body=justification or f"O admin cancelou o sorteio de {group.name}.",
            group_id=group.id,
        )
    db.commit()


def my_assignment(db: Session, group: Group, user: Profile) -> dict:
    if group.status not in {GroupStatus.drawn, GroupStatus.completed}:
        raise HTTPException(status_code=404, detail="Sorteio ainda não realizado")
    run = db.scalar(
        select(DrawRun).where(DrawRun.group_id == group.id, DrawRun.active.is_(True))
    )
    if not run:
        raise HTTPException(status_code=404, detail="Sorteio não encontrado")
    result = db.scalar(
        select(DrawResult).where(
            DrawResult.draw_run_id == run.id,
            DrawResult.giver_id == user.id,
        )
    )
    if not result:
        raise HTTPException(status_code=404, detail="Você não está no sorteio")
    receiver = db.get(Profile, result.receiver_id)
    recv_member = db.scalar(
        select(GroupMember).where(
            GroupMember.group_id == group.id,
            GroupMember.profile_id == result.receiver_id,
        )
    )
    wl = member_wishlist_text(recv_member) if recv_member else (receiver.wishlist if receiver else "")
    reveal = db.scalar(
        select(Reveal).where(Reveal.group_id == group.id, Reveal.profile_id == user.id)
    )
    return {
        "group_id": group.id,
        "receiver": public_profile(receiver, wishlist_override=wl),
        "first_revealed_at": reveal.first_revealed_at if reveal else None,
        "reveal_mode": group.reveal_mode.value,
    }


def remove_member(db: Session, group: Group, admin: Profile, member_profile_id: str) -> None:
    if group.status == GroupStatus.drawn:
        raise HTTPException(
            status_code=400,
            detail="Cancele o sorteio antes de remover participantes",
        )
    if member_profile_id == group.admin_id:
        raise HTTPException(status_code=400, detail="Não é possível remover o admin do grupo")
    m = db.scalar(
        select(GroupMember).where(
            GroupMember.group_id == group.id,
            GroupMember.profile_id == member_profile_id,
        )
    )
    if not m or m.status == MemberStatus.removed:
        raise HTTPException(status_code=404, detail="Participante não encontrado")
    m.status = MemberStatus.removed
    log_event(
        db,
        group_id=group.id,
        event_type="member_removed",
        actor_id=admin.id,
        details=member_profile_id,
    )
    create_notification(
        db,
        user_id=member_profile_id,
        type="member_removed",
        title="Removido do grupo",
        body=f"Você foi removido do grupo {group.name}.",
        group_id=group.id,
    )
    db.commit()


def record_reveal(db: Session, group: Group, user: Profile) -> Reveal:
    existing = db.scalar(
        select(Reveal).where(Reveal.group_id == group.id, Reveal.profile_id == user.id)
    )
    if existing:
        return existing
    # Ensure assignment exists
    my_assignment(db, group, user)
    r = Reveal(group_id=group.id, profile_id=user.id)
    db.add(r)
    db.commit()
    db.refresh(r)
    return r


def pair_map(db: Session, group: Group) -> list[dict]:
    if group.status != GroupStatus.completed:
        raise HTTPException(
            status_code=403,
            detail="Mapa completo só disponível após conclusão do grupo (D+2 da entrega)",
        )
    run = db.scalar(
        select(DrawRun).where(DrawRun.group_id == group.id, DrawRun.active.is_(True))
    )
    if not run:
        return []
    rows = db.scalars(select(DrawResult).where(DrawResult.draw_run_id == run.id)).all()
    out = []
    for row in rows:
        giver = db.get(Profile, row.giver_id)
        receiver = db.get(Profile, row.receiver_id)
        out.append({"giver": public_profile(giver), "receiver": public_profile(receiver)})
    return out


def maybe_complete_groups(db: Session) -> int:
    """Mark groups completed when now > delivery_at + 2 days."""
    now = datetime.now(timezone.utc)
    groups = db.scalars(
        select(Group).where(Group.status == GroupStatus.drawn, Group.delivery_at.is_not(None))
    ).all()
    count = 0
    for g in groups:
        delivery = g.delivery_at
        if delivery.tzinfo is None:
            delivery = delivery.replace(tzinfo=timezone.utc)
        if now > delivery + timedelta(days=2):
            g.status = GroupStatus.completed
            count += 1
            log_event(db, group_id=g.id, event_type="group_completed", details="D+2")
    if count:
        db.commit()
    return count


def create_invites_for_targets(
    db: Session,
    group: Group,
    admin: Profile,
    emails: list[str],
    phones: list[str],
) -> list[Invite]:
    created: list[Invite] = []
    for email in emails:
        inv = Invite(
            group_id=group.id,
            token=new_invite_token(),
            email=email.lower(),
            status=InviteStatus.pending,
            sent_at=datetime.now(timezone.utc),
        )
        db.add(inv)
        # Ensure placeholder member if profile exists
        profile = db.scalar(select(Profile).where(Profile.email == email.lower()))
        if profile:
            existing = db.scalar(
                select(GroupMember).where(
                    GroupMember.group_id == group.id,
                    GroupMember.profile_id == profile.id,
                )
            )
            if not existing:
                db.add(
                    GroupMember(
                        group_id=group.id,
                        profile_id=profile.id,
                        role=MemberRole.member,
                        status=MemberStatus.invited,
                    )
                )
            create_notification(
                db,
                user_id=profile.id,
                type="invite",
                title=f"Convite para {group.name}",
                body="Você foi convidado para um Amigo Secreto.",
                group_id=group.id,
            )
            link = f"{get_settings().frontend_url.rstrip('/')}/convite/{inv.token}"
            notify_operational(
                db,
                profile,
                subject=f"Convite — {group.name}",
                html=(
                    f"<p>Você foi convidado para <b>{group.name}</b>.</p>"
                    f"<p><a href=\"{link}\">Aceitar convite</a></p>"
                    f"<p>Ou use o código: <b>{group.invite_code}</b></p>"
                ),
                template="invite",
            )
        created.append(inv)
    for phone in phones:
        inv = Invite(
            group_id=group.id,
            token=new_invite_token(),
            phone=phone,
            status=InviteStatus.pending,
            sent_at=datetime.now(timezone.utc),
        )
        db.add(inv)
        created.append(inv)
    log_event(
        db,
        group_id=group.id,
        event_type="invites_sent",
        actor_id=admin.id,
        details=f"emails={len(emails)} phones={len(phones)}",
    )
    db.commit()
    return created


def accept_invite(
    db: Session,
    user: Profile,
    *,
    token: str | None,
    invite_code: str | None,
) -> Group:
    group: Group | None = None
    invite: Invite | None = None
    if token:
        invite = db.scalar(select(Invite).where(Invite.token == token))
        if not invite:
            raise HTTPException(status_code=404, detail="Convite inválido")
        group = db.get(Group, invite.group_id)
    elif invite_code:
        group = db.scalar(select(Group).where(Group.invite_code == invite_code.upper()))
        if not group:
            raise HTTPException(status_code=404, detail="Código inválido")
    else:
        raise HTTPException(status_code=400, detail="Informe token ou código")

    assert group is not None
    if group.status == GroupStatus.drawn:
        raise HTTPException(
            status_code=400,
            detail="Sorteio já realizado — peça ao admin para cancelar se quiser entrar",
        )
    if group.status == GroupStatus.completed:
        raise HTTPException(status_code=400, detail="Grupo já concluído")

    member = db.scalar(
        select(GroupMember).where(
            GroupMember.group_id == group.id,
            GroupMember.profile_id == user.id,
        )
    )
    if member and member.status == MemberStatus.accepted:
        return group
    if member:
        member.status = MemberStatus.accepted
        member.joined_at = datetime.now(timezone.utc)
    else:
        db.add(
            GroupMember(
                group_id=group.id,
                profile_id=user.id,
                role=MemberRole.member,
                status=MemberStatus.accepted,
                joined_at=datetime.now(timezone.utc),
            )
        )
    if invite:
        invite.status = InviteStatus.accepted
        invite.accepted_at = datetime.now(timezone.utc)
        if not invite.email:
            invite.email = user.email
    log_event(
        db,
        group_id=group.id,
        event_type="invite_accepted",
        actor_id=user.id,
        details=user.nickname,
    )
    db.commit()
    db.refresh(group)
    return group
