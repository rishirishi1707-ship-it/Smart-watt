
from extensions import db


class Bill(db.Model):
    __tablename__ = "bills"

    __table_args__ = (
        db.UniqueConstraint(
            "meter_id",
            "billing_month",
            "billing_year",
            name="uq_bill_meter_billing_period"
        ),
    )

    id = db.Column(db.Integer, primary_key=True)

    meter_id = db.Column(
        db.Integer,
        db.ForeignKey("meters.id"),
        nullable=False
    )

    billing_month = db.Column(db.Integer, nullable=False)
    billing_year = db.Column(db.Integer, nullable=False)

    consumed_units = db.Column(
        db.Numeric(12, 3),
        nullable=False
    )

    estimated_amount = db.Column(
        db.Numeric(12, 2),
        nullable=False
    )

    status = db.Column(
        db.String(30),
        default="estimated"
    )

    # Historical meter reading snapshot
    opening_reading = db.Column(
        db.Numeric(12, 3),
        nullable=True
    )

    closing_reading = db.Column(
        db.Numeric(12, 3),
        nullable=True
    )

    opening_reading_date = db.Column(
        db.Date,
        nullable=True
    )

    closing_reading_date = db.Column(
        db.Date,
        nullable=True
    )

    # Historical tariff snapshot
    tariff_plan_id = db.Column(
        db.Integer,
        nullable=True
    )

    tariff_plan_name = db.Column(
        db.String(100),
        nullable=True
    )

    tariff_currency = db.Column(
        db.String(3),
        nullable=True
    )

    tariff_breakdown = db.Column(
        db.JSON,
        nullable=True
    )
