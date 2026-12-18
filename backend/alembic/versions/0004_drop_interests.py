"""drop interests (removed from planning)

Revision ID: 0004
Revises: 0003
"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_column("trips", "interests")
    # Saved preferences reject unknown keys, so strip the old one.
    op.execute("UPDATE profiles SET preferences = preferences - 'interests' WHERE preferences ? 'interests'")


def downgrade() -> None:
    op.add_column(
        "trips",
        sa.Column("interests", postgresql.ARRAY(sa.Text()), server_default=sa.text("'{}'"), nullable=False),
    )
