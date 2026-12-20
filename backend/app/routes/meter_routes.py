
from datetime import date
from decimal import Decimal, InvalidOperation

from flask import Blueprint, request, jsonify, g
from sqlalchemy import asc, desc
from sqlalchemy.exc import IntegrityError
from werkzeug.security import generate_password_hash

from extensions import db
from app.models import User, Meter, MeterReading
from app.models.tariff_plan import TariffPlan
from app.utils.auth import create_access_token, token_required


meter_bp = Blueprint("meter_api", __name__)


# --------------------------------------------------
# HELPER: VALIDATE TARIFF PLAN
# --------------------------------------------------

def get_active_tariff(tariff_plan_id):

    if isinstance(tariff_plan_id, bool):
        return None

    try:
        tariff_plan_id = int(tariff_plan_id)
    except (ValueError, TypeError):
        return None

    if tariff_plan_id <= 0:
        return None

    return TariffPlan.query.filter_by(
        id=tariff_plan_id,
        is_active=True
    ).first()


# --------------------------------------------------
# 1. CREATE USER (LEGACY REGISTRATION COMPATIBILITY)
# --------------------------------------------------

@meter_bp.route("/api/users", methods=["POST"])
def create_user():

    data = request.get_json(silent=True) or {}

    full_name = data.get("full_name")
    email = data.get("email")
    password = data.get("password")

    if not all(isinstance(value, str) for value in (
        full_name, email, password
    )):
        return jsonify({
            "error": "Name, email and password are required"
        }), 400

    full_name = full_name.strip()
    email = email.strip().lower()

    if not full_name or not email or not password:
        return jsonify({
            "error": "Name, email and password are required"
        }), 400

    if len(full_name) > 100 or len(email) > 120 or "@" not in email:
        return jsonify({
            "error": "Enter valid name and email details"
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

        token = create_access_token(user)

        return jsonify({
            "message": "User created successfully",
            "token": token,
            "user": {
                "id": user.id,
                "full_name": user.full_name,
                "email": user.email
            },
            "user_id": user.id
        }), 201

    except IntegrityError:
        db.session.rollback()

        return jsonify({
            "error": "Email already registered"
        }), 409

    except Exception:
        db.session.rollback()

        return jsonify({
            "error": "Could not create user"
        }), 500


# --------------------------------------------------
# 2. CREATE METER FOR LOGGED-IN USER
# TARIFF PLAN IS OPTIONAL
# --------------------------------------------------

@meter_bp.route("/api/meters", methods=["POST"])
@token_required
def create_meter():

    data = request.get_json(silent=True) or {}

    meter_number = (
        data.get("meter_number") or ""
    ).strip() or None

    meter_name = data.get("meter_name")

    if not isinstance(meter_name, str) or not meter_name.strip():
        return jsonify({
            "error": "meter_name is required"
        }), 400

    meter_name = meter_name.strip()

    if len(meter_name) > 100:
        return jsonify({
            "error": "Meter name must not exceed 100 characters"
        }), 400

    if meter_number and len(meter_number) > 50:
        return jsonify({
            "error": "Meter number must not exceed 50 characters"
        }), 400

    # Check duplicate meter numbers when provided.
    if meter_number:
        existing_meter = Meter.query.filter_by(
            meter_number=meter_number
        ).first()

        if existing_meter:
            return jsonify({
                "error": "Meter number already exists"
            }), 409

    # Validate optional tariff selection.
    tariff_plan_id = data.get("tariff_plan_id")
    tariff = None

    if tariff_plan_id is not None:

        tariff = get_active_tariff(tariff_plan_id)

        if not tariff:
            return jsonify({
                "error": "Selected tariff plan does not exist or is inactive"
            }), 400

    # Never trust a user_id supplied by the frontend.
    meter = Meter(
        user_id=g.current_user.id,
        meter_number=meter_number,
        meter_name=meter_name,
        tariff_plan_id=tariff.id if tariff else None
    )

    try:
        db.session.add(meter)
        db.session.commit()

        return jsonify({
            "message": "Meter created successfully",
            "meter_id": meter.id,
            "meter_name": meter.meter_name,
            "meter_number": meter.meter_number,
            "tariff_plan_id": meter.tariff_plan_id,
            "tariff_plan_name": (
                tariff.plan_name if tariff else None
            )
        }), 201

    except IntegrityError:
        db.session.rollback()

        return jsonify({
            "error": "Meter number already exists"
        }), 409

    except Exception:
        db.session.rollback()

        return jsonify({
            "error": "Could not create meter"
        }), 500


# --------------------------------------------------
# 3. ASSIGN / CHANGE / REMOVE METER TARIFF
# AUTHENTICATION AND OWNERSHIP REQUIRED
# --------------------------------------------------

@meter_bp.route(
    "/api/meters/<int:meter_id>/tariff",
    methods=["PUT"]
)
@token_required
def update_meter_tariff(meter_id):

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "A valid JSON object is required"
        }), 400

    if "tariff_plan_id" not in data:
        return jsonify({
            "error": "tariff_plan_id is required"
        }), 400

    # Verify meter ownership.
    meter = Meter.query.filter_by(
        id=meter_id,
        user_id=g.current_user.id
    ).first()

    if not meter:
        return jsonify({
            "error": "Meter not found"
        }), 404

    tariff_plan_id = data.get("tariff_plan_id")

    # Null explicitly removes the current tariff.
    if tariff_plan_id is None:

        meter.tariff_plan_id = None

        try:
            db.session.commit()

            return jsonify({
                "status": "success",
                "message": "Tariff plan removed from meter",
                "meter_id": meter.id,
                "tariff_plan_id": None,
                "tariff_plan_name": None
            }), 200

        except Exception:
            db.session.rollback()

            return jsonify({
                "error": "Could not remove tariff plan"
            }), 500

    tariff = get_active_tariff(tariff_plan_id)

    if not tariff:
        return jsonify({
            "error": "Selected tariff plan does not exist or is inactive"
        }), 400

    meter.tariff_plan_id = tariff.id

    try:
        db.session.commit()

        return jsonify({
            "status": "success",
            "message": "Tariff plan assigned successfully",
            "meter_id": meter.id,
            "tariff_plan_id": tariff.id,
            "tariff_plan_name": tariff.plan_name
        }), 200

    except Exception:
        db.session.rollback()

        return jsonify({
            "error": "Could not assign tariff plan"
        }), 500


# --------------------------------------------------
# 4. ADD METER READING
# SUPPORTS HISTORICAL READINGS
# --------------------------------------------------

@meter_bp.route(
    "/api/meters/<int:meter_id>/readings",
    methods=["POST"]
)
@token_required
def add_reading(meter_id):

    data = request.get_json(silent=True) or {}

    # Verify meter ownership.
    meter = Meter.query.filter_by(
        id=meter_id,
        user_id=g.current_user.id
    ).first()

    if not meter:
        return jsonify({
            "error": "Meter not found"
        }), 404

    # Validate reading value.
    try:
        reading_value = Decimal(str(data.get("reading_value")))

        if not reading_value.is_finite() or reading_value < 0:
            raise InvalidOperation

    except (InvalidOperation, TypeError, ValueError):
        return jsonify({
            "error": "Enter a valid non-negative reading_value"
        }), 400

    # Validate reading date.
    try:
        reading_date = date.fromisoformat(
            data.get("reading_date", "")
        )

    except (ValueError, TypeError):
        return jsonify({
            "error": "reading_date must use YYYY-MM-DD format"
        }), 400

    # Prevent duplicate readings on the same date.
    existing_reading = MeterReading.query.filter_by(
        meter_id=meter_id,
        reading_date=reading_date
    ).first()

    if existing_reading:
        return jsonify({
            "error": "A meter reading already exists for this date."
        }), 409

    # Find immediately previous chronological reading.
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

    # Find immediately next chronological reading.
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

    if previous and reading_value < previous.reading_value:
        return jsonify({
            "error": (
                "The new reading cannot be lower than the "
                "previous chronological meter reading."
            )
        }), 400

    if following and reading_value > following.reading_value:
        return jsonify({
            "error": (
                "The new reading cannot be higher than the "
                "next chronological meter reading."
            )
        }), 400

    previous_value = (
        previous.reading_value if previous else None
    )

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


# --------------------------------------------------
# 5. GET METER READINGS
# CHRONOLOGICAL ORDER
# --------------------------------------------------

@meter_bp.route(
    "/api/meters/<int:meter_id>/readings",
    methods=["GET"]
)
@token_required
def get_readings(meter_id):

    meter = Meter.query.filter_by(
        id=meter_id,
        user_id=g.current_user.id
    ).first()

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
                float(
                    reading.reading_value -
                    previous.reading_value
                )
                if previous
                else None
            )
        })

    return jsonify({
        "meter_id": meter_id,
        "total_readings": len(result),
        "readings": result
    }), 200


# --------------------------------------------------
# 6. GET METERS FOR LOGGED-IN USER
# INCLUDES ASSIGNED TARIFF INFORMATION
# --------------------------------------------------

@meter_bp.route("/api/meters", methods=["GET"])
@token_required
def get_meters():

    meters = (
        Meter.query
        .filter_by(user_id=g.current_user.id)
        .order_by(Meter.id.asc())
        .all()
    )

    result = []

    for meter in meters:

        tariff = (
            db.session.get(
                TariffPlan,
                meter.tariff_plan_id
            )
            if meter.tariff_plan_id
            else None
        )

        result.append({
            "id": meter.id,
            "meter_number": meter.meter_number,
            "meter_name": meter.meter_name,
            "tariff_plan_id": meter.tariff_plan_id,
            "tariff_plan_name": (
                tariff.plan_name if tariff else None
            ),
            "tariff_currency": (
                tariff.currency if tariff else None
            )
        })

    return jsonify({
        "status": "success",
        "total_meters": len(result),
        "meters": result
    }), 200
