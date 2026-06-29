"""add conversations.recording_url

Revision ID: c3a2b8e5f1d4
Revises: b2f1a9c4d7e0
Create Date: 2026-06-30 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = 'c3a2b8e5f1d4'
down_revision: Union[str, None] = 'b2f1a9c4d7e0'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'conversations',
        sa.Column('recording_url', sa.String(length=512), nullable=True),
    )


def downgrade() -> None:
    op.drop_column('conversations', 'recording_url')
