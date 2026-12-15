from tests.conftest import auth_header


def test_chat_group_message(client, users):
    admin = users[0]
    r = client.post(
        "/api/groups",
        json={"name": "Chat Test"},
        headers=auth_header(admin),
    )
    assert r.status_code == 200
    group = r.json()
    for u in users[1:3]:
        client.post(
            "/api/groups/accept",
            json={"invite_code": group["invite_code"]},
            headers=auth_header(u),
        )

    r = client.post(
        f"/api/groups/{group['id']}/messages",
        json={"body": "Olá grupo!", "is_anonymous": False, "recipient_type": "all"},
        headers=auth_header(admin),
    )
    assert r.status_code == 200, r.text
    assert r.json()["body"] == "Olá grupo!"

    r = client.post(
        f"/api/groups/{group['id']}/messages",
        json={"body": "Pista secreta", "is_anonymous": True, "recipient_type": "all"},
        headers=auth_header(users[1]),
    )
    assert r.status_code == 200
    # Sender also sees Anônimo — anonymity is absolute
    assert r.json()["sender_label"] == "Anônimo"
    assert r.json()["sender_id"] is None

    msgs = client.get(
        f"/api/groups/{group['id']}/messages",
        headers=auth_header(users[2]),
    ).json()
    assert len(msgs) == 2
    anon = next(m for m in msgs if m["body"] == "Pista secreta")
    assert anon["sender_label"] == "Anônimo"
    assert anon["sender_id"] is None

    own_view = client.get(
        f"/api/groups/{group['id']}/messages",
        headers=auth_header(users[1]),
    ).json()
    own_anon = next(m for m in own_view if m["body"] == "Pista secreta")
    assert own_anon["sender_label"] == "Anônimo"

    root_id = next(m["id"] for m in msgs if m["body"] == "Olá grupo!")
    r = client.post(
        f"/api/groups/{group['id']}/messages",
        json={
            "body": "Resposta na thread",
            "is_anonymous": False,
            "recipient_type": "all",
            "parent_id": root_id,
        },
        headers=auth_header(users[2]),
    )
    assert r.status_code == 200, r.text
    assert r.json()["parent_id"] == root_id

    msgs = client.get(
        f"/api/groups/{group['id']}/messages",
        headers=auth_header(admin),
    ).json()
    assert any(m["body"] == "Resposta na thread" and m["parent_id"] == root_id for m in msgs)

    # Admin can delete any message
    reply = next(m for m in msgs if m["body"] == "Resposta na thread")
    assert reply["can_delete"] is True
    r = client.delete(
        f"/api/groups/{group['id']}/messages/{reply['id']}",
        headers=auth_header(admin),
    )
    assert r.status_code == 200
    msgs = client.get(
        f"/api/groups/{group['id']}/messages",
        headers=auth_header(admin),
    ).json()
    assert all(m["body"] != "Resposta na thread" for m in msgs)
