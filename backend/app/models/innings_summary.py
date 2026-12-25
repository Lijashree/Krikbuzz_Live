"""InningsSummary model."""

from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship

from app.database.base import Base


class InningsSummary(Base):
    __tablename__ = "innings_summaries"
    __table_args__ = (
        UniqueConstraint("match_id", "innings", "cycle_number", name="uq_innings_summary"),
    )

    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(
        String(64),
        ForeignKey("matches.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    cycle_number = Column(Integer, nullable=False, default=1, server_default="1")
    innings = Column(Integer, nullable=False)
    batting_team = Column(String(100), nullable=False)
    total_runs = Column(Integer, nullable=False)
    wickets = Column(Integer, nullable=False)
    overs_notation = Column(String(20), nullable=False)
    run_rate = Column(Float, nullable=False)
    highlights_json = Column(Text, nullable=False)
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    match = relationship("Match", back_populates="innings_summaries")
