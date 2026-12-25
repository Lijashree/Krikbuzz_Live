"""Deterministic SQL/database-backed match statistics & query service for Ask the Match."""

from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy.orm import Session

from app.models.ball import Ball
from app.models.match import Match, SimulatorState
from app.schemas.match import InningsScoreboard
from app.services.scoreboard_service import compute_innings_scoreboard, compute_match_result_text


def _get_cycle_balls(db: Session, match: Match) -> Tuple[List[Ball], List[Ball], int]:
    sim = db.query(SimulatorState).filter(SimulatorState.match_id == match.id).first()
    start_seq = sim.cycle_start_seq if sim else 0
    balls = (
        db.query(Ball)
        .filter(Ball.match_id == match.id, Ball.seq > start_seq)
        .order_by(Ball.seq.asc())
        .all()
    )
    inn1 = [b for b in balls if b.innings == 1]
    inn2 = [b for b in balls if b.innings == 2]
    return inn1, inn2, (sim.cycle_number if sim else 1)


def get_verified_match_facts(db: Session, match: Match) -> Dict[str, Any]:
    """Build complete verified statistics dictionary purely from PostgreSQL records."""
    inn1_balls, inn2_balls, cycle_number = _get_cycle_balls(db, match)
    inn1_sb = compute_innings_scoreboard(match, 1, inn1_balls) if inn1_balls else None
    inn2_sb = compute_innings_scoreboard(match, 2, inn2_balls) if inn2_balls else None

    scoreboards: List[InningsScoreboard] = []
    if inn1_sb:
        scoreboards.append(inn1_sb)
    if inn2_sb:
        scoreboards.append(inn2_sb)

    current_sb = inn2_sb if (match.current_innings == 2 and inn2_sb) else (
        inn1_sb if inn1_sb else compute_innings_scoreboard(match, match.current_innings, [])
    )

    all_batters: List[Dict[str, Any]] = []
    all_bowlers: List[Dict[str, Any]] = []
    total_wickets = 0
    total_fours = 0
    total_sixes = 0
    total_extras = 0
    team_scores: Dict[str, Dict[str, Any]] = {}

    for sb in scoreboards:
        total_wickets += sb.wickets
        total_fours += sb.fours
        total_sixes += sb.sixes
        total_extras += sb.extras_total
        team_scores[sb.batting_team] = {
            "team": sb.batting_team,
            "innings": sb.innings,
            "runs": sb.runs,
            "wickets": sb.wickets,
            "overs": sb.overs,
            "run_rate": sb.run_rate,
            "fours": sb.fours,
            "sixes": sb.sixes,
            "extras": sb.extras_total,
        }
        for b in sb.batters:
            all_batters.append(
                {
                    "name": b.name,
                    "team": sb.batting_team,
                    "runs": b.runs,
                    "balls": b.balls,
                    "fours": b.fours,
                    "sixes": b.sixes,
                    "boundaries": b.fours + b.sixes,
                    "strike_rate": b.strike_rate,
                    "is_out": b.is_out,
                }
            )
        for bw in sb.bowlers:
            all_bowlers.append(
                {
                    "name": bw.name,
                    "team": sb.bowling_team,
                    "overs": bw.overs,
                    "runs": bw.runs,
                    "wickets": bw.wickets,
                    "economy": bw.economy,
                }
            )

    top_scorer = max(all_batters, key=lambda x: (x["runs"], -x["balls"]), default=None)
    most_boundaries = max(
        all_batters,
        key=lambda x: (x["boundaries"], x["sixes"], x["fours"]),
        default=None,
    )
    top_bowler = max(
        all_bowlers,
        key=lambda x: (x["wickets"], -x["economy"], -x["runs"]),
        default=None,
    )
    target, req_runs, req_rr, result_text = compute_match_result_text(match, inn1_sb, inn2_sb)

    current_batters = [
        {"name": b.name, "runs": b.runs, "balls": b.balls, "striker": b.is_striker}
        for b in current_sb.batters
        if b.is_striker or b.is_non_striker
    ]
    last_over = current_sb.over_summaries[-1] if current_sb.over_summaries else None

    return {
        "match_id": match.id,
        "match_name": match.name,
        "team_a": match.team_a,
        "team_b": match.team_b,
        "status": match.status,
        "cycle_number": cycle_number,
        "total_balls_recorded": len(inn1_balls) + len(inn2_balls),
        "current_innings": match.current_innings,
        "current_batting_team": current_sb.batting_team,
        "current_runs": current_sb.runs,
        "current_wickets": current_sb.wickets,
        "current_overs": current_sb.overs,
        "current_run_rate": current_sb.run_rate,
        "current_completed_overs": current_sb.legal_balls // 6,
        "total_wickets_match": total_wickets,
        "total_fours_match": total_fours,
        "total_sixes_match": total_sixes,
        "total_extras_match": total_extras,
        "team_scores": team_scores,
        "top_scorer": top_scorer,
        "most_boundaries": most_boundaries,
        "top_bowler": top_bowler,
        "current_batters": current_batters,
        "current_bowler": current_sb.bowlers[-1].model_dump() if current_sb.bowlers else None,
        "fall_of_wickets": current_sb.fall_of_wickets,
        "last_over": last_over.model_dump() if last_over else None,
        "target": target,
        "required_runs": req_runs,
        "required_run_rate": req_rr,
        "result_text": result_text,
    }


def resolve_question_from_db(
    db: Session,
    match: Match,
    question: str,
) -> Optional[Dict[str, Any]]:
    """
    Match a user's question to deterministic database statistics.
    Returns None if the question cannot be answered from verified match data.
    """
    q = question.lower().strip()
    if not q:
        return None

    facts = get_verified_match_facts(db, match)

    if facts["total_balls_recorded"] == 0:
        # Even before first delivery, match metadata is verified
        if any(kw in q for kw in ("score", "wickets", "run rate", "overs", "top scorer", "status")):
            return {
                "intent": "no_balls_yet",
                "facts": {
                    "match_name": facts["match_name"],
                    "status": facts["status"],
                    "total_balls_recorded": 0,
                },
                "fallback_answer": (
                    f"{match.name} is currently {match.status}, and no deliveries have been bowled yet."
                ),
            }
        return None

    # Out-of-scope keywords that match data cannot answer
    unsupported_markers = (
        "weather", "rain", "temperature", "ticket", "stadium capacity", "crowd size",
        "coach", "injury", "injured", "salary", "price", "sponsor", "umpire",
        "world cup", "predict", "who will win", "odds", "bet", "tomorrow", "yesterday",
        "president", "capital", "recipe", "joke", "poem", "history of cricket",
        "last year", "next match", "commentator", "pitch report",
    )
    if any(m in q for m in unsupported_markers):
        return None

    team_a_l = match.team_a.lower()
    team_b_l = match.team_b.lower()
    team_scores = facts["team_scores"]

    # 1. Specific team score
    if team_a_l in q or "chennai" in q:
        ts = team_scores.get(match.team_a)
        if ts:
            return {
                "intent": "team_score",
                "facts": ts,
                "fallback_answer": (
                    f"{ts['team']} have scored {ts['runs']}/{ts['wickets']} in {ts['overs']} overs "
                    f"(run rate {ts['run_rate']:.2f})."
                ),
            }
        return {
            "intent": "team_not_batted",
            "facts": {"team": match.team_a, "status": "yet to bat"},
            "fallback_answer": f"{match.team_a} have not batted yet in the current match.",
        }

    if team_b_l in q or "mumbai" in q:
        ts = team_scores.get(match.team_b)
        if ts:
            return {
                "intent": "team_score",
                "facts": ts,
                "fallback_answer": (
                    f"{ts['team']} have scored {ts['runs']}/{ts['wickets']} in {ts['overs']} overs "
                    f"(run rate {ts['run_rate']:.2f})."
                ),
            }
        return {
            "intent": "team_not_batted",
            "facts": {"team": match.team_b, "status": "yet to bat"},
            "fallback_answer": f"{match.team_b} have not batted yet in the current match.",
        }

    # 2. Top scorer / highest run scorer
    if any(kw in q for kw in ("top scorer", "highest scorer", "most runs", "leading scorer", "best batter", "best batsman")):
        ts = facts["top_scorer"]
        if not ts:
            return None
        return {
            "intent": "top_scorer",
            "facts": ts,
            "fallback_answer": (
                f"The top scorer is {ts['name']} ({ts['team']}) with {ts['runs']} runs off "
                f"{ts['balls']} balls (SR {ts['strike_rate']:.2f}, {ts['fours']} fours, {ts['sixes']} sixes)."
            ),
        }

    # 3. Most boundaries / fours / sixes
    if any(kw in q for kw in ("most boundar", "boundar", "most fours", "most sixes", "how many fours", "how many sixes", "sixes", "fours")):
        mb = facts["most_boundaries"]
        if not mb:
            return None
        if "how many" in q and ("fours" in q or "sixes" in q or "boundar" in q):
            return {
                "intent": "match_boundaries",
                "facts": {
                    "fours": facts["total_fours_match"],
                    "sixes": facts["total_sixes_match"],
                    "total_boundaries": facts["total_fours_match"] + facts["total_sixes_match"],
                },
                "fallback_answer": (
                    f"In this match, there have been {facts['total_fours_match']} fours and "
                    f"{facts['total_sixes_match']} sixes ({facts['total_fours_match'] + facts['total_sixes_match']} total boundaries)."
                ),
            }
        return {
            "intent": "most_boundaries",
            "facts": mb,
            "fallback_answer": (
                f"{mb['name']} ({mb['team']}) has hit the most boundaries with {mb['boundaries']} "
                f"({mb['fours']} fours and {mb['sixes']} sixes)."
            ),
        }

    # 4. Top bowler / most wickets
    if any(kw in q for kw in ("top bowler", "best bowler", "most wickets", "leading wicket", "highest wicket")):
        tb = facts["top_bowler"]
        if not tb:
            return None
        return {
            "intent": "top_bowler",
            "facts": tb,
            "fallback_answer": (
                f"The leading bowler is {tb['name']} ({tb['team']}) with {tb['wickets']} wicket(s) "
                f"for {tb['runs']} runs in {tb['overs']} overs (economy {tb['economy']:.2f})."
            ),
        }

    # 5. Wickets fallen
    if "wicket" in q:
        return {
            "intent": "wickets",
            "facts": {
                "current_batting_team": facts["current_batting_team"],
                "current_wickets": facts["current_wickets"],
                "current_overs": facts["current_overs"],
                "total_wickets_match": facts["total_wickets_match"],
                "fall_of_wickets": facts["fall_of_wickets"],
            },
            "fallback_answer": (
                f"{facts['current_wickets']} wicket(s) have fallen in the current innings "
                f"({facts['current_batting_team']} at {facts['current_overs']} overs), "
                f"with {facts['total_wickets_match']} wicket(s) fallen in the match overall."
            ),
        }

    # 6. Run rate
    if "run rate" in q or "crr" in q or "rrr" in q or "scoring rate" in q:
        data: Dict[str, Any] = {
            "current_batting_team": facts["current_batting_team"],
            "current_run_rate": facts["current_run_rate"],
            "current_runs": facts["current_runs"],
            "current_overs": facts["current_overs"],
        }
        msg = (
            f"The current run rate for {facts['current_batting_team']} is "
            f"{facts['current_run_rate']:.2f} ({facts['current_runs']} runs in {facts['current_overs']} overs)."
        )
        if facts["required_run_rate"] is not None and facts["current_innings"] == 2:
            data["required_run_rate"] = facts["required_run_rate"]
            data["required_runs"] = facts["required_runs"]
            msg += f" Required run rate is {facts['required_run_rate']:.2f}."
        return {"intent": "run_rate", "facts": data, "fallback_answer": msg}

    # 7. Overs completed
    if "over" in q and any(kw in q for kw in ("how many", "completed", "current", "which", "last", "recent")):
        if "last" in q or "recent" in q:
            lo = facts["last_over"]
            if not lo:
                return None
            return {
                "intent": "last_over",
                "facts": lo,
                "fallback_answer": (
                    f"In over {lo['over_number']} (innings {lo['innings']}), {lo['runs']} run(s) "
                    f"and {lo['wickets']} wicket(s) were recorded: {', '.join(lo['deliveries'])}."
                ),
            }
        return {
            "intent": "overs_completed",
            "facts": {
                "current_innings": facts["current_innings"],
                "current_batting_team": facts["current_batting_team"],
                "overs": facts["current_overs"],
                "completed_overs": facts["current_completed_overs"],
                "total_overs": match.total_overs,
            },
            "fallback_answer": (
                f"{facts['current_completed_overs']} full over(s) have been completed in innings "
                f"{facts['current_innings']} ({facts['current_batting_team']} are at {facts['current_overs']} "
                f"of {match.total_overs} overs)."
            ),
        }

    # 8. Extras
    if "extra" in q or "wide" in q or "no ball" in q or "no-ball" in q:
        return {
            "intent": "extras",
            "facts": {"total_extras": facts["total_extras_match"], "team_scores": team_scores},
            "fallback_answer": f"A total of {facts['total_extras_match']} extra run(s) have been conceded in this match.",
        }

    # 9. Current batters / crease / bowler
    if any(kw in q for kw in ("batting now", "on strike", "at the crease", "current batter", "current striker")):
        if not facts["current_batters"]:
            return None
        names = ", ".join(
            f"{b['name']} ({b['runs']} off {b['balls']}{'*' if b['striker'] else ''})"
            for b in facts["current_batters"]
        )
        return {
            "intent": "current_batters",
            "facts": {"current_batters": facts["current_batters"]},
            "fallback_answer": f"Currently at the crease: {names}.",
        }

    # 10. Current score / target / match summary
    if any(kw in q for kw in ("score", "summary", "status", "target", "how many runs", "match update", "happening")):
        msg = (
            f"{facts['current_batting_team']} are {facts['current_runs']}/{facts['current_wickets']} "
            f"in {facts['current_overs']} overs (run rate {facts['current_run_rate']:.2f})."
        )
        if facts["target"] is not None:
            msg += f" Target is {facts['target']} ({facts['required_runs']} needed)."
        if facts["result_text"]:
            msg += f" {facts['result_text']}."
        return {
            "intent": "current_score",
            "facts": {
                "current_batting_team": facts["current_batting_team"],
                "current_runs": facts["current_runs"],
                "current_wickets": facts["current_wickets"],
                "current_overs": facts["current_overs"],
                "current_run_rate": facts["current_run_rate"],
                "target": facts["target"],
                "required_runs": facts["required_runs"],
                "result_text": facts["result_text"],
            },
            "fallback_answer": msg,
        }

    # Default: do not guess or invent data
    return None
