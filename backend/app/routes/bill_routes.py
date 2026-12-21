
from datetime import date
from decimal import Decimal

from flask import Blueprint, request, jsonify, g
from sqlalchemy.exc import IntegrityError

from extensions import db
from app.models.bill import Bill
from app.models.meter import Meter
from app.models.meter_reading import MeterReading
from app.models.tariff_plan import TariffPlan, TariffSlab
from app.utils.auth import token_required


bill_bp = Blueprint("bill_bp", __name__, url_prefix="/api/bills")


# --------------------------------------------------
# HELPER: GET METER BELONGING TO LOGGED-IN USER
# --------------------------------------------------

def get_user_meter(meter_id):
    return Meter.query.filter_by(
        id=meter_id,
        user_id=g.current_user.id
    ).first()


# --------------------------------------------------
# HELPER: CALCULATE TARIFF BREAKDOWN
# --------------------------------------------------

def calculate_tariff_breakdown(consumed_units, slabs):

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
            slab_max = None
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
                float(slab_max) if slab_max is not None else None
            ),
            "units": float(units_in_slab),
            "rate_per_unit": float(slab_rate),
            "amount": float(slab_amount)
        })

    if remaining_units > 0:
        return None, None

    estimated_amount = estimated_amount.quantize(
        Decimal("0.01")
    )

    return estimated_amount, breakdown


# --------------------------------------------------
# HELPER: GET READINGS FOR BILLING PERIOD
# --------------------------------------------------

def get_billing_readings(meter_id, billing_month, billing_year):

    month_start = date(billing_year, billing_month, 1)

    if billing_month == 12:
        next_month = date(billing_year + 1, 1, 1)
    else:
        next_month = date(
            billing_year,
            billing_month + 1,
            1
        )

    opening_reading = (
        MeterReading.query
        .filter(
            MeterReading.meter_id == meter_id,
            MeterReading.reading_date <= month_start
        )
        .order_by(
            MeterReading.reading_date.desc(),
            MeterReading.id.desc()
        )
        .first()
    )

    closing_reading = (
        MeterReading.query
        .filter(
            MeterReading.meter_id == meter_id,
            MeterReading.reading_date < next_month
        )
        .order_by(
            MeterReading.reading_date.desc(),
            MeterReading.id.desc()
        )
        .first()
    )

    return opening_reading, closing_reading


# --------------------------------------------------
# HELPER: CHECK CURRENT READINGS AGAINST SAVED BILL
# --------------------------------------------------

def check_current_readings_match(bill):

    try:
        opening, closing = get_billing_readings(
            bill.meter_id,
            bill.billing_month,
            bill.billing_year
        )

        if not opening or not closing:
            return None

        if opening.id == closing.id:
            return None

        current_units = (
            Decimal(str(closing.reading_value))
            - Decimal(str(opening.reading_value))
        )

        if current_units < 0:
            return False

        return (
            current_units ==
            Decimal(str(bill.consumed_units))
        )

    except (ValueError, TypeError, OverflowError):
        return None


# --------------------------------------------------
# 1. CALCULATE ELECTRICITY BILL
# --------------------------------------------------

@bill_bp.route("/calculate", methods=["POST"])
@token_required
def calculate_bill():

    data = request.get_json(silent=True) or {}

    meter_id = data.get("meter_id")
    billing_month = data.get("billing_month")
    billing_year = data.get("billing_year")

    if not all([meter_id, billing_month, billing_year]):
        return jsonify({
            "status": "error",
            "message": (
                "meter_id, billing_month and billing_year are required"
            )
        }), 400

    try:
        meter_id = int(meter_id)
        billing_month = int(billing_month)
        billing_year = int(billing_year)

        if meter_id <= 0 or billing_month < 1 or billing_month > 12:
            raise ValueError()

        date(billing_year, billing_month, 1)

    except (ValueError, TypeError, OverflowError):
        return jsonify({
            "status": "error",
            "message": "Invalid meter ID, month or year"
        }), 400

    meter = get_user_meter(meter_id)

    if not meter:
        return jsonify({
            "status": "error",
            "message": "Meter not found"
        }), 404

    # Protect existing historical tariff snapshots.
    bill = Bill.query.filter_by(
        meter_id=meter_id,
        billing_month=billing_month,
        billing_year=billing_year
    ).first()

    if bill and bill.tariff_breakdown is not None:
        return jsonify({
            "status": "error",
            "message": (
                "This bill has already been calculated and its "
                "historical tariff snapshot is protected. "
                "Recalculation is not allowed."
            )
        }), 409

    # Get assigned active tariff.
    if not meter.tariff_plan_id:
        return jsonify({
            "status": "error",
            "message": "No tariff plan assigned to this meter"
        }), 400

    tariff = db.session.get(
        TariffPlan,
        meter.tariff_plan_id
    )

    if not tariff or not tariff.is_active:
        return jsonify({
            "status": "error",
            "message": "Active tariff plan not found"
        }), 404

    # Retrieve historical readings.
    try:
        opening_reading, closing_reading = get_billing_readings(
            meter_id,
            billing_month,
            billing_year
        )

    except ValueError:
        return jsonify({
            "status": "error",
            "message": "Invalid billing period"
        }), 400

    if not opening_reading:
        return jsonify({
            "status": "error",
            "message": (
                "An opening meter reading on or before the first "
                "day of the billing month is required"
            )
        }), 400

    if not closing_reading:
        return jsonify({
            "status": "error",
            "message": "No closing meter reading found for this month"
        }), 404

    if closing_reading.id == opening_reading.id:
        return jsonify({
            "status": "error",
            "message": (
                "A separate closing meter reading after the opening "
                "reading is required"
            )
        }), 400

    opening_value = Decimal(str(opening_reading.reading_value))
    closing_value = Decimal(str(closing_reading.reading_value))

    consumed_units = closing_value - opening_value

    if consumed_units < 0:
        return jsonify({
            "status": "error",
            "message": (
                "Closing meter reading cannot be lower than "
                "the opening meter reading"
            )
        }), 400

    # Retrieve tariff slabs.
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

    # Calculate bill.
    estimated_amount, breakdown = calculate_tariff_breakdown(
        consumed_units,
        slabs
    )

    if estimated_amount is None:
        return jsonify({
            "status": "error",
            "message": "Tariff slabs do not cover all consumed units"
        }), 400

    # Create a new bill or update an older legacy bill.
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

    # Save historical meter reading snapshot.
    bill.opening_reading = opening_value
    bill.closing_reading = closing_value
    bill.opening_reading_date = opening_reading.reading_date
    bill.closing_reading_date = closing_reading.reading_date

    # Save historical tariff snapshot.
    bill.tariff_plan_id = tariff.id
    bill.tariff_plan_name = tariff.plan_name
    bill.tariff_currency = tariff.currency or "INR"
    bill.tariff_breakdown = breakdown

    # Save bill and handle concurrent duplicate requests.
    try:
        db.session.commit()

    except IntegrityError as error:
        db.session.rollback()

        constraint_name = getattr(
            getattr(error.orig, "diag", None),
            "constraint_name",
            None
        )

        if constraint_name == "uq_bill_meter_billing_period":
            return jsonify({
                "status": "error",
                "message": (
                    "A bill for this meter and billing period "
                    "already exists."
                )
            }), 409

        return jsonify({
            "status": "error",
            "message": "Could not save the estimated bill"
        }), 500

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

            "opening_reading": float(bill.opening_reading),
            "opening_reading_date": (
                bill.opening_reading_date.isoformat()
            ),

            "closing_reading": float(bill.closing_reading),
            "closing_reading_date": (
                bill.closing_reading_date.isoformat()
            ),

            "consumed_units": float(bill.consumed_units),
            "estimated_amount": float(bill.estimated_amount),

            "currency": bill.tariff_currency,
            "status": bill.status,
            "tariff_plan": bill.tariff_plan_name,
            "breakdown": bill.tariff_breakdown
        }
    }), 200


# --------------------------------------------------
# 2. GET INDIVIDUAL BILL DETAILS
# READ-ONLY ENDPOINT
# --------------------------------------------------

@bill_bp.route("/<int:bill_id>/details", methods=["GET"])
@token_required
def get_bill_details(bill_id):

    bill = (
        Bill.query
        .join(Meter, Bill.meter_id == Meter.id)
        .filter(
            Bill.id == bill_id,
            Meter.user_id == g.current_user.id
        )
        .first()
    )

    if not bill:
        return jsonify({
            "status": "error",
            "message": "Bill not found"
        }), 404

    meter = db.session.get(Meter, bill.meter_id)

    if not meter:
        return jsonify({
            "status": "error",
            "message": "Meter associated with this bill was not found"
        }), 404

    has_snapshot = bill.tariff_breakdown is not None

    opening_value = None
    closing_value = None
    opening_date = None
    closing_date = None
    readings_match_saved_bill = None

    if has_snapshot:

        breakdown = bill.tariff_breakdown
        tariff_plan_name = bill.tariff_plan_name
        currency = bill.tariff_currency or "INR"

        has_reading_snapshot = (
            bill.opening_reading is not None
            and bill.closing_reading is not None
            and bill.opening_reading_date is not None
            and bill.closing_reading_date is not None
        )

        if has_reading_snapshot:

            opening_value = Decimal(str(bill.opening_reading))
            closing_value = Decimal(str(bill.closing_reading))

            opening_date = bill.opening_reading_date
            closing_date = bill.closing_reading_date

            readings_match_saved_bill = check_current_readings_match(
                bill
            )

        else:

            # Compatibility with older tariff snapshots.
            try:
                opening_reading, closing_reading = get_billing_readings(
                    bill.meter_id,
                    bill.billing_month,
                    bill.billing_year
                )

                if opening_reading and closing_reading:

                    opening_value = Decimal(
                        str(opening_reading.reading_value)
                    )

                    closing_value = Decimal(
                        str(closing_reading.reading_value)
                    )

                    opening_date = opening_reading.reading_date
                    closing_date = closing_reading.reading_date

                    if opening_reading.id != closing_reading.id:

                        current_units = closing_value - opening_value

                        readings_match_saved_bill = (
                            current_units ==
                            Decimal(str(bill.consumed_units))
                        )

            except (ValueError, TypeError, OverflowError):
                opening_value = None
                closing_value = None
                opening_date = None
                closing_date = None

    else:

        # Legacy bill fallback.
        if not meter.tariff_plan_id:
            return jsonify({
                "status": "error",
                "message": (
                    "This older bill has no saved tariff snapshot "
                    "and no tariff is currently assigned to its meter"
                )
            }), 400

        tariff = db.session.get(
            TariffPlan,
            meter.tariff_plan_id
        )

        if not tariff:
            return jsonify({
                "status": "error",
                "message": "Tariff plan not found"
            }), 404

        try:
            opening_reading, closing_reading = get_billing_readings(
                bill.meter_id,
                bill.billing_month,
                bill.billing_year
            )

        except ValueError:
            return jsonify({
                "status": "error",
                "message": "Invalid billing period"
            }), 400

        if not opening_reading or not closing_reading:
            return jsonify({
                "status": "error",
                "message": "Required meter readings are no longer available"
            }), 404

        if opening_reading.id == closing_reading.id:
            return jsonify({
                "status": "error",
                "message": "Separate opening and closing readings are required"
            }), 400

        opening_value = Decimal(str(opening_reading.reading_value))
        closing_value = Decimal(str(closing_reading.reading_value))

        opening_date = opening_reading.reading_date
        closing_date = closing_reading.reading_date

        current_consumed_units = closing_value - opening_value

        if current_consumed_units < 0:
            return jsonify({
                "status": "error",
                "message": "Invalid meter reading values"
            }), 400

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

        reconstructed_amount, breakdown = calculate_tariff_breakdown(
            current_consumed_units,
            slabs
        )

        if reconstructed_amount is None:
            return jsonify({
                "status": "error",
                "message": (
                    "Current tariff slabs do not cover all consumed units"
                )
            }), 400

        tariff_plan_name = tariff.plan_name
        currency = tariff.currency or "INR"

        readings_match_saved_bill = (
            current_consumed_units ==
            Decimal(str(bill.consumed_units))
        )

    return jsonify({
        "status": "success",
        "message": "Bill details retrieved successfully",
        "bill": {
            "id": bill.id,
            "meter_id": bill.meter_id,
            "billing_month": bill.billing_month,
            "billing_year": bill.billing_year,

            "opening_reading": (
                float(opening_value)
                if opening_value is not None else None
            ),

            "opening_reading_date": (
                opening_date.isoformat()
                if opening_date else None
            ),

            "closing_reading": (
                float(closing_value)
                if closing_value is not None else None
            ),

            "closing_reading_date": (
                closing_date.isoformat()
                if closing_date else None
            ),

            "consumed_units": float(bill.consumed_units),
            "estimated_amount": float(bill.estimated_amount),

            "currency": currency,
            "status": bill.status,
            "tariff_plan": tariff_plan_name,
            "breakdown": breakdown,

            "readings_match_saved_bill": readings_match_saved_bill,
            "has_tariff_snapshot": has_snapshot,

            "has_reading_snapshot": (
                bill.opening_reading is not None
                and bill.closing_reading is not None
                and bill.opening_reading_date is not None
                and bill.closing_reading_date is not None
            )
        }
    }), 200


# --------------------------------------------------
# 3. GET BILLS FOR LOGGED-IN USER
# --------------------------------------------------

@bill_bp.route("/", methods=["GET"])
@token_required
def get_bills():

    meter_id = request.args.get("meter_id", type=int)

    query = (
        Bill.query
        .join(Meter, Bill.meter_id == Meter.id)
        .filter(
            Meter.user_id == g.current_user.id
        )
    )

    if request.args.get("meter_id") is not None:

        if not meter_id or meter_id <= 0:
            return jsonify({
                "status": "error",
                "message": "Invalid meter ID"
            }), 400

        query = query.filter(
            Bill.meter_id == meter_id
        )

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

                "opening_reading": (
                    float(bill.opening_reading)
                    if bill.opening_reading is not None else None
                ),

                "closing_reading": (
                    float(bill.closing_reading)
                    if bill.closing_reading is not None else None
                ),

                "opening_reading_date": (
                    bill.opening_reading_date.isoformat()
                    if bill.opening_reading_date else None
                ),

                "closing_reading_date": (
                    bill.closing_reading_date.isoformat()
                    if bill.closing_reading_date else None
                ),

                "consumed_units": float(bill.consumed_units),
                "estimated_amount": float(bill.estimated_amount),

                "status": bill.status,
                "currency": bill.tariff_currency or "INR",
                "tariff_plan": bill.tariff_plan_name,

                "has_tariff_snapshot": (
                    bill.tariff_breakdown is not None
                ),

                "has_reading_snapshot": (
                    bill.opening_reading is not None
                    and bill.closing_reading is not None
                    and bill.opening_reading_date is not None
                    and bill.closing_reading_date is not None
                )
            }
            for bill in bills
        ]
    }), 200
