
from flask import Blueprint, request, jsonify
from decimal import Decimal, InvalidOperation

from extensions import db
from app.models.tariff_plan import TariffPlan, TariffSlab

tariff_bp = Blueprint("tariff", __name__)


# 1. Create a tariff plan
@tariff_bp.route("/api/tariffs", methods=["POST"])
def create_tariff():
    data = request.get_json() or {}

    plan_name = data.get("plan_name")
    region = data.get("region")
    slabs = data.get("slabs", [])

    if not plan_name:
        return jsonify({"error": "Plan name is required"}), 400

    if not isinstance(slabs, list) or not slabs:
        return jsonify({"error": "At least one tariff slab is required"}), 400

    try:
        validated_slabs = []

        for slab in slabs:
            minimum = Decimal(str(slab["min_units"]))
            maximum = (
                Decimal(str(slab["max_units"]))
                if slab.get("max_units") is not None
                else None
            )
            rate = Decimal(str(slab["rate_per_unit"]))

            if minimum < 0 or rate < 0:
                return jsonify({"error": "Units and rates cannot be negative"}), 400

            if maximum is not None and maximum <= minimum:
                return jsonify({"error": "Maximum units must exceed minimum units"}), 400

            validated_slabs.append((minimum, maximum, rate))

        validated_slabs.sort(key=lambda item: item[0])

        for index, slab in enumerate(validated_slabs):
            minimum, maximum, rate = slab

            if index == 0 and minimum != 0:
                return jsonify({"error": "The first slab must start at 0 units"}), 400

            if index > 0:
                previous_maximum = validated_slabs[index - 1][1]

                if previous_maximum is None or minimum != previous_maximum:
                    return jsonify({"error": "Tariff slabs must be continuous without gaps or overlaps"}), 400

            if index < len(validated_slabs) - 1 and maximum is None:
                return jsonify({"error": "Only the final slab can have no maximum"}), 400

        if validated_slabs[-1][1] is not None:
            return jsonify({"error": "The final slab must have no maximum"}), 400

        plan = TariffPlan(
            plan_name=plan_name,
            region=region,
            currency="INR",
            is_active=True
        )

        db.session.add(plan)
        db.session.flush()

        for minimum, maximum, rate in validated_slabs:
            db.session.add(
                TariffSlab(
                    tariff_plan_id=plan.id,
                    min_units=minimum,
                    max_units=maximum,
                    rate_per_unit=rate
                )
            )

        db.session.commit()

        return jsonify({
            "status": "success",
            "message": "Tariff plan created successfully",
            "tariff_id": plan.id
        }), 201

    except (KeyError, ValueError, InvalidOperation, TypeError):
        db.session.rollback()
        return jsonify({"error": "Invalid tariff slab values"}), 400

    except Exception:
        db.session.rollback()
        return jsonify({"error": "Failed to create tariff plan"}), 500


# 2. Get all tariff plans
@tariff_bp.route("/api/tariffs", methods=["GET"])
def get_tariffs():
    plans = TariffPlan.query.order_by(TariffPlan.id.desc()).all()

    return jsonify({
        "status": "success",
        "tariffs": [
            {
                "id": plan.id,
                "plan_name": plan.plan_name,
                "region": plan.region,
                "currency": plan.currency,
                "is_active": plan.is_active,
                "slabs": [
                    {
                        "min_units": float(slab.min_units),
                        "max_units": (
                            float(slab.max_units)
                            if slab.max_units is not None
                            else None
                        ),
                        "rate_per_unit": float(slab.rate_per_unit)
                    }
                    for slab in sorted(plan.slabs, key=lambda item: item.min_units)
                ]
            }
            for plan in plans
        ]
    }), 200
