"""Pydantic request/response schemas for the API."""

from typing import List, Optional

from pydantic import BaseModel, Field


class UploadResponse(BaseModel):
    """Returned after a PDF is successfully processed."""

    document_id: str = Field(..., description="Unique id used for later chat calls.")
    filename: str
    num_chunks: int = Field(..., description="Number of text chunks indexed.")
    num_pages: int = Field(..., description="Number of pages parsed from the PDF.")
    message: str = "Document processed successfully."


class ChatRequest(BaseModel):
    """Incoming chat question tied to a previously uploaded document."""

    document_id: str = Field(..., min_length=1)
    question: str = Field(..., min_length=1, max_length=4000)


class Source(BaseModel):
    """A single retrieved chunk used to ground the answer."""

    page: Optional[int] = Field(
        default=None, description="1-based page number in the source PDF."
    )
    chunk_index: Optional[int] = None
    content: str = Field(..., description="Snippet of the source text.")


class ChatResponse(BaseModel):
    """Model answer plus the source chunks that grounded it."""

    answer: str
    sources: List[Source] = Field(default_factory=list)


class SummarizeRequest(BaseModel):
    """Request to summarize an entire uploaded document."""

    document_id: str = Field(..., min_length=1)


class SummarizeResponse(BaseModel):
    """Full-document summary."""

    summary: str
    num_pages: int = 0


class HealthResponse(BaseModel):
    status: str = "ok"
    vector_backend: str
    provider: str = "openai"
    openai_configured: bool


class ErrorResponse(BaseModel):
    detail: str
