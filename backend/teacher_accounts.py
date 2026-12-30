"""Secure Firebase Admin SDK endpoint logic for creating and listing teacher accounts."""

from __future__ import annotations

import json
import os
import re
from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException
from pydantic import BaseModel, Field, field_validator

ALLOWED_DEPARTMENTS = {
    "Computer Science and Engineering (CSE)",
    "Information Technology (IT)",
    "Artificial Intelligence and Machine Learning (AI & ML)",
    "Artificial Intelligence and Data Science (AI & DS)",
    "Electronics and Telecommunication Engineering (ENTC)",
}

ALLOWED_YEARS = {"First Year", "Second Year", "Third Year", "Final Year"}
ALLOWED_SEMESTERS = {
    "Semester I",
    "Semester II",
    "Semester III",
    "Semester IV",
    "Semester V",
    "Semester VI",
    "Semester VII",
    "Semester VIII",
}

_EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")


class CreateTeacherInput(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=160)
    temporary_password: str = Field(..., min_length=8, max_length=128)
    department: str = Field(..., min_length=2, max_length=120)
    engineering_year: str = Field(..., min_length=2, max_length=40)
    semester: str = Field(..., min_length=2, max_length=40)
    subjects: list[str] = Field(..., min_length=1, max_length=25)
    designation: str = Field(..., min_length=2, max_length=100)
    employee_id: str = Field(..., min_length=2, max_length=60)
    phone: str = Field(default="", max_length=30)

    @field_validator("email")
    @classmethod
    def _validate_email(cls, value: str) -> str:
        normalized = value.strip().lower()
        if not _EMAIL_RE.match(normalized):
            raise ValueError("Please enter a valid email address.")
        return normalized

    @field_validator("temporary_password")
    @classmethod
    def _validate_password(cls, value: str) -> str:
        if len(value) < 8:
            raise ValueError("Temporary password must be at least 8 characters long.")
        if not re.search(r"[A-Z]", value):
            raise ValueError("Temporary password must include at least one uppercase letter.")
        if not re.search(r"[a-z]", value):
            raise ValueError("Temporary password must include at least one lowercase letter.")
        if not re.search(r"\d", value):
            raise ValueError("Temporary password must include at least one number.")
        return value

    @field_validator("department")
    @classmethod
    def _validate_department(cls, value: str) -> str:
        cleaned = value.strip()
        if cleaned not in ALLOWED_DEPARTMENTS:
            raise ValueError("Please select a valid department/branch.")
        return cleaned

    @field_validator("engineering_year")
    @classmethod
    def _validate_year(cls, value: str) -> str:
        cleaned = value.strip()
        if cleaned not in ALLOWED_YEARS:
            raise ValueError("Please select a valid engineering year.")
        return cleaned

    @field_validator("semester")
    @classmethod
    def _validate_semester(cls, value: str) -> str:
        cleaned = value.strip()
        if cleaned not in ALLOWED_SEMESTERS:
            raise ValueError("Please select a valid semester.")
        return cleaned

    @field_validator("subjects")
    @classmethod
    def _validate_subjects(cls, items: list[str]) -> list[str]:
        seen: set[str] = set()
        cleaned: list[str] = []
        for raw in items:
            s = str(raw).strip()
            if s and s.lower() not in seen:
                seen.add(s.lower())
                cleaned.append(s)
        if not cleaned:
            raise ValueError("Please select or add at least one subject.")
        return cleaned

    @field_validator("name", "designation", "employee_id", "phone")
    @classmethod
    def _strip_text(cls, value: str) -> str:
        return value.strip()


def _init_firebase_admin():
    """Initialize Firebase Admin SDK from backend environment variables only."""
    try:
        import firebase_admin
        from firebase_admin import auth, credentials, firestore
    except ImportError as exc:
        raise HTTPException(
            status_code=503,
            detail="Teacher account creation service is unavailable right now.",
        ) from exc

    if not firebase_admin._apps:
        cred_json = os.getenv("FIREBASE_SERVICE_ACCOUNT_JSON", "").strip()
        cred_path = (
            os.getenv("FIREBASE_SERVICE_ACCOUNT_PATH", "").strip()
            or os.getenv("GOOGLE_APPLICATION_CREDENTIALS", "").strip()
        )
        try:
            if cred_json:
                cred = credentials.Certificate(json.loads(cred_json))
                firebase_admin.initialize_app(cred)
            elif cred_path and os.path.isfile(cred_path):
                cred = credentials.Certificate(cred_path)
                firebase_admin.initialize_app(cred)
            elif (
                os.getenv("K_SERVICE")
                or os.getenv("GOOGLE_CLOUD_PROJECT")
                or os.getenv("USE_FIREBASE_ADC", "").lower() == "true"
            ):
                # Automatically use Cloud Run / GCP Application Default Credentials (no key file needed)
                project_id = (
                    os.getenv("FIREBASE_PROJECT_ID")
                    or os.getenv("GOOGLE_CLOUD_PROJECT")
                    or None
                )
                options = {"projectId": project_id} if project_id else None
                firebase_admin.initialize_app(credentials.ApplicationDefault(), options=options)
            else:
                raise HTTPException(
                    status_code=503,
                    detail="Account provisioning is not yet configured on the server. Please contact the system administrator.",
                )
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(
                status_code=503,
                detail="Account provisioning service could not be initialized.",
            ) from exc

    return auth, firestore.client()


def verify_admin_caller(authorization_header: str | None) -> tuple[str, Any, Any]:
    """Verify the Bearer ID token and ensure the caller has role === 'admin'."""
    if not authorization_header or not authorization_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authentication required.")

    token = authorization_header.split(" ", 1)[1].strip()
    if not token:
        raise HTTPException(status_code=401, detail="Authentication token is missing.")

    fb_auth, db = _init_firebase_admin()

    try:
        decoded = fb_auth.verify_id_token(token)
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Invalid or expired session. Please sign in again.") from exc

    caller_uid = decoded.get("uid", "")
    if not caller_uid:
        raise HTTPException(status_code=401, detail="Unable to verify user identity.")

    snap = db.collection("users").document(caller_uid).get()
    caller_data = snap.to_dict() if snap.exists else {}
    if caller_data.get("role") != "admin":
        raise HTTPException(
            status_code=403,
            detail="Only administrators are authorized to manage teacher accounts.",
        )

    return caller_uid, fb_auth, db


def create_teacher_account(payload: CreateTeacherInput, caller_uid: str, fb_auth: Any, db: Any) -> dict[str, Any]:
    """Create a Firebase Auth teacher user and matching Firestore users/{uid} document."""
    try:
        existing = fb_auth.get_user_by_email(payload.email)
        if existing:
            raise HTTPException(
                status_code=409,
                detail="An account with this email address already exists.",
            )
    except HTTPException:
        raise
    except fb_auth.UserNotFoundError:
        pass
    except Exception:
        pass

    try:
        user_record = fb_auth.create_user(
            email=payload.email,
            password=payload.temporary_password,
            display_name=payload.name,
            disabled=False,
        )
    except fb_auth.EmailAlreadyExistsError as exc:
        raise HTTPException(
            status_code=409,
            detail="An account with this email address already exists.",
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Could not create the teacher account. Please try again.",
        ) from exc

    created_at = datetime.now(timezone.utc).isoformat()
    profile = {
        "name": payload.name,
        "email": payload.email,
        "role": "teacher",
        "department": payload.department,
        "engineeringYear": payload.engineering_year,
        "semester": payload.semester,
        "subjects": payload.subjects,
        "designation": payload.designation,
        "employeeId": payload.employee_id,
        "phone": payload.phone,
        "mobileNumber": payload.phone,
        "status": "Active",
        "mustChangePassword": True,
        "createdAt": created_at,
        "createdBy": caller_uid,
    }

    # Never store plain-text passwords in Firestore.
    try:
        db.collection("users").document(user_record.uid).set(profile, merge=True)
    except Exception as exc:
        try:
            fb_auth.delete_user(user_record.uid)
        except Exception:
            pass
        raise HTTPException(
            status_code=500,
            detail="Could not save the teacher profile. Please try again.",
        ) from exc

    return {"uid": user_record.uid, **profile}


ALLOWED_STATUSES = {"Active", "Disabled"}


class UpdateTeacherInput(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=160)
    department: str = Field(..., min_length=2, max_length=120)
    engineering_year: str = Field(..., min_length=2, max_length=40)
    semester: str = Field(..., min_length=2, max_length=40)
    subjects: list[str] = Field(..., min_length=1, max_length=25)
    designation: str = Field(..., min_length=2, max_length=100)
    employee_id: str = Field(..., min_length=2, max_length=60)
    phone: str = Field(default="", max_length=30)
    status: str = Field(default="Active")

    @field_validator("email")
    @classmethod
    def _validate_email(cls, value: str) -> str:
        normalized = value.strip().lower()
        if not _EMAIL_RE.match(normalized):
            raise ValueError("Please enter a valid email address.")
        return normalized

    @field_validator("department")
    @classmethod
    def _validate_department(cls, value: str) -> str:
        cleaned = value.strip()
        if cleaned not in ALLOWED_DEPARTMENTS:
            raise ValueError("Please select a valid department/branch.")
        return cleaned

    @field_validator("engineering_year")
    @classmethod
    def _validate_year(cls, value: str) -> str:
        cleaned = value.strip()
        if cleaned not in ALLOWED_YEARS:
            raise ValueError("Please select a valid engineering year.")
        return cleaned

    @field_validator("semester")
    @classmethod
    def _validate_semester(cls, value: str) -> str:
        cleaned = value.strip()
        if cleaned not in ALLOWED_SEMESTERS:
            raise ValueError("Please select a valid semester.")
        return cleaned

    @field_validator("subjects")
    @classmethod
    def _validate_subjects(cls, items: list[str]) -> list[str]:
        seen: set[str] = set()
        cleaned: list[str] = []
        for raw in items:
            s = str(raw).strip()
            if s and s.lower() not in seen:
                seen.add(s.lower())
                cleaned.append(s)
        if not cleaned:
            raise ValueError("Please select or add at least one subject.")
        return cleaned

    @field_validator("status")
    @classmethod
    def _validate_status(cls, value: str) -> str:
        cleaned = value.strip()
        if cleaned not in ALLOWED_STATUSES:
            raise ValueError("Status must be either Active or Disabled.")
        return cleaned

    @field_validator("name", "designation", "employee_id", "phone")
    @classmethod
    def _strip_text(cls, value: str) -> str:
        return value.strip()


def list_teacher_accounts(db: Any) -> list[dict[str, Any]]:
    """Return all users with role == 'teacher'."""
    docs = db.collection("users").where("role", "==", "teacher").stream()
    teachers: list[dict[str, Any]] = []
    for doc in docs:
        data = doc.to_dict() or {}
        teachers.append(
            {
                "uid": doc.id,
                "name": data.get("name", ""),
                "email": data.get("email", ""),
                "department": data.get("department", ""),
                "engineeringYear": data.get("engineeringYear", ""),
                "semester": data.get("semester", ""),
                "subjects": data.get("subjects", []),
                "designation": data.get("designation", ""),
                "employeeId": data.get("employeeId", ""),
                "phone": data.get("phone", ""),
                "mobileNumber": data.get("mobileNumber") or data.get("phone", ""),
                "status": data.get("status", "Active"),
                "createdAt": data.get("createdAt", ""),
            }
        )
    teachers.sort(key=lambda t: t.get("createdAt", ""), reverse=True)
    return teachers


def update_teacher_account(
    teacher_uid: str,
    payload: UpdateTeacherInput,
    caller_uid: str,
    fb_auth: Any,
    db: Any,
) -> dict[str, Any]:
    """Update editable fields for an existing teacher account without changing UID or role."""
    doc_ref = db.collection("users").document(teacher_uid)
    snap = doc_ref.get()
    if not snap.exists:
        raise HTTPException(status_code=404, detail="Teacher account not found.")

    existing = snap.to_dict() or {}
    if existing.get("role") != "teacher":
        raise HTTPException(
            status_code=403,
            detail="Only teacher accounts can be edited through this endpoint.",
        )

    old_email = (existing.get("email") or "").strip().lower()
    email_changed = payload.email != old_email
    auth_updates: dict[str, Any] = {
        "display_name": payload.name,
        "disabled": payload.status == "Disabled",
    }
    if email_changed:
        auth_updates["email"] = payload.email

    try:
        fb_auth.update_user(teacher_uid, **auth_updates)
    except fb_auth.EmailAlreadyExistsError as exc:
        raise HTTPException(
            status_code=409,
            detail="Another account already uses this email address.",
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Could not update the teacher login account. Please try again.",
        ) from exc

    updates = {
        "name": payload.name,
        "email": payload.email,
        "department": payload.department,
        "engineeringYear": payload.engineering_year,
        "semester": payload.semester,
        "subjects": payload.subjects,
        "designation": payload.designation,
        "employeeId": payload.employee_id,
        "phone": payload.phone,
        "mobileNumber": payload.phone,
        "status": payload.status,
        "updatedAt": datetime.now(timezone.utc).isoformat(),
        "updatedBy": caller_uid,
    }

    try:
        # Use update() so unrelated fields (createdAt, createdBy, role) are preserved intact.
        doc_ref.update(updates)
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Could not save teacher profile updates. Please try again.",
        ) from exc

    return {
        "uid": teacher_uid,
        "role": "teacher",
        "createdAt": existing.get("createdAt", ""),
        "createdBy": existing.get("createdBy", ""),
        **updates,
    }
