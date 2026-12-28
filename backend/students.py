"""Secure Admin & Class-Teacher Student Information Management (Firebase Admin SDK)."""

from __future__ import annotations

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
ALLOWED_DIVISIONS = {"", "A", "B", "C", "D"}
_EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")


class AdminUpdateStudentInput(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=160)
    rollNumber: str = Field(..., min_length=1, max_length=60)
    department: str = Field(..., min_length=2, max_length=120)
    engineeringYear: str = Field(..., min_length=2, max_length=40)
    semester: str = Field(..., min_length=2, max_length=40)
    division: str = Field(default="", max_length=4)
    phone: str = Field(default="", max_length=30)
    address: str = Field(default="", max_length=300)
    parentName: str = Field(default="", max_length=120)
    parentPhone: str = Field(default="", max_length=30)

    @field_validator("email")
    @classmethod
    def _val_email(cls, v: str) -> str:
        c = v.strip().lower()
        if not _EMAIL_RE.match(c):
            raise ValueError("Please enter a valid email address.")
        return c

    @field_validator("department")
    @classmethod
    def _val_dept(cls, v: str) -> str:
        c = v.strip()
        if c not in ALLOWED_DEPARTMENTS:
            raise ValueError("Please select a valid department/branch.")
        return c

    @field_validator("engineeringYear")
    @classmethod
    def _val_year(cls, v: str) -> str:
        c = v.strip()
        if c not in ALLOWED_YEARS:
            raise ValueError("Please select a valid engineering year.")
        return c

    @field_validator("semester")
    @classmethod
    def _val_sem(cls, v: str) -> str:
        c = v.strip()
        if c not in ALLOWED_SEMESTERS:
            raise ValueError("Please select a valid semester.")
        return c

    @field_validator("division")
    @classmethod
    def _val_div(cls, v: str) -> str:
        c = v.strip().upper()
        if c not in ALLOWED_DIVISIONS:
            raise ValueError("Division must be A, B, C, or D.")
        return c

    @field_validator("name", "rollNumber", "phone", "address", "parentName", "parentPhone")
    @classmethod
    def _strip_text(cls, v: str) -> str:
        return v.strip()


class TeacherUpdateStudentInput(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(default="", max_length=30)
    address: str = Field(default="", max_length=300)
    parentName: str = Field(default="", max_length=120)
    parentPhone: str = Field(default="", max_length=30)

    @field_validator("name", "phone", "address", "parentName", "parentPhone")
    @classmethod
    def _strip_text(cls, v: str) -> str:
        return v.strip()


def _serialize_student(uid: str, d: dict[str, Any]) -> dict[str, Any]:
    return {
        "uid": uid,
        "name": d.get("name", ""),
        "email": d.get("email", ""),
        "role": "student",
        "rollNumber": d.get("rollNumber", ""),
        "department": d.get("department", ""),
        "engineeringYear": d.get("engineeringYear", ""),
        "semester": d.get("semester", ""),
        "division": d.get("division", ""),
        "phone": d.get("phone", ""),
        "address": d.get("address", ""),
        "parentName": d.get("parentName", ""),
        "parentPhone": d.get("parentPhone", ""),
        "editHistory": d.get("editHistory", []) if isinstance(d.get("editHistory"), list) else [],
    }


def _get_active_assignments(teacher_uid: str, db: Any) -> list[dict[str, Any]]:
    docs = (
        db.collection("classTeacherAssignments")
        .where("teacherUid", "==", teacher_uid)
        .stream()
    )
    return [
        doc.to_dict() or {}
        for doc in docs
        if (doc.to_dict() or {}).get("status") == "active"
    ]


def _matches_any_assignment(student: dict[str, Any], assignments: list[dict[str, Any]]) -> bool:
    s_div = str(student.get("division") or "").strip().upper()
    if not s_div:
        return False
    s_dept = str(student.get("department") or "").strip()
    s_year = str(student.get("engineeringYear") or "").strip()
    s_sem = str(student.get("semester") or "").strip()

    for a in assignments:
        if (
            s_dept == str(a.get("department") or "").strip()
            and s_year == str(a.get("engineeringYear") or "").strip()
            and s_sem == str(a.get("semester") or "").strip()
            and s_div == str(a.get("division") or "").strip().upper()
        ):
            return True
    return False


def list_all_students(db: Any) -> list[dict[str, Any]]:
    docs = db.collection("users").where("role", "==", "student").stream()
    students = [_serialize_student(doc.id, doc.to_dict() or {}) for doc in docs]
    students.sort(key=lambda s: (s.get("rollNumber") or "", s.get("name") or "").lower() if False else (s.get("rollNumber") or "", (s.get("name") or "").lower()))
    return students


def list_teacher_students(teacher_uid: str, db: Any) -> dict[str, Any]:
    assignments = _get_active_assignments(teacher_uid, db)
    if not assignments:
        return {"assignments": [], "students": []}

    docs = db.collection("users").where("role", "==", "student").stream()
    matched = []
    for doc in docs:
        d = doc.to_dict() or {}
        if _matches_any_assignment(d, assignments):
            matched.append(_serialize_student(doc.id, d))
    matched.sort(key=lambda s: (s.get("rollNumber") or "", (s.get("name") or "").lower()))
    return {"assignments": assignments, "students": matched}


def _append_audit(existing: dict[str, Any], updates: dict[str, Any], caller_uid: str, role: str) -> dict[str, Any]:
    changed = [
        k for k, v in updates.items()
        if str(existing.get(k, "")) != str(v)
    ]
    history = existing.get("editHistory", [])
    if not isinstance(history, list):
        history = []
    entry = {
        "editedBy": caller_uid,
        "editedByRole": role,
        "editedAt": datetime.now(timezone.utc).isoformat(),
        "changedFields": changed,
    }
    return {
        **updates,
        "editHistory": [entry, *history][:25],
    }


def admin_update_student(
    student_uid: str,
    payload: AdminUpdateStudentInput,
    caller_uid: str,
    fb_auth: Any,
    db: Any,
) -> dict[str, Any]:
    doc_ref = db.collection("users").document(student_uid)
    snap = doc_ref.get()
    if not snap.exists:
        raise HTTPException(status_code=404, detail="Student account not found.")
    existing = snap.to_dict() or {}
    if existing.get("role") != "student":
        raise HTTPException(status_code=403, detail="Only student accounts can be edited here.")

    old_email = (existing.get("email") or "").strip().lower()
    auth_updates: dict[str, Any] = {"display_name": payload.name}
    if payload.email != old_email:
        auth_updates["email"] = payload.email

    try:
        fb_auth.update_user(student_uid, **auth_updates)
    except fb_auth.EmailAlreadyExistsError as exc:
        raise HTTPException(status_code=409, detail="Another account already uses this email.") from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail="Could not update student login email.") from exc

    raw_updates = {
        "name": payload.name,
        "email": payload.email,
        "rollNumber": payload.rollNumber.upper(),
        "department": payload.department,
        "engineeringYear": payload.engineeringYear,
        "semester": payload.semester,
        "division": payload.division,
        "phone": payload.phone,
        "address": payload.address,
        "parentName": payload.parentName,
        "parentPhone": payload.parentPhone,
    }
    final_updates = _append_audit(existing, raw_updates, caller_uid, "admin")
    doc_ref.update(final_updates)
    return _serialize_student(student_uid, {**existing, **final_updates})


def teacher_update_student(
    student_uid: str,
    payload: TeacherUpdateStudentInput,
    teacher_uid: str,
    db: Any,
) -> dict[str, Any]:
    assignments = _get_active_assignments(teacher_uid, db)
    if not assignments:
        raise HTTPException(status_code=403, detail="You have no active class-teacher assignment.")

    doc_ref = db.collection("users").document(student_uid)
    snap = doc_ref.get()
    if not snap.exists:
        raise HTTPException(status_code=404, detail="Student account not found.")
    existing = snap.to_dict() or {}
    if existing.get("role") != "student":
        raise HTTPException(status_code=403, detail="Only student profiles can be edited here.")
    if not _matches_any_assignment(existing, assignments):
        raise HTTPException(
            status_code=403,
            detail="You can only edit students belonging to your assigned class.",
        )

    raw_updates = {
        "name": payload.name,
        "phone": payload.phone,
        "address": payload.address,
        "parentName": payload.parentName,
        "parentPhone": payload.parentPhone,
    }
    final_updates = _append_audit(existing, raw_updates, teacher_uid, "teacher")
    doc_ref.update(final_updates)
    return _serialize_student(student_uid, {**existing, **final_updates})
