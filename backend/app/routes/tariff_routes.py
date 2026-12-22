
from flask import Blueprint, request, jsonify, g
from decimal import Decimal, InvalidOperation

from extensions import db
from app.models.tariff_plan import TariffPlan, TariffSlab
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
# 1. CREATE A TARIFF PLAN
# ADMINISTRATOR ONLY
# --------------------------------------------------

@tariff_bp.route("/api/tariffs", methods=["POST"])
@token_required
def create_tariff():

    if g.current_user.role != "admin":
        return jsonify({
            "error": "Administrator access required"
        }), 403

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "A valid JSON object is required"
        }), 400

    plan_name = data.get("plan_name")
    region = data.get("region")
    currency = data.get("currency", "INR")
    plan_type = data.get("plan_type", "admin")
    slabs = data.get("slabs")

    # Validate plan name.
    if not isinstance(plan_name, str) or not plan_name.strip():
        return jsonify({
            "error": "Plan name is required"
        }), 400

    plan_name = plan_name.strip()

    if len(plan_name) > 100:
        return jsonify({
            "error": "Plan name cannot exceed 100 characters"
        }), 400

    # Validate plan type.
    if not isinstance(plan_type, str):
        return jsonify({
            "error": "Invalid tariff plan type"
        }), 400

    plan_type = plan_type.strip().lower()

    if plan_type not in ("admin", "demo"):
        return jsonify({
            "error": "Plan type must be admin or demo"
        }), 400

    # Validate region.
    if region is not None:

        if not isinstance(region, str):
            return jsonify({
                "error": "Region must be text"
            }), 400

        region = region.strip() or None

        if region and len(region) > 100:
            return jsonify({
                "error": "Region cannot exceed 100 characters"
            }), 400

    # Validate currency.
    if not isinstance(currency, str):
        return jsonify({
            "error": "Currency must be a 3-letter code"
        }), 400

    currency = currency.strip().upper()

    if len(currency) != 3 or not currency.isalpha():
        return jsonify({
            "error": "Currency must be a valid 3-letter code"
        }), 400

    # Validate tariff slabs.
    if not isinstance(slabs, list) or not slabs:
        return jsonify({
            "error": "At least one tariff slab is required"
        }), 400

    try:

        validated_slabs = []

        for slab in slabs:

            if not isinstance(slab, dict):
                return jsonify({
                    "error": "Each tariff slab must be an object"
                }), 400

            if (
                "min_units" not in slab
                or "rate_per_unit" not in slab
            ):
                return jsonify({
                    "error": (
                        "Each slab requires min_units "
                        "and rate_per_unit"
                    )
                }), 400

            minimum = parse_decimal(slab["min_units"])

            maximum = (
                parse_decimal(slab["max_units"])
                if slab.get("max_units") is not None
                else None
            )

            rate = parse_decimal(slab["rate_per_unit"])

            if minimum < 0 or rate < 0:
                return jsonify({
                    "error": "Units and rates cannot be negative"
                }), 400

            if maximum is not None and maximum <= minimum:
                return jsonify({
                    "error": (
                        "Maximum units must exceed minimum units"
                    )
                }), 400

            for value in (minimum, rate):

                if (
                    value > Decimal("99999999.99")
                    or value.as_tuple().exponent < -2
                ):
                    return jsonify({
                        "error": (
                            "Slab values must fit the database's "
                            "2-decimal precision"
                        )
                    }), 400

            if maximum is not None:

                if (
                    maximum > Decimal("99999999.99")
                    or maximum.as_tuple().exponent < -2
                ):
                    return jsonify({
                        "error": (
                            "Slab values must fit the database's "
                            "2-decimal precision"
                        )
                    }), 400

            validated_slabs.append(
                (minimum, maximum, rate)
            )

        # Sort slabs.
        validated_slabs.sort(
            key=lambda item: item[0]
        )

        if validated_slabs[0][0] != 0:
            return jsonify({
                "error": "The first slab must start at 0 units"
            }), 400

        # Validate continuity.
        for index in range(len(validated_slabs)):

            minimum, maximum, rate = validated_slabs[index]

            is_last = index == len(validated_slabs) - 1

            if not is_last and maximum is None:
                return jsonify({
                    "error": (
                        "Only the final slab can have no maximum"
                    )
                }), 400

            if index > 0:

                previous_maximum = validated_slabs[index - 1][1]

                if (
                    previous_maximum is None
                    or minimum != previous_maximum
                ):
                    return jsonify({
                        "error": (
                            "Tariff slabs must be continuous "
                            "without gaps or overlaps"
                        )
                    }), 400

        if validated_slabs[-1][1] is not None:
            return jsonify({
                "error": "The final slab must have no maximum"
            }), 400

        # Prevent another active plan of the same type.
        existing_plan = (
            TariffPlan.query
            .filter_by(
                plan_type=plan_type,
                is_active=True
            )
            .first()
        )

        if existing_plan:
            return jsonify({
                "error": (
                    f"An active {plan_type} tariff plan "
                    "already exists."
                ),
                "existing_tariff_id": existing_plan.id
            }), 409

        # Create tariff plan.
        plan = TariffPlan(
            plan_name=plan_name,
            region=region,
            currency=currency,
            plan_type=plan_type,
            is_active=True
        )

        db.session.add(plan)
        db.session.flush()

        # Create tariff slabs.
        for minimum, maximum, rate in validated_slabs:

            slab = TariffSlab(
                tariff_plan_id=plan.id,
                min_units=minimum,
                max_units=maximum,
                rate_per_unit=rate
            )

            db.session.add(slab)

        db.session.commit()

        return jsonify({
            "status": "success",
            "message": "Tariff plan created successfully",
            "tariff_id": plan.id,
            "plan_name": plan.plan_name,
            "plan_type": plan.plan_type,
            "currency": plan.currency
        }), 201

    except (
        KeyError,
        ValueError,
        InvalidOperation,
        TypeError
    ):

        db.session.rollback()

        return jsonify({
            "error": "Invalid tariff slab values"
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
