"""AI feature tests: commentary resilience, DB-grounded Ask the Match, and refusal."""

import asyncio
from unittest.mock import AsyncMock, patch

from app.ai.ask_match_service import INSUFFICIENT_DATA_MESSAGE
from app.ai.commentary_service import generate_ball_commentary
from app.ai.summary_service import create_and_save_innings_summary
from app.models.match import Match
from app.simulator.engine import simulate_next_ball


def test_commentary_failure_falls_back_gracefully():
    ball_data = {
        "over_number": 1,
        "ball_number": 2,
        "striker": "Aarav Iyer",
        "bowler": "Kunal Shinde",
        "batter_runs": 4,
        "extra_runs": 0,
        "total_runs": 4,
        "extra_type": None,
        "wicket": False,
    }
    with patch("app.ai.commentary_service.generate_text", new=AsyncMock(return_value=None)):
        line = asyncio.run(generate_ball_commentary(ball_data))
    assert "FOUR" in line
    assert "Aarav Iyer" in line


def test_ask_the_match_uses_verified_db_results(client, db_session):
    simulate_next_ball(
        db_session,
        "demo",
        forced_outcome={
            "batter_runs": 6,
            "extra_runs": 0,
            "extra_type": None,
            "is_legal": True,
            "wicket": False,
            "wicket_type": None,
        },
    )
    simulate_next_ball(
        db_session,
        "demo",
        forced_outcome={
            "batter_runs": 4,
            "extra_runs": 0,
            "extra_type": None,
            "is_legal": True,
            "wicket": False,
            "wicket_type": None,
        },
    )

    resp = client.post("/api/matches/demo/ask", json={"question": "Who is the top scorer?"})
    assert resp.status_code == 200
    data = resp.json()
    assert data["verified"] is True
    assert "Aarav Iyer" in data["answer"]
    assert "10" in data["answer"]

    team_resp = client.post("/api/matches/demo/ask", json={"question": "How many runs has Chennai Strikers scored?"})
    assert team_resp.status_code == 200
    assert "10/0" in team_resp.json()["answer"]

    rr_resp = client.post("/api/matches/demo/ask", json={"question": "What is the current run rate?"})
    assert rr_resp.status_code == 200
    assert "30.00" in rr_resp.json()["answer"]


def test_ask_the_match_refuses_unsupported_questions(client, db_session):
    simulate_next_ball(db_session, "demo")
    resp = client.post(
        "/api/matches/demo/ask",
        json={"question": "What is the weather in Mumbai tomorrow?"},
    )
    assert resp.status_code == 200
    assert resp.json()["answer"] == INSUFFICIENT_DATA_MESSAGE
    assert resp.json()["verified"] is False


def test_innings_summary_produces_three_verified_highlights(client, db_session):
    simulate_next_ball(
        db_session,
        "demo",
        forced_outcome={
            "batter_runs": 4,
            "extra_runs": 0,
            "extra_type": None,
            "is_legal": True,
            "wicket": False,
            "wicket_type": None,
        },
    )
    match = db_session.query(Match).filter(Match.id == "demo").first()
    summary = asyncio.run(create_and_save_innings_summary(db_session, match, 1, 1, 0))
    assert len(summary["highlights"]) == 3
    assert "4/0" in summary["highlights"][0]
