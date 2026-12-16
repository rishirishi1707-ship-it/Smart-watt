
from flask import Flask, jsonify
from flask_cors import CORS
from sqlalchemy import text

from config import Config
from extensions import db, migrate
from app import models


def create_app():
    app = Flask(__name__)

    app.config.from_object(Config)

    app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024
    app.config["MAX_FORM_MEMORY_SIZE"] = 10 * 1024 * 1024

    print("UPLOAD LIMIT:", app.config["MAX_CONTENT_LENGTH"])
    print("FORM MEMORY LIMIT:", app.config["MAX_FORM_MEMORY_SIZE"])

    # Allow local development, Netlify and Capacitor Android
    allowed_origins = [
        "http://localhost:5173",
        "https://smart-watt-electricity-tracker.netlify.app",
        "https://localhost",
        "http://localhost"
    ]

    CORS(
        app,
        resources={
            r"/api/*": {
                "origins": allowed_origins,
                "methods": ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
                "allow_headers": ["Content-Type", "Authorization"]
            }
        }
    )

    # Initialize database
    db.init_app(app)
    migrate.init_app(app, db)

    # Register API routes
    from app.routes.meter_routes import meter_bp
    app.register_blueprint(meter_bp)

    from app.routes.appliance_routes import appliance_bp
    app.register_blueprint(appliance_bp)

    from app.routes.catalogue_routes import catalogue_bp
    app.register_blueprint(catalogue_bp)

    from app.routes.wattage_scan_routes import wattage_scan_bp
    app.register_blueprint(wattage_scan_bp)

    from app.routes.tariff_routes import tariff_bp
    app.register_blueprint(tariff_bp)

    from app.routes.bill_routes import bill_bp
    app.register_blueprint(bill_bp)

    from app.routes.advisor_routes import advisor_bp
    app.register_blueprint(advisor_bp)

    # Create database tables if they do not exist
    with app.app_context():
        db.create_all()

    # Backend health check
    @app.get("/api/health")
    def health():
        return jsonify({
            "status": "success",
            "message": "Smart Watt backend is running"
        })

    # Database health check
    @app.get("/api/db-health")
    def database_health():
        try:
            db.session.execute(text("SELECT 1"))

            return jsonify({
                "status": "success",
                "database": "PostgreSQL connected"
            })

        except Exception:
            app.logger.exception("Database connection failed")

            return jsonify({
                "status": "error",
                "database": "Connection failed"
            }), 503

    return app
