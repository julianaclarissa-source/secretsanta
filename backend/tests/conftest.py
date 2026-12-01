import os

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

os.environ["APP_ENV"] = "test"
os.environ["ALLOW_TEST_AUTH"] = "true"
os.environ["ENABLE_TEST_SEED"] = "true"
os.environ["DATABASE_URL"] = "sqlite://"
os.environ["SUPABASE_JWT_SECRET"] = "test-secret"

from app.config import get_settings

get_settings.cache_clear()

from app.database import Base, get_db
from app.main import create_app
from app.models import Profile


@pytest.fixture()
def db_session():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def client(db_session):
    app = create_app()

    def _override():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = _override
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture()
def users(db_session):
    created = []
    for i, name in enumerate(["Alice", "Bob", "Carol", "Dave", "Eve", "Frank", "Grace", "Hank"], start=1):
        p = Profile(
            email=f"{name.lower()}@test.local",
            nickname=name,
            motto=f"Motto {name}",
            wishlist=f"Wish {name}",
        )
        db_session.add(p)
        created.append(p)
    db_session.commit()
    for p in created:
        db_session.refresh(p)
    return created


def auth_header(user: Profile) -> dict[str, str]:
    return {"Authorization": f"Bearer test:{user.id}"}
