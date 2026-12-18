"""roadmap and round trip

Revision ID: 0002
Revises: 0001
"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("trips", sa.Column("round_trip", sa.Boolean(), server_default=sa.false(), nullable=False))
    op.add_column("trips", sa.Column("roadmap", postgresql.JSONB()))


def downgrade() -> None:
    op.drop_column("trips", "roadmap")
    op.drop_column("trips", "round_trip")
