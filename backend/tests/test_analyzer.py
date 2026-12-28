"""Unit and API tests for the Smart PYQ Analyzer backend."""

from __future__ import annotations

import io
import json
import sys
from pathlib import Path

import fitz
from docx import Document
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from analyzer import analyze_papers, normalize_for_similarity, split_into_questions
from extractor import extract_text_from_docx, extract_text_from_pdf
from main import app

client = TestClient(app)


def _make_pdf_bytes(text: str) -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((50, 60), text, fontsize=11)
    data = doc.tobytes()
    doc.close()
    return data


def _make_docx_bytes(lines: list[str]) -> bytes:
    doc = Document()
    for line in lines:
        doc.add_paragraph(line)
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def test_split_and_normalize_questions():
    raw = """
    University Examination 2024
    Time: 3 Hours
    Maximum Marks: 100

    Q1. Explain the binary search algorithm and analyze its time complexity. [10 marks]
    Q2. Differentiate between singly linked list and doubly linked list with diagrams. (10)
    Q3. Define stack and write an algorithm to convert infix to postfix expression.
    """
    qs = split_into_questions(raw)
    assert len(qs) == 3
    assert "Q1." not in qs[0]
    assert "10 marks" not in qs[0].lower()

    n1 = normalize_for_similarity("Differentiate between singly linked list and doubly linked list.")
    n2 = normalize_for_similarity("Compare singly linked list and doubly linked list.")
    assert "compare" in n1 and "compare" in n2


def test_semantic_clustering_and_threshold():
    papers = [
        {
            "file_name": "dsa_2023.pdf",
            "file_type": "PDF",
            "year": 2023,
            "page_count": 1,
            "text": (
                "Q1. Explain the binary search algorithm and analyze its time complexity in worst case.\n"
                "Q2. Differentiate between singly linked list and doubly linked list with diagram.\n"
                "Q3. What is dynamic programming? Explain memoization briefly."
            ),
        },
        {
            "file_name": "dsa_2024.pdf",
            "file_type": "PDF",
            "year": 2024,
            "page_count": 1,
            "text": (
                "Q1. Write the binary search algorithm and discuss its running time complexity.\n"
                "Q2. Compare singly linked list and doubly linked list with neat sketch.\n"
                "Q3. Define hashing and explain collision resolution techniques."
            ),
        },
    ]

    result = analyze_papers(papers, similarity_threshold=0.40)
    assert result["summary"]["analyzed_papers"] == 2
    assert result["summary"]["total_questions"] == 6
    assert result["summary"]["repeated_groups"] >= 2
    assert result["repeated_questions"][0]["paper_count"] == 2
    assert result["repeated_questions"][0]["years"] == [2023, 2024]
    assert len(result["topics"]) > 0
    assert result["year_distribution"] == [
        {"year": 2023, "question_count": 3, "paper_count": 1},
        {"year": 2024, "question_count": 3, "paper_count": 1},
    ]

    # Higher threshold should be stricter
    strict_result = analyze_papers(papers, similarity_threshold=0.92)
    assert strict_result["summary"]["repeated_groups"] < result["summary"]["repeated_groups"]


def test_pdf_and_docx_extraction():
    pdf_bytes = _make_pdf_bytes(
        "Q1. Explain paging and virtual memory management in operating systems.\n"
        "Q2. Define deadlock and state the necessary conditions for deadlock."
    )
    pdf_res = extract_text_from_pdf(pdf_bytes, "os_2024.pdf")
    assert pdf_res.error is None
    assert "paging" in pdf_res.text.lower()

    docx_bytes = _make_docx_bytes(
        [
            "Q1. Explain paging and virtual memory in operating systems.",
            "Q2. Compare deadlock prevention and deadlock avoidance using banker algorithm.",
        ]
    )
    docx_res = extract_text_from_docx(docx_bytes, "os_2025.docx")
    assert docx_res.error is None
    assert "banker algorithm" in docx_res.text.lower()


def test_api_health_analyze_and_report():
    health = client.get("/health")
    assert health.status_code == 200
    body = health.json()
    assert body["status"] == "ok"
    assert "PDF" in body["supported_formats"]
    assert "DOCX" in body["supported_formats"]

    pdf_2023 = _make_pdf_bytes(
        "Q1. Explain normalization in database management systems with suitable example.\n"
        "Q2. Define ACID properties of a database transaction in detail."
    )
    docx_2024 = _make_docx_bytes(
        [
            "Q1. Describe normalization in database management systems with an example.",
            "Q2. Explain ACID properties of transactions and concurrency control.",
        ]
    )
    empty_pdf = _make_pdf_bytes("")

    response = client.post(
        "/api/analyze-papers",
        files=[
            ("files", ("dbms_2023.pdf", pdf_2023, "application/pdf")),
            (
                "files",
                (
                    "dbms_2024.docx",
                    docx_2024,
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                ),
            ),
            ("files", ("blank_2025.pdf", empty_pdf, "application/pdf")),
        ],
        data={
            "years": json.dumps([2023, 2024, 2025]),
            "similarity_threshold": "0.40",
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["summary"]["total_papers"] == 3
    assert data["summary"]["analyzed_papers"] == 2
    assert data["summary"]["failed_papers"] == 1
    assert data["summary"]["repeated_groups"] >= 1

    report_res = client.post("/api/generate-report", json=data)
    assert report_res.status_code == 200
    assert report_res.headers["content-type"] == "application/pdf"
    assert report_res.content.startswith(b"%PDF")
