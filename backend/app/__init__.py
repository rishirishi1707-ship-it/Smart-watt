
from flask import Flask, jsonify
from flask_cors import CORS
from sqlalchemy import text

from config import Config
from extensions import db, migrate
from app import models


def create_app():
    app = Flask(__name__)

    # Load application configuration
    app.config.from_object(Config)

    # File upload limits
    app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024
    app.config["MAX_FORM_MEMORY_SIZE"] = 10 * 1024 * 1024

    print("UPLOAD LIMIT:", app.config["MAX_CONTENT_LENGTH"])
    print("FORM MEMORY LIMIT:", app.config["MAX_FORM_MEMORY_SIZE"])

    # Allow local development, production preview, Netlify and Capacitor Android
    allowed_origins = [
        "http://localhost:5173",
        "http://localhost:4173",
        "https://smart-watt-electricity-tracker.netlify.app",
        "https://localhost",
        "http://localhost"
    ]

    CORS(
        app,
        resources={
            r"/api/*": {
                "origins": allowed_origins,
                "methods": [
                    "GET",
                    "POST",
                    "PUT",
                    "PATCH",
                    "DELETE",
                    "OPTIONS"
                ],
                "allow_headers": [
                    "Content-Type",
                    "Authorization"
                ]
            }
        }
    )

    # Initialize database
    db.init_app(app)
    migrate.init_app(app, db)

    # --------------------------------------------------
    # REGISTER API ROUTES
    # --------------------------------------------------

    # Authentication routes
    from app.routes.auth_routes import auth_bp
    app.register_blueprint(auth_bp)

    # Meter routes
    from app.routes.meter_routes import meter_bp
    app.register_blueprint(meter_bp)

    # Appliance routes
    from app.routes.appliance_routes import appliance_bp
    app.register_blueprint(appliance_bp)

    # Appliance catalogue routes
    from app.routes.catalogue_routes import catalogue_bp
    app.register_blueprint(catalogue_bp)

    # Appliance wattage scanner routes
    from app.routes.wattage_scan_routes import wattage_scan_bp
    app.register_blueprint(wattage_scan_bp)

    # Tariff routes
    from app.routes.tariff_routes import tariff_bp
    app.register_blueprint(tariff_bp)

    # Bill routes
    from app.routes.bill_routes import bill_bp
    app.register_blueprint(bill_bp)

    # Energy advisor routes
    from app.routes.advisor_routes import advisor_bp
    app.register_blueprint(advisor_bp)

    # --------------------------------------------------
    # DATABASE INITIALIZATION
    # --------------------------------------------------

    with app.app_context():
        db.create_all()

    # --------------------------------------------------
    # BACKEND HEALTH CHECK
    # --------------------------------------------------

    @app.get("/api/health")
    def health():
        return jsonify({
            "status": "success",
            "message": "Smart Watt backend is running"
        }), 200

    # --------------------------------------------------
    # DATABASE HEALTH CHECK
    # --------------------------------------------------

    @app.get("/api/db-health")
    def database_health():
        try:
            db.session.execute(text("SELECT 1"))

            return jsonify({
                "status": "success",
                "database": "PostgreSQL connected"
            }), 200

        except Exception:
            app.logger.exception("Database connection failed")

            return jsonify({
                "status": "error",
                "database": "Connection failed"
            }), 503

    return app
