"""Over prediction creation, locking, idempotent scoring, and leaderboard service."""

from typing import Dict, List, Optional, Tuple

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.ball import Ball
from app.models.match import Match, SimulatorState
from app.models.prediction import Prediction
from app.models.user import User
from app.schemas.prediction import LeaderboardEntry, PredictionResponse, PredictionWindowResponse

BUCKETS = ("0-5", "6-10", "11+")
BUCKET_INDEX = {b: i for i, b in enumerate(BUCKETS)}


def bucket_for_runs(runs: int) -> str:
    """Map actual total runs in an over to its prediction bucket."""
    if runs <= 5:
        return "0-5"
    if runs <= 10:
        return "6-10"
    return "11+"


def calculate_prediction_points(predicted_bucket: str, actual_runs: int) -> int:
    """Exact bucket = 10 pts, adjacent bucket = 3 pts, otherwise 0 pts."""
    actual_bucket = bucket_for_runs(actual_runs)
    diff = abs(BUCKET_INDEX[predicted_bucket] - BUCKET_INDEX[actual_bucket])
    if diff == 0:
        return 10
    if diff == 1:
        return 3
    return 0


def _cycle_start_seq(db: Session, match_id: str) -> int:
    sim = db.query(SimulatorState).filter(SimulatorState.match_id == match_id).first()
    return sim.cycle_start_seq if sim else 0


def _over_has_started(db: Session, match: Match, innings: int, over_number: int) -> bool:
    """Return True if the target over has started or already passed."""
    if innings < match.current_innings:
        return True
    if match.status == "completed":
        return True

    start_seq = _cycle_start_seq(db, match.id)
    exists_ball = (
        db.query(Ball.id)
        .filter(
            Ball.match_id == match.id,
            Ball.seq > start_seq,
            Ball.innings == innings,
            Ball.over_number >= over_number,
        )
        .first()
    )
    return exists_ball is not None


def create_prediction(
    db: Session,
    user: User,
    match_id: str,
    innings: int,
    over_number: int,
    bucket: str,
) -> Prediction:
    """Validate and persist a prediction inside a transaction."""
    if bucket not in BUCKET_INDEX:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid bucket '{bucket}'. Allowed values: 0-5, 6-10, 11+.",
        )

    match = db.query(Match).filter(Match.id == match_id).first()
    if match is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match not found")

    if innings not in (1, 2):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Innings must be 1 or 2.",
        )

    if over_number < 1 or over_number > match.total_overs:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Over must be between 1 and {match.total_overs}.",
        )

    if _over_has_started(db, match, innings, over_number):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Predictions are locked: innings {innings}, over {over_number} has already started.",
        )

    existing = (
        db.query(Prediction)
        .filter(
            Prediction.user_id == user.id,
            Prediction.match_id == match_id,
            Prediction.innings == innings,
            Prediction.over_number == over_number,
        )
        .first()
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You have already submitted a prediction for this over.",
        )

    prediction = Prediction(
        user_id=user.id,
        match_id=match_id,
        innings=innings,
        over_number=over_number,
        bucket=bucket,
        points=None,
        status="pending",
    )
    db.add(prediction)
    try:
        db.commit()
        db.refresh(prediction)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You have already submitted a prediction for this over.",
        )
    return prediction


def score_completed_over(
    db: Session,
    match_id: str,
    innings: int,
    over_number: int,
    cycle_start_seq: int = 0,
) -> Tuple[int, int]:
    """
    Atomically score all pending predictions for a completed over.
    Returns (scored_count, actual_runs). Idempotent: never scores an over twice.
    """
    actual_runs = (
        db.query(func.coalesce(func.sum(Ball.total_runs), 0))
        .filter(
            Ball.match_id == match_id,
            Ball.seq > cycle_start_seq,
            Ball.innings == innings,
            Ball.over_number == over_number,
        )
        .scalar()
    )
    actual_runs = int(actual_runs or 0)

    pending = (
        db.query(Prediction)
        .filter(
            Prediction.match_id == match_id,
            Prediction.innings == innings,
            Prediction.over_number == over_number,
            Prediction.status == "pending",
        )
        .all()
    )
    if not pending:
        return 0, actual_runs

    for pred in pending:
        pred.points = calculate_prediction_points(pred.bucket, actual_runs)
        pred.status = "scored"

    db.commit()
    return len(pending), actual_runs


def get_leaderboard(db: Session, match_id: str) -> List[LeaderboardEntry]:
    """Return ranked prediction leaderboard for a match."""
    match = db.query(Match).filter(Match.id == match_id).first()
    if match is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match not found")

    predictions = (
        db.query(Prediction, User.name)
        .join(User, User.id == Prediction.user_id)
        .filter(Prediction.match_id == match_id)
        .all()
    )

    stats_by_user: Dict[int, dict] = {}
    for pred, user_name in predictions:
        entry = stats_by_user.setdefault(
            pred.user_id,
            {
                "user_id": pred.user_id,
                "name": user_name,
                "total_points": 0,
                "correct_predictions": 0,
                "adjacent_predictions": 0,
                "total_predictions": 0,
            },
        )
        entry["total_predictions"] += 1
        if pred.status == "scored" and pred.points is not None:
            entry["total_points"] += pred.points
            if pred.points == 10:
                entry["correct_predictions"] += 1
            elif pred.points == 3:
                entry["adjacent_predictions"] += 1

    sorted_entries = sorted(
        stats_by_user.values(),
        key=lambda e: (-e["total_points"], -e["correct_predictions"], e["name"].lower()),
    )

    result: List[LeaderboardEntry] = []
    for idx, entry in enumerate(sorted_entries, start=1):
        result.append(
            LeaderboardEntry(
                rank=idx,
                user_id=entry["user_id"],
                name=entry["name"],
                total_points=entry["total_points"],
                correct_predictions=entry["correct_predictions"],
                adjacent_predictions=entry["adjacent_predictions"],
                total_predictions=entry["total_predictions"],
            )
        )
    return result


def get_prediction_window(
    db: Session,
    match_id: str,
    user: Optional[User],
) -> PredictionWindowResponse:
    """Return current open prediction over and authenticated user's predictions."""
    match = db.query(Match).filter(Match.id == match_id).first()
    if match is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match not found")

    start_seq = _cycle_start_seq(db, match_id)
    max_over_row = (
        db.query(func.max(Ball.over_number))
        .filter(
            Ball.match_id == match_id,
            Ball.seq > start_seq,
            Ball.innings == match.current_innings,
        )
        .scalar()
    )
    current_started_over = int(max_over_row or 0)
    next_open_over = current_started_over + 1
    is_open = match.status != "completed" and next_open_over <= match.total_overs
    locked_reason: Optional[str] = None
    if match.status == "completed":
        locked_reason = "Match completed"
    elif next_open_over > match.total_overs:
        locked_reason = f"All overs in innings {match.current_innings} have started"

    over_runs_rows = (
        db.query(Ball.innings, Ball.over_number, func.sum(Ball.total_runs))
        .filter(Ball.match_id == match_id, Ball.seq > start_seq)
        .group_by(Ball.innings, Ball.over_number)
        .all()
    )
    over_runs_map: Dict[Tuple[int, int], int] = {
        (int(inn), int(ov)): int(total or 0) for inn, ov, total in over_runs_rows
    }

    user_preds: List[PredictionResponse] = []
    if user is not None:
        rows = (
            db.query(Prediction)
            .filter(Prediction.match_id == match_id, Prediction.user_id == user.id)
            .order_by(Prediction.innings.desc(), Prediction.over_number.desc())
            .all()
        )
        for p in rows:
            actual = (
                over_runs_map.get((p.innings, p.over_number))
                if p.status == "scored"
                else None
            )
            user_preds.append(
                PredictionResponse(
                    id=p.id,
                    user_id=p.user_id,
                    match_id=p.match_id,
                    innings=p.innings,
                    over=p.over_number,
                    over_number=p.over_number,
                    bucket=p.bucket,
                    points=p.points,
                    status=p.status,
                    actual_runs=actual,
                    created_at=p.created_at.isoformat() if p.created_at else None,
                )
            )

    return PredictionWindowResponse(
        match_id=match_id,
        current_innings=match.current_innings,
        next_open_over=min(next_open_over, match.total_overs),
        total_overs=match.total_overs,
        is_open=is_open,
        locked_reason=locked_reason,
        predictions=user_preds,
    )
