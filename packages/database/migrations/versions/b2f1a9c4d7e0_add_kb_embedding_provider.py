"""add knowledge_bases.embedding_provider

Revision ID: b2f1a9c4d7e0
Revises: 300388430f0c
Create Date: 2026-06-29 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = 'b2f1a9c4d7e0'
down_revision: Union[str, None] = '300388430f0c'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'knowledge_bases',
        sa.Column(
            'embedding_provider',
            sa.String(length=64),
            server_default='openai',
            nullable=False,
        ),
    )


def downgrade() -> None:
    op.drop_column('knowledge_bases', 'embedding_provider')
