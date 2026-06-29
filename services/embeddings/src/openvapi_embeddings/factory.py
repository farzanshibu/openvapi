"""Provider registry for embeddings.

Mirrors the worker's LLM builder pattern: swapping an embedding provider is a config
change (the KB row's embedding_provider/embedding_model), never a code change.
"""
from collections.abc import Callable

from .bge_provider import BGEEmbeddings
from .gemini_provider import GeminiEmbeddings
from .interface import EmbeddingProvider
from .openai_provider import OpenAIEmbeddings

# Per-provider default model when the caller does not specify one.
_DEFAULT_MODEL = {
    "openai": "text-embedding-3-small",
    # text-embedding-004 was retired from the Generative Language API; gemini-embedding-2
    # is the current model (embedContent on v1beta).
    "gemini": "gemini-embedding-2",
    "bge": "BAAI/bge-small-en-v1.5",
}


def make_embedder(
    provider: str,
    model: str | None = None,
    api_key: str | None = None,
) -> EmbeddingProvider:
    """Resolve an EmbeddingProvider by name. Unknown provider falls back to openai.

    Note: providers use different native dimensions (openai 1536, gemini 768, bge 384).
    A Qdrant collection is sized for one provider/model — switching providers on an
    existing KB requires re-creating the collection and re-embedding its documents.
    """
    resolved = model or _DEFAULT_MODEL.get(provider, _DEFAULT_MODEL["openai"])
    builders: dict[str, Callable[[], EmbeddingProvider]] = {
        "openai": lambda: OpenAIEmbeddings(model=resolved, api_key=api_key),
        "gemini": lambda: GeminiEmbeddings(model=resolved, api_key=api_key),
        "bge": lambda: BGEEmbeddings(model=resolved),
    }
    return builders.get(provider, builders["openai"])()
