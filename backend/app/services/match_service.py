"""Match query service for listing matches, retrieving detail, and replaying balls."""

import json
from typing import List

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.ball import Ball
from app.models.innings_summary import InningsSummary
from app.models.match import Match, SimulatorState
from app.schemas.ball import BallEvent
from app.schemas.match import (
    InningsScoreboard,
    InningsSummaryOut,
    MatchDetailResponse,
    MatchListItem,
)
from app.services.scoreboard_service import compute_innings_scoreboard, compute_match_result_text


def list_matches(db: Session) -> List[MatchListItem]:
    matches = db.query(Match).order_by(Match.created_at.asc()).all()
    items: List[MatchListItem] = []

    for match in matches:
        sim = db.query(SimulatorState).filter(SimulatorState.match_id == match.id).first()
        start_seq = sim.cycle_start_seq if sim else 0
        latest_seq = (
            db.query(func.coalesce(func.max(Ball.seq), 0))
            .filter(Ball.match_id == match.id)
            .scalar()
        )
        cycle_balls = (
            db.query(Ball)
            .filter(
                Ball.match_id == match.id,
                Ball.seq > start_seq,
                Ball.innings == match.current_innings,
            )
            .order_by(Ball.seq.asc())
            .all()
        )
        sb = compute_innings_scoreboard(match, match.current_innings, cycle_balls)

        target = None
        if match.current_innings == 2:
            inn1_runs = (
                db.query(func.coalesce(func.sum(Ball.total_runs), 0))
                .filter(
                    Ball.match_id == match.id,
                    Ball.seq > start_seq,
                    Ball.innings == 1,
                )
                .scalar()
            )
            target = int(inn1_runs or 0) + 1

        items.append(
            MatchListItem(
                id=match.id,
                name=match.name,
                team_a=match.team_a,
                team_b=match.team_b,
                status=match.status,
                current_innings=match.current_innings,
                total_overs=match.total_overs,
                latest_seq=int(latest_seq or 0),
                current_score=sb.runs,
                current_wickets=sb.wickets,
                current_overs=sb.overs,
                run_rate=sb.run_rate,
                batting_team=sb.batting_team,
                simulator_running=bool(sim.running) if sim else False,
                target=target,
                cycle_number=sim.cycle_number if sim else 1,
            )
        )
    return items


def get_match_detail(db: Session, match_id: str) -> MatchDetailResponse:
    match = db.query(Match).filter(Match.id == match_id).first()
    if match is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match not found")

    sim = db.query(SimulatorState).filter(SimulatorState.match_id == match.id).first()
    start_seq = sim.cycle_start_seq if sim else 0
    cycle_number = sim.cycle_number if sim else 1

    latest_seq = (
        db.query(func.coalesce(func.max(Ball.seq), 0))
        .filter(Ball.match_id == match.id)
        .scalar()
    )

    cycle_balls = (
        db.query(Ball)
        .filter(Ball.match_id == match.id, Ball.seq > start_seq)
        .order_by(Ball.seq.asc())
        .all()
    )
    inn1_balls = [b for b in cycle_balls if b.innings == 1]
    inn2_balls = [b for b in cycle_balls if b.innings == 2]

    inn1_sb = compute_innings_scoreboard(match, 1, inn1_balls)
    innings_scoreboards: List[InningsScoreboard] = [inn1_sb]
    inn2_sb = None
    if match.current_innings == 2 or inn2_balls:
        inn2_sb = compute_innings_scoreboard(match, 2, inn2_balls)
        innings_scoreboards.append(inn2_sb)

    current_sb = inn2_sb if (match.current_innings == 2 and inn2_sb is not None) else inn1_sb
    target, req_runs, req_rr, result_text = compute_match_result_text(match, inn1_sb, inn2_sb)

    summary_rows = (
        db.query(InningsSummary)
        .filter(
            InningsSummary.match_id == match.id,
            InningsSummary.cycle_number == cycle_number,
        )
        .order_by(InningsSummary.innings.asc())
        .all()
    )
    summaries: List[InningsSummaryOut] = []
    for row in summary_rows:
        try:
            highlights = json.loads(row.highlights_json)
        except json.JSONDecodeError:
            highlights = []
        summaries.append(
            InningsSummaryOut(
                innings=row.innings,
                cycle_number=row.cycle_number,
                batting_team=row.batting_team,
                total_runs=row.total_runs,
                wickets=row.wickets,
                overs_notation=row.overs_notation,
                run_rate=row.run_rate,
                highlights=highlights if isinstance(highlights, list) else [],
                created_at=row.created_at.isoformat() if row.created_at else None,
            )
        )

    recent_balls = [b.to_event_dict() for b in cycle_balls[-30:]]

    return MatchDetailResponse(
        id=match.id,
        name=match.name,
        team_a=match.team_a,
        team_b=match.team_b,
        status=match.status,
        current_innings=match.current_innings,
        total_overs=match.total_overs,
        latest_seq=int(latest_seq or 0),
        cycle_number=cycle_number,
        target=target,
        required_runs=req_runs,
        required_run_rate=req_rr,
        result_text=result_text,
        simulator_running=bool(sim.running) if sim else False,
        current_scoreboard=current_sb,
        innings_scoreboards=innings_scoreboards,
        innings_summaries=summaries,
        recent_balls=recent_balls,
    )


def get_balls_since(db: Session, match_id: str, since: int = 0, limit: int = 500) -> List[BallEvent]:
    match = db.query(Match).filter(Match.id == match_id).first()
    if match is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match not found")

    rows = (
        db.query(Ball)
        .filter(Ball.match_id == match_id, Ball.seq > since)
        .order_by(Ball.seq.asc())
        .limit(limit)
        .all()
    )
    return [BallEvent(**b.to_event_dict()) for b in rows]
