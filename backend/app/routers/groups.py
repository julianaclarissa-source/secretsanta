from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.auth.deps import get_current_user
from app.database import get_db
from app.draw.algorithm import max_restrictions
from app.models import (
    DrawExclusion,
    Group,
    GroupEventLog,
    GroupMember,
    Invite,
    MemberStatus,
    Profile,
    RevealMode,
)
from app.schemas import (
    AcceptInviteRequest,
    AssignmentOut,
    CancelDrawRequest,
    DrawRunRequest,
    ExclusionCreate,
    ExclusionOut,
    GroupCreate,
    GroupOut,
    GroupUpdate,
    InviteCreateRequest,
    InviteOut,
    InvitePasteRequest,
    InvitePasteRow,
    MemberOut,
    MessageOut,
)
from app.services import groups as group_svc
from app.services.invites import parse_invite_blob

router = APIRouter(prefix="/groups", tags=["groups"])


@router.get("", response_model=list[GroupOut])
def my_groups(db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    return group_svc.list_my_groups(db, user)


@router.post("", response_model=GroupOut)
def create_group(
    body: GroupCreate,
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    g = group_svc.create_group(db, user, body)
    return {
        **{
            "id": g.id,
            "name": g.name,
            "cover_url": g.cover_url,
            "invite_code": g.invite_code,
            "draw_at": g.draw_at,
            "delivery_at": g.delivery_at,
            "reveal_mode": g.reveal_mode.value,
            "status": g.status.value,
            "admin_id": g.admin_id,
            "my_role": "admin",
            "my_status": "accepted",
        }
    }


@router.get("/{group_id}", response_model=GroupOut)
def get_group(
    group_id: str,
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    m = group_svc.require_membership(db, group_id, user)
    g = db.get(Group, group_id)
    return {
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
    }


@router.patch("/{group_id}", response_model=GroupOut)
def update_group(
    group_id: str,
    body: GroupUpdate,
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    g, m = group_svc.require_admin(db, group_id, user)
    if body.name is not None:
        g.name = body.name
    if body.cover_url is not None:
        g.cover_url = body.cover_url
    if body.draw_at is not None:
        g.draw_at = body.draw_at
    if body.delivery_at is not None:
        g.delivery_at = body.delivery_at
    if body.reveal_mode is not None and body.reveal_mode in RevealMode.__members__:
        g.reveal_mode = RevealMode(body.reveal_mode)
    if body.exclude_pairs_from_group_id is not None:
        g.exclude_pairs_from_group_id = body.exclude_pairs_from_group_id
    db.commit()
    db.refresh(g)
    return {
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
    }


@router.get("/{group_id}/members", response_model=list[MemberOut])
def list_members(
    group_id: str,
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    m = group_svc.require_membership(db, group_id, user)
    is_admin = m.role.value == "admin"
    rows = db.scalars(
        select(GroupMember)
        .options(joinedload(GroupMember.profile))
        .where(GroupMember.group_id == group_id)
        .order_by(GroupMember.created_at)
    ).all()
    rows = sorted(rows, key=lambda x: (x.profile.nickname or "").lower())
    out = []
    for row in rows:
        item = {
            "id": row.id,
            "profile": group_svc.public_profile(row.profile),
            "role": row.role.value,
            "status": row.status.value,
            "assisted_confirm": row.assisted_confirm,
            "email": row.profile.email if is_admin else None,
            "phone": row.profile.phone if is_admin else None,
        }
        out.append(item)
    return out


@router.post("/{group_id}/invites/validate", response_model=list[InvitePasteRow])
def validate_invites(
    group_id: str,
    body: InvitePasteRequest,
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    group_svc.require_admin(db, group_id, user)
    return parse_invite_blob(body.raw_text)


@router.post("/{group_id}/invites", response_model=list[InviteOut])
def create_invites(
    group_id: str,
    body: InviteCreateRequest,
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    g, _ = group_svc.require_admin(db, group_id, user)
    created = group_svc.create_invites_for_targets(db, g, user, body.emails, body.phones)
    return [
        {
            "id": i.id,
            "email": i.email,
            "phone": i.phone,
            "status": i.status.value,
            "token": i.token,
            "sent_at": i.sent_at,
            "accepted_at": i.accepted_at,
        }
        for i in created
    ]


@router.get("/{group_id}/invites", response_model=list[InviteOut])
def list_invites(
    group_id: str,
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    group_svc.require_admin(db, group_id, user)
    rows = db.scalars(select(Invite).where(Invite.group_id == group_id)).all()
    return [
        {
            "id": i.id,
            "email": i.email,
            "phone": i.phone,
            "status": i.status.value,
            "token": i.token,
            "sent_at": i.sent_at,
            "accepted_at": i.accepted_at,
        }
        for i in rows
    ]


@router.post("/accept", response_model=GroupOut)
def accept_invite(
    body: AcceptInviteRequest,
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    g = group_svc.accept_invite(db, user, token=body.token, invite_code=body.invite_code)
    return {
        "id": g.id,
        "name": g.name,
        "cover_url": g.cover_url,
        "invite_code": g.invite_code,
        "draw_at": g.draw_at,
        "delivery_at": g.delivery_at,
        "reveal_mode": g.reveal_mode.value,
        "status": g.status.value,
        "admin_id": g.admin_id,
        "my_role": "member",
        "my_status": "accepted",
    }


@router.get("/{group_id}/exclusions", response_model=list[ExclusionOut])
def list_exclusions(
    group_id: str,
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    group_svc.require_membership(db, group_id, user)
    edges = db.scalars(select(DrawExclusion).where(DrawExclusion.group_id == group_id)).all()
    by: dict[str, list[DrawExclusion]] = {}
    for e in edges:
        by.setdefault(e.restriction_id, []).append(e)
    out = []
    for rid, es in by.items():
        a = es[0].giver_id
        b = es[0].forbidden_receiver_id
        mutual = len(es) == 2
        out.append(
            {
                "restriction_id": rid,
                "person_a_id": a,
                "person_b_id": b,
                "mutual": mutual,
                "edges": [[e.giver_id, e.forbidden_receiver_id] for e in es],
            }
        )
    return out


@router.post("/{group_id}/exclusions", response_model=ExclusionOut)
def create_exclusion(
    group_id: str,
    body: ExclusionCreate,
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    g, _ = group_svc.require_admin(db, group_id, user)
    r = group_svc.add_exclusion(db, g, user, body.person_a_id, body.person_b_id, body.mutual)
    return {
        "restriction_id": r.restriction_id,
        "person_a_id": body.person_a_id,
        "person_b_id": body.person_b_id,
        "mutual": body.mutual,
        "edges": [list(e) for e in r.edges],
    }


@router.delete("/{group_id}/exclusions/{restriction_id}", response_model=MessageOut)
def delete_exclusion(
    group_id: str,
    restriction_id: str,
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    g, _ = group_svc.require_admin(db, group_id, user)
    if g.status.value == "drawn":
        raise HTTPException(status_code=400, detail="Cancele o sorteio antes")
    db.query(DrawExclusion).filter(
        DrawExclusion.group_id == group_id,
        DrawExclusion.restriction_id == restriction_id,
    ).delete()
    db.commit()
    return {"detail": "Restrição removida"}


@router.get("/{group_id}/exclusion-quota")
def exclusion_quota(
    group_id: str,
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    group_svc.require_membership(db, group_id, user)
    n = db.scalars(
        select(GroupMember).where(
            GroupMember.group_id == group_id,
            GroupMember.status == MemberStatus.accepted,
        )
    ).all()
    restrictions = group_svc.load_restrictions(db, group_id)
    return {
        "participants": len(n),
        "max_restrictions": max_restrictions(len(n)),
        "used": len(restrictions),
    }


@router.post("/{group_id}/draw")
def run_draw(
    group_id: str,
    body: DrawRunRequest,
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    g, _ = group_svc.require_admin(db, group_id, user)
    run = group_svc.run_draw(db, g, user, drop_pending=body.drop_pending)
    return {"draw_run_id": run.id, "status": "drawn"}


@router.post("/{group_id}/draw/cancel", response_model=MessageOut)
def cancel_draw(
    group_id: str,
    body: CancelDrawRequest,
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    g, _ = group_svc.require_admin(db, group_id, user)
    group_svc.cancel_draw(db, g, user, body.justification)
    return {"detail": "Sorteio cancelado"}


@router.post("/{group_id}/members/{member_profile_id}/assisted-confirm", response_model=MessageOut)
def assisted_confirm(
    group_id: str,
    member_profile_id: str,
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    group_svc.require_admin(db, group_id, user)
    m = db.scalar(
        select(GroupMember).where(
            GroupMember.group_id == group_id,
            GroupMember.profile_id == member_profile_id,
        )
    )
    if not m:
        raise HTTPException(status_code=404, detail="Membro não encontrado")
    m.status = MemberStatus.accepted
    m.assisted_confirm = True
    from datetime import datetime, timezone

    m.joined_at = datetime.now(timezone.utc)
    from app.services.notifications import log_event

    log_event(
        db,
        group_id=group_id,
        event_type="assisted_confirm",
        actor_id=user.id,
        details=member_profile_id,
    )
    db.commit()
    return {"detail": "Participante confirmado pelo admin"}


@router.get("/{group_id}/my-assignment", response_model=AssignmentOut)
def get_my_assignment(
    group_id: str,
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    group_svc.require_membership(db, group_id, user)
    g = db.get(Group, group_id)
    return group_svc.my_assignment(db, g, user)


@router.post("/{group_id}/my-assignment/reveal", response_model=AssignmentOut)
def reveal_assignment(
    group_id: str,
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    group_svc.require_membership(db, group_id, user)
    g = db.get(Group, group_id)
    group_svc.record_reveal(db, g, user)
    return group_svc.my_assignment(db, g, user)


@router.get("/{group_id}/admin/assisted-reveal/{member_profile_id}", response_model=AssignmentOut)
def assisted_reveal(
    group_id: str,
    member_profile_id: str,
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    """Admin may view offline participant assignment only if assisted_confirm."""
    g, _ = group_svc.require_admin(db, group_id, user)
    m = db.scalar(
        select(GroupMember).where(
            GroupMember.group_id == group_id,
            GroupMember.profile_id == member_profile_id,
        )
    )
    if not m or not m.assisted_confirm:
        raise HTTPException(
            status_code=403,
            detail="Revelação assistida só para participantes confirmados offline",
        )
    target = db.get(Profile, member_profile_id)
    from app.services.notifications import log_event

    log_event(
        db,
        group_id=group_id,
        event_type="assisted_reveal",
        actor_id=user.id,
        details=member_profile_id,
    )
    db.commit()
    return group_svc.my_assignment(db, g, target)


@router.get("/{group_id}/pair-map")
def get_pair_map(
    group_id: str,
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    group_svc.require_membership(db, group_id, user)
    g = db.get(Group, group_id)
    return group_svc.pair_map(db, g)


@router.get("/{group_id}/events")
def group_events(
    group_id: str,
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    group_svc.require_admin(db, group_id, user)
    rows = db.scalars(
        select(GroupEventLog)
        .where(GroupEventLog.group_id == group_id)
        .order_by(GroupEventLog.created_at.desc())
    ).all()
    return rows
