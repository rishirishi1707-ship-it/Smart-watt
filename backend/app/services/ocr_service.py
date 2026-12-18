
import os
import re
import shutil
import time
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
# OCR configuration
# --------------------------------------------------

MAX_IMAGE_DIMENSION = 1000
OCR_TIMEOUT = 20
OCR_PAGE_MODE = 6


# --------------------------------------------------
# Wattage extraction patterns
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


# --------------------------------------------------
# Wattage extraction
# --------------------------------------------------

def extract_wattage_candidates(ocr_results):

    candidates = []

    for result in ocr_results:

        text = str(result[1]).strip()

        try:
            confidence = float(result[2])
        except (ValueError, TypeError):
            continue

        if not text:
            continue

        if EXCLUDED_LABEL_PATTERN.search(text):
            if not POWER_LABEL_PATTERN.search(text):
                continue

        matches = list(
            WATTAGE_PATTERN.finditer(text)
        )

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

            duplicate = any(
                existing["wattage"] == candidate["wattage"]
                and existing["source_text"] == candidate["source_text"]
                for existing in candidates
            )

            if not duplicate:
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
# Image preprocessing
# --------------------------------------------------

def prepare_ocr_image(image):

    # Correct image orientation.
    image = ImageOps.exif_transpose(image)

    # Convert to RGB.
    image = image.convert("RGB")

    # Preserve the previous working image size.
    max_dimension = MAX_IMAGE_DIMENSION

    if max(image.size) > max_dimension:

        image.thumbnail(
            (max_dimension, max_dimension),
            Image.Resampling.LANCZOS
        )

    # Convert to grayscale.
    image = ImageOps.grayscale(image)

    # Improve contrast.
    image = ImageOps.autocontrast(image)

    return image


# --------------------------------------------------
# Tesseract OCR processing
# --------------------------------------------------

def read_ocr_data(
    image,
    page_mode=OCR_PAGE_MODE,
    timeout=OCR_TIMEOUT
):

    config = (
        f"--oem 1 --psm {page_mode} "
        "-c preserve_interword_spaces=1"
    )

    try:

        return pytesseract.image_to_data(
            image,
            output_type=pytesseract.Output.DICT,
            config=config,
            timeout=timeout
        )

    except RuntimeError as error:

        if "timeout" in str(error).lower():

            raise RuntimeError(
                "OCR processing timed out. "
                "Please try again with a clearer image."
            ) from error

        raise


# --------------------------------------------------
# Process OCR results
# --------------------------------------------------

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

        if not line["confidences"]:
            continue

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

    total_start = time.perf_counter()

    # Check Tesseract availability.
    if (
        not _tesseract_cmd
        and not shutil.which("tesseract")
    ):
        raise RuntimeError(
            "Tesseract OCR is not installed "
            "or configured."
        )

    # Convert uploaded image to PIL.
    image = Image.fromarray(image_array)

    # ----------------------------------------------
    # Step 1: Image preprocessing
    # ----------------------------------------------

    prep_start = time.perf_counter()

    prepared_image = prepare_ocr_image(image)

    prep_time = (
        time.perf_counter() - prep_start
    )

    print(
        f"OCR preprocessing: {prep_time:.2f} seconds",
        flush=True
    )

    print(
        f"OCR image size: {prepared_image.size}",
        flush=True
    )

    # ----------------------------------------------
    # Step 2: Tesseract OCR
    # ----------------------------------------------

    ocr_start = time.perf_counter()

    try:

        ocr_data = read_ocr_data(
            prepared_image,
            page_mode=OCR_PAGE_MODE,
            timeout=OCR_TIMEOUT
        )

    except RuntimeError:

        print(
            "OCR processing failed or timed out.",
            flush=True
        )

        raise

    ocr_time = (
        time.perf_counter() - ocr_start
    )

    print(
        f"Tesseract processing: {ocr_time:.2f} seconds",
        flush=True
    )

    # ----------------------------------------------
    # Step 3: Process extracted text
    # ----------------------------------------------

    (
        extracted_text,
        ocr_results,
        overall_confidence
    ) = process_ocr_data(ocr_data)

    # ----------------------------------------------
    # Step 4: Extract wattage candidates
    # ----------------------------------------------

    candidates = extract_wattage_candidates(
        ocr_results
    )

    # ----------------------------------------------
    # Step 5: Processing statistics
    # ----------------------------------------------

    total_time = (
        time.perf_counter() - total_start
    )

    print(
        f"Overall OCR confidence: "
        f"{overall_confidence:.3f}",
        flush=True
    )

    print(
        f"Wattage candidates found: "
        f"{len(candidates)}",
        flush=True
    )

    print(
        f"Total OCR processing: "
        f"{total_time:.2f} seconds",
        flush=True
    )

    # ----------------------------------------------
    # Step 6: Return results
    # ----------------------------------------------

    return {
        "extracted_text": extracted_text,
        "wattage_candidates": candidates
    }
