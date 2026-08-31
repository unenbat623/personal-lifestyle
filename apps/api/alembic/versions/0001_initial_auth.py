"""initial auth tables

Revision ID: 0001
Revises:
Create Date: 2026-08-05

"""
from alembic import op
import sqlalchemy as sa

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = inspector.get_table_names()

    if "users" not in tables:
        op.create_table(
            "users",
            sa.Column("id", sa.String(36), primary_key=True),
            sa.Column("email", sa.String(255), nullable=False),
            sa.Column("hashed_password", sa.String(255), nullable=True),
            sa.Column("name", sa.String(120), nullable=True),
            sa.Column("timezone", sa.String(64), nullable=False, server_default="Asia/Ulaanbaatar"),
            sa.Column("language", sa.String(8), nullable=False, server_default="mn"),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default="true"),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        )
        op.create_index("ix_users_email", "users", ["email"], unique=True)
    else:
        user_cols = [c["name"] for c in inspector.get_columns("users")]
        if "hashed_password" not in user_cols:
            op.add_column("users", sa.Column("hashed_password", sa.String(255), nullable=True))
        if "timezone" not in user_cols:
            op.add_column("users", sa.Column("timezone", sa.String(64), nullable=False, server_default="Asia/Ulaanbaatar"))
        if "language" not in user_cols:
            op.add_column("users", sa.Column("language", sa.String(8), nullable=False, server_default="mn"))
        if "is_active" not in user_cols:
            op.add_column("users", sa.Column("is_active", sa.Boolean(), nullable=False, server_default="true"))
        if "created_at" not in user_cols:
            op.add_column("users", sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()))
        if "updated_at" not in user_cols:
            op.add_column("users", sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()))

    if "auth_sessions" not in tables:
        op.create_table(
            "auth_sessions",
            sa.Column("id", sa.String(36), primary_key=True),
            sa.Column(
                "user_id",
                sa.String(36),
                sa.ForeignKey("users.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column("refresh_token_hash", sa.String(64), nullable=False),
            sa.Column("user_agent", sa.String(255), nullable=True),
            sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index("ix_auth_sessions_user_id", "auth_sessions", ["user_id"])
        op.create_index(
            "ix_auth_sessions_refresh_token_hash",
            "auth_sessions",
            ["refresh_token_hash"],
            unique=True,
        )


def downgrade() -> None:
    op.drop_table("auth_sessions")
    op.drop_table("users")
