"""add agents.greeting

Revision ID: d4b3c2a1e0f5
Revises: c3a2b8e5f1d4
Create Date: 2026-06-30 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = 'd4b3c2a1e0f5'
down_revision: Union[str, None] = 'c3a2b8e5f1d4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'agents',
        sa.Column('greeting', sa.Text(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column('agents', 'greeting')
