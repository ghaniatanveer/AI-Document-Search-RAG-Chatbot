"""Application configuration.

Loads settings from environment variables (and a local .env file during
development). All tunable knobs for the RAG pipeline live here so they can be
changed without touching business logic.
"""

from functools import lru_cache
from typing import List

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Strongly-typed application settings."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # --- Provider selection ---
    # "openai" (paid) or "gemini" (Google, generous free tier).
    llm_provider: str = Field(default="openai")

    # --- OpenAI ---
    openai_api_key: str = Field(default="", description="OpenAI API key.")
    chat_model: str = Field(
        default="gpt-3.5-turbo",
        description="Chat completion model used for answer generation.",
    )
    embedding_model: str = Field(
        default="text-embedding-3-small",
        description="Embedding model used to vectorize text chunks.",
    )

    # --- Google Gemini (free tier) ---
    google_api_key: str = Field(default="", description="Google AI Studio API key.")
    gemini_chat_model: str = Field(default="gemini-2.5-flash")
    gemini_embedding_model: str = Field(default="models/gemini-embedding-001")

    temperature: float = Field(
        default=0.0, description="LLM sampling temperature (0 = deterministic)."
    )

    # --- Vector store backend ---
    # "faiss" for local development, "pinecone" for production.
    vector_backend: str = Field(default="faiss")
    pinecone_api_key: str = Field(default="")
    pinecone_index: str = Field(default="pdf-chatbot")
    pinecone_cloud: str = Field(default="aws")
    pinecone_region: str = Field(default="us-east-1")

    # --- Chunking ---
    chunk_size: int = Field(default=1000)
    chunk_overlap: int = Field(default=200)

    # --- Retrieval ---
    retrieval_k: int = Field(default=4, description="Number of chunks to retrieve.")

    # --- Storage paths ---
    upload_dir: str = Field(default="uploads")
    vectorstore_dir: str = Field(default="vectorstore")

    # --- Upload limits ---
    max_upload_mb: int = Field(default=25, description="Max PDF size in megabytes.")

    # --- CORS ---
    cors_origins: str = Field(
        default="http://localhost:5173,http://localhost:3000,http://localhost",
        description="Comma-separated list of allowed origins.",
    )

    @property
    def api_key_configured(self) -> bool:
        """True when the API key for the active provider is set."""
        if self.llm_provider == "gemini":
            return bool(self.google_api_key)
        return bool(self.openai_api_key)

    @property
    def missing_key_message(self) -> str:
        if self.llm_provider == "gemini":
            return "Server is missing GOOGLE_API_KEY. Set it and restart."
        return "Server is missing OPENAI_API_KEY. Set it and restart."

    @property
    def allowed_origins(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance."""
    return Settings()
