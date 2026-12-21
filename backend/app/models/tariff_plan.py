
from extensions import db


class TariffPlan(db.Model):
    __tablename__ = "tariff_plans"

    id = db.Column(db.Integer, primary_key=True)
    plan_name = db.Column(db.String(100), nullable=False)
    region = db.Column(db.String(100))
    currency = db.Column(db.String(3), default="INR")
    is_active = db.Column(db.Boolean, default=True)

    # admin = admin-managed tariff plan
    # demo = sample tariff plan
    plan_type = db.Column(
        db.String(20),
        nullable=False,
        default="admin"
    )

    slabs = db.relationship(
        "TariffSlab",
        backref="tariff_plan",
        cascade="all, delete-orphan"
    )


class TariffSlab(db.Model):
    __tablename__ = "tariff_slabs"

    id = db.Column(db.Integer, primary_key=True)
    tariff_plan_id = db.Column(
        db.Integer,
        db.ForeignKey("tariff_plans.id"),
        nullable=False
    )
    min_units = db.Column(db.Numeric(10, 2), nullable=False)
    max_units = db.Column(db.Numeric(10, 2), nullable=True)
    rate_per_unit = db.Column(db.Numeric(10, 2), nullable=False)
