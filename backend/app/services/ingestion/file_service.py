import hashlib
import os
import re
import uuid
from pathlib import Path
from typing import Tuple

from fastapi import HTTPException, UploadFile, status

from app.core.config import get_settings


SAFE_NAME_RE = re.compile(r"[^a-zA-Z0-9._-]+")


def sanitize_filename(filename: str) -> str:
    """Strip directory components and unsafe characters to prevent path traversal."""
    base = os.path.basename(filename or "upload.log")
    cleaned = SAFE_NAME_RE.sub("_", base).strip("._")
    return cleaned or "upload.log"


async def validate_and_store_upload(file: UploadFile) -> Tuple[str, str, bytes, str, str]:
    """Validate file extension and size, compute SHA-256, and store safely."""
    settings = get_settings()
    orig_name = sanitize_filename(file.filename or "upload.log")
    ext = Path(orig_name).suffix.lower()

    if ext not in settings.ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file format '{ext}'. Allowed: {', '.join(settings.ALLOWED_EXTENSIONS)}",
        )

    raw_bytes = await file.read()
    if len(raw_bytes) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Uploaded file '{orig_name}' is empty.",
        )

    if len(raw_bytes) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File '{orig_name}' exceeds maximum size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
        )

    sha256 = hashlib.sha256(raw_bytes).hexdigest()
    stored_name = f"{uuid.uuid4().hex}{ext}"
    dest = settings.upload_path / stored_name
    dest.write_bytes(raw_bytes)

    return orig_name, stored_name, raw_bytes, sha256, (file.content_type or "text/plain")
