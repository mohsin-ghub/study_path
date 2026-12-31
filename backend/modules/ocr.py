from io import BytesIO
from pathlib import Path
from shutil import which

import pytesseract
from PIL import Image, ImageOps

windows = Path(r"C:\Program Files\Tesseract-OCR\tesseract.exe")
if not which("tesseract") and windows.exists():
    pytesseract.pytesseract.tesseract_cmd = str(windows)


def extract_text_from_image(data):
    with Image.open(BytesIO(data), formats=["JPEG", "PNG", "WEBP"]) as image:
        if image.width * image.height > 12_000_000:
            raise ValueError("Image too large")
        gray = ImageOps.exif_transpose(image).convert("L")
        return pytesseract.image_to_string(ImageOps.autocontrast(gray), lang="eng", timeout=20).strip()
