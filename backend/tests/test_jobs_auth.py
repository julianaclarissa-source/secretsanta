from app.config import get_settings


def test_jobs_require_secret(client):
    r = client.post("/api/jobs/complete-groups")
    assert r.status_code == 403

    r = client.post(
        "/api/jobs/complete-groups",
        headers={"X-Job-Secret": "wrong"},
    )
    assert r.status_code == 403

    r = client.post(
        "/api/jobs/complete-groups",
        headers={"X-Job-Secret": get_settings().job_secret},
    )
    assert r.status_code == 200
    assert "completed=" in r.json()["detail"]


def test_digest_requires_secret(client):
    r = client.post("/api/notifications/run-daily-digest")
    assert r.status_code == 403

    r = client.post(
        "/api/notifications/run-daily-digest",
        headers={"X-Job-Secret": get_settings().job_secret},
    )
    assert r.status_code == 200
