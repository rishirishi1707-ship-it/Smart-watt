
from flask import Blueprint, request, jsonify, g
from werkzeug.security import (
    generate_password_hash,
    check_password_hash
)
from sqlalchemy.exc import IntegrityError

from extensions import db
from app.models import (
    User,
    Meter,
    MeterReading,
    Bill,
    Appliance,
    ApplianceUsage,
    Alert,
    Recommendation
)
from app.utils.auth import create_access_token, token_required


auth_bp = Blueprint("auth_api", __name__)


# --------------------------------------------------
# USER RESPONSE
# --------------------------------------------------

def user_response(user):
    return {
        "id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "role": user.role
    }


# --------------------------------------------------
# REGISTER
# --------------------------------------------------

@auth_bp.route("/api/auth/register", methods=["POST"])
def register():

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

    if len(full_name) > 100:
        return jsonify({
            "error": "Name must not exceed 100 characters"
        }), 400

    if len(email) > 120 or "@" not in email:
        return jsonify({
            "error": "Enter a valid email address"
        }), 400

    if len(password) < 8:
        return jsonify({
            "error": "Password must contain at least 8 characters"
        }), 400

    if User.query.filter_by(email=email).first():
        return jsonify({
            "error": "Email already registered"
        }), 409

    # New accounts always receive the default user role.
    # Never accept an administrator role from registration data.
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
            "message": "Account created successfully",
            "token": token,
            "user": user_response(user)
        }), 201

    except IntegrityError:
        db.session.rollback()

        return jsonify({
            "error": "Email already registered"
        }), 409

    except Exception:
        db.session.rollback()

        return jsonify({
            "error": "Could not create account"
        }), 500


# --------------------------------------------------
# LOGIN
# --------------------------------------------------

@auth_bp.route("/api/auth/login", methods=["POST"])
def login():

    data = request.get_json(silent=True) or {}

    email = data.get("email")
    password = data.get("password")

    if not isinstance(email, str) or not isinstance(password, str):
        return jsonify({
            "error": "Email and password are required"
        }), 400

    email = email.strip().lower()

    if not email or not password:
        return jsonify({
            "error": "Email and password are required"
        }), 400

    user = User.query.filter_by(email=email).first()

    if not user or not check_password_hash(
        user.password_hash, password
    ):
        return jsonify({
            "error": "Invalid email or password"
        }), 401

    token = create_access_token(user)

    return jsonify({
        "message": "Login successful",
        "token": token,
        "user": user_response(user)
    }), 200


# --------------------------------------------------
# CURRENT USER PROFILE
# --------------------------------------------------

@auth_bp.route("/api/auth/me", methods=["GET"])
@token_required
def current_user():

    return jsonify({
        "user": user_response(g.current_user)
    }), 200
# --------------------------------------------------
# TEMPORARY ADMIN USER REPORT - READ ONLY
# --------------------------------------------------

@auth_bp.route("/api/auth/admin/user-report", methods=["GET"])
@token_required
def admin_user_report():

    if g.current_user.role != "admin":
        return jsonify({
            "error": "Administrator access required"
        }), 403

    total_users = User.query.count()

    admin_ids = [
        user_id
        for (user_id,) in (
            db.session.query(User.id)
            .filter_by(role="admin")
            .order_by(User.id.asc())
            .all()
        )
    ]

    normal_user_ids = [
        user_id
        for (user_id,) in (
            db.session.query(User.id)
            .filter_by(role="user")
            .order_by(User.id.asc())
            .all()
        )
    ]

    return jsonify({
        "status": "success",
        "total_users": total_users,
        "admin_count": len(admin_ids),
        "admin_ids": admin_ids,
        "normal_user_count": len(normal_user_ids),
        "normal_user_ids": normal_user_ids
    }), 200
# --------------------------------------------------
# TEMPORARY ADMIN CLEANUP - FIXED USER IDS ONLY
# --------------------------------------------------

@auth_bp.route(
    "/api/auth/admin/cleanup-test-users",
    methods=["POST"]
)
@token_required
def cleanup_test_users():

    target_user_ids = [5, 6, 8]

    if g.current_user.role != "admin" or g.current_user.id != 7:
        return jsonify({
            "error": "Administrator access required"
        }), 403

    data = request.get_json(silent=True) or {}

    if data.get("confirm") != "DELETE_USERS_5_6_8":
        return jsonify({
            "error": "Confirmation phrase is missing or incorrect"
        }), 400

    try:
        admin = User.query.filter_by(
            id=7,
            role="admin"
        ).first()

        if not admin:
            return jsonify({
                "error": "Admin account ID 7 was not found"
            }), 409

        target_users = User.query.filter(
            User.id.in_(target_user_ids)
        ).all()

        found_ids = {user.id for user in target_users}

        if found_ids != set(target_user_ids):
            return jsonify({
                "error": "Target accounts do not match expected IDs",
                "found_ids": sorted(found_ids)
            }), 409

        if any(user.role != "user" for user in target_users):
            return jsonify({
                "error": "A target account is not a normal user"
            }), 409

        appliance_ids = [
            appliance_id
            for (appliance_id,) in (
                db.session.query(Appliance.id)
                .filter(Appliance.user_id.in_(target_user_ids))
                .all()
            )
        ]

        meter_ids = [
            meter_id
            for (meter_id,) in (
                db.session.query(Meter.id)
                .filter(Meter.user_id.in_(target_user_ids))
                .all()
            )
        ]

        deleted_counts = {}

        if appliance_ids:
            deleted_counts["appliance_usage"] = (
                db.session.query(ApplianceUsage)
                .filter(
                    ApplianceUsage.appliance_id.in_(appliance_ids)
                )
                .delete(synchronize_session=False)
            )
        else:
            deleted_counts["appliance_usage"] = 0

        deleted_counts["appliances"] = (
            db.session.query(Appliance)
            .filter(Appliance.user_id.in_(target_user_ids))
            .delete(synchronize_session=False)
        )

        if meter_ids:
            deleted_counts["meter_readings"] = (
                db.session.query(MeterReading)
                .filter(
                    MeterReading.meter_id.in_(meter_ids)
                )
                .delete(synchronize_session=False)
            )

            deleted_counts["bills"] = (
                db.session.query(Bill)
                .filter(Bill.meter_id.in_(meter_ids))
                .delete(synchronize_session=False)
            )
        else:
            deleted_counts["meter_readings"] = 0
            deleted_counts["bills"] = 0

        deleted_counts["meters"] = (
            db.session.query(Meter)
            .filter(Meter.user_id.in_(target_user_ids))
            .delete(synchronize_session=False)
        )

        deleted_counts["alerts"] = (
            db.session.query(Alert)
            .filter(Alert.user_id.in_(target_user_ids))
            .delete(synchronize_session=False)
        )

        deleted_counts["recommendations"] = (
            db.session.query(Recommendation)
            .filter(Recommendation.user_id.in_(target_user_ids))
            .delete(synchronize_session=False)
        )

        deleted_counts["users"] = (
            db.session.query(User)
            .filter(
                User.id.in_(target_user_ids),
                User.role == "user"
            )
            .delete(synchronize_session=False)
        )

        db.session.commit()

        return jsonify({
            "status": "success",
            "deleted_counts": deleted_counts,
            "preserved_admin_id": 7
        }), 200

    except Exception:
        db.session.rollback()

        return jsonify({
            "status": "error",
            "message": "Cleanup failed. All changes were rolled back."
        }), 500