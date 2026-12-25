"""Match endpoints, simulator sequencing, and exact cricket scoreboard math tests."""

from app.models.match import Match
from app.services.scoreboard_service import (
    calculate_decimal_overs,
    calculate_run_rate,
    compute_innings_scoreboard,
    format_overs,
)
from app.simulator.engine import simulate_next_ball


def test_health_and_matches_endpoints(client):
    h = client.get("/api/health")
    assert h.status_code == 200
    assert h.json() == {"status": "ok"}

    m = client.get("/api/matches")
    assert m.status_code == 200
    matches = m.json()["matches"]
    assert len(matches) >= 1
    assert any(x["id"] == "demo" for x in matches)


def test_ball_retrieval_and_increasing_sequence(client, db_session):
    for _ in range(5):
        res = simulate_next_ball(db_session, "demo")
        assert res is not None

    all_balls = client.get("/api/matches/demo/balls?since=0")
    assert all_balls.status_code == 200
    seqs = [b["seq"] for b in all_balls.json()["balls"]]
    assert seqs == [1, 2, 3, 4, 5]

    replay = client.get("/api/matches/demo/balls?since=2")
    assert replay.status_code == 200
    assert [b["seq"] for b in replay.json()["balls"]] == [3, 4, 5]


def test_overs_and_run_rate_math_not_naive_decimal():
    # 1.4 overs means 10 legal balls = 1.6667 decimal overs, NOT 1.4!
    assert format_overs(10) == "1.4"
    assert abs(calculate_decimal_overs(10) - (10 / 6)) < 1e-6
    assert calculate_run_rate(10, 10) == 6.0
    assert calculate_run_rate(20, 10) == 12.0


def test_legal_and_illegal_deliveries_and_bowling_rules(client, db_session):
    outcomes = [
        # Wide: +1 extra, NOT legal
        {"batter_runs": 0, "extra_runs": 1, "extra_type": "wide", "is_legal": False, "wicket": False, "wicket_type": None},
        # No-ball with 4 off the bat: 5 total, NOT legal
        {"batter_runs": 4, "extra_runs": 1, "extra_type": "no_ball", "is_legal": False, "wicket": False, "wicket_type": None},
        # Legal dot
        {"batter_runs": 0, "extra_runs": 0, "extra_type": None, "is_legal": True, "wicket": False, "wicket_type": None},
        # Legal bye (1 run, does NOT charge bowler)
        {"batter_runs": 0, "extra_runs": 1, "extra_type": "bye", "is_legal": True, "wicket": False, "wicket_type": None},
        # Legal run_out (does NOT credit bowler wicket)
        {"batter_runs": 0, "extra_runs": 0, "extra_type": None, "is_legal": True, "wicket": True, "wicket_type": "run_out"},
        # Legal bowled (credits bowler wicket)
        {"batter_runs": 0, "extra_runs": 0, "extra_type": None, "is_legal": True, "wicket": True, "wicket_type": "bowled"},
    ]
    for outcome in outcomes:
        res = simulate_next_ball(db_session, "demo", forced_outcome=outcome)
        assert res is not None

    detail = client.get("/api/matches/demo").json()
    sb = detail["current_scoreboard"]
    # Total runs: 1 (wd) + 5 (nb+4) + 0 + 1 (bye) + 0 + 0 = 7
    assert sb["runs"] == 7
    assert sb["wickets"] == 2
    assert sb["legal_balls"] == 4
    assert sb["overs"] == "0.4"
    # Run rate: 7 / (4/6) = 10.5
    assert sb["run_rate"] == 10.5
    assert sb["extras_total"] == 3
    assert sb["extras_breakdown"]["wide"] == 1
    assert sb["extras_breakdown"]["no_ball"] == 1
    assert sb["extras_breakdown"]["bye"] == 1

    # Bowler conceded 1 (wide) + 5 (no-ball + 4) = 6 (bye excluded!), 1 wicket (run_out excluded!)
    bowler = sb["bowlers"][0]
    assert bowler["runs"] == 6
    assert bowler["wickets"] == 1
    assert bowler["wides"] == 1
    assert bowler["no_balls"] == 1
