from datetime import datetime, timezone
from extensions import db

class Meter(db.Model):
    __tablename__ = "meters"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    tariff_plan_id = db.Column(db.Integer, db.ForeignKey("tariff_plans.id"), nullable=True)
    meter_number = db.Column(db.String(50), unique=True, nullable=False)
    meter_name = db.Column(db.String(100), nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    readings = db.relationship("MeterReading", backref="meter", cascade="all, delete-orphan")