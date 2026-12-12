from extensions import db

class Appliance(db.Model):
    __tablename__ = "appliances"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    appliance_name = db.Column(db.String(100), nullable=False)
    category = db.Column(db.String(50))
    wattage = db.Column(db.Numeric(10, 2), nullable=False)
    quantity = db.Column(db.Integer, default=1, nullable=False)

    usages = db.relationship("ApplianceUsage", backref="appliance", cascade="all, delete-orphan")