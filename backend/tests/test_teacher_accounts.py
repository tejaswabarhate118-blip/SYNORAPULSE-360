"""Validation and authorization tests for the admin teacher account endpoint."""

from __future__ import annotations

import sys
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from main import app

client = TestClient(app)


def test_create_teacher_requires_auth():
    res = client.post(
        "/api/admin/teachers",
        json={
            "name": "Prof. Test",
            "email": "prof@campus.edu",
            "temporary_password": "Password1",
            "department": "Computer Science and Engineering (CSE)",
            "engineering_year": "Third Year",
            "semester": "Semester V",
            "subjects": ["Computer Networks"],
            "designation": "Assistant Professor",
            "employee_id": "FAC-001",
            "phone": "",
        },
    )
    assert res.status_code == 401


def test_list_teachers_requires_auth():
    res = client.get("/api/admin/teachers")
    assert res.status_code == 401


def test_create_teacher_validates_password_email_department_and_subjects():
    # Weak password
    res = client.post(
        "/api/admin/teachers",
        json={
            "name": "Prof. Test",
            "email": "prof@campus.edu",
            "temporary_password": "weak",
            "department": "Computer Science and Engineering (CSE)",
            "engineering_year": "Third Year",
            "semester": "Semester V",
            "subjects": ["Computer Networks"],
            "designation": "Assistant Professor",
            "employee_id": "FAC-001",
        },
    )
    assert res.status_code == 422

    # Invalid department
    res2 = client.post(
        "/api/admin/teachers",
        json={
            "name": "Prof. Test",
            "email": "prof@campus.edu",
            "temporary_password": "Password1",
            "department": "Mechanical Engineering",
            "engineering_year": "Third Year",
            "semester": "Semester V",
            "subjects": ["Computer Networks"],
            "designation": "Assistant Professor",
            "employee_id": "FAC-001",
        },
    )
    assert res2.status_code == 422

    # Empty subjects list
    res3 = client.post(
        "/api/admin/teachers",
        json={
            "name": "Prof. Test",
            "email": "prof@campus.edu",
            "temporary_password": "Password1",
            "department": "Information Technology (IT)",
            "engineering_year": "Second Year",
            "semester": "Semester IV",
            "subjects": [],
            "designation": "Assistant Professor",
            "employee_id": "FAC-002",
        },
    )
    assert res3.status_code == 422


def test_update_teacher_requires_auth():
    res = client.patch(
        "/api/admin/teachers/some-uid",
        json={
            "name": "Prof. Updated",
            "email": "prof@campus.edu",
            "department": "Computer Science and Engineering (CSE)",
            "engineering_year": "Third Year",
            "semester": "Semester V",
            "subjects": ["Computer Networks"],
            "designation": "Associate Professor",
            "employee_id": "FAC-001",
            "phone": "",
            "status": "Active",
        },
    )
    assert res.status_code == 401


def test_update_teacher_validates_status_and_subjects():
    res = client.patch(
        "/api/admin/teachers/some-uid",
        json={
            "name": "Prof. Updated",
            "email": "prof@campus.edu",
            "department": "Computer Science and Engineering (CSE)",
            "engineering_year": "Third Year",
            "semester": "Semester V",
            "subjects": [],
            "designation": "Associate Professor",
            "employee_id": "FAC-001",
            "status": "InvalidStatus",
        },
    )
    assert res.status_code == 422
