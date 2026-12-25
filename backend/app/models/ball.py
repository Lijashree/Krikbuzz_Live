"""Ball delivery model."""

from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.database.base import Base


class Ball(Base):
    __tablename__ = "balls"
    __table_args__ = (
        UniqueConstraint("match_id", "seq", name="uq_balls_match_seq"),
        Index("ix_balls_match_innings_over", "match_id", "innings", "over_number"),
        CheckConstraint("seq > 0", name="ck_balls_seq_positive"),
        CheckConstraint("innings IN (1, 2)", name="ck_balls_innings"),
        CheckConstraint("batter_runs >= 0", name="ck_balls_batter_runs"),
        CheckConstraint("extra_runs >= 0", name="ck_balls_extra_runs"),
        CheckConstraint("total_runs >= 0", name="ck_balls_total_runs"),
        CheckConstraint(
            "extra_type IS NULL OR extra_type IN ('wide', 'no_ball', 'bye', 'leg_bye')",
            name="ck_balls_extra_type",
        ),
        CheckConstraint(
            "wicket_type IS NULL OR wicket_type IN ('bowled', 'caught', 'lbw', 'run_out', 'stumped', 'hit_wicket')",
            name="ck_balls_wicket_type",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(
        String(64),
        ForeignKey("matches.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    seq = Column(Integer, nullable=False)
    innings = Column(Integer, nullable=False)
    over_number = Column(Integer, nullable=False)
    ball_number = Column(Integer, nullable=False)
    batting_team = Column(String(100), nullable=False)
    striker = Column(String(120), nullable=False)
    non_striker = Column(String(120), nullable=False)
    bowler = Column(String(120), nullable=False)
    batter_runs = Column(Integer, nullable=False, default=0)
    extra_runs = Column(Integer, nullable=False, default=0)
    total_runs = Column(Integer, nullable=False, default=0)
    extra_type = Column(String(20), nullable=True)
    wicket = Column(Boolean, nullable=False, default=False)
    wicket_type = Column(String(30), nullable=True)
    dismissed_player = Column(String(120), nullable=True)
    is_legal = Column(Boolean, nullable=False, default=True)
    commentary = Column(Text, nullable=True)
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    match = relationship("Match", back_populates="balls")

    def to_event_dict(self) -> dict:
        """Serialize delivery into the canonical WebSocket & REST ball payload."""
        return {
            "type": "ball",
            "seq": self.seq,
            "match_id": self.match_id,
            "innings": self.innings,
            "over": self.over_number,
            "ball": self.ball_number,
            "over_number": self.over_number,
            "ball_number": self.ball_number,
            "batting_team": self.batting_team,
            "striker": self.striker,
            "non_striker": self.non_striker,
            "bowler": self.bowler,
            "runs": self.batter_runs,
            "batter_runs": self.batter_runs,
            "extra_runs": self.extra_runs,
            "total_runs": self.total_runs,
            "extra_type": self.extra_type,
            "wicket": self.wicket,
            "wicket_type": self.wicket_type,
            "dismissed_player": self.dismissed_player,
            "is_legal": self.is_legal,
            "commentary": self.commentary,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
