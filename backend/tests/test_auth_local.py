def test_register_and_login(client):
    r = client.post(
        "/api/auth/register",
        json={"email": "nova@teste.example", "password": "senha123", "nickname": "Nova"},
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["access_token"]
    assert body["nickname"] == "Nova"

    me = client.get("/api/me", headers={"Authorization": f"Bearer {body['access_token']}"})
    assert me.status_code == 200
    assert me.json()["email"] == "nova@teste.example"

    bad = client.post(
        "/api/auth/login",
        json={"email": "nova@teste.example", "password": "errada"},
    )
    assert bad.status_code == 401

    ok = client.post(
        "/api/auth/login",
        json={"email": "nova@teste.example", "password": "senha123"},
    )
    assert ok.status_code == 200
    assert ok.json()["access_token"]


def test_duplicate_register(client):
    payload = {"email": "dup@teste.example", "password": "senha123", "nickname": "Dup"}
    assert client.post("/api/auth/register", json=payload).status_code == 200
    r = client.post("/api/auth/register", json=payload)
    assert r.status_code == 400


def test_auth_providers(client):
    r = client.get("/api/auth/providers")
    assert r.status_code == 200
    data = r.json()
    assert data["email_password"] is True
