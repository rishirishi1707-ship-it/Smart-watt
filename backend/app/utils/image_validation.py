from io import BytesIO

import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError


MAX_IMAGE_SIZE = 5 * 1024 * 1024  # 5 MB
MAX_IMAGE_PIXELS = 20_000_000

ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}


def load_validated_image(uploaded_file):
    image_data = uploaded_file.read(MAX_IMAGE_SIZE + 1)

    if not image_data:
        raise ValueError("Please upload an image.")

    if len(image_data) > MAX_IMAGE_SIZE:
        raise ValueError("Image size must not exceed 5 MB.")

    try:
        with Image.open(BytesIO(image_data)) as image:

            if image.format not in ALLOWED_FORMATS:
                raise ValueError(
                    "Only JPG, PNG and WEBP images are supported."
                )

            if image.width * image.height > MAX_IMAGE_PIXELS:
                raise ValueError("Image resolution is too large.")

            image = ImageOps.exif_transpose(image)
            image.load()

            return np.array(image.convert("RGB"))

    except (UnidentifiedImageError, OSError):
        raise ValueError("Invalid or unreadable image.")