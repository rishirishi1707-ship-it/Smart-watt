
from functools import wraps

from flask import current_app, request, jsonify, g
from itsdangerous import URLSafeTimedSerializer
from itsdangerous.exc import BadSignature, SignatureExpired

from app.models import User


TOKEN_SALT = "smart-watt-auth"
TOKEN_MAX_AGE = 7 * 24 * 60 * 60


def get_token_serializer():
    return URLSafeTimedSerializer(
        current_app.config["SECRET_KEY"],
        salt=TOKEN_SALT
    )


def create_access_token(user):
    serializer = get_token_serializer()

    return serializer.dumps({
        "user_id": user.id
    })


def token_required(view_function):
    @wraps(view_function)
    def decorated_function(*args, **kwargs):

        authorization = request.headers.get("Authorization", "")

        if not authorization.startswith("Bearer "):
            return jsonify({
                "error": "Authentication token is required"
            }), 401

        token = authorization.split(" ", 1)[1].strip()

        if not token:
            return jsonify({
                "error": "Authentication token is required"
            }), 401

        try:
            serializer = get_token_serializer()

            payload = serializer.loads(
                token,
                max_age=TOKEN_MAX_AGE
            )

            user_id = payload.get("user_id")

            if not user_id:
                return jsonify({
                    "error": "Invalid authentication token"
                }), 401

            user = User.query.get(user_id)

            if not user:
                return jsonify({
                    "error": "User account not found"
                }), 401

            g.current_user = user

        except SignatureExpired:
            return jsonify({
                "error": "Your session has expired. Please log in again."
            }), 401

        except BadSignature:
            return jsonify({
                "error": "Invalid authentication token"
            }), 401

        return view_function(*args, **kwargs)

    return decorated_function
