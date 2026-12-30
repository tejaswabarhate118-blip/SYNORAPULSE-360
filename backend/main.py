"""FastAPI backend service for SYNORAPULSE 360 Smart PYQ Analyzer."""

from __future__ import annotations

import json
import os
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

from analyzer import analyze_papers
from career_guidance import (
    CareerProfileInput,
    generate_career_guidance,
    generate_career_plan_pdf,
)
from extractor import SUPPORTED_EXTENSIONS, extract_text_from_bytes, get_ocr_engine_name, is_ocr_available
from report_generator import generate_pdf_report
from uploads import handle_cloudinary_upload
from students import (
    AdminUpdateStudentInput,
    TeacherUpdateStudentInput,
    admin_update_student,
    list_all_students,
    list_teacher_students,
    teacher_update_student,
)
from class_teachers import (
    ClassTeacherAssignmentInput,
    create_class_teacher_assignment,
    delete_class_teacher_assignment,
    get_teacher_assigned_class,
    list_class_teacher_assignments,
    update_class_teacher_assignment,
    verify_teacher_caller,
)
from suspension import (
    ExtendSuspensionInput,
    LiftSuspensionInput,
    SuspendUserInput,
    extend_suspension,
    lift_suspension,
    list_managed_users,
    suspend_user,
)
from teacher_accounts import (
    CreateTeacherInput,
    UpdateTeacherInput,
    create_teacher_account,
    list_teacher_accounts,
    update_teacher_account,
    verify_admin_caller,
)

load_dotenv()

MAX_FILE_SIZE_MB = int(os.getenv("MAX_FILE_SIZE_MB", "15"))
MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024
MAX_FILES_PER_REQUEST = int(os.getenv("MAX_FILES_PER_REQUEST", "20"))

ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "ALLOWED_ORIGINS",
        "https://synorapulse-360.web.app,https://synorapulse-360.firebaseapp.com,http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if origin.strip()
]

app = FastAPI(
    title="SYNORAPULSE 360 – Smart PYQ Analyzer API",
    description=(
        "Extracts exam questions from multiple PDF, DOCX, and image files, detects repeated "
        "questions using semantic similarity, identifies important topics, and generates "
        "downloadable PDF analysis reports."
    ),
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/health")
async def health_check() -> dict[str, Any]:
    """Verify the FastAPI analyzer service is running and report OCR readiness."""
    return {
        "status": "ok",
        "service": "synorapulse-360-smart-pyq-analyzer",
        "version": "2.0.0",
        "ocr_available": is_ocr_available(),
        "ocr_engine": get_ocr_engine_name(),
        "supported_formats": sorted(ext.lstrip(".").upper() for ext in SUPPORTED_EXTENSIONS),
    }


@app.post("/api/analyze-papers")
async def analyze_multiple_papers(
    files: list[UploadFile] = File(...),
    years: str = Form("[]"),
    similarity_threshold: float = Form(0.42),
) -> dict[str, Any]:
    """Extract questions from multiple papers and detect repeated questions across years."""
    if not files:
        raise HTTPException(status_code=400, detail="Please upload at least one question paper.")
    if len(files) > MAX_FILES_PER_REQUEST:
        raise HTTPException(
            status_code=400,
            detail=f"You can analyze up to {MAX_FILES_PER_REQUEST} files at a time.",
        )

    try:
        parsed_years = json.loads(years)
        if not isinstance(parsed_years, list):
            raise ValueError("years must be a JSON list")
    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail="Invalid 'years' payload. Provide a JSON array of integer years.",
        ) from exc

    if len(parsed_years) != len(files):
        raise HTTPException(
            status_code=400,
            detail="Each uploaded paper must include a corresponding year.",
        )

    extracted_papers: list[dict[str, Any]] = []

    for upload, raw_year in zip(files, parsed_years):
        file_name = upload.filename or "untitled"
        ext = os.path.splitext(file_name)[1].lower()
        try:
            year = int(raw_year)
            if year < 1990 or year > 2100:
                raise ValueError("out of range")
        except Exception as exc:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid year '{raw_year}' for '{file_name}'. Enter a year between 1990 and 2100.",
            ) from exc

        if ext not in SUPPORTED_EXTENSIONS:
            extracted_papers.append(
                {
                    "file_name": file_name,
                    "file_type": ext.lstrip(".").upper() or "UNKNOWN",
                    "year": year,
                    "page_count": 0,
                    "text": "",
                    "error": f"Unsupported file type '{ext}'. Allowed: PDF, DOCX, PNG, JPG, JPEG.",
                }
            )
            continue

        contents = await upload.read()
        if len(contents) == 0:
            extracted_papers.append(
                {
                    "file_name": file_name,
                    "file_type": ext.lstrip(".").upper(),
                    "year": year,
                    "page_count": 0,
                    "text": "",
                    "error": "The uploaded file is empty.",
                }
            )
            continue

        if len(contents) > MAX_FILE_SIZE_BYTES:
            extracted_papers.append(
                {
                    "file_name": file_name,
                    "file_type": ext.lstrip(".").upper(),
                    "year": year,
                    "page_count": 0,
                    "text": "",
                    "error": f"File exceeds the {MAX_FILE_SIZE_MB} MB upload limit.",
                }
            )
            continue

        extraction = extract_text_from_bytes(contents, file_name)
        extracted_papers.append(
            {
                "file_name": extraction.file_name,
                "file_type": extraction.file_type,
                "year": year,
                "page_count": extraction.page_count,
                "text": extraction.text,
                "used_ocr": extraction.used_ocr,
                "warning": extraction.warning,
                "error": extraction.error,
            }
        )

    result = analyze_papers(extracted_papers, similarity_threshold=similarity_threshold)
    return result


@app.post("/api/generate-report")
async def create_pdf_report(analysis: dict[str, Any]) -> Response:
    """Generate a downloadable PDF report from an analysis result JSON object."""
    if not isinstance(analysis, dict) or "summary" not in analysis:
        raise HTTPException(status_code=400, detail="Invalid analysis payload for report generation.")

    try:
        pdf_bytes = generate_pdf_report(analysis)
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to generate PDF report: {type(exc).__name__}",
        ) from exc

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": 'attachment; filename="Smart_PYQ_Analysis_Report.pdf"',
        },
    )


@app.post("/api/career-guidance")
async def career_guidance(profile: CareerProfileInput) -> dict[str, Any]:
    """Generate personalized educational career guidance from a student profile."""
    try:
        return await generate_career_guidance(profile)
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to generate career guidance: {type(exc).__name__}",
        ) from exc


@app.post("/api/career-guidance/report")
async def career_guidance_report(plan: dict[str, Any]) -> Response:
    """Generate a downloadable PDF career guidance plan."""
    if not isinstance(plan, dict) or "recommended_paths" not in plan:
        raise HTTPException(status_code=400, detail="Invalid career plan payload.")
    try:
        pdf_bytes = generate_career_plan_pdf(plan)
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to generate career plan PDF: {type(exc).__name__}",
        ) from exc

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": 'attachment; filename="SynoraPulse360_Career_Plan.pdf"',
        },
    )


@app.post("/api/admin/teachers", status_code=201)
async def api_create_teacher(
    payload: CreateTeacherInput,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    """Admin-only endpoint to create a teacher account via Firebase Admin SDK."""
    caller_uid, fb_auth, db = verify_admin_caller(authorization)
    return create_teacher_account(payload, caller_uid, fb_auth, db)


@app.get("/api/admin/teachers")
async def api_list_teachers(
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    """Admin-only endpoint to list teacher accounts."""
    _, _, db = verify_admin_caller(authorization)
    return {"teachers": list_teacher_accounts(db)}


@app.patch("/api/admin/teachers/{teacher_uid}")
async def api_update_teacher(
    teacher_uid: str,
    payload: UpdateTeacherInput,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    """Admin-only endpoint to update editable teacher profile fields."""
    caller_uid, fb_auth, db = verify_admin_caller(authorization)
    return update_teacher_account(teacher_uid, payload, caller_uid, fb_auth, db)


@app.get("/api/admin/users")
async def api_list_managed_users(
    role: str | None = None,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    """Admin-only endpoint to list student and/or teacher accounts for suspension management."""
    _, _, db = verify_admin_caller(authorization)
    return {"users": list_managed_users(db, role=role)}


@app.post("/api/admin/users/{target_uid}/suspend")
async def api_suspend_user(
    target_uid: str,
    payload: SuspendUserInput,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    """Admin-only endpoint to suspend a student or teacher."""
    caller_uid, _, db = verify_admin_caller(authorization)
    return suspend_user(target_uid, payload, caller_uid, db)


@app.patch("/api/admin/users/{target_uid}/suspension/extend")
async def api_extend_suspension(
    target_uid: str,
    payload: ExtendSuspensionInput,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    """Admin-only endpoint to extend an active/scheduled suspension."""
    caller_uid, _, db = verify_admin_caller(authorization)
    return extend_suspension(target_uid, payload, caller_uid, db)


@app.post("/api/admin/users/{target_uid}/suspension/lift")
async def api_lift_suspension(
    target_uid: str,
    payload: LiftSuspensionInput,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    """Admin-only endpoint to lift a suspension."""
    caller_uid, _, db = verify_admin_caller(authorization)
    return lift_suspension(target_uid, payload, caller_uid, db)


@app.get("/api/admin/class-teachers")
async def api_list_class_teachers(
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    """Admin-only endpoint to list all class-teacher assignments."""
    _, _, db = verify_admin_caller(authorization)
    return {"assignments": list_class_teacher_assignments(db)}


@app.post("/api/admin/class-teachers", status_code=201)
async def api_create_class_teacher(
    payload: ClassTeacherAssignmentInput,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    """Admin-only endpoint to assign a teacher to a specific class."""
    caller_uid, _, db = verify_admin_caller(authorization)
    return create_class_teacher_assignment(payload, caller_uid, db)


@app.patch("/api/admin/class-teachers/{assignment_id}")
async def api_update_class_teacher(
    assignment_id: str,
    payload: ClassTeacherAssignmentInput,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    """Admin-only endpoint to edit a class-teacher assignment."""
    _, _, db = verify_admin_caller(authorization)
    return update_class_teacher_assignment(assignment_id, payload, db)


@app.delete("/api/admin/class-teachers/{assignment_id}")
async def api_delete_class_teacher(
    assignment_id: str,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    """Admin-only endpoint to remove a class-teacher assignment."""
    _, _, db = verify_admin_caller(authorization)
    return delete_class_teacher_assignment(assignment_id, db)


@app.get("/api/teacher/my-class")
async def api_get_teacher_my_class(
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    """Teacher-only endpoint returning strictly students matching the teacher's active assignment."""
    teacher_uid, db = verify_teacher_caller(authorization)
    return get_teacher_assigned_class(teacher_uid, db)


@app.get("/api/admin/students")
async def api_admin_list_students(
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    """Admin-only endpoint to list all student profiles."""
    _, _, db = verify_admin_caller(authorization)
    return {"students": list_all_students(db)}


@app.patch("/api/admin/students/{student_uid}")
async def api_admin_update_student(
    student_uid: str,
    payload: AdminUpdateStudentInput,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    """Admin-only endpoint to update any student profile."""
    caller_uid, fb_auth, db = verify_admin_caller(authorization)
    return admin_update_student(student_uid, payload, caller_uid, fb_auth, db)


@app.get("/api/teacher/students")
async def api_teacher_list_students(
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    """Teacher-only endpoint to list students belonging to their active assigned class."""
    teacher_uid, db = verify_teacher_caller(authorization)
    return list_teacher_students(teacher_uid, db)


@app.patch("/api/teacher/students/{student_uid}")
async def api_teacher_update_student(
    student_uid: str,
    payload: TeacherUpdateStudentInput,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    """Teacher-only endpoint to update non-sensitive fields for assigned-class students."""
    teacher_uid, db = verify_teacher_caller(authorization)
    return teacher_update_student(student_uid, payload, teacher_uid, db)


@app.post("/api/uploads")
async def api_upload_file(
    file: UploadFile = File(...),
    folder: str = Form("uploads"),
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    """Authenticated endpoint to upload attachments securely to Cloudinary."""
    return await handle_cloudinary_upload(file, folder, authorization)
