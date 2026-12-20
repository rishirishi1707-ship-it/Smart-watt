"""Add historical meter reading snapshots to bills

Revision ID: d725378fec62
Revises: 66405849e7d9
Create Date: 2026-12-20 11:10:32.327085
"""

from alembic import op
import sqlalchemy as sa


revision = 'd725378fec62'
down_revision = '66405849e7d9'
branch_labels = None
depends_on = None


def upgrade():

    # Add historical meter reading snapshot columns.
    with op.batch_alter_table('bills') as batch_op:

        batch_op.add_column(
            sa.Column(
                'opening_reading',
                sa.Numeric(precision=12, scale=3),
                nullable=True
            )
        )

        batch_op.add_column(
            sa.Column(
                'closing_reading',
                sa.Numeric(precision=12, scale=3),
                nullable=True
            )
        )

        batch_op.add_column(
            sa.Column(
                'opening_reading_date',
                sa.Date(),
                nullable=True
            )
        )

        batch_op.add_column(
            sa.Column(
                'closing_reading_date',
                sa.Date(),
                nullable=True
            )
        )


def downgrade():

    # Remove historical meter reading snapshot columns.
    with op.batch_alter_table('bills') as batch_op:

        batch_op.drop_column('closing_reading_date')
        batch_op.drop_column('opening_reading_date')
        batch_op.drop_column('closing_reading')
        batch_op.drop_column('opening_reading')