"""relax all legacy constraints on users and core tables

Revision ID: 0005
Revises: 0004
Create Date: 2026-08-31

"""
from alembic import op
import sqlalchemy as sa

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    conn = op.get_bind()
    # Drop NOT NULL on all columns of users table except id and email
    conn.execute(
        sa.text(
            """
        DO $$
        DECLARE
            col RECORD;
        BEGIN
            FOR col IN 
                SELECT column_name 
                FROM information_schema.columns 
                WHERE table_name = 'users' 
                  AND column_name NOT IN ('id', 'email')
                  AND is_nullable = 'NO'
            LOOP
                EXECUTE 'ALTER TABLE users ALTER COLUMN "' || col.column_name || '" DROP NOT NULL';
            END LOOP;
        END $$;
        """
        )
    )


def downgrade() -> None:
    pass
