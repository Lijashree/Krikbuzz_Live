"""Ball delivery schemas."""

from typing import List, Optional

from pydantic import BaseModel


class BallEvent(BaseModel):
    type: str = "ball"
    seq: int
    match_id: str
    innings: int
    over: int
    ball: int
    over_number: int
    ball_number: int
    batting_team: str
    striker: str
    non_striker: str
    bowler: str
    runs: int
    batter_runs: int
    extra_runs: int
    total_runs: int
    extra_type: Optional[str] = None
    wicket: bool
    wicket_type: Optional[str] = None
    dismissed_player: Optional[str] = None
    is_legal: bool
    commentary: Optional[str] = None
    created_at: Optional[str] = None


class BallsResponse(BaseModel):
    balls: List[BallEvent]
