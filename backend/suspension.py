"""Admin-controlled suspension management backend logic (Firebase Admin SDK)."""

from __future__ import annotations

import re
from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException
from pydantic import BaseModel, Field, field_validator

_ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


class SuspendUserInput(BaseModel):
    reason: str = Field(..., min_length=3, max_length=300)
    start_date: str = Field(...)
    end_date: str = Field(...)
    admin_remark: str = Field(default="", max_length=500)

    @field_validator("start_date", "end_date")
    @classmethod
    def _validate_date(cls, value: str) -> str:
        cleaned = value.strip()
        if not _ISO_DATE_RE.match(cleaned):
            raise ValueError("Dates must use YYYY-MM-DD format.")
        return cleaned

    @field_validator("reason", "admin_remark")
    @classmethod
    def _strip_text(cls, value: str) -> str:
        return value.strip()


class ExtendSuspensionInput(BaseModel):
    end_date: str = Field(...)
    admin_remark: str = Field(default="", max_length=500)

    @field_validator("end_date")
    @classmethod
    def _validate_date(cls, value: str) -> str:
        cleaned = value.strip()
        if not _ISO_DATE_RE.match(cleaned):
            raise ValueError("End date must use YYYY-MM-DD format.")
        return cleaned

    @field_validator("admin_remark")
    @classmethod
    def _strip_text(cls, value: str) -> str:
        return value.strip()


class LiftSuspensionInput(BaseModel):
    admin_remark: str = Field(default="", max_length=500)

    @field_validator("admin_remark")
    @classmethod
    def _strip_text(cls, value: str) -> str:
        return value.strip()


def _serialize_user(uid: str, data: dict[str, Any]) -> dict[str, Any]:
    return {
        "uid": uid,
        "name": data.get("name", ""),
        "email": data.get("email", ""),
        "role": data.get("role", ""),
        "department": data.get("department", ""),
        "engineeringYear": data.get("engineeringYear", ""),
        "semester": data.get("semester", ""),
        "division": data.get("division", ""),
        "designation": data.get("designation", ""),
        "rollNumber": data.get("rollNumber", ""),
        "employeeId": data.get("employeeId", ""),
        "accountStatus": data.get("accountStatus", "active"),
        "suspensionReason": data.get("suspensionReason", ""),
        "suspensionStartDate": data.get("suspensionStartDate", ""),
        "suspensionEndDate": data.get("suspensionEndDate", ""),
        "suspensionAdminRemark": data.get("suspensionAdminRemark", ""),
        "suspendedAt": data.get("suspendedAt", ""),
        "suspendedBy": data.get("suspendedBy", ""),
        "suspensionHistory": data.get("suspensionHistory", []) if isinstance(data.get("suspensionHistory"), list) else [],
    }


def list_managed_users(db: Any, role: str | None = None) -> list[dict[str, Any]]:
    """Return student and/or teacher profiles for admin suspension management."""
    if role in ("student", "teacher"):
        docs = db.collection("users").where("role", "==", role).stream()
    elif role is not None:
        raise HTTPException(status_code=400, detail="Role filter must be 'student' or 'teacher'.")
    else:
        docs = db.collection("users").stream()
    users: list[dict[str, Any]] = []
    for doc in docs:
        data = doc.to_dict() or {}
        if data.get("role") not in ("student", "teacher"):
            continue
        users.append(_serialize_user(doc.id, data))
    users.sort(key=lambda u: (u.get("role", ""), u.get("name", "").lower()))
    return users


def suspend_user(
    target_uid: str,
    payload: SuspendUserInput,
    caller_uid: str,
    db: Any,
) -> dict[str, Any]:
    """Suspend a student or teacher account without changing their role or deleting data."""
    if payload.end_date < payload.start_date:
        raise HTTPException(
            status_code=400,
            detail="Suspension end date cannot be earlier than the start date.",
        )

    doc_ref = db.collection("users").document(target_uid)
    snap = doc_ref.get()
    if not snap.exists:
        raise HTTPException(status_code=404, detail="User account not found.")

    existing = snap.to_dict() or {}
    if existing.get("role") == "admin":
        raise HTTPException(
            status_code=403,
            detail="Administrator accounts cannot be suspended.",
        )

    now = datetime.now(timezone.utc).isoformat()
    history = existing.get("suspensionHistory", [])
    if not isinstance(history, list):
        history = []

    entry = {
        "action": "Suspended",
        "reason": payload.reason,
        "startDate": payload.start_date,
        "endDate": payload.end_date,
        "adminRemark": payload.admin_remark,
        "performedAt": now,
        "performedBy": caller_uid,
    }
    updated_history = [entry, *history]

    updates = {
        "accountStatus": "suspended",
        "suspensionReason": payload.reason,
        "suspensionStartDate": payload.start_date,
        "suspensionEndDate": payload.end_date,
        "suspensionAdminRemark": payload.admin_remark,
        "suspendedAt": now,
        "suspendedBy": caller_uid,
        "suspensionHistory": updated_history,
    }
    doc_ref.update(updates)
    return _serialize_user(target_uid, {**existing, **updates})


def extend_suspension(
    target_uid: str,
    payload: ExtendSuspensionInput,
    caller_uid: str,
    db: Any,
) -> dict[str, Any]:
    """Extend an existing student or teacher suspension end date."""
    doc_ref = db.collection("users").document(target_uid)
    snap = doc_ref.get()
    if not snap.exists:
        raise HTTPException(status_code=404, detail="User account not found.")

    existing = snap.to_dict() or {}
    if existing.get("role") == "admin":
        raise HTTPException(
            status_code=403,
            detail="Administrator accounts cannot be modified here.",
        )
    if existing.get("accountStatus") != "suspended":
        raise HTTPException(
            status_code=400,
            detail="This user does not have an active or scheduled suspension to extend.",
        )

    start_date = existing.get("suspensionStartDate", "")
    if start_date and payload.end_date < start_date:
        raise HTTPException(
            status_code=400,
            detail="New end date cannot be earlier than the suspension start date.",
        )

    now = datetime.now(timezone.utc).isoformat()
    history = existing.get("suspensionHistory", [])
    if not isinstance(history, list):
        history = []

    remark = payload.admin_remark or existing.get("suspensionAdminRemark", "")
    entry = {
        "action": "Extended",
        "reason": existing.get("suspensionReason", ""),
        "startDate": start_date,
        "endDate": payload.end_date,
        "previousEndDate": existing.get("suspensionEndDate", ""),
        "adminRemark": remark,
        "performedAt": now,
        "performedBy": caller_uid,
    }
    updated_history = [entry, *history]

    updates = {
        "suspensionEndDate": payload.end_date,
        "suspensionAdminRemark": remark,
        "suspensionHistory": updated_history,
    }
    doc_ref.update(updates)
    return _serialize_user(target_uid, {**existing, **updates})


def lift_suspension(
    target_uid: str,
    payload: LiftSuspensionInput,
    caller_uid: str,
    db: Any,
) -> dict[str, Any]:
    """Lift a suspension and restore accountStatus to 'active', keeping full audit history."""
    doc_ref = db.collection("users").document(target_uid)
    snap = doc_ref.get()
    if not snap.exists:
        raise HTTPException(status_code=404, detail="User account not found.")

    existing = snap.to_dict() or {}
    if existing.get("role") == "admin":
        raise HTTPException(
            status_code=403,
            detail="Administrator accounts cannot be modified here.",
        )

    now = datetime.now(timezone.utc).isoformat()
    history = existing.get("suspensionHistory", [])
    if not isinstance(history, list):
        history = []

    entry = {
        "action": "Lifted",
        "reason": existing.get("suspensionReason", ""),
        "startDate": existing.get("suspensionStartDate", ""),
        "endDate": existing.get("suspensionEndDate", ""),
        "adminRemark": payload.admin_remark,
        "performedAt": now,
        "performedBy": caller_uid,
    }
    updated_history = [entry, *history]

    updates = {
        "accountStatus": "active",
        "suspensionReason": "",
        "suspensionStartDate": "",
        "suspensionEndDate": "",
        "suspensionAdminRemark": payload.admin_remark,
        "suspendedAt": "",
        "suspendedBy": "",
        "suspensionHistory": updated_history,
    }
    doc_ref.update(updates)
    return _serialize_user(target_uid, {**existing, **updates})
