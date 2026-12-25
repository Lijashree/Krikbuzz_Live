"""Prediction and leaderboard schemas."""

from typing import List, Literal, Optional

from pydantic import BaseModel, Field

AllowedBucket = Literal["0-5", "6-10", "11+"]


class PredictionCreateRequest(BaseModel):
    innings: int = Field(..., ge=1, le=2)
    over: int = Field(..., ge=1)
    bucket: AllowedBucket


class PredictionResponse(BaseModel):
    id: int
    user_id: int
    match_id: str
    innings: int
    over: int
    over_number: int
    bucket: str
    points: Optional[int] = None
    status: str
    actual_runs: Optional[int] = None
    created_at: Optional[str] = None


class PredictionWindowResponse(BaseModel):
    match_id: str
    current_innings: int
    next_open_over: int
    total_overs: int
    is_open: bool
    locked_reason: Optional[str] = None
    predictions: List[PredictionResponse]


class LeaderboardEntry(BaseModel):
    rank: int
    user_id: int
    name: str
    total_points: int
    correct_predictions: int
    adjacent_predictions: int
    total_predictions: int


class LeaderboardResponse(BaseModel):
    match_id: str
    leaderboard: List[LeaderboardEntry]
