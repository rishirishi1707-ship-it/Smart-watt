
from datetime import date
from decimal import Decimal, InvalidOperation

from flask import Blueprint, request, jsonify
from sqlalchemy import asc, desc
from werkzeug.security import generate_password_hash

from extensions import db
from app.models import User, Meter, MeterReading

meter_bp = Blueprint("meter_api", __name__)


# 1. Create a user (temporary registration endpoint for development)
@meter_bp.route("/api/users", methods=["POST"])
def create_user():
    data = request.get_json(silent=True) or {}

    full_name = data.get("full_name", "").strip()
    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    if not full_name or not email or not password:
        return jsonify({
            "error": "Name, email and password are required"
        }), 400

    if len(password) < 8:
        return jsonify({
            "error": "Password must contain at least 8 characters"
        }), 400

    if User.query.filter_by(email=email).first():
        return jsonify({
            "error": "Email already registered"
        }), 409

    user = User(
        full_name=full_name,
        email=email,
        password_hash=generate_password_hash(password)
    )

    try:
        db.session.add(user)
        db.session.commit()

        return jsonify({
            "message": "User created successfully",
            "user_id": user.id
        }), 201

    except Exception:
        db.session.rollback()

        return jsonify({
            "error": "Could not create user"
        }), 500


# 2. Add a meter for a user
# Meter number is optional.
@meter_bp.route("/api/meters", methods=["POST"])
def create_meter():
    data = request.get_json(silent=True) or {}

    user_id = data.get("user_id")
    meter_number = (data.get("meter_number") or "").strip() or None
    meter_name = (data.get("meter_name") or "").strip()

    if not user_id or not meter_name:
        return jsonify({
            "error": "user_id and meter_name are required"
        }), 400

    user = db.session.get(User, user_id)

    if not user:
        return jsonify({
            "error": "User not found"
        }), 404

    # Check duplicate meter numbers only when provided.
    if meter_number:
        existing_meter = Meter.query.filter_by(
            meter_number=meter_number
        ).first()

        if existing_meter:
            return jsonify({
                "error": "Meter number already exists"
            }), 409

    meter = Meter(
        user_id=user_id,
        meter_number=meter_number,
        meter_name=meter_name
    )

    try:
        db.session.add(meter)
        db.session.commit()

        return jsonify({
            "message": "Meter created successfully",
            "meter_id": meter.id,
            "meter_name": meter.meter_name,
            "meter_number": meter.meter_number
        }), 201

    except Exception:
        db.session.rollback()

        return jsonify({
            "error": "Could not create meter"
        }), 500


# 3. Add a meter reading (supports historical readings)
@meter_bp.route("/api/meters/<int:meter_id>/readings", methods=["POST"])
def add_reading(meter_id):
    data = request.get_json(silent=True) or {}

    meter = db.session.get(Meter, meter_id)

    if not meter:
        return jsonify({
            "error": "Meter not found"
        }), 404

    # Validate reading value
    try:
        reading_value = Decimal(str(data.get("reading_value")))

        if not reading_value.is_finite() or reading_value < 0:
            raise InvalidOperation

    except (InvalidOperation, TypeError, ValueError):
        return jsonify({
            "error": "Enter a valid non-negative reading_value"
        }), 400

    # Validate reading date
    try:
        reading_date = date.fromisoformat(
            data.get("reading_date", "")
        )

    except (ValueError, TypeError):
        return jsonify({
            "error": "reading_date must use YYYY-MM-DD format"
        }), 400

    # Prevent duplicate readings on the same date
    existing_reading = MeterReading.query.filter_by(
        meter_id=meter_id,
        reading_date=reading_date
    ).first()

    if existing_reading:
        return jsonify({
            "error": "A meter reading already exists for this date."
        }), 409

    # Find the immediately previous chronological reading
    previous = (
        MeterReading.query
        .filter(
            MeterReading.meter_id == meter_id,
            MeterReading.reading_date < reading_date
        )
        .order_by(
            desc(MeterReading.reading_date),
            desc(MeterReading.id)
        )
        .first()
    )

    # Find the immediately next chronological reading
    following = (
        MeterReading.query
        .filter(
            MeterReading.meter_id == meter_id,
            MeterReading.reading_date > reading_date
        )
        .order_by(
            asc(MeterReading.reading_date),
            asc(MeterReading.id)
        )
        .first()
    )

    # New reading cannot be lower than the previous reading
    if previous and reading_value < previous.reading_value:
        return jsonify({
            "error": (
                "The new reading cannot be lower than the "
                "previous chronological meter reading."
            )
        }), 400

    # New reading cannot be higher than the following reading
    if following and reading_value > following.reading_value:
        return jsonify({
            "error": (
                "The new reading cannot be higher than the "
                "next chronological meter reading."
            )
        }), 400

    # Calculate consumption from the previous chronological reading
    previous_value = previous.reading_value if previous else None

    consumed_units = (
        reading_value - previous_value
        if previous_value is not None
        else None
    )

    reading = MeterReading(
        meter_id=meter_id,
        reading_value=reading_value,
        reading_date=reading_date
    )

    try:
        db.session.add(reading)
        db.session.commit()

        return jsonify({
            "message": "Meter reading added successfully",
            "reading_id": reading.id,
            "current_reading": float(reading_value),
            "previous_reading": (
                float(previous_value)
                if previous_value is not None
                else None
            ),
            "consumed_units": (
                float(consumed_units)
                if consumed_units is not None
                else None
            ),
            "reading_date": reading_date.isoformat(),
            "unit": "kWh"
        }), 201

    except Exception:
        db.session.rollback()

        return jsonify({
            "error": "Could not save meter reading"
        }), 500


# 4. View all readings for a meter in chronological order
@meter_bp.route("/api/meters/<int:meter_id>/readings", methods=["GET"])
def get_readings(meter_id):
    meter = db.session.get(Meter, meter_id)

    if not meter:
        return jsonify({
            "error": "Meter not found"
        }), 404

    readings = (
        MeterReading.query
        .filter_by(meter_id=meter_id)
        .order_by(
            asc(MeterReading.reading_date),
            asc(MeterReading.id)
        )
        .all()
    )

    result = []

    for index, reading in enumerate(readings):
        previous = readings[index - 1] if index > 0 else None

        result.append({
            "id": reading.id,
            "reading_value": float(reading.reading_value),
            "reading_date": reading.reading_date.isoformat(),
            "consumed_units": (
                float(reading.reading_value - previous.reading_value)
                if previous
                else None
            )
        })

    return jsonify({
        "meter_id": meter_id,
        "total_readings": len(result),
        "readings": result
    }), 200


# 5. Get all meters for a user
@meter_bp.route("/api/meters", methods=["GET"])
def get_meters():
    user_id = request.args.get("user_id", type=int)

    if not user_id:
        return jsonify({
            "error": "user_id is required"
        }), 400

    user = db.session.get(User, user_id)

    if not user:
        return jsonify({
            "error": "User not found"
        }), 404

    meters = (
        Meter.query
        .filter_by(user_id=user_id)
        .order_by(Meter.id.asc())
        .all()
    )

    return jsonify({
        "status": "success",
        "total_meters": len(meters),
        "meters": [
            {
                "id": meter.id,
                "meter_number": meter.meter_number,
                "meter_name": meter.meter_name
            }
            for meter in meters
        ]
    }), 200
