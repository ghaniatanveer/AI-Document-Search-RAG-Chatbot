"""Vector store abstraction supporting FAISS (local) and Pinecone (production).

A separate FAISS index is persisted per ``document_id`` under
``settings.vectorstore_dir`` so each uploaded document is isolated. For Pinecone
we use metadata filtering on ``document_id`` against a single shared index.
"""

import logging
import os
from typing import List

from langchain_community.vectorstores import FAISS
from langchain_core.documents import Document
from langchain_core.embeddings import Embeddings
from langchain_openai import OpenAIEmbeddings

from .config import Settings, get_settings

logger = logging.getLogger(__name__)


def get_embeddings(settings: Settings | None = None) -> Embeddings:
    """Create the embeddings client for the configured provider."""
    settings = settings or get_settings()

    if settings.llm_provider == "gemini":
        # Imported lazily so OpenAI-only setups don't need the package.
        from langchain_google_genai import GoogleGenerativeAIEmbeddings

        return GoogleGenerativeAIEmbeddings(
            model=settings.gemini_embedding_model,
            google_api_key=settings.google_api_key,
        )

    return OpenAIEmbeddings(
        model=settings.embedding_model,
        api_key=settings.openai_api_key,
    )


def _faiss_path(settings: Settings, document_id: str) -> str:
    return os.path.join(settings.vectorstore_dir, document_id)


def index_documents(document_id: str, documents: List[Document]) -> None:
    """Embed ``documents`` and persist them in the configured vector backend."""
    settings = get_settings()
    embeddings = get_embeddings(settings)

    if settings.vector_backend == "pinecone":
        _index_pinecone(settings, embeddings, document_id, documents)
        return

    # Default: FAISS persisted to disk.
    os.makedirs(settings.vectorstore_dir, exist_ok=True)
    store = FAISS.from_documents(documents, embeddings)
    store.save_local(_faiss_path(settings, document_id))
    logger.info("Saved FAISS index for document %s", document_id)


def similarity_search(document_id: str, query: str, k: int) -> List[Document]:
    """Retrieve the ``k`` most relevant chunks for ``query`` within a document."""
    settings = get_settings()
    embeddings = get_embeddings(settings)

    if settings.vector_backend == "pinecone":
        return _search_pinecone(settings, embeddings, document_id, query, k)

    path = _faiss_path(settings, document_id)
    if not os.path.isdir(path):
        raise FileNotFoundError(
            f"No index found for document_id '{document_id}'. Upload it first."
        )
    # allow_dangerous_deserialization is safe here: we created these files ourselves.
    store = FAISS.load_local(
        path, embeddings, allow_dangerous_deserialization=True
    )
    return store.similarity_search(query, k=k)


def document_exists(document_id: str) -> bool:
    """Return True if an index already exists for the given document id."""
    settings = get_settings()
    if settings.vector_backend == "pinecone":
        return True  # existence is validated lazily via search results
    return os.path.isdir(_faiss_path(settings, document_id))


# --------------------------------------------------------------------------- #
# Pinecone helpers (only imported/used when vector_backend == "pinecone")
# --------------------------------------------------------------------------- #
def _get_pinecone_store(settings: Settings, embeddings: Embeddings):
    from langchain_pinecone import PineconeVectorStore
    from pinecone import Pinecone, ServerlessSpec

    pc = Pinecone(api_key=settings.pinecone_api_key)
    existing = [idx["name"] for idx in pc.list_indexes()]
    if settings.pinecone_index not in existing:
        # Dimension for text-embedding-3-small is 1536.
        pc.create_index(
            name=settings.pinecone_index,
            dimension=1536,
            metric="cosine",
            spec=ServerlessSpec(
                cloud=settings.pinecone_cloud, region=settings.pinecone_region
            ),
        )
    return PineconeVectorStore(
        index_name=settings.pinecone_index, embedding=embeddings
    )


def _index_pinecone(settings, embeddings, document_id, documents) -> None:
    store = _get_pinecone_store(settings, embeddings)
    store.add_documents(documents)
    logger.info("Upserted %d chunks to Pinecone for %s", len(documents), document_id)


def _search_pinecone(settings, embeddings, document_id, query, k) -> List[Document]:
    store = _get_pinecone_store(settings, embeddings)
    return store.similarity_search(
        query, k=k, filter={"document_id": document_id}
    )
