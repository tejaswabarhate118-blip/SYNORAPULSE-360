"""Secure Class Teacher assignment & scoped class-access logic (Firebase Admin SDK)."""

from __future__ import annotations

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
ALLOWED_DIVISIONS = {"A", "B", "C", "D"}
ALLOWED_STATUSES = {"active", "inactive"}


class ClassTeacherAssignmentInput(BaseModel):
    teacher_uid: str = Field(..., min_length=2, max_length=128)
    department: str = Field(..., min_length=2, max_length=120)
    engineering_year: str = Field(..., min_length=2, max_length=40)
    semester: str = Field(..., min_length=2, max_length=40)
    division: str = Field(..., min_length=1, max_length=4)
    status: str = Field(default="active")

    @field_validator("department")
    @classmethod
    def _val_dept(cls, v: str) -> str:
        c = v.strip()
        if c not in ALLOWED_DEPARTMENTS:
            raise ValueError("Please select a valid department/branch.")
        return c

    @field_validator("engineering_year")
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

    @field_validator("status")
    @classmethod
    def _val_status(cls, v: str) -> str:
        c = v.strip().lower()
        if c not in ALLOWED_STATUSES:
            raise ValueError("Status must be 'active' or 'inactive'.")
        return c


def verify_teacher_caller(authorization_header: str | None) -> tuple[str, Any]:
    """Verify the Bearer ID token and ensure the caller has role === 'teacher'."""
    from teacher_accounts import _init_firebase_admin

    if not authorization_header or not authorization_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authentication required.")
    token = authorization_header.split(" ", 1)[1].strip()
    if not token:
        raise HTTPException(status_code=401, detail="Authentication token is missing.")

    fb_auth, db = _init_firebase_admin()
    try:
        decoded = fb_auth.verify_id_token(token)
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Invalid or expired session.") from exc

    uid = decoded.get("uid", "")
    snap = db.collection("users").document(uid).get()
    data = snap.to_dict() if snap.exists else {}
    if data.get("role") != "teacher":
        raise HTTPException(status_code=403, detail="Only teachers can access assigned class data.")
    return uid, db


def list_class_teacher_assignments(db: Any) -> list[dict[str, Any]]:
    docs = db.collection("classTeacherAssignments").stream()
    items = []
    for doc in docs:
        d = doc.to_dict() or {}
        items.append({"id": doc.id, **d})
    items.sort(key=lambda x: x.get("updatedAt", x.get("createdAt", "")), reverse=True)
    return items


def create_class_teacher_assignment(
    payload: ClassTeacherAssignmentInput,
    caller_uid: str,
    db: Any,
) -> dict[str, Any]:
    teacher_snap = db.collection("users").document(payload.teacher_uid).get()
    if not teacher_snap.exists:
        raise HTTPException(status_code=404, detail="Selected teacher account not found.")
    teacher_data = teacher_snap.to_dict() or {}
    if teacher_data.get("role") != "teacher":
        raise HTTPException(
            status_code=403,
            detail="Only users with role 'teacher' can be assigned as a class teacher.",
        )

    now = datetime.now(timezone.utc).isoformat()
    record = {
        "teacherUid": payload.teacher_uid,
        "teacherName": teacher_data.get("name", teacher_data.get("email", "")),
        "department": payload.department,
        "engineeringYear": payload.engineering_year,
        "semester": payload.semester,
        "division": payload.division,
        "assignedBy": caller_uid,
        "createdAt": now,
        "updatedAt": now,
        "status": payload.status,
    }
    _, doc_ref = db.collection("classTeacherAssignments").add(record)
    return {"id": doc_ref.id, **record}


def update_class_teacher_assignment(
    assignment_id: str,
    payload: ClassTeacherAssignmentInput,
    db: Any,
) -> dict[str, Any]:
    doc_ref = db.collection("classTeacherAssignments").document(assignment_id)
    snap = doc_ref.get()
    if not snap.exists:
        raise HTTPException(status_code=404, detail="Assignment not found.")

    teacher_snap = db.collection("users").document(payload.teacher_uid).get()
    if not teacher_snap.exists:
        raise HTTPException(status_code=404, detail="Selected teacher account not found.")
    teacher_data = teacher_snap.to_dict() or {}
    if teacher_data.get("role") != "teacher":
        raise HTTPException(
            status_code=403,
            detail="Only users with role 'teacher' can be assigned as a class teacher.",
        )

    updates = {
        "teacherUid": payload.teacher_uid,
        "teacherName": teacher_data.get("name", teacher_data.get("email", "")),
        "department": payload.department,
        "engineeringYear": payload.engineering_year,
        "semester": payload.semester,
        "division": payload.division,
        "updatedAt": datetime.now(timezone.utc).isoformat(),
        "status": payload.status,
    }
    doc_ref.update(updates)
    existing = snap.to_dict() or {}
    return {"id": assignment_id, **existing, **updates}


def delete_class_teacher_assignment(assignment_id: str, db: Any) -> dict[str, str]:
    doc_ref = db.collection("classTeacherAssignments").document(assignment_id)
    snap = doc_ref.get()
    if not snap.exists:
        raise HTTPException(status_code=404, detail="Assignment not found.")
    doc_ref.delete()
    return {"status": "deleted", "id": assignment_id}


def get_teacher_assigned_class(teacher_uid: str, db: Any) -> dict[str, Any]:
    """Return ONLY students strictly matching the teacher's active assignment(s)."""
    assign_docs = (
        db.collection("classTeacherAssignments")
        .where("teacherUid", "==", teacher_uid)
        .stream()
    )
    assignments = [
        {"id": doc.id, **(doc.to_dict() or {})}
        for doc in assign_docs
        if (doc.to_dict() or {}).get("status") == "active"
    ]

    if not assignments:
        return {"assignments": [], "students": []}

    # Collect matching students strictly by (department, engineeringYear, semester, division)
    all_students_docs = db.collection("users").where("role", "==", "student").stream()
    matched_students: dict[str, dict[str, Any]] = {}
    roll_numbers: set[str] = set()

    for doc in all_students_docs:
        d = doc.to_dict() or {}
        s_div = str(d.get("division") or "").strip().upper()
        if not s_div:
            # Students without division must never appear in a class-teacher list
            continue
        s_dept = str(d.get("department") or "").strip()
        s_year = str(d.get("engineeringYear") or "").strip()
        s_sem = str(d.get("semester") or "").strip()

        for a in assignments:
            if (
                s_dept == str(a.get("department") or "").strip()
                and s_year == str(a.get("engineeringYear") or "").strip()
                and s_sem == str(a.get("semester") or "").strip()
                and s_div == str(a.get("division") or "").strip().upper()
            ):
                roll = str(d.get("rollNumber") or "").strip().upper()
                if roll:
                    roll_numbers.add(roll)
                matched_students[doc.id] = {
                    "uid": doc.id,
                    "name": d.get("name", ""),
                    "email": d.get("email", ""),
                    "rollNumber": roll,
                    "department": s_dept,
                    "engineeringYear": s_year,
                    "semester": s_sem,
                    "division": s_div,
                    "leaves": [],
                    "marks": [],
                }
                break

    # Attach leave applications for matched students only
    if matched_students:
        leave_docs = db.collection("leaveApplications").stream()
        for ldoc in leave_docs:
            ld = ldoc.to_dict() or {}
            sid = ld.get("studentId", "")
            if sid in matched_students:
                matched_students[sid]["leaves"].append(
                    {
                        "id": ldoc.id,
                        "startDate": ld.get("startDate", ""),
                        "endDate": ld.get("endDate", ""),
                        "reason": ld.get("reason", ""),
                        "status": ld.get("status", "Pending"),
                    }
                )

    # Attach Mid-Sem & Class Test marks for matched students only
    if roll_numbers:
        roll_to_uid = {
            s["rollNumber"]: s["uid"]
            for s in matched_students.values()
            if s.get("rollNumber")
        }
        mark_docs = db.collection("studentMarks").stream()
        for mdoc in mark_docs:
            md = mdoc.to_dict() or {}
            roll = str(md.get("studentRollNumber") or "").strip().upper()
            uid = roll_to_uid.get(roll)
            if uid:
                matched_students[uid]["marks"].append(
                    {
                        "id": mdoc.id,
                        "subject": md.get("subject", ""),
                        "midSemMarks": md.get("midSemMarks", md.get("midSem", 0)),
                        "midSemMax": md.get("midSemMax", 20),
                        "classTestMarks": md.get("classTestMarks", md.get("classTest1", 0)),
                    }
                )

    students_list = sorted(
        matched_students.values(),
        key=lambda s: (s.get("rollNumber") or "", s.get("name") or ""),
    )
    return {"assignments": assignments, "students": students_list}
