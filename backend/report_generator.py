"""Professional PDF report generator for Smart PYQ Analyzer."""

from __future__ import annotations

import io
from datetime import datetime
from typing import Any

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

NAVY = colors.HexColor("#13294B")
NAVY_LIGHT = colors.HexColor("#E8EEF4")
TEAL = colors.HexColor("#0F766E")
SLATE = colors.HexColor("#475569")
BORDER = colors.HexColor("#CBD5E1")
BG_SUBTLE = colors.HexColor("#F8FAFC")


def _esc(value: Any) -> str:
    text = str(value if value is not None else "")
    return (
        text.replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
    )


def _draw_footer(canvas, doc) -> None:
    canvas.saveState()
    canvas.setStrokeColor(BORDER)
    canvas.setLineWidth(0.5)
    canvas.line(18 * mm, 14 * mm, A4[0] - 18 * mm, 14 * mm)
    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(SLATE)
    canvas.drawString(18 * mm, 9.5 * mm, "SYNORAPULSE 360  |  Smart PYQ Analysis Report")
    canvas.drawRightString(A4[0] - 18 * mm, 9.5 * mm, f"Page {doc.page}")
    canvas.restoreState()


def generate_pdf_report(analysis: dict[str, Any]) -> bytes:
    """Build a polished, printable PDF report from an analysis result dict."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=18 * mm,
        bottomMargin=20 * mm,
        title="Smart PYQ Analysis Report",
        author="SYNORAPULSE 360",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "ReportTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=19,
        leading=23,
        textColor=colors.white,
    )
    subtitle_style = ParagraphStyle(
        "ReportSubtitle",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9.5,
        leading=13,
        textColor=colors.HexColor("#CBD6E2"),
    )
    section_style = ParagraphStyle(
        "SectionHeading",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=12.5,
        leading=16,
        textColor=NAVY,
        spaceBefore=12,
        spaceAfter=6,
    )
    body_style = ParagraphStyle(
        "Body",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9,
        leading=12.5,
        textColor=colors.HexColor("#1E293B"),
    )
    muted_style = ParagraphStyle(
        "Muted",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=8,
        leading=11,
        textColor=SLATE,
    )

    story: list[Any] = []
    summary = analysis.get("summary", {})
    papers = analysis.get("papers", [])
    repeated = analysis.get("repeated_questions", [])
    topics = analysis.get("topics", [])
    year_dist = analysis.get("year_distribution", [])
    high_priority = analysis.get("high_priority_questions", [])
    threshold_pct = round(float(analysis.get("similarity_threshold", 0.42)) * 100)
    generated_at = datetime.now().strftime("%d %b %Y, %I:%M %p")

    # Header banner
    header_table = Table(
        [
            [Paragraph("Smart PYQ Analysis Report", title_style)],
            [
                Paragraph(
                    f"SYNORAPULSE 360  &middot;  Generated on {_esc(generated_at)}  &middot;  Similarity threshold: {threshold_pct}%",
                    subtitle_style,
                )
            ],
        ],
        colWidths=[doc.width],
    )
    header_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), NAVY),
                ("LEFTPADDING", (0, 0), (-1, -1), 14),
                ("RIGHTPADDING", (0, 0), (-1, -1), 14),
                ("TOPPADDING", (0, 0), (0, 0), 14),
                ("BOTTOMPADDING", (0, 0), (0, 0), 2),
                ("TOPPADDING", (0, 1), (0, 1), 0),
                ("BOTTOMPADDING", (0, 1), (0, 1), 14),
            ]
        )
    )
    story.append(header_table)
    story.append(Spacer(1, 10))

    # Summary KPI row
    kpi_data = [
        [
            Paragraph(f"<font size='16' color='#13294B'><b>{summary.get('analyzed_papers', 0)}</b></font><br/><font size='7.5' color='#475569'>PAPERS ANALYZED</font>", body_style),
            Paragraph(f"<font size='16' color='#13294B'><b>{summary.get('total_questions', 0)}</b></font><br/><font size='7.5' color='#475569'>QUESTIONS EXTRACTED</font>", body_style),
            Paragraph(f"<font size='16' color='#0F766E'><b>{summary.get('repeated_groups', 0)}</b></font><br/><font size='7.5' color='#475569'>REPEATED GROUPS</font>", body_style),
            Paragraph(f"<font size='16' color='#13294B'><b>{summary.get('high_priority_count', 0)}</b></font><br/><font size='7.5' color='#475569'>HIGH PRIORITY</font>", body_style),
        ]
    ]
    kpi_table = Table(kpi_data, colWidths=[doc.width / 4] * 4)
    kpi_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), BG_SUBTLE),
                ("BOX", (0, 0), (-1, -1), 0.6, BORDER),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, BORDER),
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("TOPPADDING", (0, 0), (-1, -1), 10),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
            ]
        )
    )
    story.append(kpi_table)

    # Uploaded Papers
    story.append(Paragraph("1. Uploaded Question Papers", section_style))
    paper_rows = [["File Name", "Type", "Year", "Questions", "Status"]]
    for p in papers:
        status_label = "Analyzed" if p.get("status") == "ok" else "No readable questions"
        if p.get("used_ocr"):
            status_label += " (OCR)"
        paper_rows.append(
            [
                Paragraph(_esc(p.get("file_name", "")), body_style),
                _esc(p.get("file_type", "")),
                _esc(p.get("year", "")),
                _esc(p.get("question_count", 0)),
                Paragraph(_esc(status_label), body_style),
            ]
        )
    paper_table = Table(
        paper_rows,
        colWidths=[doc.width * 0.44, doc.width * 0.11, doc.width * 0.11, doc.width * 0.13, doc.width * 0.21],
        repeatRows=1,
    )
    paper_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), NAVY_LIGHT),
                ("TEXTCOLOR", (0, 0), (-1, 0), NAVY),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, BG_SUBTLE]),
            ]
        )
    )
    story.append(paper_table)

    # Year-wise Distribution & Important Topics
    if year_dist:
        story.append(Paragraph("2. Year-Wise Question Distribution", section_style))
        yd_rows = [["Year", "Papers", "Questions Extracted"]]
        for row in year_dist:
            yd_rows.append([_esc(row.get("year")), _esc(row.get("paper_count")), _esc(row.get("question_count"))])
        yd_table = Table(yd_rows, colWidths=[doc.width * 0.34, doc.width * 0.33, doc.width * 0.33], repeatRows=1)
        yd_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), NAVY_LIGHT),
                    ("TEXTCOLOR", (0, 0), (-1, 0), NAVY),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                    ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, BG_SUBTLE]),
                ]
            )
        )
        story.append(yd_table)

    if topics:
        story.append(Paragraph("3. Important Topics & Frequency", section_style))
        t_rows = [["Topic", "Frequency", "Papers", "Years Appeared"]]
        for t in topics:
            years_str = ", ".join(str(y) for y in t.get("years", []))
            t_rows.append(
                [
                    Paragraph(_esc(t.get("topic")), body_style),
                    _esc(t.get("frequency")),
                    _esc(t.get("paper_count")),
                    _esc(years_str),
                ]
            )
        t_table = Table(
            t_rows,
            colWidths=[doc.width * 0.42, doc.width * 0.16, doc.width * 0.14, doc.width * 0.28],
            repeatRows=1,
        )
        t_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), NAVY_LIGHT),
                    ("TEXTCOLOR", (0, 0), (-1, 0), NAVY),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                    ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, BG_SUBTLE]),
                ]
            )
        )
        story.append(t_table)

    # Repeated Questions
    story.append(Paragraph("4. Repeated Questions Across Papers", section_style))
    if not repeated:
        story.append(
            Paragraph(
                "No repeated question groups met the selected similarity threshold. Try lowering the threshold slightly or uploading more papers from the same subject.",
                body_style,
            )
        )
    else:
        for idx, group in enumerate(repeated, start=1):
            years_str = ", ".join(str(y) for y in group.get("years", []))
            conf_pct = round(float(group.get("similarity_score", 0)) * 100)
            lines = [
                f"<b>{idx}. {_esc(group.get('question'))}</b>",
                f"<font size='8' color='#0F766E'>Priority: {_esc(group.get('priority', 'Normal'))}</font>  &middot;  "
                f"<font size='8' color='#475569'>Papers: {_esc(group.get('paper_count'))}  &middot;  "
                f"Years: {_esc(years_str)}  &middot;  Confidence: {conf_pct}%</font>",
            ]
            for occ in group.get("occurrences", []):
                qnum = f" {occ.get('question_number')}" if occ.get("question_number") else ""
                marks = f" ({occ.get('marks')} marks)" if occ.get("marks") else ""
                lines.append(
                    f"<font size='8' color='#334155'>&bull; [{_esc(occ.get('year'))} - {_esc(occ.get('file_name'))}{_esc(qnum)}{_esc(marks)}] {_esc(occ.get('text'))}</font>"
                )
            card = Table([[Paragraph("<br/>".join(lines), body_style)]], colWidths=[doc.width])
            card.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, -1), BG_SUBTLE),
                        ("BOX", (0, 0), (-1, -1), 0.5, BORDER),
                        ("LINEBEFORE", (0, 0), (0, -1), 3, TEAL if group.get("priority") == "High" else NAVY),
                        ("LEFTPADDING", (0, 0), (-1, -1), 10),
                        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                        ("TOPPADDING", (0, 0), (-1, -1), 7),
                        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
                    ]
                )
            )
            story.append(card)
            story.append(Spacer(1, 6))

    # Revision Priority Checklist
    if high_priority:
        story.append(Paragraph("5. High-Priority Revision Checklist", section_style))
        for item in high_priority:
            years_str = ", ".join(str(y) for y in item.get("years", []))
            story.append(
                Paragraph(
                    f"&#9744;  {_esc(item.get('question'))} <font color='#475569' size='8'>(Appeared in {item.get('paper_count')} papers: {_esc(years_str)})</font>",
                    body_style,
                )
            )
            story.append(Spacer(1, 4))

    story.append(Spacer(1, 8))
    story.append(
        Paragraph(
            "Note: This report summarizes historical question papers for revision planning only and does not guarantee future exam questions.",
            muted_style,
        )
    )

    doc.build(story, onFirstPage=_draw_footer, onLaterPages=_draw_footer)
    return buf.getvalue()
