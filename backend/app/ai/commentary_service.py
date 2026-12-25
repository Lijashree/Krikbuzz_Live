"""Asynchronous AI ball commentary generator grounded strictly in verified ball records."""

import json
import logging
from typing import Any, Dict

from app.ai.gemini_client import generate_text
from app.database.session import get_session_factory
from app.models.ball import Ball
from app.websocket.redis_bus import event_bus

logger = logging.getLogger(__name__)

SYSTEM_INSTRUCTION = (
    "You are a concise cricket scorer generating exactly ONE short factual commentary line "
    "for a single delivery. Use ONLY the verified JSON facts supplied. "
    "NEVER invent player emotions, injuries, crowd reactions, stadium events, shot types not given, "
    "or unprovided match statistics. Output only the single line with no quotes or preamble."
)


def build_fallback_commentary(ball_data: Dict[str, Any]) -> str:
    """Deterministic factual single-line commentary when Gemini is unavailable."""
    over = ball_data.get("over_number", ball_data.get("over"))
    ball_num = ball_data.get("ball_number", ball_data.get("ball"))
    striker = ball_data.get("striker", "Batter")
    bowler = ball_data.get("bowler", "Bowler")
    batter_runs = int(ball_data.get("batter_runs", ball_data.get("runs", 0)))
    extra_runs = int(ball_data.get("extra_runs", 0))
    extra_type = ball_data.get("extra_type")
    wicket = bool(ball_data.get("wicket", False))
    wicket_type = ball_data.get("wicket_type")
    dismissed = ball_data.get("dismissed_player") or striker

    prefix = f"{over}.{ball_num} {bowler} to {striker}:"
    if wicket:
        how = wicket_type.replace("_", " ") if wicket_type else "out"
        return f"{prefix} WICKET! {dismissed} is {how}."
    if extra_type == "wide":
        return f"{prefix} Wide ball, {extra_runs} extra run(s) added."
    if extra_type == "no_ball":
        if batter_runs > 0:
            return f"{prefix} No ball, {batter_runs} run(s) off the bat plus {extra_runs} extra."
        return f"{prefix} No ball, {extra_runs} extra run(s) added."
    if extra_type == "bye":
        return f"{prefix} {extra_runs} bye(s) taken."
    if extra_type == "leg_bye":
        return f"{prefix} {extra_runs} leg bye(s) taken."
    if batter_runs == 6:
        return f"{prefix} SIX! Six runs scored off the bat."
    if batter_runs == 4:
        return f"{prefix} FOUR! Four runs scored off the bat."
    if batter_runs == 0:
        return f"{prefix} Dot ball, no run scored."
    if batter_runs == 1:
        return f"{prefix} Single, 1 run taken."
    return f"{prefix} {batter_runs} runs taken."


async def generate_ball_commentary(ball_data: Dict[str, Any]) -> str:
    """Generate one short verified commentary line via Gemini, falling back safely."""
    verified_payload = {
        "over": ball_data.get("over_number", ball_data.get("over")),
        "ball": ball_data.get("ball_number", ball_data.get("ball")),
        "striker": ball_data.get("striker"),
        "bowler": ball_data.get("bowler"),
        "batter_runs": ball_data.get("batter_runs", ball_data.get("runs", 0)),
        "extra_runs": ball_data.get("extra_runs", 0),
        "total_runs": ball_data.get("total_runs", 0),
        "extra_type": ball_data.get("extra_type"),
        "wicket": bool(ball_data.get("wicket", False)),
        "wicket_type": ball_data.get("wicket_type"),
        "dismissed_player": ball_data.get("dismissed_player"),
        "is_legal": bool(ball_data.get("is_legal", True)),
    }
    prompt = f"Write one short commentary line strictly from this delivery JSON:\n{json.dumps(verified_payload)}"

    line = await generate_text(prompt, system_instruction=SYSTEM_INSTRUCTION, timeout_seconds=6.0)
    if line:
        first_line = line.splitlines()[0].strip().strip('"').strip("'")
        if 4 <= len(first_line) <= 240:
            return first_line

    return build_fallback_commentary(ball_data)


async def generate_and_broadcast_commentary(match_id: str, seq: int, ball_data: Dict[str, Any]) -> None:
    """Background task: generate commentary, persist to DB, and broadcast event."""
    try:
        commentary = await generate_ball_commentary(ball_data)
        session_factory = get_session_factory()
        db = session_factory()
        try:
            ball = (
                db.query(Ball)
                .filter(Ball.match_id == match_id, Ball.seq == seq)
                .first()
            )
            if ball is not None:
                ball.commentary = commentary
                db.commit()
        finally:
            db.close()

        await event_bus.publish(
            match_id,
            {
                "type": "commentary",
                "match_id": match_id,
                "seq": seq,
                "commentary": commentary,
            },
        )
    except Exception as exc:
        logger.warning("Async commentary update failed for %s seq=%s: %s", match_id, seq, exc)
