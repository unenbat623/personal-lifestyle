"""add missing user columns and relax legacy constraints

Revision ID: 0004
Revises: 0003
Create Date: 2026-08-31

"""
from alembic import op
import sqlalchemy as sa

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    conn = op.get_bind()
    # Drop NOT NULL on any legacy columns like username if present in existing DB
    conn.execute(
        sa.text(
            """
        DO $$
        BEGIN
            IF EXISTS (
                SELECT 1 FROM information_schema.columns 
                WHERE table_name = 'users' AND column_name = 'username'
            ) THEN
                ALTER TABLE users ALTER COLUMN username DROP NOT NULL;
            END IF;
        END $$;
        """
        )
    )
    conn.execute(sa.text("ALTER TABLE users ADD COLUMN IF NOT EXISTS name VARCHAR(120)"))
    conn.execute(sa.text("ALTER TABLE users ADD COLUMN IF NOT EXISTS hashed_password VARCHAR(255)"))
    conn.execute(sa.text("ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(20) DEFAULT 'user' NOT NULL"))
    conn.execute(sa.text("ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_provider VARCHAR(20) DEFAULT 'email' NOT NULL"))
    conn.execute(sa.text("ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id VARCHAR(255)"))
    conn.execute(sa.text("ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url VARCHAR(512)"))
    conn.execute(sa.text("ALTER TABLE users ADD COLUMN IF NOT EXISTS timezone VARCHAR(64) DEFAULT 'Asia/Ulaanbaatar' NOT NULL"))
    conn.execute(sa.text("ALTER TABLE users ADD COLUMN IF NOT EXISTS language VARCHAR(8) DEFAULT 'mn' NOT NULL"))
    conn.execute(sa.text("ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true NOT NULL"))
    conn.execute(sa.text("ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL"))
    conn.execute(sa.text("ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL"))


def downgrade() -> None:
    pass
