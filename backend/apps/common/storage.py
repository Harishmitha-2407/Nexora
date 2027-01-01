import uuid
from pathlib import Path
from django.conf import settings


def save_private_file(uploaded_file, subfolder: str, ext: str) -> str:
    """Save an uploaded file into private non-public storage and return relative path."""
    target_dir = Path(settings.PRIVATE_MEDIA_ROOT) / subfolder
    target_dir.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid.uuid4()}{ext}"
    full_path = target_dir / filename
    uploaded_file.seek(0)
    with open(full_path, "wb") as dest:
        for chunk in uploaded_file.chunks():
            dest.write(chunk)
    uploaded_file.seek(0)
    return f"{subfolder}/{filename}"


def save_private_bytes(content: bytes, subfolder: str, filename: str) -> str:
    target_dir = Path(settings.PRIVATE_MEDIA_ROOT) / subfolder
    target_dir.mkdir(parents=True, exist_ok=True)
    full_path = target_dir / filename
    with open(full_path, "wb") as dest:
        dest.write(content)
    return f"{subfolder}/{filename}"


def get_private_file_path(relative_path: str) -> Path:
    base = Path(settings.PRIVATE_MEDIA_ROOT).resolve()
    candidate = (base / relative_path).resolve()
    if not candidate.is_relative_to(base) or candidate == base:
        raise ValueError("Invalid private media path traversal attempt.")
    return candidate

def delete_private_file(relative_path: str) -> None:
    if not relative_path:
        return
    try:
        path = get_private_file_path(relative_path)
        if path.exists() and path.is_file():
            path.unlink()
    except ValueError:
        pass
