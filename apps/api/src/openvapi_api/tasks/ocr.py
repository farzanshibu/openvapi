"""Text extraction for ingested documents.

Pure, importable helpers (no Celery task) so the embed task can call them
directly. Heavy/optional backends (tesseract) are imported lazily.
"""

import io
from html.parser import HTMLParser


def _extract_pdf(data: bytes) -> str:
    from pypdf import PdfReader

    reader = PdfReader(io.BytesIO(data))
    parts: list[str] = []
    for page in reader.pages:
        try:
            parts.append(page.extract_text() or "")
        except Exception:  # noqa: BLE001 - skip unreadable pages
            continue
    text = "\n".join(p for p in parts if p).strip()

    if not text:
        # Scanned/image-only PDF: best-effort OCR if pytesseract + pdf2image exist.
        text = _ocr_pdf_images(data)
    return text


def _ocr_pdf_images(data: bytes) -> str:
    try:
        import pytesseract  # type: ignore
        from pdf2image import convert_from_bytes  # type: ignore
    except Exception:  # noqa: BLE001 - OCR is optional, skip silently
        return ""
    try:
        images = convert_from_bytes(data)
        return "\n".join(pytesseract.image_to_string(img) for img in images).strip()
    except Exception:  # noqa: BLE001
        return ""


def _extract_docx(data: bytes) -> str:
    from docx import Document as DocxDocument

    doc = DocxDocument(io.BytesIO(data))
    parts: list[str] = [p.text for p in doc.paragraphs if p.text.strip()]
    # Tables often hold the bulk of a structured doc (specs, PRDs); doc.paragraphs
    # skips them entirely. Append each table's cell text row by row.
    for table in doc.tables:
        for row in table.rows:
            cells = [c.text.strip() for c in row.cells if c.text.strip()]
            if cells:
                parts.append(" | ".join(cells))
    return "\n".join(parts).strip()


def _extract_text_like(data: bytes) -> str:
    return data.decode("utf-8", errors="replace").strip()


class _HTMLTextExtractor(HTMLParser):
    """Collect visible text from HTML, dropping script/style/head content and tags."""

    _SKIP = {"script", "style", "head", "noscript", "template", "svg"}

    def __init__(self) -> None:
        super().__init__()
        self._parts: list[str] = []
        self._skip_depth = 0

    def handle_starttag(self, tag: str, attrs: object) -> None:
        if tag in self._SKIP:
            self._skip_depth += 1

    def handle_endtag(self, tag: str) -> None:
        if tag in self._SKIP and self._skip_depth > 0:
            self._skip_depth -= 1

    def handle_data(self, data: str) -> None:
        if self._skip_depth == 0 and data.strip():
            self._parts.append(data.strip())

    def text(self) -> str:
        return "\n".join(self._parts).strip()


def _extract_html(data: bytes) -> str:
    parser = _HTMLTextExtractor()
    parser.feed(data.decode("utf-8", errors="replace"))
    text = parser.text()
    # Fall back to a raw decode if the parser yielded nothing (e.g. malformed markup).
    return text or _extract_text_like(data)


def extract_text(data: bytes, filename: str) -> str:
    """Extract plain text from ``data`` based on the ``filename`` extension.

    ``filename`` may be a URL for website-sourced documents; bare or unknown
    extensions on a URL are treated as HTML.
    """
    last_segment = filename.split("?", 1)[0].rstrip("/").rsplit("/", 1)[-1]
    ext = last_segment.rsplit(".", 1)[-1].lower() if "." in last_segment else ""
    is_url = filename.startswith(("http://", "https://"))

    if ext == "pdf":
        return _extract_pdf(data)
    if ext == "docx":
        return _extract_docx(data)
    if ext in {"html", "htm"} or (is_url and ext not in {"txt", "md", "csv"}):
        return _extract_html(data)
    if ext in {"txt", "md", "csv"}:
        return _extract_text_like(data)

    # Fallback: best-effort decode.
    return _extract_text_like(data)
