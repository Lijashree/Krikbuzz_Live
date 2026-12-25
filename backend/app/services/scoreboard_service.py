"""Authoritative cricket scoreboard & scorecard calculation service."""

from collections import OrderedDict
from typing import Dict, List, Optional, Tuple

from app.models.ball import Ball
from app.models.match import Match
from app.schemas.match import BatterStat, BowlerStat, InningsScoreboard, OverSummary

BOWLER_WICKET_TYPES = {"bowled", "caught", "lbw", "stumped", "hit_wicket"}


def format_overs(legal_balls: int) -> str:
    """Convert legal ball count to cricket over notation (e.g. 10 balls -> '1.4')."""
    if legal_balls < 0:
        legal_balls = 0
    return f"{legal_balls // 6}.{legal_balls % 6}"


def calculate_decimal_overs(legal_balls: int) -> float:
    """Convert legal ball count to true decimal overs (e.g. 10 balls -> 1.6667)."""
    if legal_balls <= 0:
        return 0.0
    return legal_balls / 6.0


def calculate_run_rate(runs: int, legal_balls: int) -> float:
    """Compute true run rate: runs / (legal_balls / 6)."""
    if legal_balls <= 0:
        return 0.0
    return round(runs / (legal_balls / 6.0), 2)


def _format_delivery_chip(ball: Ball) -> str:
    if ball.wicket:
        if ball.total_runs > 0:
            return f"W+{ball.total_runs}"
        return "W"
    if ball.extra_type == "wide":
        return f"{ball.extra_runs}Wd" if ball.extra_runs > 1 else "Wd"
    if ball.extra_type == "no_ball":
        return f"{ball.batter_runs}+Nb" if ball.batter_runs > 0 else "Nb"
    if ball.extra_type == "bye":
        return f"{ball.extra_runs}B"
    if ball.extra_type == "leg_bye":
        return f"{ball.extra_runs}Lb"
    return str(ball.batter_runs)


def _format_dismissal(ball: Ball) -> str:
    wtype = ball.wicket_type or "out"
    if wtype == "bowled":
        return f"b {ball.bowler}"
    if wtype == "caught":
        return f"c sub b {ball.bowler}"
    if wtype == "lbw":
        return f"lbw b {ball.bowler}"
    if wtype == "stumped":
        return f"st wk b {ball.bowler}"
    if wtype == "hit_wicket":
        return f"hit wicket b {ball.bowler}"
    if wtype == "run_out":
        return "run out"
    return f"{wtype} b {ball.bowler}"


def compute_innings_scoreboard(
    match: Match,
    innings: int,
    balls: List[Ball],
) -> InningsScoreboard:
    """Compute complete verified innings scoreboard from authoritative ball records."""
    default_batting = match.team_a if innings == 1 else match.team_b
    default_bowling = match.team_b if innings == 1 else match.team_a

    if not balls:
        return InningsScoreboard(
            innings=innings,
            batting_team=default_batting,
            bowling_team=default_bowling,
            runs=0,
            wickets=0,
            legal_balls=0,
            overs="0.0",
            decimal_overs=0.0,
            run_rate=0.0,
            extras_total=0,
            extras_breakdown={"wide": 0, "no_ball": 0, "bye": 0, "leg_bye": 0},
            fours=0,
            sixes=0,
            batters=[],
            bowlers=[],
            over_summaries=[],
            fall_of_wickets=[],
        )

    batting_team = balls[0].batting_team or default_batting
    bowling_team = match.team_b if batting_team == match.team_a else match.team_a

    total_runs = 0
    wickets = 0
    legal_balls = 0
    extras_total = 0
    extras_breakdown: Dict[str, int] = {"wide": 0, "no_ball": 0, "bye": 0, "leg_bye": 0}
    fours = 0
    sixes = 0

    batters_map: "OrderedDict[str, dict]" = OrderedDict()
    bowlers_map: "OrderedDict[str, dict]" = OrderedDict()
    overs_map: "OrderedDict[int, dict]" = OrderedDict()
    fall_of_wickets: List[str] = []

    def _ensure_batter(name: str) -> dict:
        if name not in batters_map:
            batters_map[name] = {
                "name": name,
                "runs": 0,
                "balls": 0,
                "fours": 0,
                "sixes": 0,
                "is_out": False,
                "dismissal": None,
            }
        return batters_map[name]

    def _ensure_bowler(name: str) -> dict:
        if name not in bowlers_map:
            bowlers_map[name] = {
                "name": name,
                "legal_balls": 0,
                "runs": 0,
                "wickets": 0,
                "wides": 0,
                "no_balls": 0,
                "maidens": 0,
            }
        return bowlers_map[name]

    for ball in balls:
        total_runs += ball.total_runs
        if ball.is_legal:
            legal_balls += 1

        extras_total += ball.extra_runs
        if ball.extra_type and ball.extra_type in extras_breakdown:
            extras_breakdown[ball.extra_type] += ball.extra_runs

        if ball.batter_runs == 4:
            fours += 1
        elif ball.batter_runs == 6:
            sixes += 1

        striker_rec = _ensure_batter(ball.striker)
        _ensure_batter(ball.non_striker)

        # Wides do not count as balls faced by batter; legal balls and no-balls do
        if ball.extra_type != "wide":
            striker_rec["balls"] += 1
        striker_rec["runs"] += ball.batter_runs
        if ball.batter_runs == 4:
            striker_rec["fours"] += 1
        elif ball.batter_runs == 6:
            striker_rec["sixes"] += 1

        bowler_rec = _ensure_bowler(ball.bowler)
        if ball.is_legal:
            bowler_rec["legal_balls"] += 1
        if ball.extra_type == "wide":
            bowler_rec["wides"] += 1
            bowler_rec["runs"] += ball.batter_runs + ball.extra_runs
        elif ball.extra_type == "no_ball":
            bowler_rec["no_balls"] += 1
            bowler_rec["runs"] += ball.batter_runs + ball.extra_runs
        elif ball.extra_type in ("bye", "leg_bye"):
            # Byes & leg-byes are not debited to the bowler
            pass
        else:
            bowler_rec["runs"] += ball.batter_runs

        # Over aggregation
        if ball.over_number not in overs_map:
            overs_map[ball.over_number] = {
                "over_number": ball.over_number,
                "bowler": ball.bowler,
                "runs": 0,
                "bowler_runs": 0,
                "wickets": 0,
                "legal_balls": 0,
                "deliveries": [],
            }
        ov = overs_map[ball.over_number]
        ov["runs"] += ball.total_runs
        if ball.extra_type not in ("bye", "leg_bye"):
            ov["bowler_runs"] += ball.batter_runs + ball.extra_runs
        if ball.is_legal:
            ov["legal_balls"] += 1
        ov["deliveries"].append(_format_delivery_chip(ball))

        if ball.wicket:
            wickets += 1
            ov["wickets"] += 1
            dismissed_name = ball.dismissed_player or ball.striker
            dismissed_rec = _ensure_batter(dismissed_name)
            dismissed_rec["is_out"] = True
            dismissed_rec["dismissal"] = _format_dismissal(ball)
            if ball.wicket_type in BOWLER_WICKET_TYPES:
                bowler_rec["wickets"] += 1
            fall_of_wickets.append(
                f"{wickets}-{total_runs} ({dismissed_name}, {format_overs(legal_balls)} ov)"
            )

    # Compute maiden overs
    for ov in overs_map.values():
        if ov["legal_balls"] == 6 and ov["bowler_runs"] == 0:
            bowlers_map[ov["bowler"]]["maidens"] += 1

    last_ball = balls[-1]
    current_striker = last_ball.striker
    current_non_striker = last_ball.non_striker

    batter_stats: List[BatterStat] = []
    for rec in batters_map.values():
        sr = round((rec["runs"] / rec["balls"]) * 100.0, 2) if rec["balls"] > 0 else 0.0
        batter_stats.append(
            BatterStat(
                name=rec["name"],
                runs=rec["runs"],
                balls=rec["balls"],
                fours=rec["fours"],
                sixes=rec["sixes"],
                strike_rate=sr,
                is_out=rec["is_out"],
                dismissal=rec["dismissal"],
                is_striker=(rec["name"] == current_striker and not rec["is_out"]),
                is_non_striker=(rec["name"] == current_non_striker and not rec["is_out"]),
            )
        )

    bowler_stats: List[BowlerStat] = []
    for rec in bowlers_map.values():
        econ = calculate_run_rate(rec["runs"], rec["legal_balls"])
        bowler_stats.append(
            BowlerStat(
                name=rec["name"],
                overs=format_overs(rec["legal_balls"]),
                legal_balls=rec["legal_balls"],
                maidens=rec["maidens"],
                runs=rec["runs"],
                wickets=rec["wickets"],
                economy=econ,
                wides=rec["wides"],
                no_balls=rec["no_balls"],
            )
        )

    over_summaries: List[OverSummary] = [
        OverSummary(
            innings=innings,
            over_number=ov["over_number"],
            runs=ov["runs"],
            wickets=ov["wickets"],
            legal_balls=ov["legal_balls"],
            is_complete=(ov["legal_balls"] >= 6),
            deliveries=ov["deliveries"],
        )
        for ov in overs_map.values()
    ]

    return InningsScoreboard(
        innings=innings,
        batting_team=batting_team,
        bowling_team=bowling_team,
        runs=total_runs,
        wickets=wickets,
        legal_balls=legal_balls,
        overs=format_overs(legal_balls),
        decimal_overs=round(calculate_decimal_overs(legal_balls), 4),
        run_rate=calculate_run_rate(total_runs, legal_balls),
        extras_total=extras_total,
        extras_breakdown=extras_breakdown,
        fours=fours,
        sixes=sixes,
        batters=batter_stats,
        bowlers=bowler_stats,
        over_summaries=over_summaries,
        fall_of_wickets=fall_of_wickets,
    )


def compute_match_result_text(
    match: Match,
    inn1: Optional[InningsScoreboard],
    inn2: Optional[InningsScoreboard],
) -> Tuple[Optional[int], Optional[int], Optional[float], Optional[str]]:
    """Return (target, required_runs, required_run_rate, result_text)."""
    if inn1 is None or (match.current_innings == 1 and match.status != "completed"):
        return None, None, None, None

    target = inn1.runs + 1
    if inn2 is None:
        total_balls = match.total_overs * 6
        req_rr = calculate_run_rate(target, total_balls)
        return target, target, req_rr, None

    remaining_runs = max(0, target - inn2.runs)
    remaining_balls = max(0, match.total_overs * 6 - inn2.legal_balls)
    req_rr = calculate_run_rate(remaining_runs, remaining_balls) if remaining_balls > 0 else 0.0

    result_text: Optional[str] = None
    if inn2.runs >= target:
        wkts_left = 10 - inn2.wickets
        result_text = f"{inn2.batting_team} won by {wkts_left} wicket{'s' if wkts_left != 1 else ''}"
    elif match.status == "completed" or inn2.wickets >= 10 or remaining_balls == 0:
        if inn1.runs > inn2.runs:
            margin = inn1.runs - inn2.runs
            result_text = f"{inn1.batting_team} won by {margin} run{'s' if margin != 1 else ''}"
        elif inn1.runs == inn2.runs:
            result_text = "Match tied"

    return target, remaining_runs, req_rr, result_text
