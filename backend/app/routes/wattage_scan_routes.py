from flask import Blueprint, request, jsonify, current_app

from app.utils.auth import token_required
from app.utils.image_validation import load_validated_image
from app.services.ocr_service import scan_appliance_label


wattage_scan_bp = Blueprint(
    "wattage_scan_api",
    __name__
)


@wattage_scan_bp.post("/api/appliances/scan-wattage")
@token_required
def scan_wattage():

    if "image" not in request.files:
        return jsonify({
            "status": "error",
            "message": "Please upload an appliance label image."
        }), 400

    uploaded_file = request.files["image"]

    if not uploaded_file.filename:
        return jsonify({
            "status": "error",
            "message": "No image selected."
        }), 400

    try:
        image_array = load_validated_image(uploaded_file)

        result = scan_appliance_label(image_array)

        if not result["wattage_candidates"]:
            return jsonify({
                "status": "success",
                "message": (
                    "No wattage value detected. "
                    "Please try a clearer image."
                ),
                **result
            }), 200

        return jsonify({
            "status": "success",
            "message": "Image scanned successfully.",
            **result
        }), 200

    except ValueError as error:
        return jsonify({
            "status": "error",
            "message": str(error)
        }), 400

    except Exception:
        current_app.logger.exception(
            "Appliance wattage OCR failed"
        )

        return jsonify({
            "status": "error",
            "message": (
                "Unable to scan this image. Please try again."
            )
        }), 500