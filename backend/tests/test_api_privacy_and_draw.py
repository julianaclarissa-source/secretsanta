from tests.conftest import auth_header


def _create_group(client, admin):
    r = client.post(
        "/api/groups",
        json={"name": "Natal Família"},
        headers=auth_header(admin),
    )
    assert r.status_code == 200, r.text
    return r.json()


def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_full_draw_and_privacy(client, users):
    admin, *rest = users
    group = _create_group(client, admin)
    gid = group["id"]

    # Add others via invite code accept
    for u in rest:
        r = client.post(
            "/api/groups/accept",
            json={"invite_code": group["invite_code"]},
            headers=auth_header(u),
        )
        assert r.status_code == 200, r.text

    # Exclusion: Alice cannot draw Bob (mutual)
    r = client.post(
        f"/api/groups/{gid}/exclusions",
        json={"person_a_id": users[0].id, "person_b_id": users[1].id, "mutual": True},
        headers=auth_header(admin),
    )
    assert r.status_code == 200, r.text

    quota = client.get(f"/api/groups/{gid}/exclusion-quota", headers=auth_header(admin)).json()
    assert quota["participants"] == 8
    assert quota["max_restrictions"] == 2
    assert quota["used"] == 1

    r = client.post(
        f"/api/groups/{gid}/draw",
        json={"drop_pending": True},
        headers=auth_header(admin),
    )
    assert r.status_code == 200, r.text

    # Each user sees only own assignment
    assign_a = client.get(
        f"/api/groups/{gid}/my-assignment",
        headers=auth_header(users[0]),
    ).json()
    assign_b = client.get(
        f"/api/groups/{gid}/my-assignment",
        headers=auth_header(users[1]),
    ).json()
    assert assign_a["receiver"]["id"] != users[0].id
    assert assign_a["receiver"]["id"] != users[1].id  # exclusion
    assert assign_b["receiver"]["id"] != users[0].id

    # Member cannot fetch another member's assignment via API (no such endpoint without auth of that user)
    # Admin cannot get pair-map before completed
    r = client.get(f"/api/groups/{gid}/pair-map", headers=auth_header(admin))
    assert r.status_code == 403

    # Reveal
    r = client.post(
        f"/api/groups/{gid}/my-assignment/reveal",
        headers=auth_header(users[2]),
    )
    assert r.status_code == 200
    assert r.json()["first_revealed_at"] is not None

    # Wishlist change creates digest-pending notification for gifter
    # Find who drew Carol (users[2])
    gifter = None
    for u in users:
        a = client.get(
            f"/api/groups/{gid}/my-assignment",
            headers=auth_header(u),
        ).json()
        if a["receiver"]["id"] == users[2].id:
            gifter = u
            break
    assert gifter is not None
    r = client.patch(
        "/api/me",
        json={"wishlist": "Novo desejo secreto"},
        headers=auth_header(users[2]),
    )
    assert r.status_code == 200
    notes = client.get("/api/notifications", headers=auth_header(gifter)).json()
    assert any(n["type"] == "wishlist_changed" and n.get("digest_pending", True) for n in notes)

    # Cancel draw
    r = client.post(
        f"/api/groups/{gid}/draw/cancel",
        json={"justification": "Entrou mais gente"},
        headers=auth_header(admin),
    )
    assert r.status_code == 200


def test_emails_hidden_from_non_admin(client, users):
    admin, member, *rest = users
    group = _create_group(client, admin)
    for u in [member, *rest[:2]]:
        client.post(
            "/api/groups/accept",
            json={"invite_code": group["invite_code"]},
            headers=auth_header(u),
        )
    admin_view = client.get(
        f"/api/groups/{group['id']}/members",
        headers=auth_header(admin),
    ).json()
    member_view = client.get(
        f"/api/groups/{group['id']}/members",
        headers=auth_header(member),
    ).json()
    assert any(m["email"] for m in admin_view)
    assert all(m["email"] is None for m in member_view)


def test_invite_paste_validation(client, users):
    admin = users[0]
    group = _create_group(client, admin)
    r = client.post(
        f"/api/groups/{group['id']}/invites/validate",
        json={"raw_text": "ok@example.com\n11987654321\nnot-valid\n"},
        headers=auth_header(admin),
    )
    assert r.status_code == 200
    rows = r.json()
    assert rows[0]["valid"] is True and rows[0]["kind"] == "email"
    assert rows[1]["valid"] is True and rows[1]["kind"] == "phone"
    assert rows[2]["valid"] is False


def test_seed_enabled_in_test(client, users):
    r = client.get("/api/seed/status")
    assert r.json()["enabled"] is True
    r = client.post(
        "/api/seed/demo",
        json={"n_bots": 6, "state": "drawn", "with_exclusions": True},
        headers=auth_header(users[0]),
    )
    assert r.status_code == 200, r.text
    data = r.json()
    assert len(data["bot_emails"]) == 6
