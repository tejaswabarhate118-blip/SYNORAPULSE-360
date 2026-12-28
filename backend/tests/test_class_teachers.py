"""Authorization and validation tests for Class Teacher Management endpoints."""

from __future__ import annotations

import sys
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from main import app

client = TestClient(app)


def test_class_teacher_admin_endpoints_require_auth():
    assert client.get("/api/admin/class-teachers").status_code == 401
    assert (
        client.post(
            "/api/admin/class-teachers",
            json={
                "teacher_uid": "t1",
                "department": "Computer Science and Engineering (CSE)",
                "engineering_year": "First Year",
                "semester": "Semester I",
                "division": "A",
            },
        ).status_code
        == 401
    )
    assert client.delete("/api/admin/class-teachers/some-id").status_code == 401


def test_teacher_my_class_requires_auth():
    assert client.get("/api/teacher/my-class").status_code == 401


def test_class_teacher_validates_division():
    res = client.post(
        "/api/admin/class-teachers",
        json={
            "teacher_uid": "t1",
            "department": "Computer Science and Engineering (CSE)",
            "engineering_year": "First Year",
            "semester": "Semester I",
            "division": "Z",
        },
    )
    assert res.status_code == 422
