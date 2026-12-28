"""AI-ready Career Guidance engine and PDF report generator for SYNORAPULSE 360."""

from __future__ import annotations

import io
import json
import os
from datetime import datetime
from typing import Any

import httpx
from pydantic import BaseModel, Field, field_validator
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

NAVY = colors.HexColor("#13294B")
NAVY_LIGHT = colors.HexColor("#E8EEF4")
TEAL = colors.HexColor("#0F766E")
SLATE = colors.HexColor("#475569")
BORDER = colors.HexColor("#CBD5E1")
BG_SUBTLE = colors.HexColor("#F8FAFC")

DISCLAIMER_TEXT = (
    "This guidance is generated for educational and career-exploration purposes only. "
    "It does not guarantee job placement, salary, or admission outcomes. Always verify "
    "current course requirements, certifications, and job descriptions from official sources."
)


class CareerProfileInput(BaseModel):
    department: str = Field(..., min_length=2, max_length=120)
    academic_year: str = Field(..., min_length=2, max_length=60)
    interests: list[str] = Field(..., min_length=1, max_length=20)
    skills: list[str] = Field(default_factory=list, max_length=30)
    favourite_subjects: list[str] = Field(default_factory=list, max_length=20)
    strengths: list[str] = Field(default_factory=list, max_length=20)
    preferred_work_type: str = Field(..., min_length=2, max_length=80)
    career_goal: str = Field(..., min_length=5, max_length=800)
    target_path: str = Field(..., min_length=2, max_length=60)

    @field_validator("interests", "skills", "favourite_subjects", "strengths")
    @classmethod
    def _clean_items(cls, items: list[str]) -> list[str]:
        cleaned = [str(i).strip() for i in items if str(i).strip()]
        seen: set[str] = set()
        unique: list[str] = []
        for item in cleaned:
            key = item.lower()
            if key not in seen:
                seen.add(key)
                unique.append(item)
        return unique


# Structured catalog of career tracks for transparent, explainable matching when no LLM key is set.
_CAREER_TRACKS: list[dict[str, Any]] = [
    {
        "title": "Software Development Engineer (Full-Stack / Backend)",
        "branches": ["cse", "it", "ai & ml", "ai & ds"],
        "keywords": ["web", "software", "backend", "frontend", "full-stack", "api", "coding", "algorithms", "database", "dbms", "operating systems", "system design", "javascript", "react", "node", "python", "java", "c++", "sql", "git", "problem solving", "building products"],
        "job_roles": ["Software Engineer", "Backend Developer", "Full-Stack Developer", "API Engineer"],
        "technical_skills": ["Data Structures & Algorithms", "Python / Java / JavaScript", "SQL & Database Design", "REST APIs & Git", "React / Modern Frontend", "System Design Basics"],
        "soft_skills": ["Structured Problem Solving", "Code Review Communication", "Time Management", "Collaborative Debugging"],
        "projects": [
            "Build a full-stack campus portal module with authentication, CRUD APIs, and role-based views.",
            "Create a task/issue tracker with search, pagination, caching, and automated tests.",
            "Develop a REST API service with Docker, OpenAPI docs, and deployed cloud preview.",
        ],
        "certifications": [
            "AWS Certified Cloud Practitioner (foundational)",
            "Meta Front-End or Back-End Developer Professional Certificate",
            "CS50x / freeCodeCamp Responsive Web Design & APIs",
        ],
    },
    {
        "title": "Machine Learning & AI Engineer",
        "branches": ["ai & ml", "ai & ds", "cse", "it"],
        "keywords": ["ai", "machine learning", "ml", "deep learning", "nlp", "computer vision", "python", "math", "linear algebra", "probability", "statistics", "pytorch", "tensorflow", "scikit-learn", "data", "research", "llm", "analytical"],
        "job_roles": ["Junior ML Engineer", "AI Application Developer", "NLP Engineer", "Computer Vision Intern"],
        "technical_skills": ["Python & NumPy/Pandas", "Linear Algebra & Probability", "Scikit-Learn & Classical ML", "PyTorch / Deep Learning", "Model Evaluation & MLOps Basics", "SQL & Data Pipelines"],
        "soft_skills": ["Experimental Rigor", "Reading Research Papers", "Clear Technical Storytelling", "Critical Thinking"],
        "projects": [
            "Build an end-to-end document classifier or Q&A assistant using embeddings and FastAPI.",
            "Train, evaluate, and deploy a tabular prediction model with SHAP explainability.",
            "Fine-tune or benchmark a small vision/text model and write a crisp evaluation report.",
        ],
        "certifications": [
            "DeepLearning.AI Machine Learning Specialization (Andrew Ng)",
            "Hugging Face NLP / Agents Course (free)",
            "Google Cloud Digital Leader or ML Crash Course",
        ],
    },
    {
        "title": "Data Science & Analytics Specialist",
        "branches": ["ai & ds", "ai & ml", "it", "cse"],
        "keywords": ["data", "analytics", "data science", "sql", "statistics", "probability", "python", "excel", "power bi", "tableau", "visualization", "pandas", "business", "dbms", "analytical", "research"],
        "job_roles": ["Data Analyst", "Junior Data Scientist", "BI Developer", "Product Analyst"],
        "technical_skills": ["SQL (Joins, Window Functions)", "Python (Pandas, Matplotlib)", "Statistics & A/B Testing", "Power BI / Tableau", "Data Cleaning & Feature Engineering", "Excel Modeling"],
        "soft_skills": ["Business Context Framing", "Data Storytelling", "Stakeholder Presentation", "Attention to Detail"],
        "projects": [
            "Analyze a public campus/transit/retail dataset and publish an interactive dashboard.",
            "Build an SQL + Python churn/retention analysis notebook with actionable recommendations.",
            "Create an automated ETL pipeline that cleans CSV feeds into a summary report.",
        ],
        "certifications": [
            "Google Data Analytics Professional Certificate",
            "Microsoft Power BI Data Analyst Associate (PL-300)",
            "Kaggle Learn SQL, Pandas, and Feature Engineering micro-courses",
        ],
    },
    {
        "title": "Embedded Systems, IoT & VLSI Engineer",
        "branches": ["entc", "cse", "ai & ml"],
        "keywords": ["embedded", "iot", "electronics", "vlsi", "hardware", "microcontroller", "arduino", "esp32", "signals", "communication", "circuits", "fpga", "verilog", "c", "c++", "robotics", "networks", "lab"],
        "job_roles": ["Embedded Software Engineer", "IoT Firmware Intern", "VLSI Verification Trainee", "RF / Telecom Engineer"],
        "technical_skills": ["C / Embedded C", "Microcontrollers (STM32 / ESP32 / ARM)", "Digital Electronics & Signal Processing", "Communication Protocols (I2C, SPI, UART, MQTT)", "PCB / Simulation Tools (KiCad, MATLAB)", "Verilog / SystemVerilog Basics"],
        "soft_skills": ["Systematic Hardware Debugging", "Documentation Discipline", "Cross-Disciplinary Teamwork", "Safety Awareness"],
        "projects": [
            "Build an ESP32 sensor node publishing telemetry over MQTT to a live dashboard.",
            "Implement a bare-metal timer/PWM driver on STM32 or Arduino with clear schematics.",
            "Design and simulate a small digital module (ALU/FSM) in Verilog with testbenches.",
        ],
        "certifications": [
            "NPTEL Embedded Systems / Digital Circuits / Signals & Systems",
            "Arm Education Online Courses (Microcontrollers)",
            "Cisco Networking Essentials (for telecom/IoT overlap)",
        ],
    },
    {
        "title": "Cloud, DevOps & Cybersecurity Engineer",
        "branches": ["it", "cse", "entc"],
        "keywords": ["cloud", "devops", "security", "cybersecurity", "networking", "linux", "docker", "kubernetes", "aws", "azure", "ci/cd", "networks", "operating systems", "scripting", "automation", "troubleshooting"],
        "job_roles": ["Cloud Engineer Intern", "DevOps Trainee", "SOC Analyst (Entry-Level)", "Site Reliability Intern"],
        "technical_skills": ["Linux Command Line & Scripting (Bash/Python)", "Computer Networking & HTTP/DNS", "Docker & CI/CD Pipelines", "AWS / Azure / GCP Core Services", "Security Fundamentals (IAM, OWASP)", "Monitoring & Logging"],
        "soft_skills": ["Incident Calmness", "Process Automation Mindset", "Clear Runbook Writing", "Ownership"],
        "projects": [
            "Containerize a web app with Docker, GitHub Actions CI/CD, and automated health checks.",
            "Configure a hardened Linux VM with firewall rules, TLS, and log monitoring.",
            "Deploy a static + API app on cloud free tier with Infrastructure-as-Code basics.",
        ],
        "certifications": [
            "AWS Certified Cloud Practitioner / Solutions Architect Associate",
            "CompTIA Security+ (entry cybersecurity path)",
            "Google Cybersecurity Professional Certificate",
        ],
    },
    {
        "title": "Product Management, UI/UX & Tech Entrepreneurship",
        "branches": ["cse", "it", "ai & ml", "ai & ds", "entc"],
        "keywords": ["design", "ui", "ux", "product", "figma", "entrepreneurship", "startup", "freelancing", "leadership", "communication", "writing", "strategy", "management", "creative", "teamwork"],
        "job_roles": ["Associate Product Manager Intern", "UI/UX Designer", "Technical Consultant", "Indie Builder / Freelancer"],
        "technical_skills": ["Figma & Wireframing", "User Research & Prototyping", "Basic HTML/CSS & No-Code/Web Tools", "Analytics & Funnel Metrics", "PRD Writing & Roadmapping", "API Literacy"],
        "soft_skills": ["Empathy & User Interviews", "Prioritization", "Persuasive Storytelling", "Stakeholder Alignment"],
        "projects": [
            "Redesign a real student workflow in Figma with usability-test findings.",
            "Write a product requirements doc (PRD) and launch an MVP solving one campus pain point.",
            "Run a mini case study comparing 3 competing apps with metrics and feature tradeoffs.",
        ],
        "certifications": [
            "Google UX Design Professional Certificate",
            "Product School Micro-Certifications",
            "YC Startup School (free founder curriculum)",
        ],
    },
]


def _score_track(track: dict[str, Any], profile: CareerProfileInput) -> tuple[int, list[str]]:
    dept_lower = profile.department.lower()
    score = 0
    reasons: list[str] = []

    if any(b in dept_lower for b in track["branches"]):
        score += 18
        reasons.append(f"aligns well with your {profile.department} background")

    user_bag = " ".join(
        profile.interests
        + profile.skills
        + profile.favourite_subjects
        + profile.strengths
        + [profile.career_goal, profile.preferred_work_type, profile.target_path]
    ).lower()

    hits: list[str] = []
    for kw in track["keywords"]:
        if kw in user_bag:
            score += 7
            hits.append(kw)

    if hits:
        shown = ", ".join(hits[:4])
        reasons.append(f"matches your focus areas ({shown})")

    if profile.target_path.lower() in {"freelancing", "entrepreneurship"} and "Product" in track["title"]:
        score += 16
        reasons.append(f"directly supports your {profile.target_path.lower()} goal")
    if profile.target_path.lower() == "higher studies" and "Machine Learning" in track["title"]:
        score += 10
        reasons.append("provides strong research depth for higher studies")

    return min(96, max(45, score)), reasons


def _compute_skill_gap(user_skills: list[str], target_skills: list[str]) -> dict[str, list[str]]:
    user_lower = {s.lower() for s in user_skills}
    matched: list[str] = []
    to_build: list[str] = []

    for req in target_skills:
        req_lower = req.lower()
        if any(
            u in req_lower or req_lower in u
            for u in user_lower
        ):
            matched.append(req)
        else:
            to_build.append(req)

    return {"matched_skills": matched, "skills_to_build": to_build}


def _build_structured_guidance(profile: CareerProfileInput) -> dict[str, Any]:
    scored = []
    for track in _CAREER_TRACKS:
        score, reasons = _score_track(track, profile)
        scored.append((score, reasons, track))
    scored.sort(key=lambda item: item[0], reverse=True)
    top_tracks = scored[:3]

    primary_score, _, primary = top_tracks[0]
    skill_gap = _compute_skill_gap(profile.skills, primary["technical_skills"])
    missing = skill_gap["skills_to_build"] or primary["technical_skills"][:3]

    target_lower = profile.target_path.lower()
    if target_lower == "internship":
        prep_advice = [
            "Shortlist 15–20 target companies or research labs and map required skills to your current resume.",
            "Keep 2–3 deployed projects with clean READMEs, screenshots, and architecture notes on GitHub.",
            "Practice core fundamentals (DSA / SQL / domain core) for 45 minutes daily and run mock interviews.",
            "Apply early through referrals, faculty contacts, and official career portals with tailored bullet points.",
        ]
    elif target_lower == "higher studies":
        prep_advice = [
            "Strengthen core mathematical and theoretical subjects tied to your target specialization.",
            "Aim for at least one faculty-guided mini-project, technical report, or conference/workshop paper.",
            "Research syllabus, eligibility, and application timelines for GATE / GRE / target university programs.",
            "Maintain strong academic transcripts and build relationships with 2–3 professors for recommendation letters.",
        ]
    elif target_lower in {"freelancing", "entrepreneurship"}:
        prep_advice = [
            "Pick one narrow problem you can solve well and build a polished demo case study around it.",
            "Create a simple portfolio showcasing outcomes, process, and reliable communication.",
            "Talk directly with potential users or small businesses before investing months in complex builds.",
            "Track scope, timelines, and basic contracts/invoicing habits from your very first engagement.",
        ]
    else:
        prep_advice = [
            "Align your resume to one primary role family using clear action + outcome project bullets.",
            "Strengthen problem-solving speed and core CS/domain fundamentals alongside practical project builds.",
            "Contribute to at least one team project or open-source repo to demonstrate collaboration skills.",
            "Start applying consistently while gathering feedback from mock interviews and peer reviews.",
        ]

    return {
        "engine": "structured-engine",
        "generated_at": datetime.now().strftime("%d %b %Y, %I:%M %p"),
        "disclaimer": DISCLAIMER_TEXT,
        "profile_summary": {
            "department": profile.department,
            "academic_year": profile.academic_year,
            "target_path": profile.target_path,
            "preferred_work_type": profile.preferred_work_type,
            "career_goal": profile.career_goal,
        },
        "recommended_paths": [
            {
                "title": track["title"],
                "fit_score": score,
                "why_it_suits": (
                    f"This path {'; '.join(reasons)}."
                    if reasons
                    else f"Offers strong growth flexibility for {profile.department} students targeting {profile.target_path}."
                ),
                "job_roles": track["job_roles"],
                "required_technical_skills": track["technical_skills"],
                "required_soft_skills": track["soft_skills"],
            }
            for score, reasons, track in top_tracks
        ],
        "skills_gap": {
            "primary_track": primary["title"],
            "matched_skills": skill_gap["matched_skills"],
            "skills_to_build": missing,
            "note": (
                "Based on the skills you listed compared against foundational skills typically expected "
                f"for {primary['title']}."
            ),
        },
        "learning_roadmap": [
            {
                "stage": "Beginner (Foundations)",
                "focus": f"Master core fundamentals: {', '.join(missing[:2])}.",
                "outcome": "Build small daily exercises and understand core concepts without copying code blindly.",
            },
            {
                "stage": "Intermediate (Applied Projects)",
                "focus": f"Combine core skills with {', '.join(primary['technical_skills'][2:4])} in real mini-projects.",
                "outcome": "Ship 2 documented portfolio projects with clean version control and testing.",
            },
            {
                "stage": "Advanced (Specialization & Readiness)",
                "focus": f"Deepen expertise in {', '.join(primary['technical_skills'][4:])} and system/domain tradeoffs.",
                "outcome": f"Be ready for {profile.target_path.lower()} evaluations, technical discussions, and real-world constraints.",
            },
        ],
        "recommended_projects": primary["projects"],
        "internship_preparation": prep_advice,
        "certifications_and_resources": primary["certifications"],
        "action_plan": {
            "months_3": [
                f"Build solid basics in {missing[0]} (45–60 min/day with structured notes).",
                "Set up a clean GitHub profile and complete your first guided mini-project.",
                "Join a campus club, hackathon, or peer study group aligned with your interest area.",
            ],
            "months_6": [
                f"Complete 2 original portfolio projects highlighting {primary['title']} skills.",
                "Draft a focused 1-page resume and get feedback from seniors, faculty, or mentors.",
                "Complete one credible foundational certification or structured specialization course.",
            ],
            "months_12": [
                f"Actively pursue your target goal ({profile.target_path}) with tailored applications or prototypes.",
                "Complete mock interviews, technical presentations, or publish a case study/report.",
                "Review progress against current industry/university requirements and refine your roadmap.",
            ],
        },
        "next_steps": [
            f"Pick one recommended path to focus on first ({primary['title']} — {primary_score}% profile match).",
            f"Start this week by practicing {missing[0]} for 45 minutes a day.",
            "Outline your first portfolio project scope and commit your initial code/design within 7 days.",
            "Bookmark 2–3 reputable courses or official documentation pages rather than collecting dozens.",
        ],
    }


async def _try_openai_guidance(profile: CareerProfileInput) -> dict[str, Any] | None:
    """Optionally enhance guidance with OpenAI when OPENAI_API_KEY is set on the backend."""
    api_key = os.getenv("OPENAI_API_KEY", "").strip()
    if not api_key:
        return None

    model = os.getenv("OPENAI_MODEL", "gpt-4o-mini").strip() or "gpt-4o-mini"
    system_prompt = (
        "You are an honest, practical university career advisor. Return ONLY valid JSON matching "
        "the requested schema. Give realistic educational guidance—never guarantee jobs, salaries, "
        "or placements. Always include a disclaimer advising verification of current requirements."
    )
    user_prompt = json.dumps(
        {
            "student_profile": profile.model_dump(),
            "required_json_keys": [
                "recommended_paths (array of 3 objects: title, fit_score, why_it_suits, job_roles, required_technical_skills, required_soft_skills)",
                "skills_gap (object: primary_track, matched_skills, skills_to_build, note)",
                "learning_roadmap (array of 3 objects: stage, focus, outcome)",
                "recommended_projects (array of 3 strings)",
                "internship_preparation (array of 4 strings)",
                "certifications_and_resources (array of 3 strings)",
                "action_plan (object: months_3, months_6, months_12 arrays of 3 strings each)",
                "next_steps (array of 4 strings)",
            ],
        }
    )

    try:
        async with httpx.AsyncClient(timeout=25.0) as client:
            res = await client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": model,
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                    "temperature": 0.4,
                },
            )
        if res.status_code != 200:
            return None
        content = res.json()["choices"][0]["message"]["content"]
        parsed = json.loads(content)
        if not isinstance(parsed, dict) or "recommended_paths" not in parsed:
            return None
        parsed["engine"] = "openai"
        parsed["generated_at"] = datetime.now().strftime("%d %b %Y, %I:%M %p")
        parsed["disclaimer"] = DISCLAIMER_TEXT
        parsed["profile_summary"] = {
            "department": profile.department,
            "academic_year": profile.academic_year,
            "target_path": profile.target_path,
            "preferred_work_type": profile.preferred_work_type,
            "career_goal": profile.career_goal,
        }
        return parsed
    except Exception:
        return None


async def generate_career_guidance(profile: CareerProfileInput) -> dict[str, Any]:
    """Generate personalized career guidance using OpenAI (if configured) or structured matching."""
    llm_result = await _try_openai_guidance(profile)
    if llm_result is not None:
        return llm_result
    return _build_structured_guidance(profile)


def _esc(val: Any) -> str:
    return str(val if val is not None else "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def _draw_footer(canvas, doc) -> None:
    canvas.saveState()
    canvas.setStrokeColor(BORDER)
    canvas.setLineWidth(0.5)
    canvas.line(18 * mm, 14 * mm, A4[0] - 18 * mm, 14 * mm)
    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(SLATE)
    canvas.drawString(18 * mm, 9.5 * mm, "SYNORAPULSE 360  |  Personalized Career Guidance Plan")
    canvas.drawRightString(A4[0] - 18 * mm, 9.5 * mm, f"Page {doc.page}")
    canvas.restoreState()


def generate_career_plan_pdf(plan: dict[str, Any]) -> bytes:
    """Render a clean, printable PDF career guidance plan via ReportLab."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=18 * mm,
        bottomMargin=20 * mm,
        title="Career Guidance Plan",
        author="SYNORAPULSE 360",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "Title", parent=styles["Heading1"], fontName="Helvetica-Bold", fontSize=19, leading=23, textColor=colors.white
    )
    subtitle_style = ParagraphStyle(
        "Subtitle", parent=styles["Normal"], fontName="Helvetica", fontSize=9.5, leading=13, textColor=colors.HexColor("#CBD6E2")
    )
    section_style = ParagraphStyle(
        "Section", parent=styles["Heading2"], fontName="Helvetica-Bold", fontSize=12.5, leading=16, textColor=NAVY, spaceBefore=12, spaceAfter=5
    )
    body_style = ParagraphStyle(
        "Body", parent=styles["Normal"], fontName="Helvetica", fontSize=9, leading=12.5, textColor=colors.HexColor("#1E293B")
    )
    muted_style = ParagraphStyle(
        "Muted", parent=styles["Normal"], fontName="Helvetica", fontSize=8, leading=11, textColor=SLATE
    )

    story: list[Any] = []
    summary = plan.get("profile_summary", {})
    generated_at = plan.get("generated_at", datetime.now().strftime("%d %b %Y, %I:%M %p"))

    banner = Table(
        [
            [Paragraph("Personalized Career Guidance Plan", title_style)],
            [Paragraph(f"SYNORAPULSE 360  &middot;  {_esc(summary.get('department', ''))}  &middot;  {_esc(generated_at)}", subtitle_style)],
        ],
        colWidths=[doc.width],
    )
    banner.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), NAVY),
                ("LEFTPADDING", (0, 0), (-1, -1), 14),
                ("RIGHTPADDING", (0, 0), (-1, -1), 14),
                ("TOPPADDING", (0, 0), (0, 0), 14),
                ("BOTTOMPADDING", (0, 0), (0, 0), 2),
                ("BOTTOMPADDING", (0, 1), (0, 1), 14),
            ]
        )
    )
    story.append(banner)
    story.append(Spacer(1, 10))

    meta_table = Table(
        [
            ["Department", _esc(summary.get("department", "—"))],
            ["Academic Year", _esc(summary.get("academic_year", "—"))],
            ["Target Path", _esc(summary.get("target_path", "—"))],
            ["Preferred Work Style", _esc(summary.get("preferred_work_type", "—"))],
            ["Career Goal", Paragraph(_esc(summary.get("career_goal", "—")), body_style)],
        ],
        colWidths=[doc.width * 0.28, doc.width * 0.72],
    )
    meta_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), NAVY_LIGHT),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(meta_table)

    # Recommended Paths
    story.append(Paragraph("1. Recommended Career Paths", section_style))
    for i, path in enumerate(plan.get("recommended_paths", []), 1):
        roles = ", ".join(path.get("job_roles", []))
        tech = ", ".join(path.get("required_technical_skills", []))
        soft = ", ".join(path.get("required_soft_skills", []))
        lines = [
            f"<b>{i}. {_esc(path.get('title'))}</b>  <font color='#0F766E' size='8'>(Match: {_esc(path.get('fit_score', ''))}%)</font>",
            _esc(path.get("why_it_suits", "")),
            f"<font size='8' color='#334155'><b>Roles:</b> {_esc(roles)}</font>",
            f"<font size='8' color='#334155'><b>Technical Skills:</b> {_esc(tech)}</font>",
            f"<font size='8' color='#334155'><b>Soft Skills:</b> {_esc(soft)}</font>",
        ]
        card = Table([[Paragraph("<br/>".join(lines), body_style)]], colWidths=[doc.width])
        card.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, -1), BG_SUBTLE),
                    ("BOX", (0, 0), (-1, -1), 0.5, BORDER),
                    ("LINEBEFORE", (0, 0), (0, -1), 3, TEAL if i == 1 else NAVY),
                    ("LEFTPADDING", (0, 0), (-1, -1), 10),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                    ("TOPPADDING", (0, 0), (-1, -1), 7),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
                ]
            )
        )
        story.append(card)
        story.append(Spacer(1, 6))

    # Skills Gap
    gap = plan.get("skills_gap", {})
    if gap:
        story.append(Paragraph("2. Skills Gap Analysis", section_style))
        matched = ", ".join(gap.get("matched_skills", [])) or "None listed yet"
        to_build = ", ".join(gap.get("skills_to_build", [])) or "Keep deepening current skills"
        gap_tbl = Table(
            [
                ["Matched Skills", Paragraph(_esc(matched), body_style)],
                ["Skills to Build", Paragraph(_esc(to_build), body_style)],
            ],
            colWidths=[doc.width * 0.25, doc.width * 0.75],
        )
        gap_tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (0, -1), NAVY_LIGHT),
                    ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                    ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        story.append(gap_tbl)

    # Roadmap
    roadmap = plan.get("learning_roadmap", [])
    if roadmap:
        story.append(Paragraph("3. Learning Roadmap", section_style))
        rows = [["Stage", "Focus", "Expected Outcome"]]
        for step in roadmap:
            rows.append([
                Paragraph(f"<b>{_esc(step.get('stage'))}</b>", body_style),
                Paragraph(_esc(step.get("focus")), body_style),
                Paragraph(_esc(step.get("outcome")), body_style),
            ])
        rt = Table(rows, colWidths=[doc.width * 0.24, doc.width * 0.38, doc.width * 0.38], repeatRows=1)
        rt.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), NAVY_LIGHT),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                    ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        story.append(rt)

    # Action Plan
    action = plan.get("action_plan", {})
    if action:
        story.append(Paragraph("4. 3 / 6 / 12-Month Action Plan", section_style))
        for heading, key in [("First 3 Months", "months_3"), ("By 6 Months", "months_6"), ("By 12 Months", "months_12")]:
            story.append(Paragraph(f"<b>{heading}</b>", body_style))
            for item in action.get(key, []):
                story.append(Paragraph(f"&bull; {_esc(item)}", body_style))
            story.append(Spacer(1, 4))

    # Projects & Prep & Certifications
    for num, heading, key in [
        ("5", "Recommended Projects", "recommended_projects"),
        ("6", "Preparation Advice", "internship_preparation"),
        ("7", "Suggested Certifications & Resources", "certifications_and_resources"),
        ("8", "Practical Next Steps", "next_steps"),
    ]:
        items = plan.get(key, [])
        if items:
            story.append(Paragraph(f"{num}. {heading}", section_style))
            for item in items:
                story.append(Paragraph(f"&bull; {_esc(item)}", body_style))
            story.append(Spacer(1, 3))

    story.append(Spacer(1, 8))
    story.append(Paragraph(_esc(plan.get("disclaimer", DISCLAIMER_TEXT)), muted_style))

    doc.build(story, onFirstPage=_draw_footer, onLaterPages=_draw_footer)
    return buf.getvalue()
