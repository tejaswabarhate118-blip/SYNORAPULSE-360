"""Tests for the Career Guidance API and PDF report generator."""

from __future__ import annotations

import sys
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from main import app

client = TestClient(app)


def test_career_guidance_endpoint_and_pdf_report():
    payload = {
        "department": "Artificial Intelligence and Machine Learning (AI & ML)",
        "academic_year": "3rd Year (Sem V–VI)",
        "interests": ["AI & Machine Learning", "Data Science & Analytics"],
        "skills": ["Python", "SQL", "Pandas & NumPy"],
        "favourite_subjects": ["Machine Learning", "Probability & Statistics"],
        "strengths": ["Analytical Thinking", "Problem Solving"],
        "preferred_work_type": "Hybrid",
        "career_goal": "I want to build strong ML projects and secure an internship next semester.",
        "target_path": "Internship",
    }

    res = client.post("/api/career-guidance", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert len(data["recommended_paths"]) == 3
    assert "disclaimer" in data and "not guarantee" in data["disclaimer"].lower()
    assert "skills_gap" in data
    assert "action_plan" in data
    assert len(data["action_plan"]["months_3"]) == 3
    assert len(data["action_plan"]["months_6"]) == 3
    assert len(data["action_plan"]["months_12"]) == 3

    pdf_res = client.post("/api/career-guidance/report", json=data)
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert pdf_res.content.startswith(b"%PDF")


def test_career_guidance_validation_rejects_incomplete_profile():
    res = client.post(
        "/api/career-guidance",
        json={
            "department": "Information Technology (IT)",
            "academic_year": "2nd Year (Sem III–IV)",
            "interests": [],
            "career_goal": "hi",
            "preferred_work_type": "Remote",
            "target_path": "Job",
        },
    )
    assert res.status_code == 422
