
from flask import Blueprint, request, jsonify, g
from decimal import Decimal, InvalidOperation

from extensions import db
from app.models.tariff_plan import TariffPlan, TariffSlab
from app.models import Meter, Bill
from app.utils.auth import token_required


tariff_bp = Blueprint("tariff", __name__)


# --------------------------------------------------
# HELPER: PARSE DECIMAL
# --------------------------------------------------

def parse_decimal(value):
    """Convert a value into a valid finite Decimal."""

    if isinstance(value, bool) or value is None:
        raise ValueError("Invalid numeric value")

    number = Decimal(str(value))

    if not number.is_finite():
        raise ValueError("Numeric values must be finite")

    return number


# --------------------------------------------------
# HELPER: CHECK ADMINISTRATOR
# --------------------------------------------------

def is_admin():
    return g.current_user.role == "admin"


# --------------------------------------------------
# HELPER: VALIDATE PLAN DETAILS
# --------------------------------------------------

def validate_plan_details(data, include_plan_type=False):

    plan_name = data.get("plan_name")
    region = data.get("region")
    currency = data.get("currency", "INR")

    if not isinstance(plan_name, str) or not plan_name.strip():
        raise ValueError("Plan name is required")

    plan_name = plan_name.strip()

    if len(plan_name) > 100:
        raise ValueError("Plan name cannot exceed 100 characters")

    if region is not None:

        if not isinstance(region, str):
            raise ValueError("Region must be text")

        region = region.strip() or None

        if region and len(region) > 100:
            raise ValueError("Region cannot exceed 100 characters")

    if not isinstance(currency, str):
        raise ValueError("Currency must be a 3-letter code")

    currency = currency.strip().upper()

    if len(currency) != 3 or not currency.isalpha():
        raise ValueError("Currency must be a valid 3-letter code")

    plan_type = "admin"

    if include_plan_type:

        plan_type = data.get("plan_type", "admin")

        if not isinstance(plan_type, str):
            raise ValueError("Invalid tariff plan type")

        plan_type = plan_type.strip().lower()

        if plan_type not in ("admin", "demo"):
            raise ValueError("Plan type must be admin or demo")

    return plan_name, region, currency, plan_type


# --------------------------------------------------
# HELPER: VALIDATE TARIFF SLABS
# --------------------------------------------------

def validate_slabs(slabs):

    if not isinstance(slabs, list) or not slabs:
        raise ValueError("At least one tariff slab is required")

    validated_slabs = []

    for slab in slabs:

        if not isinstance(slab, dict):
            raise ValueError("Each tariff slab must be an object")

        if (
            "min_units" not in slab
            or "rate_per_unit" not in slab
        ):
            raise ValueError(
                "Each slab requires min_units and rate_per_unit"
            )

        minimum = parse_decimal(slab["min_units"])

        maximum = (
            parse_decimal(slab["max_units"])
            if slab.get("max_units") is not None
            else None
        )

        rate = parse_decimal(slab["rate_per_unit"])

        if minimum < 0 or rate < 0:
            raise ValueError("Units and rates cannot be negative")

        if maximum is not None and maximum <= minimum:
            raise ValueError(
                "Maximum units must exceed minimum units"
            )

        for value in (minimum, rate):

            if (
                value > Decimal("99999999.99")
                or value.as_tuple().exponent < -2
            ):
                raise ValueError(
                    "Slab values must fit the database's "
                    "2-decimal precision"
                )

        if maximum is not None:

            if (
                maximum > Decimal("99999999.99")
                or maximum.as_tuple().exponent < -2
            ):
                raise ValueError(
                    "Slab values must fit the database's "
                    "2-decimal precision"
                )

        validated_slabs.append(
            (minimum, maximum, rate)
        )

    # Sort slabs by starting units.
    validated_slabs.sort(key=lambda item: item[0])

    if validated_slabs[0][0] != 0:
        raise ValueError("The first slab must start at 0 units")

    # Validate continuity.
    for index in range(len(validated_slabs)):

        minimum, maximum, rate = validated_slabs[index]

        is_last = index == len(validated_slabs) - 1

        if not is_last and maximum is None:
            raise ValueError(
                "Only the final slab can have no maximum"
            )

        if index > 0:

            previous_maximum = validated_slabs[index - 1][1]

            if (
                previous_maximum is None
                or minimum != previous_maximum
            ):
                raise ValueError(
                    "Tariff slabs must be continuous "
                    "without gaps or overlaps"
                )

    if validated_slabs[-1][1] is not None:
        raise ValueError(
            "The final slab must have no maximum"
        )

    return validated_slabs


# --------------------------------------------------
# HELPER: ADD SLABS TO A PLAN
# --------------------------------------------------

def add_slabs_to_plan(plan, validated_slabs):

    for minimum, maximum, rate in validated_slabs:

        slab = TariffSlab(
            tariff_plan_id=plan.id,
            min_units=minimum,
            max_units=maximum,
            rate_per_unit=rate
        )

        db.session.add(slab)


# --------------------------------------------------
# HELPER: GET ADMIN TARIFF PLAN
# --------------------------------------------------

def get_admin_tariff_plan(tariff_id):

    plan = db.session.get(TariffPlan, tariff_id)

    if not plan:
        return None, (
            jsonify({"error": "Tariff plan not found"}),
            404
        )

    if plan.plan_type != "admin":
        return None, (
            jsonify({
                "error": "Demo tariff plans cannot be modified"
            }),
            403
        )

    return plan, None


# --------------------------------------------------
# 1. CREATE A TARIFF PLAN
# ADMINISTRATOR ONLY
# --------------------------------------------------

@tariff_bp.route("/api/tariffs", methods=["POST"])
@token_required
def create_tariff():

    if not is_admin():
        return jsonify({
            "error": "Administrator access required"
        }), 403

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "A valid JSON object is required"
        }), 400

    try:

        plan_name, region, currency, plan_type = (
            validate_plan_details(
                data,
                include_plan_type=True
            )
        )

        validated_slabs = validate_slabs(
            data.get("slabs")
        )

        # Keep only one active demo plan.
        # Multiple active admin plans are allowed.
        if plan_type == "demo":

            existing_plan = (
                TariffPlan.query
                .filter_by(
                    plan_type="demo",
                    is_active=True
                )
                .first()
            )

            if existing_plan:
                return jsonify({
                    "error": (
                        "An active demo tariff plan "
                        "already exists."
                    ),
                    "existing_tariff_id": existing_plan.id
                }), 409

        plan = TariffPlan(
            plan_name=plan_name,
            region=region,
            currency=currency,
            plan_type=plan_type,
            is_active=True
        )

        db.session.add(plan)
        db.session.flush()

        add_slabs_to_plan(plan, validated_slabs)

        db.session.commit()

        return jsonify({
            "status": "success",
            "message": "Tariff plan created successfully",
            "tariff_id": plan.id,
            "plan_name": plan.plan_name,
            "plan_type": plan.plan_type,
            "currency": plan.currency
        }), 201

    except (ValueError, InvalidOperation, TypeError):

        db.session.rollback()

        return jsonify({
            "error": "Invalid tariff plan or slab values"
        }), 400

    except Exception:

        db.session.rollback()

        tariff_bp.logger.exception(
            "Failed to create tariff plan"
        )

        return jsonify({
            "error": "Failed to create tariff plan"
        }), 500


# --------------------------------------------------
# 2. GET ALL TARIFF PLANS
# PUBLIC ENDPOINT
# --------------------------------------------------

@tariff_bp.route("/api/tariffs", methods=["GET"])
def get_tariffs():

    plans = (
        TariffPlan.query
        .order_by(TariffPlan.id.desc())
        .all()
    )

    return jsonify({
        "status": "success",

        "tariffs": [

            {
                "id": plan.id,
                "plan_name": plan.plan_name,
                "region": plan.region,
                "currency": plan.currency,
                "plan_type": plan.plan_type,
                "is_active": plan.is_active,

                "slabs": [

                    {
                        "min_units": float(slab.min_units),

                        "max_units": (
                            float(slab.max_units)
                            if slab.max_units is not None
                            else None
                        ),

                        "rate_per_unit": float(
                            slab.rate_per_unit
                        )
                    }

                    for slab in sorted(
                        plan.slabs,
                        key=lambda item: item.min_units
                    )
                ]
            }

            for plan in plans
        ]

    }), 200


# --------------------------------------------------
# 3. EDIT AN ADMIN TARIFF PLAN
# ADMINISTRATOR ONLY
# --------------------------------------------------

@tariff_bp.route(
    "/api/tariffs/<int:tariff_id>",
    methods=["PUT"]
)
@token_required
def update_tariff(tariff_id):

    if not is_admin():
        return jsonify({
            "error": "Administrator access required"
        }), 403

    plan, error_response = get_admin_tariff_plan(tariff_id)

    if error_response:
        return error_response

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "A valid JSON object is required"
        }), 400

    try:

        plan_name, region, currency, _ = (
            validate_plan_details(data)
        )

        validated_slabs = validate_slabs(
            data.get("slabs")
        )

        # Update plan details.
        plan.plan_name = plan_name
        plan.region = region
        plan.currency = currency

        # Replace old slabs.
        # Existing bill snapshots remain unchanged.
        plan.slabs.clear()

        db.session.flush()

        add_slabs_to_plan(plan, validated_slabs)

        db.session.commit()

        return jsonify({
            "status": "success",
            "message": "Tariff plan updated successfully",
            "tariff_id": plan.id,
            "plan_name": plan.plan_name,
            "currency": plan.currency
        }), 200

    except (ValueError, InvalidOperation, TypeError):

        db.session.rollback()

        return jsonify({
            "error": "Invalid tariff plan or slab values"
        }), 400

    except Exception:

        db.session.rollback()

        tariff_bp.logger.exception(
            "Failed to update tariff plan"
        )

        return jsonify({
            "error": "Failed to update tariff plan"
        }), 500


# --------------------------------------------------
# 4. DELETE AN UNUSED ADMIN TARIFF PLAN
# ADMINISTRATOR ONLY
# --------------------------------------------------

@tariff_bp.route(
    "/api/tariffs/<int:tariff_id>",
    methods=["DELETE"]
)
@token_required
def delete_tariff(tariff_id):

    if not is_admin():
        return jsonify({
            "error": "Administrator access required"
        }), 403

    plan, error_response = get_admin_tariff_plan(tariff_id)

    if error_response:
        return error_response

    try:

        # Check whether a meter uses this tariff.
        assigned_meter = (
            Meter.query
            .filter_by(tariff_plan_id=tariff_id)
            .first()
        )

        # Check whether a historical bill references it.
        historical_bill = (
            Bill.query
            .filter_by(tariff_plan_id=tariff_id)
            .first()
        )

        if assigned_meter or historical_bill:

            return jsonify({
                "error": (
                    "This tariff plan is already referenced "
                    "by a meter or historical bill. "
                    "Deactivate it instead of deleting it."
                ),
                "can_deactivate": True
            }), 409

        db.session.delete(plan)
        db.session.commit()

        return jsonify({
            "status": "success",
            "message": "Tariff plan deleted successfully",
            "tariff_id": tariff_id
        }), 200

    except Exception:

        db.session.rollback()

        tariff_bp.logger.exception(
            "Failed to delete tariff plan"
        )

        return jsonify({
            "error": "Failed to delete tariff plan"
        }), 500


# --------------------------------------------------
# 5. DEACTIVATE AN ADMIN TARIFF PLAN
# ADMINISTRATOR ONLY
# --------------------------------------------------

@tariff_bp.route(
    "/api/tariffs/<int:tariff_id>/deactivate",
    methods=["PATCH"]
)
@token_required
def deactivate_tariff(tariff_id):

    if not is_admin():
        return jsonify({
            "error": "Administrator access required"
        }), 403

    plan, error_response = get_admin_tariff_plan(tariff_id)

    if error_response:
        return error_response

    try:

        plan.is_active = False

        db.session.commit()

        return jsonify({
            "status": "success",
            "message": "Tariff plan deactivated successfully",
            "tariff_id": plan.id,
            "is_active": plan.is_active
        }), 200

    except Exception:

        db.session.rollback()

        tariff_bp.logger.exception(
            "Failed to deactivate tariff plan"
        )

        return jsonify({
            "error": "Failed to deactivate tariff plan"
        }), 500


# --------------------------------------------------
# 6. TEMPORARY: CHECK TARIFF PLAN REFERENCES
# ADMINISTRATOR ONLY - READ ONLY
# --------------------------------------------------

@tariff_bp.route(
    "/api/tariffs/<int:tariff_id>/reference-check",
    methods=["GET"]
)
@token_required
def check_tariff_references(tariff_id):

    if not is_admin():
        return jsonify({
            "error": "Administrator access required"
        }), 403

    plan = db.session.get(TariffPlan, tariff_id)

    if not plan:
        return jsonify({
            "error": "Tariff plan not found"
        }), 404

    meter_ids = [
        meter_id
        for (meter_id,) in (
            db.session.query(Meter.id)
            .filter(Meter.tariff_plan_id == tariff_id)
            .all()
        )
    ]

    bill_count = (
        Bill.query
        .filter_by(tariff_plan_id=tariff_id)
        .count()
    )

    return jsonify({
        "status": "success",
        "tariff": {
            "id": plan.id,
            "plan_name": plan.plan_name,
            "plan_type": plan.plan_type,
            "is_active": plan.is_active
        },
        "references": {
            "meter_count": len(meter_ids),
            "meter_ids": meter_ids,
            "historical_bill_count": bill_count
        }
    }), 200


# --------------------------------------------------
# 7. RENAME A TARIFF PLAN
# ADMINISTRATOR ONLY - NAME FIELD ONLY
# --------------------------------------------------

@tariff_bp.route(
    "/api/tariffs/<int:tariff_id>/rename",
    methods=["PATCH"]
)
@token_required
def rename_tariff_plan(tariff_id):

    if not is_admin():
        return jsonify({
            "error": "Administrator access required"
        }), 403

    plan = db.session.get(TariffPlan, tariff_id)

    if not plan:
        return jsonify({
            "error": "Tariff plan not found"
        }), 404

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "A valid JSON object is required"
        }), 400

    new_name = data.get("plan_name")

    if not isinstance(new_name, str) or not new_name.strip():
        return jsonify({
            "error": "A valid plan name is required"
        }), 400

    new_name = new_name.strip()

    if len(new_name) > 100:
        return jsonify({
            "error": "Plan name cannot exceed 100 characters"
        }), 400

    try:

        # Only the plan name is modified.
        plan.plan_name = new_name

        db.session.commit()

        return jsonify({
            "status": "success",
            "message": "Tariff plan renamed successfully",
            "tariff": {
                "id": plan.id,
                "plan_name": plan.plan_name,
                "plan_type": plan.plan_type
            }
        }), 200

    except Exception:

        db.session.rollback()

        tariff_bp.logger.exception(
            "Failed to rename tariff plan"
        )

        return jsonify({
            "error": "Failed to rename tariff plan"
        }), 500
