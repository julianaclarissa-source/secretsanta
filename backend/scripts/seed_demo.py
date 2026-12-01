#!/usr/bin/env python3
"""CLI wrapper: python -m scripts.seed_demo"""

from __future__ import annotations

import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from app.config import get_settings
from app.database import SessionLocal, init_db
from app.services.seed import seed_demo


def main() -> None:
    os.environ.setdefault("ENABLE_TEST_SEED", "true")
    get_settings.cache_clear()
    settings = get_settings()
    init_db()
    db = SessionLocal()
    try:
        result = seed_demo(
            db,
            settings,
            acting_admin=None,
            group_id=None,
            n_bots=int(os.environ.get("SEED_N_BOTS", "8")),
            state=os.environ.get("SEED_STATE", "pre_draw"),
            with_exclusions=True,
        )
        print(json.dumps(result, indent=2))
    finally:
        db.close()


if __name__ == "__main__":
    main()
