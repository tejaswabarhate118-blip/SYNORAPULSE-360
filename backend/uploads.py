"""Secure Cloudinary file upload endpoint helper (credentials stay backend-only)."""

from __future__ import annotations

import os
from typing import Any

from fastapi import HTTPException, UploadFile

from teacher_accounts import _init_firebase_admin

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".jpg", ".jpeg", ".png"}
MAX_UPLOAD_MB = int(os.getenv("MAX_UPLOAD_MB", "10"))
MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024

_ADMIN_ONLY_PREFIXES = {"notices"}
_STAFF_ONLY_PREFIXES = {"events", "event-posters", "subject-notices"}
_ANY_AUTH_PREFIXES = {"leave-documents", "teacher-leave-documents", "lost-found"}


def _get_cloudinary_config() -> dict[str, str]:
    cloud_name = os.getenv("CLOUDINARY_CLOUD_NAME", "").strip()
    api_key = os.getenv("CLOUDINARY_API_KEY", "").strip()
    api_secret = os.getenv("CLOUDINARY_API_SECRET", "").strip()
    if not cloud_name or not api_key or not api_secret:
        raise HTTPException(
            status_code=503,
            detail=(
                "File upload service is not configured yet. Please set "
                "CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET "
                "in backend/.env."
            ),
        )
    return {
        "cloud_name": cloud_name,
        "api_key": api_key,
        "api_secret": api_secret,
    }


def _verify_authenticated_user(authorization_header: str | None) -> tuple[str, str]:
    """Verify Firebase ID token and return (uid, actual_firestore_role)."""
    if not authorization_header or not authorization_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authentication required to upload files.")

    token = authorization_header.split(" ", 1)[1].strip()
    if not token:
        raise HTTPException(status_code=401, detail="Authentication token is missing.")

    fb_auth, db = _init_firebase_admin()
    try:
        decoded = fb_auth.verify_id_token(token)
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Invalid or expired session. Please sign in again.") from exc

    uid = decoded.get("uid", "")
    if not uid:
        raise HTTPException(status_code=401, detail="Unable to verify user identity.")

    snap = db.collection("users").document(uid).get()
    data = snap.to_dict() if snap.exists else {}
    role = str(data.get("role") or "student")
    return uid, role


def _authorize_folder(folder_prefix: str, uid: str, role: str) -> str:
    """Validate upload folder prefix against the caller's actual Firestore role."""
    clean = folder_prefix.strip().strip("/").replace("\\", "/")
    top = clean.split("/", 1)[0] if clean else "general"

    if top in _ADMIN_ONLY_PREFIXES:
        if role != "admin":
            raise HTTPException(
                status_code=403,
                detail="Only administrators can upload notice attachments.",
            )
        return f"synorapulse-360/{top}"

    if top in _STAFF_ONLY_PREFIXES:
        if role not in ("admin", "teacher"):
            raise HTTPException(
                status_code=403,
                detail="Only administrators or teachers can upload to this folder.",
            )
        return f"synorapulse-360/{top}/{uid}"

    if top in _ANY_AUTH_PREFIXES:
        return f"synorapulse-360/{top}/{uid}"

    return f"synorapulse-360/other/{uid}"


async def handle_cloudinary_upload(
    file: UploadFile,
    folder: str,
    authorization_header: str | None,
) -> dict[str, Any]:
    """Validate caller, file type/size, and upload securely to Cloudinary."""
    uid, role = _verify_authenticated_user(authorization_header)
    target_folder = _authorize_folder(folder, uid, role)
    cfg = _get_cloudinary_config()

    filename = (file.filename or "").strip()
    if not filename:
        raise HTTPException(status_code=400, detail="Missing uploaded file name.")

    ext = os.path.splitext(filename)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Allowed: PDF, DOCX, JPG, JPEG, PNG.",
        )

    contents = await file.read()
    size = len(contents)
    if size == 0:
        raise HTTPException(status_code=400, detail="The selected file is empty.")
    if size > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds the {MAX_UPLOAD_MB} MB upload limit.",
        )

    try:
        import cloudinary
        import cloudinary.uploader
    except ImportError as exc:
        raise HTTPException(
            status_code=503,
            detail="Cloudinary SDK is not installed on the backend server.",
        ) from exc

    cloudinary.config(
        cloud_name=cfg["cloud_name"],
        api_key=cfg["api_key"],
        api_secret=cfg["api_secret"],
        secure=True,
    )

    resource_type = "image" if ext in {".jpg", ".jpeg", ".png"} else "raw"
    try:
        result = cloudinary.uploader.upload(
            contents,
            folder=target_folder,
            resource_type=resource_type,
            use_filename=True,
            unique_filename=True,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Cloudinary upload failed: {type(exc).__name__}",
        ) from exc

    return {
        "secure_url": result.get("secure_url", ""),
        "public_id": result.get("public_id", ""),
        "filename": filename,
        "file_type": ext.lstrip(".").upper(),
        "file_size": size,
    }
