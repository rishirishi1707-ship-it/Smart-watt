
import os
import re
import shutil
from collections import defaultdict
from pathlib import Path

import pytesseract
from PIL import Image, ImageOps, ImageEnhance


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

WATTAGE_PATTERN = re.compile(
    r"(?<![A-Za-z0-9])"
    r"(\d{1,5}(?:[.,]\d{1,2})?)"
    r"\s*(k\s*w|watts?|w)"
    r"(?![A-Za-z])",
    re.IGNORECASE
)

POWER_LABEL_PATTERN = re.compile(
    r"\b(rated\s*power|power\s*rating|"
    r"power|wattage|rated\s*wattage)\b",
    re.IGNORECASE
)

EXCLUDED_LABEL_PATTERN = re.compile(
    r"\b(voltage|speed|rpm|frequency|"
    r"sweep|diameter|current|amp|"
    r"model|serial|year)\b",
    re.IGNORECASE
)


def extract_wattage_candidates(ocr_results):

    candidates = []

    for result in ocr_results:

        text = str(result[1]).strip()
        confidence = float(result[2])

        if not text:
            continue

        # Avoid interpreting unrelated measurements as wattage.
        if EXCLUDED_LABEL_PATTERN.search(text):
            if not POWER_LABEL_PATTERN.search(text):
                continue

        matches = list(WATTAGE_PATTERN.finditer(text))

        for match in matches:

            try:
                number = float(
                    match.group(1).replace(",", ".")
                )
            except ValueError:
                continue

            unit = re.sub(
                r"\s+",
                "",
                match.group(2).lower()
            )

            wattage = (
                number * 1000
                if unit.startswith("k")
                else number
            )

            if not 1 <= wattage <= 20000:
                continue

            # Label-based candidates receive priority.
            label_found = bool(
                POWER_LABEL_PATTERN.search(text)
            )

            candidate = {
                "wattage": round(wattage, 2),
                "unit": "W",
                "source_text": match.group(0),
                "ocr_confidence": round(confidence, 3),
                "label_match": label_found
            }

            if not any(
                existing["wattage"] == candidate["wattage"]
                and existing["source_text"] == candidate["source_text"]
                for existing in candidates
            ):
                candidates.append(candidate)

    candidates.sort(
        key=lambda item: (
            item["label_match"],
            item["ocr_confidence"]
        ),
        reverse=True
    )

    return candidates


# --------------------------------------------------
# Lightweight image preprocessing
# --------------------------------------------------

def prepare_ocr_image(image):

    image = ImageOps.exif_transpose(image)
    image = image.convert("RGB")

    max_dimension = 1600

    if max(image.size) > max_dimension:
        image.thumbnail(
            (max_dimension, max_dimension),
            Image.Resampling.LANCZOS
        )

    elif max(image.size) < 1000:

        new_size = (
            int(image.width * 1.5),
            int(image.height * 1.5)
        )

        image = image.resize(
            new_size,
            Image.Resampling.LANCZOS
        )

    image = ImageOps.grayscale(image)
    image = ImageOps.autocontrast(image)

    return image


# --------------------------------------------------
# OCR processing
# --------------------------------------------------

def read_ocr_data(image, page_mode, timeout=10):

    config = (
        f"--oem 1 --psm {page_mode} "
        "-c preserve_interword_spaces=1"
    )

    return pytesseract.image_to_data(
        image,
        output_type=pytesseract.Output.DICT,
        config=config,
        timeout=timeout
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

    # First attempt: standard appliance label recognition.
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

    # Targeted fallback: retry only if wattage is missing.
    if not candidates:

        enhanced_image = ImageEnhance.Contrast(
            prepared_image
        ).enhance(1.5)

        fallback_data = read_ocr_data(
            enhanced_image,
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
