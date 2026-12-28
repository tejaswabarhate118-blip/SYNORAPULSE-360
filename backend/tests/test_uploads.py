"""Authorization and validation tests for the Cloudinary upload endpoint."""

from __future__ import annotations

import io
import sys
from pathlib import Path
from unittest.mock import patch

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import uploads
from main import app
from uploads import _authorize_folder

client = TestClient(app)


def test_upload_requires_auth():
    res = client.post(
        "/api/uploads",
        files={"file": ("notice.pdf", io.BytesIO(b"%PDF-1.4 test"), "application/pdf")},
        data={"folder": "notices"},
    )
    assert res.status_code == 401


def test_folder_authorization_rules():
    # Admin can upload to notices
    assert _authorize_folder("notices", "admin-1", "admin") == "synorapulse-360/notices"
    # Student & teacher cannot upload to notices
    with pytest.raises(HTTPException) as exc:
        _authorize_folder("notices", "stu-1", "student")
    assert exc.value.status_code == 403
    with pytest.raises(HTTPException) as exc2:
        _authorize_folder("notices", "t-1", "teacher")
    assert exc2.value.status_code == 403

    # Teacher & admin can upload to events / event-posters / subject-notices
    assert _authorize_folder("events", "t-1", "teacher").startswith("synorapulse-360/events/t-1")
    assert _authorize_folder("event-posters", "t-1", "teacher") == "synorapulse-360/event-posters/t-1"
    assert _authorize_folder("subject-notices/t-1", "t-1", "teacher").startswith("synorapulse-360/subject-notices/t-1")
    with pytest.raises(HTTPException) as exc3:
        _authorize_folder("events", "stu-1", "student")
    assert exc3.value.status_code == 403

    # Any signed-in user can upload leave docs / lost-found photos scoped to their uid
    assert _authorize_folder("leave-documents/stu-1", "stu-1", "student") == "synorapulse-360/leave-documents/stu-1"
    assert _authorize_folder("lost-found/stu-1", "stu-1", "student") == "synorapulse-360/lost-found/stu-1"
    # Unknown prefix maps to other/{uid}
    assert _authorize_folder("misc", "stu-1", "student") == "synorapulse-360/other/stu-1"


def test_upload_rejects_unsupported_type(monkeypatch):
    monkeypatch.setattr(uploads, "_verify_authenticated_user", lambda _: ("admin-1", "admin"))
    monkeypatch.setattr(
        uploads,
        "_get_cloudinary_config",
        lambda: {"cloud_name": "demo", "api_key": "k", "api_secret": "s"},
    )
    res = client.post(
        "/api/uploads",
        files={"file": ("malware.exe", io.BytesIO(b"MZ"), "application/octet-stream")},
        data={"folder": "notices"},
        headers={"Authorization": "Bearer fake-token"},
    )
    assert res.status_code == 400
    assert "Unsupported file type" in res.json()["detail"]


def test_upload_rejects_empty_and_oversized_file(monkeypatch):
    monkeypatch.setattr(uploads, "_verify_authenticated_user", lambda _: ("stu-1", "student"))
    monkeypatch.setattr(
        uploads,
        "_get_cloudinary_config",
        lambda: {"cloud_name": "demo", "api_key": "k", "api_secret": "s"},
    )
    empty_res = client.post(
        "/api/uploads",
        files={"file": ("leave.pdf", io.BytesIO(b""), "application/pdf")},
        data={"folder": "leave-documents/stu-1"},
        headers={"Authorization": "Bearer fake-token"},
    )
    assert empty_res.status_code == 400

    monkeypatch.setattr(uploads, "MAX_UPLOAD_BYTES", 10)
    big_res = client.post(
        "/api/uploads",
        files={"file": ("leave.pdf", io.BytesIO(b"0123456789ABCDEF"), "application/pdf")},
        data={"folder": "leave-documents/stu-1"},
        headers={"Authorization": "Bearer fake-token"},
    )
    assert big_res.status_code == 413


def test_upload_missing_cloudinary_config(monkeypatch):
    monkeypatch.setattr(uploads, "_verify_authenticated_user", lambda _: ("stu-1", "student"))
    monkeypatch.delenv("CLOUDINARY_CLOUD_NAME", raising=False)
    monkeypatch.delenv("CLOUDINARY_API_KEY", raising=False)
    monkeypatch.delenv("CLOUDINARY_API_SECRET", raising=False)
    res = client.post(
        "/api/uploads",
        files={"file": ("leave.pdf", io.BytesIO(b"%PDF-1.4"), "application/pdf")},
        data={"folder": "leave-documents/stu-1"},
        headers={"Authorization": "Bearer fake-token"},
    )
    assert res.status_code == 503
    assert "CLOUDINARY_CLOUD_NAME" in res.json()["detail"]


@pytest.mark.parametrize(
    ("role", "uid", "folder", "filename", "content", "mime", "expected_resource_type"),
    [
        ("admin", "admin-1", "notices", "exam-notice.pdf", b"%PDF-1.4 notice", "application/pdf", "raw"),
        ("student", "stu-1", "leave-documents/stu-1", "medical.docx", b"PK\x03\x04docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "raw"),
        ("teacher", "t-1", "event-posters", "hackathon.png", b"\x89PNG\r\n\x1a\n", "image/png", "image"),
    ],
)
def test_upload_success_notice_leave_and_poster(
    monkeypatch, role, uid, folder, filename, content, mime, expected_resource_type
):
    monkeypatch.setattr(uploads, "_verify_authenticated_user", lambda _: (uid, role))
    monkeypatch.setattr(
        uploads,
        "_get_cloudinary_config",
        lambda: {"cloud_name": "demo", "api_key": "k", "api_secret": "s"},
    )
    captured = {}

    def fake_upload(contents, **kwargs):
        captured["kwargs"] = kwargs
        return {
            "secure_url": f"https://res.cloudinary.com/demo/{expected_resource_type}/upload/{filename}",
            "public_id": f"{kwargs['folder']}/{Path(filename).stem}",
        }

    with patch("cloudinary.uploader.upload", side_effect=fake_upload), patch("cloudinary.config"):
        res = client.post(
            "/api/uploads",
            files={"file": (filename, io.BytesIO(content), mime)},
            data={"folder": folder},
            headers={"Authorization": "Bearer fake-token"},
        )

    assert res.status_code == 200
    body = res.json()
    assert body["secure_url"].startswith("https://res.cloudinary.com/")
    assert body["public_id"]
    assert body["filename"] == filename
    assert body["file_type"] == Path(filename).suffix.lstrip(".").upper()
    assert body["file_size"] == len(content)
    assert captured["kwargs"]["resource_type"] == expected_resource_type
