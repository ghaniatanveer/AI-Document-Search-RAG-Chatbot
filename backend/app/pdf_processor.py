"""PDF text extraction and chunking utilities."""

import logging
from typing import List

from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain_core.documents import Document
from pypdf import PdfReader

from .config import get_settings

logger = logging.getLogger(__name__)


class PDFProcessingError(Exception):
    """Raised when a PDF cannot be read or contains no extractable text."""


def extract_pages(file_path: str) -> List[str]:
    """Extract raw text for every page of a PDF.

    Returns a list where index ``i`` holds the text of page ``i + 1``.
    Pages that contain only images (no extractable text) yield empty strings.
    """
    try:
        reader = PdfReader(file_path)
    except Exception as exc:  # noqa: BLE001 - surface a clean error to the API layer
        raise PDFProcessingError(f"Could not read PDF: {exc}") from exc

    if reader.is_encrypted:
        # Attempt to open with an empty password (common for "owner" locks).
        try:
            reader.decrypt("")
        except Exception as exc:  # noqa: BLE001
            raise PDFProcessingError(
                "PDF is encrypted and could not be opened."
            ) from exc

    pages: List[str] = []
    for page in reader.pages:
        try:
            pages.append(page.extract_text() or "")
        except Exception as exc:  # noqa: BLE001
            logger.warning("Failed to extract text from a page: %s", exc)
            pages.append("")
    return pages


def build_documents(file_path: str, document_id: str) -> List[Document]:
    """Read a PDF and split it into overlapping chunks as LangChain ``Document``s.

    Each chunk carries metadata (``document_id``, ``page``, ``chunk_index``) so the
    chat endpoint can return precise citations.
    """
    settings = get_settings()
    pages = extract_pages(file_path)

    full_text = "\n".join(pages).strip()
    if not full_text:
        raise PDFProcessingError(
            "No extractable text found. The PDF may be scanned images only."
        )

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=settings.chunk_size,
        chunk_overlap=settings.chunk_overlap,
        length_function=len,
        separators=["\n\n", "\n", ". ", " ", ""],
    )

    documents: List[Document] = []
    chunk_index = 0
    for page_number, page_text in enumerate(pages, start=1):
        page_text = (page_text or "").strip()
        if not page_text:
            continue
        for chunk in splitter.split_text(page_text):
            documents.append(
                Document(
                    page_content=chunk,
                    metadata={
                        "document_id": document_id,
                        "page": page_number,
                        "chunk_index": chunk_index,
                    },
                )
            )
            chunk_index += 1

    if not documents:
        raise PDFProcessingError("PDF produced no text chunks after splitting.")

    logger.info(
        "Built %d chunks across %d pages for document %s",
        len(documents),
        len(pages),
        document_id,
    )
    return documents


def count_pages(file_path: str) -> int:
    """Return the number of pages in a PDF (used for response metadata)."""
    try:
        return len(PdfReader(file_path).pages)
    except Exception:  # noqa: BLE001
        return 0
