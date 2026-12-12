from extensions import db

class ApplianceUsage(db.Model):
    __tablename__ = "appliance_usage"

    id = db.Column(db.Integer, primary_key=True)
    appliance_id = db.Column(db.Integer, db.ForeignKey("appliances.id"), nullable=False)
    usage_date = db.Column(db.Date, nullable=False)
    hours_used = db.Column(db.Numeric(5, 2), nullable=False)

    estimated_units = db.Column(db.Numeric(10, 3), nullable=False)