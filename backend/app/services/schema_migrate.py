"""Lightweight SQLite additive migrations for evolving columns."""

from __future__ import annotations

from sqlalchemy import text

from app.database import engine

_done: set[str] = set()


def _sqlite_add_column(table: str, column: str, ddl: str) -> None:
    key = f"{table}.{column}"
    if key in _done:
        return
    if not str(engine.url).startswith("sqlite"):
        _done.add(key)
        return
    with engine.begin() as conn:
        exists = conn.execute(
            text("SELECT name FROM sqlite_master WHERE type='table' AND name=:t"),
            {"t": table},
        ).fetchone()
        if not exists:
            _done.add(key)
            return
        cols = {row[1] for row in conn.execute(text(f"PRAGMA table_info({table})"))}
        if column not in cols:
            conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {ddl}"))
    _done.add(key)


def ensure_group_member_wishlist() -> None:
    _sqlite_add_column("group_members", "wishlist", "wishlist TEXT DEFAULT ''")


def ensure_profile_password_hash() -> None:
    _sqlite_add_column("profiles", "password_hash", "password_hash TEXT")
