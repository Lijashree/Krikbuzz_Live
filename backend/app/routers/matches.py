"""Matches and ball replay router."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.schemas.ball import BallsResponse
from app.schemas.match import MatchDetailResponse, MatchesResponse
from app.services.match_service import get_balls_since, get_match_detail, list_matches

router = APIRouter(prefix="/api/matches", tags=["matches"])


@router.get("", response_model=MatchesResponse)
def get_matches(db: Session = Depends(get_db)):
    return MatchesResponse(matches=list_matches(db))


@router.get("/{match_id}", response_model=MatchDetailResponse)
def get_match(match_id: str, db: Session = Depends(get_db)):
    return get_match_detail(db, match_id)


@router.get("/{match_id}/balls", response_model=BallsResponse)
def get_match_balls(
    match_id: str,
    since: int = Query(default=0, ge=0),
    limit: int = Query(default=500, ge=1, le=2000),
    db: Session = Depends(get_db),
):
    return BallsResponse(balls=get_balls_since(db, match_id, since=since, limit=limit))
