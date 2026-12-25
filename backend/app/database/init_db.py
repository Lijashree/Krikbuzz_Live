"""Idempotent database initialization: tables, demo match, and optional admin bootstrap."""

import logging

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password
from app.database.base import Base
from app.database.session import get_engine
from app.models import (  # noqa: F401 - register models with Base.metadata
    Ball,
    ChatMessage,
    InningsSummary,
    Match,
    Prediction,
    SimulatorState,
    User,
)

logger = logging.getLogger(__name__)

DEMO_TEAM_A = "Chennai Strikers"
DEMO_TEAM_B = "Mumbai Warriors"


def ensure_tables() -> None:
    """Ensure all tables exist (used for local SQLite dev/tests; production uses Alembic)."""
    engine = get_engine()
    Base.metadata.create_all(bind=engine)


def ensure_demo_match(db: Session) -> Match:
    """Create the continuous demo match and simulator state row if missing."""
    settings = get_settings()
    match_id = settings.demo_match_id

    match = db.query(Match).filter(Match.id == match_id).first()
    if match is None:
        match = Match(
            id=match_id,
            name=f"{DEMO_TEAM_A} vs {DEMO_TEAM_B}",
            team_a=DEMO_TEAM_A,
            team_b=DEMO_TEAM_B,
            status="live",
            current_innings=1,
            total_overs=settings.simulator_overs_per_innings,
        )
        db.add(match)
        db.commit()
        db.refresh(match)
        logger.info("Seeded demo match '%s'", match_id)

    sim_state = db.query(SimulatorState).filter(SimulatorState.match_id == match_id).first()
    if sim_state is None:
        sim_state = SimulatorState(
            match_id=match_id,
            running=True,
            cycle_number=1,
            cycle_start_seq=0,
        )
        db.add(sim_state)
        db.commit()
        logger.info("Initialized simulator state for '%s'", match_id)

    return match


def bootstrap_admin_from_env(db: Session) -> None:
    """Create an admin account ONLY when ADMIN_EMAIL and ADMIN_PASSWORD are provided via env."""
    settings = get_settings()
    if not settings.admin_email or not settings.admin_password:
        return

    email = settings.admin_email.lower().strip()
    existing = db.query(User).filter(User.email == email).first()
    if existing is None:
        admin = User(
            name=settings.admin_name,
            email=email,
            hashed_password=hash_password(settings.admin_password),
            role="admin",
        )
        db.add(admin)
        db.commit()
        logger.info("Bootstrapped admin user '%s'", email)
    elif existing.role != "admin":
        existing.role = "admin"
        db.commit()
        logger.info("Promoted configured ADMIN_EMAIL '%s' to admin", email)


def init_db(db: Session) -> None:
    """Run idempotent startup initialization."""
    ensure_demo_match(db)
    bootstrap_admin_from_env(db)
