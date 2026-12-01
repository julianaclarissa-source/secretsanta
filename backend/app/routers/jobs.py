from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas import MessageOut
from app.services.groups import maybe_complete_groups

router = APIRouter(prefix="/jobs", tags=["jobs"])


@router.post("/complete-groups", response_model=MessageOut)
def complete_groups(db: Session = Depends(get_db)):
    n = maybe_complete_groups(db)
    return {"detail": f"completed={n}"}
