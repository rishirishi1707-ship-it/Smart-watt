
from app.extensions import db


class Meter(db.Model):
    __tablename__ = "meters"

    id = db.Column(db.Integer, primary_key=True)

    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=False
    )

    # Optional meter number. Users can add it later.
    meter_number = db.Column(
        db.String(50),
        nullable=True
    )

    meter_name = db.Column(
        db.String(100),
        nullable=False
    )

    tariff_plan_id = db.Column(
        db.Integer,
        db.ForeignKey("tariff_plans.id"),
        nullable=True
    )

    readings = db.relationship(
        "MeterReading",
        backref="meter",
        cascade="all, delete-orphan"
    )
