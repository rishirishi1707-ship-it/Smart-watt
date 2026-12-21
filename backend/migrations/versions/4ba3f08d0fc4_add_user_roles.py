"""Add user roles

Revision ID: 4ba3f08d0fc4
Revises: d725378fec62
"""

from alembic import op
import sqlalchemy as sa


revision = '4ba3f08d0fc4'
down_revision = 'd725378fec62'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        'users',
        sa.Column(
            'role',
            sa.String(length=20),
            server_default='user',
            nullable=False
        )
    )


def downgrade():
    op.drop_column('users', 'role')