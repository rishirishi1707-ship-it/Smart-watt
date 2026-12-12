from datetime import date
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP

from flask import Blueprint, request, jsonify

from extensions import db
from app.models import User, Appliance, ApplianceUsage

appliance_bp = Blueprint("appliance_api", __name__)


# Helper: convert a value into a positive decimal
def get_positive_decimal(value):
    try:
        number = Decimal(str(value))

        if not number.is_finite() or number <= 0:
            return None

        return number
    except (InvalidOperation, TypeError, ValueError):
        return None


# 1. Add a new appliance
@appliance_bp.route("/api/appliances", methods=["POST"])
def create_appliance():
    data = request.get_json(silent=True) or {}

    user_id = data.get("user_id")
    appliance_name = data.get("appliance_name", "").strip()
    category = data.get("category", "").strip()

    if not user_id or not appliance_name:
        return jsonify({
            "error": "user_id and appliance_name are required"
        }), 400

    user = db.session.get(User, user_id)

    if not user:
        return jsonify({"error": "User not found"}), 404

    wattage = get_positive_decimal(data.get("wattage"))

    if wattage is None:
        return jsonify({
            "error": "Enter a valid wattage greater than zero"
        }), 400

    try:
        quantity = int(data.get("quantity", 1))

        if quantity < 1:
            raise ValueError
    except (TypeError, ValueError):
        return jsonify({
            "error": "Quantity must be a positive whole number"
        }), 400

    appliance = Appliance(
        user_id=user_id,
        appliance_name=appliance_name,
        category=category or None,
        wattage=wattage,
        quantity=quantity
    )

    try:
        db.session.add(appliance)
        db.session.commit()

        return jsonify({
            "message": "Appliance added successfully",
            "appliance": {
                "id": appliance.id,
                "name": appliance.appliance_name,
                "category": appliance.category,
                "wattage": float(appliance.wattage),
                "quantity": appliance.quantity
            }
        }), 201

    except Exception:
        db.session.rollback()
        return jsonify({"error": "Could not add appliance"}), 500


# 2. View all appliances for a user
@appliance_bp.route("/api/appliances", methods=["GET"])
def get_appliances():
    user_id = request.args.get("user_id", type=int)

    if not user_id:
        return jsonify({"error": "user_id is required"}), 400

    user = db.session.get(User, user_id)

    if not user:
        return jsonify({"error": "User not found"}), 404

    appliances = Appliance.query.filter_by(user_id=user_id).all()

    result = []

    for appliance in appliances:
        result.append({
            "id": appliance.id,
            "appliance_name": appliance.appliance_name,
            "category": appliance.category,
            "wattage": float(appliance.wattage),
            "quantity": appliance.quantity
        })

    return jsonify({
        "total_appliances": len(result),
        "appliances": result
    }), 200


# 3. Update appliance details
@appliance_bp.route("/api/appliances/<int:appliance_id>", methods=["PUT"])
def update_appliance(appliance_id):
    appliance = db.session.get(Appliance, appliance_id)

    if not appliance:
        return jsonify({"error": "Appliance not found"}), 404

    data = request.get_json(silent=True) or {}

    if "appliance_name" in data:
        name = data["appliance_name"]

        if not isinstance(name, str) or not name.strip():
            return jsonify({"error": "Appliance name cannot be empty"}), 400

        appliance.appliance_name = name.strip()

    if "category" in data:
        category = data["category"]

        if category is not None and not isinstance(category, str):
            return jsonify({"error": "Category must be text"}), 400

        appliance.category = category.strip() if category else None

    if "wattage" in data:
        wattage = get_positive_decimal(data["wattage"])

        if wattage is None:
            return jsonify({"error": "Invalid wattage"}), 400

        appliance.wattage = wattage

    if "quantity" in data:
        try:
            quantity = int(data["quantity"])

            if quantity < 1:
                raise ValueError
        except (TypeError, ValueError):
            return jsonify({"error": "Invalid quantity"}), 400

        appliance.quantity = quantity

    try:
        db.session.commit()

        return jsonify({
            "message": "Appliance updated successfully",
            "appliance_id": appliance.id
        }), 200

    except Exception:
        db.session.rollback()
        return jsonify({"error": "Could not update appliance"}), 500


# 4. Delete an appliance
@appliance_bp.route("/api/appliances/<int:appliance_id>", methods=["DELETE"])
def delete_appliance(appliance_id):
    appliance = db.session.get(Appliance, appliance_id)

    if not appliance:
        return jsonify({"error": "Appliance not found"}), 404

    try:
        db.session.delete(appliance)
        db.session.commit()

        return jsonify({
            "message": "Appliance deleted successfully"
        }), 200

    except Exception:
        db.session.rollback()
        return jsonify({"error": "Could not delete appliance"}), 500


# 5. Record daily appliance usage
@appliance_bp.route(
    "/api/appliances/<int:appliance_id>/usage",
    methods=["POST"]
)
def add_appliance_usage(appliance_id):
    appliance = db.session.get(Appliance, appliance_id)

    if not appliance:
        return jsonify({"error": "Appliance not found"}), 404

    data = request.get_json(silent=True) or {}

    try:
        usage_date = date.fromisoformat(data.get("usage_date", ""))
    except (ValueError, TypeError):
        return jsonify({
            "error": "usage_date must use YYYY-MM-DD format"
        }), 400

    hours_used = get_positive_decimal(data.get("hours_used"))

    if hours_used is None or hours_used > Decimal("24"):
        return jsonify({
            "error": "hours_used must be greater than 0 and at most 24"
        }), 400

    estimated_units = (
        Decimal(appliance.wattage)
        * hours_used
        * Decimal(appliance.quantity)
        / Decimal("1000")
    ).quantize(Decimal("0.001"), rounding=ROUND_HALF_UP)

    usage = ApplianceUsage(
        appliance_id=appliance.id,
        usage_date=usage_date,
        hours_used=hours_used,
        estimated_units=estimated_units
    )

    try:
        db.session.add(usage)
        db.session.commit()

        return jsonify({
            "message": "Appliance usage recorded successfully",
            "appliance_name": appliance.appliance_name,
            "hours_used": float(hours_used),
            "estimated_units": float(estimated_units),
            "unit": "kWh"
        }), 201

    except Exception:
        db.session.rollback()
        return jsonify({"error": "Could not save appliance usage"}), 500


# 6. View appliance usage history
@appliance_bp.route(
    "/api/appliances/<int:appliance_id>/usage",
    methods=["GET"]
)
def get_appliance_usage(appliance_id):
    appliance = db.session.get(Appliance, appliance_id)

    if not appliance:
        return jsonify({"error": "Appliance not found"}), 404

    usages = (
        ApplianceUsage.query
        .filter_by(appliance_id=appliance_id)
        .order_by(ApplianceUsage.usage_date.asc())
        .all()
    )

    result = []

    for usage in usages:
        result.append({
            "id": usage.id,
            "usage_date": usage.usage_date.isoformat(),
            "hours_used": float(usage.hours_used),
            "estimated_units": float(usage.estimated_units)
        })

    return jsonify({
        "appliance_name": appliance.appliance_name,
        "total_records": len(result),
        "usage_history": result
    }), 200