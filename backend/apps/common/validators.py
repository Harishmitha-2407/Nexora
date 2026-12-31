import hashlib
from pathlib import Path
from django.conf import settings
from django.core.exceptions import ValidationError


ALLOWED_RESUME_EXTENSIONS = {".pdf", ".docx"}
ALLOWED_IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp"}


def compute_sha256(uploaded_file) -> str:
    hasher = hashlib.sha256()
    uploaded_file.seek(0)
    for chunk in iter(lambda: uploaded_file.read(8192), b""):
        hasher.update(chunk)
    uploaded_file.seek(0)
    return hasher.hexdigest()


def validate_resume_file(uploaded_file) -> str:
    """Validate resume extension, size, and magic header bytes."""
    if not uploaded_file:
        raise ValidationError("No resume file provided.")

    ext = Path(uploaded_file.name).suffix.lower()
    if ext not in ALLOWED_RESUME_EXTENSIONS:
        raise ValidationError("Only PDF and DOCX resume files are allowed.")

    if uploaded_file.size > settings.MAX_RESUME_SIZE_BYTES:
        max_mb = settings.MAX_RESUME_SIZE_BYTES // (1024 * 1024)
        raise ValidationError(f"Resume file size must not exceed {max_mb} MB.")

    if uploaded_file.size == 0:
        raise ValidationError("Uploaded resume file is empty.")

    uploaded_file.seek(0)
    header = uploaded_file.read(8)
    uploaded_file.seek(0)

    if ext == ".pdf" and not header.startswith(b"%PDF"):
        raise ValidationError("Invalid PDF file signature.")
    if ext == ".docx" and not header.startswith(b"PK\x03\x04"):
        raise ValidationError("Invalid DOCX file signature.")

    return ext


def validate_image_file(uploaded_file) -> str:
    """Validate profile photo or company logo image."""
    if not uploaded_file:
        raise ValidationError("No image file provided.")

    ext = Path(uploaded_file.name).suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise ValidationError("Only PNG, JPG, JPEG, and WEBP images are allowed.")

    if uploaded_file.size > settings.MAX_LOGO_SIZE_BYTES:
        max_mb = settings.MAX_LOGO_SIZE_BYTES // (1024 * 1024)
        raise ValidationError(f"Image size must not exceed {max_mb} MB.")

    uploaded_file.seek(0)
    header = uploaded_file.read(12)
    uploaded_file.seek(0)

    is_png = header.startswith(b"\x89PNG\r\n\x1a\n")
    is_jpeg = header.startswith(b"\xff\xd8\xff")
    is_webp = header.startswith(b"RIFF") and header[8:12] == b"WEBP"

    if ext == ".png" and not is_png:
        raise ValidationError("Invalid PNG file signature.")
    if ext in {".jpg", ".jpeg"} and not is_jpeg:
        raise ValidationError("Invalid JPEG file signature.")
    if ext == ".webp" and not is_webp:
        raise ValidationError("Invalid WEBP file signature.")

    return ext
