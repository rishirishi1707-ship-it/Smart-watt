import os
import hmac
from flask import Blueprint, request, jsonify, g
from werkzeug.security import (
    generate_password_hash,
    check_password_hash
)
from sqlalchemy.exc import IntegrityError

from extensions import db
from app.models import User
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

    # Temporary authentication diagnostic
    password_matches = bool(
        user and check_password_hash(user.password_hash, password)
    )

    print("AUTH_DIAG:", {
        "user_found": user is not None,
        "password_matches": password_matches,
        "role": user.role if user else None
    })

    if not user or not password_matches:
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
# TEMPORARY ADMIN ACCOUNT RECOVERY
# Remove after successful recovery.
# --------------------------------------------------

@auth_bp.route("/api/auth/admin-recovery", methods=["POST"])
def admin_recovery():

    expected_secret = os.getenv("ADMIN_RECOVERY_SECRET")
    supplied_secret = request.headers.get(
        "X-Admin-Recovery-Secret", ""
    )

    if not expected_secret or not hmac.compare_digest(
        supplied_secret, expected_secret
    ):
        return jsonify({
            "error": "Unauthorized"
        }), 401

    data = request.get_json(silent=True) or {}

    email = data.get("email")
    new_password = data.get("new_password")

    if not isinstance(email, str) or not isinstance(
        new_password, str
    ):
        return jsonify({
            "error": "Email and new password are required"
        }), 400

    email = email.strip().lower()

    if not email or len(new_password) < 8:
        return jsonify({
            "error": "Invalid email or password must contain at least 8 characters"
        }), 400

    user = User.query.filter_by(email=email).first()

    if not user:
        return jsonify({
            "error": "Account not found"
        }), 404

    try:
        user.password_hash = generate_password_hash(new_password)
        user.role = "admin"

        db.session.commit()

        return jsonify({
            "message": "Admin account recovered successfully",
            "user": user_response(user)
        }), 200

    except Exception:
        db.session.rollback()

        return jsonify({
            "error": "Admin account recovery failed"
        }), 500
