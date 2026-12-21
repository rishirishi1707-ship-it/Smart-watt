
"""Add tariff plan type

Revision ID: b1d6abbc6ab4
Revises: 7620cdec15e7
"""

from alembic import op
import sqlalchemy as sa

revision = 'b1d6abbc6ab4'
down_revision = '7620cdec15e7'
branch_labels = None
depends_on = None


def upgrade():
    # Add the column temporarily as nullable for existing records.
    op.add_column(
        'tariff_plans',
        sa.Column('plan_type', sa.String(length=20), nullable=True)
    )

    # Classify the existing plans without changing their rates.
    op.execute("""
        UPDATE tariff_plans
        SET plan_type = CASE
            WHEN LOWER(TRIM(plan_name)) = 'chennai test plan'
                THEN 'admin'
            ELSE 'demo'
        END
    """)

    # Make the field mandatory after classifying existing records.
    op.alter_column(
        'tariff_plans',
        'plan_type',
        existing_type=sa.String(length=20),
        nullable=False
    )


def downgrade():
    op.drop_column('tariff_plans', 'plan_type')
