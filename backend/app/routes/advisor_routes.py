
from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP

from flask import Blueprint, jsonify

from extensions import db
from app.models import Appliance, ApplianceUsage, User

advisor_bp = Blueprint("advisor_api", __name__)


def round_units(value):
    return value.quantize(
        Decimal("0.001"),
        rounding=ROUND_HALF_UP
    )


@advisor_bp.route("/api/advisor/<int:user_id>", methods=["GET"])
def get_energy_advice(user_id):

    user = db.session.get(User, user_id)

    if not user:
        return jsonify({"error": "User not found"}), 404

    today = date.today()
    start_date = today - timedelta(days=29)

    appliances = Appliance.query.filter_by(user_id=user_id).all()

    # Group appliances by name and category
    grouped_appliances = {}

    total_units = Decimal("0")

    for appliance in appliances:

        usages = (
            ApplianceUsage.query
            .filter(
                ApplianceUsage.appliance_id == appliance.id,
                ApplianceUsage.usage_date >= start_date,
                ApplianceUsage.usage_date <= today
            )
            .all()
        )

        units = sum(
            (
                Decimal(str(usage.estimated_units or 0))
                for usage in usages
            ),
            Decimal("0")
        )

        total_units += units

        # Normalize name and category for grouping
        appliance_name = (appliance.appliance_name or "").strip()
        category = (appliance.category or "Uncategorized").strip()

        group_key = (
            appliance_name.casefold(),
            category.casefold()
        )

        if group_key not in grouped_appliances:
            grouped_appliances[group_key] = {
                "appliance_id": appliance.id,
                "appliance_ids": [],
                "appliance_name": appliance_name,
                "category": category,
                "wattages": set(),
                "quantity": 0,
                "total_units": Decimal("0"),
                "usage_records": 0
            }

        group = grouped_appliances[group_key]

        group["appliance_ids"].append(appliance.id)
        group["wattages"].add(float(appliance.wattage))
        group["quantity"] += appliance.quantity or 0
        group["total_units"] += units
        group["usage_records"] += len(usages)

    # Convert grouped data into response format
    appliance_results = []

    for group in grouped_appliances.values():

        wattages = sorted(group["wattages"])

        appliance_results.append({
            "appliance_id": group["appliance_id"],
            "appliance_ids": group["appliance_ids"],
            "appliance_name": group["appliance_name"],
            "category": group["category"],
            "wattage": wattages[0] if len(wattages) == 1 else None,
            "wattages": wattages,
            "quantity": group["quantity"],
            "total_units": float(round_units(group["total_units"])),
            "usage_records": group["usage_records"]
        })

    appliance_results.sort(
        key=lambda item: item["total_units"],
        reverse=True
    )

    # Generate one recommendation per appliance group
    recommendations = []

    reduction = Decimal("0.10")

    for item in appliance_results:

        if item["total_units"] <= 0:
            continue

        consumed_units = Decimal(str(item["total_units"]))

        saved_units = round_units(
            consumed_units * reduction
        )

        title = f"Reduce {item['appliance_name']} usage"

        description = (
            f"Your {item['appliance_name']} "
            f"({item['category']}) consumed "
            f"{item['total_units']:.3f} kWh during the last 30 days. "
            "Consider reducing its usage by approximately 10% "
            "where practical."
        )

        recommendations.append({
            "title": title,
            "description": description,
            "estimated_savings_units": float(saved_units)
        })

    return jsonify({
        "status": "success",
        "period": {
            "from": start_date.isoformat(),
            "to": today.isoformat(),
            "days": 30
        },
        "summary": {
            "total_appliances": len(appliances),
            "total_appliance_groups": len(appliance_results),
            "total_consumption_units": float(
                round_units(total_units)
            )
        },
        "appliances": appliance_results,
        "recommendations": recommendations
    }), 200
