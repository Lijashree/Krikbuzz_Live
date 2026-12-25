"""AI Ask-the-Match router."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.ai.ask_match_service import ask_the_match
from app.database.session import get_db
from app.schemas.ai import AskMatchRequest, AskMatchResponse

router = APIRouter(prefix="/api/matches", tags=["ai"])


@router.post("/{match_id}/ask", response_model=AskMatchResponse)
async def ask_match(
    match_id: str,
    payload: AskMatchRequest,
    db: Session = Depends(get_db),
):
    result = await ask_the_match(db, match_id, payload.question)
    return AskMatchResponse(**result)
