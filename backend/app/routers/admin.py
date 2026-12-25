"""Admin-only simulation controls and system status router."""

import asyncio
from typing import Optional

from fastapi import APIRouter, Body, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.ai.commentary_service import generate_and_broadcast_commentary
from app.ai.gemini_client import is_gemini_configured
from app.ai.summary_service import create_and_save_innings_summary
from app.core.config import get_settings
from app.core.dependencies import require_admin
from app.database.session import get_db
from app.models.ball import Ball
from app.models.match import Match, SimulatorState
from app.models.user import User
from app.schemas.admin import AdminStatusResponse, SimulateRequest, SimulateResponse
from app.services.prediction_service import get_leaderboard
from app.simulator.engine import reset_match_cycle, simulate_next_ball
from app.websocket.manager import ws_manager
from app.websocket.redis_bus import event_bus

router = APIRouter(tags=["admin"])


@router.post("/api/matches/{match_id}/simulate", response_model=SimulateResponse)
async def control_simulation(
    match_id: str,
    payload: Optional[SimulateRequest] = Body(default=None),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Admin-only endpoint to inspect, start, pause, reset, or step simulation safely."""
    action = payload.action if payload else "start"
    match = db.query(Match).filter(Match.id == match_id).first()
    if match is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match not found")

    sim_state = db.query(SimulatorState).filter(SimulatorState.match_id == match_id).first()
    if sim_state is None:
        sim_state = SimulatorState(match_id=match_id, running=True, cycle_number=1, cycle_start_seq=0)
        db.add(sim_state)
        db.commit()
        db.refresh(sim_state)

    ball_event = None
    message = ""

    if action == "start":
        sim_state.running = True
        if match.status == "paused":
            match.status = "live"
        db.commit()
        message = f"Simulation enabled for '{match_id}'. The dedicated worker will emit deliveries automatically without duplicate loops."

    elif action == "pause":
        sim_state.running = False
        if match.status == "live":
            match.status = "paused"
        db.commit()
        message = f"Simulation paused for '{match_id}'."

    elif action == "reset":
        cycle_num = reset_match_cycle(db, match_id)
        db.refresh(sim_state)
        db.refresh(match)
        message = f"Match '{match_id}' reset to cycle {cycle_num} with continuous sequence numbers."

    elif action == "step":
        result = simulate_next_ball(db, match_id)
        if result is None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Could not emit delivery due to concurrent update; retry.",
            )
        ball_event = result.ball_event
        await event_bus.publish(match_id, ball_event)

        if result.scored_predictions_count > 0:
            lb = [e.model_dump() for e in get_leaderboard(db, match_id)]
            await event_bus.publish(
                match_id,
                {"type": "leaderboard", "match_id": match_id, "leaderboard": lb},
            )

        # Fire-and-forget AI commentary (never blocks response or broadcast)
        asyncio.create_task(
            generate_and_broadcast_commentary(match_id, ball_event["seq"], ball_event)
        )

        if result.innings_ended and result.ended_innings_number is not None:
            summary = await create_and_save_innings_summary(
                db,
                match,
                result.ended_innings_number,
                result.cycle_number,
                result.cycle_start_seq,
            )
            await event_bus.publish(
                match_id,
                {"type": "innings_summary", "match_id": match_id, "summary": summary},
            )

        db.refresh(sim_state)
        db.refresh(match)
        message = f"Generated delivery seq={ball_event['seq']} for '{match_id}'."

    elif action == "status":
        message = "Simulator status retrieved."

    latest_seq = (
        db.query(func.coalesce(func.max(Ball.seq), 0))
        .filter(Ball.match_id == match_id)
        .scalar()
    )
    return SimulateResponse(
        match_id=match_id,
        action=action,
        running=bool(sim_state.running),
        status=match.status,
        latest_seq=int(latest_seq or 0),
        message=message,
        ball=ball_event,
    )


@router.get("/api/admin/status", response_model=AdminStatusResponse)
def get_admin_status(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    matches_info = []
    for match in db.query(Match).order_by(Match.created_at.asc()).all():
        sim = db.query(SimulatorState).filter(SimulatorState.match_id == match.id).first()
        latest_seq = (
            db.query(func.coalesce(func.max(Ball.seq), 0))
            .filter(Ball.match_id == match.id)
            .scalar()
        )
        matches_info.append(
            {
                "id": match.id,
                "name": match.name,
                "status": match.status,
                "current_innings": match.current_innings,
                "latest_seq": int(latest_seq or 0),
                "simulator_running": bool(sim.running) if sim else False,
                "worker_id": sim.worker_id if sim else None,
                "last_heartbeat": sim.last_heartbeat.isoformat() if (sim and sim.last_heartbeat) else None,
                "cycle_number": sim.cycle_number if sim else 1,
            }
        )

    return AdminStatusResponse(
        environment=settings.environment,
        database_dialect="postgresql" if settings.is_postgres else "sqlite",
        redis_connected=event_bus.is_redis_connected,
        gemini_configured=is_gemini_configured(),
        active_ws_connections=ws_manager.total_connections(),
        ws_connections_by_match=ws_manager.connections_by_match(),
        matches=matches_info,
    )
