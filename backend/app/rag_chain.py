"""Retrieval-Augmented Generation chain.

Given a ``document_id`` and a user question, this module retrieves the most
relevant chunks from the vector store and asks the LLM to answer using only that
context, returning both the answer and the source chunks for citation.
"""

import logging
import os
from typing import List, Tuple

from langchain_core.documents import Document
from langchain_core.language_models import BaseChatModel
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate

from .config import Settings, get_settings
from .models import Source
from .pdf_processor import PDFProcessingError, count_pages, extract_pages
from .vector_store import similarity_search

logger = logging.getLogger(__name__)

# Gemini/most modern models have very large context windows, so we "stuff" the
# whole document into one prompt. Cap the characters to stay well within limits
# and keep latency/cost reasonable for very large PDFs.
MAX_SUMMARY_CHARS = 200_000

SYSTEM_PROMPT = """You are a helpful assistant that answers questions about an \
uploaded PDF document, using the context excerpts provided below.

Rules:
- Base your answer on the context excerpts. They are the most relevant sections \
retrieved from the document, not necessarily the whole document.
- If the user asks for a summary, overview, or "what is this about", summarize the \
information that IS present in the context excerpts. Do not refuse just because \
the excerpts are partial.
- Only say "I couldn't find that information in the document." when the specific \
fact the user asked for is genuinely absent from the excerpts. Do not invent facts.
- Be clear and accurate. Use Markdown (headings, bullet lists, bold) when helpful.
- Cite the page number(s) you used inline, like [page 3].

Context excerpts:
{context}
"""

USER_PROMPT = "Question: {question}"

_prompt = ChatPromptTemplate.from_messages(
    [("system", SYSTEM_PROMPT), ("human", USER_PROMPT)]
)

SUMMARY_SYSTEM_PROMPT = """You are an expert at summarizing documents. You will be \
given the full text of a PDF (pages are marked like [page 3]). Produce a clear, \
well-structured summary in Markdown with these sections:

## Overview
A 2-4 sentence high-level summary of what the document is about.

## Key Points
A bullet list of the most important points, findings, or arguments. Cite page \
numbers like [page 3] where relevant.

## Main Topics
A short list of the main topics/sections covered.

Keep it accurate and grounded in the text. Do not invent information."""

_summary_prompt = ChatPromptTemplate.from_messages(
    [("system", SUMMARY_SYSTEM_PROMPT), ("human", "Document:\n\n{document}")]
)


def _format_context(docs: List[Document]) -> str:
    """Render retrieved chunks into a single context string with page labels."""
    blocks = []
    for doc in docs:
        page = doc.metadata.get("page", "?")
        blocks.append(f"[page {page}]\n{doc.page_content}")
    return "\n\n---\n\n".join(blocks)


def _get_llm(settings: Settings) -> BaseChatModel:
    """Build the chat model for the configured provider."""
    if settings.llm_provider == "gemini":
        from langchain_google_genai import ChatGoogleGenerativeAI

        return ChatGoogleGenerativeAI(
            model=settings.gemini_chat_model,
            temperature=settings.temperature,
            google_api_key=settings.google_api_key,
        )

    from langchain_openai import ChatOpenAI

    return ChatOpenAI(
        model=settings.chat_model,
        temperature=settings.temperature,
        api_key=settings.openai_api_key,
    )


def _to_sources(docs: List[Document]) -> List[Source]:
    sources = []
    for doc in docs:
        snippet = doc.page_content.strip()
        if len(snippet) > 500:
            snippet = snippet[:500].rstrip() + "…"
        sources.append(
            Source(
                page=doc.metadata.get("page"),
                chunk_index=doc.metadata.get("chunk_index"),
                content=snippet,
            )
        )
    return sources


def answer_question(document_id: str, question: str) -> Tuple[str, List[Source]]:
    """Run the full RAG pipeline and return ``(answer, sources)``."""
    settings = get_settings()

    docs = similarity_search(document_id, question, k=settings.retrieval_k)

    # Graceful fallback when retrieval yields nothing relevant.
    if not docs:
        logger.info("No chunks retrieved for document %s", document_id)
        return (
            "I couldn't find anything relevant to your question in this document.",
            [],
        )

    llm = _get_llm(settings)
    chain = _prompt | llm | StrOutputParser()

    answer = chain.invoke(
        {"context": _format_context(docs), "question": question}
    )
    return answer, _to_sources(docs)


def summarize_document(document_id: str) -> Tuple[str, int]:
    """Summarize the entire document by stuffing its full text into one prompt.

    Returns ``(summary_markdown, num_pages)``. Re-reads the original PDF saved at
    upload time so the summary covers the whole document, not just retrieved chunks.
    """
    settings = get_settings()
    pdf_path = os.path.join(settings.upload_dir, f"{document_id}.pdf")
    if not os.path.isfile(pdf_path):
        raise FileNotFoundError(
            f"Original file for document '{document_id}' not found. Re-upload it."
        )

    pages = extract_pages(pdf_path)
    num_pages = count_pages(pdf_path)

    labeled = [
        f"[page {i}]\n{text.strip()}"
        for i, text in enumerate(pages, start=1)
        if text and text.strip()
    ]
    full_text = "\n\n".join(labeled).strip()
    if not full_text:
        raise PDFProcessingError("No extractable text found to summarize.")

    truncated = full_text[:MAX_SUMMARY_CHARS]
    if len(full_text) > MAX_SUMMARY_CHARS:
        logger.info(
            "Document %s truncated from %d to %d chars for summary",
            document_id,
            len(full_text),
            MAX_SUMMARY_CHARS,
        )

    llm = _get_llm(settings)
    chain = _summary_prompt | llm | StrOutputParser()
    summary = chain.invoke({"document": truncated})
    return summary, num_pages
