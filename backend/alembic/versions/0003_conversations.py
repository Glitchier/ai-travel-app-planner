"""assistant conversations

Revision ID: 0003
Revises: 0002
"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "conversations",
        sa.Column("id", postgresql.UUID(as_uuid=True), server_default=sa.text("gen_random_uuid()"), primary_key=True),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("title", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_conversations_user_updated", "conversations", ["user_id", "updated_at"])
    op.execute("ALTER TABLE conversations ENABLE ROW LEVEL SECURITY")  # same as other app tables: API-only access
    op.add_column(
        "chat_messages",
        sa.Column("conversation_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("conversations.id", ondelete="CASCADE")),
    )
    op.create_index("ix_chat_messages_conversation_id", "chat_messages", ["conversation_id"])
    # Existing general-assistant messages become one "Earlier chat" per user.
    op.execute("""
        WITH c AS (
            INSERT INTO conversations (user_id, title, created_at, updated_at)
            SELECT user_id, 'Earlier chat', min(created_at), max(created_at)
            FROM chat_messages WHERE trip_id IS NULL GROUP BY user_id
            RETURNING id, user_id
        )
        UPDATE chat_messages m SET conversation_id = c.id
        FROM c WHERE m.user_id = c.user_id AND m.trip_id IS NULL
    """)


def downgrade() -> None:
    op.drop_index("ix_chat_messages_conversation_id", "chat_messages")
    op.drop_column("chat_messages", "conversation_id")
    op.drop_table("conversations")
