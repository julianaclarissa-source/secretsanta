from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, EmailStr, Field


class ProfilePublic(BaseModel):
    id: str
    nickname: str
    photo_url: str | None = None
    motto: str = ""
    wishlist: str = ""

    model_config = {"from_attributes": True}


class ProfileMe(ProfilePublic):
    email: str
    phone: str | None = None
    notify_sino: bool = True
    notify_email_digest: bool = True
    notify_operational_email: bool = True
    created_at: datetime | None = None


class ProfileUpdate(BaseModel):
    nickname: str | None = None
    photo_url: str | None = None
    motto: str | None = None
    wishlist: str | None = None
    phone: str | None = None
    notify_sino: bool | None = None
    notify_email_digest: bool | None = None
    notify_operational_email: bool | None = None


class GroupCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    delivery_at: datetime | None = None
    draw_at: datetime | None = None
    reveal_mode: str = "scratch"
    cover_url: str | None = None


class GroupCloneRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    delivery_at: datetime | None = None
    draw_at: datetime | None = None


class GroupUpdate(BaseModel):
    name: str | None = None
    delivery_at: datetime | None = None
    draw_at: datetime | None = None
    reveal_mode: str | None = None
    cover_url: str | None = None
    exclude_pairs_from_group_id: str | None = None


class GroupOut(BaseModel):
    id: str
    name: str
    cover_url: str | None
    invite_code: str
    draw_at: datetime | None
    delivery_at: datetime | None
    reveal_mode: str
    status: str
    admin_id: str
    my_role: str | None = None
    my_status: str | None = None
    created_at: datetime | None = None

    model_config = {"from_attributes": True}


class WishlistItem(BaseModel):
    text: str = ""
    url: str = ""
    note: str = ""


class WishlistOut(BaseModel):
    group_id: str
    items: list[WishlistItem]


class WishlistUpdate(BaseModel):
    items: list[WishlistItem]


class MemberOut(BaseModel):
    id: str
    profile: ProfilePublic
    role: str
    status: str
    assisted_confirm: bool = False
    email: str | None = None
    phone: str | None = None
    wishlist: str = ""  # resolved per-group wishlist text/JSON for display


class InvitePasteRequest(BaseModel):
    raw_text: str


class InvitePasteRow(BaseModel):
    raw: str
    kind: str  # email | phone | invalid
    normalized: str | None = None
    valid: bool
    error: str | None = None


class InviteCreateRequest(BaseModel):
    emails: list[str] = []
    phones: list[str] = []


class InviteOut(BaseModel):
    id: str
    email: str | None
    phone: str | None
    status: str
    token: str
    sent_at: datetime | None
    accepted_at: datetime | None


class ExclusionCreate(BaseModel):
    person_a_id: str
    person_b_id: str
    mutual: bool = True


class ExclusionOut(BaseModel):
    restriction_id: str
    person_a_id: str
    person_b_id: str
    mutual: bool
    edges: list[list[str]]


class DrawRunRequest(BaseModel):
    drop_pending: bool | None = None
    # If pending exist and drop_pending is None -> 409 with pending list


class CancelDrawRequest(BaseModel):
    justification: str | None = None


class AssignmentOut(BaseModel):
    group_id: str
    receiver: ProfilePublic
    first_revealed_at: datetime | None = None
    reveal_mode: str


class PairMapItem(BaseModel):
    giver: ProfilePublic
    receiver: ProfilePublic


class NotificationOut(BaseModel):
    id: str
    type: str
    title: str
    body: str
    group_id: str | None
    read: bool
    digest_pending: bool = False
    created_at: datetime

    model_config = {"from_attributes": True}


class EventLogOut(BaseModel):
    id: str
    event_type: str
    details: str
    actor_id: str | None
    created_at: datetime

    model_config = {"from_attributes": True}


class SeedRequest(BaseModel):
    group_id: str | None = None
    n_bots: int = Field(default=8, ge=3, le=40)
    state: str = "pre_draw"  # pre_draw | drawn | completed
    with_exclusions: bool = True


class SeedResponse(BaseModel):
    group_id: str
    invite_code: str
    admin_id: str
    admin_email: str
    bot_emails: list[str]
    bot_ids: list[str]
    demo_password: str
    state: str


class MessageOut(BaseModel):
    detail: str
    extra: dict[str, Any] | None = None


class AcceptInviteRequest(BaseModel):
    token: str | None = None
    invite_code: str | None = None


class BootstrapProfileRequest(BaseModel):
    email: EmailStr
    nickname: str | None = None
