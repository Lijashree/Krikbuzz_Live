"""Over predictions and leaderboard router."""

from typing import Optional

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_optional_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.prediction import (
    LeaderboardResponse,
    PredictionCreateRequest,
    PredictionResponse,
    PredictionWindowResponse,
)
from app.services.prediction_service import (
    create_prediction,
    get_leaderboard,
    get_prediction_window,
)

router = APIRouter(prefix="/api/matches", tags=["predictions"])


@router.post(
    "/{match_id}/predictions",
    response_model=PredictionResponse,
    status_code=status.HTTP_201_CREATED,
)
def submit_prediction(
    match_id: str,
    payload: PredictionCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    pred = create_prediction(
        db=db,
        user=current_user,
        match_id=match_id,
        innings=payload.innings,
        over_number=payload.over,
        bucket=payload.bucket,
    )
    return PredictionResponse(
        id=pred.id,
        user_id=pred.user_id,
        match_id=pred.match_id,
        innings=pred.innings,
        over=pred.over_number,
        over_number=pred.over_number,
        bucket=pred.bucket,
        points=pred.points,
        status=pred.status,
        actual_runs=None,
        created_at=pred.created_at.isoformat() if pred.created_at else None,
    )


@router.get("/{match_id}/predictions", response_model=PredictionWindowResponse)
def get_predictions(
    match_id: str,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    return get_prediction_window(db, match_id, current_user)


@router.get("/{match_id}/leaderboard", response_model=LeaderboardResponse)
def match_leaderboard(match_id: str, db: Session = Depends(get_db)):
    return LeaderboardResponse(match_id=match_id, leaderboard=get_leaderboard(db, match_id))
