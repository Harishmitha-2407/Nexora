import logging
from pathlib import Path
from django.conf import settings

logger = logging.getLogger("apps.resumes.extractor")


def extract_text_from_resume(file_path: Path, extension: str, enable_ocr: bool | None = None) -> tuple[str, str, bool]:
    """
    Extract plain text from PDF or DOCX resumes.
    Returns (text, parser_engine_used, ocr_used).
    """
    ext = extension.lower()
    if ext == ".docx":
        return _extract_docx(file_path), "python-docx", False

    if ext == ".pdf":
        text, engine = _extract_pdf(file_path)
        ocr_allowed = settings.ENABLE_OCR if enable_ocr is None else enable_ocr
        if ocr_allowed and len(text.strip()) < 80:
            ocr_text = _extract_pdf_ocr(file_path)
            if len(ocr_text.strip()) > len(text.strip()):
                return ocr_text, f"{engine}+tesseract_ocr", True
        return text, engine, False

    raise ValueError(f"Unsupported resume file extension: {extension}")


def _extract_docx(file_path: Path) -> str:
    import docx

    doc = docx.Document(str(file_path))
    parts = [p.text.strip() for p in doc.paragraphs if p.text and p.text.strip()]
    for table in doc.tables:
        for row in table.rows:
            row_vals = [cell.text.strip() for cell in row.cells if cell.text and cell.text.strip()]
            if row_vals:
                parts.append(" | ".join(row_vals))
    return "\n".join(parts)


def _extract_pdf(file_path: Path) -> tuple[str, str]:
    text = ""
    try:
        import fitz  # PyMuPDF

        doc = fitz.open(str(file_path))
        pages = [page.get_text("text") for page in doc]
        doc.close()
        text = "\n".join(pages).strip()
        if len(text) >= 50:
            return text, "pymupdf"
    except Exception as exc:
        logger.warning("PyMuPDF extraction failed, falling back to pdfplumber: %s", exc)

    try:
        import pdfplumber

        with pdfplumber.open(str(file_path)) as pdf:
            pages = [p.extract_text() or "" for p in pdf.pages]
        plumber_text = "\n".join(pages).strip()
        if len(plumber_text) > len(text):
            return plumber_text, "pdfplumber"
    except Exception as exc:
        logger.warning("pdfplumber extraction failed: %s", exc)

    return text, "pymupdf"


def _extract_pdf_ocr(file_path: Path) -> str:
    try:
        import pytesseract
        from pdf2image import convert_from_path

        images = convert_from_path(str(file_path), dpi=200)
        ocr_pages = [pytesseract.image_to_string(img) for img in images]
        return "\n".join(ocr_pages).strip()
    except Exception as exc:
        logger.info("OCR skipped or unavailable: %s", exc)
        return ""
