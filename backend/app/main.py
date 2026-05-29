"""FastAPI application exposing the RAG chatbot API.

Endpoints:
    POST /api/upload  - upload a PDF, process it, return a document_id
    POST /api/chat    - ask a question about a previously uploaded document
    GET  /api/health  - health check
"""

import logging
import os
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from openai import APIError, RateLimitError

from .config import get_settings
from .models import (
    ChatRequest,
    ChatResponse,
    HealthResponse,
    SummarizeRequest,
    SummarizeResponse,
    UploadResponse,
)
from .pdf_processor import PDFProcessingError, build_documents, count_pages
from .rag_chain import answer_question, summarize_document
from .vector_store import document_exists, index_documents

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("rag-chatbot")

settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Ensure required directories exist and warn about missing config on boot."""
    os.makedirs(settings.upload_dir, exist_ok=True)
    os.makedirs(settings.vectorstore_dir, exist_ok=True)
    if not settings.api_key_configured:
        logger.warning(
            "%s provider key is not set. Upload and chat will fail until configured.",
            settings.llm_provider,
        )
    yield


app = FastAPI(
    title="AI PDF RAG Chatbot",
    description="Upload PDFs and ask questions using semantic search + GPT.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health", response_model=HealthResponse)
def health() -> HealthResponse:
    """Lightweight health check for load balancers and the frontend."""
    return HealthResponse(
        status="ok",
        vector_backend=settings.vector_backend,
        provider=settings.llm_provider,
        openai_configured=settings.api_key_configured,
    )


@app.post("/api/upload", response_model=UploadResponse)
async def upload(file: UploadFile = File(...)) -> UploadResponse:
    """Validate, store, parse, chunk, embed, and index an uploaded PDF."""
    if not settings.api_key_configured:
        raise HTTPException(status_code=503, detail=settings.missing_key_message)

    # --- Validation ---
    filename = file.filename or "document.pdf"
    if not filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are accepted.")
    if file.content_type not in (
        "application/pdf",
        "application/octet-stream",
        None,
    ):
        raise HTTPException(status_code=400, detail="Uploaded file is not a PDF.")

    document_id = uuid.uuid4().hex
    saved_path = os.path.join(settings.upload_dir, f"{document_id}.pdf")

    # --- Save to disk while enforcing the size limit ---
    size = 0
    try:
        with open(saved_path, "wb") as out:
            while chunk := await file.read(1024 * 1024):
                size += len(chunk)
                if size > settings.max_upload_bytes:
                    raise HTTPException(
                        status_code=413,
                        detail=f"File exceeds {settings.max_upload_mb} MB limit.",
                    )
                out.write(chunk)
    except HTTPException:
        _safe_remove(saved_path)
        raise
    except Exception as exc:  # noqa: BLE001
        _safe_remove(saved_path)
        logger.exception("Failed to save upload")
        raise HTTPException(status_code=500, detail="Failed to save file.") from exc

    if size == 0:
        _safe_remove(saved_path)
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    # --- Parse + chunk + embed + index ---
    try:
        documents = build_documents(saved_path, document_id)
        num_pages = count_pages(saved_path)
        index_documents(document_id, documents)
    except PDFProcessingError as exc:
        _safe_remove(saved_path)
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except RateLimitError as exc:
        _safe_remove(saved_path)
        raise HTTPException(
            status_code=429,
            detail="OpenAI rate limit hit while embedding. Try again shortly.",
        ) from exc
    except APIError as exc:
        _safe_remove(saved_path)
        logger.exception("OpenAI API error during embedding")
        raise HTTPException(
            status_code=502, detail="OpenAI API error while processing the document."
        ) from exc
    except Exception as exc:  # noqa: BLE001
        _safe_remove(saved_path)
        _maybe_rate_limit(exc)
        logger.exception("Unexpected error during upload processing")
        raise HTTPException(
            status_code=500, detail="Failed to process the document."
        ) from exc

    logger.info("Processed document %s (%s)", document_id, filename)
    return UploadResponse(
        document_id=document_id,
        filename=filename,
        num_chunks=len(documents),
        num_pages=num_pages,
    )


@app.post("/api/chat", response_model=ChatResponse)
async def chat(req: ChatRequest) -> ChatResponse:
    """Answer a question about a previously uploaded document."""
    if not settings.api_key_configured:
        raise HTTPException(status_code=503, detail=settings.missing_key_message)

    if not document_exists(req.document_id):
        raise HTTPException(
            status_code=404,
            detail="Document not found. Please upload the PDF again.",
        )

    try:
        answer, sources = answer_question(req.document_id, req.question)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except RateLimitError as exc:
        raise HTTPException(
            status_code=429,
            detail="OpenAI rate limit hit. Please try again in a moment.",
        ) from exc
    except APIError as exc:
        logger.exception("OpenAI API error during chat")
        raise HTTPException(
            status_code=502, detail="OpenAI API error while generating the answer."
        ) from exc
    except Exception as exc:  # noqa: BLE001
        _maybe_rate_limit(exc)
        logger.exception("Unexpected error during chat")
        raise HTTPException(
            status_code=500, detail="Failed to generate an answer."
        ) from exc

    return ChatResponse(answer=answer, sources=sources)


@app.post("/api/summarize", response_model=SummarizeResponse)
async def summarize(req: SummarizeRequest) -> SummarizeResponse:
    """Summarize an entire uploaded document (covers the whole PDF, not just chunks)."""
    if not settings.api_key_configured:
        raise HTTPException(status_code=503, detail=settings.missing_key_message)

    if not document_exists(req.document_id):
        raise HTTPException(
            status_code=404,
            detail="Document not found. Please upload the PDF again.",
        )

    try:
        summary, num_pages = summarize_document(req.document_id)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except PDFProcessingError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except RateLimitError as exc:
        raise HTTPException(
            status_code=429,
            detail="OpenAI rate limit hit. Please try again in a moment.",
        ) from exc
    except APIError as exc:
        logger.exception("OpenAI API error during summarize")
        raise HTTPException(
            status_code=502, detail="OpenAI API error while summarizing."
        ) from exc
    except Exception as exc:  # noqa: BLE001
        _maybe_rate_limit(exc)
        logger.exception("Unexpected error during summarize")
        raise HTTPException(
            status_code=500, detail="Failed to summarize the document."
        ) from exc

    return SummarizeResponse(summary=summary, num_pages=num_pages)


def _maybe_rate_limit(exc: Exception) -> None:
    """Raise a friendly 429 if ``exc`` is a provider rate-limit/quota error.

    Works across providers (OpenAI ``RateLimitError`` and Google
    ``ResourceExhausted``) without importing provider-specific modules.
    """
    name = type(exc).__name__
    text = str(exc).lower()
    if (
        name in ("RateLimitError", "ResourceExhausted")
        or "429" in text
        or "quota" in text
        or "rate limit" in text
        or "resource_exhausted" in text
    ):
        raise HTTPException(
            status_code=429,
            detail=(
                "AI provider rate limit reached. The free tier allows only a few "
                "requests per minute — please wait ~30 seconds and try again."
            ),
        ) from exc


def _safe_remove(path: str) -> None:
    """Best-effort cleanup of a partially-written upload."""
    try:
        if os.path.isfile(path):
            os.remove(path)
    except OSError:
        logger.warning("Could not remove temp file %s", path)


# Allow `python -m app.main` / `python app/main.py` style local runs.
if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
