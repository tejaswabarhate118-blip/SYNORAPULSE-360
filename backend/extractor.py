"""Text extraction utilities for PDF (text & scanned), DOCX, and image question papers."""

from __future__ import annotations

import io
import os
import shutil
from dataclasses import dataclass

import numpy as np
import pymupdf
from docx import Document
from PIL import Image

try:
    from rapidocr import RapidOCR
except ImportError:  # pragma: no cover
    RapidOCR = None

try:
    import pytesseract
except ImportError:  # pragma: no cover
    pytesseract = None


SUPPORTED_EXTENSIONS = {".pdf", ".docx", ".png", ".jpg", ".jpeg"}

_RAPID_OCR_INSTANCE = None


@dataclass
class ExtractionResult:
    file_name: str
    file_type: str
    page_count: int
    text: str
    used_ocr: bool = False
    ocr_engine: str | None = None
    warning: str | None = None
    error: str | None = None


def _get_rapid_ocr():
    global _RAPID_OCR_INSTANCE
    if RapidOCR is None:
        return None
    if _RAPID_OCR_INSTANCE is None:
        _RAPID_OCR_INSTANCE = RapidOCR()
    return _RAPID_OCR_INSTANCE


def _configure_tesseract() -> str | None:
    """Return path to the Tesseract binary if available, else None."""
    if pytesseract is None:
        return None
    env_cmd = os.getenv("TESSERACT_CMD", "").strip()
    if env_cmd and os.path.isfile(env_cmd):
        pytesseract.pytesseract.tesseract_cmd = env_cmd
        return env_cmd
    found = shutil.which("tesseract")
    if found:
        pytesseract.pytesseract.tesseract_cmd = found
        return found
    return None


def get_ocr_engine_name() -> str | None:
    """Return the active OCR engine name, or None if no OCR engine is available."""
    if RapidOCR is not None:
        return "rapidocr"
    if _configure_tesseract() is not None:
        return "tesseract"
    return None


def is_ocr_available() -> bool:
    """Check whether any local OCR engine (RapidOCR or Tesseract) is available."""
    return get_ocr_engine_name() is not None


def _reconstruct_lines_from_rapidocr(output) -> str:
    """Rebuild reading-order lines from RapidOCR boxes, skipping vertical watermarks."""
    boxes = getattr(output, "boxes", None)
    txts = getattr(output, "txts", None)
    scores = getattr(output, "scores", None)

    if boxes is None or not txts:
        return ""

    items: list[tuple[float, float, float, str]] = []
    for idx, (box, txt) in enumerate(zip(boxes, txts)):
        text = str(txt).strip()
        if not text:
            continue
        score = float(scores[idx]) if scores is not None and idx < len(scores) else 1.0
        if score < 0.35:
            continue

        arr = np.asarray(box, dtype=float)
        xs = arr[:, 0]
        ys = arr[:, 1]
        x_min, x_max = float(xs.min()), float(xs.max())
        y_min, y_max = float(ys.min()), float(ys.max())
        width = max(1.0, x_max - x_min)
        height = max(1.0, y_max - y_min)

        # Skip vertical rotated watermark stamps (e.g., "51702257" or "055131156")
        if len(text) >= 4 and height > width * 2.0:
            continue

        y_center = (y_min + y_max) / 2.0
        items.append((y_center, x_min, height, text))

    if not items:
        return ""

    # Sort roughly top-to-bottom, then cluster into horizontal lines
    items.sort(key=lambda t: (t[0], t[1]))
    heights = [t[2] for t in items]
    median_h = float(np.median(heights)) if heights else 18.0
    line_tol = max(10.0, median_h * 0.65)

    lines: list[list[tuple[float, float, float, str]]] = []
    for item in items:
        y_c = item[0]
        if not lines:
            lines.append([item])
            continue
        current_y = float(np.mean([it[0] for it in lines[-1]]))
        if abs(y_c - current_y) <= line_tol:
            lines[-1].append(item)
        else:
            lines.append([item])

    rendered: list[str] = []
    for line_items in lines:
        line_items.sort(key=lambda t: t[1])
        rendered.append(" ".join(it[3] for it in line_items).strip())

    return "\n".join(l for l in rendered if l)


def _run_ocr_on_image(image: Image.Image) -> tuple[str, str]:
    """Extract text from a PIL image using RapidOCR (preferred) or Tesseract."""
    rapid = _get_rapid_ocr()
    if rapid is not None:
        rgb = image.convert("RGB")
        buf = io.BytesIO()
        rgb.save(buf, format="PNG")
        output = rapid(buf.getvalue())
        return _reconstruct_lines_from_rapidocr(output), "rapidocr"

    if _configure_tesseract():
        lang = os.getenv("OCR_LANG", "eng").strip() or "eng"
        gray = image.convert("L")
        text = pytesseract.image_to_string(gray, lang=lang).strip()
        return text, "tesseract"

    raise RuntimeError(
        "OCR is unavailable on this server. Install 'rapidocr' (pip) or Tesseract OCR "
        "to extract text from scanned PDFs and image question papers."
    )


def extract_text_from_pdf(contents: bytes, file_name: str) -> ExtractionResult:
    """Extract readable text from a PDF, using OCR automatically for scanned pages."""
    try:
        doc = pymupdf.open(stream=contents, filetype="pdf")
    except Exception as exc:
        return ExtractionResult(
            file_name=file_name,
            file_type="PDF",
            page_count=0,
            text="",
            error=f"Could not open PDF file: {type(exc).__name__}.",
        )

    page_count = doc.page_count
    if page_count == 0:
        doc.close()
        return ExtractionResult(
            file_name=file_name,
            file_type="PDF",
            page_count=0,
            text="",
            error="PDF contains no pages.",
        )

    page_texts: list[str] = []
    used_ocr = False
    ocr_engine: str | None = None
    ocr_unavailable_pages = 0

    for page in doc:
        raw = page.get_text("text").strip()
        if len(raw) >= 40:
            page_texts.append(raw)
            continue

        # Scanned/image-based page — attempt OCR
        if is_ocr_available():
            try:
                pix = page.get_pixmap(dpi=160)
                img = Image.open(io.BytesIO(pix.tobytes("png")))
                ocr_text, engine_name = _run_ocr_on_image(img)
                if ocr_text:
                    page_texts.append(ocr_text)
                    used_ocr = True
                    ocr_engine = engine_name
                elif raw:
                    page_texts.append(raw)
            except Exception:
                if raw:
                    page_texts.append(raw)
        else:
            ocr_unavailable_pages += 1
            if raw:
                page_texts.append(raw)

    doc.close()
    combined = "\n\n".join(part for part in page_texts if part.strip()).strip()

    if not combined:
        if ocr_unavailable_pages > 0:
            return ExtractionResult(
                file_name=file_name,
                file_type="PDF",
                page_count=page_count,
                text="",
                error=(
                    "This PDF appears to be scanned/image-based, and no OCR engine is available "
                    "on the backend server. Install 'rapidocr' or Tesseract OCR to process it."
                ),
            )
        return ExtractionResult(
            file_name=file_name,
            file_type="PDF",
            page_count=page_count,
            text="",
            error="No readable text could be extracted from this PDF.",
        )

    warning = None
    if ocr_unavailable_pages > 0:
        warning = (
            f"{ocr_unavailable_pages} page(s) appeared image-based and were skipped because "
            "no OCR engine is available on the backend."
        )

    return ExtractionResult(
        file_name=file_name,
        file_type="PDF",
        page_count=page_count,
        text=combined,
        used_ocr=used_ocr,
        ocr_engine=ocr_engine,
        warning=warning,
    )


def extract_text_from_docx(contents: bytes, file_name: str) -> ExtractionResult:
    """Extract paragraph and table text from a DOCX file."""
    try:
        doc = Document(io.BytesIO(contents))
    except Exception as exc:
        return ExtractionResult(
            file_name=file_name,
            file_type="DOCX",
            page_count=0,
            text="",
            error=f"Could not read DOCX file: {type(exc).__name__}.",
        )

    chunks: list[str] = []
    for para in doc.paragraphs:
        line = para.text.strip()
        if line:
            chunks.append(line)

    for table in doc.tables:
        for row in table.rows:
            row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
            if row_text:
                chunks.append(row_text)

    combined = "\n".join(chunks).strip()
    if not combined:
        return ExtractionResult(
            file_name=file_name,
            file_type="DOCX",
            page_count=1,
            text="",
            error="No readable text found inside this DOCX document.",
        )

    return ExtractionResult(
        file_name=file_name,
        file_type="DOCX",
        page_count=max(1, (len(chunks) + 34) // 35),
        text=combined,
    )


def extract_text_from_image(contents: bytes, file_name: str, ext: str) -> ExtractionResult:
    """Extract text from a PNG/JPG/JPEG image using OCR."""
    label = ext.lstrip(".").upper()
    try:
        img = Image.open(io.BytesIO(contents))
        img.load()
    except Exception as exc:
        return ExtractionResult(
            file_name=file_name,
            file_type=label,
            page_count=0,
            text="",
            error=f"Invalid image file: {type(exc).__name__}.",
        )

    if not is_ocr_available():
        return ExtractionResult(
            file_name=file_name,
            file_type=label,
            page_count=1,
            text="",
            error=(
                "No OCR engine is available on the backend server. "
                "Install 'rapidocr' or Tesseract OCR to extract questions from images."
            ),
        )

    try:
        text, engine_name = _run_ocr_on_image(img)
    except Exception as exc:
        return ExtractionResult(
            file_name=file_name,
            file_type=label,
            page_count=1,
            text="",
            error=f"OCR failed for this image: {exc}",
        )

    if not text.strip():
        return ExtractionResult(
            file_name=file_name,
            file_type=label,
            page_count=1,
            text="",
            used_ocr=True,
            ocr_engine=engine_name,
            error="OCR completed but no readable question text was detected in this image.",
        )

    return ExtractionResult(
        file_name=file_name,
        file_type=label,
        page_count=1,
        text=text.strip(),
        used_ocr=True,
        ocr_engine=engine_name,
    )


def extract_text_from_bytes(contents: bytes, file_name: str) -> ExtractionResult:
    """Dispatch text extraction based on file extension."""
    ext = os.path.splitext(file_name)[1].lower()
    if ext == ".pdf":
        return extract_text_from_pdf(contents, file_name)
    if ext == ".docx":
        return extract_text_from_docx(contents, file_name)
    if ext in {".png", ".jpg", ".jpeg"}:
        return extract_text_from_image(contents, file_name, ext)
    return ExtractionResult(
        file_name=file_name,
        file_type=ext.lstrip(".").upper() or "UNKNOWN",
        page_count=0,
        text="",
        error=f"Unsupported file format '{ext}'. Allowed: PDF, DOCX, PNG, JPG, JPEG.",
    )
