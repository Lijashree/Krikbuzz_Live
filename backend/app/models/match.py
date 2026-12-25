"""Match and SimulatorState models."""

from datetime import datetime, timezone

from sqlalchemy import Boolean, CheckConstraint, Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from app.database.base import Base


class Match(Base):
    __tablename__ = "matches"
    __table_args__ = (
        CheckConstraint(
            "status IN ('scheduled', 'live', 'paused', 'completed')",
            name="ck_matches_status",
        ),
        CheckConstraint("current_innings >= 1 AND current_innings <= 2", name="ck_matches_innings"),
    )

    id = Column(String(64), primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    team_a = Column(String(100), nullable=False)
    team_b = Column(String(100), nullable=False)
    status = Column(String(20), nullable=False, default="live", server_default="live")
    current_innings = Column(Integer, nullable=False, default=1, server_default="1")
    total_overs = Column(Integer, nullable=False, default=20, server_default="20")
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    balls = relationship("Ball", back_populates="match", cascade="all, delete-orphan")
    predictions = relationship("Prediction", back_populates="match", cascade="all, delete-orphan")
    chat_messages = relationship("ChatMessage", back_populates="match", cascade="all, delete-orphan")
    innings_summaries = relationship(
        "InningsSummary", back_populates="match", cascade="all, delete-orphan"
    )
    simulator_state = relationship(
        "SimulatorState", back_populates="match", uselist=False, cascade="all, delete-orphan"
    )


class SimulatorState(Base):
    """Persistent simulator runtime state & distributed lease for safe single-writer operation."""

    __tablename__ = "simulator_states"

    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(
        String(64),
        ForeignKey("matches.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
        index=True,
    )
    running = Column(Boolean, nullable=False, default=True, server_default="true")
    cycle_number = Column(Integer, nullable=False, default=1, server_default="1")
    cycle_start_seq = Column(Integer, nullable=False, default=0, server_default="0")
    worker_id = Column(String(120), nullable=True)
    last_heartbeat = Column(DateTime(timezone=True), nullable=True)
    state_json = Column(Text, nullable=True)
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    match = relationship("Match", back_populates="simulator_state")
