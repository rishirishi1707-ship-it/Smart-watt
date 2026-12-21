
"""Add unique constraint to bill billing period

Revision ID: 7620cdec15e7
Revises: 4ba3f08d0fc4
"""

from alembic import op

# Revision identifiers
revision = '7620cdec15e7'
down_revision = '4ba3f08d0fc4'
branch_labels = None
depends_on = None


def upgrade():
    # Prevent duplicate bills for the same meter and billing period.
    op.create_unique_constraint(
        'uq_bill_meter_billing_period',
        'bills',
        ['meter_id', 'billing_month', 'billing_year']
    )


def downgrade():
    # Remove the constraint if this migration is rolled back.
    op.drop_constraint(
        'uq_bill_meter_billing_period',
        'bills',
        type_='unique'
    )
