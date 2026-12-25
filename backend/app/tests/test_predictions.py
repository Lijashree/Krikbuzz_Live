"""Predictions, locking, scoring rules, idempotency, and leaderboard tests."""

from app.services.prediction_service import calculate_prediction_points, score_completed_over
from app.simulator.engine import simulate_next_ball


def test_scoring_rules():
    # Actual runs = 8 -> correct bucket is 6-10
    assert calculate_prediction_points("6-10", 8) == 10
    assert calculate_prediction_points("0-5", 8) == 3
    assert calculate_prediction_points("11+", 8) == 3

    # Actual runs = 3 -> correct bucket is 0-5
    assert calculate_prediction_points("0-5", 3) == 10
    assert calculate_prediction_points("6-10", 3) == 3
    assert calculate_prediction_points("11+", 3) == 0

    # Actual runs = 14 -> correct bucket is 11+
    assert calculate_prediction_points("11+", 14) == 10
    assert calculate_prediction_points("6-10", 14) == 3
    assert calculate_prediction_points("0-5", 14) == 0


def test_valid_duplicate_and_invalid_bucket_predictions(client, fan_headers):
    # Valid prediction for over 1 before any ball is bowled
    ok = client.post(
        "/api/matches/demo/predictions",
        headers=fan_headers,
        json={"innings": 1, "over": 1, "bucket": "6-10"},
    )
    assert ok.status_code == 201
    assert ok.json()["status"] == "pending"

    # Duplicate rejected with 409
    dup = client.post(
        "/api/matches/demo/predictions",
        headers=fan_headers,
        json={"innings": 1, "over": 1, "bucket": "11+"},
    )
    assert dup.status_code == 409

    # Invalid bucket rejected with 422
    bad = client.post(
        "/api/matches/demo/predictions",
        headers=fan_headers,
        json={"innings": 1, "over": 2, "bucket": "20+"},
    )
    assert bad.status_code == 422


def test_prediction_locked_after_over_starts(client, fan_headers, db_session):
    simulate_next_ball(
        db_session,
        "demo",
        forced_outcome={
            "batter_runs": 1,
            "extra_runs": 0,
            "extra_type": None,
            "is_legal": True,
            "wicket": False,
            "wicket_type": None,
        },
    )
    locked = client.post(
        "/api/matches/demo/predictions",
        headers=fan_headers,
        json={"innings": 1, "over": 1, "bucket": "6-10"},
    )
    assert locked.status_code == 400


def test_prediction_scoring_and_leaderboard_ordering(client, fan_headers, second_fan_headers, db_session):
    # Fan 1 predicts 6-10 (exact -> 10 pts), Fan 2 predicts 0-5 (adjacent -> 3 pts)
    assert (
        client.post(
            "/api/matches/demo/predictions",
            headers=fan_headers,
            json={"innings": 1, "over": 1, "bucket": "6-10"},
        ).status_code
        == 201
    )
    assert (
        client.post(
            "/api/matches/demo/predictions",
            headers=second_fan_headers,
            json={"innings": 1, "over": 1, "bucket": "0-5"},
        ).status_code
        == 201
    )

    # Bowl a complete 8-run over (1 wide + 1 + 2 + 4 + 0 + 0 + 0 = 8 total runs)
    over_outcomes = [
        {"batter_runs": 0, "extra_runs": 1, "extra_type": "wide", "is_legal": False, "wicket": False, "wicket_type": None},
        {"batter_runs": 1, "extra_runs": 0, "extra_type": None, "is_legal": True, "wicket": False, "wicket_type": None},
        {"batter_runs": 2, "extra_runs": 0, "extra_type": None, "is_legal": True, "wicket": False, "wicket_type": None},
        {"batter_runs": 4, "extra_runs": 0, "extra_type": None, "is_legal": True, "wicket": False, "wicket_type": None},
        {"batter_runs": 0, "extra_runs": 0, "extra_type": None, "is_legal": True, "wicket": False, "wicket_type": None},
        {"batter_runs": 0, "extra_runs": 0, "extra_type": None, "is_legal": True, "wicket": False, "wicket_type": None},
        {"batter_runs": 0, "extra_runs": 0, "extra_type": None, "is_legal": True, "wicket": False, "wicket_type": None},
    ]
    for o in over_outcomes:
        simulate_next_ball(db_session, "demo", forced_outcome=o)

    # Idempotency check: re-scoring already scored over scores 0 rows
    rescored, actual_runs = score_completed_over(db_session, "demo", 1, 1)
    assert rescored == 0
    assert actual_runs == 8

    lb = client.get("/api/matches/demo/leaderboard")
    assert lb.status_code == 200
    board = lb.json()["leaderboard"]
    assert len(board) == 2
    assert board[0]["rank"] == 1
    assert board[0]["name"] == "Test Fan"
    assert board[0]["total_points"] == 10
    assert board[0]["correct_predictions"] == 1
    assert board[1]["rank"] == 2
    assert board[1]["name"] == "Second Fan"
    assert board[1]["total_points"] == 3
    assert board[1]["adjacent_predictions"] == 1
