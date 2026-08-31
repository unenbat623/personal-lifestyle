"""add oauth fields and user role

Revision ID: 0003
Revises: 0002
Create Date: 2026-08-31

"""
from alembic import op
import sqlalchemy as sa

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    columns = [c["name"] for c in inspector.get_columns("users")]
    indexes = [idx["name"] for idx in inspector.get_indexes("users")]

    if "role" not in columns:
        op.add_column("users", sa.Column("role", sa.String(20), nullable=False, server_default="user"))
    if "auth_provider" not in columns:
        op.add_column(
            "users", sa.Column("auth_provider", sa.String(20), nullable=False, server_default="email")
        )
    if "google_id" not in columns:
        op.add_column("users", sa.Column("google_id", sa.String(255), nullable=True))
    if "ix_users_google_id" not in indexes:
        op.create_index("ix_users_google_id", "users", ["google_id"], unique=True)
    if "avatar_url" not in columns:
        op.add_column("users", sa.Column("avatar_url", sa.String(512), nullable=True))

    if "hashed_password" in columns:
        try:
            op.alter_column("users", "hashed_password", existing_type=sa.String(255), nullable=True)
        except Exception:
            pass
    else:
        op.add_column("users", sa.Column("hashed_password", sa.String(255), nullable=True))


def downgrade() -> None:
    op.drop_index("ix_users_google_id", table_name="users")
    op.alter_column("users", "hashed_password", existing_type=sa.String(255), nullable=False)
    op.drop_column("users", "avatar_url")
    op.drop_column("users", "google_id")
    op.drop_column("users", "auth_provider")
    op.drop_column("users", "role")
