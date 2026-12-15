
import re

import pytesseract
from PIL import Image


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
    image = Image.fromarray(image_array)

    ocr_data = pytesseract.image_to_data(
        image,
        output_type=pytesseract.Output.DICT,
        config="--oem 1 --psm 6"
    )

    grouped_words = {}

    for index, word in enumerate(ocr_data["text"]):
        word = word.strip()

        if not word:
            continue

        try:
            confidence = float(ocr_data["conf"][index])
        except (ValueError, TypeError):
            continue

        if confidence < 0:
            continue

        line_key = (
            ocr_data["block_num"][index],
            ocr_data["par_num"][index],
            ocr_data["line_num"][index]
        )

        if line_key not in grouped_words:
            grouped_words[line_key] = {
                "words": [],
                "confidences": []
            }

        grouped_words[line_key]["words"].append(word)
        grouped_words[line_key]["confidences"].append(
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
            average_confidence, 3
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

    candidates = extract_wattage_candidates(
        ocr_results
    )

    return {
        "extracted_text": extracted_lines,
        "wattage_candidates": candidates
    }
