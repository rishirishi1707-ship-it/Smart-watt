
import os
import re
import shutil
from collections import defaultdict
from pathlib import Path

import pytesseract
from PIL import Image, ImageOps


# --------------------------------------------------
# Tesseract configuration (Windows + Linux)
# --------------------------------------------------

_tesseract_cmd = (
    os.getenv("TESSERACT_CMD")
    or shutil.which("tesseract")
)

_windows_tesseract = Path(
    r"C:\Program Files\Tesseract-OCR\tesseract.exe"
)

if not _tesseract_cmd and _windows_tesseract.exists():
    _tesseract_cmd = str(_windows_tesseract)

if _tesseract_cmd:
    pytesseract.pytesseract.tesseract_cmd = _tesseract_cmd


# --------------------------------------------------
# Wattage extraction
# --------------------------------------------------

def extract_wattage_candidates(ocr_results):

    candidates = []

    pattern = re.compile(
        r"(?<![A-Za-z0-9])"
        r"(\d{1,5}(?:[.,]\d{1,2})?)"
        r"\s*(watts?|kW|W)"
        r"(?![A-Za-z])",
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

            candidate = {
                "wattage": round(wattage, 2),
                "unit": "W",
                "source_text": match.group(0),
                "ocr_confidence": round(confidence, 3)
            }

            if candidate not in candidates:
                candidates.append(candidate)

    return candidates


# --------------------------------------------------
# Lightweight image preprocessing
# --------------------------------------------------

def prepare_ocr_image(image):

    image = ImageOps.exif_transpose(image)
    image = image.convert("RGB")

    # Avoid unnecessarily large images.
    max_dimension = 1800

    if max(image.size) > max_dimension:
        image.thumbnail(
            (max_dimension, max_dimension),
            Image.Resampling.LANCZOS
        )

    # Slightly enlarge small images.
    elif max(image.size) < 1000:
        new_size = (
            int(image.width * 1.5),
            int(image.height * 1.5)
        )

        image = image.resize(
            new_size,
            Image.Resampling.LANCZOS
        )

    # One lightweight enhancement.
    image = ImageOps.grayscale(image)
    image = ImageOps.autocontrast(image)

    return image


# --------------------------------------------------
# OCR processing
# --------------------------------------------------

def read_ocr_data(image, page_mode):

    config = f"--oem 1 --psm {page_mode}"

    return pytesseract.image_to_data(
        image,
        output_type=pytesseract.Output.DICT,
        config=config,
        timeout=15
    )


def process_ocr_data(ocr_data):

    grouped_words = defaultdict(
        lambda: {
            "words": [],
            "confidences": []
        }
    )

    all_confidences = []

    for index, word in enumerate(ocr_data["text"]):

        word = word.strip()

        if not word:
            continue

        try:
            confidence = float(
                ocr_data["conf"][index]
            )
        except (ValueError, TypeError):
            continue

        if confidence < 0:
            continue

        line_key = (
            ocr_data["block_num"][index],
            ocr_data["par_num"][index],
            ocr_data["line_num"][index]
        )

        grouped_words[line_key]["words"].append(word)

        grouped_words[line_key]["confidences"].append(
            confidence / 100
        )

        all_confidences.append(
            confidence / 100
        )

    extracted_lines = []
    ocr_results = []

    for line in grouped_words.values():

        line_text = " ".join(line["words"])

        average_confidence = (
            sum(line["confidences"])
            / len(line["confidences"])
        )

        average_confidence = round(
            average_confidence,
            3
        )

        extracted_lines.append({
            "text": line_text,
            "confidence": average_confidence
        })

        ocr_results.append((
            None,
            line_text,
            average_confidence
        ))

    overall_confidence = (
        sum(all_confidences) / len(all_confidences)
        if all_confidences
        else 0
    )

    return (
        extracted_lines,
        ocr_results,
        overall_confidence
    )


# --------------------------------------------------
# Main appliance label scanner
# --------------------------------------------------

def scan_appliance_label(image_array):

    if not _tesseract_cmd and not shutil.which("tesseract"):
        raise RuntimeError(
            "Tesseract OCR is not installed or configured."
        )

    image = Image.fromarray(image_array)

    prepared_image = prepare_ocr_image(image)

    # First attempt: fast standard label recognition.
    ocr_data = read_ocr_data(
        prepared_image,
        6
    )

    (
        extracted_text,
        ocr_results,
        overall_confidence
    ) = process_ocr_data(ocr_data)

    candidates = extract_wattage_candidates(
        ocr_results
    )

    # Retry only when the first attempt finds no wattage.
    if not candidates:

        fallback_data = read_ocr_data(
            prepared_image,
            11
        )

        (
            fallback_lines,
            fallback_results,
            fallback_confidence
        ) = process_ocr_data(fallback_data)

        fallback_candidates = extract_wattage_candidates(
            fallback_results
        )

        if fallback_candidates:
            candidates = fallback_candidates

        # Keep the better OCR text result.
        if (
            fallback_candidates
            or len(fallback_lines) > len(extracted_text)
        ):
            extracted_text = fallback_lines
            overall_confidence = fallback_confidence

    return {
        "extracted_text": extracted_text,
        "wattage_candidates": candidates
    }
