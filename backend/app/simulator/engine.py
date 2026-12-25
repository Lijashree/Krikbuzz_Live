"""Stateful, DB-persisted cricket match simulator engine with exact cricket rules."""

import json
import logging
import random
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.ball import Ball
from app.models.match import Match, SimulatorState
from app.services.prediction_service import score_completed_over
from app.simulator.teams import get_batting_order, get_bowlers

logger = logging.getLogger(__name__)

VALID_WICKET_TYPES = ("bowled", "caught", "lbw", "run_out", "stumped", "hit_wicket")


@dataclass
class SimulationStepResult:
    ball_event: Dict[str, Any]
    over_completed: bool
    completed_innings: Optional[int]
    completed_over: Optional[int]
    scored_predictions_count: int
    innings_ended: bool
    ended_innings_number: Optional[int]
    match_completed: bool
    cycle_number: int
    cycle_start_seq: int
    cycle_restarted: bool


def _default_runtime_state(match: Match, innings: int = 1) -> Dict[str, Any]:
    batting_team = match.team_a if innings == 1 else match.team_b
    bowling_team = match.team_b if innings == 1 else match.team_a
    order = get_batting_order(batting_team)
    bowlers = get_bowlers(bowling_team)
    return {
        "innings": innings,
        "batting_team": batting_team,
        "bowling_team": bowling_team,
        "batting_order": order,
        "bowlers": bowlers,
        "striker": order[0],
        "non_striker": order[1],
        "next_batter_idx": 2,
        "bowler_idx": 0,
        "current_over": 1,
        "legal_balls_in_over": 0,
        "total_legal_balls": 0,
        "runs": 0,
        "wickets": 0,
        "target": None,
        "awaiting_new_cycle": False,
    }


def _load_state(match: Match, sim_state: SimulatorState) -> Dict[str, Any]:
    if sim_state.state_json:
        try:
            data = json.loads(sim_state.state_json)
            if isinstance(data, dict) and "striker" in data and "bowlers" in data:
                return data
        except json.JSONDecodeError:
            pass
    return _default_runtime_state(match, innings=match.current_innings)


def _generate_delivery_outcome(rng: random.Random) -> Dict[str, Any]:
    """
    Generate realistic T20 delivery outcome.
    Returns dict with: batter_runs, extra_runs, extra_type, is_legal, wicket, wicket_type.
    """
    roll = rng.random()

    # Extras: ~5% wide, ~2% no-ball, ~1% bye/leg_bye
    if roll < 0.05:
        return {
            "batter_runs": 0,
            "extra_runs": 1,
            "extra_type": "wide",
            "is_legal": False,
            "wicket": False,
            "wicket_type": None,
        }
    if roll < 0.07:
        nb_runs = rng.choices([0, 1, 2, 4, 6], weights=[40, 25, 10, 18, 7], k=1)[0]
        return {
            "batter_runs": nb_runs,
            "extra_runs": 1,
            "extra_type": "no_ball",
            "is_legal": False,
            "wicket": False,
            "wicket_type": None,
        }
    if roll < 0.08:
        etype = rng.choice(["bye", "leg_bye"])
        eruns = rng.choices([1, 2, 4], weights=[70, 20, 10], k=1)[0]
        return {
            "batter_runs": 0,
            "extra_runs": eruns,
            "extra_type": etype,
            "is_legal": True,
            "wicket": False,
            "wicket_type": None,
        }

    # Wicket: ~4.5% of deliveries
    if roll < 0.125:
        wtype = rng.choices(
            list(VALID_WICKET_TYPES),
            weights=[20, 42, 16, 12, 7, 3],
            k=1,
        )[0]
        run_on_wicket = 1 if (wtype == "run_out" and rng.random() < 0.3) else 0
        return {
            "batter_runs": run_on_wicket,
            "extra_runs": 0,
            "extra_type": None,
            "is_legal": True,
            "wicket": True,
            "wicket_type": wtype,
        }

    # Normal legal scoring delivery
    batter_runs = rng.choices([0, 1, 2, 3, 4, 6], weights=[30, 36, 11, 2, 14, 7], k=1)[0]
    return {
        "batter_runs": batter_runs,
        "extra_runs": 0,
        "extra_type": None,
        "is_legal": True,
        "wicket": False,
        "wicket_type": None,
    }


def simulate_next_ball(
    db: Session,
    match_id: str,
    rng: Optional[random.Random] = None,
    forced_outcome: Optional[Dict[str, Any]] = None,
) -> Optional[SimulationStepResult]:
    """
    Generate, persist, and apply ONE cricket delivery for match_id.
    Uses PostgreSQL-authoritative sequence numbers (MAX(seq) + 1) with unique constraint safety.
    """
    if rng is None:
        rng = random.Random()

    match = db.query(Match).filter(Match.id == match_id).first()
    if match is None:
        logger.warning("Cannot simulate ball: match '%s' not found", match_id)
        return None

    sim_state = db.query(SimulatorState).filter(SimulatorState.match_id == match_id).first()
    if sim_state is None:
        sim_state = SimulatorState(
            match_id=match_id,
            running=True,
            cycle_number=1,
            cycle_start_seq=0,
        )
        db.add(sim_state)
        db.flush()

    state = _load_state(match, sim_state)
    cycle_restarted = False

    # Check if previous cycle completed and we should start a new continuous demo cycle
    if state.get("awaiting_new_cycle") or match.status == "completed":
        max_seq = (
            db.query(func.coalesce(func.max(Ball.seq), 0))
            .filter(Ball.match_id == match_id)
            .scalar()
        )
        sim_state.cycle_number = (sim_state.cycle_number or 1) + 1
        sim_state.cycle_start_seq = int(max_seq or 0)
        match.current_innings = 1
        match.status = "live"
        state = _default_runtime_state(match, innings=1)
        cycle_restarted = True

    innings = int(state["innings"])
    over_number = int(state["current_over"])
    legal_in_over = int(state["legal_balls_in_over"])
    striker = str(state["striker"])
    non_striker = str(state["non_striker"])
    bowler = str(state["bowlers"][int(state["bowler_idx"]) % len(state["bowlers"])])

    outcome = forced_outcome if forced_outcome is not None else _generate_delivery_outcome(rng)
    batter_runs = int(outcome["batter_runs"])
    extra_runs = int(outcome["extra_runs"])
    extra_type = outcome.get("extra_type")
    is_legal = bool(outcome["is_legal"])
    wicket = bool(outcome["wicket"])
    wicket_type = outcome.get("wicket_type") if wicket else None
    total_runs = batter_runs + extra_runs

    if wicket and wicket_type not in VALID_WICKET_TYPES:
        wicket_type = "caught"

    # Ball number slot within the over (1..6 for legal balls; current count+1 display or legal count)
    if is_legal:
        ball_number = legal_in_over + 1
    else:
        ball_number = max(1, legal_in_over) if legal_in_over > 0 else 1

    dismissed_player: Optional[str] = None
    if wicket:
        if wicket_type == "run_out" and rng.random() < 0.25:
            dismissed_player = non_striker
        else:
            dismissed_player = striker

    # Next authoritative monotonically increasing sequence number
    last_seq = (
        db.query(func.coalesce(func.max(Ball.seq), 0))
        .filter(Ball.match_id == match_id)
        .scalar()
    )
    next_seq = int(last_seq or 0) + 1

    ball = Ball(
        match_id=match_id,
        seq=next_seq,
        innings=innings,
        over_number=over_number,
        ball_number=ball_number,
        batting_team=state["batting_team"],
        striker=striker,
        non_striker=non_striker,
        bowler=bowler,
        batter_runs=batter_runs,
        extra_runs=extra_runs,
        total_runs=total_runs,
        extra_type=extra_type,
        wicket=wicket,
        wicket_type=wicket_type,
        dismissed_player=dismissed_player,
        is_legal=is_legal,
        commentary=None,
    )
    db.add(ball)

    # Update live runtime match state
    state["runs"] = int(state["runs"]) + total_runs
    if is_legal:
        legal_in_over += 1
        state["total_legal_balls"] = int(state["total_legal_balls"]) + 1

    # Strike rotation on odd runs (for batter runs or byes/leg-byes)
    runs_for_rotation = extra_runs if extra_type in ("bye", "leg_bye") else batter_runs
    if runs_for_rotation % 2 == 1:
        striker, non_striker = non_striker, striker

    # Handle wicket & bring in next batter
    if wicket:
        state["wickets"] = int(state["wickets"]) + 1
        order: List[str] = state["batting_order"]
        next_idx = int(state["next_batter_idx"])
        if next_idx < len(order):
            incoming = order[next_idx]
            state["next_batter_idx"] = next_idx + 1
            if dismissed_player == non_striker:
                non_striker = incoming
            else:
                striker = incoming

    over_completed = False
    completed_over_num: Optional[int] = None
    if is_legal and legal_in_over >= 6:
        over_completed = True
        completed_over_num = over_number
        legal_in_over = 0
        state["current_over"] = over_number + 1
        state["bowler_idx"] = (int(state["bowler_idx"]) + 1) % len(state["bowlers"])
        # End-of-over strike rotation
        striker, non_striker = non_striker, striker

    state["legal_balls_in_over"] = legal_in_over
    state["striker"] = striker
    state["non_striker"] = non_striker

    # Check innings completion conditions
    all_out = int(state["wickets"]) >= 10
    overs_done = int(state["total_legal_balls"]) >= match.total_overs * 6
    target = state.get("target")
    chase_won = (innings == 2 and target is not None and int(state["runs"]) >= int(target))

    innings_ended = all_out or overs_done or chase_won
    ended_innings_number: Optional[int] = innings if innings_ended else None
    match_completed = False

    if innings_ended:
        if innings == 1:
            next_target = int(state["runs"]) + 1
            new_state = _default_runtime_state(match, innings=2)
            new_state["target"] = next_target
            state = new_state
            match.current_innings = 2
            match.status = "live"
        else:
            state["awaiting_new_cycle"] = True
            match_completed = True
            match.status = "completed"
    else:
        match.status = "live"

    sim_state.state_json = json.dumps(state)
    sim_state.last_heartbeat = datetime.now(timezone.utc)

    try:
        db.commit()
        db.refresh(ball)
    except IntegrityError:
        db.rollback()
        logger.warning("Sequence collision detected for match '%s' seq=%s; retrying next tick", match_id, next_seq)
        return None

    # Score completed over (or final partial over when innings ends early)
    scored_count = 0
    over_to_score = completed_over_num if over_completed else (over_number if innings_ended else None)
    if over_to_score is not None:
        scored_count, _ = score_completed_over(
            db,
            match_id=match_id,
            innings=innings,
            over_number=over_to_score,
            cycle_start_seq=sim_state.cycle_start_seq or 0,
        )

    return SimulationStepResult(
        ball_event=ball.to_event_dict(),
        over_completed=over_completed,
        completed_innings=innings if over_to_score is not None else None,
        completed_over=over_to_score,
        scored_predictions_count=scored_count,
        innings_ended=innings_ended,
        ended_innings_number=ended_innings_number,
        match_completed=match_completed,
        cycle_number=sim_state.cycle_number or 1,
        cycle_start_seq=sim_state.cycle_start_seq or 0,
        cycle_restarted=cycle_restarted,
    )


def reset_match_cycle(db: Session, match_id: str) -> int:
    """Start a fresh match cycle while keeping sequence numbers strictly increasing."""
    match = db.query(Match).filter(Match.id == match_id).first()
    if match is None:
        return 0
    sim_state = db.query(SimulatorState).filter(SimulatorState.match_id == match_id).first()
    max_seq = (
        db.query(func.coalesce(func.max(Ball.seq), 0))
        .filter(Ball.match_id == match_id)
        .scalar()
    )
    if sim_state is None:
        sim_state = SimulatorState(match_id=match_id)
        db.add(sim_state)
    sim_state.cycle_number = (sim_state.cycle_number or 1) + 1
    sim_state.cycle_start_seq = int(max_seq or 0)
    sim_state.running = True
    sim_state.state_json = json.dumps(_default_runtime_state(match, innings=1))
    match.current_innings = 1
    match.status = "live"
    db.commit()
    return sim_state.cycle_number
