"""Initial Krikbuzz Live schema.

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-25
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("hashed_password", sa.String(length=255), nullable=False),
        sa.Column("role", sa.String(length=20), nullable=False, server_default="fan"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("role IN ('fan', 'admin')", name="ck_users_role"),
    )
    op.create_index("ix_users_id", "users", ["id"])
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    op.create_table(
        "matches",
        sa.Column("id", sa.String(length=64), primary_key=True, nullable=False),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("team_a", sa.String(length=100), nullable=False),
        sa.Column("team_b", sa.String(length=100), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="live"),
        sa.Column("current_innings", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("total_overs", sa.Integer(), nullable=False, server_default="20"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "status IN ('scheduled', 'live', 'paused', 'completed')",
            name="ck_matches_status",
        ),
        sa.CheckConstraint("current_innings >= 1 AND current_innings <= 2", name="ck_matches_innings"),
    )
    op.create_index("ix_matches_id", "matches", ["id"])

    op.create_table(
        "simulator_states",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column(
            "match_id",
            sa.String(length=64),
            sa.ForeignKey("matches.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("running", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("cycle_number", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("cycle_start_seq", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("worker_id", sa.String(length=120), nullable=True),
        sa.Column("last_heartbeat", sa.DateTime(timezone=True), nullable=True),
        sa.Column("state_json", sa.Text(), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("match_id", name="uq_simulator_states_match_id"),
    )
    op.create_index("ix_simulator_states_id", "simulator_states", ["id"])
    op.create_index("ix_simulator_states_match_id", "simulator_states", ["match_id"], unique=True)

    op.create_table(
        "balls",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column(
            "match_id",
            sa.String(length=64),
            sa.ForeignKey("matches.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("seq", sa.Integer(), nullable=False),
        sa.Column("innings", sa.Integer(), nullable=False),
        sa.Column("over_number", sa.Integer(), nullable=False),
        sa.Column("ball_number", sa.Integer(), nullable=False),
        sa.Column("batting_team", sa.String(length=100), nullable=False),
        sa.Column("striker", sa.String(length=120), nullable=False),
        sa.Column("non_striker", sa.String(length=120), nullable=False),
        sa.Column("bowler", sa.String(length=120), nullable=False),
        sa.Column("batter_runs", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("extra_runs", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("total_runs", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("extra_type", sa.String(length=20), nullable=True),
        sa.Column("wicket", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("wicket_type", sa.String(length=30), nullable=True),
        sa.Column("dismissed_player", sa.String(length=120), nullable=True),
        sa.Column("is_legal", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("commentary", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("match_id", "seq", name="uq_balls_match_seq"),
        sa.CheckConstraint("seq > 0", name="ck_balls_seq_positive"),
        sa.CheckConstraint("innings IN (1, 2)", name="ck_balls_innings"),
        sa.CheckConstraint("batter_runs >= 0", name="ck_balls_batter_runs"),
        sa.CheckConstraint("extra_runs >= 0", name="ck_balls_extra_runs"),
        sa.CheckConstraint("total_runs >= 0", name="ck_balls_total_runs"),
        sa.CheckConstraint(
            "extra_type IS NULL OR extra_type IN ('wide', 'no_ball', 'bye', 'leg_bye')",
            name="ck_balls_extra_type",
        ),
        sa.CheckConstraint(
            "wicket_type IS NULL OR wicket_type IN ('bowled', 'caught', 'lbw', 'run_out', 'stumped', 'hit_wicket')",
            name="ck_balls_wicket_type",
        ),
    )
    op.create_index("ix_balls_id", "balls", ["id"])
    op.create_index("ix_balls_match_id", "balls", ["match_id"])
    op.create_index("ix_balls_match_innings_over", "balls", ["match_id", "innings", "over_number"])

    op.create_table(
        "predictions",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column(
            "user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "match_id",
            sa.String(length=64),
            sa.ForeignKey("matches.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("innings", sa.Integer(), nullable=False),
        sa.Column("over_number", sa.Integer(), nullable=False),
        sa.Column("bucket", sa.String(length=10), nullable=False),
        sa.Column("points", sa.Integer(), nullable=True),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="pending"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint(
            "user_id",
            "match_id",
            "innings",
            "over_number",
            name="uq_predictions_user_match_innings_over",
        ),
        sa.CheckConstraint("bucket IN ('0-5', '6-10', '11+')", name="ck_predictions_bucket"),
        sa.CheckConstraint("status IN ('pending', 'scored')", name="ck_predictions_status"),
        sa.CheckConstraint("innings IN (1, 2)", name="ck_predictions_innings"),
        sa.CheckConstraint("over_number >= 1", name="ck_predictions_over_positive"),
    )
    op.create_index("ix_predictions_id", "predictions", ["id"])
    op.create_index("ix_predictions_user_id", "predictions", ["user_id"])
    op.create_index("ix_predictions_match_id", "predictions", ["match_id"])
    op.create_index(
        "ix_predictions_match_innings_over", "predictions", ["match_id", "innings", "over_number"]
    )

    op.create_table(
        "chat_messages",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column(
            "user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "match_id",
            sa.String(length=64),
            sa.ForeignKey("matches.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("text", sa.String(length=500), nullable=False),
        sa.Column(
            "moderation_status", sa.String(length=20), nullable=False, server_default="approved"
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "moderation_status IN ('approved', 'rejected', 'pending')",
            name="ck_chat_moderation_status",
        ),
    )
    op.create_index("ix_chat_messages_id", "chat_messages", ["id"])
    op.create_index("ix_chat_messages_user_id", "chat_messages", ["user_id"])
    op.create_index("ix_chat_messages_match_id", "chat_messages", ["match_id"])
    op.create_index("ix_chat_messages_match_created", "chat_messages", ["match_id", "created_at"])

    op.create_table(
        "innings_summaries",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column(
            "match_id",
            sa.String(length=64),
            sa.ForeignKey("matches.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("cycle_number", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("innings", sa.Integer(), nullable=False),
        sa.Column("batting_team", sa.String(length=100), nullable=False),
        sa.Column("total_runs", sa.Integer(), nullable=False),
        sa.Column("wickets", sa.Integer(), nullable=False),
        sa.Column("overs_notation", sa.String(length=20), nullable=False),
        sa.Column("run_rate", sa.Float(), nullable=False),
        sa.Column("highlights_json", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("match_id", "innings", "cycle_number", name="uq_innings_summary"),
    )
    op.create_index("ix_innings_summaries_id", "innings_summaries", ["id"])
    op.create_index("ix_innings_summaries_match_id", "innings_summaries", ["match_id"])


def downgrade() -> None:
    op.drop_table("innings_summaries")
    op.drop_table("chat_messages")
    op.drop_table("predictions")
    op.drop_table("balls")
    op.drop_table("simulator_states")
    op.drop_table("matches")
    op.drop_table("users")
