"""Authorization and validation tests for the admin suspension management endpoints."""

from __future__ import annotations

import sys
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from main import app

client = TestClient(app)


def test_list_managed_users_requires_auth():
    assert client.get("/api/admin/users").status_code == 401


def test_suspend_requires_auth():
    res = client.post(
        "/api/admin/users/some-uid/suspend",
        json={
            "reason": "Policy violation",
            "start_date": "2026-12-27",
            "end_date": "2027-01-05",
            "admin_remark": "",
        },
    )
    assert res.status_code == 401


def test_suspend_validates_date_format():
    res = client.post(
        "/api/admin/users/some-uid/suspend",
        json={
            "reason": "Policy violation",
            "start_date": "invalid-date",
            "end_date": "2027-01-05",
        },
    )
    assert res.status_code == 422


def test_extend_and_lift_require_auth():
    assert (
        client.patch(
            "/api/admin/users/some-uid/suspension/extend",
            json={"end_date": "2027-01-10"},
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/api/admin/users/some-uid/suspension/lift",
            json={"admin_remark": "Resolved"},
        ).status_code
        == 401
    )
