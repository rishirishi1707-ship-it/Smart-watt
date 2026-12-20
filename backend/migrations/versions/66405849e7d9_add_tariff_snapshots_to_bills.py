
"""Add tariff snapshots to bills

Revision ID: 66405849e7d9
Revises:
Create Date: 2026-12-20 10:53:44.614102
"""

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = '66405849e7d9'
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    # Add tariff snapshot fields to bills only.
    op.add_column(
        'bills',
        sa.Column('tariff_plan_id', sa.Integer(), nullable=True)
    )

    op.add_column(
        'bills',
        sa.Column('tariff_plan_name', sa.String(length=100), nullable=True)
    )

    op.add_column(
        'bills',
        sa.Column('tariff_currency', sa.String(length=3), nullable=True)
    )

    op.add_column(
        'bills',
        sa.Column('tariff_breakdown', sa.JSON(), nullable=True)
    )


def downgrade():
    # Remove only the tariff snapshot fields.
    op.drop_column('bills', 'tariff_breakdown')
    op.drop_column('bills', 'tariff_currency')
    op.drop_column('bills', 'tariff_plan_name')
    op.drop_column('bills', 'tariff_plan_id')
