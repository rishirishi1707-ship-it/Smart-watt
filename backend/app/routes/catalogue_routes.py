from flask import Blueprint, jsonify

catalogue_bp = Blueprint("catalogue_api", __name__)

APPLIANCE_CATALOGUE = [
    {
        "id": 1,
        "name": "Ceiling Fan",
        "category": "Cooling",
        "min_wattage": 50,
        "max_wattage": 80,
        "typical_wattage": 65,
        "unit": "W",
    },
    {
        "id": 2,
        "name": "LED Bulb",
        "category": "Lighting",
        "min_wattage": 5,
        "max_wattage": 20,
        "typical_wattage": 10,
        "unit": "W",
    },
    {
        "id": 3,
        "name": "Television",
        "category": "Entertainment",
        "min_wattage": 40,
        "max_wattage": 150,
        "typical_wattage": 90,
        "unit": "W",
    },
    {
        "id": 4,
        "name": "Refrigerator",
        "category": "Kitchen",
        "min_wattage": 100,
        "max_wattage": 300,
        "typical_wattage": 180,
        "unit": "W",
    },
    {
        "id": 5,
        "name": "Air Conditioner",
        "category": "Cooling",
        "min_wattage": 800,
        "max_wattage": 2500,
        "typical_wattage": 1500,
        "unit": "W",
    },
    {
        "id": 6,
        "name": "Washing Machine",
        "category": "Kitchen",
        "min_wattage": 400,
        "max_wattage": 2000,
        "typical_wattage": 1000,
        "unit": "W",
    },
    {
        "id": 7,
        "name": "Laptop",
        "category": "Electronics",
        "min_wattage": 30,
        "max_wattage": 120,
        "typical_wattage": 65,
        "unit": "W",
    },
    {
        "id": 8,
        "name": "Desktop Computer",
        "category": "Electronics",
        "min_wattage": 100,
        "max_wattage": 500,
        "typical_wattage": 250,
        "unit": "W",
    },
    {
        "id": 9,
        "name": "Water Heater",
        "category": "Kitchen",
        "min_wattage": 1000,
        "max_wattage": 3000,
        "typical_wattage": 2000,
        "unit": "W",
    },
    {
        "id": 10,
        "name": "Electric Iron",
        "category": "Kitchen",
        "min_wattage": 750,
        "max_wattage": 2000,
        "typical_wattage": 1200,
        "unit": "W",
    },
]


@catalogue_bp.get("/api/appliance-catalogue")
def get_appliance_catalogue():
    return jsonify({
        "status": "success",
        "count": len(APPLIANCE_CATALOGUE),
        "message": "Appliance catalogue retrieved successfully",
        "appliances": APPLIANCE_CATALOGUE
    })


@catalogue_bp.get("/api/appliance-catalogue/<int:appliance_id>")
def get_catalogue_appliance(appliance_id):
    appliance = next(
        (item for item in APPLIANCE_CATALOGUE
         if item["id"] == appliance_id),
        None
    )

    if appliance is None:
        return jsonify({
            "status": "error",
            "message": "Appliance not found"
        }), 404

    return jsonify({
        "status": "success",
        "appliance": appliance
    })