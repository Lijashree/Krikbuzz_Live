"""Match and scoreboard schemas."""

from typing import Any, Dict, List, Optional

from pydantic import BaseModel


class BatterStat(BaseModel):
    name: str
    runs: int
    balls: int
    fours: int
    sixes: int
    strike_rate: float
    is_out: bool
    dismissal: Optional[str] = None
    is_striker: bool = False
    is_non_striker: bool = False


class BowlerStat(BaseModel):
    name: str
    overs: str
    legal_balls: int
    maidens: int
    runs: int
    wickets: int
    economy: float
    wides: int
    no_balls: int


class OverSummary(BaseModel):
    innings: int
    over_number: int
    runs: int
    wickets: int
    legal_balls: int
    is_complete: bool
    deliveries: List[str]


class InningsScoreboard(BaseModel):
    innings: int
    batting_team: str
    bowling_team: str
    runs: int
    wickets: int
    legal_balls: int
    overs: str
    decimal_overs: float
    run_rate: float
    extras_total: int
    extras_breakdown: Dict[str, int]
    fours: int
    sixes: int
    batters: List[BatterStat]
    bowlers: List[BowlerStat]
    over_summaries: List[OverSummary]
    fall_of_wickets: List[str]


class InningsSummaryOut(BaseModel):
    innings: int
    cycle_number: int
    batting_team: str
    total_runs: int
    wickets: int
    overs_notation: str
    run_rate: float
    highlights: List[str]
    created_at: Optional[str] = None


class MatchListItem(BaseModel):
    id: str
    name: str
    team_a: str
    team_b: str
    status: str
    current_innings: int
    total_overs: int
    latest_seq: int
    current_score: int
    current_wickets: int
    current_overs: str
    run_rate: float
    batting_team: str
    simulator_running: bool
    target: Optional[int] = None
    cycle_number: int = 1


class MatchesResponse(BaseModel):
    matches: List[MatchListItem]


class MatchDetailResponse(BaseModel):
    id: str
    name: str
    team_a: str
    team_b: str
    status: str
    current_innings: int
    total_overs: int
    latest_seq: int
    cycle_number: int
    target: Optional[int] = None
    required_runs: Optional[int] = None
    required_run_rate: Optional[float] = None
    result_text: Optional[str] = None
    simulator_running: bool
    current_scoreboard: Optional[InningsScoreboard] = None
    innings_scoreboards: List[InningsScoreboard]
    innings_summaries: List[InningsSummaryOut]
    recent_balls: List[Dict[str, Any]]
