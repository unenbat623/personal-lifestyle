"""tasks, habits, goals, journal tables

Revision ID: 0002
Revises: 0001
Create Date: 2026-08-05

"""
from alembic import op
import sqlalchemy as sa

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = inspector.get_table_names()

    if "tasks" not in tables:
        op.create_table(
            "tasks",
            sa.Column("id", sa.String(36), primary_key=True),
            sa.Column(
                "user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False
            ),
            sa.Column("title", sa.String(255), nullable=False),
            sa.Column("description", sa.Text(), nullable=True),
            sa.Column("status", sa.String(20), nullable=False),
            sa.Column("priority", sa.String(10), nullable=False),
            sa.Column("due_date", sa.Date(), nullable=True),
            sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index("ix_tasks_user_id", "tasks", ["user_id"])
        op.create_index("ix_tasks_due_date", "tasks", ["due_date"])

    if "habits" not in tables:
        op.create_table(
            "habits",
            sa.Column("id", sa.String(36), primary_key=True),
            sa.Column(
                "user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False
            ),
            sa.Column("name", sa.String(120), nullable=False),
            sa.Column("emoji", sa.String(16), nullable=False),
            sa.Column("color", sa.String(16), nullable=False),
            sa.Column("target_per_week", sa.Integer(), nullable=False),
            sa.Column("archived", sa.Boolean(), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index("ix_habits_user_id", "habits", ["user_id"])

    if "habit_logs" not in tables:
        op.create_table(
            "habit_logs",
            sa.Column("id", sa.String(36), primary_key=True),
            sa.Column(
                "habit_id", sa.String(36), sa.ForeignKey("habits.id", ondelete="CASCADE"), nullable=False
            ),
            sa.Column("date", sa.Date(), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.UniqueConstraint("habit_id", "date", name="uq_habit_log_day"),
        )
        op.create_index("ix_habit_logs_habit_id", "habit_logs", ["habit_id"])

    if "goals" not in tables:
        op.create_table(
            "goals",
            sa.Column("id", sa.String(36), primary_key=True),
            sa.Column(
                "user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False
            ),
            sa.Column("title", sa.String(255), nullable=False),
            sa.Column("why", sa.Text(), nullable=True),
            sa.Column("category", sa.String(30), nullable=False),
            sa.Column("status", sa.String(20), nullable=False),
            sa.Column("target_date", sa.Date(), nullable=True),
            sa.Column("current_value", sa.Float(), nullable=False),
            sa.Column("target_value", sa.Float(), nullable=False),
            sa.Column("unit", sa.String(30), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index("ix_goals_user_id", "goals", ["user_id"])

    if "journal_entries" not in tables:
        op.create_table(
            "journal_entries",
            sa.Column("id", sa.String(36), primary_key=True),
            sa.Column(
                "user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False
            ),
            sa.Column("date", sa.Date(), nullable=False),
            sa.Column("title", sa.String(255), nullable=True),
            sa.Column("content", sa.Text(), nullable=False),
            sa.Column("mood", sa.Integer(), nullable=True),
            sa.Column("gratitude", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
            sa.UniqueConstraint("user_id", "date", name="uq_journal_user_day"),
        )
        op.create_index("ix_journal_entries_user_id", "journal_entries", ["user_id"])


def downgrade() -> None:
    op.drop_table("journal_entries")
    op.drop_table("goals")
    op.drop_table("habit_logs")
    op.drop_table("habits")
    op.drop_table("tasks")
