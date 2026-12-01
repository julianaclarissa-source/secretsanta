import os

from app.config import Settings, get_settings


def test_seed_disabled_in_production():
    s = Settings(
        app_env="production",
        enable_test_seed=True,
    )
    assert s.seed_enabled is False


def test_seed_endpoint_forbidden_when_disabled(client, monkeypatch):
    get_settings.cache_clear()
    monkeypatch.setenv("ENABLE_TEST_SEED", "false")
    monkeypatch.setenv("APP_ENV", "staging")
    get_settings.cache_clear()

    # Recreate app settings via dependency — Settings reads env at call time through get_settings
    from app.config import get_settings as gs

    gs.cache_clear()
    assert gs().seed_enabled is False

    r = client.post("/api/seed/disabled-check")
    assert r.status_code == 403
    get_settings.cache_clear()
    os.environ["ENABLE_TEST_SEED"] = "true"
    os.environ["APP_ENV"] = "test"
    get_settings.cache_clear()
