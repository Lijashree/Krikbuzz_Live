"""Verified innings summary generation (3 highlights grounded strictly in DB stats)."""

import json
import logging
from typing import List

from sqlalchemy.orm import Session

from app.ai.gemini_client import generate_text
from app.models.ball import Ball
from app.models.innings_summary import InningsSummary
from app.models.match import Match
from app.services.scoreboard_service import compute_innings_scoreboard

logger = logging.getLogger(__name__)

SUMMARY_SYSTEM_INSTRUCTION = (
    "You summarize a completed cricket innings into EXACTLY 3 short factual bullet highlights. "
    "Use ONLY numbers present in the supplied JSON. Output a valid JSON array of 3 strings, nothing else."
)


def _fallback_highlights(stats: dict) -> List[str]:
    h1 = (
        f"{stats['batting_team']} finished on {stats['total_runs']}/{stats['wickets']} "
        f"in {stats['overs']} overs at a run rate of {stats['run_rate']:.2f}."
    )
    top_batter = stats.get("top_batter")
    if top_batter:
        h2 = (
            f"Top scorer: {top_batter['name']} with {top_batter['runs']} runs off "
            f"{top_batter['balls']} balls ({top_batter['fours']} fours, {top_batter['sixes']} sixes)."
        )
    else:
        h2 = (
            f"The innings featured {stats['fours']} four(s), {stats['sixes']} six(es), "
            f"and {stats['extras']} extra run(s)."
        )

    top_bowler = stats.get("top_bowler")
    if top_bowler:
        h3 = (
            f"Best bowling figures: {top_bowler['name']} took {top_bowler['wickets']} wicket(s) "
            f"for {top_bowler['runs']} runs in {top_bowler['overs']} overs (economy {top_bowler['economy']:.2f})."
        )
    else:
        h3 = f"Total boundaries: {stats['fours']} fours and {stats['sixes']} sixes ({stats['extras']} extras)."
    return [h1, h2, h3]


async def create_and_save_innings_summary(
    db: Session,
    match: Match,
    innings: int,
    cycle_number: int,
    cycle_start_seq: int,
) -> dict:
    """Compute verified innings stats, generate 3 highlights, persist, and return payload."""
    existing = (
        db.query(InningsSummary)
        .filter(
            InningsSummary.match_id == match.id,
            InningsSummary.innings == innings,
            InningsSummary.cycle_number == cycle_number,
        )
        .first()
    )
    if existing is not None:
        return {
            "innings": existing.innings,
            "cycle_number": existing.cycle_number,
            "batting_team": existing.batting_team,
            "total_runs": existing.total_runs,
            "wickets": existing.wickets,
            "overs_notation": existing.overs_notation,
            "run_rate": existing.run_rate,
            "highlights": json.loads(existing.highlights_json),
            "created_at": existing.created_at.isoformat() if existing.created_at else None,
        }

    balls = (
        db.query(Ball)
        .filter(
            Ball.match_id == match.id,
            Ball.seq > cycle_start_seq,
            Ball.innings == innings,
        )
        .order_by(Ball.seq.asc())
        .all()
    )
    sb = compute_innings_scoreboard(match, innings, balls)
    top_batter = max(sb.batters, key=lambda b: (b.runs, -b.balls), default=None)
    top_bowler = max(sb.bowlers, key=lambda b: (b.wickets, -b.economy, -b.runs), default=None)

    stats = {
        "innings": innings,
        "batting_team": sb.batting_team,
        "total_runs": sb.runs,
        "wickets": sb.wickets,
        "overs": sb.overs,
        "run_rate": sb.run_rate,
        "fours": sb.fours,
        "sixes": sb.sixes,
        "extras": sb.extras_total,
        "top_batter": top_batter.model_dump() if top_batter else None,
        "top_bowler": top_bowler.model_dump() if top_bowler else None,
    }

    highlights = _fallback_highlights(stats)
    prompt = f"Generate 3 factual highlight strings strictly from:\n{json.dumps(stats)}"
    raw = await generate_text(prompt, system_instruction=SUMMARY_SYSTEM_INSTRUCTION, timeout_seconds=7.0)
    if raw:
        try:
            cleaned = raw.strip()
            if cleaned.startswith("```"):
                cleaned = cleaned.strip("`").replace("json", "", 1).strip()
            parsed = json.loads(cleaned)
            if isinstance(parsed, list) and len(parsed) == 3 and all(isinstance(x, str) for x in parsed):
                highlights = [x.strip() for x in parsed]
        except Exception as exc:
            logger.debug("Could not parse Gemini innings summary JSON (%s); using verified fallback", exc)

    record = InningsSummary(
        match_id=match.id,
        cycle_number=cycle_number,
        innings=innings,
        batting_team=sb.batting_team,
        total_runs=sb.runs,
        wickets=sb.wickets,
        overs_notation=sb.overs,
        run_rate=sb.run_rate,
        highlights_json=json.dumps(highlights),
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return {
        "innings": record.innings,
        "cycle_number": record.cycle_number,
        "batting_team": record.batting_team,
        "total_runs": record.total_runs,
        "wickets": record.wickets,
        "overs_notation": record.overs_notation,
        "run_rate": record.run_rate,
        "highlights": highlights,
        "created_at": record.created_at.isoformat() if record.created_at else None,
    }
