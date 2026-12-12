from extensions import db

class Bill(db.Model):
    __tablename__ = "bills"

    id = db.Column(db.Integer, primary_key=True)
    meter_id = db.Column(db.Integer, db.ForeignKey("meters.id"), nullable=False)
    billing_month = db.Column(db.Integer, nullable=False)
    billing_year = db.Column(db.Integer, nullable=False)
    consumed_units = db.Column(db.Numeric(12, 3), nullable=False)
    estimated_amount = db.Column(db.Numeric(12, 2), nullable=False)
    status = db.Column(db.String(30), default="estimated")