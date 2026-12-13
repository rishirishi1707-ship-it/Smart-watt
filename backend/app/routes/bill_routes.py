
from datetime import date
from decimal import Decimal

from flask import Blueprint, request, jsonify

from extensions import db
from app.models.bill import Bill
from app.models.meter import Meter
from app.models.meter_reading import MeterReading
from app.models.tariff_plan import TariffPlan, TariffSlab

bill_bp = Blueprint("bill_bp", __name__, url_prefix="/api/bills")


@bill_bp.route("/calculate", methods=["POST"])
def calculate_bill():
    data = request.get_json(silent=True) or {}

    meter_id = data.get("meter_id")
    billing_month = data.get("billing_month")
    billing_year = data.get("billing_year")

    if not all([meter_id, billing_month, billing_year]):
        return jsonify({
            "status": "error",
            "message": "meter_id, billing_month and billing_year are required"
        }), 400

    try:
        meter_id = int(meter_id)
        billing_month = int(billing_month)
        billing_year = int(billing_year)

        if billing_month < 1 or billing_month > 12:
            raise ValueError()

        date(billing_year, billing_month, 1)

    except (ValueError, TypeError):
        return jsonify({
            "status": "error",
            "message": "Invalid meter ID, month or year"
        }), 400

    meter = db.session.get(Meter, meter_id)

    if not meter:
        return jsonify({
            "status": "error",
            "message": "Meter not found"
        }), 404

    if not meter.tariff_plan_id:
        return jsonify({
            "status": "error",
            "message": "No tariff plan assigned to this meter"
        }), 400

    tariff = db.session.get(TariffPlan, meter.tariff_plan_id)

    if not tariff or not tariff.is_active:
        return jsonify({
            "status": "error",
            "message": "Active tariff plan not found"
        }), 404

    # Find the first day of the next month.
    if billing_month == 12:
        next_month = date(billing_year + 1, 1, 1)
    else:
        next_month = date(billing_year, billing_month + 1, 1)

    month_start = date(billing_year, billing_month, 1)

    # Get readings up to the end of the requested month.
    readings = (
        MeterReading.query
        .filter(
            MeterReading.meter_id == meter_id,
            MeterReading.reading_date < next_month
        )
        .order_by(MeterReading.reading_date.asc(), MeterReading.id.asc())
        .all()
    )

    # Find the latest reading inside the requested month.
    month_readings = [
        reading for reading in readings
        if reading.reading_date >= month_start
    ]

    if not month_readings:
        return jsonify({
            "status": "error",
            "message": "No meter reading found for this billing month"
        }), 404

    latest_reading = month_readings[-1]

    # Find the reading immediately before the latest reading.
    latest_index = readings.index(latest_reading)

    if latest_index == 0:
        return jsonify({
            "status": "error",
            "message": "A previous meter reading is required to calculate consumption"
        }), 400

    previous_reading = readings[latest_index - 1]

    consumed_units = (
        Decimal(str(latest_reading.reading_value))
        - Decimal(str(previous_reading.reading_value))
    )

    if consumed_units < 0:
        return jsonify({
            "status": "error",
            "message": "Latest meter reading cannot be lower than the previous reading"
        }), 400

    # Fetch tariff slabs.
    slabs = (
        TariffSlab.query
        .filter_by(tariff_plan_id=tariff.id)
        .order_by(TariffSlab.min_units.asc())
        .all()
    )

    if not slabs:
        return jsonify({
            "status": "error",
            "message": "No tariff slabs configured"
        }), 400

    # Calculate progressive slab-wise charges.
    remaining_units = consumed_units
    estimated_amount = Decimal("0.00")
    breakdown = []

    for slab in slabs:
        if remaining_units <= 0:
            break

        slab_min = Decimal(str(slab.min_units))
        slab_rate = Decimal(str(slab.rate_per_unit))

        if slab.max_units is None:
            slab_capacity = remaining_units
        else:
            slab_max = Decimal(str(slab.max_units))
            slab_capacity = slab_max - slab_min

        units_in_slab = min(remaining_units, slab_capacity)

        if units_in_slab <= 0:
            continue

        slab_amount = units_in_slab * slab_rate
        estimated_amount += slab_amount
        remaining_units -= units_in_slab

        breakdown.append({
            "from_unit": float(slab_min),
            "to_unit": (
                float(slab_max)
                if slab.max_units is not None
                else None
            ),
            "units": float(units_in_slab),
            "rate_per_unit": float(slab_rate),
            "amount": float(slab_amount)
        })

    if remaining_units > 0:
        return jsonify({
            "status": "error",
            "message": "Tariff slabs do not cover all consumed units"
        }), 400

    estimated_amount = estimated_amount.quantize(Decimal("0.01"))

    # Save or update the monthly bill.
    bill = Bill.query.filter_by(
        meter_id=meter_id,
        billing_month=billing_month,
        billing_year=billing_year
    ).first()

    if bill:
        bill.consumed_units = consumed_units
        bill.estimated_amount = estimated_amount
        bill.status = "estimated"
    else:
        bill = Bill(
            meter_id=meter_id,
            billing_month=billing_month,
            billing_year=billing_year,
            consumed_units=consumed_units,
            estimated_amount=estimated_amount,
            status="estimated"
        )
        db.session.add(bill)

    try:
        db.session.commit()
    except Exception:
        db.session.rollback()
        return jsonify({
            "status": "error",
            "message": "Could not save the estimated bill"
        }), 500

    return jsonify({
        "status": "success",
        "message": "Bill calculated successfully",
        "bill": {
            "id": bill.id,
            "meter_id": meter_id,
            "billing_month": billing_month,
            "billing_year": billing_year,
            "consumed_units": float(consumed_units),
            "estimated_amount": float(estimated_amount),
            "currency": tariff.currency,
            "status": bill.status,
            "tariff_plan": tariff.plan_name,
            "breakdown": breakdown
        }
    }), 200

@bill_bp.route("/", methods=["GET"])
def get_bills():
    meter_id = request.args.get("meter_id")

    query = Bill.query

    if meter_id:
        try:
            meter_id = int(meter_id)
        except ValueError:
            return jsonify({
                "status": "error",
                "message": "Invalid meter ID"
            }), 400

        query = query.filter_by(meter_id=meter_id)

    bills = query.order_by(
        Bill.billing_year.desc(),
        Bill.billing_month.desc()
    ).all()
    return jsonify({
        "status": "success",
        "total_bills": len(bills),
        "bills": [
            {
                "id": bill.id,
                "meter_id": bill.meter_id,
                "billing_month": bill.billing_month,
                "billing_year": bill.billing_year,
                "consumed_units": float(bill.consumed_units),
                "estimated_amount": float(bill.estimated_amount),
                "status": bill.status
            }
            for bill in bills
        ]
    }), 200