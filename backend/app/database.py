from collections.abc import Generator

from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import get_settings


def _sqlalchemy_url(url: str) -> str:
    """Normalize Neon/postgres URLs for SQLAlchemy + psycopg3."""
    if url.startswith("postgres://"):
        url = "postgresql://" + url.removeprefix("postgres://")
    if url.startswith("postgresql://") and "+psycopg" not in url and "+psycopg2" not in url:
        url = "postgresql+psycopg://" + url.removeprefix("postgresql://")
    return url


settings = get_settings()
# Prefer unpooled Neon URL for sync SQLAlchemy when available
_raw_url = settings.database_url_unpooled or settings.database_url
_db_url = _sqlalchemy_url(_raw_url)

connect_args = {"check_same_thread": False} if _db_url.startswith("sqlite") else {}
engine = create_engine(_db_url, connect_args=connect_args, pool_pre_ping=True)


if _db_url.startswith("sqlite"):

    @event.listens_for(engine, "connect")
    def set_sqlite_pragma(dbapi_connection, connection_record) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    from app import models  # noqa: F401
    from app.services.schema_migrate import (
        ensure_group_member_wishlist,
        ensure_profile_password_hash,
    )

    Base.metadata.create_all(bind=engine)
    ensure_group_member_wishlist()
    ensure_profile_password_hash()
