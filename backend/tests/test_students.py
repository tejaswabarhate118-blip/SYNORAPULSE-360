"""Authorization and validation tests for Student Information Edit endpoints."""

from __future__ import annotations

import sys
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from main import app

client = TestClient(app)


def test_student_endpoints_require_auth():
    assert client.get("/api/admin/students").status_code == 401
    assert (
        client.patch(
            "/api/admin/students/s1",
            json={
                "name": "Student Name",
                "email": "student@campus.edu",
                "rollNumber": "CSE24-101",
                "department": "Computer Science and Engineering (CSE)",
                "engineeringYear": "First Year",
                "semester": "Semester I",
                "division": "A",
            },
        ).status_code
        == 401
    )
    assert client.get("/api/teacher/students").status_code == 401
    assert (
        client.patch("/api/teacher/students/s1", json={"name": "Student Name"}).status_code
        == 401
    )


def test_admin_student_update_validates_email_and_division():
    res = client.patch(
        "/api/admin/students/s1",
        json={
            "name": "Student Name",
            "email": "not-an-email",
            "rollNumber": "CSE24-101",
            "department": "Computer Science and Engineering (CSE)",
            "engineeringYear": "First Year",
            "semester": "Semester I",
            "division": "Z",
        },
    )
    assert res.status_code == 422
