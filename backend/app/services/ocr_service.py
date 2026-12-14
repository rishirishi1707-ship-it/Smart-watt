
import re

_reader = None


def get_ocr_reader():
    global _reader

    if _reader is None:
        # Import EasyOCR only when OCR is requested
        import easyocr

        _reader = easyocr.Reader(
            ["en"],
            gpu=False
        )

    return _reader


def extract_wattage_candidates(ocr_results):
    candidates = []

    pattern = re.compile(
        r"(?<![A-Za-z0-9])"
        r"(\d{1,5}(?:[.,]\d{1,2})?)"
        r"\s*(kW|W|watts?)\b",
        re.IGNORECASE
    )

    for result in ocr_results:
        text = result[1]
        confidence = float(result[2])

        for match in pattern.finditer(text):
            number = float(
                match.group(1).replace(",", ".")
            )

            unit = match.group(2).lower()

            wattage = (
                number * 1000
                if unit == "kw"
                else number
            )

            if not 1 <= wattage <= 20000:
                continue

            candidates.append({
                "wattage": round(wattage, 2),
                "unit": "W",
                "source_text": match.group(0),
                "ocr_confidence": round(confidence, 3)
            })

    return candidates


def scan_appliance_label(image_array):
    reader = get_ocr_reader()

    ocr_results = reader.readtext(
        image_array,
        detail=1,
        paragraph=False
    )

    extracted_lines = [
        {
            "text": result[1],
            "confidence": round(float(result[2]), 3)
        }
        for result in ocr_results
    ]

    candidates = extract_wattage_candidates(
        ocr_results
    )

    return {
        "extracted_text": extracted_lines,
        "wattage_candidates": candidates
    }
